/**
 * The honey planet hides the last fire behind one of eight wax lids in a hill of cells. All lids are in the picture together, and one differs: it is darker,
 * it bulges, its honey drips faster, and bees keep away. It never moves.
 *
 * A tap on a lid flies the rocket before it. Flame makes the lid soft, and it opens. A wheel opens it at once, the other things need two or three shots.
 * Behind a wrong lid a bee yawns, and sprinkles fall out. Water is the test: the hot lid steams, a cold one only gets shiny.
 * A held button finds its lid by itself: water the next one that is not tested, flame the one that steams, or else the nearest.
 * A wrong guess costs a moment and nothing else, and after it the hot lid differs more clearly.
 *
 * On the pink tree the lids are five mirror balls at the foot of its top, and the fire is in one of them. All show a flame. Three signs tell the real one, one after the other:
 * dark smoke from its cap, its picture trembles, and the snow under it melts. A star cuts its string at once. Everything else is the same.
 */
import type { Dir, Found, Input, PlaceDef, V3 } from "../contract.ts";
import { GLOBE_R, STEP } from "../contract.ts";
import { byHand } from "./goal.ts";
import { flat, surfacePoint } from "./ground.ts";
import type { HideRules } from "./hiding.ts";
import { add, clamp01, cross, norm, scale, tangent, toward, turn } from "./math.ts";
import { REACH } from "./tuning.ts";
import { addThing, type World } from "./world.ts";

/** Metres from the middle of the hill, along the ground, at which the rocket stands before a lid. It stands a little more to the front than the lid looks. */
const AWAY = 8, AWAY_BALL = 9.2, FRONT = 0.8;
/** The rocket is before a lid within this many metres of that place. */
const NEAR = 2.2;
/** Seconds: flame until a lid opens, water until it is tested, and the opening itself. A soft lid gets hard again in HARD. */
const SOFT = 1.3, WASH = 0.7, OPENS = 0.6, HARD = 10;
/** What one shot does. */
const SHOT: Record<Found, number> = { wheel: 1, star: 0.5, ornament: 0.34, land: 0.34 };
/** The bee yawns. So long nothing else opens. */
const YAWN = 1.5;
/** Pink tree: seconds until the second and the third sign, from the moment at which the rocket comes within LEAD_R of the top. Each wrong guess brings the next one at once. */
const SIGN_TIMES = [5, 10];
/** How clearly the real ball differs, by the number of its signs. */
const SIGN_TELL = [0.4, 0.55, 0.8, 1];
/** How clearly the hot lid differs: at the start, more for each wrong guess, and all after so many seconds. */
const TELL = 0.4, TELL_WRONG = 0.2, TELL_TIME = 16;
const GIFTS = 6;
/** So long after the last fire, and from so many metres along the ground, the rocket goes to the front of the hill by itself. */
const LEAD_TIME = 2, LEAD_R = 14;
/** Lower than usual the rocket flies before a lid, so that it sees it and not the top of the hill. */
export const LID_LOW = 1.5;
export const LID_R = 1.6;

type Own = { /** The lid that the player means, or -1. */ now: number; wrong: number; clock: number; /** Pink tree: seconds since the rocket came near the balls, 0 before. It goes on when the rocket leaves again. */ seen: number; found: boolean; yawn: number; gifts: number[]; /** The rocket has gone to the front by itself, or the player was quicker. */ led: boolean };
const own = (w: World) => w.own.lids as Own;
const balls = (w: World) => w.rules.def.opening.kind === "balls";
/** What one shot does here. A star cuts the string of a ball at once. */
const shotOf = (w: World, tool: Found) => (balls(w) ? (tool === "star" ? 1 : 0.5) : SHOT[tool]);
const quiet = (w: World) => w.s.fires.every((f) => f.size === 0);
const closed = (w: World, i: number) => w.s.lids!.all[i].soft < 1;

