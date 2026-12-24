// Blind tapping never wins, nobody gets stuck in it, and whoever plays slowly is not touched by it. And in a fight the hand comes back for whoever finds no answer.
import assert from "node:assert/strict";
import { test } from "node:test";
import type { Found, Input } from "../src/contract.ts";
import { STEP } from "../src/contract.ts";
import { NO_ANSWER, type Arena } from "../src/sim/phases/boss.ts";
import { finished } from "../src/sim/places.ts";
import { LAZY, type PlayerName } from "../src/sim/players/players.ts";
import { playRound, setupOf, type Round } from "../src/sim/players/run.ts";
import { CALM, FED_UP, VAIN, WARMS } from "../src/sim/wild.ts";
import { IDLE, WATER, at, count, has, moveTo, press } from "./help/sim.ts";

const SEEDS = 40, BRINGS: Found[][] = [["wheel", "star"], ["land", "ornament"], ["wheel"], ["star", "ornament"], ["land", "wheel"]];
const seeds = <T>(f: (seed: number) => T, n = SEEDS) => Array.from({ length: n }, (_, i) => f(i + 1));
const sum = (r: Round[]) => `${r.filter((x) => x.won).length} won, the longest ${Math.max(...r.map((x) => x.time)).toFixed(0)} s`;
const BLIND = ["pulser", "poker"] as const;

for (const who of BLIND) {
  test(`${who}: no whole level is won, on any planet, and every one is over after 240 s (more seeds: tests/blind.ts)`, () => {
    for (const place of finished()) { const r = seeds((seed) => playRound(who, setupOf(seed, { place })), 5); assert.ok(r.every((x) => !x.won && x.time < 240), `${place}: ${sum(r)}`); }
  });
  test(`${who}: at most one boss fight in twenty is won, on any planet, also with the help after two losses`, () => {
    for (const place of finished()) for (const more of [{}, { losses: 2, help: -1 }]) {
      const r = seeds((seed) => playRound(who, setupOf(seed, { place, ...more }), { from: "bossIntro", slots: BRINGS[seed % 5] })); assert.ok(r.filter((x) => x.stage >= 3 || x.won).length <= SEEDS / 20, `${place}: ${sum(r)}`); assert.ok(r.every((x) => x.lostTo !== "time" || x.stage >= 3), place); // with the boss beaten, giving out the presents has no end for a blind one
    }
  });
}
test("the other lazy players win nothing either, and none of them gets stuck in a level", () => {
  for (const place of finished()) for (const who of LAZY.filter((x) => !BLIND.includes(x as never))) { const r = seeds((seed) => playRound(who, setupOf(seed, { place })), 2); assert.ok(r.every((x) => !x.won && x.time < 240), `${place}, ${who}: ${sum(r)}`); }
});
/** Plays a level and tells how long it was called wild. */
const wildFor = (who: PlayerName, seed: number, place: ReturnType<typeof finished>[number]) => { let t = 0; const r = playRound(who, setupOf(seed, { place }), { watch: (_, __, s) => { if (s.wild) t++; } }); return { t, r }; };
test("nobody who plays is ever taken for a blind one, also when they are slow, sloppy or new", () => {
  for (const place of finished()) for (const who of ["beginner", "sloppy", "slow", "average"] as const) for (const seed of [1, 2]) assert.equal(wildFor(who, seed, place).t, 0, `${place}, ${who}, seed ${seed}`);
});

// ------------------------------------------------------------ what it does

