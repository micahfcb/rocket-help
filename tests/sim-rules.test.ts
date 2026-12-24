// Every line of the rule tables: launch, water, fire, heat, houses, weapons, hearts, powers, presents.
import assert from "node:assert/strict";
import { test } from "node:test";
import type { Power } from "../src/contract.ts";
import { surfacePoint } from "../src/sim/ground.ts";
import { dist, norm } from "../src/sim/math.ts";
import { offer } from "../src/sim/phases/presents.ts";
import { carry, hurt } from "../src/sim/world.ts";
import { FIRE, IDLE, WATER, at, count, has, moveTo, press } from "./help/sim.ts";
import { shrink } from "../src/sim/spray.ts";
import { HEAT_KEPT, PRESENT_TIME } from "../src/sim/tuning.ts";

const near = (a: number, b: number, by: number, what: string) => assert.ok(Math.abs(a - b) <= by, `${what}: ${a}, expected ${b}`);
/** A planet with one fire, straight ahead of the hovering rocket at `d` metres. */
function oneFire(size: number, d = 6, more = {}) {
  const g = at("arrive", more); g.run(3);
  assert.equal(g.s.phase, "planet");
  const o = (g.w.own.globe as { orbit: { dir: [number, number, number]; f: { nose: [number, number, number] } } }).orbit, a = d / 16;
  const dir = norm([o.dir[0] * Math.cos(a) + o.f.nose[0] * Math.sin(a), o.dir[1] * Math.cos(a) + o.f.nose[1] * Math.sin(a), o.dir[2] * Math.cos(a) + o.f.nose[2] * Math.sin(a)]);
  const fire = { ...g.s.fires[0], size, pos: surfacePoint(g.w.rules.def, dir), normal: dir };
  const far = { ...g.s.fires[3], size: 1 }; // so that the level goes on
  g.s.fires = [fire, far]; g.s.tank = 1;
  return { ...g, fire };
}

test("launch: a full ring gives a boost, a bad release still flies", () => {
  const good = at("launch"), bad = at("launch");
  assert.ok(has(good.run(1.86, press({ launch: true })).concat(good.run(1.5)), "launch"));
  bad.run(0.2, press({ launch: true })); bad.run(1.5);
  assert.equal(good.s.phase, "climb"); assert.equal(bad.s.phase, "climb");
  assert.ok(good.s.boost! > 1); assert.equal(bad.s.boost, 0);
});

test("tank: 6 s of spray on pink, then it drips and says why, and it fills slowly while held", () => {
  const g = at("boss"); g.s.tank = 1;
  const ev = g.run(5.9, WATER); assert.ok(g.s.tank > 0); assert.ok(!has(ev, "empty"));
  assert.ok(has(g.run(0.2, WATER), "empty")); g.run(1, WATER); assert.ok(g.s.jet.pressure < 0.2); assert.equal(g.s.why, "empty");
  g.run(2.2, WATER); assert.ok(g.s.jet.pressure > 0.5, "it sprays again"); g.run(1); assert.equal(g.s.why, null);
});
test("tank: full again about 3 s after letting go", () => {
  const g = at("boss"); g.s.tank = 0; g.run(0.1, WATER);
  g.run(2.9); assert.ok(g.s.tank < 1); g.run(0.6); assert.equal(g.s.tank, 1);
});
test("tank: quick taps never fill it", () => {
  const g = at("boss"); g.s.tank = 0.5; let i = 0;
  g.run(9, () => (i++ % 20 < 10 ? WATER : IDLE)); assert.ok(g.s.tank < 0.1);
});
test("tank: a lake fills it at once", () => {
  const g = at("arrive"); g.run(3); g.s.tank = 0;
  const lake = g.w.rules.def.lakes[0].dir, o = (g.w.own.globe as { orbit: { dir: number[] } }).orbit;
  o.dir = [...lake]; const ev = g.run(0.05);
  assert.equal(g.s.tank, 1); assert.ok(ev.some((e) => e.e === "refill" && e.full));
});

