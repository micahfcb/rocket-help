// The pink tree: pictures in balls of glass, the five balls at the top, the ball that turns, the balls of the climb, the knitted glove, and the last party.
import assert from "node:assert/strict";
import { test } from "node:test";
import type { Ev, Found, V3 } from "../src/contract.ts";
import { GLOBE_R } from "../src/contract.ts";
import { HALF, onPlace } from "../src/sim/bosses/glove.ts";
import { flat } from "../src/sim/ground.ts";
import { lidGate, lidOf } from "../src/sim/lids.ts";
import { cross, dist, norm, rotate, tangent } from "../src/sim/math.ts";
import { shownBy } from "../src/sim/mirrors.ts";
import { beaten } from "../src/sim/phases/boss.ts";
import type { Orbit } from "../src/sim/phases/orbit.ts";
import { PRESENT_TIME } from "../src/sim/tuning.ts";
import { FIRE, IDLE, SLOT, WATER, at, count, has, moveTo, press } from "./help/sim.ts";

const TREE = { place: "tree" } as const;
type G = ReturnType<typeof at>;
const STEP_ONE = 1 / 60;
const planet = (seed = 7, more = {}) => { const g = at("arrive", { ...TREE, ...more }, seed); g.run(5, IDLE, () => g.s.phase === "planet"); return g; };
const orbit = (g: G) => (g.w.own.globe as { orbit: Orbit }).orbit;
function stand(g: G, to: V3, metres: number, turn: number) {
  const o = orbit(g), up = norm(to), way = rotate(tangent([0.31, 0.95, 0.05], up), up, turn);
  o.dir = norm(rotate(up, norm(cross(up, way)), metres / GLOBE_R)); o.f.vel = [0, 0, 0]; o.f.nose = o.f.view = tangent(up, o.dir); g.s.rocket.safe = 99;
}
const calm = (g: G) => { for (const f of g.s.fires) f.size = 0; g.run(0.05); return g; };
const give = (g: G, ...kinds: Found[]) => { g.s.slots = g.s.slots.map((_, i) => (kinds[i] ? { kind: kinds[i], left: 3 } : null)); };
const def = planet().w.rules.def, ALL = def.comb!.lids.map((_, i) => i), top = def.opening.dir;
const hall = (seed = 7) => at("inside", TREE, seed);
const fight = (stage = 0, seed = 7) => { const g = at("boss", TREE, seed); if (stage) { g.s.boss!.stage = stage; g.run(0.1); } return g; };
const until = (g: G, act: string, input: Parameters<G["run"]>[1] = IDLE, seconds = 20) => { const ev = g.run(seconds, input, () => g.s.boss?.act === act); assert.equal(g.s.boss?.act, act); return ev; };

// ------------------------------------------------------------ the place

test("the place has room: the top is free, and nobody stands in a fire, in a lake or in a mirror", () => {
  const all = [["house", def.houses, 3.2], ["child", def.kids, 1.8], ["tree", def.trees, 1.6]] as const;
  for (const [what, list, room] of all) for (const x of list) {
    assert.ok(flat(x.dir, top) > 8, `${what} at the top`);
    for (const f of def.fires) assert.ok(flat(x.dir, f.dir) > room, `${what} in a fire`);
    for (const m of def.mirrors!) assert.ok(flat(x.dir, m.dir) > room, `${what} in a mirror, ${flat(x.dir, m.dir)}`);
    for (const l of def.lakes) assert.ok(flat(x.dir, l.dir) > l.angle * GLOBE_R + 0.25, `${what} in a lake`);
  }
  for (const m of def.mirrors!) assert.ok(flat(m.dir, def.fires[m.fire].dir) > 4 && flat(m.dir, def.fires[m.fire].dir) < 8);
  assert.equal(def.friends!.length, 11); assert.equal(def.comb!.lids.length, 5); for (const i of ALL) assert.ok(flat(lidGate(def, i), top) > def.comb!.wall);
});

// ------------------------------------------------------------ mirrors

