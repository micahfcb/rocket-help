// The race planet: cars that burn and drive, three traffic lights, the tanker in the pit garage, the looping, the row of cars on the climb, and the old traffic light.
import assert from "node:assert/strict";
import { test } from "node:test";
import type { Ev, Input, V3 } from "../src/contract.ts";
import { GLOBE_R, STEP } from "../src/contract.ts";
import { BEFORE, FREE, RESTS, light } from "../src/sim/bosses/light.ts";
import { MOVING, STANDS } from "../src/sim/drive.ts";
import { flat, groundHeight } from "../src/sim/ground.ts";
import { angle, cross, dist, dot, norm, rotate, tangent } from "../src/sim/math.ts";
import type { Orbit } from "../src/sim/phases/orbit.ts";
import { warns } from "../src/sim/phases/boss.ts";
import { ahead, laneAt, lapOf, lightOf, loopAt, nearRoad, roadAt } from "../src/sim/track.ts";
import { FIRE, IDLE, WATER, at, count, has, moveTo, press } from "./help/sim.ts";

const PLACE = { place: "race" } as const;
type G = ReturnType<typeof at>;
const planet = (seed = 7) => { const g = at("arrive", PLACE, seed); g.run(5, IDLE, () => g.s.phase === "planet"); g.run(STEP); return g; };
const def = planet().w.rules.def, road = def.track!;
const tapLight = (i: number) => press({ tap: lightOf(def, i) });
/** Puts the rocket `metres` beside a place, with the nose to it. */
function stand(g: G, to: V3, metres: number) {
  const o = (g.w.own.globe as { orbit: Orbit }).orbit, up = norm(to), way = tangent([0.31, 0.95, 0.05], up);
  o.dir = norm(rotate(up, norm(cross(up, way)), metres / GLOBE_R)); o.f.vel = [0, 0, 0]; o.f.nose = o.f.view = tangent(up, o.dir); g.s.rocket.safe = 99;
}
const calm = (g: G, input: Input = IDLE) => () => { g.s.heat = 0; g.s.rocket.safe = 9; return input; };
/** All cars are safe. */
const safe = (seed = 7) => { const g = planet(seed); g.s.fires.forEach((f) => { f.size = 0; }); return g; };
/** The tanker rolls. */
function rolls(seed = 7) { const g = safe(seed); g.run(STEP, press({ tap: g.s.opening!.pos })); const ev = g.run(20, calm(g), () => !!g.s.tanker); return { ...g, ev }; }
const line = (g: G, i: number, c: { m: number }) => ahead(road, c.m, road.lights[i]);

// ------------------------------------------------------------ the place

test("the road is one closed ring without a jump, on dry land, and nothing stands on it", () => {
  const lap = lapOf(road); assert.ok(lap > 140 && lap < 160, `${lap} m`);
  for (let m = 0; m < lap; m += 0.5) { const a = roadAt(def, m), b = roadAt(def, m + 0.5), d = angle(a.dir, b.dir) * GLOBE_R; assert.ok(d > 0.4 && d < 0.55, `${d} m at ${m}`); assert.ok(groundHeight(def, a.dir) >= 0, `the road is dry at ${m}`); assert.ok(dot(a.way, b.way) > 0.99); }
  assert.ok(dist(roadAt(def, 0).pos, roadAt(def, lap).pos) < 1e-6);
  for (const [what, all] of [["house", def.houses], ["child", def.kids], ["plant", def.trees]] as const) for (const x of all) assert.ok(nearRoad(road, x.dir).d > (what === "house" ? 3 : 1.6), `a ${what} on the road: ${nearRoad(road, x.dir).d} m`);
});
test("who was too late at one light can fly straight over to the next one, much shorter than the road", () => {
  const n = road.lights.length; assert.equal(n, 3);
  for (let i = 0; i < n; i++) { const drives = ahead(road, road.lights[i], road.lights[(i + 1) % n]), flies = flat(lightOf(def, i), lightOf(def, (i + 1) % n)); assert.ok(flies < drives * 0.7, `${flies} m, and ${drives} on the road`); }
});

// ------------------------------------------------------------ cars and lights