test("fire: one full tank puts out the biggest fire, and one size costs 0.8 s", () => {
  const one = oneFire(3); one.run(0.5, WATER); const was = one.fire.size; one.run(0.8, WATER); near(was - one.fire.size, 1, 0.05, "size per 0.8 s");
  const big = oneFire(5); const ev = big.run(4, WATER); assert.equal(big.fire.size, 0); assert.ok(has(ev, "fireOut"));
});
test("fire: water that touches any part makes it smaller, from near, from far, and from the side", () => {
  for (const d of [3.2, 4.5, 6, 8, 9.5]) { const g = oneFire(4, d), ev = g.run(2, WATER); assert.ok(g.fire.size < 3, `from ${d} m: ${g.fire.size}`); assert.ok(has(ev, "fireSmaller")); }
});
test("fire: after water it does not grow again for 6 s", () => {
  const g = oneFire(3); g.run(0.8, WATER); const was = g.fire.size; g.run(5.5); near(g.fire.size, was, 0.01, "calm"); g.run(5); assert.ok(g.fire.size > was + 0.1);
});
test("fire: nobody steers, and the nose turns to the nearest one by itself", () => {
  const g = oneFire(4, 6), o = (g.w.own.globe as { orbit: { f: { nose: number[] } } }).orbit; o.f.nose = o.f.nose.map((x) => -x); g.run(1.2); assert.ok(has(g.run(1.5, WATER), "fireSmaller"));
});
test("fire: water does nothing to a fire that is far away and not in the picture", () => {
  const g = oneFire(3, 14), f = (g.w.own.globe as { orbit: { f: { nose: number[]; view: number[] } } }).orbit.f; f.nose = f.nose.map((x) => -x); f.view = f.view.map((x) => -x); g.run(3, WATER); assert.ok(g.fire.size >= 3);
});
test("fire: the flame thrower feeds it", () => {
  const g = oneFire(3); const ev = g.run(1.2, FIRE); assert.ok(g.fire.size > 3.8); assert.ok(has(ev, "fireFed"));
});
test("fire: grows one size in 25 s, up to 5", () => {
  const g = oneFire(2, 14); g.run(25); near(g.fire.size, 3, 0.03, "after 25 s"); g.run(20); g.fire.size = 4.9; g.run(10); assert.equal(g.fire.size, 5);
});
test("fire: the rocket glides to the right distance while it sprays", () => {
  const g = oneFire(5, 8.6); g.run(4, WATER); assert.ok(g.fire.size < 1.2, `left: ${g.fire.size}`);
});
test("fire: flames burn, and push the rocket away", () => {
  const g = oneFire(5, 1), was = g.s.rocket.pos; const ev = g.run(0.5); assert.equal(count(ev, "hurt"), 1); assert.ok(dist(was, g.s.rocket.pos) > 1);
});

test("heat: all fires at size 5 for 40 s lose the pink level, and never while water runs", () => {
  const wet = at("arrive"); wet.run(3); for (let i = 0; i < 60; i++) { for (const f of wet.s.fires) f.size = 5; wet.s.tank = 1; wet.run(1, WATER); } assert.equal(wet.s.phase, "planet");
  const g = at("arrive"); g.run(3); for (const f of g.s.fires) f.size = 5;
  g.run(39); assert.equal(g.s.phase, "planet"); assert.ok(g.s.heat > 0.9);
  g.run(2); assert.equal(g.s.phase, "lost"); assert.equal(g.s.lostTo, "heat");
});
test("heat: a fire that goes out cools the planet at once, and a spark does not", () => {
  const g = at("arrive"); g.run(3); const f = g.s.fires[0]; f.size = 0.6; g.s.heat = 0.8; shrink(g.w, f, 1); assert.equal(f.size, 0); assert.ok(Math.abs(g.s.heat - 0.8 * HEAT_KEPT) < 1e-9); assert.ok(HEAT_KEPT < 0.5);
  const h = at("arrive"); h.run(3); const spark = h.s.fires[0]; h.w.burns.get(spark.id)!.spark = true; spark.size = 0.6; h.s.heat = 0.8; shrink(h.w, spark, 1); assert.equal(h.s.heat, 0.8);
});
test("heat: falls again when the fires get smaller", () => {
  const g = at("arrive"); g.run(3); for (const f of g.s.fires) f.size = 1; g.s.heat = 0.5; g.run(2); assert.ok(g.s.heat < 0.3);
});
test("houses: a fire beside them costs the goal, and never the level", () => {
  const g = at("arrive"); const early = g.run(17); assert.ok(!has(early, "houseLost"), "nobody loses a house in the first 15 s"); const ev = g.run(14); assert.ok(has(ev, "houseLost")); assert.equal(g.s.goals.noHouseLost, false); assert.equal(g.s.phase, "planet");
  const calm = at("arrive"); for (const f of calm.s.fires) f.size = 1; calm.run(12); assert.equal(calm.s.goals.noHouseLost, true);
});
test("the way in stays shut while anything burns outside, and then opens", () => {
  const g = at("arrive"); g.run(3); assert.equal(g.s.opening!.open, 0);
  for (const f of g.s.fires) f.size = 0; g.run(1.5); assert.equal(g.s.opening!.open, 1);
  assert.ok(g.s.opening!.smoke > 0.8, "the smoke shows it"); g.run(4); assert.ok(g.s.things.some((t) => t.kind === "sprinkle"), "a trail leads there");
});
test("the hidden fire: size 5, breathes a ring of flame, and is stopped by water", () => {
  const g = at("inside"); g.run(4.6); assert.equal(g.s.fires[0].size, 5);
  g.run(5.5); assert.ok(g.s.fires[0].breath! > 0);
  const dry = g.run(3); assert.ok(has(dry, "fireFed"));
});

