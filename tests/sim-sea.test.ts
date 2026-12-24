// The sea: the light and the fog, the boat, the tank over the water, the buoys on the climb, the deck of the ferry, and the umbrella.
import assert from "node:assert/strict";
import { test } from "node:test";
import type { Ev, Found, V3 } from "../src/contract.ts";
import { GLOBE_R } from "../src/contract.ts";
import { lampOf } from "../src/sim/beam.ts";
import { HIT_X } from "../src/sim/bosses/umbrella.ts";
import { ferrySpot, flat, groundHeight, LAKE_LEVEL, overSea, surfaceRadius } from "../src/sim/ground.ts";
import { angle, cross, dist, norm, rotate, scale, tangent } from "../src/sim/math.ts";
import type { Orbit } from "../src/sim/phases/orbit.ts";
import { FIRE, IDLE, SLOT, WATER, at, count, has, moveTo, press } from "./help/sim.ts";

const SEA = { place: "sea" } as const;
type G = ReturnType<typeof at>;
const planet = (seed = 7, more = {}) => { const g = at("arrive", { ...SEA, ...more }, seed); g.run(5, IDLE, () => g.s.phase === "planet"); return g; };
const orbit = (g: G) => (g.w.own.globe as { orbit: Orbit }).orbit;
function stand(g: G, to: V3, metres: number, turn = 0) {
  const o = orbit(g), up = norm(to), way = rotate(tangent([0.31, 0.95, 0.05], up), up, turn);
  o.dir = metres ? norm(rotate(up, norm(cross(up, way)), metres / GLOBE_R)) : up; o.f.vel = [0, 0, 0]; o.f.nose = o.f.view = tangent(metres ? up : [0.2, 0.9, 0.3], o.dir); g.s.rocket.safe = 99;
}
const give = (g: G, ...kinds: Found[]) => { g.s.slots = g.s.slots.map((_, i) => (kinds[i] ? { kind: kinds[i], left: 3 } : null)); };
const def = planet().w.rules.def, LAMP = lampOf(def), tapLamp = press({ tap: LAMP });

// ------------------------------------------------------------ the place

test("houses, children on land and fires stand on the islands, and the ferry and the way of the boat are free water", () => {
  for (const h of def.houses) assert.ok(groundHeight(def, h.dir) > 0, `house ${h.dir}`); def.kids.forEach((k, i) => assert.equal(overSea(def, k.dir), i > 7, `child ${i}`));
  for (const f of def.fires.slice(0, 2)) assert.ok(!overSea(def, f.dir));
  for (let i = -4; i <= 4; i++) assert.ok(overSea(def, norm(ferrySpot(def, [0, 0, i])))); assert.ok(Math.abs(Math.hypot(...ferrySpot(def, [0, 0, 0])) - GLOBE_R - LAKE_LEVEL) < 1e-6);
  const g = planet(), boat = g.s.fires[2]; let least = 99, far = 0; const was = boat.pos; for (let i = 0; i < 60; i++) { g.run(0.4, IDLE); boat.size = 3; g.s.heat = 0; least = Math.min(least, LAKE_LEVEL - groundHeight(def, norm(boat.pos))); far = Math.max(far, dist(was, boat.pos)); }
  assert.ok(least > 0.2, `${least} m of water under the boat`); assert.ok(far > 6);
});
test("the tank is full at once over the sea, and a held button lasts more than twice as long there", () => {
  const g = planet(); stand(g, def.party!.dir, 0); g.s.tank = 0.1; g.run(0.1); assert.equal(g.s.tank, 1);
  const lasts = (dir: V3) => { const g = planet(); let t = 0, dry = false; while (!dry && t < 40) { stand(g, dir, 0); dry = has(g.run(1 / 60, press({ water: true, at: dir.map((v) => v * GLOBE_R) as V3 })), "empty"); t += 1 / 60; } return t; };
  const sea = lasts(def.party!.dir), land = lasts(def.bumps[2].dir); assert.ok(sea > land * 2, `${sea} s, over an island ${land} s`);
});

// ------------------------------------------------------------ the light

