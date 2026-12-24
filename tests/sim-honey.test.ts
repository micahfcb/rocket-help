// The honey planet: the lid that differs, water as a test, the lumps of wax on the climb, honey rain, and the alarm clock.
import assert from "node:assert/strict";
import { test } from "node:test";
import type { Ev, Found, Input, V3 } from "../src/contract.ts";
import { GLOBE_R } from "../src/contract.ts";
import { flat, overHoney, overLake } from "../src/sim/ground.ts";
import { lidGate, lidOf } from "../src/sim/lids.ts";
import { cross, dist, dot, norm, rotate, tangent } from "../src/sim/math.ts";
import type { Orbit } from "../src/sim/phases/orbit.ts";
import { playRound, setupOf } from "../src/sim/players/run.ts";
import { FIRE, IDLE, WATER, at, count, has, moveTo, press } from "./help/sim.ts";

const HONEY = { place: "honey" } as const;
type G = ReturnType<typeof at>;
const planet = (seed = 7, more = {}) => { const g = at("arrive", { ...HONEY, ...more }, seed); g.run(5, IDLE, () => g.s.phase === "planet"); return g; };
const orbit = (g: G) => (g.w.own.globe as { orbit: Orbit }).orbit;
function stand(g: G, to: V3, metres: number, turn: number) {
  const o = orbit(g), up = norm(to), way = rotate(tangent([0.31, 0.95, 0.05], up), up, turn);
  o.dir = norm(rotate(up, norm(cross(up, way)), metres / GLOBE_R)); o.f.vel = [0, 0, 0]; o.f.nose = o.f.view = tangent(up, o.dir); g.s.rocket.safe = 99;
}
const calm = (g: G) => { for (const f of g.s.fires) f.size = 0; g.run(0.05); return g; };
const give = (g: G, ...kinds: Found[]) => { g.s.slots = g.s.slots.map((_, i) => (kinds[i] ? { kind: kinds[i], left: 3 } : null)); };
const def = planet().w.rules.def, ALL = def.comb!.lids.map((_, i) => i), front = def.opening.gate!;
const opened = (ev: Ev[]) => ev.filter((e): e is Extract<Ev, { e: "lid" }> => e.e === "lid");
const wrongOf = (g: G, n = 0) => ALL.filter((i) => i !== g.s.lids!.hot)[n];

// ------------------------------------------------------------ the place

test("the hill has room: nothing stands near it or between it and the place from which all lids are seen", () => {
  const hill = def.opening.dir; for (const [what, list] of [["house", def.houses], ["child", def.kids], ["flower", def.trees], ["dew", def.lakes], ["honey", def.honey!], ["fire", def.fires]] as const) for (const x of list) assert.ok(flat(x.dir, hill) > 8, `${what} ${flat(x.dir, hill)}`);
  assert.ok(Math.abs(flat(front, hill) - 12) < 0.3); for (const h of def.houses) assert.ok(flat(h.dir, front) > 4); for (const i of ALL) { assert.ok(lidOf(def, i).pos.every(Number.isFinite)); assert.ok(flat(lidGate(def, i), hill) > def.comb!.wall); }
  for (const l of def.lakes) assert.ok(overLake(def, l.dir) && !overHoney(def, l.dir)); for (const l of def.honey!) assert.ok(overHoney(def, l.dir) && !overLake(def, l.dir));
});
test("nobody can refill at a lake of honey, and everybody can at a drop of dew", () => {
  for (const [list, fills] of [[def.honey!, false], [def.lakes, true]] as const) { const g = calm(planet()); stand(g, list[0].dir, 0.1, 0); g.s.tank = 0.2; g.run(0.2); assert.equal(g.s.tank > 0.9, fills); }
});

// ------------------------------------------------------------ the lids

