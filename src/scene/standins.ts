/** Plain shapes for models that are not delivered yet. */
import { BoxGeometry, BufferGeometry, CylinderGeometry, IcosahedronGeometry, LatheGeometry, Matrix4, MeshLambertMaterial, MeshStandardMaterial, SphereGeometry, TorusGeometry, Vector2, type Material } from "three";
import { finish } from "./shade.ts";
import { leafyBall, stoneShape } from "./globe/plants.ts";
import { AUTUMN_SHAPES, autumnStandIn } from "./globe/autumn-props.ts";
import { FARM_SHAPES, farmStandIn } from "./globe/farm-props.ts";
import { SEA_SHAPES, seaPaint, sewProps } from "./globe/sea-props.ts";

type Part = { shape: BufferGeometry; material: Material };
const cache = new Map<string, Part[]>();
const flat = (color: string) => finish(new MeshLambertMaterial({ color }), { snow: 0.8 });
const shiny = (color: string, roughness = 0.4, metalness = 0, coat = 0) => finish(new MeshStandardMaterial({ color, roughness, metalness }), { rim: 0.6, coat });
const moved = (g: BufferGeometry, x: number, y: number, z: number, rx = 0, rz = 0) => g.applyMatrix4(new Matrix4().makeRotationX(rx).premultiply(new Matrix4().makeRotationZ(rz)).setPosition(x, y, z));

/** Nose +y, window +z, middle at the origin, 2 m tall. */
function rocket(): Part[] {
  const out: Part[] = [], ring = (color: string, pts: [number, number][], rough = 0.35, metal = 0) => out.push({ shape: new LatheGeometry(pts.map(([r, y]) => new Vector2(r, y)), 40), material: shiny(color, rough, metal) });
  const r = (y: number) => 0.5 * Math.pow(Math.max(0, 1 - Math.pow(Math.max(0, (y + 0.45) / 1.45), 1.7)), 0.75) * (y < -0.2 ? 1 - 0.35 * (-0.2 - y) : 1);
  const span = (a: number, b: number, grow = 0) => Array.from({ length: 13 }, (_, i): [number, number] => { const y = a + ((b - a) * i) / 12; return [r(y) + grow, y]; });
  ring("#e9ddc4", span(-0.5, 0.3)); ring("#b8242c", [[r(0.28), 0.28], ...span(0.28, 0.46, 0.03), [r(0.46), 0.46]]); ring("#6fb7de", span(0.45, 1));
  ring("#8d949c", [[0.0, -0.5], [0.46, -0.5], [0.44, -0.6], [0.3, -0.62], [0.26, -0.72], [0.2, -0.72], [0.18, -0.6], [0, -0.6]], 0.35, 1);
  out.push({ shape: moved(new TorusGeometry(0.2, 0.045, 12, 28), 0, 0.02, 0.475, -0.1), material: shiny("#a8adb3", 0.3, 1) });
  out.push({ shape: moved(new SphereGeometry(0.19, 20, 12).scale(1, 1, 0.3), 0, 0.02, 0.47, -0.1), material: finish(new MeshStandardMaterial({ color: "#ffb71c", emissive: "#ff9a10", emissiveIntensity: 1.1, roughness: 0.15 }), { rim: 0.4 }) });
  for (let i = 0; i < 3; i++) {
    const a = i * 2.094 + 1.047, g = new CylinderGeometry(0.035, 0.045, 0.75, 10), m = new Matrix4().makeRotationY(a);
    out.push({ shape: moved(g, 0.52, -0.78, 0, 0, 0.42).applyMatrix4(m), material: shiny("#9aa1a8", 0.35, 1) });
    out.push({ shape: moved(new CylinderGeometry(0.1, 0.12, 0.05, 16), 0.68, -1.12, 0).applyMatrix4(m), material: shiny("#3c4048", 0.5, 1) });
  }
  return out;
}

const make: Record<string, () => Part[]> = {
  rocket5: rocket,
  house: () => [
    { shape: moved(new BoxGeometry(1.6, 1.2, 1.3), 0, 0.6, 0), material: flat("#f0ddbb") },
    { shape: moved(new CylinderGeometry(0.05, 1.32, 0.95, 4, 1).rotateY(Math.PI / 4), 0, 1.66, 0), material: flat("#3e6f9e") },
    { shape: moved(new BoxGeometry(0.36, 0.7, 0.08), 0, 0.35, 0.66), material: flat("#8a3b2a") },
  ],
  tree: () => [
    { shape: moved(new CylinderGeometry(0.08, 0.17, 1.3, 9), 0, 0.6, 0), material: flat("#6b4638") },
    { shape: moved(leafyBall([[0, 0.1, 0, 0.8], [0.5, -0.15, 0.2, 0.55], [-0.45, -0.1, 0.3, 0.6], [0, -0.2, -0.5, 0.55], [0.1, 0.6, 0, 0.55]], 150, 0.3, 2, 8), 0, 1.95, 0), material: finish(new MeshLambertMaterial({ color: "#2b8a7c", vertexColors: true, side: 2 }), { thin: 0.5, snow: 1, sway: 0.02 }) },
  ],
  kids: () => [{ shape: moved(new SphereGeometry(0.14, 12, 10), 0, 0.5, 0), material: flat("#e2ad86") }, { shape: moved(new CylinderGeometry(0.08, 0.16, 0.38, 10), 0, 0.2, 0), material: flat("#f2c22e") }],
  land: () => [{ shape: stoneShape(21), material: flat("#9a5a86") }],
  ornament: () => [{ shape: new SphereGeometry(0.9, 28, 20), material: shiny("#c01a2b", 0.08, 1, 1) }],
  present: () => [{ shape: new BoxGeometry(1.2, 1.2, 1.2), material: shiny("#2d56c8", 0.5) }],
  racecar: () => [{ shape: new BoxGeometry(1.1, 0.5, 2.4), material: shiny("#f0b21a", 0.3) }],
};
export function standIn(full: string): Part[] {
  if (FARM_SHAPES[full]) { let own = cache.get(full); if (!own) { const m = farmStandIn(full); cache.set(full, own = [{ shape: m.geometry, material: m.material as Material }]); } return own; }
  if (AUTUMN_SHAPES[full]) { let own = cache.get(full); if (!own) { const m = autumnStandIn(full); cache.set(full, own = [{ shape: m.geometry, material: m.material as Material }]); } return own; }
  if (SEA_SHAPES[full]) { let own = cache.get(full); if (!own) cache.set(full, own = [{ shape: sewProps([{ name: full, at: new Matrix4() }]).geometry, material: seaPaint() }]); return own; }
  const name = full.startsWith("rocket") ? "rocket5" : full.replace(/burned$/, "").replace(/\d+$/, "");
  let parts = cache.get(name);
  if (!parts) { parts = (make[name] ?? (() => [{ shape: new IcosahedronGeometry(0.7, 3), material: flat("#8a8f9a") }]))(); cache.set(name, parts); }
  return parts;
}
