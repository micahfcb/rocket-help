// The vegetable planet: fires that dive into the earth, the giant carrots, the greenhouse with the compost heap, the balls of earth on the climb, and the pot on hen's legs.
import assert from "node:assert/strict";
import { test } from "node:test";
import type { Found, V3 } from "../src/contract.ts";
import { GLOBE_R, STEP } from "../src/contract.ts";
import { fireFree, inRing, ringsOf } from "../src/sim/bosses/pot.ts";
import { digAt, holePos } from "../src/sim/dig.ts";
import { flat, groundHeight } from "../src/sim/ground.ts";
import { angle, cross, norm, rotate, scale, tangent } from "../src/sim/math.ts";
import type { Orbit } from "../src/sim/phases/orbit.ts";
import { FIRE, IDLE, SLOT, WATER, at, count, has, moveTo, press } from "./help/sim.ts";

const PLACE = { place: "farm" } as const;
type G = ReturnType<typeof at>;
const planet = (seed = 7) => { const g = at("arrive", PLACE, seed); g.run(5, IDLE, () => g.s.phase === "planet"); return g; };
const def = planet().w.rules.def;
/** Puts the rocket `metres` before a place, with the nose to it. */
function stand(g: G, to: V3, metres: number) {
  const o = (g.w.own.globe as { orbit: Orbit }).orbit, up = norm(to), way = tangent([0.31, 0.95, 0.05], up);
  o.dir = norm(rotate(up, norm(cross(up, way)), metres / GLOBE_R)); o.f.vel = [0, 0, 0]; o.f.nose = o.f.view = tangent(up, o.dir); g.s.rocket.safe = 99;
}
/** The fire number `i` is half out, and dives. Returns the hole to which it runs. */
function scare(g: G, i: number): number {
  const f = g.s.fires[i]; g.s.fires.forEach((x, n) => { if (n !== i) x.size = Math.max(x.size, 0.01); }); f.size = g.w.burns.get(f.id)!.first * 0.45; const ev = g.run(2, IDLE, () => g.s.digs!.length > 0);
  assert.equal(count(ev, "dive"), 1); return g.s.digs![0].to;
}

// ------------------------------------------------------------ the place

test("each fire has three carrots, 9 m away on dry free land, and far enough from each other to have to choose", () => {
  assert.equal(def.holes!.length, 9);
  def.holes!.forEach((h, i) => {
    assert.ok(Math.abs(flat(def.fires[h.fire].dir, h.dir) - 9) < 0.1); assert.ok(groundHeight(def, h.dir) >= 0, `hole ${i} is dry`);
    for (const t of def.trees) assert.ok(angle(t.dir, h.dir) * GLOBE_R > 1.6, `a plant in hole ${i}`); for (const x of def.houses) assert.ok(angle(x.dir, h.dir) * GLOBE_R > 2.4, `a house in hole ${i}`);
    def.holes!.forEach((o, n) => { if (n > i) assert.ok(flat(h.dir, o.dir) > 5, `holes ${i} and ${n}`); });
  });
});

// ------------------------------------------------------------ the dive

