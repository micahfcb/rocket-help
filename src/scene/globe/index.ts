/** A little inhabited planet, built from its PlaceDef. The middle of the globe is the origin. */
import { Color, Group, InstancedMesh, Matrix4, Mesh, Vector3, Vector4, type BufferGeometry, type Camera, type ShaderMaterial, type Texture, type WebGLRenderer } from "three";
import { GLOBE_R, type LevelState, type PlaceDef, type Tier } from "../../contract.ts";
import { has, many } from "../kit.ts";
import { look } from "../shade.ts";
import { styleOf } from "../styles.ts";
import { createBurns } from "./burns.ts";
import { createChildren } from "./children.ts";
import { createColumns } from "./columns.ts";
import { createLandmarks, landmarksOf } from "./landmarks.ts";
import { createGarlands } from "./garlands.ts";
import { createLakes, groundMaterial } from "./ground.ts";
import { createGiftWay } from "./green-gift.ts";
import { createGreenAir } from "./green-air.ts";
import { greenGroundMaterial } from "./green-ground.ts";
import { greenLand, poolsOf } from "./green-land.ts";
import { createIceAir } from "./ice-air.ts";
import { iceGroundMaterial, updateLake } from "./ice-ground.ts";
import { iceLand } from "./ice-land.ts";
import { createHoles } from "./ice-hole.ts";
import { createIceMouth } from "./ice-mouth.ts";
import { createRedAir } from "./red-air.ts";
import { redGroundMaterial } from "./red-ground.ts";
import { redLand, underBack } from "./red-land.ts";
import { createDust } from "./red-dust.ts";
import { createRedMouth } from "./red-mouth.ts";
import { createRedSleeper, lampsOnBack } from "./red-sleeper.ts";
import { createSteam } from "./red-steam.ts";
import { createGeysers } from "./geysers.ts";
import { createScenery } from "./scenery.ts";
import { createLoads } from "./sledges.ts";
import { createRibbons } from "./ribbons.ts";
import { squareOf, type Square } from "./square.ts";
import { propsOf, randomFrom, scatter, type Prop, type Spot } from "./layout.ts";
import { paintGlobe, type Painted } from "./paint.ts";
import { createAir } from "./air.ts";
import { createPlants, stand, standFacing } from "./plants.ts";
import { createMouth } from "./mouth.ts";
import { createSectors } from "./sectors.ts";
import { drawnPoint, globeFaces } from "./shape.ts";

export { SUN_AXIS, SUN_RISE } from "../styles.ts";
export type Globe = {
  group: Group;
  painted: Painted;
  /** The light of the way in. */
  glow: Vector3;
  faces: BufferGeometry[];
  /** `call` 0 to 1: the way in calls the player. */
  update(state: LevelState, camera: Camera, dt: number, call: number, calm: boolean): void;
  setTier(tier: Tier): void;
  /** The burning front of a ribbon. False when nothing runs there. */
  front(state: LevelState, ribbon: number, out: [number, number, number]): boolean; ribbons: number;
  /** The open snow of the last picture, on the ice planet. */
  square: Square | null;
  dispose(): void;
};

const CUTS: Record<Tier, number> = { low: 36, mid: 50, high: 60 };
const PICTURE: Record<Tier, number> = { low: 512, mid: 768, high: 1024 };
/** From this distance a tree is drawn from about 100 triangles. */
const FAR_TREES = 25;
/** From this distance the plates of ice on one part of the ground are drawn from their light shapes. */
const ROUGH: Record<Tier, number> = { low: 19, mid: 21, high: 25 };
const GREEN: Record<Tier, number> = { low: 0.5, mid: 1.2, high: 2 };

