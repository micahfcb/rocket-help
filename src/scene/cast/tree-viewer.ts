/** The night planet for the model viewer: ground, rows of branches, top, homes, mirrors and lamps at their true places. Only for development; the game builds its own in src/scene/globe. */
import { BufferAttribute, CircleGeometry, Color, Group, IcosahedronGeometry, Matrix4, Mesh, MeshLambertMaterial, Object3D, Vector3 } from "three";
import { GLOBE_R, type Tier } from "../../contract.ts";
import type * as Models from "../models.ts";
import { MOODS, type Mood } from "../moods.ts";
import { finish } from "../shade.ts";
import { createCapSmoke, createMirrors, createTopStar, createTreeLights, crownRows, lampsOf } from "../tree.ts";

/** A proposal: warm light from the side like a street in winter, deep blue in the shade, pink light that comes back from the needles. */
export const TREE_NIGHT: Mood = {
  ...MOODS.globe, sun: "#ffe2cc", sunPower: 2.3, sunFrom: [-0.62, 0.42, 0.52], sky: "#3c58f0", skyPower: 0.95, bounce: "#ff60a8", bouncePower: 0.26, rim: "#ff9ed0", rimPower: 1.5, haze: "#3a2468", hazePower: 0.5, hazeSun: "#c05a9a", hazeSunPower: 0.35, fog: [0.016, 13, 0.5],
  shade: "#e4e4ff", light: "#fff4ec", grade: [1.12, 1.12, 0.42, 1.04], nebula: "#b090ff", nebulaPower: 0.9, dust: 0.9, dustColor: "#ffffff", glow: 0.22,
};
/** Inside the mirror ball: cool and dusky, so the one real fire is the only warm thing. */
export const BALL_NIGHT: Mood = { ...MOODS.inside, sun: "#b8c4ff", sunPower: 0.7, sunFrom: [-0.3, 0.8, 0.4], sky: "#6a78d8", skyPower: 0.7, bounce: "#6a3a8a", bouncePower: 0.45, rim: "#c0c8ff", rimPower: 1.0, haze: "#1c1440", hazePower: 0.35, hazeSun: "#1c1440", fog: [0.008, 14, 0.4], grade: [1.08, 1.06, 0.3, 1.0], glow: 0.2 };
export type TreeCell = { star?: number; /** Mirrors: longitude, latitude, false flame, wash, bend. */ mirrors?: number[][]; /** Longitude, latitude, turn, which of the three. */ homes?: number[][]; /** Other models: name, longitude, latitude, turn, height, size. */ things?: [string, number, number, number?, number?, number?][]; /** Water in the bowls. */ water?: boolean; /** The far branches everywhere. */ far?: boolean; /** The hatch of ball 2 is open, 0 to 1. */ hatch?: number; /** Round places of melted snow: longitude, latitude, metres. */ bare?: number[][]; garland?: number[][]; balls?: number[]; /** Dark smoke comes out of the cap of this ball. */ smoke?: number; empty?: boolean };
export const TREE_NAMES = ["branch0", "topstar"];

const dirOf = (lon: number, lat: number) => { const a = (lon * Math.PI) / 180, b = (lat * Math.PI) / 180; return new Vector3(Math.sin(a) * Math.cos(b), Math.sin(b), Math.cos(a) * Math.cos(b)); };
const TOP = dirOf(0, 26), noise = (v: Vector3, s: number) => { let k = 0, a = 0.5; for (let i = 0; i < 4; i++, s *= 2.1, a *= 0.5) k += a * (Math.sin(v.x * s + 1.7 * Math.sin(v.z * s * 0.8 + i)) * Math.sin(v.y * s * 1.1 + 2.3 * i) * Math.sin(v.z * s * 0.9 + 1.3 * Math.sin(v.x * s * 0.7)) + 0.5); return k; };
/** Stands at a place of the globe: foot on the ground, front to `turn` degrees (0 looks to the south). */
export function stand(u: Vector3, turn = 0, up = 0, size = 1): Matrix4 { const north = new Vector3(0, 1, 0).addScaledVector(u, -u.y).normalize(), z = north.multiplyScalar(-1), x = new Vector3().crossVectors(u, z); return new Matrix4().makeBasis(x, u, z).multiply(new Matrix4().makeRotationY((turn * Math.PI) / 180)).scale(new Vector3(size, size, size)).setPosition(u.x * (GLOBE_R + up), u.y * (GLOBE_R + up), u.z * (GLOBE_R + up)); }

