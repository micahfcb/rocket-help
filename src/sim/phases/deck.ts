/**
 * Sea planet, the last fire: the deck of the ferry. It is the phase "inside" without a tunnel. Fires come out of the chimney in waves and run to their places on the deck.
 * Around the deck is water, and there the tank fills. After each wave the deck rises and sinks: the ferry breathes. In the end it opens its eye, and its fountain lifts the rocket up.
 */
import type { Fire, V3 } from "../../contract.ts";
import { ROCKET_H, STEP } from "../../contract.ts";
import { CAVE_FLOOR, CAVE_HOVER, caveZ } from "../cave.ts";
import { clamp, dist, ease, mix, norm, smooth, tangent } from "../math.ts";
import { BLOW_EVERY, BLOW_R, BLOW_SIGN } from "../tuning.ts";
import { addThing, drop, go, type World } from "../world.ts";

/** Seconds: before the first wave, the glow in the chimney, the run to the places, the breath after a wave, and how long a fire is tame after its run. */
const FIRST = 0.8, GLOW = 0.9, RUN = 1.6, BREATH = 1.7, TAME = 1.5;
/** The rocket begins this far behind the middle, over the stern. */
const START = 7.5;
/** A fire on the deck grows this much at most. */
const GROWS = 1;
/** The end, in seconds: the eye opens, the fountain comes and carries the rocket up, and the rocket flies on. */
const WAKES = 1.2, FOUNTAIN = 1.7, ON_TOP = 4.2, LEAVES = 5;
const HIGH = 9;

type Wave = { act: "wait" | "glow" | "run" | "burn" | "breathe"; t: number; /** Seconds until each fire blows. */ blow: number[]; drops: Map<number, V3> };
const own = (w: World) => w.own.deck as Wave;
const deckOf = (w: World) => w.rules.def.inside.deck!;

/** The eye stands on the stern side, and turns at most so far away from the chimney (radians, as in the camera). So "drag up" is up in the picture too. The nose turns all the way round. */
export const DECK_TURN = 0.5;
export function deckView(view: V3): V3 { const a = clamp(Math.atan2(view[0], -view[2]), -DECK_TURN, DECK_TURN); return [Math.sin(a), 0, -Math.cos(a)]; }

export function enterDeck(w: World) {
  const s = w.s, cz = caveZ(w.rules.def);
  s.fires = []; s.deck = { wave: 0, waves: deckOf(w).waves.length, breath: 0, wake: 0 };
  s.rocket.pos = [0, CAVE_FLOOR + CAVE_HOVER, cz + START];
  w.own.deck = { act: "wait", t: 0, blow: [], drops: new Map() } satisfies Wave;
}

/** Beside the ferry: here the tank fills. */
export function overWater(w: World, x: number, z: number) { const [a, b] = deckOf(w).half; return Math.hypot(x / a, (z - caveZ(w.rules.def)) / b) > 1; }

/** Runs the waves. True when the last one is out. */
export function waves(w: World, burn: (from: V3) => void): boolean {
  const s = w.s, o = own(w), d = s.deck!, all = deckOf(w).waves, hole = deckOf(w).hole, act = (a: Wave["act"]) => { o.act = a; o.t = 0; };
  o.t += STEP;
  if (o.act === "wait" && o.t >= FIRST) {
    act("glow");
    // The fires of a wave: small and in the chimney, until they run.
    s.fires = all[d.wave].map((f) => ({ id: w.nextId++, pos: hole, normal: [0, 1, 0] as V3, size: 0.4, wet: 0, miss: 0, breath: 0, source: 0 }));
    s.fires.forEach((f, i) => w.burns.set(f.id, { most: all[d.wave][i].size + GROWS, air: true, spark: false, act: "", t: 0, first: all[d.wave][i].size, held: 0, from: [0, 0, 1], mark: 0 }));
    o.blow = s.fires.map((_, i) => 1.4 * i);
  } else if (o.act === "glow") {
    for (const f of s.fires) f.breath = smooth(o.t / GLOW);
    if (o.t >= GLOW) act("run");
  } else if (o.act === "run") {
    const k = Math.min(1, o.t / RUN);
    s.fires.forEach((f, i) => {
      const to = all[d.wave][i];
      f.breath = 1 - k; f.size = 0.4 + (to.size - 0.4) * k;
      const p = mix(hole, to.pos, smooth(k)); f.pos = [p[0], p[1] + 1.2 * Math.sin(k * Math.PI), p[2]];
      if (k === 1) { f.pos = to.pos; w.burns.get(f.id)!.air = false; }
    });
    if (k === 1) act("burn");
  } else if (o.act === "burn") {
    for (const f of s.fires) w.burns.get(f.id)!.t += STEP;
    s.fires.forEach((f, i) => blow(w, o, f, i, burn));
    if (s.fires.every((f) => f.size === 0)) {
      if (d.wave === all.length - 1) return true;
      act("breathe");
    }
  } else if (o.act === "breathe") {
    s.deck = { ...d, breath: Math.sin(Math.PI * Math.min(1, o.t / BREATH)) ** 2 };
    if (o.t >= BREATH) { s.deck = { ...d, breath: 0, wave: d.wave + 1 }; act("wait"); o.t = FIRST; }
  }
  return false;
}
/** A fire that has just arrived pushes the rocket away and does not burn it: nobody can know where it will stand. */
export const hot = (w: World, f: Fire) => { const b = w.burns.get(f.id)!; return !b.air && b.t > TAME; };
/** It draws in air and blows out a ring of flame, unless water hits it. */
function blow(w: World, o: Wave, f: Fire, i: number, burn: (from: V3) => void) {
  if (f.size === 0) { f.breath = 0; return; }
  if (f.wet > 0.3) { o.blow[i] = 0; f.breath = Math.max(0, f.breath! - STEP * 3); return; }
  o.blow[i] += STEP;
  f.breath = smooth((o.blow[i] - BLOW_EVERY) / BLOW_SIGN);
  if (o.blow[i] < BLOW_EVERY + BLOW_SIGN) return;
  o.blow[i] = 0; f.breath = 0;
  w.events.push({ e: "fireFed", id: f.id, pos: f.pos });
  if (Math.hypot(f.pos[0] - w.s.rocket.pos[0], f.pos[2] - w.s.rocket.pos[2]) < BLOW_R) burn(f.pos);
}

