// The ways of the outside fires: creep, leap, group. Small places of one fire each, so that each way is tested alone.
import assert from "node:assert/strict";
import { test } from "node:test";
import type { FireWay } from "../src/contract.ts";
import { pink } from "../src/places/pink.ts";
import { surfacePoint, surfaceRadius } from "../src/sim/ground.ts";
import { angle, dist, len, norm } from "../src/sim/math.ts";
import { levelOf } from "../src/sim/level.ts";
import { placeRules } from "../src/sim/places.ts";
import { setupOf } from "../src/sim/players/run.ts";
import { LEAP_SIGN, LEAP_TIME } from "../src/sim/tuning.ts";
import { createWorld } from "../src/sim/world.ts";
import { IDLE, count } from "./help/sim.ts";

const metres = (a: number[], b: number[]) => angle(norm(a as [number, number, number]), norm(b as [number, number, number])) * 16;
/** The pink planet with one fire from its list. The rocket stays away, and the tests wet the fire by hand. */
function only(kind: FireWay["kind"], losses = 0, again = 0) {
  const found = pink.fires.find((f) => f.way?.kind === kind)!, at = again ? { ...found, way: { ...found.way, again } as FireWay } : found, rules = placeRules("pink");
  const w = createWorld(setupOf(1, { losses }), { ...rules, def: { ...rules.def, fires: [at] } }), level = levelOf(w, "arrive"), s = w.s;
  const run = (seconds: number, each = () => {}) => { const all = []; for (let i = 0; i < Math.round(seconds * 60); i++) { each(); all.push(...level.step(IDLE)); } return all; };
  run(2.85); assert.equal(s.phase, "planet");
  return { w, s, run, way: at.way as Extract<FireWay, { kind: typeof kind }>, def: at };
}

test("pink: four outside fires, and each has another way", () => assert.deepEqual(pink.fires.map((f) => f.way?.kind ?? "calm"), ["calm", "creep", "leap", "group"]));
test("the picture can draw them: at most 12 entries, also with a spark", () => assert.ok(pink.fires.reduce((n, f) => n + (f.way?.kind === "group" ? f.way.count : f.way?.kind === "leap" ? 2 : 1), 0) <= 12));

test("creep: it moves over the ground to its goal and burns the house there", () => {
  const { s, run, way } = only("creep"); if (way.kind !== "creep") return;
  const from = s.fires[0].pos, was = metres(from, way.to); run(3);
  assert.ok(Math.abs(was - metres(s.fires[0].pos, way.to) - 3 * way.speed) < 0.1); assert.ok(Math.abs(len(s.fires[0].pos) - surfaceRadius(pink, norm(s.fires[0].pos))) < 0.01, "it stays on the ground");
  run(30); assert.ok(metres(s.fires[0].pos, way.to) < 0.3, "it stops at the goal"); assert.ok(s.housesLost.length > 0); assert.equal(s.phase, "planet");
});
test("creep: water holds it back", () => { const { s, run } = only("creep"); const was = s.fires[0].pos; run(2, () => { s.fires[0].wet = 1; }); assert.ok(dist(was, s.fires[0].pos) < 0.02); });

test("leap: at half size a spark marks the place, it draws breath, and then it leaps there once", () => {
  const { s, w, run, way } = only("leap"); if (way.kind !== "leap") return;
  const f = s.fires[0], from = f.pos; run(1); assert.equal(s.fires.length, 1, "not before half size");
  f.size = 1.4; run(0.1); assert.equal(s.fires.length, 2); const spark = s.fires[1];
  assert.ok(metres(spark.pos, way.to) < 0.01); assert.equal(spark.source, f.source); assert.ok(dist(from, surfacePoint(pink, way.to)) < 7, "the player can see the place from the fire");
  run(LEAP_SIGN / 2); assert.ok(f.breath! > 0.3 && f.size > 1.6, "it swells"); assert.ok(dist(f.pos, from) < 0.01);
  run(LEAP_SIGN / 2 + 0.1); assert.ok(w.burns.get(f.id)!.air); assert.ok(len(f.pos) > surfaceRadius(pink, norm(f.pos)) + 0.5, "it flies");
  const ev = run(LEAP_TIME); assert.equal(count(ev, "fireFed"), 1); assert.ok(metres(f.pos, way.to) < 0.01); assert.equal(s.fires.length, 1, "the spark is gone"); assert.equal(f.breath, 0);
  f.size = 1; run(5); assert.equal(s.fires.length, 1, "only once");
});
test("leap: whoever puts out the spark stops it", () => {
  const { s, run } = only("leap"), f = s.fires[0], from = f.pos; f.size = 1.4; run(0.5); s.fires[1].size = 0; run(4);
  assert.equal(s.fires.length, 1); assert.ok(dist(f.pos, from) < 0.01); assert.equal(f.breath, 0); assert.ok(f.size > 1.3 && f.size < 1.7);
});
test("leap: the spark is no fire of its own for the heat", () => { const { s, run } = only("leap"); s.fires[0].size = 1.4; run(0.5); assert.equal(s.heat, 0); });

test("group on pink: a flame that is out stays out", () => { const { s, run } = only("group"); s.fires[0].size = 0; run(15); assert.equal(s.fires[0].size, 0); });
test("group elsewhere: a flame that is out is lit again by a neighbour, with a sign", () => {
  const { s, run, way } = only("group", 0, 3.2); if (way.kind !== "group") return;
  assert.equal(s.fires.length, way.count); s.fires[0].size = 0; run(way.again - 0.3); assert.equal(s.fires[0].size, 0); assert.ok(s.fires.some((f) => f.breath! > 0.8), "a neighbour draws breath");
  const ev = run(0.4); assert.ok(s.fires[0].size > 0); assert.equal(count(ev, "fireFed"), 1); run(0.1); assert.ok(s.fires.every((f) => !f.breath));
});
test("group: water on the neighbours holds them back, and a sweep ends it", () => {
  const { s, run } = only("group"); s.fires[0].size = 0; run(8, () => { for (const f of s.fires) f.wet = 1; }); assert.equal(s.fires[0].size, 0);
  for (const f of s.fires) f.size = 0; run(8); assert.ok(s.fires.every((f) => f.size === 0)); assert.equal(s.opening!.open, 1);
});
test("group: the flames stay small, and still overheat the planet when nobody comes", () => { const { s, run } = only("group"); run(80, () => { s.hearts = 4; }); assert.ok(s.fires.every((f) => f.size <= 2)); assert.equal(s.phase, "lost"); assert.equal(s.lostTo, "heat"); });
test("after a loss all fires are smaller, and none is missing", () => { for (const kind of ["creep", "leap", "group"] as const) { const a = only(kind), b = only(kind, 1); assert.equal(a.s.fires.length, b.s.fires.length); assert.ok(b.s.fires[0].size < a.s.fires[0].size); assert.ok(b.s.fires[0].size >= 1); } });