test("never more than three flames near each other, pictures too: also after the leap", () => {
  const g = planet(); g.run(60, () => { g.s.hearts = 5; return IDLE; });
  const spots = [...g.s.fires.filter((f) => f.size > 0).map((f) => f.pos), ...g.s.mirrors!.filter((m) => m.on > 0).map((m) => m.pos)];
  for (const p of spots) assert.ok(spots.filter((q) => dist(p, q) < 14).length <= 4 && spots.filter((q) => dist(p, q) < 9).length <= 3);
});
test("water on a picture washes it away, and it comes back after a while. It costs no heart", () => {
  const g = planet(), m = () => g.s.mirrors![0]; stand(g, def.mirrors![0].dir, 6, 0);
  const ev = g.run(2, () => press({ water: true, at: m().pos }), () => m().rest > 0); assert.ok(has(ev, "mirrorWet")); g.run(1.2); assert.ok(m().on < 0.05);
  const back = g.run(14, IDLE, () => m().rest === 0); assert.ok(has(back, "mirrorBack")); g.run(1); assert.ok(m().on > 0.9); assert.ok(!has([...ev, ...back], "hurt"));
});
test("a tap on a picture flies there, a finger on the real fire is always the real fire", () => {
  const g = planet(), m = g.s.mirrors![0]; g.run(STEP_ONE, press({ tap: m.pos })); assert.equal(g.s.goal?.kind, "mirror"); g.run(4); assert.ok(dist(g.s.rocket.pos, m.pos) < 8.5);
  assert.ok(has(g.run(3, WATER, () => g.s.mirrors![0].rest > 0), "mirrorWet"));
  for (const turn of [0, 1.6, 3.1, 4.7]) { const h = planet(), f = h.s.fires[0]; stand(h, f.pos, 5, turn); const ev = h.run(5, () => press({ water: true, at: f.pos }), () => f.size === 0); assert.equal(f.size, 0, `side ${turn}`); assert.ok(!has(ev, "mirrorWet")); }
});
test("a held button alone puts out every fire that has a picture, from every side", () => {
  for (const n of [0, 2]) for (const turn of [0, 1.6, 3.1, 4.7]) { const g = planet(), f = g.s.fires[n]; stand(g, f.pos, 6, turn); g.s.fires.forEach((x, i) => { if (i !== n) x.size = 0; }); g.run(14, () => { g.s.tank = 1; return WATER; }, () => f.size === 0); assert.equal(f.size, 0, `fire ${n}, side ${turn}`); }
});
test("the fire is out: its picture is gone too, and the tip with it", () => {
  const g = planet(); g.s.fires[0].size = 0; g.run(1.5); assert.equal(shownBy(g.w, 0), undefined); assert.ok(g.s.mirrors![0].on < 0.05 && g.s.mirrors![1].on > 0.9);
  const h = planet(); stand(h, def.mirrors![0].dir, 6, 0); h.run(0.2); assert.equal(h.s.tip, "mirror");
});

// ------------------------------------------------------------ the five balls

test("one of five is real, never the one in the middle. Nothing opens while something burns outside", () => {
  const seen = new Set<number>(); for (let seed = 1; seed <= 40; seed++) seen.add(calm(planet(seed)).s.lids!.hot); assert.deepEqual([...seen].sort(), [0, 1, 3, 4]);
  const g = planet(); assert.equal(g.s.lids!.signs, 0); g.run(1); assert.equal(g.s.lids!.signs, 0); stand(g, lidGate(def, g.s.lids!.hot), 0.2, 0); give(g, "star"); g.run(2, press({ slots: [true, false, false], at: lidOf(def, g.s.lids!.hot).pos })); assert.equal(g.s.phase, "planet"); assert.ok(g.s.opening!.open < 1);
});
test("the smoke of the real one is there at once, near the top the second sign comes after 5 s, the third after 10 s. A wrong guess brings the next one", () => {
  const g = calm(planet()); assert.equal(g.s.lids!.signs, 1); stand(g, def.opening.gate!, 0, 0); g.run(5.2); assert.equal(g.s.lids!.signs, 2); g.run(5); assert.equal(g.s.lids!.signs, 3);
  const h = calm(planet()), wrong = ALL.find((i) => i !== h.s.lids!.hot)!; stand(h, lidGate(def, wrong), 0.2, 0); const ev = h.run(3, press({ fire: true, at: lidOf(def, wrong).pos }), () => h.s.lids!.signs! > 1); assert.ok(h.s.lids!.signs! > 1); assert.ok(!has(ev, "hurt"));
});
test("the seconds of the signs do not run while the rocket is far from the top. Once they run, they go on when it leaves again", () => {
  const g = calm(planet()), far = (metres: number) => stand(g, top, metres, 0), away = () => flat(norm(g.s.rocket.pos), top);
  far(36); for (let i = 0; i < 12; i++) { g.run(1); assert.ok(away() > 14, `${away()} m`); assert.equal(g.s.lids!.signs, 1); }
  stand(g, def.opening.gate!, 0, 0); g.run(1); assert.ok(away() < 14); assert.equal(g.s.lids!.signs, 1);
  far(36); g.run(4.2); assert.ok(away() > 14); assert.equal(g.s.lids!.signs, 2); g.run(5); assert.equal(g.s.lids!.signs, 3);
});
test("a star cuts the string of the real ball at once, and flame opens it too: then the way in is there", () => {
  for (const by of ["star", "flame"] as const) {
    const g = calm(planet()), p = lidOf(def, g.s.lids!.hot).pos; stand(g, lidGate(def, g.s.lids!.hot), 0.2, 0); give(g, "star");
    g.run(3, () => press(by === "star" ? { slots: [true, false, false], at: p } : { fire: true, at: p }), () => g.s.lids!.all[g.s.lids!.hot].soft === 1); g.run(6, IDLE, () => g.s.phase === "inside"); assert.equal(g.s.phase, "inside", by);
  }
});