test("at half size a fire dives, one of its own carrots wiggles in time, and it comes out there, a little bigger", () => {
  for (const seed of [1, 2, 3, 4]) for (const i of [0, 1, 2]) {
    const g = planet(seed); stand(g, g.s.fires[i].pos, 7); const to = scare(g, i), f = g.s.fires[i], was = f.size; assert.equal(def.holes![to].fire, i); let left = 0;
    const ev = g.run(9, () => { if (g.s.holes![to].wiggle > 0) left += STEP; g.s.heat = 0; return IDLE; }, () => !g.s.digs!.length);
    assert.equal(count(ev, "wiggle"), 1); assert.equal(count(ev, "pop"), 1); assert.equal(count(ev, "surface"), 1); assert.ok(left > 2.3, `the carrot shows it ${left} s before`); assert.ok(flat(f.pos, holePos(def, to)) < 0.05);
    assert.ok(f.size > was + 0.5 && f.size <= 3.8); assert.equal(g.s.holes![to].open, 1); assert.ok(g.s.holes!.every((h, n) => n === to || !h.open)); g.run(0.5); assert.equal(f.under, 0);
  }
});
test("water in the right hole ends the fire at once. In a wrong hole it does nothing", () => {
  for (const seed of [1, 2, 3]) {
    const g = planet(seed); stand(g, g.s.fires[0].pos, 6); const to = scare(g, 0); g.run(STEP, press({ tap: holePos(def, to) })); assert.deepEqual([g.s.goal?.kind, g.s.goal?.id], ["hole", to]);
    const ev = g.run(6, WATER, () => !g.s.digs!.length); assert.ok(has(ev, "drown")); assert.ok(ev.some((e) => e.e === "fireOut" && !e.last)); assert.equal(g.s.fires[0].size, 0); assert.ok(!has(ev, "surface")); assert.equal(g.s.tip, null);
    const h = planet(seed); stand(h, h.s.fires[0].pos, 6); const right = scare(h, 0), wrong = [0, 1, 2].find((n) => n !== right)!; h.run(STEP, press({ tap: holePos(def, wrong) })); const e2 = h.run(14, WATER, () => !h.s.digs!.length); assert.ok(!has(e2, "drown")); assert.ok(has(e2, "surface")); assert.ok(h.s.fires[0].size > 0.8);
  }
});
test("water sinks away: a hole that was filled long before does not help", () => {
  const g = planet(); stand(g, holePos(def, 1), 6); g.run(STEP, press({ tap: holePos(def, 1) })); g.run(1.5, WATER, () => g.s.holes![1].wet > 0.99); assert.ok(g.s.holes![1].wet > 0.95); g.run(3); assert.ok(g.s.holes![1].wet > 0.4); g.run(3); assert.ok(g.s.holes![1].wet < 1e-6);
});
test("a held button alone finds the hump, makes it slow and small, and never waters the right carrot", () => {
  for (const seed of [1, 2, 3, 4, 5]) {
    const race = (input: typeof IDLE) => { const g = planet(seed); stand(g, g.s.fires[0].pos, 6); const to = scare(g, 0); let t = 0, wet = 0; g.run(15, () => { t += STEP; g.s.tank = 1; wet = Math.max(wet, g.s.holes![to].wet); return input; }, () => !g.s.digs!.length); return { t, wet, size: g.s.fires[0].size }; };
    const held = race(WATER), idle = race(IDLE); assert.equal(held.wet, 0); assert.ok(held.t > idle.t * 1.3, `${held.t} s, ${idle.t} s`); assert.ok(held.size < idle.size - 0.5, `${held.size}, ${idle.size}`);
  }
});
test("the first fire dives once and runs straight. The others dive twice, never to the same hole, and turn on the way", () => {
  for (const seed of [1, 2, 3, 4, 5, 6]) {
    const g = planet(seed), dives = [0, 0, 0], holes: number[] = [];
    for (const i of [0, 1, 2]) for (let n = 0; n < 3; n++) {
      const f = g.s.fires[i]; stand(g, f.pos, 7); f.size = g.w.burns.get(f.id)!.first * 0.45; g.s.heat = 0; g.run(1.2, IDLE, () => g.s.digs!.length > 0); const d = g.s.digs![0]; if (!d) continue;
      dives[i]++; holes.push(d.to); const half = digAt(def, d, 0.25), straight = Math.abs(angle(d.from, half) + angle(half, def.holes![d.to].dir) - angle(d.from, def.holes![d.to].dir)) * GLOBE_R; if (i === 0) assert.ok(straight < 0.05);
      g.run(9, () => { g.s.heat = 0; return IDLE; }, () => !g.s.digs!.length);
    }
    assert.deepEqual(dives, [1, 2, 2]); assert.equal(new Set(holes).size, 5);
  }
});
test("the hump waits before the last part of its way while the rocket is far away", () => {
  const g = planet(); stand(g, g.s.fires[1].pos, 7); const to = scare(g, 1); g.run(12, () => { stand(g, holePos(def, to), 24); g.s.heat = 0; return IDLE; }); assert.equal(g.s.digs!.length, 1); assert.ok(g.s.digs![0].p < 0.65); assert.ok(g.s.holes![to].wiggle > 0);
});
test("the picture of the carrot comes with each run until the trick has worked, and again after a fire came out", () => {
  const g = planet(); const near = (i: number) => { const f = g.s.fires[i]; stand(g, f.pos, 6); f.size = g.w.burns.get(f.id)!.first * 0.45; g.s.heat = 0; g.run(1.2, IDLE, () => g.s.digs!.length > 0); return g.s.digs![0].to; };
  near(0); g.run(3, IDLE, () => g.s.tip === "hole"); assert.equal(g.s.tip, "hole"); g.run(6, IDLE, () => !g.s.digs!.length);
  let to = near(1); g.run(3, IDLE, () => g.s.tip === "hole"); assert.equal(g.s.tip, "hole"); g.run(STEP, press({ tap: holePos(def, to) })); const ev = g.run(6, WATER, () => !g.s.digs!.length); assert.ok(has(ev, "drown"));
  to = near(2); let shown = false; g.run(9, () => { shown ||= g.s.tip === "hole"; g.s.heat = 0; return IDLE; }, () => !g.s.digs!.length); assert.equal(shown, false); near(2); g.run(4, IDLE, () => g.s.tip === "hole"); assert.equal(g.s.tip, "hole");
});
test("a carrot that was watered for nothing lets the water go back to the fire", () => {
  const g = planet(); stand(g, g.s.fires[0].pos, 6); g.run(STEP, press({ tap: holePos(def, 0) })); g.run(4, WATER, () => !g.s.goal); assert.equal(g.s.goal, null); const was = g.s.fires[0].size; g.s.tank = 1; g.run(4, WATER); assert.ok(g.s.fires[0].size < was - 1 || has(g.run(0.1), "dive") || g.s.digs!.length > 0);
});

