/**
 * Makes the planet pictures of the interface with the game's own scene and models, so that they always match the game.
 * How to run it stands in README.md. Only pictures.html loads this file.
 */
import { Box3, CircleGeometry, Color, DoubleSide, Euler, Group, InstancedMesh, Matrix4, Mesh, PerspectiveCamera, Quaternion, RingGeometry, ShaderMaterial, Vector3, type Material, type Object3D } from "three";
import { GLOBE_R } from "../../contract.ts";
import type { Fire, LevelState, PlaceDef, Thing, ThingKind, Tier, V3 } from "../../contract.ts";
import { autumn } from "../../places/autumn.ts";
import { farm } from "../../places/farm.ts";
import { green } from "../../places/green.ts";
import { honey } from "../../places/honey.ts";
import { ice } from "../../places/ice.ts";
import { orange } from "../../places/orange.ts";
import { pink } from "../../places/pink.ts";
import { race } from "../../places/race.ts";
import { tree } from "../../places/tree.ts";
import { red } from "../../places/red.ts";
import { sea } from "../../places/sea.ts";
import { createKids, SCARVES, type KidAct } from "../../scene/cast/kids.ts";
import { PAINT, type Paint } from "../../scene/globe/paint.ts";
import { GROWTH } from "../../scene/globe/plants.ts";
import { geometryOf, loadModels } from "../../scene/models.ts";
import { has, thing } from "../../scene/kit.ts";
import { AUTUMN_MOODS, FARM_MOODS, GREEN_MOODS, HONEY_MOODS, MOODS, ORANGE_MOODS, RACE_MOODS } from "../../scene/moods.ts";
import { createScene } from "../../scene/index.ts";
import { chimneyOf, surfacePoint, windowOf } from "../../sim/ground.ts";
import { lampOf } from "../../sim/beam.ts";
import { STAR } from "../../sim/bosses/light.ts";
import { lidOf } from "../../sim/lids.ts";
import { MIRROR_HIGH } from "../../sim/mirrors.ts";
import { add, cross, norm, scale } from "../../sim/math.ts";
import { nearRoad, roadAt } from "../../sim/track.ts";

const query = new URLSearchParams(location.search), tier = (query.get("tier") ?? "mid") as Tier;
const canvas = document.querySelector("canvas")!, note = document.getElementById("note")!;

export const at = (lon: number, lat: number): V3 => { const a = (lon * Math.PI) / 180, b = (lat * Math.PI) / 180; return [Math.sin(a) * Math.cos(b), Math.sin(b), Math.cos(a) * Math.cos(b)]; };

// Small pictures need larger houses and trees than the game. All copies grow by this number.
const grow = { by: 1, /** Models that keep their size. */ not: [] as string[] }, sizeOf = (g: unknown) => (grow.not.some((n) => has(n) && geometryOf(n) === g) ? 1 : grow.by), setMatrixAt = InstancedMesh.prototype.setMatrixAt, bigger = new Matrix4(), v = new Vector3();
InstancedMesh.prototype.setMatrixAt = function (i, m) { return setMatrixAt.call(this, i, grow.by === 1 || (this.material as Material).depthTest === false ? m : bigger.copy(m).scale(v.setScalar(sizeOf(this.geometry)))); };

/** The place that is built now. The planets of the map are all planet 1 in another dress. */
let home: PlaceDef = pink;

/** A place to stand on the ground: `(right, up, ahead)` in metres, seen by someone who looks along `heading` degrees from north. */
function ground(lon: number, lat: number, heading: number) {
  const up = at(lon, lat), o = surfacePoint(home, up), east = norm(cross([0, 1, 0], up)), north = cross(up, east), a = (heading * Math.PI) / 180;
  const ahead = add(scale(north, Math.cos(a)), east, Math.sin(a)), right = cross(ahead, up);
  return { up, ahead, right, at: (r: number, u: number, f: number): V3 => add(add(add(o, right, r), up, u), ahead, f) };
}

const calmAir = MOODS.globe.fog.slice() as V3, wetMoods = [GREEN_MOODS.globe, GREEN_MOODS.party, ORANGE_MOODS.globe, ORANGE_MOODS.party, HONEY_MOODS.globe, HONEY_MOODS.party, AUTUMN_MOODS.globe, AUTUMN_MOODS.party, FARM_MOODS.globe, FARM_MOODS.party, RACE_MOODS.globe, RACE_MOODS.party], wetAir = wetMoods.map((m) => m.fog);
const blank = (): LevelState => ({
  setup: { place: home.id, rocket: 5, powers: [], seed: 1, losses: 0, help: 0 }, phase: "planet", t: 3, time: 30,
  rocket: { pos: [0, -60, 0], nose: [0, 1, 0], up: [0, 0, 1], speed: 8, bank: 0, safe: 0, gunk: 0 }, hearts: 4, maxHearts: 4, tank: 0.7, slots: [null, null], launchRing: 0, launchBest: 0.92, climb: 0,
  fires: [], opening: null, heat: 0.2, things: [], shots: [], jet: { on: false, pressure: 1, from: [0, 0, 0], to: [0, 0, 0], hit: null, kind: "water" },
  boss: null, presents: { held: 0, given: 0, total: 10 }, party: 0, partyFrom: [0, 0, 1], offer: null, goals: { saved: false, noHouseLost: true, allPresents: false }, housesLost: [], lostTo: null, hint: null,
});
let id = 1;
const fire = (lon: number, lat: number, size: number, wet = 0): Fire => ({ id: id++, pos: surfacePoint(home, at(lon, lat)), normal: at(lon, lat), size, wet, miss: 0 });
const float = (kind: ThingKind, pos: V3, r: number, skin = 0): Thing => ({ id: id++, kind, skin, pos, r, alert: 0 });

pink.kids = [];
const scene = createScene(canvas, { tier }), world = scene.frame.scene;
const cam = scene.frame.camera, view = { /* The game clears the part of the picture in each frame, so it is set again here. */ eye: [0, 0, 50] as V3, at: [0, 0, 0] as V3, up: [0, 1, 0] as V3, fov: 40, on: true, part: null as Recipe["part"] | null };
cam.updateMatrixWorld = function (force?: boolean) {
  if (view.on) { cam.position.set(...view.eye); cam.up.set(...view.up); cam.lookAt(...view.at); cam.fov = view.fov; if (view.part) cam.setViewOffset(...view.part); else cam.updateProjectionMatrix(); }
  PerspectiveCamera.prototype.updateMatrixWorld.call(cam, force);
};

const props = new Group(); props.name = "props"; world.add(props);
let kids: ReturnType<typeof createKids> | null = null;
function children(list: { lon: number; lat: number; to: V3; body: 0 | 1; color: number; act: KidAct; size?: number }[]) {
  if (kids) { scene.frame.scene.remove(kids.root); kids.dispose(); }
  kids = createKids(list.map((k) => {
    const up = new Vector3(...at(k.lon, k.lat)), foot = new Vector3(...surfacePoint(home, at(k.lon, k.lat))), face = new Vector3(...k.to).sub(foot); face.addScaledVector(up, -face.dot(up)).normalize();
    const turn = new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(new Vector3().crossVectors(up, face), up, face));
    return { body: k.body, color: k.color, ...(home === ice ? { scarf: SCARVES[k.color % 3] } : {}), matrix: new Matrix4().compose(foot, turn, new Vector3().setScalar(k.size ?? 1)) };
  }));
  // A soft shade under the feet.
  list.forEach((k, i) => {
    const up = at(k.lon, k.lat), dot = new Mesh(new CircleGeometry(0.42 * (k.size ?? 1), 40), new ShaderMaterial({ transparent: true, depthWrite: false, toneMapped: false,
      vertexShader: "varying vec2 q; void main() { q = uv * 2. - 1.; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }", fragmentShader: "varying vec2 q; void main() { float k = max(1. - length(q), 0.); gl_FragColor = vec4(.05, .01, .09, k * k * (3. - 2. * k) * .8); }" }));
    dot.position.set(...add(surfacePoint(home, up), up, 0.06)); dot.quaternion.setFromUnitVectors(new Vector3(0, 0, 1), new Vector3(...up)); dot.renderOrder = 5; kids!.root.add(dot); kids!.act(i, k.act);
  });
  scene.frame.scene.add(kids.root);
}

let state = blank();
const frame = (dt: number) => { state.time += dt; state.t += dt; kids?.update(dt); scene.render(state, state, 1, dt); };
const run = (seconds: number) => { for (let i = 0; i < seconds * 30; i++) frame(1 / 30); };
const named = (name: string): Object3D | undefined => scene.frame.scene.getObjectByName(name);

async function save(name: string, picture: HTMLCanvasElement | OffscreenCanvas = canvas) {
  const blob = picture instanceof OffscreenCanvas ? await picture.convertToBlob({ type: "image/png" }) : await new Promise<Blob>((r) => picture.toBlob((b) => r(b!), "image/png"));
  const res = await fetch(`/__save/${name}.png`, { method: "POST", body: blob }); if (!res.ok) throw new Error(await res.text());
}

/** A point of the picture: 0 to 1 from left to right and from top to bottom, `far` metres from the eye. */
function point(x: number, y: number, far: number): V3 {
  cam.updateMatrixWorld(true); const p = new Vector3(x * 2 - 1, 1 - y * 2, 0.5).unproject(cam).sub(cam.position).normalize().multiplyScalar(far).add(cam.position); return [p.x, p.y, p.z];
}
/** Directions of the picture: right, up, toward the eye. */
function axes() { cam.updateMatrixWorld(true); const e = cam.matrixWorld.elements; return { right: [e[0], e[1], e[2]] as V3, up: [e[4], e[5], e[6]] as V3, near: [e[8], e[9], e[10]] as V3 }; }
/** A direction at the point `from`: right and up in the picture, and `near` toward the eye. */
function toward(from: V3, right: number, up: number, near: number): V3 {
  const a = axes(), n = norm(add(view.eye, from, -1)), r = norm(cross(a.up, n)), u = cross(n, r); return norm(add(add(scale(r, right), u, up), n, near));
}

const mid = (a: V3, b: V3): V3 => scale(add(a, b), 0.5);
/** Puts the rocket at a point. The nose and the window point where the picture needs them. The scene lifts the nose by 0.3, so that is taken off first. */
function rocketAt(s: LevelState, pos: V3, nose: V3, window: V3) {
  const n = norm(nose), w = norm(add(window, n, -(window[0] * n[0] + window[1] * n[1] + window[2] * n[2]))), c = Math.cos(0.3), k = Math.sin(0.3);
  s.rocket.pos = pos; s.rocket.nose = add(scale(n, c), w, -k); s.rocket.up = add(scale(w, c), n, k); s.rocket.view = s.rocket.nose;
  s.jet.from = add(pos, n, 1);
}

/** Where the rocket of the title is, and the fire that it puts out. */
function title() {
  const s = blank(), g = ground(8, -4, -7);
  view.eye = g.at(0, 6.2, -5.5); view.at = g.at(0, 0.8, 8); view.up = norm(add(g.up, g.right, 0.2)); view.fov = 46;
  const real = cam.aspect; cam.aspect = 2.2; const hero = point(0.572, 0.75, 4.75), hit = fire(29, 22.8, 6.2, 0.45);
  rocketAt(s, hero, toward(hero, 0.6, 0.8, 0.1), toward(hero, -0.25, 0.1, 1));
  s.jet = { ...s.jet, on: true, to: hit.pos, hit: hit.normal, aim: hit.pos };
  cam.aspect = real; return { s, hero, hit };
}
const AWAY: V3 = [0, -90, 0];

type Recipe = {
  size: [number, number]; seconds: number; make(): LevelState;
  /** Names of the groups that are drawn on a clear ground. Without it the whole scene is drawn. */
  only?: string[]; hide?: string[]; place?: string; night?: number;
  /** A real planet of the game. Without it: the pink one. */ on?: PlaceDef; /** How much larger the houses and trees are than in the game. */ grow?: number; /** Brighter than in the game: a planet on the map must shine. */ gain?: number; /** Takes the violet light of the party off the snow. */ tint?: V3;
  /** Draws only a part of a larger picture: its width and height, then left, top, width and height of the part. */
  part?: [number, number, number, number, number, number];
  /** A burst or another event, a moment before the picture. */
  then?(s: LevelState): void;
};
const RECIPES: Record<string, Recipe> = {
  /**
   * The title. The letters stand in the upper left, the big button in the lower right.
   * It is wider than any screen and stays at the right edge. The rocket is a picture of its own, because it moves.
   */
  "poster": {
    size: [2560, 1067], seconds: 2.2, hide: ["halos", "ribbon"],
    make() {
      const { s, hero, hit } = title(); s.fires = [hit]; s.rocket.pos = AWAY;
      children([{ lon: 13.5, lat: -1, to: mid(hero, view.eye), body: 0, color: 0, act: "wave", size: 1.35 }, { lon: 19, lat: 1, to: mid(hero, view.eye), body: 1, color: 1, act: "cheer", size: 1.35 }]);
      return s;
    },
  },
  "poster-rocket": {
    // Only the box of the rocket, ROCKET in art/ui/icon.py. It goes a tenth of the height below the title picture, because the rocket swings.
    size: [1440, 1154], seconds: 1.6, part: [1920, 960, 837, 368, 739, 592], only: ["hero", "fx"], hide: ["decals"],
    make() {
      const { s, hero } = title(); children([]);
      view.fov = (2 * Math.atan(1.2 * Math.tan((view.fov * Math.PI) / 360)) * 180) / Math.PI;
      // The fire stands outside the picture and lights the rocket from the side.
      const a = axes(), lamp = add(hero, a.right, 6.2); s.fires = [{ id: 1, pos: lamp, normal: a.up, size: 2.2, wet: 0, miss: 0 }];
      return s;
    },
  },
};

/** One model on a clear ground, lit like the title. `turn` and `lean` in degrees, `span` metres from the lower to the upper edge. */
const model = (name: string, turn: number, lean: number, span: number, roll = 0): Recipe => ({
  size: [600, 600], seconds: 0.2, only: ["props"],
  make() {
    const s = blank(); title(); children([]); view.fov = 24; const p = point(0.5, 0.5, span / 2 / Math.tan(Math.PI / 15)), a = axes(), copy = thing(name);
    copy.quaternion.setFromRotationMatrix(new Matrix4().makeBasis(new Vector3(...a.right), new Vector3(...a.up), new Vector3(...a.near)))
      .multiply(new Quaternion().setFromEuler(new Euler((lean * Math.PI) / 180, (turn * Math.PI) / 180, (roll * Math.PI) / 180, "ZXY")));
    props.clear(); props.add(copy); copy.updateMatrixWorld(true); const box = new Box3().setFromObject(copy).getCenter(new Vector3()); copy.position.set(...p).sub(box); s.rocket.pos = AWAY; return s;
  },
});
Object.assign(RECIPES, { "poster-ornament": model("ornament0", 20, 12, 2.3, 16), "poster-present": model("present1", 32, 24, 2.3, -12), "poster-star": model("star", 0, 0, 1.9, 14) });

/** One planet of the map. Everything that is left out is as on planet 1. Longitude and latitude in degrees. */
type Look = {
  eye?: [number, number]; fires?: [number, number, number][]; paint?: Partial<Paint>; flowers?: string[]; bush?: string[]; /** Colour over the leaves of tree 0, 1, 2. */ leaves?: [string, string, string];
  houses?: [number, number, number, number][]; lakes?: [number, number, number][]; hills?: [number, number, number, number][]; groves?: [number, number, number, number][];
  /** Single models: name, place, size, turn, metres over the ground, lean. */
  things?: [string, number, number, number, number?, number?, number?][]; ring?: boolean;
};
const ICE = ["#9fdcf4", "#c9f2ff", "#7fb8ff", "#ffffff"], first = { ...pink }, firstPaint = { ...PAINT.pink }, firstGrowth = { ...GROWTH.pink };
const spread = (count: number, skins = 3): NonNullable<Look["things"]> => Array.from({ length: count }, (_, i) => [`house${i % skins}`, ((i * 137.5) % 130) - 60, -34 + ((i * 47) % 100), 1.5, i * 70]);
const LOOKS: Record<string, Look> = {
  pink: {},
  ice: {
    paint: { deep: "#3f6fa8", mid: "#8fc4e6", light: "#e2f6ff", warm: "#b9dcf4", path: "#d9e6f2", shore: "#f4fbff", rock: "#6d8fb8" }, flowers: ICE, bush: ["#2f7f9a", "#4aa3b8", "#7a8ff0"], leaves: ["#8fe4ff", "#a8f0ff", "#c4e0ff"],
    houses: [[-8, 26, 0.4, 0], [14, 30, -0.5, 1], [26, 14, 1.2, 2], [48, 24, 2, 0], [2, 45, 0, 2]], lakes: [[0, -12, 0.42], [-62, 20, 0.2]], groves: [[-34, 34, 8, 7], [40, 42, 7, 6], [44, -18, 9, 8], [-44, -26, 8, 7], [8, -52, 8, 6], [82, 8, 8, 6], [-84, -6, 7, 5]],
    things: [["icechunk", -30, 12, 3.2, 20], ["icechunk", -26, 8, 1.9, 80], ["icechunk", 60, 4, 3.6, 140], ["icechunk", 55, 0, 2.1, 30], ["icechunk", -14, -44, 2.7, 60], ["icechunk", 26, -38, 3.4, 200], ["icechunk", -66, 48, 3.8, 10], ["icechunk", 74, 44, 3.2, 100]],
    fires: [[-20, 34, 8], [38, 26, 8], [84, 22, 7], [-76, 6, 7]],
  },
  red: {
    paint: { deep: "#6a1f2c", mid: "#c4482f", light: "#f58a4a", warm: "#e06a3a", path: "#e8b888", shore: "#f0c08a", rock: "#7a3a4a" }, flowers: ["#ffd24a", "#ff7a3a", "#fff0c8", "#ff5a7a"], bush: ["#7a2a5a", "#a83a4a", "#c46a2a"], leaves: ["#ff8a5a", "#ffb04a", "#c86a8a"],
    houses: [[-40, 14, 0.4, 1], [38, 12, 1.2, 0], [22, -4, 2, 2]], lakes: [[-10, -22, 0.24]], groves: [[-52, -14, 8, 6], [54, -16, 8, 7], [10, -46, 8, 6], [62, 30, 7, 5], [-66, 30, 7, 5]], things: [["monster", 2, 58, 5.2, 0]],
  },
  green: {
    paint: { deep: "#1f6a4a", mid: "#58b04a", light: "#b8e05c", warm: "#8ac850", path: "#e2d0a0", shore: "#f0e2b0", rock: "#6a8a6a" }, flowers: ["#ff5a6a", "#ffd24a", "#ffffff", "#ff9ad0"], bush: ["#1f7a4a", "#2f9a5a", "#c43a4a"], leaves: ["#ff9a9a", "#a8ff8a", "#8affc0"],
    houses: [[-40, 18, 0.4, 0], [40, 20, 1.2, 1], [-12, 6, 2, 2]], lakes: [[-34, -12, 0.24], [48, -8, 0.16]], groves: [[-60, 6, 7, 5], [58, 4, 8, 6], [8, -34, 9, 8], [-24, -46, 7, 5]], things: [["present1", 4, 60, 5.6, 20], ["present0", 44, -28, 2, 60], ["present2", -52, 38, 2.2, 10]],
  },
  orange: {
    paint: { deep: "#8a4a24", mid: "#dc8a3c", light: "#ffc870", warm: "#f0a850", path: "#f0d8a8", shore: "#f4dcae", rock: "#9a6a4a" }, flowers: ["#ffffff", "#ff7a5a", "#ffd24a", "#7ad0ff"], bush: ["#4a7a3a", "#7a8a3a", "#b0582a"], leaves: ["#ffc06a", "#e0d060", "#90c890"],
    lakes: [[40, -30, 0.2]], groves: [[-58, -20, 6, 4], [66, 0, 6, 4], [-6, -56, 7, 5]], things: spread(18),
  },
  honey: { paint: { deep: "#7a3a1c", mid: "#d8813a", light: "#f8c070", path: "#f0d0a0" }, houses: [], lakes: [[-24, -10, 0.24]], hills: [[4, 58, 0.36, 7], [-46, 34, 0.26, 5], [48, 30, 0.28, 5], [62, -26, 0.3, 6], [-60, -20, 0.3, 6]], groves: [] },
  sea: { paint: { deep: "#3a78b0", mid: "#8acbe8", light: "#e4f8ff" }, houses: [], lakes: [[-24, 12, 0.36]], leaves: ["#8fe4ff", "#a8f0ff", "#c4e0ff"], groves: [[20, 60, 8, 6]], ring: true },
  autumn: { paint: { deep: "#1f5a3a", mid: "#4a9a4a", light: "#9cd060" }, houses: [], lakes: [], leaves: ["#8aff8a", "#a8ff9a", "#8affb0"], groves: Array.from({ length: 15 }, (_, i): [number, number, number, number] => [((i * 137.5) % 180) - 90, -50 + ((i * 53) % 130), 9, 7]) },
  farm: { paint: { deep: "#94651a", mid: "#e2b437", light: "#f7de7e" }, houses: [], lakes: [[20, 0, 0.2]], groves: [[-30, 40, 8, 5]], things: [["land0", 88, 24, 2.6, 0, 6], ["land1", -90, -14, 2, 90, 6]] },
  race: { paint: { deep: "#80521a", mid: "#d9a52c", light: "#f3d168" }, houses: [], lakes: [], groves: [], things: Array.from({ length: 22 }, (_, i) => ["icechunk", ((i * 137.5) % 180) - 90, -40 + ((i * 53) % 120), 2.6 + (i % 4) * 1.3, i * 60]) },
  tree: { houses: [], lakes: [[-30, -16, 0.22]], groves: [[44, 20, 8, 5], [-50, 30, 7, 5]], things: [["star", 2, 66, 4.6, 0, 1.0]] },
};
const FIRES: [number, number, number][] = [[-30, 27, 8], [42, 25, 8], [9, 45, 7], [84, -8, 7]];

