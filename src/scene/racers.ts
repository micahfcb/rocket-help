/**
 * How the cars and the tanker of the race planet are put together. Every part is a model of its own (pack `race`), so all
 * cars together are one instanced mesh per part. The same goes for the lights over the road and for the gate of the garage.
 *
 * Front is +z, the ground is y 0. `put` gets the name of a part and its place. The parts in `PAINTED` take the color of the
 * car as the color of the copy, all others stay white.
 */
import { Euler, Matrix4, Quaternion, Vector3 } from "three";

/** Colors of the three cars, far apart in lightness too, for a child who does not see red and green well. */
export const CAR_COLORS = ["#ff4a26", "#ffc21e", "#2c8cf0"];
export const PAINTED = new Set(["car", "racer"]);
/** Where a fire sits: on the black plate of a car, and on the walkway of the tanker. */
export const CAR_FIRE = [0, 0.84, -0.86] as const, TANKER_FIRE = [0, 2.05, -1.09] as const;
/** The pipe of the garage: here the dark smoke comes out. And the hinge of its gate. */
export const PIT_SMOKE = [1.7, 5.7, -1.6] as const, PIT_HINGE = [0, 2.95, 2.68] as const;
/** The opening under the lid: here the fountain of lemonade comes out. */
export const LEMON_SPOUT = [0, 2.08, -0.02] as const;
/** The middle of the light over the road. */
export const LIGHT_HIGH = 3.2;

export type Put = (name: string, at: Matrix4) => void;
export type Drive = {
  /** Metres driven: turns the wheels. */
  m: number;
  /** -1 to 1: the front wheels. */
  steer?: number;
  /** 0 to 1: the nose goes down. */
  brake?: number;
  /** Seconds, for the shaking of the body and the waving. */
  t: number;
  /** 1 waves for help with the white cloth, 0 the arm is down. */
  wave?: number;
};

type Place = readonly [number, number, number];
const WHEELS: [...Place, number][] = [[-0.68, 0.37, 0.84, 0.88], [0.68, 0.37, 0.84, 0.88], [-0.73, 0.42, -0.86, 1], [0.73, 0.42, -0.86, 1]];
const TANKER_WHEELS: [...Place, number][] = [1.361, -0.655, -1.512].flatMap((z) => [-0.706, 0.706].map((x): [...Place, number] => [x, 0.416, z, 1]));
const SEAT: Place = [0, 0.6, -0.12], TANKER_SEAT: Place = [0, 0.99, 0.86], SHOULDER: Place = [-0.185, 0.235, 0.02], LID: Place = [0, 2.1, -0.286], HAND: Place = [0.62, 0.02, 0.2];
const euler = new Euler(), turn = new Quaternion(), at = new Vector3(), size = new Vector3();
const place = (p: Place, x = 0, y = 0, z = 0, k = 1) => new Matrix4().compose(at.set(...p), turn.setFromEuler(euler.set(x, y, z, "YXZ")), size.setScalar(k));

function wheels(road: Matrix4, list: [...Place, number][], d: Drive, put: Put): void {
  for (const [x, y, z, k] of list) put("racewheel", place([x, y, z], d.m / (0.42 * k), z > 0 ? (d.steer ?? 0) * 0.45 : 0, 0, k).premultiply(road));
}
function driver(body: Matrix4, seat: Place, d: Drive, put: Put): void {
  const wave = d.wave ?? 1, look = place(seat, 0, 0.25 * Math.sin(d.t * 1.3) * wave, 0.05 * Math.sin(d.t * 5) * wave).premultiply(body);
  put("racer", look); put("racer-arm", place(SHOULDER, 0, 0, (1 - wave) * 2.6 + wave * (0.15 + 0.5 * Math.sin(d.t * 8))).premultiply(look));
}
/** One car with number `skin`. `road` is its place on the road. */
export function car(road: Matrix4, skin: number, d: Drive, put: Put): void {
  const brake = d.brake ?? 0, body = place([0, 0.012 * Math.sin(d.t * 31) * (1 - brake), 0], 0.075 * brake, 0, 0.05 * (d.steer ?? 0)).premultiply(road);
  put("car", body); put(`carno${skin % 3}`, body); wheels(road, WHEELS, d, put); driver(body, SEAT, d, put);
}
/** The tanker. `lid` 0 to 1 opens it. */
export function tanker(road: Matrix4, d: Drive, lid: number, put: Put): void {
  const body = place([0, 0.012 * Math.sin(d.t * 19) * (1 - (d.brake ?? 0)), 0], 0.035 * (d.brake ?? 0), 0, 0.03 * (d.steer ?? 0)).premultiply(road);
  put("tanker", body); put("tanker-lid", place(LID, -1.9 * lid).premultiply(body)); wheels(road, TANKER_WHEELS, d, put); driver(body, TANKER_SEAT, d, put);
}
/** The light. `middle` is the middle of its case. `red` 0 to 1: at 1 the red lamp is on and the glove is up. */
export function light(middle: Matrix4, red: number, put: Put): void {
  put("signal", middle); put(red > 0.5 ? "signal-red" : "signal-green", middle); put("signal-hand", place(HAND, 0, 0, -2.7 * (1 - red)).premultiply(middle));
}
/** The garage with its gate, `open` 0 to 1. The open gate is a roof over the way out. */
export function pit(ground: Matrix4, open: number, put: Put): void { put("pit", ground); put("pit-gate", place(PIT_HINGE, -1.65 * open).premultiply(ground)); }