test("weapons: a pickup gives 3 shots, and the slot is empty after them", () => {
  const g = at("boss"); g.run(0.1); carry(g.w, "star"); assert.deepEqual(g.s.slots[0], { kind: "star", left: 3 });
  let i = 0; const ev = g.run(3, () => press({ slots: [i++ % 40 < 5, false, false] }));
  assert.equal(count(ev, "shoot"), 3); assert.equal(g.s.slots[0], null);
});
test("climb: the first fire comes before second 15, waits for the player, and 0.8 s of water put it out", () => {
  for (const seed of [1, 2, 3, 4]) {
    const g = at("climb", {}, seed), lump = () => g.s.fires.find((f) => f.adrift); g.run(12, IDLE, () => !!lump() && lump()!.pos[1] - g.s.rocket.pos[1] < 10); assert.ok(lump(), "it is there"); assert.ok(g.s.time < 13);
    g.run(1.5); assert.ok(Math.abs(lump()!.pos[1] - g.s.rocket.pos[1] - 9) < 2, "it stays ahead"); g.level.step(press({ tap: lump()!.pos })); assert.equal(g.s.goal!.kind, "fire"); g.run(1); assert.ok(g.s.jet.aimOn);
    const ev = g.run(1.1, WATER); assert.ok(ev.some((e) => e.e === "fireOut" && !e.last)); assert.ok(g.s.things.filter((t) => t.kind === "sprinkle").length >= 6);
  }
});
test("climb: with full slots nobody swaps by accident, and a tap swaps", () => {
  const start = () => { const g = at("climb"); g.s.slots = [{ kind: "wheel", left: 3 }, { kind: "star", left: 3 }]; return g; }, orn = (g: ReturnType<typeof at>) => g.s.things.find((t) => t.kind === "ornament");
  const still = start(); assert.ok(!has(still.run(30), "swap")); assert.deepEqual(still.s.slots.map((x) => x!.kind), ["wheel", "star"]);
  const g = start(); g.run(20, IDLE, () => !!orn(g) && orn(g)!.pos[1] - g.s.rocket.pos[1] < 14); g.level.step(press({ tap: orn(g)!.pos })); assert.ok(has(g.run(3), "swap")); assert.deepEqual(g.s.slots.map((x) => x!.kind), ["wheel", "ornament"]);
});
/** The cave at the moment when the hidden fire has thrown its two small flames. */
function thrown(spray: boolean, seconds = 2.2) {
  const g = at("inside"); g.run(5); const f = g.s.fires[0]; f.size = 2.4; f.wet = 0;
  const ev = g.run(seconds, () => { g.s.tank = 1; if (spray) f.wet = 1; return IDLE; }); assert.ok(has(ev, "fireFed")); assert.equal(g.s.fires.length, 3); return { ...g, big: f, small: g.s.fires.slice(1) };
}
test("the hidden fire takes a deep breath at half size and throws two small flames. Water in the breath makes them tiny", () => {
  const dry = thrown(false), wet = thrown(true); assert.ok(wet.small[0].size < 0.8 && dry.small[0].size > 1.4); assert.ok(wet.big.size < dry.big.size);
});
test("pink: the thrown flames count as the big one, never grow, and go out with it", () => {
  const g = thrown(false); assert.ok(g.small.every((f) => f.source === g.big.source && f.source !== undefined)); const was = g.small[0].size;
  g.run(25, () => { g.s.hearts = 5; g.s.rocket.pos = [0, -1.7, -51]; return IDLE; }); assert.equal(g.small[0].size, was);
  g.big.size = 0; const ev = g.run(0.05); assert.equal(count(ev, "fireOut"), 2); assert.ok(ev.some((e) => e.e === "fireOut" && e.last)); assert.equal(g.s.phase, "exit");
});
test("pink: a touch of water puts a thrown flame out at once", () => {
  const g = thrown(false), f = g.small[0]; g.level.step(press({ tap: f.pos })); g.run(3, IDLE, () => !!g.s.jet.aimOn && dist(g.s.rocket.pos, f.pos) < 8); g.s.tank = 1; const from = g.s.time;
  g.run(2, WATER, () => f.size === 0); assert.equal(f.size, 0); assert.ok(g.s.time - from < 0.5, `${g.s.time - from}`); assert.ok(g.big.size > 0);
});
test("weapons: holding the button shoots once", () => {
  const g = at("boss"); carry(g.w, "star"); assert.equal(count(g.run(2, press({ slots: [true, false, false] })), "shoot"), 1);
});
test("weapons: a third kind replaces the oldest, the same kind fills up", () => {
  const { w, s } = at("climb");
  carry(w, "wheel"); s.time = 1; carry(w, "star"); s.time = 2; s.slots[0]!.left = 1;
  assert.equal(carry(w, "wheel"), null); assert.equal(s.slots[0]!.left, 3);
  s.time = 3; assert.equal(carry(w, "land"), "star"); assert.deepEqual(s.slots.map((x) => x!.kind), ["wheel", "land"]);
});
test("weapons: the replaced one floats off and can be caught again", () => {
  const g = at("boss"); carry(g.w, "star"); g.s.time++; carry(g.w, "ornament");
  // It steers toward the wheel that drifts by.
  const toward = (kind: string) => () => { const t = g.s.things.find((x) => x.kind === kind), [x, y] = g.s.rocket.pos; g.s.hearts = 4; if (t) moveTo(g.w, Math.max(-9, Math.min(9, x + Math.sign(t.pos[0] - x) * 0.2)), y + Math.sign(t.pos[1] - y) * 0.2); return IDLE; };
  const holds = (kind: string) => () => g.s.slots.some((x) => x?.kind === kind);
  const ev = g.run(20, toward("wheel"), holds("wheel")); assert.ok(ev.some((e) => e.e === "swap" && e.lost === "star"));
  assert.ok(!holds("star")()); g.run(3, toward("star"), holds("star")); assert.ok(holds("star")());
});

