/**
 * Autumn planet: the wind. Every big fire has three piles of leaves around it, one for each wind. The wind carries burning leaves to one of them: it smokes, and then it burns.
 * Water on a pile keeps it safe for good. Before the wind turns, the cap of the windmill swings to the next side, and whoever flies to the mill sees a mark on the next piles at any time.
 *
 * What nobody can see waits: a pile that is far from the rocket smokes a little and does not burn. So every fire can still be read when the rocket comes to it.
 */
import type { Fire, Input, LevelState, PlaceDef, V3 } from "../contract.ts";
import { GLOBE_R, STEP } from "../contract.ts";
import { put } from "./fires.ts";
import { flat, surfacePoint } from "./ground.ts";
import { angle, clamp01, cross, dist, norm, rotate, scale, tangent, toward } from "./math.ts";
import { fresh, met, miss, slower, type Patience } from "./patience.ts";
import { SEE_SIDE } from "./tuning.ts";
import type { Spot } from "./spray.ts";
import type { World } from "./world.ts";

/** A pile of leaves, on the ground. */
export const pilePos = (def: PlaceDef, i: number): V3 => surfacePoint(def, def.piles![i].dir);
/** The middle of the fire on the cap. Whoever taps any part of the mill means this place. */
export const millTop = (def: PlaceDef): V3 => scale(def.wind!.mill.dir, GLOBE_R + def.wind!.mill.high);
/** So near to its foot, a tap means the mill. The rocket flies around it. */
export const MILL_R = 2.6;
/** The rocket stands at the mill, metres along the ground, and from here it sees the marks. */
export const MILL_STOP = 4.2, ASK_R = 5;

/** Water flies this far to a pile: often the rocket has only to turn. */
export const PILE_STOP = 8;

/** Seconds: the wind swings to its new direction, the cap swings, and the marks come. */
const SWINGS = 1.2, CAP = 1.3, MARKS = 0.4;
/** So long the rocket looks at the marked pile, in seconds. */
const LOOKS = 3;
/** Seconds until leaves begin to fly, from smoke to flames: the first pile of the level, and the others. */
const LEAVES = 1.5, FIRST = 7, SMOKES = 4.5, COOLS = 4;
/** Farther away than this a pile only smokes a little. */
const SEES = 17, WAITS = 0.4;
/** Seconds of water that make a pile safe, and how near the water has to land. Flame lights it. */
const WETS = 0.5, NEAR = 1.7, LIGHTS = 1.6;
/** A pile that smokes this near takes the water of a player who has pointed at nothing. */
const REACH_PILE = 9, POINTS = 0.25;
/** A pile that burns: its size at first, and at most. */
const SMALL = 3.4, MOST = 4.2;
/** The picture of the mill comes with the first signs, until somebody has been there. */
const SHOWN = 2;
/** So many seconds without anything useful, and the picture of the leaves comes back. */
const QUIET = 4;

type Own = { /** Seconds since the wind turned. */ turned: number; signs: number; /** The rocket has been at the mill since the wind turned, and ever. */ asked: boolean; been: boolean; /** Somebody has made a pile safe, and none has burnt since. */ knows: boolean; /** The first pile is wet or burnt, or the wind has turned. */ later: boolean; /** The pile that a held button means, -1 without water, -2 none. */ held: number; /** Seconds since the marks came. */ marks: number; /** Leaves smoke and the player does nothing: the picture is back until no leaves smoke here. */ again: boolean; /** For whoever has lost two piles the next ones smoke longer. */ pace: Patience };
const own = (w: World) => w.own.wind as Own;

export function startWind(w: World) {
  const def = w.rules.def.wind!, n = def.axes.length, to = Math.floor(w.rnd() * n), next = (to + 1 + Math.floor(w.rnd() * (n - 1))) % n;
  w.own.wind = { turned: LEAVES, signs: 0, asked: false, been: false, knows: false, later: false, held: -1, marks: 0, again: false, pace: fresh() } satisfies Own;
  w.s.wind = { axis: def.axes[to], to, next, cap: 0, left: def.first, ask: 0 };
  w.s.piles = w.rules.def.piles!.map(() => ({ smoke: 0, wet: 0, burnt: false, next: 0 }));
}

