/** Geysers: water that stands in the air for a moment. A high one fills the tank of a rocket that is over it. */
import type { V3 } from "../contract.ts";
import { GLOBE_R, STEP } from "../contract.ts";
import { angle, smooth } from "./math.ts";
import type { World } from "./world.ts";

/** Seconds: a full turn, the first bubbling, the jump, and how long it stands. */
const EVERY = 7, SIGN = 3, JUMP = 4, FALL = 6.4;
export const GEYSER_R = 2.6;

/** 0 to 1, by the seconds of its turn. It bubbles a little before it jumps. */
export function geyserHeight(t: number): number {
  if (t < SIGN) return 0;
  if (t < JUMP) return 0.2 * smooth((t - SIGN) / (JUMP - SIGN));
  return t < FALL ? 0.2 + 0.8 * smooth((t - JUMP) / 0.4) : 1 - smooth((t - FALL) / (EVERY - FALL));
}
/** They jump in turns. For a thirsty rocket that hovers over it, one begins to bubble at once. */
export function stepGeysers(w: World, dir: V3) {
  const all = w.rules.def.geysers!, clock = (w.own.geysers ??= all.map((_, i) => (i * EVERY) / 2)) as number[];
  w.s.geysers = all.map((g, i) => {
    clock[i] = (clock[i] + STEP) % EVERY;
    if (clock[i] < SIGN && w.s.tank < 0.98 && angle(dir, g.dir) * GLOBE_R < GEYSER_R) clock[i] = SIGN;
    return geyserHeight(clock[i]);
  });
}
export const geyserNear = (w: World, dir: V3) =>
  !!w.rules.def.geysers?.some((g, i) => w.s.geysers![i] > 0.5 && angle(dir, g.dir) * GLOBE_R < GEYSER_R);
