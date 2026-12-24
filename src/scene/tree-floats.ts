/**
 * The way to the pink tree: two or three mirror balls fly ahead side by side, and each shows a flame. One is real. It has the same signs as at the top of the tree: smoke over its cap, and a picture that trembles.
 * When it is opened it turns its hatch to the player and swings it open. A wrong one goes dark. The rules own the things (`mirrorball`: `alert` 1 is the real one, `lit` 1 is open).
 * Beside the way hang strings of colored lamps. They are only for the eye.
 */
import { CatmullRomCurve3, Color, Group, InstancedMesh, Matrix4, MeshLambertMaterial, Object3D, Quaternion, TubeGeometry, Vector3, Euler, type Camera } from "three";
import type { Thing, Tier } from "../contract.ts";
import { has, many, thing } from "./kit.ts";
import { finish } from "./shade.ts";
import { createCapSmoke, createMirrors } from "./tree.ts";

/** Balls that can be in sight. Radius of the glass against the radius of the thing. */
const BALLS = 6, BIG = 1.22, MODEL_R = 1.25;
/** Lamps on one string, strings in sight, metres from one to the next along the way. */
const LAMPS = 9, STRINGS = 6, STEP = 15;
const TINTS = ["#ffffff", "#58d8b0", "#ff7890"];
export type TreeFloats = { group: Group; update(things: readonly Thing[], camera: Camera, high: number, time: number, dt: number): void; dispose(): void };

