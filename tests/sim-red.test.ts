// Planet 3: the breath, the mouth, the feather, and the winged unicorn.
import assert from "node:assert/strict";
import { test } from "node:test";
import type { V3 } from "../src/contract.ts";
import { red } from "../src/places/red.ts";
import { FLIGHT, unicorn } from "../src/sim/bosses/unicorn.ts";
import { DEEP } from "../src/sim/breath.ts";
import { airRadius, backHeight, flat, overLake } from "../src/sim/ground.ts";
import { cross, norm, rotate, tangent } from "../src/sim/math.ts";
import { playRound, setupOf } from "../src/sim/players/run.ts";
import { IDLE, WATER, at, count, has, moveTo, press } from "./help/sim.ts";

const RED = { place: "red" } as const;
const planet = () => { const g = at("arrive", RED); g.run(4, IDLE, () => g.s.phase === "planet"); return g; };
/** Everything outside is out, and the rocket stands `far` metres from the gate. */
const calm = (far: number) => {
  const g = planet(), gate = red.opening.gate!, o = (g.w.own.globe as { orbit: { dir: V3 } }).orbit;
  for (const f of g.s.fires) f.size = 0;
  o.dir = norm(rotate(gate, norm(cross(gate, red.arrive.dir)), far / 16)); return g;
};
const wheels = (g: ReturnType<typeof at>) => g.s.shots.filter((x) => x.kind === "rainbow");

