/** Where a thing stands on the ground. Plain numbers: no models here, so that the camera and the tests can use it without Vite. */
import { Matrix4, Quaternion, Vector3 } from "three";
import type { PlaceDef } from "../../contract.ts";
import type { Spot } from "./layout.ts";
import { drawnPoint } from "./shape.ts";
import { surfacePoint } from "../../sim/ground.ts";

/** The hill of cells in the world: it stands at the opening, and its lids look to the gate. */
export function hillAt(place: PlaceDef): Matrix4 {
  const up = new Vector3(...place.opening.dir).normalize(), front = new Vector3(...(place.opening.gate ?? place.arrive.dir)).projectOnPlane(up).normalize(), side = new Vector3().crossVectors(up, front);
  return new Matrix4().makeBasis(side, up, front).setPosition(...surfacePoint(place, place.opening.dir));
}

const standing = new Matrix4(), turnQ = new Quaternion(), toUp = new Quaternion(), Y = new Vector3(0, 1, 0), size = new Vector3();
/** Puts a thing on the ground, turned around its up axis. */
export function stand(place: PlaceDef, s: { dir: Spot["dir"]; scale: number; turn: number }, sink = 0, squash = 1): Matrix4 {
  toUp.setFromUnitVectors(Y, new Vector3(...s.dir)); turnQ.setFromAxisAngle(Y, s.turn);
  return standing.compose(drawnPoint(place, s.dir, -sink * s.scale), toUp.multiply(turnQ), size.set(s.scale, s.scale * squash, s.scale));
}
