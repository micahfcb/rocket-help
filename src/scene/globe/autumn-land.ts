/** What stands on the autumn planet and never moves: the tower of the mill, and rakes beside the piles. Also the long shadows of the tall trees, for the painter. */
import { Matrix4, Quaternion, Vector3 } from "three";
import { GLOBE_R, type Dir, type PlaceDef } from "../../contract.ts";
import { LAKE_LEVEL } from "../../sim/ground.ts";
import { has } from "../kit.ts";
import { LAND_AT } from "./autumn-sizes.ts";
import { millAt, pilesOf, windOf } from "./autumn-wind.ts";
import { step } from "./layout.ts";
import type { Caster } from "./paint.ts";
import type { SeaPiece } from "./sea-props.ts";
import { seaSet, type SeaSet } from "./sea-real.ts";
import { drawnPoint } from "./shape.ts";

/** At which side of its pond each foot bridge lies. */
const BRIDGE = [5.4, 0.6, 1.8];

export function autumnLand(place: PlaceDef): { pieces: SeaPiece[]; casters: Caster[]; middles: Vector3[] } {
  const pieces: SeaPiece[] = [], casters: Caster[] = [], mill = windOf(place).mill;
  const cast = (dir: Dir, kind: number, wide: number, high: number, dark: number) => casters.push({ dir, kind, wide, high, dark, turn: 0 });
  pieces.push({ name: "mill", at: millAt(place).foot }); cast(mill.dir, 2, 1.5, 9, 0.9);
  for (const t of place.trees) cast(t.dir, 4, LAND_AT.crown * t.scale, LAND_AT.tree * t.scale, 0.86);
  pilesOf(place).forEach((p, i) => {
    cast(p.dir, 3, LAND_AT.pile, LAND_AT.pileHigh, 0.75);
    // Beside each pile a rake or a lantern. No other heap has one.
    const d = step(p.dir, LAND_AT.pile + 0.35, i * 1.7 + 0.6);
    const up = new Vector3(...d), front = new Vector3(...d).sub(new Vector3(...p.dir)).projectOnPlane(up).normalize(), side = new Vector3().crossVectors(up, front);
    pieces.push({ name: i % 3 === 1 ? "lantern" : "rake", at: new Matrix4().compose(drawnPoint(place, d, -0.02), new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(side, up, front)), new Vector3(1.25, 1.25, 1.25)) });
  });
  // A foot bridge over one end of each pond, and baskets full of mushrooms beside the bakeries and the children.
  const upright = (d: Dir, to: Vector3, size: number, at: Vector3) => { const up = new Vector3(...d), front = to.projectOnPlane(up).normalize(); return new Matrix4().compose(at, new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(new Vector3().crossVectors(up, front), up, front)), new Vector3(size, size, size)); };
  place.lakes.forEach((l, i) => { const r = l.angle * GLOBE_R, d = step(l.dir, r * 0.72, BRIDGE[i] ?? 0), across = new Vector3(...d).cross(new Vector3(...l.dir)); pieces.push({ name: "plank", at: upright(d, across, 1.3, new Vector3(...d).setLength(GLOBE_R + LAKE_LEVEL + 0.16)) }); });
  [...place.houses.filter((h) => h.skin === 0).map((h, i) => step(h.dir, 2.0, i * 2 + 1)), ...place.kids.slice(2, 5).map((k, i) => step(k.dir, 1.1, i * 1.9 + 2))].forEach((d, i) => pieces.push({ name: "basket", at: upright(d, new Vector3(Math.sin(i * 1.7), 0.3, Math.cos(i * 1.7)), 1.15, drawnPoint(place, d, -0.02)) }));
  // Snails beside the children and at the ponds, each with its nose to a house or to the water.
  const near = [...place.kids.slice(0, 2).map((k, i) => step(k.dir, 1.5, i * 2.1 + 1)), ...place.lakes.map((l, i) => step(l.dir, l.angle * GLOBE_R + 1.1, i * 2.3 + 0.7)), ...place.houses.slice(5).map((h, i) => step(h.dir, 2.4, i + 0.5))];
  near.forEach((d, i) => { const up = new Vector3(...d), front = new Vector3(Math.sin(i * 2.4), 0.4, Math.cos(i * 2.4)).projectOnPlane(up).normalize(); pieces.push({ name: "snail", at: new Matrix4().compose(drawnPoint(place, d, -0.03), new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(new Vector3().crossVectors(up, front), up, front)), new Vector3(0.8, 0.8, 0.8)) }); });
  // Stand-ins are sewn by region: around the mill, and around each fire.
  return { pieces, casters, middles: [new Vector3(...mill.dir), ...place.fires.map((f) => new Vector3(...f.dir))] };
}

/** On the way up: the burning ball far away with its mill, its houses and some trees, all larger than they are, so that it is known from far. */
export function farWood(place: PlaceDef): SeaSet {
  const def = windOf(place).mill, list: SeaPiece[] = [], up = new Vector3(), at = (dir: Dir, size: number, turn: number) => { up.set(...dir).normalize(); return new Matrix4().compose(up.clone().multiplyScalar(GLOBE_R + 0.1), new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), up).multiply(new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), turn)), new Vector3(size, size, size)); };
  const foot = at(def.dir, 1.5, def.turn - 0.4), cap = foot.clone().multiply(new Matrix4().makeTranslation(0, LAND_AT.cap, 0)); list.push({ name: "mill", at: foot }, { name: "mill-cap", at: cap }); for (let i = 0; i < 4; i++) list.push({ name: "mill-sail", at: cap.clone().multiply(new Matrix4().makeTranslation(0, LAND_AT.axle, LAND_AT.front + 0.12)).multiply(new Matrix4().makeRotationZ(0.6 + (i * Math.PI) / 2)) });
  for (const h of place.houses) list.push({ name: has(`mush${h.skin}far`) ? `mush${h.skin}far` : `mush${h.skin}`, at: at(h.dir, 1.4, h.turn) });
  place.trees.forEach((t, i) => { if (i % 4 === 0) list.push({ name: `tall${i % 3}far`, at: at(t.dir, t.scale * 1.35, i) }); });
  return seaSet(list, "far wood");
}
