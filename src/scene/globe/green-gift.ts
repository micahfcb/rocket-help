/** The way in on the green planet: the giant present. It has the same face to the rest of the globe as the other ways in (mouth.ts). */
import { Group, Matrix4, Vector3 } from "three";
import { GLOBE_R, type PlaceDef, type V3 } from "../../contract.ts";
import { createGift, GIFT_GATE } from "../cast/gift.ts";
import { has, thing } from "../kit.ts";
import { createArrow } from "./arrow.ts";
import type { Mouth } from "./mouth.ts";
import { giftHole } from "./green-ground.ts";
import { drawnPoint } from "./shape.ts";

/** The first bake of the pack is smaller than the present will be. The later one has the gate, and its true size. */
const GROW = 1.3;
/** Places along the gap under the lid, in metres of the first bake: x, y, z. Most smoke comes out at the front right. */
const GAP: V3[] = [[2.7, 3.15, 3.75], [1.4, 3.2, 3.8], [3.7, 3.1, 2.4], [-1.3, 3.3, 3.8], [2.4, 3.15, 3.75], [-3.2, 3.4, 3.4], [4.1, 3.0, 0.2]];

const HOLE = Math.cos((GIFT_GATE.radius - 0.1) / GLOBE_R);
const south = (up: Vector3) => new Vector3(0, -1, 0).addScaledVector(up, up.y).normalize();
/** From the space of the present (metres of the first bake) to the globe. Its front looks south, to the village and the arriving rocket. */
const frameOf = (place: PlaceDef): Matrix4 => { const up = new Vector3(...place.opening.dir), z = south(up); return new Matrix4().makeBasis(new Vector3().crossVectors(up, z), up, z).setPosition(drawnPoint(place, place.opening.dir, -0.05)); };

/** Where the smoke comes out. */
export function giftSmoke(place: PlaceDef): V3[] { const m = frameOf(place), v = new Vector3(); return GAP.map(([x, y, z]) => { v.set(x, y, z).multiplyScalar(GROW).applyMatrix4(m); return [v.x, v.y, v.z]; }); }

export function createGiftWay(place: PlaceDef): Mouth {
  const group = new Group(), frame = frameOf(place), whole = has("giftgate") && has("giftknot") ? createGift() : null; group.name = "gift"; group.matrixAutoUpdate = false; group.matrix.copy(frame);
  if (whole) group.add(whole.root); else for (const n of ["giftmoss", "giftpaper", "giftribbon"]) if (has(n)) { const m = thing(n); m.scale.setScalar(GROW); group.add(m); }
  const middle = GIFT_GATE.at.clone().applyMatrix4(frame).normalize(); giftHole.value.set(middle.x, middle.y, middle.z, 2);
  const arrow = createArrow(), dome = new Vector3(...place.opening.dir), foot = new Vector3(0, 2.2, 6.6 * GROW).applyMatrix4(frame);
  return {
    group, arrow: arrow.mesh, glow: new Vector3(2.4 * GROW, 3.1 * GROW, 5 * GROW).applyMatrix4(frame),
    update(o, call, eye, calm) { if (whole) { const [ribbon, paper, box] = o?.layers ?? [0, 0, 0]; whole.pose({ ribbon, paper, box }); giftHole.value.w = box > 0.3 ? HOLE : 2; } arrow.update(foot, dome, eye, call, calm); },
    dispose() { arrow.dispose(); whole?.dispose(); },
  };
}
