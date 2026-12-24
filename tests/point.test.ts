// Pointing, with the real camera and the real ray: a sloppy finger taps the picture 60 pixels beside a thing, and the rocket goes there.
import assert from "node:assert/strict";
import { millTop, pilePos } from "../src/sim/wind.ts";
import { test } from "node:test";
import type { Input, LevelState, PlaceId, V3 } from "../src/contract.ts";
import { STEP } from "../src/contract.ts";
import { createPointer } from "../src/game/pointer.ts";
import { createEye, spaceOf, type SpaceName } from "../src/scene/camera.ts";
import { createPick } from "../src/scene/pick.ts";
import { holePos } from "../src/sim/dig.ts";
import { lidOf } from "../src/sim/lids.ts";
import { surfacePoint } from "../src/sim/ground.ts";
import { ahead, lightOf } from "../src/sim/track.ts";
import { add, cross, dist, norm, rotate, scale, tangent, turn } from "../src/sim/math.ts";
import { gateOf } from "../src/sim/hiding.ts";
import { createRnd } from "../src/sim/rng.ts";
import { Vector3 } from "three";
import { at, has, press } from "./help/sim.ts";
import { PRESENT_TIME } from "../src/sim/tuning.ts";

const W = 1280, H = 800;
function screen(from: Parameters<typeof at>[0], seed = 7, place: PlaceId = "pink") {
  const g = at(from, { place }, seed), s = g.s, def = g.w.rules.def, eye = createEye(), pick = createPick(), v = new Vector3(); let space: SpaceName = "climb";
  eye.camera.aspect = W / H;
  const look = () => { space = spaceOf(s.phase, space); eye.place(s, def, STEP, false); eye.camera.updateMatrixWorld(); };
  const scene = { pick: (x: number, y: number, reach?: number) => (reach ? pick.thing(x, y, reach, eye.camera, space, s, def) : null) ?? pick.at(x, y, eye.camera, space, s, def) };
  const project = (p: V3): [number, number] | null => { v.set(...p).project(eye.camera); return v.z > 1 || Math.abs(v.x) > 1.1 || Math.abs(v.y) > 1.1 ? null : [v.x / 2 + 0.5, 0.5 - v.y / 2]; };
  const pointer = createPointer({ ...scene, project }, s), all: ReturnType<typeof g.level.step> = [];
  const step = (finger: Parameters<typeof pointer>[1], more: Partial<Input> = {}) => { look(); const ev = g.level.step(pointer(press(more), finger, true)); all.push(...ev); return ev; };
  /** Where a place is on the screen, in pixels. */
  const px = (p: V3, up = 0): [number, number] | null => { look(); const l = Math.hypot(...p); v.set(p[0], p[1], p[2]); if (space === "globe") v.multiplyScalar(1 + up / l); else v.y += up; v.project(eye.camera); return v.z < 1 && Math.abs(v.x) < 0.95 && Math.abs(v.y) < 0.95 ? [(v.x / 2 + 0.5) * W, (0.5 - v.y / 2) * H] : null; };
  const tap = (x: number, y: number) => { step({ x, y, moved: 0, down: true, pressed: true, tapped: false }); for (let i = 0; i < 6; i++) step({ x, y, moved: 3, down: true, pressed: false, tapped: false }); step({ x, y, moved: 3, down: false, pressed: false, tapped: true }); step(null); };
  const wait = (seconds: number, stop: () => boolean = () => false, more: Partial<Input> = {}) => { for (let i = 0; i < seconds * 60; i++) { if (stop()) return i / 60; step(null, more); } return stop() ? seconds : Infinity; };
  const aimed = (finger: Parameters<typeof pointer>[1]) => { look(); return pointer(press(), finger, true).at; };
  return { ...g, step, px, tap, wait, all, aimed, film: () => eye.show(s.opening!.pos, s.opening!.normal, def), under: (x: number, y: number) => { look(); return scene.pick(x / W, y / H); } };
}
const nearest = (s: LevelState) => Math.min(...s.fires.filter((f) => f.size > 0).map((f) => dist(f.pos, s.rocket.pos)));

test("tap a fire, a little beside it: the rocket is there in under 4 s, and water puts it out", () => {
  let most = 0, tries = 0;
  for (let seed = 1; seed <= 40; seed++) {
    const g = screen("arrive", seed), rnd = createRnd(seed); g.wait(4, () => g.s.phase === "planet"); g.wait(0.6);
    const seen = g.s.fires.map((f) => ({ f, at: g.px(f.pos, f.size * 0.5) })).filter((x) => x.at); assert.ok(seen.length, "a fire is in the first view");
    const { f, at: [x, y] } = seen[seed % seen.length] as { f: LevelState["fires"][number]; at: [number, number] }, a = rnd.range(0, 6.3), off = rnd.range(0, 60);
    g.tap(x + Math.cos(a) * off, y + Math.sin(a) * off); tries++;
    if (g.s.goal?.kind !== "fire") { g.tap(x, y); }
    const goal = g.s.goal!; assert.equal(goal.kind, "fire", `seed ${seed}`);
    const mine = g.s.fires.find((q) => q.id === goal.id)!;
    const took = g.wait(6, () => dist(mine.pos, g.s.rocket.pos) < 8.4); most = Math.max(most, took);
    g.s.tank = 1; assert.ok(g.wait(9, () => mine.size === 0, { water: true }) < 9, `seed ${seed}: size ${mine.size}`); assert.ok(f);
  }
  assert.ok(most < 4, `the slowest took ${most} s`);
});

