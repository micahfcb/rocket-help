/** The burning planet: fly around it, put the fires out, find the way in to the hidden one. */
import type { Found, Input, V3 } from "../../contract.ts";
import { GLOBE_R, STEP } from "../../contract.ts";
import { lampOf, startBeam, stepBeam } from "../beam.ts";
import { ASK_R, markedPile, pileSpot, startWind, stepWind } from "../wind.ts";
import { digSpot, startHoles, stepDigs } from "../dig.ts";
import { beforePit, driveSpot, drives, hides, roadGoal, startCars, stepCars, wantsPit } from "../drive.ts";
import { lightFires, runs, stepFires, wetLines, wetRibbon } from "../fires.ts";
import { lean, settle } from "../fly.ts";
import { byHand } from "../goal.ts";
import { DOORS_R, GATE_R, gateOf } from "../hiding.ts";
import { facesHill, lidOf, onLids } from "../lids.ts";
import { MIRROR_R, mirrorSpot, startMirrors, stepMirrors } from "../mirrors.ts";
import { facesTown, faceTown } from "../search.ts";
import { backHeight, groundNormal, overLake, overSea, surfacePoint, windowOf } from "../ground.ts";
import { geyserNear, stepGeysers } from "../geysers.ts";
import { add, clamp01, cross, dot, ease, lerp, mix, norm, rotate, scale, smooth, tangent, turn } from "../math.ts";
import { easeOff, growFires, sprayFires } from "../spray.ts";
import { CHIMNEY, HEAT_TIME, HOUSE_RISK, HOUSE_TIME, REACH, SHOT_SPEED, TRAIL_AFTER, burnRadius } from "../tuning.ts";
import { go, hurt, lose, trigger, type PhaseRules, type World } from "../world.ts";
import { along, createOrbit, gather, lead, moveOrbit, orbitGround, type Orbit } from "./orbit.ts";

const ARRIVE_TIME = 2.8;
const ENTER_TIME = 1.8;
/** Metres along the ground from the way in, at which the rocket flies in by itself. */
export const ENTER_R = 6;
/** So near to the place before the open lid, the rocket flies in. */
const LID_IN = 2;
/** When nothing burns outside any more, the view turns to the way in for this long. */
const SHOW_TIME = 1.5;
/** The tank refills at once over a lake, and this far over its shore, in radians. */
const SHORE = 0.07;
/** From this far, in metres, sprinkles lead to what comes next. */
const LEADS = 11;
/** Seconds without a fire near, until they do, and until the view turns there. Nearer than HERE to the way in, there is nothing to turn to. */
const LEADS_AFTER = 1.2, HERE = 3;
/** Over the sea the held button empties the tank this much slower. */
export const SEA_DRAIN = 0.45;

/** Race track: the view rests on a light that is this near, in metres. */
const LOOKS = 14;
/** Race track: only who flies into the flames this fast is burnt, in metres per second. */
const INTO = 3;
/** A shot finds the present from this far, and this far beside the nose (radians). */
const SHOT_FAR = 15, SHOT_SIDE = 1.1;

type Globe = { orbit: Orbit; toys: Map<number, { dir: V3; heading: V3; left: number; /** Pink tree: the mirror that it hit last. */ rang?: number }>; quiet: number; show: number; /** Seconds since the player steered or sprayed, while what comes next is far away. */ still: number; /** Seconds without sprinkles that lead there. */ bare: number };

