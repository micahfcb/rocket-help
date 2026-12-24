/**
 * The way to the vegetable planet: three balls of earth fly side by side, each with a carrot. One wiggles and pops, and something good comes out.
 * It is the lesson for the planet, so the sign is the same as there: the shaking root, the whipping leaves, the bows. The rules own the things (`sprout`).
 */
import { Group, InstancedBufferAttribute, Matrix4, Quaternion, Vector3, type Material } from "three";
import type { LevelState, Thing } from "../contract.ts";
import { borrow, createBows, SHAKE } from "./globe/farm-carrots.ts";
import { changed, has, many } from "./kit.ts";

/** Balls that can be in sight: two rows of three. */
const MOST = 6, X = new Vector3(1, 0, 0), Z = new Vector3(0, 0, 1);
export type FarmFloats = { group: Group; update(things: readonly Thing[], time: number, dt: number): void; dispose(): void };

export function createFarmFloats(): FarmFloats {
  const group = new Group(); group.name = "farm floats";
  const balls = many("sprout", MOST), roots = many("carrot", MOST), paint: Material | null = has("carrot") ? changed("carrot", SHAKE) : null, aShake = new InstancedBufferAttribute(new Float32Array(MOST * 3), 3), own: (() => void)[] = [], bows = createBows(2, true); group.add(bows.mesh);
  for (const b of balls) { b.frustumCulled = false; group.add(b); }
  // The same buffers as the carrots of the planet, but an own list of shakes.
  for (const r of roots) { r.frustumCulled = false; if (paint) { const b = borrow(r.geometry, "aShake", aShake); own.push(b.free); r.geometry = b.shape; r.material = paint; } group.add(r); }
  const pops = new Map<number, number>(), m = new Matrix4(), seat = new Matrix4(), q = new Quaternion(), q1 = new Quaternion(), p = new Vector3(), up = new Vector3(), size = new Vector3();
  return {
    group,
    update(things, time, dt) {
      let n = 0, k = 0, signs = 0;
      for (const t of things) if (t.kind === "sprout" && n < MOST) {
        const s = t.lit || t.alert <= 0 ? 0 : 0.62 + 0.38 * t.alert, c = time * 18, big = t.r * 1.5; if (t.lit) pops.set(t.id, (pops.get(t.id) ?? 0) + dt);
        // The tops look at the eye, which flies behind and above.
        q.setFromAxisAngle(X, 0.95 + 0.06 * Math.sin(time * 0.9 + t.id)).multiply(q1.setFromAxisAngle(Z, 0.16 * Math.sin(time * 0.7 + t.id * 2) + 0.10 * s * Math.sin(c * 0.5))); p.set(...t.pos); p.y += 0.12 * Math.sin(time * 1.3 + t.id * 1.9);
        m.compose(p, q, size.setScalar(big)); for (const b of balls) b.setMatrixAt(n, m); up.set(0, 1, 0).applyQuaternion(q); n++;
        const gone = pops.get(t.id) ?? 0; if (gone > 0.9) continue;
        if (s > 0 && signs < 2) { bows.mesh.setMatrixAt(signs, seat.compose(p, q, size.setScalar(big * 0.62))); bows.aSwing.setXY(signs++, Math.min(1, s * 1.3), Math.sin(c)); }
        // The root swings in its hole. When it pops it shoots out and turns over.
        const beat = 1 + 0.06 * s * Math.sin(c + 1), fat = 0.60 * big * (1 + 0.22 * s) * (1 - gone / 0.9 * 0.5); p.addScaledVector(up, 0.60 * big + big * 0.20 * s * Math.abs(Math.sin(c * 0.5)) + gone * 9 * (1 - gone * 0.4)); q.multiply(q1.setFromAxisAngle(Z, Math.sin(c) * 0.22 * s + gone * 9));
        m.compose(p, q, size.set(fat / Math.sqrt(beat), fat * beat, fat / Math.sqrt(beat))); for (const r of roots) r.setMatrixAt(k, m); aShake.setXYZ(k++, s, c, t.id);
      }
      if (!n) pops.clear();
      for (const [list, count] of [[balls, n], [roots, k]] as const) for (const o of list) { o.count = count; o.visible = count > 0; o.instanceMatrix.needsUpdate = true; }
      aShake.needsUpdate = true; bows.mesh.count = signs; bows.mesh.visible = signs > 0; bows.mesh.instanceMatrix.needsUpdate = bows.aSwing.needsUpdate = true;
    },
    // The buffers belong to the pack. Only the lists of the copies go.
    dispose() { for (const o of [...balls, ...roots]) o.dispose(); paint?.dispose(); bows.free(); for (const f of own) f(); },
  };
}
