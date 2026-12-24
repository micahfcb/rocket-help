/** What stands on the vegetable planet and never moves: the greenhouse, hills of cabbage, corn and beans in rows, tools and fences. Also the short shadows for the painter. */
import { Matrix4, Quaternion, Vector3 } from "three";
import { GLOBE_R, type Dir, type PlaceDef } from "../../contract.ts";
import { has } from "../kit.ts";
import { digWays, fieldAt, openGround, ROW, wayIn } from "./farm-fields.ts";
import { metres, step, toPath } from "./layout.ts";
import type { Caster } from "./paint.ts";
import type { SeaPiece } from "./sea-props.ts";
import { seaSet, type SeaSet } from "./sea-real.ts";
import { drawnPoint } from "./shape.ts";

/** The greenhouse is this much larger than its model: it is the outline of the planet. */
export const GLASS = 1.12;
const villageOf = (place: PlaceDef): Dir => (place.party ?? place.arrive).dir;
const facing = (dir: Dir, toward: Dir | Vector3): Quaternion => { const up = new Vector3(...dir), front = (toward instanceof Vector3 ? toward.clone() : new Vector3(...toward)).projectOnPlane(up).normalize(); return new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(new Vector3().crossVectors(up, front), up, front)); };
/** Its door looks to the village, where the rocket comes from. */
export const glassAt = (place: PlaceDef): Matrix4 => new Matrix4().compose(drawnPoint(place, place.opening.dir, 0.02), facing(place.opening.dir, villageOf(place)), new Vector3(GLASS, GLASS, GLASS));

/** Corn and beans in lines: each "tree" of the rules is a short piece of a row, three plants long. */
export function standsOf(place: PlaceDef): { kind: number; at: Matrix4; dir: Dir }[] {
  const out: { kind: number; at: Matrix4; dir: Dir }[] = [], v = new Vector3(); let group = 0, was: Dir | null = null;
  place.trees.forEach((t, i) => {
    if (was && metres(was, t.dir) > 9) group++; was = t.dir; const { field } = fieldAt(place, t.dir), r = v.set(...t.dir).dot(field.axis) * GLOBE_R, near = (Math.round(r / ROW - 0.5) + 0.5) * ROW, along = new Vector3().crossVectors(field.axis, new Vector3(...t.dir)).normalize();
    for (let k = -1; k <= 1; k++) {
      const d = new Vector3(...t.dir).addScaledVector(field.axis, (near - r) / GLOBE_R).addScaledVector(along, (k * (group % 2 ? 1.05 : 0.62)) / GLOBE_R).normalize().toArray() as Dir; if (group % 2 && k === 0) continue;
      const size = t.scale * (0.80 + 0.14 * ((i * 0.618 + k * 0.37 + 1) % 1)); out.push({ kind: group % 2, dir: d, at: new Matrix4().compose(drawnPoint(place, d, -0.05), facing(d, along).multiply(new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), (i * 7 + k * 3) % 6)), new Vector3(size, size, size)) });
    }
  });
  return out;
}

