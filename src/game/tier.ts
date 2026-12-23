import type { Tier } from "../contract.ts";

/** A first guess from what the browser tells. The loop steps down when the frames are too slow. */
export function firstTier(): Tier {
  const memory = (navigator as { deviceMemory?: number }).deviceMemory ?? 4, touch = matchMedia("(pointer: coarse)").matches;
  if (memory <= 3 || navigator.hardwareConcurrency <= 4) return "low";
  return touch ? "mid" : "high";
}
export const lowerTier = (t: Tier): Tier => (t === "high" ? "mid" : "low");
