import type { Fire, LevelState } from "../../contract.ts";
import { pink } from "../../places/pink.ts";

/** A quiet game state for the workbench. Only what the sound reads matters. */
export function still(): LevelState {
  return {
    setup: { place: "pink", rocket: 5, powers: [], seed: 1, losses: 0, help: 0 },
    phase: "planet", t: 0, time: 0,
    rocket: { pos: [0, 0, 20.5], nose: [0, 1, 0], up: [0, 0, 1], speed: 2, bank: 0, safe: 0, gunk: 0 },
    hearts: 4, maxHearts: 4, tank: 1, slots: [null, null], launchRing: 0, launchBest: 0.92, climb: 0,
    fires: [], opening: { pos: [0, 0, -16], normal: [0, 0, -1], smoke: 0.3, open: 0 }, heat: 0, things: [], shots: [],
    jet: { on: false, pressure: 0, from: [0, 0, 20], to: [0, 6, 15], hit: null, kind: "water" },
    boss: null, presents: { held: 0, given: 0, total: 10 }, party: 0, partyFrom: [0, 16, 0], offer: null,
    goals: { saved: false, noHouseLost: true, allPresents: false }, housesLost: [], lostTo: null, hint: null,
  };
}
export const fireAt = (size: number, far = 5): Fire => ({ id: 1, pos: [0, far, 16], normal: [0, 0, 1], size, wet: 0, miss: 0 });
export const lake = pink.lakes[0].dir.map((v) => v * 16) as [number, number, number];