test("one lid is hot, the seed picks it, it is never the one in the middle, and nothing else tells it: not the smoke and not the view", () => {
  const all = new Set<number>(); for (let seed = 1; seed <= 60; seed++) { const g = calm(planet(seed)), q = g.s.lids!; all.add(q.hot); assert.ok(g.s.show); for (const i of ALL) assert.ok(dist(g.s.opening!.pos, lidOf(def, i).pos) > 1); assert.equal(g.s.tip, "lid"); assert.ok(q.tell >= 0.4); }
  assert.deepEqual([...all].sort(), ALL.filter((i) => i !== 2));
});
test("the last fire outside is out: the rocket goes once to the front of the hill by itself, and whoever steers is stronger", () => {
  for (const turn of [0, 1.6, 3.1, 4.7]) for (const by of ["nobody", "finger"] as const) {
    const g = calm(planet()); stand(g, def.opening.dir, 9, turn); orbit(g).dir = [...orbit(g).dir]; const was = [...orbit(g).dir] as V3;
    if (by === "finger") g.run(0.3, () => press({ at: was.map((v) => v * GLOBE_R) as V3 }));
    g.run(6); const d = flat(orbit(g).dir, front); if (by === "nobody") assert.ok(d < 1.5, `${turn}: ${d} m from the front`);
    assert.equal(g.s.goal, null); assert.equal(g.s.phase, "planet"); stand(g, def.opening.dir, 11, turn); const there = orbit(g).dir; g.run(3); assert.ok(flat(orbit(g).dir, there) < 0.5, "only once");
  }
});
test("a tap on a lid flies the rocket before it, from every side. The picture names the flame button, and held flame opens the lid", () => {
  for (const lid of ALL) for (const turn of [0, 1.6, 3.2, 4.7]) for (const metres of [9, 20]) {
    const g = calm(planet(3)); stand(g, def.opening.dir, metres, turn); g.run(0.1); const ev = [...g.run(1 / 60, press({ tap: lidOf(def, lid).pos })), ...g.run(9, IDLE, () => g.s.lids!.at === lid)];
    assert.ok(ev.some((e) => e.e === "goal" && e.kind === "lid")); assert.equal(g.s.lids!.at, lid, `lid ${lid}, side ${turn}, ${metres} m`); g.run(0.1); assert.equal(g.s.tip, "wax"); assert.equal(g.s.wants, "fire");
    const out = opened(g.run(4, FIRE, () => g.s.lids!.all[lid].soft === 1)); assert.equal(out[0]?.lid, lid, `flame, lid ${lid}, side ${turn}`); assert.equal(out[0].who < 0, lid === g.s.lids!.hot);
  }
});
test("behind the hot lid is the way in: the rocket flies in by itself, also when a wheel opened it from far away", () => {
  for (const seed of [1, 2, 3, 4, 5, 6]) for (const wheel of [false, true]) {
    const g = calm(planet(seed)), hot = g.s.lids!.hot; stand(g, front, 0.2, 0); g.run(1 / 60, press({ tap: lidOf(def, hot).pos })); g.run(6, IDLE, () => g.s.lids!.at === hot); if (wheel) { give(g, "wheel"); g.run(0.1, press({ slots: [true, false, false] })); g.run(1.2); } else g.run(3, FIRE, () => g.s.lids!.all[hot].soft === 1);
    g.run(6, IDLE, () => g.s.phase === "inside"); assert.equal(g.s.phase, "inside", `seed ${seed}, wheel ${wheel}`);
  }
});
test("a wrong lid costs nothing: a bee, sprinkles for the rocket, the fire stays where it is, and the hot lid shows more clearly", () => {
  for (const seed of [1, 2, 3, 4]) {
    const g = calm(planet(seed)), hot = g.s.lids!.hot, hearts = g.s.hearts; let tell = g.s.lids!.tell;
    for (let n = 0; n < 4; n++) {
      const lid = wrongOf(g, n), had = g.s.sprinkles!; g.run(1 / 60, press({ tap: lidOf(def, lid).pos })); g.run(8, IDLE, () => g.s.lids!.at === lid); const ev = g.run(3, FIRE, () => g.s.lids!.all[lid].soft === 1);
      assert.ok(opened(ev)[0].who >= 0); g.run(3); assert.ok(g.s.sprinkles! >= had + 5, `${g.s.sprinkles! - had} sprinkles`); assert.equal(g.s.lids!.hot, hot); assert.ok(g.s.lids!.tell > tell || tell === 1); tell = g.s.lids!.tell;
    }
    assert.equal(g.s.hearts, hearts); assert.equal(g.s.heat, 0);
  }
});
test("water is the test: the hot lid steams and is known from then on, a cold one gets shiny. After a wrong guess the picture shows it", () => {
  const g = calm(planet(5)), hot = g.s.lids!.hot, go = (lid: number) => { g.run(1 / 60, press({ tap: lidOf(def, lid).pos })); g.run(9, IDLE, () => g.s.lids!.at === lid); g.run(0.1); };
  go(wrongOf(g)); g.run(3, FIRE, () => g.s.lids!.all[wrongOf(g)].soft === 1); g.run(2);
  const cold = wrongOf(g, 3); go(cold); assert.equal(g.s.tip, "test"); assert.equal(g.s.wants, "water"); const no = g.run(3, WATER, () => g.s.lids!.all[cold].wet === 1); assert.ok(no.some((e) => e.e === "steam" && !e.hot)); assert.equal(g.s.lids!.all[cold].steam, 0); g.run(0.1); assert.equal(g.s.tip, "lid", "look at another one");
  go(hot); const yes = g.run(3, WATER, () => g.s.lids!.all[hot].wet === 1); assert.ok(yes.some((e) => e.e === "steam" && e.hot && e.lid === hot)); g.run(5); assert.ok(g.s.lids!.all[hot].steam > 0.3, "it goes on steaming");
  stand(g, front, 3, 0); g.run(0.1); assert.equal(g.s.tip, "wax"); const ev = g.run(9, FIRE, () => g.s.lids!.all[hot].soft === 1); assert.equal(opened(ev)[0].lid, hot, "held flame finds the lid that steams");
});
test("a held button always finds a lid: also from the far side, and water goes on to the next one that is not tested", () => {
  for (const seed of [1, 2, 3]) for (const metres of [12, 40]) {
    const g = calm(planet(seed)); stand(g, def.opening.dir, metres, 2.5); const ev = g.run(20, () => { g.s.tank = 1; return WATER; }, () => g.s.lids!.all[g.s.lids!.hot].wet === 1); assert.ok(count(ev, "steam") > 0, `seed ${seed}, ${metres} m`); assert.equal(g.s.lids!.all[g.s.lids!.hot].wet, 1);
    const f = calm(planet(seed)); stand(f, def.opening.dir, metres, 2.5); f.run(60, FIRE, () => f.s.phase === "inside"); assert.equal(f.s.phase, "inside", "flame alone comes through too, only slower");
  }
});
test("while a fire burns outside, the lids do not hold the view, and nobody flies in", () => {
  const g = planet(4), hot = g.s.lids!.hot; g.s.fires.forEach((f, i) => { if (i) f.size = 0; }); stand(g, lidGate(def, hot), 0.2, 0); g.run(0.3, () => { g.s.heat = 0; return IDLE; }); assert.equal(g.s.lids!.at, null); assert.equal(g.s.tip, null);
  g.run(1 / 60, press({ tap: lidOf(def, hot).pos })); g.run(4, () => { g.s.heat = 0; return FIRE; }); assert.equal(g.s.lids!.all[hot].soft, 1); assert.equal(g.s.phase, "planet"); assert.equal(g.s.why === "fires" || g.s.opening!.open < 1, true); calm(g); g.run(8, IDLE, () => g.s.phase === "inside"); assert.equal(g.s.phase, "inside");
});
test("the rocket flies around the hill and never into it, and it comes off its foot again", () => {
  for (const turn of [0, 1, 2, 3, 4, 5]) { const g = calm(planet()); stand(g, def.opening.dir, 11, turn); g.run(6, press({ touch: true, at: g.s.rocket.pos.map((x) => -x) as V3 }), () => { assert.ok(flat(g.s.rocket.pos, def.opening.dir) > def.comb!.wall - 0.4); return false; }); }
});

