// The orange planet: fire that jumps along the washing lines, the one window that flickers, the stairwell, the hungry shell on the climb, and the teeth.
import assert from "node:assert/strict";
import { test } from "node:test";
import type { Ev, Found, Input, V3 } from "../src/contract.ts";
import { HOVER } from "../src/contract.ts";
import { chimneyOf, flat, flyHeight, groundHeight, windowGate, windowOf } from "../src/sim/ground.ts";
import { cross, dist, mix, norm, rotate, scale, tangent } from "../src/sim/math.ts";
import type { Orbit } from "../src/sim/phases/orbit.ts";
import { playRound, setupOf } from "../src/sim/players/run.ts";
import { IDLE, WATER, FIRE, at, count, has, moveTo, press } from "./help/sim.ts";

const ORANGE = { place: "orange" } as const;
type G = ReturnType<typeof at>;
const planet = (seed = 7, more = {}) => { const g = at("arrive", { ...ORANGE, ...more }, seed); g.run(5, IDLE, () => g.s.phase === "planet"); return g; };
const orbit = (g: G) => (g.w.own.globe as { orbit: Orbit }).orbit;
function stand(g: G, to: V3, metres: number, turn: number, nose = 0) {
  const o = orbit(g), up = norm(to), way = rotate(tangent([0.31, 0.95, 0.05], up), up, turn);
  o.dir = norm(rotate(up, norm(cross(up, way)), metres / 16)); o.f.vel = [0, 0, 0]; o.f.nose = o.f.view = rotate(tangent(up, o.dir), o.dir, nose); g.s.rocket.safe = 99;
}
const calm = (g: G) => { for (const f of g.s.fires) f.size = 0; g.run(0.05); return g; };
const cool = (g: G) => () => { g.s.heat = 0; return IDLE; };
const give = (g: G, ...kinds: Found[]) => { g.s.slots = g.s.slots.map((_, i) => (kinds[i] ? { kind: kinds[i], left: 3 } : null)); };
const tap = (slot: number, t: number) => press({ slots: [0, 1, 2].map((i) => i === slot && Math.floor(t * 3) % 2 === 0) as Input["slots"] });
const def = planet().w.rules.def;

// ------------------------------------------------------------ roofs and washing lines

