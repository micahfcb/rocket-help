// The loop around the rules: input from several fingers, fixed steps, hit stops, saving, quiet help.
import assert from "node:assert/strict";
import { test } from "node:test";
import type { AudioApi, Ev, Gift, Level, PlaceId, SceneApi } from "../src/contract.ts";
import type { Progress } from "../src/game/progress.ts";
import type { Goals } from "../src/ui/api.ts";
import { STEP } from "../src/contract.ts";
import { createLevel } from "../src/sim/level.ts";
import { finished } from "../src/sim/places.ts";
import { setupOf } from "../src/sim/players/run.ts";
import { noButtons } from "../src/ui/api.ts";

// The few things of a browser that these files touch.
const page = new EventTarget();
Object.assign(globalThis, { addEventListener: page.addEventListener.bind(page), removeEventListener: page.removeEventListener.bind(page), requestAnimationFrame: () => 1, cancelAnimationFrame: () => {} });
const { createControls } = await import("../src/game/input.ts");
const { createLoop } = await import("../src/game/loop.ts");
const { afterGift, afterLoss, afterSaved, afterWear, helpFor, loadProgress, mapAt, nextPlace, saveProgress, setupFor, stops } = await import("../src/game/progress.ts");

/** A whole win: the gift page opens, and a gift is chosen. */
const afterWin = (p: Progress, place: PlaceId, goals: Goals, gift: Gift) => afterGift(afterSaved(p, place, goals, [gift, gift]), gift);

const pointer = (type: string, pointerId: number, clientX: number, clientY: number, target: unknown = { closest: () => null }) => {
  const e = new Event(type); Object.defineProperties(e, { target: { value: target } });
  return Object.assign(e, { pointerId, clientX, clientY, button: 0 });
};
function hands() {
  const area = Object.assign(new EventTarget(), { setPointerCapture() {} }), buttons = noButtons();
  return { area, buttons, c: createControls(area as unknown as HTMLElement, buttons), send: (...a: Parameters<typeof pointer>) => area.dispatchEvent(pointer(...a)) };
}
const key = (type: string, code: string) => page.dispatchEvent(Object.assign(new Event(type), { code }));

test("input: the steering finger is followed by its own id, a second finger changes nothing", () => {
  const { send, c } = hands();
  send("pointerdown", 1, 100, 400); send("pointerdown", 2, 900, 400); send("pointermove", 1, 180, 320); send("pointermove", 2, 0, 0);
  const i = c.read(2); assert.ok(Math.abs(i.dx - 0.05) < 1e-9 && Math.abs(i.dy - 0.05) < 1e-9, "80 of 800 pixels, over two steps, up is positive"); assert.ok(i.touch);
  c.used(); assert.equal(c.read(1).dx, 0); send("pointerup", 2, 0, 0); assert.ok(c.read(1).touch); send("pointerup", 1, 0, 0); assert.ok(!c.read(1).touch); c.dispose();
});
test("input: water, a weapon and steering at the same time", () => {
  const { send, c, buttons } = hands(); send("pointerdown", 1, 100, 400); buttons.water = true; buttons.slots[1] = true; send("pointermove", 1, 140, 400);
  const i = c.read(1); assert.ok(i.water && i.slots[1] && i.dx > 0); c.dispose();
});
test("input: water and fire together: the one that was pressed last works, and the other one comes back", () => {
  const { c, buttons } = hands(), now = () => { const i = c.read(1); return [i.water, i.fire]; };
  buttons.water = true; assert.deepEqual(now(), [true, false]); buttons.fire = true; assert.deepEqual(now(), [false, true]); assert.deepEqual(now(), [false, true]);
  buttons.fire = false; assert.deepEqual(now(), [true, false]); buttons.water = false; buttons.fire = true; now(); buttons.water = true; assert.deepEqual(now(), [true, false]); c.dispose();
});
test("input: a finger that starts on a button does not steer", () => {
  const { send, c } = hands(); send("pointerdown", 1, 100, 400, { closest: () => ({}) }); send("pointermove", 1, 300, 400); assert.equal(c.read(1).dx, 0); c.dispose();
});
test("input: the keyboard does everything", () => {
  const { c } = hands();
  for (const [code, sees] of [["ArrowLeft", (i) => i.hold![0] === -1], ["KeyD", (i) => i.hold![0] === 1], ["KeyW", (i) => i.hold![1] === 1], ["Space", (i) => i.water && i.launch], ["KeyJ", (i) => i.fire], ["KeyK", (i) => i.slots[0]], ["KeyL", (i) => i.slots[1]]] as [string, (i: ReturnType<typeof c.read>) => boolean][]) {
    key("keydown", code); assert.ok(sees(c.read(1)), code); key("keyup", code); assert.ok(!sees(c.read(1)), code);
  }
  key("keydown", "Space"); c.release(); assert.ok(!c.read(1).water, "a pause lets go of all keys"); c.dispose();
});

