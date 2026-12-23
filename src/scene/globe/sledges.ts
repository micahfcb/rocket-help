/** Presents on the sledges. They pop up when the party front reaches them. */
import { Color, Matrix4, Quaternion, Vector3, type InstancedMesh } from "three";
import type { LevelState } from "../../contract.ts";
import { has, many } from "../kit.ts";

const PLACES: [number, number, number][] = [[-0.21, 0.4, -0.55], [0.21, 0.4, -0.5], [-0.18, 0.4, 0.02], [0.2, 0.4, 0.46], [0.02, 0.68, -0.38]], WRAPS = ["#ffffff", "#ffe08a", "#9fd8ff", "#ffb0c8", "#b6f0b0"];
export type Load = { meshes: InstancedMesh[]; update(state: LevelState): void; dispose(): void };
export function createLoads(sledges: Matrix4[]): Load {
  if (!has("present1") || !sledges.length) return { meshes: [], update() {}, dispose() {} };
  const n = sledges.length * PLACES.length, meshes = many("present1", n), local = new Matrix4(), out = new Matrix4(), q = new Quaternion(), Y = new Vector3(0, 1, 0), at = sledges.map((s) => new Vector3().setFromMatrixPosition(s).normalize()), from = new Vector3(), p = new Vector3(), size = new Vector3(), c = new Color(); let old = -1;
  for (const m of meshes) { m.frustumCulled = false; m.visible = false; for (let i = 0; i < n; i++) m.setColorAt(i, c.set(WRAPS[i % WRAPS.length])); }
  return {
    meshes,
    update(state) {
      if (state.party === old) return; old = state.party; from.set(...state.partyFrom).normalize();
      sledges.forEach((s, k) => PLACES.forEach((o, j) => {
        const t = Math.min(1, Math.max(0, (state.party * 1.1 - at[k].angleTo(from) / Math.PI - 0.01 * j) / 0.05)), big = 0.26 * (t < 1 ? t * (2.4 - 1.4 * t) : 1);
        local.compose(p.set(o[0], o[1] + big * 0.55, o[2]), q.setFromAxisAngle(Y, k * 1.3 + j * 0.8), size.setScalar(Math.max(big, 1e-4))); out.multiplyMatrices(s, local); for (const m of meshes) m.setMatrixAt(k * PLACES.length + j, out);
      }));
      for (const m of meshes) { m.visible = state.party > 0; m.instanceMatrix.needsUpdate = true; }
    },
    dispose() { for (const m of meshes) m.dispose(); },
  };
}
