/**
 * Vegetable planet: fires that dive into the earth. At half size such a fire gets scared, draws in its flames and dives. A hump of smoking earth runs to one of three holes, and the giant carrot in that hole wiggles.
 * Water that stands in the hole when the fire arrives ends it at once, with a fountain. Else the fire comes out there, a little bigger. Water on the hump itself makes it slow and small: so a held button wins too, only later.
 * Nobody but the player chooses a hole: held water finds the hump by itself, and never the right carrot.
 */
import type { Dir, Fire, Input, PlaceDef, V3 } from "../contract.ts";
import { GLOBE_R, STEP } from "../contract.ts";
import { byHand } from "./goal.ts";
import { flat, groundNormal, surfacePoint } from "./ground.ts";
import { angle, clamp01, cross, dist, norm, rotate, smooth, toward } from "./math.ts";
import { fresh, met, miss, slower, type Patience } from "./patience.ts";
import { shrink, type Ground, type Spot, type Touch } from "./spray.ts";
import { LEAP_WET, SPRAY_PER_SIZE } from "./tuning.ts";
import type { World } from "./world.ts";

/** It dives at this part of its first size, after so many seconds of drawing in its flames. It goes down and comes up in UNDER. */
const DIVES = 0.5, SIGN = 0.8, UNDER = 0.3;
/** Seconds of a run. While the rocket is farther away than FAR, the hump waits before the last part of its way: nobody misses a carrot that he cannot see. */
const RUN = 3.6, FAR = 17, WAITS = 0.6;
/** The carrot begins to wiggle here: on a straight way, and on a way that turns at TURNS. */
const EARLY = 0.08, LATE = 0.3, TURNS = 0.42;
/** Seconds of water until a hole is full, and until the water has sunk away. This much drowns the fire. Water lands within HOLE_R of the hole. */
export const FILLS = 0.5, SINKS = 6, DROWNS = 0.3, HOLE_R = 1.7;
/** Water on the hump: this much slower, and it takes this part of the water of a fire. */
const SLOWS = 0.6, TAKES = 0.2, HUMP_R = 1.8;
/** It comes out bigger by this much, and never bigger than MOST. */
const GROWS = 0.8, MOST = 3.8;
/** The rocket stops this far before a hole. Held water flies to a hump, or to the hole before the nose, up to here. */
export const HOLE_STOP = 6.6;
const REACH_HOLE = 11, POINTS = 0.3, FINGER = 2;

export type Dig = NonNullable<World["s"]["digs"]>[number];
type Own = { /** The trick has worked, and no fire has come out since. */ knows: boolean; /** The picture came once: a fire has dived. */ seen: boolean; /** For whoever has missed two carrots the humps run slower. */ pace: Patience };
export const digOwn = (w: World) => (w.own.dig ??= { knows: false, seen: false, pace: fresh() }) as Own;

/** The hole number `i`: on the ground. */
export const holePos = (def: PlaceDef, i: number): V3 => surfacePoint(def, def.holes![i].dir);
/** The holes that count now: around the fires outside, or in the compost heap. */
export const holesOf = (w: { s: World["s"]; def: PlaceDef }): V3[] => (w.s.phase === "inside" ? w.def.inside.heap!.holes : w.def.holes!.map((_, i) => holePos(w.def, i)));

const between = (a: Dir, b: Dir, k: number): Dir => { const far = angle(a, b); return far < 1e-4 ? b : norm(rotate(a, norm(cross(a, b)), far * k)); };
/** The place of a hump at `p` of its way, 0 to 1: a direction on the ball. */
export function digAt(def: PlaceDef, d: Pick<Dig, "from" | "by" | "to">, p: number): Dir {
  const to = def.holes![d.to].dir, one = angle(d.from, d.by), all = one + angle(d.by, to), far = clamp01(p) * all;
  return far < one ? between(d.from, d.by, far / one) : between(d.by, to, (far - one) / Math.max(1e-4, all - one));
}