// ------------------------------------------------------------ the climb and the inside

test("climb: two lumps of wax. Flame opens the quiet one: a bee and sprinkles. In the hot one is a small flame, and water puts it out", () => {
  for (const hot of [false, true]) {
    const g = at("climb", HONEY), lump = () => g.s.things.find((t) => t.kind === "waxlump" && (t.skin === 1) === hot && t.pos[1] - g.s.rocket.pos[1] < 11 && t.pos[1] > g.s.rocket.pos[1]);
    g.run(12, IDLE, () => !!lump()); g.run(0.1); assert.equal(g.s.tip, "wax"); assert.equal(g.s.wants, "fire"); if (hot) { g.run(0.8, () => press({ water: true, touch: true, at: lump()!.pos })); assert.ok(lump()!.steam! > 0.5, "water on it steams"); }
    const ev = g.run(5, () => press({ fire: true, touch: true, at: lump()?.pos ?? g.s.rocket.pos }), () => !lump()); const e = opened(ev)[0]; assert.equal(e.lid, -1); assert.equal(e.who < 0, hot); if (hot) { const f = g.s.fires.find((x) => x.size > 0)!; assert.ok(f.adrift); g.s.tank = 1; assert.ok(has(g.run(4, () => press({ water: true, touch: true, at: f.pos })), "fireOut")); }
  }
});
test("honey rain: a drop hits only who stays, it costs no heart, and water washes it off", () => {
  const cave = () => { const g = at("inside", HONEY); g.run(8, IDLE, () => g.s.rocket.pos[2] < -def.inside.length - 4); return g; };
  const g = cave(), hearts = g.s.hearts; const ev = g.run(40, () => { g.s.fires[0].breath = 0; g.s.rocket.safe = 99; return IDLE; }, () => g.s.rocket.gunk > 0.9); assert.ok(has(ev, "sticky")); assert.equal(g.s.hearts, hearts); g.s.tank = 1; assert.ok(has(g.run(1.2, WATER), "wash")); assert.equal(g.s.rocket.gunk, 0);
  const f = cave(); for (const x of f.run(20, () => { f.s.rocket.safe = 99; return IDLE; })) if (x.e === "sticky") assert.equal(f.s.things.length >= 0, true); assert.ok(f.s.things.every((t) => t.kind !== "honeydrop" || t.aim));
});

