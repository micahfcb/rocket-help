// Autumn: the wind and the piles of leaves, the mill, the gallery with the sails, the streams on the climb, and the boot with the big nose.
import assert from "node:assert/strict";
import { test } from "node:test";
import type { Found, V3 } from "../src/contract.ts";
import { CAVE_FLOOR, caveZ } from "../src/sim/cave.ts";
import { inWind, nostrilOf } from "../src/sim/bosses/boot.ts";
import { flat, groundHeight } from "../src/sim/ground.ts";
import { angle, cross, dist, norm, rotate, tangent } from "../src/sim/math.ts";
import type { Orbit } from "../src/sim/phases/orbit.ts";
import { GLOBE_R } from "../src/contract.ts";
import { dangerAt, markedPile, millTop, MILL_STOP, pilePos } from "../src/sim/wind.ts";
import { FIRE, IDLE, SLOT, WATER, at, count, has, moveTo, press } from "./help/sim.ts";

const PLACE = { place: "autumn" } as const;
type G = ReturnType<typeof at>;
const planet = (seed = 7) => { const g = at("arrive", PLACE, seed); g.run(5, IDLE, () => g.s.phase === "planet"); return g; };
const orbit = (g: G) => (g.w.own.globe as { orbit: Orbit }).orbit;
/** Puts the rocket `metres` before a place, with the nose to it. */
function stand(g: G, to: V3, metres: number, turn = 0) {
  const o = orbit(g), up = norm(to), way = rotate(tangent([0.31, 0.95, 0.05], up), up, turn);
  o.dir = metres ? norm(rotate(up, norm(cross(up, way)), metres / GLOBE_R)) : up; o.f.vel = [0, 0, 0]; o.f.nose = o.f.view = tangent(metres ? up : [0.2, 0.9, 0.3], o.dir); g.s.rocket.safe = 99;
}
/** From this side of its first pile, the first fire lies behind the rocket and not in the picture. */
const AWAY = 5.24;
const def = planet().w.rules.def, danger = (g: G) => dangerAt(g.s, def, 0);

// ------------------------------------------------------------ the place

test("each of the three winds carries leaves from a fire to exactly one of its piles, and all piles lie on free land", () => {
  assert.equal(def.piles!.length, 9);
  def.piles!.forEach((p, i) => {
    const from = def.fires[p.fire].dir, blows = cross(def.wind!.axes[p.way], from), to = tangent(p.dir, from);
    assert.ok(angle(norm(blows), to) < 0.02, `pile ${i} lies where the wind blows`); assert.ok(groundHeight(def, p.dir) >= 0, `pile ${i} is dry`);
    for (const t of def.trees) assert.ok(angle(t.dir, p.dir) * GLOBE_R > 1.5, `a tree in pile ${i}`); for (const h of def.houses) assert.ok(angle(h.dir, p.dir) * GLOBE_R > 1.8, `a house in pile ${i}`);
  });
  for (const f of [0, 1, 2]) { const ways = [0, 1, 2].map((way) => norm(cross(def.wind!.axes[way], def.fires[f].dir))); for (const [a, b] of [[0, 1], [1, 2], [0, 2]]) assert.ok(angle(ways[a], ways[b]) > 0.9, `two winds blow nearly the same way at fire ${f}`); }
});

// ------------------------------------------------------------ the wind and the piles