export function startHoles(w: World, count: number) { w.s.holes = Array.from({ length: count }, () => ({ wiggle: 0, wet: 0, open: 0 })); w.s.digs = []; }

/** The fire runs in the earth now. */
export const isUnder = (f: Fire) => (f.under ?? 0) > 0.5;

/** One step of a fire with the way "dive". See `Burn` in fires.ts: `mark` counts its dives, `t` the seconds of the act. */
export function dive(w: World, f: Fire, times: number) {
  const s = w.s, b = w.burns.get(f.id)!;
  if (b.act !== "sign") f.under = toward(f.under ?? 0, b.act === "air" ? 1 : 0, STEP / UNDER);
  if (f.size === 0) return;
  if (b.act === "" && b.mark < times && f.size <= b.first * DIVES) { b.act = "sign"; b.t = 0; b.held = f.size; w.events.push({ e: "dive", id: f.id, pos: f.pos }); }
  if (b.act !== "sign") return;
  b.t += STEP; f.breath = smooth(b.t / SIGN);
  if (f.size < b.held) f.size += (b.held - f.size) * (1 - LEAP_WET);
  b.held = f.size;
  if (b.t < SIGN) return;
  // Into the earth, and away.
  const holes = w.rules.def.holes!, mine = holes.map((_, i) => i).filter((i) => holes[i].fire === f.source && !s.holes![i].open), to = mine[Math.floor(w.rnd() * mine.length)], from = norm(f.pos), goal = holes[to].dir;
  // A fire that dives more than once runs to the middle of its carrots first, so that only the carrot tells it.
  const middle = norm(mine.reduce<V3>((a, i) => [a[0] + holes[i].dir[0], a[1] + holes[i].dir[1], a[2] + holes[i].dir[2]], [0, 0, 0])), by = times === 1 ? between(from, goal, 0.5) : between(from, middle, TURNS);
  b.act = "air"; b.air = true; b.mark++; b.t = 0; f.breath = 0; f.wet = f.miss = 0; f.under = 0.51;
  // Whoever flew to the fire looks for the carrot now: no ring runs along with the hump.
  if (s.goal?.kind === "fire" && s.goal.id === f.id) s.goal = null;
  digOwn(w).seen = true;
  s.digs = [...s.digs!, { id: f.id, from, by, to, p: 0 }];
}

/** The place that the water means now: a hole that the player points at, or the hump that runs near the rocket. */
export function digSpot(w: World, input: Input, ground?: Ground): Spot | null {
  const s = w.s, g = s.goal, all = holesOf({ s, def: w.rules.def }), free = (i: number) => !s.holes![i].open;
  const hole = (i: number): Spot => ({ pos: all[i], r: HOLE_R, any: true, asked: true });
  if (g?.kind === "hole" && !byHand(input)) return free(g.id!) ? hole(g.id!) : null;
  const near = (p: V3) => all.map((q, i) => ({ i, d: free(i) ? dist(q, p) : 99 })).sort((a, b) => a.d - b.d)[0];
  if (input.at) { const n = near(input.at); if (n.d < FINGER && !s.fires.some((f) => f.size > 0 && !isUnder(f) && dist(f.pos, input.at!) < n.d)) return hole(n.i); }
  // Who steers with the keys points with the nose.
  else if (byHand(input) && ground) {
    const n = all.map((q, i) => ({ i, ...ground.see(q) })).filter((x) => free(x.i) && x.d < REACH_HOLE && Math.abs(x.b) < POINTS).sort((a, b) => a.d - b.d)[0];
    if (n) return hole(n.i);
  }
  const hump = s.phase === "planet" && s.fires.filter((f) => f.size > 0 && isUnder(f) && (g?.kind !== "fire" || g.id === f.id)).map((f) => ({ f, d: flat(s.rocket.pos, f.pos) })).sort((a, b) => a.d - b.d)[0];
  if (!hump || hump.d > REACH_HOLE + 3 || (g && g.kind !== "fire")) return null;
  return { pos: hump.f.pos, r: HUMP_R, any: true, asked: !input.at || dist(input.at, hump.f.pos) < FINGER + 0.6 };
}

