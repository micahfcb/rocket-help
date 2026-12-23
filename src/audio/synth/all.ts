import { fade, rng, type Sig } from "./dsp.ts";
import { egg } from "./egg.ts";
import { fire } from "./fire.ts";
import { eggInstruments, instruments } from "./instruments.ts";
import { screens } from "./interface.ts";
import { party } from "./party.ts";
import { rocket } from "./rocket.ts";
import { water } from "./water.ts";
import { weapons } from "./weapons.ts";
import type { Recipe } from "./recipe.ts";

/** A new boss or place gets its own bank here. Only the current one is in memory. `rate` is kilobits per second. */
export const BANKS: Record<string, { rate: number; recipes: Recipe[] }> = {
  game: { rate: 22, recipes: [...water, ...fire, ...rocket, ...weapons, ...party, ...screens] },
  music: { rate: 19, recipes: instruments },
  egg: { rate: 21, recipes: [...eggInstruments, ...egg] },
};
/** Drops the part of a tail that nobody can hear. */
function trim(x: Sig, loops = false): Sig {
  if (loops) return x;
  const floor = x.reduce((p, v) => Math.max(p, Math.abs(v)), 0) * 0.004;
  let n = x.length;
  while (n > 1 && Math.abs(x[n - 1]) < floor) n--;
  return fade(x.slice(0, n), 0, 0.03);
}

export const render = (c: Recipe, seed: number, take: number): Sig => trim(c.make(rng(seed + take * 7919), take), c.loop);
