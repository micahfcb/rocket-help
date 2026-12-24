/** The picture of the game. It follows the rules and never changes them. See SceneApi in src/contract.ts. */
import { Color, Group, Scene, Vector3, Vector4, type InstancedMesh, type Object3D, type SkinnedMesh, type Texture, type WebGLRenderTarget } from "three";
import type { Ev, Fire, LevelSetup, LevelState, PlaceDef, SceneApi, Shot, Tier, V3 } from "../contract.ts";
import { GLOBE_R } from "../contract.ts";
import { autumn } from "../places/autumn.ts";
import { farm } from "../places/farm.ts";
import { green } from "../places/green.ts";
import { honey } from "../places/honey.ts";
import { ice } from "../places/ice.ts";
import { orange } from "../places/orange.ts";
import { race } from "../places/race.ts";
import { tree } from "../places/tree.ts";
import { pink } from "../places/pink.ts";
import { red } from "../places/red.ts";
import { sea } from "../places/sea.ts";
import { chimneyOf, onIce, surfacePoint, windowOf, groundHeight, LAKE_LEVEL } from "../sim/ground.ts";
import { caveZ } from "../sim/cave.ts";
import { SLASH_HIT } from "../sim/bosses/letters.ts";
import { CLIMB_SPEED, tune } from "../sim/tuning.ts";
import { createAttic } from "./cave/attic.ts";
import { createIceCave } from "./cave/ice.ts";
import { createBelly } from "./cave/red.ts";
import { createDeck, holeOf } from "./cave/deck.ts";
import { createDome } from "./cave/dome.ts";
import { createGallery } from "./cave/gallery.ts";
import { createBall } from "./cave/ball.ts";
import { createGlasshall } from "./cave/glasshall.ts";
import { createWorkshop } from "./cave/workshop.ts";
import { createCave, type Cave } from "./cave/index.ts";
import { createEgg, freeEgg, loadEgg } from "./cast/egg.ts";
import { createLetters, freeLetters, loadLetters, type LettersActor } from "./cast/letters.ts";
import { giftSmoke } from "./globe/green-gift.ts";
import { createSleeper, sleeperPoint, SLEEPER_AT, type Sleeper } from "./cast/sleeper.ts";
import { createEye, spaceOf, type SpaceName } from "./camera.ts";
import { createArenaDrift, type Drift } from "./drift.ts";
import { createFar, type Far } from "./far.ts";
import { createFloaters } from "./floaters.ts";
import { above, CHIMNEY, threatAt } from "./globe/burns.ts";
import { frontOf } from "./globe/drifts.ts";
import { createDuskAir } from "./globe/red-air.ts";
import { createIceAir } from "./globe/ice-air.ts";
import { createPearlAir } from "./globe/green-air.ts";
import { createNightAir } from "./globe/orange-air.ts";
import { createRoofs, type Roofs } from "./globe/orange-roofs.ts";
import { createArena, type Arena } from "./globe/honey-arena.ts";
import { createOpenAir } from "./globe/sea-air.ts";
import { createSeaArena, MOON_AT } from "./globe/sea-arena.ts";
import { createPotArena } from "./globe/farm-arena.ts";
import { createPot, freePot, loadPot } from "./cast/pot.ts";
import { createGlove, freeGlove, loadGlove, type GloveActor } from "./cast/glove.ts";
import { freeFriends, loadFriends } from "./cast/friends.ts";
import { createTreeArena } from "./globe/tree-arena.ts";
import { createLight, freeLight, loadLight, type LightActor } from "./cast/light.ts";
import { createLightArena } from "./globe/race-arena.ts";
import { farTrack } from "./globe/race-far.ts";
import { createRaceFloats, type RaceFloats } from "./race-floats.ts";
import { createTreeFloats, type TreeFloats } from "./tree-floats.ts";
import { STRIKE } from "../sim/bosses/glove.ts";
import { ARENA_SUN, createWoodArena } from "./globe/autumn-arena.ts";
import { createOpenFall } from "./globe/autumn-open.ts";
import { createBoot, freeBoot, loadBoot, type BootActor } from "./cast/boot.ts";
import { farWood } from "./globe/autumn-land.ts";
import { farGarden, glassAt } from "./globe/farm-land.ts";
import { farTower } from "./globe/sea-land.ts";
import type { SeaSet } from "./globe/sea-real.ts";
import { createUmbrella, freeUmbrella, loadUmbrella, type UmbrellaActor } from "./cast/umbrella.ts";
import { createAmberAir } from "./globe/honey-air.ts";
import { farCombs } from "./globe/honey-hill.ts";
import { createGlobe, type Globe } from "./globe/index.ts";
import { carFires, pipeAt } from "./globe/race-cars.ts";
import { giantSide } from "./giants.ts";
import { createJourney } from "./journey.ts";
import { dropKit, has, loadFx, loadKit, pourKit, restKit, kitState, stirKit, thing, wakeKit, type Fx } from "./kit.ts";
import { createMark } from "./mark.ts";
import { applyMood, type Mood } from "./moods.ts";
import { createPad } from "./pad.ts";
import { createLamps, type Lamps } from "./bounce.ts";
import { createPick } from "./pick.ts";
import { createPicture } from "./picture.ts";
import { createHero } from "./rocket.ts";
import { createSeaFloats, type SeaFloats } from "./sea-floats.ts";
import { createAutumnFloats, type AutumnFloats } from "./autumn-floats.ts";
import { createFarmFloats, type FarmFloats } from "./farm-floats.ts";
import { createLights, type Lights } from "./lights.ts";
import { look, setEnv, setShadeDetail } from "./shade.ts";
import { createTeeth, freeTeeth, loadTeeth, type TeethActor } from "./cast/teeth.ts";
import { lidOf } from "../sim/lids.ts";
import { millTop } from "../sim/wind.ts";
import { createClock, freeClock, loadClock } from "./cast/clock.ts";
import { createHose, freeHose, loadHose, type HoseActor } from "./cast/hose.ts";
import { createUnicorn, freeUnicorn, loadUnicorn } from "./cast/unicorn.ts";
import { createWheels, type Wheels } from "./wheels.ts";
import { createCrack, createRing, createWhoosh } from "./signs.ts";
import { createSpace } from "./space.ts";
import { createVeil } from "./veil.ts";
import { LOCAL, styleOf } from "./styles.ts";

const smooth = (x: number) => { const k = Math.min(1, Math.max(0, x)); return k * k * (3 - 2 * k); };
/** Phases in which the player aims. In all others there is no ring on the ground. */
const AIMS = new Set(["climb", "planet", "inside", "boss"]);
/** The side of the red planet that is seen from far: the head of the animal and the village. */
const FACE: V3 = [0.30, -0.22, 0.93];
const UP: V3 = [0, 1, 0], PAD_FLOOR: V3 = [0, -1.2, 0], engineAt: V3 = [0, 0, 0], engineBack: V3 = [0, -1, 0], sick: V3 = [0, 0, 0], at1: V3 = [0, 0, 0];
const tuple = (v: Vector3, out: V3): V3 => { out[0] = v.x; out[1] = v.y; out[2] = v.z; return out; };
/** The rules may give a place on the ground instead of a direction. */
const unit = (p: V3): V3 => { const l = Math.hypot(...p) || 1; return [p[0] / l, p[1] / l, p[2] / l]; };
const PLACES: Partial<Record<string, PlaceDef>> = { pink, ice, red, green, orange, honey, sea, autumn, farm, race, tree };
export type StageScene = SceneApi & { frame: { camera: ReturnType<typeof createEye>["camera"]; scene: Scene }; missing: string[]; /** False in tests that play faster than time: a cut does not wait for its pictures. */ patient: boolean; lights: Lights; skyTurn: Record<SpaceName, V3>; enter(space: SpaceName): void; /** Reflections of all spaces, for the size check. */ pictures(): Texture[] };

