// Whoever misses gets more time: the compost heap, the dives, the mill, the piles of leaves, the buoys, and the signs and openings of the bosses. And the slow player, who needs it.
import assert from "node:assert/strict";
import { test } from "node:test";
import type { Ev, PlaceId, V3 } from "../src/contract.ts";
import { STEP } from "../src/contract.ts";
import { holePos } from "../src/sim/dig.ts";
import { norm } from "../src/sim/math.ts";
import { fresh, met, miss, slower, type Patience } from "../src/sim/patience.ts";
import type { Arena } from "../src/sim/phases/boss.ts";
import { finished } from "../src/sim/places.ts";
import { playRound, setupOf } from "../src/sim/players/run.ts";
import { pilePos } from "../src/sim/wind.ts";
import { IDLE, WATER, at, count, press } from "./help/sim.ts";

type G = ReturnType<typeof at>;
type Heap = { act: string; t: number; pace: Patience };
const planet = (place: PlaceId, seed = 7) => { const g = at("arrive", { place }, seed); g.run(5, IDLE, () => g.s.phase === "planet"); return g; };
const near = (a: number, b: number, what: string) => assert.ok(Math.abs(a - b) < 0.12, `${what}: ${a?.toFixed(2)}, not ${b}`);
/** Nobody gets hurt and nothing gets lost while a test waits. */
const safe = (g: G, input = IDLE) => () => { g.s.heat = 0; g.s.hearts = 5; g.s.tank = 1; g.s.rocket.safe = 9; g.s.housesLost = []; return input; };
const above = (g: G, p: V3) => { (g.w.own.globe as { orbit: { dir: V3 } }).orbit.dir = norm(p); };

test("the second miss in a row makes it half as long again, a hit keeps the time as it is, and there is a last step", () => {
  const p = fresh(), after = (f: () => void) => { f(); return slower(p); };
  assert.deepEqual([after(() => miss(p)), after(() => miss(p)), after(() => met(p)), after(() => miss(p)), after(() => miss(p)), after(() => { miss(p); miss(p); })], [1, 1.5, 1.5, 1.5, 2.25, 2.25]);
});

// ------------------------------------------------------------ the compost heap

const hall = (losses = 0, seed = 7) => at("inside", { place: "farm", losses }, seed), heap = (g: G) => g.w.own.heap as Heap;
/** How long the fire looks out and runs, each time, when nobody does anything. */
function pace(g: G, seconds: number) {
  const looks: number[] = [], runs: number[] = []; let t = 0, was = "look";
  g.run(seconds, () => { t += STEP; return IDLE; }, () => { const now = heap(g).act; if (now !== was) { (was === "look" ? looks : runs).push(t); was = now; t = 0; } return false; });
  return { looks, runs };
}
test("heap: each time that nobody hits the fire, it looks out longer and runs slower, up to 8 s and 4.5 s", () => {
  const p = pace(hall(), 60); [4, 4.8, 7.2, 8, 8].forEach((s, i) => near(p.looks[i], s, `look ${i}`)); [3.9, 4.5, 4.5, 4.5].forEach((s, i) => near(p.runs[i], s, `run ${i}`));
});
test("heap: after a loss it starts one step slower", () => { const p = pace(hall(1), 30); near(p.looks[0], 5.6, "look"); near(p.looks[1], 7.2, "look"); near(p.runs[0], 4.5, "run"); });
test("heap: water holds the fire until its third is gone, taps with a pause of 1.6 s hold it too, and it never gets faster again", () => {
  for (const seed of [1, 2, 3]) for (const taps of [false, true]) {
    const g = hall(0, seed), f = g.s.fires[0]; g.run(40, IDLE, () => heap(g).pace.steps === 2 && heap(g).act === "look"); g.run(0.5); const whole = f.size; let t = 0;
    const ev = g.run(40, () => { t += STEP; g.s.tank = 1; return !taps || t % 1.6 < 0.4 ? WATER : IDLE; }, () => heap(g).act === "run"), gone = whole - f.size;
    assert.equal(count(ev, "dive"), 1); assert.ok(gone > 1.65 && gone < 1.9, `seed ${seed}, ${taps ? "taps" : "held"}: ${gone.toFixed(2)} is gone`); assert.deepEqual(heap(g).pace, { missed: 0, steps: 2 });
  }
});
test("heap: the fire does not grow while it waits", () => { const g = hall(), was = g.s.fires[0].size; g.run(60); assert.ok(g.s.fires[0].size <= was); });