test("all fires burn in the fog. The picture of the lighthouse is there from the first moment. A tap answers in the same step, the fog is gone in half a second, and the rocket keeps its way", () => {
  const g = planet(); g.run(0.1); assert.ok(g.s.fires.every((f) => f.fog === 1)); assert.equal(g.s.tip, "beam"); assert.equal(g.s.beam!.on, false);
  stand(g, def.party!.dir, 0); const near = [...g.s.fires].sort((a, b) => dist(a.pos, g.s.rocket.pos) - dist(b.pos, g.s.rocket.pos))[0];
  const ev = g.run(1 / 60, tapLamp); assert.ok(has(ev, "beam") && ev.some((e) => e.e === "goal" && e.kind === "light")); assert.equal(g.s.goal, null); assert.equal(g.s.beam!.to, near.source); assert.equal(g.s.tip, null);
  const later = g.run(0.55); assert.ok(later.some((e) => e.e === "fogGone" && e.fire === near.source)); assert.equal(near.fog, 0); assert.equal(g.s.fires.filter((f) => f.fog === 1).length, 2);
});
test("a goal stays when the lighthouse is tapped", () => {
  const g = planet(), f = g.s.fires[0]; g.run(1 / 60, press({ tap: f.pos })); assert.equal(g.s.goal?.kind, "fire"); g.run(1 / 60, tapLamp); assert.equal(g.s.goal?.kind, "fire");
});
test("more taps go through all fires, and a tap at the foot of the tower counts too", () => {
  const g = planet(), seen = new Set<number>(); for (let i = 0; i < 3; i++) { g.run(0.5, IDLE); g.run(1 / 60, i ? press({ tap: norm(LAMP).map((v) => v * (GLOBE_R + 1.8)) as V3 }) : tapLamp); seen.add(g.s.beam!.to!); } assert.equal(seen.size, 3);
});
test("water works in the fog too, but in the light it takes less than half the time", () => {
  const time = (light: boolean) => { const g = planet(); const f = g.s.fires[0]; stand(g, f.pos, 6); if (light) g.run(1 / 60, tapLamp); g.run(0.6); let t = 0; while (f.size > 0 && t < 40) { g.run(1 / 60, WATER); t += 1 / 60; } return t; };
  const bright = time(true), dark = time(false); assert.ok(dark < 16, `${dark}`); assert.ok(dark > bright * 2, `fog ${dark} s, light ${bright} s`);
});
test("the lit fire is out: its light goes out, and the picture of the lighthouse comes again. After the last one the light swings to the ferry, and sprinkles lead there", () => {
  const g = planet(); g.run(1 / 60, tapLamp); const f = g.s.fires.find((x) => x.source === g.s.beam!.to)!; f.size = 0; g.run(2); assert.equal(g.s.beam!.on, false); g.run(2.5); assert.equal(g.s.tip, "beam");
  for (const x of g.s.fires) x.size = 0; const ev = g.run(0.1); assert.ok(has(ev, "beam")); assert.deepEqual([g.s.beam!.on, g.s.beam!.to], [true, null]); assert.ok(dist(g.s.beam!.dir, norm(g.s.opening!.pos)) < 1e-6); assert.equal(g.s.tip, null);
  g.run(1.2); assert.equal(g.s.opening!.open, 1); g.run(1 / 60, press({ tap: g.s.opening!.pos })); g.run(12, IDLE, () => g.s.phase === "inside"); assert.equal(g.s.phase, "inside");
});
test("a fire that the light shows is far away: sprinkles lead there", () => {
  const g = planet(); g.s.fires[0].size = 0; stand(g, def.party!.dir, 0); g.run(0.1); g.run(1 / 60, tapLamp); const to = g.s.fires.find((f) => f.source === g.s.beam!.to)!.pos, all = g.s.things.filter((t) => t.kind === "sprinkle"); assert.ok(all.length > 3); assert.ok(Math.min(...all.map((t) => flat(t.pos, to))) < 4);
});
test("whoever flies to another fire takes the light along, but a tap that turns the light away from a near fire counts", () => {
  const g = planet(), [a, b] = g.s.fires, tapTo = (source: number) => { for (let i = 0; i < 4 && g.s.beam!.to !== source; i++) g.run(1 / 60, tapLamp); assert.equal(g.s.beam!.to, source); };
  stand(g, norm(a.pos), 6); g.run(0.1); assert.equal(g.s.beam!.on, false); tapTo(a.source!); tapTo(b.source!); for (let i = 0; i < 20; i++) { stand(g, norm(a.pos), 6); g.run(0.1); } assert.equal(g.s.beam!.to, b.source);
  stand(g, norm(a.pos.map((v) => -v) as V3), 0); g.run(0.1); assert.equal(g.s.beam!.to, b.source); stand(g, norm(a.pos), 6); assert.ok(has(g.run(0.1), "beam")); assert.equal(g.s.beam!.to, a.source); g.run(0.6); assert.equal(a.fog, 0);
});
test("water holds the boat, and it drives on when its fire is out", () => {
  const g = planet(), f = g.s.fires[2]; g.run(2); f.size = 5; stand(g, f.pos, 6); g.run(1.2, WATER); const was = f.pos; g.run(1, WATER); assert.ok(dist(f.pos, was) < 0.01, `${dist(f.pos, was)}`); f.size = 0; g.run(2); assert.ok(dist(f.pos, was) > 0.2);
  assert.ok(Math.abs(Math.hypot(...f.pos) - surfaceRadius(def, norm(f.pos)) - 0.55) < 1e-6);
});
test("the rocket never flies through the tower", () => {
  for (const turn of [0, 1.5, 3, 4.6]) { const g = planet(); stand(g, def.sea!.light, 9, turn); let least = 99; for (let i = 0; i < 300; i++) { const o = orbit(g), a = o.dir; g.run(1 / 60, press({ at: norm(def.sea!.light.map((v, n) => v * 2 - a[n]) as V3).map((v) => v * GLOBE_R) as V3 })); least = Math.min(least, flat(orbit(g).dir, def.sea!.light)); g.s.goal = null; } assert.ok(least > 2, `${least}`); }
});

