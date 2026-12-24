/**
 * Vegetable planet, the last fire: a compost heap at the end of the greenhouse, with three holes. It is the phase "inside" without a tunnel, and nothing can hurt here.
 * The fire looks out of one hole for some seconds, dives again, and the carrot of the next hole wiggles. Water in that hole takes a third of the fire. Water on the fire while it looks out works too, but slowly: the heap is wet and warm. While water hits it, it stays until this third is gone.
 * It waits for the player: each time it has dived and nobody has hit it, it looks out longer and runs slower. It never gets faster again.
 * In the end the greatest fountain of all lifts the rocket out through the open roof.
 */
import type { V3 } from "../../contract.ts";
import { STEP } from "../../contract.ts";
import { CAVE_FLOOR, CAVE_HOVER, caveZ } from "../cave.ts";
import { arrives, digOwn, setHole, startHoles, wetHoles } from "../dig.ts";
import { clamp, clamp01, ease, mix, norm, smooth, tangent, toward } from "../math.ts";
import { shrink, type Spot, type Touch } from "../spray.ts";
import { fall, fling } from "./deck.ts";
import { fresh, met, miss, slower, type Patience } from "../patience.ts";
import { go, type World } from "../world.ts";

/** The rocket begins this far from the middle of the hall, and never comes nearer to the holes than BEFORE, and never farther to a side than BESIDE: so all three carrots stay in the picture. */
const START = 7.5, BEFORE = 7, BESIDE = 6;
/** Seconds: it looks out, for a shorter time after a fountain, and it runs to the next hole. It goes down and comes up in UNDER. */
const LOOKS = 3.2, SHORT = 1.8, RUN = 2.6, UNDER = 0.3;
/** For whoever misses it, both get longer, up to so many seconds. After a lost round it begins one step slower. */
const LOOKS_MOST = 8, RUN_MOST = 4.5, STEPS = 3;
/** Water that stops for so long, in seconds, holds it no more: a child that only taps the button holds it too. Less than HURT of its size is no hit. */
const GRIP = 2, HURT = 0.05;
/** Its size is three thirds. While it looks out, water works only this well. What is left after a fountain and smaller than LITTLE goes out with it. */
const THIRD = 5 / 3, HIDES = 0.35, LITTLE = 0.6;
/** The end, in seconds: the roof opens, the fountain comes, and the rocket flies on. */
const ROOF = 1, ON_TOP = 4.1, LEAVES = 5, HIGH = 8;

type Own = { act: "look" | "run"; t: number; len: number; from: V3; drops: Map<number, V3>; pace: Patience; /** Its size when it came out here, and what it has lost since it dived the last time. */ whole: number; lost: number; was: number; /** Seconds since water hit it. */ dry: number };
const own = (w: World) => w.own.heap as Own;
const looks = (o: Own) => Math.min(LOOKS_MOST, LOOKS * slower(o.pace));
/** Seconds that the fire needs to the next hole now. */
export const heapRun = (w: World) => Math.max(RUN * w.tune.growSlow, Math.min(RUN_MOST, RUN * slower(own(w).pace)));

export function enterHeap(w: World) {
  const s = w.s, holes = w.rules.def.inside.heap!.holes, at = Math.floor(w.rnd() * holes.length);
  s.rocket.pos = [0, CAVE_FLOOR + CAVE_HOVER, caveZ(w.rules.def) + START];
  startHoles(w, holes.length); setHole(w, at, { open: 1 });
  s.fires[0].pos = holes[at]; s.fires[0].under = 0; s.digs = undefined;
  s.heap = { at, left: 3, roof: 0 };
  const pace = fresh(s.setup.losses > 0 ? 1 : 0), size = s.fires[0].size;
  w.own.heap = { act: "look", t: 0, len: LOOKS * slower(pace) + 0.8, from: holes[at], drops: new Map(), pace, whole: size, lost: 0, was: size, dry: 9 } satisfies Own;
}
/** The rocket stays before the heap. */
export const beforeHeap = (w: World, x: number, z: number): [number, number] => [clamp(x, -BESIDE, BESIDE), Math.max(z, Math.max(...w.rules.def.inside.heap!.holes.map((p) => p[2])) + BEFORE)];
/** Nobody steers: the view comes round to the middle of the heap. */
export function faceHeap(w: World, view: V3): V3 {
  const m = w.rules.def.inside.heap!.holes[1], r = w.s.rocket.pos, way = norm([m[0] - r[0], 0, m[2] - r[2]]);
  return norm(mix(view, way, ease(4, STEP)));
}
/** How well water works on the fire while it looks out. */
export const heapPower = (w: World) => (w.s.phase === "inside" && w.s.heap ? HIDES : 1);

