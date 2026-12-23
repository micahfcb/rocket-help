/** The hero: poses the rocket model, its warm window, and its shadow on the ground. */
import { Group, Matrix4, Quaternion, Vector3, type Object3D } from "three";
import type { LevelState, RocketId } from "../contract.ts";
import { groundUniforms } from "./globe/ground.ts";
import { poseRocket, thing } from "./kit.ts";

/** How far the nose is lifted when flying along the ground, in radians. It shows the engine and the legs. */
export const LIFT = 0.3;

export type Hero = { group: Group; /** Middle of the engine ring, and backward. */ engine: Vector3; back: Vector3; nose: Vector3; pose(state: LevelState, flat: boolean, time: number, calm: boolean): void; use(id: RocketId): void };

export function createHero(): Hero {
  const group = new Group(); group.name = "hero";
  const nose = new Vector3(), up = new Vector3(), side = new Vector3(), m = new Matrix4(), roll = new Quaternion(), Y = new Vector3(0, 1, 0);
  let body: Object3D | null = null, fold = 0, tank = 1, before = 0;
  const hero: Hero = {
    group, engine: new Vector3(), back: new Vector3(), nose: new Vector3(),
    use(id) { if (body) group.remove(body); body = thing(`rocket${id}`); group.add(body); },
    pose(state, flat, time, calm) {
      const r = state.rocket;
      nose.set(...r.nose); up.set(...r.up);
      if (flat) { nose.multiplyScalar(Math.cos(LIFT)).addScaledVector(up, Math.sin(LIFT)); }
      nose.normalize(); up.addScaledVector(nose, -up.dot(nose)).normalize(); side.crossVectors(nose, up);
      group.quaternion.setFromRotationMatrix(m.makeBasis(side, nose, up)).multiply(roll.setFromAxisAngle(Y, -r.bank * 0.5));
      group.position.set(...r.pos);
      // The legs swing in after the start and stay half out near the ground. The water in the tank follows softly.
      const dt = Math.min(0.1, Math.max(0, time - before)); before = time;
      fold += ((state.phase === "launch" ? 0 : flat ? 0.45 : 1) - fold) * (1 - Math.exp(-3 * dt)); tank += (state.tank - tank) * (1 - Math.exp(-8 * dt));
      if (body) poseRocket(body, fold, tank);
      // It never hangs still.
      if (!calm && state.phase !== "launch") group.position.addScaledVector(flat ? up : side, Math.sin(time * 1.9) * 0.07);
      group.visible = r.safe <= 0 || Math.sin(time * 26) > -0.35 || calm;
      hero.nose.copy(nose); hero.back.copy(nose).negate(); hero.engine.copy(group.position).addScaledVector(nose, -0.72);
      const [a, b] = groundUniforms.uBall.value, g = group.position;
      a.set(g.x - nose.x * 0.35, g.y - nose.y * 0.35, g.z - nose.z * 0.35, 0.52); b.set(g.x + nose.x * 0.35, g.y + nose.y * 0.35, g.z + nose.z * 0.35, 0.36);
    },
  };
  return hero;
}
