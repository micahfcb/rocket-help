/**
 * Draws only the plants in sight. The ground is cut into sectors, and the copies of each mesh lie sorted by sector.
 * When the set of visible sectors changes, the copies in sight move to the front of the buffer.
 */
import { Frustum, InstancedBufferAttribute, InstancedMesh, Matrix4, Sphere, Vector3, type Camera, type InstancedBufferGeometry, type Mesh } from "three";
import { GLOBE_R, type Dir } from "../../contract.ts";

const COUNT = 128, REACH = 0.24;
type Set1 = { parts: { to: InstancedBufferAttribute; from: Float32Array }[]; start: Int32Array; tall: number; share: number; /** Part that is drawn now: grass gets thin when the planet is far away. */ near: number; mesh: Mesh; shown: Uint8Array; from: number; to: number };

export type Sectors = {
  /** `dirs` names the place of each copy. `tall` is the height of one copy in metres. */
  add(mesh: Mesh, dirs: Dir[], tall: number, /** Metres from the eye between which this mesh is drawn, for a rough and a fine shape of the same thing. */ from?: number, to?: number): void;
  update(camera: Camera): void;
  /** Thins out small plants: 0 to 1. */
  thin(meshes: Mesh[], share: number): void;
};

export function createSectors(): Sectors {
  const middles = Array.from({ length: COUNT }, (_, i) => { const y = 1 - (2 * i + 1) / COUNT, r = Math.sqrt(1 - y * y), a = i * 2.399963; return new Vector3(Math.cos(a) * r, y, Math.sin(a) * r); });
  const sets: Set1[] = [], frustum = new Frustum(), m = new Matrix4(), ball = new Sphere(), eye = new Vector3(), seen = new Uint8Array(COUNT);
  const attributes = (mesh: Mesh): InstancedBufferAttribute[] => mesh instanceof InstancedMesh
    ? [mesh.instanceMatrix, mesh.instanceColor].filter((a): a is InstancedBufferAttribute => !!a)
    : Object.values((mesh.geometry as InstancedBufferGeometry).attributes).filter((a): a is InstancedBufferAttribute => a instanceof InstancedBufferAttribute);
  const inRange = (s: Set1, d: number) => d >= s.from && d < s.to;
  return {
    add(mesh, dirs, tall, from = 0, to = 1e9) {
      const of = dirs.map((d) => { let best = -2, at = 0; middles.forEach((c, i) => { const k = c.x * d[0] + c.y * d[1] + c.z * d[2]; if (k > best) { best = k; at = i; } }); return at; });
      const order = dirs.map((_, i) => i).sort((a, b) => of[a] - of[b] || a - b), start = new Int32Array(COUNT + 1);
      for (const s of of) start[s + 1]++; for (let i = 0; i < COUNT; i++) start[i + 1] += start[i];
      const parts = attributes(mesh).map((to) => { const n = to.itemSize, old = to.array as Float32Array, from = new Float32Array(order.length * n); order.forEach((o, i) => { for (let k = 0; k < n; k++) from[i * n + k] = old[o * n + k]; }); return { to, from }; });
      mesh.frustumCulled = false; sets.push({ parts, start, tall, share: 1, near: 1, mesh, shown: new Uint8Array(COUNT).fill(2), from, to });
    },
    update(camera) {
      eye.copy(camera.position); const far = eye.length(); eye.divideScalar(far);
      frustum.setFromProjectionMatrix(m.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
      const horizon = Math.acos(Math.min(1, (GLOBE_R - 0.3) / far));
      for (const s of sets) {
        const edge = Math.cos(Math.min(3.14, horizon + Math.acos((GLOBE_R - 0.3) / (GLOBE_R + 1 + s.tall)) + REACH)); let changed = false;
        const near = s.tall > 0.9 ? 1 : far < 31 ? 1 : far < 38 ? 0.45 : 0.12; if (near !== s.near) { s.near = near; changed = true; }
        for (let i = 0; i < COUNT; i++) {
          ball.center.copy(middles[i]).multiplyScalar(GLOBE_R + s.tall * 0.5 + 0.5); ball.radius = GLOBE_R * REACH + s.tall * 0.6 + 0.6;
          seen[i] = middles[i].dot(eye) > edge && frustum.intersectsSphere(ball) && inRange(s, camera.position.distanceTo(ball.center)) ? 1 : 0; if (seen[i] !== s.shown[i]) { s.shown[i] = seen[i]; changed = true; }
        }
        if (!changed) continue;
        let n = 0;
        for (let i = 0; i < COUNT; i++) if (seen[i]) {
          const a = s.start[i], count = Math.ceil((s.start[i + 1] - a) * s.share * s.near);
          for (const p of s.parts) { const k = p.to.itemSize; (p.to.array as Float32Array).set(p.from.subarray(a * k, (a + count) * k), n * k); }
          n += count;
        }
        for (const p of s.parts) { p.to.clearUpdateRanges(); p.to.addUpdateRange(0, n * p.to.itemSize); p.to.needsUpdate = true; }
        if (s.mesh instanceof InstancedMesh) s.mesh.count = n; else (s.mesh.geometry as InstancedBufferGeometry).instanceCount = n;
        s.mesh.visible = n > 0;
      }
    },
    thin(meshes, share) { for (const s of sets) if (meshes.includes(s.mesh)) { s.share = Math.min(1, share); s.shown.fill(2); } },
  };
}
