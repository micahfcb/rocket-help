/** The animal around the red planet, and what grows on its back. It breathes with `state.breath`, opens its mouth with the way in, and wakes up when the party reaches it. */
import { Group, Matrix4, Quaternion, Vector3, type InstancedMesh } from "three";
import { type Dir, type LevelState, type PlaceDef } from "../../contract.ts";
import { createSleeper, sleeperPoint } from "../cast/sleeper.ts";
import { has, many } from "../kit.ts";
import { look } from "../shade.ts";
import { updateBreath } from "./breath.ts";

/** Cactus trees on its back: kind, metres to its right side, height of the back there, metres from the nose, size. */
const RIDERS: [string, number, number, number, number][] = [["cactus0", 1.5, 4.55, 13.4, 0.62], ["cactus1", -1.7, 4.75, 17.2, 0.8], ["cactus1", 1.9, 4.35, 20.6, 0.62], ["cactus0", -1.3, 4.3, 24.2, 0.55], ["cactus1", 1.2, 5.05, 31.2, 0.7]];
/** How much of the breath reaches a place of the body, the same as `chest` in cast/sleeper.ts. */
const chest = (z: number) => Math.exp(-(((z - 18) / 8.5) ** 2)) + 0.25 * Math.exp(-(((z - 9) / 3) ** 2));

/** The string of lamps that it wears at the party: from behind the ears over the back to the hind legs, from plate to plate. In the form of `more` of createGarlands. */
export function lampsOnBack(place: PlaceDef): [Dir, Dir, number, number, number][] {
  const p = new Vector3(), at = (x: number, z: number): Dir => { sleeperPoint(place.sleeper!, x, 0, z, p).normalize(); return [p.x, p.y, p.z]; };
  // Metres from the nose, to its right side, and over the ground.
  const knots = [[7.6, 2.1, 5.2], [10.5, 2.7, 4.9], [14.2, 2.9, 5.5], [18, 3.0, 5.5], [22, 2.9, 5.2], [26, 2.9, 5.3], [30, 2.8, 5.6], [33.5, 2.3, 4.7]];
  return knots.slice(1).map(([z, x, y], i) => [at(knots[i][1], knots[i][0]), at(x, z), knots[i][2], y, 0.45]);
}

export function createRedSleeper(place: PlaceDef): { group: Group; update(state: LevelState, dt: number, calm: boolean): void; dispose(): void } {
  const group = new Group(); group.name = "sleeper"; if (!place.sleeper || !has("sleeper")) return { group, update: updateBreath, dispose() {} };
  const at = place.sleeper, body = createSleeper(at), m = new Matrix4(), p = new Vector3(), up = new Vector3(), ahead = new Vector3(), side = new Vector3(), size = new Vector3(), q = new Quaternion(); group.add(body.root);
  const riders = ["cactus0", "cactus1"].flatMap((name) => { const of = RIDERS.filter((r) => r[0] === name); return many(name, of.length).map((mesh): [InstancedMesh, typeof of] => { mesh.frustumCulled = false; group.add(mesh); return [mesh, of]; }); });
  let awake = 0;
  return {
    group,
    update(state, dt, calm) {
      updateBreath(state, dt, calm); const breath = state.breath ?? 0, up1 = state.party > 0.55 ? 1 : 0; awake += (up1 - awake) * (1 - Math.exp(-1.6 * dt));
      body.pose(breath, state.opening?.open ?? 0, awake, look.uTime.value);
      for (const [mesh, of] of riders) {
        of.forEach(([, x, y, z, big], i) => {
          const w = chest(z) * breath; sleeperPoint(at, x * (1 + 0.035 * w), y * (1 + 0.085 * w), z, p); up.copy(p).normalize(); sleeperPoint(at, x, y, z + 0.5, ahead).sub(p).projectOnPlane(up).normalize(); side.crossVectors(up, ahead);
          mesh.setMatrixAt(i, m.compose(p, q.setFromRotationMatrix(m.makeBasis(side, up, ahead)), size.setScalar(big)));
        }); mesh.instanceMatrix.needsUpdate = true;
      }
    },
    dispose() { body.dispose(); for (const [mesh] of riders) mesh.dispose(); },
  };
}