/** Changes planet 1 into another planet, before the world is built. */
function dress(name: string) {
  const l: Look = LOOKS[name] ?? {}; Object.assign(pink, first, { kids: [] }); Object.assign(PAINT.pink, firstPaint, l.paint); Object.assign(GROWTH.pink, firstGrowth, l.flowers && { flowers: l.flowers }, l.bush && { bush: l.bush });
  if (l.houses) pink.houses = l.houses.map(([lon, lat, turn, skin]) => ({ dir: at(lon, lat), turn, skin }));
  if (l.lakes) pink.lakes = l.lakes.map(([lon, lat, angle]) => ({ dir: at(lon, lat), angle }));
  if (l.hills) pink.bumps = l.hills.map(([lon, lat, angle, height]) => ({ dir: at(lon, lat), angle, height }));
  if (l.groves) pink.trees = l.groves.flatMap(([lon, lat, wide, count]) => Array.from({ length: count }, (_, i) => { const r = wide * Math.sqrt((i + 0.4) / count), a = i * 2.4 + lon; return { dir: at(lon + (r * Math.cos(a)) / Math.cos((lat * Math.PI) / 180), lat + r * Math.sin(a)), scale: 1.2 * (1 - 0.4 * Math.sqrt(i / count)) }; }));
}
/** What the scene does not know: coloured leaves, a ring, and large single things. */
function decorate(name: string) {
  const l = LOOKS[name] ?? {}, c = new Color(); props.clear();
  if (l.leaves) world.traverse((o) => { if (o instanceof InstancedMesh) l.leaves!.forEach((leaf, k) => { if (o.geometry === geometryOf(`tree${k}`) || o.geometry === geometryOf(`tree${k}far`)) for (let i = 0; i < o.instanceMatrix.count; i++) o.setColorAt(i, c.set(leaf)); }); });
  for (const [model, lon, lat, size, turn = 0, high = -0.05, lean = 0] of l.things ?? []) {
    const up = at(lon, lat), o = thing(model); o.position.set(...add(surfacePoint(pink, up), up, high * (high > 0 ? size / 2 : 1))); o.scale.setScalar(size);
    o.quaternion.setFromUnitVectors(new Vector3(0, 1, 0), new Vector3(...up)).multiply(new Quaternion().setFromEuler(new Euler(lean, (turn * Math.PI) / 180, 0))); props.add(o);
  }
  if (l.ring) {
    const ring = new Mesh(new RingGeometry(18.8, 23.2, 96), new ShaderMaterial({ side: DoubleSide, transparent: true, toneMapped: false, vertexShader: "varying vec3 q; void main() { q = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }",
      fragmentShader: "varying vec3 q; void main() { float r = length(q); float line = .75 + .25 * sin(r * 5.) * sin(r * 2.3); gl_FragColor = vec4(vec3(.55, .78, .95) * line, smoothstep(18.8, 19.2, r) * smoothstep(23.2, 22.8, r) * .85); }" }));
    ring.rotation.set(-1.25, 0.22, 0); props.add(ring);
  }
}

/** A whole planet on a clear ground. The picture is three globe radii wide. */
const globe = (name: string, mode: "burning" | "saved" | "dark"): Recipe => ({
  size: [900, 900], seconds: mode === "burning" ? 2 : 1, only: ["globe", "fx", "props"], place: name, night: mode === "dark" ? 0.6 : 1,
  make() {
    const s = blank(), l = LOOKS[name], [lon, lat] = l.eye ?? [8, -6]; children([]); s.rocket.pos = AWAY; decorate(name);
    view.eye = scale(at(lon, lat), 90); view.at = [0, 0, 0]; view.up = [0, 1, 0]; view.fov = (2 * Math.atan(24 / 90) * 180) / Math.PI;
    if (mode === "burning") s.fires = (l.fires ?? FIRES).map(([x, y, size]) => fire(x, y, size));
    if (mode === "saved") s.party = 1;
    return s;
  },
});
for (const name of Object.keys(LOOKS)) for (const mode of ["burning", "saved", "dark"] as const) if (mode === "dark" || !/^p\d/.test(name)) RECIPES[`${name}-${mode}`] = globe(name, mode);

/** The ice planet is finished: its pictures show the real one, with the village at the frozen lake. */
for (const mode of ["burning", "saved", "dark"] as const) RECIPES[`ice-${mode}`] = {
  size: [900, 900], seconds: mode === "burning" ? 2 : 1, only: ["globe", "fx", "props"], hide: ["arrow"], on: ice, grow: 1.6, gain: { dark: 1.2, burning: 1.6, saved: 2.3 }[mode], tint: mode === "saved" ? [1.02, 1.24, 0.98] : undefined, night: mode === "dark" ? 0.6 : 1,
  make() {
    const s = blank(); children([]); s.rocket.pos = AWAY; view.eye = scale(at(6, 77), 90); view.at = [0, 0, 0]; view.up = at(6, -6); view.fov = (2 * Math.atan(24 / 90) * 180) / Math.PI;
    if (mode !== "saved") s.opening = { pos: surfacePoint(ice, at(12, 44)), normal: at(12, 44), smoke: 0, open: 0, glow: surfacePoint(ice, at(12, 44)), bubbles: 0.5 };
    if (mode === "burning") s.fires = [fire(-26, 16, 9), fire(38, 18, 9), fire(-66, 44, 8), fire(120, 50, 7)];
    if (mode === "saved") s.party = 1;
    return s;
  },
};

/** One low key light: the side away from it sinks into blue shade. A planet that nobody has reached yet sleeps in the dark. */
function shadePlanet(image: ImageData, night: number, gain = 1, light: V3 = [1, 1, 1]) {
  const { data, width: w, height: h } = image, r = w / 3;
  for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i += 4) {
    const k = Math.min(1, Math.max(0, 0.5 + ((x - w / 2) * -0.5 + (y - h / 2) * -0.86) / r / 1.7)), t = k * k * (3 - 2 * k), hot = Math.min(1, Math.max(0, (data[i] - data[i + 2] - 90) / 70)) * (night < 1 ? 0 : 1);
    const gray = data[i] * 0.3 + data[i + 1] * 0.55 + data[i + 2] * 0.15, tint = [0.5, 0.5, 0.74];
    for (let c = 0; c < 3; c++) { const raw = Math.min(255, 255 * light[c] * (1 - (1 - data[i + c] / 255) ** gain)), base = night < 1 ? raw * 0.6 + gray * 0.4 : raw, low = tint[c]; data[i + c] = Math.min(255, base * (hot + (1 - hot) * (low + (1.06 - low) * t)) * night * (night < 1 ? [0.62, 0.72, 1.25][c] : 1)); }
    const rim = Math.hypot(x - w / 2, y - h / 2) / w; if (rim > 0.44) data[i + 3] *= Math.max(0, 1 - (rim - 0.44) / 0.055); // nothing ends in a straight line at the edge
    if (gain > 1 && rim > 0.34 && data[i + 3] < 235) data[i + 3] *= Math.max(0, 1 - (rim - 0.34) / 0.13) ** 1.5; // the haze around the ice planet is wide
    if (night < 1) data[i + 3] *= 1 - 0.55 * Math.max(0, Math.min(1, (Math.hypot(x - w / 2, y - h / 2) / r - 1.02) / 0.1)) * (data[i + 3] < 200 ? 1 : 0);
  }
}

// ------------------------------------------------------------ what to do after a loss
/** The rocket sprays a fire beside a house. In the second picture the fire is nearly out. */
const spray = (size: number, wet: number, seconds: number): Recipe => ({
  size: [720, 720], seconds, hide: ["decals"],
  make() {
    const s = blank(), g = ground(15, 2, 0), f = fire(24, 12, size, wet); children([]);
    view.eye = g.at(0.6, 3.9, -4.6); view.at = g.at(0.6, 1.9, 3); view.up = g.up; view.fov = 46;
    f.pos = g.at(2.1, 0, 1.6); f.normal = g.up; s.fires = [f];
    const hero = point(0.3, 0.44, 6.6); rocketAt(s, hero, toward(hero, 0.86, 0.5, -0.1), toward(hero, 0, 0.1, 1));
    s.jet = { ...s.jet, on: true, to: f.pos, hit: f.normal, aim: f.pos }; return s;
  },
});
/** The tank fills over the lake: water rises to the rocket. */
const drink: Recipe = {
  size: [720, 720], seconds: 1.4, hide: ["decals"],
  make() {
    const s = blank(), g = ground(-38, 0, 20); children([]);
    view.eye = g.at(0, 3.6, -7.5); view.at = g.at(0, 1.9, 2); view.up = g.up; view.fov = 38;
    const hero = point(0.5, 0.36, 7.4), low = g.at(-0.6, -0.3, 0); s.tank = 1; rocketAt(s, hero, toward(hero, 0.12, 1, 0), toward(hero, 0, 0.1, 1));
    s.jet = { ...s.jet, on: true, from: low, to: add(hero, g.up, -0.5), hit: g.up, aim: hero }; return s;
  },
};
/** The egg runs its horns into the floating rock, and then the wheel flies at it. */
const boss = (part: "bonk" | "throw"): Recipe => ({
  size: [720, 720], seconds: 0.9, hide: ["halos"],
  make() {
    const s = blank(); s.phase = "boss"; children([]); s.rocket.pos = AWAY;
    s.boss = { id: "egg", pos: [0, 0, -5.4], nose: [0, 0, 1], act: "open", t: 0.2, len: 4, stage: 0, v: {} }; s.things = [float("land", [0, 0.3, -2.2], 1.7, 1)]; s.rocket.speed = 4;
    if (part === "bonk") {
      view.eye = [11.5, 2.4, 3]; view.at = [0, 0.75, -2.15]; view.up = [0, 1, 0]; view.fov = 43; const hero: V3 = [0.4, 0.5, 0.35]; rocketAt(s, hero, [0.1, 1, 0.12], [1, 0, 0.1]);
    } else {
      view.eye = [6.6, 2.6, 7.6]; view.at = [-0.2, 0.3, -2.6]; view.up = [0, 1, 0]; view.fov = 37;
      const hero = point(0.24, 0.74, 7); rocketAt(s, hero, toward(hero, 0.62, 0.42, -0.7), toward(hero, -0.2, 0.3, 1)); 
      const o = thing("wheel"), p = point(0.36, 0.43, 6.4), to = toward(p, 0.35, 0.5, 1); o.position.set(...p); o.scale.setScalar(0.95); o.quaternion.setFromUnitVectors(new Vector3(0, 0, 1), new Vector3(...to)); props.clear(); props.add(o);
    }
    return s;
  },
  then: part === "bonk" ? (s) => { for (const e of ["pickup", "bump"] as const) scene.event(e === "bump" ? { e, pos: [0.8, 1.4, -3] } : { e, kind: "land", pos: [0.8, 1.6, -2.9] }, s); } : undefined,
});
Object.assign(RECIPES, { "try-spray": spray(4.2, 0, 0.75), "try-spray-low": spray(1, 1, 2), "try-lake": drink, "try-bonk": boss("bonk"), "try-throw": boss("throw") });

// ------------------------------------------------------------ what to do now, at the start of each part
RECIPES["do-climb"] = {
  size: [720, 720], seconds: 0.9, hide: ["halos"],
  make() {
    const s = blank(); s.phase = "climb"; children([]); s.rocket.pos = AWAY; s.climb = 0.7;
    view.eye = [0, 60, 12]; view.at = [0, 61, 0]; view.up = [0, 1, 0]; view.fov = 40;
    const hero = point(0.3, 0.68, 7.4); rocketAt(s, hero, toward(hero, 0.62, 0.78, -0.1), toward(hero, -0.2, 0.15, 1));
    const put = (name: string, x: number, y: number, far: number, size: number, near: V3) => { const o = thing(name), p = point(x, y, far); o.position.set(...p); o.scale.setScalar(size); o.quaternion.setFromUnitVectors(new Vector3(0, 0, 1), new Vector3(...toward(p, ...near))); props.add(o); };
    props.clear(); put("wheel", 0.66, 0.27, 7, 1.02, [-0.3, -0.3, 1]); put("star", 0.86, 0.58, 8, 0.8, [-0.2, 0.1, 1]); put("ornament0", 0.24, 0.17, 9, 0.8, [0.2, 0.2, 1]);
    return s;
  },
  then: (s) => scene.event({ e: "pickup", kind: "wheel", pos: point(0.64, 0.3, 7.6) }, s),
};
/** The climb, on every planet: the big monster sleeps in the way. Then its eyes are open, and the rocket flies around it. */
const sleeper = (awake: boolean): Recipe => ({
  size: [720, 720], seconds: 0.9, hide: ["halos", "children"],
  make() {
    const s = blank(); s.phase = "climb"; children([]); s.climb = 0.7; props.clear();
    // From behind and below the rocket, as in the game: so its face shows.
    view.eye = [0, 52.6, 8.2]; view.at = [0, 62, -0.6]; view.up = [0, 0.7, 0.72]; view.fov = 40;
    const hero = awake ? point(0.82, 0.47, 7) : point(0.40, 0.76, 6.6); rocketAt(s, hero, toward(hero, awake ? -0.14 : 0.05, 1, 0.05), toward(hero, awake ? -0.1 : 0.1, 0.1, 1));
    s.things = [{ ...float("monster", point(awake ? 0.40 : 0.48, awake ? 0.47 : 0.36, 11.4), 2.05), alert: awake ? 1 : 0 }];
    return s;
  },
});
RECIPES["do-wake"] = sleeper(false); RECIPES["do-wake-low"] = sleeper(true);
RECIPES["do-cave"] = {
  size: [720, 720], seconds: 2.4, hide: ["decals", "arrow"],
  make() {
    const s = blank(), dir = norm(pink.opening.dir), pos = surfacePoint(pink, dir), g = ground(178, 14, 0); children([]);
    s.opening = { pos, normal: dir, smoke: 1, open: 1 };
    view.eye = add(add(add(pos, g.ahead, -9.2), g.up, 5.4), g.right, 1.6); view.at = add(add(pos, g.up, 1.9), g.ahead, 1); view.up = g.up; view.fov = 45;
    const hero = point(0.3, 0.6, 6); rocketAt(s, hero, toward(hero, 0.62, 0.62, -0.5), toward(hero, -0.2, 0.3, 1)); return s;
  },
};
RECIPES["do-give"] = {
  size: [720, 720], seconds: 0.9, hide: ["decals"],
  make() {
    const s = blank(), g = ground(12, -1, 0); s.party = 0;
    view.eye = g.at(0, 2.3, -5.2); view.at = g.at(0, 1.45, 1); view.up = g.up; view.fov = 40;
    children([{ lon: 15.4, lat: -0.5, to: view.eye, body: 0, color: 1, act: "cheer", size: 1.9 }]);
    const hero = point(0.27, 0.36, 5.4), box = point(0.5, 0.47, 5), o = thing("present1"); rocketAt(s, hero, toward(hero, 0.5, 0.86, 0), toward(hero, 0, 0.2, 1));
    o.position.set(...box); o.scale.setScalar(0.62); o.up.set(...g.up); o.lookAt(...view.eye); props.clear(); props.add(o); return s;
  },
};
/** The face over the arrow to a child. */
RECIPES["kid"] = {
  size: [600, 600], seconds: 0.7, only: ["kids"],
  make() {
    const s = blank(), g = ground(0, 0, 0); children([{ lon: 0, lat: 0, to: g.at(0.4, 1, -8), body: 0, color: 1, act: "cheer", size: 2 }]);
    view.eye = g.at(0.3, 1.5, -9); view.at = g.at(0, 1.05, 0); view.up = g.up; view.fov = 19; return s;
  },
};
/** The picture for the home screen: few large things, because it is 1 cm wide there. */
RECIPES["icon"] = {
  size: [1024, 1024], seconds: 0.8, hide: ["decals"],
  make() {
    const s = blank(), g = ground(9, 6, 0), f = fire(24, 12, 4.6); children([]);
    view.eye = g.at(-0.4, 4.6, -4); view.at = g.at(-0.4, 2.4, 3); view.up = norm(add(g.up, g.right, 0.16)); view.fov = 42;
    f.pos = g.at(2.1, 0, 3.4); f.normal = g.up; s.fires = [f];
    const hero = point(0.4, 0.6, 3.9); rocketAt(s, hero, toward(hero, 0.5, 0.86, 0), toward(hero, -0.1, 0.1, 1));
    s.jet = { ...s.jet, on: true, to: f.pos, hit: f.normal, aim: f.pos }; return s;
  },
};
/** The face of the boss, as in the game. */
RECIPES["boss-egg"] = {
  size: [900, 900], seconds: 1, only: ["egg boss"],
  make() {
    const s = blank(); s.phase = "boss"; children([]); s.rocket.pos = [-2, 1, 40];
    s.boss = { id: "egg", pos: [0, 0, 0], nose: [0, 0, 1], act: "idle", t: 0.3, len: 3, stage: 0, v: {} };
    view.eye = [-1.6, 0.9, 16]; view.at = [0.05, 0.5, 0]; view.up = [0, 1, 0]; view.fov = 31; return s;
  },
};

// ------------------------------------------------------------ the same steps on the ice planet
const cold = (recipe: Omit<Recipe, "size" | "on">): Recipe => ({ size: [720, 720], on: ice, ...recipe, /* The village needs its children while it is built. The pictures have their own. */ hide: ["children", ...(recipe.hide ?? [])] });
/** Puts one model into the picture. `near` is where its front looks: right, up, toward the eye. */
const put = (name: string, x: number, y: number, far: number, size: number, near: V3) => {
  const o = thing(name), p = point(x, y, far); o.position.set(...p); o.scale.setScalar(size); o.quaternion.setFromUnitVectors(new Vector3(0, 0, 1), new Vector3(...toward(p, ...near))); props.add(o);
};
const icySpray = (size: number, wet: number, seconds: number): Recipe => cold({
  seconds, hide: ["decals"],
  make() {
    const s = blank(), g = ground(18, 9, 0), f = fire(24, 12, size, wet); children([]);
    view.eye = g.at(0.6, 3.9, -4.6); view.at = g.at(0.6, 1.9, 3); view.up = g.up; view.fov = 46;
    f.pos = g.at(2.1, 0, 1.6); f.normal = g.up; s.fires = [f];
    const hero = point(0.3, 0.44, 6.6); rocketAt(s, hero, toward(hero, 0.86, 0.5, -0.1), toward(hero, 0, 0.1, 1));
    s.jet = { ...s.jet, on: true, to: f.pos, hit: f.normal, aim: f.pos }; return s;
  },
});
/** The thin place in the frozen lake: flame works on it, and then the way in is open. */
const lake = (open: number): Recipe => cold({
  seconds: open < 1 ? 1.1 : 2, hide: ["decals", "arrow"],
  make() {
    const s = blank(), g = ground(10, 62, 180), pos = g.at(0, 0, 0); children([]);
    s.opening = { pos, normal: g.up, smoke: 0.2, open, glow: pos, bubbles: 1 };
    view.eye = g.at(0.6, 5.6, -7.2); view.at = g.at(0.2, 1.2, 0.8); view.up = g.up; view.fov = 40;
    const hero = point(open < 1 ? 0.3 : 0.27, open < 1 ? 0.4 : 0.34, 6.8); rocketAt(s, hero, open < 1 ? toward(hero, 0.8, 0.56, -0.1) : toward(hero, 0.62, -0.62, -0.4), toward(hero, 0, 0.1, 1));
    if (open < 1) s.jet = { ...s.jet, on: true, kind: "fire", to: pos, hit: g.up, aim: pos }; return s;
  },
});
/** The letters: water into an eye, and then the star at the stalk that stretches. */
const word = (part: "eyes" | "cut"): Recipe => cold({
  seconds: 0.9, hide: ["halos"],
  make() {
    const s = blank(), v = { side: 1, locked: 0, eyeL: 0.4, eyeR: 0.5, shutL: 0, shutR: 0, lx: -2.95, ly: 3.4, rx: 1, ry: 3.4, cx: -2.95, cy: 2.7, fake: 0, loose: 0, order: 0, was: 0, umbrella: 0, react: 0, wrong: 0 };
    s.phase = "boss"; children([]); s.rocket.speed = 4;
    s.boss = { id: "letters", pos: [0, 0.4, -9], nose: [0, 0, 1], act: part === "eyes" ? "sign" : "stuck", t: 0.3, len: 4, stage: 0, v };
    view.eye = [-0.6, 1.6, 6.4]; view.at = [-0.6, 1.9, -9]; view.up = [0, 1, 0]; view.fov = 40;
    const hero = point(0.8, 0.8, 8.4); rocketAt(s, hero, toward(hero, -0.5, 0.8, -0.3), toward(hero, 0, 0.2, 1));
    if (part === "eyes") { const eye: V3 = [v.rx, 0.4 + v.ry, -7.8]; s.jet = { ...s.jet, on: true, to: eye, hit: [0, 0, 1], aim: eye }; }
    else { props.clear(); put("star", 0.42, 0.46, 9.5, 1.05, [0.2, 0.2, 1]); }
    return s;
  },
});
Object.assign(RECIPES, {
  "ice-try-spray": icySpray(4.2, 0, 0.75), "ice-try-spray-low": icySpray(1, 1, 2), "ice-do-melt": lake(0.45), "ice-do-cave": lake(1), "ice-try-eyes": word("eyes"), "ice-try-cut": word("cut"),
  "ice-try-lake": cold({
    seconds: 1.4, hide: ["decals"],
    make() {
      const s = blank(), g = ground(-16, 37, 20); children([]);
      view.eye = g.at(0, 3.9, -7.5); view.at = g.at(0, 1.7, 2); view.up = g.up; view.fov = 38;
      const hero = point(0.5, 0.36, 7.4), low = g.at(-0.3, -0.3, 0); s.tank = 1; rocketAt(s, hero, toward(hero, 0.12, 1, 0), toward(hero, 0, 0.1, 1));
      s.jet = { ...s.jet, on: true, from: low, to: add(hero, g.up, -0.5), hit: g.up, aim: hero }; return s;
    },
  }),
  "ice-do-climb": cold({
    seconds: 0.9, hide: ["halos"],
    make() {
      const s = blank(); s.phase = "climb"; children([]); s.rocket.pos = AWAY; s.climb = 0.7;
      view.eye = [0, 60, 12]; view.at = [0, 61, 0]; view.up = [0, 1, 0]; view.fov = 40;
      const hero = point(0.3, 0.68, 7.4); rocketAt(s, hero, toward(hero, 0.62, 0.78, -0.1), toward(hero, -0.2, 0.15, 1));
      props.clear(); put("star", 0.66, 0.27, 7, 1.1, [-0.2, -0.2, 1]); put("wheel", 0.87, 0.58, 8.6, 0.7, [-0.3, 0.1, 1]); put("ornament0", 0.24, 0.17, 9, 0.8, [0.2, 0.2, 1]);
      return s;
    },
    then: (s) => scene.event({ e: "pickup", kind: "star", pos: point(0.64, 0.3, 7.6) }, s),
  }),
  "ice-do-chunk": cold({
    seconds: 0.9, hide: ["halos"],
    make() {
      const s = blank(); s.phase = "climb"; children([]); s.climb = 0.7;
      view.eye = [0, 60, 12]; view.at = [0, 61, 0]; view.up = [0, 1, 0]; view.fov = 40;
      const hero = point(0.27, 0.72, 7.4), block = point(0.64, 0.33, 8); rocketAt(s, hero, toward(hero, 0.62, 0.72, -0.1), toward(hero, -0.2, 0.15, 1));
      s.things = [float("icechunk", block, 1.5)]; s.jet = { ...s.jet, on: true, kind: "fire", to: block, hit: toward(block, -0.6, -0.6, 0.3), aim: block }; s.jet.to = add(block, toward(block, -0.6, -0.6, 0.1), 1.3); return s;
    },
  }),
  "ice-do-flood": cold({
    seconds: 1.4, hide: ["decals"],
    make() {
      const s = blank(), [x, y, z] = ice.inside.falls!.pos; s.phase = "inside"; children([]); s.falls = 0;
      s.fires = [{ id: 1, pos: [...ice.inside.fires[0].pos], normal: [0, 1, 0], size: 4, wet: 0, miss: 0 }];
      view.eye = [x - 4.6, y + 4.2, z + 12]; view.at = [x - 1.4, y + 3, z]; view.up = [0, 1, 0]; view.fov = 42;
      const hero = point(0.34, 0.56, 7); rocketAt(s, hero, toward(hero, 0.7, 0.6, -0.4), toward(hero, 0, 0.1, 1)); const to: V3 = [x - 0.3, y + 2.4, z + 0.9];
      s.jet = { ...s.jet, on: true, kind: "fire", to, hit: [0, 0, 1], aim: to }; return s;
    },
  }),
  "ice-do-give": cold({
    seconds: 0.9, hide: ["decals"],
    make() {
      const s = blank(), g = ground(3, 30, 180); s.party = 0;
      view.eye = g.at(0, 2.3, -5.2); view.at = g.at(0, 1.45, 1); view.up = g.up; view.fov = 40;
      children([{ lon: -0.9, lat: 29.5, to: view.eye, body: 1, color: 2, act: "cheer", size: 1.9 }]);
      const hero = point(0.27, 0.36, 5.4), box = point(0.5, 0.47, 5), o = thing("present1"); rocketAt(s, hero, toward(hero, 0.5, 0.86, 0), toward(hero, 0, 0.2, 1));
      o.position.set(...box); o.scale.setScalar(0.62); o.up.set(...g.up); o.lookAt(...view.eye); props.clear(); props.add(o); return s;
    },
  }),
  /** The face of the boss, as in the game. */
  "boss-letters": cold({
    size: [900, 900], seconds: 1.2, only: ["letters boss"],
    make() {
      const s = blank(); s.phase = "boss"; children([]); s.rocket.pos = [-1, 1, 40];
      s.boss = { id: "letters", pos: [0, 0, 0], nose: [0, 0, 1], act: "sign", t: 0.1, len: 3, stage: 0, v: { side: 0, locked: 0, eyeL: 0, eyeR: 0, shutL: 0, shutR: 0, lx: -2.95, ly: 3.4, rx: 1, ry: 3.4, cx: 0, cy: 0, fake: 0, loose: 0, order: 0, was: 0, umbrella: 0, react: 0, wrong: 0 } };
      view.eye = [-1.1, 1.6, 20]; view.at = [-0.95, 1.35, 0]; view.up = [0, 1, 0]; view.fov = 28; return s;
    },
  } as Omit<Recipe, "size" | "on">),
});

