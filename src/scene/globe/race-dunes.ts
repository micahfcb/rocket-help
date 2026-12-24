/** The shape of the desert of the race planet: how far the road is, and the dunes that the wind left. The mesh and the painter use the same formulas. */
import { GLOBE_R, type Dir, type PlaceDef } from "../../contract.ts";

type Shape = Pick<NonNullable<PlaceDef["track"]>, "swing" | "round" | "turn">;
const RAD = Math.PI / 180;
/** Metres from a direction to the middle of the road. The same curve as `bend` in sim/track.ts, solved with few steps, because the ground asks for it at each of its points. */
export function toRoad(k: Shape, d: Dir): number {
  const S = k.swing * RAD, R = k.round, T = k.turn * RAD, lon = Math.atan2(d[0], d[2]) - T; let a = lon;
  for (let i = 0; i < 3; i++) a -= (a - R * Math.sin(6 * a) - lon) / (1 - 6 * R * Math.cos(6 * a));
  const at = (x: number): Dir => { const o = x - R * Math.sin(6 * x) + T, l = S * Math.sin(3 * x), c = Math.cos(l); return [Math.sin(o) * c, Math.sin(l), Math.cos(o) * c]; };
  let best = -2, on = a; for (let i = -5; i <= 5; i++) { const p = at(a + i * 0.08), c = p[0] * d[0] + p[1] * d[1] + p[2] * d[2]; if (c > best) { best = c; on = a + i * 0.08; } }
  for (let i = 0; i < 2; i++) { const p = at(on), q = at(on + 0.01), w = [q[0] - p[0], q[1] - p[1], q[2] - p[2]], l = w[0] ** 2 + w[1] ** 2 + w[2] ** 2; on += 0.01 * Math.max(-8, Math.min(8, ((d[0] - p[0]) * w[0] + (d[1] - p[1]) * w[1] + (d[2] - p[2]) * w[2]) / l)); }
  const p = at(on); return Math.hypot(d[0] - p[0], d[1] - p[1], d[2] - p[2]) * GLOBE_R;
}
export const TO_ROAD = /* glsl */ `
uniform vec3 uTrack; // swing, round, turn, in radians
vec3 bendAt(float a) { float o = a - uTrack.y * sin(6. * a) + uTrack.z, l = uTrack.x * sin(3. * a); return vec3(sin(o) * cos(l), sin(l), cos(o) * cos(l)); }
/** x metres to the middle of the road, y the angle once around, z which side: 1 on the left of the cars. */
vec3 toRoad(vec3 u) {
  float lon = atan(u.x, u.z) - uTrack.z, a = lon; for (int i = 0; i < 3; i++) a -= (a - uTrack.y * sin(6. * a) - lon) / (1. - 6. * uTrack.y * cos(6. * a));
  float best = -2., on = a; for (int i = -5; i <= 5; i++) { float x = a + float(i) * .08, c = dot(bendAt(x), u); if (c > best) { best = c; on = x; } }
  vec3 w; for (int i = 0; i < 2; i++) { vec3 p = bendAt(on); w = bendAt(on + .01) - p; on += .01 * clamp(dot(u - p, w) / dot(w, w), -8., 8.); }
  vec3 p = bendAt(on); return vec3(distance(u, p) * ${GLOBE_R}., on, sign(dot(cross(p, w), u - p)));
}`;
export const trackLook = (place: PlaceDef) => { const k = place.track!; return { uTrack: { value: [k.swing * RAD, k.round, k.turn * RAD] } }; };

const soft = (a: number, b: number, x: number) => { const k = Math.min(1, Math.max(0, (x - a) / (b - a))); return k * k * (3 - 2 * k); };
const gap = (a: Dir, b: Dir) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) * GLOBE_R;
/** The wind blows this way over the ball, and the crests lie across it. */
export const WIND_WAY: Dir = [0.88, 0.2, 0.43];
/** Metres of blown sand: long dunes with a steep side away from the wind. Road, ponds, houses and the way in stay flat. */
export function duneHeight(place: PlaceDef, d: Dir): number {
  let free = soft(2.0, 4.6, toRoad(place.track!, d)); if (free <= 0) return 0;
  for (const l of place.lakes) free = Math.min(free, soft(l.angle * GLOBE_R + 0.6, l.angle * GLOBE_R + 2.6, gap(d, l.dir)));
  for (const h of place.houses) free = Math.min(free, soft(2.6, 4.4, gap(d, h.dir))); free = Math.min(free, soft(4.2, 6.6, gap(d, place.opening.dir))); for (const k of place.kids) free = Math.min(free, 0.25 + 0.75 * soft(0.6, 1.8, gap(d, k.dir)));
  if (free <= 0) return 0;
  const x = (d[0] * WIND_WAY[0] + d[1] * WIND_WAY[1] + d[2] * WIND_WAY[2]) * GLOBE_R, y = (d[0] * -0.35 + d[1] * 0.9 + d[2] * 0.26) * GLOBE_R, z = (d[0] * 0.35 + d[1] * 0.36 - d[2] * 0.86) * GLOBE_R;
  const p = x * 0.19 + 0.42 * Math.sin(y * 0.34 + 1) + 0.24 * Math.sin(z * 0.41 + y * 0.17 + 2.3), f = p - Math.floor(p), saw = f < 0.72 ? soft(0, 0.72, f) : 1 - soft(0.72, 1, f), big = 0.5 + 0.5 * Math.sin(y * 0.23 + z * 0.19 + 0.8) * Math.sin(x * 0.11 - z * 0.27 + 2);
  return free * (0.14 + 0.62 * big) * saw;
}
/** 0 on the road, where the ground must be as smooth as the rules say, 1 from a few metres on. */
export const offRoad = (place: PlaceDef, d: Dir) => (place.track ? soft(1.9, 3.4, toRoad(place.track, d)) : 1);
