// What the second round of the critic changed: warnings before every danger, no dead ends, and gifts that always change something.
import assert from "node:assert/strict";
import { test } from "node:test";
import type { Gift, LevelSetup, Look, Power } from "../src/contract.ts";
import { CLIMB_X } from "../src/contract.ts";
import { LOOKS, TRAILS, WATERS, isLook, offerFor, toggled, wears } from "../src/sim/looks.ts";
import { angle, norm } from "../src/sim/math.ts";
import { layout, planClimb } from "../src/sim/phases/climb-plan.ts";
import { ORDER, placeRules, written } from "../src/sim/places.ts";
import { setupOf } from "../src/sim/players/run.ts";
import { createRnd } from "../src/sim/rng.ts";
import { IDLE, WATER, at, count, has, press } from "./help/sim.ts";

// ------------------------------------------------------------ presents

test("presents: an idle round never stops while presents are left. All planets, 60 seeds", () => {
  for (const place of written()) for (let seed = 1; seed <= 60; seed++) {
    const g = at("presents", { place }, seed); let last = 0;
    g.run(200, IDLE, () => { assert.ok(g.s.t - last < 12, `${place}, seed ${seed}: nothing since ${last} s, ${g.s.presents.given} given`); if (moved(g)) last = g.s.t; return g.s.party > 0; });
    assert.equal(g.s.presents.given, g.s.presents.total, `${place}, seed ${seed}`);
  }
});
const before = new WeakMap<object, number>();
function moved(g: ReturnType<typeof at>) { const n = g.s.presents.given * 100 + g.s.presents.held; const was = before.get(g); before.set(g, n); return n !== was; }
test("presents: with empty hands no child is a goal. A tapped child shows the way to its present", () => {
  const g = at("presents"), kid = [...g.w.rules.def.kids].sort((a, b) => angle(b.dir, norm(g.s.rocket.pos)) - angle(a.dir, norm(g.s.rocket.pos)))[0]; g.level.step(press({ tap: norm(kid.dir).map((x) => x * 16) as [number, number, number] })); g.run(0.05);
  const start = g.s.presents.given; assert.equal(g.s.presents.held, 0); assert.equal(g.s.goal?.kind as string, "present"); assert.ok(has(g.run(20, IDLE, () => g.s.presents.held === 0 && g.s.presents.given > start), "give"));
  for (let i = 0; i < 60 * 25 && !g.s.party; i++) { g.run(1 / 60); assert.ok(g.s.presents.held > 0 || (g.s.goal?.kind as string) !== "kid"); }
});
test("presents: all lie on the half of the globe where the village is, apart from each other, and not in a hill", () => {
  for (const place of written()) for (let seed = 1; seed <= 60; seed++) {
    const g = at("presents", { place }, seed), def = g.w.rules.def, home = (def.party ?? def.arrive).dir, dirs = g.s.things.filter((t) => t.kind === "present").map((t) => norm(t.pos));
    assert.equal(dirs.length, def.kids.length);
    for (const d of dirs) assert.ok(angle(home, d) <= Math.PI / 2 + 1e-6, `${place}, seed ${seed}: ${angle(home, d)}`);
    dirs.forEach((a, i) => dirs.slice(i + 1).forEach((b) => assert.ok(angle(a, b) * 16 > 1.2, `${place}, seed ${seed}: two presents in one place`)));
  }
});

// ------------------------------------------------------------ gifts

