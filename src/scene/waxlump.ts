/** The clue on the way to the honey planet: a floating lump of wax with one lid. A hot lid shows here, one at a time, how it differs on the hill: swollen, darker, with fast drips. The lid looks to +z. */
import { Color, Group, InstancedMesh, Matrix4, Object3D, Quaternion, Vector3 } from "three";
import { has, many, thing } from "./kit.ts";

export type WaxLump = { root: Group; /** `soft`: 0 to 1, how far the flame has melted the lid. At 1 it is open. `steam`: water on a hot lid cools it for a moment. */ pose(hot: boolean, soft: number, steam: number, time: number): void; dispose(): void };
const FACE = 0.55, WAX = new Color("#ffffff"), SCORCHED = new Color("#8a4a30");

export function createWaxLump(): WaxLump {
  const root = new Group(), m = new Matrix4(), q = new Quaternion(), p = new Vector3(), s = new Vector3(), c = new Color(), sets: InstancedMesh[] = []; root.name = "waxlump";
  if (has("landwax")) root.add(thing("landwax"));
  const lid = (name: string): Object3D | null => { if (!has(name)) return null; const g = new Group(); for (const x of many(name, 1)) { x.setMatrixAt(0, m.identity()); x.setColorAt(0, WAX); x.frustumCulled = false; g.add(x); sets.push(x); } g.position.z = FACE; root.add(g); return g; };
  const calm = lid("lid"), hot = lid("lidhot"), open = lid("lidopen"), drips = has("driphot") ? many("driphot", 3) : []; for (const x of drips) { x.frustumCulled = false; root.add(x); sets.push(x); }
  const tint = (o: Object3D | null, hue: Color) => { for (const x of (o?.children ?? []) as InstancedMesh[]) { x.setColorAt(0, hue); x.instanceColor!.needsUpdate = true; } };
  return {
    root,
    pose(isHot, soft, steam, time) {
      const gone = soft >= 0.99, beat = 1 + 0.06 * Math.sin(time * 2.4) + 0.02 * Math.sin(time * 6.1), cool = 1 - 0.5 * steam;
      if (calm) { calm.visible = !gone && !isHot; calm.scale.set(1 + 0.04 * soft, 1 - 0.1 * soft, 1 + 1.1 * soft); tint(calm, c.copy(WAX).lerp(SCORCHED, 0.45 * soft)); }
      if (hot) { hot.visible = !gone && isHot; hot.scale.set(1.04, 1.04, beat * cool); tint(hot, c.set("#ffffff").multiplyScalar((0.85 + 0.15 * Math.sin(time * 7.1) * Math.sin(time * 4.3)) * cool)); }
      if (open) open.visible = gone;
      for (const x of drips) { for (let i = 0; i < 3; i++) { const pull = (time * 0.85 + i * 0.37) % 1; x.setMatrixAt(i, m.compose(p.set(-0.45 + i * 0.45, -0.80 + 0.08 * Math.abs(i - 1), FACE + 0.34), q.identity(), s.set(1.1, isHot && !gone ? (0.5 + 1.0 * pull * pull) * cool : 0, 1.1))); } x.instanceMatrix.needsUpdate = true; }
    },
    dispose() { for (const x of sets) x.dispose(); },
  };
}