export function createTreeFloats(tier: Tier): TreeFloats {
  const group = new Group(), glass = createMirrors(BALLS, tier), smokes = [createCapSmoke(), createCapSmoke()], frames: Object3D[] = [], hatches: (Object3D | undefined)[] = [], turns: Quaternion[] = []; group.name = "tree floats"; group.add(glass.mesh, ...smokes.map((s) => s.mesh));
  if (has("ball")) for (let i = 0; i < BALLS; i++) { const o = thing("ball"); o.visible = false; o.traverse((x) => { x.frustumCulled = false; }); frames.push(o); const h = o.getObjectByName("hatch"); hatches.push(h); turns.push(h ? h.quaternion.clone() : new Quaternion()); group.add(o); }
  const caps = has("cap") ? many("cap", BALLS) : []; for (const c of caps) { c.frustumCulled = false; group.add(c); }
  // The strings.
  const curve = new CatmullRomCurve3([[-3.4, 1.5, 0], [-2.0, 0.35, 0.2], [0, -0.35, 0.3], [2.0, 0.1, 0.2], [3.4, 1.1, 0]].map(([x, y, z]) => new Vector3(x, y, z))), wire = new InstancedMesh(new TubeGeometry(curve, tier === "low" ? 14 : 28, 0.055, 5), finish(new MeshLambertMaterial({ color: "#1c5a30" }), { rim: 0.4 }), STRINGS), lamps = has("garlandlamp") ? many("garlandlamp", LAMPS * STRINGS) : [], feet = Array.from({ length: LAMPS }, (_, i) => curve.getPointAt((i + 0.5) / LAMPS)), tints = TINTS.map((c) => new Color(c));
  for (const x of [wire, ...lamps]) { x.frustumCulled = false; group.add(x); } for (const x of lamps) for (let i = 0; i < LAMPS * STRINGS; i++) x.setColorAt(i, tints[i % 3]);
  /** The same ball keeps its place in the list, so its hatch does not jump. */
  const seat = new Map<number, number>(), opened = new Float32Array(BALLS), shows = new Float32Array(BALLS), good = new Uint8Array(BALLS);
  const m = new Matrix4(), m1 = new Matrix4(), q = new Quaternion(), q1 = new Quaternion(), e = new Euler(), p = new Vector3(), v = new Vector3(), size = new Vector3(), Y = new Vector3(0, 1, 0), none = new Matrix4().makeScale(0, 0, 0);
  return {
    group,
    update(things, camera, high, time, dt) {
      const here = things.filter((t) => t.kind === "mirrorball"); for (const id of seat.keys()) if (!here.some((t) => t.id === id)) seat.delete(id);
      let puffs = 0;
      for (const t of here) { if (!seat.has(t.id)) { const used = new Set(seat.values()); let i = 0; while (used.has(i)) i++; if (i >= BALLS) continue; seat.set(t.id, i); opened[i] = 0; shows[i] = 1; good[i] = 0; } }
      const taken = new Set(seat.values());
      for (let i = 0; i < BALLS; i++) if (!taken.has(i)) { if (frames[i]) frames[i].visible = false; glass.mesh.setMatrixAt(i, none); for (const c of caps) c.setMatrixAt(i, none); }
      for (const t of here) {
        const i = seat.get(t.id); if (i === undefined) continue; const lit = t.lit === 1; if (t.alert > 0.05) good[i] = 1; const right = good[i] === 1;
        opened[i] = Math.min(1, opened[i] + (lit && right ? dt / 0.55 : 0)); shows[i] += ((lit ? 0 : 1) - shows[i]) * (1 - Math.exp(-9 * dt));
        const r = t.r * BIG, turn = opened[i] * opened[i] * (3 - 2 * opened[i]), swing = Math.max(0, opened[i] - 0.45) / 0.55;
        // It stands up in the picture and tips its cap a little to the player. The hatch is behind, until it opens.
        p.set(...t.pos); p.y += 0.14 * Math.sin(time * 1.2 + t.id); q.copy(camera.quaternion).multiply(q1.setFromEuler(e.set(0.16, 0, 0.06 * Math.sin(time * 0.9 + t.id * 2)))); v.copy(Y).applyQuaternion(q);
        glass.put(i, p, r); glass.set(i, shows[i], Math.min(1, t.lit ?? 0) * (lit ? 0 : 1.1), right && !lit ? t.alert * (0.75 + 0.25 * Math.sin(time * 3.1)) : 0);
        const k = r / MODEL_R; m.compose(p, q1.copy(q).multiply(q2.setFromAxisAngle(Y, Math.PI * turn)), size.setScalar(k));
        if (frames[i]) { const o = frames[i]; o.visible = true; o.position.copy(p); o.quaternion.copy(q1); o.scale.setScalar(k); const h = hatches[i]; if (h) h.quaternion.copy(turns[i]).multiply(q2.setFromAxisAngle(Y, -1.9 * swing)); }
        for (const c of caps) c.setMatrixAt(i, m1.copy(m).multiply(up1));
        if (right && !lit && puffs < 2) { const s = smokes[puffs++]; s.mesh.visible = true; s.mesh.position.copy(p).addScaledVector(v, 1.62 * k); s.mesh.quaternion.copy(q); s.mesh.scale.setScalar(k * 0.8); s.set(t.alert); }
      }
      for (let i = puffs; i < 2; i++) smokes[i].mesh.visible = false; glass.mesh.visible = here.length > 0; glass.mesh.instanceMatrix.needsUpdate = true; for (const c of caps) { c.visible = here.length > 0; c.instanceMatrix.needsUpdate = true; }
      // Left, right, left: each string keeps its place on the way, and the next ones come from above.
      const first = Math.floor(high / STEP) - 1; let n = 0;
      for (let i = 0; i < STRINGS; i++) {
        const k = first + i, side = k % 2 ? 1 : -1, r = Math.sin(k * 12.9) * 0.5; q.setFromEuler(e.set(-0.9, side * -0.35, side * (0.30 + 0.12 * Math.sin(time * 0.7 + k) + 0.2 * r))); m.compose(p.set(side * (9.2 + r), k * STEP + 4 * r, -3.2), q, size.setScalar(1.25)); wire.setMatrixAt(i, k < 2 ? none : m);
        for (let j = 0; j < LAMPS; j++) { q1.setFromEuler(e.set(0.9 + 0.12 * Math.sin(time * 1.5 + j + k), 0, 0.15 * Math.sin(time * 1.2 + j * 1.7))); m1.compose(feet[j], q1, size.setScalar(1.15)); m1.premultiply(m); for (const x of lamps) x.setMatrixAt(n, k < 2 ? none : m1); n++; }
      }
      wire.instanceMatrix.needsUpdate = true; for (const x of lamps) x.instanceMatrix.needsUpdate = true;
    },
    dispose() { glass.dispose(); for (const s of smokes) s.dispose(); for (const c of [...caps, ...lamps]) c.dispose(); wire.geometry.dispose(); (wire.material as MeshLambertMaterial).dispose(); wire.dispose(); },
  };
}
const q2 = new Quaternion(), up1 = new Matrix4().makeTranslation(0, 1.18, 0);
