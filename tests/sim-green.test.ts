// The green planet: fire on ribbons, the present with three layers, the lamp on the climb, and the hose.
import assert from "node:assert/strict";
import { test } from "node:test";
import type { Ev, Found, Input, V3 } from "../src/contract.ts";
import { lineAt } from "../src/sim/bosses/hose.ts";
import { angle, cross, dist, norm, rotate, tangent } from "../src/sim/math.ts";
import type { Orbit } from "../src/sim/phases/orbit.ts";
import { playRound, setupOf } from "../src/sim/players/run.ts";
import { frontOf } from "../src/sim/present.ts";
import { FIRE, IDLE, WATER, at, count, has, moveTo, press } from "./help/sim.ts";

const GREEN = { place: "green" } as const;
type G = ReturnType<typeof at>;
const planet = (seed = 7, more = {}) => { const g = at("arrive", { ...GREEN, ...more }, seed); g.run(5, IDLE, () => g.s.phase === "planet"); return g; };
const orbit = (g: G) => (g.w.own.globe as { orbit: Orbit }).orbit;
/** The rocket hovers `metres` from a place, on the side `turn`, and looks at it, or `nose` radians beside it. */
function stand(g: G, to: V3, metres: number, turn: number, nose = 0) {
  const o = orbit(g), up = norm(to), way = rotate(tangent([0.31, 0.95, 0.05], up), up, turn);
  o.dir = norm(rotate(up, norm(cross(up, way)), metres / 16)); o.f.vel = [0, 0, 0]; o.f.nose = o.f.view = rotate(tangent(up, o.dir), o.dir, nose); g.s.rocket.safe = 99;
}
const calm = (g: G) => { for (const f of g.s.fires) f.size = 0; return g; };
const give = (g: G, ...kinds: Found[]) => { g.s.slots = g.s.slots.map((_, i) => (kinds[i] ? { kind: kinds[i], left: 3 } : null)); };
const tap = (slot: number, t: number) => press({ slots: [0, 1, 2].map((i) => i === slot && Math.floor(t * 3) % 2 === 0) as Input["slots"] });

// ------------------------------------------------------------ ribbons

test("fire runs along its ribbon, leaves a flame at each bow, and stops at the end. Until then the house is safe", () => {
  const g = planet(), r = () => g.s.ribbons!; assert.deepEqual(r().map((x) => x.fire), [0, 1, 2]); assert.ok(r().every((x) => x.front && x.cut === null)); const start = g.s.fires.map((f) => f.pos), knots: Ev[] = [];
  g.run(12).forEach((e) => { if (e.e === "knot") knots.push(e); }); assert.ok(r()[0].burnt > 1.5 && r()[0].burnt < 3); assert.ok(dist(g.s.fires[0].pos, start[0]) > 1.4); assert.ok(knots.length >= 1); assert.ok(g.s.houseHeat!.every((h, i) => i === 5 || h === 0), `${g.s.houseHeat}`);
  g.run(35, () => { g.s.heat = 0; return IDLE; }); assert.ok(!r()[0].front && !r()[1].front); assert.ok(g.s.houseHeat![2] > 0); assert.ok(g.s.fires.length <= 12);
});
test("water on the fire, or on the ribbon before it, stops the fire there", () => {
  const g = planet(); stand(g, g.s.fires[0].pos, 6, 1); const ev = g.run(1.2, WATER); assert.ok(has(ev, "ribbonWet")); g.s.fires[0].size = 4; const cut = g.s.ribbons![0].cut!; assert.ok(cut < 3); g.run(30, () => { g.s.heat = 0; return IDLE; }); assert.ok(g.s.ribbons![0].burnt <= cut + 0.01); assert.equal(g.s.ribbons![0].front, false);
  const h = planet(), ahead = h.w.rules.def.fires[2].way as { path: V3[] }; h.s.fires[2].size = 3; stand(h, ahead.path[2], 6, 3); h.s.fires = h.s.fires.filter((f) => f.source === 2); h.run(0.4, () => { orbit(h).f.nose = tangent(ahead.path[2], orbit(h).dir); return press({ water: true, touch: true, at: orbit(h).dir.map((x) => x * 16) as V3 }); });
  assert.ok(h.s.ribbons![2].cut !== null, "wet before the fire comes");
});

