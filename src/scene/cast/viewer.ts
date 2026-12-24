/**
 * The model viewer behind models.html. Only for development: it draws models with the game's own light, sky and tone curve.
 * In the console: `await sheet({ mood: "globe", tier: "mid", cells: [{ name: "rocket5", turn: 180, tilt: 12, span: 2.4 }] })`
 */
import { BufferAttribute, CanvasTexture, CircleGeometry, Color, Group, IcosahedronGeometry, Matrix4, Mesh, MeshBasicMaterial, MeshLambertMaterial, PerspectiveCamera, PlaneGeometry, Scene, SRGBColorSpace, TextureLoader, Vector3, type Object3D } from "three";
import type { Tier } from "../../contract.ts";
import "../standins.ts"; // first: the shapes of the planets import each other in a ring, and this order works
import { AUTUMN_MOODS, FARM_MOODS, MOODS, SEA_MOODS, applyMood, type Mood, type MoodName } from "../moods.ts";
import * as models from "../models.ts";
import { posePuffball } from "../puffball.ts";
import { seaHero } from "../hero-hole.ts";
import { createPicture } from "../picture.ts";
import { finish, look, setEnv } from "../shade.ts";
import { createSpace } from "../space.ts";
import { createHallFloor, hallPetal, hallPlaces } from "../farm.ts";
import { createBallRoom, createWallMirrors } from "../treein.ts";
import { BALL_NIGHT, TREE_NAMES, TREE_NIGHT, treeScene, type TreeCell } from "./tree-viewer.ts";
import { HILL_COMBS, LIDS, combPlace, domePart, honeyFloor, lidPlace } from "../honey.ts";
import { createClock, loadClock } from "./clock.ts";
import { createKids, type KidAct, type KidPlace } from "./kids.ts";
import { createMonster } from "./monster.ts";
import { createSleeper, sleeperPoint } from "./sleeper.ts";
import { villageOf } from "../camera.ts";
import { styleOf } from "../styles.ts";
import { red as RED } from "../../places/red.ts";
import { GLOBE_R } from "../../contract.ts";
import { drawnRadius, noise3 } from "../globe/shape.ts";
import { sea as SEA } from "../../places/sea.ts";
import { liftFerry, poseFerry } from "../whale.ts";
import { createLampGlass } from "../lampglass.ts";
import { GLOBE_VIEW } from "../camera.ts";
import { SPOTS } from "../shade.ts";
import * as racers from "../racers.ts";
import { createFx } from "../fx/index.ts";