test("nothing stands under the sleeping animal, and the gate is free", () => {
  const free = (dir: V3, room: number) => { for (let a = 0; a < 6.3; a += 0.5) { const t = tangent([0.3, 0.9, 0.2], dir); if (backHeight(red, norm(rotate(dir, norm(cross(dir, rotate(t, dir, a))), room / 16))) > 0) return false; } return backHeight(red, dir) === 0; };
  for (const x of [...red.houses, ...red.kids]) assert.ok(free(x.dir, 2.4) && !overLake(red, x.dir)); for (const x of red.trees) assert.ok(free(x.dir, 1.5));
  for (const f of red.fires) { assert.ok(free(f.dir, 3)); if (f.way && "to" in f.way) assert.ok(free(f.way.to, 2)); } assert.ok(free(red.opening.gate!, 1.5)); assert.ok(backHeight(red, red.opening.dir) > 1);
});
test("the breath: in for about 3 s and out for about 3.6 s, with an event at each turn, and flames duck for 2.5 s", () => {
  const g = at("presents", RED), turns: { into: boolean; t: number }[] = []; let deep = 0;
  for (let i = 0; i < 60 * 13.6; i++) { for (const e of g.level.step(IDLE)) if (e.e === "breath") turns.push({ into: e.into, t: g.s.time }); if (g.s.breath! < DEEP) deep++; assert.ok(Math.abs(g.s.breath!) <= 1); }
  assert.ok(turns.length === 4 && turns.every((x, i) => i === 0 || x.into !== turns[i - 1].into)); assert.ok(deep / 120 > 2.4 && deep / 120 < 2.9, `${deep / 120}`);
});
test("water always shrinks a fire, and one splash puts out a fire that ducks", () => {
  const drop = (want: "in" | "out") => {
    const g = planet(), f = g.s.fires[0], o = (g.w.own.globe as { orbit: { dir: V3; f: { nose: V3; view: V3 } } }).orbit;
    g.run(8, () => { g.s.rocket.safe = 9; return IDLE; }, () => (want === "in" ? g.s.breath! < DEEP - 0.05 : g.s.breath! > 0.1 && g.s.breath! < 0.5));
    o.dir = norm(rotate(norm(f.pos), norm(cross(norm(f.pos), red.arrive.dir)), 6 / 16)); o.f.nose = o.f.view = tangent(norm(f.pos), o.dir); for (const x of g.s.fires) if (x !== f) x.size = 0; f.size = 5; g.run(0.4, WATER); const was = f.size; g.run(0.3, WATER); return was - f.size;
  };
  const slow = drop("out"), fast = drop("in"); assert.ok(slow > 0.3, `${slow}`); assert.ok(fast > slow * 4, `${fast} and ${slow}`);
});
test("the breath is worth it: who lets go of the water near a fire sees it duck within 2 s, and saves the planet clearly faster", () => {
  const near = (water: boolean) => { const g = planet(), f = g.s.fires[0], o = (g.w.own.globe as { orbit: { dir: V3 } }).orbit; o.dir = norm(rotate(norm(f.pos), norm(cross(norm(f.pos), red.arrive.dir)), 6 / 16)); g.w.own.breath = { t: 0.1, hurry: false, learned: 0, quiet: 0 }; let t = 0; g.run(12, () => { g.s.tank = 1; f.size = 5; t += 1 / 60; return press({ water }); }, () => g.s.breath! < DEEP); return t; };
  assert.ok(near(false) < 2, `${near(false)}`); assert.ok(near(true) > 8, `${near(true)}`);
  const mean = (name: Parameters<typeof playRound>[0]) => { let t = 0; for (let i = 1; i <= 20; i++) t += playRound(name, setupOf(i, RED), { stop: "enter" }).savedAt; return t / 20; };
  assert.ok(mean("strong waiter") < mean("strong") * 0.7); assert.ok(mean("waiter") < mean("beginner"));
});
test("the reveal shows the trick: a ball of water falls into a small wheel, and the wings are wet. Nothing hurts", () => {
  const g = at("bossIntro", RED); let ball = 0; const ev = g.run(9, () => { if (g.s.things.some((x) => x.kind === "drop")) ball++; return IDLE; }, () => g.s.phase === "boss");
  assert.ok(ball > 45); assert.equal(count(ev, "meet"), 1); assert.ok(!has(ev, "hurt")); assert.equal(g.s.boss!.v.wet, 0); assert.equal(g.s.things.length, 0); assert.equal(wheels(g).length, 0);
});
test("water reaches the horn from every height, and no wheel hurts while it sits on the perch", () => {
  for (const y of [-6, 0, 5]) { const g = at("boss", RED), b = g.s.boss!; b.stage = 1; g.run(20, IDLE, () => wheels(g).length > 0); b.v.wet = 1; g.run(0.05); moveTo(g.w, 0, y); assert.ok(wheels(g).every((x) => x.fake)); g.run(3.4, WATER); assert.equal(b.stage, 2, `from ${y}`); assert.equal(g.s.hearts, g.s.maxHearts); }
});
test("the first fire walks to and fro with the breath, and water holds it", () => {
  const g = planet(), f = g.s.fires[0], all: V3[] = []; g.run(8, () => { all.push(f.pos); return IDLE; }); const span = Math.max(...all.map((p) => flat(p, all[0]))); assert.ok(span > 1 && span < 5, `${span} m`);
  const was = f.pos; g.run(3, () => { f.wet = 1; return IDLE; }); assert.ok(flat(was, f.pos) < 0.1);
});
test("the mouth stays shut while something burns outside, and a tap says why", () => {
  const g = planet(); let most = 0; g.level.step(press({ tap: g.s.opening!.pos })); assert.equal(g.s.goal!.kind, "cave"); assert.equal(g.s.why, "fires");
  g.run(9, () => { most = Math.max(most, g.s.opening!.open); g.s.rocket.safe = 9; return IDLE; }); assert.ok(most > 0.3 && most < 0.5, `${most}`); assert.equal(g.s.phase, "planet");
});
test("a tap on the mouth: the rocket flies to the gate, waits, and slips in by itself. Early or late costs nothing", () => {
  let longest = 0;
  for (let wait = 0; wait < 7; wait += 0.7) {
    const g = calm(9); g.run(1.6 + wait); g.level.step(press({ tap: g.s.opening!.pos })); let tip = false;
    const t = g.s.time; g.run(12, () => { tip ||= g.s.tip === "gate"; return IDLE; }, () => g.s.phase === "enter"); assert.equal(g.s.phase, "enter"); longest = Math.max(longest, g.s.time - t); assert.equal(g.s.hearts, g.s.maxHearts);
    g.run(3, IDLE, () => g.s.phase === "inside"); assert.equal(g.s.phase, "inside");
  }
  assert.ok(longest < 6, `${longest} s`);
});
test("a held finger on the mouth, and a rocket that rests on the nose, also get in", () => {
  const g = calm(8); g.run(12, () => press({ touch: true, at: g.s.opening!.pos }), () => g.s.phase === "enter"); assert.equal(g.s.phase, "enter");
  const h = calm(0); (h.w.own.globe as { orbit: { dir: V3 } }).orbit.dir = red.opening.dir; h.run(14, IDLE, () => h.s.phase === "enter"); assert.equal(h.s.phase, "enter");
});
test("in the belly the fire draws in with the animal, blows when the breath turns, and water stops the blow", () => {
  for (const wet of [false, true]) {
    const g = at("inside", RED); g.run(9, IDLE, () => g.s.rocket.pos[2] < -red.inside.length - 1); let out = 0, drawn = 0;
    g.run(14, () => { const f = g.s.fires[0]; g.s.rocket.safe = 9; f.size = 5; if (wet) f.wet = 1; if ((f.breath ?? 0) > 0.5) { drawn++; if (g.s.breath! > 0.2) out++; } return IDLE; });
    assert.ok(wet ? drawn < 60 : drawn > 60, `${drawn}`); assert.ok(out < 10, `${out} steps drawn in while the animal breathes out`);
  }
});
test("climb: water on the rainbow fire leaves a feather that turns white", () => {
  const g = at("climb", RED); let white = 0, seen = 0; const f = () => g.s.fires.find((x) => x.size > 0 && x.rainbow);
  const ev = g.run(20, () => { const e = f(), t = g.s.things.find((x) => x.kind === "feather"); if (t) { seen++; white = Math.max(white, t.alert); } return e ? press({ water: true, touch: true, at: [e.pos[0], g.s.rocket.pos[1], e.pos[2]] }) : IDLE; });
  assert.ok(has(ev, "fireOut")); assert.ok(seen > 120, `${seen}`); assert.equal(white, 1); assert.ok(!g.s.things.some((x) => x.kind === "feather"));
});
test("the presents float over the back, and never inside it", () => {
  for (let seed = 1; seed < 30; seed++) for (const t of at("presents", RED, seed).s.things) assert.ok(Math.hypot(...t.pos) >= airRadius(red, norm(t.pos)) + 1);
});