/** The big fire that feeds this pile. */
const sourceOf = (w: World, i: number): Fire | undefined => w.s.fires[w.rules.def.piles![i].fire];
const open = (w: World, i: number) => { const p = w.s.piles![i]; return !p.burnt && p.wet < 1; };
/** The pile that the wind threatens at this fire now, or -1. */
export const dangerAt = (s: LevelState, def: PlaceDef, fire: number) => def.piles!.findIndex((p, i) => p.fire === fire && p.way === s.wind!.to && !s.piles![i].burnt && s.piles![i].wet < 1);

/**
 * The pile that the water means now: the tapped one, the one under the finger, or one that smokes near the nose.
 * A finger on a fire means the fire.
 */
export function pileSpot(w: World, input: Input): Spot | null {
  const s = w.s, def = w.rules.def, g = s.goal;
  if (!s.piles) return null;
  let i = g?.kind === "pile" ? g.id! : -1;
  if (input.at) {
    const at = input.at, all = s.piles.map((_, n) => n).filter((n) => open(w, n)).sort((a, b) => dist(pilePos(def, a), at) - dist(pilePos(def, b), at)), near = all[0];
    i = near !== undefined && dist(pilePos(def, near), at) < NEAR + 0.3 && s.fires.every((f) => f.size === 0 || dist(f.pos, at) > dist(pilePos(def, near), at)) ? near : -1;
  }
  if (i >= 0) return open(w, i) ? { pos: pilePos(def, i), r: NEAR, any: true, asked: true } : null;
  // Nobody has pointed at anything: the pile that smokes nearest to the rocket. A fire before the nose is stronger.
  if (g || input.at) return null;
  const o = own(w), of = (n: number) => flat(s.rocket.pos, pilePos(def, n)), smoking = s.piles.map((p, n) => ({ n, d: p.smoke > 0 && open(w, n) ? of(n) : 99 })).sort((a, b) => a.d - b.d)[0];
  // Water that begins while the nose points at a pile that smokes, in front of every fire, is for the pile until it is wet.
  if (!input.water) o.held = -1;
  else if (o.held === -1) o.held = smoking.d < REACH_PILE && angle(tangent(pilePos(def, smoking.n), norm(s.rocket.pos)), s.rocket.nose) < POINTS && s.fires.every((f) => f.size === 0 || flat(s.rocket.pos, f.pos) > smoking.d) ? smoking.n : -2;
  if (o.held >= 0 && open(w, o.held)) return { pos: pilePos(def, o.held), r: NEAR, any: true, asked: true };
  return smoking.d < REACH_PILE ? { pos: pilePos(def, smoking.n), r: NEAR, any: true } : null;
}

/** Leaves that smoke so near that the player can see them. */
const smokesHere = (w: World, i: number) => w.s.piles![i].smoke > 0 && open(w, i) && flat(w.s.rocket.pos, pilePos(w.rules.def, i)) < SEES;
/** At the mill, while nobody steers or sprays: the nearest pile that smokes now, and else the nearest one with a mark. The rocket turns to it for a moment. */
export function markedPile(w: World, input: Input): V3 | null {
  const s = w.s, o = w.own.wind as Own | undefined, def = w.rules.def;
  if (!o || o.marks <= 0 || o.marks > LOOKS || s.goal || input.touch || input.water || input.fire) return null;
  const all = s.piles!.map((p, i) => ({ pos: pilePos(def, i), now: smokesHere(w, i), on: p.next > 0 })).filter((p) => p.on || p.now).map((p) => ({ ...p, d: flat(s.rocket.pos, p.pos) })).sort((a, b) => Number(b.now) - Number(a.now) || a.d - b.d);
  return all[0]?.pos ?? null;
}

