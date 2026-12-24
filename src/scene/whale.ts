/** The ferry that is a whale. One model has both: asleep every part of the face is a part of a ship. The bones turn it into the whale. */
import type { Object3D } from "three";
import { Matrix4, Quaternion, Vector3 } from "three";

const X = new Vector3(1, 0, 0), Y = new Vector3(0, 1, 0), q = new Quaternion(), lift = new Matrix4(), ease = (x: number) => { const t = Math.min(1, Math.max(0, x)); return t * t * (3 - 2 * t); };
/** How far the hull rises when it wakes, in metres, and how far the bow lifts, in radians. `liftFerry` does both. */
export const FERRY_RISE = 0.42, FERRY_PITCH = 0.09;
/** Changes the place of the ship while it wakes: it rises out of the water, the bow a little more. Give the matrix in which it sleeps. */
export function liftFerry(at: Matrix4, wake: number): Matrix4 { const k = ease((wake - 0.2) / 0.8); return at.multiply(lift.makeRotationX(-FERRY_PITCH * k).setPosition(0, FERRY_RISE * k, 0)); }
export type FerryPose = {
  /** 0 a ferry, 1 a whale. First the lids open, then the tail comes up, last the fins spread. */
  wake: number;
  /** Seconds, for the beat of the tail and the fins. */
  t: number;
  /** Where the eyes look: 1 toward the bow, -1 toward the stern, and 1 up, -1 down. */
  look?: [number, number];
  /** 0 to 1: both eyes shut for a moment. */
  blink?: number;
};
/** Poses a copy of the model `ferry` or `deckship`. Costs a few turns of bones and no memory. */
export function poseFerry(ship: Object3D, { wake, t, look = [0, 0], blink = 0 }: FerryPose): void {
  const open = ease(wake / 0.45) * (1 - blink), up = ease((wake - 0.3) / 0.6), wide = ease((wake - 0.45) / 0.55);
  for (const [side, s] of [["L", 1], ["R", -1]] as const) {
    const lid = ship.getObjectByName("lid" + side), eye = ship.getObjectByName("eye" + side), fin = ship.getObjectByName("fin" + side); if (!lid || !eye || !fin) return;
    lid.quaternion.copy(lid.userData.rest.quaternion).multiply(q.setFromAxisAngle(X, -2.12 * open));
    eye.quaternion.copy(eye.userData.rest.quaternion).multiply(q.setFromAxisAngle(Y, s * 0.42 * look[0])).multiply(q.setFromAxisAngle(X, -0.32 * look[1]));
    fin.quaternion.copy(fin.userData.rest.quaternion).multiply(q.setFromAxisAngle(X, -(1.02 + 0.16 * Math.sin(t * 2.1)) * wide));
  }
  const tail = ship.getObjectByName("tail"), fluke = ship.getObjectByName("fluke"); if (!tail || !fluke) return;
  tail.quaternion.copy(tail.userData.rest.quaternion).multiply(q.setFromAxisAngle(X, (1.72 + 0.09 * Math.sin(t * 2.4)) * up));
  fluke.quaternion.copy(fluke.userData.rest.quaternion).multiply(q.setFromAxisAngle(X, (-1.75 + 0.26 * Math.sin(t * 2.4 - 0.9)) * up));
}
