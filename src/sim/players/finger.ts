/** A scripted hand: it steers only through finger moves with a limited speed, like a person. */
import type { Input, LevelState, V3 } from "../../contract.ts";
import { GLOBE_R, STEP } from "../../contract.ts";
import { cross, dot, norm, tangent } from "../math.ts";
import type { Rnd } from "../rng.ts";

export type Hand = {
  /** Finger speed in screen heights per second. */
  speed: number;
  /** Wrong direction, in radians, and wrong distance, in metres. */
  wrong: number;
  rnd: Rnd;
  x: number; y: number; down: boolean; lift: number;
  drift: number; off: number; clock: number;
};
export const createHand = (speed: number, wrong: number, rnd: Rnd): Hand =>
  ({ speed, wrong, rnd, x: 0, y: 0, down: false, lift: 0, drift: 0, off: 0, clock: 0 });

export const blank = (): Input => ({ dx: 0, dy: 0, water: false, fire: false, slots: [false, false, false], launch: false, touch: false });

function wobble(h: Hand) {
  h.clock -= STEP;
  if (h.clock > 0) return;
  h.clock = 0.35;
  h.drift = h.rnd.range(-1, 1) * h.wrong;
  h.off = h.rnd.range(-1, 1) * h.wrong * 2.5;
}

/** Moves the finger toward a place relative to its start, no faster than the hand can. */
function reach(h: Hand, input: Input, x: number, y: number) {
  if (!h.down) { h.down = true; h.x = h.y = 0; }
  const dx = x - h.x, dy = y - h.y, l = Math.hypot(dx, dy), most = h.speed * STEP, k = l > most ? most / l : 1;
  input.dx = dx * k; input.dy = dy * k; input.touch = true;
  h.x += input.dx; h.y += input.dy;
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

/** Flies over the ground toward a point and stops `stop` metres before it. Returns true when it is there and looks at it. */
export function flyTo(h: Hand, s: LevelState, input: Input, to: V3, stop: number): boolean {
  wobble(h);
  const at = bearing(s, to), b = at.b + h.drift, left = at.d - (stop + h.off * 0.5);
  let p = Math.max(-0.3, Math.min(1, left / 6)) * 0.12;
  const there = left < 0.9 && left > -1.6, looks = Math.abs(at.off) < 0.4 + h.wrong;
  if (there && (looks || stop < 1.5)) { letGo(h); return true; }
  if (Math.abs(p) < 0.03) p = p < 0 && Math.abs(b) < 0.5 ? -0.03 : 0.03;
  reach(h, input, Math.sin(b) * Math.abs(p), Math.cos(b) * p);
  return false;
}

/** Drags the rocket across the path or the arena toward a place, in strokes. */
export function dragTo(h: Hand, s: LevelState, input: Input, x: number, y: number, gain: number) {
  wobble(h);
  if (h.lift > 0) { h.lift -= STEP; return; }
  const r = s.rocket, up = s.phase === "climb" ? r.pos[2] : r.pos[1];
  const ex = x + h.off - r.pos[0], ey = y + h.off * 0.6 - up;
  if (Math.hypot(ex, ey) < 0.35 + h.wrong) return;
  if (Math.hypot(h.x, h.y) > 0.5) { letGo(h); h.lift = 0.2; return; }
  // Slower near the goal: the rocket follows the finger with a short delay.
  reach(h, input, h.x + (ex / gain) * 0.14, h.y + (ey / gain) * 0.14);
}