test("a fire burns in a chimney. The line smokes for some seconds, and then the fire jumps to the next roof, and stops at the last one", () => {
  const g = planet(), l = () => g.s.lines!, f = g.s.fires[0]; assert.equal(l().length, 5); assert.equal(f.roof, 2); assert.ok(dist(f.pos, chimneyOf(def, 2)) < 0.01);
  let smoke = 0, t = 0; const ev = g.run(60, () => { t += 1 / 60; if (l()[0].smoke > 0 && !smoke) smoke = t; return cool(g)(); }, () => f.roof === 1); assert.ok(smoke > 5); assert.ok(t - smoke > 7, `${t - smoke} s of smoke`); assert.ok(has(ev, "lineSmoke") && has(ev, "lineJump")); assert.ok(dist(f.pos, chimneyOf(def, 1)) < 0.01); assert.ok(l()[0].burnt);
  g.run(80, () => { g.s.housesLost = []; return cool(g)(); }); assert.equal(f.roof, 0); assert.equal(g.s.fires.length, 3, "it moves on, it does not grow in number");
});
test("water on the fire holds it, and water on a line that smokes stops the line", () => {
  for (const line of [0, 1, 2, 3, 4]) for (const turn of [0, 1.5, 3, 4.5]) {
    const g = planet(), l = g.s.lines![line], middle = mix(chimneyOf(def, l.from), chimneyOf(def, l.to), 0.5); g.s.lines = g.s.lines!.map((x, i) => (i === line ? { ...x, smoke: 0.2 } : x)); g.s.fires.forEach((f) => { if (f.source !== l.fire) f.size = 0; });
    const fire = g.s.fires[l.fire]; fire.roof = l.from; stand(g, middle, 5, turn); g.run(1, press({ water: true, at: undefined, tap: middle })); const wet = g.s.lines![line].wet, held = g.s.lines![line].smoke < 0.2 + 1 / 4;
    assert.ok(wet || held || fire.size < 4, `line ${line}, side ${turn}`);
  }
});
test("water that starts 5.5 s after the first smoke still stops the first line. A later line gives 5 s, and after two lost lines half as much again", () => {
  for (const turn of [0, 1.5, 3, 4.5]) {
    const g = planet(), l = () => g.s.lines![0], middle = mix(chimneyOf(def, l().from), chimneyOf(def, l().to), 0.5); g.run(30, cool(g), () => l().smoke > 0); g.run(5.4, cool(g)); assert.ok(l().smoke < 1); stand(g, middle, 9, turn);
    const ev = [...g.run(1 / 60, press({ water: true, tap: middle })), ...g.run(4, () => { g.s.heat = 0; g.s.tank = 1; return WATER; })]; assert.ok(!ev.some((e) => e.e === "lineJump" && e.line === 0) && !l().burnt, `side ${turn}`);
  }
  for (const [lost, least, most] of [[0, 4.9, 5.2], [1, 7.4, 7.7], [2, 11.1, 11.4]]) {
    const g = planet(), f = g.s.fires[0]; g.run(60, () => { g.s.housesLost = []; return cool(g)(); }, () => f.roof === 1); g.s.fires.forEach((x, i) => { if (i) x.size = 0; });
    g.w.own.lines = { missed: 0, steps: lost }; let t = 0; g.run(60, () => { g.s.housesLost = []; if (g.s.lines![1].smoke > 0) t += 1 / 60; return cool(g)(); }, () => g.s.lines![1].burnt); assert.ok(t > least && t < most, `${t} s`);
  }
});
test("held water puts out a roof fire from every side", () => {
  for (const n of [0, 1, 2]) for (const turn of [0, 1.2, 2.4, 3.6, 4.8]) for (const metres of [5, 12]) {
    const g = planet(); g.s.fires.forEach((f, i) => { if (i !== n) f.size = 0; else f.size = 2; }); stand(g, g.s.fires[n].pos, metres, turn); const ev = g.run(12, () => { g.s.tank = 1; g.s.heat = 0; return WATER; }, () => g.s.fires[n].size === 0); assert.ok(has(ev, "fireOut"), `fire ${n}, ${metres} m, side ${turn}`);
  }
});

// ------------------------------------------------------------ the window

