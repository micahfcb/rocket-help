// The sleep of the buttons and its picture card: at once there, and never a flicker.
import assert from "node:assert/strict";
import { test } from "node:test";
import { createSteady } from "../src/ui/hud/steady.ts";

const DT = 1 / 60;
test("it comes in the first moment, and goes when the reason is gone", () => {
  const w = createSteady(); assert.ok(w.step(true, DT)); assert.ok(w.on); let t = 0;
  while (w.on && t < 5) { w.step(t < 2, DT); t += DT; }
  assert.ok(t > 2 && t < 2.1);
});
test("a reason that jumps every frame changes the picture at most every 0.6 seconds", () => {
  const w = createSteady(); const at: number[] = [];
  for (let i = 0; i < 600; i++) if (w.step(i % 2 === 0, DT)) at.push(i * DT);
  assert.ok(at.length > 5); for (let i = 1; i < at.length; i++) assert.ok(at[i]! - at[i - 1]! >= .59);
});
test("a new part of the level begins awake", () => { const w = createSteady(); w.step(true, DT); w.clear(); assert.ok(!w.on); assert.ok(w.step(true, DT)); });
