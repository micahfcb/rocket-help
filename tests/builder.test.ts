// Building a place: never two at once, never for somebody who has gone, and again when the graphics card has lost everything.
import assert from "node:assert/strict";
import { test } from "node:test";
import type { SceneApi } from "../src/contract.ts";
import { createBuilder } from "../src/game/builder.ts";
import { setupOf } from "../src/sim/players/run.ts";

const setup = setupOf(1), tick = () => new Promise((r) => setTimeout(r, 1));
/** A scene whose every step is let go by hand. */
function yard() {
  const log: string[] = []; let open: { step(p: number): void; done(): void; fail(e: Error): void }[] = [], made = 0, broken = 0;
  const scene = { prepare: (_s: unknown, progress: (p: number) => void) => new Promise<void>((done, fail) => { log.push("start"); open.push({ step: (p) => { try { progress(p); } catch (e) { log.push("stopped"); fail(e as Error); } }, done: () => { log.push("done"); done(); }, fail }); }) } as unknown as SceneApi;
  const b = createBuilder(async () => { made++; if (broken-- > 0) throw new Error("no code"); return scene; }, () => {});
  return { b, log, last: () => open.at(-1)!, made: () => made, breakCode: (n: number) => { broken = n; } };
}

test("a place is built once, and then it stands", async () => {
  const y = yard(), job = y.b.build("pink", setup); await tick(); y.last().done(); assert.equal(await job, true); assert.ok(y.b.stands("pink"));
  assert.equal(await y.b.build("pink", setup), true); assert.deepEqual(y.log, ["start", "done"]);
});
test("another place is chosen: the old one stops at its next step, and only then the new one begins", async () => {
  const y = yard(), one = y.b.build("pink", setup); await tick(); const first = y.last(), two = y.b.build("ice", setup); await tick(); assert.deepEqual(y.log, ["start"], "never two at once");
  first.step(0.3); assert.equal(await one, false); await tick(); assert.deepEqual(y.log, ["start", "stopped", "start"]); y.last().done(); assert.equal(await two, true); assert.ok(y.b.stands("ice") && !y.b.stands("pink"));
});
test("a failed build says so, and the next try begins from the start, also when the code of the scene was missing", async () => {
  const y = yard(); y.breakCode(1); await assert.rejects(y.b.build("pink", setup), /no code/); const job = y.b.build("pink", setup); await tick(); assert.equal(y.made(), 2);
  y.last().fail(new Error("404")); await assert.rejects(job, /404/); const next = y.b.build("pink", setup); await tick(); y.last().done(); assert.equal(await next, true); assert.equal(y.made(), 2);
});
test("the card loses everything: nothing is built until it is back, and then all of it again", async () => {
  const y = yard(), job = y.b.build("pink", setup); await tick(); y.last().done(); await job; y.b.cardLost(); assert.ok(y.b.lost && !y.b.stands("pink"));
  const again = y.b.build("pink", setup); await tick(); assert.deepEqual(y.log, ["start", "done"]); y.b.cardBack(); await tick(); y.last().done(); assert.equal(await again, true); assert.ok(y.b.stands("pink"));
});
test("the card is lost while a place is built: that build does not count", async () => {
  const y = yard(), job = y.b.build("pink", setup); await tick(); y.b.cardLost(); y.last().done(); await tick(); assert.ok(!y.b.stands("pink")); y.b.cardBack(); await tick(); y.last().done(); assert.equal(await job, true); assert.deepEqual(y.log, ["start", "done", "start", "done"]);
});
