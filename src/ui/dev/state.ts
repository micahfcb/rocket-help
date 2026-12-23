import type { LevelState, Phase } from "../../contract.ts";

/** A made-up moment of a level, for looking at the interface without the rules. */
export function sample(phase: Phase, over: Partial<LevelState> = {}): LevelState {
  const fire = (id: number, size: number, x: number) => ({ id, pos: [x, 0, -6] as [number, number, number], normal: [0, 1, 0] as [number, number, number], size, wet: 0, miss: 0 });
  return {
    setup: { place: "pink", rocket: 5, powers: [], seed: 1, losses: 0, help: 0 },
    phase, t: 2, time: 60,
    rocket: { pos: [0, 0, 0], nose: [0, 1, 0], up: [0, 0, 1], speed: 6, bank: 0, safe: 0, gunk: 0 },
    hearts: 3, maxHearts: 4, tank: .62, slots: [{ kind: "wheel", left: 2 }, { kind: "star", left: 3 }],
    launchRing: .64, launchBest: .82, climb: .55,
    fires: phase === "planet" || phase === "inside" ? [fire(1, 3, 4), fire(2, 2.2, 14), fire(3, 0, 30)] : [],
    opening: phase === "planet" ? { pos: [0, 0, 0], normal: [0, 1, 0], smoke: .8, open: 1 } : null,
    heat: .42, things: [], shots: [],
    jet: { on: false, pressure: 0, from: [0, 0, 0], to: [0, 0, 0], hit: null, kind: "water" },
    boss: phase === "boss" ? { id: "egg", pos: [0, 0, -8], nose: [0, 0, 1], act: "idle", t: 0, len: 1, stage: 1, v: {} } : null,
    presents: { held: 1, given: 3, total: 6 }, party: phase === "presents" ? 0 : .5, partyFrom: [0, 1, 0], offer: null,
    goals: { saved: false, noHouseLost: true, allPresents: false }, housesLost: [], lostTo: null, hint: null,
    part: ({ launch: "launch", climb: "climb", planet: "fires", inside: "cave", boss: "boss", presents: "presents", gift: "gift" } as Partial<Record<Phase, LevelState["part"]>>)[phase],
    ...over,
  };
}
