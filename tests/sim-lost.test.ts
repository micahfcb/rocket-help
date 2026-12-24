// A player who has lost the trick of a boss gets the picture of it again, also in the same stage.
import assert from "node:assert/strict";
import { test } from "node:test";
import type { Input, LevelState, PlaceId } from "../src/contract.ts";
import { arena, warns } from "../src/sim/phases/boss.ts";
import { at, press } from "./help/sim.ts";

const PLACES: PlaceId[] = ["pink", "ice", "red", "green", "orange", "honey", "sea", "autumn", "farm", "race", "tree"];
/** Flies away from the place of the attack, and does nothing else. */
const away = (s: LevelState): [number, number] => { const b = s.boss!, x = s.rocket.pos[0], dx = x - b.pos[0] - (b.v.tx ?? b.v.ax ?? 0); return [Math.abs(dx) > 4.5 ? 0 : x > 7 ? -1 : x < -7 || dx >= 0 ? 1 : -1, 0]; };
const LOST: Record<string, (s: LevelState) => Input> = {
  "does nothing": () => press(), "holds water": () => press({ water: true }), "flies away": (s) => press({ hold: away(s) }), "flies away with water": (s) => press({ water: true, hold: away(s) }),
};

for (const place of PLACES) test(`${place}: a player who does not find the trick never waits long for a picture, and none begins while a place is locked`, () => {
  for (const [name, play] of Object.entries(LOST)) {
    const g = at("boss", { place }); let quiet = 0, worst = 0, tip = g.s.tip;
    g.run(90, () => {
      g.s.hearts = g.s.maxHearts; quiet = g.s.tip || g.s.hint ? 0 : quiet + 1 / 60; worst = Math.max(worst, quiet);
      if (g.s.tip && !tip) assert.ok(!warns(g.w), `${name}: ${g.s.tip} began in a locked warning`); tip = g.s.tip;
      return play(g.s);
    }, () => g.s.phase !== "boss");
    assert.ok(worst < 20, `${name}: ${worst.toFixed(1)} s without a picture`);
  }
});

const next = (g: ReturnType<typeof at>, input: Input) => g.run(20, () => { g.s.rocket.safe = 9; return input; }, () => g.w.rules.boss.signActs.includes(g.s.boss!.act) && g.s.boss!.t > 0.6 && g.s.boss!.v.locked !== 1);
test("two attacks without an opening, two openings without a hit, or a lost heart: the picture is back at the next sign", () => {
  for (const [place, tips] of [["ice", ["eyes"]], ["honey", ["aside"]], ["sea", ["stick", "aside"]], ["autumn", ["nose", "aside"]]] as const) {
    const g = at("boss", { place }), own = g.w.own[g.w.rules.boss.id] as { knows?: boolean; opened?: boolean }, learnt = () => { if (place === "ice") own.opened = true; else own.knows = true; };
    for (const [what, set] of [["missed", () => { arena(g.w).missed = 2; }], ["unused", () => { arena(g.w).unused = 2; }], ["hit", () => { arena(g.w).hit = true; }]] as const) {
      g.run(12, () => { g.s.rocket.safe = 9; return press(); }, () => g.s.boss!.act === "idle"); learnt(); if (place === "autumn") Object.assign(own, { first: false, full: 0 }); arena(g.w).missed = arena(g.w).unused = 0; arena(g.w).hit = false;
      set(); next(g, press()); assert.ok((tips as readonly string[]).includes(g.s.tip!), `${place}, ${what}: ${g.s.tip}`);
    }
    // Who knows the trick is left alone.
    g.run(12, () => { g.s.rocket.safe = 9; return press(); }, () => g.s.boss!.act === "idle"); learnt(); arena(g.w).missed = arena(g.w).unused = 0; arena(g.w).hit = false; next(g, press()); assert.equal(g.s.tip, null, place);
  }
});
test("water under the foot, on the tongue or in the mouth: after two attacks for nothing, the sign says to let go of the button", () => {
  for (const place of ["honey", "sea", "orange"] as const) {
    const g = at("boss", { place }); arena(g.w).lost = true; next(g, press({ water: true })); g.run(0.2, press({ water: true })); assert.equal(g.s.hint, "refill", place);
    g.run(0.1); assert.notEqual(g.s.hint, "refill", place);
  }
});