const ALL: Power[] = ["tank", "reach", "heart", "slot", "split", "magnet"];
const subsets = <T,>(all: T[]): T[][] => all.reduce<T[][]>((out, x) => [...out, ...out.map((s) => [...s, x])], [[]]);
test("gifts: in every state of the collection both windows differ, and each of them changes something", () => {
  const likes = placeRules("pink").offers;
  const set = (powers: Power[], looks: Look[], wear: LevelSetup["wear"], seed: number) => setupOf(seed, { powers, looks, wear });
  for (const powers of subsets(ALL)) for (const seed of [1, 2, 3]) {
    const [a, b] = offerFor(likes, set(powers, [], {}, seed)), left = ALL.length - powers.length; assert.notEqual(a, b);
    assert.equal([a, b].filter((x) => !isLook(x)).length, Math.min(2, left)); for (const x of [a, b]) assert.ok(isLook(x) || !powers.includes(x));
  }
  for (const looks of subsets(LOOKS)) for (const water of [undefined, ...WATERS.filter((l) => looks.includes(l))]) for (const trail of [undefined, ...TRAILS.filter((l) => looks.includes(l))]) for (const seed of [1, 2, 3]) {
    const wear = { ...(water && { water }), ...(trail && { trail }) }, [a, b] = offerFor(likes, set(ALL, looks, wear, seed)) as Look[], name = `${looks} / ${water} ${trail}: ${a} ${b}`, missing = LOOKS.filter((l) => !looks.includes(l));
    assert.ok(isLook(a) && isLook(b) && a !== b, name); for (const x of [a, b]) assert.ok(!wears(wear, x), name);
    assert.equal([a, b].filter((x) => missing.includes(x)).length, Math.min(2, missing.length), name);
    const kinds = (all: Look[]) => [WATERS, TRAILS].every((k) => all.some((l) => (k as Look[]).includes(l)));
    if (missing.length !== 1 && kinds(missing.length ? missing : LOOKS)) assert.ok(kinds([a, b]), `a water and a trail: ${name}`);
  }
});
test("gifts: a chosen look is worn at once, and it changes no rule", () => {
  const g = at("gift", { powers: ALL }), [a] = g.s.offer! as Gift[]; assert.ok(isLook(a)); g.level.choose(a); assert.deepEqual(g.s.setup.looks, [a]); assert.ok(wears(g.s.setup.wear!, a)); g.run(0.1); assert.equal(g.s.phase, "won");
  assert.deepEqual(toggled({ water: "gold", trail: "stars" }, "gold"), { trail: "stars" }); assert.deepEqual(toggled({ trail: "stars" }, "bubbles"), { trail: "bubbles" }); assert.deepEqual(toggled({}, "candy"), { water: "candy" });
  const run = (more: Partial<LevelSetup>) => { const x = at("climb", more); x.run(20, WATER); return JSON.stringify({ ...x.s, setup: 0 }); }; assert.equal(run({}), run({ looks: LOOKS, wear: { water: "gold", trail: "stars" } }));
});

// ------------------------------------------------------------ the climb

const monsterOf = (place: (typeof ORDER)[number], losses: number) => { const { beats, flip } = layout(placeRules(place), losses); return planClimb(beats, createRnd(3), flip).find((t) => t.kind === "monster")!; };
test("climb: the monster changes its side from planet to planet and with every try, and it waits at another height each time", () => {
  const high = ORDER.map((p) => monsterOf(p, 0).y).sort((a, b) => a - b); for (let i = 1; i < high.length; i++) assert.ok(high[i] - high[i - 1] > 8, `${high}`);
  ORDER.forEach((place, i) => {
    assert.equal(Math.sign(monsterOf(place, 0).x), i % 2 ? -1 : 1, place);
    for (let losses = 1; losses < 8; losses++) { const a = monsterOf(place, losses - 1), b = monsterOf(place, losses); assert.ok(a.x * b.x < 0, `${place}, try ${losses + 1}: the same side`); assert.ok(Math.abs(a.y - b.y) > 8, `${place}, try ${losses + 1}: the same height`); }
  });
});
test("climb: the monster warns at least 2.5 s before it can touch somebody who flies straight at it, also with a boost", () => {
  for (const place of written()) for (const losses of [0, 1, 2, 3]) for (const boost of [false, true]) {
    const g = at("climb", { place, losses }, 5), m = () => g.s.things.find((t) => t.kind === "monster"); let from = -1, hit = -1;
    // Straight at it from far away. The launch and everything before it does not count here.
    g.run(60, () => { const t = m(); g.s.rocket.safe = 0; g.s.hearts = 5; if (boost) g.s.boost = 1; return t ? press({ touch: true, at: [t.pos[0], g.s.rocket.pos[1], t.pos[2]] }) : IDLE; }, () => {
      if (g.s.rocket.safe > 0) hit = g.s.t; else if (g.s.tip !== "wake") from = -1; else if (from < 0) from = g.s.t;
      return hit >= 0 || g.s.phase !== "climb";
    });
    const name = `${place}, ${losses} losses, boost ${boost}`; assert.ok(hit > 0, `${name}: never met it`); assert.ok(from > 0 && hit - from >= 2.5, `${name}: ${hit - from} s`);
  }
});
test("climb: whoever flies around the monster hears nothing more of it, and the warning never stays behind", () => {
  const g = at("climb"), m = () => g.s.things.find((t) => t.kind === "monster"); let warned = 0;
  const ev = g.run(39, () => { const t = m(); if (g.s.tip === "wake") warned++; g.s.boost = 0; return !t ? IDLE : press({ touch: true, at: [g.s.tip === "wake" || warned > 0 ? -Math.sign(t.pos[0]) * CLIMB_X * 0.3 : t.pos[0], g.s.rocket.pos[1], 0] }); });
  assert.ok(warned > 0 && warned < 90, `${warned} steps`); assert.ok(!ev.some((e) => e.e === "hurt" && e.by === "monster")); assert.ok(g.s.tip !== "wake");
});