/** In a cave: the rocket sprays the fire that was hidden. The eye is `off` from the fire. */
const inCave = (on: PlaceDef, size: number, wet: number, off: V3, more: (s: LevelState) => void = () => {}): Recipe => ({
  size: [720, 720], on, seconds: wet ? 2 : 1.2, hide: ["children", "decals"],
  make() {
    const s = blank(), spot = on.inside.fires[0].pos; s.phase = "inside"; children([]);
    const f: Fire = { id: 1, pos: [...spot], normal: [0, 1, 0], size, wet, miss: 0 }; s.fires = [f]; more(s);
    view.eye = add(spot, off); view.at = add(spot, [-1.7, 1.9, 0]); view.up = [0, 1, 0]; view.fov = 44;
    const hero = point(0.27, 0.42, 6.6); rocketAt(s, hero, toward(hero, 0.86, 0.5, -0.1), toward(hero, 0, 0.1, 1));
    s.jet = { ...s.jet, on: true, to: f.pos, hit: f.normal, aim: f.pos }; return s;
  },
});
const melted = (s: LevelState) => { s.falls = 1; };
Object.assign(RECIPES, { "ice-do-wash": inCave(ice, 4.4, 0, [-2.6, 4.6, 11], melted), "ice-do-wash-low": inCave(ice, 1, 1, [-2.6, 4.6, 11], melted) });

// ------------------------------------------------------------ the same steps on the red planet
const warm = (recipe: Omit<Recipe, "size" | "on">): Recipe => ({ size: [720, 720], on: red, ...recipe, hide: ["children", ...(recipe.hide ?? [])] });
/** `breath` 1: it breathes out and the flames stand tall. -1: it breathes in and they duck. */
const dusty = (size: number, wet: number, seconds: number, breath: number, water = true): Recipe => warm({
  seconds, hide: ["decals"],
  make() {
    const s = blank(), g = ground(-3, 3, 10), f = fire(0, 0, size, wet); children([]); s.breath = breath;
    view.eye = g.at(0.6, 3.9, -4.6); view.at = g.at(0.6, 1.9, 3); view.up = g.up; view.fov = 46;
    f.pos = g.at(2.1, 0, 1.6); f.normal = g.up; s.fires = [f];
    const hero = point(0.3, water ? 0.44 : 0.36, 6.6); rocketAt(s, hero, water ? toward(hero, 0.86, 0.5, -0.1) : toward(hero, 0.25, 0.96, 0), toward(hero, 0, 0.1, 1));
    if (water) s.jet = { ...s.jet, on: true, to: f.pos, hit: f.normal, aim: f.pos }; return s;
  },
});
/** The mouth of the sleeping animal: shut while it breathes out, wide open when it breathes in. */
const yawn = (open: number): Recipe => warm({
  seconds: 1.6, hide: ["decals", "arrow"],
  make() {
    const s = blank(), gate = surfacePoint(red, red.opening.gate!), up = norm(gate), pos = add(surfacePoint(red, norm(red.opening.dir)), norm(red.opening.dir), 2.3); children([]);
    const d = add(pos, gate, -1), ahead = norm(add(d, up, -(d[0] * up[0] + d[1] * up[1] + d[2] * up[2]))), right = norm(cross(ahead, up));
    s.breath = open ? -1 : 0.9; s.opening = { pos, normal: scale(ahead, -1), smoke: open ? 0 : 1, open };
    view.eye = add(add(add(gate, ahead, -9.5), up, 4.6), right, -1.5); view.at = add(add(pos, up, 0.4), ahead, -1); view.up = up; view.fov = 44;
    const hero = open ? point(0.34, 0.6, 7.6) : point(0.17, 0.66, 7.4); rocketAt(s, hero, open ? toward(hero, 0.6, 0.35, -0.75) : toward(hero, 0.2, 0.96, -0.1), toward(hero, -0.2, 0.3, 1)); return s;
  },
});
const vane = (v: Record<string, number> = {}) => ({ side: 0, locked: 0, tx: 0, ty: 0, wet: 0, hx: 0, hy: 2.35, bands: 3, dim: 0, fake: 0, hide: 0, react: 0, wrong: 0, ...v });
/** The unicorn: water meets its wheel of fire, water on the horn, and how it hides while water runs at it. */
const star = (part: "meet" | "horn" | "calm" | "calm-low"): Recipe => warm({
  seconds: part === "horn" ? 1.4 : part === "calm" ? 3.2 : 1, hide: ["halos", "decals"],
  make() {
    const s = blank(), act = { meet: "idle", horn: "perch", calm: "idle", "calm-low": "sign" }[part]; s.phase = "boss"; children([]); s.rocket.speed = 4;
    const at: V3 = [0, part === "horn" ? 0.82 : 1.1, -9]; s.boss = { id: "unicorn", pos: at, nose: [0, 0, 1], act, t: 0.6, len: 4, stage: 0, v: vane(part === "meet" ? { wet: 0.5 } : part === "horn" ? { wet: 1 } : { hide: part === "calm" ? 1 : 0, tx: 60 }) };
    view.eye = [-0.6, 2.3, 8]; view.at = [part === "meet" ? -0.9 : -1.3, 1.4, -9]; view.up = [0, 1, 0]; view.fov = part === "meet" ? 33 : 31;
    const hero = part === "meet" ? point(0.13, 0.74, 9.6) : point(0.24, 0.76, 8.8); rocketAt(s, hero, part === "calm-low" ? toward(hero, 0.1, 1, -0.1) : part === "meet" ? toward(hero, 0.8, 0.6, -0.1) : toward(hero, 0.6, 0.75, -0.3), toward(hero, 0, 0.2, 1));
    if (part === "meet") { const to = point(0.72, 0.69, 11.4), edge = add(to, toward(to, -0.8, 0.3, 0.6), 1); s.shots = [{ id: 7, kind: "rainbow", pos: to, vel: [0, 0, 0], mine: false, r: 0.95, left: 0.75 }]; s.jet = { ...s.jet, on: true, to: edge, hit: toward(to, -0.8, 0.3, 0.6), aim: edge }; }
    if (part === "horn") { const to: V3 = [at[0], at[1] + 2.35, at[2]]; s.jet = { ...s.jet, on: true, to, hit: [0, 0, 1], aim: to }; }
    if (part === "calm") { const to: V3 = [0, 1.2, -7.6]; s.jet = { ...s.jet, on: true, to, hit: [0, 0, 1], aim: to }; }
    return s;
  },
});
const sky = (make: (s: LevelState) => void, then?: Recipe["then"]): Recipe => warm({
  seconds: 0.9, hide: ["halos"], then,
  make() { const s = blank(); s.phase = "climb"; children([]); s.climb = 0.7; view.eye = [0, 60, 12]; view.at = [0, 61, 0]; view.up = [0, 1, 0]; view.fov = 40; props.clear(); make(s); return s; },
});
Object.assign(RECIPES, {
  "red-try-spray": dusty(4.2, 0, 0.75, 0.4), "red-try-spray-low": dusty(1, 1, 2, -0.6),
  // Let go, and the flames duck. Now one splash.
  "red-do-breath": dusty(4.4, 0, 4, 1, false), "red-do-breath-low": dusty(1.7, 0.4, 1.6, -1),
  "red-do-gate": yawn(0), "red-do-cave": yawn(1),
  "red-do-wash": inCave(red, 4.4, 0, [-2.6, 4.6, 11]), "red-do-wash-low": inCave(red, 1, 1, [-2.6, 4.6, 11]),
  "red-try-meet": star("meet"), "red-try-horn": star("horn"), "red-do-calm": star("calm"), "red-do-calm-low": star("calm-low"),
  "red-try-lake": warm({
    seconds: 1.4, hide: ["decals"],
    make() {
      const s = blank(), g = ground(-30, -37, 20); children([]);
      view.eye = g.at(0, 3.9, -7.5); view.at = g.at(0, 1.7, 2); view.up = g.up; view.fov = 38;
      const hero = point(0.5, 0.36, 7.4), low = g.at(-0.3, -0.3, 0); s.tank = 1; rocketAt(s, hero, toward(hero, 0.12, 1, 0), toward(hero, 0, 0.1, 1));
      s.jet = { ...s.jet, on: true, from: low, to: add(hero, g.up, -0.5), hit: g.up, aim: hero }; return s;
    },
  }),
  "red-do-climb": sky((s) => {
    const hero = point(0.3, 0.68, 7.4); rocketAt(s, hero, toward(hero, 0.62, 0.78, -0.1), toward(hero, -0.2, 0.15, 1));
    put("ornament0", 0.66, 0.27, 7, 1.15, [-0.1, 0.1, 1]); put("star", 0.87, 0.58, 8.6, 0.7, [-0.3, 0.1, 1]); put("wheel", 0.24, 0.17, 9, 0.8, [0.2, 0.2, 1]);
  }, (s) => scene.event({ e: "pickup", kind: "ornament", pos: point(0.64, 0.3, 7.6) }, s)),
  /** A lump in rainbow colours on the way: water on it shows what works on the boss. */
  "red-do-puff": sky((s) => {
    const hero = point(0.26, 0.74, 7.4), pos = point(0.64, 0.42, 8); rocketAt(s, hero, toward(hero, 0.62, 0.72, -0.1), toward(hero, -0.2, 0.15, 1));
    s.fires = [{ id: 1, pos, normal: [0, 0.42, 0.908], size: 3, wet: 0, miss: 0, adrift: true, rainbow: true }]; s.jet = { ...s.jet, on: true, to: pos, hit: toward(pos, -0.6, -0.6, 0.3), aim: pos };
  }),
  "red-do-give": warm({
    seconds: 0.9, hide: ["decals"],
    make() {
      const s = blank(), g = ground(0, 7, 0); s.party = 0;
      view.eye = g.at(0, 2.3, -5.2); view.at = g.at(0, 1.45, 1); view.up = g.up; view.fov = 40;
      children([{ lon: 3.6, lat: 7.6, to: view.eye, body: 1, color: 1, act: "cheer", size: 1.9 }]);
      const hero = point(0.27, 0.36, 5.4), box = point(0.5, 0.47, 5), o = thing("present1"); rocketAt(s, hero, toward(hero, 0.5, 0.86, 0), toward(hero, 0, 0.2, 1));
      o.position.set(...box); o.scale.setScalar(0.62); o.up.set(...g.up); o.lookAt(...view.eye); props.clear(); props.add(o); return s;
    },
  }),
  /** The face of the boss, as in the game. */
  "boss-unicorn": { ...warm({
    seconds: 1.2, only: ["unicorn boss"],
    make() {
      const s = blank(); s.phase = "boss"; children([]); s.rocket.pos = [0, 1, 40];
      s.boss = { id: "unicorn", pos: [0, 0, 0], nose: [0, 0, 1], act: "idle", t: 0.3, len: 3, stage: 0, v: vane() };
      view.eye = [0, 1.7, 20]; view.at = [0, 1.45, 0]; view.up = [0, 1, 0]; view.fov = 14.5; return s;
    },
  }), size: [900, 900] },
});
/** The real red planet, seen from over the sleeping head. */
for (const mode of ["burning", "saved", "dark"] as const) RECIPES[`red-${mode}`] = {
  size: [900, 900], seconds: mode === "burning" ? 2 : 1, only: ["globe", "fx", "props"], hide: ["arrow", "far sky"], on: red, grow: 1.5, gain: { dark: 2.6, burning: 1.6, saved: 2 }[mode], tint: mode === "saved" ? [1.14, 1.2, 0.72] : undefined, night: mode === "dark" ? 0.6 : 1,
  make() {
    const s = blank(); children([]); s.rocket.pos = AWAY; view.eye = scale(at(24, -14), 90); view.at = [0, 0, 0]; view.up = [0, 1, 0]; view.fov = (2 * Math.atan(24 / 90) * 180) / Math.PI;
    const pos = add(surfacePoint(red, norm(red.opening.dir)), norm(red.opening.dir), 2.3); s.breath = mode === "burning" ? 0.8 : 0;
    s.opening = { pos, normal: norm(add(surfacePoint(red, red.opening.gate!), pos, -1)), smoke: mode === "burning" ? 0.7 : 0, open: 0 };
    if (mode === "burning") s.fires = [fire(-30, 24, 9), fire(34, 26, 9), fire(2, 42, 8), fire(-4, -8, 8)];
    if (mode === "saved") s.party = 1;
    return s;
  },
};