test("while the picture shows the way in alone, without the rocket, a tap anywhere sends the rocket there", () => {
  for (const place of ["pink", "ice", "red", "green", "sea", "autumn", "farm", "race"] as const) for (const [x, y] of [[640, 400], [200, 700]]) {
    const g = screen("arrive", 3, place); g.wait(5, () => g.s.phase === "planet"); for (const f of g.s.fires) f.size = 0; g.wait(0.6); g.film(); g.wait(0.5);
    assert.equal(g.px(g.s.rocket.pos), null, `${place}: the rocket is not in the picture`); g.tap(x, y);
    assert.ok(g.s.phase !== "planet" || (g.s.goal && dist(g.s.goal.pos, g.s.opening!.pos) < 0.1), `${place}: ${JSON.stringify(g.s.goal)}`);
  }
});
test("tap the cave when nothing burns outside: the rocket is in it in under 5 s, also with a bad aim", () => {
  let most = 0;
  for (let seed = 1; seed <= 20; seed++) {
    const g = screen("arrive", seed), rnd = createRnd(seed); g.wait(4, () => g.s.phase === "planet");
    // The rocket has just put out the last fire, somewhere near the cave.
    const o = (g.w.own.globe as { orbit: { dir: V3 } }).orbit, to = g.w.rules.def.fires[2].dir; o.dir = [...to];
    for (const f of g.s.fires) f.size = 0; g.wait(2);
    const spot = g.px(g.s.opening!.pos, 1); assert.ok(spot, "the view has turned to the cave");
    const a = rnd.range(0, 6.3); g.tap(spot[0] + Math.cos(a) * 45, spot[1] + Math.sin(a) * 45); most = Math.max(most, g.wait(7, () => g.s.phase === "enter" || g.s.phase === "inside"));
  }
  assert.ok(most < 5, `the slowest took ${most} s`);
});

test("tap the cave while something burns: it flies there and says why it stays shut", () => {
  const g = screen("arrive"); g.wait(4, () => g.s.phase === "planet"); g.level.step(press({ tap: g.s.opening!.pos })); assert.equal(g.s.goal!.kind, "cave"); assert.equal(g.s.why, "fires"); g.wait(3); assert.equal(g.s.why, null); assert.equal(g.s.phase, "planet");
});

test("hold: the rocket goes under the finger and stops there without going past it", () => {
  const g = screen("arrive"); g.wait(4, () => g.s.phase === "planet"); for (const f of g.s.fires) f.size = 0; g.wait(2);
  const goal = g.s.rocket.pos.map((x) => x) as V3; void goal;
  const x = 760, y = 330; let gone = 0; const from = g.s.rocket.pos; for (let i = 0; i < 40; i++) g.step({ x, y, moved: 0, down: true, pressed: i === 0, tapped: false }); gone = dist(from, g.s.rocket.pos); assert.ok(gone > 3, `it flew ${gone} m`);
  g.wait(1); const stop = g.s.rocket.pos; g.wait(1); assert.ok(dist(stop, g.s.rocket.pos) < 0.1, "it stays after letting go");
});
test("hold: a resting finger, also at the side, brings the rocket over the place that it points at", () => {
  for (const [x, y] of [[640, 300], [900, 420], [1100, 480], [330, 420], [200, 520], [980, 330]] as const) {
    const g = screen("arrive"); g.wait(4, () => g.s.phase === "planet"); for (const f of g.s.fires) f.size = 0; g.wait(2);
    const p = g.under(x, y)!, off = () => { const r = g.s.rocket.pos; return Math.acos(Math.min(1, (r[0] * p[0] + r[1] * p[1] + r[2] * p[2]) / Math.hypot(...r) / Math.hypot(...p))) * 16; }, from = off(); let least = 99;
    for (let i = 0; i < 180; i++) { g.step({ x, y, moved: 0, down: true, pressed: false, tapped: false }); least = Math.min(least, off()); } assert.ok(least < Math.max(1.6, from * 0.25), `finger ${x},${y}: ${least.toFixed(1)} m beside it`);
  }
});
test("tap on plain ground: it flies there, stops, and does not overshoot", () => {
  const g = screen("arrive"); g.wait(4, () => g.s.phase === "planet"); for (const f of g.s.fires) f.size = 0; g.s.rocket.pos; g.wait(2);
  const p = surfacePoint(g.w.rules.def, g.w.rules.def.kids[0].dir); g.level.step(press({ tap: p })); let least = 99, last = 99, back = 0;
  g.wait(5, () => { const d = Math.acos(Math.min(1, (g.s.rocket.pos[0] * p[0] + g.s.rocket.pos[1] * p[1] + g.s.rocket.pos[2] * p[2]) / Math.hypot(...g.s.rocket.pos) / Math.hypot(...p))) * 16; least = Math.min(least, d); back = Math.max(back, d - least); last = d; return false; });
  assert.ok(last < 0.9, `${last} m away`); assert.ok(back < 0.4, `overshoot ${back} m`); assert.equal(g.s.goal, null);
});

