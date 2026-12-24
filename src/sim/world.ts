/** What all phases of a level share: the state, the clock, the dice, the events, and the few rules that hold everywhere. */
import type { Ev, Found, Input, LevelSetup, LevelState, Phase, Thing, ThingKind, V3 } from "../contract.ts";
import { STEP } from "../contract.ts";
import type { Burn } from "./fires.ts";
import type { PlaceRules } from "./places.ts";
import type { Rnd } from "./rng.ts";
import { createRnd } from "./rng.ts";
import { HELD_FULL, HOLD_TIME, REFILL_HELD, REFILL_TIME, REFILL_WAIT, SAFE_TIME, SHOTS, SHOT_GAP, tune, type Tune } from "./tuning.ts";
import { clamp01, toward } from "./math.ts";
import { calm, type Wild } from "./wild.ts";

export type PhaseRules = {
  enter?(w: World): void;
  step(w: World, input: Input): void;
};

/**
 * Vectors in the state are replaced, never changed in place. So a shallow copy of the state is a true copy
 * (src/game/snapshot.ts depends on it).
 */
export type World = {
  s: LevelState;
  rules: PlaceRules;
  tune: Tune;
  rnd: Rnd;
  events: Ev[];
  /** Phase data that the picture does not need. Each phase file owns its own part. */
  own: Record<string, unknown>;
  slotAge: number[];
  waitRefill: number;
  shotWait: number;
  held: [boolean, boolean, boolean];
  nextId: number;
  next: Phase | null;
  /** What the outside fires are up to, by their id. See fires.ts. */
  burns: Map<number, Burn>;
  /** The mark lies on something that flame melts, and not on a fire. */
  aimSpot: boolean;
  /** The fire that the water stays on while the button is held, by its id, or 0. */
  onFire: number;
  /** Seconds until a fire that got water may grow again, by its id. */
  calm: Map<number, number>;
  /** The button is held on an empty tank, and the tank fills slowly. */
  dry: boolean;
  /** How fast the held button empties the tank: 1, and less over the sea. */
  drain: number;
  /** Seconds in the phase "planet" with an empty tank. */
  dryTime: number;
  /** Seconds that `state.why` stays. */
  whyFor: number;
  /** Blind tapping, see wild.ts. */
  wild: Wild;
};

export function createWorld(setup: LevelSetup, rules: PlaceRules): World {
  const t = tune(setup, rules.gentle);
  const s: LevelState = {
    setup, phase: "launch", t: 0, time: 0,
    rocket: { pos: [0, 0, 0], nose: [0, 1, 0], up: [0, 0, 1], speed: 0, bank: 0, safe: 0, gunk: 0 },
    hearts: t.maxHearts, maxHearts: t.maxHearts, tank: 1, slots: Array.from({ length: t.slots }, () => null),
    launchRing: 0, launchBest: 0, climb: 0, sprinkles: 0, boost: 0,
    fires: [], opening: null, heat: 0, things: [], shots: [],
    jet: { on: false, pressure: 0, from: [0, 0, 0], to: [0, 0, 0], hit: null, kind: "water", aim: [0, 0, 0], aimOn: false },
    boss: null, presents: { held: 0, given: 0, total: rules.def.kids.length }, party: 0, partyFrom: [0, 1, 0], offer: null,
    goals: { saved: false, noHouseLost: true, allPresents: false },
    housesLost: [], houseHeat: rules.def.houses.map(() => 0), kidsGiven: [], lostTo: null, hint: null,
  };
  return {
    s, rules, tune: t, rnd: createRnd(setup.seed), events: [], own: {}, slotAge: [0, 0, 0],
    waitRefill: 0, shotWait: 0, held: [false, false, false], nextId: 1, next: null, burns: new Map(), aimSpot: false, onFire: 0, calm: new Map(), dry: false, drain: 1, dryTime: 0, whyFor: 0, wild: calm(),
  };
}

export const go = (w: World, phase: Phase) => { w.next = phase; };

export function addThing(w: World, kind: ThingKind, pos: V3, r: number, skin = 0): Thing {
  const t: Thing = { id: w.nextId++, kind, skin, pos, r, alert: 0 };
  w.s.things.push(t);
  return t;
}
export const drop = (w: World, thing: Thing) => { w.s.things = w.s.things.filter((t) => t !== thing); };