// ------------------------------------------------------------ outside, and the climb

/** Three times of the same thing: at first, after two misses, and after three. */
const grows = (time: (steps: number) => number, what: string) => { const [a, b, c] = [0, 1, 2].map(time); assert.ok(Math.abs(b / a - 1.5) < 0.06 && Math.abs(c / a - 2.25) < 0.1, `${what}: ${a.toFixed(2)} ${b.toFixed(2)} ${c.toFixed(2)}`); };
test("farm, outside: after two missed carrots the runs take half as long again", () => {
  grows((steps) => {
    const g = planet("farm"), f = g.s.fires[0]; g.s.fires.forEach((x, i) => { if (i) x.size = 0; }); f.size = g.w.burns.get(f.id)!.first * 0.45; g.run(3, safe(g), () => g.s.digs!.length > 0);
    const o = Object.values(g.w.own).find((x) => x && typeof x === "object" && "seen" in x && "pace" in x) as { pace: Patience }; assert.equal(o.pace.steps, 0); o.pace.steps = steps;
    let t = 0; const to = holePos(g.w.rules.def, g.s.digs![0].to); g.run(20, () => { t += STEP; above(g, to); return safe(g)(); }, () => !g.s.digs!.length); return t;
  }, "run");
});
test("autumn: after two burnt piles the next ones smoke longer", () => {
  grows((steps) => {
    const g = planet("autumn"), o = () => g.w.own.wind as { pace: Patience; later: boolean }; let i = -1, t = 0; g.run(40, safe(g), () => { i = g.s.piles!.findIndex((p) => p.smoke > 0); return i >= 0; }); assert.ok(i >= 0);
    g.run(40, () => { t += STEP; o().later = true; o().pace.steps = steps; above(g, pilePos(g.w.rules.def, i)); g.s.wind = { ...g.s.wind!, left: 9 }; return safe(g)(); }, () => g.s.piles![i].smoke === 0 || g.s.piles![i].burnt); assert.ok(g.s.piles![i].burnt); return t;
  }, "smoke");
});
test("autumn: whoever sprays on two sails gets a slower mill, and more water does not push it any more", () => {
  const g = at("inside", { place: "autumn" }), o = () => (g.w.own.mill as { pace: Patience }).pace, quarter = () => { const from = g.s.mill!.turn; g.run(0.5); return Math.PI / 4 / ((g.s.mill!.turn - from + Math.PI * 2) % (Math.PI * 2)); };
  g.run(0.2); const calm = quarter(), full = g.s.fires[0].size, wet = () => { g.s.fires[0].size = full; return safe(g, WATER)(); };
  g.run(40, wet, () => o().steps === 2); assert.equal(o().steps, 2); g.run(4, safe(g)); near(quarter() / calm, 2.25, "slower"); g.run(5, wet); assert.ok(g.s.mill!.speed < 0.05, `${g.s.mill!.speed}`);
});

test("sea: when nobody taps the lighthouse, it turns to the nearest fire by itself after 12 s", () => {
  const g = planet("sea"); let t = 0; const ev = g.run(30, () => { t += STEP; return safe(g)(); }, () => g.s.beam!.on); assert.ok(g.s.beam!.on && count(ev, "beam") === 1); assert.ok(t > 10 && t < 13, `${t} s`);
});

