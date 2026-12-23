/** How a planet hides its last fire: when does the way in open? One implementation for each planet. */
import type { V3 } from "../contract.ts";
import type { World } from "./world.ts";

export type HideRules = {
  /**
   * Runs in every step of the phase "planet". `touch` is where a tool lands now and how strongly (0 to 1), so that
   * fire can melt ice or water can wash something open. Returns how open the way is, 0 to 1. At 1 the rocket can fly in.
   */
  step(w: World, touch: { tool: "water" | "fire"; at: V3; power: number } | null): number;
};

/** The simple way: a cave that breathes hot smoke, and lets the rocket in when nothing burns outside. */
export const cave: HideRules = {
  step: (w) => (w.s.fires.every((f) => f.size === 0) ? Math.min(1, (w.s.opening?.open ?? 0) + 1 / 60) : 0),
};
