/** Land and small things that float in the distance. They give space its depth, and never touch the player. */
import { Color, Group, InstancedMesh, Matrix4, Quaternion, Euler, Vector3, type Camera } from "three";
import type { Tier } from "../contract.ts";
import { randomFrom } from "./globe/layout.ts";
import { has, many } from "./kit.ts";

type Bit = { at: Vector3; size: number; turn: Vector3; speed: number };
export type Drift = { group: Group; update(camera: Camera, time: number): void; dispose?(): void };

/** `loop` is the height after which the pieces of the climb come again. 0: they hang around a fixed place. */
function drift(bits: Bit[], names: string[], loop: number, tint: string): Drift {
  const group = new Group(), sets = names.map((name, i) => ({ meshes: many(name, bits.filter((_, k) => k % names.length === i).length || 1), bits: bits.filter((_, k) => k % names.length === i) }));
  const c = new Color(tint); for (const s of sets) for (const m of s.meshes) { m.frustumCulled = false; group.add(m); s.bits.forEach((_, i) => m.setColorAt(i, c)); }
  const m = new Matrix4(), q = new Quaternion(), e = new Euler(), p = new Vector3(), k = new Vector3();
  return {
    group,
    update(camera, time) {
      for (const s of sets) {
        s.bits.forEach((b, i) => {
          p.copy(b.at); p.y += Math.sin(time * 0.25 + b.at.x) * 0.6;
          let size = b.size;
          if (loop) { const y = (((p.y - camera.position.y * b.speed) % loop) + loop) % loop; p.y = camera.position.y - 26 + y; size *= Math.min(1, (loop - y) / 30); }
          q.setFromEuler(e.set(b.turn.x + Math.sin(time * 0.07 + b.at.x) * 0.25, b.turn.y + time * 0.035 * (i % 2 ? 1 : -1), b.turn.z + Math.cos(time * 0.06 + b.at.z) * 0.2));
          m.compose(p, q, k.setScalar(size)); for (const mesh of s.meshes) mesh.setMatrixAt(i, m);
        });
        for (const mesh of s.meshes) mesh.instanceMatrix.needsUpdate = true;
      }
    },
  };
}
const lands = () => (has("land0") ? ["land0", "land1", "land2"] : ["land0"]);

/** The arena: a broken ring of land behind the boss, and a few large pieces that frame the view. */
export function createArenaDrift(tier: Tier, cold = false, /** Over the roofs of a city: only small land, far away. */ town = false): Drift {
  const rnd = randomFrom(23), bits: Bit[] = [];
  const put = (x: number, y: number, z: number, size: number) => bits.push({ at: new Vector3(x, y, z), size, turn: new Vector3((rnd() - 0.5) * 0.5, rnd() * 6, (rnd() - 0.5) * 0.5), speed: 1 });
  if (!town) { put(-19, 5.5, -30, 4.2); put(22, 9, -40, 5.4); put(-27, -7, -26, 3.4); put(19, -7.5, -22, 2.7); }
  const n = town ? 6 : tier === "low" ? 9 : 16;
  for (let i = 0; i < n; i++) { const a = Math.PI * (0.12 + (0.76 * i) / (n - 1)), r = 56 + rnd() * 12; put(Math.cos(a) * r, -6 + Math.sin(a * 2 + 0.6) * 9 + rnd() * 4, -12 - Math.sin(a) * r, 0.7 + rnd() ** 2 * 2.4); }
  return cold ? drift(bits.map((b) => ({ ...b, size: b.size * 0.8 })), ["icechunk"], 0, "#c8e4f4") : drift(bits, lands(), 0, "#ffffff");
}
