/**
 * The plan of the vegetable planet: beds with their rows. Painter, plants and corn all read it, so every plant stands on its row.
 * A bed is all ground that is nearest to its middle. Its rows are circles around an axis, so they follow the round ground and stay at one distance from each other.
 */
import { Vector3 } from "three";
import { GLOBE_R, type Dir, type PlaceDef } from "../../contract.ts";
import { metres, pathsOf, randomFrom, toPath } from "./layout.ts";

export const FIELDS = 44, ROW = 1.05, PLANT = 0.84;
/** 0 mown grass, 1 bare black rows, 2 lettuce, 3 carrot tops, 4 red cabbage. */
export type Field = { mid: Vector3; axis: Vector3; along: Vector3; kind: number };
const plans = new Map<PlaceDef, Field[]>();

/** From the greenhouse to the place before its doors. */
export const wayIn = (place: PlaceDef): Vector3 => { const up = new Vector3(...place.opening.dir); return new Vector3(...(place.opening.gate ?? (place.party ?? place.arrive).dir)).sub(up).projectOnPlane(up).normalize(); };

export function fieldsOf(place: PlaceDef): Field[] {
  let out = plans.get(place); if (out) return out;
  const rnd = randomFrom(29), mids = Array.from({ length: FIELDS }, (_, i) => { const y = 1 - (2 * i + 1) / FIELDS, r = Math.sqrt(1 - y * y), a = i * 2.399963 + 0.5; return new Vector3(Math.cos(a) * r, y, Math.sin(a) * r); });
  const nearest = (d: Dir) => { let best = 0, k = -2; mids.forEach((m, i) => { const c = m.x * d[0] + m.y * d[1] + m.z * d[2]; if (c > k) { k = c; best = i; } }); return best; };
  const village = nearest((place.party ?? place.arrive).dir), hill = nearest(place.opening.dir), grass = new Set([...place.houses.slice(5).map((h) => h.dir)].map(nearest)), bare = new Set(place.fires.map((f) => nearest(f.dir))), crops = [2, 3, 2, 4, 3, 1, 2, 3, 4]; let next = 0;
  out = mids.map((mid, i) => {
    // Rows run up the picture or across it, never aslant: that is what looks tidy.
    const north = new Vector3(0, 1, 0).projectOnPlane(mid); if (north.lengthSq() < 0.05) north.set(1, 0, 0).projectOnPlane(mid); north.normalize(); const east = new Vector3().crossVectors(north, mid), up = rnd() < 0.62;
    // Before the greenhouse the rows lie across the way to its doors, like steps.
    const axis = i === hill ? wayIn(place).projectOnPlane(mid).normalize() : up ? east : north, kind = i === hill ? 1 : i === village ? 2 : bare.has(i) ? 1 : grass.has(i) ? 0 : crops[next++ % crops.length]; return { mid, axis, along: new Vector3().crossVectors(axis, mid).normalize(), kind };
  });
  plans.set(place, out); return out;
}
export function fieldAt(place: PlaceDef, d: Dir): { field: Field; edge: number } {
  const v = new Vector3(...d), all = fieldsOf(place); let field = all[0]; for (const f of all) if (f.mid.dot(v) > field.mid.dot(v)) field = f;
  let edge = 99; for (const f of all) if (f !== field) edge = Math.min(edge, (v.dot(field.mid) - v.dot(f.mid)) / field.mid.distanceTo(f.mid)); return { field, edge: edge * GLOBE_R };
}
/** The way of the rows at a place, as a turn for `stand`-like frames. */
export const rowWay = (place: PlaceDef, d: Dir): Vector3 => { const { field } = fieldAt(place, d), up = new Vector3(...d); return new Vector3().crossVectors(field.axis, up).normalize(); };

/** Each single lettuce and red cabbage: where the painter has drawn it too. Free are the ways, the houses, the holes and the ways of the humps. */
export function plantsOf(place: PlaceDef): { dir: Dir; kind: number }[] {
  const out: { dir: Dir; kind: number }[] = [], paths = pathsOf(place), v = new Vector3();
  for (const f of fieldsOf(place)) {
    if (f.kind !== 2 && f.kind !== 4) continue;
    for (let i = -9; i <= 9; i++) for (let k = -11; k <= 11; k++) {
      const r = ((i + 0.5) * ROW) / GLOBE_R, s = ((k + (i & 1 ? 0.5 : 0)) * PLANT) / GLOBE_R, rest = 1 - r * r - s * s; if (rest <= 0) continue;
      const d = v.copy(f.mid).multiplyScalar(Math.sqrt(rest)).addScaledVector(f.axis, r).addScaledVector(f.along, s).normalize().toArray() as Dir, at = fieldAt(place, d); if (at.field !== f || at.edge < 0.85) continue;
      if (!openGround(place, d) || toPath(paths, d) < 1.0) continue; out.push({ dir: d, kind: f.kind });
    }
  }
  return out;
}
/** The ways of the humps, from each fire to its holes. */
export const digWays = (place: PlaceDef): [Dir, Dir][] => (place.holes ?? []).map((h) => [place.fires[h.fire].dir, h.dir]);
export const openGround = (place: PlaceDef, d: Dir): boolean => place.houses.every((h) => metres(h.dir, d) > 2.7) && metres(place.opening.dir, d) > 6.4 && place.lakes.every((l) => metres(l.dir, d) > l.angle * GLOBE_R + 0.7) && place.fires.every((f) => metres(f.dir, d) > 2.4)
  && (place.holes ?? []).every((h) => metres(h.dir, d) > 2.9) && place.kids.every((k) => metres(k.dir, d) > 0.8) && place.trees.every((t) => metres(t.dir, d) > 0.7) && place.bumps.slice(1).every((b) => metres(b.dir, d) > 4.4);
