/** The hungry shell on the way to the orange planet: it snaps, and a stone between its teeth keeps it open. Two halves with one hinge at the back, mouth to +z, 1 m from the hinge to the lip on each side of the middle. */
import { BufferAttribute, BufferGeometry, Color, ConeGeometry, DoubleSide, Group, Mesh, MeshStandardMaterial, SphereGeometry } from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { finish } from "./shade.ts";

const HINGE = -0.8;
/** One half: ribs outside, smooth and pink inside, a wavy lip with teeth. */
function half(upper: boolean): BufferGeometry {
  const parts: BufferGeometry[] = [], c = new Color(), outA = new Color("#ff8a2c"), outB = new Color("#ffd9a0"), dark = new Color("#a83a1c"), flesh = new Color("#ff5a7a"), deep = new Color("#7a1438");
  const RINGS = 9, STEPS = 60, lip = (a: number) => 1 + 0.045 * Math.cos(a * 10);
  for (const inside of [false, true]) {
    const pos: number[] = [], col: number[] = [], index: number[] = [];
    for (let i = 0; i <= RINGS; i++) for (let k = 0; k <= STEPS; k++) {
      // Rays run out from the hinge, as on a real shell.
      const t = i / RINGS, a = (k / STEPS) * Math.PI * 2, x0 = Math.sin(a) * lip(a) * 1.08, z0 = Math.cos(a) * lip(a) * 0.92, x = x0 * t, z = HINGE * 0.55 * (1 - t) + z0 * t, rib = Math.cos(a * 10) * t;
      const y = (inside ? 0.40 : 0.60) * Math.pow(Math.max(0, 1 - t * t), 0.62) + (inside ? 0 : 0.045 * rib * (1 - t * 0.3)) + (inside ? 0.0 : 0.02);
      pos.push(x, y, z); if (inside) c.copy(deep).lerp(flesh, t * t); else c.copy(outA).lerp(outB, 0.5 + 0.5 * Math.cos(t * 17)).lerp(dark, 0.55 * Math.max(0, -rib) + 0.25 * (1 - t)); col.push(c.r, c.g, c.b);
      if (i < RINGS && k < STEPS) { const n = i * (STEPS + 1) + k, m = n + STEPS + 1; if (inside) index.push(n, m, n + 1, n + 1, m, m + 1); else index.push(n, n + 1, m, n + 1, m + 1, m); }
    }
    const g = new BufferGeometry(); g.setAttribute("position", new BufferAttribute(new Float32Array(pos), 3)); g.setAttribute("color", new BufferAttribute(new Float32Array(col), 3)); g.setIndex(index); g.computeVertexNormals(); parts.push(g);
  }
  const add = (g: BufferGeometry, hue: string) => { g.deleteAttribute("uv"); const n = g.getAttribute("position").count, a = new Float32Array(n * 3); c.set(hue); for (let i = 0; i < n; i++) c.toArray(a, i * 3); g.setAttribute("color", new BufferAttribute(a, 3)); parts.push(g); };
  for (let i = -4; i <= 4; i++) { const a = i * 0.27 + (upper ? 0 : 0.135); if (!upper && i === 4) continue; add(new ConeGeometry(0.095, 0.26, 7).rotateX(Math.PI).translate(Math.sin(a) * 0.98, -0.09, Math.cos(a) * 0.82), "#fff6e0"); }
  if (upper) for (const s of [-1, 1]) { add(new SphereGeometry(0.23, 18, 12).translate(s * 0.34, 0.68, 0.30), "#ffffff"); add(new SphereGeometry(0.125, 14, 10).translate(s * 0.31, 0.71, 0.47), "#1a1430"); add(new SphereGeometry(0.04, 8, 6).translate(s * 0.31 + 0.05, 0.78, 0.575), "#ffffff"); }
  else add(new SphereGeometry(0.42, 18, 12).scale(1, 0.32, 1.25).translate(0, 0.10, 0.12), "#ff3a5e");
  const all = mergeGeometries(parts)!; for (const p of parts) p.dispose(); all.translate(0, 0, -HINGE); return all;
}

export type Snapper = { root: Group; pose(open: number, time: number): void };
let shape: { up: BufferGeometry; down: BufferGeometry; material: MeshStandardMaterial } | null = null;
export function createSnapper(): Snapper {
  shape ??= { up: half(true), down: half(false).rotateZ(Math.PI), material: finish(new MeshStandardMaterial({ vertexColors: true, roughness: 0.42, side: DoubleSide }), { rim: 0.6 }) };
  const root = new Group(), up = new Mesh(shape.up, shape.material), down = new Mesh(shape.down, shape.material); for (const x of [up, down]) { x.position.z = HINGE; root.add(x); } root.name = "snapper";
  return { root, pose(open, time) { const a = 0.05 + 0.62 * open + 0.02 * open * Math.sin(time * 21); up.rotation.x = -a; down.rotation.x = a * 0.85; } };
}