// ------------------------------------------------------------ the climb

test("a buoy: a tap, held water or flame light it, and what the fog hid floats to the rocket", () => {
  for (const how of ["tap", "water", "fire"] as const) for (const seed of [1, 2, 3, 4]) {
    const g = at("climb", SEA, seed); g.run(14, IDLE, () => g.s.tip === "beam"); assert.equal(g.s.tip, "beam", `seed ${seed}`); const b = g.s.things.find((t) => t.kind === "buoy" && t.pos[1] > g.s.rocket.pos[1])!; g.s.slots = [null, null];
    if (how !== "tap") { g.run(0.1); assert.equal(g.s.wants, "water"); }
    const ev = how === "tap" ? g.run(1 / 60, press({ tap: b.pos })) : g.run(1.6, how === "water" ? WATER : FIRE, () => b.lit === 1); assert.ok(has(ev, "beam"), how); assert.equal(b.lit, 1);
    const got = g.run(5, IDLE, () => g.s.slots.some((x) => x)); assert.ok(got.some((e) => e.e === "pickup" && e.kind === "ornament"), `${how}, seed ${seed}`); assert.equal(g.s.goal, null);
  }
});
test("a dark buoy leaves by itself and hurts nobody", () => { const g = at("climb", SEA, 2); g.run(0.1); const id = g.s.things.find((t) => t.kind === "buoy")!.id; g.run(19); assert.ok(!g.s.things.some((t) => t.id === id && t.pos[1] < g.s.rocket.pos[1] + 40)); assert.ok(g.s.hearts > 0); });

// ------------------------------------------------------------ the ferry