const frame = (def: PlaceDef) => { const up = norm(def.opening.dir), z = tangent(def.opening.gate!, up); return { up, z, x: cross(up, z), foot: surfacePoint(def, up) }; };
/** The middle of a lid, and the way out of it. */
export function lidOf(def: PlaceDef, i: number): { pos: V3; out: V3 } {
  const { up, z, x, foot } = frame(def), { mid, r, lids } = def.comb!, [t, h] = lids[i].map((a) => (a * Math.PI) / 180), n: V3 = [Math.sin(t) * Math.cos(h), Math.sin(h), Math.cos(t) * Math.cos(h)];
  const to = (from: V3, v: V3, k: number) => add(add(add(from, x, v[0] * k), up, v[1] * k), z, v[2] * k);
  return { pos: to(to(foot, mid, 1), n, r), out: norm(to([0, 0, 0], n, 1)) };
}
/** Where the rocket stands before a lid. */
export function lidGate(def: PlaceDef, i: number): Dir {
  const { up, z, x } = frame(def), t = (def.comb!.lids[i][0] * Math.PI * FRONT) / 180, k = Math.tan((def.opening.kind === "balls" ? AWAY_BALL : AWAY) / GLOBE_R);
  return norm(add(add(up, z, Math.cos(t) * k), x, Math.sin(t) * k));
}
/** The top of the hill: here is the way in, as long as nobody knows which lid it is. */
const topOf = (def: PlaceDef): { pos: V3; normal: V3 } => { const { up, foot } = frame(def); return { pos: add(foot, up, def.comb!.mid[1] + def.comb!.r), normal: up }; };

/** The closed lid that a finger on the hill means, or -1. */
export function lidAt(w: World, at: V3): number {
  if (!w.s.lids || w.s.phase !== "planet") return -1;
  let best = -1, least = LID_R + 0.4;
  w.s.lids.all.forEach((_, i) => { if (!closed(w, i)) return; const p = lidOf(w.rules.def, i).pos, d = Math.hypot(p[0] - at[0], p[1] - at[1], p[2] - at[2]); if (d < least) { least = d; best = i; } });
  return best;
}
/** The rocket works on the lids now: a held button means them. */
export const onLids = (w: World) => !!w.s.lids && w.s.phase === "planet" && quiet(w) && !own(w).found;
/** No lid is chosen yet, and the rocket is before the hill: it looks straight at it, so that all lids are in the picture. */
export const facesHill = (w: World, dir: V3) => onLids(w) && w.s.lids!.at === null && flat(dir, norm(w.rules.def.opening.gate!)) < REACH;
/** The lid that the player means now, or -1. */
export const lidNow = (w: World) => (w.s.lids ? own(w).now : -1);