export function stepWind(w: World, touch: { tool: "water" | "fire"; at: V3; power: number } | null) {
  const s = w.s, o = own(w), def = w.rules.def, burns = s.fires.some((f) => f.size > 0);
  o.turned += STEP;
  blow(w, o, burns);
  const mill = millTop(def), here = burns && flat(s.rocket.pos, mill) < ASK_R, was = s.wind!.ask;
  o.marks = here ? o.marks + STEP : 0;
  if (here && was === 0) w.events.push({ e: "ask", pos: mill });
  if (here) o.asked = o.been = true;
  // Whoever has asked keeps the marks until the wind turns.
  const ask = here || (was > 0 && o.asked && burns) ? Math.min(1, was + STEP / MARKS) : 0;
  s.wind = { ...s.wind!, ask, cap: ask > 0 ? Math.min(1, s.wind!.cap + STEP / CAP) : s.wind!.cap };

  s.piles = s.piles!.map((p, i) => {
    const { fire, way } = def.piles![i], big = sourceOf(w, i), pos = pilePos(def, i), far = flat(s.rocket.pos, pos);
    const mark = ask > 0 && way === s.wind!.next && !!big?.size && open(w, i) ? 1 : 0, next = toward(p.next, mark, STEP / MARKS);
    if (p.burnt || p.wet === 1) return next === p.next ? p : { ...p, next };
    const hit = touch && dist(touch.at, pos) < NEAR ? touch : null, wet = hit?.tool === "water" ? Math.min(1, p.wet + (STEP * hit.power) / WETS) : p.wet;
    if (wet === 1) { o.knows = o.later = true; met(o.pace); w.events.push({ e: "pileWet", pile: i, pos }); return { ...p, next: 0, smoke: 0, wet }; }
    const blown = way === s.wind!.to && !!big?.size && o.turned >= LEAVES && !w.burns.get(big.id)?.air, lit = hit?.tool === "fire";
    let smoke = p.smoke;
    if (lit) smoke += STEP / LIGHTS;
    else if (hit) smoke -= STEP / WETS;
    else if (blown && (far < SEES || smoke < WAITS)) smoke += STEP / (o.later ? SMOKES : FIRST) / w.tune.growSlow / slower(o.pace);
    else if (!blown) smoke -= STEP / COOLS;
    smoke = clamp01(smoke);
    if (smoke > 0 && p.smoke === 0) w.events.push({ e: "pileSmoke", pile: i, pos });
    if (smoke === 1) {
      o.knows = false; o.later = true; if (!lit) miss(o.pace);
      const f = put(w, def.piles![i].dir, SMALL, fire, { most: MOST });
      s.fires = [...s.fires, f]; w.events.push({ e: "pileBurn", pile: i, pos });
      return { smoke: 1, wet: 0, burnt: true, next: 0 };
    }
    return smoke === p.smoke && next === p.next && wet === p.wet ? p : { ...p, smoke, wet, next };
  });
  s.tip = tipNow(w, o, burns);
}

function blow(w: World, o: Own, burns: boolean) {
  const s = w.s, def = w.rules.def.wind!, was = s.wind!, axes = def.axes;
  let { axis, to, next, cap, left } = was;
  if (burns) left -= STEP;
  if (left <= def.sign && was.left > def.sign) { o.signs++; w.events.push({ e: "windSign", to: next, pos: millTop(w.rules.def) }); }
  if (left <= def.sign) cap = Math.min(1, cap + STEP / CAP);
  if (left <= 0) {
    to = next; next = (to + 1 + Math.floor(w.rnd() * (axes.length - 1))) % axes.length; left = def.every; cap = 0;
    o.turned = 0; o.asked = false; o.later = true;
    w.events.push({ e: "windTurn", to });
    s.wind = { axis, to, next, cap, left, ask: 0 };
    return;
  }
  const off = angle(axis, axes[to]);
  if (off > 1e-4) axis = off < 0.02 ? axes[to] : norm(rotate(axis, norm(cross(axis, axes[to])), Math.min(off, (2.1 / SWINGS) * STEP)));
  s.wind = { ...was, axis, to, next, cap, left };
}

/** So far away a fire fills no picture any more, metres along the ground. */
const FAR = 15;
/** In front of the camera, and not beyond the horizon. */
function inPicture(w: World, at: V3): boolean {
  const r = w.s.rocket, up = norm(r.pos), d = flat(up, at);
  return d < 3 || (d < FAR && angle(tangent(at, up), tangent(r.view ?? r.nose, up)) < SEE_SIDE);
}
/** One picture at a time: the mill while its cap swings for the first times, and else the pile that smokes near the rocket. */
function tipNow(w: World, o: Own, burns: boolean): World["s"]["tip"] {
  const s = w.s, def = w.rules.def, smokes = s.piles!.some((_, i) => smokesHere(w, i));
  o.again = smokes && (o.again || (s.idle ?? 0) > QUIET);
  if (!burns) return null;
  if (s.wind!.left <= def.wind!.sign && o.signs <= SHOWN && !o.been) return "mill";
  // One order at a time: while a fire burns in the picture, it is the fire.
  if (smokes && (!o.knows || o.again) && !s.fires.some((f) => f.size > 0 && inPicture(w, f.pos))) return "pile";
  return null;
}