test("a tap on a light, or water on it, makes it red at once. The rocket keeps its way, and only one light is red at a time", () => {
  const g = planet(); assert.ok(has(g.run(STEP, tapLight(0)), "signalRed")); assert.ok(g.s.signals![0].red > 0.9); assert.equal(g.s.goal ?? null, null);
  const ev = g.run(STEP, tapLight(2)); assert.ok(has(ev, "signalGreen")); assert.deepEqual(g.s.signals!.map((x) => x.red > 0), [false, false, true]);
  const h = planet(); stand(h, lightOf(def, 1), 5); assert.ok(has(h.run(2, () => { h.s.heat = 0; return press({ water: true, at: lightOf(def, 1), touch: true }); }, () => h.s.signals![1].red > 0), "signalRed"));
});
test("a red waits for the car, however early the tap is, and then the car stands for the whole ring", () => {
  for (const early of [2, 4, 6]) {
    const g = planet(), c = g.s.cars![1]; g.s.cars = [{ ...c, m: road.lights[1] - 2.4 - early * c.speed }]; g.s.fires = g.s.fires.filter((f) => f.id === c.id); g.run(STEP, tapLight(1));
    let stood = 0; const ev = g.run(20, calm(g), () => { if (g.s.cars![0].brake === 1) stood += STEP; return stood > 0 && g.s.cars![0].brake < 1; });
    assert.ok(has(ev, "brake")); assert.ok(!has(ev, "through"), `${early} s before`); const all = STANDS * g.w.tune.growSlow; assert.ok(stood > all - 0.2 && stood < all + 0.6, `${stood} s`);
    assert.ok(line(g, 1, g.s.cars![0]) > 1.5, "it stands before the light");
  }
});
test("too late: the car goes through, and the light that it reaches next is marked at once", () => {
  for (let i = 0; i < 3; i++) {
    const g = planet(), c = g.s.cars![0]; g.s.cars = [{ ...c, m: road.lights[i] - 2.6 }]; g.s.fires = g.s.fires.filter((f) => f.id === c.id);
    g.run(STEP, tapLight(i)); const ev = g.run(2, calm(g), () => g.s.signals![(i + 1) % 3].ask); assert.ok(g.s.signals![(i + 1) % 3].ask, `after light ${i}`); assert.ok(!has(ev, "brake"));
    let late = 0; g.run(1, calm(g), () => { late += STEP; return g.s.signals![i].red === 0 || late > 0.9; });
  }
});
test("after a car went through at green, the next light has its mark in the same moment, and the picture of the light is back", () => {
  const g = planet(), c = g.s.cars![0]; g.s.cars = [{ ...c, m: road.lights[0] - 4 }]; g.s.fires = g.s.fires.filter((f) => f.id === c.id); (g.w.own.drive as { knows: boolean; watch: number }).knows = true; (g.w.own.drive as { watch: number }).watch = c.id;
  const ev = g.run(3, calm(g), () => g.s.signals![1].ask); assert.ok(has(ev, "through")); assert.equal(g.s.tip, "signal"); assert.deepEqual(g.s.signals!.map((x) => x.ask), [false, true, false]);
});
test("cars never touch: one that comes from behind waits, too", () => {
  for (const seed of [1, 2, 3]) {
    const g = planet(seed); let t = 0; g.run(120, () => { t += STEP; return { ...calm(g)(), ...(Math.abs(t % 9) < STEP ? { tap: lightOf(def, Math.floor(t / 9) % 3) } : {}) }; }, () => {
      g.s.cars!.forEach((a, i) => g.s.cars!.forEach((b, n) => { if (n > i) assert.ok(Math.min(ahead(road, a.m, b.m), ahead(road, b.m, a.m)) > 4, `${t} s`); })); return false;
    });
  }
});
test("water on a car that drives does a part of its work, and all of it when the car stands", () => {
  const lost = (stands: boolean) => {
    const g = planet(), c = g.s.cars![1]; g.s.cars = [{ ...c, m: road.lights[1] - (stands ? 2.45 : 30), speed: stands ? 0 : c.speed, brake: stands ? 1 : 0 }]; g.s.fires = g.s.fires.filter((f) => f.id === c.id); if (stands) g.run(STEP, tapLight(1));
    g.run(1.5, () => { const f = g.s.fires[0]; stand(g, f.pos, 5); g.s.tank = 1; g.s.heat = 0; return press({ water: true, at: f.pos, touch: true }); }); return 5 - g.s.fires[0].size;
  };
  const moving = lost(false), still = lost(true); assert.ok(moving > 0.2, `it helps: ${moving}`); assert.ok(moving < still * (MOVING + 0.15), `${moving}, ${still}`);
});
test("a car that drives under the rocket burns nobody and pushes nobody", () => {
  const g = planet(), c = g.s.cars![1]; g.s.cars = [{ ...c, m: road.lights[1] - 20 }]; g.s.fires = g.s.fires.filter((f) => f.id === c.id); stand(g, roadAt(def, road.lights[1] - 5).dir, 0.2); g.run(STEP); g.s.rocket.safe = 0; const hearts = g.s.hearts, was = g.s.rocket.pos;
  const ev = g.run(5, () => { g.s.heat = 0; return IDLE; }); assert.equal(count(ev, "hurt"), 0); assert.equal(g.s.hearts, hearts); assert.ok(dist(was, g.s.rocket.pos) < 2);
});
test("the picture of the light is there until a car stood at red once, and the mark is always on exactly one light", () => {
  const g = planet(); assert.equal(g.s.tip, "signal"); assert.equal(g.s.signals!.filter((x) => x.ask).length, 1); assert.equal(g.s.hint ?? null, null);
  const i = g.s.signals!.findIndex((x) => x.ask); g.run(STEP, tapLight(i)); g.run(20, calm(g), () => g.s.cars!.some((c) => c.brake === 1)); g.run(0.1, calm(g)); assert.equal(g.s.tip ?? null, null);
  g.run(20, calm(g), () => { assert.equal(g.s.signals!.filter((x) => x.ask).length, 1); return false; });
});