test("only the pile that the wind points at smokes, it shows that long before it burns, and then a smaller fire stands there", () => {
  const g = planet(); stand(g, g.s.fires[0].pos, 7); const i = danger(g); let t = 0;
  const ev = g.run(20, () => { stand(g, g.s.fires[0].pos, 7); g.s.heat = 0; t += 1 / 60; return IDLE; }, () => g.s.piles![i].burnt);
  assert.ok(g.s.piles![i].burnt); assert.ok(t > 5, `${t} s`); for (const e of ["pileSmoke", "pileBurn"] as const) assert.equal(ev.filter((x) => x.e === e && (x as { pile: number }).pile === i).length, 1, e); assert.ok(g.s.piles!.every((p, n) => n === i || p.smoke <= 0.4 || def.piles![n].fire !== 0));
  assert.equal(g.s.fires.length, 4); assert.equal(g.s.fires[3].source, 0); assert.ok(g.s.fires[3].size < 4.3); assert.ok(flat(g.s.fires[3].pos, pilePos(def, i)) < 0.1);
});
test("half a second of water makes a pile safe for good, also before it smokes, and the button alone finds a pile that smokes", () => {
  const g = planet(); const i = danger(g), pos = pilePos(def, i); stand(g, pos, 6); let ev = g.run(1.6, press({ water: true, at: pos })); assert.ok(has(ev, "pileWet")); assert.equal(g.s.piles![i].wet, 1);
  g.run(20, () => { stand(g, pos, 6); g.s.heat = 0; return IDLE; }, () => g.s.wind!.left < 1); assert.equal(g.s.piles![i].smoke, 0); assert.equal(g.s.piles![i].burnt, false);
  const h = planet(), j = danger(h), at1 = pilePos(def, j); h.run(9, () => { stand(h, at1, 6, AWAY); h.s.heat = 0; return IDLE; }, () => h.s.piles![j].smoke > 0.3); assert.equal(h.s.tip, "pile"); assert.equal(h.s.wants, "water");
  ev = h.run(2, WATER, () => h.s.piles![j].wet === 1); assert.ok(has(ev, "pileWet")); assert.equal(h.s.tip === "pile", false);
});
test("a tap on a pile flies to it, and water on the way needs no aim", () => {
  const g = planet(), i = danger(g); g.run(1 / 60, press({ tap: pilePos(def, i) })); assert.deepEqual([g.s.goal?.kind, g.s.goal?.id], ["pile", i]); const ev = g.run(6, WATER, () => g.s.piles![i].wet === 1); assert.ok(has(ev, "pileWet"));
});
test("the end of the big fire is the end of its leaves", () => {
  const g = planet(), i = danger(g); stand(g, pilePos(def, i), 9); g.run(4.5, () => { stand(g, pilePos(def, i), 9); return IDLE; }); assert.ok(g.s.piles![i].smoke > 0.1); g.s.fires[0].size = 0; g.run(5); assert.equal(g.s.piles![i].smoke, 0); assert.equal(g.s.piles![i].burnt, false);
});
test("a pile that nobody can see waits with a little smoke", () => {
  const g = planet(); const away = def.fires[1].dir.map((v) => v * GLOBE_R) as V3; g.run(22, () => { stand(g, away, 9); g.s.heat = 0; return IDLE; }, () => g.s.wind!.left < 1); assert.equal(g.s.piles![danger(g)].burnt, false); assert.ok(g.s.piles![danger(g)].smoke <= 0.41);
});
test("the cap of the mill swings five seconds before the wind, with its picture, and the wind turns to the side that it showed", () => {
  const g = planet(); const safe = () => { g.s.heat = 0; g.s.rocket.safe = 9; g.s.hearts = 5; return IDLE; };
  const a = g.run(30, safe, () => g.s.wind!.cap > 0); assert.ok(has(a, "windSign")); assert.ok(Math.abs(g.s.wind!.left - 5) < 0.1); assert.equal(g.s.tip, "mill"); const next = g.s.wind!.next, before = g.s.wind!.to; assert.notEqual(next, before);
  g.run(2, safe); assert.equal(g.s.wind!.cap, 1); assert.equal(g.s.wind!.to, before); const b = g.run(4, safe, () => g.s.wind!.to === next); assert.ok(has(b, "windTurn")); g.run(1.4, safe); assert.ok(angle(g.s.wind!.axis, def.wind!.axes[next]) < 1e-3); assert.equal(g.s.wind!.cap, 0);
});
test("a tap on the mill flies there at any time, the cap swings, and a mark stands on the next pile of each fire that burns", () => {
  const g = planet(); g.s.fires[1].size = 0; g.run(1 / 60, press({ tap: millTop(def) })); assert.equal(g.s.goal?.kind, "mill"); const ev = g.run(9, IDLE, () => g.s.wind!.ask === 1); assert.equal(count(ev, "ask"), 1); g.run(1.4);
  assert.ok(flat(g.s.rocket.pos, millTop(def)) < MILL_STOP + 1); assert.equal(g.s.wind!.cap, 1); const marks = g.s.piles!.map((p, i) => (p.next > 0.9 ? i : -1)).filter((i) => i >= 0);
  assert.deepEqual(marks.map((i) => [def.piles![i].fire, def.piles![i].way]), [[0, g.s.wind!.next], [2, g.s.wind!.next]]); assert.equal(g.s.phase, "planet");
});
test("when nothing burns outside, a tap on the mill leads up to the gallery", () => {
  const g = planet(); for (const f of g.s.fires) f.size = 0; g.run(1.5); assert.equal(g.s.opening!.open, 1); g.run(1 / 60, press({ tap: millTop(def) })); g.run(14, IDLE, () => g.s.phase === "inside"); assert.equal(g.s.phase, "inside"); assert.ok(g.s.mill);
});