/** Water in a hole rises, and sinks away again. Returns the holes as they are now. */
export function wetHoles(w: World, touch: Touch, aimed: Spot | null, all: V3[]) {
  const s = w.s, into = touch?.tool === "water" && aimed && w.aimSpot ? all.findIndex((p) => dist(p, aimed.pos) < 0.1) : -1;
  if (into >= 0 || s.holes!.some((h) => h.wet > 0)) s.holes = s.holes!.map((h, i) => (i === into && !h.open ? { ...h, wet: Math.min(1, h.wet + (STEP * touch!.power) / FILLS) } : h.wet ? { ...h, wet: Math.max(0, h.wet - STEP / SINKS) } : h));
  // This carrot is wet, and no fire comes to it: the tap is done, and water means the fires again.
  const g = s.goal; if (g?.kind === "hole" && s.holes![g.id!].wet >= 0.99 && s.holes![g.id!].wiggle === 0) s.goal = null;
}
export const setHole = (w: World, i: number, more: Partial<NonNullable<World["s"]["holes"]>[number]>) => { w.s.holes = w.s.holes!.map((h, n) => (n === i ? { ...h, ...more } : h)); };
/** The fire comes to the hole: the carrot flies out. True when the fire ran into water. */
export function arrives(w: World, hole: number, pos: V3): boolean {
  const o = digOwn(w), wet = w.s.holes![hole].wet > DROWNS;
  setHole(w, hole, { wiggle: 0, wet: 0, open: 1 });
  w.events.push({ e: "pop", hole, pos });
  o.knows = wet;
  if (wet) w.events.push({ e: "drown", hole, pos });
  return wet;
}

/** Runs after the water. */
export function stepDigs(w: World, touch: Touch, aimed: Spot | null) {
  const s = w.s, def = w.rules.def, all = def.holes!.map((_, i) => holePos(def, i)), keep: Dig[] = [];
  wetHoles(w, touch, aimed, all);
  for (const d of s.digs!) {
    const f = s.fires.find((x) => x.id === d.id)!, b = w.burns.get(f.id)!, hit = touch?.tool === "water" && w.aimSpot && aimed && dist(aimed.pos, f.pos) < 0.1 ? touch.power : 0, to = all[d.to];
    if (hit) { f.wet = Math.max(f.wet, 0.6 * hit); shrink(w, f, (hit * TAKES * STEP) / SPRAY_PER_SIZE); }
    if (f.size === 0) { b.act = "done"; b.air = false; setHole(w, d.to, { wiggle: 0 }); continue; }
    const waits = d.p > WAITS && flat(s.rocket.pos, to) > FAR && flat(s.rocket.pos, f.pos) > FAR;
    const p = waits ? d.p : Math.min(1, d.p + (STEP * (1 - SLOWS * hit)) / (RUN * w.tune.growSlow * slower(digOwn(w).pace))), from = b.way?.kind === "dive" && b.way.times === 1 ? EARLY : LATE;
    const dir = digAt(def, d, p); f.pos = surfacePoint(def, dir); f.normal = groundNormal(def, dir);
    if (p > from) { if (d.p <= from) w.events.push({ e: "wiggle", hole: d.to, pos: to }); setHole(w, d.to, { wiggle: Math.max(0.05, (p - from) / (1 - from)) }); }
    if (p < 1) { keep.push({ ...d, p }); continue; }
    b.act = ""; b.air = false; b.t = 0;
    if (arrives(w, d.to, to)) { met(digOwn(w).pace); shrink(w, f, 99); continue; }
    miss(digOwn(w).pace);
    f.size = Math.min(MOST, f.size + GROWS); b.first = f.size;
    w.events.push({ e: "surface", id: f.id, pos: to });
  }
  if (s.digs!.length || keep.length) s.digs = keep;
  const o = digOwn(w);
  s.tip = !o.knows && s.digs!.some((d) => s.holes![d.to].wiggle > 0) ? "hole" : null;
}

