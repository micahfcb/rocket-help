/** Small life on the sea: fish that jump out of the water before the rocket, gulls around the lighthouse (one has stolen a sprinkle), and paper boats with a candle. Only pictures, four draw calls. */
import { BufferAttribute, BufferGeometry, CapsuleGeometry, ConeGeometry, Group, InstancedMesh, Matrix4, Quaternion, SphereGeometry, Vector3 } from "three";
import { GLOBE_R, type Dir, type LevelState, type PlaceDef, type Tier } from "../../contract.ts";
import { groundHeight, LAKE_LEVEL } from "../../sim/ground.ts";
import { has, many } from "../kit.ts";
import { randomFrom } from "./layout.ts";
import { box, CORAL, CREAM, put, sewBits, WARM, type Bit } from "./sea-props.ts";

export type SeaLife = { group: Group; update(state: LevelState, time: number, dt: number): void; dispose(): void };
const LEVEL = GLOBE_R + LAKE_LEVEL, JUMP = 1.15;
const fish = (): Bit[] => [{ shape: put(new SphereGeometry(1, 14, 10), 0, 0, 0, 0, 0, 0, 0.13, 0.19, 0.42), color: "#ff8a5c", glow: 0.35 }, { shape: put(new SphereGeometry(1, 12, 8), 0, -0.05, 0.02, 0, 0, 0, 0.12, 0.15, 0.38), color: CREAM }, { shape: put(new ConeGeometry(0.2, 0.3, 4), 0, 0, -0.5, Math.PI / 2, 0, 0, 0.35, 1, 1), color: "#ff8a5c", glow: 0.35 }, { shape: put(new ConeGeometry(0.1, 0.22, 4), 0, 0.2, -0.02, -0.5, 0, 0, 0.3, 1, 1), color: "#ff8a5c", glow: 0.35 }, ...[-1, 1].map((x) => ({ shape: put(new SphereGeometry(0.045, 8, 6), x * 0.10, 0.05, 0.27), color: "#16262f" }))];
const gull = (): Bit[] => [{ shape: put(new CapsuleGeometry(0.12, 0.34, 4, 10), 0, 0, 0, Math.PI / 2), color: "#f6f8f8" }, { shape: put(new ConeGeometry(0.04, 0.16, 6), 0, 0.02, 0.38, Math.PI / 2), color: "#f0a030" }, ...[-1, 1].flatMap((x) => [{ shape: box(0.5, 0.035, 0.24, x * 0.32, 0.07, 0.02, 0, 0, x * 0.32), color: "#f6f8f8" }, { shape: box(0.42, 0.03, 0.17, x * 0.72, 0.10, -0.03, 0, x * 0.2, x * -0.22), color: "#7a92a4" }])];
/** Folded from one sheet, with a candle in it. Each fold is there from both sides. */
const folded = (list: number[][][]): BufferGeometry => { const at = list.flatMap(([a, b, c]) => [a, b, c, a, c, b].flat()), g = new BufferGeometry(); g.setAttribute("position", new BufferAttribute(new Float32Array(at), 3)); g.computeVertexNormals(); return g; };
const paper = (): Bit[] => {
  const hull: number[][][] = [], cap: number[][][] = [];
  for (const z of [-1, 1]) for (const x of [-1, 1]) { hull.push([[0, 0.40, 0.62 * z], [0.30 * x, 0.27, 0], [0, 0, 0.24 * z]], [[0.30 * x, 0.27, 0], [0, 0, 0.24 * z], [0, 0, 0]]); cap.push([[0, 0.56, 0], [0.15 * x, 0.17, 0], [0, 0.17, 0.34 * z]]); }
  return [{ shape: folded(hull), color: "#fdfaf0", glow: 0.28 }, { shape: folded(cap), color: "#f2ead8", glow: 0.28 }, { shape: put(new SphereGeometry(0.06, 8, 6), 0, 0.36, 0.38), color: WARM, glow: 3 }];
};

