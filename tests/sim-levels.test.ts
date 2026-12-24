// Whole levels: every climb can be flown and offers what the boss needs, runs repeat exactly, nothing grows without end.
import assert from "node:assert/strict";
import { test } from "node:test";
import type { Ev, LevelState, PlaceId } from "../src/contract.ts";
import { CLIMB_X, CLIMB_Z } from "../src/contract.ts";
import { createLevel } from "../src/sim/level.ts";
import { LAND_BIG, layout, planClimb, type Planned } from "../src/sim/phases/climb-plan.ts";
import { ORDER, finished, placeRules, written } from "../src/sim/places.ts";
import { PLAYERS, createPlayer } from "../src/sim/players/players.ts";
import { playRound, setupOf } from "../src/sim/players/run.ts";
import { createRnd } from "../src/sim/rng.ts";
import { CLIMB_SPEED, PICK_R } from "../src/sim/tuning.ts";
import { snapshot } from "../src/game/snapshot.ts";
import { longestGap } from "./help/view.ts";

const SLOW = 7; // metres per second to the side: a careful beginner, less than half of what the rocket can do
const DT = 0.1, DX = 0.5;
const danger = (t: Planned) => (t.kind === "land" && t.skin === LAND_BIG) || t.kind === "monster";

/** All places (x, at z = 0) that a slow player can reach without touching anything, step by step. Counts the needed things on the way. */
function way(plan: Planned[], need: string, seconds: number) {
  const n = Math.round((CLIMB_X * 2) / DX) + 1, xOf = (i: number) => -CLIMB_X + i * DX, move = Math.round((SLOW * DT) / DX);
  let open = Array.from({ length: n }, (_, i) => Math.abs(xOf(i)) < 0.3), least = n, got = 0;
  const taken = new Set<Planned>();
  for (let t = 0; t < seconds; t += DT) {
    const y = t * CLIMB_SPEED, near = plan.filter((p) => Math.abs(p.y - y) < 4);
    open = open.map((_, i) => {
      let can = false;
      for (let j = Math.max(0, i - move); j <= Math.min(n - 1, i + move); j++) can ||= open[j];
      return can && !near.some((p) => danger(p) && Math.hypot(p.x - xOf(i), p.y - y) < p.r + 0.75 + 0.45); // 0.45: it drifts a little
    });
    least = Math.min(least, open.filter(Boolean).length);
    for (const p of near) if (p.kind === need && !taken.has(p) && open.some((o, i) => o && Math.hypot(p.x - xOf(i), p.y - y, p.z * 0.5) < PICK_R)) { taken.add(p); got++; }
  }
  return { least, got };
}

for (const place of written()) {
  const rules = placeRules(place);
  for (const [name, losses, seconds] of [["climb", 0, 40], ["second try", 1, 25], ["third try", 2, 25], ["fourth try", 3, 25]] as const) {
    const { beats, flip } = layout(rules, losses);
    test(`${place}, ${name}: 400 seeds, each has a way through and the needed thing twice`, () => {
      for (let seed = 0; seed < 400; seed++) {
        const plan = planClimb(beats, createRnd(seed), flip), { least, got } = way(plan, rules.needs, seconds);
        assert.ok(least >= 2, `seed ${seed}: no way through`); assert.ok(got >= 2, `seed ${seed}: ${got} x ${rules.needs}`);
        // The row of race cars crosses from edge to edge, and comes in from outside.
        for (const p of plan) if (!(p.kind === "racecar" && p.stay)) assert.ok(Math.abs(p.x) <= CLIMB_X && Math.abs(p.z) <= CLIMB_Z && p.y < seconds * CLIMB_SPEED);
      }
    });
  }
  test(`${place}: after a loss the needed thing comes within 5 s`, () => assert.ok(rules.again.some((b) => "put" in b && b.put === rules.needs && b.at < 5)));
  test(`${place}: offers at least two powers, and has kids, fires and a way in`, () => {
    assert.ok(new Set(rules.offers).size >= 2); assert.ok(rules.def.kids.length && rules.def.fires.length && rules.def.inside.fires.length);
  });
}