// ------------------------------------------------------------ the same steps on the green planet
const garden = (recipe: Omit<Recipe, "size" | "on">): Recipe => ({ size: [720, 720], on: green, ...recipe, hide: ["children", ...(recipe.hide ?? [])] });
/** The giant present. `layers` say how far ribbon, paper and box are open. The eye stands before its front, beside the rocket. */
const parcel = (layers: V3, more: (s: LevelState, front: V3, hero: V3) => void, look: { smoke?: number; seconds?: number; eye?: V3; at?: V3; fov?: number; hero?: [number, number, number] } = {}, then?: Recipe["then"]): Recipe => garden({
  seconds: look.seconds ?? 1.2, hide: ["decals", "arrow", "mark", "pillar"], then,
  make() {
    const s = blank(), g = ground(0, 9, 0), dir = norm(green.opening.dir), front = g.at(0, 2, 0); children([]); props.clear();
    s.opening = { pos: surfacePoint(green, dir), normal: scale(dir, -1), smoke: look.smoke ?? 0.6, open: layers[2] >= 1 ? 1 : 0, layers };
    view.eye = g.at(...(look.eye ?? [-4.2, 6.4, -14.5])); view.at = g.at(...(look.at ?? [-0.3, 3.3, 2])); view.up = g.up; view.fov = look.fov ?? 40;
    const hero = point(...(look.hero ?? [0.24, 0.68, 7.6])); rocketAt(s, hero, toward(hero, 0.75, 0.6, -0.4), toward(hero, -0.1, 0.2, 1)); more(s, front, hero); return s;
  },
});
const jetTo = (s: LevelState, to: V3, kind: "water" | "fire") => { s.jet = { ...s.jet, on: true, kind, to, hit: norm(add(s.rocket.pos, to, -1)), aim: to }; };
const hoseV = (v: Record<string, number> = {}) => ({ ax: 0, ay: 1.7, tx: 0, ty: 1.7, mx: 0.1, my: 4.6, locked: 0, back: 0, gunk: 0, swell: 0, react: 0, wrong: 0, ...v });
/** The hose: a ball in its thin red line, or the rocket behind the ball, then the beam comes back, and water goes into the open nozzle until it swells up. The ball is at the origin's depth, because there the beam ends. */
const dragon = (part: "bend" | "back" | "behind" | "behind-back" | "nozzle" | "burst"): Recipe => garden({
  seconds: 1.2, hide: ["halos", "decals"], then: part.endsWith("back") ? (s) => scene.event({ e: "bump", pos: s.things[0].pos }, s) : undefined,
  make() {
    const s = blank(), wet = part === "nozzle" || part === "burst", back = part.endsWith("back"), pos: V3 = [0, -1.7, -6], ball: V3 = [2, 0.5, 0]; s.phase = "boss"; children([]); props.clear(); s.rocket.speed = 4;
    s.boss = { id: "hose", pos, nose: [0, 0, 1], stage: 0, ...(part === "nozzle" ? { act: "dizzy", t: 1.4, len: 4.1 } : part === "burst" ? { act: "hurt", t: 0.62, len: 1.9 } : back ? { act: "laser", t: 0.42, len: 0.9 } : { act: "aim", t: 2.4, len: 3 }),
      v: hoseV({ ax: ball[0], ay: ball[1] - pos[1], ...(wet ? { mx: 0.07, my: 3.64, swell: 0.2 } : { locked: 1, back: back ? 1 : 0 }) }) };
    view.eye = [-1.2, 2.2, 11]; view.at = [1.1, 0.6, -6]; view.up = [0, 1, 0]; view.fov = 41;
    if (!wet) s.things = [float("ornament", ball, 0.95, 1)];
    const hero: V3 = part.startsWith("behind") ? [2.7, -0.55, 2.6] : point(0.32, 0.72, 10); rocketAt(s, hero, toward(hero, part.startsWith("behind") ? -0.35 : 0.6, 0.8, -0.4), toward(hero, 0, 0.2, 1));
    if (wet) { const to: V3 = [0.1, pos[1] + 3.6, -4.9]; s.jet = { ...s.jet, on: true, to, hit: [0, 0, 1], aim: to }; }
    return s;
  },
});
const above = (make: (s: LevelState) => void, then?: Recipe["then"]): Recipe => ({ ...sky(make, then), on: green });
Object.assign(RECIPES, {
  /** Fire runs along the ribbon to the house, and water stops it. */
  ...Object.fromEntries([["green-try-spray", 4, 0], ["green-try-spray-low", 0.8, 1]].map(([name, size, wet]) => [name, garden({
    seconds: wet ? 2 : 0.8, hide: ["decals"],
    make() {
      const s = blank(), g = ground(162, 14, 25), spot = [159.6, 15.6] as const, f = fire(...spot, size as number, wet as number); children([]); s.fires = [f]; s.ribbons = [0, 1, 2].map((i) => ({ fire: i, burnt: i === 2 ? 3.6 : 0, front: i === 2 && !wet, cut: null }));
      view.eye = g.at(1.5, 6.6, -8.4); view.at = g.at(1.8, 0.9, 1); view.up = g.up; view.fov = 50;
      const hero = point(0.27, 0.3, 7.6); rocketAt(s, hero, toward(hero, 0.86, 0.4, -0.2), toward(hero, 0, 0.1, 1)); s.jet = { ...s.jet, on: true, to: f.pos, hit: f.normal, aim: f.pos }; return s;
    },
  })])),
  "green-hide": parcel([0, 0, 0], (s) => { s.rocket.pos = AWAY; }, { smoke: 1, seconds: 2.4, eye: [-5, 6, -16], at: [0, 3.6, 2.5], fov: 38 }),
  "green-do-ribbon": parcel([0.015, 0, 0], (s, front) => jetTo(s, front, "fire")),
  "green-do-ribbon-low": parcel([0.45, 0, 0], () => {}),
  "green-do-paper": parcel([1, 0.12, 0], (s, front) => jetTo(s, front, "water")),
  "green-do-paper-low": parcel([1, 0.75, 0], () => {}),
  "green-do-take": parcel([1, 1, 0], () => put("wheel", 0.66, 0.42, 7.4, 1.6, [1, 0.1, 0.35])),
  "green-do-box": parcel([1, 1, 0.03], () => put("wheel", 0.5, 0.52, 8.6, 1.25, [1, 0.1, 0.6])),
  "green-do-box-low": parcel([1, 1, 0.8], () => {}, { smoke: 1, eye: [-4.2, 9.5, -13.5], at: [-0.3, 2.4, 2.5] }),
  "green-do-cave": parcel([1, 1, 1], (s, _, hero) => rocketAt(s, hero, toward(hero, 0.6, -0.5, -0.6), toward(hero, -0.2, 0.4, 1)), { smoke: 0.5, seconds: 2, eye: [-2.6, 9.5, -7], at: [0, 0.8, 3.6], fov: 42, hero: [0.28, 0.3, 7] }),
  "green-do-wash": inCave(green, 4.4, 0, [-2.6, 4.6, 11]), "green-do-wash-low": inCave(green, 1, 1, [-2.6, 4.6, 11]),
  "green-try-bend": dragon("bend"), "green-try-bend-low": dragon("back"), "green-try-behind": dragon("behind"), "green-try-behind-low": dragon("behind-back"), "green-try-nozzle": dragon("nozzle"), "green-try-nozzle-low": dragon("burst"),
  "green-try-lake": garden({
    seconds: 1.4, hide: ["decals"],
    make() {
      const s = blank(), g = ground(-40, -27, 20); children([]);
      view.eye = g.at(0, 3.9, -7.5); view.at = g.at(0, 1.7, 2); view.up = g.up; view.fov = 38;
      const hero = point(0.5, 0.36, 7.4), low = g.at(-0.3, -0.3, 0); s.tank = 1; rocketAt(s, hero, toward(hero, 0.12, 1, 0), toward(hero, 0, 0.1, 1));
      s.jet = { ...s.jet, on: true, from: low, to: add(hero, g.up, -0.5), hit: g.up, aim: hero }; return s;
    },
  }),
  "green-do-climb": above((s) => {
    const hero = point(0.3, 0.68, 7.4); rocketAt(s, hero, toward(hero, 0.62, 0.78, -0.1), toward(hero, -0.2, 0.15, 1));
    put("ornament1", 0.66, 0.27, 7, 1.15, [-0.1, 0.1, 1]); put("wheel", 0.87, 0.58, 8.6, 0.8, [1, 0.1, 0.35]); put("star", 0.24, 0.17, 9, 0.8, [0.2, 0.2, 1]);
  }, (s) => scene.event({ e: "pickup", kind: "ornament", pos: point(0.64, 0.3, 7.6) }, s)),
  /** The clue on the way: a glass ball sends the red beam back. */
  ...Object.fromEntries(["green-do-lamp", "green-do-lamp-low"].map((name) => [name, above((s) => {
    const hero = point(0.24, 0.8, 8.6), lamp = point(0.8, 0.22, 12), ball = point(0.32, 0.46, 12); rocketAt(s, hero, toward(hero, 0.3, 0.9, -0.1), toward(hero, -0.1, 0.15, 1));
    s.things = [{ ...float("lamp", lamp, 1.1), alert: 1, aim: add(ball, norm(add(lamp, ball, -1)), 0.8) }, float("ornament", ball, 1.15, 1)];
  }, name.endsWith("low") ? (s) => scene.event({ e: "bent", pos: s.things[1].pos }, s) : undefined)])),
  "green-do-give": garden({
    seconds: 0.9, hide: ["decals"],
    make() {
      const s = blank(), g = ground(3, -34, 0); s.party = 0;
      view.eye = g.at(0, 2.3, -5.2); view.at = g.at(0, 1.45, 1); view.up = g.up; view.fov = 40;
      children([{ lon: 7.4, lat: -33.5, to: view.eye, body: 0, color: 2, act: "cheer", size: 1.9 }]);
      const hero = point(0.27, 0.36, 5.4), box = point(0.5, 0.47, 5), o = thing("present1"); rocketAt(s, hero, toward(hero, 0.5, 0.86, 0), toward(hero, 0, 0.2, 1));
      o.position.set(...box); o.scale.setScalar(0.62); o.up.set(...g.up); o.lookAt(...view.eye); props.clear(); props.add(o); return s;
    },
  }),
  /** The face of the boss, as in the game. */
  "boss-hose": { ...garden({
    seconds: 1.2, only: ["hose boss"],
    make() {
      const s = blank(); s.phase = "boss"; children([]); s.rocket.pos = [0, 1, 40];
      s.boss = { id: "hose", pos: [0, 0, 0], nose: [0, 0, 1], act: "aim", t: 0.9, len: 3, stage: 0, v: hoseV({ ax: -9, ay: 4 }) };
      view.eye = [0, 4, 26]; view.at = [0.4, 3.9, 0]; view.up = [0, 1, 0]; view.fov = 19.5; return s;
    },
  }), size: [900, 900] },
});
/** The real green planet: the giant present looks out over the village. */
for (const mode of ["burning", "saved", "dark"] as const) RECIPES[`green-${mode}`] = {
  size: [900, 900], seconds: mode === "burning" ? 2 : 1, only: ["globe", "fx", "props"], hide: ["arrow", "far sky"], on: green, grow: 1.4, gain: { dark: 1.4, burning: 1.9, saved: 2.3 }[mode], tint: mode === "saved" ? [1.1, 1.14, 0.9] : undefined, night: mode === "dark" ? 0.6 : 1,
  make() {
    const s = blank(); children([]); s.rocket.pos = AWAY; view.eye = scale(at(14, -2), 90); view.at = [0, 0, 0]; view.up = [0, 1, 0]; view.fov = (2 * Math.atan(24 / 90) * 180) / Math.PI;
    const dir = norm(green.opening.dir); s.opening = { pos: surfacePoint(green, dir), normal: scale(dir, -1), smoke: mode === "burning" ? 0.8 : 0, open: 0, layers: [0, 0, 0] };
    if (mode === "burning") s.fires = [fire(-40, 4, 9), fire(52, 6, 9), fire(12, -30, 8), fire(-28, -34, 7)];
    if (mode === "saved") s.party = 1;
    return s;
  },
};

// ------------------------------------------------------------ the same steps on the orange planet
const town = (recipe: Omit<Recipe, "size" | "on">): Recipe => ({ size: [720, 720], on: orange, ...recipe, hide: ["children", ...(recipe.hide ?? [])] });
const washing = (more: Partial<NonNullable<LevelState["lines"]>[number]> = {}): NonNullable<LevelState["lines"]> => orange.fires.flatMap((f, fire) => (f.way?.kind === "roofs" ? f.way.houses.slice(1).map((to, i) => ({ fire, from: (f.way as { houses: number[] }).houses[i], to, smoke: 0, wet: false, burnt: false, ...(fire === 0 && i === 0 ? more : {}) })) : []));
/** The first house with a fire in its chimney, and the washing line to its neighbour. `eye` and `look`: right, up, ahead of a place between the two. */
const roof = (size: number, wet: number, line: Parameters<typeof washing>[0], what: "fire" | "line", look: { eye: V3; at: V3; fov: number; hero: [number, number, number]; seconds: number }): Recipe => town({
  seconds: look.seconds, hide: ["decals"],
  make() {
    const s = blank(), g = ground(0, 13, 0), a = chimneyOf(orange, 2), b = chimneyOf(orange, 1), up = norm(a); children([]); props.clear();
    s.fires = [{ id: 1, pos: a, normal: up, size, wet, miss: 0, source: 0, roof: 2 }]; s.lines = washing(line);
    view.eye = g.at(...look.eye); view.at = g.at(...look.at); view.up = g.up; view.fov = look.fov;
    const hero = point(...look.hero), to = what === "fire" ? add(a, up, size * 0.25) : add(scale(add(a, b), 0.5), g.up, -0.9); rocketAt(s, hero, toward(hero, 0.86, 0.4, -0.2), toward(hero, 0, 0.1, 1)); jetTo(s, to, "water"); return s;
  },
});
const windows = (house: number, open = -1): NonNullable<LevelState["search"]> => ({ house, at: null, look: 0, windows: orange.houses.map((_, i) => ({ who: i % 3, open: i === open ? 1 : 0 })) });
/** A street with many calm windows, and one with a burnt curtain that glows red. */
const street = (house: number, seconds: number, look: { eye: V3; at: V3; fov: number; hero?: [number, number, number] }): Recipe => town({
  seconds, hide: ["decals", "arrow"],
  make() {
    const s = blank(), w = windowOf(orange, house), up = norm(w.pos), ahead = scale(w.out, -1), right = cross(ahead, up), from = (r: number, u: number, f: number) => add(add(add(w.pos, right, r), up, u), ahead, f); children([]); props.clear();
    s.search = windows(house); s.opening = { pos: w.pos, normal: w.out, smoke: 0.35, open: 0 };
    view.eye = from(...look.eye); view.at = from(...look.at); view.up = up; view.fov = look.fov;
    if (look.hero) { const hero = point(...look.hero); rocketAt(s, hero, toward(hero, 0.62, 0.72, -0.4), toward(hero, -0.1, 0.2, 1)); } else s.rocket.pos = AWAY;
    return s;
  },
});
const teethV = (v: Record<string, number> = {}) => ({ tx: 0, ty: 0, locked: 0, pull: 0, bad: 3, gone: 0, react: 0, wrong: 0, ...v });
/** The teeth: the way out of the bite, land into the open mouth, and then the grey tooth. */
const bite = (part: "aside" | "snap" | "jam" | "stuck" | "tooth" | "rinse" | "pop"): Recipe => town({
  seconds: part === "pop" ? 0.1 : 1.2, hide: ["halos", "decals"],
  make() {
    const s = blank(), at: V3 = [0, 0.6, -7], out = part === "aside" || part === "snap", near = part === "tooth" || part === "rinse" || part === "pop"; s.phase = "boss"; children([]); props.clear(); s.rocket.speed = 4;
    const mark: V3 = out ? [-2.4, -1.5, 0] : [40, 0, 0], act = { aside: ["sign", 2, 2.8], snap: ["bite", 0.42, 1], jam: ["gape", 0.9, 3.3], stuck: ["jam", 1.6, 4.9], tooth: ["jam", 1.6, 4.9], rinse: ["jam", 1.6, 4.9], pop: ["hurt", 0.34, 2] }[part] as [string, number, number];
    s.boss = { id: "teeth", pos: at, nose: [0, 0, 1], act: act[0] as never, t: act[1], len: act[2], stage: part === "pop" ? 1 : 0, v: teethV({ tx: mark[0], ty: mark[1] - at[1], ...(out ? { locked: 1, pull: part === "aside" ? 1 : 0 } : {}), ...(part === "pop" ? { gone: 1 } : {}) }) };
    if (out) { view.eye = [0.6, 1.2, 13]; view.at = [0.4, 0.2, -5]; view.fov = 41; } else if (near) { view.eye = [-1.2, 1.4, 6]; view.at = [-0.5, 0.75, -7]; view.fov = 38; } else { view.eye = [-1.6, 1.6, 9]; view.at = [-0.4, 0.6, -7]; view.fov = 38; }
    view.up = [0, 1, 0];
    const hero: V3 = part === "aside" ? [-2.4, -1.7, 0.4] : part === "snap" ? [3.6, -2.3, 0.4] : point(0.2, 0.78, near ? 7.6 : 9); rocketAt(s, hero, toward(hero, out ? (part === "aside" ? 0.8 : 0.3) : 0.6, out ? 0.55 : 0.8, -0.4), toward(hero, 0, 0.2, 1));
    if (part === "jam") put("land0", 0.42, 0.62, 10.5, 1.0, [0.2, -0.6, 1]);
    if (part === "tooth") put("star", 0.33, 0.55, 8.6, 1, [0.2, 0.2, 1]);
    if (part === "rinse") jetTo(s, [at[0] - 1.3, at[1] + 1.2, at[2] + 1.3], "water");
    return s;
  },
});
/** The hungry shell on the way: it snaps, and a piece of land keeps it open. */
const shell = (low: boolean): Recipe => ({ ...sky((s) => {
  const hero = point(0.24, 0.8, 8.6), pos = point(0.6, 0.38, 9), stone = low ? add(pos, toward(pos, 0, -0.1, 1), 0.75) : point(0.36, 0.6, 8.4); rocketAt(s, hero, toward(hero, 0.5, 0.8, -0.1), toward(hero, -0.1, 0.15, 1));
  s.things = [{ ...float("snapper", pos, 1.9), alert: low ? 0.85 : 1 }, float("landbite", stone, low ? 0.8 : 0.9)];
}, low ? (s) => scene.event({ e: "jam", pos: s.things[0].pos }, s) : undefined), on: orange });
Object.assign(RECIPES, {
  "orange-try-spray": roof(3.6, 0, {}, "fire", { eye: [-0.4, 6.6, -9], at: [1, 4.2, 0], fov: 44, hero: [0.26, 0.42, 7], seconds: 0.8 }),
  "orange-try-spray-low": roof(0.8, 1, {}, "fire", { eye: [-0.4, 6.6, -9], at: [1, 4.2, 0], fov: 44, hero: [0.26, 0.42, 7], seconds: 2 }),
  "orange-do-line": roof(3, 0, { smoke: 0.8 }, "line", { eye: [-0.6, 5.4, -8.4], at: [0.5, 3.5, 0], fov: 42, hero: [0.2, 0.26, 7.2], seconds: 1.2 }),
  "orange-do-line-low": roof(1.4, 0, { wet: true }, "line", { eye: [-0.6, 5.4, -8.4], at: [0.5, 3.5, 0], fov: 42, hero: [0.2, 0.26, 7.2], seconds: 1.2 }),
  "orange-hide": street(6, 1, { eye: [-0.8, 0.9, -4.6], at: [0.1, 0.05, 0], fov: 40 }),
  "orange-do-window": street(6, 0.8, { eye: [-2.6, 2.6, -8.4], at: [-0.5, 0.5, 0], fov: 46, hero: [0.24, 0.7, 6] }),
  "orange-do-window-low": street(6, 1.45, { eye: [-1.4, 1.5, -5.6], at: [-0.2, 0.2, 0], fov: 42, hero: [0.2, 0.74, 5] }),
  "orange-do-wash": inCave(orange, 4.4, 0, [-2.6, 4.6, 11]), "orange-do-wash-low": inCave(orange, 1, 1, [-2.6, 4.6, 11]),
  "orange-do-aside": bite("aside"), "orange-do-aside-low": bite("snap"), "orange-try-jam": bite("jam"), "orange-try-jam-low": bite("stuck"), "orange-try-tooth": bite("tooth"), "orange-try-tooth-low": bite("pop"), "orange-do-rinse": bite("rinse"),
  "orange-try-lake": town({
    seconds: 1.4, hide: ["decals"],
    make() {
      const s = blank(), g = ground(-1, -26, 0); children([]);
      view.eye = g.at(0, 3.9, -7.5); view.at = g.at(0, 1.7, 2); view.up = g.up; view.fov = 38;
      const hero = point(0.5, 0.36, 7.4), low = g.at(-0.3, -0.3, 0); s.tank = 1; rocketAt(s, hero, toward(hero, 0.12, 1, 0), toward(hero, 0, 0.1, 1));
      s.jet = { ...s.jet, on: true, from: low, to: add(hero, g.up, -0.5), hit: g.up, aim: hero }; return s;
    },
  }),
  "orange-do-climb": { ...sky((s) => {
    const hero = point(0.3, 0.68, 7.4); rocketAt(s, hero, toward(hero, 0.62, 0.78, -0.1), toward(hero, -0.2, 0.15, 1));
    put("land0", 0.66, 0.27, 7, 1.0, [0.15, -0.75, 1]); put("star", 0.87, 0.58, 8.6, 0.7, [-0.3, 0.1, 1]); put("wheel", 0.24, 0.17, 9, 0.8, [0.2, 0.2, 1]);
  }, (s) => scene.event({ e: "pickup", kind: "land", pos: point(0.64, 0.3, 7.6) }, s)), on: orange },
  "orange-do-snap": shell(false), "orange-do-snap-low": shell(true),
  "orange-do-give": town({
    seconds: 0.9, hide: ["decals"],
    make() {
      const s = blank(), g = ground(0, -36, 0); s.party = 0;
      view.eye = g.at(0, 2.3, -5.2); view.at = g.at(0, 1.45, 1); view.up = g.up; view.fov = 40;
      children([{ lon: 4.4, lat: -35.5, to: view.eye, body: 1, color: 1, act: "cheer", size: 1.9 }]);
      const hero = point(0.27, 0.36, 5.4), box = point(0.5, 0.47, 5), o = thing("present1"); rocketAt(s, hero, toward(hero, 0.5, 0.86, 0), toward(hero, 0, 0.2, 1));
      o.position.set(...box); o.scale.setScalar(0.62); o.up.set(...g.up); o.lookAt(...view.eye); props.clear(); props.add(o); return s;
    },
  }),
  /** The face of the boss, as in the game: wide open. */
  "boss-teeth": { ...town({
    seconds: 1.2, only: ["teeth boss"],
    make() {
      const s = blank(); s.phase = "boss"; children([]); s.rocket.pos = [0, 1, 40];
      s.boss = { id: "teeth", pos: [0, 0, 0], nose: [0, 0, 1], act: "gape", t: 0.8, len: 3.3, stage: 0, v: teethV({ tx: 60 }) };
      view.eye = [-3, 0.8, 26]; view.at = [0, 0.2, 0]; view.up = [0, 1, 0]; view.fov = 21; return s;
    },
  }), size: [900, 900] },
});
/** The real orange planet: roofs and lit windows all around. */
for (const mode of ["burning", "saved", "dark"] as const) RECIPES[`orange-${mode}`] = {
  size: [900, 900], seconds: mode === "burning" ? 2 : 1, only: ["globe", "fx", "props"], hide: ["arrow", "far sky"], on: orange, grow: 1.7, gain: { dark: 1.4, burning: 1, saved: 1.4 }[mode], tint: { dark: undefined, burning: [1.2, 0.85, 0.7] as V3, saved: [1.16, 1.02, 0.8] as V3 }[mode], night: mode === "dark" ? 0.6 : 1,
  make() {
    const s = blank(); children([]); s.rocket.pos = AWAY; view.eye = scale(at(8, -6), 90); view.at = [0, 0, 0]; view.up = [0, 1, 0]; view.fov = (2 * Math.atan(24 / 90) * 180) / Math.PI;
    s.lines = washing(); if (mode === "burning") s.fires = [2, 4, 7, 6].map((house, i) => ({ id: 1 + i, pos: chimneyOf(orange, house), normal: norm(chimneyOf(orange, house)), size: 9, wet: 0, miss: 0, source: i, roof: house }));
    if (mode === "saved") s.party = 1;
    return s;
  },
};

