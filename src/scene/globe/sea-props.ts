/**
 * Stand-ins for the sea pack: lighthouse, stilt houses, piers, boats, rocks, lanterns, the sleeping ferry. Plain shapes with paint per corner, sewn together, one draw call per island.
 * Each name goes away by itself as soon as the real model is loaded.
 */
import { BoxGeometry, BufferAttribute, BufferGeometry, CapsuleGeometry, Color, ConeGeometry, CylinderGeometry, Euler, Group, LatheGeometry, Matrix3, Matrix4, Mesh, MeshLambertMaterial, Quaternion, SphereGeometry, TorusGeometry, Vector2, Vector3, type Camera } from "three";
import { GLOBE_R } from "../../contract.ts";
import { HERO_HOLE, seaHero } from "../hero-hole.ts";
import { finish } from "../shade.ts";
import { stoneShape } from "./plants.ts";

/** One painted shape. `glow`: how strongly it shines by itself. */
export type Bit = { shape: BufferGeometry; color: string; glow?: number };
export const put = (shape: BufferGeometry, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx) => shape.applyMatrix4(new Matrix4().compose(new Vector3(x, y, z), new Quaternion().setFromEuler(new Euler(rx, ry, rz)), new Vector3(sx, sy, sz)));
export const box = (w: number, h: number, d: number, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => put(new BoxGeometry(w, h, d), x, y, z, rx, ry, rz);
export const pole = (a: number, b: number, h: number, x = 0, y = 0, z = 0, n = 10) => put(new CylinderGeometry(a, b, h, n), x, y, z);
export const round = (pts: [number, number][], n = 28) => new LatheGeometry(pts.map(([r, y]) => new Vector2(r, y)), n);
export const RED = "#c8301f", CREAM = "#f2e6cc", WOOD = "#7a5a48", DARK = "#2a3a48", WARM = "#ffc46a", TEAL = "#2f7f8c", CORAL = "#d86a4a";

/** Lamp of the lighthouse over the foot of the tower, in metres. */
export const LAMP_UP = 7.35;
export const gable = (w: number, h: number, d: number, x: number, y: number, z: number) => { const g = new CylinderGeometry(0.02, 1, 1, 4, 1).rotateY(Math.PI / 4); return put(g, x, y + h / 2, z, 0, 0, 0, w * 0.72, h, d * 0.72); };
function lighthouse(): Bit[] {
  const out: Bit[] = [], r = (y: number) => 1.22 - 0.46 * Math.pow(y / 6.5, 0.8); const cuts = [0, 1.35, 2.7, 3.95, 5.2, 6.4];
  for (let i = 0; i < 5; i++) { const a = cuts[i], b = cuts[i + 1]; out.push({ shape: round([[r(a), a], [r((a + b) / 2), (a + b) / 2], [r(b), b]]), color: i % 2 ? CREAM : RED }); }
  out.push({ shape: round([[1.5, -0.6], [1.5, 0.12], [1.3, 0.2], [1.2, 0.2]]), color: "#b8b4ac" }, { shape: round([[0.7, 6.4], [1.16, 6.62], [1.18, 6.74], [0, 6.74]]), color: "#d8cdb8" });
  out.push({ shape: put(new TorusGeometry(1.1, 0.035, 6, 32), 0, 7.12, 0, Math.PI / 2), color: DARK }); for (let i = 0; i < 10; i++) { const a = i * 0.6283; out.push({ shape: pole(0.025, 0.025, 0.4, Math.sin(a) * 1.1, 6.92, Math.cos(a) * 1.1, 5), color: DARK }); }
  for (let i = 0; i < 8; i++) { const a = i * 0.7854; out.push({ shape: pole(0.03, 0.03, 1.1, Math.sin(a) * 0.62, 7.3, Math.cos(a) * 0.62, 5), color: DARK }); }
  out.push({ shape: round([[0.80, 7.85], [0.82, 7.95], [0.5, 8.3], [0.12, 8.55], [0.10, 8.75], [0, 8.78]]), color: RED }, { shape: put(new SphereGeometry(0.13, 12, 8), 0, 8.88, 0), color: "#e8c070" });
  out.push({ shape: box(0.5, 0.9, 0.12, 0, 0.6, 1.16), color: "#5a2a22" }); for (const [y, a] of [[2.0, 0.3], [3.3, -0.5], [4.6, 0.5]]) out.push({ shape: put(new SphereGeometry(0.17, 12, 10), Math.sin(a) * r(y), y, Math.cos(a) * r(y), 0, a, 0, 1, 1.35, 0.45), color: WARM, glow: 1.5 });
  // The small house of the keeper.
  out.push({ shape: box(1.5, 0.95, 1.2, 1.75, 0.42, 0.25), color: CREAM }, { shape: gable(1.75, 0.75, 1.45, 1.75, 0.88, 0.25), color: TEAL }, { shape: box(0.3, 0.34, 0.06, 1.75, 0.5, 0.86), color: WARM, glow: 1.4 });
  return out;
}
/** The burning lens: it turns with the beam, +z is its front. */
const lamp = (): Bit[] => [{ shape: put(new SphereGeometry(0.34, 20, 14), 0, 0, 0, 0, 0, 0, 1, 1.15, 1), color: "#fff0c0", glow: 3.4 }, { shape: put(new CylinderGeometry(0.42, 0.3, 0.16, 20), 0, 0, 0.3, Math.PI / 2), color: "#fff6d8", glow: 4.2 }];

function stilt(k: number): Bit[] {
  const out: Bit[] = [], wall = [CREAM, "#e8c8a8", "#c8dce0"][k], roof = [CORAL, TEAL, "#c98a3c"][k], w = [1.7, 1.5, 1.9][k], h = [1.15, 1.45, 1.1][k], d = 1.4, f = 0.95;
  for (const x of [-1, 1]) for (const z of [-1, 1]) out.push({ shape: pole(0.07, 0.09, 1.9, x * (w / 2 - 0.05), f - 0.95, z * (d / 2 - 0.02)), color: WOOD });
  out.push({ shape: box(w + 0.7, 0.10, d + 0.8, 0, f, 0.1), color: "#96745c" }, { shape: box(w, h, d, 0, f + h / 2, 0), color: wall }, { shape: gable(w + 0.55, 0.85 + 0.2 * k, d + 0.55, 0, f + h - 0.02, 0), color: roof });
  out.push({ shape: box(0.42, 0.8, 0.07, w * 0.2, f + 0.42, d / 2 + 0.01), color: "#6a3a2c" }, { shape: box(0.42, 0.42, 0.07, -w * 0.22, f + h * 0.55, d / 2 + 0.01), color: WARM, glow: 1.7 }, { shape: box(0.07, 0.38, 0.4, w / 2 + 0.01, f + h * 0.55, 0), color: WARM, glow: 1.4 }, { shape: box(0.07, 0.38, 0.4, -w / 2 - 0.01, f + h * 0.55, 0), color: WARM, glow: 1.4 });
  for (let i = -2; i <= 2; i++) out.push({ shape: pole(0.025, 0.025, 0.42, i * (w + 0.6) / 4, f + 0.24, d / 2 + 0.44, 5), color: WOOD }); out.push({ shape: box(w + 0.62, 0.05, 0.05, 0, f + 0.46, d / 2 + 0.44), color: WOOD });
  for (let i = 0; i < 4; i++) out.push({ shape: box(0.5, 0.05, 0.10, w / 2 + 0.1, f - 0.18 - i * 0.22, d / 2 + 0.5 + i * 0.13), color: WOOD });
  out.push({ shape: box(0.22, 0.55, 0.22, w * 0.25, f + h + 0.62, -0.2), color: "#8a5a4a" }); return out;
}
function pier(): Bit[] {
  const out: Bit[] = []; for (let i = 0; i < 13; i++) out.push({ shape: box(1.0 + (i % 3) * 0.05, 0.07, 0.27, (i % 2) * 0.03, 0.38, i * 0.31), color: i % 3 ? "#96745c" : "#a88468" });
  for (let i = 0; i < 3; i++) for (const x of [-0.46, 0.46]) out.push({ shape: pole(0.07, 0.08, 1.5, x, 0, 0.3 + i * 1.6, 7), color: WOOD });
  out.push({ shape: pole(0.05, 0.06, 1.5, 0.5, 1.0, 3.75, 7), color: WOOD }, { shape: put(new SphereGeometry(0.17, 12, 10), 0.5, 1.82, 3.75, 0, 0, 0, 1, 1.2, 1), color: "#ffb458", glow: 2.2 }); return out;
}
/** Pointed at both ends: a circle becomes the plan of a boat. */
const pointed = (g: BufferGeometry, axis: "y" | "z") => { const p = g.getAttribute("position"); for (let i = 0; i < p.count; i++) { const l = Math.min(1, Math.abs(axis === "y" ? p.getY(i) : p.getZ(i))); p.setX(i, p.getX(i) * Math.sqrt(1.06 - l * l)); } return g; };
function boat(k: number): Bit[] {
  const hull = pointed(new SphereGeometry(1, 20, 8, 0, 6.2832, Math.PI / 2, Math.PI / 2), "z"), out: Bit[] = [{ shape: put(hull, 0, 0.62, 0, 0, 0, 0, 0.62, 0.8, 1.42), color: k ? TEAL : CORAL }, { shape: put(pointed(new TorusGeometry(1, 0.075, 6, 28), "y"), 0, 0.62, 0, Math.PI / 2, 0, 0, 0.62, 1.42, 1.5), color: k ? CREAM : CORAL }, { shape: put(pointed(new CylinderGeometry(1, 1, 0.03, 20), "z"), 0, 0.34, 0, 0, 0, 0, 0.50, 1, 1.18), color: "#a07c60" }];
  if (k) out.push({ shape: box(0.62, 0.7, 0.62, 0, 0.75, -0.25), color: CREAM }, { shape: box(0.78, 0.08, 0.8, 0, 1.12, -0.25), color: RED }, { shape: box(0.4, 0.26, 0.05, 0, 0.86, 0.08), color: WARM, glow: 1.5 }); else out.push({ shape: box(1.0, 0.05, 0.24, 0, 0.52, 0.1), color: "#96745c" }, { shape: pole(0.03, 0.035, 1.6, 0, 1.0, -0.4, 6), color: WOOD });
  return out;
}
/** What makes the ferry a whale: tail, fins, open eyes and a mouth. It stays under the water until the whale wakes. */
function whale(): Bit[] {
  const out: Bit[] = [], back = "#35596e";
  out.push({ shape: put(new ConeGeometry(0.95, 3.4, 20), 0, 0.72, -3.55, -Math.PI / 2 + 0.28, 0, 0, 1, 1, 0.72), color: back }); for (const x of [-1, 1]) out.push({ shape: put(new SphereGeometry(1, 18, 10), x * 0.78, 1.42, -5.15, 0.25, x * 0.62, x * -0.18, 0.95, 0.13, 0.46), color: back }, { shape: put(new SphereGeometry(1, 16, 10), x * 1.85, -0.05, 1.5, 0, x * 0.5, x * -0.5, 0.95, 0.12, 0.42), color: back });
  for (const x of [-1, 1]) out.push(...[[0.36, 0, "#fbf6ea", 0.15], [0.26, 0.15, "#2f8a9c", 0], [0.19, 0.235, "#10202c", 0]].map(([r, out1, color, glow]) => ({ shape: put(new SphereGeometry(r as number, 20, 14).translate(0, 0, out1 as number), x * 1.40, 0.72, 2.62, -0.1, x * 1.0, 0), color: color as string, glow: glow as number })), { shape: put(new SphereGeometry(0.06, 10, 8).translate(0.07, 0.10, 0.40), x * 1.40, 0.72, 2.62, -0.1, x * 1.0, 0), color: "#ffffff", glow: 1.2 }, { shape: put(new SphereGeometry(0.39, 20, 8, 0, 6.2832, 0, 1.0), x * 1.40, 0.72, 2.62, -0.45, x * 1.0, 0), color: back }, { shape: put(new TorusGeometry(1.5, 0.03, 6, 24, 1.5), x * 0.12, 0.28, 3.0, Math.PI / 2 + 0.1, 0, x > 0 ? -0.35 : 2.0), color: "#1c2e3a" });
  return out;
}
/** The ferry: a small old steamer, 7.6 m long, front +z. Its hull is a little too round, and nobody asks why. */
function ferry(): Bit[] {
  const out: Bit[] = [], back = "#35596e", belly = "#c8432e";
  out.push({ shape: put(new SphereGeometry(1, 36, 20), 0, 0.35, 0.6, 0, 0, 0, 1.75, 1.5, 3.7), color: back }, { shape: put(new SphereGeometry(1, 32, 14, 0, 6.2832, 1.75, 1.4), 0, 0.42, 0.72, 0, 0, 0, 1.79, 1.5, 3.74), color: belly });
  // A pale rail around the deck, round windows in the hull, a mast with lamps, a ring at the cabin.
  out.push({ shape: put(new TorusGeometry(1, 0.07, 8, 40), 0, 1.42, 0.5, Math.PI / 2, 0, 0, 1.30, 2.85, 1.5), color: CREAM }, { shape: pole(0.05, 0.07, 3.0, 0, 3.1, 2.1, 7), color: WOOD }, { shape: box(1.1, 0.05, 0.05, 0, 4.0, 2.1), color: WOOD }, { shape: put(new SphereGeometry(0.13, 10, 8), 0, 4.65, 2.1), color: WARM, glow: 2.2 }); for (const x of [-1, 1]) { for (let i = 0; i < 5; i++) { const z = -1.5 + i * 0.95, w = Math.sqrt(Math.max(0, 1 - ((z - 0.6) / 3.7) ** 2)); out.push({ shape: put(new SphereGeometry(0.17, 12, 8), x * 1.71 * w * 0.95, 0.78, z, 0, 0, 0, 0.45, 1, 1), color: WARM, glow: 1.5 }); } out.push({ shape: put(new TorusGeometry(0.17, 0.05, 6, 18), x * 0.71, 2.15, 0.62, 0, Math.PI / 2, 0), color: "#f2542d" }); }
  // Deck, cabin, chimney.
  out.push({ shape: put(new CylinderGeometry(1, 1, 0.12, 32), 0, 1.72, 0.2, 0, 0, 0, 1.12, 1, 2.3), color: "#96745c" }, { shape: box(1.35, 0.85, 2.0, 0, 2.18, -0.1), color: CREAM }, { shape: box(1.55, 0.1, 2.25, 0, 2.64, -0.1), color: RED }, { shape: box(0.9, 0.6, 0.8, 0, 2.95, 0.5), color: CREAM }, { shape: box(1.05, 0.09, 0.95, 0, 3.28, 0.5), color: RED });
  for (const x of [-1, 1]) for (let i = 0; i < 4; i++) out.push({ shape: put(new SphereGeometry(0.13, 10, 8), x * 0.68, 2.22, -0.8 + i * 0.47, 0, 0, 0, 0.3, 1, 1), color: WARM, glow: 1.6 });
  out.push({ shape: box(0.6, 0.26, 0.05, 0, 3.0, 0.92), color: WARM, glow: 1.6 }, { shape: pole(0.27, 0.32, 1.15, 0, 3.2, -0.65, 18), color: RED }, { shape: pole(0.285, 0.285, 0.2, 0, 3.5, -0.65, 18), color: CREAM });
  for (const x of [-1, 1]) { for (let i = 0; i < 7; i++) out.push({ shape: pole(0.02, 0.02, 0.34, x * 1.08 * Math.sqrt(1 - ((i - 3) * 0.28) ** 2), 1.94, 0.2 + (i - 3) * 0.64, 5), color: CREAM }); }
  return out;
}
/** A wide barge with nets and crates: its cargo burns. Front +z, deck 0.55 m over the water. */
function barge(): Bit[] {
  const hull = pointed(new SphereGeometry(1, 24, 8, 0, 6.2832, Math.PI / 2, Math.PI / 2), "z"), out: Bit[] = [{ shape: put(hull, 0, 0.62, 0, 0, 0, 0, 1.25, 1.0, 2.6), color: "#2a4a5c" }, { shape: put(pointed(new TorusGeometry(1, 0.06, 6, 32), "y"), 0, 0.62, 0, Math.PI / 2, 0, 0, 1.25, 2.6, 1.7), color: CREAM }, { shape: put(pointed(new CylinderGeometry(1, 1, 0.05, 24), "z"), 0, 0.52, 0, 0, 0, 0, 1.18, 1, 2.45), color: "#96745c" }];
  out.push({ shape: box(0.55, 0.5, 0.5, 0.35, 0.8, -1.45, 0, 0.3), color: "#a8825a" }, { shape: box(0.4, 0.36, 0.4, -0.35, 0.73, -1.5, 0, -0.2), color: "#8a5a3a" }, { shape: pole(0.05, 0.06, 1.7, 0, 1.4, 1.75, 7), color: WOOD }, { shape: put(new SphereGeometry(0.17, 12, 10), 0, 2.32, 1.75, 0, 0, 0, 1, 1.2, 1), color: "#ffb458", glow: 2.2 }); for (const x of [-1, 1]) out.push({ shape: put(new TorusGeometry(0.17, 0.06, 6, 16), x * 1.17, 0.42, 0.6, 0, Math.PI / 2, 0), color: "#f2542d" }); return out;
}
const buoy = (): Bit[] => [{ shape: put(new SphereGeometry(0.42, 18, 12), 0, 0.1, 0), color: RED }, { shape: pole(0.05, 0.16, 0.7, 0, 0.7, 0), color: CREAM }, { shape: put(new SphereGeometry(0.15, 12, 8), 0, 1.12, 0), color: WARM, glow: 2 }];
const rock = (seed: number) => (): Bit[] => [{ shape: stoneShape(seed, 2), color: "#2b3c4b" }];
const post = (): Bit[] => [{ shape: pole(0.045, 0.06, 1.9, 0, 0.9, 0, 7), color: WOOD }];
/** A paper lantern that hangs under its place, and one piece of rope: 1 m long along +z. */
const lantern = (k: number) => (): Bit[] => [{ shape: put(new SphereGeometry(0.15, 12, 8), 0, -0.2, 0, 0, 0, 0, 1, 1.15, 1), color: ["#ffb050", "#ff7a5a", "#ffe0a0"][k], glow: 1.5 }, { shape: pole(0.05, 0.05, 0.03, 0, -0.03, 0, 8), color: WOOD }];
const cord = (): Bit[] => [{ shape: box(0.022, 0.022, 1, 0, 0, 0.5), color: "#5a4a44" }];
const net = (): Bit[] => { const out: Bit[] = []; for (const x of [-0.75, 0.75]) out.push({ shape: pole(0.04, 0.05, 1.4, x, 0.65, 0, 6), color: WOOD }); for (let i = 0; i < 6; i++) out.push({ shape: box(1.5, 0.018, 0.018, 0, 0.32 + i * 0.18, 0), color: "#c8d8d8" }, { shape: box(0.018, 0.95, 0.018, -0.62 + i * 0.25, 0.77, 0), color: "#c8d8d8" }); out.push({ shape: put(new SphereGeometry(0.09, 8, 6), -0.4, 1.2, 0.03), color: CORAL }, { shape: put(new SphereGeometry(0.09, 8, 6), 0.2, 0.9, 0.03), color: CORAL }); return out; };
const gull = (): Bit[] => [{ shape: put(new CapsuleGeometry(0.10, 0.22, 4, 10), 0, 0.2, 0, Math.PI / 2 - 0.2), color: "#f4f6f4" }, { shape: put(new SphereGeometry(0.085, 10, 8), 0, 0.34, 0.2), color: "#f4f6f4" }, { shape: put(new ConeGeometry(0.03, 0.12, 6), 0, 0.33, 0.32, Math.PI / 2), color: "#f0a030" }, { shape: box(0.22, 0.03, 0.3, 0, 0.25, -0.1), color: "#8aa0ac" }];

export const SEA_SHAPES: Record<string, () => Bit[]> = { lighthouse, sealamp: lamp, stilt0: () => stilt(0), stilt1: () => stilt(1), stilt2: () => stilt(2), pier, barge, boat0: () => boat(0), boat1: () => boat(1), ferry, whale, buoy, searock0: rock(31), searock1: rock(47), post, net, gull, sealantern0: lantern(0), sealantern1: lantern(1), sealantern2: lantern(2), cord };

let material: MeshLambertMaterial | null = null;
/** Paint per corner, and a glow in its alpha. One material for all. */
export const seaPaint = () => (material ??= finish(new MeshLambertMaterial({ vertexColors: true }), { rim: 0.25, extra: { name: "sea paint", change(s) {
  s.uniforms.uSeaHero = seaHero;
  s.vertexShader = s.vertexShader.replace("void main() {", "attribute float aGlow; varying float vGlow;\nvoid main() { vGlow = aGlow;");
  s.fragmentShader = s.fragmentShader.replace("void main() {", `varying float vGlow; uniform vec4 uSeaHero;\nvoid main() {${HERO_HOLE}`).replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * vGlow;");
} } }));

export type SeaPiece = { name: string; at: Matrix4 };
const bits = new Map<string, Bit[]>(), bitsOf = (name: string) => { let b = bits.get(name); if (!b) bits.set(name, b = SEA_SHAPES[name]()); return b; };
/** One mesh from many stand-ins. */
export const sewProps = (list: SeaPiece[]): Mesh => sewBits(list.map((p) => ({ bits: bitsOf(p.name), at: p.at })));
/** The same from shapes that have no name. */
export function sewBits(list: { bits: Bit[]; at: Matrix4 }[]): Mesh {
  let verts = 0, count = 0; for (const p of list) for (const b of p.bits) { verts += b.shape.getAttribute("position").count; count += b.shape.index?.count ?? b.shape.getAttribute("position").count; }
  const position = new Float32Array(verts * 3), normal = new Float32Array(verts * 3), color = new Float32Array(verts * 3), glow = new Float32Array(verts), index = verts > 65535 ? new Uint32Array(count) : new Uint16Array(count), v = new Vector3(), n3 = new Matrix3(), c = new Color(); let at = 0, k = 0;
  for (const p of list) { n3.getNormalMatrix(p.at); for (const b of p.bits) {
    const a = b.shape.getAttribute("position"), n = b.shape.getAttribute("normal"), tone = b.shape.getAttribute("color"); c.set(b.color);
    for (let i = 0; i < a.count; i++) { v.fromBufferAttribute(a, i).applyMatrix4(p.at).toArray(position, (at + i) * 3); v.fromBufferAttribute(n, i).applyMatrix3(n3).normalize().toArray(normal, (at + i) * 3); const t = tone ? tone.getX(i) : 1; color.set([c.r * t, c.g * t, c.b * t], (at + i) * 3); glow[at + i] = b.glow ?? 0; }
    const from = b.shape.index; if (from) for (let i = 0; i < from.count; i++) index[k++] = from.getX(i) + at; else for (let i = 0; i < a.count; i++) index[k++] = i + at; at += a.count;
  } }
  const g = new BufferGeometry(); g.setAttribute("position", new BufferAttribute(position, 3)); g.setAttribute("normal", new BufferAttribute(normal, 3)); g.setAttribute("color", new BufferAttribute(color, 3)); g.setAttribute("aGlow", new BufferAttribute(glow, 1)); g.setIndex(new BufferAttribute(index, 1)); g.computeBoundingSphere(); return new Mesh(g, seaPaint());
}
/** Stand-ins that never move, one mesh for each middle (an island). Behind the horizon nothing is drawn. */
export function createSeaProps(pieces: SeaPiece[], middles: Vector3[]): { group: Group; update(camera: Camera): void; dispose(): void } {
  const group = new Group(), sets: SeaPiece[][] = middles.map(() => []), v = new Vector3(), parts: { mesh: Mesh; middle: Vector3; over: number }[] = []; group.name = "sea props";
  for (const p of pieces) { v.setFromMatrixPosition(p.at).normalize(); let best = -2, at = 0; middles.forEach((m, i) => { const k = m.dot(v); if (k > best) { best = k; at = i; } }); sets[at].push(p); }
  sets.forEach((s, i) => { if (!s.length) return; const mesh = sewProps(s), p = mesh.geometry.getAttribute("position"); let over = 0; for (let k = 0; k < p.count; k++) { v.fromBufferAttribute(p, k); over = Math.max(over, Math.acos(Math.min(1, (GLOBE_R - 0.4) / v.length())) + v.normalize().angleTo(middles[i])); } group.add(mesh); parts.push({ mesh, middle: middles[i], over }); });
  return { group, update(camera) { const far = camera.position.length(), horizon = Math.acos(Math.min(1, (GLOBE_R - 0.4) / far)); v.copy(camera.position).divideScalar(far); for (const p of parts) p.mesh.visible = v.angleTo(p.middle) < horizon + p.over; }, dispose() { for (const p of parts) p.mesh.geometry.dispose(); } };
}