export const lids: HideRules = {
  trailAfter: 6,
  start(w) {
    const n = w.rules.def.comb!.lids.length, from = Math.floor(w.rnd() * 3);
    // Not the lid in the middle of the first look: he should compare.
    let hot = Math.floor(w.rnd() * (n - 1)); if (hot >= 2) hot++;
    w.own.lids = { now: -1, wrong: 0, clock: 0, seen: 0, found: false, yawn: 0, gifts: [], led: false } satisfies Own;
    w.s.lids = { hot, at: null, tell: TELL, ...(balls(w) && { signs: 0 }), all: Array.from({ length: n }, (_, i) => ({ open: 0, soft: 0, steam: 0, wet: 0, who: (i + from) % 3 })) };
    return w.rules.def.opening.dir;
  },
  place: (w) => (own(w).found ? (({ pos, out }) => ({ pos, normal: out }))(lidOf(w.rules.def, w.s.lids!.hot)) : topOf(w.rules.def)),
  gate: (w) => (own(w).found ? lidGate(w.rules.def, w.s.lids!.hot) : w.rules.def.opening.gate!),
  view: (w) => topOf(w.rules.def).pos,
  smoke: (w) => (own(w).found ? 0.9 : 0.25),
  hill: (w) => ({ dir: w.rules.def.opening.dir, r: w.rules.def.comb!.wall }),
  spot: (w) => { const o = own(w); return o.now < 0 || o.yawn > 0 || o.found ? null : { pos: lidOf(w.rules.def, o.now).pos, r: LID_R, any: true }; },
  aim(w, input) {
    const s = w.s, o = own(w), def = w.rules.def, calm = quiet(w), r = norm(s.rocket.pos), all = s.lids!.all, hot = all[s.lids!.hot], away = (i: number) => flat(r, lidGate(def, i));
    if (o.found) { o.now = -1; if (calm && !s.goal && !byHand(input)) s.goal = { kind: "cave", pos: s.opening!.pos, t: 0 }; return; }
    if (o.yawn > 0) return;
    // The last fire outside is out, and nobody steers: once the rocket goes to the place from which all lids are in the picture.
    if (calm && !o.led && o.clock < LEAD_TIME && !s.goal && !byHand(input) && !input.water && !input.fire && flat(r, def.opening.dir) < LEAD_R) { o.led = true; s.goal = { kind: "cave", pos: s.opening!.pos, t: 0 }; }
    const pointed = input.at ? lidAt(w, input.at) : -1, asked = s.goal?.kind === "lid" ? s.goal.id! : pointed;
    const tool = input.water ? "water" : input.fire ? "fire" : input.slots.some((x) => x) || s.shots.length ? "shot" : null;
    if (asked >= 0) { o.now = asked; return; }
    if (o.now >= 0 && !closed(w, o.now)) o.now = -1;
    if (!tool || !calm) { if (o.now < 0 || away(o.now) > NEAR) o.now = nearest(w, (i) => away(i) < NEAR, away); return; }
    // Who knows the answer by water gets it with every other tool.
    if (tool !== "water" && hot.wet === 1) { o.now = s.lids!.hot; return; }
    const fits = (i: number) => tool !== "water" || all[i].wet < 1 || i === s.lids!.hot;
    o.now = nearest(w, fits, (i) => away(i) + 3 * Math.abs(turn(s.rocket.nose, tangent(lidOf(def, i).pos, r), r)) - (i === o.now ? 3 : 0));
  },
  hit(w, tool) { const o = own(w); if (o.now < 0 || o.yawn > 0 || o.found) return false; soften(w, o, o.now, shotOf(w, tool)); return true; },
  step(w, touch) {
    const s = w.s, o = own(w), def = w.rules.def, calm = quiet(w), r = norm(s.rocket.pos), q = s.lids!;
    o.yawn = Math.max(0, o.yawn - STEP);
    if (calm && !o.found) { o.clock += STEP; if (o.seen > 0 || flat(r, def.opening.dir) < LEAD_R) o.seen += STEP; }
    const at = (calm ? s.goal?.kind !== "cave" || o.found : s.goal?.kind === "lid") && o.now >= 0 && closed(w, o.now) && flat(r, lidGate(def, o.now)) < NEAR ? o.now : null, near = touch && o.now >= 0 && o.yawn === 0 && !o.found && Math.hypot(...add(touch.at, lidOf(def, o.now).pos, -1)) < LID_R;
    q.all.forEach((x, i) => {
      const on = near && i === o.now, wash = on && touch.tool === "water", heat = on && touch.tool === "fire", hot = i === q.hot, was = x.wet;
      const wet = wash ? Math.min(1, x.wet + (STEP * touch.power) / WASH) : x.wet < 1 ? Math.max(0, x.wet - STEP / 4) : 1;
      // Once it is tested it goes on steaming a little, so nobody forgets which one it was.
      const steam = hot && x.open === 0 ? toward(x.steam, wash ? 1 : wet === 1 ? 0.4 : 0, STEP * (wash ? 3 : 0.7)) : toward(x.steam, 0, STEP * 2);
      s.lids!.all = s.lids!.all.map((y, n) => (n === i ? { ...y, wet, steam, soft: y.soft < 1 && !heat ? Math.max(0, y.soft - STEP / HARD) : y.soft, open: y.soft === 1 ? Math.min(1, y.open + STEP / OPENS) : 0 } : y));
      if (was < 1 && wet === 1) w.events.push({ e: "steam", lid: i, hot, pos: lidOf(def, i).pos });
      if (heat) soften(w, o, i, STEP / SOFT);
    });
    if (balls(w)) signs(w, o, calm);
    s.lids = { ...s.lids!, at, tell: balls(w) ? SIGN_TELL[s.lids!.signs!] : clamp01(TELL + o.wrong * TELL_WRONG + ((1 - TELL) * o.clock) / TELL_TIME) };
    gifts(w, o);
    s.tip = !calm || o.found || o.yawn > 0 ? null : tipOf(w, o, at);
    const open = o.found ? s.lids.all[s.lids.hot].open : 0;
    // While something burns outside, nobody flies in.
    return calm ? open : Math.min(open, 0.9);
  },
};

