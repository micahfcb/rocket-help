/** The whale that everybody takes for a ferry. It lies on the water and breathes. When the fires outside are out, its chimney burns and the arrow stands over it. */
import { Group, Matrix4, Mesh, Quaternion, Vector3, type Vector4 } from "three";
import { GLOBE_R, type Dir, type LevelState, type PlaceDef } from "../../contract.ts";
import { LAKE_LEVEL } from "../../sim/ground.ts";
import { look } from "../shade.ts";
import { createArrow } from "./arrow.ts";
import type { Mouth } from "./mouth.ts";
import { sewProps } from "./sea-props.ts";

export type Ferry = Mouth & { lamps(want: (key: number, at: Vector3, power: number, hot: boolean) => void): void; follow(state: LevelState, dt: number): void };
/** The top of its chimney, in its own space. */
const CHIMNEY = new Vector3(0, 3.8, -0.65);

export function createFerry(place: PlaceDef, at: Matrix4): Ferry {
  const group = new Group(), hull: Mesh = sewProps([{ name: "ferry", at: new Matrix4() }]), whale: Mesh = sewProps([{ name: "whale", at: new Matrix4() }]), arrow = createArrow(), up = new Vector3(...place.sea!.ferry.dir), foot = CHIMNEY.clone().applyMatrix4(at).addScaledVector(up, 0.6), glow = CHIMNEY.clone().applyMatrix4(at), m = new Matrix4(), q = new Quaternion(), roll = new Vector3(0, 0, 1), one = new Vector3(1, 1, 1), p = new Vector3(); group.name = "ferry"; group.add(hull, whale); hull.matrixAutoUpdate = whale.matrixAutoUpdate = false; whale.visible = false;
  // The boat whose cargo burns. It goes where the rules move its fire, bow ahead, and stays there when the fire is out.
  const mine = place.fires.findIndex((f) => !!f.way && ["boat", "sway"].includes(f.way.kind)), barge = mine >= 0 ? sewProps([{ name: "barge", at: new Matrix4() }]) : null, seat = new Vector3(0, 0, 1), before = new Vector3(), ahead = new Vector3(), side = new Vector3();
  if (barge) { const f = place.fires[mine], to = f.way as { to: Dir }; barge.matrixAutoUpdate = false; group.add(barge); seat.set(...f.dir); before.copy(seat); ahead.set(...to.to).sub(seat).projectOnPlane(seat).normalize(); }
  const sail = (state: LevelState, dt: number) => {
    if (!barge) return; const f = state.fires.find((x) => (x.source ?? x.id) === mine); if (f) seat.set(...f.pos).normalize(); p.copy(seat).sub(before).projectOnPlane(seat); before.copy(seat); if (p.lengthSq() > 1e-9) ahead.lerp(p.normalize(), 1 - Math.exp(-2.5 * dt)); ahead.projectOnPlane(seat); if (ahead.lengthSq() < 1e-4) ahead.set(seat.z, 0, -seat.x); ahead.normalize(); side.crossVectors(seat, ahead);
    const t = look.uTime.value; barge.matrix.makeBasis(side, seat, ahead).setPosition(p.copy(seat).multiplyScalar(GLOBE_R + LAKE_LEVEL - 0.05 + 0.04 * Math.sin(t * 1.3))).multiply(m.makeRotationZ(0.035 * Math.sin(t * 0.9))); barge.matrixWorldNeedsUpdate = true;
  };
  let hot = 0, awake = 0;
  return {
    group, arrow: arrow.mesh, glow,
    update(o, call, eye, calm, rocket?: Vector4) {
      // Slow breath: up and down, and a very small roll. A ferry would bob faster.
      const t = look.uTime.value, breath = Math.sin(t * 0.75); m.compose(p.set(0, breath * 0.07, 0), q.setFromAxisAngle(roll, Math.sin(t * 0.42) * 0.018), one); hull.matrix.multiplyMatrices(at, m); hull.matrixWorldNeedsUpdate = true;
      hot += ((o ? o.smoke : 0) - hot) * 0.12; arrow.update(foot, up, eye, call, calm, rocket);
    },
    /** After the rescue everybody sees it: the tail comes up, and it is a whale. */
    follow(state, dt) { sail(state, dt); awake += ((state.party > 0 ? 1 : 0) - awake) * (1 - Math.exp(-1.6 * dt)); whale.visible = awake > 0.02; m.makeTranslation(0, -2.4 * (1 - awake), 0); whale.matrix.multiplyMatrices(hull.matrix, m); whale.matrixWorldNeedsUpdate = true; },
    lamps(want) { if (hot > 0.05) want(-70, glow, 3 * hot * (0.88 + 0.12 * Math.sin(look.uTime.value * 11)), true); },
    dispose() { arrow.dispose(); hull.geometry.dispose(); whale.geometry.dispose(); barge?.geometry.dispose(); },
  };
}
