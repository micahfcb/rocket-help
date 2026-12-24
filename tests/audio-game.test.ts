// What the ear gets from the real rules: breaths before a leap, the flight, the landing, a flame lit again, and water as it is drawn.
import assert from "node:assert/strict";
import { test } from "node:test";
import { egg as eggBank } from "../src/audio/banks/egg.ts";
import { music } from "../src/audio/banks/music.ts";
import { egg } from "../src/audio/bosses/egg.ts";
import { putOn } from "../src/audio/looks.ts";
import { Beds } from "../src/audio/beds.ts";
import { game } from "../src/audio/banks/game.ts";
import { Drawn } from "../src/audio/lab/drawn.ts";
import { fireAt, still } from "../src/audio/lab/state.ts";
import type { Player } from "../src/audio/music/player.ts";
import { pink } from "../src/audio/places/pink.ts";
import type { Play, Voices } from "../src/audio/voices.ts";
import { STEP, type LevelState, type Look } from "../src/contract.ts";
import { levelOf } from "../src/sim/level.ts";
import { placeRules } from "../src/sim/places.ts";
import { createWorld } from "../src/sim/world.ts";
import { LEAP_SIGN, LEAP_TIME } from "../src/sim/tuning.ts";
import { ear as earOf } from "./help/ear.ts";
import { IDLE } from "./help/sim.ts";

type Hit = Play & { name: string; t: number; stopped?: number };
function ear() {
  const hits: Hit[] = [], beds: Record<string, number> = {}, clock = { t: 0 };
  const voices = {
    get now() { return clock.t; },
    play(name: string, p: Play) { assert.ok(game.sounds[name], name); const h: Hit = { name, t: clock.t, ...p }; hits.push(h); return h; },
    hush() { for (const k of Object.keys(beds)) beds[k] = 0; }, duck() {}, quiet() {},
    stop(h: Hit | null) { if (h) h.stopped ??= clock.t; },
    bed(name: string, _: string, gain: number, _rate = 1, _cut = 0, key = name) { beds[key] = gain; },
  };
  const all = new Beds(voices as unknown as Voices, { tone: () => 72, step: () => 60 } as unknown as Player);
  return { hits, beds, clock, all, of: (name: string) => hits.filter((h) => h.name === name) };
}

/** Plays the planet by the real rules. `drive` may change the fires before each step. */
function planet(seconds: number, drive: (s: LevelState, t: number) => void, here = pink) {
  const rules = placeRules("pink"), x = ear(), l = levelOf(createWorld({ place: "pink", rocket: 5, powers: [], seed: 3, losses: 0, help: 0 }, { ...rules, def: here.place }), "arrive"), s = l.state, fed: number[] = [];
  while (s.phase !== "planet") l.step(IDLE);
  for (; x.clock.t < seconds; x.clock.t += STEP) {
    drive(s, x.clock.t);
    for (const e of l.step(IDLE)) if (e.e === "fireFed") { fed.push(x.clock.t); x.all.fed(s, e.id, here); }
    x.all.update(s, STEP, here, null);
  }
  return { ...x, fed };
}
const is = (a: number, b: number, by: number, what: string) => assert.ok(Math.abs(a - b) <= by, `${what}: ${a}, not ${b}`);
const of = (s: LevelState, way: string) => s.fires.filter((f) => pink.place.fires[f.source!]?.way?.kind === way);

test("a leap: breath, flight and landing follow each other", () => {
  let set = false;
  const { of: heard, fed } = planet(3 + LEAP_SIGN, (s, t) => { if (!set && t > 0.5) { set = true; for (const f of s.fires) if (of(s, "leap")[0] !== f) f.size = 0; of(s, "leap")[0].size = 1.4; } });
  const [breath, ...more] = heard("fireBreath"), [air] = heard("whoosh"), [down] = heard("landHit");
  assert.equal(more.length, 0); assert.equal(fed.length, 1); assert.equal(heard("whoosh").length, 1);
  is(air.t - breath.t, LEAP_SIGN, 0.15, "breath"); is(down.t - air.t, LEAP_TIME, 0.05, "flight"); is(down.t, fed[0], 0.001, "landing");
});

