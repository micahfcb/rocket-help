/**
 * The shape of a planet's ground. One owner for rules AND picture: the terrain mesh, the houses, the fires
 * and the landing point of the water all ask `groundHeight`, so nothing floats or sinks.
 */
import { GLOBE_R, type Dir, type PlaceDef, type V3 } from "../contract.ts";
import { add, angle, cross, norm, rotate, scale, smooth, tangent } from "./math.ts";

/** How deep the bed of a lake lies under the plain, and where its water stands. */
export const LAKE_DEPTH = 1.1;
export const LAKE_LEVEL = -0.3;

/** Height over GLOBE_R in metres: hills, hollows and the beds of lakes. */
export function groundHeight(place: PlaceDef, dir: Dir): number {
  let h = 0;
  for (const b of place.bumps) {
    const d = angle(dir, b.dir) / b.angle;
    if (d < 1) h += b.height * smooth((1 - d) / (1 - (b.flat ?? 0)));
  }
  for (const l of place.lakes) {
    const d = angle(dir, l.dir) / l.angle;
    // Inside the shore the ground falls to the bed. A soft bank reaches 25% further out.
    // Ice is flat, and lies where the water would stand.
    if (d < 1.25) h = h * smooth((d - 0.9) / 0.35) - (l.frozen ? -LAKE_LEVEL * smooth((1.12 - d) / 0.2) : LAKE_DEPTH * smooth((1.08 - d) / 0.4));
  }
  for (const l of place.honey ?? []) { const d = angle(dir, l.dir) / l.angle; if (d < 1.25) h = h * smooth((d - 0.9) / 0.35) - LAKE_DEPTH * smooth((1.08 - d) / 0.4); }
  return h;
}

/** Metres along the ground between two places. */
export const flat = (a: V3, b: V3) => angle(norm(a), norm(b)) * GLOBE_R;

/** True over open water. `more` widens the lake, in radians: a rocket at the shore already draws water. */
export const overLake = (place: PlaceDef, dir: Dir, more = 0) => overSea(place, dir, more) || place.lakes.some((l) => !l.frozen && angle(dir, l.dir) < l.angle + more);
/** True over the open sea of a planet of water, everywhere between its islands. */
export const overSea = (place: PlaceDef, dir: Dir, more = 0) => !!place.sea && groundHeight(place, dir) < LAKE_LEVEL + more * BEACH;
/** How steep a beach is: metres of height for each radian. */
const BEACH = 9;
/** True on the ice of a frozen lake. */
export const onIce = (place: PlaceDef, dir: Dir) => place.lakes.some((l) => l.frozen && angle(dir, l.dir) < l.angle) && !overLake(place, dir);

/** True over a lake of honey. */
export const overHoney = (place: PlaceDef, dir: Dir) => !!place.honey?.some((l) => angle(dir, l.dir) < l.angle);

/** Where something stands or lands: on the ground, or on the water of a lake. */
export const surfaceRadius = (place: PlaceDef, dir: Dir) =>
  GLOBE_R + (overLake(place, dir) || overHoney(place, dir) ? Math.max(LAKE_LEVEL, groundHeight(place, dir)) : groundHeight(place, dir));

export const surfacePoint = (place: PlaceDef, dir: Dir): V3 => scale(dir, surfaceRadius(place, dir));