/** Both thumbs without a look: water on and off, every weapon in turn, and taps from side to side. */
function thumbs(water = true) { let t = 0; return (): Input => { t += STEP; const n = Math.floor(t / 0.4), now = t % 0.4 < STEP; return press({ water: water && t % 4.5 < 3, slots: [now && n % 3 === 0, now && n % 3 === 1, now && n % 3 === 2], tap: now ? [n % 2 ? 5 : -5, n % 3, 0] : undefined }); }; }
test("fight: what a blind one throws or sprays is laughed at, also while the boss is open, and the opening is over soon", () => {
  for (const place of finished()) {
    const g = at("boss", { place }), blind = thumbs(), safe = () => { g.s.hearts = 5; g.s.rocket.safe = 9; g.w.wild.long = 0; return blind(); };
    g.run(10, safe, () => !!g.s.wild); assert.ok(g.s.wild, place);
    const ev = g.run(60, safe); assert.equal(count(ev, "bossHit"), 0, place); assert.ok(has(ev, "bossWrong"), place); assert.equal(g.s.boss!.stage, 0, place);
  }
});
test("fight: after a while the attacks find the blind one everywhere, and calm hands are free again after 2 s and have lost nothing", () => {
  for (const place of finished()) {
    const g = at("boss", { place }), blind = thumbs(); g.run(10, () => { g.s.rocket.safe = 9; return blind(); }, () => !!g.s.wild); g.s.rocket.safe = 0;
    let t = 0; const all = g.s.hearts; const ev = g.run(90, () => { t += STEP; return blind(); }, () => g.s.phase !== "boss"); assert.ok(g.s.phase === "lost" || g.s.hearts < all, place); assert.ok(count(ev, "hurt") >= 1, place); assert.ok(t > FED_UP || g.s.phase === "lost", place);
    const h = at("boss", { place }), two = thumbs(); h.run(10, () => { h.s.rocket.safe = 9; return two(); }, () => !!h.s.wild); let calm = 0; h.run(20, () => { calm += STEP; return IDLE; }, () => !h.s.wild); assert.ok(!h.s.wild && calm < CALM + 0.1, `${place}: ${calm.toFixed(2)} s`); assert.ok(h.w.wild.long < FED_UP);
  }
});
/** A fight in which somebody has just become wild. */
const wild = (place: ReturnType<typeof finished>[number]) => { const g = at("boss", { place }), blind = thumbs(); g.run(10, blind, () => !!g.s.wild); assert.ok(g.s.wild, place); return { g, blind }; };
test("fight: three careless presses do not bring it back after the calm, but whoever goes on pressing is wild again at once", () => {
  for (const place of finished()) {
    const { g, blind } = wild(place); g.run(5, IDLE, () => !g.s.wild); const far = [[5, 1, 0], [-5, 0, 0], [5, -1, 0]] as const;
    let n = 0; g.run(3, () => { n++; const k = n / 20 - 1; return press({ tap: Number.isInteger(k) && far[k] ? [...far[k]] : undefined }); }, () => !!g.s.wild); assert.ok(!g.s.wild, place);
    let t = 0; g.run(8, () => { t += STEP; return blind(); }, () => !!g.s.wild); assert.ok(g.s.wild && t < 3, `${place}: ${t.toFixed(1)} s`);
  }
});
test("fight: for 15 s it costs no heart and no shot, and whoever became calm has 2 s to look", () => {
  for (const place of finished()) {
    const { g, blind } = wild(place), hearts = g.s.hearts; g.s.slots = [{ kind: "wheel", left: 3 }, { kind: "star", left: 3 }]; const own = g.s.slots.map((x) => x!.left).join();
    const ev = g.run(FED_UP - 1, blind, () => !g.s.wild); assert.equal(g.s.hearts, hearts, place); assert.equal(count(ev, "hurt"), 0, place); assert.ok(has(ev, "shoot"), place); if (!has(ev, "pickup")) assert.equal(g.s.slots.map((x) => x?.left).join(), own, place);
    g.run(5, IDLE, () => !g.s.wild); assert.ok(g.s.rocket.safe > 1.9, place);
  }
});
test("fight: whoever becomes calm in an opening gets its whole time back, and the right answer counts", () => {
  const { g } = wild("pink"), b = () => g.s.boss!; g.s.slots = [{ kind: "wheel", left: 3 }, { kind: "star", left: 3 }];
  g.w.wild.much = 1.4; b().act = g.w.rules.boss.openAct; b().t = 0; b().len = 9; g.run(0.1); assert.ok(b().len < 5, "it is shorter while it lasts"); g.run(3, IDLE, () => !g.s.wild); g.run(0.1); assert.equal(b().act, g.w.rules.boss.openAct); assert.equal(b().len, 9);
});
test("ice: from the bottom of the sky the water reaches the eyes too", () => { const g = at("boss", { place: "ice" }); g.run(10, IDLE, () => g.s.boss!.act === "sign"); moveTo(g.w, g.s.boss!.v.lx, -4.8); g.s.tank = 1; g.run(1.5, WATER); assert.ok(g.s.boss!.v.eyeL > 0.5); });
test("a child who gets excited and then calms down wins, on every planet", () => {
  let won = 0, all = 0; for (const place of finished()) for (const who of ["excited", "excited long"] as const) for (const seed of [1, 2, 3, 4]) { const { t, r } = wildFor(who, seed, place); all++; won += Number(r.won); if (r.toBoss) assert.ok(t > 0, `${place}, seed ${seed}`); } assert.ok(won / all >= 0.93, `${won} of ${all}`);
});
test("planet: the heat rises for a blind one, also while water runs. For whoever only sprays in vain, it does so much later, and a fire that goes out ends it", () => {
  const g = at("arrive", { place: "pink" }); g.run(5, IDLE, () => g.s.phase === "planet"); const blind = thumbs(); let t = 0; g.run(90, () => { t += STEP; const i = blind(); return { ...i, tap: undefined, water: true }; }, () => g.s.phase === "lost");
  assert.equal(g.s.phase, "lost"); assert.equal(g.s.lostTo, "heat"); assert.ok(t > WARMS + 20, `${t} s`);
  const h = at("arrive", { place: "pink" }); h.run(5, IDLE, () => h.s.phase === "planet"); const away = () => { for (const f of h.s.fires) f.size = Math.max(f.size, 1); h.s.tank = 1; return WATER; };
  h.run(VAIN - 5, away); assert.ok(!h.s.wild && h.s.phase === "planet" && h.s.heat < 1); h.s.heat = 0; h.run(15, away); const hot = h.s.heat; assert.ok(hot > 0.1, "it gets hot, although water runs"); h.w.wild.vain = 0; h.s.fires.forEach((f) => { f.size = 0; }); h.run(8); assert.ok(h.s.heat < hot && h.s.phase === "planet");
});
test("whoever stands before the cave and does not find it is never hurt by the heat", () => { const g = at("arrive", { place: "pink" }); g.run(5, IDLE, () => g.s.phase === "planet"); g.s.fires.forEach((f) => { f.size = 0; }); g.run(150, IDLE); assert.equal(g.s.phase, "planet"); assert.equal(g.s.heat, 0); });

