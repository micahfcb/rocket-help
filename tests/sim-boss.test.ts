// The egg: its trick, its three stages, and the wrong answers.
import assert from "node:assert/strict";
import { test } from "node:test";
import type { Found, Thing } from "../src/contract.ts";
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
test("three cracks beat it, stage 3 fakes once and has one rock", () => {
  const g = fight(); g.lure(); g.shoot("wheel"); g.until("sign", 20); assert.equal(g.s.boss!.v.fake, 0); g.lure(); g.shoot("wheel");
  g.until("sign", 20); g.run(0.02); assert.equal(g.s.boss!.v.fake, 1); g.until("fake", 4); g.s.rocket.safe = 9;
  assert.equal(g.s.boss!.stage, 2); g.run(4); g.s.hearts = 4; assert.ok(g.s.things.filter((t) => t.skin === 1 && t.kind === "land").length <= 1);
  g.lure(); g.shoot("wheel"); g.run(1.5); assert.equal(g.s.phase, "bossOut"); g.run(5.1); assert.equal(g.s.phase, "presents");
});
test("hiding behind a rock never costs a heart. From stage 2 on the rock shakes first, and then it moves the rocket aside", () => {
  for (const stage of [0, 1, 2]) for (const held of [false, true]) {
    const g = fight(); g.s.boss!.stage = stage; g.until("sign"); g.run(0.6); const { tx, ty } = g.s.boss!.v; let shook = 0;
    const ev = g.run(5, () => { if (!["sign", "attack"].includes(g.s.boss!.act)) return IDLE; g.float(tx, ty); moveTo(g.w, tx, ty); if (g.s.things.some((t) => t.warn)) shook += 1 / 60; return IDLE; }, () => g.s.boss!.act === "open");
    assert.equal(g.s.boss!.act, "open"); assert.ok(!has(ev, "hurt")); assert.equal(has(ev, "bump"), stage > 0); const x = g.s.rocket.pos[0], hearts = g.s.hearts, finger = press({ touch: true, at: [x, g.s.rocket.pos[1], 0] });
    // The push is soft, and a finger brings the rocket back at once.
    g.run(0.3, held ? finger : IDLE); if (stage) assert.ok(Math.abs(g.s.rocket.pos[0] - x) > 0.3, `${Math.abs(g.s.rocket.pos[0] - x)} m`); g.run(1, finger); assert.ok(Math.abs(g.s.rocket.pos[0] - x) < 0.3); assert.equal(g.s.hearts, hearts); assert.ok(stage ? shook >= 1 : shook === 0, `stage ${stage}: ${shook} s`);
  }
});
test("stage 1: after a charge without a rock, the nearest rock glows until a charge runs into one", () => {
  const g = fight(); assert.ok(g.s.boss!.len > 2.6, "the first pause is long"); g.until("sign"); assert.ok(!g.s.tip && !g.s.things.some((t) => t.glow));
  moveTo(g.w, 1, 3.5); g.s.rocket.safe = 9; g.until("idle", 8, press({ touch: true, at: [1, 4.9, 0] })); g.s.rocket.safe = 9; g.run(1);
  const glows = g.s.things.filter((t) => (t.glow ?? 0) > 0.9); assert.equal(glows.length, 1); assert.equal(g.s.tip, "hide"); assert.ok(glows[0].pos[0] > 0, "the nearer one");
  g.lure(); g.run(0.5); assert.equal(g.s.tip, null); assert.ok(g.s.things.every((t) => !((t.glow ?? 0) > 0.1)));
});
test("with full slots a thing is swapped in only after 0.6 s beside it, and the wheel stays", () => {
  const g = fight(); g.s.slots = [{ kind: "wheel", left: 3 }, { kind: "star", left: 3 }]; g.s.time = 1; g.s.boss!.t = -99;
  const t: Thing = { id: 900, kind: "land", skin: 0, pos: [0, 0, 0], r: 1, alert: 0 }; g.s.things.push(t);
  (g.w.own.arena as { moving: Map<number, object> }).moving.set(900, { vel: [0, 0, 0], age: 1, y: 0 }); moveTo(g.w, 0, 0);
  g.run(0.4); assert.ok(t.hold! > 0.5 && t.hold! < 1); assert.equal(g.s.slots[1]!.kind, "star"); g.run(0.3); assert.deepEqual(g.s.slots.map((x) => x!.kind), ["wheel", "land"]);
});
test("a miss skids off to the side and never comes near the camera", () => {
  const g = fight(); g.until("sign"); g.run(0.7); const x = g.s.boss!.v.tx; let near = -99;
  g.run(8, () => { for (const t of g.s.things) if (t.kind === "land") t.pos = [t.pos[0], 40, t.pos[2]]; moveTo(g.w, x > 0 ? x - 6 : x + 6, 0); near = Math.max(near, g.s.boss!.pos[2]); return IDLE; }, () => g.s.boss!.act === "back");
  assert.ok(near < -5, `it came to z = ${near}`); assert.ok(Math.abs(g.s.boss!.pos[0] - x) > 2);
});
test("an open egg pulls every shot, from anywhere", () => {
  const g = fight(); g.lure(); g.s.slots = [{ kind: "wheel", left: 3 }, null]; g.s.rocket.safe = 9; moveTo(g.w, g.s.boss!.pos[0] > 0 ? -8 : 8, -4); g.run(0.05);
  assert.ok(g.s.open); assert.equal(g.s.right, 0); assert.ok(has(g.run(1.6, press({ slots: [true, false, false] })), "bossHit"));
});
test("with two hearts left, a heart drifts by and can be tapped", () => {
  const g = fight(); g.s.hearts = 2; g.run(3, () => { g.s.rocket.safe = 9; return IDLE; }); const heart = g.s.things.find((t) => t.kind === "heart")!; assert.ok(heart);
  g.s.rocket.safe = 9; g.run(1 / 60, press({ tap: heart.pos })); assert.equal(g.s.goal!.kind, "thing"); assert.ok(has(g.run(3, () => { g.s.rocket.safe = 9; return IDLE; }), "heal")); assert.equal(g.s.hearts, 3);
});
test("after two missed openings the clue comes once", () => {
  const g = fight(); g.lure(); g.run(9, () => { g.s.rocket.safe = 9; return IDLE; }, () => g.s.boss!.act === "idle"); assert.ok(!g.s.clue); g.lure(); g.run(9, IDLE, () => !!g.s.clue); assert.ok(g.s.clue);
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
