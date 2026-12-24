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
export const PAINTED = new Set(["car", "racer", "carfar", "racerfar"]);
/** Where a fire sits: on the black plate over the tail of a car, and on the walkway of the tanker. */
export const CAR_FIRE = [0, 0.7, -1.14] as const, TANKER_FIRE = [0, 2.05, -1.09] as const;
/** The size to draw for a fire of size `rules` (1 to 5). In its full size a fire on a car hides the whole car from the rocket. */
export const carFire = (rules: number) => rules <= 1 ? rules * 1.2 : 1.2 + (rules - 1) * 0.2;
export const tankerFire = (rules: number) => rules <= 1 ? rules * 1.2 : 1.2 + (rules - 1) * 0.25;
/** The pipe of the garage: here the dark smoke comes out. And the hinge of its gate. */
export const PIT_SMOKE = [1.7, 5.7, -1.6] as const, PIT_HINGE = [0, 2.95, 2.68] as const;
/** The opening under the lid: here the fountain of lemonade comes out. */
export const LEMON_SPOUT = [0, 2.08, -0.02] as const;
/** Where the nine children sit on the stand, three rows from the front to the back. */
export const SEATS = [[-1.45, 0.42, 0.78], [-0.35, 0.42, 0.74], [0.95, 0.42, 0.8], [-0.95, 0.92, 0.1], [0.35, 0.92, 0.14], [1.5, 0.92, 0.08], [-1.55, 1.42, -0.56], [0, 1.42, -0.52], [1.05, 1.42, -0.56]] as const;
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
const SEAT: Place = [0, 0.6, -0.12], TANKER_SEAT: Place = [0, 0.99, 0.86], SHOULDER: Place = [-0.185, 0.235, 0.02], LID: Place = [0, 2.1, -0.286], HAND: Place = [0.66, 0.02, 0.2];
const euler = new Euler(), turn = new Quaternion(), at = new Vector3(), size = new Vector3();
const place = (p: Place, x = 0, y = 0, z = 0, k = 1) => new Matrix4().compose(at.set(...p), turn.setFromEuler(euler.set(x, y, z, "YXZ")), size.setScalar(k));

function wheels(road: Matrix4, list: [...Place, number][], d: Drive, put: Put): void {
  for (const [x, y, z, k] of list) put("racewheel", place([x, y, z], d.m / (0.42 * k), z > 0 ? (d.steer ?? 0) * 0.45 : 0, 0, k).premultiply(road));
}
function driver(body: Matrix4, seat: Place, d: Drive, put: Put): void {
  const wave = d.wave ?? 1, look = place(seat, 0, 0.25 * Math.sin(d.t * 1.3) * wave, 0.05 * Math.sin(d.t * 5) * wave).premultiply(body);
  put("racer", look); put("racer-arm", place(SHOULDER, 0, 0, (1 - wave) * 2.6 + wave * (0.15 + 0.5 * Math.sin(d.t * 8))).premultiply(look));
}
/** A car or the tanker from far away: one mesh with wheels and number, and a copy of `racerfar` as driver. */
export function far(road: Matrix4, name: "car" | "tanker", put: Put): void { put(`${name}far`, road); put("racerfar", place(name === "car" ? SEAT : TANKER_SEAT).premultiply(road)); }
/**
 * The stand with nine children. `look` is where they look, in radians to their left or right; `cheer` 0 to 1 lets them hop.
 * `racerfar` takes the color of its helmet from the color of the copy: use `CAR_COLORS[seat % 3]`.
 */
export function stand(ground: Matrix4, t: number, look: number, cheer: number, put: Put): void {
  put("stand", ground);
  SEATS.forEach((seat, i) => { const hop = Math.max(0, Math.sin(t * 7 + i * 2.1)) * cheer; put("racerfar", place([seat[0], seat[1] + 0.12 * hop, seat[2]], 0, look * (0.8 + 0.1 * (i % 3)), 0.06 * Math.sin(t * 2 + i)).premultiply(ground)); });
}
/** The mechanic, who rocks from foot to foot, with a cone in the hands. */
export function mechanic(ground: Matrix4, t: number, carry: boolean, put: Put): void {
  const body = place([0, 0, 0], 0, 0, 0.05 * Math.sin(t * 3)).premultiply(ground);
  put("mechanic", body); if (carry) put("cone", place([0, 0.4, 0.42], 0.1, 0, 0, 0.55).premultiply(body));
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
/** The garage with its gate, `open` 0 to 1. The open gate is a roof over the way out. `away`: the garage from far away, with the same gate. */
export function pit(ground: Matrix4, open: number, put: Put, away = false): void { put(away ? "pitfar" : "pit", ground); put("pit-gate", place(PIT_HINGE, -1.65 * open).premultiply(ground)); }