// ------------------------------------------------------------ the greenhouse

const hall = (seed = 7) => at("inside", PLACE, seed);
/** Who waters the carrot that wiggles. */
const racer = (g: G) => () => { const i = g.s.holes!.findIndex((h) => h.wiggle > 0.1); return i < 0 ? IDLE : g.s.goal?.id !== i ? press({ tap: def.inside.heap!.holes[i] }) : WATER; };
test("when nothing burns outside, a tap on the greenhouse leads in", () => {
  const g = planet(); for (const f of g.s.fires) f.size = 0; g.run(1.5); assert.equal(g.s.opening!.open, 1); g.run(STEP, press({ tap: g.s.opening!.pos })); g.run(14, IDLE, () => g.s.phase === "inside"); assert.equal(g.s.phase, "inside"); assert.ok(g.s.heap); assert.equal(g.s.holes!.length, 3);
});
test("from every side the rocket flies around the greenhouse to the gate, and goes in through the doors", () => {
  const { dir, gate } = def.opening, doors = tangent(gate!, dir);
  for (let turn = 0; turn < 6.2; turn += 0.52) for (const how of ["tap", "finger", "nothing"] as const) {
    const g = planet(), o = (g.w.own.globe as { orbit: Orbit }).orbit; for (const f of g.s.fires) f.size = 0; g.run(1.2);
    o.dir = norm(rotate(dir, norm(cross(dir, rotate(doors, dir, turn))), (how === "nothing" ? 5.8 : 10) / GLOBE_R)); g.run(STEP); let least = 99; const pos = g.s.opening!.pos;
    if (how === "tap") g.run(STEP, press({ tap: pos })); g.run(14, how === "finger" ? press({ touch: true, at: pos }) : IDLE, () => { if (g.s.phase === "planet") least = Math.min(least, flat(g.s.rocket.pos, pos)); return g.s.phase === "enter"; });
    assert.equal(g.s.phase, "enter", `${how}, from ${turn.toFixed(1)}`); assert.ok(least > 4.4, `${how}, from ${turn.toFixed(1)}: ${least.toFixed(1)} m from the middle`); assert.ok(flat(g.s.rocket.pos, scale(gate!, GLOBE_R)) < 1.7);
    assert.ok(angle(tangent(norm(g.s.rocket.pos), dir), doors) < 0.3, "before the doors");
  }
});
test("water in the right hole takes a third, three times and the fire is out. A held button wins too, much later, and nothing hurts", () => {
  for (const seed of [1, 2, 3, 4]) {
    const g = hall(seed); let t = 0; const ev = g.run(40, () => { t += STEP; return racer(g)(); }, () => g.s.phase !== "inside"); assert.equal(count(ev, "drown"), 3); assert.equal(g.s.phase, "exit"); assert.ok(t < 27, `${t} s`); assert.equal(g.s.goals.saved, true);
    const h = hall(seed); let held = 0; const e2 = h.run(90, () => { held += STEP; return WATER; }, () => h.s.phase !== "inside"); assert.equal(h.s.phase, "exit"); assert.equal(count(e2, "drown"), 0); assert.ok(held > t * 1.4 && held < 60, `held ${held} s, raced ${t} s`); assert.equal(count(e2, "hurt") + count(ev, "hurt"), 0);
  }
});
test("the fire never looks out of the same hole twice, and the carrot is back in the old one", () => {
  const g = hall(); let was = g.s.heap!.at; g.run(30, IDLE, () => { if (g.s.heap!.at !== was) { assert.equal(g.s.holes![was].open, 0); was = g.s.heap!.at; assert.ok(g.s.holes![was].wiggle > 0); } return false; });
});
test("the end: the roof opens, one fountain, and the rocket flies up to the boss", () => {
  const g = hall(); g.run(1); g.s.fires[0].size = 0; g.run(0.1); assert.equal(g.s.phase, "exit"); const y = g.s.rocket.pos[1]; let top = y; const ev = g.run(6, IDLE, () => { if (g.s.phase === "exit") top = Math.max(top, g.s.rocket.pos[1]); return g.s.phase !== "exit"; });
  assert.equal(count(ev, "harvest"), 1); assert.ok(top > y + 8); assert.equal(g.s.heap!.roof, 1); assert.equal(g.s.phase, "bossIntro");
});