test("the last fire waits behind one of the town's windows, and the seed picks it", () => {
  const all = new Set<number>(); for (let seed = 1; seed <= 30; seed++) { const g = planet(seed), q = g.s.search!; all.add(q.house); assert.ok(def.opening.houses!.includes(q.house)); assert.ok(dist(g.s.opening!.pos, windowOf(def, q.house).pos) < 0.01); } assert.ok(all.size >= 6, `${all.size}`);
  const g = calm(planet()); stand(g, def.party!.dir, 0.1, 0); g.run(0.1); assert.equal(g.s.tip, "window");
});
test("a tap on a house, or a finger on it, brings the rocket before its window. The fire is there: it flies in", () => {
  for (const seed of [1, 2, 3, 4, 5, 6]) for (const how of ["window", "roof", "finger"] as const) for (const turn of [0, 2, 4]) {
    const g = calm(planet(seed)), house = g.s.search!.house, to = how === "window" ? windowOf(def, house).pos : scale(def.houses[house].dir, 18); stand(g, def.houses[house].dir, 8, turn); g.run(0.1);
    const ev = [...g.run(1 / 60, how === "finger" ? press({ touch: true, at: to }) : press({ tap: to })), ...g.run(9, how === "finger" ? press({ touch: true, at: to }) : IDLE, () => g.s.phase === "inside")];
    assert.ok(ev.some((e) => e.e === "who" && e.house === house && e.who === -1), `seed ${seed}, ${how}, side ${turn}`); assert.equal(g.s.phase, "inside", `seed ${seed}, ${how}, side ${turn}`);
  }
});
test("a wrong window: somebody looks out, it costs no heart, the fire moves on twice at most, and an open window stays open", () => {
  for (const seed of [1, 2, 3, 4]) {
    const g = calm(planet(seed)); let wanders = 0; const hearts = g.s.hearts, seen: number[] = [];
    for (let k = 0; k < 4; k++) {
      const q = g.s.search!, wrong = def.opening.houses!.find((i) => i !== q.house && q.windows[i].open === 0)!; seen.push(wrong); stand(g, def.houses[wrong].dir, 6, 3);
      const ev = [...g.run(1 / 60, press({ tap: windowOf(def, wrong).pos })), ...g.run(6)]; const who = ev.find((e): e is Extract<Ev, { e: "who" }> => e.e === "who")!; assert.equal(who.house, wrong); assert.ok(who.who >= 0); wanders += count(ev, "wander"); assert.equal(g.s.phase, "planet");
      for (const i of seen) assert.equal(g.s.search!.windows[i].open, 1); assert.ok(!seen.includes(g.s.search!.house), "never behind a window that is open");
    }
    assert.equal(wanders, 2); assert.equal(g.s.hearts, hearts); assert.equal(g.s.housesLost.length, 0);
  }
});
test("a wrong window: the rocket stays and looks until the fire moves on. The right one has no resident", () => {
  for (const how of ["tap", "finger"] as const) {
    const g = calm(planet(3)), q = g.s.search!, wrong = def.opening.houses!.find((i) => i !== q.house)!, to = windowOf(def, wrong).pos, held = how === "finger" ? press({ touch: true, at: to }) : IDLE; stand(g, def.houses[wrong].dir, 6, 3);
    g.run(1 / 60, how === "tap" ? press({ tap: to }) : held); g.run(9, held, () => g.s.search!.windows[wrong].open > 0); let t = 0;
    const ev = g.run(3, () => { t += 1 / 60; assert.ok(g.s.search!.at === wrong || t > 1, `at ${t} s`); assert.equal(g.s.search!.at === null ? g.s.tip : null, g.s.search!.at === null ? "window" : null); assert.ok(flat(norm(g.s.rocket.pos), windowGate(def, wrong)) < 2); return held; }, () => g.s.search!.at === null);
    assert.ok(has(ev, "wander"), how); assert.ok(t > 0.95 && t < 1.25, `${t} s`); assert.equal(g.s.search!.windows[wrong].who, q.windows[wrong].who);
  }
  const g = calm(planet(3)), house = g.s.search!.house; stand(g, def.houses[house].dir, 6, 3); g.run(1 / 60, press({ tap: windowOf(def, house).pos })); g.run(9, IDLE, () => g.s.search!.windows[house].open > 0); assert.equal(g.s.search!.windows[house].who, -1);
});
test("while somebody looks out, a tap on another house counts at once", () => {
  const g = calm(planet(3)), all = def.opening.houses!.filter((i) => i !== g.s.search!.house); stand(g, def.houses[all[0]].dir, 6, 3); g.run(1 / 60, press({ tap: windowOf(def, all[0]).pos })); g.run(9, IDLE, () => g.s.search!.windows[all[0]].open > 0); g.run(0.2);
  g.run(1 / 60, press({ tap: windowOf(def, all[1]).pos })); g.run(1 / 60); assert.equal(g.s.goal?.id, all[1]); assert.equal(g.s.search!.at, null); g.run(6); assert.equal(g.s.search!.windows[all[1]].open, 1);
});
test("a tap on the sign flies to the town and opens nothing, and the view turns to the houses. Later the sign means the window that it shows", () => {
  for (const from of [def.party!.dir, norm([0.2, 0.3, -0.95]), norm([0.95, 0.2, 0.1])]) for (const nose of [0, 2, 4]) for (const own of [false, true]) {
    const g = calm(planet(5)), q = g.s.search!, house = own ? q.house : def.opening.houses!.find((i) => i !== q.house)!; stand(g, from, 0.1, 0, nose); g.run(4); if (g.s.search!.windows.some((w) => w.open > 0)) continue;
    const ev = [...g.run(1 / 60, press({ tap: windowOf(def, house).pos, sign: true })), ...g.run(9)]; assert.ok(!has(ev, "who")); assert.equal(g.s.goal, null); assert.ok(flat(norm(g.s.rocket.pos), def.party!.dir) < 1.5);
    const to = tangent(def.opening.dir, norm(g.s.rocket.pos)), v = g.s.rocket.view!; assert.ok(v[0] * to[0] + v[1] * to[1] + v[2] * to[2] > 0.9, `${from}, ${nose}`);
    const more = [...g.run(1 / 60, press({ tap: windowOf(def, q.house).pos, sign: true })), ...g.run(9, IDLE, () => g.s.phase === "inside")]; assert.ok(more.some((e) => e.e === "who" && e.who === -1));
  }
});
test("no window opens while a fire burns outside: a tap on a house is only a place", () => {
  const g = planet(), house = g.s.search!.house; g.s.fires.forEach((f, i) => { if (i < 2) f.size = 0; }); stand(g, def.houses[house].dir, 7, 3); const ev = [...g.run(1 / 60, press({ tap: windowOf(def, house).pos })), ...g.run(4, cool(g))]; assert.ok(!has(ev, "who")); assert.ok(g.s.goal?.kind !== "house"); assert.equal(g.s.tip, null);
});
test("the rocket flies over the roofs everywhere, and lower only over water, over the market and before a window", () => {
  const high = def.homes!.high; for (const h of def.houses) assert.ok(flyHeight(def, h.dir) - groundHeight(def, h.dir) > high * 0.95); const back = norm([0.3, -0.9, -0.2]); assert.ok(Math.abs(flyHeight(def, back) - groundHeight(def, back) - high) < 0.01);
  assert.ok(Math.abs(flyHeight(def, def.party!.dir) - groundHeight(def, def.party!.dir)) < 0.01); for (const l of def.lakes) assert.ok(flyHeight(def, l.dir) - groundHeight(def, l.dir) < 0.01);
  const g = calm(planet()), i = g.s.search!.house, up = Math.hypot(...g.s.rocket.pos); void up; stand(g, windowGate(def, i), 0.2, 3); g.run(0.6); const p = Math.hypot(...g.s.rocket.pos), roof = 16 + flyHeight(def, windowGate(def, i)); assert.ok(p < roof + HOVER - 1, `${p - roof}`); assert.ok(flat(norm(g.s.rocket.pos), windowGate(def, i)) < 1);
});