test("a spark that is put out: the breath stops, and nothing flies", () => {
  let set = false;
  const { of: heard } = planet(3 + LEAP_SIGN, (s, t) => {
    if (!set && t > 0.5) { set = true; for (const f of s.fires) if (of(s, "leap")[0] !== f) f.size = 0; of(s, "leap")[0].size = 1.4; }
    const pair = of(s, "leap"); if (t > 1.6 && pair.length > 1) pair[1].size = 0;
  });
  assert.equal(heard("fireBreath").length, 1); is(heard("fireBreath")[0].stopped!, 1.6, 0.05, "stop");
  assert.equal(heard("whoosh").length + heard("landHit").length, 0);
});

test("a flame lit again: one quiet breath, then a small flare", () => {
  // The pink planet has no such flames any more. A later planet may.
  const here = { ...pink, place: { ...pink.place, fires: [{ dir: pink.place.fires[0].dir, size: 1.6, way: { kind: "group", count: 3, spread: 2.3, again: 3.2 } as const }] } };
  let set = false;
  const { of: heard, fed } = planet(5, (s, t) => { if (!set && t > 0.5) { set = true; s.fires[0].size = 0; } }, here);
  const [breath, ...more] = heard("fireBreath"), [flare] = heard("flare");
  assert.equal(more.length, 0); assert.equal(fed.length, 1);
  is(flare.t - breath.t, LEAP_SIGN, 0.15, "breath"); assert.ok(breath.gain! <= 0.6 && flare.gain! <= 0.55 && flare.rate! > 1.2);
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
    const run = (seconds: number, each = () => {}) => { for (let i = 0; i < seconds / STEP; i++) { each(); x.all.update(s, STEP, pink, null, drawn ? { ...eye.step(s) } : null); x.clock.t += STEP; } };
    run(0.2); assert.equal(x.beds.jet, 0);
    s.jet.on = true; s.jet.pressure = 1; run(1); assert.ok(x.beds.jet > 0.6 && x.beds.onGround > 1.2 && !x.beds.rootHiss);
    s.fires = [fireAt(5)]; s.fires[0].wet = 1; run(0.5); const thin = x.beds.rootHiss; assert.ok(thin > 0.3 && thin < 0.6 && x.beds.onGround < 0.1);
    run(0.8, () => { s.fires[0].size -= STEP / 0.8; }); assert.ok(x.beds.rootHiss > 2 * thin, "a fire that shrinks fast hisses loud");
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

/** Runs a still state for some seconds, and gives what was heard. */
function still4(seconds: number, change: (s: LevelState) => void) {
  const x = ear(), s = still(); s.maxHearts = 5; s.opening!.pos = [0, 14, 8]; change(s);
  for (let i = 0; i < seconds / STEP; i++) { x.all.update(s, STEP, pink, null); x.clock.t += STEP; x.beds.top = Math.max(x.beds.top ?? 0, x.beds.caveBreath); }
  return x;
}
test("the last heart: a slow reminder, only while it counts, and silent during a sign", () => {
  assert.equal(still4(10, (s) => { s.hearts = 1; }).of("lastHeart").length, 4);
  assert.equal(still4(10, (s) => { s.hearts = 2; }).of("lastHeart").length, 0);
  assert.equal(still4(10, (s) => { s.hearts = 1; s.phase = "presents"; }).of("lastHeart").length, 0);
  assert.equal(still4(10, (s) => { s.hearts = 1; s.phase = "boss"; s.boss = { id: "egg", pos: [0, 0, -9], nose: [0, 0, 1], act: "sign", t: 0, len: 2, stage: 0, v: {} }; }).of("lastHeart").length, 0);
});
test("the cave: it breathes only when nothing burns outside, and louder when the rocket faces it", () => {
  const to = still4(5, (s) => { s.rocket.nose = [0, 1, 0]; }).beds.top, off = still4(5, (s) => { s.rocket.nose = [0, -1, 0]; }).beds.top;
  assert.ok(to > 1.5 * off && off > 0.2, `${to} ${off}`);
  assert.equal(still4(5, (s) => { s.fires = [fireAt(2)]; }).beds.top, 0);
});
test("the button of an empty tank gurgles, and does not stutter", () => {
  const x = ear(), s = still(); s.tank = 0; s.jet.pressure = 0;
  for (let i = 0; i < 120; i++) { s.jet.on = i % 20 < 10 && i > 2; x.all.update(s, STEP, pink, null); x.clock.t += STEP; }
  assert.equal(x.of("gurgle").length, 2); assert.equal(x.of("jetStart").length, 0);
});
test("fire on fire says whoomp, and not twice at once", () => {
  const x = ear(), s = still(); s.fires = [fireAt(3)]; s.jet.on = true; s.jet.kind = "fire";
  x.all.fed(s, 1, pink); x.clock.t = 0.3; x.all.fed(s, 1, pink); x.clock.t = 1; x.all.fed(s, 1, pink);
  assert.equal(x.of("whoomp").length, 1 + 1); assert.equal(x.of("flare").length, 0);
});
test("too hot: one soft tone that repeats faster, and stops at once when a fire is out", () => {
  const x = ear(), s = still(), run = (seconds: number, h: (t: number) => number) => { for (let i = 0; i < seconds / STEP; i++) { s.tooHot = h(i * STEP); x.all.update(s, STEP, pink, null); x.clock.t += STEP; } };
  run(2, () => 0); assert.equal(x.of("tooHot").length, 0);
  run(15, (t) => 0.001 + t / 15.1); const at = x.of("tooHot").map((h) => h.t), gaps = at.slice(1).map((t, i) => t - at[i]);
  assert.ok(gaps.length > 14 && gaps[0] > 1.3 && gaps.at(-1)! < 0.55, `${gaps}`); for (let i = 1; i < gaps.length; i++) assert.ok(gaps[i] <= gaps[i - 1] + 0.02);
  const n = at.length, t = x.clock.t; run(3, () => 0); assert.equal(x.of("tooHot").length, n); is(x.of("tooHot").at(-1)!.stopped!, t, 0.001, "stops at once");
});
test("the space monster: the tip wakes it, once, and it does not snore any more", () => {
  const x = ear(), s = still(), m = { id: 7, kind: "monster", pos: [1, 34, 0], alert: 0, r: 1.6 } as unknown as LevelState["things"][0];
  s.phase = "climb"; s.rocket.pos = [0, 0, 0]; s.things = [m];
  const run = (seconds: number) => { for (let i = 0; i < seconds / STEP; i++) { m.pos = [1, m.pos[1] - 9 * STEP, 0]; x.all.update(s, STEP, pink, null); x.clock.t += STEP; } };
  run(1); assert.ok(x.of("snore").length === 1 && !x.of("wake").length); s.tip = "wake"; run(0.5); s.tip = null; m.alert = 0; run(1.5); m.alert = 1; run(0.5);
  assert.equal(x.of("wake").length, 1); assert.equal(x.of("snore").length, 1); assert.ok(x.of("snore")[0].stopped !== undefined);
});
test("the egg: its pushed rock nudges softly, and a rock that breaks does not", () => {
  const x = earOf(eggBank), s = still(); s.phase = "boss"; s.rocket.pos = [0, 0, 0]; s.boss = { id: "egg", pos: [0, 0, -4], nose: [0, 0, 1], act: "open", t: 0, len: 3, stage: 1, v: {} };
  const bump = (px: number) => x.hear(s, [{ e: "bump", pos: [px, 0, -1] }], pink, egg); x.hear(s, [], pink, egg);
  bump(0.8); assert.equal(x.of("eggNudge").length, 1); assert.equal(x.of("hurt").length, 0);
  bump(8); s.boss.act = "hurt"; bump(0.8); assert.equal(x.of("eggNudge").length, 1);
});
test("six looks: each has its own short figure, and water and trail begin differently", () => {
  const all = (["rainbow", "gold", "candy", "stars", "bubbles", "sprinkles"] as Look[]).map((look) => {
    const x = ear(), voices = { now: 0, play: (name: string, p: Play) => { x.hits.push({ name, t: p.at ?? 0, ...p }); assert.ok(game.sounds[name] || music.sounds[name], name); return null; } };
    putOn(look, voices as unknown as Voices, { step: (n: number) => 72 + [0, 2, 4, 5, 7, 9, 11][n % 7] + 12 * Math.floor(n / 7) } as unknown as Player);
    assert.ok(Math.max(...x.hits.map((h) => h.t)) < 0.6, look); for (const h of x.hits) if (/^(bell|mallet|pluck)/.test(h.name)) assert.ok(Math.abs(h.note! - Number(h.name.split(".")[1])) <= 17, `${look} ${h.name} ${h.note}`);
    return { first: x.hits[0].name, figure: x.hits.map((h) => `${h.name}${h.note ?? ""}`).join() };
  });
  assert.equal(new Set(all.map((a) => a.figure)).size, 6); assert.deepEqual(all.map((a) => a.first), ["drip", "drip", "drip", "whoosh", "whoosh", "whoosh"]);
});