export async function createGlobe(renderer: WebGLRenderer, place: PlaceDef, tier: Tier, sky: { map: Texture; turn: { value: unknown } }, pause: () => Promise<void>): Promise<Globe> {
  const group = new Group(), style = styleOf(place), { cold, dry, wet } = style, trees = wet ? style.trees.filter(has) : style.trees, { axis, rise } = style.sun; group.name = "globe";
  const rnd = randomFrom(41), looks = place.trees.map(() => rnd());
  // Trees of one kind stand together.
  const kind = (i: number) => (!has(trees[0]) ? 0 : trees.length < 3 ? (looks[Math.floor(i / 4)] < 0.55 ? 0 : 1) : looks[Math.floor(i / 4)] < 0.4 ? 0 : looks[Math.floor(i / 4)] < 0.72 ? 1 : 2), pointed = (i: number) => cold || (kind(i) === 2 && !wet);
  const faces = globeFaces(place, CUTS[tier], axis, rise); await pause();
  const small = cold ? { tufts: [], flowers: [], bushes: [], rocks: [] } : scatter(place, GREEN[tier]); if (wet) { small.tufts = small.tufts.filter((_, i) => i % 3 === 0); small.flowers = small.flowers.filter((_, i) => i % 5 < 3); const pools = poolsOf(place), dry1 = (s: Spot) => pools.every((p) => p.w <= 0 || Math.hypot(p.x - s.dir[0], p.y - s.dir[1], p.z - s.dir[2]) * GLOBE_R > p.w + 0.25); small.tufts = small.tufts.filter(dry1); small.flowers = small.flowers.filter(dry1); if (has("mossrock0")) small.bushes = []; else small.bushes = small.bushes.filter(dry1); small.rocks = has("mossrock0") ? [] : small.rocks.filter((r) => r.scale < 0.5); } await pause();
  const props = propsOf(place), drawn = { lamps: cold || has("lamp") ? props.lamps : [], fences: has("fence") ? props.fences : [], wells: has("well") ? props.wells : [] }, iceland = cold ? iceLand(place, props, tier === "low") : null, garden = wet ? greenLand(place, props) : null, land = iceland ?? garden ?? (dry ? redLand(place) : null);
  // The painter lays a soft shade under each landmark, as under a tree.
  const marks = landmarksOf(place), shaded = { ...place, trees: [...place.trees, ...marks.map((l) => ({ dir: l.dir, scale: l.room * 0.42 }))] };
  const painted = paintGlobe(renderer, shaded, faces, small, drawn, (i) => i < place.trees.length && pointed(i), axis, rise, PICTURE[tier], land?.casters); await pause();

  const material = cold ? iceGroundMaterial(painted, place, tier, props.lamps.map((l) => drawnPoint(place, l.dir, 0.78).toArray())) : dry ? redGroundMaterial(painted, place, tier) : wet ? greenGroundMaterial(painted, tier, poolsOf(place)) : groundMaterial(painted), sides = faces.map((f) => new Mesh(f, material));
  group.add(...sides);
  const square = cold ? squareOf(place) : null, holes = iceland && createHoles(place, iceland.geysers.map((m) => new Vector3(0, 0.55, 0).applyMatrix4(m).toArray()), tier === "low"), lakes = holes?.group ?? createLakes(place, sky.map, sky.turn); group.add(lakes);
  // Two more strings cross the last picture, from the wood and a gable to the other side of the square.
  const garlands = createGarlands(place, square ? [[square.at(-11, 2.6), square.at(3.8, 2.7), 2.8, 3.05, 0.5], [square.at(-3.3, -0.7), square.at(3.8, 2.7), 2.2, 3.05, 0.5]] : dry ? lampsOnBack(place) : [], cold, dry || (cold && tier === "low")); group.add(garlands.group);
  const air = cold ? createIceAir(undefined, undefined, tier === "low" ? 0.75 : 1) : dry ? createRedAir(tier === "low" ? 0.75 : 1) : wet ? createGreenAir() : createAir(); group.add(air);
  const scenery = land && createScenery(land.pieces, 26, "scenery", ROUGH[tier]), geysers = iceland && createGeysers(iceland.geysers), loads = iceland && createLoads(iceland.sledges); if (scenery) group.add(scenery.group); if (geysers) group.add(geysers.mesh, ...loads!.meshes);
  const sleeper = dry ? createRedSleeper(place) : null, dust = dry ? createDust(place, tier) : null; if (sleeper) group.add(sleeper.group, dust!.mesh, createSteam(place, land!.pieces.filter((p) => p.name === "spring").map((p) => p.at), tier).mesh);
  const mouth = place.opening.kind === "ice" ? createIceMouth(place) : place.opening.kind === "mouth" ? createRedMouth(place) : place.opening.kind === "present" ? createGiftWay(place) : createMouth(place); group.add(mouth.group, mouth.arrow); const ribbons = createRibbons(place); group.add(ribbons.group);
  const sectors = createSectors(), plants = cold ? null : createPlants(place, small, sectors); if (plants) group.add(plants.group); await pause();

  const c = new Color(), near = new Vector4(), seen = new Vector3();
  const plant = (name: string, picked: number[], from = 0, to = 1e9) => {
    if (!picked.length) return [];
    const parts = many(name, picked.length);
    for (const p of parts) {
      picked.forEach((t, i) => { p.setMatrixAt(i, stand(place, { dir: place.trees[t].dir, scale: place.trees[t].scale, turn: cold ? (looks[t] - 0.5) * 0.7 : looks[t] * 40 }, 0.06, 0.92 + looks[t] * 0.2)); });
      group.add(p); sectors.add(p, picked.map((t) => place.trees[t].dir), 3.6, from, to);
    }
    return parts;
  };
  const all = place.trees.map((_, i) => i);
  for (const k of trees.keys()) {
    const picked = all.filter((i) => kind(i) === k), far = has(`${trees[k]}far`), edge = !far ? 1e9 : tier === "low" ? 13 : FAR_TREES;
    if (edge > 0) plant(trees[k], picked, 0, edge); if (far) plant(`${trees[k]}far`, picked, edge);
  }

  const put = (name: string, list: Prop[], tall: number) => {
    if (list.length) for (const p of many(name, list.length)) { list.forEach((x, i) => p.setMatrixAt(i, standFacing(place, x.dir, x.toward, 0.04))); group.add(p); sectors.add(p, list.map((x) => x.dir), tall); }
  };
  if (!cold) put("lamp", drawn.lamps, 1.5); if (dry) put("chime", props.lamps.filter((l, i) => i % 2 === 0 && !underBack(place, l.dir, 0.5)), 1.8); put("fence", drawn.fences, 1); put("well", drawn.wells, 1.6);

  for (const s of garden?.swaying ?? []) if (has(s.name)) for (const p of many(s.name, s.at.length)) { s.at.forEach((m, i) => p.setMatrixAt(i, m)); group.add(p); sectors.add(p, s.dirs, s.tall); }

  const homes = new Map<number, { parts: InstancedMesh[]; burnt: InstancedMesh[]; houses: number[] }>(), gone = new Matrix4().makeScale(0, 0, 0);
  place.houses.forEach((h, i) => { const s = homes.get(h.skin) ?? { parts: [], burnt: [], houses: [] }; s.houses.push(i); homes.set(h.skin, s); });
  for (const [skin, home] of homes) {
    const own = style.house(skin), name = wet && !has(own) ? style.house(0) : own; home.parts = many(name, home.houses.length); if (has(`${name}burned`)) home.burnt = many(`${name}burned`, home.houses.length);
    for (const p of [...home.parts, ...home.burnt]) {
      home.houses.forEach((h, i) => { p.setMatrixAt(i, stand(place, { ...place.houses[h], scale: 1 }, 0.08)); p.setColorAt(i, c.set("#ffffff")); });
      p.frustumCulled = false; group.add(p);
    }
  }

  const houseAt = place.houses.map((h) => stand(place, { ...h, scale: 1 }, 0.08).clone());

  const children = createChildren(place, square); group.add(children.group);
  const burns = createBurns(place), columns = createColumns(place); group.add(columns.mesh, createLandmarks(place, marks));

  return {
    group, painted, faces, glow: mouth.glow, square, front: ribbons.front, ribbons: ribbons.count,
    update(state, camera, dt, call, calm) {
      sectors.update(camera); near.set(...state.rocket.pos, seen.set(...state.rocket.pos).project(camera).x > 0 ? -1 : 1); mouth.update(state.opening, call, camera.position, calm, near); if (cold) { updateLake(state, dt); geysers!.update(state, dt); loads!.update(state); } scenery?.update(camera); sleeper?.update(state, dt, calm); dust?.update();
      look.uAxis.value.set(...axis); look.uRise.value = rise;
      const eye = camera.position;
      sides.forEach((s) => { s.visible = s.geometry.boundingSphere!.center.dot(eye) > -GLOBE_R * eye.length() * 0.42; });
      burns(state); ribbons.update(state); children.update(state, dt, eye); columns.update(state, dt);
      for (const home of homes.values()) {
        const lost = home.houses.filter((h) => state.housesLost.includes(h)).length;
        home.houses.forEach((h, i) => {
          const burnt = state.housesLost.includes(h), heat = burnt ? 1 : (state.houseHeat?.[h] ?? 0), where = houseAt[h];
          // A house gets darker with the heat. The burnt model takes its place at the end.
          for (const p of home.parts) { p.setColorAt(i, c.setScalar(1 - 0.72 * heat)); if (home.burnt.length) p.setMatrixAt(i, burnt ? gone : where); }
          for (const p of home.burnt) p.setMatrixAt(i, burnt ? where : gone);
        });
        for (const p of home.parts) { p.instanceColor!.needsUpdate = true; p.instanceMatrix.needsUpdate = true; p.visible = !home.burnt.length || lost < home.houses.length; }
        for (const p of home.burnt) { p.instanceMatrix.needsUpdate = true; p.visible = lost > 0; }
      }
    },
    setTier(t) { if (plants) sectors.thin(plants.loose, GREEN[t] / GREEN[tier]); },
    dispose() { ribbons.dispose(); children.dispose(); columns.dispose(); garlands.dispose(); holes?.dispose(); mouth.dispose(); air.geometry.dispose(); air.material.dispose(); painted.dispose(); plants?.dispose(); scenery?.dispose(); sleeper?.dispose(); geysers?.dispose(); loads?.dispose(); material.dispose(); for (const f of faces) f.dispose(); lakes.traverse((o) => { const x = o as Mesh; if (x.geometry) { x.geometry.dispose(); (x.material as ShaderMaterial).dispose(); } }); },
  };
}