// ------------------------------------------------------------ the same steps on the honey planet
const comb = (recipe: Omit<Recipe, "size" | "on">): Recipe => ({ size: [720, 720], on: honey, ...recipe, hide: ["children", ...(recipe.hide ?? [])] });
type Lid = NonNullable<LevelState["lids"]>["all"][number];
const HOT = 3;
const lidsWith = (hot: Partial<Lid> = {}, tell = 0.6): NonNullable<LevelState["lids"]> => ({ hot: HOT, at: null, tell, all: honey.comb!.lids.map((_, i) => ({ open: 0, soft: 0, steam: 0, wet: 0, who: i % 3, ...(i === HOT ? hot : {}) })) });
/** The hill of cells with eight lids. One is dark, bulges and drips. `eye` and `at`: right, up, ahead, seen from this lid. */
const lidPicture = (hot: Partial<Lid>, seconds: number, look: { eye: V3; at: V3; fov: number; hero?: [number, number, number]; tool?: "water" | "fire"; tell?: number; then?: Recipe["then"] }): Recipe => comb({
  seconds, hide: ["decals", "arrow", "mark"], then: look.then,
  make() {
    const s = blank(), { pos, out } = lidOf(honey, HOT), up = norm(honey.opening.dir), flat = norm(add(out, up, -(out[0] * up[0] + out[1] * up[1] + out[2] * up[2]))), ahead = scale(flat, -1), right = cross(ahead, up), from = (r: number, u: number, f: number) => add(add(add(pos, right, r), up, u), ahead, f); children([]); props.clear();
    s.lids = lidsWith(hot, look.tell); s.opening = hot.open ? { pos, normal: out, smoke: 0.9, open: 1 } : { pos: add(add(surfacePoint(honey, up), up, 4.9), ahead, 0), normal: up, smoke: 0.25, open: 0 };
    view.eye = from(...look.eye); view.at = from(...look.at); view.up = up; view.fov = look.fov;
    if (look.hero) { const hero = point(...look.hero); rocketAt(s, hero, toward(hero, 0.7, 0.62, -0.4), toward(hero, -0.1, 0.2, 1)); } else s.rocket.pos = AWAY;
    if (look.tool) jetTo(s, add(pos, out, 0.3), look.tool); return s;
  },
});
const honeySpray = (size: number, wet: number, seconds: number): Recipe => comb({
  seconds, hide: ["decals"],
  make() {
    const s = blank(), g = ground(-3, -27, 0), f = fire(0, 0, size, wet); children([]);
    view.eye = g.at(0.6, 3.9, -4.6); view.at = g.at(0.6, 1.9, 3); view.up = g.up; view.fov = 46;
    f.pos = g.at(2.1, 0, 1.6); f.normal = g.up; s.fires = [f];
    const hero = point(0.3, 0.44, 6.6); rocketAt(s, hero, toward(hero, 0.86, 0.5, -0.1), toward(hero, 0, 0.1, 1)); jetTo(s, f.pos, "water"); s.jet.hit = f.normal; return s;
  },
});
/** The clock: the shadow of its foot under the rocket, the stomp beside it, and then the open door in its back. */
const ringer = (part: "aside" | "stomp" | "door" | "zonk" | "rinse"): Recipe => comb({
  seconds: part === "zonk" ? 0.1 : 1.2, hide: ["halos", "decals"],
  make() {
    const s = blank(), out = part === "aside" || part === "stomp"; s.phase = "boss"; children([]); props.clear(); s.rocket.speed = 4;
    const act = { aside: ["sign", 1.35, 2.6], stomp: ["stomp", 0.5, 1.1], door: ["open", 2.6, 5.5], rinse: ["open", 2.6, 5.5], zonk: ["hurt", 0.3, 2.4] }[part] as [string, number, number];
    s.boss = { id: "clock", pos: [0, 1.1, -7], nose: [0, 0, 1], act: act[0] as never, t: act[1], len: act[2], stage: part === "zonk" ? 1 : 0, v: { tx: out ? -1 : 0.6, locked: out ? 0 : 1, react: 0, wrong: 0 } };
    if (out) { view.eye = [0, 0.6, 15.5]; view.at = [part === "stomp" ? 0.7 : -0.7, -0.5, -3]; view.fov = 46; } else { view.eye = [-0.6, 1.4, 11]; view.at = [0, 0.4, -2]; view.fov = 38; }
    view.up = [0, 1, 0];
    const hero: V3 = part === "aside" ? [-1.2, -3.1, 0.6] : part === "stomp" ? [3.9, -2.6, 0.6] : point(0.29, 0.77, 9.8); rocketAt(s, hero, toward(hero, out ? (part === "aside" ? 0.8 : 0.3) : 0.6, out ? 0.55 : 0.8, -0.4), toward(hero, 0, 0.2, 1));
    if (part === "door") put("wheel", 0.43, 0.56, 10.4, 0.9, [-0.8, 0.1, 0.6]);
    if (part === "rinse") jetTo(s, [0.6, 0.9, -0.8], "water");
    return s;
  },
});
/** Two lids on the way: the hot one is dark and drips. Flame opens it. */
const lump = (low: boolean): Recipe => ({ ...sky((s) => {
  view.eye = [0, 63, 12]; view.at = [0, 60.4, 0]; const hero = point(0.36, 0.84, 8.6), hot = point(0.7, 0.44, 9), cold = point(0.26, 0.32, 10); rocketAt(s, hero, toward(hero, 0.4, 0.86, -0.1), toward(hero, -0.1, 0.15, 1));
  s.things = [{ ...float("waxlump", cold, 1.4), alert: 0 }, { ...float("waxlump", hot, 1.7, 1), alert: low ? 1 : 0.35 }]; if (!low) { jetTo(s, hot, "fire"); s.jet.to = add(hot, toward(hot, -0.5, -0.7, 0.3), 1.2); }
}), on: honey });
Object.assign(RECIPES, {
  "honey-try-spray": honeySpray(4.2, 0, 0.75), "honey-try-spray-low": honeySpray(1, 1, 2),
  "honey-hide": lidPicture({}, 1.4, { eye: [-1.2, 1.4, -6], at: [0.1, 0, 0], fov: 38, tell: 0.6 }),
  "honey-do-lid": lidPicture({}, 1.4, { eye: [-3.6, 3.4, -12.5], at: [-2.2, 1, 0], fov: 46, tell: 0.6 }),
  "honey-do-lid-low": lidPicture({}, 2, { eye: [-1.8, 1.9, -7.6], at: [-0.4, 0.2, 0], fov: 42, tell: 0.6 }),
  "honey-do-test": lidPicture({ wet: 0.3 }, 1.2, { eye: [-2.6, 2.4, -8.6], at: [-1.1, 0.5, 0], fov: 42, hero: [0.24, 0.72, 6.2], tool: "water" }),
  "honey-do-test-low": lidPicture({ wet: 1, steam: 1 }, 2.4, { eye: [-2.6, 2.4, -8.6], at: [-1.1, 0.5, 0], fov: 42, hero: [0.24, 0.72, 6.2], then: (s) => scene.event({ e: "steam", lid: HOT, hot: true, pos: lidOf(honey, HOT).pos }, s) }),
  "honey-do-wax": lidPicture({ soft: 0.45, steam: 0.4 }, 1.2, { eye: [-2.6, 2.4, -8.6], at: [-1.1, 0.5, 0], fov: 42, hero: [0.24, 0.72, 6.2], tool: "fire" }),
  "honey-do-wax-low": lidPicture({ soft: 1, open: 1 }, 1.4, { eye: [-2.6, 2.4, -8.6], at: [-1.1, 0.5, 0], fov: 42, hero: [0.24, 0.72, 6.2] }),
  "honey-do-wash": inCave(honey, 4.4, 0, [-2.6, 4.6, 11]), "honey-do-wash-low": inCave(honey, 1, 1, [-2.6, 4.6, 11]),
  "honey-try-aside": ringer("aside"), "honey-try-aside-low": ringer("stomp"), "honey-try-door": ringer("door"), "honey-try-door-low": ringer("zonk"), "honey-do-rinse": ringer("rinse"),
  "honey-do-lump": lump(false), "honey-do-lump-low": lump(true),
  "honey-try-lake": comb({
    seconds: 1.4, hide: ["decals"],
    make() {
      const s = blank(), g = ground(-39, -30, 20); children([]);
      view.eye = g.at(0, 3.9, -7.5); view.at = g.at(0, 1.7, 2); view.up = g.up; view.fov = 38;
      const hero = point(0.5, 0.36, 7.4), low = g.at(-0.3, -0.3, 0); s.tank = 1; rocketAt(s, hero, toward(hero, 0.12, 1, 0), toward(hero, 0, 0.1, 1));
      s.jet = { ...s.jet, on: true, from: low, to: add(hero, g.up, -0.5), hit: g.up, aim: hero }; return s;
    },
  }),
  "honey-do-climb": { ...sky((s) => {
    const hero = point(0.3, 0.68, 7.4); rocketAt(s, hero, toward(hero, 0.62, 0.78, -0.1), toward(hero, -0.2, 0.15, 1));
    put("wheel", 0.66, 0.27, 7, 1.05, [-0.3, -0.3, 1]); put("ornament1", 0.87, 0.58, 8.6, 0.75, [-0.3, 0.1, 1]); put("star", 0.24, 0.17, 9, 0.8, [0.2, 0.2, 1]);
  }, (s) => scene.event({ e: "pickup", kind: "wheel", pos: point(0.64, 0.3, 7.6) }, s)), on: honey },
  "honey-do-give": comb({
    seconds: 0.9, hide: ["decals"],
    make() {
      const s = blank(), g = ground(-2, -31, 0); s.party = 0;
      view.eye = g.at(0, 2.3, -5.2); view.at = g.at(0, 1.45, 1); view.up = g.up; view.fov = 40;
      children([{ lon: 2.2, lat: -30.5, to: view.eye, body: 0, color: 0, act: "cheer", size: 1.9 }]);
      const hero = point(0.27, 0.36, 5.4), box = point(0.5, 0.47, 5), o = thing("present1"); rocketAt(s, hero, toward(hero, 0.5, 0.86, 0), toward(hero, 0, 0.2, 1));
      o.position.set(...box); o.scale.setScalar(0.62); o.up.set(...g.up); o.lookAt(...view.eye); props.clear(); props.add(o); return s;
    },
  }),
  /** The face of the boss, as in the game. */
  "boss-clock": { ...comb({
    seconds: 1.2, only: ["clock boss"],
    make() {
      const s = blank(); s.phase = "boss"; children([]); s.rocket.pos = [0, 1, 40];
      s.boss = { id: "clock", pos: [0, 0, 0], nose: [0, 0, 1], act: "idle", t: 0.4, len: 9, stage: 0, v: { tx: 60, locked: 0, react: 0, wrong: 0 } };
      view.eye = [-2, 0.8, 26]; view.at = [-0.68, 0.62, 0]; view.up = [0, 1, 0]; view.fov = 13.2; return s;
    },
  }), size: [900, 900] },
});
/** For the page after a loss: the whole clock with its foot down. */
RECIPES["loss-clock"] = { ...comb({
  seconds: 0.1, only: ["clock boss"],
  make() {
    const s = blank(); s.phase = "boss"; children([]); s.rocket.pos = [0, 1, 40];
    s.boss = { id: "clock", pos: [0, 0, 0], nose: [0, 0, 1], act: "stomp" as never, t: 1.02, len: 1.1, stage: 0, v: { tx: 0, locked: 1, react: 0, wrong: 0 } };
    view.eye = [-1.6, -1.6, 26]; view.at = [-1.3, -2.1, 0]; view.up = [0, 1, 0]; view.fov = 25; return s;
  },
}), size: [900, 900] };
/** The real honey planet: the hill of cells looks out over the hives. */
for (const mode of ["burning", "saved", "dark"] as const) RECIPES[`honey-${mode}`] = {
  size: [900, 900], seconds: mode === "burning" ? 2 : 1, only: ["globe", "fx", "props"], hide: ["arrow", "far sky"], on: honey, grow: 1.35, gain: { dark: 1.8, burning: 1.3, saved: 1.6 }[mode], night: mode === "dark" ? 0.6 : 1,
  make() {
    const s = blank(); children([]); s.rocket.pos = AWAY; view.eye = scale(at(10, -12), 90); view.at = [0, 0, 0]; view.up = [0, 1, 0]; view.fov = (2 * Math.atan(24 / 90) * 180) / Math.PI;
    s.lids = lidsWith({}, 0.4); s.opening = { pos: surfacePoint(honey, norm(honey.opening.dir)), normal: norm(honey.opening.dir), smoke: 0, open: 0 };
    if (mode === "burning") s.fires = [fire(-34, 8, 9), fire(44, 4, 9), fire(4, -44, 8), fire(-14, -10, 7)];
    if (mode === "saved") s.party = 1;
    return s;
  },
};

// ------------------------------------------------------------ the same steps on the sea planet
const wet = (recipe: Omit<Recipe, "size" | "on">): Recipe => ({ size: [720, 720], on: sea, ...recipe, hide: ["children", ...(recipe.hide ?? [])] });
const SHORE = sea.fires[0].dir;
/** The three fires of the sea. `lit`: the beam lies on the first one, and its fog is gone. */
const foggy = (s: LevelState, lit: boolean, size = 5, soaked = 0) => {
  s.fires = [{ id: 1, pos: surfacePoint(sea, SHORE), normal: SHORE, size, wet: soaked, miss: 0, source: 0, fog: lit ? 0 : 1 }];
  s.beam = { on: lit, to: lit ? 0 : null, dir: lit ? SHORE : sea.party!.dir };
};
/** The lighthouse and the island with the fire: first only fog, then the light lies on it. */
const tower = (lit: boolean, near = false): Recipe => wet({
  seconds: lit ? 2 : 1.4, hide: ["decals"],
  make() {
    const s = blank(), g = ground(-16, -31, 0), lamp = lampOf(sea); children([]); props.clear(); foggy(s, lit); s.rocket.pos = AWAY;
    if (near) { view.eye = g.at(1.5, 7.5, 1); view.at = add(lamp, g.up, -2.2); view.up = norm(sea.sea!.light); view.fov = 25; return s; }
    view.eye = g.at(1.2, 5.6, -3); view.at = g.at(0, 3.3, 8); view.up = g.up; view.fov = 50;
    const hero = point(0.83, 0.62, 8.6); rocketAt(s, hero, toward(hero, -0.5, 0.8, -0.2), toward(hero, 0.1, 0.15, 1)); return s;
  },
});
const seaSpray = (size: number, soaked: number, seconds: number): Recipe => wet({
  seconds, hide: ["decals"],
  make() {
    const s = blank(), g = ground(-22, -14, 0); children([]); foggy(s, true, size, soaked);
    view.eye = g.at(0.6, 3.9, -4.6); view.at = g.at(0.6, 1.9, 3); view.up = g.up; view.fov = 46;
    const f = s.fires[0]; f.pos = g.at(2.1, 0, 1.6); f.normal = g.up;
    const hero = point(0.3, 0.44, 6.6); rocketAt(s, hero, toward(hero, 0.86, 0.5, -0.1), toward(hero, 0, 0.1, 1)); jetTo(s, f.pos, "water"); s.jet.hit = f.normal; return s;
  },
});
/** The big boat with fire in its chimney. */
const boat: Recipe = wet({
  seconds: 1.6, hide: ["decals", "arrow"],
  make() {
    const s = blank(), g = ground(19, -21, 0), d = sea.opening.dir; children([]); s.fires = []; s.beam = { on: true, to: null, dir: d };
    s.opening = { pos: add(surfacePoint(sea, d), d, 3.8), normal: d, smoke: 1, open: 1 };
    view.eye = g.at(-0.5, 4.6, -5.5); view.at = g.at(0, 3.2, 5); view.up = g.up; view.fov = 50;
    const hero = point(0.24, 0.72, 7); rocketAt(s, hero, toward(hero, 0.62, 0.7, -0.3), toward(hero, -0.1, 0.15, 1)); return s;
  },
});
/** The deck of the boat: water on the fire, or the fire blows a ring and the rocket keeps away. */
const onDeck = (part: "wash" | "wash-low" | "near" | "back"): Recipe => wet({
  seconds: part === "wash-low" ? 2 : 1.2, hide: ["decals"],
  make() {
    const s = blank(), spot: V3 = [0.6, -5.5, -45], blows = part === "near" || part === "back"; s.phase = "inside"; children([]); s.deck = { wave: 1, waves: 3, breath: 0, wake: 0 };
    s.fires = [{ id: 1, pos: spot, normal: [0, 1, 0], size: part === "wash-low" ? 1 : part === "near" ? 3 : part === "back" ? 5 : 4, wet: part === "wash-low" ? 1 : 0, miss: 0, breath: blows ? 1 : 0, source: 0 }];
    view.eye = add(spot, [-2.4, 4.8, 11]); view.at = add(spot, [-1.5, 1.7, 0]); view.up = [0, 1, 0]; view.fov = 44;
    const hero = part === "back" ? point(0.24, 0.6, 8.4) : part === "near" ? point(0.44, 0.52, 9.6) : point(0.27, 0.42, 6.6);
    rocketAt(s, hero, part === "back" ? toward(hero, -0.7, 0.6, 0.3) : toward(hero, 0.86, 0.5, -0.1), toward(hero, 0, 0.1, 1));
    if (!blows) { jetTo(s, spot, "water"); s.jet.hit = [0, 1, 0]; } return s;
  }, then: part === "back" ? (s) => scene.event({ e: "fireFed", id: 1, pos: s.fires[0].pos }, s) : undefined,
});
/** The umbrella: the mark at the rocket, the tongue that sticks to a piece of land or to the water, and water into the soft inside. */
const licker = (part: "stick" | "stuck" | "aside" | "miss" | "belly" | "laugh"): Recipe => wet({
  seconds: part === "laugh" ? 0.7 : 1.2, hide: ["halos", "decals"],
  make() {
    const s = blank(), open = part === "stuck" || part === "miss" || part === "belly" || part === "laugh"; s.phase = "boss"; children([]); props.clear(); s.rocket.speed = 4;
    const rock = part === "stick" || part === "stuck", mark: V3 = part === "aside" ? [0, 4, 7] : part === "miss" ? [0.6, 0.2, 7] : rock ? [2.4, 3.4, 4.5] : [2.8, 0.2, 5.5];
    s.boss = { id: "umbrella", pos: [0, -4.7, -7], nose: [0, 0, 1], act: (open ? (part === "laugh" ? "tickled" : "stuck") : "sign") as never, t: open ? 1 : 1.5, len: open ? 5 : 2.7, stage: 0, v: { tx: mark[0], ty: mark[1], tz: mark[2], locked: open ? 0 : 1, what: part === "stuck" ? 1 : 0, react: 0, wrong: 0, tickle: part === "laugh" ? 0.6 : 0 } };
    view.up = [0, 1, 0];
    if (part === "aside" || part === "miss") { view.eye = [0.9, 1.4, 14]; view.at = [0.9, -0.5, -4]; view.fov = 46; } else { view.eye = [-0.6, 1.6, 12]; view.at = [-0.3, -0.3, -5]; view.fov = 44; }
    const hero: V3 = part === "aside" ? [0.2, -0.9, 0.4] : part === "miss" ? [5, 0.6, 0.4] : point(rock ? 0.36 : 0.26, 0.68, 10.4);
    rocketAt(s, hero, toward(hero, 0.6, 0.7, -0.4), toward(hero, 0, 0.2, 1));
    if (part === "stick") s.things = [float("land", [2.4, -1.3, -2.5], 1, 2)];
    if (part === "belly" || part === "laugh") jetTo(s, [-2.1, 1.7, -7.4], "water");
    return s;
  },
});
/** The buoy on the climb, seen as in the game: from behind and below the rocket. */
const lantern = (lit: 0 | 1): Recipe => ({ ...sky((s) => {
  view.eye = [0, 52.6, 8.2]; view.at = [0, 62, -0.6]; view.up = [0, 0.7, 0.72]; view.fov = 40;
  const hero = point(0.32, 0.76, 9), lamp = point(0.56, 0.44, 10); rocketAt(s, hero, [0.25, 1, -0.1], toward(hero, 0, 0.3, 1));
  s.things = [{ ...float("buoy", lamp, 0.95), lit } as Thing, ...(lit ? [float("ornament", point(0.79, 0.5, 9), 0.8, 1)] : [])];
}), on: sea, seconds: 1.6 });
Object.assign(RECIPES, {
  "sea-try-spray": seaSpray(4.2, 0, 1.2), "sea-try-spray-low": seaSpray(1, 1, 2),
  "sea-do-light": tower(false), "sea-do-light-low": tower(true), "sea-do-tower": tower(true, true), "sea-do-cave": boat,
  "sea-do-wash": onDeck("wash"), "sea-do-wash-low": onDeck("wash-low"), "sea-do-back": onDeck("near"), "sea-do-back-low": onDeck("back"),
  "sea-try-stick": licker("stick"), "sea-try-stick-low": licker("stuck"), "sea-do-aside": licker("aside"), "sea-do-aside-low": licker("miss"), "sea-try-belly": licker("belly"), "sea-try-belly-low": licker("laugh"),
  // A dark lamp in a cloud, and then what the light has found.
  "sea-do-buoy": lantern(0), "sea-do-buoy-low": lantern(1),
  "sea-try-lake": wet({
    seconds: 1.4, hide: ["decals"],
    make() {
      const s = blank(), g = ground(8, -40, 0); children([]); s.fires = []; s.beam = { on: false, to: null, dir: sea.party!.dir };
      view.eye = g.at(0, 3.9, -7.5); view.at = g.at(0, 1.7, 2); view.up = g.up; view.fov = 38;
      const hero = point(0.5, 0.36, 7.4), low = g.at(-0.3, -0.1, 0); s.tank = 1; rocketAt(s, hero, toward(hero, 0.12, 1, 0), toward(hero, 0, 0.1, 1));
      s.jet = { ...s.jet, on: true, from: low, to: add(hero, g.up, -0.5), hit: g.up, aim: hero }; return s;
    },
  }),
  "sea-do-climb": { ...sky((s) => {
    const hero = point(0.3, 0.68, 7.4); rocketAt(s, hero, toward(hero, 0.62, 0.78, -0.1), toward(hero, -0.2, 0.15, 1));
    put("wheel", 0.66, 0.27, 7, 1.05, [-0.3, -0.3, 1]); put("ornament1", 0.87, 0.58, 8.6, 0.75, [-0.3, 0.1, 1]); put("star", 0.24, 0.17, 9, 0.8, [0.2, 0.2, 1]);
  }, (s) => scene.event({ e: "pickup", kind: "wheel", pos: point(0.64, 0.3, 7.6) }, s)), on: sea },
  "sea-do-give": wet({
    seconds: 0.9, hide: ["decals"],
    make() {
      const s = blank(), g = ground(-22.5, -20, -80); s.fires = []; s.beam = { on: false, to: null, dir: sea.party!.dir };
      view.eye = g.at(0, 2.3, -5.2); view.at = g.at(0, 1.45, 1); view.up = g.up; view.fov = 40;
      children([{ lon: -25, lat: -17.5, to: view.eye, body: 0, color: 0, act: "cheer", size: 1.9 }]);
      const hero = point(0.27, 0.36, 5.4), box = point(0.5, 0.47, 5), o = thing("present1"); rocketAt(s, hero, toward(hero, 0.5, 0.86, 0), toward(hero, 0, 0.2, 1));
      o.position.set(...box); o.scale.setScalar(0.62); o.up.set(...g.up); o.lookAt(...view.eye); props.clear(); props.add(o); return s;
    },
  }),
  /** The face of the boss, and the whole boss with its tongue out for the page after a loss. */
  "boss-umbrella": { ...wet({
    seconds: 1.2, only: ["umbrella boss"],
    make() {
      const s = blank(); s.phase = "boss"; children([]); s.rocket.pos = [0, 1, 40];
      s.boss = { id: "umbrella", pos: [0, 0, 0], nose: [0, 0, 1], act: "idle", t: 0.4, len: 9, stage: 0, v: { tx: 0, ty: 3.7, tz: 7, locked: 0, what: 0, react: 0, wrong: 0, tickle: 0 } };
      view.eye = [0, 4.6, 26]; view.at = [0, 4.4, 0]; view.up = [0, 1, 0]; view.fov = 18; return s;
    },
  }), size: [900, 900] },
  "loss-umbrella": { ...wet({
    seconds: 0.1, only: ["umbrella boss"],
    make() {
      const s = blank(); s.phase = "boss"; children([]); s.rocket.pos = [0, 1, 40];
      s.boss = { id: "umbrella", pos: [0, 0, 0], nose: [0, 0, 1], act: "lick" as never, t: 0.42, len: 1.3, stage: 0, v: { tx: 3.6, ty: 1.2, tz: 3, locked: 1, what: 0, react: 0, wrong: 0, tickle: 0 } };
      view.eye = [1, 3.8, 26]; view.at = [1.5, 3.7, 0]; view.up = [0, 1, 0]; view.fov = 23; return s;
    },
  }), size: [900, 900] },
});
/** The real sea planet: the lighthouse over the islands, and the big boat. */
for (const mode of ["burning", "saved", "dark"] as const) RECIPES[`sea-${mode}`] = {
  size: [900, 900], seconds: mode === "burning" ? 2 : 1, only: ["globe", "fx", "props"], hide: ["arrow", "far sky"], on: sea, grow: 1.35, gain: { dark: 1.6, burning: 1.2, saved: 1.2 }[mode], night: mode === "dark" ? 0.6 : 1,
  make() {
    const s = blank(); children([]); s.rocket.pos = AWAY; view.eye = scale(at(-2, -14), 90); view.at = [0, 0, 0]; view.up = [0, 1, 0]; view.fov = (2 * Math.atan(24 / 90) * 180) / Math.PI;
    s.beam = { on: false, to: null, dir: sea.party!.dir }; s.opening = null;
    if (mode === "burning") s.fires = [fire(-32, -17, 8), fire(42, -24, 8), fire(-8, 34, 7), fire(30, 20, 7)].map((f, i) => ({ ...f, source: i, fog: 0 }));
    if (mode === "saved") s.party = 1;
    return s;
  },
};