/** Half width and height of the sleeping animal along its body, in metres from the nose. From art/sleeper.py. */
const BODY_Z = [0, 1, 3, 6, 9, 11.5, 15, 19, 23, 26, 29.5, 33, 37, 42, 48, 54, 57];
const BODY_W = [0.9, 1.4, 2.2, 2.8, 3.1, 3.9, 4.5, 4.7, 4.3, 4.2, 4.6, 3.9, 2.7, 1.9, 1.35, 0.95, 0.5];
const BODY_H = [2.2, 2.8, 3.6, 5.3, 4.5, 5, 5.4, 5.3, 4.7, 4.8, 5.7, 4.7, 3.2, 2.3, 1.6, 1.05, 0.55];
const table = (z: number, t: number[]) => { let i = 1; while (i < BODY_Z.length - 1 && BODY_Z[i] < z) i++; const k = (z - BODY_Z[i - 1]) / (BODY_Z[i] - BODY_Z[i - 1]); return t[i - 1] + (t[i] - t[i - 1]) * k; };
/** How high the back of the sleeping animal stands over GLOBE_R here, or 0. */
export function backHeight(place: PlaceDef, dir: Dir): number {
  const p = place.sleeper;
  if (!p) return 0;
  const m = p.middle, dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], off = p.ring - angle(dir, m);
  if (Math.abs(off) * GLOBE_R > 5) return 0;
  const north = norm(add([0, 1, 0], m, -m[1])), east = cross(north, m), round = Math.PI * 2, per = GLOBE_R * Math.sin(p.ring);
  const z = ((((p.nose - Math.atan2(dot(dir, east), dot(dir, north))) % round) + round) % round) * per, last = BODY_Z[BODY_Z.length - 1];
  if (z > last) return 0;
  const k = (off * GLOBE_R) / table(z, BODY_W);
  return Math.abs(k) < 1 ? table(z, BODY_H) * Math.sqrt(1 - k * k) : 0;
}
/** The rocket and the things in the air stay this much under their normal height over the back. */
const LOW = 1.5;
/** What the rocket flies over: the ground, the back, or the roofs of a town. */
export const flyHeight = (place: PlaceDef, dir: Dir) => { const h = groundHeight(place, dir); return place.sleeper ? Math.max(h, backHeight(place, dir) - LOW) : place.homes ? h + roofs(place, dir) : h; };
/** A town has houses everywhere, so the rocket flies over the roofs. Only over water and over the market it comes down softly. */
function roofs(place: PlaceDef, dir: Dir): number {
  let free = place.party ? angle(dir, place.party.dir) * GLOBE_R - MARKET : 9;
  for (const l of place.lakes) free = Math.min(free, (angle(dir, l.dir) - l.angle) * GLOBE_R);
  return place.homes!.high * smooth(free / 2.5);
}
/** Metres around the place of the party without a roof. */
const MARKET = 2.5;

/** A place in the space of a house (x right, y up, z to its front), as src/scene/globe/plants.ts puts the house on the ground. */
export function houseSpot(place: PlaceDef, house: number, at: V3): V3 {
  return standing(place, place.houses[house], at);
}
function standing(place: PlaceDef, h: { dir: Dir; turn: number }, at: V3): V3 {
  const v = rotate(at, [0, 1, 0], h.turn), axis = cross([0, 1, 0], h.dir), l = Math.hypot(...axis);
  return add(surfacePoint(place, h.dir), l < 1e-6 ? v : rotate(v, scale(axis, 1 / l), Math.atan2(l, h.dir[1])));
}
/** A place on the ferry, which lies on the water: x right, y up, z to the bow. */
export const ferrySpot = (place: PlaceDef, at: V3): V3 => standing(place, place.sea!.ferry, at);
const homeOf = (place: PlaceDef, house: number) => place.homes!.skins[place.houses[house].skin];
/** Where a fire burns on this house: on top of its chimney. */
export const chimneyOf = (place: PlaceDef, house: number): V3 => { const c = homeOf(place, house).chimney; return houseSpot(place, house, [c[0], c[1] + 0.15, c[2]]); };
/** The middle of the window in which somebody opens, and the way out of it, level with the ground. */
export const windowOf = (place: PlaceDef, house: number): { pos: V3; out: V3 } => {
  const b = homeOf(place, house).bay, pos = houseSpot(place, house, [b[0], b[1] + 0.6, b[2] + 0.3]);
  return { pos, out: tangent(add(houseSpot(place, house, [0, 0, 1]), houseSpot(place, house, [0, 0, 0]), -1), norm(pos)) };
};
/** Metres from the window at which the rocket stands and looks in. */
export const LOOK_AWAY = 3.2;
/** Where the rocket stands before the window of a house. */
export function windowGate(place: PlaceDef, house: number): Dir { const { pos, out } = windowOf(place, house), up = norm(pos); return norm(add(up, out, LOOK_AWAY / GLOBE_R)); }

/** Radius of the ground, the water or the back: things in the air float over it. */
export const airRadius = (place: PlaceDef, dir: Dir) => Math.max(surfaceRadius(place, dir), GLOBE_R + flyHeight(place, dir));

/** Normal of the ground, from three nearby heights. */
export function groundNormal(place: PlaceDef, dir: Dir): V3 {
  const e = 0.02;
  const a = norm(cross(dir, Math.abs(dir[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0])), b = cross(dir, a);
  const at = (d: V3) => scale(d, GLOBE_R + groundHeight(place, d));
  const pa = at(norm(add(dir, a, e))), qa = at(norm(add(dir, a, -e)));
  const pb = at(norm(add(dir, b, e))), qb = at(norm(add(dir, b, -e)));
  return norm(cross([pa[0] - qa[0], pa[1] - qa[1], pa[2] - qa[2]], [pb[0] - qb[0], pb[1] - qb[1], pb[2] - qb[2]]));
}