// ------------------------------------------------------------ the hidden fire

test("the cars are safe: smoke comes out of the closed garage, the view turns to it, and a tap on it opens the gate. The tanker rolls out", () => {
  for (const seed of [1, 2, 3]) {
    const g = safe(seed); g.run(3, calm(g), () => !!g.s.show); assert.ok(g.s.show && dist(g.s.show, g.s.opening!.pos) < 3, "the view shows the garage"); assert.equal(g.s.tanker, null); g.run(1); assert.ok(g.s.opening!.smoke > 0.5);
    g.run(STEP, press({ tap: g.s.opening!.pos })); assert.equal(g.s.goal?.kind, "cave"); const ev = g.run(12, calm(g), () => !!g.s.tanker);
    assert.ok(has(ev, "gate") && has(ev, "tanker")); assert.equal(g.s.phase, "planet"); const f = g.s.fires.find((x) => x.id === g.s.tanker!.id)!; assert.equal(f.size, 5); assert.equal(g.s.opening!.open, 1); assert.ok(nearRoad(road, norm(f.pos)).d < 0.2);
  }
});
test("whoever does nothing finds nothing, but water on the gate knocks too", () => {
  const g = safe(); g.run(5, calm(g)); assert.equal(g.s.tanker, null); stand(g, g.s.opening!.pos, 6.5); const ev = g.run(4, calm(g, WATER), () => !!g.s.tanker); assert.ok(has(ev, "gate"));
});
test("the tanker: the first red makes it slow, the second one stops it, and then the music goes on as for a hidden fire", () => {
  for (const seed of [1, 2, 3]) {
    const g = rolls(seed), all: Ev[] = [...g.ev]; let slow = false; g.run(0.1, calm(g)); assert.equal(g.s.part, "cave"); assert.ok(g.s.signals!.some((x) => x.ask));
    all.push(...g.run(70, () => { const i = g.s.signals!.findIndex((x) => x.ask); slow ||= g.s.tanker!.slow === 1; return { ...calm(g)(), ...(g.s.signals![i]?.red ? {} : { tap: lightOf(def, i) }) }; }, () => g.s.tanker!.brake === 1 && g.s.signals!.some((x) => x.red > 0)));
    assert.ok(slow); assert.equal(count(all, "slowed"), 1); assert.equal(g.s.tanker!.brake, 1, `seed ${seed}`); const f = g.s.fires.find((x) => x.id === g.s.tanker!.id)!; stand(g, f.pos, 5);
    const ev = g.run(5, () => { g.s.tank = 1; return calm(g, WATER)(); }, () => f.size === 0); assert.equal(f.size, 0); assert.ok(ev.some((e) => e.e === "fireOut" && e.last));
    const out = g.run(12, IDLE, () => g.s.phase === "bossIntro"); assert.equal(count([...ev, ...out], "lemon"), 1); assert.equal(count(out, "looping"), 1); assert.equal(g.s.phase, "bossIntro"); assert.deepEqual(out.filter((e) => e.e === "phase").map((e) => (e as { phase: string }).phase), ["exit", "bossIntro"]);
  }
});
test("the slow tanker: one tap on the marked light is enough, at whatever moment after the first red it comes", () => {
  for (const seed of [1, 2, 3]) for (const later of [0.1, 1, 2, 3, 5, 8]) {
    const g = rolls(seed), ask = () => g.s.signals!.findIndex((x) => x.ask); g.run(40, () => ({ ...calm(g)(), ...(g.s.signals!.some((x) => x.red > 0) ? {} : { tap: lightOf(def, ask()) }) }), () => g.s.tanker!.slow === 1); assert.equal(g.s.tanker!.slow, 1);
    g.run(later, calm(g)); const i = ask(); g.run(STEP, press({ tap: lightOf(def, i) })); let green = false; const ev = g.run(25, calm(g), () => { green ||= g.s.signals![i].red === 0; return (g.s.tanker!.brake === 1 && Math.abs(line(g, i, g.s.tanker!)) < 12) || green; });
    if (later === 0.1) assert.ok(has(ev, "honk"), "while it comes, somebody honks");
    assert.ok(!green && has(ev, "brake"), `seed ${seed}, ${later} s after the first red`);
  }
});
test("nothing happens for 6 s: the nearest driver honks. One whose car is safe throws confetti", () => {
  const g = planet(), ev = g.run(30, calm(g)), all = ev.filter((e) => e.e === "honk"); assert.ok(all.length >= 1 && all.length <= 5, `${all.length}`); assert.ok(all.every((e) => e.e === "honk" && !e.safe));
  const h = safe(), e2 = h.run(20, calm(h)).filter((e) => e.e === "honk"); assert.ok(e2.length >= 1 && e2.every((e) => e.e === "honk" && e.safe));
});
test("the looping stands beside the road: no car drives through it, and nothing stands in it or before it", () => {
  for (let p = 0; p <= 1; p += 0.05) assert.ok(nearRoad(road, norm(loopAt(def, p).pos)).d > 2.6, `${p}`);
  for (let m = -9; m <= 4; m++) { const { dir } = laneAt(def, road.loop + m); assert.ok(nearRoad(road, dir).d > 3.3); for (const x of [...def.trees, ...def.houses, ...def.kids]) assert.ok(flat(x.dir, dir) > 2.5); }
});
test("over a light the rocket flies 0.4 m higher, softly, and nowhere else", () => {
  const g = safe(), high = () => Math.hypot(...g.s.rocket.pos) - GLOBE_R; stand(g, roadAt(def, road.lights[1] - 12).dir, 0.1); g.run(2, calm(g)); assert.ok(high() < 4.65, `${high()}`);
  let was = high(), step = 0; for (let m = -12; m <= 0; m += 0.1) { stand(g, roadAt(def, road.lights[1] + m).dir, 0.01); g.run(STEP, calm(g)); step = Math.max(step, Math.abs(high() - was)); was = high(); } g.run(0.6, () => { stand(g, roadAt(def, road.lights[1]).dir, 0.01); return calm(g)(); });
  assert.ok(high() > 4.85, `${high()}`); assert.ok(step < 0.03, `${step}`);
});
test("the looping: the rocket never jumps, never goes through the ground, and stands on its head once", () => {
  for (const seed of [1, 2, 3]) { const g = rolls(seed); g.s.fires.forEach((f) => { f.size = 0; }); g.run(9, IDLE, () => g.s.phase === "exit"); let was = g.s.rocket.pos, least = 1;
  g.run(12, IDLE, () => { if (g.s.phase !== "exit") return true; assert.ok(dist(was, g.s.rocket.pos) < 1.2, `${dist(was, g.s.rocket.pos)} m in one step`); was = g.s.rocket.pos; assert.ok(Math.hypot(...was) > GLOBE_R + groundHeight(def, norm(was)) + 0.3); least = Math.min(least, dot(g.s.rocket.up, norm(was))); return false; });
  assert.ok(least < -0.9, `${least}`); assert.equal(g.s.phase, "bossIntro"); }
  for (const p of [0, 0.25, 0.5, 0.75, 1]) assert.ok(Math.abs(dot(loopAt(def, p).nose, loopAt(def, p).up)) < 1e-6);
});

