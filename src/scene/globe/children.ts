/** What the children do, worked out from the state: they hide from a near fire, point at a far one, wave at the rocket, hug a present and cheer. */
import { Color, Group, InstancedMesh, Matrix4, MeshLambertMaterial, Quaternion, TorusGeometry, Vector3 } from "three";
import { GLOBE_R, type LevelState, type PlaceDef, type V3 } from "../../contract.ts";
import { groundHeight, LAKE_LEVEL } from "../../sim/ground.ts";
import { createFeet } from "./race-feet.ts";
import { createKids, HUG_Y, HUG_Z, SCARVES, type KidAct, type Kids } from "../cast/kids.ts";
import { has, many } from "../kit.ts";
import { finish, look } from "../shade.ts";
import { drawnPoint } from "./shape.ts";
import { leafCrown } from "./leaf-crown.ts";
import type { Square } from "./square.ts";

const NEAR_FIRE = 5.5, SEES_FIRE = 15, SEES_ROCKET = 15, TURN = 5;
/** Slightly larger than life, or they are lost between the houses. */
const SIZE = 1.35;
/** Where they stand in the last picture, in metres of the square: around the sledges, and none in front of a door. */
const GATHER: [number, number][] = [[-3.9, 2.0], [-2.0, 4.4], [-3.9, 4.0], [2.3, 4.7], [-1.4, 5.4], [0.1, 5.9], [-1.7, 1.2], [0.5, 0.9], [-2.9, 5.1], [1.9, 0.2]];
/** Race planet: between the houses, behind the cars that drive their lap of honor. */
const YARD: [number, number][] = [[-1.9, 2.4], [0.3, 3.1], [-0.7, 1.2], [2.7, 3.0], [1.5, 1.5], [3.5, 1.3], [-2.9, 3.7], [1.5, 3.0], [4.5, 2.8], [-1.2, 3.5]];
const WRAPS = ["#ffffff", "#ffe08a", "#9fd8ff", "#ffb0c8", "#b6f0b0"];