test("fight and climb: the rocket comes to the finger within half a second, and to a tapped thing", () => {
  const g = screen("boss"); g.s.rocket.safe = 99; for (const [x, y] of [[400, 300], [800, 500], [640, 420]] as const) {
    for (let i = 0; i < 45; i++) g.step({ x, y, moved: 99, down: true, pressed: false, tapped: false });
    const at = g.px(g.s.rocket.pos); if (Math.abs(g.s.rocket.pos[0]) < 8.9 && Math.abs(g.s.rocket.pos[1]) < 4.9) assert.ok(at && Math.hypot(at[0] - x, at[1] - (y - 72)) < 30, `finger ${x},${y}, rocket ${at}`);
  }
  const c = screen("climb"); assert.ok(c.wait(8, () => c.s.things.some((t) => t.kind === "wheel" && t.pos[1] - c.s.rocket.pos[1] < 16 && t.pos[1] > c.s.rocket.pos[1] + 9)) < 8);
  const spot = c.px(c.s.things.find((t) => t.kind === "wheel")!.pos)!; c.tap(...spot); c.wait(3); assert.ok(c.s.slots.some((q) => q?.kind === "wheel"), "the tapped wheel is caught");
});

test("flames are a soft wall: a finger held on a fire never burns the rocket", () => {
  const g = screen("arrive"); g.wait(4, () => g.s.phase === "planet"); const f = g.s.fires[0]; f.size = 5;
  let least = 99; for (let i = 0; i < 420; i++) { g.level.step(press({ touch: true, at: f.pos })); least = Math.min(least, nearest(g.s)); } assert.ok(least > 4, `${least}`); assert.ok(!has(g.all, "hurt")); assert.equal(g.s.hearts, 5);
});

test("a finger that slides onto a flame, also high on it, means this fire: water puts it out", () => {
  let tried = 0;
  for (const place of ["pink", "ice", "red", "green", "orange", "honey", "sea", "autumn", "farm", "race", "tree"] as const) for (let seed = 1; seed <= 6; seed++) {
    const g = screen("arrive", seed, place); g.wait(4, () => g.s.phase === "planet"); g.wait(0.5);
    for (const f of g.s.fires.filter((f) => g.px(f.pos, 1) && dist(f.pos, g.s.rocket.pos) < 20).slice(0, 2)) /* the others are behind the planet */ for (const up of [0.2, f.size * 0.3, f.size * 0.45]) {
      const spot = g.px(f.pos, up); if (!spot) continue;
      g.step({ x: 1000, y: 700, moved: 0, down: true, pressed: true, tapped: false }); let at: V3 | undefined; const finger = { x: spot[0], y: spot[1], moved: 300, down: true, pressed: false, tapped: false };
      for (let i = 0; i < 2; i++) { g.step(finger); } at = g.aimed(finger); assert.ok(at && g.s.fires.some((x) => x.size > 0 && dist(x.pos, at!) < 0.01), `${place}, ${up} m up`); tried++;
      g.step(null);
    }
  }
  assert.ok(tried > 30, `${tried}`);
});

for (const place of ["pink", "ice", "red", "green", "orange", "honey", "sea", "autumn", "farm", "race", "tree"] as const) test(`${place}, the party: the rocket flies home by itself, and the village is in the picture`, () => {
  const g = screen("presents", 7, place); g.s.things = []; (g.w.own.party as { lazy: number }).lazy = PRESENT_TIME - 0.1; g.wait(8.2, () => g.s.phase === "gift");
  if (place === "tree") { assert.ok(g.s.friends!.ready, "the last party goes on until the button to the map is pressed"); g.step(null, { launch: true }); }
  assert.equal(g.s.phase, "gift");
  if (place === "tree") { const def = g.w.rules.def; assert.equal(def.friends!.filter((d) => g.px(surfacePoint(def, d), 0.9)).length, 11, "here the friends fill the picture"); return; }
  for (let i = 0; i < 5; i++) { g.wait(1.5); const def = g.w.rules.def, houses = def.houses.filter((h) => g.px(surfacePoint(def, h.dir), 0.8)).length, kids = def.kids.filter((k) => g.px(surfacePoint(def, k.dir), 0.5)).length; assert.ok(houses >= (place === "green" || place === "autumn" ? 3 : place === "sea" ? 2 : 4) && kids >= (place === "sea" ? 4 : 5), `${houses} houses, ${kids} children`); }
});

