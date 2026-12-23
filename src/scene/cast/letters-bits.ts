/** Water drops of the letters boss: tears in fountains, and what drips from a wet eye. One fixed pool in world space, no garbage. */
import { InstancedMesh, MeshLambertMaterial, Object3D, SphereGeometry, Vector3 } from "three";
import { finish } from "../shade.ts";

const DROPS = 110, STEP = 9;
export type Drops = { mesh: InstancedMesh; drop(x: number, y: number, z: number, vx: number, vy: number, vz: number, size: number, life: number): void; update(dt: number): void; clear(): void; dispose(): void };

export function createDrops(): Drops {
  const ball = new SphereGeometry(1, 6, 4), skin = finish(new MeshLambertMaterial({ color: "#a8e8ff", emissive: "#3fa8e8", emissiveIntensity: 0.75 }), { rim: 1.2 }), mesh = new InstancedMesh(ball, skin, DROPS);
  const a = new Float32Array(DROPS * STEP), o = new Object3D(), way = new Vector3(), up = new Vector3(0, 1, 0); let next = 0;
  mesh.name = "letters tears"; mesh.frustumCulled = false;
  const drops: Drops = {
    mesh,
    drop(x, y, z, vx, vy, vz, size, life) { const i = next * STEP; next = (next + 1) % DROPS; a[i] = x; a[i + 1] = y; a[i + 2] = z; a[i + 3] = vx; a[i + 4] = vy; a[i + 5] = vz; a[i + 6] = size; a[i + 7] = 0; a[i + 8] = life; },
    update(dt) {
      let live = 0;
      for (let k = 0; k < DROPS; k++) {
        const i = k * STEP, age = (a[i + 7] += dt), on = age < a[i + 8];
        if (!on) continue; { a[i + 4] -= 9 * dt; a[i] += a[i + 3] * dt; a[i + 1] += a[i + 4] * dt; a[i + 2] += a[i + 5] * dt; way.set(a[i + 3], a[i + 4], a[i + 5]); const fast = way.length(), s = a[i + 6] * Math.min(1, age * 14, (a[i + 8] - age) * 6); o.position.set(a[i], a[i + 1], a[i + 2]); o.quaternion.setFromUnitVectors(up, way.normalize()); o.scale.set(s, s * (1 + fast * 0.14), s); }
        o.updateMatrix(); mesh.setMatrixAt(live++, o.matrix);
      }
      mesh.visible = live > 0; mesh.count = live; mesh.instanceMatrix.needsUpdate = true;
    },
    clear() { a.fill(0); drops.update(0); },
    dispose() { ball.dispose(); skin.dispose(); mesh.dispose(); },
  };
  drops.clear(); return drops;
}