/** Polar dawn, a proposal for the ice planet: low ivory sun, turquoise shade. The game's own mood wins as soon as moods.ts has one. */
const DAWN: Mood = {
  sun: "#ffd8a8", sunPower: 4.7, sunFrom: [-0.74, 0.3, 0.6], sky: "#86bcd6", skyPower: 0.95, bounce: "#58a4bc", bouncePower: 0.45,
  rim: "#a8ecff", rimPower: 1.3, haze: "#2f7494", hazePower: 0.5, hazeSun: "#e0a484", hazeSunPower: 0.7, fog: [0.02, 11, 0.6],
  shade: "#ecfaff", light: "#fff4e4", grade: [1.02, 1.08, 0.34, 1.02], nebula: "#8fe0e8", nebulaPower: 0.8, dust: 0.4, dustColor: "#e8ffff", glow: 0.13,
};
/** Golden dusk, a proposal for the red planet: amber sun, violet shade, dust in the air. */
const DUSK: Mood = {
  sun: "#ffc890", sunPower: 5.2, sunFrom: [-0.7, 0.34, 0.62], sky: "#8c84d8", skyPower: 1.05, bounce: "#b8583c", bouncePower: 0.55,
  rim: "#ffb890", rimPower: 1.3, haze: "#7a3a52", hazePower: 0.55, hazeSun: "#f0a060", hazeSunPower: 0.7, fog: [0.018, 12, 0.6],
  shade: "#f4ecff", light: "#fff0da", grade: [0.94, 1.08, 0.34, 1.06], nebula: "#ffc8a0", nebulaPower: 0.85, dust: 0.9, dustColor: "#ffd090", glow: 0.13,
};
/** Blue hour, a proposal for the orange planet: the sun is gone, the sky is deep blue, and the street lamps light the walls from below. */
const BLUE: Mood = {
  sun: "#9ab8ff", sunPower: 1.7, sunFrom: [-0.66, 0.5, 0.56], sky: "#4a6cd8", skyPower: 0.95, bounce: "#ff8a3c", bouncePower: 0.32,
  rim: "#8cb4ff", rimPower: 1.5, haze: "#27408c", hazePower: 0.6, hazeSun: "#e07a4a", hazeSunPower: 0.5, fog: [0.02, 11, 0.6],
  shade: "#d8e0ff", light: "#ffe6c0", grade: [0.98, 1.1, 0.32, 1.06], nebula: "#8a9cff", nebulaPower: 0.8, dust: 0.5, dustColor: "#ffcc80", glow: 0.2,
};
/** Late gold, a proposal for the honey planet: a low amber sun from behind shines through wax and honey, and the shade is cool plum. */
const GOLD: Mood = {
  sun: "#ffc060", sunPower: 5.0, sunFrom: [-0.62, 0.36, -0.5], sky: "#8a86c8", skyPower: 0.95, bounce: "#c07838", bouncePower: 0.5,
  rim: "#ffe0a0", rimPower: 1.5, haze: "#7a5030", hazePower: 0.55, hazeSun: "#ffc060", hazeSunPower: 0.8, fog: [0.02, 12, 0.6],
  shade: "#f0e6ff", light: "#fff2d4", grade: [1.0, 1.1, 0.34, 1.04], nebula: "#d89878", nebulaPower: 0.75, dust: 1.1, dustColor: "#ffd878", glow: 0.17,
};
/** Inside the dome of the honey planet, a proposal: the evening sun stands behind the far wall and high, so the cells glow like a church window. */
const AMBER: Mood = {
  ...GOLD, sun: "#ffb850", sunPower: 4.4, sunFrom: [-0.34, 0.74, -0.58], sky: "#b8905a", skyPower: 0.8, bounce: "#8a4418", bouncePower: 0.5, rim: "#ffd890", rimPower: 1.9,
  haze: "#6a3410", hazePower: 0.5, hazeSun: "#ffb040", hazeSunPower: 0.7, fog: [0.012, 24, 0.5], nebulaPower: 0.2, dust: 0.9, dustColor: "#ffd890",
};
/** Bright noon, a proposal for the vegetable planet: a high white sun, short blue shadows, clear air. */
const NOON: Mood = {
  sun: "#fff4dc", sunPower: 4.1, sunFrom: [-0.42, 0.80, 0.44], sky: "#6cb0f4", skyPower: 1.0, bounce: "#7c9a4c", bouncePower: 0.5,
  rim: "#e0f4ff", rimPower: 1.0, haze: "#5a9ce0", hazePower: 0.35, hazeSun: "#fff0c8", hazeSunPower: 0.4, fog: [0.012, 14, 0.5],
  shade: "#f0f8ff", light: "#fffaf0", grade: [1.0, 1.12, 0.30, 1.04], nebula: "#8cc8ff", nebulaPower: 0.6, dust: 0.3, dustColor: "#ffffe0", glow: 0.11,
};
/** Noon in the desert, the mood of the boss of the race planet (light-viewer.ts). */
const DESERT: Mood = {
  ...MOODS.boss, sun: "#fff0d0", sunPower: 4.4, sunFrom: [-0.50, 0.72, 0.48], sky: "#9cc8ff", skyPower: 0.8, bounce: "#e0a058", bouncePower: 0.6, rim: "#fff0d8", rimPower: 1.6, haze: "#e0b888", hazePower: 0.35, hazeSun: "#ffe8b8", hazeSunPower: 0.3, fog: [0.005, 34, 0.25],
  shade: "#f4f0ff", light: "#fffaf0", grade: [1.10, 1.12, 0.36, 0.98], nebula: "#d8ecff", nebulaPower: 0.1, dust: 0.35, dustColor: "#ffe8c0", glow: 0.14,
};
type ViewMood = "tree" | "ballroom" | "hall" | "desert" | "noon" | MoodName | "dawn" | "dusk" | "blue" | "gold" | "amber" | "moon" | "moondeck" | "fall";
const VIEW: Record<ViewMood, Mood> = { ...MOODS, tree: TREE_NIGHT, ballroom: BALL_NIGHT, hall: FARM_MOODS.inside, desert: DESERT, noon: NOON, dawn: DAWN, dusk: DUSK, blue: BLUE, gold: GOLD, amber: AMBER, moon: SEA_MOODS.globe, moondeck: SEA_MOODS.inside, fall: AUTUMN_MOODS.globe };