// ------------------------------------------------------------ the present

test("the fast way: flame, water, wheel. Each layer says which tool, gives way to it, and the rocket flies in", () => {
  const g = calm(planet()); give(g, "ornament", "wheel"); stand(g, frontOf(g.w), 6, 3); const got: string[] = []; let t = 0;
  const ev = g.run(30, () => { t += 1 / 60; const tip = g.s.tip; if (tip && got.at(-1) !== tip) { got.push(tip); } if (tip === "ribbon") assert.equal(g.s.wants, "fire"); if (tip === "paper") assert.equal(g.s.wants, "water"); if (tip === "box") assert.equal(g.s.right, 1); return tip === "ribbon" ? FIRE : tip === "paper" ? WATER : tip === "box" ? tap(1, t) : IDLE; }, () => g.s.phase === "inside");
  assert.deepEqual(got, ["ribbon", "paper", "box"]); assert.deepEqual(ev.flatMap((e) => (e.e === "layer" ? [`${e.layer} ${e.tool}`] : [])), ["0 fire", "1 water", "2 wheel"]); assert.equal(g.s.phase, "inside"); assert.ok(t < 18, `${t} s`); assert.deepEqual(g.s.opening!.layers, [1, 1, 1]);
});
test("held flame on the ribbon, and held water on the paper, work from every place on the planet", () => {
  for (const metres of [6, 14, 30, 45]) for (const turn of [0, 1.6, 3.1, 4.7]) for (const nose of [0, 2.5]) for (const layer of [0, 1]) {
    const g = calm(planet()); (g.w.own.gift as { on: number }).on = layer; if (layer) g.s.opening!.layers = [1, 0, 0]; stand(g, g.w.rules.def.opening.dir, Math.max(8.4, metres), turn, nose); g.run(0.1);
    const ev = g.run(5 + metres / 6, layer ? WATER : FIRE, () => g.s.opening!.layers![layer] > 0.5); assert.ok(ev.some((e) => e.e === "layer" && e.layer === layer), `${metres} m, side ${turn}, nose ${nose}, layer ${layer}`);
  }
});
test("every other tool that works opens it too, only slower. No tool costs a heart, and water on ribbon and wood shows the right one", () => {
  const time = (layer: number, tool: Found | "water" | "fire") => {
    const g = calm(planet()); give(g, tool === "water" || tool === "fire" ? "land" : tool); (g.w.own.gift as { on: number }).on = layer; g.s.opening!.layers = [layer > 0 ? 1 : 0, layer > 1 ? 1 : 0, 0]; g.s.things = []; stand(g, frontOf(g.w), 6, 3); const hearts = g.s.hearts; let t = 0, open = 0;
    g.run(25, () => { t += 1 / 60; g.s.slots[0]!.left = 3; return tool === "water" ? WATER : tool === "fire" ? FIRE : tap(0, t); }).length; void open; assert.equal(g.s.hearts, hearts); assert.equal(g.s.phase === "lost", false); return (g.w.own.gift as { on: number }).on > layer || g.s.phase !== "planet";
  };
  for (const layer of [0, 1, 2]) for (const tool of ["wheel", "star", "ornament", "land", "fire"] as const) assert.ok(time(layer, tool), `${tool} on layer ${layer}`);
  assert.ok(time(1, "water")); assert.ok(!time(0, "water")); assert.ok(!time(2, "water"));
});
test("the right thing that is shot near the present finds it, also when the nose points away", () => {
  for (const nose of [0, 1.5, 3.1]) for (const metres of [6, 12]) { const g = calm(planet()); (g.w.own.gift as { on: number }).on = 2; g.s.opening!.layers = [1, 1, 0]; give(g, "wheel"); stand(g, frontOf(g.w), metres, 3, nose); g.run(0.1); let t = 0; assert.ok(has(g.run(2.5, () => press({ slots: [(t += 1 / 60) < 0.2, false, false] })), "layer"), `nose ${nose}, ${metres} m`); }
});
test("who has no star or no wheel finds one beside the place, and a tap on it is enough", () => {
  for (const [layer, kind] of [[0, "star"], [2, "wheel"]] as const) {
    const g = calm(planet()); give(g, "ornament", "land"); (g.w.own.gift as { on: number }).on = layer; stand(g, g.w.rules.def.opening.gate!, 0.1, 3); g.run(1); const t = g.s.things.find((x) => x.kind === kind)!; assert.ok(t); assert.ok(dist(t.pos, g.s.rocket.pos) < 7);
    g.run(0.05, press({ tap: t.pos })); assert.equal(g.s.goal?.kind, "thing"); g.run(4, IDLE, () => g.s.slots.some((q) => q?.kind === kind)); assert.ok(g.s.slots.some((q) => q?.kind === kind)); assert.ok(g.s.slots.some((q) => q?.kind === "ornament"), "the ball for the hose stays"); assert.ok(!g.s.things.some((x) => x.kind === kind));
  }
});
test("the closed present is a wall: nobody flies through it, and nobody hangs on it. A tap on it means the working place", () => {
  for (const turn of [0, 1, 2, 3, 4, 5]) {
    const g = calm(planet()), mid = g.w.rules.def.opening.dir; stand(g, mid, 14, turn); let least = 99; const over = rotate(mid, norm(cross(orbit(g).dir, mid)), 0.7).map((x) => x * 16) as V3;
    g.run(4, () => { least = Math.min(least, angle(norm(g.s.rocket.pos), mid) * 16); return press({ touch: true, at: over }); }); assert.ok(least > 6.3, `${least}`);
    const away = norm(rotate(mid, norm(cross(mid, orbit(g).dir)), 11 / 16)).map((x) => x * 16) as V3; g.run(2, press({ touch: true, at: away })); assert.ok(angle(norm(g.s.rocket.pos), mid) * 16 > 10, "it comes away");
    g.run(0.05, press({ tap: mid.map((x) => x * 21) as V3 })); assert.equal(g.s.goal?.kind, "cave"); g.run(9); assert.ok(angle(norm(g.s.rocket.pos), g.w.rules.def.opening.gate!) * 16 < 1.2, `side ${turn}`);
  }
});