// ------------------------------------------------------------ inside

test("the stairwell carries the rocket up by itself into the attic, from every side", () => {
  for (const side of [-1, 0, 1]) { const g = calm(planet()); g.run(1 / 60, press({ tap: windowOf(def, g.s.search!.house).pos })); g.run(12, IDLE, () => g.s.phase === "inside"); assert.equal(g.s.phase, "inside"); const y = g.s.rocket.pos[1]; let most = 0; g.run(12, () => { most = Math.max(most, g.s.rocket.pos[1]); return side ? press({ touch: true, at: [side * 6, g.s.rocket.pos[1] + 4, g.s.rocket.pos[2]] }) : IDLE; }); assert.ok(most - y > 15, `${most - y}`); assert.ok(has(g.run(4, WATER), "fireSmaller"), "held water finds the fire"); assert.equal(g.s.hearts, g.s.maxHearts); }
});

// ------------------------------------------------------------ the climb

test("climb: a piece of a street jams the hungry shell. It hurts nobody, and nothing points at a piece that cannot be taken", () => {
  for (const losses of [0, 1]) {
    const g = at("climb", { ...ORANGE, losses }); let shut = 0; const shell = () => g.s.things.find((t) => t.kind === "snapper");
    let near = 0;
    const ev = g.run(25, () => { const t = shell(); if (t && t.pos[1] - g.s.rocket.pos[1] < 11) { near++; for (const q of g.s.things) assert.ok(q.kind !== "land" || q.skin === 1 || q.pos[1] < g.s.rocket.pos[1] || q.pos[1] - t.pos[1] > 3, "no land that nobody can take"); } if (t) shut = Math.max(shut, t.alert); return t && t.pos[1] - g.s.rocket.pos[1] < 14 ? press({ touch: true, at: [t.pos[0], g.s.rocket.pos[1], t.pos[2]] }) : press({ touch: true, at: [0, g.s.rocket.pos[1], 0] }); });
    assert.equal(count(ev, "jam"), 1); assert.ok(near > 200); assert.ok(shut > 0); assert.ok(!ev.some((e) => e.e === "hurt" && e.by !== "monster")); assert.ok(g.s.slots.some((q) => q?.kind === "land"));
  }
});

