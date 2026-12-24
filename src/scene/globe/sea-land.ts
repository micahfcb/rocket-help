/** What stands in the sea: the lighthouse, piers, boats, nets, rocks and lanterns around the islands, and the ferry that sleeps. */
import { Matrix4, Quaternion, Vector3 } from "three";
import { GLOBE_R, type Dir, type PlaceDef } from "../../contract.ts";
import { groundHeight, LAKE_LEVEL } from "../../sim/ground.ts";
import { metres, randomFrom, step } from "./layout.ts";
import type { Caster } from "./paint.ts";
import { has } from "../kit.ts";
import { LAMP_UP, type SeaPiece } from "./sea-props.ts";
import { seaSet, type SeaSet } from "./sea-real.ts";
import { drawnPoint } from "./shape.ts";

const degrees = (lon: number, lat: number): Dir => { const a = (lon * Math.PI) / 180, b = (lat * Math.PI) / 180; return [Math.sin(a) * Math.cos(b), Math.sin(b), Math.cos(a) * Math.cos(b)]; };
const up = new Vector3(), front = new Vector3(), side = new Vector3(), q = new Quaternion(), base = new Matrix4(), size = new Vector3();
/** A thing on the ball: its foot `lift` metres over the ground or the water, its front (+z) toward a direction. */
export function seaStand(at: Vector3, toward: Dir | Vector3, big = 1): Matrix4 {
  up.copy(at).normalize(); if (Array.isArray(toward)) front.set(...toward); else front.copy(toward); front.projectOnPlane(up).normalize(); side.crossVectors(up, front); q.setFromRotationMatrix(base.makeBasis(side, up, front)); return new Matrix4().compose(at, q, size.setScalar(big));
}
/** `turn` as for a house: around the up axis, from the frame that `stand` in stand.ts uses. */
const turned = (d: Dir, turn: number): Vector3 => new Vector3(Math.sin(turn), 0, Math.cos(turn)).applyQuaternion(new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), new Vector3(...d)));