export function createScene(canvas: HTMLCanvasElement, options: { tier: Tier }): StageScene {
  let tier = options.tier, calm = false, time = 0, place: PlaceDef = pink, style = styleOf(pink), space: SpaceName = "climb", live = false;
  setShadeDetail(tier === "low");
  const picture = createPicture(canvas, tier), { renderer } = picture, scene = new Scene(), eye = createEye(), finger = createPick();
  const sky = createSpace(tier), hero = createHero(), floaters = createFloaters(), mark = createMark(), ring = createRing(), crack = createCrack(), whoosh = createWhoosh(), veil = createVeil(), worlds: Record<SpaceName, Group> = { climb: new Group(), globe: new Group(), inside: new Group(), boss: new Group() };
  scene.add(sky.group, hero.group, floaters.group, mark.mesh, ring.mesh, crack.mesh, whoosh.mesh, veil.mesh, ...Object.values(worlds));
  let globe: Globe | null = null, fx: Fx | null = null, cave: Cave | null = null, far: Far | null = null, drifts: Partial<Record<SpaceName, Drift>> = {}, pad: ReturnType<typeof createPad> | null = null, egg: (LettersActor & { /** May be drawn larger when it is far away. */ grows: boolean }) | null = null;
  let night: ReturnType<typeof createIceAir> | null = null, beams: Lamps | null = null, mists: SeaFloats | null = null, gusts: AutumnFloats | null = null, sprouts: FarmFloats | null = null, racing: RaceFloats | null = null, glasses: TreeFloats | null = null;
  const envs = {} as Record<SpaceName, WebGLRenderTarget>;
  let parasol: UmbrellaActor | null = null,
    boot: BootActor | null = null,
    glove: GloveActor | null = null,
    traffic: LightActor | null = null,
    hose: HoseActor | null = null,
    teeth: TeethActor | null = null,
    city: Roofs | null = null,
    arena: Arena | null = null,
    farSleeper: Sleeper | null = null,
    farIsles: SeaSet | null = null,
    wheels: Wheels | null = null,
    leftOf = 9,
    wet = 0,
    /** 0 to 1: how much of the thing on the tongue of the umbrella shows. */ tongue = 0;
  /** Where the smoke of the sleeping animal comes out. */
  let pipe: V3 | null = null, nose: V3[] | null = null, gap: V3[] | null = null;
  let struck = 0, breathed = 0, gush = 0, blade = 0, boil = 0, sizzle = 0, mood: Mood = style.moods.climb, dark = 0, flakes = 0, seeds = 0, cheer = 1, hiss = 0, call = 0, shown = false;
  const v = new Vector3(),
    fire = new Color("#ff7a26"),
    engineGlow = new Color("#ffb060"),
    windowGlow = new Color("#ffb45a"),
    hotFire = new Color("#ff5a18"),
    redGlow = new Color("#ff4020"),
    lights = createLights(),
    pause = () => new Promise<void>((r) => { const c = new MessageChannel(); c.port1.onmessage = () => r(); c.port2.postMessage(0); });

  let now1: LevelState | null = null, /** Chimneys: a fire there stands, it does not fly. At this height it has no burnt and no wet ground (fx/fires.ts). */ roofs: V3[] = [];
  const /** Race planet: the fires as they are drawn, on their cars. */ ridden = (s: LevelState): LevelState => (style.race && space === "globe" && (s.cars || s.tanker) ? { ...s, fires: carFires(place, s) } : s),
    threat = (i: number) => (space === "globe" && now1 && i < now1.fires.length ? threatAt(now1, place, i) : 0),
    /** Over the sea, and beside the deck of the ferry: a fire there stands, but nothing leaves a mark. The boat would sail away under it. */ afloat = (p: V3) => !!style.sea && (space === "globe" ? groundHeight(place, unit(p)) < LAKE_LEVEL + 0.05 : space === "inside" && !!place.inside.deck && Math.hypot(p[0] / place.inside.deck.half[0], (p[2] - caveZ(place)) / place.inside.deck.half[1]) > 1),
    high = (p: V3) => (afloat(p) || (style.race && space === "globe") || (space === "inside" && !!place.inside.mill) ? CHIMNEY : space === "globe" ? (roofs.some((r) => Math.hypot(p[0] - r[0], p[1] - r[1], p[2] - r[2]) < (place.wind ? 1 : 0.25)) ? CHIMNEY : above(place, p)) : space === "climb" ? 99 : 0);

  /** In fog a fire is small, and one cannot aim at it. */
  const seaFire = (f: Fire): Fire => (f.fog ? { ...f, size: f.size * (1 - 0.72 * f.fog) } : f);
  /** A fire that has dived shows no flame. Before that it draws its flames in, and trembles. */
  const farmFire = (f: Fire): Fire => { const u = f.under ?? 0, b = f.breath ?? 0; return u > 0.5 ? { ...f, size: 0, wet: 0 } : u > 0 || b > 0 ? { ...f, size: f.size * (1 - 2 * u) * (1 - b * (0.42 + 0.10 * Math.sin(time * 34))) } : f; };
  /** The cap of the windmill burns when the three fires below are out. The rules have only its smoke, so this fire is a picture. Before that the smoke is 0.35. */
  const capFire: Fire = { /** Never below 0: the effects make the seed of the flames from it. */ id: 9999, pos: [0, 0, 0], normal: [0, 1, 0], size: 0, wet: 0, miss: 0 },
    withCap = (s: LevelState): Fire[] => { const o = s.opening; if (!o || s.party > 0 || o.smoke < 0.42) return s.fires; const u = unit(o.pos); capFire.pos = [o.pos[0] - u[0] * 0.5, o.pos[1] - u[1] * 0.5, o.pos[2] - u[2] * 0.5]; capFire.normal = u; capFire.size = 3.4 * smooth((o.smoke - 0.4) / 0.5); return [...s.fires, capFire]; };
  const enter = (next: SpaceName) => {
    space = next; for (const [name, g] of Object.entries(worlds)) g.visible = name === next;
    sky.group.visible = true; fx?.setBlue(!!style.dry && next === "inside"); fx?.setDry(!!style.tree && next === "inside"); sky.turn(...style.turn[next]); setEnv(envs[next]?.texture ?? null);
    look.uGlobe.value = next === "globe" ? 1 : 0; look.uMist.value.w = look.uBeam.value.w = 0; /* the sea planet switches its fog on again by itself */ mood = style.moods[next]; hero.edge(style.apart?.edge ?? "#000000", next === "boss" ? style.apart?.edgePower ?? 0 : 0, next === "boss" ? style.apart?.line ?? null : null);
    if (far) { far.group.visible = next === "climb" || (next === "boss" && !style.sea && !style.fall && !style.farm && !style.tree && !style.race); }
  };

  /**
   * One of the two packs of this planet, inside or outside, is on the graphics card. The other one waits as a file, because a small device cannot hold both.
   * The change: the next pack is unpacked long before the cut. In the last second of the film the old models give away their reliefs, and the new colours go into that memory, one strip in each frame.
   * The cut waits until they are all there: the last moment of the film stays, and its flames and smoke go on. After the cut the old colours go, and the new reliefs come. So nobody sees a gray model, and no frame is long.
   */
  const upload = (t: Texture) => renderer.initTexture(t), packs = (inner: boolean) => { const r = style.room!; return { next: inner ? r.inside : r.outside, old: inner ? r.outside : r.inside }; };
  let lack = false, /** The reliefs of this space are on their way. */ bare = false, holding = false, /** The last moment of the film before a cut that has to wait. */ kept: LevelState | null = null;
  /** False: the cut may come at once. */
  const waitFor = (inner: boolean): boolean => { const p = packs(inner), state = kitState(p.next); if (state === "there") return false; if (state === "away") { void stirKit(p.next); return true; } return restKit(p.old, true) || !pourKit(p.next, false, renderer, false); };
  /** `patient` false: a test plays faster than time, so nothing can be unpacked beside it, and the models are gray until then. */
  const trade = (inner: boolean) => { if (!style.room) return; const p = packs(inner); restKit(p.old); if (api.patient) { pourKit(p.next, false, renderer, true); bare = true; } else lack = !wakeKit(p.next, upload); };

  /** Draws a space once with everything in it, so that no program, picture or buffer is made while playing. */
  const warm = (name: SpaceName) => {
    enter(name); applyMood(mood, mood, 0, sky.uniforms, null); const hidden: Object3D[] = [], culled: Object3D[] = [];
    scene.traverse((o) => { if (!o.visible && !Object.values(worlds).includes(o as Group)) { hidden.push(o); o.visible = true; } if (o.frustumCulled) { culled.push(o); o.frustumCulled = false; } });
    picture.draw(scene, eye.camera);
    renderer.setRenderTarget(null); renderer.clear(); // nobody sees these pictures, also when the pause page lets the level shine through
    for (const o of hidden) o.visible = false; for (const o of culled) o.frustumCulled = true;
  };

  /** Fires and lamps for the shared light. */
  const light = (s: LevelState, dt: number) => {
    lights.begin(eye.camera);
    s.fires.forEach((f, i) => {
      if (f.size <= 0.02 || (f.under ?? 0) > 0.5) return;
      const flicker = 0.88 + 0.12 * Math.sin(time * 11 + f.id * 3) * Math.sin(time * 7.3 + f.id), h = f.size * 0.42, pant = 1 + 0.9 * (f.breath ?? 0) * (0.6 + 0.4 * Math.sin(time * 13)), spark = threat(i) > 0;
      lights.want(f.id, f.pos[0] + f.normal[0] * h, f.pos[1] + f.normal[1] * h, f.pos[2] + f.normal[2] * h, f.size * (space === "inside" ? (style.honey ? 2.3 : style.sea ? 2.0 : style.fall || style.farm ? 2.6 : style.tree ? 3.4 : 6.5) : spark ? 1.6 : f.roof !== undefined ? 5.2 * (0.8 + 0.4 * Math.sin(time * 9.1 + f.id * 5) * Math.sin(time * 5.7)) : 2.6) * flicker * pant, f.roof !== undefined ? hotFire : fire);
    });
    lights.want(-2, hero.engine.x + hero.back.x * 0.5, hero.engine.y + hero.back.y * 0.5, hero.engine.z + hero.back.z * 0.5, 0.9, engineGlow, true);
    // Where a ribbon burns on.
    if (space === "globe") for (let i = 0; i < globe!.ribbons; i++) if (globe!.front(s, i, at1)) { const k = 1 + 0.6 / GLOBE_R; lights.want(-60 - i, at1[0] * k, at1[1] * k, at1[2] * k, 2.6 * (0.8 + 0.2 * Math.sin(time * 17 + i)), fire); }
    // The way in to the hidden fire always glows when it can be seen.
    if (space === "globe" && s.opening && (nose ? s.opening.open : s.opening.smoke) > 0.05) {
      const g = globe!.glow; v.copy(g).normalize(); const c = eye.camera.position, near = v.dot(c) > GLOBE_R - 1; v.copy(g).project(eye.camera);
      lights.want(-3, g.x, g.y, g.z, 3.2 * (nose ? s.opening.open : s.opening.smoke) * (0.9 + 0.1 * Math.sin(time * 5)), fire, near && v.z < 1 && Math.abs(v.x) < 1.25 && Math.abs(v.y) < 1.25);
    }
    // The city: open windows, the burnt curtain, and the street lamps near the eye.
    if (space === "globe" && globe!.lamps) { globe!.lamps((key, at, power, hot) => lights.want(key, at.x, at.y, at.z, power, hot ? redGlow : windowGlow, hot)); globe!.poles.forEach((p, i) => lights.want(-300 - i, p.x, p.y, p.z, 1.3 * Math.min(1, Math.max(0, (24 - p.distanceTo(eye.camera.position)) / 6)), windowGlow)); }
    if (space === "inside") cave!.lamps(eye.camera.position, eye.camera.getWorldDirection(v)).forEach((l) => lights.want(-100 - Math.round(l.at.x * 7 + l.at.z * 131), l.at.x, l.at.y, l.at.z, l.power * Math.min(1, Math.max(0, (24 - l.at.distanceTo(eye.camera.position)) / 8)), l.color));
    if (space === "globe" && s.party > 0) place.houses.forEach((h, i) => {
      // Warm windows of the houses that the party has reached.
      const from = unit(s.partyFrom), far = Math.acos(Math.min(1, h.dir[0] * from[0] + h.dir[1] * from[1] + h.dir[2] * from[2])) / Math.PI;
      // On snow the light falls out of the door.
      if (style.cold) { const f = frontOf(h.dir, h.turn), r = GLOBE_R + 0.9; lights.want(-10 - i, h.dir[0] * r + f[0] * 2, h.dir[1] * r + f[1] * 2, h.dir[2] * r + f[2] * 2, 2 * Math.min(1, Math.max(0, (s.party * 1.1 - far) / 0.07)), windowGlow); return; }
      lights.want(-10 - i, h.dir[0] * (GLOBE_R + 2), h.dir[1] * (GLOBE_R + 2), h.dir[2] * (GLOBE_R + 2), 2.4 * Math.min(1, Math.max(0, (s.party * 1.1 - far) / 0.07)), windowGlow);
    });
    // The lamp of the traffic light that is on shines on the road, on the rocket and on everybody.
    if (space === "boss" && traffic && s.boss) { const g = traffic.glow; lights.want(-400, g.at.x, g.at.y, g.at.z + 2.5, 2.6 * g.power, g.color, true); }
    // The strings of lamps over the square light the faces of the children.
    if (space === "globe" && globe!.square && s.party > 0) [[-2.6, 7.8], [1.4, 7.8]].forEach(([x, z], i) => { const p = globe!.square!.at(x, z), r = GLOBE_R + 2.3; lights.want(-30 - i, p[0] * r, p[1] * r, p[2] * r, 2.1 * smooth(s.party * 2 - 0.5), windowGlow, s.phase === "gift" || s.phase === "won"); });
    lights.end(dt);
  };

  /** Into the present the rocket flies an arc over the round gate, and falls in with its nose down. Only the picture: the player does not steer here. */
  let plunge: Vector3 | null = null; const a1 = new Vector3(), b1 = new Vector3(), c1 = new Vector3(), d1 = new Vector3(), e1 = new Vector3();
  const dive = (s: LevelState): LevelState => {
    const o = s.opening!; plunge ??= new Vector3(...s.rocket.pos); v.set(...o.pos).normalize(); a1.set(...o.pos).addScaledVector(v, 5.4); b1.copy(plunge).lerp(a1, 0.5).addScaledVector(v, 2.6);
    const at = (t: number, out: Vector3) => { const k = smooth(t / 0.95); if (t <= 0.95) return out.copy(plunge!).multiplyScalar((1 - k) ** 2).addScaledVector(b1, 2 * k * (1 - k)).addScaledVector(a1, k * k); const f = Math.min(1, (t - 0.95) / 0.8); return out.copy(a1).addScaledVector(v, -8.4 * f * f); };
    const turn = smooth((s.t - 0.35) / 0.65), pos = at(s.t, c1).toArray() as V3; d1.copy(at(Math.min(0.9, s.t + 0.05), d1)).sub(at(Math.min(0.85, s.t), e1)); if (d1.lengthSq() < 1e-5) d1.set(...s.rocket.nose); d1.normalize().lerp(e1.copy(v).negate(), turn).normalize();
    // The belly of the rocket looks to the eye, which stands on the side of `normal`.
    e1.set(...o.normal).negate().addScaledVector(v, 1 - turn); e1.addScaledVector(d1, -e1.dot(d1)).normalize();
    return { ...s, rocket: { ...s.rocket, pos, nose: d1.toArray() as V3, up: e1.toArray() as V3, bank: 0 } };
  };

  /** Between the glass doors: it lines up before them, goes in, and gets small in the depth of the hall. */
  const stroll = (s: LevelState): LevelState => {
    const f = glassAt(place), t = s.t; plunge ??= new Vector3(...s.rocket.pos); a1.set(0, 1.9, 7.4).applyMatrix4(f); b1.set(0, 1.25, 3.95).applyMatrix4(f); d1.setFromMatrixColumn(f, 2).normalize().negate(); e1.setFromMatrixColumn(f, 1).normalize();
    const near = smooth(t / 0.65), deep = smooth((t - 0.6) / 0.7), far = smooth((t - 1.0) / 0.8); c1.copy(plunge).lerp(a1, near).lerp(b1, deep); small = 1 - 0.76 * Math.max(0.35 * deep, far); v.set(...s.rocket.nose).lerp(d1, near).normalize(); e1.addScaledVector(v, -e1.dot(v)).normalize();
    return { ...s, rocket: { ...s.rocket, pos: tuple(c1, [0, 0, 0]), nose: tuple(v, [0, 0, 0]), up: tuple(e1, [0, 0, 0]), bank: 0 } };
  };

  /** Through the window of the doll's house: the rocket swings back, gets small like a toy, and darts in between the curtains. */
  let small = 1;
  const slip = (s: LevelState): LevelState => {
    const w = windowOf(place, s.search!.house); plunge ??= new Vector3(...s.rocket.pos); a1.set(...w.pos); b1.set(...w.out); c1.copy(a1).normalize();
    const back = smooth(s.t / 0.55), dart = Math.min(1, Math.max(0, (s.t - 0.6) / 0.75)), k = dart * dart; d1.copy(a1).addScaledVector(b1, 3.9).addScaledVector(c1, 0.25); e1.copy(plunge).lerp(d1, back); d1.copy(a1).addScaledVector(b1, -1.6).addScaledVector(c1, 0.1); e1.lerp(d1, k); small = 1 - 0.72 * smooth((s.t - 0.35) / 0.7);
    d1.set(...s.rocket.nose).lerp(b1.negate(), smooth(s.t / 0.4)).normalize(); c1.addScaledVector(d1, -c1.dot(d1)).normalize();
    return { ...s, rocket: { ...s.rocket, pos: e1.toArray() as V3, nose: d1.toArray() as V3, up: c1.toArray() as V3, bank: Math.sin(Math.min(1, s.t / 0.6) * 6.283) * 0.35 } };
  };

  /** Through the lid of wax: back in front of it, then straight into the light. */
  const melt = (s: LevelState): LevelState => {
    const o = s.opening!; plunge ??= new Vector3(...s.rocket.pos); a1.set(...o.pos); b1.set(...o.normal).normalize(); c1.copy(a1).normalize(); const back = smooth(s.t / 0.7), dart = Math.min(1, Math.max(0, (s.t - 0.65) / 1.05)), k = dart * dart;
    d1.copy(a1).addScaledVector(b1, 5); e1.copy(plunge).lerp(d1, back).addScaledVector(c1, Math.sin(back * Math.PI) * 0.8); d1.copy(a1).addScaledVector(b1, -2.8); e1.lerp(d1, k); small = 1 - 0.35 * smooth((s.t - 0.5) / 0.9);
    d1.set(...s.rocket.nose).lerp(b1.negate(), smooth(s.t / 0.5)).normalize(); c1.addScaledVector(d1, -c1.dot(d1)).normalize();
    return { ...s, rocket: { ...s.rocket, pos: e1.toArray() as V3, nose: d1.toArray() as V3, up: c1.toArray() as V3, bank: Math.sin(Math.min(1, s.t / 0.7) * 6.283) * 0.3 } };
  };

  /** The ring on what the player tapped: `state.goal` of the rules. */
  const target = (s: LevelState, dt: number) => {
    const goal = s.goal; let n: V3 | null = null, r = 1.5;
    if (goal && space === "globe") {
      if (goal.kind === "house" && goal.id !== undefined && place.homes) { n = windowOf(place, goal.id).out; r = 1.5; ring.update(windowOf(place, goal.id).pos, n, r, eye.camera, dt); return; }
      const fire = s.fires.find((f) => Math.hypot(f.pos[0] - goal.pos[0], f.pos[1] - goal.pos[1], f.pos[2] - goal.pos[2]) < 1.5);
      if (above(place, goal.pos) < 1.6) { n = fire?.normal ?? (goal.kind === "cave" || goal.kind === "melt" ? s.opening?.normal : null) ?? unit(goal.pos); r = goal.kind === "cave" ? 4 : goal.kind === "melt" ? 3 : fire ? 1.6 + fire.size * 0.5 : goal.kind === "lake" ? 2.6 : goal.kind === "spot" ? 1.1 : 1.5; }
      if (goal.kind === "lid" && goal.id !== undefined && place.comb) { const l = lidOf(place, goal.id); ring.update([l.pos[0] + l.out[0] * 0.5, l.pos[1] + l.out[1] * 0.5, l.pos[2] + l.out[2] * 0.5], l.out, 1.25, eye.camera, dt); return; }
    } else if (goal && space === "inside") { n = UP; r = 2.6; }
    ring.update(goal?.pos ?? null, n, r, eye.camera, dt);
  };

  /** Bones and copies keep small pictures and lists on the graphics card. They go before a new level is built, and come back by themselves for what stays. */
  const freeCopies = () => scene.traverse((o) => { (o as SkinnedMesh).skeleton?.dispose(); if ((o as InstancedMesh).isInstancedMesh) (o as InstancedMesh).dispose(); });

  /**
   * The system can take the graphics memory away, for example when a small tablet changes the app. All pictures on the card are gone then: ground, sky, light and models.
   * After `webglcontextrestored`, `prepare` with the same place paints and sends all of them again. It may be called at any time: it waits until the memory is back.
   */
  let losses = 0, lost = false, asked = 0, queue: Promise<unknown> = Promise.resolve(), /** The room that was on the screen at the loss. */ stood: { place: PlaceDef; space: SpaceName } | null = null;
  const waiters: (() => void)[] = [], gl = renderer.getContext();
  // The renderer listens too, and it was first. So when these run, it is ready again.
  const onLost = (e: Event) => { e.preventDefault(); losses++; lost = true; if (live) stood = { place, space }; };
  const onBack = () => { lost = false; for (const f of waiters.splice(0)) f(); };
  canvas.addEventListener("webglcontextlost", onLost); canvas.addEventListener("webglcontextrestored", onBack);
  const memoryBack = (): Promise<void> => (lost || gl.isContextLost() ? new Promise((r) => { waiters.push(r); }) : Promise.resolve());

  /** Another planet: what only the old one needs goes first, so that a small device never holds both. */
  const clearOld = (next: PlaceDef) => {
    globe?.dispose(); globe = null; worlds.globe.clear();
    cave?.dispose(); cave = null; worlds.inside.clear();
    floaters.empty();
    egg?.dispose(); egg = hose = teeth = parasol = boot = glove = null;
    city?.dispose(); city = null; arena?.dispose(); arena = null; wheels?.dispose(); wheels = null; traffic = null;
    worlds.boss.clear(); worlds.climb.clear();
    const wanted = styleOf(next).models;
    dropKit(LOCAL.filter((pack) => !pack.some((n) => wanted.includes(n))).flat());
    if (next.boss !== "egg") freeEgg();
    if (next.boss !== "letters") freeLetters();
    if (next.boss !== "unicorn") freeUnicorn();
    if (next.boss !== "hose") freeHose();
    if (next.boss !== "teeth") freeTeeth();
    if (next.boss !== "clock") freeClock();
    if (next.boss !== "umbrella") freeUmbrella();
    if (next.boss !== "boot") freeBoot();
    if (next.boss !== "pot") freePot();
    if (next.boss !== "light") freeLight();
    if (next.boss !== "glove") { freeGlove(); freeFriends(); }
  };

  /** The sky behind the fight, or nothing. */
  const airOf = (): ReturnType<typeof createIceAir> | null => {
    const ball = () => new Vector4(...style.horizon.middle, style.horizon.scale * GLOBE_R), low = tier === "low";
    if (style.cold) return createIceAir(ball(), 0.13, low ? 0.7 : 1);
    if (style.dry) return createDuskAir(ball(), low ? 0.75 : 1);
    if (style.wet) return createPearlAir(ball());
    if (style.town) return createNightAir(ball());
    if (style.honey) return createAmberAir(ball());
    if (style.sea) return createOpenAir(MOON_AT, true);
    if (style.fall) return createOpenFall(ARENA_SUN, 0.03, low);
    return null;
  };

  /** What stands and flies beside the way up. */
  const buildClimb = (setup: LevelSetup) => {
    worlds.climb.clear(); worlds.boss.clear();
    drifts.climb?.dispose?.();
    drifts = { climb: createJourney(tier, tune(setup).climbTime * CLIMB_SPEED, style.cold, place.id, setup.losses) };
    if (!(style.sea || style.town || style.fall || style.farm || style.tree || style.race)) drifts.boss = createArenaDrift(tier, style.cold, style.honey);
    night?.geometry.dispose(); night?.material.dispose(); night = airOf(); if (night) worlds.boss.add(night);
    beams?.dispose(); beams = style.wet ? createLamps() : null; if (beams) worlds.climb.add(beams.group);
    mists?.dispose(); mists = style.sea ? createSeaFloats(tier) : null; if (mists) worlds.climb.add(mists.group);
    gusts?.dispose(); gusts = style.fall ? createAutumnFloats(tier) : null; if (gusts) worlds.climb.add(gusts.group);
    sprouts?.dispose(); sprouts = style.farm ? createFarmFloats() : null; if (sprouts) worlds.climb.add(sprouts.group);
    racing?.dispose(); racing = style.race ? createRaceFloats() : null; if (racing) worlds.climb.add(racing.group);
    glasses?.dispose(); glasses = style.tree ? createTreeFloats(tier) : null; if (glasses) worlds.climb.add(glasses.group);
    pad ??= createPad(); worlds.climb.add(drifts.climb!.group, pad.group); if (drifts.boss) worlds.boss.add(drifts.boss.group);
  };

  /** The boss and the place where it fights. */
  const buildBoss = async () => {
    const stage = (make: () => Arena) => { arena?.dispose(); arena = make(); worlds.boss.add(arena.group); };
    egg?.dispose(); egg = null;
    switch (place.boss) {
      case "letters": await loadLetters(tier); egg = { ...createLetters(), grows: false }; break;
      case "egg": await loadEgg(tier); egg = { ...createEgg(), grows: true }; break;
      case "unicorn": await loadUnicorn(tier); egg = { ...createUnicorn(), grows: false }; wheels?.dispose(); wheels = createWheels(); worlds.boss.add(wheels.mesh); break;
      case "hose": await loadHose(tier); hose = createHose(); egg = { ...hose, grows: false }; break;
      case "teeth":
        await loadTeeth(tier); teeth = createTeeth(); egg = { ...teeth, grows: false }; if (has("land0")) teeth.hold(thing("land0"));
        city?.dispose(); city = createRoofs(tier); worlds.boss.add(city.group); break;
      case "clock": await loadClock(tier); egg = { ...createClock(), grows: false }; stage(() => createArena(tier)); break;
      case "umbrella": await loadUmbrella(tier); parasol = createUmbrella(); egg = { ...parasol, grows: false }; stage(() => createSeaArena(tier, parasol!)); break;
      case "boot":
        await loadBoot(tier); boot = createBoot(); if (has("star")) boot.held.add(thing("star")); // the same metal star that the child throws
        egg = { ...boot, grows: false }; stage(() => createWoodArena(tier)); break;
      case "pot": { await loadPot(tier); const pot = createPot(); egg = { ...pot, grows: false }; stage(() => createPotArena(tier, pot)); break; }
      case "glove": await loadGlove(tier); glove = createGlove(); egg = { ...glove, grows: false }; stage(() => createTreeArena(tier, glove!)); break;
      case "light": await loadLight(tier); traffic = createLight(); egg = { ...traffic, grows: false }; stage(() => createLightArena(tier, traffic!)); break;
    }
    if (egg) { egg.setCalm(calm); worlds.boss.add(egg.root); }
  };

  const caveMaker = () => (style.cold ? createIceCave : style.dry ? createBelly : style.wet ? createWorkshop : style.town ? createAttic : style.honey ? createDome : style.sea ? createDeck : style.fall ? createGallery : style.farm ? createGlasshall : style.tree ? createBall : createCave);

  /** Builds the whole level behind the loading screen. */
  const build = async (setup: LevelSetup, progress: (part: number) => void) => {
    live = false; const next = PLACES[setup.place] ?? pink, spaces = Object.keys(worlds) as SpaceName[];
    freeCopies();
    if (next !== place) clearOld(next);
    place = next; style = styleOf(place); look.uEarth.value = style.farm ? 1 : 0; lights.lamps = true;
    nose = place.sleeper ? SLEEPER_AT.nostrils.map(([x, y, z]) => tuple(sleeperPoint(place.sleeper!, x, y, z), [0, 0, 0])) : null;
    pipe = place.track ? pipeAt(place) : null;
    gap = place.opening.kind === "present" ? giftSmoke(place) : null;
    roofs = place.homes ? place.houses.map((_, i) => chimneyOf(place, i)) : place.wind ? [millTop(place)] : [];

    api.missing = await loadKit([`rocket${setup.rocket}`, ...style.models], tier);
    lack = bare = holding = false; kept = null;
    if (style.room) {
      restKit(style.room.inside); await stirKit(style.room.outside); wakeKit(style.room.outside, upload);
      // The level may go on inside after a loss. Then its pictures wait unpacked, and the first picture comes at once.
      if (stood?.place === place && stood.space === "inside") await stirKit(style.room.inside);
    }
    progress(0.35);

    hero.use(setup.rocket, !!place.honey); veil.set(style.apart?.shade ?? "#000000", style.apart?.shadePower ?? 0); floaters.fill(style);
    sky.bake(renderer, style.sky); await pause();
    globe?.dispose(); worlds.globe.clear();
    if (place.friends) await loadFriends(tier);
    globe = await createGlobe(renderer, place, tier, { map: sky.sky.texture, turn: (sky.uniforms as unknown as { uTurn: { value: unknown } }).uTurn }, pause);
    worlds.globe.add(globe.group); progress(0.6);

    farSleeper?.dispose(); farSleeper = place.sleeper && has("sleeper") ? createSleeper(place.sleeper) : null;
    farIsles?.dispose(); farIsles = place.sea ? farTower(place) : style.fall ? farWood(place) : style.farm ? farGarden(place) : style.race ? farTrack(place) : null;
    far?.dispose(); if (far) scene.remove(far.group);
    const crown = farSleeper?.root ?? (place.comb ? farCombs(place) : farIsles?.group ?? null);
    far = createFar(globe.painted, globe.faces, place.fires.map((f) => f.dir), style.cold, crown, style.town, !!place.honey, !!place.sea, !!style.race); scene.add(far.group);

    cave?.dispose(); worlds.inside.clear();
    cave = await caveMaker()(renderer, place, tier, pause); worlds.inside.add(cave.group); progress(0.75);
    buildClimb(setup);
    await buildBoss(); progress(0.85);

    for (const name of spaces) {
      envs[name]?.dispose(); sky.turn(...style.turn[name]);
      envs[name] = sky.makeEnv(renderer, new Color(style.ground[name]), new Color(style.light[name])); await pause();
    }
    fx ??= await loadFx({ scene, camera: eye.camera, tier });
    fx?.setSmoke(style.soot ?? [0.040, 0.040, 0.050]); fx?.prewarm(renderer); progress(0.9);
    for (const name of spaces) { warm(name); await pause(); }
    enter("climb"); live = true; if (!lost) stood = null; progress(1);
  };

  const api: StageScene = {
    lights, frame: { camera: eye.camera, scene }, missing: [], patient: true, waits: () => holding, get skyTurn() { return style.turn; }, enter, pictures: () => Object.values(envs).map((e) => e.texture),
    prepare(setup: LevelSetup, progress = () => {}) {
      // One after the other: a second call may come while the first one still builds, for example after the graphics memory was lost.
      const mine = ++asked, job = queue.then(async () => {
        for (;;) {
          await memoryBack();
          const before = losses;
          await build(setup, progress);
          // Lost in the middle: some pictures were painted into nothing, so it builds again. A newer call does that by itself.
          if (losses === before || mine !== asked) return;
        }
      });
      queue = job.catch(() => {});
      return job;
    },
    render(prev, now, alpha, dt) {
      if (!live || lost) return;
      time += dt; look.uTime.value = time % 3600;
      let s = prev === now || prev.phase !== now.phase ? now : between(prev, now, alpha);
      let next = spaceOf(s.phase, space, !!place.track); holding = false;
      if (style.room && live) {
        // The pack of the next room is unpacked in a calm moment: when only one fire is left outside, and while the player looks around inside.
        const film = s.phase === "enter" || s.phase === "exit", near = s.phase === "planet" ? s.fires.reduce((n, f) => n + (f.size > 0.02 ? 1 : 0), 0) < 2 : s.phase === "inside" && s.t > 2;
        if (film || near) void stirKit(packs(space === "globe").next);
        const early = api.patient && film && (s.t <= (s.phase === "exit" && s.deck ? DECK_FILM : FILM) - 0.9 || waitFor(space === "globe"));
        const cut = next !== space && (next === "inside" || (space === "inside" && next === "boss"));
        if (api.patient && cut && waitFor(next === "inside")) { holding = true; if (!kept) return; s = kept; next = space; } else if (cut) kept = null;
        else if (early) kept = structuredClone(s);
      }
      if (teeth && s.boss?.act === "jam") {
        const c = teeth.mouth;
        s = { ...s, things: s.things.filter((t) => Math.hypot(t.pos[0] - c.x, t.pos[1] - c.y, t.pos[2] - c.z) > 2.4), shots: s.shots.filter((t) => t.kind !== "land" || Math.hypot(t.pos[0] - c.x, t.pos[1] - c.y, t.pos[2] - c.z) > 2.4) };
      } // the actor holds the stone in its mouth
      if (parasol && s.boss && (s.boss.v.what ?? 0) > 0 && (s.boss.act === "stuck" || s.boss.act === "tickled")) {
        const c = parasol.tip, off = (t: { pos: V3 }) => Math.hypot(t.pos[0] - c.x, t.pos[1] - c.y, t.pos[2] - c.z) > 2;
        s = { ...s, things: s.things.filter(off), shots: s.shots.filter(off) };
        if (tongue > 0.02) s.shots.push({ id: -77, kind: s.boss!.v.what < 1.5 ? "land" : "ornament", pos: [c.x, c.y, c.z], vel: [0, 0, 0], mine: false, held: tongue } as Shot);
      } // the tongue holds it: the same rock that flew
      if (boot && s.boss && (s.boss.v.what ?? 0) > 0 && (s.boss.act === "plug" || s.boss.act === "back")) { const c = boot.nostril, off = (t: { pos: V3 }) => Math.hypot(t.pos[0] - c.x, t.pos[1] - c.y, t.pos[2] - c.z) > 1.8; s = { ...s, things: s.things.filter(off), shots: s.shots.filter(off) }; } // it sits in the nose
      if (s.phase === "enter" && place.opening.kind === "present") s = dive(s);
      else if (s.phase === "enter" && place.opening.kind === "window" && s.search) s = slip(s);
      else if (s.phase === "enter" && place.opening.kind === "lid" && s.opening) s = melt(s);
      else if (s.phase === "enter" && place.opening.kind === "greenhouse") s = stroll(s);
      else {
        plunge = null;
        small = 1;
      }
      if (next !== space) { enter(next); eye.cut(); lights.cut(); fx?.clear(); trade(next === "inside"); } else if (lack) trade(next === "inside"); else if (bare) bare = !pourKit(packs(space === "inside").next, true, renderer, true);
      if (space === "climb") {
        // The light and the sky change with the way: home, ornaments, embers.
        const moods = style.moods, k = s.phase === "launch" ? 0 : s.climb, late = k > 0.5; picture.glow = applyMood(late ? moods.climb2 : moods.climb, late ? moods.climb3 : moods.climb2, smooth(late ? (k - 0.6) / 0.35 : (k - 0.12) / 0.33), sky.uniforms, null);
        const [x, y, z] = style.turn.climb; sky.turn(x + k * 0.25, y + k * 0.9, z - k * 0.35);
      } else picture.glow = applyMood(mood, s.party > 0 && space === "globe" ? style.moods.party : mood, s.party, sky.uniforms, space === "globe" ? style.moods.party : null);
      // Without its fire the cave is lit by the plants alone. The eye gets used to it.
      if (space === "inside") { dark += ((s.fires.some((f) => f.size > 0.05) ? 0 : 1) - dark) * (1 - Math.exp(-1.2 * dt)); look.uSky.value.multiplyScalar(1 + dark * (style.farm || style.tree ? 0.15 : 0.9)); }
      const from = unit(s.partyFrom); look.uParty.value.set(from[0], from[1], from[2], space === "globe" ? s.party : 0);
      hero.group.scale.setScalar(space === "boss" ? 1.35 : style.farm && s.phase === "exit" ? 1 + 0.55 * smooth(s.t - 0.9) : small); hero.pose(s, space !== "climb", time, calm); // in the arena the eye is far away
      // All fires outside are out: the way in calls, and the eye turns to it once.
      const calls = s.phase === "planet" && !!s.opening && (s.opening.smoke > 0.05 || !!s.opening.glow) && s.t > 1 && !s.fires.some((f) => f.size > 0.02);
      call += ((calls ? 1 : 0) - call) * (1 - Math.exp(-(calls ? 3.5 : 7) * dt)); if (s.show && s.opening && !shown && !calm) eye.show(s.opening.pos, s.opening.normal, place); shown = !!s.show;
      eye.place(s, place, dt, calm); now1 = s;
      light(ridden(s), dt);
      floaters.update(s, time, space, eye.camera); mark.update(s.jet, space === "globe", dt, AIMS.has(s.phase) && s.party <= 0 && s.boss?.act !== "out");
      target(s, dt); crack.update(eye.camera, dt); whoosh.update(eye.camera, dt); veil.update(hero.group.position, eye.camera, space === "boss" && hero.group.visible);
      const saved = s.party > 0 || s.phase === "won";
      if (space === "globe") globe!.update(s, eye.camera, dt, call, calm);
      else if (space === "inside") cave!.update(s);
      else if (space === "climb") {
        beams?.update(s.things, time, dt); mists?.update(s.things, eye.camera, time, dt); gusts?.update(s, time, dt); sprouts?.update(s.things, time, dt); racing?.update(s.things, eye.camera, time, dt); glasses?.update(s.things, eye.camera, s.rocket.pos[1], time, dt);
        // The goal stands beside the path, across from the giant of this climb, so that nothing on the path is lost in its fire. Near the end it moves over the path. At the end it fills a third of the view.
        pad!.update(s); farSleeper?.pose(Math.sin(time * 0.92), 0, 0, time);
        const p = s.rocket.pos, near = s.phase === "launch" ? 0 : s.climb, d = 78 + 210 * (1 - near) ** 1.35;
        far!.set({ middle: [p[0] * 0.8 - giantSide(place.id, s.setup.losses) * (0.04 + 0.24 * smooth((0.92 - near) / 0.5)) * d, p[1] + d * 0.985, p[2] * 0.6 - d * 0.2], scale: 1, flat: false, turn: time * 0.03, crown: saved ? 0 : 1, rim: 0.7, rimColor: "#ff9a5a", light: [-0.5, 0.35, 0.8], dim: 1, face: place.sleeper && FACE, eye: eye.camera.position });
        far!.update(eye.camera);
      } else {
        const h = style.horizon; far!.set({ middle: h.middle, scale: h.scale, flat: true, turn: h.still ? 0.62 + 0.05 * Math.sin(time * 0.05) : 0.6 + time * 0.006, crown: 0, rim: h.rim * (tier === "low" && style.cold ? 0.65 : 1), rimColor: h.color, light: h.light, dim: h.dim }); far!.update(eye.camera);
      }
      drifts[space]?.update(eye.camera, time);
      if (egg) { egg.root.visible = space === "boss" && !!s.boss; if (egg.root.visible) {
        egg.pose(s.boss!, dt, s.rocket.pos);
        // The umbrella has its own rock and glass ball. In the game the tongue holds the very thing that flew, so these two stay hidden.
        if (parasol) { tongue = 0; for (const n of ["land", "glass"]) { const o = egg.root.getObjectByName(n); if (o) { tongue = Math.max(tongue, o.scale.x / 1.3); o.scale.setScalar(0.0001); } } }
        // Far away it is drawn a little larger, so that its face can be read. Beside the rocket it has its true size.
        const b = s.boss!.pos, big = !egg.grows ? 0 : 0.18 * smooth((-b[2] - 3) / 8); if (egg.grows) egg.root.scale.setScalar(1 + big); if (egg.grows) egg.root.position.set(-b[0] * big, -b[1] * big, -b[2] * big);
      } }
      if (teeth && city && space === "boss") city.update(s, teeth, time, dt);
      if (arena && space === "boss") arena.update(s, time, dt);
      wheels?.update(s, space === "boss" ? dt : 0);
      if (fx) {
        // Water on a wheel of fire: it hisses and steams all the time.
        if (wheels && space === "boss") { let least = 9; for (const x of s.shots) if (x.kind === "rainbow" && !x.fake && x.left !== undefined && x.left < 1 && x.left < least) { least = x.left; if (x.left < leftOf && (wet -= dt) < 0) { wet = calm ? 0.2 : 0.09; fx.burst("steam", x.pos, [0, 0.8, 0.6], 0.55); } } leftOf = least; }
        fx.fires(style.sea && space === "globe" ? s.fires.map((f) => seaFire(f)) : style.fall && space === "globe" ? withCap(s) : style.farm ? s.fires.map(farmFire) : ridden(s).fires, threat, high);
        fx.wear(s.setup.wear);
        fx.jet(hero.jet(s.jet));
        fx.smoke(place.opening.kind === "window" ? null : style.race && s.opening ? { ...s.opening, pos: pipe!, normal: unit(pipe!) } : s.opening, style.farm || style.race ? -1 : call, gap ?? nose, !!gap);
        if (hero.smoke > 0.01) fx.ailing(tuple(v.copy(hero.group.position).addScaledVector(hero.back, 0.5), sick), hero.smoke);
        // Flame on ice, or on the frozen waterfall: steam.
        if (style.cold && s.jet.on && s.jet.kind === "fire" && s.jet.hit && (space === "globe" ? onIce(place, unit(s.jet.to)) : space === "inside") && (hiss -= dt) < 0) { hiss = calm ? 0.5 : 0.22; fx.burst("steam", s.jet.to, s.jet.hit, 0.55); }
        // The fire runs through the heap: smoke and sparks jump out of the hump.
        if (style.farm && space === "inside" && (sizzle -= dt) < 0) { sizzle = calm ? 0.3 : 0.15; const f = s.fires[0]; if (f && f.size > 0 && (f.under ?? 0) > 0.5) { const at: V3 = [f.pos[0], f.pos[1] + 0.2, f.pos[2] + 1.4]; fx.burst("sparks", at, UP, 0.4); fx.burst("poof", at, UP, 0.26); } }
        // The ferry breathes: a puff out of its chimney. Its fountain sprays and carries stars.
        if (style.sea && space === "inside") { const d = s.deck, h = holeOf(place), top: V3 = [h[0], h[1] + 2.1, h[2]], b = d?.breath ?? 0; if (b > 0.5 && breathed <= 0.5) { fx.burst("splash", top, UP, 1.3); fx.burst("steam", top, UP, 1.2); } breathed = b;
          if (s.phase === "exit" && (d?.wake ?? 0) > 0.95 && (gush -= dt) < 0) { gush = calm ? 0.3 : 0.15; const r = s.rocket.pos; fx.burst("splash", [r[0], r[1] - 1.6, r[2]], UP, 0.9); if (Math.random() < 0.3) fx.burst("stars", [r[0], r[1] - 1.8, r[2]], UP, 0.5); } }
        // The blow of the glove: snow flies up where it lands, and the ground shakes.
        const fist = glove && s.boss?.act === "hit" ? s.boss.t : 0;
        if (fist > 0 && fist >= STRIKE[s.boss!.v.sign] && struck < STRIKE[s.boss!.v.sign] && !s.boss!.v.stuck) {
          const b = s.boss!, x = b.pos[0] + (b.v.sign === 3 ? b.v.side * 4.2 : b.v.ax);
          eye.kick(0.5, 0.9);
          for (const dx of [-1.6, 0, 1.6]) fx.burst("snow", [x + dx, b.pos[1] + 0.4, b.pos[2] + 6 + Math.abs(dx) * 0.4], UP, 1.5);
          fx.burst("shock", [x, b.pos[1] + 0.3, b.pos[2] + 5.6], UP, 0.9);
        }
        struck = fist;
        // Its wool is heavy with water, and drips.
        if (glove && space === "boss" && (s.boss?.v.wet ?? 0) > 0.35 && (sizzle -= dt) < 0) { sizzle = calm ? 0.3 : 0.14; const g = glove.high; fx.burst("splash", [g.x + (Math.random() - 0.5) * 3, g.y - 1.5 + Math.random() * 3, g.z], UP, 0.4); }
        // The last party: each friend pops out of the snow.
        if (space === "globe") for (const x of globe!.fresh?.() ?? []) { fx.burst("snow", x.pos, x.up, 1.1); fx.burst("stars", [x.pos[0] + x.up[0] * 2, x.pos[1] + x.up[1] * 2, x.pos[2] + x.up[2] * 2], x.up, 1.3); }
        // Sparks jump off a burning ribbon.
        if ((style.wet || style.tree) && space === "globe" && (sizzle -= dt) < 0) { sizzle = calm ? 0.3 : 0.13; for (let i = 0; i < globe!.ribbons; i++) if (globe!.front(s, i, at1)) fx.burst("sparks", at1, unit(at1), 0.32); }
        // A geyser that is about to jump throws drops and steam.
        if (style.cold && space === "globe" && (boil -= dt) < 0) { boil = calm ? 0.34 : 0.17; s.geysers?.forEach((h, i) => { if (h < 0.02 || h > 0.21) return; const d = place.geysers![i].dir, k = GLOBE_R + 0.95; fx!.burst("splash", [d[0] * k, d[1] * k, d[2] * k], d, 0.3 + h * 1.2); }); }
        // One wet eye: the blade goes past beside the rocket, with a whoosh and torn ice.
        const cut = s.boss?.id === "letters" && s.boss.act === "slash" ? s.boss.t : 0;
        if (cut >= SLASH_HIT && blade < SLASH_HIT && (s.boss!.v.shutL ?? 0) + (s.boss!.v.shutR ?? 0) === 1) {
          const side = s.boss!.v.side < 0 ? -1 : 1, p = s.rocket.pos, at: V3 = [p[0] + side * 2.3, p[1] + 0.3, p[2] + 0.4]; whoosh.start(at, 3.4, side); eye.kick(0, 0.5);
          fx.burst("snow", at, [side, 0.4, 0.2], 0.8); fx.burst("splash", [at[0], at[1] - 1.4, at[2]], [side * 0.4, 1, 0], 0.9);
        }
        blade = cut;
        const start = s.phase === "launch", boost = Math.min(1, (s.boost ?? 0) * 2), power = start ? 0.12 + s.launchRing * 0.6 : 0.42 + s.rocket.speed / 26 + boost * 0.5;
        const [e, b] = [tuple(hero.engine, engineAt), tuple(hero.back, engineBack)]; fx.engine(e, b, power);
        if (space === "climb" && s.rocket.pos[1] < 7) fx.launchCloud(PAD_FLOOR, UP, (start ? s.launchRing * 0.7 : 1) * Math.max(0, 1 - s.rocket.pos[1] / 7));
        if (space === "climb" && !start) fx.streaks(s.rocket.nose, Math.min(1, Math.max(boost, (s.rocket.speed - 13) / 12)));
        if (space === "globe" && s.party > 0.05) {
          // While the planet celebrates: snow around the rocket (glowing seeds where it is warm), and now and then stars over a house.
          flakes -= dt; if (flakes < 0) {
            flakes = calm ? 1.6 : style.dry || style.wet || style.town || style.honey || style.farm || style.race ? 0.4 : 0.55;
            if (style.dry || style.wet || style.town || style.honey || style.farm || style.race) { // From roofs and children, one after the other.
              const from = [...place.houses, ...place.kids], near = (k: number) => { const d = from[k].dir, q = s.rocket.pos; return d[0] * q[0] + d[1] * q[1] + d[2] * q[2] > 0.6 * GLOBE_R; };
              for (let i = 0; i < from.length; i++) { const k = ++seeds % from.length; if (!near(k)) continue; const d = from[k].dir, r = GLOBE_R + (k < place.houses.length ? 3.4 : 1.4); fx.burst(style.race ? "confetti" : "seeds", [d[0] * r, d[1] * r, d[2] * r], d, 0.8); break; }
            } else { const a = time * 2.4, p = s.rocket.pos, u = unit(p); v.set(...(s.rocket.view ?? s.rocket.nose)); fx.burst("snow", [p[0] + u[0] * 3 + v.x * 5 + Math.sin(a) * 5, p[1] + u[1] * 3 + v.y * 5 + Math.sin(a * 1.7) * 5, p[2] + u[2] * 3 + v.z * 5 + Math.cos(a) * 5], u, 0.8); }
          }
          cheer -= dt;
          if (cheer < 0 && place.houses.length) {
            cheer = calm ? 5 : 1.7;
            const d = place.houses[Math.floor(time * 0.61) % place.houses.length].dir;
            if (s.party * Math.PI > Math.acos(Math.min(1, d[0] * look.uParty.value.x + d[1] * look.uParty.value.y + d[2] * look.uParty.value.z))) fx.burst("stars", [d[0] * (GLOBE_R + 5.5), d[1] * (GLOBE_R + 5.5), d[2] * (GLOBE_R + 5.5)], d, 1.1);
          }
        }
        fx.shots(s.shots.filter((x) => x.kind === "laser" || x.kind === "gunk")); fx.update(dt);
      }
      picture.draw(scene, eye.camera);
    },
    event(ev: Ev, state: LevelState) {
      const up = (p: V3): V3 => { return space === "globe" ? unit(p) : UP; }, front: V3 = [0, 0, 1], r = state.rocket;
      // Events of the green planet. A layer of the present gives way, a beam goes back, a ribbon is wet, the fire leaves a flame at a bow.
      if (style.sea) {
        // Events of the sea: the light lands, the fog opens over a fire, the whale opens its eyes and blows.
        const x = ev as { e: string; pos?: V3 }; if (x.pos) switch (x.e) {
          case "beam": if (space === "climb") { fx?.burst("stars", x.pos, UP, 1.2); eye.kick(0.3, 0); } break;
          case "fogGone": eye.kick(0.6, 0.1); fx?.burst("poof", x.pos, up(x.pos), 1.3); fx?.burst("stars", x.pos, up(x.pos), 0.9); break;
          case "whale": eye.kick(0.5, 0.3); break;
          case "fountain": eye.kick(1.2, 0.9); fx?.burst("splash", x.pos, UP, 2.2); fx?.burst("shock", x.pos, UP, 1); fx?.burst("stars", x.pos, UP, 2); break;
          case "stick": eye.kick(0.5, 0.4); fx?.burst("splash", x.pos, front, 1); fx?.burst("stars", x.pos, front, 1.2); break;
        }
      }
      if (style.farm) {
        // Events of the vegetable planet: a fire dives, a carrot wiggles and pops, the fountain, the fire comes out again.
        const x = ev as { e: string; pos?: V3; hole?: number }; if (x.pos) { if (space === "globe") globe?.event?.(x.e, x.hole ?? -1, x.pos); switch (x.e) {
          case "dive": eye.kick(0.4, 0.3); fx?.burst("poof", x.pos, up(x.pos), 1.2); fx?.burst("sparks", x.pos, up(x.pos), 1); break;
          case "pop": eye.kick(0.5, 0.35); fx?.burst("poof", x.pos, up(x.pos), 1.3); break;
          case "drown": eye.kick(0.8, 0.5); fx?.burst("splash", x.pos, up(x.pos), 2); fx?.burst("steam", x.pos, up(x.pos), 1.1); fx?.rainbow([x.pos[0] + up(x.pos)[0] * 3.4, x.pos[1] + up(x.pos)[1] * 3.4, x.pos[2] + up(x.pos)[2] * 3.4]); fx?.burst("stars", x.pos, up(x.pos), 1.8); break;
          case "land3": eye.kick(0.1, 0.5); fx?.burst("poof", x.pos, UP, 0.9); fx?.burst("sparks", x.pos, UP, 1); break;
          case "cold": eye.kick(0.6, 0.3); fx?.burst("steam", x.pos, UP, 1.8); fx?.burst("stars", x.pos, front, 1.4); break;
          case "cover": fx?.burst("poof", x.pos, front, 0.7); break;
          case "harvest": eye.kick(1.2, 0.9); fx?.burst("splash", x.pos, UP, 2.4); fx?.burst("shock", x.pos, UP, 1); fx?.burst("stars", r.pos, UP, 2); fx?.rainbow([r.pos[0], r.pos[1] + 2.5, r.pos[2] - 2]); break;
          case "surface": eye.kick(0.3, 0.5); fx?.burst("sparks", x.pos, up(x.pos), 1.8); break;
        } }
      }
      if (style.race) {
        // Events of the race planet: a light turns red, a car brakes or races off, the garage opens, the lemonade, the looping. At the light: somebody moved, the glass ball sits in the red lamp.
        const x = ev as { e: string; pos?: V3; safe?: boolean }; if (x.pos) switch (x.e) {
          case "signalRed": eye.kick(0.25, 0); fx?.burst("stars", x.pos, up(x.pos), 1.1); break;
          case "brake": case "slowed": fx?.burst("poof", x.pos, up(x.pos), 0.8); break;
          case "drive": fx?.burst("poof", x.pos, up(x.pos), 0.6); break;
          case "gate": eye.kick(0.5, 0.3); fx?.burst("poof", x.pos, up(x.pos), 1.3); fx?.burst("sparks", x.pos, up(x.pos), 1); break;
          case "honk": if (x.safe) fx?.burst("confetti", x.pos, up(x.pos), 0.8); break;
          case "lemon": { const u = up(x.pos), high: V3 = [x.pos[0] + u[0] * 3, x.pos[1] + u[1] * 3, x.pos[2] + u[2] * 3]; eye.kick(1, 0.5); fx?.burst("splash", x.pos, u, 2.4); fx?.burst("stars", high, u, 2); fx?.rainbow(high); break; }
          case "looping": eye.kick(0.7, 0.2); fx?.burst("stars", r.pos, up(r.pos), 1.4); fx?.burst("confetti", x.pos, up(x.pos), 1.3); break;
          case "caught": eye.kick(0, 0.8); fx?.burst("shock", x.pos, front, 1.3); fx?.burst("poof", x.pos, UP, 1); break;
          case "mirror": eye.kick(0.7, 0.2); fx?.burst("stars", [x.pos[0], x.pos[1], x.pos[2] + 1], front, 2); fx?.burst("confetti", x.pos, front, 0.8); break;
        }
      }
      if (style.fall) {
        // Events of the autumn planet: a pile is wet or burns, a puffball sneezes, the great gust.
        const x = ev as { e: string; pos?: V3 }; if (x.pos) switch (x.e) {
          case "pileWet": fx?.burst("splash", x.pos, up(x.pos), 1.1); fx?.burst("stars", x.pos, up(x.pos), 1); break;
          case "pileSmoke": fx?.burst("sparks", x.pos, up(x.pos), 0.7); break;
          case "pileBurn": eye.kick(0.3, 0.5); fx?.burst("sparks", x.pos, up(x.pos), 1.8); fx?.burst("poof", x.pos, up(x.pos), 1); break;
          case "plug": eye.kick(0.6, 0.3); fx?.burst("poof", x.pos, front, 0.8); fx?.burst("stars", x.pos, front, 1.6); break;
          case "wipe": fx?.burst("poof", x.pos, front, 1); break;
          case "ask": fx?.burst("stars", x.pos, up(x.pos), 1.2); break;
          case "stream": eye.kick(0.7, 0); break;
          case "puff": gusts?.sneeze(x.pos); fx?.burst("poof", x.pos, UP, 0.7); break;
          case "gust": eye.kick(1.2, 0.8); fx?.burst("stars", r.pos, UP, 1.6); fx?.burst("poof", [x.pos[0], x.pos[1] + 1, x.pos[2]], UP, 1.8); break;
        }
      }
      if (style.tree) {
        // A mirror rings, a friend plays its joke, the five balls light up, the real one shows one more sign.
        const x = ev as { e: string; pos?: V3; mirror?: number; friend?: number }; if (x.pos && space === "climb") { if (x.e === "ball") { eye.kick(0.25, 0); fx?.burst("stars", x.pos, UP, (ev as { right?: boolean }).right ? 1.8 : 0.7); } } else if (x.pos && space === "inside") switch (x.e) {
          case "mirrorRing": fx?.burst("stars", x.pos, UP, 0.8); break;
          case "mirrorWet": fx?.burst("splash", x.pos, UP, 1); break;
          case "turn": eye.kick(0.4, 0); break;
          case "flower": eye.kick(0.7, 0.4); fx?.burst("stars", r.pos, UP, 1.8); break;
        } else if (x.pos && space === "globe") switch (x.e) {
          case "mirrorRing": globe?.event?.("ring", x.mirror ?? 0, x.pos); fx?.burst("stars", x.pos, up(x.pos), 0.8); break;
          case "mirrorWet": fx?.burst("splash", x.pos, up(x.pos), 1); break;
          case "friend": globe?.event?.("friend", x.friend ?? -1, x.pos); break;
          case "balls": eye.kick(0.4, 0); fx?.burst("stars", x.pos, up(x.pos), 1.2); break;
          case "sign": fx?.burst("steam", x.pos, up(x.pos), 0.8); break;
        }
      }
      if (glove) {
        // Events of the glove: the best high five of the world, the star on the tree, land between its fingers.
        const x = ev as { e: string; pos?: V3 }; if (x.pos) switch (x.e) {
          case "slap": eye.kick(2.2, 1.6); fx?.burst("shock", x.pos, front, 0.8); for (const k of [1.4, 2.4]) { fx?.burst("stars", x.pos, UP, k); fx?.burst("confetti", x.pos, UP, k); } fx?.burst("snow", [x.pos[0], x.pos[1] - 3, x.pos[2]], UP, 1.6); break;
          case "starOn": { eye.kick(1, 0.3); const s = (arena as ReturnType<typeof createTreeArena>).star, at: V3 = [s.x, s.y + 2, s.z + 4]; fx?.burst("stars", at, UP, 5); fx?.burst("confetti", at, UP, 3.5); break; }
          case "stuck": eye.kick(0.8, 0.5); crack.start(x.pos, 2.4); fx?.burst("stars", x.pos, front, 2); fx?.burst("poof", x.pos, front, 1); break;
        }
      }
      switch (ev.e) {
        case "layer": { const n = up(ev.pos); eye.kick(1, 0.4 + 0.2 * ev.layer); fx?.burst("stars", ev.pos, n, 1.2); fx?.burst(ev.layer === 1 ? "splash" : "confetti", ev.pos, n, 1.6); fx?.burst("poof", ev.pos, n, ev.layer === 2 ? 1.6 : 0.8); break; }
        case "bent": { const at = space === "climb" ? beams?.bent(ev.pos) : null; if (space !== "climb") crack.start(ev.pos, 1.8); fx?.burst("stars", ev.pos, UP, 1.2); if (at) { eye.kick(0.4, 0.4); fx?.burst("sparks", at, UP, 1.6); fx?.burst("poof", at, UP, 1.3); fx?.burst("stars", at, UP, 1.6); } break; }
        case "ribbonWet": fx?.burst("splash", ev.pos, up(ev.pos), 0.9); fx?.burst("steam", ev.pos, up(ev.pos), 0.9); break;
        case "knot": fx?.burst("sparks", ev.pos, up(ev.pos), 1.1); break;
        // Events of the orange planet: a washing line smokes, burns through or gets wet, somebody opens a window, the fire moves house, a stone jams a mouth.
        case "lineSmoke": fx?.burst("sparks", ev.pos, up(ev.pos), 0.8); break;
        case "lineJump": eye.kick(0.2, 0.5); fx?.burst("sparks", ev.pos, up(ev.pos), 2); fx?.burst("shock", ev.pos, up(ev.pos), 0.7); break;
        case "lineWet": fx?.burst("splash", ev.pos, up(ev.pos), 1); fx?.burst("steam", ev.pos, up(ev.pos), 1); break;
        case "who": { const w = windowOf(place, ev.house); eye.kick(ev.who < 0 ? 1 : 0.7, ev.who < 0 ? 0.5 : 0.15); fx?.burst(ev.who < 0 ? "sparks" : ev.who === 1 ? "splash" : ev.who === 2 ? "poof" : "stars", w.pos, w.out, ev.who === 2 ? 0.5 : 0.9); break; }
        case "wander": { const a = windowOf(place, ev.from), b = windowOf(place, ev.to); fx?.burst("poof", a.pos, a.out, 0.8); fx?.burst("sparks", b.pos, b.out, 1.3); break; }
        case "jam": crack.start(ev.pos, 2); eye.kick(0.8, 0.4); fx?.burst("stars", ev.pos, space === "globe" ? up(ev.pos) : front, 1.8); fx?.burst("poof", ev.pos, front, 0.9); break;
        // Events of the honey planet. A lid gives way: a bee yawns and a present falls out, or the fire looks out. Water on a lid: steam only where it is hot.
        case "lid": { const e1 = ev, n = up(e1.pos), fire = e1.who < 0; eye.kick(fire ? 1.1 : 0.4, fire ? 0.55 : 0.12); fx?.burst("poof", e1.pos, n, 0.8); fx?.burst(fire ? "sparks" : "confetti", e1.pos, n, fire ? 2 : 1); fx?.burst(fire ? "shock" : "stars", e1.pos, n, fire ? 0.7 : 0.9); break; }
        case "steam": fx?.burst(ev.hot ? "steam" : "splash", ev.pos, up(ev.pos), ev.hot ? 1.1 : 0.5); break;
        case "sticky": eye.kick(0, 0.5); fx?.burst("poof", ev.pos, UP, 0.6); break;
        case "gurgle": fx?.burst("splash", ev.pos, UP, 1.1); break;
        case "slip": fx?.burst("splash", ev.pos, UP, 1.6); fx?.burst("poof", ev.pos, UP, 0.8); eye.kick(0.4, 0.3); break;
        case "launch": eye.kick(0.6 + ev.good * 0.6, 0.4 + ev.good * 0.4); fx?.burst("shock", PAD_FLOOR, UP, 0.7 + ev.good * 0.6); if (ev.good > 0.8) fx?.burst("stars", r.pos, UP, 1); break;
        case "pickup": fx?.burst("stars", ev.pos, up(ev.pos), ev.kind === "sprinkle" ? 0.35 : 0.9); break;
        case "fireOut": if (state.fires.find((f) => f.id === ev.id)?.rainbow) fx?.rainbow(ev.pos); eye.kick(1, 0.25); fx?.burst("steam", ev.pos, up(ev.pos), ev.last ? 1.5 : 1); break;
        case "fireSmaller": eye.kick(0.25, 0); break;
        case "fireFed": eye.kick(0, 0.25); fx?.burst("sparks", ev.pos, up(ev.pos), 0.8); break;
        case "houseLost": { const d = place.houses[ev.house]?.dir; if (d) fx?.burst("poof", surfacePoint(place, d), d, 1.4); break; }
        case "bossHit":
          if (traffic) {
            eye.kick(1.1, 0.35);
            const at: V3 = [ev.pos[0], ev.pos[1], ev.pos[2] + 1.2];
            crack.start(at, 3.2);
            fx?.burst("stars", at, front, 2.6);
            fx?.burst("stars", [at[0], at[1] + 1.6, at[2]], UP, 2);
            fx?.burst("confetti", at, front, 1.2);
            if (ev.tool === "water") fx?.burst("splash", at, front, 1.4);
            break;
          }
          if (glove) {
            eye.kick(1.2, 0.35);
            crack.start([ev.pos[0], ev.pos[1], ev.pos[2] + 1], 3.4);
            fx?.burst("stars", ev.pos, front, 2.6);
            fx?.burst("confetti", ev.pos, UP, 1.3);
            break;
          }
          if (style.farm) {
            eye.kick(1.1, 0.4);
            const at: V3 = [ev.pos[0], ev.pos[1] + 0.8, ev.pos[2] + 0.6];
            fx?.burst("sparks", at, UP, 2.2);
            fx?.burst("stars", at, UP, 2.2);
            fx?.burst("steam", at, UP, 1.2);
            fx?.burst("poof", at, UP, 0.9);
            break;
          }
          if (wheels) {
            eye.kick(1.2, 0.35);
            crack.start([ev.pos[0], ev.pos[1], ev.pos[2] + 0.8], 3.2);
            fx?.burst("steam", ev.pos, UP, 1.4);
            fx?.burst("stars", ev.pos, front, 2.4);
            fx?.burst("confetti", ev.pos, front, 0.9);
            break;
          }
          eye.kick(1.2, 0.35);
          crack.start([ev.pos[0], ev.pos[1], ev.pos[2] + 0.6], 3.6);
          fx?.burst("stars", ev.pos, front, 2.4);
          fx?.burst("stars", [ev.pos[0], ev.pos[1] + 1.2, ev.pos[2] + 0.5], UP, 1.8);
          fx?.burst("shell", ev.pos, front, ev.stage > 0 ? 1.2 : 0.7);
          break;
        case "meet": {
          // Steam where fire and water met, a rainbow in it, and the spray flies back onto the wings.
          eye.kick(0.5, 0.35); wheels?.meet(ev.pos); fx?.burst("steam", ev.pos, UP, 1.7); const b = state.boss?.pos ?? ev.pos, dx = b[0] - ev.pos[0], dy = b[1] + 1.4 - ev.pos[1], dz = b[2] - ev.pos[2], l = Math.hypot(dx, dy, dz) || 1, to: V3 = [dx / l, dy / l + 0.25, dz / l];
          for (const k of [0.15, 0.45, 0.8]) fx?.burst("splash", [ev.pos[0] + dx * k, ev.pos[1] + dy * k + Math.sin(k * 3.1) * 0.8, ev.pos[2] + dz * k], to, 1.5 - k * 0.5); break;
        }
        case "bossWrong": fx?.burst("poof", ev.pos, front, 0.6); break;
        case "bossDone": eye.kick(1.4, 0.6); if (state.boss) { fx?.burst(wheels || style.farm || glove || traffic ? "confetti" : "shell", state.boss.pos, front, 1.6); fx?.burst("stars", state.boss.pos, front, 1.4); } break;
        case "bump": eye.kick(0, 0.45); if (hose && space === "boss" && (state.boss?.v.back ?? 0) > 0) { fx?.burst("stars", ev.pos, front, 1.8); fx?.burst("sparks", ev.pos, front, 1.4); crack.start(ev.pos, 2); } fx?.burst("bump", ev.pos, up(ev.pos), 1); break;
        case "hurt": eye.kick(0, 2.6); hero.hit(); fx?.burst("sparks", ev.pos, up(ev.pos), 1.5); fx?.burst("shock", ev.pos, up(ev.pos), 0.8); break;
        case "thaw": eye.kick(0.4, 0.6); fx?.burst("steam", ev.pos, up(ev.pos), 1.8); fx?.burst("splash", ev.pos, up(ev.pos), 1.4); fx?.burst("sparks", ev.pos, up(ev.pos), 1.4); break;
        case "flood": eye.kick(0.3, 0.9); for (const [dx, k] of [[0, 1.8], [-2.4, 1.2]] as const) fx?.burst("splash", [ev.pos[0] + dx, ev.pos[1] + 0.6, ev.pos[2] + 1.4], UP, k); fx?.burst("steam", ev.pos, UP, 1.6); break;
        case "cut": fx?.burst("stars", ev.pos, up(ev.pos), 0.9); fx?.burst("poof", ev.pos, up(ev.pos), 0.6); break;
        case "heal": fx?.burst("stars", ev.pos, up(ev.pos), 1.6); break;
        case "wash": fx?.burst("splash", r.pos, r.up, 0.6); break;
        case "give": fx?.burst("confetti", ev.pos, up(ev.pos), 0.8); fx?.burst("stars", ev.pos, up(ev.pos), 0.5); break;
        case "party": { const p = unit(state.partyFrom), at: V3 = [p[0] * (GLOBE_R + 3), p[1] * (GLOBE_R + 3), p[2] * (GLOBE_R + 3)]; eye.kick(0.8, 0); fx?.burst("confetti", at, p, 1.6); fx?.burst(style.dry || style.wet || style.town || style.honey || style.farm ? "seeds" : "snow", at, p, 1.5); break; }
      }
    },
    project(p) { v.set(...p).project(eye.camera); return v.z > 1 || Math.abs(v.x) > 1 || Math.abs(v.y) > 1 ? null : [v.x * 0.5 + 0.5, 0.5 - v.y * 0.5]; },
    pick(x, y, reach) { return !live ? null : (reach && now1 ? finger.thing(x, y, reach, eye.still, space, now1, place) : null) ?? finger.at(x, y, eye.still, space, now1, place); },
    resize(w, h, ratio) { eye.camera.aspect = w / h; picture.resize(w, h, ratio); },
    setSide(side) { eye.setSide(side); },
    setTier(t) { tier = t; picture.setTier(t, false); sky.setTier(t); globe?.setTier(t); fx?.setTier(t); },
    setCalm(on) { calm = on; egg?.setCalm(on); fx?.setCalm(on); },
    stats: () => ({ calls: renderer.info.render.calls, triangles: renderer.info.render.triangles, textures: renderer.info.memory.textures, programs: renderer.info.programs?.length ?? 0 }),
    levels: () => fx?.levels ?? null,
    dispose() {
      canvas.removeEventListener("webglcontextlost", onLost);
      canvas.removeEventListener("webglcontextrestored", onBack);
      egg?.dispose();
      wheels?.dispose();
      globe?.dispose();
      cave?.dispose();
      far?.dispose();
      sky.dispose();
      fx?.dispose();
      for (const e of Object.values(envs)) e.dispose();
      setEnv(null);
      picture.dispose();
    },
  };
  return api;
}