// ------------------------------------------------------------ the same steps on the autumn planet
const windy = (recipe: Omit<Recipe, "size" | "on">): Recipe => ({ size: [720, 720], on: autumn, ...recipe, hide: ["children", ...(recipe.hide ?? [])] });
const HILL = autumn.opening.dir, HOTTEST = autumn.fires[0].dir;
/** The pile to the right of the first fire, seen from the south: the wind of number 0 blows straight to it. */
const PILE = autumn.piles!.findIndex((p) => p.fire === 0 && p.way === 0);
type Pile = NonNullable<LevelState["piles"]>[number];
/** The wind blows from the first fire to its pile. */
const blowing = (s: LevelState, pile: Partial<Pile> = {}, wind: Partial<NonNullable<LevelState["wind"]>> = {}) => {
  s.wind = { axis: autumn.wind!.axes[0], to: 0, next: 1, cap: 0, left: 20, ask: 0, ...wind };
  s.piles = autumn.piles!.map((_, i) => ({ smoke: 0, wet: 0, burnt: false, next: 0, ...(i === PILE ? pile : {}) }));
};
const autumnSpray = (size: number, soaked: number, seconds: number): Recipe => windy({
  seconds, hide: ["decals"],
  make() {
    const s = blank(), g = ground(6, -16, 24), f = fire(0, 0, size, soaked); children([]); blowing(s);
    view.eye = g.at(0.6, 3.9, -4.6); view.at = g.at(0.6, 1.9, 3); view.up = g.up; view.fov = 46;
    f.pos = g.at(2.1, 0, 1.6); f.normal = g.up; s.fires = [f];
    const hero = point(0.3, 0.44, 6.6); rocketAt(s, hero, toward(hero, 0.86, 0.5, -0.1), toward(hero, 0, 0.1, 1)); jetTo(s, f.pos, "water"); s.jet.hit = f.normal; return s;
  },
});
/** The fire on the left, the leaves that fly from it, and the pile on the right: it smokes, or it is wet and safe, or it has the mark of the next wind. */
const heap = (part: "smoke" | "wet" | "next"): Recipe => windy({
  seconds: 2.4, hide: ["decals"],
  make() {
    const s = blank(), g = ground(18, -16, 0), pile = surfacePoint(autumn, autumn.piles![PILE].dir); children([]);
    blowing(s, part === "smoke" ? { smoke: 0.97 } : part === "wet" ? { wet: 1 } : { next: 1 }, part === "next" ? { to: 1, next: 0, cap: 1, ask: 1, axis: autumn.wind!.axes[1] } : {});
    s.fires = [{ id: 1, pos: surfacePoint(autumn, HOTTEST), normal: HOTTEST, size: 5, wet: 0, miss: 0, source: 0 }];
    // In the game the pile only smokes and glows now. In a small picture that is not seen, so small flames stand on it.
    if (part === "smoke") s.fires.push({ id: 2, pos: add(add(add(pile, g.up, 1), g.right, 0.3), g.ahead, -0.7), normal: g.up, size: 1.5, wet: 0, miss: 0, source: 1 });
    view.eye = g.at(1, 4.4, -6.4); view.at = g.at(1, 1.6, 3); view.up = g.up; view.fov = 50;
    const hero = point(0.34, 0.75, 5.6); rocketAt(s, hero, toward(hero, 0.7, 0.6, -0.4), toward(hero, 0, 0.1, 1));
    if (part !== "wet") jetTo(s, add(add(pile, autumn.piles![PILE].dir, 0.3), g.right, -0.9), "water"); return s;
  },
});
/** The windmill on its hill, seen from the side to which its sails look: its cap swings, or the last fire burns on it. */
const windmill = (part: "calm" | "swings" | "burns"): Recipe => windy({
  seconds: 2, hide: ["decals", "arrow"],
  make() {
    const s = blank(), g = ground(-5, -3, -32); children([]); blowing(s, {}, { axis: autumn.wind!.axes[2], to: 2, next: 0, cap: part === "calm" ? 0 : part === "swings" ? 0.42 : 0.55 });
    s.opening = part === "burns" ? { pos: add(surfacePoint(autumn, HILL), HILL, 7.7), normal: HILL, smoke: 1, open: 1 } : null;
    view.eye = g.at(0, 5, -3.5); view.at = g.at(-0.3, 5.6, 8); view.up = g.up; view.fov = 50;
    const hero = point(0.27, 0.72, 7); rocketAt(s, hero, toward(hero, 0.6, 0.7, -0.3), toward(hero, -0.1, 0.15, 1)); return s;
  },
});
/** High on the windmill: water goes between two sails, or the fire blows and the rocket keeps away. */
const upHigh = (part: "gap" | "gap-low" | "near" | "back"): Recipe => windy({
  seconds: part === "gap-low" ? 2 : 1.2, hide: ["decals"],
  make() {
    const s = blank(), spot = autumn.inside.fires[0].pos, blows = part === "near" || part === "back"; s.phase = "inside"; children([]); blowing(s);
    s.mill = { turn: blows ? 0.785 : -0.42, speed: 0, face: blows ? 0.12 : -0.2, gap: 1, free: 0 };
    s.fires = [{ id: 1, pos: [...spot], normal: [0, 1, 0], size: part === "gap-low" ? 1 : part === "near" ? 3 : part === "back" ? 5 : 4, wet: part === "gap-low" ? 1 : 0, miss: 0, breath: blows ? 1 : 0, source: 0 }];
    view.eye = add(spot, [-1.4, 1.2, 14]); view.at = add(spot, [-0.9, -0.6, 0]); view.up = [0, 1, 0]; view.fov = 42;
    const hero = part === "back" ? point(0.2, 0.7, 9) : part === "near" ? point(0.42, 0.6, 10) : point(0.24, 0.5, 8.4);
    rocketAt(s, hero, part === "back" ? toward(hero, -0.7, 0.6, 0.3) : toward(hero, 0.6, 0.7, -0.4), toward(hero, 0, 0.1, 1));
    if (!blows) { jetTo(s, spot, "water"); s.jet.hit = [0, 0, 1]; } return s;
  }, then: part === "back" ? (s) => scene.event({ e: "fireFed", id: 1, pos: s.fires[0].pos }, s) : undefined,
});
/** The boot: a star flies into its nose, the sneeze that goes past the rocket, and the open sole. */
const sniffer = (part: "nose" | "plug" | "aside" | "miss" | "sole" | "clap" | "fill"): Recipe => windy({
  seconds: part === "clap" ? 0.1 : part === "miss" ? 0.2 : 0.9, hide: ["halos", "decals"],
  make() {
    const s = blank(), lies = part === "sole" || part === "fill" || part === "clap", out = part === "aside" || part === "miss"; s.phase = "boss"; children([]); props.clear(); s.rocket.speed = 4; blowing(s);
    const act = { nose: ["sniff", 0.7, 2.4], plug: ["plug", 0.1, 1.5], aside: ["sniff", 1.52, 2.4], miss: ["sneeze", 0.42, 1.3], sole: ["back", 1.2, 5], fill: ["back", 1.2, 5], clap: ["hurt", 0.3, 2.4] }[part] as [string, number, number];
    s.boss = { id: "boot", pos: [0, -4.9, -12], nose: [0, 0, 1], act: act[0] as never, t: act[1], len: act[2], stage: 0, v: { tx: out ? -2.2 : lies ? -3 : 2.2, ty: 3.4, tz: 12, locked: out || part === "plug" ? 1 : 0, what: 0, fill: part === "fill" ? 0.4 : 0, part: 0, react: 0, wrong: 0 } };
    view.eye = lies ? [0.6, 1.2, 9] : [-0.2, 1.2, 9]; view.at = lies ? [0.2, -1.2, -10] : [out ? 0.6 : -1.2, -0.6, -10]; view.up = [0, 1, 0]; view.fov = lies ? 38 : 41;
    const hero = part === "aside" ? point(0.35, 0.79, 11) : part === "miss" ? point(0.76, 0.66, 11) : point(lies ? 0.27 : 0.27, 0.7, 11);
    rocketAt(s, hero, toward(hero, part === "miss" ? 0.6 : 0.55, 0.8, -0.4), toward(hero, 0, 0.2, 1));
    if (part === "nose") put("star", 0.48, 0.6, 11, 0.95, [0.1, 0.1, 1]);
    if (part === "plug") put("star", 0.635, 0.63, 13, 0.95, [0.1, -0.1, 1]);
    if (part === "sole") put("star", 0.41, 0.5, 11, 0.95, [0.1, 0.1, 1]);
    if (part === "fill") jetTo(s, [2.2, 0.1, -12.2], "water");
    return s;
  },
});
Object.assign(RECIPES, {
  "autumn-try-spray": autumnSpray(4.2, 0, 1), "autumn-try-spray-low": autumnSpray(1, 1, 2),
  "autumn-do-pile": heap("smoke"), "autumn-do-pile-low": heap("wet"), "autumn-do-next": heap("next"), "autumn-do-mill": windmill("calm"), "autumn-do-mill-low": windmill("swings"), "autumn-do-cave": windmill("burns"),
  "autumn-do-gap": upHigh("gap"), "autumn-do-gap-low": upHigh("gap-low"), "autumn-do-back": upHigh("near"), "autumn-do-back-low": upHigh("back"),
  "autumn-try-nose": sniffer("nose"), "autumn-try-nose-low": sniffer("plug"), "autumn-do-aside": sniffer("aside"), "autumn-do-aside-low": sniffer("miss"), "autumn-try-sole": sniffer("sole"), "autumn-try-sole-low": sniffer("clap"), "autumn-do-rinse": sniffer("fill"),
  "autumn-do-stream": { ...sky((s) => {
    view.eye = [0, 52.6, 8.2]; view.at = [0, 62, -0.6]; view.up = [0, 0.7, 0.72]; view.fov = 44; const hero = point(0.36, 0.7, 9); rocketAt(s, hero, [0.35, 1, -0.1], toward(hero, 0, 0.3, 1));
    s.streams = [{ id: 1, from: [hero[0] - 1.4, hero[1] - 12, hero[2]], to: [hero[0] + 0.6, hero[1] + 24, hero[2]], wide: 2.4, in: 1 }]; put("star", 0.66, 0.3, 9, 1.1, [0.1, 0.1, 1]);
  }), on: autumn, seconds: 1.6 },
  "autumn-try-lake": windy({
    seconds: 1.4, hide: ["decals"],
    make() {
      const s = blank(), g = ground(-29, -28, 180); children([]); blowing(s);
      view.eye = g.at(0, 3.9, -7.5); view.at = g.at(0, 1.7, 2); view.up = g.up; view.fov = 38;
      const hero = point(0.5, 0.36, 7.4), low = g.at(-0.3, -0.2, 0); s.tank = 1; rocketAt(s, hero, toward(hero, 0.12, 1, 0), toward(hero, 0, 0.1, 1));
      s.jet = { ...s.jet, on: true, from: low, to: add(hero, g.up, -0.5), hit: g.up, aim: hero }; return s;
    },
  }),
  "autumn-do-climb": { ...sky((s) => {
    const hero = point(0.3, 0.68, 7.4); rocketAt(s, hero, toward(hero, 0.62, 0.78, -0.1), toward(hero, -0.2, 0.15, 1));
    put("star", 0.66, 0.27, 7, 1.1, [-0.2, -0.2, 1]); put("wheel", 0.87, 0.58, 8.6, 0.7, [-0.3, 0.1, 1]); put("ornament1", 0.24, 0.17, 9, 0.8, [0.2, 0.2, 1]);
  }, (s) => scene.event({ e: "pickup", kind: "star", pos: point(0.64, 0.3, 7.6) }, s)), on: autumn },
  "autumn-do-give": windy({
    seconds: 0.9, hide: ["decals"],
    make() {
      const s = blank(), g = ground(5, -33, 240), k = norm(g.at(1.1, 0, 0.3)); blowing(s);
      view.eye = g.at(0, 2.3, -5.2); view.at = g.at(0, 1.45, 1); view.up = g.up; view.fov = 40;
      children([{ lon: (Math.atan2(k[0], k[2]) * 180) / Math.PI, lat: (Math.asin(k[1]) * 180) / Math.PI, to: view.eye, body: 0, color: 0, act: "cheer", size: 1.9 }]);
      const hero = point(0.27, 0.36, 5.4), box = point(0.5, 0.47, 5), o = thing("present1"); rocketAt(s, hero, toward(hero, 0.5, 0.86, 0), toward(hero, 0, 0.2, 1));
      o.position.set(...box); o.scale.setScalar(0.62); o.up.set(...g.up); o.lookAt(...view.eye); props.clear(); props.add(o); return s;
    },
  }),
  /** The face of the boss, so near that its shaft is cut: it is always seen through a round window. And the whole boss in its sneeze for the page after a loss. */
  "boss-boot": { ...windy({
    seconds: 1.2, only: ["boot boss"], hide: ["boot effects"],
    make() {
      const s = blank(); s.phase = "boss"; children([]); s.rocket.pos = [0, 1, 40]; blowing(s);
      s.boss = { id: "boot", pos: [0, 0, 0], nose: [0, 0, 1], act: "idle", t: 0.4, len: 9, stage: 0, v: { tx: -1, ty: 4, tz: 12, locked: 0, what: 0, fill: 0, part: 0, react: 0, wrong: 0 } };
      view.eye = [-1.2, 3.8, 26]; view.at = [-1.1, 3.5, 0]; view.up = [0, 1, 0]; view.fov = 20.5; return s;
    },
  }), size: [900, 900] },
  "loss-boot": { ...windy({
    seconds: 0.1, only: ["boot boss"],
    make() {
      const s = blank(); s.phase = "boss"; children([]); s.rocket.pos = [0, 1, 40]; blowing(s);
      s.boss = { id: "boot", pos: [0, 0, 0], nose: [0, 0, 1], act: "sneeze" as never, t: 0.4, len: 1.3, stage: 0, v: { tx: 6, ty: 3, tz: 12, locked: 1, what: 0, fill: 0, part: 0, react: 0, wrong: 0 } };
      view.eye = [-1.2, 4.6, 26]; view.at = [-0.2, 4.4, 0]; view.up = [0, 1, 0]; view.fov = 28; return s;
    },
  }), size: [900, 900] },
});
/** A clean picture for a store page: rocket, windmill, fire and leaves, without buttons. */
RECIPES["store-autumn"] = {
  size: [1600, 900], seconds: 2.4, on: autumn, hide: ["children", "decals", "arrow"],
  make() {
    const s = blank(), g = ground(4, -23, -2); children([]); blowing(s, {}, { axis: autumn.wind!.axes[2], to: 2, next: 0 });
    s.fires = [{ id: 1, pos: surfacePoint(autumn, HOTTEST), normal: HOTTEST, size: 5, wet: 0, miss: 0, source: 0 }];
    view.eye = g.at(-0.8, 5, -6); view.at = g.at(-1, 3.1, 6); view.up = norm(add(g.up, g.right, 0.06)); view.fov = 47;
    const hero = point(0.53, 0.4, 7), to = add(surfacePoint(autumn, HOTTEST), HOTTEST, 0.8); rocketAt(s, hero, toward(hero, 0.8, 0.55, -0.2), toward(hero, -0.1, 0.1, 1)); jetTo(s, to, "water"); s.jet.hit = HOTTEST; return s;
  },
};
/** The real autumn planet: the windmill over the red and golden wood. */
for (const mode of ["burning", "saved", "dark"] as const) RECIPES[`autumn-${mode}`] = {
  size: [900, 900], seconds: mode === "burning" ? 2 : 1, only: ["globe", "fx", "props"], hide: ["arrow", "far sky"], on: autumn, grow: 1.35, gain: { dark: 2.4, burning: 1.2, saved: 1.7 }[mode], night: mode === "dark" ? 0.6 : 1,
  make() {
    const s = blank(); children([]); s.rocket.pos = AWAY; view.eye = scale(at(-8, -10), 90); view.at = [0, 0, 0]; view.up = [0, 1, 0]; view.fov = (2 * Math.atan(/* The trees are tall. */ 26.5 / 90) * 180) / Math.PI;
    blowing(s, {}, { axis: autumn.wind!.axes[2], to: 2 }); s.opening = null; if (mode === "burning") s.fires = [fire(12, -8, 9), fire(-38, -4, 8), fire(38, 16, 8), fire(-10, -44, 7)].map((f, i) => ({ ...f, source: i }));
    if (mode === "saved") s.party = 1;
    return s;
  },
};

