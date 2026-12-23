// What the ear gets from the real rules: breaths before a leap, the flight, the landing, a flame lit again, and water as it is drawn.
import assert from "node:assert/strict";
import { test } from "node:test";
import { Beds } from "../src/audio/beds.ts";
import { game } from "../src/audio/banks/game.ts";
import { Drawn } from "../src/audio/lab/drawn.ts";
import { fireAt, still } from "../src/audio/lab/state.ts";
import type { Player } from "../src/audio/music/player.ts";
import { pink } from "../src/audio/places/pink.ts";
import type { Play, Voices } from "../src/audio/voices.ts";
import { STEP, type LevelState } from "../src/contract.ts";
import { createLevel } from "../src/sim/level.ts";
import { IDLE } from "./help/sim.ts";

type Hit = Play & { name: string; t: number; stopped?: number };
function ear() {
  const hits: Hit[] = [], beds: Record<string, number> = {}, clock = { t: 0 };
  const voices = {
    get now() { return clock.t; },
    play(name: string, p: Play) { assert.ok(game.sounds[name], name); const h: Hit = { name, t: clock.t, ...p }; hits.push(h); return h; },
    stop(h: Hit | null) { if (h) h.stopped ??= clock.t; },
    bed(name: string, _: string, gain: number) { beds[name] = gain; },
  };
  const all = new Beds(voices as unknown as Voices, { tone: () => 72 } as unknown as Player);
  return { hits, beds, clock, all, of: (name: string) => hits.filter((h) => h.name === name) };
}

/** Plays the planet by the real rules. `drive` may change the fires before each step. */
function planet(seconds: number, drive: (s: LevelState, t: number) => void) {
  const x = ear(), l = createLevel({ place: "pink", rocket: 5, powers: [], seed: 3, losses: 0, help: 0 }, "arrive"), s = l.state, fed: number[] = [];
  while (s.phase !== "planet") l.step(IDLE);
  for (; x.clock.t < seconds; x.clock.t += STEP) {
    drive(s, x.clock.t);
    for (const e of l.step(IDLE)) if (e.e === "fireFed") { fed.push(x.clock.t); x.all.fed(s, e.id, pink); }
    x.all.update(s, STEP, pink, null);
  }
  return { ...x, fed };
}
const is = (a: number, b: number, by: number, what: string) => assert.ok(Math.abs(a - b) <= by, `${what}: ${a}, not ${b}`);
const of = (s: LevelState, way: string) => s.fires.filter((f) => pink.place.fires[f.source!]?.way?.kind === way);

test("a leap: breath, flight and landing follow each other", () => {
  let set = false;
  const { of: heard, fed } = planet(5, (s, t) => { if (!set && t > 0.5) { set = true; for (const f of s.fires) if (of(s, "leap")[0] !== f) f.size = 0; of(s, "leap")[0].size = 1.4; } });
  const [breath, ...more] = heard("fireBreath"), [air] = heard("whoosh"), [down] = heard("landHit");
  assert.equal(more.length, 0); assert.equal(fed.length, 1); assert.equal(heard("whoosh").length, 1);
  is(air.t - breath.t, 1.9, 0.12, "breath"); is(down.t - air.t, 0.75, 0.05, "flight"); is(down.t, fed[0], 0.001, "landing");
});

test("a spark that is put out: the breath stops, and nothing flies", () => {
  let set = false;
  const { of: heard } = planet(5, (s, t) => {
    if (!set && t > 0.5) { set = true; for (const f of s.fires) if (of(s, "leap")[0] !== f) f.size = 0; of(s, "leap")[0].size = 1.4; }
    const pair = of(s, "leap"); if (t > 1.6 && pair.length > 1) pair[1].size = 0;
  });
  assert.equal(heard("fireBreath").length, 1); is(heard("fireBreath")[0].stopped!, 1.6, 0.05, "stop");
  assert.equal(heard("whoosh").length + heard("landHit").length, 0);
});

test("a flame lit again: one quiet breath, then a small flare", () => {
  let set = false;
  const { of: heard, fed } = planet(5, (s, t) => { if (!set && t > 0.5) { set = true; const g = of(s, "group"); for (const f of s.fires) if (!g.includes(f)) f.size = 0; g[0].size = 0; } });
  const [breath, ...more] = heard("fireBreath"), [flare] = heard("flare");
  assert.equal(more.length, 0); assert.equal(fed.length, 1);
  is(flare.t - breath.t, 1.9, 0.12, "breath"); assert.ok(breath.gain! <= 0.6 && flare.gain! <= 0.55 && flare.rate! > 1.2);
});

test("two breaths at once, a breath seen late, and water that stops one", () => {
  const x = ear(), s = still(), a = fireAt(3), b = { ...fireAt(3, -5), id: 2 }; s.phase = "inside"; s.fires = [a, b]; a.breath = 0; b.breath = 0;
  const run = (n: number, f: () => void) => { for (let i = 0; i < n; i++) { f(); x.all.update(s, STEP, pink, null); x.clock.t += STEP; } };
  run(30, () => { a.breath! += 0.01; });
  b.breath = 0.5; run(1, () => {});
  assert.equal(x.of("fireBreath").length, 2); is(x.of("fireBreath")[1].skip!, 0.95, 0.01, "half a breath");
  const t = x.clock.t; run(5, () => { a.breath = Math.max(0, a.breath! - 0.05); });
  is(x.of("fireBreath")[0].stopped!, t, 0.001, "stops with the first water"); assert.equal(x.of("fireBreath")[1].stopped, undefined);
});

test("water follows the picture, and the state when there is no picture", () => {
  for (const drawn of [true, false]) {
    const x = ear(), s = still(), eye = new Drawn(); s.jet.hit = [0, 0, 1]; s.jet.to = [0, 5, 15];
    const run = (seconds: number) => { for (let i = 0; i < seconds / STEP; i++) { x.all.update(s, STEP, pink, null, drawn ? { ...eye.step(s) } : null); x.clock.t += STEP; } };
    run(0.2); assert.equal(x.beds.jet, 0);
    s.jet.on = true; s.jet.pressure = 1; run(1); assert.ok(x.beds.jet > 0.6 && x.beds.onGround > 1.2 && !x.beds.rootHiss);
    s.fires = [fireAt(3)]; s.fires[0].wet = 1; run(0.5); assert.ok(x.beds.rootHiss > 1 && x.beds.onGround < 0.1);
    s.fires[0].wet = 0; s.fires[0].miss = 1; run(0.5); assert.ok(x.beds.tips > 1.5 && x.beds.onGround < 0.1);
    s.fires = []; s.jet.pressure = 0.05; s.tank = 0; run(4);
    const n = x.of("drip").length; assert.ok(x.beds.jet < 0.05);
    if (drawn) assert.equal(n, eye.now.drips); else assert.ok(n >= 4);
    s.jet = { ...s.jet, on: true, pressure: 1, kind: "fire" }; run(1); assert.ok(x.beds.flame > 0.95);
    s.jet.on = false; run(1.5); for (const k of ["jet", "flame", "onGround", "rootHiss", "tips"]) assert.ok(x.beds[k] < 0.02, k);
    assert.equal(x.of("drip").length, n);
  }
});

test("a new picture that counts its drops from nothing makes no sound of its own", () => {
  const x = ear(), s = still(), l = { jet: 0, flame: 0, hiss: 0, tips: 0, splash: 0, drips: 7 };
  for (const drips of [7, 7, 0, 0, 1]) x.all.update(s, STEP, pink, null, { ...l, drips });
  assert.equal(x.of("drip").length, 1);
});