// ------------------------------------------------------------ inside the ball

test("inside: one real and two pictures on three places, the ball turns once at half size, and then all are on places again", () => {
  const seen = new Set<number>();
  for (let seed = 1; seed <= 12; seed++) {
    const g = hall(seed), places = def.inside.hall!.places, near = (p: V3) => places.findIndex((q) => Math.hypot(p[0] - q[0], p[2] - q[2]) < 0.05), all = () => [near(g.s.fires[0].pos), ...g.s.mirrors!.map((m) => near(m.pos))];
    g.run(0.5); seen.add(all()[0]); assert.deepEqual([...all()].sort(), [0, 1, 2]); const was = all()[0];
    const ev = g.run(30, () => { g.s.tank = 1; return press({ water: true, at: g.s.fires[0].pos }); }, () => g.s.fires[0].size < 1); assert.equal(count(ev, "turn"), 1); assert.ok(!has(ev, "hurt"));
    g.run(3); if (g.s.phase === "inside") { assert.notEqual(all()[0], was); assert.deepEqual([...all()].sort(), [0, 1, 2]); }
  }
  assert.equal(seen.size, 3);
});
test("inside: a held button wins, nothing hurts, and the ball opens like a flower", () => {
  for (let seed = 1; seed <= 8; seed++) { const g = hall(seed), ev = g.run(60, () => (g.s.tank < 0.05 ? (g.s.tank = 1, IDLE) : WATER), () => g.s.phase === "bossIntro"); assert.equal(g.s.phase, "bossIntro", `seed ${seed}`); assert.equal(count(ev, "flower"), 1); assert.ok(!has(ev, "hurt")); }
  const g = hall(); assert.ok(!has(g.run(40), "hurt"));
});

// ------------------------------------------------------------ the climb

test("climb: a tap on the ball that smokes brings its thing, and a tap on another one sprinkles", () => {
  for (const right of [true, false]) {
    const g = at("climb", TREE); g.run(20, IDLE, () => g.s.things.filter((t) => t.kind === "mirrorball").length === 2 && g.s.tip === "mirror"); g.s.rocket.safe = 99;
    const balls = g.s.things.filter((t) => t.kind === "mirrorball"), real = balls.reduce((a, b) => (b.alert > a.alert ? b : a)); assert.ok(real.alert > 0.5); assert.equal(g.s.tip, "mirror");
    const stars = () => g.s.things.filter((t) => t.kind === "star").length, before = stars(), ev = g.run(STEP_ONE, press({ tap: (right ? real : balls.find((b) => b !== real)!).pos })); const ball = ev.find((e): e is Extract<Ev, { e: "ball" }> => e.e === "ball"); assert.equal(ball?.right, right); assert.equal(stars() - before, right ? 1 : 0);
  }
});

// ------------------------------------------------------------ the glove