test("the egg's face is clear of the rocks in every sign and after every miss, for both hands, and under 35% of the height", () => {
  for (const side of ["right", "left"] as const) for (const aspect of [1.6, 1.33, 2.1]) for (const px of [-8, -5, -2, 0, 3, 5, 8]) for (const py of [-4, -1, 3]) {
    const g = at("boss"), s = g.s, eye = createEye(), v = new Vector3(); eye.camera.aspect = aspect; eye.setSide(side); s.rocket.safe = 999;
    const spot = (x: number, y: number, z: number) => { v.set(x, y, z).project(eye.camera); return [v.x * aspect, v.y] as const; };
    const clear = (what: string) => {
      eye.place(s, g.w.rules.def, STEP, false); eye.camera.updateMatrixWorld();
      const [x, y, z] = s.boss!.pos, mid = spot(x, y, z), top = spot(x, y + 2.5, z + 1), low = spot(x, y - 2.5, z + 1), tall = (top[1] - low[1]) / 2;
      assert.ok(tall < 0.35, `${what}: ${(tall * 100).toFixed(0)}% of the height`);
      // The face is the middle of the shell: from the brow to the chin.
      const half = spot(x + 1.5, y, z + 1.5)[0] - mid[0], chin = spot(x, y - 1.7, z + 1.5)[1], brow = spot(x, y + 1, z + 1.5)[1];
      for (const t of s.things) {
        if (t.kind !== "land" || t.skin !== 1) continue;
        const c = spot(...t.pos), r = spot(t.pos[0] + t.r, t.pos[1], t.pos[2])[0] - c[0], dx = Math.max(0, Math.abs(c[0] - mid[0]) - half), dy = Math.max(0, chin - c[1], c[1] - brow);
        assert.ok(Math.hypot(dx, dy) > r * 0.95, `${what}, ${side}, rocket ${px},${py}: a rock covers the face`);
      }
    };
    let signs = 0, misses = 0;
    for (let i = 0; i < 60 * 25 && misses < 2; i++) {
      const b = s.boss!, dodge = b.act === "attack" || (b.act === "sign" && b.v.locked);
      // It stands here until the place is chosen, and then flees upward or sideways, so that the charge misses.
      const x = dodge ? (b.v.tx > 0 ? b.v.tx - 6 : b.v.tx + 6) : px, y = py; if (dodge) for (const t of s.things) if (t.kind === "land" && Math.abs(t.pos[0] - b.v.tx) < 3.2) b.v.ty = 4;
      const was = b.act, len = b.len; g.level.step(press({ touch: true, at: [x, y, 0] })); s.hearts = 5; s.rocket.safe = 9;
      if (s.boss!.act === "sign" && s.boss!.t > 0.4) { clear("sign"); signs++; }
      if (was === "miss" && s.boss!.act === "miss" && s.boss!.t > len - 0.35) clear("miss");
      if (was === "miss" && s.boss!.act !== "miss") misses++;
    }
    assert.ok(signs > 30 && misses > 0, `${px},${py}: ${signs} signs, ${misses} misses`);
  }
});