// ------------------------------------------------------------ the gallery

const gallery = (seed = 7) => at("inside", PLACE, seed);
/** Seconds until the fire on the cap is out. */
const time = (input: (g: G) => typeof IDLE, seed = 7) => { const g = gallery(seed); let t = 0; while (g.s.phase === "inside" && t < 60) { g.s.hearts = 5; g.run(1 / 60, input(g)); t += 1 / 60; } return t; };
test("a held button puts the fire on the cap out, and whoever waits for the gap needs less water and less time", () => {
  for (const seed of [1, 2, 3]) {
    let held = 0, timed = 0; const all = time(() => { held++; return WATER; }, seed), wise = time((g) => { const wet = g.s.mill!.gap > 0.5; timed += +wet; return wet ? WATER : IDLE; }, seed);
    assert.ok(all < 20, `held ${all} s`); assert.ok(wise < all, `${wise} s, held ${all} s`); assert.ok(timed < held * 0.75, `water ${timed / 60} s, held ${held / 60} s`);
  }
});
test("water on a sail makes the mill run, and it gets calm by itself", () => {
  const g = gallery(); g.run(6, WATER, () => g.s.mill!.speed > 0.85 || g.s.phase !== "inside"); assert.ok(g.s.mill!.speed > 0.85); assert.equal(g.s.tip, "gap"); g.run(2.1); assert.equal(g.s.mill!.speed, 0);
});
test("the rocket slides around the cap, and the sails stay on its side", () => {
  const g = gallery(), cz = caveZ(def); let least = 99; g.run(8, () => { g.s.rocket.safe = 9; return press({ at: [0, CAVE_FLOOR, cz - 9] }); }, () => { least = Math.min(least, Math.hypot(g.s.rocket.pos[0], g.s.rocket.pos[2] - cz)); return false; }); assert.ok(least > 3.9, `${least}`);
  g.run(3); const p = g.s.rocket.pos, side = Math.atan2(p[0], p[2] - cz) - g.s.mill!.face; assert.ok(Math.abs(Math.atan2(Math.sin(side), Math.cos(side))) < 0.05);
});
test("the end: the sails run free, one gust, and the rocket flies up to the boss", () => {
  const g = gallery(); g.run(1); g.s.fires[0].size = 0; g.run(0.1); assert.equal(g.s.phase, "exit"); const y = g.s.rocket.pos[1]; let top = y; const ev = g.run(6, IDLE, () => { if (g.s.phase === "exit") top = Math.max(top, g.s.rocket.pos[1]); return g.s.phase !== "exit"; }); assert.equal(count(ev, "gust"), 1); assert.ok(top > y + 8); assert.equal(g.s.phase, "bossIntro"); assert.equal(g.s.goals.saved, true);
});

