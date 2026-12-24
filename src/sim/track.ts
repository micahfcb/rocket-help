/**
 * The road of the race track. One owner of its shape for the rules AND the picture: the cars, the lights, the looping and the mesh of the road all ask `roadAt`.
 * All places on it are metres from its start, in the direction in which the cars drive.
 */
import type { Dir, PlaceDef, V3 } from "../contract.ts";
import { GLOBE_R } from "../contract.ts";
import { surfacePoint } from "./ground.ts";
import { add, angle, cross, norm, scale, smooth, tangent } from "./math.ts";

type Track = NonNullable<PlaceDef["track"]>;
type Shape = Pick<Track, "swing" | "round" | "turn">;
const POINTS = 1440, ROUND = Math.PI * 2, RAD = Math.PI / 180;

/** The road at `t`, 0 to 1 once around. */
function bend(k: Shape, t: number): Dir {
  const a = t * ROUND, lon = a - k.round * Math.sin(6 * a) + k.turn * RAD, lat = k.swing * RAD * Math.sin(3 * a);
  return [Math.sin(lon) * Math.cos(lat), Math.sin(lat), Math.cos(lon) * Math.cos(lat)];
}
const known = new Map<string, { dirs: Dir[]; far: number[] }>();
/** The road in small steps, with the metres to each. */
function steps(k: Shape) {
  const key = `${k.swing}/${k.round}/${k.turn}`; let all = known.get(key);
  if (!all) {
    const dirs = Array.from({ length: POINTS + 1 }, (_, i) => bend(k, (i % POINTS) / POINTS)), far = [0];
    for (let i = 1; i <= POINTS; i++) far.push(far[i - 1] + angle(dirs[i - 1], dirs[i]) * GLOBE_R);
    known.set(key, all = { dirs, far });
  }
  return all;
}
/** Metres of one lap. */
export const lapOf = (k: Shape) => steps(k).far[POINTS];
/** A place on the road between 0 and one lap. */
export const onLap = (k: Shape, m: number) => { const lap = lapOf(k); return ((m % lap) + lap) % lap; };
/** Metres from `a` forward to `b`. */
export const ahead = (k: Shape, a: number, b: number) => onLap(k, b - a);
/** The metres at `t`, 0 to 1 once around: for the descriptions of places. */
export const metresAt = (k: Shape, t: number) => steps(k).far[Math.round(((t % 1) + 1) % 1 * POINTS)];

/** The direction on the ball at `m` metres. */
export function roadDir(k: Shape, m: number): Dir {
  const { dirs, far } = steps(k), x = onLap(k, m); let lo = 0, hi = POINTS;
  while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (far[mid] <= x) lo = mid; else hi = mid; }
  const p = (x - far[lo]) / (far[hi] - far[lo]);
  return norm(add(scale(dirs[lo], 1 - p), dirs[hi], p));
}
/** A place on the road: on the ball, on the ground, and the direction in which the cars drive there. */
export function roadAt(def: PlaceDef, m: number): { dir: Dir; pos: V3; way: V3 } {
  const k = def.track!, dir = roadDir(k, m);
  return { dir, pos: surfacePoint(def, dir), way: tangent(add(roadDir(k, m + 0.3), roadDir(k, m - 0.3), -1), dir) };
}
/** The nearest place on the road, in metres, and how far away it is. */
export function nearRoad(k: Shape, dir: Dir): { m: number; d: number } {
  const { dirs, far } = steps(k); let best = 0, d = Infinity;
  for (let i = 0; i < POINTS; i += 4) { const a = angle(dirs[i], dir); if (a < d) { d = a; best = i; } }
  return { m: far[best], d: d * GLOBE_R };
}
/** The middle of the lamp case of a light, over the road. */
export const lightOf = (def: PlaceDef, i: number): V3 => { const p = roadAt(def, def.track!.lights[i]).pos; return add(p, norm(p), def.track!.high); };

/** Metres beside the road, on the left of the cars: here the looping stands, and no car drives through it. */
export const LOOP_BESIDE = 3.5;
/** The lane of the looping, beside the road at `m` metres: the way of the rocket to it. */
export function laneAt(def: PlaceDef, m: number): { dir: Dir; pos: V3; way: V3 } { const d = laneDir(def.track!, m); return { dir: d, pos: surfacePoint(def, d), way: tangent(add(laneDir(def.track!, m + 0.3), laneDir(def.track!, m - 0.3), -1), d) }; }
/** Only its direction on the ball: for the descriptions of places. */
export function laneDir(k: Shape, m: number): Dir { const dir = roadDir(k, m), way = tangent(add(roadDir(k, m + 0.3), roadDir(k, m - 0.3), -1), dir); return norm(add(dir, cross(dir, way), Math.tan(LOOP_BESIDE / GLOBE_R))); }

/** The looping: its radius, and how far its way out lies beside its way in. The rocket flies this far inside the ring. */
export const LOOP_R = 3.4, LOOP_ASIDE = 1.7;
const IN_LOOP = 0.9;
/** The rocket in the looping, 0 to 1 once around. It stands on the road and turns up and back, as a car does. */
export function loopAt(def: PlaceDef, p: number): { pos: V3; nose: V3; up: V3 } {
  const { pos, dir, way } = laneAt(def, def.track!.loop), side = cross(way, dir), a = p * ROUND, r = LOOP_R - IN_LOOP;
  const mid = add(add(pos, dir, LOOP_R), side, LOOP_ASIDE * (smooth(p) - 0.5)), out = add(scale(dir, -Math.cos(a)), way, Math.sin(a));
  return { pos: add(mid, out, r), nose: norm(add(scale(way, Math.cos(a)), dir, Math.sin(a))), up: scale(out, -1) };
}