/** Seconds of the flight in or out, and of the way out of the ferry (`src/sim/phases/deck.ts`). In the last 0.9 of them the pictures of the next room go to the card. When it is shorter, or somebody skips it, the cut waits for them. */
const FILM = 1.8, DECK_FILM = 5;

/** The state between two steps of the rules. Only what moves is mixed. */
function between(a: LevelState, b: LevelState, t: number): LevelState {
  const m = (x: V3, y: V3): V3 => [x[0] + (y[0] - x[0]) * t, x[1] + (y[1] - x[1]) * t, x[2] + (y[2] - x[2]) * t], turn = (x: V3, y: V3): V3 => { const r = m(x, y), l = Math.hypot(...r) || 1; return [r[0] / l, r[1] / l, r[2] / l]; };
  const old = new Map(a.things.map((x) => [x.id, x.pos])), shot = new Map(a.shots.map((x) => [x.id, x.pos]));
  return {
    ...b,
    rocket: { ...b.rocket, pos: m(a.rocket.pos, b.rocket.pos), nose: turn(a.rocket.nose, b.rocket.nose), up: turn(a.rocket.up, b.rocket.up), view: a.rocket.view && b.rocket.view ? turn(a.rocket.view, b.rocket.view) : b.rocket.view, bank: a.rocket.bank + (b.rocket.bank - a.rocket.bank) * t },
    things: b.things.map((x) => (old.has(x.id) ? { ...x, pos: m(old.get(x.id)!, x.pos) } : x)), shots: b.shots.map((x) => (shot.has(x.id) ? { ...x, pos: m(shot.get(x.id)!, x.pos) } : x)),
    jet: { ...b.jet, from: m(a.jet.from, b.jet.from), to: a.jet.on && b.jet.on ? m(a.jet.to, b.jet.to) : b.jet.to },
    boss: a.boss && b.boss ? { ...b.boss, pos: m(a.boss.pos, b.boss.pos), nose: turn(a.boss.nose, b.boss.nose), t: a.boss.act === b.boss.act ? a.boss.t + (b.boss.t - a.boss.t) * t : b.boss.t } : b.boss,
    party: a.party + (b.party - a.party) * t,
  };
}