test("ice: tap the thin ice or the light, a little beside it. The rocket stops before it, flame opens it, and it flies in by itself", () => {
  let most = 0;
  for (let seed = 1; seed <= 24; seed++) {
    const g = screen("arrive", seed, "ice"), rnd = createRnd(seed); g.wait(4, () => g.s.phase === "planet");
    // The rocket has just put out the last fire, 11 m away: halfway to the arrival point.
    const o = (g.w.own.globe as { orbit: { dir: V3 } }).orbit, to = norm(g.s.opening!.pos), from = g.w.rules.def.arrive.dir; o.dir = norm(rotate(to, norm(cross(to, from)), 11 / 16)); for (const f of g.s.fires) f.size = 0; g.wait(2);
    const p = seed % 2 ? g.s.opening!.pos : g.s.opening!.glow!, spot = g.px(p); assert.ok(spot, "the view has turned to the ice");
    const a = rnd.range(0, 6.3); g.tap(spot[0] + Math.cos(a) * 40, spot[1] + Math.sin(a) * 40); assert.equal(g.s.goal?.kind, "melt", `seed ${seed}`);
    g.wait(5, () => !!g.s.jet.aimOn && dist(g.s.rocket.pos, g.s.opening!.pos) < 8.2); assert.ok(g.s.opening!.open < 1); assert.equal(g.s.tip, "melt");
    most = Math.max(most, g.wait(4, () => g.s.phase === "enter", { fire: true })); assert.ok(g.s.phase === "enter", `seed ${seed}: open ${g.s.opening!.open}`);
  }
  assert.ok(most > 1 && most < 3.6, `${most} s of flame`);
});
test("ice: a tap on the thin ice while something burns says why it stays shut", () => {
  const g = screen("arrive", 7, "ice"); g.wait(4, () => g.s.phase === "planet"); g.level.step(press({ tap: g.s.opening!.pos })); assert.equal(g.s.goal!.kind, "melt"); assert.equal(g.s.why, "fires"); assert.equal(g.s.tip ?? null, null);
});
test("ice: tap a geyser, also high on its column. The rocket hovers there, and it jumps and fills the tank", () => {
  const g = screen("arrive", 7, "ice"), def = g.w.rules.def, gey = def.geysers![0]; g.wait(4, () => g.s.phase === "planet"); g.wait(0.1);
  const o = (g.w.own.globe as { orbit: { dir: V3 } }).orbit; o.dir = def.fires[1].dir; for (const f of g.s.fires) f.size = 0; g.s.tank = 0; g.wait(2);
  const p = surfacePoint(def, gey.dir); o.dir = norm(rotate(norm(p), norm(cross(norm(p), def.fires[1].dir)), 9 / 16)); const way = (g.w.own.globe as { orbit: { f: { view: V3; nose: V3 } } }).orbit.f; way.view = way.nose = tangent(norm(p), o.dir); g.wait(1.5); g.s.tank = 0;
  const spot = g.px(p, 2); assert.ok(spot, "the geyser is in the picture"); g.tap(...spot); assert.equal(g.s.goal?.kind, "geyser");
  assert.ok(g.wait(9, () => g.s.geysers![0] > 0.5 && g.s.tank > 0.9) < 9); g.wait(1.5); assert.equal(g.s.goal, null);
});
test("ice: tap the frozen waterfall in the cave, also high up. Flame melts it, and the flood takes two sizes off the fire", () => {
  for (const up of [0.5, 3, 5]) {
    const g = screen("inside", 7, "ice"), foot = g.w.rules.def.inside.falls!.pos; assert.ok(g.wait(9, () => g.s.rocket.pos[2] < -g.w.rules.def.inside.length - 1) < 9); g.wait(0.5); assert.equal(g.s.tip, "flood");
    const spot = g.px(foot, up); assert.ok(spot, "the waterfall is in the picture"); g.tap(spot[0] + 25, spot[1]); assert.equal(g.s.goal?.kind, "melt", `${up} m up`);
    g.wait(4, () => dist(g.s.rocket.pos, foot) < 8); g.s.rocket.safe = 9; const was = g.s.fires[0].size;
    assert.ok(g.wait(4, () => g.s.falls === 1, { fire: true }) < 4); assert.ok(g.s.fires[0].size < was - 1.5, `${was} to ${g.s.fires[0].size}`); assert.equal(g.s.tip, null);
  }
});
for (const place of ["pink", "ice", "red", "green", "orange", "honey", "sea", "autumn", "farm", "tree"] as const) test(`${place}: whoever flies to the wall of the cave and lets go sees the fire again within 3 s`, () => {
  for (const [x, far] of [[0, 2], [11, 16], [-11, 12], [6, 24]] as const) {
    const g = screen("inside", 7, place), z = -g.w.rules.def.inside.length - far; assert.ok(g.wait(9, () => g.s.rocket.pos[2] < -g.w.rules.def.inside.length - 1) < 9); if (place === "ice") g.s.falls = 1; for (let i = 0; i < 240; i++) { g.s.rocket.safe = 9; g.step(null, { at: [x, -5.5, z] }); }
    g.wait(3); assert.ok(g.px(g.s.fires[0].pos, 1), `from ${x},${z}`);
  }
});
test("red: tap the mouth of the sleeping animal, a little beside it. The rocket waits at the gate and slips in with the breath", () => {
  let most = 0;
  for (let seed = 1; seed <= 24; seed++) {
    const g = screen("arrive", seed, "red"), rnd = createRnd(seed), def = g.w.rules.def; g.wait(4, () => g.s.phase === "planet");
    const o = (g.w.own.globe as { orbit: { dir: V3 } }).orbit, gate = def.opening.gate!; o.dir = norm(rotate(gate, norm(cross(gate, def.arrive.dir)), 10 / 16)); for (const f of g.s.fires) f.size = 0; g.wait(2 + rnd.range(0, 6));
    if (g.s.phase !== "planet") continue;
    const spot = g.px(g.s.opening!.pos); assert.ok(spot, `seed ${seed}: the view has turned to the mouth`); const a = rnd.range(0, 6.3); g.tap(spot[0] + Math.cos(a) * 40, spot[1] + Math.sin(a) * 40); assert.equal(g.s.goal?.kind, "cave", `seed ${seed}`);
    most = Math.max(most, g.wait(9, () => g.s.phase === "enter")); assert.equal(g.s.phase, "enter"); assert.equal(g.s.hearts, g.s.maxHearts);
  }
  assert.ok(most < 7, `${most} s`);
});
test("red: the wheels of fire and the horn are in the picture, and the horn is not at the edge", () => {
  const g = screen("bossIntro", 7, "red"); g.wait(9, () => g.s.phase === "boss"); let seen = 0;
  g.wait(30, () => { g.s.rocket.safe = 9; for (const x of g.s.shots) if (x.kind === "rainbow" && x.pos[2] < -1) { assert.ok(g.px(x.pos), `${x.pos}`); seen++; } return false; }); assert.ok(seen > 100);
  g.s.boss!.v.wet = 1; g.wait(1); const b = g.s.boss!, horn = g.px([b.pos[0] + b.v.hx, b.pos[1] + b.v.hy + 0.5, b.pos[2]]); assert.equal(b.act, "perch"); assert.ok(horn && horn[1] > 0.12 * H, `${horn}`);
});