test("planet: whoever taps the same place before the nose three times a second flies on, and is not a blind one", () => {
  const g = at("arrive", { place: "pink" }); g.run(5, IDLE, () => g.s.phase === "planet"); let t = 0;
  g.run(12, () => { t += STEP; const r = g.s.rocket, up = r.pos.map((x) => x / Math.hypot(...r.pos)), to = [0, 1, 2].map((k) => up[k] * Math.cos(0.45) + r.nose[k] * Math.sin(0.45)), n = Math.hypot(...to); return Math.floor(t * 60) % 20 ? IDLE : press({ tap: [to[0] / n * 16, to[1] / n * 16, to[2] / n * 16] }); }, () => !!g.s.wild);
  assert.ok(!g.s.wild && g.w.wild.much < 0.8, `${g.w.wild.much}`);
});

// ------------------------------------------------------------ the wheel of the unicorn

test("unicorn: water that ran before the wheel left makes it harmless and wets no wing. Let go, press again: then it counts", () => {
  const start = () => { const g = at("boss", { place: "red" }); moveTo(g.w, 0, 0); g.run(20, () => ((g.s.boss!.act === "sign" && g.s.boss!.t > 1.4) || g.s.boss!.act === "blow" ? WATER : IDLE), () => g.s.shots.some((x) => x.kind === "rainbow")); g.s.tank = 1; return g; };
  const full = (g: ReturnType<typeof start>) => () => { g.s.tank = 1; return WATER; };
  const held = start(), hearts = held.s.hearts, ev = held.run(3, full(held), () => !held.s.shots.length); assert.equal(count(ev, "meet"), 0); assert.ok(has(ev, "bossWrong")); assert.equal(held.s.boss!.v.wet, 0); assert.equal(held.s.hearts, hearts);
  const again = start(); again.run(0.4, full(again)); again.run(0.2); assert.equal(count(again.run(1.4, full(again)), "meet"), 1); assert.ok(again.s.boss!.v.wet > 0);
});

// ------------------------------------------------------------ the hand

test("fight: after 3.5 s without an answer the picture comes back, and what the player lacks drifts by", () => {
  for (const place of finished()) {
    const g = at("boss", { place }), a = g.w.own.arena as Arena; let told = 0; const forget = g.w.rules.boss.forget!; g.w.rules.boss.forget = (w) => { told++; forget(w); };
    try { let t = 0; g.run(8, () => { t += STEP; g.s.rocket.safe = 9; return IDLE; }, () => told > 0 || !!g.s.open); if (!g.s.open) assert.ok(Math.abs(t - NO_ANSWER) < 0.1, `${place}: ${t.toFixed(2)} s`); if (!g.w.rules.boss.water && !g.s.open) assert.ok(g.s.things.some((x) => x.kind === g.w.rules.needs) || a.drift < 12, place); }
    finally { g.w.rules.boss.forget = forget; }
  }
});
test("traffic light: whoever moves in red again and again gets the sign for calm hands in the next yellow", () => { const g = at("boss", { place: "race" }); let t = 0; g.run(30, () => { t += STEP; g.s.hearts = 5; return g.s.boss!.act === "red" ? press({ tap: Math.floor(t * 60) % 30 === 0 ? [t % 1 < 0.5 ? 5 : -5, 0, 0] : undefined }) : IDLE; }, () => g.s.hint === "refill" && g.s.boss!.act === "yellow"); assert.equal(g.s.hint, "refill"); });