export function createSeaLife(place: PlaceDef, tier: Tier): SeaLife {
  const group = new Group(), low = tier === "low", rnd = randomFrom(57), sets: InstancedMesh[] = [], own: BufferGeometry[] = [], gone = new Matrix4().makeScale(0, 0, 0); group.name = "sea life";
  const flock = (name: string, bits: () => Bit[], n: number) => { const real = has(name), mesh = real ? many(name, n)[0] : (() => { const one = sewBits([{ bits: bits(), at: new Matrix4() }]); own.push(one.geometry); return new InstancedMesh(one.geometry, one.material, n); })(); mesh.frustumCulled = false; for (let i = 0; i < n; i++) mesh.setMatrixAt(i, gone); group.add(mesh); sets.push(mesh); return mesh; };
  const FISH = 3, GULLS = low ? 3 : 5, BOATS = low ? 5 : 9, leaps = flock("fish", fish, FISH), birds = flock("gullfly", gull, GULLS), boats = flock("paperboat", paper, BOATS), loot = flock("-", () => [{ shape: put(new CapsuleGeometry(0.085, 0.27, 4, 10), 0, 0, 0, 0, 0, Math.PI / 2), color: "#ff4d6a", glow: 0.5 }], 1), light = new Vector3(...place.sea!.light), sea = (d: Vector3) => groundHeight(place, d.toArray() as Dir) < LAKE_LEVEL - 0.35;
  const jumps = Array.from({ length: FISH }, () => ({ t: 9, from: new Vector3(), to: new Vector3() })); let next = 1.5, turn = 0;
  const drift: { up: Vector3; way: Vector3; seed: number }[] = []; for (let i = 0; i < 400 && drift.length < BOATS; i++) { const isle = place.bumps[1 + (drift.length % (place.bumps.length - 1))], a = rnd() * 6.283, up = new Vector3(...isle.dir), way = new Vector3(Math.sin(a), 0.3, Math.cos(a)).projectOnPlane(up).normalize(); up.addScaledVector(way, Math.tan(isle.angle + 0.10 + rnd() * 0.05)).normalize(); if (sea(up) && place.kids.every((k) => up.distanceTo(new Vector3(...k.dir)) > 0.12)) drift.push({ up, way: way.projectOnPlane(up).normalize(), seed: rnd() * 6 }); }
  const e = new Vector3(0, 1, 0).cross(light).normalize(), f = light.clone().cross(e), p = new Vector3(), up = new Vector3(), way = new Vector3(), side = new Vector3(), m = new Matrix4(), flap = new Matrix4(), q = new Quaternion(), s = new Vector3();
  /** Stands at p, its front toward `way`. */
  const at = (size: number) => { side.crossVectors(up, way).normalize(); way.crossVectors(side, up); return m.compose(p, q.setFromRotationMatrix(m.makeBasis(side, up, way)), s.setScalar(size)); };
  return {
    group,
    update(state, time, dt) {
      // One fish after the other, a few metres before the rocket, across its way.
      if ((next -= dt) < 0) {
        next = 2.2 + 2.4 * ((turn * 0.37) % 1); const j = jumps[turn++ % FISH]; up.set(...state.rocket.pos).normalize(); way.set(...(state.rocket.view ?? state.rocket.nose)).projectOnPlane(up).normalize(); side.crossVectors(way, up); const k = turn % 2 ? 1 : -1;
        j.from.copy(up).addScaledVector(way, 0.42).addScaledVector(side, 0.20 * k).normalize(); j.to.copy(up).addScaledVector(way, 0.47).addScaledVector(side, 0.05 * k).normalize(); if (sea(j.from) && sea(j.to)) j.t = 0;
      }
      jumps.forEach((j, i) => { if (j.t > JUMP) { leaps.setMatrixAt(i, gone); return; } j.t += dt; const t = Math.min(1, j.t / JUMP); up.copy(j.from).lerp(j.to, t).normalize(); way.copy(j.to).sub(j.from).normalize().addScaledVector(up, 1.5 * (1 - 2 * t)).normalize(); p.copy(up).multiplyScalar(LEVEL - 0.35 + 6.2 * t * (1 - t)); up.addScaledVector(way, -up.dot(way)).normalize(); leaps.setMatrixAt(i, at(1.25)); });
      for (let i = 0; i < GULLS; i++) { const a = time * (0.34 + 0.03 * i) + i * 2.1, r = 4.4 + i * 1.3, y = GLOBE_R + 5.2 + i * 0.8 + 0.5 * Math.sin(time * 0.7 + i); up.copy(light); p.copy(light).multiplyScalar(y).addScaledVector(e, Math.cos(a) * r).addScaledVector(f, Math.sin(a) * r); way.copy(e).multiplyScalar(-Math.sin(a)).addScaledVector(f, Math.cos(a)); up.addScaledVector(e, -0.35 * Math.cos(a)).addScaledVector(f, -0.35 * Math.sin(a)).normalize(); at(1); if (i === 0) loot.setMatrixAt(0, flap.makeTranslation(0, -0.03, 0.48).premultiply(m)); birds.setMatrixAt(i, m.multiply(flap.makeScale(1, 1 + 2.6 * Math.max(0, Math.sin(time * 5 + i * 2)) * Math.max(0, Math.sin(time * 0.9 + i)), 1))); }
      drift.forEach((d, i) => { up.copy(d.up); way.copy(d.way).applyAxisAngle(d.up, 0.5 * Math.sin(time * 0.2 + d.seed)); p.copy(up).addScaledVector(d.way, 0.02 * Math.sin(time * 0.13 + d.seed)).normalize().multiplyScalar(LEVEL + 0.04 * Math.sin(time * 1.4 + d.seed)); side.crossVectors(up, way); up.addScaledVector(side, 0.10 * Math.sin(time * 1.1 + d.seed)).normalize(); boats.setMatrixAt(i, at(1.35)); });
      for (const x of sets) x.instanceMatrix.needsUpdate = true;
    },
    dispose() { for (const g of own) g.dispose(); for (const x of sets) x.dispose(); },
  };
}
