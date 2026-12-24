// Two fingers on one button: it stays down until the last one is lifted.
import assert from "node:assert/strict";
import { test } from "node:test";
import { createFingers } from "../src/ui/hud/fingers.ts";

test("a button comes up with its last finger, and a lost finger changes nothing", () => {
  const seen: string[] = [], f = createFingers<"water" | "launch">((name, down) => seen.push(`${name} ${down ? "down" : "up"}`));
  f.touch("water", 1, true); f.touch("water", 2, true); f.touch("launch", 3, true); f.touch("water", 1, false); f.touch("water", 1, false);
  assert.ok(!seen.includes("water up")); f.touch("launch", 3, false); assert.equal(seen.at(-1), "launch up");
  f.touch("water", 2, false); assert.equal(seen.at(-1), "water up"); f.touch("water", 2, false); assert.equal(seen.filter((s) => s === "water up").length, 1);
});
test("after a pause no old finger holds a button", () => {
  let ups = 0; const f = createFingers<"water">((_, down) => { if (!down) ups++; });
  f.touch("water", 1, true); f.clear(); f.touch("water", 1, false); assert.equal(ups, 0);
});
