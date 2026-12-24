/**
 * Steering with one thumb over the ground, on the globe and in the cave.
 *
 * The finger is a stick that begins wherever it touches: its distance from that place gives direction and speed,
 * relative to the screen. "Drag toward the thing" is the whole rule. The start point trails behind a finger that
 * goes too far, so a change of direction answers at once. Letting go brakes to a safe hover.
 *
 * The view turns after the flight direction, at a rate that falls to nothing when the finger points up the screen or
 * straight down. So there is no spin, and the camera never flips. All directions are vectors along the ground that
 * are carried with the rocket: there is no north, and no pole.
 *
 * Compared with a car (turn and throttle) and with a direct drag in tests/lab/steer-lab.ts.
 */
import type { Input, V3 } from "../contract.ts";
import { add, clamp, cross, dot, ease, len, norm, rotate, scale, tangent, turn } from "./math.ts";

export const STICK_R = 0.13; // screen heights from the start point to full speed: about 14 mm on the tablet
const DEAD = 0.012;
/** While hovering, the nose points this far to the side of "up on the screen", in radians. */
const QUARTER = 0.5;

/** While pointing, the view turns slower: else the planet turns away under a finger that rests at the side. */
const POINT_TURN = 0.4;
/** Metres per second for each metre that is left. */
const SOFT = 2.4;
const GLIDE = 4, GLIDE_ON = 9; // metres per second, before the brake: back from the flames, and on to a fire

export type FlySpec = { speed: number; push: number; brake: number; viewRate: number; noseRate: number; /** While it hovers, the view keeps the thing ahead on the right of the picture. Without it: on the side where it was. */ right?: boolean; /** While it hovers, the view looks straight along the nose. */ ahead?: boolean };
export const GLOBE_FLY: FlySpec = { speed: 12, push: 5.5, brake: 7, viewRate: 1.35, noseRate: 9 };

export type Flyer = {
  /** The finger, from the place where it touched, in screen heights. */
  stick: [number, number];
  /** Metres per second along the ground. */
  vel: V3;
  nose: V3;
  view: V3;
  bank: number;
  /** 0 to 1: how much the player steers now. */
  effort: number;
};

export const createFlyer = (view: V3): Flyer =>
  ({ stick: [0, 0], vel: [0, 0, 0], nose: [...view], view: [...view], bank: 0, effort: 0 });

/** Reads the finger or the keys as a stick: direction and strength, 0 to 1. */
export function readStick(f: { stick: [number, number] }, input: Input): [number, number] {
  if (input.hold && (input.hold[0] || input.hold[1])) {
    const l = Math.max(1, Math.hypot(input.hold[0], input.hold[1]));
    f.stick[0] = f.stick[1] = 0;
    return [input.hold[0] / l, input.hold[1] / l];
  }
  if (!input.touch) { f.stick[0] = f.stick[1] = 0; return [0, 0]; }
  f.stick[0] += input.dx; f.stick[1] += input.dy;
  const l = Math.hypot(f.stick[0], f.stick[1]);
  if (l > STICK_R) { f.stick[0] *= STICK_R / l; f.stick[1] *= STICK_R / l; }
  if (l < DEAD) return [0, 0];
  // A gentle curve: small moves are fine moves.
  const k = Math.min(1, (l - DEAD) / (STICK_R - DEAD)) ** 1.25 / l;
  return [f.stick[0] * k, f.stick[1] * k];
}

/** Turns the finger into speed, nose and view. The caller moves the rocket and calls `carry` with the new up. */
export function fly(f: Flyer, input: Input, up: V3, spec: FlySpec, dt: number): void {
  const [sx, sy] = readStick(f, input);
  const power = Math.min(1, Math.hypot(sx, sy));
  f.effort = power;
  const right = cross(f.view, up);
  const wish = add(scale(f.view, sy), right, sx); // length = power
  const want = scale(wish, spec.speed);
  const k = ease(power > 0 ? spec.push : spec.brake, dt);
  f.vel = add(scale(f.vel, 1 - k), want, k);
  if (power === 0 && len(f.vel) < 0.05) f.vel = [0, 0, 0];

  let lean = 0;
  if (power > 0.05) {
    const a = turn(f.nose, wish, up);
    f.nose = norm(rotate(f.nose, up, a * ease(spec.noseRate, dt)));
    lean = clamp(-a * 1.2, -1, 1);
    // sin: strongest sideways, nothing when the finger points straight up or down.
    f.view = norm(rotate(f.view, up, -spec.viewRate * sx * dt));
  } else {
    settle(f, up, spec, dt);
  }
  f.bank += (lean - f.bank) * ease(8, dt);
}

/** Hovering: the view settles behind the nose, but a little to the side. Else the rocket hides the fire that it sprays. */
export function settle(f: Flyer, up: V3, spec: Pick<FlySpec, "ahead" | "right">, dt: number): void {
  const a = turn(f.view, f.nose, up), side = spec.ahead ? 0 : a > 0.1 && !spec.right ? QUARTER : -QUARTER;
  f.view = norm(rotate(f.view, up, (a - side) * ease(1.9, dt)));
}

/**
 * Pointing: the rocket flies toward a place on the ground, `left` metres away in the direction `way`. It slows down softly and
 * stops there without going past it. The view turns after it like with the stick.
 */
export function flyToward(f: Flyer, up: V3, way: V3, left: number, spec: FlySpec, dt: number): void {
  const speed = Math.min(spec.speed, Math.max(0, left) * SOFT);
  f.stick[0] = f.stick[1] = 0;
  f.effort = clamp((left - 0.3) / 1.5, 0, 1);
  f.vel = add(scale(f.vel, 1 - ease(9, dt)), scale(way, speed), ease(9, dt));
  const a = turn(f.nose, way, up), b = turn(f.view, way, up);
  f.nose = norm(rotate(f.nose, up, a * ease(spec.noseRate, dt) * Math.min(1, left)));
  f.view = norm(rotate(f.view, up, spec.viewRate * POINT_TURN * Math.sin(b) * f.effort * dt));
  f.bank += (clamp(-a * 1.2, -1, 1) * f.effort - f.bank) * ease(8, dt);
}

/**
 * While nobody steers, the rocket helps: the nose turns to the nearest fire. While water runs it also glides to the
 * distance from which the water lands on the root. A finger that steers is stronger. `d` and `b` as in spray.ts.
 */
export function lean(f: Flyer, up: V3, at: { d: number; b: number } | null, best: number, dt: number, glide = true): void {
  if (!at || f.effort > 0.9) return;
  const k = 1 - f.effort, way = rotate(f.nose, up, at.b);
  f.nose = norm(rotate(f.nose, up, at.b * ease(4.5 * k, dt)));
  if (glide) f.vel = add(f.vel, scale(way, clamp((at.d - best) * 2, -GLIDE, GLIDE_ON)), k * dt * 5);
}

/** After a move on a round ground: lays all directions along the ground again. */
export function carry(f: Flyer, up: V3): void {
  f.vel = add(f.vel, up, -dot(f.vel, up));
  f.nose = tangent(f.nose, up);
  f.view = tangent(f.view, up);
}