// ------------------------------------------------------------ the climb

test("the stream carries a rocket that lets go to something good, and whoever steers is free", () => {
  for (const seed of [1, 2, 3, 4]) {
    const g = at("climb", PLACE, seed); g.s.slots = [null, null]; let shown = false;
    const into = () => { shown ||= g.s.tip === "stream"; const st = g.s.streams?.find((x) => x.to[1] > g.s.rocket.pos[1]); return st && !st.in ? press({ at: [st.from[0], g.s.rocket.pos[1] + 6, st.from[2]] }) : IDLE; };
    const ev = g.run(30, into, () => g.s.slots.some((x) => x?.kind === "star")); assert.ok(shown, "the picture"); assert.ok(has(ev, "stream")); assert.ok(g.s.slots.some((x) => x?.kind === "star"), `seed ${seed}`); assert.equal(count(ev, "hurt"), 0);
    const h = at("climb", PLACE, seed); h.run(30, () => { const st = h.s.streams?.find((x) => x.to[1] > h.s.rocket.pos[1]); return st && !st.in ? press({ at: [st.from[0], h.s.rocket.pos[1] + 6, st.from[2]] }) : IDLE; }, () => !!h.s.streams?.some((x) => x.in === 1)); h.run(1.5, press({ hold: [1, 0] })); assert.ok(h.s.streams!.every((x) => x.in === 0), "free after a push to the side");
  }
});
test("a puffball sneezes and hurts nobody", () => {
  const g = at("climb", PLACE, 3); let seen = 0; const ev = g.run(20, () => { const p = g.s.things.find((t) => t.kind === "puffball" && t.pos[1] > g.s.rocket.pos[1] - 1); if (p && p.pos[1] < g.s.rocket.pos[1] + 5) { seen++; return press({ at: [p.pos[0], g.s.rocket.pos[1] + 3, 0] }); } return IDLE; });
  assert.ok(seen > 0); assert.ok(has(ev, "puff")); assert.equal(ev.filter((e) => e.e === "hurt" && e.by !== "rock").length, 0);
});

test("after one wet pile the picture of the leaves rests. It comes back when leaves smoke and the player does nothing for some seconds, and goes when they are wet", () => {
  const g = planet(), i = danger(g), pos = pilePos(def, i); (g.w.own.wind as { knows: boolean }).knows = true; const hold = (more = IDLE) => () => { stand(g, pos, 6, AWAY); g.s.heat = 0; g.s.piles = g.s.piles!.map((p, n) => (n === i && p.wet < 1 ? { ...p, smoke: Math.min(p.smoke, 0.6) } : p)); return more; };
  g.run(6, hold(), () => g.s.piles![i].smoke > 0.05); g.s.idle = 0; g.run(3, hold()); assert.equal(g.s.tip, null); g.run(1.5, hold()); assert.equal(g.s.tip, "pile"); assert.equal(g.s.wants, "water");
  g.run(2, hold(WATER), () => g.s.piles![i].wet === 1); g.run(0.1, hold()); assert.equal(g.s.tip, null);
});
test("no picture of the leaves while a fire burns in the picture: one order at a time", () => {
  for (const [turn, tip] of [[0, null], [AWAY, "pile"]] as const) { const g = planet(), i = danger(g); g.run(9, () => { stand(g, pilePos(def, i), 6, turn); g.s.heat = 0; return IDLE; }, () => g.s.piles![i].smoke > 0.3); assert.ok(g.s.piles![i].smoke > 0.3); assert.equal(g.s.tip, tip); }
});
test("at the mill the rocket turns first to leaves that smoke now, and then to the piles of the next wind", () => {
  const g = planet(), now = danger(g), next = def.piles!.findIndex((p) => p.fire === def.piles![now].fire && p.way === g.s.wind!.next), o = g.w.own.wind as { marks: number }; stand(g, pilePos(def, next), 5);
  g.s.piles = g.s.piles!.map((p, i) => ({ ...p, next: i === next ? 1 : 0, smoke: 0 })); o.marks = 1; g.s.goal = null; assert.deepEqual(markedPile(g.w, IDLE), pilePos(def, next));
  g.s.piles = g.s.piles!.map((p, i) => ({ ...p, smoke: i === now ? 0.3 : 0 })); assert.deepEqual(markedPile(g.w, IDLE), pilePos(def, now));
});