export const arrive: PhaseRules = {
  enter(w) {
    const s = w.s, def = w.rules.def;
    w.own.globe = { orbit: createOrbit(w), toys: new Map(), quiet: 0, show: 0, still: 0, bare: 0 } satisfies Globe;
    lightFires(w);
    const way = w.rules.hiding.start?.(w) ?? def.opening.dir;
    const { high, gate } = def.opening, pos = add(surfacePoint(def, way), way, high ?? 0);
    // A mouth and the present look along the ground, to the place where the rocket waits.
    s.opening = { pos, normal: gate ? tangent(gate, norm(way)) : groundNormal(def, way), smoke: 0.35, open: 0 };
    if (w.rules.hiding.place) s.opening = { ...s.opening, ...w.rules.hiding.place(w) };
    if (def.sleeper) s.breath = 0;
    if (def.sea) startBeam(w);
    if (def.wind) startWind(w);
    if (def.holes) startHoles(w, def.holes.length);
    if (def.track) startCars(w);
    if (def.mirrors) startMirrors(w);
    s.geysers = def.geysers?.map(() => 0);
    place(w, 0);
  },
  step(w, input) {
    place(w, w.s.t / ARRIVE_TIME);
    if (w.s.t >= ARRIVE_TIME || (input.launch && w.s.t > 0.5)) go(w, "planet");
  },
};

/** The rocket comes down from space and levels out over the arrival point. */
function place(w: World, p: number) {
  const s = w.s, { orbit: o } = w.own.globe as Globe, k = 1 - smooth(p), r = s.rocket;
  r.pos = add(scale(o.dir, o.height + 20 * k * k), o.f.view, -44 * k);
  r.nose = norm(add(o.f.nose, o.dir, -0.55 * k)); r.up = tangent(o.dir, r.nose);
  r.view = o.f.view; r.speed = lerp(3, 22, k); r.bank = 0;
}

export const planet: PhaseRules = {
  step(w, input) {
    const s = w.s, g = w.own.globe as Globe, o = g.orbit, ground = orbitGround(w, o);
    w.rules.hiding.aim?.(w, input);
    moveOrbit(w, o, input, easeOff(w, ground));
    w.drain = overSea(w.rules.def, o.dir, SHORE) ? SEA_DRAIN : 1;
    const dug = s.digs ? digSpot(w, input, ground) : null;
    const { touch, look: seen } = sprayFires(w, input, ground, !input.water && (overLake(w.rules.def, o.dir, SHORE) || geyserNear(w, o.dir)), s.digs ? dug : s.cars ? driveSpot(w, input, ground) : s.piles ? pileSpot(w, input) : (s.mirrors ? mirrorSpot(w, input, ground) : null) ?? w.rules.hiding.spot?.(w));
    w.drain = 1;
    // Before the mouth the nose looks into it. On the race track the view rests on the light with the mark, or on the car that stands there: it never runs after a car.
    const way = w.rules.def.opening.gate, gate = w.rules.def.opening.kind === "mouth" ? way : undefined, road = s.cars && !input.water && !input.fire ? roadGoal(w) : null, light = road && ground.see(road.look ?? road.pos), look = light ? (light.d < LOOKS && !input.touch ? light : null) : seen ?? (gate && s.fires.every((f) => f.size === 0) && along(o.dir, gate) < REACH ? ground.see(s.opening!.pos) : s.cars && hides(s) && beforePit(w) ? ground.see(s.opening!.pos) : null);
    const marked = markedPile(w, input), window = s.search?.at ?? null, lid = s.lids?.at ?? null;
    const far = look ? null : farAway(w, g, input);
    lean(o.f, o.dir, marked ? ground.see(marked) : window !== null ? ground.see(windowOf(w.rules.def, window).pos) : lid !== null ? ground.see(lidOf(w.rules.def, lid).pos) : look ?? (facesHill(w, o.dir) ? ground.see(w.rules.def.opening.dir) : far && ground.see(far)), REACH, STEP, !far && (input.water || input.fire));
    // It waits before a tapped lid: the goal stays, and the view still comes round behind the nose.
    if (lid !== null && s.goal?.kind === "lid" && !byHand(input) && o.f.effort === 0) settle(o.f, o.dir, {}, STEP);
    // Before the garage the view comes round to the gate at once, and then it opens.
    if (s.cars && hides(s) && beforePit(w) && (!byHand(input) || wantsPit(w, input))) faceIt(o, s.opening!.pos);
    if (s.tank < 0.03 || w.dry) w.dryTime += STEP;
    s.dry = w.dryTime / Math.max(STEP, s.t);
    reached(w, o);

    if (s.geysers) stepGeysers(w, o.dir);
    growFires(w);
    stepFires(w);
    if (s.beam) stepBeam(w);
    if (s.wind) stepWind(w, touch);
    if (s.digs) stepDigs(w, touch, dug);
    if (s.cars) stepCars(w, input, touch);
    if (w.next) return;
    if (touch?.tool === "water" && s.ribbons) wetRibbon(w, touch.at);
    if (touch?.tool === "water" && s.lines) wetLines(w, touch.at);
    for (const f of s.fires) if (f.size > 0 && !w.burns.get(f.id)?.air && !drives(w, f)) touchFlames(w, o, f.pos, f.size);
    scorch(w);
    heat(w);

    const op = s.opening!, open = w.rules.hiding.step(w, touch);
    op.open = open;
    if (s.mirrors) stepMirrors(w, touch);
    turnToWay(w, g, input);
    if (way && !s.lids) drawIn(w, o, way, input);
    op.smoke += ((w.rules.hiding.smoke?.(w) ?? (s.fires.every((f) => f.size === 0) ? 1 : 0.35)) - op.smoke) * ease(1.5, STEP);
    if (open >= 1 && !s.cars && (w.rules.def.opening.kind === "greenhouse" ? along(o.dir, norm(way!)) < DOORS_R : gate ? along(o.dir, norm(gate)) < GATE_R + 1.5 && backHeight(w.rules.def, o.dir) === 0 : s.lids ? along(o.dir, gateOf(w)!) < LID_IN : along(o.dir, norm(op.pos)) < ENTER_R)) { s.goal = null; go(w, "enter"); }
    toys(w, g, input);
    trail(w, g);
  },
};