// ------------------------------------------------------------ the climb

test("one of three balls of earth wiggles and pops: whoever is under it has the thing at once, and for the others it floats over slowly", () => {
  for (const seed of [1, 2, 3, 4]) {
    const fly = (away: boolean) => { const g = at("climb", PLACE, seed); g.s.slots = [null, null]; let shown = false, popped = -1, got = -1, t = 0;
      g.run(20, () => { t += STEP; shown ||= g.s.tip === "sprout"; const x = g.s.things.find((q) => q.kind === "sprout" && q.alert > 0); if (popped < 0 && has(g.w.events, "pop")) popped = t; return x ? press({ at: [away ? (x.pos[0] > 0 ? -6 : 6) : x.pos[0], g.s.rocket.pos[1] + 5, 0] }) : IDLE; },
        () => { const x = g.s.things.find((q) => q.kind === "sprout" && q.lit === 1); if (x && popped < 0) popped = t; if (g.s.slots.some((q) => q?.kind === "star") && got < 0) got = t; return got > 0; });
      assert.ok(shown, "the picture"); assert.ok(got > 0, `seed ${seed}, away ${away}`); return got - popped; };
    assert.ok(fly(false) < fly(true) + 0.01, `seed ${seed}`);
  }
});

// ------------------------------------------------------------ the pot