test("the place stands still for more than a second before every blow, and from there it can be left at an easy pace", () => {
  for (const stage of [0, 1, 2]) {
    const g = fight(stage); let still = 0, was = NaN, blows = 0;
    for (let i = 0; i < 60 * 60; i++) { g.s.hearts = 5; g.s.boss!.stage = stage; const act = g.s.boss!.act; g.run(STEP_ONE); const b = g.s.boss!; if (b.act === "sign") { still = b.v.ax === was ? still + STEP_ONE : 0; was = b.v.ax; } if (act === "sign" && b.act === "hit") { blows++; assert.ok(still > 1, `stage ${stage}, sign ${b.v.sign}: ${still}`); assert.ok(b.v.sign === 3 || HALF[b.v.sign] + 0.3 < 3.4); } }
    assert.ok(blows > 4, `${blows}`);
  }
});
test("whoever stays on the place is hit, whoever goes aside sees the palm, and water into it is a hit. After two blows the next one goes past", () => {
  const g = fight(); let hits = 0, row = 0, most = 0; for (let n = 0; n < 9; n++) { g.s.hearts = 5; until(g, "hit", IDLE, 40); g.s.rocket.safe = 0; const on = onPlace(g.s.boss!, g.s.rocket.pos[0]), ev = g.run(1.2); assert.equal(has(ev, "hurt"), on); row = on ? row + 1 : 0; hits += on ? 1 : 0; most = Math.max(most, row); g.run(1); } assert.ok(hits >= 4 && most === 2, `${hits}, ${most}`);
  const h = fight(); until(h, "sign"); h.run(5, () => { const v = h.s.boss!.v; moveTo(h.w, v.ax > 0 ? v.ax - 4.5 : v.ax + 4.5, 0); return IDLE; }, () => h.s.boss!.act === "open"); assert.equal(h.s.boss!.act, "open"); h.run(0.05); assert.equal(h.s.tip, "palm"); assert.ok(has(h.run(3, WATER, () => h.s.boss!.act === "hurt"), "bossHit")); assert.equal(h.s.boss!.stage, 1);
});
test("land between the scissors: the fingers are stuck, nobody is hurt, and one hit does two parts", () => {
  const g = fight(1); g.run(30, () => { g.s.hearts = 5; g.s.rocket.safe = 9; return IDLE; }, () => g.s.boss!.act === "sign" && g.s.boss!.v.sign === 3); give(g, "land"); g.run(0.1); assert.equal(g.s.tip, "jam"); assert.equal(g.s.right, 0); g.s.rocket.safe = 0;
  const ev = [...g.run(0.2, SLOT), ...until(g, "open", IDLE, 4)]; assert.ok(has(ev, "stuck") && !has(ev, "hurt")); g.run(3, WATER, () => g.s.boss!.act === "hurt"); assert.equal(g.s.boss!.stage, 2);
});
test("stage 3 shows a lie and a true sign: the lie never costs a heart, and the place comes only for the true one", () => {
  for (let seed = 1; seed <= 12; seed++) { const g = fight(2, seed); until(g, "signs"); g.s.rocket.safe = 0; const v = g.s.boss!.v, real = v.real > 0.5 ? v.b : v.a, lie = v.real > 0.5 ? v.a : v.b; assert.notEqual(real, lie); const ev = g.run(6, IDLE, () => g.s.boss!.act === "sign"); assert.ok(!has(ev, "hurt")); assert.equal(g.s.boss!.v.sign, real); assert.ok(g.s.boss!.len >= 1.8); }
});
test("water in the sign makes the wool heavy, and holding everything never wins", () => {
  const g = fight(), ev = g.run(60, () => { g.s.hearts = 5; g.s.tank = 1; return press({ water: true, fire: true, slots: [true, true, true] }); }); assert.ok(has(ev, "slip")); assert.ok(!has(ev, "bossOpen")); assert.equal(g.s.boss!.stage, 0);
});
test("a thing at the closed fist, or flame, is a funny reaction and costs no heart", () => {
  for (const [kind, react] of [["wheel", 1], ["ornament", 2], ["star", 5]] as const) { const g = fight(); until(g, "idle"); give(g, kind); const ev = g.run(1.1, SLOT); assert.ok(has(ev, "bossWrong"), kind); assert.equal(g.s.boss!.v.react, react); assert.ok(!has(ev, "hurt")); }
  const g = fight(); g.run(0.4, FIRE); assert.equal(g.s.boss!.v.react, 3);
});
test("the end: a high five at 3.6 s, then the star on the top goes on, and it stays on at the party", () => {
  const g = fight(2); g.s.boss!.v.part = 0.5; g.run(30, () => { g.s.hearts = 5; g.s.rocket.safe = 9; const b = g.s.boss!; if (b.act === "sign" && b.v.sign !== 3) moveTo(g.w, b.v.ax > 0 ? b.v.ax - 5 : b.v.ax + 5, 0); if (b.act === "sign" && b.v.sign === 3) moveTo(g.w, -4 * b.v.side, 0); g.s.tank = 1; return b.act === "open" ? WATER : IDLE; }, () => g.s.phase === "bossOut");
  assert.equal(g.s.phase, "bossOut"); let t = 0, slap = 0, star = 0; const b = g.s.boss!;
  g.run(12, () => IDLE, () => { t += STEP_ONE; return g.s.phase !== "bossOut" || (g.s.star === true && !!(star ||= t)); }); assert.ok(Math.abs(star - 5.2) < 0.1, `${star}`); assert.ok(b.act === "out");
  g.run(8, IDLE, () => g.s.phase === "presents"); assert.equal(g.s.phase, "presents"); assert.equal(g.s.star, true); assert.equal(slap, 0);
  const h = at("boss", TREE); h.s.boss!.stage = 3; (h.w.own.glove as { done: boolean }).done = true; h.s.boss!.act = "hurt"; h.s.boss!.t = 0; h.s.boss!.len = 0.05; let seen = 0, meet: V3 = [0, 0, 0]; h.run(1, IDLE, () => h.s.phase === "bossOut"); for (let i = 0; i < 300; i++) if (has(h.run(STEP_ONE), "slap")) { seen = i / 60; meet = h.s.rocket.pos; } assert.ok(Math.abs(seen - 3.6) < 0.05, `${seen}`); assert.ok(Math.abs(meet[1] - 2.3) < 0.15 && Math.abs(meet[2] + 0.9) < 0.15, `${meet}`);
});

