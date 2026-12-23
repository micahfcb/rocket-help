/** Steering across a path or in front of a boss: the rocket goes to the finger, or to a tapped thing, within its speed. Keys push it. */
import type { Input } from "../contract.ts";
import { STEP } from "../contract.ts";
import { clamp, ease } from "./math.ts";

export type Across = { x: number; y: number; vx: number; vy: number; tx?: number; ty?: number };
const KEY_SPEED = 15;

export function steerAcross(a: Across, input: Input, gain: number, halfX: number, halfY: number, maxSpeed = 30, to: [number, number] | null = null) {
  a.tx ??= a.x; a.ty ??= a.y;
  if (to) { a.tx = to[0]; a.ty = to[1]; }
  const hx = input.hold?.[0] ?? 0, hy = input.hold?.[1] ?? 0;
  // The goal stops at the edge. So a finger that comes back moves the rocket at once.
  a.tx = clamp(a.tx + input.dx * gain + hx * KEY_SPEED * STEP, -halfX, halfX);
  a.ty = clamp(a.ty + input.dy * gain + hy * KEY_SPEED * STEP, -halfY, halfY);
  const k = ease(15, STEP), x = a.x, y = a.y, most = maxSpeed * STEP;
  let mx = (a.tx - x) * k, my = (a.ty - y) * k;
  const l = Math.hypot(mx, my);
  if (l > most) { mx *= most / l; my *= most / l; }
  a.x += mx; a.y += my;
  a.vx = mx / STEP; a.vy = my / STEP;
}