function machine(level: Level = createLevel(setupOf(2)), seen: Ev[] = []) {
  const { c } = hands(), drawn: number[] = [];
  const scene = { render: (_a: unknown, _b: unknown, mix: number) => { drawn.push(mix); }, event() {} } as unknown as SceneApi, audio = { update() {}, event() {} } as unknown as AudioApi;
  return { level, drawn, seen, loop: createLoop({ level, scene, audio, controls: c, hud: () => null, onEvent: (e) => { seen.push(e); }, seen: false }) };
}
test("loop: any frame rate gives the same speed, and a long gap gives no jump", () => {
  for (const fps of [30, 60, 90, 144]) { const m = machine(); for (let i = 0; i < fps * 3; i++) m.loop.frame(1 / fps); assert.ok(Math.abs(m.level.state.time - 3) < 0.05, `${fps}: ${m.level.state.time}`); assert.ok(m.drawn.every((x) => x >= 0 && x < 1)); }
  const m = machine(); m.loop.frame(0.25); assert.ok(m.level.state.time <= 5 * STEP + 1e-9);
});
test("loop: a strong hit almost stops the clock for a moment", () => {
  const level = createLevel(setupOf(2)); let sent = false;
  const m = machine({ ...level, step: (i) => { const ev = level.step(i); if (sent) return ev; sent = true; return [{ e: "hurt", by: "test", pos: [0, 0, 0] }]; } });
  for (let i = 0; i < 6; i++) m.loop.frame(STEP * 1.001); const t = level.state.time; assert.ok(t < 3 * STEP, `${t / STEP} steps`);
  for (let i = 0; i < 30; i++) m.loop.frame(STEP * 1.001); assert.ok(level.state.time > 25 * STEP);
});

test("loop: the levels of the picture go to the sound in every frame", () => {
  const levels = { jet: 1, flame: 0, hiss: 0.5, tips: 0, splash: 0, drips: 3 }, heard: unknown[] = [], level = createLevel(setupOf(2)), { c } = hands();
  const scene = { render() {}, event() {}, levels: () => levels } as unknown as SceneApi, audio = { update: (...a: unknown[]) => { heard.push(a[2]); }, event() {} } as unknown as AudioApi;
  const loop = createLoop({ level, scene, audio, controls: c, hud: () => null, onEvent() {}, seen: false }); loop.frame(STEP); loop.frame(STEP); assert.deepEqual(heard, [levels, levels]);
});

