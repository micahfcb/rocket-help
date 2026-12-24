/**
 * Autumn planet, the last fire: the round gallery high on the windmill. It is the phase "inside" without a tunnel. The fire burns on the cap in the middle, and four sails turn before it, always on the side of the rocket.
 * Water passes between two sails. Water on a sail pushes the mill, and the gaps get shorter for a while. After two sails in the water the mill is too tired for that: it turns slower, and the gaps are longer than at first. In the end the sails run free, and one great gust carries the rocket up.
 */
import type { V3 } from "../../contract.ts";
import { STEP } from "../../contract.ts";
import { CAVE_FLOOR, CAVE_HOVER, caveZ } from "../cave.ts";
import { clamp01, ease, mix, norm, smooth, tangent, toward } from "../math.ts";
import { fresh, met, miss, slower, type Patience } from "../patience.ts";
import { fall, fling } from "./deck.ts";
import { go, type World } from "../world.ts";

/** The rocket begins this far from the middle, and never comes nearer than CAP_R: there is the cap. */
const START = 7.5;
export const CAP_R = 4;
const QUARTER = Math.PI / 2;
/** Seconds for a quarter turn, calm and pushed. Radians to each side of the upright sail in which it covers the fire, and the soft edge of the gap. */
const CALM = 2.4, FAST = 1, COVERS = 0.3, COVERS_FAST = 0.5, EDGE = 0.12;
/** A sail before the fire lets this much water through. Seconds of water on it until the mill runs fast, and until it is calm again. */
const THROUGH = 0.12, PUSHES = 0.9, CALMS = 2;
/** The cap follows the rocket, radians per second. Who is faster, and more than BESIDE beside the sails, has a free way for a moment. */
const FOLLOWS = 1.1, BESIDE = 0.75;
/** The end, in seconds: the sails run free, the gust comes, and the rocket flies on. */
const GUST = 1.3, ON_TOP = 4.1, LEAVES = 5;
const HIGH = 8;

type Own = { drops: Map<number, V3>; /** Water has gone through the gap for so long: the player has understood it. */ knows: number; /** Water is on a sail now. */ hits: boolean; pace: Patience };
const own = (w: World) => w.own.mill as Own;

export function enterMill(w: World) {
  w.s.rocket.pos = [0, CAVE_FLOOR + CAVE_HOVER, caveZ(w.rules.def) + START];
  w.s.mill = { turn: 0.4, speed: 0, face: 0, gap: 1, free: 0 };
  w.own.mill = { drops: new Map(), knows: 0, hits: false, pace: fresh() } satisfies Own;
}
const sideOf = (w: World) => { const r = w.s.rocket.pos; return Math.atan2(r[0], r[2] - caveZ(w.rules.def)); };
const off = (a: number, b: number) => Math.atan2(Math.sin(a - b), Math.cos(a - b));

/** Runs before the water. */
export function turnMill(w: World) {
  const s = w.s, m = s.mill!, side = off(sideOf(w), m.face), face = m.face + Math.max(-FOLLOWS * STEP, Math.min(FOLLOWS * STEP, side));
  const turn = (m.turn + (QUARTER / ((CALM + (FAST - CALM) * m.speed) * slower(own(w).pace))) * STEP) % (Math.PI * 2), from = Math.abs(((turn + QUARTER / 2) % QUARTER) - QUARTER / 2);
  const covers = COVERS + (COVERS_FAST - COVERS) * m.speed, gap = Math.abs(side) > BESIDE ? 1 : smooth((from - covers) / EDGE + 0.5);
  s.mill = { ...m, turn, face, gap };
}
/** How much of the water gets to the fire on the cap. */
export const gapPower = (w: World) => (w.s.phase === "inside" && w.s.mill ? THROUGH + (1 - THROUGH) * w.s.mill.gap : 1);

/** Runs after the water: `wet` when it flies toward the cap. */
export function pushMill(w: World, wet: boolean) {
  const s = w.s, m = s.mill!, o = own(w), on = wet && m.gap < 0.5;
  if (on && !o.hits) miss(o.pace); else if (wet && m.gap > 0.5 && o.hits) o.pace.missed = Math.min(o.pace.missed, 1);
  o.hits = on || (o.hits && m.gap < 0.5);
  const push = on && o.pace.steps === 0;
  s.mill = { ...m, speed: toward(m.speed, push ? 1 : 0, STEP / (push ? PUSHES : CALMS)) };
  if (wet && m.gap > 0.5) o.knows += STEP;
  if (on && m.speed > 0.8) o.knows = 0;
  s.tip = o.knows < 1.2 && s.fires[0].size > 0 ? "gap" : null;
}

/** The great wind. */
export function leaveMill(w: World) {
  const s = w.s, r = s.rocket, t = s.t, was = t - STEP, low = CAVE_FLOOR + CAVE_HOVER, o = own(w), cz = caveZ(w.rules.def), m = s.mill!, free = smooth(t / GUST);
  s.mill = { ...m, speed: 1, gap: 1, free, turn: (m.turn + (1.5 + 9 * free) * STEP) % (Math.PI * 2) };
  if (was <= GUST && t > GUST) { w.events.push({ e: "gust", pos: [0, CAVE_FLOOR, cz] }); fling(w, o.drops, [r.pos[0], CAVE_FLOOR + 1, r.pos[2]]); }
  const up = smooth((t - GUST) / 1.6), away = Math.max(0, t - ON_TOP), y = low + HIGH * up + (up === 1 ? 0.3 * Math.sin((t - GUST) * 4) : 0) + 14 * away * away;
  // Once around the mill, in the leaves.
  const a = sideOf(w) + 0.9 * up * STEP, far = Math.hypot(r.pos[0], r.pos[2] - cz), to = mix(r.pos, [Math.sin(a) * far, y, cz + Math.cos(a) * far], ease(20, STEP));
  r.pos = [to[0], t < GUST ? r.pos[1] + (y - r.pos[1]) * ease(4, STEP) : y, to[2]];
  const k = smooth(away / 0.5), view = r.view!; r.nose = norm([view[0] * (1 - k), k + 0.02, view[2] * (1 - k) - 0.02]); r.up = tangent(k > 0 ? [-view[0], 1 - k, -view[2]] : [0, 1, 0], r.nose);
  r.speed = up > 0 && up < 1 ? 8 : 1 + 28 * away; r.bank += (0.5 * clamp01(up * 2) * (1 - k) - r.bank) * ease(3, STEP);
  fall(w, o.drops, t > GUST + 0.5);
  if (t >= LEAVES) go(w, "bossIntro");
}
