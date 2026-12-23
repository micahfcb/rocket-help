/** Flying over the round ground of a planet: used while it burns, and while presents are handed out. */
import type { Input, V3 } from "../../contract.ts";
import { GLOBE_R, HOVER, STEP } from "../../contract.ts";
import { GLOBE_FLY, carry, createFlyer, fly, type Flyer } from "../fly.ts";
import { groundHeight, groundNormal, surfacePoint, surfaceRadius } from "../ground.ts";
import { add, angle, cross, dist, ease, len, norm, rotate, scale, tangent, turn } from "../math.ts";
import type { Ground } from "../spray.ts";
import { addThing, drop, type World } from "../world.ts";

export type Orbit = { dir: V3; height: number; f: Flyer };

export function createOrbit(w: World, dir = w.rules.def.arrive.dir, heading = w.rules.def.arrive.heading): Orbit {
  const o = { dir: norm(dir), height: 0, f: createFlyer(tangent(heading, norm(dir))) };
  o.height = GLOBE_R + wanted(w, o);
  return o;
}

/** Height follows the ground by itself, and looks a little ahead so that a hill never comes as a wall. */
function wanted(w: World, o: Orbit) {
  const g = w.rules.def, ahead = (m: number) => groundHeight(g, norm(add(o.dir, o.f.vel, m / GLOBE_R)));
  return Math.max(groundHeight(g, o.dir), ahead(0.25), ahead(0.45), -0.3) + HOVER;
}

export function moveOrbit(w: World, o: Orbit, input: Input, speedFactor: number) {
  fly(o.f, input, o.dir, { ...GLOBE_FLY, speed: GLOBE_FLY.speed * speedFactor }, STEP);
  const v = len(o.f.vel);
  if (v > 1e-4) o.dir = norm(rotate(o.dir, norm(cross(o.dir, o.f.vel)), (v * STEP) / (GLOBE_R + HOVER)));
  carry(o.f, o.dir);
  o.height += (GLOBE_R + wanted(w, o) - o.height) * ease(6, STEP);
  showOrbit(w, o);
}
/** Writes the flight into the state. */
export function showOrbit(w: World, o: Orbit) {
  const r = w.s.rocket;
  r.pos = scale(o.dir, o.height);
  r.nose = o.f.nose; r.up = o.dir; r.view = o.f.view; r.bank = o.f.bank; r.speed = len(o.f.vel);
}

/** Metres along the ground between two directions. */
export const along = (a: V3, b: V3) => angle(a, b) * GLOBE_R;

export const orbitGround = (w: World, o: Orbit): Ground => ({
  see(p) {
    const dir = norm(p);
    return { d: along(o.dir, dir), b: turn(o.f.nose, tangent(dir, o.dir), o.dir) };
  },
  at(d, b) {
    const heading = rotate(o.f.nose, o.dir, b), dir = norm(rotate(o.dir, cross(o.dir, heading), d / GLOBE_R));
    return { pos: surfacePoint(w.rules.def, dir), normal: groundNormal(w.rules.def, dir) };
  },
});

/** Lays a trail of sprinkles along the ground from the rocket to a place. An old trail goes away. */
export function lead(w: World, o: Orbit, goal: V3): void {
  w.s.things = w.s.things.filter((t) => t.kind !== "sprinkle");
  const far = angle(o.dir, goal), axis = norm(cross(o.dir, tangent(goal, o.dir)));
  for (let a = 4 / GLOBE_R, i = 0; a < far; a += 2.6 / GLOBE_R, i++) {
    const dir = norm(rotate(o.dir, axis, a));
    addThing(w, "sprinkle", scale(dir, surfaceRadius(w.rules.def, dir) + HOVER), 0.3, i % 6);
  }
}
/** Picks up the sprinkles that the rocket touches. True when it got one. */
export function gather(w: World): boolean {
  const s = w.s, got = s.things.filter((t) => t.kind === "sprinkle" && dist(t.pos, s.rocket.pos) < w.tune.pick * 1.5);
  for (const t of got) {
    drop(w, t);
    s.sprinkles = (s.sprinkles ?? 0) + 1;
    w.events.push({ e: "pickup", kind: "sprinkle", pos: t.pos });
  }
  return got.length > 0;
}
