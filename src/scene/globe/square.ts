/** The open snow before the village in the last picture, in metres as that picture sees it: x to the right, z toward the eye. */
import { Vector3 } from "three";
import { GLOBE_R, type Dir, type PlaceDef } from "../../contract.ts";
import { villageOf } from "../camera.ts";
import { styleOf } from "../styles.ts";

export type Square = { at(x: number, z: number): Dir; /** Along the ground toward the eye. */ out: Dir; right: Dir };
export function squareOf(place: PlaceDef): Square {
  const { up, way } = villageOf(place), side = new Vector3().crossVectors(way, up), a = styleOf(place).win.turn - 0.12;
  const out = way.clone().multiplyScalar(-Math.cos(a)).addScaledVector(side, Math.sin(a)), right = new Vector3().crossVectors(up, out), v = new Vector3();
  return { out: out.toArray(), right: right.toArray(), at: (x, z) => { const m = Math.hypot(x, z) || 1, w = m / GLOBE_R; return v.copy(up).multiplyScalar(Math.cos(w)).addScaledVector(right, (Math.sin(w) * x) / m).addScaledVector(out, (Math.sin(w) * z) / m).toArray(); } };
}