type Cell = {
  name: string; turn?: number; tilt?: number; span?: number; at?: [number, number, number]; lens?: number;
  mood?: ViewMood; fold?: number; tank?: number; ground?: string; party?: number; tint?: string;
  /** Any posing: gets the copy and the module of models. */
  pose?: (copy: Object3D, tools: typeof models) => void;
  /** Children instead of a model: one entry per child. */
  kids?: { act: KidAct; body: 0 | 1; color: number; x?: number; z?: number; turn?: number; scarf?: string }[];
  /** The monster, 0 asleep to 1 awake, and where it looks. */
  alert?: number; gaze?: [number, number];
  /** The animal around the red planet, on a plain globe of the right size. */
  sleeper?: { breath?: number; mouth?: number; awake?: number; bare?: boolean };
  /** The same plain globe as paved ground of the city. */
  city?: boolean;
  /** The same globe as ground of wax. */
  honey?: boolean;
  /** The same globe as garden earth. The pole is at the top: stand things at latitude 90 and look at y 16. */
  farm?: boolean;
  /** The top of the race planet at y 0 with a straight road along z through this x (null: only sand). Shadows: x, z, half width, half length. */
  desert?: { road: number | null; shadows?: [number, number, number, number][] };
  /** The real islands of the sea planet with plain water. */
  sea?: boolean;
  /** The ferry: 0 a ship, 1 a whale. */
  wake?: number;
  /** Only the outline, black on white. */
  shape?: boolean;
  /** Plain water at this height, for things that swim. */
  water?: number;
  /** The dome inside the hill of cells around the origin. */
  dome?: boolean;
  /** The hall inside the greenhouse, its floor at y 0: how far the roof is open, and which of the three carrots is away. `at` and `from` place the camera. */
  hall?: { open?: number; away?: number };
  /** The night planet with its branches: use it with `play`, or with `at` and `from`. */
  tree?: TreeCell;
  /** The room inside the mirror ball, its floor at y 0: the open flower, the light of the tiles, how far it has turned, and the water on the first mirror. */
  ballroom?: { open?: number; light?: number; turn?: number; wash?: number; at?: number };
  /** The camera stands here and looks at `at`. */
  from?: [number, number, number];
  /** The boss of the honey planet, to check colors beside it: act, seconds into it, x and z of its foot. */
  clock?: [string, number, number, number];
  /** Lamps: longitude, latitude, height (with `city`) or x, y, z, then power and color. At most six. */
  spots?: [number, number, number, number, string][];
  /** The play camera: where the rocket is (longitude, latitude), which way it flies (0 north, 90 east), and more height. */
  play?: { lon: number; lat: number; way: number; hover?: number };
  /** The camera of the last picture of the red planet, and which part of the picture to show: left, top, width, height (0 to 1). */
  last?: [number, number, number, number];
  /** Things on the globe: name, longitude, latitude, turn, size, height. */
  stand?: [string, number, number, number?, number?, number?][];
  /** The real fires of the game: place, then the drawn size. */
  fires?: [number, number, number, number][];
  /** The play camera over the desert: the rocket flies to +z at HOVER height, this far behind the origin and this far to the side. */
  chase?: [number, number];
  /** Extra models beside the first one. */
  more?: { name: string; at: [number, number, number]; turn?: number; size?: number }[];
};
/** Colors of the walls on the orange planet: cream, rose, dusty teal, ochre, orange. */
const TINTS = ["#f07c3a", "#f6dfb8", "#5f9ea0", "#e88c86", "#e0a040"];
type Sheet = { cells: Cell[]; tints?: string[]; mood?: ViewMood; tier?: Tier; size?: [number, number]; cols?: number; time?: number };

/** The low sun over the red globe: long shadows, but the village stays in the light. */
const SUN_AXIS: [number, number, number] = [0.548, -0.813, 0.194], SUN_RISE = 0.42;

/** Over the honey globe the sun stands ahead and to the left of a rocket that flies north at the front, so it shines through the wax. */
const GOLD_AXIS: [number, number, number] = [-0.86, -0.42, 0.28];
const canvas = document.querySelector("canvas")!, label = document.getElementById("t")!;
const canvasTier = (new URLSearchParams(location.search).get("tier") ?? "mid") as Tier;
const picture = createPicture(canvas, canvasTier);
const space = createSpace(canvasTier);
const scene = new Scene(), camera = new PerspectiveCamera(30, 1, 0.05, 200);
space.bake(picture.renderer); scene.add(space.group);
const envs = new Map<ViewMood, ReturnType<typeof space.makeEnv>>();

function setMood(name: ViewMood) {
  const m = VIEW[name];
  picture.glow = applyMood(m, m, 0, space.uniforms, null);
  if (!envs.has(name)) envs.set(name, space.makeEnv(picture.renderer, new Color(m.bounce).multiplyScalar(m.bouncePower), new Color(m.sun).multiplyScalar(m.sunPower / 4)));
  setEnv(envs.get(name)!.texture);
}

const dirOf = (lon: number, lat: number) => { const a = (lon * Math.PI) / 180, b = (lat * Math.PI) / 180; return new Vector3(Math.sin(a) * Math.cos(b), Math.sin(b), Math.cos(a) * Math.cos(b)); };
/** Plain sand with layers, only for judging things that stand on it. The real ground is made in src/scene/globe. */
function redGlobe(city = false, honey = false, farm = false): Mesh {
  const g = new IcosahedronGeometry(GLOBE_R, 48), p = g.attributes.position, colors = new Float32Array(p.count * 3), a = new Color(farm ? "#4a2e20" : honey ? "#a07038" : city ? "#8a5a52" : "#a86a48"), b = new Color(farm ? "#6e4a32" : honey ? "#dcb068" : city ? "#c08a68" : "#d9a878"), d = new Color(farm ? "#4c7a2a" : honey ? "#5a3430" : city ? "#553450" : "#70404c"), c = new Color();
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i) / GLOBE_R, y = p.getY(i) / GLOBE_R, z = p.getZ(i) / GLOBE_R, n = noise3(x * 5 + 9, y * 5 + 9, z * 5 + 9) * 0.65 + noise3(x * 15 + 9, y * 15 + 9, z * 15 + 9) * 0.35;
    c.copy(a).lerp(b, Math.min(1, Math.max(0, (n - 0.3) * 2.4))).lerp(d, Math.max(0, 0.36 - n) * 1.6); c.toArray(colors, i * 3);
    const r = GLOBE_R + (n - 0.5) * (farm ? 0.06 : 0.3); p.setXYZ(i, x * r, y * r, z * r);
  }
  g.setAttribute("color", new BufferAttribute(colors, 3)); g.computeVertexNormals();
  return new Mesh(g, finish(new MeshLambertMaterial({ vertexColors: true })));
}