export function createChildren(place: PlaceDef, square: Square | null = null): { group: Group; update(state: LevelState, dt: number, eye: Vector3): void; dispose(): void } {
  const group = new Group(), cold = place.lakes.some((l) => l.frozen); group.name = "children"; if (!has("kid0") || !place.kids.length) return { group, update() {}, dispose() {} };
  const up = place.kids.map((k) => new Vector3(...k.dir)), at = place.kids.map((k) => drawnPoint(place, k.dir)), front = up.map((u, i) => new Vector3(Math.sin(i * 2.4), 0.3, Math.cos(i * 2.4)).addScaledVector(u, 0).projectOnPlane(u).normalize());
  const m = new Matrix4(), q = new Quaternion(), side = new Vector3(), to = new Vector3(), p = new Vector3(), one = new Vector3(), gone = new Matrix4().makeScale(0, 0, 0), c = new Color();
  const matrix = (i: number) => m.compose(at[i], q.setFromRotationMatrix(m.makeBasis(side.crossVectors(up[i], front[i]), up[i], front[i])), one.setScalar(SIZE));
  const turn = (i: number) => q.setFromRotationMatrix(m.makeBasis(side.crossVectors(up[i], front[i]), up[i], front[i]));
  const kids: Kids = createKids(place.kids.map((_, i) => ({ matrix: matrix(i).clone(), body: (i % 2) as 0 | 1, /* On sand the tan ones would be lost. */ color: place.track ? 1 + (i % 2) : i % 3, ...(cold ? { scarf: SCARVES[i % 3] } : place.track ? { scarf: ["#f0281e", "#1a5fe0", "#ff9a10"][i % 3] } : {}), ...(has("leafhat") || place.wind ? { hat: i % 4 !== 3 } : {}) })), place.wind ? leafCrown() : undefined, place.friends ? 1 : 0); group.add(kids.root);
  const boxes: InstancedMesh[] = many("present0", place.kids.length); for (const b of boxes) { b.frustumCulled = false; group.add(b); place.kids.forEach((_, i) => { b.setMatrixAt(i, gone); b.setColorAt(i, c.set(WRAPS[i % WRAPS.length])); }); }
  // Sea planet: who has no ground under the feet floats in a rubber ring.
  const swim = place.sea ? place.kids.flatMap((k, i) => (groundHeight(place, k.dir) < LAKE_LEVEL - 0.1 ? [i] : [])) : [], rings = swim.length ? new InstancedMesh(new TorusGeometry(0.40, 0.145, 8, 24).rotateX(Math.PI / 2), finish(new MeshLambertMaterial({ color: "#ffffff" }), { rim: 0.4 }), swim.length) : null; if (rings) { rings.frustumCulled = false; swim.forEach((_, n) => rings.setColorAt(n, c.set(n % 2 ? "#ffc02e" : "#f2542d"))); group.add(rings); }
  const got = new Float32Array(place.kids.length), home = up.map((u) => u.clone()), goal = square && up.map((_, i) => new Vector3(...square.at(...(place.track ? YARD : GATHER)[i % GATHER.length]))); let near = 0;
  const feet = place.track ? createFeet(up.length) : null; if (feet) { group.add(feet.mesh); at.forEach((p, i) => feet.set(i, p)); }
  /** They run together for the last picture, 0 to 1, in small hops. */
  const gather = (k: number) => up.forEach((u, i) => {
    const t = Math.min(1, Math.max(0, k * 1.35 - (i % 5) * 0.07)), s = t * t * (3 - 2 * t); u.copy(home[i]).lerp(goal![i], s).normalize();
    at[i].copy(drawnPoint(place, u.toArray(), t > 0 && t < 1 ? Math.abs(Math.sin(t * 15)) * 0.25 : 0)); front[i].projectOnPlane(u).normalize(); kids.place(i, matrix(i)); feet?.set(i, at[i]);
  });
  const far = (i: number, pos: V3) => Math.hypot(at[i].x - pos[0], at[i].y - pos[1], at[i].z - pos[2]);
  return {
    group,
    update(state, dt, eye) {
      const last = state.phase === "gift" || state.phase === "won"; if (goal && (last ? near < 1 : near > 0)) { near = last ? (place.track ? 1 /* no run: the cars drive their lap there */ : Math.min(1, near + dt / 1.6)) : 0; gather(near); }
      const ease = 1 - Math.exp(-TURN * dt), party = look.uParty.value; let boxed = false;
      for (let i = 0; i < up.length; i++) {
        let act: KidAct = "idle", nearest = 1e9; to.set(...state.rocket.pos);
        for (const f of state.fires) if (f.size > 0.1) { const d = far(i, f.pos); if (d < nearest) { nearest = d; p.set(...f.pos); } }
        const given = state.kidsGiven?.includes(i) ?? false, danger = nearest < NEAR_FIRE;
        const reached = party.w > 0 && Math.acos(Math.min(1, up[i].dot(p.set(party.x, party.y, party.z)))) / Math.PI < party.w * 1.1;
        if (reached) act = given && Math.floor(look.uTime.value * 0.25 + i * 0.37) % 2 === 0 ? "hug" : "cheer";
        else if (given) act = "hug";
        else if (danger) act = "hide";
        else if (nearest < SEES_FIRE && (i % 3 === 0 || far(i, state.rocket.pos) > SEES_ROCKET)) { act = "point"; let best = 1e9; for (const f of state.fires) if (f.size > 0.1 && far(i, f.pos) < best) { best = far(i, f.pos); to.set(...f.pos); } }
        else if (far(i, state.rocket.pos) < SEES_ROCKET || state.phase === "presents") act = "wave";
        if (state.phase === "gift" || state.phase === "won") to.copy(eye); // the last picture: they cheer to the player
        kids.act(i, act, (i * 0.37) % 0.5);
        to.sub(at[i]).projectOnPlane(up[i]);
        if (to.lengthSq() > 0.01) { front[i].lerp(to.normalize(), ease).projectOnPlane(up[i]); if (front[i].lengthSq() < 0.001) front[i].copy(to); front[i].normalize(); kids.place(i, matrix(i)); }
        // The present comes into the arms.
        const want = act === "hug" ? 1 : 0; if (Math.abs(got[i] - want) > 0.001) got[i] += (want - got[i]) * (1 - Math.exp(-9 * dt));
        if (got[i] > 0.01) {
          p.copy(at[i]).addScaledVector(up[i], (HUG_Y + 0.05) * SIZE + (1 - got[i]) * 0.8).addScaledVector(front[i], HUG_Z * SIZE); turn(i);
          m.compose(p, q, one.setScalar(0.27 * SIZE * got[i]));
        }
        for (const b of boxes) b.setMatrixAt(i, got[i] > 0.01 ? m : gone); boxed ||= got[i] > 0.01;
      }
      swim.forEach((i, n) => { const bob = Math.sin(look.uTime.value * 1.2 + i * 2) * 0.06; at[i].copy(up[i]).multiplyScalar(GLOBE_R + LAKE_LEVEL + bob - 0.16 * SIZE); kids.place(i, matrix(i)); m.copy(matrix(i)); m.setPosition(p.copy(up[i]).multiplyScalar(GLOBE_R + LAKE_LEVEL + bob + 0.06)); rings!.setMatrixAt(n, m); }); if (rings) rings.instanceMatrix.needsUpdate = true;
      kids.update(dt); for (const b of boxes) { b.visible = boxed; b.instanceMatrix.needsUpdate = true; }
    },
    dispose() { feet?.dispose(); rings?.geometry.dispose(); rings?.dispose(); kids.dispose(); for (const b of boxes) b.dispose(); },
  };
}