test("climb: from second 3 on, something to catch, dodge or choose is always in the picture", () => {
  for (const losses of [0, 1]) for (const name of ["beginner", "strong", "none"] as const) for (let seed = 1; seed <= 8; seed++) {
    const all = longestGap(name, setupOf(seed, { losses }), (seen) => seen.length > 0), big = longestGap(name, setupOf(seed, { losses }), (seen) => seen.some((x) => x.t.kind !== "sprinkle" && x.t.kind !== "shell"));
    assert.ok(all.most < 1, `${name}, seed ${seed}: ${all.most} s without anything, at ${all.at}`); assert.ok(big.most < 3.5, `${name}, seed ${seed}: ${big.most} s with sprinkles only, at ${big.at}`);
  }
});

test("a place that is not finished cannot be reached", () => {
  for (const id of ORDER) if (!written().includes(id)) assert.throws(() => createLevel(setupOf(1, { place: id as PlaceId })), /not finished/);
  assert.ok(finished().length >= 1);
});

test("the same seed gives the same run, another seed another one", () => {
  const story = (seed: number) => { const all: string[] = []; const r = playRound("average", setupOf(seed), { watch: (e, t) => all.push(`${t.toFixed(3)} ${JSON.stringify(e)}`) }); return all.join("\n") + JSON.stringify(r); };
  assert.equal(story(11), story(11)); assert.notEqual(story(11), story(12));
});

test("nothing in the state grows without end, and every number stays a number", () => {
  const sizes = (s: LevelState) => Object.entries(s).filter(([, v]) => Array.isArray(v)).map(([k, v]) => [k, (v as unknown[]).length] as const);
  const bad = (v: unknown): boolean => (typeof v === "number" ? !Number.isFinite(v) : !!v && typeof v === "object" && Object.values(v).some(bad));
  for (const name of PLAYERS) {
    const setup = setupOf(5), level = createLevel(setup), player = createPlayer(name, 5), s = level.state;
    for (let i = 0; i < 60 * 300 && s.phase !== "won"; i++) {
      if (s.phase === "gift" && s.t > 1) level.choose(s.offer![0]);
      const ev: Ev[] = level.step(player(s));
      assert.ok(ev.length < 40, `${name}: ${ev.length} events in one step`);
      if (i % 120 === 0) { for (const [k, n] of sizes(s)) assert.ok(n <= 130, `${name}: ${k} has ${n}`); assert.ok(!bad(s), `${name}: not a number in "${s.phase}"`); }
    }
  }
});

test("vectors are replaced and not changed, so a snapshot stays true", () => {
  const level = createLevel(setupOf(3)), player = createPlayer("strong", 3), s = level.state;
  for (let i = 0; i < 60 * 170; i++) {
    const copy = i % 7 === 0 ? snapshot(s) : null, was = copy && JSON.stringify(copy);
    level.step(player(s));
    if (copy) assert.equal(JSON.stringify(copy), was, `changed in place in "${s.phase}"`);
  }
});

// The full table has 300 rounds: node tests/balance.ts pink 300. This is the quick alarm.
test("mashing loses, beginners often win, planners win", () => {
  const wins = (name: (typeof PLAYERS)[number], n: number, more = {}) => { let k = 0; for (let i = 0; i < n; i++) k += Number(playRound(name, setupOf(i * 17 + 3, more)).won); return k / n; };
  for (const lazy of ["none", "masher", "tapper", "collector"] as const) assert.equal(wins(lazy, 6), 0, lazy);
  for (const name of ["beginner", "sloppy"] as const) { const some = wins(name, 30); assert.ok(some >= 0.75, `${name} ${some}`); } assert.ok(wins("planner", 10) >= 0.9);
});
test("ice: mashing loses, small children win more than two of three, planners win", () => {
  const wins = (name: (typeof PLAYERS)[number], n: number) => { let k = 0; for (let i = 0; i < n; i++) k += Number(playRound(name, setupOf(i * 17 + 3, { place: "ice" })).won); return k / n; };
  for (const lazy of ["none", "masher", "tapper"] as const) assert.equal(wins(lazy, 5), 0, lazy);
  for (const name of ["beginner", "sloppy"] as const) { const some = wins(name, 30); assert.ok(some >= 0.66, `${name} ${some}`); } assert.ok(wins("planner", 10) >= 0.9);
});