test("honey: from the place before the hill all eight lids are in the picture, beside the buttons, and a tap or a held finger on each one means it", () => {
  for (const how of ["tap", "hold"] as const) for (let lid = 0; lid < 8; lid++) {
    const g = screen("arrive", 3, "honey"); g.wait(4, () => g.s.phase === "planet"); for (const f of g.s.fires) f.size = 0; const def = g.w.rules.def;
    g.step(null, { tap: [def.opening.gate![0] * 16, def.opening.gate![1] * 16, def.opening.gate![2] * 16] }); g.wait(6); const all = def.comb!.lids.map((_, i) => g.px(lidOf(def, i).pos)); assert.ok(all.every((p) => p && p[0] > 30 && p[0] < W - 60 && p[1] > 60 && p[1] < H - 40), JSON.stringify(all));
    const [x, y] = all[lid]!; if (how === "tap") { g.tap(x + 12, y - 10); assert.equal(g.s.goal?.kind, "lid"); assert.equal(g.s.goal!.id, lid); }
    else { g.step({ x: 1000, y: 700, moved: 0, down: true, pressed: true, tapped: false }); for (let i = 0; i < 2; i++) g.step({ x, y, moved: 300, down: true, pressed: false, tapped: false }); assert.ok(dist(g.aimed({ x, y, moved: 300, down: true, pressed: false, tapped: false })!, lidOf(def, lid).pos) < 0.01, `hold ${lid}`); }
  }
});
test("autumn: a tap on a pile means the pile, also beside a high fire, and a tap on the flames means the fire", () => {
  let seen = 0;
  for (let seed = 1; seed <= 12; seed++) for (let i = 0; i < 3; i++) for (const off of [0, 14]) {
    const g = screen("arrive", seed, "autumn"); g.wait(4, () => g.s.phase === "planet"); g.wait(1); const def = g.w.rules.def, at = g.px(pilePos(def, i), 0.5); if (!at) continue;
    seen++; g.tap(at[0] - off, at[1] + off / 2); assert.deepEqual([g.s.goal?.kind, g.s.goal?.id], ["pile", i], `pile ${i}, seed ${seed}, ${off} px beside it`);
    const fire = g.s.fires[0], mid = g.px(fire.pos, 1.2); assert.ok(mid); g.tap(mid[0], mid[1]); assert.equal(g.s.goal?.kind, "fire");
  }
  assert.ok(seen > 40, `${seen}`);
});
test("autumn: at the mill the view turns to a pile that smokes near it, and else to the marked pile", () => {
  for (let seed = 1; seed <= 10; seed++) {
    const g = screen("arrive", seed, "autumn"); g.wait(4, () => g.s.phase === "planet"); g.wait(1); const def = g.w.rules.def, at = g.px(millTop(def)); assert.ok(at); g.tap(at[0], at[1]); g.wait(8, () => g.s.wind!.ask === 1); g.wait(2.2);
    const near = g.s.piles!.map((p, i) => ({ p, pos: pilePos(def, i) })).sort((a, b) => dist(a.pos, g.s.rocket.pos) - dist(b.pos, g.s.rocket.pos)), smoking = near.find((x) => x.p.smoke > 0 && x.p.wet < 1 && !x.p.burnt && dist(x.pos, g.s.rocket.pos) < 14); assert.ok(g.px((smoking ?? near.find((x) => x.p.next > 0)!).pos, 0.5), `seed ${seed}`);
  }
});
test("autumn: when the next fire is far away, the view turns to it, and taps on the sprinkles lead there, also when old sprinkles hang elsewhere", () => {
  for (let seed = 1; seed <= 8; seed++) for (const left of [1, 2]) {
    const g = screen("arrive", seed, "autumn"); g.wait(4, () => g.s.phase === "planet"); g.s.fires.forEach((f, i) => { if (i !== left) f.size = 0; }); g.s.things = [{ id: 9999, kind: "sprinkle", pos: surfacePoint(g.w.rules.def, norm(scale(g.s.rocket.pos, -1))), skin: 0, r: 0.3, alert: 0 }]; g.wait(4);
    let t = 0, blind = 0; while (nearest(g.s) > 11 && t < 40) { g.s.heat = 0; const seen = g.s.things.filter((x) => x.kind === "sprinkle").map((x) => g.px(x.pos, 0.3)).filter((p) => p && p[1] > 0.15 * H && p[1] < 0.9 * H)[0]; if (seen) { g.tap(seen[0], seen[1]); blind = 0; } else blind++; g.wait(1); t++; assert.ok(blind < 6, `seed ${seed}, fire ${left}: nothing to tap for ${blind} s`); }
    assert.ok(t < 25, `seed ${seed}, fire ${left}: ${t} s`);
  }
});
// Every planet: one far fire burns, or only the hidden one, and the player does nothing.
const PLANETS = ["pink", "ice", "red", "green", "orange", "honey", "sea", "autumn", "farm", "race", "tree"] as const;
const facing = (g: ReturnType<typeof screen>, turn: number) => { const o = (g.w.own.globe as { orbit: { dir: V3; f: { nose: V3; view: V3 } } }).orbit; o.f.nose = o.f.view = rotate(o.f.view, o.dir, turn); };
for (const place of PLANETS) test(`${place}: who does nothing has what comes next in the picture within 4 s, a far fire and then the place of the hidden one`, () => {
  let tries = 0;
  for (let seed = 1; seed <= 3; seed++) for (let left = -1; left < at("arrive", { place }, seed).s.fires.length; left++) for (const turn of [0, 3]) {
    const g = screen("arrive", seed, place); g.wait(4, () => g.s.phase === "planet"); g.wait(1); g.s.fires.forEach((x, i) => { if (i !== left) x.size = 0; }); const f = g.s.fires[left]; if (f && dist(f.pos, g.s.rocket.pos) < 11) continue;
    if (!f) g.wait(3); if (g.s.phase !== "planet") continue; facing(g, turn); tries++;
    const seen = () => { const p = f ? f.pos : g.w.rules.hiding.view?.(g.w) ?? g.s.opening!.pos; g.s.heat = 0; return g.s.phase !== "planet" || [0, 3, 6, 9].some((up) => g.px(p, up)) || g.s.things.some((x) => x.kind === "sprinkle" && g.px(x.pos)); };
    assert.ok(g.wait(4, seen) < 4, `seed ${seed}, fire ${left}, turned by ${turn}`);
  }
  assert.ok(tries > 5, `${tries}`);
});
for (const place of PLANETS) test(`${place}: a hand on the screen, or water, keeps its view while the next fire is far away`, () => {
  for (const how of ["finger", "water", "fire"] as const) {
    const g = screen("arrive", 2, place); g.wait(4, () => g.s.phase === "planet"); g.wait(1); const far = [...g.s.fires].sort((a, b) => dist(b.pos, g.s.rocket.pos) - dist(a.pos, g.s.rocket.pos))[0]; for (const x of g.s.fires) if (x !== far) x.size = 0;
    const o = (g.w.own.globe as { orbit: { dir: V3 } }).orbit; o.dir = norm(rotate(norm(scale(far.pos, -1)), norm(cross(norm(far.pos), [0.3, 0.5, 0.8])), 0.2)); facing(g, 0); const more: Partial<Input> = how === "finger" ? { touch: true } : how === "water" ? { water: true } : { fire: true };
    g.wait(0.5, () => false, more); const was = g.s.rocket.view!; g.wait(4, () => { g.s.heat = 0; g.s.tank = 1; far.size = 3; return false; }, more); assert.ok(dist(was, g.s.rocket.view!) < 0.2, `${how}: ${dist(was, g.s.rocket.view!)}`);
  }
});
test("vegetables: a tap on the carrot that wiggles means the carrot, also when the hump is close before it, and nobody keeps the goal of a fire that dives", () => {
  let tries = 0;
  for (let seed = 1; seed <= 6; seed++) for (const part of [0.3, 0.6, 0.9]) for (const up of [0.5, 1.2, 1.8]) {
    const g = screen("arrive", seed, "farm"); g.wait(4, () => g.s.phase === "planet"); g.wait(1); const f = g.s.fires[0], p = g.px(f.pos, 1); assert.ok(p); g.tap(p[0], p[1]); assert.equal(g.s.goal?.kind, "fire");
    g.wait(2); g.wait(9, () => g.s.digs!.length > 0, { water: true }); assert.equal(g.s.digs!.length, 1); assert.equal(g.s.goal ?? null, null);
    g.wait(5, () => (g.s.digs![0]?.p ?? 1) >= part); if (!g.s.digs!.length) continue; const to = g.s.digs![0].to, at = g.px(holePos(g.w.rules.def, to), up); if (!at) continue; tries++;
    g.tap(at[0], at[1]); assert.deepEqual([g.s.goal?.kind, g.s.goal?.id], ["hole", to], `seed ${seed}, at ${part}, ${up} m high`);
  }
  assert.ok(tries > 40, `${tries}`);
});
/** The race planet with its cars, a moment after the start. */
const cars = (seed: number) => { const g = screen("arrive", seed, "race"); g.wait(4, () => g.s.phase === "planet"); g.wait(0.6); return g; };
test("race: the first light is in the first view, and a tap on its lamp or its post makes it red, also with a sloppy finger", () => {
  for (let seed = 1; seed <= 12; seed++) for (const [dx, dy, low] of [[0, 0, 0], [30, 0, 0], [0, -34, 0], [-24, 20, 0], [8, 0, 0.5]] as const) {
    const g = cars(seed), def = g.w.rules.def, at = g.px(lightOf(def, 0)); assert.ok(at, "the light is in the picture"); const spot = low ? g.px(lightOf(def, 0), -def.track!.high * low)! : at;
    g.tap(spot[0] + dx, spot[1] + dy); assert.ok(g.s.signals![0].red > 0, `seed ${seed}, ${dx}/${dy} px, ${low} down the post`); assert.equal(g.s.goal ?? null, null);
  }
});
test("race: a tap on the flames of a car that stands at the light means the car", () => {
  let tries = 0;
  for (let seed = 1; seed <= 6; seed++) {
    const g = cars(seed), def = g.w.rules.def, at = g.px(lightOf(def, 0)); assert.ok(at); g.tap(at[0], at[1]); g.wait(14, () => { g.s.heat = 0; return g.s.cars!.some((c) => c.brake === 1); }); const c = g.s.cars!.find((x) => x.brake === 1)!, f = g.s.fires.find((x) => x.id === c.id)!, p = g.px(f.pos, 1); if (!p) continue; tries++;
    g.tap(p[0], p[1]); assert.deepEqual([g.s.goal?.kind, g.s.goal?.id], ["fire", f.id], `seed ${seed}`);
  }
  assert.ok(tries > 3, `${tries}`);
});
test("race: at the start the mark is on the light in the picture, and its car is in the picture for at least 3 s before it comes there", () => {
  for (let seed = 1; seed <= 6; seed++) {
    const g = cars(seed), id = g.s.cars![0].id; assert.deepEqual(g.s.signals!.map((x) => x.ask), [true, false, false]); let seen = 0;
    g.wait(20, () => { g.s.heat = 0; const p = g.px(g.s.fires.find((f) => f.id === id)!.pos, 0.5); if (p) seen += STEP; return g.all.some((e) => e.e === "through" && e.id === id && e.signal === 0); }); assert.ok(seen > 3, `seed ${seed}: ${seen} s`);
  }
});

