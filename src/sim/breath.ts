/**
 * The breath of the animal that sleeps around the red planet. `state.breath` is the one number that everything there follows.
 * Out: the flames stand tall and lean away. In: they duck, and water works twice as fast. Nobody has to wait for it: water always works.
 */
import { STEP } from "../contract.ts";
import type { World } from "./world.ts";

/** Seconds to breathe out and in. */
export const OUT = 3.6, IN = 3.2;
/** Below this it is a real breath in. That lasts 2.6 s. */
export const DEEP = -0.3;
export const TWICE = 2;
/** The mouth opens for whoever waits before it: then the breath out is this much faster. */
const HURRY = 2.2;

type Clock = { t: number; hurry: boolean; learned: number };
const clockOf = (w: World) => (w.own.breath ??= { t: OUT * 0.5, hurry: false, learned: 0 }) as Clock;

/** Runs from the arrival to the party. */
export function stepBreath(w: World) {
  const s = w.s;
  if (!w.rules.def.sleeper || !["arrive", "planet", "enter", "inside", "presents"].includes(s.phase)) return;
  const c = clockOf(w), was = c.t;
  c.t += STEP * (c.hurry && c.t < OUT ? HURRY : 1);
  if (c.t >= OUT + IN) c.t -= OUT + IN;
  c.hurry = false;
  if (was < OUT && c.t >= OUT) w.events.push({ e: "breath", into: true });
  if (c.t < was) w.events.push({ e: "breath", into: false });
  s.breath = c.t < OUT ? Math.sin((Math.PI * c.t) / OUT) : -Math.sin((Math.PI * (c.t - OUT)) / IN);
}
/** Somebody waits before the mouth. */
export const hurryBreath = (w: World) => { clockOf(w).hurry = true; };
/** 0 to 1 while it breathes in, else -1. */
export const inPart = (w: World) => { const c = clockOf(w); return c.t < OUT ? -1 : (c.t - OUT) / IN; };

export const deep = (w: World) => (w.s.breath ?? 0) < DEEP;
/** How strong water is now. */
export const waterPower = (w: World) => (deep(w) ? TWICE : 1);
/** Water ran on a fire. After a while in a breath in, the player has felt it, and the picture is not needed any more. */
export function feltBreath(w: World) { if (deep(w)) clockOf(w).learned += STEP; }
export const knowsBreath = (w: World) => clockOf(w).learned > 1.5;