export function seaLand(place: PlaceDef): { pieces: SeaPiece[]; casters: Caster[]; ferry: Matrix4; tower: Matrix4; middles: Vector3[]; ropes: [Dir, Dir, number, number, number][]; /** Warm light in front of each house, over its porch. */ lamps: Vector3[] } {
  const pieces: SeaPiece[] = [], casters: Caster[] = [], rnd = randomFrom(733), def = place.sea!, isles = place.bumps.slice(1), level = GLOBE_R + LAKE_LEVEL, onWater = (d: Dir, lift = 0) => new Vector3(...d).multiplyScalar(level + lift);
  const land = (d: Dir) => groundHeight(place, d) - LAKE_LEVEL, shore = (from: Dir, a: number): Dir => { let d = from; for (let m = 0.3; m < 6; m += 0.15) { d = step(from, m, a); if (land(d) < 0.02) break; } return d; }, away = (a: Dir, b: Dir): Dir => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const cast = (dir: Dir, kind: number, wide: number, high: number, dark = 0.85) => casters.push({ dir, kind, wide, high, dark, turn: 0 });

  const tower = seaStand(new Vector3(...def.light).multiplyScalar(GLOBE_R + def.high - LAMP_UP), place.arrive.dir); pieces.push({ name: "lighthouse", at: tower }); cast(def.light, 0, 1.3, 9, 0.8);
  const ferry = seaStand(onWater(def.ferry.dir), turned(def.ferry.dir, def.ferry.turn)); cast(def.ferry.dir, 3, 2.2, 2.4, 0.9);
  // Dark rocks around the feet of the islands. They are the dark step against the bright water, most of all at the lighthouse.
  /** Islands with a fire on the beach get single rocks, so that nothing stands in it. The others have their own ledges. */
  const ledged = isles.map((b, i) => i > 0 && has("isle0") && place.fires.every((f) => metres(b.dir, f.dir) > b.angle * GLOBE_R + 1.5));
  isles.forEach((b, i) => {
    if (ledged[i]) return; const n = i === 0 ? 11 : 5 + Math.floor(rnd() * 3); for (let k = 0; k < n; k++) { const a = (k / n) * 6.283 + rnd() * 0.7, s = shore(b.dir, a), out = step(b.dir, metres(b.dir, s) + (rnd() - 0.35) * 0.9, a), big = (i === 0 ? 0.62 : 0.34) + rnd() * (i === 0 ? 0.75 : 0.5); if (place.houses.some((h) => metres(h.dir, out) < 1.7) || place.fires.some((f) => metres(f.dir, out) < 2)) continue; pieces.push({ name: `searock${k % 2}`, at: seaStand(drawnPoint(place, out, -0.12), turned(out, rnd() * 6), big) }); cast(out, 3, big * 0.8, big, 0.8); }
    for (let k = 0; k < 2; k++) if (rnd() < 0.75) { const a = rnd() * 6.283, s = step(b.dir, metres(b.dir, shore(b.dir, a)) + 1.2 + rnd() * 1.6, a), big = 0.22 + rnd() * 0.3; pieces.push({ name: `searock${k}`, at: seaStand(onWater(s, -0.05), turned(s, rnd() * 6), big) }); }
  });
  const gaps = isles.map(() => rnd() * 6.283);
  // A pier, a boat and a net at each island with a house. The pier runs from the shore to the free water.
  const ropes: [Dir, Dir, number, number, number][] = [];
  place.houses.forEach((h, i) => {
    const isle = isles.reduce((a, b) => (metres(b.dir, h.dir) < metres(a.dir, h.dir) ? b : a)), first = place.houses.findIndex((o) => metres(o.dir, isle.dir) < isle.angle * GLOBE_R) === i; if (!first) return;
    let a = 0, best = -9; for (let k = 0; k < 16; k++) { const w = (k / 16) * 6.283, s = shore(isle.dir, w), free = Math.min(...place.houses.map((o) => metres(o.dir, s)), ...place.fires.map((f) => metres(f.dir, s) * 0.8), ...isles.filter((o) => o !== isle).map((o) => metres(o.dir, s) * 0.5)) + 1.4 * new Vector3(...place.arrive.dir).dot(new Vector3(...away(s, isle.dir)).normalize()); if (free > best) { best = free; a = w; } } gaps[isles.indexOf(isle)] = a;
    const s = shore(isle.dir, a), root = step(isle.dir, metres(isle.dir, s) - 0.7, a), end = step(isle.dir, metres(isle.dir, s) + 3.2, a); pieces.push({ name: "pier", at: seaStand(onWater(root, 0.12), away(end, root)) }); for (let k = 0; k < 4; k++) cast(step(isle.dir, metres(isle.dir, s) + k * 0.8, a), 3, 0.5, 0.4, 0.75);
    const berth = step(end, 1.25, a + 1.5 + (i % 2) * 3.14); pieces.push({ name: `boat${i % 2}`, at: seaStand(onWater(berth, -0.08), away(end, root), 1) }); cast(berth, 3, 0.8, 0.7, 0.8);
    const dry = step(isle.dir, metres(isle.dir, s) * 0.55, a + 0.9); if (place.houses.every((o) => metres(o.dir, dry) > 1.5)) pieces.push({ name: "net", at: seaStand(drawnPoint(place, dry, -0.03), away(end, root)) });
    // Lanterns on a rope: from the house to a post, and to the lamp at the end of the pier.
    const mast = step(isle.dir, metres(isle.dir, s) - 0.5, a - 0.75); pieces.push({ name: "post", at: seaStand(drawnPoint(place, mast, -0.05), away(end, root)) }); ropes.push([h.dir, mast, 2.35, 1.85, 0.4], [mast, end, 1.85, 1.75, 0.35]);
  });
  // The ledges are made for a shore of 3.24 m, with a gap toward +z for the pier.
  isles.forEach((b, i) => { if (!ledged[i]) return; const name = `isle${i % 3}`, at = metres(b.dir, shore(b.dir, gaps[i])), d = step(b.dir, 2, gaps[i]); pieces.push({ name: has(name) ? name : "isle0", at: seaStand(onWater(b.dir), away(d, b.dir), at / 3.24) }); });
  for (const [lon, lat, k] of [[8, -12, 0], [-12, -30, 1], [52, -34, 0], [-90, 10, 1], [136, 0, 0], [-140, 8, 1], [96, -34, 0], [-20, 34, 1]] as const) { const d = degrees(lon, lat); if (land(d) < -0.4 && place.kids.every((k) => metres(k.dir, d) > 2.5)) pieces.push({ name: "buoy", at: seaStand(onWater(d, 0.02), turned(d, k), 0.8) }); }
  for (const [lon, lat] of [[-45, -36], [46, -40], [88, 2], [-86, -30], [150, 30], [-176, -30], [14, 40]] as const) { const d = degrees(lon, lat); if (land(d) < -0.3 && place.fires.every((f) => !f.way || !("to" in f.way) || (metres(f.dir, d) > 4.5 && metres(f.way.to, d) > 4.5))) { pieces.push({ name: `boat${pieces.length % 2}`, at: seaStand(onWater(d, -0.08), turned(d, lon)) }); cast(d, 3, 0.8, 0.7, 0.8); } }
  for (const [from, end, a, b, sag] of ropes) {
    const p0 = drawnPoint(place, from, a), p1 = drawnPoint(place, end, b), n = Math.max(5, Math.round(p0.distanceTo(p1) / 0.55)), at = Array.from({ length: n + 1 }, (_, i) => { const t = i / n, p = p0.clone().lerp(p1, t); return p.setLength(p0.length() + (p1.length() - p0.length()) * t - sag * 4 * t * (1 - t)); });
    for (let i = 0; i < n; i++) { const m = seaStand(at[i], at[i + 1].clone().sub(at[i])), way = at[i + 1].clone().sub(at[i]); m.makeBasis(side.crossVectors(up, way).normalize().clone(), up.clone(), way).setPosition(at[i]); pieces.push({ name: "cord", at: m }); if (i) pieces.push({ name: `sealantern${i % 3}`, at: seaStand(at[i], way) }); }
  }
  isles.forEach((b, i) => { if (i % 3 === 1) return; const a = rnd() * 6.283, s = step(b.dir, metres(b.dir, shore(b.dir, a)) * 0.8, a); pieces.push({ name: "gull", at: seaStand(drawnPoint(place, s), turned(s, a), 1.1) }); });
  return { pieces, casters, ferry, tower, ropes, lamps: place.houses.map((h) => drawnPoint(place, h.dir, 2.0).addScaledVector(turned(h.dir, h.turn), 1.55)), middles: [...isles.map((b) => new Vector3(...b.dir)), new Vector3(...def.ferry.dir), ...[degrees(50, -38), degrees(-60, 30), degrees(90, -34), degrees(-176, -30)].map((d) => new Vector3(...d))] };
}

/** What shows on the ball from far away: the tower, larger than it is, the houses, and the ferry. */
export function farTower(place: PlaceDef): SeaSet {
  const def = place.sea!, list: SeaPiece[] = [{ name: "lighthouse", at: seaStand(new Vector3(...def.light).multiplyScalar(GLOBE_R + 0.2), place.arrive.dir, 1.75) }, { name: "ferry", at: seaStand(new Vector3(...def.ferry.dir).multiplyScalar(GLOBE_R + LAKE_LEVEL), turned(def.ferry.dir, def.ferry.turn), 1.15) }];
  for (const h of place.houses) list.push({ name: `stilt${h.skin}`, at: seaStand(new Vector3(...h.dir).multiplyScalar(GLOBE_R + 0.3), turned(h.dir, h.turn), 1.35) });
  return seaSet(list.map((p) => (has(`${p.name}far`) ? { ...p, name: `${p.name}far` } : p)), "far tower");
}
