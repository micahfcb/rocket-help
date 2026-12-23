// The letters boss. This file must import letters.ts first: the picture and the sound read numbers from it without the rest of the rules.
import { SLASH_HIT, letters } from "../src/sim/bosses/letters.ts";
import assert from "node:assert/strict";
import { test } from "node:test";
import { IDLE, at, has, press } from "./help/sim.ts";

test("letters.ts can be imported first, and tells when the blade hits", () => { assert.equal(letters.id, "letters"); assert.ok(SLASH_HIT > 0.2 && SLASH_HIT < 0.35); });
test("the blade hits exactly at the time that the sound knows", () => {
  const g = at("boss", { place: "ice" }); let hit = -1;
  g.run(20, IDLE, () => { if (g.s.boss!.act === "slash" && g.s.rocket.safe > 1.45 && hit < 0) hit = g.s.boss!.t; return hit >= 0; });
  assert.ok(Math.abs(hit - SLASH_HIT) < 0.02, `${hit}`);
});
for (const place of ["pink", "ice", "red"] as const) test(`${place}: the clock of the boss runs clean from the reveal to the exit`, () => {
  const g = at("bossIntro", { place }), seen: string[] = []; let was = "";
  const look = () => { const b = g.s.boss; if (b) { assert.ok(b.t <= b.len + 0.05 && b.t < 12, `${b.act}: ${b.t} of ${b.len} in ${g.s.phase}`); const key = `${g.s.phase} ${b.act}`; if (key !== was) { seen.push(key); assert.ok(b.t < 0.05, `${key} starts at ${b.t}`); was = key; } } return false; };
  g.run(12, IDLE, () => look() || g.s.phase === "boss"); g.run(0.1, IDLE, look); assert.equal(g.s.boss!.act, "idle");
  const b = g.s.boss!; b.stage = 2; Object.assign(g.w.own[b.id] as object, { done: true }); b.act = "hurt"; b.t = 0; b.len = 1.2; was = "boss hurt";
  const ev = g.run(2, IDLE, () => look() || g.s.phase === "bossOut"); assert.ok(has(ev, "bossDone")); assert.equal(g.s.boss!.act, "out"); assert.equal(seen.filter((k) => k.endsWith("hurt")).length, 0);
});
test("one wet eye makes the sword miss, and two make it stick in stage 2. After a long fight one is enough", () => {
  for (const [wet, age, act] of [[0, 0, "idle"], [1, 0, "idle"], [2, 0, "stuck"], [1, 99, "stuck"]] as const) {
    const g = at("boss", { place: "ice" }), b = g.s.boss!, o = g.w.own.letters as { age: number }; b.stage = 1; g.run(9, IDLE, () => b.act === "sign"); const hearts = g.s.hearts; g.s.rocket.safe = 0; o.age = age;
    g.run(6, () => { if (wet > 0) b.v.eyeL = b.v.shutL = 1; if (wet > 1) b.v.eyeR = b.v.shutR = 1; return IDLE; }, () => b.act === "slash"); g.run(2, IDLE, () => b.act !== "slash");
    assert.equal(b.act, act, `${wet} wet, ${age} s`); assert.equal(g.s.hearts < hearts, wet === 0);
  }
});
test("the picture of water and eyes stays until it has worked once", () => {
  const g = at("boss", { place: "ice" }), b = g.s.boss!; g.run(9, IDLE, () => b.act === "sign"); g.run(0.1); assert.equal(g.s.tip, "eyes");
  g.run(5, () => { b.v.eyeL = b.v.shutL = 1; return IDLE; }, () => b.act === "stuck"); assert.equal(g.s.tip ?? null, null); g.run(20, () => { g.s.rocket.safe = 9; return IDLE; }, () => b.act === "sign"); g.run(0.1); assert.equal(g.s.tip ?? null, null);
});
test("ice, climb: the first chunk of ice flies ahead with a sign, flame opens it, and nobody has to", () => {
  for (const flame of [true, false]) {
    const g = at("climb", { place: "ice" }); let tip = 0, cut = false; const chunk = () => g.s.things.find((t) => t.kind === "icechunk");
    g.run(12, () => { const c = chunk(); if (g.s.tip === "melt") tip++; return press({ touch: true, at: c && g.s.tip === "melt" ? [c.pos[0], g.s.rocket.pos[1], c.pos[2]] : undefined, fire: flame && g.s.tip === "melt" }); }).forEach((e) => { if (e.e === "cut") cut = true; });
    assert.ok(tip > 20, `${tip} steps`); assert.equal(cut, flame); assert.equal(g.s.tip ?? null, null); assert.ok(tip < 60 * 7.5);
  }
});
