/** The way in through the ice. The ground draws the hole itself (ice-ground.ts), here are only the arrow over it and the place of its light. */
import { Group, Vector3 } from "three";
import type { PlaceDef } from "../../contract.ts";
import { surfacePoint } from "../../sim/ground.ts";
import { createArrow } from "./arrow.ts";
import type { Mouth } from "./mouth.ts";

export function createIceMouth(place: PlaceDef): Mouth {
  const arrow = createArrow(), group = new Group(), glow = new Vector3(...surfacePoint(place, place.opening.dir)), up = new Vector3(...place.opening.dir), foot = glow.clone(); group.name = "mouth";
  return {
    group, arrow: arrow.mesh, glow,
    update(o, call, eye, calm, rocket) {
      if (o) { up.set(...o.pos).normalize(); foot.set(...o.pos).addScaledVector(up, 1.1); glow.set(...o.pos).addScaledVector(up, 1); }
      arrow.update(foot, up, eye, call, calm, rocket);
    },
    dispose() { arrow.dispose(); },
  };
}