// ------------------------------------------------------------ the boss
test("every wheel has a sign of 2 s or more, and needs 2 s or more to the rocket", () => {
  const g = at("boss", RED), b = g.s.boss!; let sign = 0, last = 0;
  assert.ok(FLIGHT >= 2); g.run(40, () => { g.s.rocket.safe = 9; if (b.stage < 2 && g.s.t > 13 * (b.stage + 1)) b.stage++; return IDLE; }, () => { if (b.act === "sign") sign = b.t; else if (b.act === "blow" && last) assert.ok(sign > 2, `${sign}`); last = b.act === "sign" ? 1 : 0; return false; });
});
test("the water button alone wins: two wheels, the perch, the horn, three times", () => {
  const g = at("boss", RED), ev = g.run(120, () => press({ water: wheels(g).some((x) => !x.fake) || g.s.boss?.act === "perch" }), () => g.s.phase === "bossOut");
  assert.equal(g.s.phase, "bossOut"); assert.equal(count(ev, "bossHit"), 3); assert.equal(count(ev, "meet"), 6); assert.equal(count(ev, "hurt"), 0); assert.ok(ev.every((e) => e.e !== "bossHit" || e.tool === "water"));
});
test("standing still costs hearts. Flying aside, a rock, or half of the water does not", () => {
  const play = (how: "still" | "aside" | "rock" | "half") => {
    const g = at("boss", RED), hearts = g.s.hearts; let past = 0, sprayed = 0; if (how === "rock") g.w.s.slots[0] = { kind: "land", left: 3 };
    const ev = g.run(14, () => { const x = wheels(g)[0]; if (how === "aside" && x) moveTo(g.w, x.vel[0] * FLIGHT + 4, 0); const half = how === "half" && !!x && sprayed < 40; if (half) sprayed++; return press({ water: half, slots: [how === "rock" && !!x && x.pos[2] < -6, false, false] }); }, () => { const x = wheels(g)[0]; if (x && x.pos[2] > 0.5) past = 1; return past > 0 || g.s.hearts < hearts; });
    return { lost: hearts - g.s.hearts, ev };
  };
  assert.equal(play("still").lost, 1); assert.equal(play("aside").lost, 0); assert.equal(play("half").lost, 0); const rock = play("rock"); assert.equal(rock.lost, 0); assert.ok(has(rock.ev, "bump"));
});
test("holding the button never wins: it hides behind its wings until somebody lets go", () => {
  const g = at("boss", RED), b = g.s.boss!, ev = g.run(60, WATER); assert.ok(!has(ev, "bossSign")); assert.equal(b.v.hide, 1); assert.equal(g.s.hint, "refill"); assert.equal(g.s.hearts, g.s.maxHearts); g.run(1.2); assert.equal(b.act, "sign"); assert.equal(b.v.hide, 0);
  const h = at("boss", RED); let n = 0; h.run(10, () => press({ water: n++ % 20 < 8 })); assert.equal(h.s.hint, "refill", "quick taps");
});
test("pictures and the glowing button: meet, then horn, and each only until it has worked", () => {
  const g = at("boss", RED), b = g.s.boss!; g.run(9, IDLE, () => b.act === "sign"); g.run(0.1); assert.equal(g.s.tip, "meet"); g.run(9, IDLE, () => wheels(g).length > 0); assert.equal(g.s.wants, "water");
  g.run(40, () => press({ water: wheels(g).length > 0 }), () => b.act === "perch"); g.run(0.1); assert.equal(g.s.tip, "horn"); assert.equal(g.s.wants, "water"); assert.equal(g.s.right, -1);
  g.run(4, WATER, () => b.act === "hurt"); assert.equal(b.v.bands, 2); g.run(9, IDLE, () => b.act === "sign"); g.run(0.1); assert.equal(g.s.tip ?? null, null);
});
test("a band that is half out stays half out until the next perch", () => {
  const g = at("boss", RED), b = g.s.boss!; b.v.wet = 1; g.run(0.1); assert.equal(b.act, "perch"); g.run(0.7, WATER); const was = b.v.dim; assert.ok(was > 0.2 && was < 1); g.run(9, IDLE, () => b.act === "sign"); assert.equal(b.v.dim, was);
});
test("things help: the glass ball makes the opening 2 s longer once, the star spoils a sign, flame dries the wings", () => {
  const g = at("boss", RED), b = g.s.boss!, at0: V3 = [0, 1, -9]; b.v.wet = 1; g.run(0.1); const len = b.len; unicorn.hit(g.w, "ornament", at0); assert.equal(b.len, len + 2); unicorn.hit(g.w, "ornament", at0); assert.equal(b.len, len + 2);
  g.run(12, IDLE, () => b.act === "sign"); unicorn.hit(g.w, "star", at0); assert.equal(b.act, "idle"); b.v.wet = 0.5; unicorn.spray(g.w, "fire", 1, at0); assert.ok(b.v.wet < 0.5);
});
test("after a loss one wheel is enough, and only one flies at a time", () => {
  const g = at("boss", { ...RED, losses: 1 }), b = g.s.boss!; b.stage = 1; let most = 0; const ev = g.run(30, () => { most = Math.max(most, wheels(g).length); return press({ water: wheels(g).length > 0 }); }, () => b.act === "perch"); assert.equal(b.act, "perch"); assert.equal(count(ev, "meet"), 1); assert.equal(most, 1);
});
test("red: mashing loses, small children win more than two of three, planners win", () => {
  const wins = (name: Parameters<typeof playRound>[0], n: number) => { let k = 0; for (let i = 0; i < n; i++) k += Number(playRound(name, setupOf(i * 17 + 3, RED)).won); return k / n; };
  for (const lazy of ["none", "masher", "tapper"] as const) assert.equal(wins(lazy, 4), 0, lazy);
  for (const name of ["beginner", "sloppy"] as const) { const some = wins(name, 30); assert.ok(some >= 0.66, `${name} ${some}`); } assert.ok(wins("planner", 10) >= 0.9);
});