/** Takes a heart, unless the rocket is still safe from the last hit. Returns true when it hurt. */
export function hurt(w: World, by: string, to: "boss" | "heat"): boolean {
  const s = w.s;
  if (s.rocket.safe > 0 || w.next === "lost" || (to === "boss" && w.wild.spared)) return false;
  s.hearts--;
  s.rocket.safe = SAFE_TIME;
  w.events.push({ e: "hurt", by, pos: s.rocket.pos });
  if (s.hearts <= 0) lose(w, by, to);
  return true;
}
export function lose(w: World, by: string, to: "boss" | "heat") {
  w.s.lostTo = to;
  w.events.push({ e: "lost", by });
  go(w, "lost");
}

/** No free slot for this kind: it is only taken after a moment beside it. */
export const full = (w: World, kind: Found) => w.s.slots.every((x) => x && x.kind !== kind);
/** Fills or empties the bubble around a thing. True when it is full. */
export function fillHold(t: Thing, near: boolean): boolean {
  t.hold = clamp01((t.hold ?? 0) + (near ? STEP : -STEP) / HOLD_TIME);
  return t.hold === 1;
}
/** A found thing goes into a slot. A third kind takes the place of the oldest one, which is returned. What beats the boss of this place stays. */
export function carry(w: World, kind: Found): Found | null {
  const s = w.s, i = s.slots.findIndex((x) => x?.kind === kind);
  const stamp = (n: number) => { w.slotAge[n] = s.time; };
  if (i >= 0) { s.slots[i] = { kind, left: SHOTS }; stamp(i); return null; }
  const free = s.slots.findIndex((x) => x === null);
  if (free >= 0) { s.slots[free] = { kind, left: SHOTS }; stamp(free); return null; }
  let old = -1;
  s.slots.forEach((x, n) => { if (x!.kind !== w.rules.needs && (old < 0 || w.slotAge[n] < w.slotAge[old])) old = n; });
  const lost = s.slots[old]!.kind;
  s.slots[old] = { kind, left: SHOTS }; stamp(old);
  w.events.push({ e: "swap", lost });
  return lost;
}
export const holds = (w: World, kind: Found) => w.s.slots.some((x) => x?.kind === kind);

/**
 * The tank and the pump. Returns the strength of the water, 0 to 1.
 * Held on empty it only drips, and fills slowly: after a while it sprays again by itself. `source` is a lake, a pool or ice under the rocket.
 */
export function pump(w: World, input: Input, source: boolean): number {
  const s = w.s, was = s.tank;
  if (input.water) {
    w.waitRefill = REFILL_WAIT;
    if (!w.dry) s.tank = Math.max(0, s.tank - (STEP * w.drain) / w.tune.tankTime);
    if (was > 0 && s.tank === 0) { w.events.push({ e: "empty" }); w.dry = true; }
    if (w.dry) {
      s.tank = Math.min(1, s.tank + STEP / REFILL_HELD);
      if (s.tank >= HELD_FULL) w.dry = false;
    }
    // The last tenth runs out softly, so that the ear and the eye notice it.
    s.jet.pressure = toward(s.jet.pressure, w.dry || s.tank === 0 ? 0.12 : Math.min(1, 0.35 + s.tank * 6.5), STEP * 8);
    return w.dry || s.tank === 0 ? 0 : s.jet.pressure;
  }
  w.dry = false;
  s.jet.pressure = toward(s.jet.pressure, 0, STEP * 8);
  w.waitRefill -= STEP;
  if (s.tank < 1 && (source || w.waitRefill <= 0)) {
    if (source || was === 0 || w.waitRefill > -STEP) w.events.push({ e: "refill", full: source });
    s.tank = source ? 1 : clamp01(s.tank + STEP / REFILL_TIME);
  }
  return 0;
}

/** Which slot button went down in this step, or -1. A press during the short gap between shots is remembered while held. */
export function trigger(w: World, input: Input): number {
  w.shotWait = Math.max(0, w.shotWait - STEP);
  for (let i = 0; i < w.s.slots.length; i++) {
    const down = input.slots[i];
    if (!down) { w.held[i] = false; continue; }
    if (w.held[i] || w.shotWait > 0 || !w.s.slots[i]) continue;
    w.held[i] = true;
    w.shotWait = SHOT_GAP;
    return i;
  }
  return -1;
}
/** Takes one shot out of a slot. */
export function spend(w: World, i: number) {
  const slot = w.s.slots[i]!;
  w.s.slots[i] = slot.left > 1 ? { kind: slot.kind, left: slot.left - 1 } : null;
}
