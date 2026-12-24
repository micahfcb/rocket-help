/** A little inhabited planet, built from its PlaceDef. The middle of the globe is the origin. */
import { Color, Group, InstancedMesh, type Material, Matrix4, Mesh, Vector3, Vector4, type BufferGeometry, type Camera, type ShaderMaterial, type Texture, type WebGLRenderer } from "three";
import { GLOBE_R, type Dir, type LevelState, type PlaceDef, type Tier, type V3 } from "../../contract.ts";
import { changed, has, many } from "../kit.ts";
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
import { createEveAir } from "./honey-air.ts";
import { createHoneyLakes, honeyGroundMaterial } from "./honey-ground.ts";
import { createHill } from "./honey-hill.ts";
import { honeyLand } from "./honey-land.ts";
import { createIceAir } from "./ice-air.ts";
import { iceGroundMaterial, updateLake } from "./ice-ground.ts";
import { iceLand } from "./ice-land.ts";
import { createHoles } from "./ice-hole.ts";
import { createIceMouth } from "./ice-mouth.ts";
import { createTown } from "./orange-town.ts";
import { createBlueAir } from "./orange-air.ts";
import { createBasins, orangeGroundMaterial } from "./orange-ground.ts";
import { orangeLand } from "./orange-land.ts";
import { lampUniforms } from "./lamplight.ts";
import { createRedAir } from "./red-air.ts";
import { redGroundMaterial } from "./red-ground.ts";
import { redLand, underBack } from "./red-land.ts";
import { createDust } from "./red-dust.ts";
import { createRedMouth } from "./red-mouth.ts";
import { createRedSleeper, lampsOnBack } from "./red-sleeper.ts";
import { createSteam } from "./red-steam.ts";
import { createFallAir } from "./autumn-air.ts";
import { autumnGroundMaterial, createPonds } from "./autumn-ground.ts";
import { autumnLand } from "./autumn-land.ts";
import { createMill } from "./autumn-mill.ts";
import { createNoonAir } from "./farm-air.ts";
import { plantsOf } from "./farm-fields.ts";
import { createPools, farmGroundMaterial } from "./farm-ground.ts";
import { createGreenhouse } from "./farm-house.ts";
import { farmLand } from "./farm-land.ts";
import { farmStandIn } from "./farm-props.ts";
import { createDesertAir } from "./race-air.ts";
import { createRace } from "./race-cars.ts";
import { createRaceDust } from "./race-dust.ts";
import { createWells, raceGroundMaterial } from "./race-ground.ts";
import { raceLand } from "./race-land.ts";
import { createRoad } from "./race-road.ts";
import { createSprinkles, createTreeAir } from "./tree-air.ts";
import { createGarland } from "./tree-garland.ts";
import { createBowls, treeGroundMaterial } from "./tree-ground.ts";
import { treeLand } from "./tree-land.ts";
import { ornaments, shadedBranch } from "./tree-props.ts";
import { createTreeParty } from "./tree-party.ts";
import { createTop, type TreeTop } from "./tree-top.ts";
import { createRocks } from "./race-rocks.ts";
import { createMoonAir } from "./sea-air.ts";
import { createSeaLight } from "./sea-beam.ts";
import { createFerry } from "./sea-ferry.ts";
import { seaGroundMaterial } from "./sea-ground.ts";
import { seaLand } from "./sea-land.ts";
import { createSeaLife } from "./sea-life.ts";
import { seaBall } from "./sea-real.ts";
import { createGeysers } from "./geysers.ts";
import { createScenery } from "./scenery.ts";
import { createLoads } from "./sledges.ts";
import { createRibbons } from "./ribbons.ts";
import { squareOf, type Square } from "./square.ts";
import { metres, propsOf, randomFrom, scatter, type Prop, type Spot } from "./layout.ts";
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
  /** The city: light in its windows, and where its street lamps hang. */
  lamps: ((want: (key: number, at: Vector3, power: number, hot: boolean) => void) => void) | null; poles: Vector3[];
  /** `call` 0 to 1: the way in calls the player. */
  update(state: LevelState, camera: Camera, dt: number, call: number, calm: boolean): void;
  setTier(tier: Tier): void;
  /** Something of this planet happened: a carrot pops, a fountain. */
  event?(name: string, hole: number, pos: V3): void;
  /** The last party: the friends that have just come up. */
  fresh?(): { pos: V3; up: V3 }[];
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
  const group = new Group(), style = styleOf(place), { cold, dry, wet, town, honey, sea, fall, farm, race, tree } = style, trees = wet ? style.trees.filter(has) : style.trees, { axis, rise } = style.sun; group.name = "globe";
  const rnd = randomFrom(41), looks = place.trees.map(() => rnd());
  // Trees of one kind stand together.
  const byPile = fall ? place.trees.map((t) => (place.piles ?? []).some((p) => metres(p.dir, t.dir) < 6.5)) : [], kind = (i: number) => (fall ? (!byPile[i] && looks[Math.floor(i / 5)] * 1.7 + looks[i] < 1.0 ? 0 : (i + Math.floor(looks[i] * 5)) % 5 < 3 ? 1 : 2) : !has(trees[0]) ? 0 : trees.length < 3 ? (looks[Math.floor(i / 4)] < 0.55 ? 0 : 1) : looks[Math.floor(i / 4)] < 0.4 ? 0 : looks[Math.floor(i / 4)] < 0.72 ? 1 : 2), pointed = (i: number) => cold || (kind(i) === 2 && !wet);
  const faces = globeFaces(place, CUTS[tier], axis, rise); await pause();
  const small = cold || town || honey || sea || fall || farm || race || tree ? { tufts: [], flowers: [], bushes: [], rocks: [] } : scatter(place, GREEN[tier]); if (wet) { small.tufts = small.tufts.filter((_, i) => i % 3 === 0); small.flowers = small.flowers.filter((_, i) => i % 5 < 3); const pools = poolsOf(place), dry1 = (s: Spot) => pools.every((p) => p.w <= 0 || Math.hypot(p.x - s.dir[0], p.y - s.dir[1], p.z - s.dir[2]) * GLOBE_R > p.w + 0.25); small.tufts = small.tufts.filter(dry1); small.flowers = small.flowers.filter(dry1); if (has("mossrock0")) small.bushes = []; else small.bushes = small.bushes.filter(dry1); small.rocks = has("mossrock0") ? [] : small.rocks.filter((r) => r.scale < 0.5); } await pause();
  const props = propsOf(place), drawn = { lamps: cold || has("lamp") ? props.lamps : [], fences: has("fence") ? props.fences : [], wells: has("well") ? props.wells : [] }, iceland = cold ? iceLand(place, props, tier === "low") : null, garden = wet ? greenLand(place, props) : null, city = town ? orangeLand(place) : null, coast = sea ? seaLand(place) : null, grove = fall ? autumnLand(place) : null, yard = farm ? farmLand(place) : null, track = race ? raceLand(place) : null, crown = tree ? treeLand(place, tier === "low" ? 0.74 : 1) : null, land = iceland ?? garden ?? city ?? (dry ? redLand(place) : honey ? honeyLand(place) : null);
  // The painter lays a soft shade under each landmark, as under a tree.
  const marks = landmarksOf(place), shaded = { ...place, trees: [...place.trees, ...marks.map((l) => ({ dir: l.dir, scale: l.room * 0.42 }))] };
  const painted = paintGlobe(renderer, shaded, faces, small, drawn, (i) => i < place.trees.length && pointed(i), axis, rise, PICTURE[tier], (land ?? coast ?? grove ?? yard ?? track ?? crown)?.casters, city?.glows ?? null); lampUniforms.uLamps.value = city ? painted.colour.texture : null; lampUniforms.uLampOn.value = city ? 1 : 0; await pause();

  const material = cold ? iceGroundMaterial(painted, place, tier, props.lamps.map((l) => drawnPoint(place, l.dir, 0.78).toArray())) : dry ? redGroundMaterial(painted, place, tier) : wet ? greenGroundMaterial(painted, tier, poolsOf(place)) : town ? orangeGroundMaterial(painted, tier) : honey ? honeyGroundMaterial(painted, tier) : sea ? seaGroundMaterial(painted, tier) : fall ? autumnGroundMaterial(painted, tier) : farm ? farmGroundMaterial(painted, tier) : race ? raceGroundMaterial(painted, tier) : tree ? treeGroundMaterial(painted, tier) : groundMaterial(painted), sides = faces.map((f) => new Mesh(f, material));
  group.add(...sides);
  const square = cold || race ? squareOf(place) : null, holes = iceland && createHoles(place, iceland.geysers.map((m) => new Vector3(0, 0.55, 0).applyMatrix4(m).toArray()), tier === "low"), lakes = holes?.group ?? (town ? createBasins(place) : honey ? createHoneyLakes(place) : fall ? createPonds(place) : farm ? createPools(place) : race ? createWells(place) : tree ? createBowls(place) : null) ?? createLakes(place, sky.map, sky.turn); group.add(lakes);
  // Two more strings cross the last picture, from the wood and a gable to the other side of the square.
  const garlands = createGarlands(place, race ? [[place.houses[0].dir, place.houses[1].dir, 3.3, 3.5, 0.7], [place.houses[1].dir, place.houses[4].dir, 3.5, 3.5, 0.4], [place.houses[2].dir, place.houses[4].dir, 3.3, 3.5, 0.4]] : square ? [[square.at(-11, 2.6), square.at(3.8, 2.7), 2.8, 3.05, 0.5], [square.at(-3.3, -0.7), square.at(3.8, 2.7), 2.2, 3.05, 0.5]] : dry ? lampsOnBack(place) : [], cold, dry || race || (cold && tier === "low")); group.add(garlands.group);
  const air = cold ? createIceAir(undefined, undefined, tier === "low" ? 0.75 : 1) : dry ? createRedAir(tier === "low" ? 0.75 : 1) : wet ? createGreenAir() : town ? createBlueAir() : honey ? createEveAir() : sea ? createMoonAir() : fall ? createFallAir(tier === "low") : farm ? createNoonAir() : race ? createDesertAir() : tree ? createTreeAir(place, tier === "low") : createAir(); group.add(air);
  const scenery = land && createScenery(land.pieces, (town || honey) && tier === "low" ? 12 : 26, "scenery", ROUGH[tier]), geysers = iceland && createGeysers(iceland.geysers), loads = iceland && createLoads(iceland.sledges); if (scenery) group.add(scenery.group); if (geysers) group.add(geysers.mesh, ...loads!.meshes);
  const sleeper = dry ? createRedSleeper(place) : null, dust = dry ? createDust(place, tier) : null; if (sleeper) group.add(sleeper.group, dust!.mesh, createSteam(place, land!.pieces.filter((p) => p.name === "spring").map((p) => p.at), tier).mesh);
  const lively = city ? createTown(place, city, tier) : honey ? createHill(place, tier) : coast ? createFerry(place, coast.ferry) : fall ? createMill(place, tier) : yard ? createGreenhouse(place, tier) : track ? createRace(place, tier) : crown ? createTop(place, crown, tier) : null, mouth = lively ? lively : place.opening.kind === "ice" ? createIceMouth(place) : place.opening.kind === "mouth" ? createRedMouth(place) : place.opening.kind === "present" ? createGiftWay(place) : createMouth(place); group.add(mouth.group, mouth.arrow); const ribbons = tree ? createGarland(place, tier) : createRibbons(place); group.add(ribbons.group);
  const sectors = createSectors(), plants = cold || town || honey || sea || fall || farm || race || tree ? null : createPlants(place, small, sectors); if (plants) group.add(plants.group); await pause();

  const stood = coast ?? grove ?? yard ?? track ?? crown, props1 = stood && seaBall(stood.pieces, stood.middles, ROUGH[tier]), beam = coast && createSeaLight(place, coast.tower, tier), life = coast && createSeaLife(place, tier); if (props1) group.add(props1.group); const road = race ? createRoad(place, painted, tier) : null, sand = race ? createRaceDust(place, tier) : null, stones = track && createRocks(track.stones); if (road) group.add(road, sand!.group); if (stones) group.add(stones.group); if (beam) group.add(beam.group, life!.group);
  const c = new Color(), near = new Vector4(), seen = new Vector3();
  const plant = (name: string, picked: number[], from = 0, to = 1e9) => {
    if (!picked.length) return [];
    const parts = many(name, picked.length);
    for (const p of parts) {
      picked.forEach((t, i) => { p.setMatrixAt(i, stand(place, { dir: place.trees[t].dir, scale: place.trees[t].scale, turn: cold ? (looks[t] - 0.5) * 0.7 : looks[t] * 40 }, 0.06, 0.92 + looks[t] * 0.2)); });
      group.add(p); sectors.add(p, picked.map((t) => place.trees[t].dir), fall ? 7 : 3.6, from, to);
    }
    return parts;
  };
  // Corn, beans and lettuce stand on the painted rows.
  const rows = (name: string, list: { at: Matrix4; dir: Dir }[], tall: number, from: number, to: number, tint?: (i: number) => Color) => { if (!list.length) return; let parts: InstancedMesh[]; if (has(name)) parts = many(name, list.length); else { const one = farmStandIn(name); parts = [new InstancedMesh(one.geometry, one.material, list.length)]; } for (const p of parts) { list.forEach((x, i) => { p.setMatrixAt(i, x.at); if (tint) p.setColorAt(i, tint(i)); }); group.add(p); sectors.add(p, list.map((x) => x.dir), tall, from, to); } };
  if (yard) {
    const low = tier === "low", edge = low ? 11 : 22; ["corn", "beans"].forEach((name, k) => { /* on low every second bean pole only: calmer against the sky */ const list = yard.stands.filter((s, i) => s.kind === k && !(low && k === 1 && i % 2)); rows(name, list, 4.6, 0, edge); rows(`${name}far`, list, 4.6, edge, 1e9); });
    const heads = plantsOf(place), tints = [new Color("#a6d84a"), new Color("#8cc83c"), new Color("#a05cb0"), new Color("#8a4c9e")]; rows("lettuce", heads.map((h, i) => ({ dir: h.dir, at: stand(place, { dir: h.dir, scale: 0.82 + 0.3 * ((i * 0.618) % 1), turn: i * 2.1 }, -0.06).clone() })), 0.95, 0, tier === "low" ? 12 : tier === "mid" ? 16 : 21, (i) => tints[(heads[i].kind === 4 ? 2 : 0) + (i % 3 ? 0 : 1)]);
  }
  const extra: Material[] = [], sugar = tree ? createSprinkles(tier) : null; if (sugar) group.add(sugar.points);
  if (crown) {
    // Far away each branch has a light copy with a fifth of the triangles.
    const edge = tier === "low" ? 20 : tier === "mid" ? 21 : 27; for (const name of ["branch0", "branch1", "branch2"]) for (const far of [false, true]) {
      const list = crown.branches.filter((b) => b.name === name), shape = far && has(`${name}far`) ? `${name}far` : name, deep = shadedBranch(shape); if (deep) extra.push(deep);
      for (const p of many(shape, list.length)) { if (deep) p.material = deep; p.name = far ? "branches far" : "branches"; list.forEach((b, i) => p.setMatrixAt(i, b.at)); group.add(p); sectors.add(p, list.map((b) => b.dir), 0.95, far ? edge : 0, far ? 1e9 : edge); }
    }
    const balls = ornaments(tier === "low"), loose = crown.bits.filter((b) => b.kind), candles = crown.bits.filter((b) => !b.kind), far = tier === "low" ? 23 : 34, put = (p: InstancedMesh, name: string, list: { at: Matrix4; dir: Dir }[], tall: number, to: number) => { p.name = name; list.forEach((b, i) => p.setMatrixAt(i, b.at)); group.add(p); sectors.add(p, list.map((b) => b.dir), tall, 0, to); };
    put(new InstancedMesh(balls.geometry, balls.material, loose.length), "glass balls", loose, 1.5, far); for (const p of many("candle", candles.length)) put(p, "candles", candles, 1.5, far);
    for (const p of many("meltbowl", crown.bowls.length)) put(p, "bowls of snow", crown.bowls, 2.6, 1e9);
  }
  const all = farm || race || tree ? [] : place.trees.map((_, i) => i);
  for (const k of trees.keys()) {
    const picked = all.filter((i) => kind(i) === k), far = has(`${trees[k]}far`) || (!!fall && !has(trees[k])), edge = !far ? 1e9 : tier === "low" ? 13 : FAR_TREES;
    if (edge > 0) plant(trees[k], picked, 0, edge); if (far) plant(`${trees[k]}far`, picked, edge);
  }

  const put = (name: string, list: Prop[], tall: number) => {
    if (list.length) for (const p of many(name, list.length)) { list.forEach((x, i) => p.setMatrixAt(i, standFacing(place, x.dir, x.toward, 0.04))); group.add(p); sectors.add(p, list.map((x) => x.dir), tall); }
  };
  if (!cold) put("lamp", drawn.lamps, 1.5); if (dry) put("chime", props.lamps.filter((l, i) => i % 2 === 0 && !underBack(place, l.dir, 0.5)), 1.8); put("fence", drawn.fences, 1); put("well", drawn.wells, 1.6);

  for (const s of garden?.swaying ?? []) if (has(s.name)) for (const p of many(s.name, s.at.length)) { s.at.forEach((m, i) => p.setMatrixAt(i, m)); group.add(p); sectors.add(p, s.dirs, s.tall); }

  const homes = new Map<number, { parts: InstancedMesh[]; burnt: InstancedMesh[]; houses: number[] }>(), gone = new Matrix4().makeScale(0, 0, 0);
  if (!race) place.houses.forEach((h, i) => { const skin = style.skins?.[i] ?? h.skin, s = homes.get(skin) ?? { parts: [], burnt: [], houses: [] }; s.houses.push(i); homes.set(skin, s); });
  // The clouds in the honey on the roofs slide with the eye. The frame for that comes from the smooth normal here, not from the triangle, or every flat face shows.
  const poured: Material | null = honey && has("hive0") ? changed("hive0", { name: "smooth honey", change(s) { s.fragmentShader = s.fragmentShader.replace("along = toEye * tbn", "smoothE = normalize(cross(vec3(.31, .85, .42), wN)), along = vec3(dot(smoothE, wV), dot(cross(wN, smoothE), wV), dot(wN, wV))").replace("honeyThrough(honeyDepth(diffuseColor.rgb))", "honeyThrough(honeyDepth(diffuseColor.rgb) * .68)"); } }) : null; // and thinner honey, or the roofs look like chocolate
  for (const [skin, home] of homes) {
    const own = style.house(skin), name = (wet || farm || tree) && !has(own) ? style.house(0) : own; home.parts = many(name, home.houses.length); if (has(`${name}burned`)) home.burnt = many(`${name}burned`, home.houses.length);
    for (const p of [...home.parts, ...home.burnt]) {
      home.houses.forEach((h, i) => { p.setMatrixAt(i, stand(place, { ...place.houses[h], scale: 1 }, 0.08)); p.setColorAt(i, c.set("#ffffff")); });
      p.frustumCulled = false; group.add(p); if (poured) p.material = poured;
    }
  }

  const houseAt = place.houses.map((h) => stand(place, { ...h, scale: 1 }, 0.08).clone());

  const feast = tree && place.friends ? createTreeParty(place, tier) : null; if (feast) group.add(feast.group);
  const children = createChildren(place, square); group.add(children.group);
  const burns = createBurns(place), columns = createColumns(place); group.add(columns.mesh, createLandmarks(place, marks));

  return {
    group, painted, faces, event: feast ? (n: string, i: number, at: V3) => { (lively as TreeTop).event(n, i, at); feast.event(n, i); } : lively && "event" in lively ? (lively as ReturnType<typeof createGreenhouse>).event : undefined, fresh: feast?.fresh, lamps: lively?.lamps ?? null, poles: city?.lamps ?? coast?.lamps ?? [], glow: mouth.glow, square, front: ribbons.front, ribbons: ribbons.count,
    update(state, camera, dt, call, calm) {
      sectors.update(camera); near.set(...state.rocket.pos, seen.set(...state.rocket.pos).project(camera).x > 0 ? -1 : 1); mouth.update(state.opening, call, camera.position, calm, near); if (cold) { updateLake(state, dt); geysers!.update(state, dt); loads!.update(state); } scenery?.update(camera); props1?.update(camera); beam?.update(state, dt); life?.update(state, look.uTime.value, dt); sleeper?.update(state, dt, calm); dust?.update(); sand?.update(state, dt); sugar?.update(camera, dt, calm);
      look.uAxis.value.set(...axis); look.uRise.value = rise;
      const eye = camera.position;
      sides.forEach((s) => { s.visible = s.geometry.boundingSphere!.center.dot(eye) > -GLOBE_R * eye.length() * 0.42; });
      lively?.follow(state, dt); feast?.update(state, dt, calm); burns(state, calm); ribbons.update(state); children.update(state, dt, eye); columns.update(state, dt);
      for (const home of homes.values()) {
        const lost = home.houses.filter((h) => state.housesLost.includes(h)).length;
        home.houses.forEach((h, i) => {
          const burnt = state.housesLost.includes(h), heat = burnt ? 1 : (state.houseHeat?.[h] ?? 0), where = houseAt[h];
          // A house gets darker with the heat. The burnt model takes its place at the end.
          for (const p of home.parts) { p.setColorAt(i, city ? c.copy(city.tints[h]).multiplyScalar(1 - 0.72 * heat) : c.setScalar(1 - 0.72 * heat)); if (home.burnt.length) p.setMatrixAt(i, burnt ? gone : where); }
          for (const p of home.burnt) { p.setMatrixAt(i, burnt ? where : gone); if (city) p.setColorAt(i, city.tints[h]); }
        });
        for (const p of home.parts) { p.instanceColor!.needsUpdate = true; p.instanceMatrix.needsUpdate = true; p.visible = !home.burnt.length || lost < home.houses.length; }
        for (const p of home.burnt) { p.instanceMatrix.needsUpdate = true; if (city) p.instanceColor!.needsUpdate = true; p.visible = lost > 0; }
      }
    },
    setTier(t) { if (plants) sectors.thin(plants.loose, GREEN[t] / GREEN[tier]); },
    dispose() { feast?.dispose(); poured?.dispose(); road?.geometry.dispose(); road?.material.dispose(); sand?.dispose(); sugar?.dispose(); for (const x of extra) x.dispose(); stones?.dispose(); props1?.dispose(); beam?.dispose(); life?.dispose(); ribbons.dispose(); children.dispose(); columns.dispose(); garlands.dispose(); holes?.dispose(); mouth.dispose(); if ("release" in air) (air as { release(): void }).release(); else { air.geometry.dispose(); air.material.dispose(); } painted.dispose(); plants?.dispose(); scenery?.dispose(); sleeper?.dispose(); geysers?.dispose(); loads?.dispose(); material.dispose(); for (const f of faces) f.dispose(); lakes.traverse((o) => { const x = o as Mesh; if (x.geometry) { x.geometry.dispose(); (x.material as ShaderMaterial).dispose(); } }); },
  };
}