export function farmLand(place: PlaceDef): { pieces: SeaPiece[]; casters: Caster[]; middles: Vector3[]; stands: ReturnType<typeof standsOf> } {
  const pieces: SeaPiece[] = [], casters: Caster[] = [], stands = standsOf(place), glass = place.opening.dir;
  const cast = (dir: Dir, kind: number, wide: number, high: number, dark: number, turn = 0) => casters.push({ dir, kind, wide, high, dark, turn });
  const add = (name: string, dir: Dir, toward: Dir, size = 1, sink = 0.03) => pieces.push({ name, at: new Matrix4().compose(drawnPoint(place, dir, -sink), facing(dir, toward), new Vector3(size, size, size)) });
  pieces.push({ name: "greenhouse", at: glassAt(place) }); cast(glass, 2, 3.4, 4.6, 0.85); for (const a of [-1, 1]) { const side = new Vector3(1, 0, 0).applyQuaternion(facing(glass, villageOf(place))), d = new Vector3(...glass).addScaledVector(side, (a * 4.0) / GLOBE_R).normalize().toArray() as Dir; cast(d, 2, 1.7, 2.4, 0.8); }
  // Raised beds on both sides of the way to the doors.
  if (has("bed")) { const way = wayIn(place), side = new Vector3().crossVectors(new Vector3(...glass), way); for (const far of [5.4, 7.9]) for (const a of [-1, 1]) {
    const d = new Vector3(...glass).addScaledVector(way, far / GLOBE_R).addScaledVector(side, (a * 3.15) / GLOBE_R).normalize().toArray() as Dir; if (place.houses.some((h) => metres(h.dir, d) < 3.4) || place.kids.some((k) => metres(k.dir, d) < 1.7) || place.trees.some((t) => metres(t.dir, d) < 1.6) || (place.holes ?? []).some((h) => metres(h.dir, d) < 4)) continue;
    add("bed", d, glass.map((x, i) => x + way.toArray()[i]) as Dir, 0.92, 0.06); cast(d, 3, 1.9, 0.8, 0.7);
  } }
  // A cabbage as large as a hill on each of the five hills.
  place.bumps.slice(1).forEach((b, i) => { add("cabbage0", b.dir, villageOf(place), 1.05 + 0.13 * (i % 3), 0.15); cast(b.dir, 3, 2.9, 1.6, 0.8); });
  for (const s of stands) cast(s.dir, s.kind ? 3 : 4, s.kind ? 0.75 : 0.42, s.kind ? 2.4 : 2.6, 0.55);
  for (const h of place.holes ?? []) cast(h.dir, 3, 1.35, 1.9, 0.7);
  // Tools near the houses, a fence behind each, never before a carrot.
  const ways = digWays(place), spare = (d: Dir) => toPath(ways, d) > 1.9 && place.houses.every((h) => metres(h.dir, d) > 2.0) && (place.holes ?? []).every((h) => metres(h.dir, d) > 4) && place.fires.every((f) => metres(f.dir, d) > 3.5) && place.kids.every((k) => metres(k.dir, d) > 0.9) && metres(glass, d) > 6.6 && place.trees.every((t) => metres(t.dir, d) > 1.1) && place.lakes.every((l) => metres(l.dir, d) > l.angle * GLOBE_R + 0.8);
  const last = has("bed") ? "bed" : "can", things = ["rainbarrel", "wheelbarrow", "can", last, "rainbarrel", "can", "wheelbarrow", last];
  place.houses.forEach((h, i) => {
    for (let k = 0; k < 12; k++) { const d = step(h.dir, 2.5, i * 1.9 + k * 0.52); if (spare(d)) { add(things[i], d, h.dir, 1.1); cast(d, 3, 0.7, 0.9, 0.7); break; } }
    const back = new Vector3(...h.dir).multiplyScalar(-1).add(new Vector3(...villageOf(place))).projectOnPlane(new Vector3(...h.dir)); let from = 0, best = -9; for (let k = 0; k < 24; k++) { const c = -new Vector3(...step(h.dir, 3.4, k * 0.2618)).sub(new Vector3(...h.dir)).normalize().dot(back.clone().normalize()); if (c > best) { best = c; from = k * 0.2618; } }
    for (const k of [-1.18, -0.59, 0, 0.59, 1.18]) { const d = step(h.dir, 3.4, from + k); if (spare(d)) add("gardenfence", d, h.dir, 1.0, 0.06); }
  });
  // One scarecrow in the beds beside the first fire, and one on the far side.
  for (const from of [place.fires[0].dir, place.fires[1].dir, place.fires[2].dir]) for (let k = 0; k < 40; k++) { const d = step(from, 6.5 + (k % 5), k * 0.9); if (!openGround(place, d) || !spare(d) || (place.holes ?? []).some((h) => metres(h.dir, d) < 5.2) || metres(place.opening.gate ?? glass, d) < 7) continue; add("scarecrow", d, villageOf(place), 1.15); cast(d, 4, 0.5, 2.2, 0.6); break; }
  return { pieces, casters, stands, middles: [new Vector3(...glass), new Vector3(...villageOf(place)), ...place.fires.map((f) => new Vector3(...f.dir)), ...place.bumps.slice(1).map((b) => new Vector3(...b.dir))] };
}

/** On the way up: the burning ball far away with its greenhouse, houses and cabbages, all larger than they are, so that it is known from far. */
export function farGarden(place: PlaceDef): SeaSet {
  const list: SeaPiece[] = [], at = (dir: Dir, size: number, toward: Dir) => new Matrix4().compose(new Vector3(...dir).multiplyScalar(GLOBE_R + 0.1), facing(dir, toward), new Vector3(size, size, size)), or = (name: string, other: string) => (has(name) ? name : other);
  list.push({ name: "greenhouse", at: at(place.opening.dir, 1.6, villageOf(place)) }); for (const h of place.houses) list.push({ name: or(`pumpkin${h.skin}`, "pumpkin0"), at: at(h.dir, 1.35, villageOf(place)) }); for (const b of place.bumps.slice(1)) list.push({ name: "cabbage0", at: at(b.dir, 1.5, villageOf(place)) });
  return seaSet(list.filter((p) => has(p.name)), "far garden");
}