/** Runs after the water. True when the last third is out. */
export function stepHeap(w: World, touch: Touch, aimed: Spot | null): boolean {
  const s = w.s, o = own(w), holes = w.rules.def.inside.heap!.holes, f = s.fires[0], h = s.heap!;
  wetHoles(w, touch, aimed, holes);
  o.t += STEP;
  // It waits for a slow child, so it does not grow here.
  f.size = Math.min(f.size, o.was); o.lost += o.was - f.size; o.was = f.size;
  o.dry = touch?.tool === "water" && f.wet > 0.05 ? 0 : o.dry + STEP;
  // Water holds it until this third is gone, and then it is scared at once.
  const third = o.whole - f.size >= THIRD, holds = o.dry < GRIP && !third;
  f.under = toward(f.under ?? 0, o.act === "run" ? 1 : 0, STEP / UNDER);
  if (f.size > 0 && o.act === "look" && (third || (o.t >= o.len && !holds))) {
    if (o.lost < HURT) miss(o.pace, STEPS, 1); else met(o.pace);
    o.lost = 0;
    const free = holes.map((_, i) => i).filter((i) => i !== h.at), to = free[Math.floor(w.rnd() * free.length)];
    w.events.push({ e: "dive", id: f.id, pos: f.pos }, { e: "wiggle", hole: to, pos: holes[to] });
    // A mole puts the carrot back.
    setHole(w, h.at, { open: 0 }); setHole(w, to, { wiggle: 0.05 });
    o.act = "run"; o.t = 0; o.from = f.pos; f.under = 0.51; f.wet = f.miss = 0; s.heap = { ...h, at: to };
  } else if (f.size > 0 && o.act === "run") {
    const p = clamp01(o.t / heapRun(w)), to = holes[h.at];
    f.pos = mix(o.from, to, p); setHole(w, h.at, { wiggle: Math.max(0.05, p) });
    if (p === 1) {
      const wet = arrives(w, h.at, to);
      o.act = "look"; o.t = 0; o.dry = 9; o.len = wet && o.pace.steps === 0 ? SHORT : looks(o); f.pos = to;
      if (wet) shrink(w, f, f.size < THIRD + LITTLE ? 99 : THIRD); else w.events.push({ e: "surface", id: f.id, pos: to });
      if (wet) o.lost = THIRD;
      o.whole = o.was = f.size;
      if (s.goal?.kind === "hole") s.goal = null;
    }
  }
  s.heap = { ...s.heap!, left: Math.ceil(f.size / THIRD - 0.05) };
  s.tip = f.size > 0 && o.act === "run" && !digOwn(w).knows ? "hole" : null;
  return f.size === 0;
}

/** The greatest fountain. */
export function leaveHeap(w: World) {
  const s = w.s, r = s.rocket, t = s.t, was = t - STEP, low = CAVE_FLOOR + CAVE_HOVER, o = own(w);
  s.heap = { ...s.heap!, left: 0, roof: smooth(t / ROOF) };
  if (was <= ROOF && t > ROOF) { w.events.push({ e: "harvest", pos: [r.pos[0], CAVE_FLOOR, r.pos[2]] }); fling(w, o.drops, [r.pos[0], CAVE_FLOOR + 1, r.pos[2]]); }
  const up = smooth((t - ROOF) / 1.6), away = Math.max(0, t - ON_TOP), y = low + HIGH * up + (up === 1 ? 0.3 * Math.sin((t - ROOF) * 4) : 0) + 14 * away * away;
  r.pos = [r.pos[0], t < ROOF ? r.pos[1] + (y - r.pos[1]) * ease(4, STEP) : y, r.pos[2]];
  const k = smooth(away / 0.5), view = r.view!; r.nose = tangentUp(view, k); r.up = tangent(k > 0 ? [-view[0], 1 - k, -view[2]] : [0, 1, 0], r.nose);
  r.speed = up > 0 && up < 1 ? 8 : 1 + 28 * away; r.bank *= 0.95;
  fall(w, o.drops, t > ROOF + 0.5);
  if (t >= LEAVES) go(w, "bossIntro");
}
const tangentUp = (view: V3, k: number): V3 => { const v: V3 = [view[0] * (1 - k), k + 0.02, view[2] * (1 - k) - 0.02], l = Math.hypot(...v); return [v[0] / l, v[1] / l, v[2] / l]; };
