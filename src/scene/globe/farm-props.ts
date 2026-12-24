/**
 * Stand-ins for the farm pack: corn, beans, scarecrow, tools, fences, one small lettuce. Plain shapes with paint per corner.
 * 1 = 1 metre, y up, foot on y = 0, front +z. Each name goes away by itself as soon as the real model is loaded.
 * Nothing here moves in the wind: on this planet only the giant carrot of the next hole may wiggle.
 */
import { BufferAttribute, BufferGeometry, ConeGeometry, CylinderGeometry, DoubleSide, Matrix4, Mesh, MeshLambertMaterial, SphereGeometry, TorusGeometry } from "three";
import { HERO_HOLE, seaHero } from "../hero-hole.ts";
import { finish } from "../shade.ts";
import { box, pole, put, round, SEA_SHAPES, sewBits, type Bit } from "./sea-props.ts";

const LEAF = "#5f9e2c", DEEP = "#38741f", WOOD = "#a87a4c", IRON = "#5f8f96", CREAM = "#efe2c0", STRAW = "#e6c668", PATCH = "#3f78b8";
/** A leaf that bends down: two rows of corners, `n` steps long. */
function blade(long: number, wide: number, bow: number, n = 3): BufferGeometry {
  const at: number[] = [], index: number[] = []; for (let i = 0; i <= n; i++) { const k = i / n, w = wide * Math.sin(Math.min(1, k * 1.15 + 0.12) * Math.PI) * 0.5 + 0.006, y = bow * (k * 1.5 - k * k * 1.9), z = long * k; at.push(-w, y + w * 0.35, z, w, y + w * 0.35, z); if (i) { const q = i * 2; index.push(q - 2, q - 1, q, q - 1, q + 1, q); } }
  const g = new BufferGeometry(); g.setAttribute("position", new BufferAttribute(new Float32Array(at), 3)); g.setIndex(index); g.computeVertexNormals(); return g;
}
function corn(far = false): Bit[] {
  const out: Bit[] = [{ shape: pole(0.035, 0.055, 3.5, 0, 1.75, 0, far ? 3 : 5), color: LEAF }], n = far ? 5 : 9;
  for (let i = 0; i < n; i++) { const h = 0.35 + (i / n) * 2.7; out.push({ shape: put(blade(1.25 - 0.45 * (i / n), 0.17, 0.62, far ? 2 : 4), 0, h, 0, 0, i * 2.5 + 0.4, 0), color: i % 3 ? LEAF : DEEP }); }
  if (!far) for (const [h, a] of [[1.7, 0.6], [2.1, 3.4]]) out.push({ shape: put(new SphereGeometry(0.11, 7, 6), Math.sin(a) * 0.15, h, Math.cos(a) * 0.15, 0.25 * Math.cos(a), 0, -0.25 * Math.sin(a), 1, 2.3, 1), color: "#f0d060" });
  for (let i = 0; i < (far ? 3 : 6); i++) out.push({ shape: put(blade(0.55, 0.07, 0.1, 1), 0, 3.4, 0, -1.15 + 0.1 * (i % 2), i * 1.05, 0), color: "#d8bc6c" }); return out;
}
/** Four poles that meet at the top, with leaves and red flowers. */
function beans(far = false): Bit[] {
  const out: Bit[] = [], n = far ? 14 : 44; for (let i = 0; i < 4; i++) { const a = i * 1.5708 + 0.78; out.push({ shape: put(new CylinderGeometry(0.03, 0.04, 3.8, far ? 3 : 5), Math.sin(a) * 0.36, 1.8, Math.cos(a) * 0.36, -Math.cos(a) * 0.2, 0, Math.sin(a) * 0.2), color: WOOD }); }
  for (let i = 0; i < n; i++) { const k = (i + 0.5) / n, a = i * 2.4, h = 0.25 + k * 3.1, r = 0.74 * (1 - k * 0.78), size = (far ? 0.62 : 0.36) * (1 - 0.3 * k); out.push({ shape: put(blade(size, size * 0.95, 0.12, 2), Math.sin(a) * r, h, Math.cos(a) * r, 0.5, a, 0), color: i % 3 ? "#4c8a2e" : "#7cb43c" }); if (!far && i % 9 === 4) out.push({ shape: put(new SphereGeometry(0.07, 6, 5), Math.sin(a) * (r + 0.12), h + 0.1, Math.cos(a) * (r + 0.12)), color: "#d83a4a" }); }
  return out;
}
/** One small lettuce for the rows. Its own colour comes with each copy. */
function lettuce(): Bit[] {
  const out: Bit[] = [], leaf = (a: number, size: number, tilt: number, tone: string) => { const g = blade(size, size * 1.1, 0.10, 2); out.push({ shape: put(g, 0, 0.03, 0, -tilt, a, 0), color: tone }); };
  for (let i = 0; i < 6; i++) leaf(i * 1.047, 0.42, 0.35, "#c8c8c8"); for (let i = 0; i < 5; i++) leaf(i * 1.257 + 0.5, 0.33, 0.85, "#ffffff"); out.push({ shape: put(new SphereGeometry(0.13, 6, 4), 0, 0.15, 0), color: "#ffffff" }); return out;
}
/** Two poles, an old blue coat, a head of straw under a wide hat. */
function scarecrow(): Bit[] {
  const out: Bit[] = [{ shape: pole(0.05, 0.06, 2.1, 0, 1.0, 0, 6), color: WOOD }, { shape: put(new CylinderGeometry(0.04, 0.04, 1.9, 6), 0, 1.45, 0, 0, 0, Math.PI / 2), color: WOOD }, { shape: round([[0.42, 0.62], [0.36, 1.0], [0.30, 1.5], [0.12, 1.68], [0, 1.7]], 9), color: PATCH }];
  for (const x of [-1, 1]) { out.push({ shape: put(new CylinderGeometry(0.13, 0.19, 0.75, 8), x * 0.52, 1.45, 0, 0, 0, x * Math.PI / 2), color: PATCH }); for (let i = 0; i < 5; i++) out.push({ shape: put(new ConeGeometry(0.025, 0.34, 4), x * 1.02, 1.45 + (i - 2) * 0.05, (i % 2) * 0.05, 0, 0, -x * (1.57 + (i - 2) * 0.16)), color: STRAW }); }
  out.push({ shape: put(new SphereGeometry(0.27, 14, 10), 0, 1.93, 0), color: "#ecd49a" }, { shape: round([[0.60, 2.06], [0.60, 2.10], [0.27, 2.13], [0.21, 2.42], [0, 2.46]], 16), color: STRAW }, { shape: put(new TorusGeometry(0.265, 0.035, 5, 16), 0, 2.16, 0, Math.PI / 2), color: "#c23a3a" }); for (const x of [-0.1, 0.1]) out.push({ shape: put(new SphereGeometry(0.038, 6, 5), x, 1.97, 0.25), color: "#2a1c1c" }); out.push({ shape: put(new TorusGeometry(0.11, 0.018, 4, 10, Math.PI), 0, 1.90, 0.245, 0, 0, Math.PI), color: "#2a1c1c" }); return out;
}
const rainbarrel = (): Bit[] => [{ shape: round([[0.50, 0], [0.62, 0.55], [0.60, 0.9], [0.50, 1.35], [0.44, 1.35], [0.44, 1.24]], 16), color: "#8a5c38" }, ...[0.25, 1.08].map((y) => ({ shape: put(new TorusGeometry(0.575, 0.035, 5, 20), 0, y, 0, Math.PI / 2), color: IRON })), { shape: put(new CylinderGeometry(0.45, 0.45, 0.02, 16), 0, 1.24, 0), color: "#58b4e0", glow: 0.25 }];
const can = (): Bit[] => [{ shape: round([[0.34, 0], [0.34, 0.62], [0.27, 0.72], [0, 0.72]], 14), color: "#3f9ec0" }, { shape: put(new CylinderGeometry(0.045, 0.06, 0.95, 7), 0, 0.52, 0.55, 0.85), color: "#3f9ec0" }, { shape: put(new ConeGeometry(0.15, 0.18, 10), 0, 0.86, 0.93, 0.85 + Math.PI), color: "#e8c860" }, { shape: put(new TorusGeometry(0.30, 0.035, 5, 14, Math.PI), 0, 0.68, -0.05, 0, Math.PI / 2, 0), color: "#e8c860" }];
/** Red box on one wheel, full of cabbages. */
function wheelbarrow(): Bit[] {
  const out: Bit[] = [{ shape: put(new CylinderGeometry(0.62, 0.42, 0.46, 4).rotateY(Math.PI / 4), 0, 0.66, 0, 0, 0, 0, 0.95, 1, 1.35), color: "#c8443a" }, { shape: put(new TorusGeometry(0.24, 0.06, 6, 16), 0, 0.28, 0.92, 0, Math.PI / 2, 0), color: "#3c4448" }]; for (const x of [-0.34, 0.34]) out.push({ shape: put(new CylinderGeometry(0.035, 0.035, 2.3, 6), x, 0.52, -0.1, Math.PI / 2 - 0.12), color: WOOD }, { shape: pole(0.03, 0.03, 0.5, x, 0.25, -0.55, 5), color: WOOD });
  for (const [x, z, r] of [[-0.18, 0.28, 0.25], [0.2, 0.1, 0.27], [-0.12, -0.26, 0.25], [0.18, -0.38, 0.21]]) out.push({ shape: put(new SphereGeometry(r, 10, 8), x, 0.96, z), color: "#a4d060" }); return out;
}
/** Two metres of white pickets. */
const gardenfence = (): Bit[] => [...[0.24, 0.52].map((y) => ({ shape: box(2.0, 0.07, 0.045, 0, y, -0.03), color: "#d8d2c0" })), ...[0, 1, 2, 3, 4, 5].map((i) => ({ shape: put(new CylinderGeometry(0.075, 0.075, 0.78, 4).rotateY(Math.PI / 4), -0.83 + i * 0.333, 0.36, 0.01, 0, 0, 0, 1, 1, 0.5), color: "#f6f2e4" }))];
/** A bed of planks with young plants in two rows. */
function bed(): Bit[] {
  const out: Bit[] = [{ shape: box(3.4, 0.42, 0.10, 0, 0.17, 0.75), color: WOOD }, { shape: box(3.4, 0.42, 0.10, 0, 0.17, -0.75), color: WOOD }, { shape: box(0.10, 0.42, 1.5, 1.65, 0.17, 0), color: "#97693f" }, { shape: box(0.10, 0.42, 1.5, -1.65, 0.17, 0), color: "#97693f" }, { shape: box(3.2, 0.1, 1.4, 0, 0.27, 0), color: "#38241a" }];
  for (let i = 0; i < 10; i++) { const x = -1.32 + (i % 5) * 0.66, z = i < 5 ? 0.36 : -0.36; for (let k = 0; k < 5; k++) out.push({ shape: put(blade(0.30, 0.24, 0.10, 2), x, 0.32, z, -0.55, k * 1.257 + i, 0), color: i < 5 ? "#86c040" : "#8a4a9c" }); } return out;
}
export const FARM_SHAPES: Record<string, () => Bit[]> = { corn, cornfar: () => corn(true), beans, beansfar: () => beans(true), lettuce, scarecrow, rainbarrel, can, wheelbarrow, gardenfence, bed };
for (const name of ["scarecrow", "rainbarrel", "can", "wheelbarrow", "gardenfence", "bed"]) SEA_SHAPES[name] = FARM_SHAPES[name];

let paint: MeshLambertMaterial | null = null;
/** Leaves: thin, and seen from both sides. `aGlow` as in the sea props. */
export const leafPaint = () => (paint ??= finish(new MeshLambertMaterial({ vertexColors: true, side: DoubleSide }), { thin: 0.55, rim: 0.15, extra: { name: "farm leaves", change(s) {
  s.uniforms.uSeaHero = seaHero; s.vertexShader = s.vertexShader.replace("void main() {", "attribute float aGlow; varying float vGlow;\nvoid main() { vGlow = aGlow;");
  s.fragmentShader = s.fragmentShader.replace("void main() {", `varying float vGlow; uniform vec4 uSeaHero;\nvoid main() {${HERO_HOLE}`).replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * vGlow;");
} } }));
export function farmStandIn(name: string): Mesh { const m = sewBits([{ bits: FARM_SHAPES[name](), at: new Matrix4() }]); m.material = leafPaint(); return m; }
