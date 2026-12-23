/** Geysers: water that stands in the air for a moment. Flying through a high one fills the tank. */
import type { V3 } from "../contract.ts";
import { GLOBE_R } from "../contract.ts";
import { angle, smooth } from "./math.ts";
import type { World } from "./world.ts";

/** Seconds: a full turn, the first bubbling, the jump, and how long it stands. */
const EVERY = 7, SIGN = 3, JUMP = 4.2, FALL = 6.4;
export const GEYSER_R = 2.6;

/** 0 to 1. It bubbles a little before it jumps. The geysers take turns. */
export function geyserHeight(time: number, i: number): number {
  const t = (time + i * EVERY * 0.5) % EVERY;
  if (t < SIGN) return 0;
  if (t < JUMP) return 0.2 * smooth((t - SIGN) / (JUMP - SIGN));
  return t < FALL ? 0.2 + 0.8 * smooth((t - JUMP) / 0.4) : 1 - smooth((t - FALL) / (EVERY - FALL));
}
export const geyserNear = (w: World, dir: V3) =>
  !!w.rules.def.geysers?.some((g, i) => w.s.geysers![i] > 0.5 && angle(dir, g.dir) * GLOBE_R < GEYSER_R);
