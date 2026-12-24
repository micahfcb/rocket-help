/**
 * The shape of the inside of a planet. One owner for rules AND picture.
 * A tunnel runs along -z from the origin and bends. It opens into a round cave with a flat floor.
 */
import type { PlaceDef, V3 } from "../contract.ts";
import { smooth } from "./math.ts";

export const TUNNEL_R = 5;
/** Height of the cave's floor. */
export const CAVE_FLOOR = -5.5;
/** Flying height in the cave. */
export const CAVE_HOVER = 3.8;

/** Middle of the tunnel at depth z (z <= 0). Straight at both ends, so that the way in and the cave are in line. */
export function tunnelCentre(place: PlaceDef, z: number): [number, number] {
  const p = -z / place.inside.length;
  if (p <= 0 || p >= 1) return [0, 0];
  const soft = smooth(p / 0.25) * smooth((1 - p) / 0.25);
  return [Math.sin(p * Math.PI * 2) * 5.5 * soft, Math.sin(p * Math.PI * 3) * 1.6 * soft];
}

/** Middle of the cave. */
export const caveZ = (place: PlaceDef) => -(place.inside.length + place.inside.caveR - 2);

/**
 * Orange planet: a stairwell goes up into the cave, which is the attic. `z`: its middle, at the front end of the cave. `low` and `high`: the height of its lowest floor and of its end, the floor of the cave.
 * The rocket flies in the plane x, y. The view looks along -z at the stairs behind it.
 */
export const shaftOf = (place: PlaceDef) => ({ z: caveZ(place) + place.inside.caveR - 3.2, low: CAVE_FLOOR - (place.inside.shaft ?? 0), high: CAVE_FLOOR });
/** Metres to both sides of the middle, and to the front and the back, that the rocket has in the stairwell. */
export const SHAFT_X = 4, SHAFT_Z = 0.9;
/** The rocket is still in the stairwell. */
export const inShaft = (place: PlaceDef, pos: V3) => !!place.inside.shaft && pos[1] < CAVE_FLOOR + CAVE_HOVER - 0.05;
