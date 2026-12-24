/** Flying over the round ground of a planet: used while it burns, and while presents are handed out. */
import type { Input, V3 } from "../../contract.ts";
import { GLOBE_R, HOVER, STEP } from "../../contract.ts";
import { REACH, burnRadius } from "../tuning.ts";
import { GLOBE_FLY, carry, createFlyer, fly, flyToward, type Flyer } from "../fly.ts";
import { byHand, fireAt, toOpen, stopBefore } from "../goal.ts";
import { airRadius, flyHeight, groundNormal, surfacePoint } from "../ground.ts";
import { HOLE_STOP, digSpot } from "../dig.ts";
import { drives, overLight, wantsPit } from "../drive.ts";
import { PILE_STOP, pileSpot } from "../wind.ts";
import { MIRROR_STOP, mirrorAt } from "../mirrors.ts";
import { add, angle, cross, dist, ease, len, norm, rotate, scale, tangent, turn } from "../math.ts";
import { gateOf } from "../hiding.ts";
import { LID_LOW, beforeLid, facesHill, lidAt, lidNow } from "../lids.ts";
import { LOOK_LOW, before, houseAt, looksAt } from "../search.ts";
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
  const g = w.rules.def, ahead = (m: number) => flyHeight(g, norm(add(o.dir, o.f.vel, m / GLOBE_R)));
  return Math.max(flyHeight(g, o.dir), ahead(0.25), ahead(0.45), -0.3) + HOVER - (w.s.phase === "planet" && (w.s.search?.at ?? null) !== null ? LOOK_LOW : 0) - (w.s.phase === "planet" && (w.s.lids?.at ?? null) !== null ? LID_LOW : 0) + (g.track ? overLight(g, o.dir) : 0);
}

