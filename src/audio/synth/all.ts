import { autumn, boot } from "./autumn.ts";
import { farm, pot } from "./farm.ts";
import { light, race } from "./race.ts";
import { fade, rng, type Sig } from "./dsp.ts";
import { egg } from "./egg.ts";
import { fire } from "./fire.ts";
import { green, hose } from "./green.ts";
import { clock, honey } from "./honey.ts";
import { ice } from "./ice.ts";
import { eggInstruments, instruments } from "./instruments.ts";
import { screens } from "./interface.ts";
import { letters } from "./letters.ts";
import { orange, teeth } from "./orange.ts";
import { party } from "./party.ts";
import { red } from "./red.ts";
import { rocket } from "./rocket.ts";
import { sea, umbrella } from "./sea.ts";
import { friends, glove, tree } from "./tree.ts";
import { unicorn } from "./unicorn.ts";
import { water } from "./water.ts";
import { weapons } from "./weapons.ts";
import type { Recipe } from "./recipe.ts";

/** A new boss or place gets its own bank here. Only the current one is in memory. `rate` is kilobits per second. */
export const BANKS: Record<string, { rate: number; recipes: Recipe[] }> = {
  game: { rate: 22, recipes: [...water, ...fire, ...rocket, ...weapons, ...party, ...screens] },
  music: { rate: 19, recipes: instruments },
  egg: { rate: 21, recipes: [...eggInstruments, ...egg] },
  ice: { rate: 21, recipes: ice },
  letters: { rate: 21, recipes: letters },
  red: { rate: 21, recipes: red },
  unicorn: { rate: 21, recipes: unicorn },
  green: { rate: 21, recipes: green },
  hose: { rate: 21, recipes: hose },
  orange: { rate: 21, recipes: orange },
  teeth: { rate: 21, recipes: teeth },
  honey: { rate: 21, recipes: honey },
  clock: { rate: 21, recipes: clock },
  sea: { rate: 21, recipes: sea },
  umbrella: { rate: 21, recipes: umbrella },
  autumn: { rate: 21, recipes: autumn },
  boot: { rate: 21, recipes: boot },
  farm: { rate: 21, recipes: farm },
  pot: { rate: 21, recipes: pot },
  race: { rate: 21, recipes: race },
  light: { rate: 21, recipes: light },
  tree: { rate: 21, recipes: [...tree, ...friends] },
  glove: { rate: 21, recipes: glove },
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
