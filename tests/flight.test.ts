// The win is never lost: what a level means for the saved progress and for the pages, also when the window loses the focus on the gift page.
import assert from "node:assert/strict";
import { test } from "node:test";
import type { Ev } from "../src/contract.ts";
import { createFlight, type View } from "../src/game/flight.ts";
import { loadProgress, saveProgress, type Progress } from "../src/game/progress.ts";
import { createLevel } from "../src/sim/level.ts";
import { setupOf } from "../src/sim/players/run.ts";

const NOTHING = { dx: 0, dy: 0, touch: false, hold: [0, 0] as [number, number], water: false, fire: false, slots: [false, false, false] as [boolean, boolean, boolean], launch: false };

/** A page without a browser: the loop steps only while it runs, and what is waited for happens at once when asked. */
function page(from: "presents" | "launch" = "presents", start: Progress = { ...loadProgress() }) {
  let progress = start, running = true; const views: View[] = [], waits: (() => void)[] = [], level = createLevel(setupOf(3), from);
  const loop = { get running() { return running; }, run(on: boolean) { running = on; } };
  const flight = createFlight({ level, place: level.state.setup.place, loop: () => loop, read: () => progress, keep: (p) => { progress = p; }, show: (v) => { views.push(v); }, later: (f) => { waits.push(f); } });
  const frames = (n: number, until = () => false) => { for (let i = 0; i < n && running && !until(); i++) for (const ev of level.step(NOTHING)) flight.event(ev); };
  // Nobody gives the presents: the rocket brings them by itself, and then the gift page opens.
  if (from === "presents") frames(60 * 200, () => level.state.phase === "gift");
  return { level, flight, views, loop, progress: () => progress, wait: () => { for (const f of waits.splice(0)) f(); }, send: (ev: Ev) => flight.event(ev), frames };
}

test("the planet is saved as soon as the gift page opens", () => {
  const p = page(); p.frames(2);
  assert.equal(p.views.at(-1)!.at, "gift"); assert.equal(p.progress().saved.pink?.saved, true); assert.deepEqual(p.progress().gift, p.level.state.offer);
});
test("the window loses the focus on the gift page: the page goes on, and the choice leads to the result", () => {
  const p = page(); p.frames(2); p.flight.rest(false); assert.ok(p.loop.running, "the loop goes on"); p.frames(5);
  const gift = p.level.state.offer![1]; p.flight.choose(gift); assert.ok(p.progress().powers.includes(gift as never), "the gift is kept at once"); p.frames(3); p.wait();
  const last = p.views.at(-1)!; assert.equal(last.at, "result"); assert.equal(last.at === "result" && last.over.power, gift); assert.equal(p.progress().gift, undefined);
});
test("a page that was hidden on the gift page goes on at the focus, and also at the choice alone", () => {
  let p = page(); p.frames(2); p.flight.rest(true); assert.ok(!p.loop.running); p.flight.wake(); assert.ok(p.loop.running);
  p = page(); p.frames(2); p.flight.rest(true); p.flight.choose(p.level.state.offer![0]); assert.ok(p.loop.running); p.frames(3); p.wait(); assert.equal(p.views.at(-1)!.at, "result");
});
test("a gift is taken once: a second tap changes nothing", () => {
  const p = page(); p.frames(2); const [a, b] = p.level.state.offer!; p.flight.choose(a); p.flight.choose(b); p.frames(3); p.flight.choose(b); assert.deepEqual(p.progress().powers, [a]);
});
test("while playing, a lost focus is a pause, and the focus alone does not go on", () => {
  const p = page("launch"); p.frames(2); p.flight.rest(false); assert.ok(!p.loop.running); assert.equal(p.views.at(-1)!.at, "pause"); p.flight.wake(); assert.ok(!p.loop.running);
});
test("the page is closed before the choice: the next start gives the first gift, once", () => {
  const p = page(), before = loadProgress(); p.frames(2); const [first] = p.level.state.offer!; saveProgress(p.progress());
  const again = loadProgress(); assert.ok(again.powers.includes(first as never)); assert.equal(again.saved.pink?.saved, true); assert.equal(again.gift, undefined);
  saveProgress(again); assert.deepEqual(loadProgress().powers, again.powers); saveProgress(before);
});
test("lost: it is counted, and the page of the loss comes after the last picture", () => {
  const p = page("launch"); p.frames(2); p.level.state.lostTo = "heat"; p.send({ e: "lost" } as Ev); assert.equal(p.progress().losses.pink, 1); assert.notEqual(p.views.at(-1)?.at, "loss"); p.wait(); assert.equal(p.views.at(-1)!.at, "loss"); assert.ok(!p.loop.running);
});