test("hearts: a hit costs one, then 1.5 s of safety", () => {
  const { w, s, run } = at("boss"); assert.ok(hurt(w, "test", "boss")); assert.ok(!hurt(w, "test", "boss")); assert.equal(s.hearts, 4);
  run(1.4); assert.ok(!hurt(w, "test", "boss")); run(0.2); assert.ok(hurt(w, "test", "boss"));
});
test("hearts: none left is a loss, with its reason", () => {
  const { w, s, run } = at("boss"); s.hearts = 1; hurt(w, "horns", "boss"); const ev = run(0.1);
  assert.equal(s.phase, "lost"); assert.equal(s.lostTo, "boss"); assert.ok(!has(ev, "won"));
});
test("hearts and tank are full when the boss arrives", () => {
  const g = at("inside"); g.s.hearts = 1; g.s.tank = 0; g.s.fires[0].size = 0; g.run(9); assert.equal(g.s.phase, "bossIntro"); assert.equal(g.s.hearts, 5); assert.equal(g.s.tank, 1);
});
test("the climb never takes the last heart", () => {
  for (let seed = 0; seed < 6; seed++) { const g = at("climb", {}, seed); g.s.hearts = 1; g.run(45, IDLE, () => g.s.phase !== "climb"); assert.equal(g.s.hearts, 1); }
});