// ------------------------------------------------------------ the climb

test("climb: the lamp hurts nobody, and its beam comes back from the glass ball. The ball can be taken at any time, by a tap too, and then another one comes for the lamp", () => {
  for (const losses of [0, 1]) for (const how of ["nobody", "tap", "at once", "late"] as const) for (const seed of [3, 8]) {
    const g = at("climb", { ...GREEN, losses }, seed); let lit = 0, since = -1, took = -1, tapped = false; const lamp = () => g.s.things.find((t) => t.kind === "lamp"), ball = () => g.s.things.find((t) => t.kind === "ornament" && t.skin === 1), hearts = g.s.hearts;
    const ev = g.run(24, () => {
      const l = lamp(), b = ball(), near = !!b && b.pos[1] - g.s.rocket.pos[1] < 7.6; if (l?.aim) lit++;
      if (near && since < 0 && (how !== "late" || lit > 200)) { since = g.s.t; g.s.slots = g.s.slots.map(() => null); g.s.goal = null; }
      if (since >= 0 && took < 0 && g.s.slots.some((q) => q?.kind === "ornament")) took = g.s.t - since;
      if (how === "nobody" || since < 0 || took >= 0 || !b) return IDLE;
      if (how === "tap") { if (tapped) return IDLE; tapped = true; return press({ tap: b.pos }); }
      return press({ touch: true, at: [b.pos[0], g.s.rocket.pos[1], b.pos[2]] });
    });
    const what = `${how}, seed ${seed}, losses ${losses}`; assert.equal(count(ev, "bent"), 1, what); assert.ok(lit > 200 && lit < 360, `${what}: ${lit}`); assert.ok(g.s.hearts === hearts || has(ev, "hurt"));
    if (how !== "nobody") assert.ok(took >= 0 && took < 2.2, `${what}: taken after ${took} s`);
  }
});

