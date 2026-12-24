// The back button: each press is one page back in the game, and only the title lets the browser leave.
import assert from "node:assert/strict";
import { test } from "node:test";
import { createBack } from "../src/game/back.ts";

/** A browser with one page before the game. */
function browser() {
  const steps: unknown[] = ["other page", null]; let at = 1; const page = new EventTarget();
  const history = { get state() { return steps[at]; }, pushState(s: unknown) { steps.splice(++at, 9, s); }, go(n: number) { at = Math.max(0, at + n); if (at) page.dispatchEvent(new Event("popstate")); } };
  return { win: Object.assign(page, { history }) as unknown as Window, back: () => history.go(-1), tap: () => page.dispatchEvent(new Event("pointerup")), here: () => steps[at] !== "other page" };
}

test("three backs in a row stay in the game, and one tap lays a step again", () => {
  const b = browser(); let asked = 0; createBack(() => { asked++; return true; }, b.win); for (let i = 0; i < 5; i++) b.tap();
  for (let i = 1; i <= 3; i++) { b.back(); assert.equal(asked, i); assert.ok(b.here()); } b.tap(); b.back(); assert.equal(asked, 4); assert.ok(b.here());
});
test("from the title, back leaves the game at once", () => {
  const b = browser(); createBack(() => false, b.win); for (let i = 0; i < 5; i++) b.tap(); b.back(); assert.ok(!b.here());
});