// ------------------------------------------------------------ the same steps on the vegetable planet
const noon = (recipe: Omit<Recipe, "size" | "on">): Recipe => ({ size: [720, 720], on: farm, ...recipe, hide: ["children", ...(recipe.hide ?? [])] });
const lonOf = (d: V3) => (Math.atan2(d[0], d[2]) * 180) / Math.PI, latOf = (d: V3) => (Math.asin(norm(d)[1]) * 180) / Math.PI;
/** The carrots stand still, but one: `state` is its wiggle and the water in its hole. */
const growing = (s: LevelState, which = -1, state: Partial<NonNullable<LevelState["holes"]>[number]> = {}, inside = false) => { s.holes = Array.from({ length: inside ? 3 : farm.holes!.length }, (_, i) => ({ wiggle: 0, wet: 0, open: 0, ...(i === which ? state : {}) })); s.digs = []; };
const farmSpray = (size: number, soaked: number, seconds: number): Recipe => noon({
  seconds, hide: ["decals"],
  make() {
    const s = blank(), g = ground(4, -14, 20), f = fire(0, 0, size, soaked); children([]); growing(s);
    view.eye = g.at(0.6, 3.9, -4.6); view.at = g.at(0.6, 1.9, 3); view.up = g.up; view.fov = 46;
    f.pos = g.at(2.1, 0, 1.6); f.normal = g.up; s.fires = [f];
    const hero = point(0.3, 0.44, 6.6); rocketAt(s, hero, toward(hero, 0.86, 0.5, -0.1), toward(hero, 0, 0.1, 1)); jetTo(s, f.pos, "water"); s.jet.hit = f.normal; return s;
  },
});
/** The carrot wiggles, the hump comes, and water fills its hole. Then the fountain. */
const carrot = (part: "wiggle" | "drown"): Recipe => noon({
  seconds: part === "drown" ? 0.3 : 1.6, hide: ["decals", "arrow"],
  make() {
    const s = blank(), way = farm.holes![1].dir, from = farm.fires[0].dir, g = ground(lonOf(way), latOf(way), 112), hot = part === "wiggle"; children([]); growing(s, 1, hot ? { wiggle: 0.8, wet: 0.2 } : { wet: 1 });
    if (hot) { s.fires = [{ id: 1, pos: surfacePoint(farm, from), normal: from, size: 2.5, wet: 0, miss: 0, source: 0, under: 1 }]; s.digs = [{ id: 1, from, by: norm(add(from, way)), to: 1, p: 0.7 }]; }
    view.eye = g.at(0.2, 4.8, -10.4); view.at = g.at(-0.5, 1.9, 0); view.up = g.up; view.fov = 40;
    const hero = point(0.22, 0.43, 8.2), hole = surfacePoint(farm, way); rocketAt(s, hero, toward(hero, 0.8, 0.5, -0.3), toward(hero, 0, 0.1, 1)); if (hot) { jetTo(s, add(hole, g.up, 0.4), "water"); s.jet.hit = g.up; } return s;
  }, then: part === "drown" ? (s) => { const pos = surfacePoint(farm, farm.holes![1].dir); scene.event({ e: "drown", hole: 1, pos }, s); run(0.28); } : undefined,
});
/** The greenhouse on its hill, with smoke from its door. */
const glassHouse: Recipe = noon({
  seconds: 2.4, hide: ["decals", "arrow"],
  make() {
    const s = blank(), def = farm.opening, up = norm(def.dir), pos = surfacePoint(farm, up), g = ground(lonOf(def.gate!), latOf(def.gate!), -33); children([]); growing(s);
    s.opening = { pos: add(pos, up, 1.6), normal: up, smoke: 1, open: 1 };
    view.eye = g.at(0.8, 4.4, -5.8); view.at = add(pos, up, 3.6); view.up = g.up; view.fov = 46;
    const hero = point(0.27, 0.7, 6.4); rocketAt(s, hero, toward(hero, 0.6, 0.7, -0.4), toward(hero, -0.1, 0.15, 1)); return s;
  },
});
/** In the hall: the fire is in the earth, and one of the three carrots wiggles. */
const compost: Recipe = noon({
  seconds: 1.6, hide: ["decals"],
  make() {
    const s = blank(); s.phase = "inside"; children([]); growing(s, 2, { wiggle: 0.8 }, true); s.heap = { at: 2, left: 3, roof: 0 };
    s.fires = [{ id: 1, pos: [5.2, -4.5, -53.6], normal: [0, 1, 0], size: 4, wet: 0, miss: 0, source: 0, under: 1 }];
    view.eye = [2.2, 0.4, -39]; view.at = [2.7, -2.4, -54]; view.up = [0, 1, 0]; view.fov = 42;
    const hero = point(0.24, 0.72, 7.4); rocketAt(s, hero, toward(hero, 0.45, 0.85, -0.4), toward(hero, 0, 0.1, 1)); return s;
  },
});
/** The pot: between its rings, water on its fire, and the open soup. */
const cook = (part: "ring" | "between" | "under" | "cold" | "soup" | "gulp" | "fill"): Recipe => noon({
  seconds: part === "gulp" ? 0.25 : part === "between" ? 0.3 : 0.9, hide: ["halos", "decals"],
  make() {
    const s = blank(), rings = part === "ring" || part === "between"; s.phase = "boss"; children([]); props.clear(); s.rocket.speed = 4; growing(s);
    const act = { ring: ["sign", 1.5, 2.2], between: ["toss", 1.0, 2], under: ["toss", 1.1, 2], cold: ["cold", 1, 2.2], soup: ["open", 1.4, 5], gulp: ["hurt", 0.25, 2.6], fill: ["open", 1.4, 5] }[part] as [string, number, number];
    s.boss = { id: "pot", pos: [0, -4.9, -7], nose: [0, 0, 1], act: act[0] as never, t: act[1], len: act[2], stage: 0, v: { ax: -1.9, bx: 3, cx: -6.8, az: 7, bz: 7, cz: 7, locked: rings ? 1 : 0, wet: part === "cold" ? 1 : 0, cover: 0, fill: part === "fill" ? 0.5 : 0, part: 0, after: 0, react: 0, wrong: 0 } };
    view.eye = rings ? [-0.7, 4, 12.4] : [0.2, 1.9, 9]; view.at = rings ? [-0.7, -2.4, -3] : [-0.9, -1.4, -7]; view.up = [0, 1, 0]; view.fov = rings ? 38 : 40;
    const hero = rings ? ([part === "ring" ? -1.9 : 0.55, -1.8, 0] as V3) : point(0.29, 0.69, 9.4);
    rocketAt(s, hero, rings ? toward(hero, part === "ring" ? 0.7 : 0.15, 0.8, -0.3) : toward(hero, 0.6, 0.75, -0.4), toward(hero, 0, 0.2, 1));
    if (part === "soup") put("star", 0.41, 0.5, 8.6, 0.95, [0.1, 0.1, 1]);
    if (part === "under") jetTo(s, [-0.2, -2.5, -6], "water");
    if (part === "fill") jetTo(s, [0, -0.75, -5.6], "water");
    return s;
  },
});
Object.assign(RECIPES, {
  "farm-try-spray": farmSpray(4.2, 0, 1), "farm-try-spray-low": farmSpray(1, 1, 2),
  "farm-do-carrot": carrot("wiggle"), "farm-do-carrot-low": carrot("drown"), "farm-do-cave": glassHouse, "farm-do-peek": compost,
  "farm-try-rings": cook("ring"), "farm-try-rings-low": cook("between"), "farm-try-under": cook("under"), "farm-try-under-low": cook("cold"), "farm-try-soup": cook("soup"), "farm-try-soup-low": cook("gulp"), "farm-do-rinse": cook("fill"),
  "farm-do-sprout": { ...sky((s) => {
    const hero = point(0.32, 0.76, 8.4); rocketAt(s, hero, toward(hero, 0.5, 0.86, -0.1), toward(hero, 0, 0.3, 1));
    s.things = ([[0.13, 0.26, 0], [0.56, 0.44, 0.8], [0.93, 0.24, 0]] as const).map(([x, y, alert]) => ({ ...float("sprout", point(x, y, alert ? 15 : 21), 1.2), alert, lit: 0 }));
  }), on: farm, seconds: 1.2 },
  "farm-try-lake": noon({
    seconds: 1.4, hide: ["decals"],
    make() {
      const s = blank(), g = ground(-31, -26, 200); children([]); growing(s);
      view.eye = g.at(0, 3.9, -7.5); view.at = g.at(0, 1.7, 2); view.up = g.up; view.fov = 38;
      const hero = point(0.5, 0.36, 7.4), low = g.at(-0.3, -0.2, 0); s.tank = 1; rocketAt(s, hero, toward(hero, 0.12, 1, 0), toward(hero, 0, 0.1, 1));
      s.jet = { ...s.jet, on: true, from: low, to: add(hero, g.up, -0.5), hit: g.up, aim: hero }; return s;
    },
  }),
  "farm-do-climb": { ...sky((s) => {
    const hero = point(0.3, 0.68, 7.4); rocketAt(s, hero, toward(hero, 0.62, 0.78, -0.1), toward(hero, -0.2, 0.15, 1));
    put("star", 0.66, 0.27, 7, 1.1, [-0.2, -0.2, 1]); put("wheel", 0.87, 0.58, 8.6, 0.7, [-0.3, 0.1, 1]); put("land0", 0.24, 0.17, 9, 0.8, [0.2, 0.2, 1]);
  }, (s) => scene.event({ e: "pickup", kind: "star", pos: point(0.64, 0.3, 7.6) }, s)), on: farm },
  "farm-do-give": noon({
    seconds: 0.9, hide: ["decals"],
    make() {
      const s = blank(), g = ground(-3, -24, 150), k = norm(g.at(1.1, 0, 0.3)); growing(s);
      view.eye = g.at(0, 2.3, -5.2); view.at = g.at(0, 1.45, 1); view.up = g.up; view.fov = 40;
      children([{ lon: lonOf(k), lat: latOf(k), to: view.eye, body: 0, color: 2, act: "cheer", size: 1.9 }]);
      const hero = point(0.27, 0.36, 5.4), box = point(0.5, 0.47, 5), o = thing("present1"); rocketAt(s, hero, toward(hero, 0.5, 0.86, 0), toward(hero, 0, 0.2, 1));
      o.position.set(...box); o.scale.setScalar(0.62); o.up.set(...g.up); o.lookAt(...view.eye); props.clear(); props.add(o); return s;
    },
  }),
  /** The face of the pot with its hat. For the page after a loss: the hat flies, and the dumplings with it. */
  "boss-pot": { ...noon({
    seconds: 1.2, only: ["pot boss"],
    make() {
      const s = blank(); s.phase = "boss"; children([]); s.rocket.pos = [0, 1, 40]; growing(s);
      s.boss = { id: "pot", pos: [0, 0, 0], nose: [0, 0, 1], act: "idle", t: 0.4, len: 9, stage: 0, v: { ax: 0, bx: 0, cx: 0, az: 7, bz: 7, cz: 7, locked: 0, wet: 0, cover: 0, fill: 0, part: 0, after: 0, react: 0, wrong: 0 } };
      view.eye = [-1.2, 5, 26]; view.at = [-1.2, 4.6, 0]; view.up = [0, 1, 0]; view.fov = 23; return s;
    },
  }), size: [900, 900] },
  "loss-pot": { ...noon({
    seconds: 0.1, only: ["pot boss"],
    make() {
      const s = blank(); s.phase = "boss"; children([]); s.rocket.pos = [0, 1, 40]; growing(s);
      s.boss = { id: "pot", pos: [0, 0, 0], nose: [0, 0, 1], act: "toss", t: 0.62, len: 2, stage: 0, v: { ax: -4, bx: 3, cx: 5, az: 9, bz: 9, cz: 9, locked: 1, wet: 0, cover: 0, fill: 0, part: 0, after: 0, react: 0, wrong: 0 } };
      view.eye = [-1, 5.8, 26]; view.at = [-1, 5.7, 0]; view.up = [0, 1, 0]; view.fov = 31; return s;
    },
  }), size: [900, 900] },
});
/** A clean picture for a store page: rocket, greenhouse, and the carrot that wiggles while the fire runs to it. */
RECIPES["store-farm"] = {
  size: [1600, 900], seconds: 1.6, on: farm, hide: ["children", "decals", "arrow"],
  make() {
    const s = blank(), g = ground(6, -10, -24), way = farm.holes![0].dir, from = farm.fires[0].dir; children([]); growing(s, 0, { wiggle: 0.8, wet: 0.2 });
    s.fires = [{ id: 1, pos: surfacePoint(farm, from), normal: from, size: 2.5, wet: 0, miss: 0, source: 0, under: 1 }]; s.digs = [{ id: 1, from, by: norm(add(from, way)), to: 0, p: 0.72 }];
    view.eye = g.at(-0.6, 5.4, -4.6); view.at = g.at(-0.5, 1.5, 6); view.up = norm(add(g.up, g.right, 0.03)); view.fov = 42;
    const hero = point(0.79, 0.4, 6.4), hole = surfacePoint(farm, way); rocketAt(s, hero, toward(hero, -0.8, 0.5, -0.3), toward(hero, 0.1, 0.1, 1)); jetTo(s, add(hole, norm(way), 0.4), "water"); s.jet.hit = way; return s;
  },
};
/** The real farm planet: the glass house on its hill, the pond, the striped beds and the big vegetables. */
for (const mode of ["burning", "saved", "dark"] as const) RECIPES[`farm-${mode}`] = {
  size: [900, 900], seconds: mode === "burning" ? 2 : 1, only: ["globe", "fx", "props"], hide: ["arrow", "far sky"], on: farm, grow: 1.35, gain: { dark: 2.2, burning: 1.15, saved: 1.3 }[mode], night: mode === "dark" ? 0.6 : 1,
  make() {
    const s = blank(); children([]); s.rocket.pos = AWAY; view.eye = scale(at(-14, -14), 90); view.at = [0, 0, 0]; view.up = [0, 1, 0]; view.fov = (2 * Math.atan(26 / 90) * 180) / Math.PI;
    s.opening = null; if (mode === "burning") s.fires = [fire(14, -16, 9), fire(-52, -20, 8), fire(34, 18, 8), fire(-14, -48, 7)].map((f, i) => ({ ...f, source: i }));
    if (mode === "saved") s.party = 1;
    return s;
  },
};

