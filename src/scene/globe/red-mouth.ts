/** The way in of the red planet is the mouth of the sleeping animal (cast/sleeper.ts). Here are only the arrow over it and the place of its light. */
import { Group, Vector3 } from "three";
import type { PlaceDef } from "../../contract.ts";
import { sleeperPoint, SLEEPER_AT } from "../cast/sleeper.ts";
import { createArrow } from "./arrow.ts";
import type { Mouth } from "./mouth.ts";

export function createRedMouth(place: PlaceDef): Mouth {
  const arrow = createArrow(), group = new Group(), at = place.sleeper!, glow = sleeperPoint(at, 0, 2.3, -0.6), foot = sleeperPoint(at, 0, 5.6, -0.4), up = foot.clone().normalize(); group.name = "mouth";
  return { group, arrow: arrow.mesh, glow, update(_o, call, eye: Vector3, calm, rocket) { arrow.update(foot, up, eye, call, calm, rocket); }, dispose() { arrow.dispose(); } };
}
