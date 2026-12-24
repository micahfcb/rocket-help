/** What stands on the honey planet besides the hives and the lamp flowers: the hill of cells with its combs, floors of real cells, drops of dew, combs on the far hills, and bees that sleep. */
import { Matrix4, Quaternion, Vector3 } from "three";
import { GLOBE_R, type Dir, type PlaceDef } from "../../contract.ts";
import { combPlace, HILL_COMBS } from "../honey.ts";
import { overLake } from "../../sim/ground.ts";
import { honeyLakes } from "./honey-ground.ts";
import { metres, pathsOf, randomFrom, step, toPath } from "./layout.ts";
import type { Caster } from "./paint.ts";
import type { Piece } from "./scenery.ts";
import { drawnPoint } from "./shape.ts";
import { hillAt } from "./stand.ts";

/** Metres around the middle of the hill that stay free. */
export const HILL_ROOM = 7.6;
const Y = new Vector3(0, 1, 0);
const degrees = (lon: number, lat: number): Dir => { const a = (lon * Math.PI) / 180, b = (lat * Math.PI) / 180; return [Math.sin(a) * Math.cos(b), Math.sin(b), Math.cos(a) * Math.cos(b)]; };

export function honeyLand(place: PlaceDef): { pieces: Piece[]; casters: Caster[] } {
  const pieces: Piece[] = [], casters: Caster[] = [], rnd = randomFrom(611), paths = pathsOf(place), hill = place.opening.dir, gate = place.opening.gate ?? place.arrive.dir, lakes = honeyLakes(place);
  const up = new Vector3(), front = new Vector3(), side = new Vector3(), q = new Quaternion(), t = new Quaternion(), size = new Vector3(), base = new Matrix4();
  const put = (name: string, dir: Dir, toward: Dir, big: number, sink = 0, lean = 0, wide = 0, high = 1, kind = high > 1.6 ? 2 : 3) => {
    up.set(...dir); front.set(...toward).projectOnPlane(up).normalize(); side.crossVectors(up, front); q.setFromRotationMatrix(base.makeBasis(side, up, front)).multiply(t.setFromAxisAngle(size.set(1, 0, 0), lean));
    pieces.push({ name, at: new Matrix4().compose(drawnPoint(place, dir, -sink), q, size.setScalar(big)) }); if (wide) casters.push({ dir, kind, wide, high, dark: 0.88, turn: 0 });
  };
  const any = (d: Dir): Dir => { const s = step(d, 1, rnd() * 6.283); return [s[0] - d[0], s[1] - d[1], s[2] - d[2]]; };
  const lakeRoom = (d: Dir) => Math.min(...lakes.map((l) => metres(l.dir, d) - l.angle * GLOBE_R), 99);
  /** The rocket flies up to the hill here, and nothing may hide a lid. */
  const lane: Dir[] = [0.15, 0.4, 0.65, 0.9].map((k) => { const d = new Vector3(...gate).lerp(new Vector3(...hill), k).normalize(); return [d.x, d.y, d.z]; });
  const free = (d: Dir, room: number, path = 0.7) => !overLake(place, d, 0.05 + room / GLOBE_R) && lakeRoom(d) > 0.5 + room && toPath(paths, d) > path + room * 0.6 && metres(hill, d) > HILL_ROOM + room && place.houses.every((h) => metres(h.dir, d) > 2 + room) && place.kids.every((k) => metres(k.dir, d) > 0.8 + room)
    && place.trees.every((x) => metres(x.dir, d) > 0.7 + room) && place.fires.every((f) => metres(f.dir, d) > 2.2 + room) && lane.every((x) => metres(x, d) > 2.4 + room);
  const near = (lon: number, lat: number, room: number, path = 0.7): Dir | null => { const w = degrees(lon, lat); for (let k = 0; k < 50; k++) { const d = k ? step(w, Math.sqrt(k) * 0.45, k * 2.4) : w; if (free(d, room, path)) return d; } return null; };

  const at = hillAt(place); /* the ball itself is in honey-hill.ts */ HILL_COMBS.forEach(([name], i) => pieces.push({ name, at: at.clone().multiply(combPlace(i)) }));
  casters.push({ dir: hill, kind: 2, wide: 4.6, high: 7, dark: 0.9, turn: 0 });

  // Floors of real cells: at the gate, beside the village, and scattered over the planet.
  const floors: Dir[] = [], floor = (d: Dir | null, kind: number, big = 1) => { if (!d || floors.some((f) => metres(f, d) < 5)) return; floors.push(d); put(`cellfloor${kind}`, d, any(d), big, 0.02 + (kind === 2 ? 0 : 0.02), 0, 0); };
  for (const [lon, lat, kind] of [[-9, -8, 0], [10, -31, 1], [40, -28, 0], [-33, -30, 1], [-46, 4, 0], [30, 10, 2], [-26, 6, 2]] as const) floor(near(lon, lat, 1, 0.2), kind);
  for (let i = 0; i < 260 && floors.length < 24; i++) { const y = rnd() * 2 - 1, a = rnd() * 6.283, r = Math.sqrt(1 - y * y), d: Dir = [Math.cos(a) * r, y, Math.sin(a) * r]; if (free(d, 1.3, 0.2)) floor(d, i % 3); }
  // Tall combs stand on the far hills, two or three together like sails.
  const sails = (d: Dir, big: number, n: number, lean: Dir) => { for (let k = 0; k < n; k++) { const e = step(d, k * 1.35 * big, 1.1 + d[0] * 3); if (free(e, 0.6, 0.6)) put(`comb${(k + n) % 2}`, e, lean, big * (1 - 0.2 * k), 0.3, 0.12 * (k % 2 ? 1 : -1), 1.5 * big, 4.2 * big); } };
  place.bumps.filter((b) => b.height > 1.5).forEach((b) => { sails(b.dir, 1.15, 3, any(b.dir)); for (let k = 0; k < 3; k++) { const d = step(b.dir, b.angle * GLOBE_R * 0.62, k * 2.1 + rnd()); if (free(d, 1)) sails(d, 0.6 + rnd() * 0.3, 1 + (k % 2), any(d)); } });
  for (const [lon, lat, big] of [[-36, 14, 0.72], [38, 16, 0.66], [66, -16, 0.8], [-74, -10, 0.85]] as const) { const d = near(lon, lat, 0.9); if (d) sails(d, big, 2, [gate[0] - d[0], gate[1] - d[1], gate[2] - d[2]]); }
  // Bees that sleep on the ground.
  let naps = 0;
  for (const [lon, lat] of [[-15, -20], [18, -21], [-5, -36], [26, -8], [-40, -24], [164, -10], [176, 12]] as const) { const d = near(lon, lat, 0, 0.5); if (d) { put("bee", d, naps % 2 ? any(d) : [gate[0] - d[0], gate[1] - d[1] - 0.4, gate[2] - d[2]], 0.95, 0.05, 0, 0.45, 0.6); naps++; } }
  up.copy(Y); return { pieces, casters };
}
