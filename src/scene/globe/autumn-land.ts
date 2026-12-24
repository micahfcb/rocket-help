/** What stands on the autumn planet and never moves: the tower of the mill, and rakes beside the piles. Also the long shadows of the tall trees, for the painter. */
import { Matrix4, Quaternion, Vector3 } from "three";
import { type Dir, type PlaceDef } from "../../contract.ts";
import { LAND_AT } from "./autumn-sizes.ts";
import { millAt, pilesOf, windOf } from "./autumn-wind.ts";
import { metres, step } from "./layout.ts";
import type { Caster } from "./paint.ts";
import type { SeaPiece } from "./sea-props.ts";
import { drawnPoint } from "./shape.ts";

export function autumnLand(place: PlaceDef): { pieces: SeaPiece[]; casters: Caster[]; middles: Vector3[] } {
  const pieces: SeaPiece[] = [], casters: Caster[] = [], mill = windOf(place).mill;
  const cast = (dir: Dir, kind: number, wide: number, high: number, dark: number) => casters.push({ dir, kind, wide, high, dark, turn: 0 });
  pieces.push({ name: "mill", at: millAt(place).foot }); cast(mill.dir, 2, 1.5, 9, 0.9);
  for (const t of place.trees) cast(t.dir, 4, LAND_AT.crown * t.scale, LAND_AT.tree * t.scale, 0.86);
  pilesOf(place).forEach((p, i) => {
    cast(p.dir, 3, LAND_AT.pile, LAND_AT.pileHigh, 0.75);
    // A rake leans at each second pile, away from its fire.
    if (i % 2) return; const d = step(p.dir, LAND_AT.pile + 0.25, i * 1.7 + 0.6); if (place.trees.some((t) => metres(t.dir, d) < 0.6)) return;
    const up = new Vector3(...d), front = new Vector3(...d).sub(new Vector3(...p.dir)).projectOnPlane(up).normalize(), side = new Vector3().crossVectors(up, front);
    pieces.push({ name: "rake", at: new Matrix4().compose(drawnPoint(place, d, -0.02), new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(side, up, front)), new Vector3(1.15, 1.15, 1.15)) });
  });
  // Stand-ins are sewn by region: around the mill, and around each fire.
  return { pieces, casters, middles: [new Vector3(...mill.dir), ...place.fires.map((f) => new Vector3(...f.dir))] };
}
