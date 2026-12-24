/**
 * The wind of the autumn planet, for everything in the picture that follows it: leaves, trees, smoke, kite and mill.
 * The rules own it (`PlaceDef.wind`, `state.wind`). At a place p it blows along cross(axis, p), so the leaves in the air simply turn around the ball.
 * Plain numbers: no models here.
 */
import { Matrix3, Matrix4, Quaternion, Vector2, Vector3, Vector4 } from "three";
import { GLOBE_R, type Dir, type LevelState, type PlaceDef } from "../../contract.ts";
import { LAND_AT } from "./autumn-sizes.ts";
import { drawnPoint } from "./shape.ts";

export const windOf = (place: PlaceDef) => place.wind!;
export const pilesOf = (place: PlaceDef) => place.piles ?? [];
export type WindNow = NonNullable<LevelState["wind"]>;
export const windNow = (state: LevelState): WindNow | undefined => state.wind;
export const pilesNow = (state: LevelState) => state.piles ?? [];

/** Metres per second of the leaves where the wind is strongest. */
const SPEED = 3.1;
export const windLook = {
  /** xyz the axis of the wind now, w how strong it blows, 0 to 1.6. */
  uWind: { value: new Vector4(0, 1, 0, 1) },
  /** How far the leaves have been carried around the ball since the start. */
  uCarried: { value: new Matrix3() },
  /** The rivers of leaves run around the axis of the wind: columns are two ways across the axis, and the axis. */
  uLane: { value: new Matrix3() },
  /** x how far they have run, in radians, y how thick they are: they thin out while the wind turns. */
  uRiver: { value: new Vector2(0, 1) },
};
/** Reads the wind once for each picture. */
export function followWind(place: PlaceDef, state: LevelState, dt: number): void {
  const w = windNow(state), a = w?.axis ?? windOf(place).axes[0], u = windLook.uWind.value;
  axis.set(a[0], a[1], a[2]).normalize(); u.set(axis.x, axis.y, axis.z, 1);
  carried.premultiply(turn.makeRotationAxis(axis, (dt * SPEED) / GLOBE_R)); windLook.uCarried.value.setFromMatrix4(carried);
  const steady = axis.dot(was) > 1 - 1e-6 ? 1 : 0, r = windLook.uRiver.value; was.copy(axis); r.x = (r.x + (dt * SPEED * 1.25) / GLOBE_R) % (Math.PI * 200); r.y += (steady - r.y) * (dt ? 1 - Math.exp(-(steady ? 1.6 : 7) * dt) : 0);
  e1.set(0.31, 0.2, 0.93).cross(axis).normalize(); e2.crossVectors(axis, e1); windLook.uLane.value.set(e1.x, e2.x, axis.x, e1.y, e2.y, axis.y, e1.z, e2.z, axis.z);
}
const axis = new Vector3(), was = new Vector3(), e1 = new Vector3(), e2 = new Vector3(), carried = new Matrix4(), turn = new Matrix4();
/** The way of the wind over the ground at `up`. */
export const windAt = (of: Dir | Vector3, up: Vector3, out: Vector3): Vector3 => out.set(...(of instanceof Vector3 ? (of.toArray() as Dir) : of)).cross(up).normalize();

/** Shader side: `windWay(up)` is the way of the wind there, its length how strong it is. */
export const WIND = /* glsl */ `
uniform vec4 uWind; uniform mat3 uCarried;
vec3 windWay(vec3 up) { vec3 w = cross(uWind.xyz, up); return w / max(length(w), .25) * uWind.w; }`;

/** Where the mill stands, and the middle of its cap. The cap turns around the up axis of this place. */
export function millAt(place: PlaceDef): { foot: Matrix4; up: Vector3; cap: Vector3 } {
  const m = windOf(place).mill, up = new Vector3(...m.dir), at = drawnPoint(place, m.dir, -0.12), q = new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), up).multiply(new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), m.turn));
  return { foot: new Matrix4().compose(at, q, new Vector3(1, 1, 1)), up, cap: at.clone().addScaledVector(up, LAND_AT.cap) };
}