/** The ferry wakes up and says thank you. Returns true while it flies the rocket. */
export function leaveDeck(w: World) {
  const s = w.s, r = s.rocket, t = s.t, hole = deckOf(w).hole, o = own(w), was = t - STEP, low = CAVE_FLOOR + CAVE_HOVER;
  if (was <= 0.2 && t > 0.2) w.events.push({ e: "whale", pos: hole });
  s.deck = { ...s.deck!, wake: smooth((t - 0.2) / WAKES), breath: smooth((t - 0.5) / 1.2) * (1 - smooth((t - FOUNTAIN) / 0.3)) };
  // Over the hole, and then up on the water.
  const up = smooth((t - FOUNTAIN) / 1.1), off = Math.max(0, t - ON_TOP), y = low + HIGH * up + (up === 1 ? 0.25 * Math.sin((t - FOUNTAIN) * 5) : 0) + 14 * off * off;
  const to = mix(r.pos, [hole[0], y, hole[2] + 0.4], ease(3.6, STEP));
  r.pos = [to[0], t < FOUNTAIN ? r.pos[1] + (y - r.pos[1]) * ease(4, STEP) : y, to[2]];
  const k = smooth(off / 0.5), view = r.view!; r.nose = norm([view[0] * (1 - k), k + 0.02, view[2] * (1 - k) - 0.02]); r.up = tangent(k > 0 ? [-view[0], 1 - k, -view[2]] : [0, 1, 0], r.nose);
  r.speed = up > 0 && up < 1 ? 9 : 1 + 28 * off; r.bank *= 0.95;
  if (was <= FOUNTAIN && t > FOUNTAIN) {
    w.events.push({ e: "fountain", pos: hole });
    fling(w, o.drops, hole);
  }
  fall(w, o.drops, t > FOUNTAIN + 0.5);
  if (t >= LEAVES) go(w, "bossIntro");
}
/** Sprinkles fly up from a place, and fall down again. */
export function fling(w: World, drops: Map<number, V3>, from: V3) {
  for (let i = 0; i < 16; i++) { const a = i * 2.4, p = addThing(w, "sprinkle", [from[0], from[1] + ROCKET_H, from[2]], 0.3, i % 6); drops.set(p.id, [Math.cos(a) * (1 + (i % 4) * 0.7), 13 + (i % 5) * 1.1, Math.sin(a) * (1 + (i % 4) * 0.7)]); }
}
export function fall(w: World, drops: Map<number, V3>, takes: boolean) {
  const s = w.s;
  for (const p of s.things) {
    const v = drops.get(p.id); if (!v) continue;
    drops.set(p.id, [v[0], v[1] - 9 * STEP, v[2]]); p.pos = [p.pos[0] + v[0] * STEP, p.pos[1] + v[1] * STEP, p.pos[2] + v[2] * STEP];
    if (p.pos[1] < CAVE_FLOOR) drop(w, p);
    else if (takes && dist(p.pos, s.rocket.pos) < w.tune.pick) { drop(w, p); s.sprinkles = (s.sprinkles ?? 0) + 1; w.events.push({ e: "pickup", kind: "sprinkle", pos: p.pos }); }
  }
}