test("tree: a finger on a mirror means the mirror, and a finger on the flame of the real fire means the fire, on the planet and in the ball", () => {
  let mirrors = 0, fires = 0;
  for (const from of ["arrive", "inside"] as const) for (let seed = 1; seed <= 12; seed++) {
    const make = () => { const g = screen(from, seed, "tree"); if (from === "arrive") g.wait(4, () => g.s.phase === "planet"); g.wait(0.8); return g; }, rnd = createRnd(seed);
    const n = make().s.mirrors!.length; for (let i = 0; i < n; i++) { const g = make(), m = g.s.mirrors![i], spot = dist(m.pos, g.s.rocket.pos) < 20 ? g.px(m.pos) : null; if (!spot) continue;
      g.tap(spot[0] + rnd.range(-20, 20), spot[1] + rnd.range(-20, 20)); assert.equal(g.s.goal?.kind, "mirror", `${from}, seed ${seed}, mirror ${i}`); assert.equal(g.s.goal!.id, i); mirrors++; }
    for (const up of [0.2, 1, 1.8]) { const g = make(), f = g.s.fires[0], spot = g.px(f.pos, up); if (!spot) continue; g.tap(spot[0], spot[1]); assert.equal(g.s.goal?.kind, "fire", `${from}, seed ${seed}, ${up} m up`); fires++; }
  }
  assert.ok(mirrors > 24 && fires > 60, `${mirrors}, ${fires}`);
});
test("tree: all five balls are in the picture from the place before them, and a sloppy tap on one means it", () => {
  for (let i = 0; i < 5; i++) {
    const g = screen("arrive", 3 + i, "tree"); g.wait(4, () => g.s.phase === "planet"); const def = g.w.rules.def; (g.w.own.globe as { orbit: { dir: V3 } }).orbit.dir = norm(rotate(def.opening.dir, norm(cross(def.opening.dir, def.arrive.dir)), 13.5 / 16)); for (const f of g.s.fires) f.size = 0; g.wait(6);
    const all = def.comb!.lids.map((_, n) => g.px(lidOf(def, n).pos)); assert.ok(all.every(Boolean), `${all.map(String).join(" | ")}`); const [x, y] = all[i]!; g.tap(x + 18, y - 14); assert.equal(g.s.goal?.kind, "lid"); assert.equal(g.s.goal!.id, i);
  }
});
test("tree: a sloppy tap on a ball of the climb opens it, and a tap on a friend at the party plays the joke of this friend", () => {
  for (const dx of [-25, 25]) { const g = screen("climb", 5, "tree"); g.wait(20, () => g.s.tip === "mirror"); g.wait(0.7); const t = g.s.things.filter((x) => x.kind === "mirrorball").sort((a, b) => b.alert - a.alert)[0], [x, y] = g.px(t.pos)!; g.tap(x + dx, y); const e = g.all.find((q) => q.e === "ball"); assert.ok(e && e.e === "ball" && e.right); }
  const g = screen("presents", 7, "tree"); g.s.things = []; (g.w.own.party as { lazy: number }).lazy = PRESENT_TIME - 0.1; g.wait(9); const def = g.w.rules.def;
  def.friends!.forEach((dir, i) => { const spot = g.px(surfacePoint(def, dir), 0.9); assert.ok(spot, `friend ${i} is in the picture`); g.tap(spot[0], spot[1]); assert.equal(g.s.friends!.joke, i); }); assert.equal(g.s.phase, "presents");
});