const give = (g: G, ...kinds: Found[]) => { g.s.slots = g.s.slots.map((_, i) => (kinds[i] ? { kind: kinds[i], left: 3 } : null)); };
const fight = (seed = 7, stage = 0) => { const g = at("boss", PLACE, seed); g.s.boss!.stage = stage; g.w.own.pot = { ...(g.w.own.pot as object), first: false }; g.s.slots = [null, null]; return g; };
const until = (g: G, act: string, input = IDLE, most = 14) => { const ev = g.run(most, input, () => g.s.boss!.act === act); assert.equal(g.s.boss!.act, act); return ev; };
const locked = (g: G) => { until(g, "sign"); g.run(4, IDLE, () => g.s.boss!.v.locked === 1); };
/** Between two rings, or beside them. */
const aside = (g: G) => { const r = [...ringsOf(g.s.boss!)].sort((a, b) => a - b); moveTo(g.w, [(r[0] + r[1]) / 2, (r[1] + r[2]) / 2].find((x) => Math.abs(x) < 8.5)!, g.s.rocket.pos[1]); };
const open = (g: G) => { locked(g); aside(g); until(g, "toss"); g.run(0.2); until(g, "cold", WATER, 3); return until(g, "open"); };

test("the first dumplings fall on both sides of a rocket that rests", () => {
  for (const seed of [1, 2, 3, 4, 5]) { const g = at("boss", PLACE, seed), a = until(g, "toss"), b = until(g, "idle"); assert.equal(count(a, "hurt") + count(b, "hurt"), 0); assert.equal(count(b, "land3"), 3); }
});
test("the rings stand at least 4.6 m apart, stay in the picture, and do not move from 62 % of the sign on", () => {
  for (const x of [-9, -7, -4, 0, 3, 6, 9]) {
    const g = fight(); g.run(12, () => { moveTo(g.w, x, 0); return IDLE; }, () => g.s.boss!.v.locked === 1); const rings = ringsOf(g.s.boss!), s = [...rings].sort((a, b) => a - b); assert.ok(s[1] - s[0] >= 4.6 && s[2] - s[1] >= 4.6, `${s}`); assert.ok(rings.some((r) => inRing(r, x)), `one is under ${x}`);
    moveTo(g.w, -x / 2, 0); g.run(0.5); assert.deepEqual(ringsOf(g.s.boss!), rings);
  }
});
test("whoever stays under a dumpling loses one heart, whoever stands between two rings loses none, and a piece of land catches one", () => {
  const a = fight(); until(a, "sign"); a.run(0.1); assert.equal(a.s.tip, "aside"); assert.equal(count(until(a, "idle"), "hurt"), 1);
  const b = fight(); locked(b); aside(b); assert.equal(count(until(b, "idle"), "hurt"), 0);
  const c = fight(); give(c, "land"); locked(c); c.run(0.1, SLOT); const ev = until(c, "idle"); assert.equal(count(ev, "hurt"), 0); assert.ok(has(ev, "bump"));
});
test("water on its fire while the hat flies makes it cold, and its hat falls off. The button that is right glows from the first moment", () => {
  for (const x of [-8, 0, 8]) {
    const g = fight(); locked(g); moveTo(g.w, x, 2); g.s.rocket.safe = 9; until(g, "toss"); g.run(0.2); assert.equal(g.s.tip, "under"); assert.equal(g.s.wants, "water"); const ev = g.run(3, WATER, () => g.s.boss!.act === "cold"); assert.equal(g.s.boss!.act, "cold", `from ${x}`); assert.equal(count(ev, "land3"), 3); assert.ok(has(ev, "cold")); assert.ok(has(until(g, "open"), "bossOpen"));
  }
});
test("water that comes only when the toss is over still counts for a moment", () => {
  const g = fight(); locked(g); aside(g); until(g, "toss"); until(g, "idle"); assert.ok(fireFree(g.s.boss!)); g.run(1.2, WATER, () => g.s.boss!.act === "cold"); assert.equal(g.s.boss!.act, "cold");
});
test("water while it squats: it sits down on its fire, and holding everything never opens it", () => {
  const g = fight(); let covers = 0, signs = 0; const ev = g.run(60, () => { g.s.hearts = 5; g.s.tank = 1; return press({ water: true, fire: true, slots: [true, true, true] }); }); covers = count(ev, "cover"); signs = count(ev, "bossAttack"); assert.ok(signs > 5); assert.ok(covers === signs || covers === signs + 1, `${covers} times on its fire, ${signs} tosses`); assert.ok(!has(ev, "bossOpen"));
  const h = fight(); until(h, "sign"); h.run(0.5, WATER); h.run(0.1); assert.equal(h.s.boss!.v.cover, 0, "a short splash is forgiven");
});
test("any thing in the soup is a mouthful, and so is a pot full of water", () => {
  for (const kind of ["star", "ornament", "wheel", "land"] as const) { const g = fight(3); open(g); give(g, kind); g.run(0.7); assert.equal(g.s.tip, "soup"); assert.equal(g.s.right, 0); const ev = g.run(2, SLOT, () => g.s.boss!.act === "hurt"); assert.ok(has(ev, "bossHit"), kind); }
  const g = fight(3); open(g); g.run(0.6); g.s.slots = [null, null]; g.run(0.1); assert.equal(g.s.wants, "water"); assert.ok(has(g.run(3, WATER, () => g.s.boss!.act === "hurt"), "bossHit")); assert.equal(g.s.boss!.stage, 1);
});
test("four mouthfuls: one, one, and two, and what is done stays done", () => {
  const g = fight(3); let hits = 0; const seen: number[] = [];
  for (let turn = 0; turn < 10 && g.s.phase === "boss"; turn++) { g.s.hearts = 5; g.run(12, IDLE, () => g.s.phase !== "boss" || g.s.boss!.act === "sign"); if (g.s.phase !== "boss") break; g.s.tank = 1; g.s.rocket.safe = 30; until(g, "toss"); g.run(0.2); until(g, "cold", WATER, 3); until(g, "open"); hits += count(g.run(5, WATER, () => g.s.boss!.act === "hurt"), "bossHit"); seen.push(g.s.boss!.stage); }
  assert.equal(hits, 4); assert.deepEqual(seen, [1, 2, 2, 3]); assert.equal(g.s.phase, "bossOut");
});
test("a thing at the closed hat, or flame on its fire, is a funny reaction and costs no heart", () => {
  for (const [kind, react] of [["wheel", 1], ["ornament", 2], ["star", 5]] as const) { const g = fight(); until(g, "idle"); give(g, kind); const ev = g.run(1.2, SLOT); assert.ok(has(ev, "bossWrong"), kind); assert.equal(g.s.boss!.v.react, react); assert.ok(!has(ev, "hurt")); }
  const g = fight(); g.run(0.5, FIRE); assert.equal(g.s.boss!.v.react, 3); const h = fight(); h.run(0.5, WATER); assert.equal(h.s.boss!.v.react, 6);
});
test("every present can be reached: none floats over the greenhouse, nor over the hill, the tower or the mill of another planet", () => {
  let near = 0;
  for (const place of ["farm", "honey", "sea", "autumn", "tree"] as const) for (let seed = 1; seed <= 40; seed++) {
    const g = at("presents", { place }, seed), hill = g.w.rules.hiding.hill!(g.w); for (const t of g.s.things) if (t.kind === "present") { const far = angle(norm(t.pos), hill.dir) * GLOBE_R; assert.ok(far > hill.r + 0.7, `${place}, seed ${seed}: ${far.toFixed(1)}`); if (far < hill.r + 0.9) near++; }
  }
  assert.ok(near > 0, "some had to move");
});
test("greenhouse: a tap on the barrel fills the tank and ends there, and from the barrel held water still finds the hole with the carrot that wiggles", () => {
  for (const seed of [1, 2, 3, 4]) {
    const g = hall(seed), pool = def.inside.pools[0]; g.s.tank = 0.1; g.run(STEP, press({ tap: pool })); g.run(3, IDLE, () => g.s.tank > 0.98 && !g.s.goal); assert.ok(g.s.tank > 0.98); assert.equal(g.s.goal, null, "the rocket is there");
    const ev = g.run(20, () => { g.s.tank = 1; return WATER; }, () => g.s.phase === "exit"); assert.ok(count(ev, "drown") > 0 || g.s.phase === "exit", `seed ${seed}`);
  }
});
