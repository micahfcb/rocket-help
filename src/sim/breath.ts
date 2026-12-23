/**
 * The breath of the animal that sleeps around the red planet. `state.breath` is the one number that everything there follows.
 * Out: the flames stand tall and lean away, and water works as everywhere. In: they duck, and one splash puts them out.
 * Nobody has to wait for it. But who lets go of the water near a fire gets the next breath in almost at once, and saves the planet in half of the time.
 */
import { STEP } from "../contract.ts";
import { dist } from "./math.ts";
import type { World } from "./world.ts";

/** Seconds to breathe out and in. */
export const OUT = 3.6, IN = 3.2;
/** Below this it is a real breath in. That lasts 2.6 s. */
export const DEEP = -0.3;
/** How strong water is on a fire that ducks: one breath puts out any fire, and reaches all flames that stand close together. In the belly it is only twice. */
export const DUCK = 6, DUCK_INSIDE = 2;
/** In a deep breath, water also reaches the flames this near to the one that it hits. */
export const SPLASH_R = 5;
/** Who hovers near a fire for a moment and lets go of the water hears a quick breath out, and then the flames duck. */
const HUSH = 6, HUSH_R = 9, STILL = 0.8;
/** Water that hisses on a fire tickles the animal: it holds the breath out for long. */
const LOUD = 0.15;
/** The mouth opens for whoever waits before it: then the breath out is this much faster. */
const HURRY = 2.2;

type Clock = { t: number; hurry: boolean; learned: number; /** Seconds that a rocket hovers near a fire without water. */ quiet: number };
const clockOf = (w: World) => (w.own.breath ??= { t: OUT + 0.6, hurry: false, learned: 0, quiet: 0 }) as Clock;

/** Runs from the arrival to the party. */
export function stepBreath(w: World) {
  const s = w.s;
  if (!w.rules.def.sleeper || !["arrive", "planet", "enter", "inside", "presents"].includes(s.phase)) return;
  const c = clockOf(w), was = c.t;
  c.t += STEP * (c.t >= OUT ? 1 : w.s.phase === "planet" && w.s.jet.on && w.s.jet.aimOn ? LOUD : c.quiet > STILL ? HUSH : c.hurry ? HURRY : 1);
  if (c.t >= OUT + IN) c.t -= OUT + IN;
  c.hurry = false;
  c.quiet = hushed(w) ? c.quiet + STEP : 0;
  if (was < OUT && c.t >= OUT) w.events.push({ e: "breath", into: true });
  if (c.t < was) w.events.push({ e: "breath", into: false });
  s.breath = c.t < OUT ? Math.sin((Math.PI * c.t) / OUT) : -Math.sin((Math.PI * (c.t - OUT)) / IN);
}
const hushed = (w: World) => w.s.phase === "planet" && !w.s.jet.on && w.s.rocket.speed < 2.5 && w.s.fires.some((f) => f.size > 0 && dist(f.pos, w.s.rocket.pos) < HUSH_R);
/** Somebody waits before the mouth. */
export const hurryBreath = (w: World) => { clockOf(w).hurry = true; };
/** 0 to 1 while it breathes in, else -1. */
export const inPart = (w: World) => { const c = clockOf(w); return c.t < OUT ? -1 : (c.t - OUT) / IN; };

export const deep = (w: World) => (w.s.breath ?? 0) < DEEP;
/** How strong water is now. */
export const waterPower = (w: World) => (!deep(w) ? 1 : w.s.phase === "inside" ? DUCK_INSIDE : DUCK);
/** Water ran on a fire. After a while in a breath in, the player has felt it, and the picture is not needed any more. */
export function feltBreath(w: World) { if (deep(w)) clockOf(w).learned += STEP; }
export const knowsBreath = (w: World) => clockOf(w).learned > 0.9;