export function moveOrbit(w: World, o: Orbit, input: Input, speedFactor: number) {
  const spec = { ...GLOBE_FLY, speed: GLOBE_FLY.speed * speedFactor, ahead: facesHill(w, o.dir) }, to = aimOf(w, input);
  if (to) {
    const dir = norm(to.pos), left = along(o.dir, dir) - to.stop;
    flyToward(o.f, o.dir, left < 0 ? o.f.nose : tangent(dir, o.dir), left, spec, STEP);
  } else fly(o.f, input, o.dir, spec, STEP);
  o.f.vel = keepOff(w, o.f.vel, (p) => { const dir = norm(p); return { d: along(o.dir, dir), way: tangent(dir, o.dir) }; }, o.dir);
  const shut = w.s.phase === "planet" ? w.rules.hiding.wall?.(w) : null;
  if (shut && !leaves(o, shut)) o.f.vel = slide(o.f.vel, along(o.dir, shut.dir), tangent(shut.dir, o.dir), shut.r, o.dir);
  const hill = w.s.phase === "planet" || w.s.phase === "presents" ? w.rules.hiding.hill?.(w) : null;
  if (hill && !leaves(o, hill)) o.f.vel = slide(o.f.vel, along(o.dir, hill.dir), tangent(hill.dir, o.dir), hill.r, o.dir);
  const v = len(o.f.vel);
  if (v > 1e-4) o.dir = norm(rotate(o.dir, norm(cross(o.dir, o.f.vel)), (v * STEP) / (GLOBE_R + HOVER)));
  carry(o.f, o.dir);
  o.height += (GLOBE_R + wanted(w, o) - o.height) * ease(6, STEP);
  showOrbit(w, o);
}
/** A finger this near to the mouth means the mouth. */
const MOUTH_R = 4;
/** Where the player wants to go: under the finger, or to the tapped goal. */
export function aimOf(w: World, input: Input): { pos: V3; stop: number } | null {
  const ice = toOpen(w, input);
  // A lid, held or tapped: the rocket stands before it. Any other place on the hill: before the whole hill.
  if (w.s.lids && w.s.phase === "planet") {
    const lid = input.at ? lidAt(w, input.at) : byHand(input) ? -1 : w.s.goal?.kind === "lid" ? w.s.goal.id! : ice ? lidNow(w) : -1, hill = w.rules.hiding.hill!(w);
    if (lid >= 0) return { pos: beforeLid(w, lid), stop: 0 };
    if (input.at ? along(norm(input.at), hill.dir) < hill.r : w.s.goal?.kind === "cave" && !byHand(input)) return { pos: scale(gateOf(w)!, GLOBE_R), stop: 0 };
  } else  if (ice && (!byHand(input) || (input.at && fireAt(w.s, input.at)))) { const gate = w.rules.hiding.wall?.(w) && w.rules.def.opening.gate; return gate ? { pos: scale(gate, GLOBE_R), stop: 0 } : { pos: ice, stop: REACH - 0.3 }; }
  const g = w.s.goal, gate = w.rules.def.opening.gate, way = w.s.opening;
  // The way in through a mouth, held or tapped: the rocket waits before it, and does not fly over the head.
  const shut = w.rules.hiding.wall?.(w), glass = w.rules.def.opening.kind === "greenhouse" ? w.rules.hiding.hill!(w) : null, waits = shut || glass || w.rules.def.opening.kind === "mouth";
  if (gate && way && waits && w.s.phase === "planet" && (input.at ? (shut ?? glass ? along(norm(input.at), (shut ?? glass)!.dir) < (shut ?? glass)!.r : dist(input.at, way.pos) < MOUTH_R) : g?.kind === "cave" && !byHand(input))) return { pos: scale(gate, GLOBE_R), stop: 0 };
  // The pit garage: on the side of its gate.
  if (w.s.phase === "planet" && wantsPit(w, input)) return { pos: scale(gateOf(w)!, GLOBE_R), stop: 0 };
  // A house, tapped or under the finger: before its window.
  const stays = looksAt(w); if (stays >= 0 && !g) return { pos: before(w, stays), stop: 0 };
  const house = input.at ? houseAt(w, input.at) : g?.kind === "house" ? g.id! : g?.kind === "cave" && w.s.search ? w.s.search.house : -1;
  if (house >= 0 && w.s.phase === "planet" && (input.at || !byHand(input))) return { pos: before(w, house), stop: 0 };
  if (input.at) { const f = fireAt(w.s, input.at); if (f) return { pos: f.pos, stop: REACH - 0.3 }; const dug = (w.s.phase === "planet" || w.s.phase === "inside") && w.s.holes ? digSpot(w, input) : null; if (dug?.asked) return { pos: dug.pos, stop: HOLE_STOP }; const glass = (w.s.phase === "planet" || w.s.phase === "inside") && w.s.mirrors ? mirrorAt(w, input.at) : -1; if (glass >= 0) return { pos: w.s.mirrors![glass].pos, stop: MIRROR_STOP }; const pile = w.s.phase === "planet" && w.s.piles ? pileSpot(w, input) : null; return pile ? { pos: pile.pos, stop: PILE_STOP } : { pos: input.at, stop: 0 }; }
  return g && !byHand(input) ? { pos: g.pos, stop: stopBefore(w, g) } : null;
}
/** Flames are a soft wall: the rocket slides around them. */
export function keepOff(w: World, vel: V3, see: (p: V3) => { d: number; way: V3 }, up: V3): V3 {
  for (const f of w.s.fires) {
    if (f.size === 0 || w.burns.get(f.id)?.air || drives(w, f)) continue;
    const { d, way } = see(f.pos);
    vel = slide(vel, d, way, burnRadius(f.size) + 1.1, up);
  }
  return vel;
}
/** Flies away from the closed present: nothing holds it. */
const leaves = (o: Orbit, shut: { dir: V3; r: number }) => { const way = tangent(shut.dir, o.dir), v = o.f.vel; return along(o.dir, shut.dir) >= shut.r - 0.2 && v[0] * way[0] + v[1] * way[1] + v[2] * way[2] <= 0; };
function slide(vel: V3, d: number, way: V3, wall: number, up: V3): V3 {
  const into = vel[0] * way[0] + vel[1] * way[1] + vel[2] * way[2];
  if (d > wall + 0.6 || into <= -1) return vel;
  const side = cross(way, up), turnTo = Math.sign(vel[0] * side[0] + vel[1] * side[1] + vel[2] * side[2]) || 1;
  return add(add(vel, way, -into - Math.max(0, wall - d) * 4), side, turnTo * Math.max(0, into) * 0.7);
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

/** Lays a trail of sprinkles along the ground from the rocket to a place. An old trail goes away. None hangs in flames, or over something large that the rocket flies around: a finger there would mean that thing. */
export function lead(w: World, o: Orbit, goal: V3): void {
  w.s.things = w.s.things.filter((t) => t.kind !== "sprinkle");
  const big = w.rules.hiding.wall?.(w) ?? w.rules.hiding.hill?.(w), far = angle(o.dir, goal), axis = norm(cross(o.dir, tangent(goal, o.dir)));
  for (let a = 4 / GLOBE_R, i = 0; a < far; a += 2.6 / GLOBE_R, i++) {
    const dir = norm(rotate(o.dir, axis, a));
    if ((big && along(dir, big.dir) < big.r + 1.2) || w.s.fires.some((f) => f.size > 0 && along(dir, norm(f.pos)) < burnRadius(f.size) + 1.5)) continue;
    addThing(w, "sprinkle", scale(dir, airRadius(w.rules.def, dir) + HOVER), 0.3, i % 6);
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