const deck = (seed = 7) => at("inside", SEA, seed);
test("the deck: three waves come out of the chimney, the ferry breathes between them, and only the last fire is the last one", () => {
  const g = deck(), ev: Ev[] = [], hole = def.inside.deck!.hole; let breath = 0; assert.ok(g.s.rocket.pos[2] > hole[2] + 5, "all fires come out in front of the rocket");
  for (let wave = 0; wave < 3; wave++) {
    ev.push(...g.run(4, IDLE, () => g.s.fires.some((f) => f.size > 0) && g.s.deck!.wave === wave)); assert.equal(g.s.deck!.wave, wave); assert.ok(g.s.fires.every((f) => dist(f.pos, hole) < 0.1)); g.run(2.8); assert.equal(g.s.fires.length, wave + 1);
    g.s.fires.forEach((f, i) => assert.ok(dist(f.pos, def.inside.deck!.waves[wave][i].pos) < 1e-6)); assert.equal(g.s.hearts, g.s.maxHearts);
    ev.push(...g.run(60, WATER, () => { breath = Math.max(breath, g.s.deck!.breath); return g.s.fires.every((f) => f.size === 0); })); assert.ok(g.s.fires.every((f) => f.size === 0), `wave ${wave}: held water puts all out`);
  }
  assert.equal(ev.filter((e) => e.e === "fireOut").length, 6); assert.deepEqual(ev.filter((e) => e.e === "fireOut").map((e) => (e as { last: boolean }).last), [false, false, false, false, false, true]);
  const out = g.run(8, IDLE, () => { breath = Math.max(breath, g.s.deck!.breath); return g.s.phase === "bossIntro"; }); assert.ok(has(out, "whale") && has(out, "fountain")); assert.ok(breath > 0.9); assert.equal(g.s.goals.saved, true); assert.equal(g.s.phase, "bossIntro");
});
test("between two waves the rocket turns to the chimney by itself, and it does not fly there", () => {
  const g = deck(); g.run(4, IDLE, () => g.s.fires.length > 0 && g.s.fires[0].size > 3); g.run(6, WATER, () => g.s.fires.every((f) => f.size === 0)); g.run(0.1);
  const o = (g.w.own.inside as { f: { nose: V3 } }).f, was = g.s.rocket.pos, hole = def.inside.deck!.hole; o.nose = [1, 0, 0]; g.run(1.4);
  const to = norm([hole[0] - g.s.rocket.pos[0], 0, hole[2] - g.s.rocket.pos[2]]); assert.ok(o.nose[0] * to[0] + o.nose[2] * to[2] > 0.95, `${o.nose}, ${to}`); assert.ok(dist(was, g.s.rocket.pos) < 1.5);
});
test("beside the ferry the tank is full at once, and over the deck it is not", () => {
  const z = def.inside.deck!.hole[2] + 4.4; for (const [x, fills] of [[8, true], [0, false]] as const) { const g = deck(); g.s.rocket.pos = [x, g.s.rocket.pos[1], z]; g.s.tank = 0.2; g.run(0.1); assert.equal(g.s.tank === 1, fills); }
});
test("the fountain lifts the rocket, and its sprinkles count", () => { const g = deck(); g.run(1); g.s.fires = []; g.s.deck = { ...g.s.deck!, wave: 2 }; (g.w.own.deck as { act: string }).act = "burn"; g.run(0.1); assert.equal(g.s.phase, "exit"); const y = g.s.rocket.pos[1], n = g.s.sprinkles ?? 0; g.run(3.4); assert.ok(g.s.rocket.pos[1] > y + 7); g.run(1.2); assert.ok(g.s.sprinkles! > n, `${g.s.sprinkles}`); });

// ------------------------------------------------------------ the umbrella

const fight = (seed = 7, stage = 0) => { const g = at("boss", SEA, seed); g.s.boss!.stage = stage; g.w.own.umbrella = { ...(g.w.own.umbrella as object), first: false }; g.s.slots = [null, null]; return g; };
const until = (g: G, act: string, input = IDLE, most = 14) => { const ev = g.run(most, input, () => g.s.boss!.act === act); assert.equal(g.s.boss!.act, act); return ev; };
const locked = (g: G) => { until(g, "sign"); g.run(4, IDLE, () => g.s.boss!.v.locked === 1); };
const aside = (g: G) => { const at = g.s.boss!.v.tx; moveTo(g.w, at > 0 ? at - HIT_X - 1.6 : at + HIT_X + 1.6, 0); };