// ------------------------------------------------------------ the bosses

const arena = (g: G) => g.w.own.arena as Arena;
test("bosses: two attacks without an opening make the next signs half as long again, once. The pot and the glove keep theirs, and the traffic light opens for whoever stands still", () => {
  for (const place of finished()) {
    const g = at("boss", { place }), was = g.w.tune.signMore; let more = 0; const seen = new Set<number>(); g.run(120, safe(g), () => { more = g.w.tune.signMore - was; seen.add(more); return g.s.phase !== "boss"; });
    if (g.w.rules.boss.steady || place === "race") assert.equal(more, 0, place); else { assert.equal(seen.size, 2, `${place}: ${[...seen]}`); assert.ok(more > 0.5 && more < 2, `${place}: ${more}`); }
  }
});
test("bosses: after 20 s without a hit, or 60 s in all, every opening stays 12 s longer, once", () => {
  for (const place of finished()) {
    const g = at("boss", { place }); let t = 0; const was = g.w.tune.openMore; g.run(45, () => { t += STEP; return safe(g)(); }, () => arena(g).tired); assert.ok(t > 19.5 && t < 20.5, `${place}: ${t} s`); assert.ok(g.w.tune.openMore >= was + 12);
    const now = g.w.tune.openMore; g.run(60, safe(g)); assert.ok(g.w.tune.openMore === now, place);
    const h = at("boss", { place }); let u = 0; h.run(70, () => { u += STEP; arena(h).dry = 0; return safe(h)(); }, () => arena(h).tired); assert.ok(u > 59 && u < 61, `${place}: ${u} s`);
  }
});
test("bosses: whoever presses the buttons all the time gets no longer openings and signs, and gets them again after a quiet moment", () => {
  for (const place of finished()) {
    const g = at("boss", { place }), was = [g.w.tune.openMore, g.w.tune.signMore]; let n = 0; g.run(50, () => press({ ...safe(g)(), water: ++n % 20 < 10, slots: [n % 20 < 10, n % 20 >= 10, false] }));
    if (g.s.phase !== "boss" || g.s.boss!.stage) continue;
    assert.ok(arena(g).worn && !arena(g).tired, place); assert.deepEqual([g.w.tune.openMore, g.w.tune.signMore], was, place); g.run(40, safe(g), () => arena(g).tired); assert.ok(arena(g).tired, place);
  }
});
test("the worn out pot: after three tosses its fire burns down by itself, but not for whoever holds the water", () => {
  const cold = (input: typeof IDLE) => { const g = at("boss", { place: "farm" }); let t = 0; const ev = g.run(80, () => { t += STEP; return safe(g, input)(); }, () => g.s.boss!.act === "open"); return { t, opened: ev.some((e) => e.e === "bossOpen") }; };
  const a = cold(IDLE); assert.ok(a.opened && a.t > 20 && a.t < 45, `${a.t} s`); assert.ok(!cold(press({ water: true, fire: true })).opened);
});

// ------------------------------------------------------------ the slow player

test("the slow player gets the fire out of the greenhouse in less than 50 s, and no fight takes a beginner or a slow player longer than 150 s", () => {
  for (const place of finished()) for (const who of ["slow", "beginner"] as const) for (const seed of [1, 2, 3]) {
    let from = 0; const took: Partial<Record<string, number>> = {}; playRound(who, setupOf(seed, { place }), { watch: (e: Ev, t) => { if (e.e !== "phase") return; if (e.phase === "inside" || e.phase === "boss") from = t; else if (e.phase === "exit") took.inside = t - from; else if (e.phase === "bossOut") took.boss = t - from; } });
    if (place === "farm") assert.ok(took.inside! < 50, `${who}, seed ${seed}: ${took.inside} s inside`); assert.ok((took.boss ?? 0) < 150, `${place}, ${who}, seed ${seed}: ${took.boss} s`);
  }
});
