/** How a planet hides its last fire: when does the way in open? One implementation for each planet. */
import type { Dir, Found, Input, V3 } from "../contract.ts";
import { GLOBE_R, STEP } from "../contract.ts";
import { TOWER_R } from "./beam.ts";
import { MILL_R, millTop } from "./wind.ts";
import { ferrySpot, onIce, surfacePoint } from "./ground.ts";
import { add, angle, clamp01, dist, norm, rotate, smooth, tangent, cross } from "./math.ts";
import { gateOpen, hides, pitGate } from "./drive.ts";
import { hurryBreath, knowsBreath } from "./breath.ts";
import { flat } from "./ground.ts";
import type { Spot } from "./spray.ts";
import type { World } from "./world.ts";

export type HideRules = {
  /** The place chooses where the way in is. Without it: `PlaceDef.opening`. */
  start?(w: World): Dir;
  /**
   * Runs in every step of the phase "planet". `touch` is where a tool lands now and how strongly (0 to 1), so that
   * fire can melt ice or water can wash something open. Returns how open the way is, 0 to 1. At 1 the rocket can fly in.
   */
  step(w: World, touch: { tool: "water" | "fire"; at: V3; power: number } | null): number;
  /** The way in is not on the ground at `start`, but here. */
  place?(w: World): { pos: V3; normal: V3 };
  /** Where the rocket waits before the way in, when the place alone does not know it. Else: `opening.gate`. */
  gate?(w: World): Dir;
  /** Where the view goes when nothing burns outside. Without it: to the way in. */
  view?(w: World): V3;
  /** Where flame works, for the light pull. */
  spot?(w: World): Spot | null;
  /** How much it smokes, 0 to 1. Without it: a little while something burns outside, and then a lot. */
  smoke?(w: World): number;
  /** While it is shut, the way in is a soft wall of `r` metres around `dir`. The rocket works on it from `opening.gate`. */
  wall?(w: World): { dir: Dir; r: number } | null;
  /** The way in is in something large that stands on the ground: the rocket flies around it, `r` metres from `dir`. */
  hill?(w: World): { dir: Dir; r: number };
  /** Runs before the flight in every step: which of several places the player means now. */
  aim?(w: World, input: Input): void;
  /** A thing that was shot lands on the spot. True when it did something. */
  hit?(w: World, tool: Found): boolean;
  /** Seconds without a find until sprinkles lead to the way in. */
  trailAfter?: number;
};

/** Where the rocket waits before the way in. */
export const gateOf = (w: World): Dir | undefined => w.rules.hiding.gate?.(w) ?? w.rules.def.opening.gate;
const quiet = (w: World) => w.s.fires.every((f) => f.size === 0);

/** The simple way: a cave that breathes hot smoke, and lets the rocket in when nothing burns outside. */
export const cave: HideRules = {
  step: (w) => (quiet(w) ? Math.min(1, (w.s.opening?.open ?? 0) + 1 / 60) : 0),
};

/** The top of the ferry's chimney, in its own space. Its fire burns there when nothing else does. */
const CHIMNEY_TOP: V3 = [0, 3.8, -0.65];
export const ferry: HideRules = {
  ...cave,
  place(w) { const pos = ferrySpot(w.rules.def, CHIMNEY_TOP); return { pos, normal: norm(pos) }; },
  // The rocket flies around the lighthouse.
  hill: (w) => ({ dir: w.rules.def.sea!.light, r: TOWER_R }),
};

/** The last fire burns on the cap of the windmill. While something burns outside, the mill only shows the next wind. */
export const mill: HideRules = {
  ...cave,
  place(w) { const pos = millTop(w.rules.def); return { pos, normal: norm(pos) }; },
  hill: (w) => ({ dir: w.rules.def.wind!.mill.dir, r: MILL_R }),
};

/** Race track: the last fire is on the tanker in the pit garage. Its gate opens for whoever comes, and the tanker rolls out. The rocket never flies in. It flies around the garage and waits on the side of the gate, so that the gate is in the picture. See drive.ts. */
const GARAGE_R = 3.8;
export const pit: HideRules = {
  place(w) { const { dir, high } = w.rules.def.opening, up = norm(dir); return { pos: add(surfacePoint(w.rules.def, up), up, high ?? 0), normal: tangent(pitGate(w.rules.def), up) }; },
  gate: (w) => pitGate(w.rules.def),
  // The tanker is on the road before the gate: a tap there means the tanker.
  hill: (w) => ({ dir: w.rules.def.opening.dir, r: w.s.tanker && w.s.phase === "planet" ? 0 : GARAGE_R }),
  step: (w) => gateOpen(w),
  smoke: (w) => (hides(w.s) ? 1 : w.s.tanker ? 0 : 0.35),
};

/** So near to the middle of the greenhouse, a finger means the greenhouse. The rocket flies around it to the gate, and waits so near to the gate for the doors. */
const GLASS_R = 5.2;
export const DOORS_R = 1.5;
/** The last fire sits in the compost heap of the greenhouse. Its doors open when nothing burns outside. */
export const greenhouse: HideRules = {
  ...cave,
  hill: (w) => ({ dir: w.rules.def.opening.dir, r: GLASS_R }),
};