/** Ends a goal that the rocket has reached. */
export function reached(w: World, o: Orbit) {
  const s = w.s, g = s.goal;
  // Before the hill, and no lid is chosen yet: here he compares them.
  if (g?.kind === "cave" && onLids(w) && along(o.dir, gateOf(w)!) < 0.7) { s.goal = null; return; }
  // At the mill: the marks are there.
  if (g?.kind === "mill" && along(o.dir, norm(g.pos)) < ASK_R - 0.3) { s.goal = null; return; }
  if (!g || g.kind === "fire" || g.kind === "pile" || g.kind === "mirror" || g.kind === "hole" || g.kind === "mill" || g.kind === "cave" || g.kind === "melt" || g.kind === "house" || g.kind === "lid" || along(o.dir, norm(g.pos)) > 0.7) return;
  if ((g.kind !== "lake" && g.kind !== "geyser") || s.tank > 0.98) s.goal = null;
}

/** The view and the nose turn to a place. */
function faceIt(o: Orbit, pos: V3) {
  const a = turn(o.f.view, tangent(norm(pos), o.dir), o.dir) * ease(4.5, STEP);
  o.f.view = norm(rotate(o.f.view, o.dir, a)); o.f.nose = norm(rotate(o.f.nose, o.dir, turn(o.f.nose, tangent(norm(pos), o.dir), o.dir) * ease(6, STEP)));
}
/** All fires outside are out: the rocket and the view turn to the way in, for everybody to see. Who steers is not disturbed. */
function turnToWay(w: World, g: Globe, input: Input) {
  const s = w.s, o = g.orbit;
  if (s.fires.some((f) => f.size > 0) || s.tanker) { g.show = 0; s.show = null; return; }
  const town = faceTown(w, byHand(input));
  if (town) {
    const a = turn(o.f.view, tangent(town, o.dir), o.dir), k = ease(3.5, STEP); if (Math.abs(a) < 0.12) facesTown(w);
    o.f.view = norm(rotate(o.f.view, o.dir, a * k)); o.f.nose = norm(rotate(o.f.nose, o.dir, turn(o.f.nose, tangent(town, o.dir), o.dir) * k));
  }
  if (g.show >= SHOW_TIME) { s.show = null; return; }
  if (g.show === 0 && s.goal?.kind === "fire") s.goal = null;
  g.show += STEP;
  s.show = w.rules.hiding.view?.(w) ?? s.opening!.pos;
  if (byHand(input) || s.goal) return;
  faceIt(o, s.show);
}

