/**
 * The pink tree: balls of silver glass that show a fire too. The picture has no smoke and no light, and that is how to tell it from the real one.
 *
 * Outside a mirror stands on the snow beside its fire. In the last mirror ball two pictures are in the wall (phases/ball.ts). Both work the same:
 *  - A tap on a mirror flies there, and water there washes the picture away. After a while it is back. So a wrong guess helps too: one picture less.
 *  - A held button takes the nearest flame, real or not. It washes pictures away first, and then it stays on the real fire. So it wins too, only later.
 *  - A finger on the real fire always means the real fire.
 */
import type { Fire, Input, V3 } from "../contract.ts";
import { GLOBE_R, STEP } from "../contract.ts";
import { byHand, fireAt } from "./goal.ts";
import { surfacePoint } from "./ground.ts";
import { add, dist, norm, toward, turn } from "./math.ts";
import type { Ground, Spot, Touch } from "./spray.ts";
import { LOOK_R, REACH, SEE_R, SEE_SIDE } from "./tuning.ts";
import type { World } from "./world.ts";

/** The middle of a ball over the snow, and the radius of the ball. */
export const MIRROR_HIGH = 1.2, MIRROR_R = 1.2;
/** Seconds of water until the glass is empty, and until the picture is back. */
const WASH = 0.5, REST = 10;
/** A finger this near to a mirror means it. */
const MEANS = 1.7;
/** Metres: from here the picture explains it. */
const TELLS = 14;
/** So many seconds of water on the real fire, and the player knows which one it is. */
const KNOWS = 0.6;
/** Like a fire: the rocket stops here. */
export const MIRROR_STOP = REACH - 0.3;

type Own = { /** The mirror under the water, or -1. */ now: number; /** This stream is on the real fire already, and stays there. */ real: boolean; /** Seconds of water on a real one. */ right: number; knows: boolean };
const own = (w: World) => (w.own.mirrors ??= { now: -1, real: false, right: 0, knows: false }) as Own;

/** The fire that this mirror shows, or undefined when it is out. */
export const shownBy = (w: World, i: number): Fire | undefined => {
  const from = w.s.phase === "inside" ? 0 : w.rules.def.mirrors![i].fire;
  return w.s.fires.find((f) => f.size > 0 && f.source === from && !w.burns.get(f.id)?.spark);
};
/** There is a picture in it that water can wash away. */
export const shows = (w: World, i: number) => !!shownBy(w, i) && w.s.mirrors![i].rest === 0 && w.s.mirrors![i].on > 0.2;

export const mirrorsOutside = (w: World) => w.rules.def.mirrors!.map(({ dir }) => { const p = surfacePoint(w.rules.def, dir); return { pos: add(p, norm(p), MIRROR_HIGH), wash: 0, rest: 0, on: 1 }; });
export function startMirrors(w: World) { w.s.mirrors = mirrorsOutside(w); w.own.mirrors = undefined; }

/** The mirror with a picture under a finger, or -1. A flame that is nearer comes first. */
export function mirrorAt(w: World, at: V3): number {
  let best = -1, least = Math.min(MEANS, ...w.s.fires.filter((f) => f.size > 0).map((f) => dist(f.pos, at)));
  w.s.mirrors?.forEach((m, i) => { const d = dist(m.pos, at); if (d < least && shows(w, i)) { least = d; best = i; } });
  return best;
}

/** The mirror that the water goes to now. Without one it goes to a fire, as everywhere. */
export function mirrorSpot(w: World, input: Input, ground: Ground): Spot | null {
  const s = w.s, o = own(w), goal = s.goal?.kind === "mirror" ? s.goal.id! : -1;
  const spot = (i: number): Spot => ({ pos: s.mirrors![i].pos, r: MIRROR_R + 0.6, any: true, asked: true });
  const asked = goal >= 0 ? goal : input.at ? mirrorAt(w, input.at) : -1;
  // Without water it only looks there.
  if (!input.water || w.dry) { o.now = -1; o.real = false; return asked >= 0 && shows(w, asked) ? spot(asked) : null; }
  if (asked >= 0) { o.now = shows(w, asked) ? asked : -1; o.real = false; return o.now < 0 ? null : spot(o.now); }
  // Whoever points at the real one, or taps it, gets the real one.
  if (s.goal?.kind === "fire" || (input.at && fireAt(s, input.at))) { o.now = -1; o.real = true; return null; }
  if (o.now >= 0 && shows(w, o.now)) return spot(o.now);
  o.now = -1;
  if (o.real && s.fires.some((f) => f.size > 0 && f.wet > 0.05)) return null;
  // The flame that is the least trouble to reach, real or not. Whoever steers means the one before the nose.
  const free = !s.goal && !byHand(input), side = free ? 2 : 6, turned = turn(s.rocket.nose, s.rocket.view ?? s.rocket.nose, s.rocket.up);
  const cost = (p: V3) => { const at = ground.see(p); return at.d < (free ? LOOK_R : REACH + 3) || (free && at.d < SEE_R && Math.abs(at.b - turned) < SEE_SIDE) ? at.d + Math.abs(at.b) * side : Infinity; };
  let least = Math.min(Infinity, ...s.fires.filter((f) => f.size > 0 && !w.burns.get(f.id)?.air).map((f) => cost(f.pos)));
  s.mirrors!.forEach((m, i) => { if (!shows(w, i)) return; const c = cost(m.pos); if (c < least) { least = c; o.now = i; } });
  o.real = o.now < 0;
  return o.now < 0 ? null : spot(o.now);
}

/** Runs after the water. `still`: the pictures have to stay away for now. */
export function stepMirrors(w: World, touch: Touch) {
  const s = w.s, o = own(w);
  s.mirrors = s.mirrors!.map((m, i) => {
    const lit = !!shownBy(w, i), on = o.now === i && touch?.tool === "water" && dist(touch.at, m.pos) < MIRROR_R + 0.6;
    let { wash, rest } = m;
    if (rest > 0) {
      rest = Math.max(0, rest - STEP);
      if (rest === 0) { wash = 0; if (lit) w.events.push({ e: "mirrorBack", mirror: i, pos: m.pos }); }
    } else {
      wash = on ? Math.min(1, wash + (STEP * touch!.power) / WASH) : Math.max(0, wash - STEP / 2);
      if (wash === 1) {
        rest = REST; o.now = -1; o.knows = false; o.right = 0; w.events.push({ e: "mirrorWet", mirror: i, pos: m.pos });
        if (s.goal?.kind === "mirror" && s.goal.id === i) s.goal = null;
      }
    }
    return { pos: m.pos, wash, rest, on: toward(m.on, lit && rest === 0 ? 1 : 0, STEP * (lit ? 2.5 : 1)) };
  });
  const shown = s.mirrors.map((_, i) => shownBy(w, i)).filter((f) => f) as Fire[];
  if (shown.some((f) => f.wet > 0.3)) { o.right += STEP; if (o.right > KNOWS) o.knows = true; }
  const far = (p: V3) => (s.phase === "inside" ? dist(p, s.rocket.pos) : Math.acos(Math.min(1, norm(p).reduce((a, x, n) => a + x * norm(s.rocket.pos)[n], 0))) * GLOBE_R);
  if (shown.length) s.tip = !o.knows && shown.some((f) => far(f.pos) < TELLS) ? "mirror" : null;
}
/** The pictures are all back at once: the ball turns. */
export function freshMirrors(w: World) { const o = own(w); o.now = -1; o.knows = false; o.right = 0; w.s.mirrors = w.s.mirrors!.map((m) => ({ ...m, wash: 0, rest: 0 })); }
