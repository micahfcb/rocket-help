/** The heart that drifts by in a boss fight: thick red enamel, one unit across. */
import { ExtrudeGeometry, Mesh, MeshStandardMaterial, Shape, type Object3D } from "three";
import { ROLES } from "./prize.ts";
import { finish } from "./shade.ts";

let made: { shape: ExtrudeGeometry; paint: MeshStandardMaterial } | null = null;
export function createHeart(): Object3D {
  if (!made) {
    const s = new Shape(); s.moveTo(0, -0.62); s.bezierCurveTo(-0.32, -0.36, -0.72, -0.1, -0.72, 0.24); s.bezierCurveTo(-0.72, 0.56, -0.2, 0.7, 0, 0.3); s.bezierCurveTo(0.2, 0.7, 0.72, 0.56, 0.72, 0.24); s.bezierCurveTo(0.72, -0.1, 0.32, -0.36, 0, -0.62);
    made = { shape: new ExtrudeGeometry(s, { depth: 0.1, bevelEnabled: true, bevelSize: 0.13, bevelThickness: 0.2, bevelSegments: 7, curveSegments: 14 }).translate(0, 0, -0.05), paint: finish(new MeshStandardMaterial({ color: "#f01838", roughness: 0.16 }), { extra: { name: "heart", change: ROLES.catch.change } }) };
  }
  return new Mesh(made.shape, made.paint);
}