/** Nothing burns, and the rocket rests near the mouth, or on the nose: it glides to the place where it can slip in. */
function drawIn(w: World, o: Orbit, gate: V3, input: Input) {
  const s = w.s, at = s.opening!.pos;
  if (s.goal || s.show || byHand(input) || s.fires.some((f) => f.size > 0) || Math.min(along(o.dir, norm(at)), along(o.dir, norm(gate))) > ENTER_R) return;
  s.goal = { kind: "cave", pos: at, t: 0 };
}

/** Sprinkles from the rocket to the way in, once, for a player who still looks for it. */
function trail(w: World, g: Globe) {
  gather(w);
  // The light shows the way too.
  const light = w.s.beam && w.events.find((e) => e.e === "beam");
  if (light && along(g.orbit.dir, norm(light.pos)) > LEADS) { lead(w, g.orbit, norm(light.pos)); g.quiet = w.rules.hiding.trailAfter ?? TRAIL_AFTER; return; }
  leadOn(w, g);
  if (w.s.fires.some((f) => f.size > 0)) return;
  const was = g.quiet, after = w.rules.hiding.trailAfter ?? TRAIL_AFTER;
  g.quiet += STEP;
  if (was < after && g.quiet >= after) lead(w, g.orbit, norm(gateOf(w) ?? w.s.opening!.pos));
}

/** What comes next: the nearest fire, on the sea the one in the light, and when nothing burns outside the place where the last fire hides. `pos` is for the view, `dir` for the sprinkles. */
function nextOf(w: World, g: Globe): { pos: V3; dir: V3; far: number; fire: boolean } {
  const s = w.s, all = s.fires.filter((f) => f.size > 0), d = (f: { pos: V3 }) => along(g.orbit.dir, norm(f.pos));
  // On the sea with a dark lamp: the lighthouse, and never a fire that the fog hides.
  if (s.tip === "beam") { const pos = lampOf(w.rules.def); return { pos, dir: norm(pos), far: d({ pos }), fire: false }; }
  // On the race track: the light that stops the next car, or the car that stands there.
  const road = s.cars ? roadGoal(w) : null;
  if (road) return { ...road, dir: norm(road.pos), far: d(road) };
  const f = all.find((x) => s.beam?.on && s.beam.to !== null && x.source === s.beam.to) ?? all.sort((a, b) => d(a) - d(b))[0];
  if (f) return { pos: f.pos, dir: norm(f.pos), far: d(f), fire: true };
  // The search: only the town, never the right window.
  const pos = w.rules.hiding.view?.(w) ?? s.opening!.pos, dir = s.search ? norm(pos) : norm(gateOf(w) ?? pos);
  return { pos, dir, far: along(g.orbit.dir, dir), fire: false };
}
/** Nobody steers or sprays, and what comes next is far away: the rocket and the view turn to it. A hand on the screen always wins. */
function farAway(w: World, g: Globe, input: Input): V3 | null {
  const next = nextOf(w, g), busy = input.touch || byHand(input) || input.water || input.fire || w.s.goal || w.s.show;
  g.still = busy || next.far < (next.fire ? LEADS : HERE) ? 0 : g.still + STEP;
  return g.still > LEADS_AFTER ? next.pos : null;
}
/** Sprinkles lead to what comes next while it is far away. Old ones that are out of sight make room. */
function leadOn(w: World, g: Globe) {
  const s = w.s, next = nextOf(w, g), way = tangent(next.dir, g.orbit.dir), ahead = (t: { pos: V3 }) => { const d = along(g.orbit.dir, norm(t.pos)); return d < LEADS && dot(tangent(norm(t.pos), g.orbit.dir), way) > 0.5; };
  if (next.far < LEADS || s.things.some((t) => t.kind === "sprinkle" && ahead(t))) { g.bare = 0; return; }
  g.bare += STEP;
  if (g.bare < LEADS_AFTER) return;
  g.bare = 0; lead(w, g.orbit, next.dir);
}