const POWERS: [Power, (n: ReturnType<typeof at>, o: ReturnType<typeof at>) => boolean][] = [
  ["tank", (n, o) => n.w.tune.tankTime > o.w.tune.tankTime], ["reach", (n, o) => n.w.tune.reach > o.w.tune.reach],
  ["slot", (n, o) => n.s.slots.length === 3 && o.s.slots.length === 2], ["heart", (n, o) => n.s.hearts === o.s.hearts + 1],
  ["split", (n, o) => n.w.tune.split > o.w.tune.split], ["magnet", (n, o) => n.w.tune.pick > o.w.tune.pick],
];
for (const [power, works] of POWERS) test(`power "${power}" changes the play`, () => assert.ok(works(at("launch", { powers: [power] }), at("launch"))));

test("quiet help: a short climb after one loss, longer openings and slower fires after two", () => {
  const t = (losses: number, help = 0) => at("launch", { losses, help }).w.tune;
  assert.equal(t(0).climbTime, 40); assert.equal(t(1).climbTime, 25); assert.equal(t(0).openMore, 1.5);
  assert.ok(t(2).openMore > 1.5 && t(2).signMore > t(0).signMore && t(2).growSlow > 1); assert.ok(t(0, 1).signMore < t(0).signMore, "three wins in a row make it harder");
});

test("presents: ten kids, every gift counts, and the goal needs all", () => {
  const g = at("presents"); assert.equal(g.s.presents.total, 10);
  g.s.things = g.s.things.slice(1); g.run(PRESENT_TIME * 3, IDLE, () => g.s.phase === "gift"); assert.equal(g.s.phase, "gift"); assert.equal(g.s.goals.allPresents, false);
});
test("presents: who catches one and then touches nothing is flown to the nearest child, and the state says which", () => {
  let flown = 0;
  for (let seed = 1; seed <= 20; seed++) {
    const g = at("presents", {}, seed), t = g.s.things.filter((x) => x.kind === "present")[6 + (seed % 3)]; g.s.things = [t]; g.level.step(press({ tap: t.pos })); // a child that stands alone
    g.run(12, IDLE, () => g.s.presents.held + g.s.presents.given > 0); if (g.s.presents.given) continue; // the child stood right there
    flown++; assert.equal(g.s.presents.held, 1, `seed ${seed}: caught`); g.run(0.05);
    const to = g.s.give; assert.ok(to, "a child is marked"); assert.equal(g.s.goal?.kind, "kid"); assert.equal(g.s.goal!.id, to.kid);
    const ev = g.run(12, IDLE, () => g.s.presents.given > 0); assert.ok(has(ev, "give"), `seed ${seed}: given`); assert.ok(g.s.kidsGiven!.length); assert.ok(g.s.presents.held || g.s.give === null);
  }
  assert.ok(flown > 6, `${flown}`);
});
test("presents: who steers is left alone, and is flown on after letting go", () => {
  const g = at("presents"), t = g.s.things.find((x) => x.kind === "present")!; g.level.step(press({ tap: t.pos })); g.run(12, IDLE, () => g.s.presents.held > 0);
  g.run(1.5, press({ touch: true, hold: [0, -1] })); assert.equal(g.s.goal, null); assert.ok(g.s.give || g.s.presents.held === 0);
  if (g.s.presents.held) { g.run(0.5); assert.equal(g.s.goal, null); g.run(1); assert.ok(g.s.goal); }
});
test("presents: no time limit while the player does something, and an end when nobody does", () => {
  const g = at("presents"); g.s.things = []; for (let i = 0; i < 6; i++) { g.level.step(press({ tap: g.s.rocket.pos })); g.run(PRESENT_TIME * 0.6); assert.equal(g.s.phase, "presents"); assert.equal(g.s.party, 0); }
  g.run(PRESENT_TIME * 0.5); assert.ok(g.s.party > 0);
});
test("gift: two different new powers, one is taken, then the level is won", () => {
  const g = at("gift"); const [a, b] = g.s.offer!; assert.notEqual(a, b);
  g.level.choose("nonsense" as Power); g.run(0.1); assert.equal(g.s.phase, "gift");
  g.level.choose(a); const ev = g.run(0.1); assert.ok(has(ev, "won")); assert.equal(g.s.phase, "won");
  assert.ok(!offer(at("gift", { powers: [a as Power] }).w).includes(a), "the other one comes again"); assert.ok(offer(at("gift", { powers: [a as Power] }).w).includes(b));
});
