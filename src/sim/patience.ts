/**
 * Some things are only there for a moment and want to be hit. Whoever misses one gets more time for the next one, and it never gets faster again in this round.
 * Everywhere the same: from the second miss in a row on, each one makes the time LONGER times as long as the last time, up to `most` steps. The compost heap and the cars at a red light begin with the first miss.
 */
export const LONGER = 1.5;
export type Patience = { /** Misses in a row. */ missed: number; /** How often it has got slower. */ steps: number };

export const fresh = (steps = 0): Patience => ({ missed: 0, steps });
export function miss(p: Patience, most = 2, from = 2) { if (++p.missed >= from) p.steps = Math.min(most, p.steps + 1); }
/** It was hit. The time stays as long as it is now. */
export function met(p: Patience) { p.missed = 0; }
/** So many times as long as at first. */
export const slower = (p: Patience) => LONGER ** p.steps;