// ------------------------------------------------------------ heat, and a fight that does not move on

test("heat: the warning rises in the last 15 s before the end, and without help it is really the end", () => {
  for (const place of written()) {
    const g = at("arrive", { place }); g.run(8, IDLE, () => g.s.phase === "planet"); let first = -1; g.s.hearts = 5;
    const still = () => { g.s.rocket.safe = 9; return IDLE; };
    g.run(240, still, () => { if (g.s.tooHot! > 0 && first < 0) first = g.s.t; return g.s.phase !== "planet" || g.s.tooHot! > 0.9; });
    assert.equal(g.s.phase, "planet", place); assert.ok(first > 0, `${place}: no warning`); assert.ok(g.s.hearts > 0);
    // Nobody helps: then it is really the end, about 15 s after the first sign.
    const since = g.s.time - (g.s.t - first); g.run(20, still, () => g.s.phase === "lost"); assert.equal(g.s.phase, "lost", place); assert.equal(g.s.lostTo, "heat"); assert.equal(g.s.tooHot, 0);
    assert.ok(g.s.time - since > 13 && g.s.time - since < 17, `${place}: ${g.s.time - since} s`);
  }
});
test("heat: a fire that goes out ends the warning at once, and nothing warns on a cool planet", () => {
  const g = at("arrive"); g.run(8, IDLE, () => g.s.phase === "planet"); assert.equal(g.s.tooHot, 0); g.s.heat = 0.95; for (const f of g.s.fires) f.size = g.w.burns.get(f.id)!.most; g.run(1.2, () => { g.s.rocket.safe = 9; return IDLE; }); assert.ok(g.s.tooHot! > 0.7);
  const f = g.s.fires[0], ev = g.run(12, () => { g.s.tank = 1; g.s.rocket.safe = 9; return press({ water: true, at: f.pos }); }, () => f.size === 0); assert.ok(has(ev, "fireOut")); g.run(0.05); assert.equal(g.s.tooHot, 0);
});
test("boss: 45 s without a hit bring the two pictures for about 6 s, again 45 s later, and a hit sends them away", () => {
  for (const place of written()) {
    const g = at("boss", { place }), times: number[][] = []; let on = false;
    g.run(150, () => { g.s.hearts = 5; g.s.rocket.safe = 9; return IDLE; }, () => { if (g.s.stuck !== on) { on = !!g.s.stuck; if (on) times.push([g.s.t, 0]); else times[times.length - 1][1] = g.s.t; } return times.length === 2 && !on; });
    assert.equal(times.length, 2, place); const [[a, b], [c]] = times; assert.ok(a >= 45 && a < 52, `${place}: after ${a} s`); assert.ok(b - a > 5.9 && b - a < 6.1, `${place}: for ${b - a} s`); assert.ok(c - b >= 45 && c - b < 52, `${place}: again after ${c - b} s`);
  }
  const g = at("boss"); g.run(60, () => { g.s.hearts = 5; g.s.rocket.safe = 9; return IDLE; }, () => !!g.s.stuck); assert.ok(g.s.stuck);
  g.s.boss!.act = "open"; g.s.boss!.t = 0; g.s.boss!.len = 9; g.s.slots[0] = { kind: "wheel", left: 3 }; const ev = g.run(2, press({ slots: [true, false, false] }), () => !g.s.stuck); assert.equal(count(ev, "bossHit"), 1); assert.equal(g.s.stuck, false);
});
