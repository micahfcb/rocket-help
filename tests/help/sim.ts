/** Small tools for the tests of the rules. */
import type { Ev, Input, LevelSetup, Phase } from "../../src/contract.ts";
import { levelOf } from "../../src/sim/level.ts";
import { placeRules } from "../../src/sim/places.ts";
import { setupOf } from "../../src/sim/players/run.ts";
import { createWorld, type World } from "../../src/sim/world.ts";

export const press = (more: Partial<Input> = {}): Input => ({ dx: 0, dy: 0, water: false, fire: false, slots: [false, false, false], launch: false, touch: false, ...more });
export const WATER = press({ water: true }), FIRE = press({ fire: true }), IDLE = press(), SLOT = press({ slots: [true, false, false] });

/** Puts the rocket at a place in a boss fight. */
export function moveTo(w: World, x: number, y: number) {
  const a = (w.own.arena as { across: { x: number; y: number; tx?: number; ty?: number } }).across;
  a.x = a.tx = x; a.y = a.ty = y;
}

/** A level that starts at `from`, together with its inner world, so that a test can set up one situation. */
export function at(from: Phase, more: Partial<LevelSetup> = {}, seed = 7) {
  const setup = setupOf(seed, more), w: World = createWorld(setup, placeRules(setup.place)), level = levelOf(w, from === "boss" ? "bossIntro" : from), s = w.s;
  const run = (seconds: number, input: Input | (() => Input) = IDLE, stop?: () => boolean): Ev[] => {
    const all: Ev[] = [];
    for (let i = 0; i < Math.round(seconds * 60); i++) { all.push(...level.step(typeof input === "function" ? input() : input)); if (stop?.()) break; }
    return all;
  };
  if (from === "boss") run(14, IDLE, () => s.phase === "boss"); // the fight needs its reveal
  return { w, s, level, run };
}
export const has = (events: Ev[], e: Ev["e"]) => events.some((x) => x.e === e);
export const count = (events: Ev[], e: Ev["e"]) => events.filter((x) => x.e === e).length;