function touchFlames(w: World, o: Orbit, pos: V3, size: number) {
  const dir = norm(pos);
  if (along(o.dir, dir) > burnRadius(size)) return;
  // A car that stops under the rocket burns nobody: the rocket glides out of the flames.
  if (w.s.cars && dot(o.f.vel, tangent(dir, o.dir)) < INTO) return;
  hurt(w, "fire", "heat");
  o.f.vel = scale(tangent(dir, o.dir), -9); // thrown back, out of the flames
}

/** A fire beside a house scorches it. A lost house never ends the level, but it costs a goal. */
function scorch(w: World) {
  const s = w.s, houses = w.rules.def.houses, by = houses.map(() => 0);
  // Each fire works on one house at a time: the nearest that still stands.
  for (const f of s.fires) {
    // A fire on a ribbon eats the ribbon first. The house is safe until it comes to the end.
    if (f.size === 0 || f.wet > 0.1 || w.burns.get(f.id)?.air || runs(w, f)) continue;
    let near = -1, d = HOUSE_RISK;
    houses.forEach((h, i) => {
      const far = along(norm(f.pos), h.dir);
      if (far < d && !s.housesLost.includes(i)) { d = far; near = i; }
    });
    if (f.roof !== undefined) near = s.housesLost.includes(f.roof) ? -1 : f.roof;
    if (near >= 0) by[near] = Math.max(by[near], f.size * (f.roof === undefined ? 1 : CHIMNEY));
  }
  s.houseHeat = s.houseHeat!.map((was, i) => {
    if (!by[i]) return was;
    const now = Math.min(1, was + (STEP * by[i]) / 3 / (HOUSE_TIME * w.tune.growSlow));
    if (now === 1) {
      s.housesLost = [...s.housesLost, i];
      s.goals.noHouseLost = false;
      w.events.push({ e: "houseLost", house: i });
    }
    return now;
  });
}

/** Seconds until the planet is too hot when nobody does anything: the fires that are small now grow and count too. */
function untilHot(w: World, all: number): number {
  const s = w.s, grows = w.rules.growEvery * w.tune.growSlow, need = (1 - s.heat) * all * HEAT_TIME * w.tune.heatSlow;
  const big = s.fires.flatMap((f) => { const b = w.burns.get(f.id)!; return b.spark || f.size === 0 ? [] : [{ most: b.most, from: Math.max(0, b.most - 0.01 - f.size) * grows + (w.calm.get(f.id) ?? 0) }]; }).sort((a, b) => a.from - b.from);
  let t = 0, sum = 0, got = 0;
  for (const f of big) { if (got + (f.from - t) * sum >= need) break; got += (f.from - t) * sum; t = f.from; sum += f.most; }
  return sum ? t + (need - got) / sum : Infinity;
}
/** So long before the end the screens warn. */
const TOO_HOT = 15;
/** Never while water runs: who sprays is never punished for it. The planet gets too hot while fires stay at full size. With every fire at full size it takes HEAT_TIME, with fewer it takes longer. */
function heat(w: World) {
  const s = w.s;
  let full = 0, all = 0;
  for (const f of s.fires) { const b = w.burns.get(f.id)!; if (b.spark) continue; all += b.most; if (f.size >= b.most - 0.01) full += b.most; }
  s.heat = clamp01(s.heat + (full ? (STEP * full) / all / HEAT_TIME / w.tune.heatSlow : -STEP / 8));
  if (s.jet.on && s.jet.kind === "water" && !w.dry) s.heat = Math.min(s.heat, 0.97);
  // It comes softly. A fire that goes out ends it at once, and so does the last big one that gets smaller.
  const warn = full ? clamp01(1 - untilHot(w, all) / TOO_HOT) : 0;
  s.tooHot = Math.min(warn, (s.tooHot ?? 0) + STEP);
  if (s.heat >= 1) lose(w, "heat", "heat");
}