test("the very first lick goes past, and the mark tells from the start where", () => {
  for (const seed of [1, 2, 3, 4, 5]) { const g = at("boss", SEA, seed), ev = until(g, "stuck"); assert.equal(count(ev, "hurt"), 0); assert.equal(g.s.boss!.v.what, 0); assert.ok(Math.abs(g.s.boss!.v.tx) > HIT_X); }
});
test("whoever stays is licked, and then it is not stuck. Whoever flies aside gets the short opening, and the picture names it", () => {
  const a = fight(); until(a, "sign"); a.run(0.1); assert.equal(a.s.tip, "aside"); const ev = a.run(6, IDLE, () => a.s.boss!.act === "idle"); assert.equal(count(ev, "hurt"), 1); assert.ok(!has(ev, "stick"));
  const b = fight(); locked(b); aside(b); until(b, "stuck"); assert.equal(b.s.hearts, b.s.maxHearts); b.run(0.1); assert.equal(b.s.tip, "belly"); assert.equal(b.s.wants, "water"); assert.ok(b.s.boss!.len < 3.2);
});
test("land or a glass ball in the sign: the mark goes there, whoever stays is safe, and the tongue sticks for a long time", () => {
  for (const [kind, what] of [["land", 1], ["ornament", 2]] as const) for (const stage of [0, 1, 2]) {
    const g = fight(3, stage); give(g, "star", kind); until(g, "sign"); g.run(0.1); assert.equal(g.s.tip, "stick"); assert.equal(g.s.right, 1); g.run(0.1, press({ slots: [false, true, false] })); const ev = until(g, "stuck");
    assert.equal(count(ev, "hurt"), 0); assert.ok(ev.some((e) => e.e === "stick" && e.what === what), `${kind} in stage ${stage}`); assert.equal(g.s.boss!.v.what, what); assert.ok(g.s.boss!.len > 4.5); assert.ok(!g.s.things.some((t) => t.kind === kind && t.pos[2] < -1));
  }
});
test("land that was thrown early hangs there and waits", () => { const g = fight(); give(g, "land"); until(g, "shield"); g.run(0.2, SLOT); const ev = until(g, "stuck"); assert.equal(count(ev, "hurt"), 0); assert.equal(g.s.boss!.v.what, 1); });
test("a thing on the tongue that sticks to the water makes the opening long", () => { for (const kind of ["land", "ornament"] as const) { const g = fight(); locked(g); aside(g); until(g, "stuck"); give(g, kind); g.run(1, SLOT); assert.equal(g.s.boss!.v.what, kind === "land" ? 1 : 2); assert.equal(g.run(3, IDLE, () => g.s.boss!.act === "idle").length >= 0, true); assert.equal(g.s.boss!.act, "stuck"); } });
test("water on the inside tickles at once, what is done stays done, and three times is the end", () => {
  const g = fight(); g.s.rocket.safe = 0; let hits = 0;
  for (let turn = 0; turn < 12 && g.s.phase === "boss"; turn++) {
    const ev = g.run(20, IDLE, () => { const b = g.s.boss!; if (b.act === "sign" && b.v.locked) aside(g); return b.act === "stuck" || g.s.phase !== "boss"; }); void ev; g.s.hearts = 5;
    const was = g.s.boss!.v.tickle; g.run(0.1, WATER); if (g.s.phase === "boss") assert.equal(g.s.boss!.act, "tickled"); hits += count(g.run(6, WATER, () => !["stuck", "tickled"].includes(g.s.boss!.act)), "bossHit"); if (g.s.boss?.act === "idle") assert.ok(g.s.boss.v.tickle > was);
  }
  assert.equal(hits, 3); g.run(20, IDLE, () => g.s.phase === "presents"); assert.equal(g.s.phase, "presents");
});
test("held or tapped water or flame makes the tongue slippery: no opening, also not with a thing, and the hint says let go. Water that stops at the lock harms nothing", () => {
  const taps = () => { let n = 0; return () => press({ water: Math.floor(n++ / 10) % 2 === 0 }); };
  for (const input of [WATER, FIRE, press({ water: true, fire: true, slots: [true, true, false] }), taps()]) { const g = fight(5); give(g, "land", "ornament"); g.s.rocket.safe = 999; const ev = g.run(25, input); assert.ok(has(ev, "slip")); assert.ok(!has(ev, "stick")); assert.equal(count(ev, "bossHit"), 0); }
  const h = fight(); until(h, "sign"); h.run(4, WATER, () => h.s.boss!.v.locked === 1); h.run(0.6, WATER); assert.equal(h.s.hint, "refill");
  const g = fight(); until(g, "sign"); g.run(4, WATER, () => g.s.boss!.v.locked === 1); aside(g); g.run(0.15, WATER); assert.ok(has(until(g, "stuck"), "stick"));
});
test("everything flies back while it spins, and a wrong thing never costs a heart", () => { for (const kind of ["wheel", "star", "ornament"] as const) { const g = fight(); give(g, kind); until(g, "shield"); const ev = g.run(1, SLOT); assert.ok(has(ev, "bossWrong"), kind); assert.equal(g.s.hearts, g.s.maxHearts); } });
test("from the third opening of a stage on it is ticklish and begins with a part done, but the last bit is always water", () => {
  const g = fight(); const done: number[] = [];
  for (let k = 0; k < 6; k++) { locked(g); aside(g); until(g, "stuck"); done.push(g.s.boss!.v.tickle); until(g, "idle", IDLE, 40); }
  assert.deepEqual(done.map((x) => Math.round(x * 10)), [0, 0, 3, 6, 8, 8]); assert.equal(g.s.boss!.stage, 0);
});
test("after two licks that landed the last lick of the next turn goes past", () => { const g = fight(4, 1); g.w.own.umbrella = { ...(g.w.own.umbrella as object), full: 2 }; g.s.rocket.safe = 999; const ev = until(g, "stuck", IDLE, 20); assert.equal(count(ev, "bossAttack"), 2); });
test("the deck: the view keeps to the stern side, however long the rocket turns, and a drag up flies up in the picture", () => {
  for (const hold of [[1, 0], [-1, 0], [0, -1], [0.7, -0.7]] as [number, number][]) {
    const g = deck(), turned = () => { const v = g.s.rocket.view!; return Math.abs(Math.atan2(v[0], -v[2])); }; let nose = 0;
    g.run(6, () => { assert.ok(turned() <= 0.501, `${hold}: ${turned()}`); nose = Math.max(nose, Math.abs(Math.atan2(g.s.rocket.nose[0], -g.s.rocket.nose[2]))); g.s.rocket.safe = 9; return press({ hold }); });
    assert.ok(nose > 1, "the nose is free"); const z = g.s.rocket.pos[2]; g.run(1, press({ hold: [0, 1] })); assert.ok(g.s.rocket.pos[2] < z - 1, `${hold}: up is up`);
  }
});
test("a dark lamp and a player who does nothing: the view and the sprinkles go to the lighthouse, and never to a fire in the fog", () => {
  let tries = 0;
  for (let seed = 1; seed <= 4; seed++) {
    const g = at("arrive", SEA, seed), lamp = lampOf(def); g.run(5, IDLE, () => g.s.phase === "planet"); g.run(0.1); if (g.s.tip !== "beam") continue;
    const o = (g.w.own.globe as { orbit: Orbit }).orbit, up = norm(lamp); o.dir = norm(rotate(up, norm(cross(up, [0.3, 0.5, 0.8])), 1.1)); o.f.nose = o.f.view = scale(tangent(up, o.dir), -1); g.s.fires = g.s.fires.filter((f) => dist(f.pos, scale(o.dir, 16)) > 12); if (!g.s.fires.length) continue; tries++;
    g.run(5, () => { g.s.heat = 0; return IDLE; }); assert.equal(g.s.tip, "beam"); assert.ok(angle(tangent(up, norm(g.s.rocket.pos)), g.s.rocket.view!) < 0.6, `seed ${seed}: the view`);
    const drops = g.s.things.filter((t) => t.kind === "sprinkle"), near = Math.min(...drops.map((t) => angle(norm(t.pos), up))); assert.ok(near < angle(norm(g.s.rocket.pos), up), `seed ${seed}: the sprinkles`);
  }
  assert.ok(tries > 1, `${tries}`);
});