// ------------------------------------------------------------ the climb

test("climb: at red the cars brake and something good comes through the gap, by a tap or by water. Nobody has to", () => {
  for (const how of ["tap", "water", "nothing"] as const) {
    const g = at("climb", PLACE); const lamp = () => g.s.things.find((t) => t.kind === "signal"); let red = false, tapped = false, tip = 0;
    const ev = g.run(16, () => { const l = lamp(), on = g.s.tip === "signal"; if (on) tip++; if (l?.lit === 1) red = true; if (on && how === "tap" && !tapped && tip > 30) { tapped = true; return press({ tap: l!.pos }); } return on && how === "water" ? WATER : IDLE; });
    assert.ok(tip > 20, `${how}: the picture`); assert.ok(tip < 60 * 9, `${how}: ${tip / 60} s`); assert.equal(red, how !== "nothing", how); assert.equal(count(ev, "signalRed"), red ? 1 : 0); assert.equal(count(ev, "hurt"), 0); assert.equal(g.s.tip ?? null, null);
  }
});

// ------------------------------------------------------------ the boss

/** The fight at the start of a red, in stage `stage`. */
function red(stage = 0, before: Input = IDLE) { const g = at("boss", PLACE), b = g.s.boss!; b.stage = stage; g.run(9, before, () => b.act === "red"); g.s.rocket.safe = 0; return { ...g, b }; }