/** Metres from the gate at which somebody waits for the mouth. */
export const GATE_R = 2.6;
/** The mouth of the sleeping animal. It opens with each breath in, a little while something burns outside, and then wide. Who waits before it gets a quick breath. */
export const mouth: HideRules = {
  start: (w) => w.rules.def.opening.dir,
  // Every breath out carries smoke out of the nose.
  smoke: (w) => (quiet(w) ? 0.55 : 0.25) + 0.45 * Math.max(0, w.s.breath ?? 0),
  step(w) {
    const s = w.s, calm = quiet(w), waits = calm && flat(s.rocket.pos, w.rules.def.opening.gate!) < GATE_R;
    if (waits) hurryBreath(w);
    s.tip = calm ? (waits ? "gate" : null) : !knowsBreath(w) && s.jet.aimOn ? "breath" : null;
    return clamp01((-(s.breath ?? 0) - 0.2) / 0.5) * (calm ? 1 : 0.35);
  },
};

const THIN_R = 2.4;
/** Seconds of flame: for the thin ice, and for a puddle of full size. Water closes the hole in FREEZE. */
const MELT = 1.8, PUDDLE = 1.2, FREEZE = 3;
/** Open this far, the hidden fire breaks through by itself, when nothing burns outside. Less than that freezes again. */
const NEARLY = 0.8, BREAK = 1.2, AGAIN = 12, PUDDLE_AGAIN = 5;
const PUDDLES = 4, PUDDLE_R = 1.6;
/** The glow rests at the thin place, wanders off and comes back. Seconds, and metres. */
const REST = 4, ROUND = 11, AWAY = 6.5;

type Ice = { from: Dir; clock: number; away: Dir; through: boolean; calm: boolean };

/** A frozen lake over the fire. Its light wanders under the ice, bubbles gather where the ice is thin, and there flame melts a way in. */
export const ice: HideRules = {
  trailAfter: 5,
  start(w) {
    const spots = w.rules.def.thin!, from = spots[Math.floor(w.rnd() * spots.length)];
    w.own.ice = { from, clock: ROUND * 0.5, away: from, through: false, calm: false } satisfies Ice;
    w.s.puddles = [];
    return from;
  },
  spot: (w) => (w.s.opening!.open < 1 ? { pos: w.s.opening!.pos, r: THIN_R } : null),
  smoke: (w) => w.s.opening!.open * 0.8,
  step(w, touch) {
    const s = w.s, o = w.own.ice as Ice, op = s.opening!, calm = quiet(w);
    // The outside is safe: the light comes to the thin place just when the view turns there.
    if (calm && !o.calm) o.clock = 0;
    o.calm = calm;
    s.tip = calm && op.open < 1 ? "melt" : null;
    wander(w, o);
    op.bubbles = (calm ? 0.7 : 0.35) + 0.3 * (dist(op.glow!, op.pos) < 1 ? 1 : 0);

    const here = touch !== null && dist(touch.at, op.pos) < THIN_R, hot = touch?.tool === "fire";
    puddles(w, hot && !here && onIce(w.rules.def, norm(touch!.at)) ? touch!.at : null);

    let open = op.open;
    if (here && !hot) open -= (STEP * touch!.power) / FREEZE;
    else if (here) open += STEP / MELT;
    else if (open >= NEARLY && open < 1) open += calm ? STEP / BREAK : 0;
    else if (open < 1) open -= STEP / AGAIN;
    // While something burns outside, the hidden fire has not the strength to break through.
    open = calm ? clamp01(open) : Math.min(clamp01(open), 0.9);
    if (open === 1 && !o.through) w.events.push({ e: "thaw", pos: op.pos });
    o.through = open === 1;
    return open;
  },
};

function wander(w: World, o: Ice) {
  const def = w.rules.def, was = o.clock;
  o.clock = (o.clock + STEP) % ROUND;
  if (o.clock < was || o.away === o.from) {
    // A new place to look at, still on the ice.
    for (let n = 0; n < 12; n++) {
      const way = rotate(tangent([0.3, 0.9, 0.1], o.from), o.from, w.rnd.range(-Math.PI, Math.PI));
      o.away = norm(rotate(o.from, norm(cross(o.from, way)), AWAY / GLOBE_R));
      if (onIce(def, o.away)) break;
    }
  }
  const k = o.clock < REST ? 0 : Math.sin(Math.PI * smooth((o.clock - REST) / (ROUND - REST)));
  const dir = k < 0.001 ? o.from : norm(rotate(o.from, norm(cross(o.from, o.away)), angle(o.from, o.away) * k));
  w.s.opening!.glow = surfacePoint(def, dir);
}

/** Thick ice melts a little, steams, and freezes again. */
function puddles(w: World, at: V3 | null) {
  const s = w.s, old = s.puddles!;
  if (!old.length && !at) return;
  const near = at ? old.findIndex((p) => dist(p.pos, at) < PUDDLE_R) : -1;
  const next = old.map((p, i) => ({ pos: p.pos, size: i === near ? Math.min(1, p.size + STEP / PUDDLE) : p.size - STEP / PUDDLE_AGAIN })).filter((p) => p.size > 0);
  if (at && near < 0) { if (next.length >= PUDDLES) next.shift(); next.push({ pos: at, size: STEP }); }
  s.puddles = next;
}