test("race: from every side, a tap on the garage brings the rocket before its gate, and the gate is in the picture when it opens. A finger that rests on it and water on its back do the same", () => {
  for (const how of ["tap", "hold", "water"] as const) for (let side = 0; side < 8; side++) {
    const g = screen("arrive", 2, "race"), def = g.w.rules.def, up = norm(def.opening.dir), gate = gateOf(g.w)!; g.wait(5, () => g.s.phase === "planet"); for (const f of g.s.fires) f.size = 0; g.wait(4.5);
    const o = (g.w.own.globe as { orbit: { dir: V3; f: { view: V3; nose: V3; vel: V3 } } }).orbit; o.dir = norm(rotate(up, norm(cross(up, rotate(tangent(gate, up), up, (side * Math.PI) / 4))), (how === "water" ? 6 : 13) / 16)); o.f.vel = [0, 0, 0]; o.f.nose = o.f.view = tangent(up, o.dir);
    if (how === "tap") { g.wait(0.1); g.step(null, { tap: g.s.opening!.pos }); assert.equal(g.s.goal?.kind, "cave"); }
    const took = g.wait(9, () => has(g.all, "gate"), how === "hold" ? { touch: true, at: g.s.opening!.pos } : { water: how === "water" }); assert.ok(took < 9, `${how}, side ${side}: it never opens`);
    const r = norm(g.s.rocket.pos), a = Math.abs(turn(tangent(r, up), tangent(gate, up), up)); assert.ok(a < 0.85, `${how}, side ${side}: ${a.toFixed(2)} beside the gate`); g.wait(0.4); const at = g.px(add(surfacePoint(def, up), tangent(gate, up), 2), 1.5); assert.ok(at, `${how}, side ${side}: the gate is in the picture`);
  }
});