/** On a planet the found things are toys: they fly, roll, and come back. Nothing is used up where nothing needs them. */
function toys(w: World, g: Globe, input: Input) {
  const s = w.s, o = g.orbit, i = trigger(w, input), spot = w.rules.hiding.hit ? w.rules.hiding.spot?.(w) : null;
  if (i >= 0) {
    const kind = s.slots[i]!.kind, id = w.nextId++;
    // It finds the spot that the nose almost points at. While the picture asks for a tool there, it finds it from every side.
    const to = spot && along(o.dir, norm(spot.pos)) < SHOT_FAR && (s.tip || Math.abs(turn(o.f.nose, tangent(norm(spot.pos), o.dir), o.dir)) < SHOT_SIDE) ? tangent(norm(spot.pos), o.dir) : o.f.nose;
    s.shots.push({ id, kind, pos: s.rocket.pos, vel: scale(to, SHOT_SPEED[kind]), mine: true });
    g.toys.set(id, { dir: o.dir, heading: to, left: 1.1 });
    w.events.push({ e: "shoot", tool: kind, pos: s.rocket.pos });
  }
  for (const b of s.shots) {
    const t = g.toys.get(b.id)!, axis = cross(t.dir, t.heading), v = Math.hypot(...b.vel);
    t.left -= STEP;
    t.dir = norm(rotate(t.dir, axis, (v * STEP) / GLOBE_R));
    t.heading = tangent(t.heading, t.dir);
    b.vel = scale(t.heading, v);
    b.pos = mix(surfacePoint(w.rules.def, t.dir), scale(t.dir, o.height), b.kind === "wheel" ? 0.2 + 0.8 * Math.max(0, t.left - 0.8) / 0.3 : 0.8);
    if (spot && along(t.dir, norm(spot.pos)) < 1.2) { w.events.push({ e: "bump", pos: spot.pos }); w.rules.hiding.hit!(w, b.kind as Found); t.left = 0; }
    // Glass rings, and nothing breaks.
    s.mirrors?.forEach((m, n) => { if (t.rang !== n && along(t.dir, norm(m.pos)) < MIRROR_R + 0.3) { t.rang = n; w.events.push({ e: "mirrorRing", mirror: n, pos: m.pos }); } });
    if (t.left <= 0) g.toys.delete(b.id);
  }
  s.shots = s.shots.filter((b) => g.toys.has(b.id));
}

export const enter: PhaseRules = {
  step(w, input) {
    const s = w.s, r = s.rocket, op = s.opening!, k = ease(3.5, STEP);
    // The doors of the greenhouse are open: it flies in along the ground.
    if (w.rules.def.inside.heap) { const into = tangent(norm(op.pos), norm(r.pos)); r.pos = mix(r.pos, op.pos, k); r.up = norm(r.pos); r.nose = tangent(norm(mix(r.nose, into, k)), r.up); return leaveGlobe(w, input); }
    // It sinks to the ferry, and the fog closes around it. Or it rises to the top of the mill.
    if (w.rules.def.inside.deck || w.rules.def.inside.mill) { r.pos = mix(r.pos, add(op.pos, op.normal, 2.6), k); return leaveGlobe(w, input); }
    r.pos = mix(r.pos, gateOf(w) ? add(op.pos, op.normal, -2.5) : op.pos, k);
    r.nose = norm(mix(r.nose, scale(op.normal, -1), k)); r.up = tangent(r.up, r.nose);
    leaveGlobe(w, input);
  },
};
function leaveGlobe(w: World, input: Input) { if (w.s.t >= ENTER_TIME || (input.launch && w.s.t > 0.4)) go(w, "inside"); }
