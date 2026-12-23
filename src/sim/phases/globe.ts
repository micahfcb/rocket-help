/** The burning planet: fly around it, put the fires out, find the way in to the hidden one. */
import type { Input, V3 } from "../../contract.ts";
import { GLOBE_R, STEP } from "../../contract.ts";
import { lightFires, stepFires } from "../fires.ts";
import { lean } from "../fly.ts";
import { groundNormal, overLake, surfacePoint } from "../ground.ts";
import { add, clamp01, cross, ease, lerp, mix, norm, rotate, scale, smooth, tangent } from "../math.ts";
import { easeOff, growFires, sprayFires } from "../spray.ts";
import { HEAT_TIME, HOUSE_RISK, HOUSE_TIME, REACH, SHOT_SPEED, TRAIL_AFTER, burnRadius } from "../tuning.ts";
import { go, hurt, lose, trigger, type PhaseRules, type World } from "../world.ts";
import { along, createOrbit, gather, lead, moveOrbit, orbitGround, type Orbit } from "./orbit.ts";

const ARRIVE_TIME = 2.8;
const ENTER_TIME = 1.8;
/** Metres along the ground from the way in, at which the rocket goes in. */
export const ENTER_R = 3.4;
/** The tank refills at once over a lake, and this far over its shore, in radians. */
const SHORE = 0.07;

type Globe = { orbit: Orbit; toys: Map<number, { dir: V3; heading: V3; left: number }>; quiet: number };

export const arrive: PhaseRules = {
  enter(w) {
    const s = w.s, def = w.rules.def;
    w.own.globe = { orbit: createOrbit(w), toys: new Map(), quiet: 0 } satisfies Globe;
    lightFires(w);
    s.opening = { pos: surfacePoint(def, def.opening.dir), normal: groundNormal(def, def.opening.dir), smoke: 0.35, open: 0 };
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
    moveOrbit(w, o, input, easeOff(w, ground));
    const { touch, look } = sprayFires(w, input, ground, !input.water && overLake(w.rules.def, o.dir, SHORE));
    lean(o.f, o.dir, look, REACH, STEP);

    growFires(w);
    stepFires(w);
    for (const f of s.fires) if (f.size > 0 && !w.burns.get(f.id)?.air) touchFlames(w, o, f.pos, f.size);
    scorch(w);
    heat(w);

    const op = s.opening!, open = w.rules.hiding.step(w, touch);
    op.open = open;
    op.smoke += ((s.fires.every((f) => f.size === 0) ? 1 : 0.35) - op.smoke) * ease(1.5, STEP);
    if (open >= 1 && along(o.dir, norm(op.pos)) < ENTER_R) go(w, "enter");
    toys(w, g, input);
    trail(w, g);
  },
};

/** Sprinkles from the rocket to the way in, once, for a player who still looks for it. */
function trail(w: World, g: Globe) {
  gather(w);
  if (w.s.fires.some((f) => f.size > 0)) return;
  const was = g.quiet;
  g.quiet += STEP;
  if (was < TRAIL_AFTER && g.quiet >= TRAIL_AFTER) lead(w, g.orbit, norm(w.s.opening!.pos));
}

function touchFlames(w: World, o: Orbit, pos: V3, size: number) {
  const dir = norm(pos);
  if (along(o.dir, dir) > burnRadius(size)) return;
  hurt(w, "fire", "heat");
  o.f.vel = scale(tangent(dir, o.dir), -9); // thrown back, out of the flames
}

/** A fire beside a house scorches it. A lost house never ends the level, but it costs a goal. */
function scorch(w: World) {
  const s = w.s, houses = w.rules.def.houses, by = houses.map(() => 0);
  // Each fire works on one house at a time: the nearest that still stands.
  for (const f of s.fires) {
    if (f.size === 0 || f.wet > 0.1 || w.burns.get(f.id)?.air) continue;
    let near = -1, d = HOUSE_RISK;
    houses.forEach((h, i) => {
      const far = along(norm(f.pos), h.dir);
      if (far < d && !s.housesLost.includes(i)) { d = far; near = i; }
    });
    if (near >= 0) by[near] = Math.max(by[near], f.size);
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

/** The planet gets too hot while fires stay at full size. With every fire at full size it takes HEAT_TIME, with fewer it takes longer. */
function heat(w: World) {
  const s = w.s;
  let full = 0, all = 0;
  for (const f of s.fires) { const b = w.burns.get(f.id)!; if (b.spark) continue; all += b.most; if (f.size >= b.most - 0.01) full += b.most; }
  s.heat = clamp01(s.heat + (full ? (STEP * full) / all / HEAT_TIME : -STEP / 8));
  if (s.heat >= 1) lose(w, "heat", "heat");
}

/** On a planet the found things are toys: they fly, roll, and come back. Nothing is used up where nothing needs them. */
function toys(w: World, g: Globe, input: Input) {
  const s = w.s, o = g.orbit, i = trigger(w, input);
  if (i >= 0) {
    const kind = s.slots[i]!.kind, id = w.nextId++;
    s.shots.push({ id, kind, pos: s.rocket.pos, vel: scale(o.f.nose, SHOT_SPEED[kind]), mine: true });
    g.toys.set(id, { dir: o.dir, heading: o.f.nose, left: 1.1 });
    w.events.push({ e: "shoot", tool: kind, pos: s.rocket.pos });
  }
  for (const b of s.shots) {
    const t = g.toys.get(b.id)!, axis = cross(t.dir, t.heading), v = Math.hypot(...b.vel);
    t.left -= STEP;
    t.dir = norm(rotate(t.dir, axis, (v * STEP) / GLOBE_R));
    t.heading = tangent(t.heading, t.dir);
    b.vel = scale(t.heading, v);
    b.pos = mix(surfacePoint(w.rules.def, t.dir), scale(t.dir, o.height), b.kind === "wheel" ? 0.2 + 0.8 * Math.max(0, t.left - 0.8) / 0.3 : 0.8);
    if (t.left <= 0) g.toys.delete(b.id);
  }
  s.shots = s.shots.filter((b) => g.toys.has(b.id));
}

export const enter: PhaseRules = {
  step(w, input) {
    const s = w.s, r = s.rocket, op = s.opening!, k = ease(3.5, STEP);
    r.pos = mix(r.pos, op.pos, k);
    r.nose = norm(mix(r.nose, scale(op.normal, -1), k)); r.up = tangent(r.up, r.nose);
    if (s.t >= ENTER_TIME || (input.launch && s.t > 0.4)) go(w, "inside");
  },
};