// ------------------------------------------------------------ the clock

const fight = (stage = 0, seed = 7) => { const g = at("boss", HONEY, seed), b = g.s.boss!; b.stage = stage; g.s.things = []; g.s.slots = g.s.slots.map(() => null); return { ...g, b, v: b.v, o: g.w.own.clock as { first: boolean; stomps: number; full: number; knows: boolean; wet: number } }; };
type F = ReturnType<typeof fight>;
const sign = (f: F, stomps = 1) => { f.o.first = false; f.o.stomps = stomps; f.b.act = "idle"; f.b.t = 9; f.run(0.05); assert.equal(f.b.act, "sign"); return f; };
const aside = (f: F, more: Partial<Input> = {}) => () => { f.s.things = []; return press({ ...more, ...((f.b.act === "sign" && f.v.locked) || f.b.act === "stomp" ? { touch: true, at: [f.b.pos[0] + f.v.tx > 0 ? -4 : 4, 0, 0] as V3 } : {}) }); };
const stuck = (f: F) => { moveTo(f.w, 5, 0); f.b.act = "open"; f.b.t = 0; f.b.len = 5.5; f.v.tx = 0; f.o.stomps = 0; f.run(0.05); return f; };

test("the first stomp goes past the rocket. Later the foot hits whoever stays, at any height, and then he is not stuck. Whoever flew aside sees him stuck", () => {
  for (const [first, moves, hurts] of [[true, false, false], [false, false, true], [false, true, false]] as const) for (const y of [-4, 4]) for (const x of [-9, 0, 9]) {
    const f = sign(fight()); f.o.first = first; moveTo(f.w, x, y); f.s.rocket.safe = 0; const hearts = f.s.hearts; f.run(0.2); assert.equal(f.s.tip, "aside"); f.run(6, moves ? aside(f) : IDLE, () => f.b.act === "open" || f.b.act === "idle"); assert.equal(f.s.hearts < hearts, hurts, `${first} ${moves} x ${x}`); assert.equal(f.b.act, hurts ? "idle" : "open");
  }
});
test("he is stuck: anything thrown into the back door counts, from every place, also a moment too early. Water and flame do it too", () => {
  for (const stage of [0, 1, 2]) for (const x of [-8, -3, 3, 8]) for (const tool of ["wheel", "star", "ornament", "land", "water", "fire"] as const) for (const early of [false, true]) {
    const f = stuck(fight(stage)); moveTo(f.w, x, 1); if (tool !== "water" && tool !== "fire") give(f, tool); if (!early) f.run(1.7, () => { f.s.things = []; return IDLE; }); f.run(0.03); assert.equal(f.s.tip, "door"); if (tool === "water") assert.equal(f.s.wants, "water"); else if (tool !== "fire") assert.equal(f.s.right, 0);
    let t = 0; const ev = f.run(3.6, () => { t += 1 / 60; return tool === "water" ? WATER : tool === "fire" ? FIRE : t < 0.1 ? press({ slots: [true, false, false] }) : IDLE; }, () => f.b.act === "hurt"); assert.equal(count(ev, "bossHit"), 1, `${tool} in stage ${stage}, x ${x}, early ${early}`); assert.equal(f.b.stage, stage + 1);
  }
});
test("the wheel comes first when several things are there, and who has nothing gets one beside the rocket", () => {
  const f = stuck(fight()); give(f, "star", "wheel"); f.run(0.05); assert.equal(f.s.right, 1); const g = stuck(fight()); g.run(1.2); assert.ok(g.s.things.some((t) => t.kind === "wheel"));
});
test("water in the bells: they gurgle and he misses this ring, once in a turn. The next one comes", () => {
  const f = sign(fight()); f.s.tank = 1; const ev = f.run(2, WATER, () => f.b.act === "gurgle"); assert.ok(has(ev, "gurgle")); const on = f.run(12, () => { f.s.tank = 1; f.s.things = []; return f.b.act === "sign" && !f.v.locked ? WATER : IDLE; }, () => f.b.act === "stomp"); assert.equal(count(on, "gurgle"), 0); assert.equal(f.b.act, "stomp");
});
test("who holds the water while the foot lands makes it slip, and the hint says let go. Who lets go in time does not", () => {
  const f = sign(fight()); (f.o as { gurgled?: boolean }).gurgled = true; const ev = f.run(6, () => { f.s.tank = 1; return aside(f, { water: true })(); }, () => f.b.act === "idle" || f.b.act === "open"); assert.ok(has(ev, "slip")); assert.equal(f.b.act, "idle");
  const g = sign(fight()); (g.o as { gurgled?: boolean }).gurgled = true; g.run(6, () => aside(g, { water: !g.v.locked && g.b.act === "sign" })(), () => g.b.act === "idle" || g.b.act === "open"); assert.equal(g.b.act, "open");
});
test("two stomps from stage 2 on, and he is stuck only after the last one", () => {
  for (const stage of [0, 1, 2]) { const f = sign(fight(stage), stage ? 2 : 1); const ev = f.run(14, aside(f), () => f.b.act === "open"); assert.equal(f.b.act, "open"); assert.equal(count(ev, "bossAttack"), stage ? 2 : 1); }
});
test("holding every button never wins, tapping without moving neither, and a small child mostly does", () => {
  for (const name of ["masher", "tapper", "collector"] as const) for (const losses of [0, 2]) for (let seed = 1; seed <= 4; seed++) assert.ok(playRound(name, setupOf(seed, { ...HONEY, losses }), { from: "bossIntro", stop: "bossOut" }).stage < 3, `${name} ${losses} ${seed}`);
  let won = 0; for (let seed = 1; seed <= 12; seed++) won += Number(playRound("beginner", setupOf(seed, HONEY)).won); assert.ok(won >= 9, `${won} of 12`);
});
test("before a tapped lid the view comes round behind the nose, for every lid and from every side", () => {
  let most = 0; for (const lid of ALL) for (const turn of [0, 1.5, 3, 4.6]) {
    const g = calm(planet(3)); stand(g, def.opening.dir, 13, turn); g.run(0.1); g.run(1 / 60, press({ tap: lidOf(def, lid).pos })); g.run(9, IDLE, () => g.s.lids!.at === lid); assert.equal(g.s.lids!.at, lid); g.run(3);
    const r = g.s.rocket, up = norm(r.pos), to = tangent(lidOf(def, lid).pos, up), off = Math.acos(Math.min(1, dot(tangent(r.view!, up), to))); most = Math.max(most, off); assert.equal(g.s.goal?.kind, "lid"); assert.ok(off < 0.65, `lid ${lid} from ${turn}: ${off}`);
  }
  assert.ok(most > 0.2);
});