/** Pink tree: the balls light up when nothing burns outside, and the real one shows its signs one after the other. */
function signs(w: World, o: Own, calm: boolean) {
  const s = w.s, was = s.lids!.signs!, n = !calm ? was : Math.max(was, 1 + Math.min(2, Math.max(o.wrong, SIGN_TIMES.filter((t) => o.seen >= t).length)));
  if (n === was || o.found) return;
  if (was === 0) w.events.push({ e: "balls", pos: s.opening!.pos });
  s.lids = { ...s.lids!, signs: n }; w.events.push({ e: "sign", n, pos: lidOf(w.rules.def, s.lids!.hot).pos });
}

function nearest(w: World, fits: (i: number) => boolean, cost: (i: number) => number): number {
  let best = -1, least = Infinity;
  w.s.lids!.all.forEach((_, i) => { if (!closed(w, i) || !fits(i)) return; const c = cost(i); if (c < least) { least = c; best = i; } });
  return best;
}
/** What to do now: look for the lid that differs, test this one with water, or flame on it. */
function tipOf(w: World, o: Own, at: number | null): "lid" | "test" | "wax" {
  const { all, hot } = w.s.lids!;
  if (all[hot].wet === 1) return "wax"; // it steams: now everybody knows
  if (at === null || all[at].wet === 1) return "lid";
  return o.wrong > 0 && all[at].soft < 0.1 ? "test" : "wax";
}
function soften(w: World, o: Own, i: number, by: number) {
  const s = w.s, q = s.lids!, soft = Math.min(1, q.all[i].soft + by), here = i === q.hot, pos = lidOf(w.rules.def, i).pos;
  s.lids = { ...q, all: q.all.map((x, n) => (n === i ? { ...x, soft } : x)) };
  if (soft < 1) return;
  w.events.push({ e: "lid", lid: i, who: here ? -1 : q.all[i].who, pos });
  if (s.goal?.kind === "lid") s.goal = null;
  o.now = -1;
  if (here) { o.found = true; s.opening = { ...s.opening!, ...lids.place!(w) }; return; }
  o.wrong++; o.yawn = YAWN;
  const { up, x } = frame(w.rules.def);
  for (let n = 0; n < GIFTS; n++) o.gifts.push(addThing(w, "sprinkle", add(add(pos, x, Math.cos(n * 1.05) * 0.7), up, 0.3 + Math.sin(n * 1.05) * 0.5), 0.3, n % 6).id);
}
/** The sprinkles fly to the rocket by themselves. */
function gifts(w: World, o: Own) {
  if (!o.gifts.length || o.yawn > YAWN - 0.4) return;
  const to = w.s.rocket.pos; o.gifts = o.gifts.filter((id) => w.s.things.some((t) => t.id === id));
  for (const t of w.s.things) if (o.gifts.includes(t.id)) t.pos = add(t.pos, norm(add(to, t.pos, -1)), 7 * STEP);
}
/** Where the rocket goes for a lid. */
export const beforeLid = (w: World, i: number): V3 => scale(lidGate(w.rules.def, i), GLOBE_R);