test("the first 0.8 s of red are free, and after that a held button costs one heart, once, and there is no green", () => {
  for (const input of [WATER, FIRE, press({ hold: [1, 0] })]) {
    const g = red(0), hearts = g.s.hearts; assert.equal(FREE, 0.8); g.run(FREE - 0.05, input); assert.equal(g.s.hearts, hearts); const ev = g.run(4, input, () => g.b.act !== "red");
    assert.equal(count(ev, "caught"), 1); assert.equal(count(ev, "hurt"), 1); assert.ok(!has(ev, "bossOpen")); assert.equal(g.b.act, "idle");
  }
  const g = red(0), hearts = g.s.hearts; g.run(FREE - 0.05, WATER); const ev = g.run(4, IDLE, () => g.b.act !== "red"); assert.equal(g.s.hearts, hearts); assert.ok(has(ev, "bossOpen")); assert.equal(g.b.act, "green");
});
test("a finger that rests is still, also when it trembles, and also when the rocket still glides to it", () => {
  for (const [x, y] of [[0, 0], [5, 2], [-6, -3]]) {
    const g = red(1), hearts = g.s.hearts; let t = 0; g.run(4, () => { t += STEP; return press({ touch: true, at: [x + Math.sin(t * 9) * 0.35, y + Math.cos(t * 7) * 0.35, 0] }); }, () => g.b.act !== "red"); assert.equal(g.s.hearts, hearts); assert.equal(g.b.act, "green");
  }
  const g = red(1); let t = 0; g.run(4, () => { t += STEP; return press({ touch: true, at: [t < 1.2 ? 0 : RESTS + 1, 0, 0] }); }, () => g.b.act !== "red"); assert.equal(g.b.act, "idle", "a finger that flies on is not still");
});
test("red: a finger that was down before and drifts by 1.5 m, or slowly much farther, costs nothing, and neither does a new touch at the same place. A clear move, a tap far away and a throw do", () => {
  const after = (input: (t: number) => Input, slots = false) => { const g = red(1), hearts = g.s.hearts; if (slots) g.s.slots = [{ kind: "wheel", skin: 0 }, null, null] as typeof g.s.slots; let t = 0; g.run(4, () => input((t += STEP)), () => g.b.act !== "red"); return { lost: hearts - g.s.hearts, act: g.b.act }; };
  const still = { lost: 0, act: "green" }, caught = { lost: 1, act: "idle" }, at = (x: number, y = 0) => press({ touch: true, at: [x, y, 0] });
  assert.deepEqual(after((t) => at(3 + 1.5 * Math.min(1, Math.max(0, t - 1) * 4))), still); assert.deepEqual(after((t) => at(-4 + t * 1.8, t * 0.6)), still);
  assert.deepEqual(after((t) => (t > 1.1 && t < 1.4 ? IDLE : at(4))), still); assert.deepEqual(after((t) => press({ touch: true, dx: Math.sin(t * 11) * 0.004 })), still);
  assert.deepEqual(after((t) => at(t < 1.2 ? -3 : 3)), caught); assert.deepEqual(after((t) => (t > 1.2 && t < 1.22 ? press({ tap: [6, 2, 0] }) : IDLE)), caught); assert.deepEqual(after((t) => (t > 1.2 ? press({ slots: [true, false, false] }) : IDLE), true), caught);
  assert.deepEqual(after((t) => press({ touch: true, dx: t > 1.2 ? 0.02 : 0 })), caught); assert.deepEqual(after((t) => (t > 1 ? { ...at(0), water: true } : at(0))), caught);
});
test("green: water in front of it goes in, from the side it does not. In stage 3 the lamp lies and nothing else, and nobody pays for that", () => {
  for (const stage of [0, 1, 2]) {
    const g = red(stage); g.run(4, IDLE, () => g.b.act === "green"); assert.equal(g.b.v.lie, stage === 2 ? 1 : 0); const hearts = g.s.hearts; moveTo(g.w, 0, -1); const ev = g.run(2, WATER, () => g.b.act === "hurt"); assert.ok(has(ev, "bossHit"), `stage ${stage + 1}`); assert.equal(g.s.hearts, hearts); assert.equal(g.b.v.lie, 0);
    const h = red(stage); h.run(4, IDLE, () => h.b.act === "green"); moveTo(h.w, BEFORE + 1.5, -1); assert.ok(!has(h.run(2.5, WATER), "bossHit"), "from the side");
  }
});
test("a glass ball in yellow: the flash goes into its own head, and it is dazed. No red comes, and every place is good. Water in the last half second washes the ball off", () => {
  const throwIt = (wet: number) => {
    const g = at("boss", PLACE), b = g.s.boss!; g.s.slots = [{ kind: "ornament", skin: 0 }, null, null] as typeof g.s.slots; g.run(9, IDLE, () => b.act === "yellow"); moveTo(g.w, 0, 0);
    if (wet) g.run(wet, WATER); const ev = g.run(0.1, press({ slots: [true, false, false] })); ev.push(...g.run(1.8, IDLE, () => b.act === "mirror" || b.act === "red")); return { ...g, b, ev };
  };
  const g = throwIt(0); assert.equal(g.b.act, "mirror"); assert.ok(has(g.ev, "mirror")); assert.ok(!has(g.run(3, IDLE, () => g.b.act === "dazed"), "bossAttack")); moveTo(g.w, 6, -1); assert.ok(has(g.run(3, WATER, () => g.b.act === "hurt"), "bossHit")); assert.equal(g.s.hearts, g.s.maxHearts);
  assert.notEqual(throwIt(0.3).b.act, "mirror");
});
test("the pictures: hands off until it worked once in this stage, then the open lamp, and hands off again for whoever was caught", () => {
  for (const stage of [0, 1, 2]) {
    const g = at("boss", PLACE), b = g.s.boss!; if (stage) { b.stage = stage; light.forget!(g.w); } g.s.slots = [null, null, null]; g.run(9, IDLE, () => b.act === "yellow"); g.run(0.1); assert.equal(g.s.tip, "off", `stage ${stage + 1}`);
    g.run(9, IDLE, () => b.act === "green"); g.run(0.1); assert.equal(g.s.tip, "go"); moveTo(g.w, 0, -1); g.run(3, WATER, () => b.act === "hurt"); if (b.stage !== stage) continue; g.run(1); g.s.slots = [null, null, null];
    g.run(9, IDLE, () => b.act === "yellow"); g.run(0.1); assert.equal(g.s.tip ?? null, null); g.run(9, IDLE, () => b.act === "red"); g.s.rocket.safe = 0; g.run(2, WATER, () => b.act === "idle"); g.run(9, IDLE, () => b.act === "yellow"); g.run(0.1); assert.equal(g.s.tip, "off");
  }
});
test("whoever has a glass ball sees that picture in yellow, after hands off has worked", () => {
  const g = at("boss", PLACE), b = g.s.boss!; g.s.slots = [{ kind: "ornament", skin: 0 }, null, null] as typeof g.s.slots; g.run(9, IDLE, () => b.act === "green"); g.run(9, IDLE, () => b.act === "yellow"); g.run(0.1); assert.equal(g.s.tip, "ball"); assert.equal(g.s.right, 0);
});
test("a held button never wins: every red has its flash, with and without help after two lost fights", () => {
  for (const losses of [0, 2]) for (const input of [WATER, FIRE]) {
    const g = at("boss", { ...PLACE, losses }), hearts = g.s.maxHearts; const ev = g.run(150, input, () => g.s.phase !== "boss"); assert.equal(g.s.hearts, 0); assert.equal(count(ev, "bossHit"), 0); assert.ok(hearts >= 3);
  }
});
test("no picture begins while its hand is up", () => {
  const g = at("boss", PLACE); let tip = g.s.tip; g.run(60, () => { g.s.hearts = g.s.maxHearts; if (g.s.tip && !tip) assert.ok(!warns(g.w), `${g.s.tip}`); tip = g.s.tip; return IDLE; });
});