// ------------------------------------------------------------ the teeth

const fight = (stage = 0, seed = 7) => { const g = at("boss", ORANGE, seed), b = g.s.boss!; b.stage = stage; b.v.bad = [3, 16, 5][stage]; g.s.things = []; g.s.slots = g.s.slots.map(() => null); return { ...g, b, v: b.v, o: g.w.own.teeth as { first: boolean; full: number; knows: boolean } }; };
type F = ReturnType<typeof fight>;
const sign = (f: F) => { f.o.first = false; f.b.act = "idle"; f.b.t = 9; f.run(0.05); assert.equal(f.b.act, "sign"); return f; };
/** Flies aside when the mark stands still. */
const aside = (f: F) => () => { f.s.things = f.s.things.filter((t) => t.pos[2] !== 0); return (f.b.act === "sign" && f.v.locked) || f.b.act === "bite" ? press({ touch: true, at: [f.b.pos[0] + f.v.tx > 0 ? -5 : 5, 0, 0] }) : IDLE; };
const once = (slot = 0) => { let t = 0; return () => { t += 1 / 60; return t < 0.1 ? press({ slots: [slot === 0, slot === 1, slot === 2] }) : IDLE; }; };

test("the first bite goes past the rocket. The next one hurts whoever stays, and then it chews. Whoever flew aside sees it hang open", () => {
  for (const [first, moves, hurts] of [[true, false, false], [false, false, true], [false, true, false]] as const) {
    const f = sign(fight()); f.o.first = first; f.s.rocket.safe = 0; const hearts = f.s.hearts; const ev = f.run(9, moves ? aside(f) : IDLE, () => f.b.act === "gape" || f.b.act === "chew"); assert.equal(f.s.hearts < hearts, hurts, `${first} ${moves}`); assert.equal(f.b.act, hurts ? "chew" : "gape"); assert.equal(has(ev, "bossOpen"), !hurts);
  }
});
test("land in the open mouth jams it, from every place. Then anything pops the grey tooth: a shot, land, or water", () => {
  for (const stage of [0, 1, 2]) for (const x of [-6, 0, 6]) for (const with_ of ["star", "wheel", "ornament", "land", "water"] as const) {
    const f = fight(stage); give(f, "land", ...(with_ === "water" ? [] : [with_ as Found])); f.b.act = "gape"; f.b.t = 0; f.b.len = 3; f.o.knows = false; moveTo(f.w, x, 1); f.run(0.05); assert.equal(f.s.tip, "jam"); assert.equal(f.s.right, 0);
    const ev = f.run(3, once(), () => f.b.act === "jam"); assert.ok(has(ev, "jam"), `stage ${stage}, x ${x}`); f.run(0.1); assert.equal(f.s.tip, "tooth"); assert.equal(f.s.open, true); if (with_ === "water") f.s.slots = f.s.slots.map(() => null);
    f.run(0.05); if (with_ === "water") assert.equal(f.s.wants, "water"); else assert.ok(f.s.right >= 0);
    const out = f.run(3, with_ === "water" ? WATER : once(1), () => f.b.act === "hurt"); assert.ok(has(out, "bossHit"), `${with_} in stage ${stage}`); assert.equal(f.b.stage, stage + 1); assert.equal(f.v.gone, stage + 1);
  }
});
test("the grey tooth: another thing than land is named first, so that the land stays for the next mouth", () => {
  for (const [slots, right] of [[["land", "star"], 1], [["star", "land"], 0], [["wheel", "ornament"], 0], [["land"], 0]] as [Found[], number][]) { const f = fight(1); give(f, "land"); f.b.act = "gape"; f.b.t = 0; f.b.len = 3; moveTo(f.w, 0, 1); f.run(3, once(), () => f.b.act === "jam"); give(f, ...slots); f.run(0.05); assert.equal(f.s.tip, "tooth"); assert.equal(f.s.right, right, slots.join()); }
});
test("land during the sign jams it too in the first two stages. In the last one it bites through, and that costs only the land", () => {
  for (const stage of [0, 1, 2]) { const f = sign(fight(stage)); give(f, "land"); f.run(0.6); const hearts = f.s.hearts; f.s.rocket.safe = 0; let t = 0; const ev = f.run(8, () => { t += 1 / 60; return t < 0.1 ? press({ slots: [true, false, false] }) : aside(f)(); }, () => f.b.act === "jam" || f.b.act === "gape"); assert.equal(has(ev, "jam"), stage < 2); assert.equal(f.b.act, stage < 2 ? "jam" : "gape"); assert.equal(f.s.hearts, hearts); }
});
test("water in the open mouth makes it slippery: whoever holds everything never jams it, also with an empty tank", () => {
  for (const tank of [1, 0]) for (const stage of [0, 1, 2]) { const f = sign(fight(stage)); f.s.setup.losses = 2; let t = 0; const ev = f.run(25, () => { t += 1 / 60; f.s.hearts = 5; if (!tank) f.s.tank = 0; give(f, "land", "star"); const on = Math.floor(t * 3) % 2 === 0; return press({ water: true, fire: true, slots: [on, on, on] }); }); assert.ok(!has(ev, "jam"), `stage ${stage}, tank ${tank}`); assert.ok(!has(ev, "bossHit")); assert.ok(has(ev, "bossOpen")); }
});
test("a full mouth is lazy: after two bites that landed the next one goes past", () => {
  const f = fight(0); f.o.first = false; const acts: string[] = []; f.run(40, () => { f.s.hearts = 5; f.s.rocket.safe = 0; if (acts.at(-1) !== f.b.act) acts.push(f.b.act); return IDLE; }, () => f.b.act === "gape"); assert.equal(acts.filter((x) => x === "chew").length, 2); assert.equal(f.b.act, "gape");
});
test("wrong things are only funny, and a wheel is chewing gum", () => {
  for (const kind of ["wheel", "star", "ornament", "land"] as const) { const f = fight(); give(f, kind); f.b.act = "idle"; f.b.t = 0; f.b.len = 9; const hearts = f.s.hearts; let t = 0; const ev = f.run(2, () => tap(0, t += 1 / 60)); assert.ok(has(ev, "bossWrong"), kind); assert.equal(f.b.stage, 0); assert.equal(f.s.hearts, hearts); assert.equal(f.b.act, kind === "wheel" ? "chew" : "idle"); }
  const f = fight(); f.b.act = "idle"; f.b.t = 0; f.b.len = 9; f.run(1, FIRE); assert.equal(f.v.react, 3); assert.equal(f.b.stage, 0);
});
test("whoever has no land gets some within seconds", () => {
  for (const seed of [1, 2, 3, 4, 5]) { const f = fight(1, seed); let t = 0; f.run(20, () => { t += 1 / 60; f.s.hearts = 5; return IDLE; }, () => f.s.things.some((x) => x.kind === "land" && Math.abs(x.pos[0]) < 8)); assert.ok(t < 14, `seed ${seed}: ${t}`); }
});
test("orange: mashing loses, small children win more than two of three, planners win", () => {
  const wins = (name: Parameters<typeof playRound>[0], n: number, opts = {}) => { let k = 0; for (let i = 0; i < n; i++) k += Number(playRound(name, setupOf(i * 17 + 3, ORANGE), opts).won); return k / n; };
  for (const lazy of ["none", "masher", "tapper"] as const) assert.equal(wins(lazy, 4), 0, lazy); assert.equal(wins("masher", 6, { from: "bossIntro" }), 0, "also in the fight alone");
  for (const name of ["beginner", "sloppy"] as const) { const some = wins(name, 30); assert.ok(some >= 0.7, `${name} ${some}`); } assert.ok(wins("planner", 10) >= 0.9);
});
