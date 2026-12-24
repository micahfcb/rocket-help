// "The fire does not go out": every way to hold water near a fire, and what happens then.
import assert from "node:assert/strict";
import { test } from "node:test";
import type { Fire, PlaceId, V3 } from "../src/contract.ts";
import { cross, norm, rotate, tangent } from "../src/sim/math.ts";
import type { Orbit } from "../src/sim/phases/orbit.ts";
import { at, press } from "./help/sim.ts";

const WATER = press({ water: true }), PLACES: PlaceId[] = ["pink", "ice", "red", "green", "orange", "honey", "sea", "autumn", "farm", "tree"];
/** `metres` from `dir`, in the direction `turn`. */
const beside = (dir: V3, metres: number, turn: number): V3 => { const way = rotate(tangent([0.31, 0.95, 0.05], dir), dir, turn); return norm(rotate(dir, norm(cross(dir, way)), metres / 16)); };
/** The rocket hovers `metres` from an outside fire, and its nose points `nose` radians beside it. */
function near(place: PlaceId, fire: number, metres: number, turn: number, nose = 0) {
  const g = at("arrive", { place }); g.run(5, press(), () => g.s.phase === "planet");
  const f = g.s.fires.find((x) => x.source === fire)!, o = (g.w.own.globe as { orbit: Orbit }).orbit, up = norm(f.pos);
  o.dir = beside(up, metres, turn); o.f.vel = [0, 0, 0]; o.f.nose = o.f.view = rotate(tangent(up, o.dir), o.dir, nose); g.s.rocket.safe = 99;
  return { ...g, f };
}
/** Two fires, as far from the rocket, on both sides of the nose. */
function two(metres = 7, side = 0.6) {
  const g = near("pink", 0, metres, 0), [a, b] = g.s.fires, o = (g.w.own.globe as { orbit: Orbit }).orbit, nose = o.f.nose;
  const put = (f: Fire, turn: number) => { const way = rotate(nose, o.dir, turn), dir = norm(rotate(o.dir, norm(cross(o.dir, way)), metres / 16)); f.pos = dir.map((x) => x * 16) as V3; f.normal = dir; f.size = 3; g.w.burns.get(f.id)!.way = undefined; };
  put(a, side); put(b, -side); g.s.fires = [a, b];
  return { ...g, a, b, wettest: () => (a.wet > b.wet ? a : b).wet > 0.1 ? (a.wet > b.wet ? a : b) : null };
}

test("two fires, equally far: the one under the held finger goes out, and the other does not", () => {
  for (const metres of [4, 6, 8]) for (const side of [0.2, 0.5, 1, 1.5]) for (const left of [true, false]) {
    const g = two(metres, side), mine = left ? g.a : g.b, other = left ? g.b : g.a;
    g.run(4, () => press({ water: true, touch: true, at: mine.pos }), () => mine.size === 0);
    assert.equal(mine.size, 0, `${metres} m, ${side} to the side`); assert.ok(other.size > 2, `the other has ${other.size}`);
  }
});
test("two fires, equally far, and no finger: one is chosen within 0.3 s, and the water stays on it until it is out", () => {
  for (const metres of [3, 4, 6, 8]) for (const side of [0.2, 0.5, 1, 1.5, 2.5]) {
    const g = two(metres, side); let first: Fire | null = null, when = 0, t = 0;
    g.run(6, () => { t++; const on = g.wettest(); if (on && !first) { first = on; when = t / 60; } if (first && first.size > 0 && on) assert.equal(on, first, `${metres} m, ${side}: it changed after ${t / 60} s`); return WATER; }, () => !!first && first.size === 0);
    assert.ok(first && when <= 0.3, `${metres} m, ${side}: ${when} s`); assert.equal((first as Fire).size, 0);
  }
});
test("no finger: the nearer of two fires is chosen, also from every direction of the nose", () => {
  for (const nose of [0, 1.5, 3, -1.5]) { const g = near("pink", 0, 6, 1, nose); g.run(1.5, WATER); assert.ok(g.f.size < 4.2, `nose ${nose}: ${g.f.size}`); }
});
test("every outside fire goes out for a held button, from 1.5 to 10 m, from all sides, however the nose points", () => {
  for (const place of PLACES) for (let n = 0; n < at("arrive", { place }).w.rules.def.fires.length; n++) for (const metres of [1.5, 4, 7, 10]) for (const turn of [0, 1.57, 3.14, 4.7]) for (const nose of [0, 1.6, 3.1]) {
    const g = near(place, n, metres, turn, nose), was = g.s.fires.reduce((a, f) => a + f.size, 0); g.run(4, WATER);
    assert.ok(g.s.fires.reduce((a, f) => a + f.size, 0) < was - 1.2, `${place}, fire ${n}, ${metres} m, side ${turn}, nose ${nose}`);
  }
});
test("a fire farther away, and in the picture: the rocket glides there while the button is held", () => {
  for (const metres of [12, 15, 18]) { const g = near("pink", 0, metres, 2); g.s.fires = [g.f]; g.run(5, WATER); assert.ok(g.f.size < 4, `${metres} m: ${g.f.size}`); }
});
test("a fire that is about to leap goes out for whoever stays on it. It never waits out the water", () => {
  for (const place of ["pink", "ice"] as const) {
    const n = at("arrive", { place }).w.rules.def.fires.findIndex((f) => f.way?.kind === "leap"), g = near(place, n, 6, 1); let least = 9;
    const ev = g.run(6, () => { least = Math.min(least, g.f.size); assert.ok(g.f.size < least + 0.15, `${place}: it grew to ${g.f.size}`); return WATER; }, () => g.f.size === 0);
    assert.equal(g.f.size, 0, place); assert.ok(ev.some((e) => e.e === "fireOut" && e.id === g.f.id)); assert.ok(!g.s.fires.some((f) => g.w.burns.get(f.id)?.spark && f.size > 0), "its spark is gone too");
  }
});
test("an almost empty tank: it says so at once, and whoever only holds the button still puts out the biggest fire", () => {
  const g = near("pink", 0, 6, 1); g.s.tank = 0.05; g.run(0.6, WATER); assert.equal(g.s.why, "empty"); assert.ok(g.s.source, "the arrow to the lake");
  let t = 0; g.run(25, () => { t++; return WATER; }, () => g.f.size === 0); assert.equal(g.f.size, 0); assert.ok(t / 60 < 20, `${t / 60} s`);
});
test("a fire that had water does not grow again for 6 s, and then so slowly that a look away costs nothing", () => {
  const g = near("pink", 0, 6, 1); g.run(2, WATER); const was = g.f.size; g.run(5); assert.ok(g.f.size <= was); g.run(10); assert.ok(g.f.size < was + 0.5);
});
test("flame instead of water: the fire grows, and the water button glows within a moment", () => {
  for (const from of ["planet", "inside"] as const) {
    const g = from === "planet" ? near("pink", 0, 6, 1) : at("inside"); if (from === "inside") { g.run(9, press(), () => g.s.rocket.pos[2] < -47); g.run(2); }
    g.run(1, press({ fire: true })); assert.equal(g.s.wants, "water", from); assert.equal(g.s.hint, "water", from);
    g.run(0.2, WATER); assert.equal(g.s.wants, null);
  }
});