/** Yellow sand under a blue sky, and a road with worn kerbs and dark tracks. Only for judging things that stand on it. */
function desert(road: number | null, shadows: [number, number, number, number][]): Group {
  const all = new Group(), sand = new IcosahedronGeometry(GLOBE_R, 60), p = sand.attributes.position, tones = new Float32Array(p.count * 3), a = new Color("#c98a44"), b = new Color("#efc67c"), c = new Color();
  for (let i = 0; i < p.count; i++) { const n = noise3(p.getX(i) * 0.35 + 9, p.getY(i) * 0.35 + 9, p.getZ(i) * 1.3 + 9) * 0.7 + noise3(p.getX(i) * 1.6 + 9, p.getY(i) * 1.6 + 9, p.getZ(i) * 1.6 + 9) * 0.3; c.copy(a).lerp(b, Math.min(1, Math.max(0, (n - 0.3) * 2.6))).toArray(tones, i * 3); }
  sand.setAttribute("color", new BufferAttribute(tones, 3)); sand.computeVertexNormals(); const ground = new Mesh(sand, finish(new MeshLambertMaterial({ vertexColors: true }))); ground.position.y = -GLOBE_R - 0.02; all.add(ground);
  const strip = (x0: number, x1: number, up: number, tone: (x: number, z: number) => string | Color, nx = 1) => {
    const g = new PlaneGeometry(x1 - x0, 24, nx, 160).rotateX(-Math.PI / 2).translate((x0 + x1) / 2, 0, 0).toNonIndexed(), q = g.attributes.position, t = new Float32Array(q.count * 3);
    for (let i = 0; i < q.count; i += 3) { const x = (q.getX(i) + q.getX(i + 1) + q.getX(i + 2)) / 3, z = (q.getZ(i) + q.getZ(i + 1) + q.getZ(i + 2)) / 3; c.set(tone(x, z)); for (let k = 0; k < 3; k++) c.toArray(t, (i + k) * 3); }
    for (let i = 0; i < q.count; i++) q.setY(i, Math.sqrt(GLOBE_R ** 2 - q.getZ(i) ** 2 - q.getX(i) ** 2) - GLOBE_R + up);
    g.setAttribute("color", new BufferAttribute(t, 3)); g.computeVertexNormals(); all.add(new Mesh(g, finish(new MeshLambertMaterial({ vertexColors: true }))));
  };
  if (road !== null) {
    const tar = new Color("#8d8078"), dark = new Color("#57494a"), tone = new Color();
    strip(road - 1.3, road + 1.3, 0.03, (x, z) => { const w = Math.min(Math.abs(Math.abs(x - road - 0.12 * Math.sin(z * 0.5)) - 0.62) / 0.17, 1); return tone.copy(dark).lerp(tar, 0.25 + 0.75 * w); }, 26);
    for (const s of [-1, 1]) strip(road + s * 1.42 - 0.13, road + s * 1.42 + 0.13, 0.07, (_, z) => (Math.floor(z / 0.6 + 100) % 2 ? "#d8452c" : "#f4e6c8"));
  }
  const blot = document.createElement("canvas"); blot.width = blot.height = 64; const d = blot.getContext("2d")!, soft = d.createRadialGradient(32, 32, 8, 32, 32, 32); soft.addColorStop(0, "rgba(70,30,30,.55)"); soft.addColorStop(1, "rgba(70,30,30,0)"); d.fillStyle = soft; d.fillRect(0, 0, 64, 64);
  for (const [x, z, w, l] of shadows) { const m = new Mesh(new PlaneGeometry(w * 2.5, l * 2.5, 6, 6).rotateX(-Math.PI / 2), new MeshBasicMaterial({ map: new CanvasTexture(blot), transparent: true, depthWrite: false })); const q = m.geometry.attributes.position; for (let i = 0; i < q.count; i++) q.setXYZ(i, q.getX(i) + x + w * 0.25, Math.sqrt(GLOBE_R ** 2 - (q.getX(i) + x) ** 2 - (q.getZ(i) + z) ** 2) - GLOBE_R + 0.05, q.getZ(i) + z - l * 0.2); all.add(m); }
  return all;
}
/** The sky over it. */
const noonSky = (() => { const k = document.createElement("canvas"); k.width = 4; k.height = 256; const d = k.getContext("2d")!, g = d.createLinearGradient(0, 0, 0, 256); g.addColorStop(0, "#3f8fe0"); g.addColorStop(0.6, "#a8d4f0"); g.addColorStop(1, "#f0e2c4"); d.fillStyle = g; d.fillRect(0, 0, 4, 256); const t = new CanvasTexture(k); t.colorSpace = SRGBColorSpace; return t; })();