/** The five large balls: a half circle at the foot of the top, on the side of the start. */
export function ballPlace(i: number): Matrix4 {
  const a = ([-62, -31, 0, 31, 62][i] * Math.PI) / 180, south = new Vector3(0, -1, 0).addScaledVector(TOP, TOP.y).normalize(), east = new Vector3().crossVectors(south, TOP), flat = south.multiplyScalar(Math.cos(a)).addScaledVector(east, -Math.sin(a));
  return new Matrix4().makeBasis(new Vector3().crossVectors(TOP, flat), TOP, flat).setPosition(TOP.clone().multiplyScalar(GLOBE_R + 1.6).addScaledVector(flat, 6.1));
}

export function treeScene(models: typeof Models, tier: Tier, o: TreeCell): { group: Group; dispose(): void } {
  const group = new Group(), ends: (() => void)[] = [], sorts = new Map<string, Matrix4[]>(), lamps: { name: string; at: Matrix4 }[] = [], add = (name: string, at: Matrix4) => { const l = sorts.get(name); if (l) l.push(at); else sorts.set(name, [at]); lamps.push({ name, at }); };
  const homes = o.homes ?? [], mirrors = o.mirrors ?? [], bare = o.bare ?? [], garland = o.garland ?? [], clear = [{ dir: TOP, r: 3 }, ...homes.map(([a, b]) => ({ dir: dirOf(a, b), r: 1.5 })), ...mirrors.map(([a, b]) => ({ dir: dirOf(a, b), r: 0.6 })), ...bare.map(([a, b, r]) => ({ dir: dirOf(a, b), r }))];
  const rows = o.empty ? [] : crownRows(TOP, clear, GLOBE_R, tier === "low" ? 0.85 : 1); for (const { name, at } of rows) add(o.far ? `${name}far` : name, at); if (o.far) lamps.splice(0, lamps.length, ...rows);
  add("top", stand(TOP, 0, -0.1)); homes.forEach(([a, b, t = 0, k = 0]) => add(`home${k}`, stand(dirOf(a, b), t)));
  for (const [name, a, b, t = 0, up = 0, size = 1] of o.things ?? []) {
    const at = stand(dirOf(a, b), t, up, size); add(name, at); if (name === "candle") lamps.push({ name: "garlandlamp", at: at.clone().multiply(new Matrix4().makeTranslation(0, 1.84, 0)) });
    if (name === "meltbowl" && o.water) { const w = new Mesh(new CircleGeometry(2.12, 40).rotateX(-Math.PI / 2), finish(new MeshLambertMaterial({ color: "#1c62c8" }), { rim: 0.8 })); w.applyMatrix4(at); group.add(w); ends.push(() => { w.geometry.dispose(); w.material.dispose(); }); }
  }
  const glass = createMirrors(mirrors.length + 5, tier); group.add(glass.mesh); ends.push(glass.dispose);
  mirrors.forEach(([a, b, on = 1, wash = 0, bend = 0], i) => { const u = dirOf(a, b); add("mirror", stand(u, i * 50)); glass.put(i, u.clone().multiplyScalar(GLOBE_R + 1.42), 1.2); glass.set(i, on, wash, bend); });
  if (o.balls) for (let i = 0; i < 5; i++) {
    const m = ballPlace(i), at = new Vector3().setFromMatrixPosition(m); if (i === 2 && o.hatch !== undefined) { const b = models.model("ball"); b.applyMatrix4(m); const h = b.getObjectByName("hatch")!; h.rotateY(-1.9 * o.hatch); group.add(b); } else add("ball", m); add("cap", m.clone().multiply(new Matrix4().makeTranslation(0, 1.18, 0))); glass.put(mirrors.length + i, at, 1.25); glass.set(mirrors.length + i, 1, 0, o.balls[0] === i ? o.balls[1] ?? 0 : 0);
  }
  if (o.smoke !== undefined) { const s = createCapSmoke(); s.mesh.applyMatrix4(ballPlace(o.smoke).multiply(new Matrix4().makeTranslation(0, 1.75, 0))); group.add(s.mesh); ends.push(s.dispose); }
  // The garland hangs in bows from place to place.
  for (let k = 0; k + 1 < garland.length; k++) for (let i = 0; i < 9; i++) { const t = (i + 0.5) / 9, u = dirOf(garland[k][0], garland[k][1]).lerp(dirOf(garland[k + 1][0], garland[k + 1][1]), t).normalize(); add("garlandlamp", stand(u, i * 77, 2.6 - 3.2 * t * (1 - t))); }
  for (const [name, list] of sorts) for (const m of models.instanced(name, list.length)) { list.forEach((at, i) => m.setMatrixAt(i, at)); m.frustumCulled = false; group.add(m); }
  const star = createTopStar(); star.mesh.applyMatrix4(stand(TOP, 0, 6.3)); star.set(o.star ?? 0); group.add(star.mesh); ends.push(star.dispose);
  const at = lampsOf(lamps), lights = createTreeLights(at, tier); group.add(lights.points); ends.push(lights.dispose);
  // Ground: old needles in plum, snow in the hollows, warm where a lamp is near and wet where the snow has melted.
  const g = new IcosahedronGeometry(GLOBE_R, 70), p = g.attributes.position, tones = new Float32Array(p.count * 3), c = new Color(), v = new Vector3(), plum = new Color("#4a1650"), rose = new Color("#8a2c70"), snow = new Color("#b4c8fa"), wet = new Color("#3a1420"), cell = 2, grid = new Map<string, number[]>(), key = (x: number, y: number, z: number) => `${Math.floor(x / cell)},${Math.floor(y / cell)},${Math.floor(z / cell)}`;
  for (let i = 0; i < at.length; i += 3) { const k = key(at[i], at[i + 1], at[i + 2]); (grid.get(k) ?? grid.set(k, []).get(k)!).push(i); }
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i).normalize(); const n = noise(v, 9), f = noise(v, 31); c.copy(plum).lerp(rose, Math.max(0, f - 0.42) * 2).lerp(snow, Math.min(1, Math.max(0, (n - 0.34) * 4 + (f - 0.47) * 1.6)));
    for (const [a, b, r] of bare) { const d = v.angleTo(dirOf(a, b)) * GLOBE_R + (n - 0.5) * 2; c.lerp(wet, Math.min(1, Math.max(0, (r - d) * 0.9))); }
    c.toArray(tones, i * 3); const r = GLOBE_R - 0.1 + 0.25 * (n - 0.47); p.setXYZ(i, v.x * r, v.y * r, v.z * r);
  }
  g.setAttribute("color", new BufferAttribute(tones, 3)); g.computeVertexNormals(); const ground = new Mesh(g, finish(new MeshLambertMaterial({ vertexColors: true }))); group.add(ground); ends.push(() => { g.dispose(); ground.material.dispose(); });
  return { group, dispose: () => { for (const e of ends) e(); group.traverse((m: Object3D) => { if ((m as { isInstancedMesh?: boolean }).isInstancedMesh) (m as unknown as { dispose(): void }).dispose(); }); } };
}
