/** A scripted hand: it points at places, a little wrong and with a limited speed, or it taps them. */
import type { Input, LevelState, V3 } from "../../contract.ts";
import { GLOBE_R, STEP } from "../../contract.ts";
import { add, cross, dist, dot, norm, rotate, scale, tangent } from "../math.ts";
import type { Rnd } from "../rng.ts";

export type Hand = {
  /** Finger speed in screen heights per second. */
  speed: number;
  /** Wrong direction, in radians, and wrong distance, in metres. */
  wrong: number;
  rnd: Rnd;
  x: number; y: number; down: boolean; lift: number;
  drift: number; off: number; clock: number;
  /** Only taps and lets go, instead of holding. One of `misses` taps lands beside the thing. */
  taps: boolean; misses: number; wait: number;
};
export const createHand = (speed: number, wrong: number, rnd: Rnd, taps = false): Hand =>
  ({ speed, wrong, rnd, x: 0, y: 0, down: false, lift: 0, drift: 0, off: 0, clock: 0, taps, misses: 0.2, wait: 0 });

export const blank = (): Input => ({ dx: 0, dy: 0, water: false, fire: false, slots: [false, false, false], launch: false, touch: false });

function wobble(h: Hand) {
  h.clock -= STEP;
  if (h.clock > 0) return;
  h.clock = 0.35;
  h.drift = h.rnd.range(-1, 1) * h.wrong;
  h.off = h.rnd.range(-1, 1) * h.wrong * 2.5;
}

export function letGo(h: Hand) { h.down = false; h.x = h.y = 0; }

/** Where a point lies, seen from the rocket: metres along the ground, and the angle on the screen (right is positive). */
export function bearing(s: LevelState, to: V3): { d: number; b: number; off: number } {
  const r = s.rocket, view = r.view ?? r.nose;
  if (s.phase === "inside") {
    const v: V3 = [to[0] - r.pos[0], 0, to[2] - r.pos[2]], d = Math.hypot(v[0], v[2]), n = norm(v);
    return { d, b: side(n, view, r.up), off: side(n, r.nose, r.up) };
  }
  const up = norm(r.pos), dir = norm(to), way = tangent(dir, up);
  return { d: Math.acos(Math.min(1, Math.max(-1, dot(up, dir)))) * GLOBE_R, b: side(way, view, up), off: side(way, r.nose, up) };
}
const side = (way: V3, ahead: V3, up: V3) => Math.atan2(dot(way, cross(ahead, up)), dot(way, ahead));

/** Farther than this along the ground nothing can be seen. */
const HORIZON = 13;

/** Flies over the ground toward a point and stops `stop` metres before it. Returns true when it is there and looks at it. */
export function flyTo(h: Hand, s: LevelState, input: Input, to: V3, stop: number): boolean {
  wobble(h);
  const at = bearing(s, to), left = at.d - stop, fire = stop > 4;
  if (left < (fire ? 1.4 : 0.9) && (Math.abs(at.off) < 0.5 + h.wrong || !fire)) { letGo(h); return true; }
  // A place on the ground: the thing itself, or the way to it at the edge of the planet.
  const r = s.rocket, flat = s.phase === "inside", up: V3 = flat ? [0, 1, 0] : norm(r.pos), way = flat ? norm([to[0] - r.pos[0], 0, to[2] - r.pos[2]]) : tangent(norm(to), up);
  const d = Math.min(at.d, HORIZON), turned = rotate(way, up, at.d > HORIZON ? h.drift : h.drift * 0.4);
  const ground = (m: number): V3 => (flat ? [r.pos[0] + turned[0] * m, to[1], r.pos[2] + turned[2] * m] : scale(norm(add(scale(up, Math.cos(m / GLOBE_R)), turned, Math.sin(m / GLOBE_R))), Math.hypot(...to)));
  if (h.taps) {
    h.wait -= STEP;
    if (h.wait > 0) return false;
    // It waits and looks where the rocket goes.
    const goal = s.goal;
    if (goal && dist(goal.pos, to) < 1.5) return false;
    h.wait = h.rnd.range(0.7, 1.3);
    input.tap = at.d < HORIZON + 4 && h.rnd() > h.misses ? to : ground(d + h.rnd.range(-1.5, 1.5));
    return false;
  }
  h.down = true;
  input.touch = true; input.at = ground(Math.max(1, d + (at.d > HORIZON ? 0 : h.off * 0.5)));
  return false;
}

/** The finger goes across the path or the arena to a place, and the rocket follows it. */
export function dragTo(h: Hand, s: LevelState, input: Input, x: number, y: number, gain: number) {
  wobble(h);
  const r = s.rocket, climb = s.phase === "climb", ry = climb ? r.pos[2] : r.pos[1], gx = x + h.off, gy = y + h.off * 0.6;
  if (Math.hypot(gx - r.pos[0], gy - ry) < 0.35 + h.wrong) { letGo(h); return; }
  const place = (px: number, py: number): V3 => (climb ? [px, r.pos[1], py] : [px, py, 0]);
  if (h.taps) {
    h.wait -= STEP;
    if (h.wait > 0) return;
    h.wait = h.rnd.range(0.5, 0.9);
    input.tap = place(gx, gy);
    return;
  }
  if (!h.down) { h.down = true; h.x = r.pos[0]; h.y = ry; }
  const dx = gx - h.x, dy = gy - h.y, l = Math.hypot(dx, dy), most = h.speed * gain * 0.4 * STEP, k = l > most ? most / l : 1;
  h.x += dx * k; h.y += dy * k;
  input.touch = true; input.at = place(h.x, h.y);
}