const GOALS = { saved: true, noHouseLost: false, allPresents: true };
test("saving: a win keeps the best goals, the power, and opens only finished places", () => {
  let p = loadProgress(); assert.equal(nextPlace(p), "pink");
  p = afterWin(p, "pink", GOALS, "tank"); p = afterWin(p, "pink", { saved: true, noHouseLost: true, allPresents: false }, "tank");
  assert.deepEqual(p.saved.pink, { saved: true, noHouseLost: true, allPresents: true }); assert.deepEqual(p.powers, ["tank"]);
  assert.equal(stops(p)[0].state, "saved"); assert.equal(stops(p).length, 11); assert.equal(nextPlace(p), "ice"); assert.notEqual(stops(p)[1].state, "dark");
  assert.ok(stops(p).slice(finished().length).every((s) => s.state === "dark"), "nothing else is finished");
  for (const place of finished().slice(1)) p = afterWin(p, place, GOALS, "tank"); assert.equal(nextPlace(p), null);
});
test("saving: an old save with numbers for the later planets keeps everything", () => {
  const now = loadProgress(), old = { ...now, rocket: 3, powers: ["tank"], saved: { pink: GOALS, p6: GOALS }, losses: { p7: 2 }, seen: ["pink", "p11"] };
  saveProgress(old as unknown as typeof now); const p = loadProgress(); saveProgress(now);
  assert.deepEqual([p.rocket, p.powers, p.saved, p.losses, p.seen], [3, ["tank"], { pink: GOALS, honey: GOALS }, { sea: 2 }, ["pink", "tree"]]);
});
test("quiet help: gentler after two losses in a row, harder after three wins, and a win ends it", () => {
  let p = loadProgress(); assert.equal(setupFor(p, "pink", 1).losses, 0);
  p = afterLoss(p, "pink"); assert.equal(setupFor(p, "pink", 1).losses, 1); assert.equal(helpFor(p), 0);
  p = afterLoss(p, "pink"); assert.equal(helpFor(p), -1);
  p = afterWin(p, "pink", GOALS, "tank"); assert.equal(helpFor(p), 0); assert.equal(setupFor(p, "pink", 1).losses, 0);
  p = afterWin(afterWin(p, "pink", GOALS, "tank"), "pink", GOALS, "tank"); assert.equal(helpFor(p), 1);
  assert.deepEqual(setupFor(p, "pink", 1).powers, ["tank"], "powers stay");
});
test("saving: after the six powers a win keeps the look and puts it on, and a tap on the rocket page takes it off again", () => {
  let p = loadProgress(); assert.deepEqual([p.looks, p.wear], [[], {}]);
  p = afterWin(p, "pink", GOALS, "gold"); p = afterWin(p, "ice", GOALS, "stars"); p = afterWin(p, "red", GOALS, "candy"); p = afterWin(p, "red", GOALS, "candy");
  assert.deepEqual([p.powers, p.looks, p.wear], [[], ["gold", "stars", "candy"], { water: "candy", trail: "stars" }]);
  assert.deepEqual(setupFor(p, "pink", 1).wear, p.wear); assert.deepEqual(setupFor(p, "pink", 1).looks, p.looks);
  assert.deepEqual(afterWear(p, "candy").wear, { trail: "stars" }); assert.deepEqual(afterWear(p, "gold").wear, { water: "gold", trail: "stars" }); assert.equal(afterWear(p, "bubbles"), p, "only what he owns");
  const now = loadProgress(); saveProgress(p); assert.deepEqual([loadProgress().looks, loadProgress().wear], [p.looks, p.wear]); saveProgress(now);
});
test("saving: a save without looks loads and keeps everything, and a broken one loses only what is broken", () => {
  const now = loadProgress(), { looks: _l, wear: _w, last: _p, ...old } = { ...now, rocket: 2, powers: ["tank", "heart"], saved: { pink: GOALS } };
  saveProgress(old as unknown as typeof now); let p = loadProgress(); assert.deepEqual([p.rocket, p.powers, p.saved, p.looks, p.wear, p.last], [2, ["tank", "heart"], { pink: GOALS }, [], {}, undefined]);
  saveProgress({ ...old, looks: ["gold", "nonsense", "gold"], wear: { water: "rainbow", trail: "gold" }, last: "nowhere" } as unknown as typeof now); p = loadProgress(); assert.deepEqual([p.rocket, p.looks, p.wear, p.last], [2, ["gold"], {}, undefined]);
  saveProgress({ ...old, looks: "x", wear: null } as unknown as typeof now); p = loadProgress(); assert.deepEqual([p.rocket, p.looks, p.wear], [2, [], {}]); saveProgress(now);
});
test("the map opens on the next planet, and after all are saved on the last played one, never on the first again", () => {
  let p = loadProgress(); assert.equal(mapAt(p), "pink"); p = afterWin(p, "pink", GOALS, "tank"); assert.equal(mapAt(p), "ice");
  for (const place of finished()) p = afterWin(p, place, GOALS, "tank"); assert.equal(nextPlace(p), null); assert.equal(mapAt(p), finished()[finished().length - 1]); assert.equal(mapAt({ ...p, last: "sea" }), "sea");
});
test("saving: every broken value is put right by itself, and the rest stays", () => {
  const now = loadProgress(), good = { ...now, rocket: 2, powers: ["tank"], saved: { pink: GOALS }, learned: { water: true } };
  const load = (broken: object) => { saveProgress({ ...good, ...broken } as unknown as typeof now); return loadProgress(); };
  for (const learned of [null, "x", 3, []]) assert.deepEqual(load({ learned }).learned, {}, String(learned));
  assert.deepEqual(load({}).learned, { water: true });
  assert.deepEqual(load({ saved: { pink: null, ice: true, red: { saved: true, noHouseLost: "yes" }, mars: GOALS } }).saved, { ice: { saved: true, noHouseLost: false, allPresents: false }, red: { saved: true, noHouseLost: false, allPresents: false } });
  for (const broken of [{ saved: null }, { powers: null }, { losses: null }, { losses: { pink: "two" } }, { streak: "x" }, { seen: null }, { settings: null }, { settings: { side: "up", music: "no" } }, { rocket: 9 }, { looks: null, wear: null }, { gift: [null] }, { gift: "tank" }]) {
    const p = load(broken); assert.ok(p.powers.includes("tank") || "powers" in broken, JSON.stringify(broken)); assert.equal(p.settings.music, true); assert.equal(p.settings.side, "right"); assert.equal(p.gift, undefined);
    assert.ok(stops(p).length === 11 && mapAt(p) && setupFor(p, "pink", 1).losses === 0 && helpFor(p) === 0);
  }
  saveProgress(now);
});