/** The race planet: "car+0" to "car+2", "tanker+0" (lid shut) and "tanker+1", "pit+0" and "pit+1", "bow+red", "signal+green", "stand+0" with children, "mechanic+0" with a cone. */
const RACE: Record<string, string[]> = { car: ["car", "carno0", "carno1", "carno2", "racewheel", "racer", "racer-arm"], tanker: ["tanker", "tanker-lid", "racewheel", "racer", "racer-arm"], pit: ["pit", "pit-gate"], bow: ["bow", "signal", "signal-red", "signal-green", "signal-hand"], signal: ["signal", "signal-red", "signal-green", "signal-hand"], stand: ["stand", "racerfar"], mechanic: ["mechanic", "cone"], carfar: ["carfar", "racerfar"], tankerfar: ["tankerfar", "racerfar"], pitfar: ["pitfar", "pit-gate"] };
function race(name: string, plus: string, t: number): Group {
  const all = new Group(), k = Number(plus) || 0, color = new Color(racers.CAR_COLORS[k % 3]), at = new Matrix4(), drive = { m: 0.2, steer: 0, t, wave: 1 };
  let seat = 0;
  const put = (part: string, m: Matrix4) => { const [one] = models.instanced(part, 1); one.setMatrixAt(0, m); one.setColorAt(0, racers.PAINTED.has(part) ? (part === "racerfar" && name === "stand" ? new Color(racers.CAR_COLORS[seat++ % 3]) : color) : new Color("#ffffff")); one.frustumCulled = false; all.add(one); };
  if (name === "car") racers.car(at, k, drive, put); else if (name === "tanker") racers.tanker(at, drive, k, put); else if (name === "pit") racers.pit(at, k, put); else if (name === "stand") racers.stand(at, t, 0.5, 1, put); else if (name === "mechanic") racers.mechanic(at, t, true, put); else if (name === "carfar" || name === "tankerfar") racers.far(at, name === "carfar" ? "car" : "tanker", put); else if (name === "pitfar") racers.pit(at, k, put, true);
  else { if (name === "bow") put("bow", at); racers.light(new Matrix4().makeTranslation(0, name === "bow" ? racers.LIGHT_HIGH : 0, 0), plus === "red" ? 1 : 0, put); }
  return all;
}

/** Light blue water with glitter and the islands of the sea planet, as plain as the sand above. */
function seaGlobe(): Mesh {
  const g = new IcosahedronGeometry(GLOBE_R, 90), p = g.attributes.position, colors = new Float32Array(p.count * 3), deep = new Color("#3f8fbe"), pale = new Color("#a8dcf0"), sand = new Color("#d8cbb0"), moss = new Color("#4f8478"), c = new Color();
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i) / GLOBE_R, y = p.getY(i) / GLOBE_R, z = p.getZ(i) / GLOBE_R, r = drawnRadius(SEA, [x, y, z]), up = r - (GLOBE_R - 0.3), n = noise3(x * 9 + 9, y * 9 + 9, z * 9 + 9) * 0.6 + noise3(x * 26 + 9, y * 26 + 9, z * 26 + 9) * 0.4;
    if (up > 0.001) c.copy(sand).lerp(moss, Math.min(1, Math.max(0, (up - 0.35 + (n - 0.5) * 0.5) * 3))); else c.copy(deep).lerp(pale, Math.min(1, Math.max(0, (n - 0.45) * 3)));
    c.toArray(colors, i * 3); p.setXYZ(i, x * r, y * r, z * r);
  }
  g.setAttribute("color", new BufferAttribute(colors, 3)); g.computeVertexNormals();
  return new Mesh(g, finish(new MeshLambertMaterial({ vertexColors: true })));
}
const BLACK = new MeshBasicMaterial({ color: "#000000" });
const MOON_AXIS: [number, number, number] = [-0.94, 0.16, 0.30], MOON_RISE = 0.46;

/** The orange city: the big bay window on a house. "town0+shut", "+fire" (burned curtains that move), or open with "+cat", "+bather", "+baker". */
const BAY: Record<string, [number, number, number]> = { town0: [0.03, 1.22, 0.81], town1: [0, 1.06, 0.77], town2: [-0.66, 0.8, 0.66], town3: [-0.62, 1.42, 0.77], bay: [0, 0, 0] }, ROD = [0.43, 0.99, 0.375];
const parts = (full: string) => { const [name, plus] = full.split("+"); if (plus && RACE[name]) return RACE[name]; if (name === "lighthouse") return [name, "sealamp"]; if (name === "combhill") return [name, "lid", "lidhot", "lidopen", "comb0", "comb1"]; return plus ? [name, "bay", ...(plus === "fire" ? ["burnedL", "burnedR"] : ["curtainL", "curtainR"]), ...(plus === "fire" || plus === "shut" ? [] : [plus])] : [name]; };
function hangBay(house: Object3D, name: string, how: string) {
  const at = BAY[name];
  if (name !== "bay") { const b = models.model("bay"); b.position.set(...at); house.add(b); }
  for (const s of [-1, 1]) {
    const [half] = models.instanced((how === "fire" ? "burned" : "curtain") + (s < 0 ? "L" : "R"), 1), open = how === "shut" ? 1 : how === "fire" ? (s < 0 ? 0.74 : 0.9) : 0.24;
    half.setMatrixAt(0, new Matrix4()); half.setColorAt(0, new Color(how === "fire" ? "#ff6a40" : "#ffffff")); half.frustumCulled = false;
    half.position.set(at[0] + s * ROD[0], at[1] + ROD[1], at[2] + ROD[2]); half.scale.x = open; if (how === "fire") half.rotation.z = s * 0.05; house.add(half);
  }
  if (how !== "shut" && how !== "fire") { const c = models.model(how); c.position.set(at[0], at[1] + 0.1, at[2] + 0.23); house.add(c); }
}

