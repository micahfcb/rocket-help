// The egg: its trick, its three stages, and the wrong answers.
import assert from "node:assert/strict";
import { test } from "node:test";
import type { Found } from "../src/contract.ts";
import { FIRE, IDLE, WATER, at, has, moveTo, press } from "./help/sim.ts";

function fight(more = {}, seed = 7) {
  const g = at("boss", more, seed);
  assert.equal(g.s.phase, "boss");
  const until = (act: string, most = 40, input = IDLE) => { const ev = g.run(most, input, () => g.s.boss?.act === act || g.s.phase !== "boss"); assert.equal(g.s.boss?.act, act, `the egg never reached "${act}"`); return ev; };
  /** Lets a rock float here. */
  const float = (x: number, y: number) => { const rock = (g.w.own.egg as { rocks: { id: number; home: number[] }[] }).rocks[0]; rock.home = [x, y, -2.5]; g.s.things.find((t) => t.id === rock.id)!.pos = [x, y, -2.5]; };
  /** Puts a rock in front of the rocket, so that the next charge sticks. */
  const lure = () => { until("attack"); const b = g.s.boss!; float(b.v.tx, b.v.ty); g.s.rocket.safe = 9; until("open", 2); };
  const shoot = (kind: Found) => { g.s.slots = [{ kind, left: 3 }, null]; g.s.rocket.safe = 9; const b = g.s.boss!; moveTo(g.w, b.pos[0], b.pos[1]); g.run(0.05); return g.run(1.2, press({ slots: [true, false, false] })); };
  return { ...g, until, float, lure, shoot };
}

test("the reveal shows the trick and never hurts", () => {
  const g = at("bossIntro"); const ev = g.run(4.6);
  assert.ok(has(ev, "bossSign") && has(ev, "bossAttack") && has(ev, "bossOpen")); assert.ok(!has(ev, "hurt"));
});
test("every charge has a sign of 1.7 s or more, also with the hardest setting", () => {
  for (const help of [-1, 0, 1]) for (const seed of [1, 2, 3]) {
    const g = fight({ help }, seed); let sign = 0;
    for (let i = 0; i < 60 * 60 && g.s.phase === "boss"; i++) { g.s.hearts = 4; for (const e of g.level.step(IDLE)) { if (e.e === "bossSign") sign = g.s.time; if (e.e === "bossAttack") assert.ok(g.s.time - sign > 1.55, `sign ${g.s.time - sign}`); } }
  }
});
test("standing still costs hearts and ends in a loss", () => { const g = fight(); g.run(60, IDLE, () => g.s.phase !== "boss"); assert.equal(g.s.phase, "lost"); assert.equal(g.s.lostTo, "boss"); });
test("a step to the side saves the rocket", () => {
  const g = fight(); g.until("sign"); g.run(0.7); g.run(0.3, press({ dx: g.s.rocket.pos[0] > 0 ? -0.02 : 0.02, touch: true })); const ev = g.run(1.6); assert.ok(!has(ev, "hurt"));
});
test("the horns stick in a rock, and only then the wheel cracks the shell", () => {
  const g = fight(); g.until("idle"); assert.ok(!has(g.shoot("wheel"), "bossHit"), "not while it stands"); assert.equal(g.s.boss!.stage, 0);
  g.lure(); assert.ok(has(g.shoot("wheel"), "bossHit")); assert.equal(g.s.boss!.stage, 1);
});
for (const kind of ["star", "ornament"] as const) test(`the ${kind} bounces off with a reaction`, () => { const g = fight(); g.lure(); const ev = g.shoot(kind); assert.ok(has(ev, "bossWrong")); assert.equal(g.s.boss!.stage, 0); });
test("fire makes it hard for 5 s, wheels bounce off, and water undoes it", () => {
  const g = fight(); g.lure(); moveTo(g.w, g.s.boss!.pos[0], g.s.boss!.pos[1]); g.s.rocket.safe = 9;
  g.run(0.6, FIRE); assert.ok(g.s.boss!.v.hard > 0.5);
  assert.ok(has(g.run(0.4, WATER), "wash")); assert.equal(g.s.boss!.v.hard, 0);
  g.s.boss!.v.hard = 1; g.s.boss!.t = 0; assert.ok(has(g.shoot("wheel"), "bossWrong")); assert.equal(g.s.boss!.stage, 0);
  g.s.boss!.v.hard = 1; g.run(5.1); assert.equal(g.s.boss!.v.hard, 0);
});
test("water makes it blink", () => { const g = fight(); g.until("idle"); g.run(0.6, WATER); assert.ok(g.s.boss!.v.blink > 0); });
test("three cracks beat it, stage 2 fakes once, stage 3 has one rock", () => {
  const g = fight(); g.lure(); g.shoot("wheel");
  g.until("sign", 20); const ev = g.run(0.02); assert.equal(g.s.boss!.v.fake, 1, `${ev.length}`); g.until("fake", 4); g.s.rocket.safe = 9; g.lure(); g.shoot("wheel");
  assert.equal(g.s.boss!.stage, 2); g.run(4); g.s.hearts = 4; assert.ok(g.s.things.filter((t) => t.skin === 1 && t.kind === "land").length <= 1);
  g.lure(); g.shoot("wheel"); g.run(1.5); assert.equal(g.s.phase, "bossOut"); g.run(5.1); assert.equal(g.s.phase, "presents");
});
test("who hides behind the rock gets it on the nose", () => {
  const g = fight(); g.until("attack"); const { tx, ty } = g.s.boss!.v;
  g.float(tx, ty); moveTo(g.w, tx, ty); g.s.rocket.safe = 0; assert.ok(has(g.run(0.6), "hurt"));
});
test("a shot piece of land becomes a rock that holds", () => {
  const g = fight(); g.until("idle"); g.s.slots = [{ kind: "land", left: 3 }, null]; const n = g.s.things.length; g.run(0.5, press({ slots: [true, false, false] })); assert.equal(g.s.things.length, n + 1);
});
test("three misses in a row make it angry", () => {
  const g = fight(); let side = 1;
  g.run(60, () => { g.s.hearts = 4; g.s.rocket.safe = 9; for (const t of g.s.things) if (t.kind === "land") t.pos = [t.pos[0], 40, t.pos[2]]; side = -side; return IDLE; }, () => g.s.boss!.v.angry === 1);
  assert.equal(g.s.boss!.v.angry, 1);
});
test("without a wheel one drifts by, at the latest every 12 s", () => {
  const g = fight(); let seen = -1; g.run(13, () => { g.s.hearts = 4; if (seen < 0 && g.s.things.some((t) => t.kind === "wheel")) seen = g.s.t; return IDLE; }); assert.ok(seen >= 0 && seen <= 12.1, `${seen}`);
});
test("after two losses the opening is longer", () => {
  const len = (losses: number) => { const g = fight({ losses }); g.lure(); return g.s.boss!.len; }; assert.ok(len(2) >= len(0) + 1);
 });