// ------------------------------------------------------------ the same steps on the race planet
const desert = (recipe: Omit<Recipe, "size" | "on">): Recipe => ({ size: [720, 720], on: race, ...recipe, hide: ["children", "guide", "dust", "arrow", ...(recipe.hide ?? [])] });
/** A place on the road, `m` metres along it: `(right, up, ahead)`, and ahead is where the cars drive. */
function onRoad(m: number) {
  const { dir, pos, way } = roadAt(race, m), right = cross(way, dir);
  return { up: dir, ahead: way, right, at: (r: number, u: number, f: number): V3 => add(add(add(pos, right, r), dir, u), way, f) };
}
/** One burning car, `back` metres before the light `n`. `red`: how long the light still stops it. */
function drives(s: LevelState, n: number, back: number, size: number, state: { red?: number; ask?: boolean; speed?: number; brake?: number; wet?: number } = {}) {
  const m = race.track!.lights[n] - back, { dir, pos } = roadAt(race, m), f: Fire = { id: 0, pos: add(pos, dir, 0.9), normal: dir, size, wet: state.wet ?? 0, miss: 0, source: 0 };
  s.fires = [f]; s.cars = [{ id: 0, m, speed: state.speed ?? 0, brake: state.brake ?? 0 }]; s.tanker = null;
  s.signals = race.track!.lights.map((_, i) => ({ red: i === n ? state.red ?? 0 : 0, ask: i === n && !!state.ask }));
  s.opening = { pos: surfacePoint(race, race.opening.dir), normal: race.opening.dir, smoke: 0, open: 0 }; return f;
}
/** The burning car comes to the light at green. Then the light is red, and it stands. */
const signalAt = (red: boolean): Recipe => desert({
  seconds: 1.2,
  make() {
    const s = blank(), g = onRoad(race.track!.lights[1]); children([]); drives(s, 1, red ? 2.4 : 3.4, 4.4, red ? { red: 0.8, brake: 1 } : { ask: true, speed: 8 });
    view.eye = g.at(-3.6, 4.1, -12); view.at = g.at(0.3, 1.9, 0); view.up = g.up; view.fov = 38;
    const hero = point(0.17, 0.52, 8.6); rocketAt(s, hero, toward(hero, 0.7, 0.7, -0.3), toward(hero, 0, 0.1, 1)); return s;
  },
});
/** It stands at red, and the water comes. */
const stands = (size: number, wet: number, seconds: number, card = true): Recipe => desert({
  seconds, hide: ["rings"],
  make() {
    const s = blank(), n = 1, g = onRoad(race.track!.lights[n] - (card ? 2.6 : 3.2)); children([]); const f = drives(s, n, 2.6, size, { red: 0.8, brake: 1, wet });
    view.eye = card ? g.at(-7, 3.4, -4) : g.at(-5.6, 3.2, -5.8); view.at = g.at(-0.2, 1.7, card ? 0.6 : 0.4); view.up = g.up; view.fov = card ? 46 : 42;
    const hero = point(0.17, 0.66, 5.6); rocketAt(s, hero, toward(hero, 0.6, 0.8, -0.1), toward(hero, 0, 0.1, 1)); jetTo(s, add(f.pos, g.ahead, -1), "water"); s.jet.hit = f.normal; return s;
  },
});
/** The great garage with smoke from its gate. */
const pitGarage: Recipe = desert({
  seconds: 2.4,
  make() {
    const s = blank(), def = race.opening, up = norm(def.dir), pos = surfacePoint(race, up), near = nearRoad(race.track!, up), road = roadAt(race, near.m).pos; children([]); drives(s, 1, 60, 0); s.fires = [];
    s.opening = { pos: add(pos, up, 1.6), normal: up, smoke: 1, open: 0 }; const out = norm(add(road, pos, -1)), side = cross(out, up);
    view.eye = add(add(add(pos, out, 16), up, 5.4), side, -3); view.at = add(pos, up, 2.8); view.up = up; view.fov = 44;
    const hero = point(0.24, 0.72, 6.4); rocketAt(s, hero, toward(hero, 0.6, 0.75, -0.4), toward(hero, -0.1, 0.15, 1)); return s;
  },
});
/** The duel with the traffic light. */
const crossing = (part: "ball" | "mirror" | "go" | "hit"): Recipe => desert({
  seconds: part === "hit" ? 0.3 : part === "ball" ? 0.4 : 0.9, hide: ["halos", "decals", ...(part === "ball" ? ["marks"] : [])],
  make() {
    const s = blank(); s.phase = "boss"; children([]); props.clear(); s.rocket.speed = 4; s.signals = []; s.cars = [];
    const act = { ball: ["yellow", 1, 2.4], mirror: ["dazed", 0.9, 4.5], go: ["green", 0.8, 4], hit: ["hurt", 0.6, 2.6] }[part] as [string, number, number];
    s.boss = { id: "light", pos: [0, -4.9, -7], nose: [0, 0, 1], act: act[0] as never, t: act[1], len: act[2], stage: 0, v: { caught: 0, lie: 0, wrong: 0, react: 0, fill: part === "go" ? 0.5 : 0, part: 0 } };
    view.eye = [-0.4, 1.8, 10.6]; view.at = [-0.9, -0.2, -7]; view.up = [0, 1, 0]; view.fov = 44;
    const hero = point(0.22, 0.7, 9.8); rocketAt(s, hero, toward(hero, 0.62, 0.75, -0.4), toward(hero, 0, 0.2, 1));
    if (part === "ball") { put("ornament", 0.4, 0.45, 9.4, 0.8, [0.1, 0.1, 1]); }
    if (part === "go") jetTo(s, STAR, "water");
    return s;
  },
});
Object.assign(RECIPES, {
  "race-do-signal": signalAt(false), "race-do-signal-low": signalAt(true), "race-do-stopped": stands(4.2, 0, 1), "race-do-stopped-low": stands(1.4, 1, 2),
  "race-try-spray": stands(4.2, 0, 1, false), "race-try-spray-low": stands(1.4, 1, 2, false), "race-do-cave": pitGarage,
  "race-try-ball": crossing("ball"), "race-try-ball-low": crossing("mirror"), "race-try-go": crossing("go"), "race-try-go-low": crossing("hit"),
  "race-do-row": { ...sky((s) => {
    const hero = point(0.5, 0.79, 9), row = point(0.5, 0.56, 21), a = axes(); rocketAt(s, hero, toward(hero, 0.1, 0.98, -0.1), toward(hero, 0, 0.3, 1));
    s.things = [{ ...float("signal", point(0.5, 0.3, 15), 1.25), lit: 0 }, ...[-2, -1, 0, 1, 2].map((i) => ({ ...float("racecar", add(row, a.right, i * 5.1), 1.2, 1), id: i + 5 }))];
  }), on: race, seconds: 1.2, hide: ["halos", "arrow"] },
  "race-try-lake": desert({
    seconds: 1.4, hide: ["decals"],
    make() {
      const s = blank(), g = ground(120, 10, 200); children([]); drives(s, 0, 60, 0); s.fires = [];
      view.eye = g.at(0, 3.9, -7.5); view.at = g.at(0, 1.7, 2); view.up = g.up; view.fov = 38;
      const hero = point(0.5, 0.36, 7.4), low = g.at(-0.3, -0.2, 0); s.tank = 1; rocketAt(s, hero, toward(hero, 0.12, 1, 0), toward(hero, 0, 0.1, 1));
      s.jet = { ...s.jet, on: true, from: low, to: add(hero, g.up, -0.5), hit: g.up, aim: hero }; return s;
    },
  }),
  "race-do-climb": { ...sky((s) => {
    const hero = point(0.3, 0.68, 7.4); rocketAt(s, hero, toward(hero, 0.62, 0.78, -0.1), toward(hero, -0.2, 0.15, 1));
    put("ornament", 0.66, 0.27, 7, 0.95, [-0.2, -0.2, 1]); put("wheel", 0.87, 0.58, 8.6, 0.7, [-0.3, 0.1, 1]); put("star", 0.24, 0.17, 9, 0.7, [0.2, 0.2, 1]);
  }, (s) => scene.event({ e: "pickup", kind: "ornament", pos: point(0.64, 0.3, 7.6) }, s)), on: race },
  "race-do-give": desert({
    seconds: 0.9, hide: ["decals"],
    make() {
      const s = blank(), g = ground(-8, -26, 60), k = norm(g.at(1.1, 0, 0.3)); drives(s, 0, 60, 0); s.fires = [];
      view.eye = g.at(0, 2.3, -5.2); view.at = g.at(0, 1.45, 1); view.up = g.up; view.fov = 40;
      children([{ lon: lonOf(k), lat: latOf(k), to: view.eye, body: 1, color: 1, act: "cheer", size: 1.9 }]);
      const hero = point(0.27, 0.36, 5.4), box = point(0.5, 0.47, 5), o = thing("present1"); rocketAt(s, hero, toward(hero, 0.5, 0.86, 0), toward(hero, 0, 0.2, 1));
      o.position.set(...box); o.scale.setScalar(0.62); o.up.set(...g.up); o.lookAt(...view.eye); props.clear(); props.add(o); return s;
    },
  }),
  /** The face of the traffic light. For the page after a loss: it is red, and its hand says stop. */
  "boss-light": { ...desert({
    seconds: 1.2, only: ["light boss"], hide: ["light effects"],
    make() {
      const s = blank(); s.phase = "boss"; children([]); s.rocket.pos = [0, 1, 40]; s.signals = []; s.cars = [];
      s.boss = { id: "light", pos: [0, 0, 0], nose: [0, 0, 1], act: "idle", t: 0.4, len: 9, stage: 0, v: { caught: 0, lie: 0, wrong: 0, react: 0, fill: 0, part: 0 } };
      view.eye = [-1, 5.6, 26]; view.at = [-1, 5, 0]; view.up = [0, 1, 0]; view.fov = 25; return s;
    },
  }), size: [900, 900] },
  "loss-light": { ...desert({
    seconds: 0.4, only: ["light boss"], hide: ["light effects"],
    make() {
      const s = blank(); s.phase = "boss"; children([]); s.rocket.pos = [0, 1, 40]; s.signals = []; s.cars = [];
      s.boss = { id: "light", pos: [0, 0, 0], nose: [0, 0, 1], act: "red", t: 0.8, len: 2.6, stage: 0, v: { caught: 0, lie: 0, wrong: 0, react: 0, fill: 0, part: 0 } };
      view.eye = [0, 5.4, 26]; view.at = [0, 5, 0]; view.up = [0, 1, 0]; view.fov = 26; return s;
    },
  }), size: [900, 900] },
});
/** A clean picture for a store page: the red light, the burning car before it, and the water. */
RECIPES["store-race"] = {
  size: [1600, 900], seconds: 1.4, on: race, hide: ["children", "guide", "arrow", "rings"],
  make() {
    const s = blank(), n = 1, g = onRoad(race.track!.lights[n] - 3); children([]); const f = drives(s, n, 3, 4.6, { red: 0.8, brake: 1 });
    view.eye = g.at(-7.6, 3.5, -5); view.at = g.at(0.6, 2.2, 0.6); view.up = g.up; view.fov = 44;
    const hero = point(0.16, 0.68, 6.2); rocketAt(s, hero, toward(hero, 0.75, 0.65, -0.1), toward(hero, 0, 0.1, 1)); jetTo(s, add(f.pos, g.ahead, -1), "water"); s.jet.hit = f.normal; return s;
  },
};
// ------------------------------------------------------------ the same steps on the pink tree
const pinkTree = (recipe: Omit<Recipe, "size" | "on">): Recipe => ({ size: [720, 720], on: tree, ...recipe, hide: ["children", "guide", "dust", "arrow", "sprinkles", "garland", ...(recipe.hide ?? [])] });
/** Outside, nothing burns yet. `signs` over 0: ball `hot` has the last fire, and one sign after the other tells it. */
function onTree(s: LevelState, hot = 0, signs = 0) {
  const o = tree.opening, pos = surfacePoint(tree, o.dir); s.opening = { pos, normal: norm(o.dir), smoke: signs ? 1 : 0, open: 0 };
  s.mirrors = tree.mirrors!.map((m) => { const p = surfacePoint(tree, m.dir); return { pos: add(p, norm(p), MIRROR_HIGH), wash: 0, rest: 0, on: 0 }; });
  s.lids = { hot, at: null, tell: [0.4, 0.55, 0.8, 1][signs], signs, all: tree.comb!.lids.map((_, i) => ({ open: 0, soft: 0, steam: 0, wet: 0, who: i % 3 })) };
}
/** The real fire has smoke. Beside it the glass ball shows a flame without. */
const realFire: Recipe = pinkTree({
  seconds: 2.6, hide: ["rings", "decals"],
  make() {
    const s = blank(), g = ground(29.5, -5, 40), d = tree.fires[0].dir; children([]); onTree(s); s.fires = [{ ...fire(lonOf(d), latOf(d), 4.4), source: 0 }]; s.mirrors![0].on = 1; s.rocket.pos = AWAY;
    view.eye = g.at(-0.9, 4.4, -13.6); view.at = g.at(-1, 2.4, 0); view.up = g.up; view.fov = 42; return s;
  },
});
/** Water on the real fire. */
const treeSpray = (size: number, wet: number, seconds: number): Recipe => pinkTree({
  seconds, hide: ["rings", "decals"],
  make() {
    const s = blank(), d = tree.fires[0].dir, g = ground(lonOf(d), latOf(d), 215); children([]); onTree(s); const f = { ...fire(lonOf(d), latOf(d), size, wet), source: 0 }; s.fires = [f];
    view.eye = g.at(-1.4, 4.4, -10.5); view.at = g.at(-1.1, 1.9, 0); view.up = g.up; view.fov = 42;
    const hero = point(0.22, 0.6, 7.2); rocketAt(s, hero, toward(hero, 0.62, 0.78, -0.2), toward(hero, 0, 0.1, 1)); jetTo(s, add(f.pos, g.up, 0.5), "water"); s.jet.hit = f.normal; return s;
  },
});
/** The five balls at the foot of the top. */
const fiveBalls = (part: "all" | "one" | "steam" | "fire"): Recipe => pinkTree({
  seconds: part === "all" || part === "one" ? 3 : 1.2, hide: ["rings", "decals"],
  make() {
    const s = blank(), hot = part === "one" ? 2 : part === "all" ? 0 : 1, one = lidOf(tree, hot), up = norm(tree.opening.dir), middle = lidOf(tree, 2), side = cross(up, middle.out); children([]); onTree(s, hot, part === "one" ? 2 : 1); s.rocket.pos = AWAY; const ball = s.lids!.all[hot];
    if (part === "all") { view.eye = add(add(add(middle.pos, middle.out, 9), up, -0.4), side, -3.6); view.at = add(add(middle.pos, up, 1.8), side, -3.6); view.fov = 48; }
    else { view.eye = add(add(add(one.pos, one.out, part === "one" ? 8.6 : 7.6), up, 1.3), side, part === "one" ? 0 : -1.6); view.at = add(add(one.pos, up, part === "one" ? 0.7 : 0.4), side, part === "one" ? 0 : -0.7); view.fov = 44; }
    view.up = up;
    if (part === "steam" || part === "fire") {
      s.lids!.at = hot; ball.wet = 1; ball.steam = part === "steam" ? 1 : 0; ball.soft = part === "fire" ? 0.5 : 0;
      const hero = point(0.2, 0.68, 5); rocketAt(s, hero, toward(hero, 0.7, 0.62, -0.5), toward(hero, 0, 0.15, 1)); jetTo(s, one.pos, part === "fire" ? "fire" : "water");
    }
    return s;
  },
  ...(part === "steam" && { then: (s: LevelState) => { const one = lidOf(tree, 1); for (const k of [0, 1]) scene.event({ e: "steam", lid: 1, hot: true, pos: add(add(one.pos, one.out, 1.4), norm(one.pos), 0.6 + k) }, s); } }),
});
/** In the last ball: the real flame has smoke, and the two others stand behind glass. */
const ballRoom: Recipe = pinkTree({
  seconds: 2.6, hide: ["rings", "decals"],
  make() {
    const s = blank(), [left, front, right] = tree.inside.hall!.places; s.phase = "inside"; children([]); s.rocket.pos = [9, 2, -40]; s.opening = null; s.lids = undefined;
    s.fires = [{ id: 0, pos: left, normal: [0, 1, 0], size: 5, wet: 0, miss: 0, source: 0 }]; s.mirrors = [front, right].map((p) => ({ pos: add(p, [0, 1, 0], MIRROR_HIGH), wash: 0, rest: 0, on: 1 })); s.hall = { turn: 0, open: 0 };
    view.eye = [-1.6, -1.8, -43.4]; view.at = [-3, -3, -56]; view.up = [0, 1, 0]; view.fov = 50; return s;
  },
});
/** The duel with the glove. */
const greet = (part: "cut" | "stuck" | "palm" | "hit" | "wash"): Recipe => pinkTree({
  seconds: part === "hit" ? 0.35 : 0.8, hide: ["halos", "decals", "places", "aura", ...(part === "stuck" ? ["target"] : [])],
  make() {
    const s = blank(); s.phase = "boss"; children([]); props.clear(); s.rocket.speed = 4; onTree(s); s.lids = undefined;
    const act = { cut: ["signs", 0.4, 2.8], stuck: ["open", 0.6, 4.5], palm: ["open", 0.5, 3], hit: ["hurt", 0.35, 2.2], wash: ["open", 0.8, 3] }[part] as [string, number, number];
    s.boss = { id: "glove", pos: [0, -4.9, -7], nose: [0, 0, 1], act: act[0] as never, t: act[1], len: act[2], stage: 1, v: { ...HAND, a: 3, sign: 3, ax: 40, react: part === "hit" ? 5 : 0, locked: part === "cut" ? 1 : 0, stuck: part === "stuck" ? 1 : 0, fill: part === "wash" ? 0.5 : 0 } };
    view.eye = [-1.7, 1.4, 10.4]; view.at = [-2.5, -0.8, -7]; view.up = [0, 1, 0]; view.fov = 44;
    const hero = point(0.25, 0.72, 10.4); rocketAt(s, hero, toward(hero, 0.62, 0.75, -0.4), toward(hero, 0, 0.2, 1));
    if (part === "cut") put("land0", 0.4, 0.36, 7.6, 0.78, [0.15, -0.6, 1]);
    if (part === "palm") put("star", 0.36, 0.52, 7.4, 0.95, [0.1, 0.1, 1]);
    if (part === "wash") jetTo(s, [0, -1, -6.2], "water");
    return s;
  },
  ...(part === "hit" && { then: (s: LevelState) => scene.event({ e: "bossHit", tool: "star", stage: 1, pos: [0, -1, -5.6] }, s) }),
});
const HAND = { sign: 1, a: 1, b: 2, real: 0, side: 0, ax: 0, wrong: 0, react: 0, locked: 0, fill: 0, part: 0, wet: 0, stuck: 0 };
/** The glove alone. After a loss it is the fist. */
const hand = (fist: boolean): Recipe => ({ ...pinkTree({
  seconds: 0.6, only: ["glove boss"], hide: ["glove effects"],
  make() {
    const s = blank(); s.phase = "boss"; children([]); s.rocket.pos = [0, 1, 40]; onTree(s); s.lids = undefined;
    s.boss = { id: "glove", pos: [0, 0, 0], nose: [0, 0, 1], act: fist ? "sign" : "open", t: 0.8, len: fist ? 6 : 9, stage: 0, v: { ...HAND } };
    const x = fist ? -1.4 : -0.9, y = fist ? 3.9 : 4.8; view.eye = [x, y + 0.5, 26]; view.at = [x, y, 0]; view.up = [0, 1, 0]; view.fov = fist ? 21 : 26; return s;
  },
}), size: [900, 900] });
Object.assign(RECIPES, {
  "tree-do-real": realFire, "tree-do-hall": ballRoom, "tree-try-spray": treeSpray(4.2, 0, 0.9), "tree-try-spray-low": treeSpray(1.2, 1, 1.8),
  "tree-do-ball": fiveBalls("all"), "tree-do-cave": fiveBalls("one"), "tree-do-ball-test": fiveBalls("steam"), "tree-do-ball-wax": fiveBalls("fire"),
  "tree-try-scissors": greet("cut"), "tree-try-scissors-low": greet("stuck"), "tree-try-palm": greet("palm"), "tree-try-palm-low": greet("hit"), "tree-do-rinse": greet("wash"),
  "boss-glove": hand(false), "loss-glove": hand(true),
  "tree-do-twins": { ...sky((s) => {
    const hero = point(0.5, 0.82, 9); rocketAt(s, hero, toward(hero, -0.1, 0.98, -0.1), toward(hero, 0, 0.3, 1));
    s.things = [{ ...float("mirrorball", point(0.3, 0.45, 13), 1.2), lit: 0, alert: 1 }, { ...float("mirrorball", point(0.72, 0.45, 13), 1.2), lit: 0, alert: 0 }];
  }), on: tree, seconds: 2.4, hide: ["halos", "arrow"] },
  "tree-do-climb": { ...sky((s) => {
    const hero = point(0.3, 0.68, 7.4); rocketAt(s, hero, toward(hero, 0.62, 0.78, -0.1), toward(hero, -0.2, 0.15, 1));
    put("star", 0.66, 0.27, 7, 1, [-0.2, -0.2, 1]); put("ornament0", 0.87, 0.58, 8.6, 0.8, [-0.3, 0.1, 1]); put("wheel", 0.24, 0.17, 9, 0.7, [0.2, 0.2, 1]);
  }, (s) => scene.event({ e: "pickup", kind: "star", pos: point(0.64, 0.3, 7.6) }, s)), on: tree },
  "tree-try-lake": pinkTree({
    seconds: 1.4, hide: ["decals"],
    make() {
      const s = blank(), d = tree.lakes[1].dir, g = ground(lonOf(d), latOf(d), 20); children([]); onTree(s);
      view.eye = g.at(0, 4.4, -8.5); view.at = g.at(0, 1.7, 2); view.up = g.up; view.fov = 40;
      const hero = point(0.5, 0.36, 8), low = g.at(-0.3, -0.2, 0); s.tank = 1; rocketAt(s, hero, toward(hero, 0.12, 1, 0), toward(hero, 0, 0.1, 1));
      s.jet = { ...s.jet, on: true, from: low, to: add(hero, g.up, -0.5), hit: g.up, aim: hero }; return s;
    },
  }),
});
/** The last party: the star shines, and all bosses dance around it. */
const treeParty = (wide: boolean): Recipe => ({
  size: wide ? [1600, 900] : [720, 720], on: tree, seconds: 4, hide: ["guide", "arrow", "dust", "rings", ...(wide ? [] : ["children"])],
  make() {
    const s = blank(), p = tree.party!, up = norm(p.dir), pos = surfacePoint(tree, up), way = norm(add(p.heading, up, -(p.heading[0] * up[0] + p.heading[1] * up[1] + p.heading[2] * up[2]))); children([]); props.clear(); onTree(s); s.lids = undefined;
    s.phase = "presents"; s.party = 1; s.star = true; s.opening!.open = 1; s.goals = { saved: true, noHouseLost: true, allPresents: true }; s.friends = { shown: 11, joke: -1, ready: true }; s.tank = 1;
    view.eye = add(add(pos, up, wide ? 6 : 6.4), way, wide ? -5 : -3); if (wide) view.eye = add(view.eye, cross(way, up), -1.4); view.at = add(add(pos, up, wide ? 0.4 : -0.6), way, 11); view.up = up; view.fov = wide ? 44 : 52;
    const hero = point(wide ? 0.16 : 0.2, wide ? 0.3 : 0.24, 8); rocketAt(s, hero, toward(hero, 0.45, 0.88, 0), toward(hero, 0, 0.2, 1)); return s;
  },
});
RECIPES["tree-do-give"] = treeParty(false); RECIPES["store-tree"] = treeParty(true);
/** The real race planet: the road around the ball, the looping with its garage, the village and the cars. */
const RACE_SIDE: [number, number] = [14, -4], RACE_FIRES: [number, number, number][] = [[0, 0, 19], [0, 0, 19], [-6, -44, 7], [66, 20, 8]], /** Metres on the road. The first two burn. */ RACE_CARS = [5.5, 25.5, 16.8];
for (const mode of ["burning", "saved", "dark"] as const) RECIPES[`race-${mode}`] = {
  size: [900, 900], seconds: mode === "burning" ? 2 : 1, only: ["globe", "fx", "props"], hide: ["arrow", "far sky", "dust"], on: race, grow: 1.35, gain: { dark: 1.45, burning: 1.05, saved: 1.1 }[mode], tint: mode === "dark" ? undefined : [1.03, 0.96, 0.82], night: mode === "dark" ? 0.6 : 1,
  make() {
    const s = blank(); children([]); s.rocket.pos = AWAY; view.eye = scale(at(...RACE_SIDE), 90); view.at = [0, 0, 0]; view.up = [0, 1, 0]; view.fov = (2 * Math.atan(26 / 90) * 180) / Math.PI;
    s.opening = null; if (mode === "burning") s.fires = RACE_FIRES.map(([lon, lat, size]) => fire(lon, lat, size)).map((f, i) => ({ ...f, source: i }));
    s.signals = race.track!.lights.map(() => ({ red: 0, ask: false })); s.cars = RACE_CARS.map((m, i) => ({ id: s.fires[i]?.id ?? 90 + i, m, speed: 0, brake: 0 })); if (mode === "burning") s.cars.pop(); if (mode === "saved") s.party = 1;
    return s;
  },
};

/** The real pink tree: its top with the star stands up from the round crown. The star is dark until the planet is saved. */
for (const mode of ["burning", "saved", "dark"] as const) RECIPES[`tree-${mode}`] = {
  size: [900, 900], seconds: mode === "burning" ? 2 : 4, only: ["globe", "fx", "props"], hide: ["arrow", "far sky", "children", "tree air", "sprinkles", "tree party", "dance floor"], place: "tree map", on: tree, gain: { dark: 3.4, burning: 1.45, saved: 1.3 }[mode], night: mode === "dark" ? 0.6 : 1,
  make() {
    const s = blank(), top = norm(tree.opening.dir); children([]); s.rocket.pos = AWAY; /* Nearer than elsewhere, or its lamps are too far away to shine. */ view.eye = add(scale(at(8, -50), 50), top, 7.9); view.at = scale(top, 7.9); view.up = top; view.fov = (2 * Math.atan(28.2 / 50) * 180) / Math.PI;
    s.opening = null; if (mode === "burning") s.fires = [fire(20, -4, 9), fire(-34, -34, 8), fire(30, -58, 7), fire(-46, 0, 7)].map((f, i) => ({ ...f, source: i % 3 }));
    s.mirrors = tree.mirrors!.map((m) => ({ pos: scale(m.dir, GLOBE_R + 1.2), wash: 0, rest: 0, on: 0 })); s.star = mode === "saved"; if (mode === "saved") s.party = 1;
    return s;
  },
};

/** Draws only some groups on a clear ground: once on black and once on white, and the difference is how solid each point is. */
function cut(only: string[], night?: number, gain = 1, tint?: V3): OffscreenCanvas {
  const back: Object3D[] = []; const wanted = (o: Object3D) => only.some((n) => o.getObjectByName(n)), outer = world.children.filter((o) => wanted(o) && !only.includes(o.name));
  for (const o of [...world.children, ...outer.flatMap((g) => g.children)]) if (o.visible && !wanted(o)) { o.visible = false; back.push(o); }
  const w = canvas.width, h = canvas.height, read = (ground: string) => {
    world.background = new Color(ground); frame(0); const g = new OffscreenCanvas(w, h).getContext("2d", { willReadFrequently: true })!; g.drawImage(canvas, 0, 0); return g.getImageData(0, 0, w, h);
  };
  const black = read("#000"), white = read("#fff"); world.background = null; for (const o of back) o.visible = true;
  const out = new OffscreenCanvas(w, h), g = out.getContext("2d")!, image = g.createImageData(w, h);
  for (let i = 0; i < image.data.length; i += 4) {
    const gone = Math.min(white.data[i] - black.data[i], white.data[i + 1] - black.data[i + 1], white.data[i + 2] - black.data[i + 2]), a = Math.min(255, Math.max(0, 255 - gone));
    for (let k = 0; k < 3; k++) image.data[i + k] = a ? Math.min(255, (black.data[i + k] * 255) / a) : 0; image.data[i + 3] = a;
  }
  if (night !== undefined) shadePlanet(image, night, gain, tint); g.putImageData(image, 0, 0); return out;
}

/** Builds the world again, so that nothing is left from the last picture. */
let built = "";
/** On the map the last planet has no hills: from the side they would make corners, and the crown must look round. */
const treeBumps = tree.bumps;
async function prepare(place = "title", on: PlaceDef = pink, larger = 1) {
  // Small pictures need larger houses and trees than the game.
  grow.by = place in LOOKS ? 1.7 : larger; grow.not = larger > 1 ? ["slab0", "slab1", "slab2", "slab0far", "slab1far", "slab2far", "drift0", "combhill", "lid", "lidhot", "drip", "driphot", "beefly", "beefar"] : []; dress(place); built = place; home = on; Object.assign(tree, { bumps: place === "tree map" ? [] : treeBumps });
  await scene.prepare(blank().setup, (k) => { note.textContent = `Loading ${Math.round(k * 100)} %`; });
  // The windows and lamps are lit, as in the evening. The hill of cells has its own light: more would hide the dark lid.
  if (on !== honey) world.traverse((o) => { const glow = ((o as Mesh).material as Material | undefined)?.userData?.glow as { value: { x: number; y: number } } | undefined; if (glow && glow.value.x < 1) glow.value.x = 2.4; });
  // The sky of these planets is a ball of light around it: seen from far away it would be a yellow disk.
  if (on === red || on === green || on === orange || on === honey || on === sea || on === autumn || on === farm || on === race) world.traverse((o) => { if (((o as Mesh).geometry as { parameters?: { radius?: number } } | undefined)?.parameters?.radius === GLOBE_R * 5) o.name = "far sky"; });
  // The pillar of light over the open present has a hard upper edge from near by.
  world.traverse((o) => { if (((o as Mesh).material as ShaderMaterial | undefined)?.uniforms?.uLight) o.name = "pillar"; });
  const effects = named("fx"); if (effects) { effects.children[0].name = "decals"; effects.children[3].name = "ribbon"; }
}

async function make(name: string) {
  const r = RECIPES[name]; if (!r) return `No recipe ${name}`; if (r.only && tier === "high") return "Open the page with ?tier=mid for pictures on a clear ground.";
  const world = r.place ?? (r.on ? `on ${r.on.id} ${r.grow ?? 1}` : "title"); if (world !== built || r.place || r.night) await prepare(world, r.on, r.grow);
  // Seen from far away, the haze of the meadows would cover the planet.
  const whole = !!(r.place || r.night); MOODS.globe.fog = MOODS.party.fog = whole ? [0, 1, 0] : calmAir; wetMoods.forEach((m, i) => { m.fog = whole ? [0, 1, 0] : wetAir[i]; });
  scene.resize(r.size[0], r.size[1], 1); if (r.part) cam.aspect = r.part[0] / r.part[1];
  state = r.make(); view.part = r.part ?? null; run(r.seconds); if (r.then) { r.then(state); run(0.22); }
  const hidden = (r.hide ?? []).map((n) => named(n)).filter((o): o is Object3D => !!o); const shown = (o: Object3D, yes: boolean) => o.traverse((x) => x.layers.set(yes ? 0 : 31)); for (const o of hidden) shown(o, false);
  if (r.only) await save(name, cut(r.only, r.night, r.gain, r.tint)); else { frame(0); await save(name); }
  for (const o of hidden) shown(o, true); props.clear(); view.part = null; cam.clearViewOffset(); return "ok";
}

/** Makes the pictures on a clear ground first, then loads itself again for the finer ones with glow. */
async function makeAll(names: string[]) {
  const clear = tier !== "high", mine = names.filter((n) => !!RECIPES[n]?.only === clear);
  for (const [i, n] of mine.entries()) { note.textContent = `Making ${n}, ${i + 1} of ${mine.length}`; await make(n); }
  if (clear) location.search = `?tier=high&make=${names.join(",")}`; else note.textContent = "Finished";
}

const tool = { make, point, axes, ready: false, scene, view, state: () => state, use: (s: LevelState) => { state = s; }, blank, fire, float, ground, at, children, run, frame, named, save, pink, grow, V: { add, cross, norm, scale } };
(window as unknown as { __pic: typeof tool }).__pic = tool;
await loadModels(["kid0", "kid1"], tier); await prepare();
scene.resize(1280, 800, 1); tool.ready = true; note.textContent = "Ready";
const wish = query.get("make"); if (wish) await makeAll(wish === "all" ? Object.keys(RECIPES) : wish.split(","));