/** "combhill+25" shows a hot lid on 2 and an open one on 5. */
function putLids(hill: Object3D, how: string) {
  const put = (name: string, at: Matrix4) => { const m = models.model(name); m.applyMatrix4(at); hill.add(m); };
  LIDS.forEach((_, i) => put(how[0] === String(i) ? "lidhot" : how[1] === String(i) ? "lidopen" : "lid", lidPlace(i)));
  HILL_COMBS.forEach(([name], i) => put(name, combPlace(i)));
}

async function sheet(o: Sheet): Promise<string> {
  const [w, h] = o.size ?? [600, 600], cols = o.cols ?? Math.min(4, o.cells.length), rows = Math.ceil(o.cells.length / cols);
  const tier = o.tier ?? canvasTier;
  const tints = o.tints ?? TINTS; let turnOf = 0;
  const wanted = o.cells.flatMap((c) => [...parts(c.name), ...(c.stand ?? []).flatMap((m) => parts(m[0])), ...(c.play || c.chase ? ["rocket5"] : []), ...(c.sleeper ? ["sleeper"] : []), ...(c.dome ? ["domewall0"] : []), ...(c.hall ? ["hallwall0", "heap"] : []), ...(c.tree ? TREE_NAMES : []), ...(c.ballroom ? ["tile", "petal", "glassbowl"] : []), ...(c.more ?? []).flatMap((m) => parts(m.name))]).filter((n) => n);
  await models.loadModels(wanted, tier); await models.stirModels(wanted); models.wakeModels(wanted, () => {}); // some packs sleep until they are called
  if (o.cells.some((c) => c.clock)) await loadClock(tier);
  picture.resize(w, h, 1);
  const out = new OffscreenCanvas(w * cols, h * rows), g = out.getContext("2d")!;
  const notes: string[] = [];
  for (const [i, c] of o.cells.entries()) {
    setMood(c.mood ?? o.mood ?? "globe");
    look.uTime.value = o.time ?? 1; look.uGlobe.value = c.tree || c.sleeper || c.city || c.honey || c.sea ? 1 : 0; look.uAxis.value.set(...(c.sea ? MOON_AXIS : c.honey ? GOLD_AXIS : SUN_AXIS)); look.uRise.value = c.sea ? MOON_RISE : c.honey ? 0.5 : SUN_RISE; look.uParty.value.w = c.party ?? 0;
    const stage: Object3D[] = [];
    const add = (full: string) => {
      const [name, plus] = full.split("+"); let m: Object3D;
      if (plus && RACE[name]) { m = race(name, plus, o.time ?? 1); stage.push(m); scene.add(m); return m; }
      if (/^(town|storey)/.test(name)) { const [one] = models.instanced(name, 1); one.setMatrixAt(0, new Matrix4()); one.setColorAt(0, new Color(c.tint ?? tints[turnOf++ % tints.length])); one.frustumCulled = false; m = new Group().add(one); } else m = models.model(name);
      stage.push(m); scene.add(m);
      if (name === "lighthouse") { const l = models.model("sealamp"); l.position.y = 7.35; l.rotation.y = 0.7; m.add(l, createLampGlass()); }
      if (name === "combhill") putLids(m, plus ?? ""); else if (plus) hangBay(m, name, plus);
      return m;
    };
    for (let k = 0; k < SPOTS; k++) {
      const q = c.spots?.[k], at = look.uSpot.value[k]; if (!q) { at.set(0, -9999, 0, 0); continue; }
      const p = c.city || c.honey || c.sea ? dirOf(q[0], q[1]).multiplyScalar(GLOBE_R + q[2]) : new Vector3(q[0], q[1], q[2]); at.set(p.x, p.y, p.z, q[3]); look.uSpotColor.value[k].set(q[4]);
    }
    let first: Object3D, done = () => {};
    if (c.sleeper || c.city || c.honey || c.sea || c.farm) {
      first = c.sea ? seaGlobe() : redGlobe(c.city, c.honey, c.farm); stage.push(first); scene.add(first);
      if (c.sleeper && !c.sleeper.bare) { const s = createSleeper(); s.pose(c.sleeper.breath ?? 0, c.sleeper.mouth ?? 0, c.sleeper.awake ?? 0, o.time ?? 1); stage.push(s.root); scene.add(s.root); done = s.dispose; }
      for (const [name, lon, lat, turn = 0, size = 1, up = 0] of c.stand ?? []) { const m = add(name), u = dirOf(lon, lat); m.position.copy(u).multiplyScalar(GLOBE_R + up); m.quaternion.setFromUnitVectors(new Vector3(0, 1, 0), u); m.rotateY((turn * Math.PI) / 180); m.scale.setScalar(size); }
    } else if (c.tree) {
      const t = treeScene(models, tier, c.tree); first = t.group; stage.push(first); scene.add(first); done = t.dispose;
    } else if (c.dome) {
      first = new Group(); stage.push(first); scene.add(first); const put = (name: string, at: Matrix4) => { const m = models.model(name); m.applyMatrix4(at); first.add(m); };
      for (let i = 0; i < 8; i++) put(`domewall${i % 2}`, domePart(i)); put("domecrown", new Matrix4()); honeyFloor().forEach((at, i) => put(`domefloor${(i * 7) % 3 ? 1 : 0}`, at));
    } else if (c.hall) {
      const { open = 0, away = -1 } = c.hall, group = first = new Group(), sorts = new Map<string, Matrix4[]>(); stage.push(first); scene.add(first);
      const add1 = (name: string, at: Matrix4) => { const l = sorts.get(name); if (l) l.push(at); else sorts.set(name, [at]); };
      for (const { name, at } of hallPlaces()) add1(name, at);
      for (let i = 0; i < 12; i++) add1("hallpetal", hallPetal(i, open));
      ([[-5.2, 1, -6.6], [0, 1.6, -8], [5.2, 1, -6.6]] as const).forEach((p, i) => { if (i !== away) add1("carrot", new Matrix4().makeTranslation(p[0], p[1], p[2])); });
      add1("tapdrop", new Matrix4().makeTranslation(-6.6, 0.33, -0.17));
      for (const [name, list] of sorts) for (const m of models.instanced(name, list.length)) { list.forEach((at, i) => m.setMatrixAt(i, at)); m.frustumCulled = false; group.add(m); }
      const floor = createHallFloor(await new TextureLoader().loadAsync("/models/glasshall-floor.webp")); floor.material.uniforms.uOpen.value = open; group.add(floor);
    } else if (c.ballroom) {
      const { open = 0, light = 0, turn = 0, wash = 0, at = 9.5 } = c.ballroom, room = createBallRoom(tier), glass = createWallMirrors(2), group = first = new Group().add(room.group, glass.mesh); stage.push(first); scene.add(first);
      room.set(open, light, turn); glass.put(0, -38 * (Math.PI / 180), at); glass.put(1, 38 * (Math.PI / 180), at); glass.set(0, light > 0 ? 0 : 1, wash); glass.set(1, light > 0 ? 0 : 1); if (open > 0) glass.mesh.visible = false;
      for (const x of [-8, 8]) { const b = models.model("glassbowl"); b.position.set(x, 0, 4); const w = new Mesh(new CircleGeometry(1.2, 30).rotateX(-Math.PI / 2), finish(new MeshLambertMaterial({ color: "#1c62c8" }), { rim: 0.5 })); w.position.y = 0.72; b.add(w); group.add(b); } done = () => { room.dispose(); glass.dispose(); };
    } else if (c.kids) {
      const kids = createKids(c.kids.map((k): KidPlace => ({ body: k.body, color: k.color, scarf: k.scarf, matrix: new Matrix4().makeRotationY(((k.turn ?? 0) * Math.PI) / 180).setPosition(k.x ?? 0, 0, k.z ?? 0) })));
      c.kids.forEach((k, n) => kids.act(n, k.act)); for (let t = 0; t < 1; t += 0.1) kids.update(0.1);
      first = kids.root; stage.push(first); scene.add(first); done = kids.dispose;
    } else if (c.alert !== undefined) {
      const monster = createMonster(); monster.pose(c.alert, o.time ?? 1, c.gaze); first = monster.root; stage.push(first); scene.add(first);
    } else first = add(c.name);
    if (c.name.startsWith("rocket")) { models.foldLegs(first, c.fold ?? 0); models.setTank(first, c.tank ?? 1); }
    for (const m of c.more ?? []) { const e = add(m.name); e.position.set(...m.at); e.rotation.y = ((m.turn ?? 0) * Math.PI) / 180; e.scale.setScalar(m.size ?? 1); }
    if (c.clock) {
      const boss = createClock(), [act, t, x, z] = c.clock; for (let k = 0; k <= 1; k += 1 / 60) boss.pose({ id: "clock", act, t: t * k, len: 2.6, stage: 0, pos: [x, 6.81, z], v: { tx: 0, locked: 0 } } as unknown as Parameters<typeof boss.pose>[0], 1 / 60, [x, 5, 0]);
      stage.push(boss.root); scene.add(boss.root); const end = done; done = () => { end(); boss.dispose(); };
    }
    if (c.wake !== undefined) for (const m of [first, ...stage]) if (m.name === "ferry" || m.name === "deckship") { poseFerry(m, { wake: c.wake, t: o.time ?? 1, look: [0.5, 0] }); m.updateMatrix(); liftFerry(m.matrix, c.wake).decompose(m.position, m.quaternion, m.scale); }
    if (c.water !== undefined) { const f = new Mesh(new CircleGeometry(40, 60).rotateX(-Math.PI / 2), finish(new MeshLambertMaterial({ color: "#7fc0dc" }))); f.position.y = c.water; stage.push(f); scene.add(f); }
    if (c.desert) { const d = desert(c.desert.road, c.desert.shadows ?? []); stage.push(d); scene.add(d); scene.background = noonSky; space.group.visible = false; }
    if (c.hall) { scene.background = new Color("#1a4f9c"); space.group.visible = false; }
    if (c.ground) { const f = new Mesh(new CircleGeometry(30, 40).rotateX(-Math.PI / 2), finish(new MeshLambertMaterial({ color: c.ground }))); stage.push(f); scene.add(f); }
    c.pose?.(first, models);
    const a = ((c.turn ?? 0) * Math.PI) / 180, b = ((c.tilt ?? 0) * Math.PI) / 180, span = c.span ?? 2.4, lens = c.lens ?? 30;
    const at = new Vector3(...(c.at ?? [0, 0, 0])), d = span / 2 / Math.tan((lens * Math.PI) / 360);
    camera.fov = lens; camera.aspect = w / h; camera.updateProjectionMatrix();
    camera.position.set(Math.sin(a) * Math.cos(b), Math.sin(b), Math.cos(a) * Math.cos(b)).multiplyScalar(d).add(at); camera.up.set(0, 1, 0); if (c.tree && c.at) camera.up.copy(at).normalize(); if (c.from) camera.position.set(...c.from); camera.lookAt(at);
    if (c.play) {
      const u = dirOf(c.play.lon, c.play.lat), w = (c.play.way * Math.PI) / 180, north = new Vector3(0, 1, 0).addScaledVector(u, -u.y).normalize(), east = new Vector3().crossVectors(north, u);
      const v = north.multiplyScalar(Math.cos(w)).addScaledVector(east, Math.sin(w)), side = new Vector3().crossVectors(v, u), p = u.clone().multiplyScalar(GLOBE_R + (c.play.hover ?? 4.5)), V = GLOBE_VIEW;
      const r = add("rocket5"); models.foldLegs(r, 1); r.position.copy(p); r.quaternion.setFromRotationMatrix(new Matrix4().makeBasis(side, v, u.clone())); r.scale.setScalar(1);
      camera.fov = V.fov; camera.up.copy(u); camera.updateProjectionMatrix(); camera.position.copy(p).addScaledVector(v, -V.back).addScaledVector(u, V.high).addScaledVector(side, V.side * 0.5);
      camera.lookAt(p.clone().addScaledVector(v, V.ahead).addScaledVector(u, -V.drop).addScaledVector(side, V.side));
    }
    if (c.chase) {
      const V = GLOBE_VIEW, a = -c.chase[0] / GLOBE_R, u = new Vector3(0, Math.cos(a), Math.sin(a)), v = new Vector3(0, -Math.sin(a), Math.cos(a)), side = new Vector3().crossVectors(v, u), p = u.clone().multiplyScalar(GLOBE_R + 4.5).add(new Vector3(0, -GLOBE_R, 0)).addScaledVector(side, c.chase[1]), rr = add("rocket5");
      models.foldLegs(rr, 1); rr.position.copy(p); rr.quaternion.setFromRotationMatrix(new Matrix4().makeBasis(side, v, u.clone())); camera.fov = V.fov; camera.up.copy(u); camera.updateProjectionMatrix();
      camera.position.copy(p).addScaledVector(v, -V.back).addScaledVector(u, V.high).addScaledVector(side, V.side * 0.5); camera.lookAt(p.clone().addScaledVector(v, V.ahead).addScaledVector(u, -V.drop).addScaledVector(side, V.side));
    }
    let fx: ReturnType<typeof createFx> | null = null;
    if (c.fires) {
      fx = createFx({ scene, camera, tier }); const list = c.fires.map(([x, y, z, size], id) => ({ id: id + 1, pos: [x, y, z] as [number, number, number], normal: (c.tree ? new Vector3(x, y, z).normalize().toArray() : [0, 1, 0]) as [number, number, number], size, wet: 0, miss: 0 })); camera.updateMatrixWorld();
      for (let k = 0; k < 120; k++) { fx.fires(list, undefined, () => 0.9); fx.update(1 / 60); }
    }
    if (c.last) {
      const w0 = styleOf(RED).win, h0 = villageOf(RED), u = h0.up.clone(), v = h0.way.clone(), a = w0.turn - 0.12, [x, y, cw, ch] = c.last;
      if (RED.sleeper && w0.lean) { u.lerp(sleeperPoint(RED.sleeper, 0, 1, 2).normalize(), w0.lean).normalize(); v.addScaledVector(u, -v.dot(u)).normalize(); }
      const side = new Vector3().crossVectors(v, u);
      camera.fov = w0.fov; camera.up.copy(u); camera.position.copy(u).multiplyScalar(GLOBE_R + w0.high).addScaledVector(v, -w0.back * Math.cos(a)).addScaledVector(side, w0.back * Math.sin(a)); camera.lookAt(u.clone().multiplyScalar(GLOBE_R + w0.at));
      camera.setViewOffset(w / cw, h / ch, (x * w) / cw, (y * h) / ch, w, h);
    }
    if (c.shape) { scene.overrideMaterial = BLACK; scene.background = new Color("#ffffff"); space.group.visible = false; }
    picture.draw(scene, camera); picture.draw(scene, camera); camera.clearViewOffset(); scene.overrideMaterial = null; scene.background = null; space.group.visible = true;
    g.drawImage(canvas, (i % cols) * w, Math.floor(i / cols) * h, w, h);
    notes.push(`${c.name}: ${picture.renderer.info.render.calls} calls, ${picture.renderer.info.render.triangles} triangles`);
    for (const s of stage) scene.remove(s);
    if (fx) { scene.remove(fx.group); fx.dispose(); }
    done();
  }
  label.textContent = notes.join("\n");
  const blob = await out.convertToBlob({ type: "image/jpeg", quality: 0.93 });
  return new Promise((done) => { const r = new FileReader(); r.onload = () => done((r.result as string).split(",")[1]); r.readAsDataURL(blob); });
}

seaHero.value.w = 0;
Object.assign(window, { sheet, models, posePuffball });
label.textContent = "ready";
