/** A little inhabited planet, built from its PlaceDef. The middle of the globe is the origin. */
import { Color, Group, InstancedMesh, Matrix4, Mesh, type Vector3, type BufferGeometry, type Camera, type ShaderMaterial, type Texture, type WebGLRenderer } from "three";
import { GLOBE_R, type Dir, type LevelState, type PlaceDef, type Tier } from "../../contract.ts";
import { has, many } from "../kit.ts";
import { look } from "../shade.ts";
import { createBurns } from "./burns.ts";
import { createChildren } from "./children.ts";
import { createColumns } from "./columns.ts";
import { createLandmarks, landmarksOf } from "./landmarks.ts";
import { createGarlands } from "./garlands.ts";
import { createLakes, groundMaterial } from "./ground.ts";
import { propsOf, randomFrom, scatter, type Prop } from "./layout.ts";
import { paintGlobe, type Painted } from "./paint.ts";
import { createAir } from "./air.ts";
import { createPlants, stand, standFacing } from "./plants.ts";
import { createMouth } from "./mouth.ts";
import { createSectors } from "./sectors.ts";
import { globeFaces } from "./shape.ts";

/** The sun runs around this axis. Chosen so that it stands low at the left of the village, for the arriving rocket too: one side of each house is warm, the other cool. */
export const SUN_AXIS: Dir = [0.548, -0.813, 0.194];
export const SUN_RISE = 0.5;

export type Globe = {
  group: Group;
  painted: Painted;
  /** The light of the way in. */
  glow: Vector3;
  faces: BufferGeometry[];
  /** `call` 0 to 1: the way in calls the player. */
  update(state: LevelState, camera: Camera, dt: number, call: number, calm: boolean): void;
  setTier(tier: Tier): void;
  dispose(): void;
};

const CUTS: Record<Tier, number> = { low: 36, mid: 50, high: 60 };
const PICTURE: Record<Tier, number> = { low: 512, mid: 768, high: 1024 };
/** From this distance a tree is drawn from about 100 triangles. */
const FAR_TREES = 25;
const GREEN: Record<Tier, number> = { low: 0.5, mid: 1.2, high: 2 };

export async function createGlobe(renderer: WebGLRenderer, place: PlaceDef, tier: Tier, sky: { map: Texture; turn: { value: unknown } }, pause: () => Promise<void>): Promise<Globe> {
  const group = new Group(); group.name = "globe";
  const rnd = randomFrom(41), looks = place.trees.map(() => rnd());
  // Trees of one kind stand together.
  const kind = (i: number) => (!has("tree0") ? 0 : looks[Math.floor(i / 4)] < 0.4 ? 0 : looks[Math.floor(i / 4)] < 0.72 ? 1 : 2), pointed = (i: number) => kind(i) === 2;
  const faces = globeFaces(place, CUTS[tier], SUN_AXIS, SUN_RISE); await pause();
  const small = scatter(place, GREEN[tier]); await pause();
  const props = propsOf(place), drawn = { lamps: has("lamp") ? props.lamps : [], fences: has("fence") ? props.fences : [], wells: has("well") ? props.wells : [] };
  // The painter lays a soft shade under each landmark, as under a tree.
  const marks = landmarksOf(place), shaded = { ...place, trees: [...place.trees, ...marks.map((l) => ({ dir: l.dir, scale: l.room * 0.42 }))] };
  const painted = paintGlobe(renderer, shaded, faces, small, drawn, (i) => i < place.trees.length && pointed(i), SUN_AXIS, SUN_RISE, PICTURE[tier]); await pause();

  const material = groundMaterial(painted), sides = faces.map((f) => new Mesh(f, material));
  group.add(...sides);
  const lakes = createLakes(place, sky.map, sky.turn); group.add(lakes);
  const garlands = createGarlands(place); group.add(garlands.group);
  const air = createAir(); group.add(air);
  const mouth = createMouth(place); group.add(mouth.group, mouth.arrow);
  const sectors = createSectors(), plants = createPlants(place, small, sectors); group.add(plants.group); await pause();

  const c = new Color();
  const plant = (name: string, picked: number[], from = 0, to = 1e9) => {
    if (!picked.length) return [];
    const parts = many(name, picked.length);
    for (const p of parts) {
      picked.forEach((t, i) => { p.setMatrixAt(i, stand(place, { dir: place.trees[t].dir, scale: place.trees[t].scale, turn: looks[t] * 40 }, 0.06, 0.92 + looks[t] * 0.2)); });
      group.add(p); sectors.add(p, picked.map((t) => place.trees[t].dir), 3.6, from, to);
    }
    return parts;
  };
  const all = place.trees.map((_, i) => i);
  for (const k of [0, 1, 2]) {
    const picked = all.filter((i) => kind(i) === k), far = has(`tree${k}far`), edge = !far ? 1e9 : tier === "low" ? 13 : FAR_TREES;
    if (edge > 0) plant(`tree${k}`, picked, 0, edge); if (far) plant(`tree${k}far`, picked, edge);
  }

  const put = (name: string, list: Prop[], tall: number) => {
    if (list.length) for (const p of many(name, list.length)) { list.forEach((x, i) => p.setMatrixAt(i, standFacing(place, x.dir, x.toward, 0.04))); group.add(p); sectors.add(p, list.map((x) => x.dir), tall); }
  };
  put("lamp", drawn.lamps, 1.5); put("fence", drawn.fences, 1); put("well", drawn.wells, 1.6);

  const homes = new Map<number, { parts: InstancedMesh[]; burnt: InstancedMesh[]; houses: number[] }>(), gone = new Matrix4().makeScale(0, 0, 0);
  place.houses.forEach((h, i) => { const s = homes.get(h.skin) ?? { parts: [], burnt: [], houses: [] }; s.houses.push(i); homes.set(h.skin, s); });
  for (const [skin, home] of homes) {
    home.parts = many(`house${skin}`, home.houses.length); if (has(`house${skin}burned`)) home.burnt = many(`house${skin}burned`, home.houses.length);
    for (const p of [...home.parts, ...home.burnt]) {
      home.houses.forEach((h, i) => { p.setMatrixAt(i, stand(place, { ...place.houses[h], scale: 1 }, 0.08)); p.setColorAt(i, c.set("#ffffff")); });
      p.frustumCulled = false; group.add(p);
    }
  }

  const houseAt = place.houses.map((h) => stand(place, { ...h, scale: 1 }, 0.08).clone());

  const children = createChildren(place); group.add(children.group);
  const burns = createBurns(place), columns = createColumns(place); group.add(columns.mesh, createLandmarks(place, marks));

  return {
    group, painted, faces, glow: mouth.glow,
    update(state, camera, dt, call, calm) {
      sectors.update(camera); mouth.update(state.opening, call, camera.position, calm);
      look.uAxis.value.set(...SUN_AXIS); look.uRise.value = SUN_RISE;
      const eye = camera.position;
      sides.forEach((s) => { s.visible = s.geometry.boundingSphere!.center.dot(eye) > -GLOBE_R * eye.length() * 0.42; });
      burns(state); children.update(state, dt, eye); columns.update(state, dt);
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
    setTier(t) { sectors.thin(plants.loose, GREEN[t] / GREEN[tier]); },
    dispose() { children.dispose(); columns.dispose(); garlands.dispose(); mouth.dispose(); air.geometry.dispose(); air.material.dispose(); painted.dispose(); plants.dispose(); material.dispose(); for (const f of faces) f.dispose(); lakes.traverse((o) => { const x = o as Mesh; if (x.geometry) { x.geometry.dispose(); (x.material as ShaderMaterial).dispose(); } }); },
  };
}
