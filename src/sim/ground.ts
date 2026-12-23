/**
 * The shape of a planet's ground. One owner for rules AND picture: the terrain mesh, the houses, the fires
 * and the landing point of the water all ask `groundHeight`, so nothing floats or sinks.
 */
import { GLOBE_R, type Dir, type PlaceDef, type V3 } from "../contract.ts";
import { add, angle, cross, norm, scale, smooth } from "./math.ts";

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
  return h;
}

/** True over open water. `more` widens the lake, in radians: a rocket at the shore already draws water. */
export const overLake = (place: PlaceDef, dir: Dir, more = 0) => place.lakes.some((l) => !l.frozen && angle(dir, l.dir) < l.angle + more);
/** True on the ice of a frozen lake. */
export const onIce = (place: PlaceDef, dir: Dir) => place.lakes.some((l) => l.frozen && angle(dir, l.dir) < l.angle) && !overLake(place, dir);

/** Where something stands or lands: on the ground, or on the water of a lake. */
export const surfaceRadius = (place: PlaceDef, dir: Dir) =>
  GLOBE_R + (overLake(place, dir) ? Math.max(LAKE_LEVEL, groundHeight(place, dir)) : groundHeight(place, dir));

export const surfacePoint = (place: PlaceDef, dir: Dir): V3 => scale(dir, surfaceRadius(place, dir));

/** Normal of the ground, from three nearby heights. */
export function groundNormal(place: PlaceDef, dir: Dir): V3 {
  const e = 0.02;
  const a = norm(cross(dir, Math.abs(dir[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0])), b = cross(dir, a);
  const at = (d: V3) => scale(d, GLOBE_R + groundHeight(place, d));
  const pa = at(norm(add(dir, a, e))), qa = at(norm(add(dir, a, -e)));
  const pb = at(norm(add(dir, b, e))), qb = at(norm(add(dir, b, -e)));
  return norm(cross([pa[0] - qa[0], pa[1] - qa[1], pa[2] - qa[2]], [pb[0] - qb[0], pb[1] - qb[1], pb[2] - qb[2]]));
}