// ------------------------------------------------------------ the boot

const give = (g: G, ...kinds: Found[]) => { g.s.slots = g.s.slots.map((_, i) => (kinds[i] ? { kind: kinds[i], left: 3 } : null)); };
const fight = (seed = 7, stage = 0) => { const g = at("boss", PLACE, seed); g.s.boss!.stage = stage; g.w.own.boot = { ...(g.w.own.boot as object), first: false }; g.s.slots = [null, null]; return g; };
const until = (g: G, act: string, input = IDLE, most = 14) => { const ev = g.run(most, input, () => g.s.boss!.act === act); assert.equal(g.s.boss!.act, act); return ev; };
const locked = (g: G) => { until(g, "sniff"); g.run(4, IDLE, () => g.s.boss!.v.locked === 1); };
/** Out of the wind: to the side with more room. */
const aside = (g: G) => { const x = g.s.rocket.pos[0]; moveTo(g.w, x > 0 ? x - 5.5 : x + 5.5, g.s.rocket.pos[1]); };

test("the very first sneeze goes past, and it falls over by itself", () => {
  for (const seed of [1, 2, 3, 4, 5]) { const g = at("boss", PLACE, seed), ev = until(g, "back"); assert.equal(count(ev, "hurt"), 0, `seed ${seed}`); assert.equal(g.s.boss!.v.what, 0); assert.ok(g.s.boss!.len < 4.2); }
});
test("whoever stays in the wind loses one heart and gets no opening. Whoever leaves it gets the short one, and the picture says so", () => {
  const a = fight(); until(a, "sniff"); a.run(0.1); assert.equal(a.s.tip, "aside"); const ev = a.run(8, IDLE, () => a.s.boss!.act === "idle"); assert.equal(count(ev, "hurt"), 1); assert.ok(!has(ev, "bossOpen"));
  const b = fight(); locked(b); aside(b); b.run(0.4); assert.ok(inWind(b.s.boss!, b.s.rocket.pos) < 0); const e2 = until(b, "back"); assert.equal(count(e2, "hurt"), 0); b.run(0.1); assert.equal(b.s.tip, "sole");
});
test("a star or a glass ball in the breath, from any place: the nose takes it, whoever stays is safe, and the sole is open for a long time", () => {
  for (const [kind, what] of [["star", 1], ["ornament", 2]] as const) for (const stage of [0, 1, 2]) for (const x of [-6, 0, 6]) {
    const g = fight(3, stage); moveTo(g.w, x, x / 3); give(g, "land", kind); until(g, "sniff"); g.run(0.1); assert.equal(g.s.tip, "nose"); assert.equal(g.s.right, 1); g.run(0.1, press({ slots: [false, true, false] })); const ev = until(g, "back");
    assert.equal(count(ev, "hurt"), 0); assert.ok(ev.some((e) => e.e === "plug" && e.what === what), `${kind} in stage ${stage} from ${x}`); assert.equal(g.s.boss!.v.what, what); assert.ok(g.s.boss!.len > 4.5);
  }
});
test("any thing in the sole is a mouthful, and so is a sole full of water", () => {
  for (const kind of ["star", "ornament", "wheel", "land"] as const) { const g = fight(3); locked(g); aside(g); until(g, "back"); give(g, kind); g.run(0.6); const ev = g.run(2, SLOT, () => g.s.boss!.act === "hurt"); assert.ok(has(ev, "bossHit"), kind); }
  const g = fight(3); locked(g); aside(g); until(g, "back"); g.run(0.5); g.s.slots = [null, null]; g.run(0.1); assert.equal(g.s.wants, "water"); const ev = g.run(3, WATER, () => g.s.boss!.act === "hurt"); assert.ok(has(ev, "bossHit")); assert.equal(g.s.boss!.stage, 1);
});
test("stage 1 needs one mouthful, the next ones two, and what is done stays done", () => {
  const g = fight(3); let hits = 0; const seen: number[] = [];
  for (let turn = 0; turn < 12 && g.s.phase === "boss"; turn++) { g.s.hearts = 5; g.run(12, IDLE, () => g.s.phase !== "boss" || g.s.boss!.act === "sniff"); if (g.s.phase !== "boss") break; give(g, "star"); g.run(0.1, SLOT); until(g, "back"); hits += count(g.run(5, WATER, () => g.s.boss!.act === "hurt"), "bossHit"); seen.push(g.s.boss!.stage); }
  assert.equal(hits, 5); assert.deepEqual(seen, [1, 1, 2, 2, 3]);
});
test("a held button makes it wipe its nose: no sneeze, no opening, no heart, and a star slips out", () => {
  for (const held of [WATER, FIRE]) { const g = fight(); until(g, "sniff"); const ev = g.run(3, held, () => g.s.boss!.act === "hanky"); assert.ok(has(ev, "wipe")); assert.equal(count(ev, "hurt"), 0); assert.ok(!has(until(g, "idle"), "bossOpen")); }
  const g = fight(); until(g, "sniff", WATER); give(g, "star"); g.run(0.1, press({ water: true, slots: [true, false, false] })); const ev = g.run(2, WATER, () => g.s.boss!.act === "hanky"); assert.equal(g.s.boss!.act, "hanky"); assert.ok(!has(ev, "plug"));
});
test("land in front of the rocket stops the wind, once", () => {
  const g = fight(); until(g, "sniff"); give(g, "land"); g.run(0.1, SLOT); const ev = until(g, "back"); assert.equal(count(ev, "hurt"), 0); assert.ok(has(ev, "bump")); assert.equal(g.s.boss!.v.what, 0); assert.ok(!g.s.things.some((t) => t.kind === "land" && t.pos[2] < -1 && dist(t.pos, g.s.rocket.pos) < 4));
});
test("who has nothing for the nose sees a star or a glass ball drift in", () => {
  for (const seed of [1, 2, 3, 4]) { const g = fight(seed); g.s.rocket.safe = 60; g.run(9, IDLE, () => g.s.things.some((t) => t.kind === "star" || t.kind === "ornament")); assert.ok(g.s.things.some((t) => t.kind === "star" || t.kind === "ornament"), `seed ${seed}`); }
});
test("after two sneezes that hit, the next one goes past", () => { const g = fight(); let hurt = 0; for (let i = 0; i < 2; i++) { g.s.hearts = 5; until(g, "sneeze"); hurt += count(until(g, "idle"), "hurt"); } assert.equal(hurt, 2); g.s.hearts = 5; assert.equal(count(until(g, "back"), "hurt"), 0); });
test("the nose stays in the picture for every place of the rocket", () => { for (const x of [-9, 0, 9]) { const g = fight(); moveTo(g.w, x, 0); locked(g); const n = nostrilOf(g.s.boss!); assert.ok(Math.abs(n[0]) < 6 && n[2] < -4, `${n}`); } });
test("the picture 'fly aside' is only there while the wind comes near the rocket. The first sneeze goes past, without it", () => {
  const g = fight(); (g.w.own.boot as { first: boolean }).first = true; until(g, "sniff"); let shown = 0; const ev = g.run(4, () => { if (g.s.tip === "aside") shown++; return IDLE; }, () => g.s.boss!.act === "sneeze"); void ev; assert.equal(shown, 0);
  const h = fight(); locked(h); assert.equal(h.s.tip, "aside"); aside(h); h.run(0.1); assert.equal(h.s.tip, null);
});
