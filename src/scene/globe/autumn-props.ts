/**
 * Stand-ins for the autumn pack: mill, piles of leaves, mushroom houses, tall thin trees, rakes, kite. Plain shapes with paint per corner. The sizes are in autumn-sizes.ts.
 * For the models: 1 = 1 metre, y up, foot on y = 0, front +z. Triangles are for the high version, `far` about a sixth of it.
 *   mill        tower with door (front +z), stone foot, gallery at 4.42 m with rail (2.2 m under the axle, as in the room on the mill). Top at 5.9 m, open: the cap stands there                                2600
 *   mill-cap    foot at y 0, 1.2 m radius, 1.5 m high, axle at y 0.72 to z 1.62, a long gold arrow on top that points to -z: the way that the wind will blow      900
 *   mill-sail   one sail, root in the hub at y 0, tip at y 3.4, cloth 1.25 m wide to +x, faces +z. Used four times                                             300
 *   pile0..2    round heap of leaves, 2.3 m wide, 1.5 m high, all in one clear light gold: it must look like nothing else, from 25 m too. Dry. Wet, smoke and ash are made by the scene                       700
 *   mush0..2    houses, 1.5 m stem, 2.7 m hat, 2.6 to 3.1 m high, round door +z, warm windows                                                               1300
 *   tall0..2    trees: 5.6 m high, bare stem to 2.6 m, crown 1.25 m wide (the place makes them up to 1.4 times larger). 0 pale stem and gold leaves, 1 copper, 2 dark wine. Never pointed like a flame     500
 *   lantern     0.95 m high on a stick, stands beside a pile. Its light is small                                                                               150
 *   rake        1.5 m, stands on its teeth, leans to -z                                                                                                       120
 *   hedgehog    0.8 m long, rolled up asleep, face +z, one red leaf on its back                                                                            500
 *   snail       0.7 m long, its house is a brown mushroom hat, face +z                                                                                          250
 *   kite        1.1 m high, middle at the origin, faces +z, its string starts at the origin                                                                    200
 * The names `tree0..2` and `bridge` belong to the pink pack already, so the trees are called `tall0..2`.
 */
import { BufferAttribute, BufferGeometry, ConeGeometry, CylinderGeometry, DoubleSide, Matrix4, Mesh, MeshLambertMaterial, PlaneGeometry, SphereGeometry, TorusGeometry, Vector3 } from "three";
import { finish } from "../shade.ts";
import { HERO_HOLE, seaHero } from "../hero-hole.ts";
import { LAND_AT as L } from "./autumn-sizes.ts";
import { WIND, windLook } from "./autumn-wind.ts";
import { randomFrom } from "./layout.ts";
import { leafyBall } from "./plants.ts";
import { box, pole, put, round, SEA_SHAPES, sewBits, type Bit } from "./sea-props.ts";

