// Ice that has to open: only the flame button is held, from the moment the picture asks for it, and nothing else. It must open, from every place.
import assert from "node:assert/strict";
import { test } from "node:test";
import type { Input, V3 } from "../src/contract.ts";
import { cross, norm, rotate, tangent } from "../src/sim/math.ts";
import type { Orbit } from "../src/sim/phases/orbit.ts";
import { at, has, press } from "./help/sim.ts";

const FLAME = press({ fire: true }), ICE = { place: "ice" } as const;
type G = ReturnType<typeof at>;
/** The three signals never name two tools. */
const agree = (g: G, input: Input) => {
  const { tip, wants, hint } = g.s, flame = tip === "melt" || tip === "flood";
  if (flame) { assert.equal(wants, "fire", `${tip} and wants ${wants}`); assert.ok(hint !== "water" && hint !== "refill" && hint !== "root", `${tip} and hint ${hint}`); }
  else assert.notEqual(wants, "fire"); if (input.fire && !input.water && flame) assert.ok(!g.s.fires.some((f) => f.wet > 0.05));
};
/** Every outside fire is out, and the rocket hovers `metres` from the thin place, in the direction `turn`. */
function quiet(metres: number, turn: number, nose: number, seed = 7) {
  const g = at("arrive", ICE, seed); g.run(5, press(), () => g.s.phase === "planet"); for (const f of g.s.fires) f.size = 0;
  const up = norm(g.s.opening!.pos), o = (g.w.own.globe as { orbit: Orbit }).orbit, way = rotate(tangent([0.31, 0.95, 0.05], up), up, turn);
  o.dir = norm(rotate(up, norm(cross(up, way)), metres / 16)); o.f.vel = [0, 0, 0]; o.f.nose = o.f.view = rotate(tangent(up, o.dir), o.dir, nose);
  return g;
}
/** In the cave, before the fire. */
function cavern(x: number, z: number) {
  const g = at("inside", ICE), def = g.w.rules.def.inside; g.run(9, press(), () => g.s.rocket.pos[2] < -def.length - 2.2); g.run(0.1); g.s.rocket.pos = [x, g.s.rocket.pos[1], -def.length - z]; g.s.rocket.safe = 99; return g;
}
const hold = (g: G, seconds: number, input: () => Input, stop: () => boolean) => { let t = 0; const ev = g.run(seconds, () => { t++; g.s.rocket.safe = 99; if (t > 2) agree(g, input()); return input(); }, stop); return { t: t / 60, ev }; };

test("the thin place: held flame flies there and opens it, from every side and from the far side of the planet", () => {
  for (const metres of [1, 5, 9, 16, 28, 45]) for (const turn of [0, 1.57, 3.14, 4.7]) for (const nose of [0, 1.6, 3.1]) {
    const g = quiet(metres, turn, nose), { t } = hold(g, 14, () => FLAME, () => g.s.opening!.open === 1);
    assert.equal(g.s.opening!.open, 1, `${metres} m, side ${turn}, nose ${nose}: ${g.s.opening!.open}`); assert.ok(t < 4.5 + metres / 7, `${metres} m: ${t} s`);
    hold(g, 6, () => FLAME, () => g.s.phase === "inside"); assert.equal(g.s.phase, "inside", "and in it goes");
  }
});
test("an old goal and a finger on the ground do not stop it for long: whoever lets go is taken to the ice", () => {
  const g = quiet(20, 1, 2); g.run(0.1, press({ tap: norm([-g.s.opening!.pos[0], 0.2, -g.s.opening!.pos[2]]).map((x) => x * 16) as V3 })); assert.ok(g.s.goal); hold(g, 14, () => FLAME, () => g.s.opening!.open === 1); assert.equal(g.s.opening!.open, 1);
});
test("in the cavern: held flame melts the waterfall and never feeds the fire, from many places, also with the finger on the fire", () => {
  for (const [x, z] of [[0, 3], [0, 6], [-8, 12], [8, 12], [-6, 20], [6, 20], [0, 24]] as const) for (const finger of [false, true]) {
    const g = cavern(x, z), fire = g.s.fires[0], was = fire.size; g.run(0.2);
    const { t, ev } = hold(g, 14, () => (finger ? press({ fire: true, touch: true, at: fire.pos }) : FLAME), () => g.s.falls === 1);
    assert.equal(g.s.falls, 1, `${x} ${z} ${finger}: ${g.s.falls}`); assert.ok(t < 8, `${t} s`); assert.ok(has(ev, "flood")); assert.ok(fire.size < was + 1.1, `the fire has ${fire.size}`);
  }
});
test("in the cavern: held water still puts out the fire, and then no picture asks for flame", () => {
  const g = cavern(0, 6); g.run(0.2); assert.equal(g.s.tip, "flood");
  const { ev } = hold(g, 40, () => press({ water: true }), () => g.s.phase !== "inside"); assert.ok(has(ev, "fireOut")); assert.equal(g.s.phase, "exit");
  const h = cavern(0, 6); h.run(1, press({ water: true })); assert.equal(h.s.tip, null); assert.notEqual(h.s.wants, "fire"); h.run(3.2); assert.equal(h.s.tip, "flood"); h.run(0.5, press({ water: true })); h.run(0.1, FLAME); assert.equal(h.s.tip, "flood");
});
test("on the climb: held flame flies to the chunk that shows the picture, and opens it", () => {
  for (const x of [-7, -3, 0, 4, 7]) for (const seed of [1, 2, 7]) {
    const g = at("climb", ICE, seed); g.run(14, press(), () => g.s.tip === "melt"); assert.equal(g.s.tip, "melt"); const a = (g.w.own.climb as { across: { x: number; tx?: number } }).across; a.x = x; a.tx = x; let cut = false;
    hold(g, 6, () => FLAME, () => g.s.tip !== "melt").ev.forEach((e) => { if (e.e === "cut") cut = true; }); assert.ok(cut, `x ${x}, seed ${seed}`);
  }
});