test("somebody who taps all the time after the last hit still sees the high five, and at least 2 s of every other farewell", () => {
  for (const place of ["pink", "ice", "red", "green", "orange", "honey", "sea", "autumn", "farm", "race", "tree"] as const) {
    const g = at("boss", { place }); beaten(g.w); let t = 0; const ev = g.run(12, () => { t += STEP_ONE; return press({ launch: Math.floor(t * 8) % 2 === 0 }); }, () => g.s.phase !== "bossOut");
    assert.equal(g.s.phase, "presents", place); assert.ok(t >= (place === "tree" ? 4.5 : 2) && t < (place === "tree" ? 4.8 : 2.3), `${place}: ${t}`); if (place === "tree") assert.ok(has(ev, "slap") && g.s.star);
  }
});

// ------------------------------------------------------------ the last party

test("the party: eleven friends one after the other, a tap plays a joke, and it ends only by the button to the map, after 8 s", () => {
  const g = at("presents", TREE); g.s.things = []; (g.w.own.party as { lazy: number }).lazy = PRESENT_TIME - 0.05; assert.ok(has(g.run(1, IDLE, () => g.s.party > 0), "party"));
  g.run(2); assert.equal(g.s.friends!.shown, 0); g.run(1); assert.ok(g.s.friends!.shown >= 1 && g.s.friends!.shown <= 3); g.run(1, press({ launch: true })); assert.equal(g.s.phase, "presents", "not yet"); g.run(4, press({ launch: true })); assert.equal(g.s.friends!.shown, 11);
  const spot = g.s.friends!.shown && def.friends![4]; const ev = g.run(STEP_ONE, press({ launch: true, tap: (spot as V3).map((v) => v * GLOBE_R) as V3 })); assert.ok(has(ev, "friend")); assert.equal(g.s.friends!.joke, 4); assert.equal(g.s.goal, null);
  g.run(20, press({ launch: true })); assert.equal(g.s.phase, "presents", "a key that is held from before does nothing"); assert.ok(g.s.friends!.ready);
  g.run(10); assert.equal(g.s.phase, "presents"); g.run(0.1, press({ launch: true })); assert.equal(g.s.phase, "gift");
});