const PLASTER = "#e8d6b0", STONE = "#6f7370", BARK = "#4a342a", BEAM = "#5a3b28", LIT = "#ffc46a", TEAL = "#2c7a74", GOLD = "#e8b040", CLOTH = "#efe0bd", BAND = "#a8402c";
/** One leaf: four corners, a little folded. */
const leaf = (size: number) => { const g = new BufferGeometry(); g.setAttribute("position", new BufferAttribute(new Float32Array([0, 0, 0, 0.38, 0.10, 0.45, 0, 0, 1, -0.38, 0.10, 0.45].map((v) => v * size)), 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.computeVertexNormals(); return g; };
/** The piles: one light gold. */
const PILE = ["#f0bc50", "#e8ac40", "#f6cc68", "#e2a038", "#f0c25a"];
export const LEAVES = ["#c8882a", "#b0521c", "#d8a83c", "#8a3020", "#a86a24"];

function mill(): Bit[] {
  const out: Bit[] = [], r = (y: number) => L.foot + (L.top - L.foot) * Math.pow(y / L.cap, 0.8);
  out.push({ shape: round([[r(0) + 0.22, -0.8], [r(0) + 0.22, 0.5], [r(0.5) + 0.05, 0.72]]), color: STONE }, { shape: round([[r(0.6), 0.6], [r(2), 2], [r(3.4), 3.4]]), color: PLASTER }, { shape: round([[r(3.4), 3.4], [r(4.8), 4.8], [r(6), 6], [r(6) + 0.1, 6], [r(6) + 0.1, 6.12], [0, 6.12]]), color: "#a8704a" });
  for (const y of [1.6, 3.2, 5.5]) out.push({ shape: put(new TorusGeometry(r(y) + 0.02, 0.05, 5, 28), 0, y, 0, Math.PI / 2), color: BEAM });
  // The gallery.
  const w = L.galleryWide, y = L.gallery; out.push({ shape: round([[r(y), y - 0.12], [w, y - 0.12], [w, y], [r(y), y]]), color: "#8f6644" }); for (let i = 0; i < 16; i++) { const a = i * 0.3927; out.push({ shape: pole(0.03, 0.035, 0.62, Math.sin(a) * (w - 0.06), y + 0.3, Math.cos(a) * (w - 0.06), 5), color: BEAM }); if (i % 2) out.push({ shape: put(new CylinderGeometry(0.05, 0.05, 1.5, 5), Math.sin(a) * 1.95, y - 0.62, Math.cos(a) * 1.95, 0.85, a, 0), color: BEAM }); }
  for (const h of [0.34, 0.62]) out.push({ shape: put(new TorusGeometry(w - 0.06, 0.035, 5, 40), 0, y + h, 0, Math.PI / 2), color: BEAM });
  // Round door, round windows.
  out.push({ shape: put(new CylinderGeometry(0.62, 0.62, 0.16, 20), 0, 0.98, r(0.98), Math.PI / 2), color: BEAM }, { shape: put(new CylinderGeometry(0.50, 0.50, 0.2, 20), 0, 0.98, r(0.98) + 0.01, Math.PI / 2), color: TEAL });
  for (const [h, a] of [[2.4, 0.55], [2.6, -0.7], [5.05, 0.1], [5.05, 2.4], [2.6, 2.7]]) out.push({ shape: put(new SphereGeometry(0.24, 14, 10), Math.sin(a) * r(h), h, Math.cos(a) * r(h), 0, a, 0, 1, 1, 0.35), color: LIT, glow: 1.6 }, { shape: put(new TorusGeometry(0.26, 0.05, 6, 16), Math.sin(a) * (r(h) + 0.02), h, Math.cos(a) * (r(h) + 0.02), 0, a, 0), color: BEAM });
  return out;
}
function cap(): Bit[] {
  const y = L.axle, out: Bit[] = [{ shape: round([[1.32, 0.06], [1.36, 0.16], [1.28, 0.55], [1.0, 1.0], [0.55, 1.34], [0.12, 1.5], [0, 1.52]]), color: TEAL }, { shape: put(new TorusGeometry(1.32, 0.07, 6, 32), 0, 0.12, 0, Math.PI / 2), color: GOLD }];
  out.push({ shape: put(new CylinderGeometry(0.17, 0.2, L.front - 0.5, 10), 0, y, 0.5 + (L.front - 0.5) / 2, Math.PI / 2), color: BEAM }, { shape: put(new SphereGeometry(0.30, 14, 10), 0, y, L.front, 0, 0, 0, 1, 1, 0.8), color: GOLD, glow: 0.1 });
  // The arrow: long, gold, clear from every side. It points away from the sails, where the wind will blow.
  out.push({ shape: pole(0.06, 0.07, 0.75, 0, 1.8, 0, 7), color: BEAM }, { shape: box(0.12, 0.13, 2.0, 0, 2.2, 0.1), color: GOLD, glow: 0.28 }, { shape: put(new ConeGeometry(0.46, 0.85, 4), 0, 2.2, -1.25, -Math.PI / 2, 0, 0, 1, 1, 0.6), color: GOLD, glow: 0.28 }); for (const x of [-0.22, 0.22]) out.push({ shape: box(0.08, 0.13, 0.65, x, 2.2, 1.1, 0, x * 3.2), color: GOLD, glow: 0.28 });
  return out;
}
function sail(): Bit[] {
  const h = L.sail, out: Bit[] = [{ shape: put(new CylinderGeometry(0.055, 0.10, h, 6), 0, h / 2, 0), color: BEAM }], w = L.sailWide;
  // The cloth: three fields with a red band, a belly full of wind.
  const field = (from: number, to: number, color: string) => { const g = new PlaneGeometry(w, to - from, 5, 2).translate(w / 2 + 0.03, (from + to) / 2, 0), p = g.getAttribute("position"); for (let i = 0; i < p.count; i++) { const x = p.getX(i) / w, k = (p.getY(i) - 0.7) / (h - 0.75); p.setZ(i, -0.24 * Math.sin(Math.min(1, x) * Math.PI) * (0.5 + 0.5 * Math.sin(k * Math.PI)) - 0.05); } g.computeVertexNormals(); out.push({ shape: g, color, glow: 0.30 }); };
  field(0.7, 2.35, CLOTH); field(2.35, 2.95, BAND); field(2.95, h - 0.05, CLOTH);
  for (let i = 0; i < 6; i++) out.push({ shape: box(w + 0.08, 0.045, 0.045, w / 2, 0.72 + i * ((h - 0.8) / 5), 0.02), color: BEAM }); out.push({ shape: box(0.045, h - 0.75, 0.045, w + 0.03, 0.7 + (h - 0.75) / 2, 0.01), color: BEAM }); return out;
}
/** A round heap with a skin of single leaves, and some that lie around it. */
function pile(k: number): Bit[] {
  const rnd = randomFrom(90 + k), R = L.pile, H = L.pileHigh * (1 + 0.08 * k), out: Bit[] = [{ shape: round([[R, -0.12], [R * 0.97, 0.12], [R * 0.90, H * 0.42], [R * 0.70, H * 0.72], [R * 0.40, H * 0.92], [0, H * 0.99]], 18), color: "#c88a30" }], n = new Vector3(), m = new Matrix4(), t = new Vector3(), b = new Vector3();
  for (let i = 0; i < 230; i++) {
    const on = i < 222, a = rnd() * 6.283, x = on ? Math.sqrt(rnd()) : 1.04 + rnd() * 0.25, y = on ? H * Math.pow(Math.max(0, 1 - x * x), 0.50) : 0.02; n.set(Math.cos(a) * x * (on ? 0.9 : 0), on ? 0.55 + (1 - x) : 1, Math.sin(a) * x * (on ? 0.9 : 0)).normalize();
    // They lie like scales, tips down and a little up from the heap.
    t.set(Math.cos(a) + (rnd() - 0.5) * 1.6, -0.5, Math.sin(a) + (rnd() - 0.5) * 1.6).projectOnPlane(n).normalize().addScaledVector(n, on ? 0.10 + rnd() * 0.5 : 0.06).normalize(); b.crossVectors(n, t).normalize(); n.crossVectors(t, b); m.makeBasis(b, n, t).setPosition(Math.cos(a) * x * R, y, Math.sin(a) * x * R);
    out.push({ shape: leaf(0.26 + rnd() * 0.18).applyMatrix4(m), color: PILE[Math.floor(rnd() * 5) % 5] });
  }
  return out;
}
function mush(k: number): Bit[] {
  const hat = ["#7a3a26", "#7a4258", "#6f6238"][k], h = [1.55, 1.95, 1.45][k], w = [1.38, 1.2, 1.5][k], s = 0.76, out: Bit[] = [];
  out.push({ shape: round([[s + 0.12, -0.2], [s + 0.08, 0.2], [s - 0.05, h * 0.6], [s, h + 0.15]], 20), color: "#dcc9a4" }, { shape: round([[s, h - 0.05], [w * 0.9, h + 0.02], [w, h + 0.12], [w * 0.93, h + 0.5], [w * 0.64, h + 0.98], [w * 0.28, h + 1.22], [0, h + 1.28]], 24), color: hat });
  for (let i = 0; i < 9; i++) { const a = i * 2.4 + k, q = 0.30 + 0.58 * ((i * 0.37) % 1), y = h + 0.12 + 1.14 * Math.sqrt(Math.max(0, 1 - q * q)); out.push({ shape: put(new SphereGeometry(0.17 - 0.05 * q, 10, 6), Math.cos(a) * q * w * 0.97, y - 0.03, Math.sin(a) * q * w * 0.97, 0, 0, 0, 1, 0.45, 1), color: "#ecdcb8" }); }
  out.push({ shape: put(new CylinderGeometry(0.46, 0.46, 0.14, 18), 0, 0.55, s, Math.PI / 2 - 0.1), color: BEAM }, { shape: put(new CylinderGeometry(0.36, 0.36, 0.18, 18), 0, 0.55, s + 0.01, Math.PI / 2 - 0.1), color: ["#2c7a74", "#a86a24", "#3f5a78"][k] });
  for (const a of [0.85, -0.85, 2.5]) out.push({ shape: put(new SphereGeometry(0.2, 12, 8), Math.sin(a) * s * 0.97, h * 0.62, Math.cos(a) * s * 0.97, 0, a, 0, 1, 1, 0.35), color: LIT, glow: 1.9 }, { shape: put(new TorusGeometry(0.22, 0.045, 6, 14), Math.sin(a) * s, h * 0.62, Math.cos(a) * s, 0, a, 0), color: BEAM });
  out.push({ shape: pole(0.11, 0.14, 0.7, w * 0.42, h + 1.08, -w * 0.25, 8), color: STONE }); return out;
}
/** Mostly leaves, only a small body in the middle, and never black below: the light comes through. */
const cloud = (seed: number, far = false) => { const g = leafyBall([[0, 0, 0, 0.9], [0.4, 0.3, 0.1, 0.62], [-0.35, -0.15, 0.25, 0.66], [0.05, 0.1, -0.45, 0.6]], far ? 12 : 30, far ? 0.80 : 0.58, far ? 0 : 1, seed), c = g.getAttribute("color"); for (let i = 0; i < c.count; i++) { const v = 0.42 + 0.62 * c.getX(i); c.setXYZ(i, v, v, v); } return g; };
/** A stem with a few loose clouds of leaves, so that the sky shows between them. */
function tall(k: number, far = false): Bit[] {
  const out: Bit[] = [], H = L.tree, bend = [0.16, -0.12, 0.1][k], at = (y: number) => bend * Math.sin((y / H) * 2.6), stem = ["#d8cdb8", "#5a4032", "#3f3034"][k];
  const g = new CylinderGeometry(0.035, 0.15, H * 0.94, far ? 4 : 6, far ? 2 : 5).translate(0, H * 0.47, 0), p = g.getAttribute("position"); for (let i = 0; i < p.count; i++) p.setX(i, p.getX(i) + at(p.getY(i))); g.computeVertexNormals(); out.push({ shape: g, color: stem });
  if (k === 0 && !far) for (const [y, a] of [[0.5, 0], [0.95, 2], [1.3, 4], [1.75, 1], [2.2, 3]]) out.push({ shape: put(new CylinderGeometry(0.135 - y * 0.012, 0.138 - y * 0.012, 0.06 + (a % 3) * 0.02, 6), at(y), y, 0), color: BARK });
  const clouds: [number, number, number, number, number][] = k === 0 ? [[0.34, 3.35, 0.12, 0.42, 0], [-0.30, 3.85, -0.1, 0.52, 2], [0.26, 4.6, 0.1, 0.60, 0], [-0.16, 5.35, 0, 0.54, 2], [0.04, 6.05, 0, 0.40, 0]] : k === 1 ? [[-0.28, 3.2, 0.1, 0.44, 1], [0.24, 3.8, 0, 0.60, 4], [-0.14, 4.6, 0.05, 0.66, 1], [0.12, 5.4, 0, 0.56, 4], [0, 6.05, 0, 0.38, 1]] : [[0.24, 3.4, 0, 0.50, 3], [-0.18, 4.15, 0.1, 0.62, 5], [0.12, 5.0, 0, 0.62, 3], [-0.02, 5.85, 0, 0.44, 5]];
  const f = H / 6.4; for (const [x, y, z, r, c] of clouds) out.push({ shape: put(cloud(k * 9 + y, far), at(y * f) + x * f, y * f, z * f, 0, 0, 0, r * 1.12 * f, r * 1.02 * f, r * 1.12 * f), color: ["#c09038", "#955028", "#a87e30", "#6a3034", "#a8662e", "#7e3c2c"][c] });
  return out;
}
const lantern = (): Bit[] => [{ shape: pole(0.025, 0.035, 1.25, 0, 0.6, 0, 6), color: BEAM }, { shape: box(0.34, 0.04, 0.04, 0.15, 1.2, 0), color: BEAM }, { shape: put(new CylinderGeometry(0.11, 0.13, 0.26, 8), 0.28, 0.98, 0), color: LIT, glow: 1.5 }, { shape: put(new ConeGeometry(0.17, 0.13, 8), 0.28, 1.17, 0), color: TEAL }, { shape: put(new CylinderGeometry(0.14, 0.14, 0.04, 8), 0.28, 0.83, 0), color: TEAL }];
const rake = (): Bit[] => { const out: Bit[] = [{ shape: put(new CylinderGeometry(0.028, 0.03, 1.5, 6), 0, 0.72, -0.24, -0.32), color: "#a8845c" }, { shape: box(0.62, 0.06, 0.06, 0, 0.06, 0), color: "#a8402c" }]; for (let i = 0; i < 7; i++) out.push({ shape: box(0.025, 0.16, 0.03, -0.27 + i * 0.09, 0, 0.03, 0.25), color: "#c8a060" }); return out; };
const kite = (): Bit[] => { const flat = (pts: number[], color: string): Bit => { const g = new BufferGeometry(); g.setAttribute("position", new BufferAttribute(new Float32Array(pts), 3)); g.computeVertexNormals(); return { shape: g, color, glow: 0.18 }; }, a = [0, 0.6, 0], b = [0.42, 0.12, -0.08], c = [0, -0.62, 0], d = [-0.42, 0.12, -0.08], m = [0, 0.12, 0.06];
  const out = [flat([...m, ...b, ...a], "#f0d060"), flat([...m, ...a, ...d], "#2f8a86"), flat([...m, ...d, ...c], "#f0d060"), flat([...m, ...c, ...b], "#2f8a86")]; for (let i = 0; i < 6; i++) { const y = -0.8 - i * 0.26, x = Math.sin(i * 1.1) * 0.10; out.push(flat([x, y, 0, x + 0.15, y + 0.07, 0, x + 0.15, y - 0.07, 0, x, y, 0, x - 0.15, y - 0.07, 0, x - 0.15, y + 0.07, 0], i % 2 ? "#f0d060" : "#c8502c"), { shape: box(0.018, 0.27, 0.018, x, y + 0.13, 0), color: BEAM }); } return out; };

/** Asleep, rolled up on a wet pile, with one red leaf on its back. */
function hedgehog(): Bit[] {
  const out: Bit[] = [{ shape: put(new SphereGeometry(0.40, 16, 12), 0, 0.26, -0.04, 0, 0, 0, 1, 0.80, 1.12), color: "#6b4a34" }, { shape: put(new SphereGeometry(0.24, 14, 10), 0, 0.20, 0.34, 0, 0, 0, 1, 0.85, 1), color: "#e2bc8c" }, { shape: put(new SphereGeometry(0.065, 10, 8), 0, 0.21, 0.58), color: "#2a1c1c" }], n = new Vector3(), m = new Matrix4(), t = new Vector3(), b = new Vector3();
  for (let i = 0; i < 64; i++) { const y = 1 - (i + 0.5) / 64 * 1.15, a = i * 2.4, q = Math.sqrt(Math.max(0, 1 - y * y)); n.set(Math.cos(a) * q, y, Math.sin(a) * q); if (n.z > 0.62) continue; t.set(0, 0.2, -1).projectOnPlane(n).normalize(); n.addScaledVector(t, 0.6).normalize(); b.crossVectors(n, t).normalize(); t.crossVectors(b, n); m.makeBasis(b, n, t).setPosition(Math.cos(a) * q * 0.36, 0.26 + y * 0.29, -0.04 + Math.sin(a) * q * 0.40); out.push({ shape: new ConeGeometry(0.052, 0.24, 4).translate(0, 0.06, 0).applyMatrix4(m), color: i % 3 ? "#8a6244" : "#c89a68" }); }
  for (const x of [-1, 1]) out.push({ shape: put(new TorusGeometry(0.055, 0.014, 4, 8, Math.PI), x * 0.10, 0.27, 0.545, 0, 0, Math.PI), color: "#2a1c1c" }, { shape: put(new SphereGeometry(0.075, 8, 6), x * 0.17, 0.38, 0.26), color: "#c08a60" }); out.push({ shape: put(leaf(0.42), 0.05, 0.56, -0.24, 0.15, 0.6), color: "#c23a22" }); return out;
}
/** With a brown mushroom hat as its house. */
const snail = (): Bit[] => [{ shape: put(new SphereGeometry(0.12, 12, 8), 0, 0.09, 0.02, 0, 0, 0, 0.85, 0.62, 3.0), color: "#d8a878" }, { shape: put(new SphereGeometry(0.12, 12, 8), 0, 0.22, 0.34), color: "#e0b488" }, { shape: round([[0.10, 0.12], [0.34, 0.16], [0.36, 0.24], [0.27, 0.44], [0.10, 0.54], [0, 0.55]], 18).translate(0, 0, -0.08), color: "#a8683a" }, ...[0, 1, 2, 3, 4].map((i) => ({ shape: put(new SphereGeometry(0.055, 8, 6), Math.sin(i * 1.26) * 0.24, 0.40, -0.08 + Math.cos(i * 1.26) * 0.24, 0, 0, 0, 1, 0.6, 1), color: "#f4e6cc" })), ...[-1, 1].flatMap((x) => [{ shape: put(new CylinderGeometry(0.014, 0.018, 0.2, 5), x * 0.06, 0.38, 0.38, 0.2, 0, x * -0.25), color: "#d8a878" }, { shape: put(new SphereGeometry(0.036, 8, 6), x * 0.085, 0.48, 0.40), color: "#2a1c1c" }])];

export const AUTUMN_SHAPES: Record<string, () => Bit[]> = {
  mill, "mill-cap": cap, "mill-sail": sail, pile0: () => pile(0), pile1: () => pile(1), pile2: () => pile(2), mush0: () => mush(0), mush1: () => mush(1), mush2: () => mush(2),
  tall0: () => tall(0), tall1: () => tall(1), tall2: () => tall(2), tall0far: () => tall(0, true), tall1far: () => tall(1, true), tall2far: () => tall(2, true), rake, lantern, kite, hedgehog, snail,
};
/** What never moves is sewn together by sea-real.ts, which looks for its stand-ins here. */
for (const name of ["mill", "mill-cap", "mill-sail", "rake", "lantern", "snail", "pile0", "mush0", "mush1", "mush2", "tall0", "tall1", "tall2", "tall0far", "tall1far", "tall2far"]) SEA_SHAPES[name] = AUTUMN_SHAPES[name];
/** Trees and cloth: thin, seen from both sides, and they lean with the wind. */
let wood: MeshLambertMaterial | null = null;
export const woodPaint = () => (wood ??= finish(new MeshLambertMaterial({ vertexColors: true, side: DoubleSide }), { thin: 0.42, extra: { name: "autumn wood", change(s) {
  Object.assign(s.uniforms, windLook, { uSeaHero: seaHero });
  s.vertexShader = s.vertexShader.replace("void main() {", `attribute float aGlow; varying float vGlow; ${WIND}\nvoid main() { vGlow = aGlow;`).replace("vSun = sunAt(vW);", LEAN);
  s.fragmentShader = s.fragmentShader.replace("void main() {", `varying float vGlow; uniform vec4 uSeaHero;\nvoid main() {${HERO_HOLE}`).replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * vGlow;");
} } }));
/** Goes after the world position is known. A tree bends more the higher one looks, and comes back in slow gusts. Needs vW, instances and WIND. */
export const LEAN = `
        #ifdef USE_INSTANCING
        { vec3 foot = (modelMatrix * instanceMatrix[3]).xyz, u0 = normalize(foot); float h0 = max(dot(vW - foot, u0), 0.), ph = dot(foot, vec3(.7, .9, .5)), gust = .72 + .28 * sin(uTime * .9 + ph) + .10 * sin(uTime * 2.3 + ph * 2.);
          vW += windWay(u0) * h0 * h0 * .021 * gust; gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.); }
        #endif
        vSun = sunAt(vW);`;
const LEANS = new Set(["tall0", "tall1", "tall2", "tall0far", "tall1far", "tall2far", "mill-sail", "kite"]);
/** One mesh for one stand-in, or for many copies of the same thing. */
export function autumnStandIn(name: string): Mesh { const m = sewBits([{ bits: AUTUMN_SHAPES[name](), at: new Matrix4() }]); if (LEANS.has(name)) m.material = woodPaint(); return m; }