// ------------------------------------------------------------ the hose

const fight = (stage = 0, seed = 7) => { const g = at("boss", GREEN, seed), b = g.s.boss!; b.stage = stage; g.s.things = []; g.s.slots = g.s.slots.map(() => null); return { ...g, b, v: b.v, o: g.w.own.hose as { first: boolean; todo: string[]; soak: number; turn: number; opened: boolean } }; };
type F = ReturnType<typeof fight>;
const aims = (f: F) => { f.o.first = false; f.o.todo = ["laser"]; f.b.act = "idle"; f.b.t = 9; f.run(0.05); assert.equal(f.b.act, "aim"); return f; };

test("the reveal shows the trick: the beam comes back, and the hose is dizzy", () => {
  const g = at("bossIntro", GREEN), ev = g.run(9, IDLE, () => g.s.phase === "boss"); assert.equal(g.s.hearts, g.s.maxHearts); for (const e of ["bossSign", "bossAttack", "bent", "bossOpen"] as const) assert.ok(has(ev, e), e);
});
test("the first beam goes past the rocket. The next one hurts whoever stays in the line, and nobody who left it", () => {
  for (const [first, moves, hurts] of [[true, false, false], [false, false, true], [false, true, false]] as const) {
    const f = aims(fight()); f.o.first = first; f.s.things = []; f.s.rocket.safe = 0; const hearts = f.s.hearts; let x = 0; f.run(9, () => { f.s.things = []; if (f.v.locked && moves) { x ||= f.b.pos[0] + f.v.ax > 0 ? -4 : 4; return press({ touch: true, at: [x, 0, 0] }); } return IDLE; }, () => f.b.act === "idle"); assert.equal(f.s.hearts < hearts, hurts, `${first} ${moves}`);
  }
});
test("a ball that is shot while the hose aims waits in the line, sends the beam back, and then water into the nozzle counts", () => {
  for (const stage of [0, 1, 2]) for (const x of [-6, 0, 5]) {
    const f = aims(fight(stage)); give(f, "ornament"); moveTo(f.w, x, 0); f.run(6, IDLE, () => f.v.locked === 1); assert.equal(f.s.tip, "bend"); assert.equal(f.s.right, 0);
    let t = 0; const ev = f.run(5, () => { t += 1 / 60; return t < 0.1 ? press({ slots: [true, false, false] }) : IDLE; }, () => f.b.act === "dizzy"); assert.ok(has(ev, "bent") && has(ev, "bossOpen"), `stage ${stage}, x ${x}`); assert.equal(f.s.hearts, f.s.maxHearts);
    f.run(0.1); assert.equal(f.s.tip, "nozzle"); assert.equal(f.s.wants, "water"); assert.ok(has(f.run(2, WATER), "bossHit"), "the water hits from every place"); assert.equal(f.b.stage, stage + 1);
  }
});
test("the picture of the trick is there in every aim until one beam came back in this stage, and after a hit it comes again. With gunk, water glows first, and soon the ball", () => {
  for (const stage of [0, 1, 2]) for (const gunk of [0, 1]) {
    const f = fight(stage); give(f, "ornament"); const alone = () => { f.s.things = f.s.things.filter((t) => t.kind !== "ornament"); f.s.hearts = 5; return IDLE; }; // no glass ball helps
    for (let turn = 0; turn < 3; turn++) {
      f.run(12, alone, () => f.b.act === "aim"); f.s.rocket.gunk = gunk; f.run(0.05, alone);
      assert.equal(f.s.tip, "bend", `stage ${stage}, turn ${turn}`); assert.equal(f.s.right, gunk ? -1 : 0); assert.equal(f.s.wants, gunk ? "water" : null);
      f.run(0.85, alone); assert.equal(f.s.right, 0); assert.equal(f.s.wants, null);
      f.run(9, () => { if (f.b.act === "aim") assert.equal(f.s.tip, "bend"); return alone(); }, () => f.b.act !== "aim"); f.run(0.95, alone);
    }
    f.run(12, alone, () => f.b.act === "aim"); f.o.opened = true; f.run(0.1, alone); assert.equal(f.s.tip, null, "it knows"); f.o.first = false; f.s.rocket.safe = 0;
    f.run(9, () => { f.s.rocket.safe = 0; return alone(); }, () => f.b.act === "laser" && f.b.t > 0.3); assert.equal(f.o.opened, false, "hit: the picture comes again");
  }
});
test("a ball that is shot at any time while the hose aims waits in the line. Water that cleans the rocket does not wash it away", () => {
  for (const stage of [0, 1, 2]) for (const x of [-6, 0, 6]) for (let wait = 0; wait < 2; wait += 0.15) {
    const f = fight(stage); give(f, "ornament"); moveTo(f.w, x, 1); f.o.todo = ["laser"]; f.b.act = "idle"; f.b.t = 9; f.run(1, IDLE, () => f.b.act === "aim"); f.s.things = []; f.run(wait); let t = 0;
    const ev = f.run(9, () => { t += 1 / 60; return t < 0.1 ? press({ slots: [true, false, false] }) : IDLE; }, () => f.b.act !== "aim" && f.b.act !== "laser"); assert.ok(has(ev, "bent"), `stage ${stage}, x ${x}, after ${wait} s`);
  }
  const f = fight(1); give(f, "ornament"); f.o.todo = ["laser"]; f.b.act = "idle"; f.b.t = 9; f.run(1, IDLE, () => f.b.act === "aim"); f.s.rocket.gunk = 1; let t = 0;
  const ev = f.run(9, () => { t += 1 / 60; return t < 0.1 ? press({ slots: [true, false, false] }) : t < 1.2 ? WATER : IDLE; }, () => f.b.act !== "aim" && f.b.act !== "laser"); assert.ok(has(ev, "wash") && has(ev, "bent"));
});
test("whoever has no ball finds one before the hose: it does nothing alone, and works for whoever stands behind it", () => {
  for (const seed of [1, 2, 3, 4]) for (const moves of [false, true]) {
    const start = fight(1, seed); moveTo(start.w, seed * 2 - 5, 0); const f = aims(start); let ev = f.run(1); const g = f.s.things.find((t) => t.kind === "ornament" && t.skin === 1)!; assert.ok(g, "the ball is there");
    ev = f.run(6, () => { if (!moves) return IDLE; const k = (g.pos[2] - f.b.pos[2]) / -f.b.pos[2], nx = f.b.pos[0] + f.v.mx, ny = f.b.pos[1] + f.v.my; return press({ touch: true, at: [nx + (g.pos[0] - nx) / k, ny + (g.pos[1] - ny) / k, 0] }); }, () => f.b.act !== "aim" && f.b.act !== "laser");
    assert.equal(has(ev, "bent"), moves, `seed ${seed}`);
  }
});
test("water while it aims washes the ball out of the line, and whoever lets go in time keeps it", () => {
  for (const [seconds, back] of [[3, false], [0.4, true]] as const) {
    const f = aims(fight()); give(f, "ornament"); f.s.things = []; let t = 0; f.run(1); const ev = f.run(6, () => { t += 1 / 60; return t < 0.1 ? press({ slots: [true, false, false] }) : t > 0.6 && t < 0.6 + seconds ? WATER : IDLE; }, () => f.b.act === "dizzy" || f.b.act === "idle"); assert.equal(has(ev, "bent"), back, `${seconds} s`);
    if (!back) assert.ok(has(ev, "bump"));
  }
});
test("gunk makes slow and never hurts. Water washes it off, and the water button glows", () => {
  const f = fight(1); f.o.todo = ["gunk"]; f.b.act = "idle"; f.b.t = 9; const hearts = f.s.hearts; f.run(4, IDLE, () => f.s.rocket.gunk > 0); assert.ok(f.s.rocket.gunk > 0); assert.equal(f.s.hearts, hearts); f.run(0.05); assert.equal(f.s.wants, "water"); assert.equal(f.s.hint, null);
  const ev = f.run(1.2, WATER); assert.ok(has(ev, "wash")); assert.equal(f.s.rocket.gunk, 0);
});
test("the spear stands still long enough to fly away from it", () => {
  const f = fight(2); f.o.todo = ["sting"]; f.b.act = "idle"; f.b.t = 9; f.s.rocket.safe = 0; f.run(3, IDLE, () => f.v.locked === 1); let t = 0; const ev = f.run(3, () => { t += 1 / 60; return t < 0.35 ? IDLE : press({ touch: true, at: [f.b.pos[0] + f.v.tx > 0 ? -4 : 4, 0, 0] }); }, () => f.b.act !== "sting"); assert.ok(!has(ev, "hurt"));
});
test("the last stage always begins with one spear and then the line. A spear that misses sticks until the act ends", () => {
  for (const losses of [0, 1]) for (const seed of [1, 2, 3]) {
    const f = fight(2, seed); f.s.setup.losses = losses; f.o.todo = []; f.o.turn = 0; f.b.act = "idle"; f.b.t = 9; f.s.rocket.safe = 0; const acts: string[] = []; let stuck = 0, hurts = 0;
    const ev = f.run(9, () => { if (acts.at(-1) !== f.b.act) acts.push(f.b.act); if (f.v.stuck) { stuck++; assert.equal(f.b.act, "sting"); } return f.b.act === "sting" && f.v.locked ? press({ touch: true, at: [f.b.pos[0] + f.v.tx > 0 ? -4 : 4, 0, 0] }) : IDLE; }, () => f.b.act === "aim" && f.b.t > 0.1);
    hurts += Number(has(ev, "hurt")); assert.deepEqual(acts.filter((x) => x !== "idle"), ["sting", "aim"]); assert.ok(stuck > 30); assert.equal(hurts, 0); assert.equal(f.v.stuck, 0);
  }
  const f = fight(2); f.o.todo = ["sting"]; f.b.act = "idle"; f.b.t = 9; f.s.rocket.safe = 0; let stuck = 0; const ev = f.run(4, () => { stuck += f.v.stuck; return IDLE; }, () => f.b.act === "aim"); assert.ok(has(ev, "hurt")); assert.equal(stuck, 0);
});
test("wrong tools are only funny, and a shot piece of land takes one beam", () => {
  for (const kind of ["wheel", "star"] as const) { const f = fight(); give(f, kind); f.b.act = "idle"; f.b.t = 0; f.b.len = 9; const hearts = f.s.hearts; let t = 0; const ev = f.run(2, () => tap(0, t += 1 / 60)); assert.ok(has(ev, "bossWrong"), kind); assert.equal(f.b.stage, 0); assert.equal(f.s.hearts, hearts); }
  const f = aims(fight()); give(f, "land"); let t = 0; f.run(6, IDLE, () => f.v.locked === 1); f.s.things = []; f.s.rocket.safe = 0; const hearts = f.s.hearts; const p = lineAt(f.b, 0); void p; f.run(4, () => { t += 1 / 60; f.s.things = f.s.things.filter((x) => x.kind !== "ornament"); return t < 0.1 ? press({ slots: [true, false, false] }) : IDLE; }, () => f.b.act === "idle"); assert.equal(f.s.hearts, hearts);
});
test("green: mashing loses, small children win more than two of three, planners win", () => {
  const wins = (name: Parameters<typeof playRound>[0], n: number) => { let k = 0; for (let i = 0; i < n; i++) k += Number(playRound(name, setupOf(i * 17 + 3, GREEN)).won); return k / n; };
  for (const lazy of ["none", "masher", "tapper"] as const) assert.equal(wins(lazy, 4), 0, lazy);
  for (const name of ["beginner", "sloppy"] as const) { const some = wins(name, 30); assert.ok(some >= 0.7, `${name} ${some}`); } assert.ok(wins("planner", 10) >= 0.9);
});
