/**
 * Snow drifts as a part of the ground: soft swells that lie against walls, trunks and in open snow. Only the picture has them, the rules
 * see flat land. They are part of the ground mesh, so they have its material, and no edge shows where they begin.
 */
import { GLOBE_R, type Dir, type PlaceDef } from "../../contract.ts";
import { onIce } from "../../sim/ground.ts";
import { clamp01, cross, norm } from "../../sim/math.ts";
import { metres, pathsOf, randomFrom, step, toPath } from "./layout.ts";
import { duneHeight } from "./race-dunes.ts";

type Swell = {
  at: Dir; /** Away from the wind, and across it. */ lee: Dir; across: Dir; /** How far it reaches, as the cosine of an angle. */ reach: number;
  /** Radius of the wall that it leans on. 0: a trunk, or open snow. */ wall: number; high: number; long: number; wide: number; /** The way out of a door stays free. */ door: [number, number] | null;
};
const dot = (a: Dir, b: Dir) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const windAt = (u: Dir): Dir => { const k = u[0] / (1.02 + u[1]); return norm([1 - k * u[0], -k * (u[1] + 1), -k * u[2]]); };
const soft = (x: number) => { const k = clamp01(x); return k * k * (3 - 2 * k); };

/** The front of a house, the same as `stand` in plants.ts turns it. */
export function frontOf(d: Dir, turn: number): Dir {
  const x = Math.sin(turn), z = Math.cos(turn), k = (x * d[0] + z * d[2]) / (1 + d[1]);
  return norm([x - k * d[0], -(x * d[0] + z * d[2]), z - k * d[2]]);
}

function swellsOf(place: PlaceDef): Swell[] {
  if (!place.lakes.some((l) => l.frozen)) return [];
  const out: Swell[] = [], rnd = randomFrom(83), paths = pathsOf(place);
  const put = (at: Dir, wall: number, high: number, long: number, wide: number, front?: Dir) => {
    const lee = windAt(at), across = cross(at, lee); out.push({ at, lee, across, reach: Math.cos((wall + Math.max(long, wide) * 2.4) / GLOBE_R), wall, high, long, wide, door: front ? [dot(front, lee), dot(front, across)] : null });
  };
  for (const h of place.houses) put(h.dir, 1.3, 0.55, 1.9, 1.35, frontOf(h.dir, h.turn));
  for (const t of place.trees) put(t.dir, 0, 0.2 * t.scale, 1.5 * t.scale, 0.85 * t.scale);
  for (let i = 0; i < 90 && out.length < place.houses.length + place.trees.length + 22; i++) {
    const y = rnd() * 2 - 1, a = rnd() * 6.283, r = Math.sqrt(1 - y * y), d: Dir = [Math.cos(a) * r, y, Math.sin(a) * r];
    if (onIce(place, step(d, 1, 0)) || onIce(place, d) || toPath(paths, d) < 2 || place.houses.some((h) => metres(h.dir, d) < 3.6) || place.fires.some((f) => metres(f.dir, d) < 3)) continue;
    put(d, 0, 0.3 + rnd() * 0.3, 1.8 + rnd() * 1.4, 1.2 + rnd() * 0.8);
  }
  return out;
}
const known = new WeakMap<PlaceDef, { swells: Swell[]; paths: [Dir, Dir][] }>();

/** Metres of drifted snow at a place. */
export function driftHeight(place: PlaceDef, d: Dir): number {
  if (place.track) return duneHeight(place, d); let of = known.get(place); if (!of) known.set(place, of = { swells: swellsOf(place), paths: pathsOf(place) }); if (!of.swells.length) return 0;
  let sum = 0;
  for (const s of of.swells) {
    if (dot(s.at, d) < s.reach) continue;
    const x = dot(d, s.lee) * GLOBE_R, y = dot(d, s.across) * GLOBE_R, far = Math.hypot(x, y); let h: number;
    if (s.wall) {
      // A skirt all around, and the large drift behind the house. Under the floor there is none, and none before the door.
      const from = Math.max(far - s.wall, 0) / 0.6, l = x - s.wall * 0.85, tail = Math.exp(-((l > 0 ? l / s.long : l / 0.9) ** 2) - (y / s.wide) ** 2);
      h = (0.2 * Math.exp(-from * from) + s.high * tail) * soft((far - s.wall + 0.75) / 0.7);
      if (s.door) h *= 1 - 0.92 * soft(((x * s.door[0] + y * s.door[1]) / (far + 0.01) - 0.35) / 0.4);
    } else h = s.high * Math.exp(-((x > 0 ? x / s.long : x / (s.long * 0.55)) ** 2) - (y / s.wide) ** 2);
    sum += h * h * h;
  }
  return sum ? Math.cbrt(sum) * soft((toPath(of.paths, d) - 0.35) / 0.7) : 0;
}
