/**
 * Loads the models from public/models and hands out copies.
 *
 * One pack is one `.bin` (many light meshes) and two pictures: colour with gloss in the alpha, and relief.
 * All meshes of a pack share one material. The scripts in art/ write the packs (art/lib/studio.py).
 * Every point carries four flags: x metal, y glow, z glass, w free. In the village w is 1 for leaves (they sway) and
 * 0.5 for burned walls (soot). In the children it is the part of the body.
 */
import {
  Bone, BufferAttribute, BufferGeometry, Group, InstancedMesh, LinearFilter, LinearMipmapLinearFilter, Matrix4, Mesh,
  MeshLambertMaterial, MeshStandardMaterial, Object3D, Skeleton, SkinnedMesh, SRGBColorSpace, Texture, Vector2, Vector3, DoubleSide, TextureSource, Box2, type WebGLRenderer,
} from "three";
import { HONEY } from "./honey.ts";
import { ICE } from "./ice.ts";
import { asset, get } from "../asset.ts";
import { BREATH, breathUniforms } from "./globe/breath.ts";
import { LAMP_COLOR, LAMPLIGHT, lampUniforms } from "./globe/lamplight.ts";
import type { Tier } from "../contract.ts";
import { HERO_HOLE, seaHero } from "./hero-hole.ts";
import { finish, type Finish } from "./shade.ts";
import { glazed, throughPane } from "./farm.ts";
import { lit } from "./tree.ts";

type BoneInfo = { name: string; pos: number[]; rot: number[]; parent: string | null };
type MeshInfo = { name: string; verts: number; tris: number; min: number[]; max: number[]; bones: BoneInfo[] };
type Loaded = { geometry: BufferGeometry; bones: BoneInfo[]; pack: string };
/** `x` before a party, `y` after: how bright windows and lamps are. */
type Material = (MeshStandardMaterial | MeshLambertMaterial) & { userData: { glow: { value: Vector2 } } };

type PackDef = {
  names: string[];
  look: Finish;
  /** Seen close or shiny: keeps gloss and reflections on every tier. */
  hero?: boolean;
  glow?: [number, number];
  /** Leaves sway, burned walls carry soot. */
  village?: boolean;
  /** Its cloth moves with the breath of the sleeping animal. */
  breath?: boolean;
  /** The flag z marks honey and wax (over 0.5) and flying wings (0.3). */
  honey?: boolean;
  /** The tint of a copy works only where the flag w is about 0.15 (painted walls, curtains), and the lamp light painted on the walls shines. */
  paint?: boolean;
  /** The tint of a copy works only on gray paint where the flag w is about 0.15: cars and helmets. Stripes and rust keep their color. */
  tint?: boolean;
  /** The flag z marks ice: a deep core that changes with the view, see `ICE`. */
  ice?: boolean;
  /** Light that comes from everywhere, as in moonlit fog: how much of its own color a surface keeps in the shade (red, green, blue). */
  fill?: [number, number, number];
  /** What stands between the eye and the rocket opens in a soft round hole, see `seaHero`. */
  hole?: boolean;
  /** The flag z marks sheets with leaves on them. There the alpha of the color picture says where a leaf is, not how shiny. Everything is seen from both sides. */
  cut?: boolean;
  /** The flag z 0.3 marks panes of glass with the sky on them, see farm.ts. "inside": seen from the hall, the sky is behind them. */
  panes?: boolean | "inside";
  /** Paint that is warm shines: the needles and the snow beside a lamp, see tree.ts. */
  lit?: boolean;
  /** On mid its relief is loaded at half size: the planet needs the memory for something else. */
  light?: boolean;
  /** The same on low, for a room that needs its planet beside it. */
  lightLow?: boolean;
  /** On low these are drawn with the shape of `<name>far` at every distance: fewer cut-out sheets one behind the other. */
  lowFar?: string[];
  /** Its pictures can leave the graphics card and come back while playing (`restModels`, `wakeModels`). "asleep": they come only when they are called. */
  swaps?: "awake" | "asleep";
};
/** One more change to a material of a pack, for example the poses of the children. */
export type Change = NonNullable<Finish["extra"]>;

const rocket = (n: number): PackDef => ({ names: [`rocket${n}`], hero: true, look: { rim: 0.8 }, glow: [1.7, 1.7] });

/** Which models live in which pack. */
export const PACKS: Record<string, PackDef> = {
  rocket1: rocket(1), rocket2: rocket(2), rocket3: rocket(3), rocket4: rocket(4), rocket5: rocket(5),
  village: {
    names: ["house0", "house1", "house2", "house0burned", "house1burned", "house2burned", "lamp", "fence", "bridge", "well",
      "tree0", "tree1", "tree2", "tree0far", "tree1far", "tree2far", "bush0", "bush1", "rock0", "rock1", "rock2", "rim0", "rim1", "rim2", "flower0", "flower1"],
    look: { rim: 0.25, snow: 0.95, thin: 0.5 }, glow: [0.3, 2.6], village: true,
  },
  ice: {
    names: ["cabin0", "cabin1", "cabin2", "cabin0burned", "cabin1burned", "cabin2burned", "icehouse0", "icelamp", "sledge", "fir0", "fir1", "fir0far", "fir1far",
      "crystal0", "crystal1", "crystal2", "slab0", "slab1", "slab2", "slab0far", "slab1far", "slab2far", "drift0", "geyser", "waterfall", "icepillar0", "icepillar1",
      "block0", "block1", "block2", "block3", "spaceplant"],
    look: { rim: 0.25, snow: 0.6, thin: 0.5 }, glow: [1.5, 2.6], village: true, ice: true,
  },
  floats: {
    names: ["land0", "land1", "land2", "wheel", "star", "ornament0", "ornament1", "ornament2", "present0", "present1", "present2",
      "racecar", "icechunk", "shell0", "shell1", "shell2", "sprinkle"],
    look: { rim: 0.6 }, hero: true,
  },
  red: {
    names: ["clay0", "clay1", "clay2", "clay0burned", "clay1burned", "clay2burned", "cactus0", "cactus1", "cactus0far", "cactus1far", "arch0", "mesa0", "mesa1", "mesa2",
      "spring", "jar", "chime", "feather", "rib", "streetlamp", "clock", "comet", "drop"],
    look: { rim: 0.35, snow: 0, thin: 0.35 }, glow: [1.5, 2.6], village: true, breath: true,
  },
  /** The giant present is one thing: use `createGift` in cast/gift.ts. `leafhat` is for `createKids`. */
  green: {
    names: ["giftribbon", "giftknot", "giftpaper", "giftbox", "giftgate", "giftmoss", "teapot0", "gourd0", "gourd1", "teapot0burned", "gourd0burned", "gourd1burned",
      "clover0", "clover1", "clover0far", "clover1far", "fern0", "fern0far", "fernroll0", "toadstool0", "toadstool0far", "lantern0", "lantern0far",
      "mossrock0", "mossrock1", "mossrock2", "ribbonpath", "ribbonpathburned", "leafhat"],
    look: { rim: 0.3, snow: 0, thin: 0.3 }, glow: [1.5, 2.6], village: true, light: true, swaps: "awake",
  },
  orange: {
    names: ["town0", "town1", "town2", "town3", "town0burned", "town1burned", "town2burned", "town3burned", "town0far", "town1far", "town2far", "town3far", "clocktower", "stairs", "skybridge", "skybridgefar",
      "bay", "curtainL", "curtainR", "burnedL", "burnedR", "cat", "bather", "baker", "stall", "stallfar", "lamppost", "lamppostfar", "washline", "washlinefar", "apple", "landbite"],
    look: { rim: 0.35, snow: 0, thin: 0.35 }, glow: [1.25, 2.6], village: true, paint: true, swaps: "awake",
  },
  honey: {
    names: ["hive0", "hive1", "hive2", "hive0burned", "hive1burned", "hive2burned", "hive0far", "hive1far", "hive2far", "combhill", "comb0", "comb1", "lid", "lidhot", "lidopen", "drip", "driphot",
      "bee", "beefly", "beeyawn", "beefar", "lampflower0", "lampflower1", "lampflower0far", "cellfloor0", "cellfloor1", "cellfloor2", "cellfloor0far", "cellfloor1far", "cellfloor2far", "dewdrop", "landwax"],
    look: { rim: 0.35, snow: 0, thin: 0.35 }, glow: [1.8, 2.8], village: true, honey: true, light: true, swaps: "awake",
  },
  /** Inside the hill of cells. It loads instead of `honey`. Places: `domePart` and `honeyFloor` in honey.ts. */
  honeycomb: {
    names: ["domewall0", "domewall1", "domecrown", "domefloor0", "domefloor1", "waxcone", "waxicicle", "hangcomb0", "hangcomb1", "honeydrop", "splash", "cradle", "honeypot", "domegate"],
    look: { rim: 0.3, snow: 0 }, glow: [1.6, 2.6], village: true, honey: true, light: true, swaps: "asleep",
  },
  /** The planet of the sea. Pose the ferry with `poseFerry` in whale.ts. Names that other planets use as well begin with `sea`. */
  sea: {
    names: ["lighthouse", "lighthousefar", "sealamp", "isle0", "isle1", "isle2", "stilt0", "stilt1", "stilt2", "stilt0burned", "stilt1burned", "stilt2burned", "stilt0far", "stilt1far", "stilt2far", "ferry", "ferryfar", "pier", "boat0", "boat1", "boat0far", "boat1far", "barge",
      "buoy", "buoylit", "sealantern0", "sealantern1", "sealantern2", "cord", "post", "net", "searock0", "searock1", "gull", "gullfly", "fish", "paperboat", "parasol", "parasolhat0", "parasolhat1"],
    look: { rim: 0.35, snow: 0, thin: 0.35 }, glow: [1.5, 2.6], village: true, fill: [0.30, 0.23, 0.19], hole: true, light: true, swaps: "awake",
  },
  /** The deck of the ferry, where the last fire of the sea burns. It comes instead of `sea`. `poseFerry` wakes `deckship` as well. Its bow is at +z. */
  seadeck: {
    names: ["deckship", "decklantern0", "decklantern1", "decklantern2"],
    look: { rim: 0.35, snow: 0 }, glow: [1.5, 2.6], village: true, fill: [0.30, 0.23, 0.19], light: true, swaps: "asleep",
  },
  /** The wood in autumn. Crowns, vines and loose leaves are cut out of sheets. Pose `puffball` with puffball.ts. */
  autumn: {
    names: ["mill", "millfar", "mill-cap", "mill-sail", "gallery", "barrel", "mush0", "mush1", "mush2", "mush0burned", "mush1burned", "mush2burned", "mush0far", "mush1far", "mush2far",
      "tall0", "tall1", "tall2", "tall0far", "tall1far", "tall2far", "pile0", "pile1", "pile2", "plank", "lantern", "rake", "basket", "kite", "hedgehog", "snail", "puffball"],
    look: { rim: 0.35, snow: 0, thin: 0.45 }, glow: [1.5, 2.6], village: true, fill: [0.20, 0.16, 0.13], hole: true, cut: true, light: true, swaps: "awake", lowFar: ["tall0", "tall1", "tall2"],
  },
  /** The vegetable garden at noon. `carrot` sits in `hole`: both have the same origin. */
  farm: {
    names: ["greenhouse", "greenhousefar", "pumpkin0", "pumpkin1", "pumpkin2", "pumpkin0far", "pumpkin1far", "pumpkin2far", "cabbage0", "cabbage0far", "cabbage1", "corn", "cornfar", "beans", "beansfar",
      "hole", "carrot", "mole", "hump", "heap", "rainbarrel", "sprout", "bed", "scarecrow", "can", "wheelbarrow", "gardenfence"],
    look: { rim: 0.35, snow: 0, thin: 0.55 }, glow: [1.5, 2.6], village: true, fill: [0.10, 0.12, 0.13], hole: true, cut: true, panes: true, light: true, swaps: "awake",
  },
  /** Inside the greenhouse. `farm` stays awake beside it: heap, carrots, mole and barrel come from there. Places: `hallPlaces`, `hallPetal` and `createHallFloor` in farm.ts. */
  glasshall: {
    names: ["hallwall0", "hallwall1", "hallcolumn", "hallpetal", "hangpot0", "hangpot1", "potstack", "tomatorack", "pottingtable", "waterrun", "waterstream", "barrelwater", "tapdrop", "leafscatter"],
    look: { rim: 0.3, snow: 0, thin: 0.45 }, glow: [1.5, 2.6], village: true, fill: [0.10, 0.12, 0.13], hole: true, cut: true, panes: "inside", light: true, lightLow: true, swaps: "asleep",
  },
  /** The gigantic pink fir. Rows of branches, the star, mirror glass and the light around the lamps: tree.ts. */
  tree: {
    names: ["branch0", "branch1", "branch2", "branch0far", "branch1far", "branch2far", "top", "topstar", "home0", "home1", "home2", "trunk", "meltbowl", "candle", "snow0", "snow1", "mirror", "ball", "cap", "garlandlamp"],
    look: { rim: 0.35, snow: 0, thin: 0.4 }, glow: [2.2, 3.0], village: true, fill: [0.12, 0.08, 0.12], hole: true, cut: true, lit: true, light: true, swaps: "awake",
  },
  /** Inside the mirror ball of the pink fir. It is put together in treein.ts. */
  treein: { names: ["tile", "petal", "glassbowl"], look: { rim: 0.2, snow: 0 }, glow: [1.5, 2.6], village: true, light: true, swaps: "asleep" },
  /** The race planet. Put cars, tanker, lights and the gate together with racers.ts. */
  race: {
    names: ["looping", "pit", "pit-gate", "garage0", "bow", "signal", "signal-red", "signal-green", "signal-hand", "car", "racewheel", "carno0", "carno1", "carno2", "racer", "racer-arm", "tanker", "tanker-lid", "garage1", "stand", "racerfar", "racerock0", "racerock1", "racerock2", "flags", "cactus", "pump", "mechanic", "cone", "tyres", "racebridge", "loopingfar", "pitfar", "garage0far", "garage1far", "standfar", "carfar", "tankerfar"],
    look: { rim: 0.35, snow: 0 }, glow: [1.5, 2.6], village: true, tint: true, fill: [0.13, 0.12, 0.12], hole: true, cut: true, light: true, swaps: "awake",
  },
  /** Inside the tall house of the orange planet. Comes instead of the city, so both never lie in memory together. */
  attic: {
    names: ["storey0", "storey1", "atticbay", "atticfloor", "atticwall", "horse", "bear", "blocks", "toydrum", "spintop", "chest", "hanglamp"],
    look: { rim: 0.35, snow: 0, thin: 0.35 }, glow: [2.1, 3], village: true, paint: true, swaps: "asleep",
  },
  /** Inside the giant present. It loads instead of `green`. `jackbox` has the bones lid, crank, spring and head. */
  workshop: { names: ["dollhouse", "jackbox", "boxstack", "toyspring", "papertree", "clockwheel"], look: { rim: 0.35, snow: 0 }, glow: [1.6, 2.2], village: true, light: true, swaps: "asleep" },
  /** The animal that lies around the red planet. Use `createSleeper` in cast/sleeper.ts: the pack is sculpted lying straight. */
  sleeper: { names: ["sleeper"], look: { rim: 0.35, snow: 0 }, glow: [1.8, 2.6] },
  cast: { names: ["kid0", "kid1", "monster"], look: { rim: 0.5 }, glow: [2, 2] },
};
const packOf = new Map(Object.entries(PACKS).flatMap(([pack, def]) => def.names.map((n) => [n, pack] as const)));

const meshes = new Map<string, Loaded>();
const materials = new Map<string, Material>();
/** What a pack was made from, so that another material can use the same pictures. */
const sources = new Map<string, { tier: Tier; color: Texture; relief: Texture }>();
const loading = new Map<string, Promise<void>>();
/** For packs that swap: the two files as they came from the net, and the pictures that are unpacked but not on the card yet. */
type Pair = [ImageBitmap, ImageBitmap];
/** `on`: colour and relief are on the card. `fresh`: what is on its way there, beside the pictures that are shown, and how many of its rows are over. */
type Swap = { files: [Blob, Blob]; tier: Tier; on: [boolean, boolean]; next: Promise<void> | null; ready: Pair | null; fresh: [Fresh | null, Fresh | null]; broken: number };
type Fresh = { texture: Texture; from: Texture; rows: number };
const swaps = new Map<string, Swap>();

const fileUrl = (file: string) => asset(`models/${file}`);

/** Loads the packs that hold these models. Models that are there already cost nothing. */
export async function loadModels(names: string[], tier: Tier): Promise<void> {
  const packs = new Set(names.map((n) => {
    const p = packOf.get(n);
    if (!p) throw new Error(`No model named ${n}`);
    return p;
  }));
  await Promise.all([...packs].map((p) => {
    let job = loading.get(p);
    if (!job) {
      job = loadPack(p, tier);
      loading.set(p, job);
      job.catch(() => loading.delete(p)); // a failed download can be tried again
    }
    return job;
  }));
}

/** A new copy with its own pose. Shares shape and material. Bones are found by name: `copy.getObjectByName("leg1")`. */
export function model(name: string): Object3D {
  const m = need(name), material = materials.get(m.pack)!;
  const root = new Group();
  root.name = name;
  if (!m.bones.length) { root.add(new Mesh(m.geometry, material)); return root; }
  const mesh = new SkinnedMesh(m.geometry, material), bones = new Map<string, Bone>();
  for (const b of m.bones) {
    const bone = new Bone();
    bone.name = b.name;
    bone.position.fromArray(b.pos); bone.quaternion.set(b.rot[1], b.rot[2], b.rot[3], b.rot[0]);
    const parent = b.parent ? bones.get(b.parent)! : mesh;
    // The file gives places in the space of the model. A child bone needs them in the space of its parent.
    if (b.parent) {
      parent.updateMatrixWorld(true);
      new Matrix4().copy(parent.matrixWorld).invert().multiply(new Matrix4().compose(bone.position, bone.quaternion, bone.scale)).decompose(bone.position, bone.quaternion, bone.scale);
    }
    parent.add(bone); bone.updateMatrixWorld(true);
    bone.userData.rest = { position: bone.position.clone(), quaternion: bone.quaternion.clone() };
    bones.set(b.name, bone);
  }
  mesh.bind(new Skeleton([...bones.values()]));
  // Bones move points out of the resting box, so the box for hiding gets some air.
  mesh.boundingSphere = m.geometry.boundingSphere!.clone();
  mesh.boundingSphere.radius *= 1.35;
  root.add(mesh);
  return root;
}

/** Many copies in one drawing order. Set the matrices, and `instanceColor` for a tint. */
export function instanced(name: string, count: number): InstancedMesh[] {
  const m = need(name);
  return [new InstancedMesh(m.geometry, materials.get(m.pack)!, count)];
}

export const geometryOf = (name: string): BufferGeometry => need(name).geometry;
export const materialOf = (name: string): Material => materials.get(need(name).pack)!;

/** A second material on the pictures of this model's pack. The caller disposes it. */
export const changedMaterial = (name: string, change: Change): Material => makeMaterial(need(name).pack, change);

/** Frees whole packs, by the names of their models. */
export function disposeModels(names: string[]): void {
  for (const pack of new Set(names.map((n) => packOf.get(n)!))) {
    for (const [name, m] of meshes) if (m.pack === pack) { m.geometry.dispose(); meshes.delete(name); }
    const material = materials.get(pack);
    material?.map?.dispose(); material?.normalMap?.dispose(); material?.dispose();
    materials.delete(pack); sources.delete(pack); loading.delete(pack); const s = swaps.get(pack); if (s) dropFresh(s); swaps.delete(pack);
  }
}

const swapsOf = (names: string[]) => [...new Set(names.map((n) => packOf.get(n)!))].flatMap((pack) => { const s = swaps.get(pack), t = sources.get(pack); return s && t ? [{ s, pictures: [t.color, t.relief] as const, pack }] : []; });
const awake = (s: Swap) => s.on[0] && s.on[1];
/** What is unpacked or on its way, and will not be shown. */
function dropFresh(s: Swap): void { s.fresh.forEach((f) => f?.texture.dispose()); s.fresh = [null, null]; s.ready?.forEach((b, i) => { if (!s.on[i]) b.close(); }); s.ready = null; }
/** Takes one picture off the card. A gray or a flat one of 4 x 4 points stands in for it. */
function away(s: Swap, x: Texture, i: 0 | 1): void { if (!s.on[i]) return; s.on[i] = false; x.dispose(); (x.image as ImageBitmap).close?.(); x.source = standIn(i); x.needsUpdate = true; }

/** Takes the pictures of these packs off the graphics card. Shapes, materials and programs stay, so nothing is built again later. `reliefOnly`: the models stay as they are, only smoother. That makes room for the colours of the next pack. True when it freed something. */
export function restModels(names: string[], reliefOnly = false): boolean {
  let freed = false;
  for (const { s, pictures } of swapsOf(names)) { freed ||= s.on[1]; if (!reliefOnly) { if (s.fresh[0] || s.fresh[1] || s.ready) dropFresh(s); away(s, pictures[0], 0); } away(s, pictures[1], 1); }
  return freed;
}
/** Unpacks the pictures of these packs beside the game. It costs no frame. Call it some seconds before they are needed. */
export function stirModels(names: string[]): Promise<unknown> {
  return Promise.all(swapsOf(names).map(({ s, pack }) => {
    if (awake(s) || s.ready) return null;
    return (s.next ??= unpackPair(pack, s).then((list) => { s.next = null; if (swaps.get(pack) === s && !awake(s)) s.ready = list; else list.forEach((b) => b.close()); }, () => { s.next = null; if (++s.broken > 3) s.on = [true, true]; })); // no memory or a broken file: it tries again, then at half size, and only then gray is better than waiting for ever
  }));
}
/** How far these packs are: "away" as files, "ready" (unpacked), or "there" on the card. */
export function stateOfModels(names: string[]): "away" | "ready" | "there" { const all = swapsOf(names); return all.every(({ s }) => awake(s)) ? "there" : all.every(({ s }) => awake(s) || s.ready) ? "ready" : "away"; }
/** Puts the pictures back, inside one frame. `upload` sends one to the card at once. False while they are not unpacked yet: ask again in the next frame. For the loading screen, and for tests that run faster than time. */
export function wakeModels(names: string[], upload: (t: Texture) => void): boolean {
  let all = true;
  for (const { s, pictures } of swapsOf(names)) {
    if (awake(s)) continue;
    if (!s.ready) { all = false; void stirModels(names); continue; }
    const list = s.ready; pictures.forEach((x, i) => { if (s.on[i]) { if (x.image !== list[i]) list[i].close(); /* or the shown picture could not go to the card again */ return; } x.dispose(); x.source = new TextureSource(list[i]); x.needsUpdate = true; upload(x); s.on[i] = true; }); s.ready = null; dropFresh(s);
  }
  return all;
}
/** Points of a picture that go to the card in one frame: about 5 ms on a fast computer, 30 ms on a slow tablet. */
const STRIP = 1 << 19;
/** Sends one strip of the colours (`relief` false) or of the reliefs to the card, beside what is shown. True when all of them are there and shown. Call it once in each frame. */
export function pourModels(names: string[], relief: boolean, renderer: WebGLRenderer, show: boolean): boolean {
  const i = relief ? 1 : 0, all = swapsOf(names).filter(({ s }) => !s.on[i]); let sent = false, whole = true;
  for (const { s, pictures } of all) {
    if (!s.ready) { void stirModels(names); if (!s.on[i]) whole = false; continue; }
    const image = s.ready[i]; let f = s.fresh[i];
    if (!f) { // room for the whole picture, still empty
      const texture = pictures[i].clone(); texture.source = new TextureSource(image); texture.source.dataReady = false; texture.needsUpdate = true; renderer.initTexture(texture); f = s.fresh[i] = { texture, from: new Texture(image), rows: 0 }; sent = true;
    }
    if (f.rows < image.height) {
      if (sent) { whole = false; continue; }
      const next = Math.min(image.height, f.rows + Math.ceil(STRIP / image.width)); f.texture.mipmapsAutoUpdate = next === image.height;
      renderer.copyTextureToTexture(f.from, f.texture, new Box2(new Vector2(0, f.rows), new Vector2(image.width, next)), new Vector2(0, f.rows)); f.texture.mipmapsAutoUpdate = true; /* or the shown picture would not find its memory */ f.rows = next; sent = true; if (next < image.height) whole = false;
    }
  }
  if (!whole || !show) return whole;
  for (const { s, pictures } of all) {
    // The shown picture takes over the source of the new one, and with it the memory on the card. Nothing is sent again.
    const x = pictures[i], f = s.fresh[i]; if (!f) continue; x.dispose(); x.source = f.texture.source; x.source.dataReady = true; (x as { version: number }).version++; renderer.initTexture(x); f.texture.dispose(); s.fresh[i] = null; s.on[i] = true; if (awake(s)) s.ready = null;
  }
  return true;
}
const unpackPair = (pack: string, s: Swap): Promise<Pair> => Promise.all([unpackPicture(s.files[0], s.broken > 1), unpackPicture(s.files[1], s.broken > 1 || (!!PACKS[pack].light && s.tier === "mid") || (!!PACKS[pack].lightLow && s.tier === "low"))]);
/** Stands in for a picture that is away: gray, or a flat relief. */
function blank(color: boolean): ImageBitmap { const c = new OffscreenCanvas(4, 4), g = c.getContext("2d")!; g.fillStyle = color ? "#8a8070" : "#8080ff"; g.fillRect(0, 0, 4, 4); return c.transferToImageBitmap(); }
/** All packs share these two, and they are never closed. */
const standIns: TextureSource<ImageBitmap>[] = [], standIn = (i: 0 | 1): TextureSource<ImageBitmap> => (standIns[i] ??= new TextureSource(blank(!i)));

/** 0 stands on its feet, 1 flies: the legs swing in and the feet slide up. */
export function foldLegs(rocketCopy: Object3D, fold: number): void {
  for (let i = 1; i <= 3; i++) {
    const leg = rocketCopy.getObjectByName(`leg${i}`), foot = rocketCopy.getObjectByName(`foot${i}`);
    if (!leg || !foot) return;
    leg.quaternion.copy(leg.userData.rest.quaternion);
    leg.rotateX(0.33 * fold);
    foot.position.copy(foot.userData.rest.position).addScaledVector(alongLeg.set(0, 1, 0).applyQuaternion(foot.quaternion), 0.17 * fold);
  }
}
const alongLeg = new Vector3();

/** Turns the four wheels of a racing car, in radians. */
export function spinWheels(car: Object3D, angle: number): void {
  for (let i = 0; i < 4; i++) { const w = car.getObjectByName(`wheel${i}`); if (w) w.rotation.x = angle; }
}

/** The level in the tank on the rocket's back, 0 to 1. */
export function setTank(rocketCopy: Object3D, level: number): void {
  for (const n of ["water", "water2"]) rocketCopy.getObjectByName(n)?.scale.setX(Math.max(0.001, level));
}

// ---------------------------------------------------------------- loading

function need(name: string): Loaded {
  const m = meshes.get(name);
  if (!m) throw new Error(`Model ${name} is not loaded`);
  return m;
}

async function loadPack(pack: string, tier: Tier): Promise<void> {
  const def = PACKS[pack], small = tier === "low" ? "-s" : "", pictures = [`${pack}-color${small}.webp`, `${pack}-relief${small}.webp`];
  const [data, color, relief] = def.swaps ? await loadSwapping(pack, pictures, tier) : await Promise.all([
    get(fileUrl(`${pack}.bin`)).then(unpack), loadTexture(pictures[0], tier), loadTexture(pictures[1], tier, def.light && tier === "mid"),
  ]);
  color.colorSpace = SRGBColorSpace;
  readMeshes(data, pack);
  if (tier === "low") for (const n of def.lowFar ?? []) { const far = meshes.get(`${n}far`); if (far) { meshes.get(n)?.geometry.dispose(); meshes.set(n, far); } }
  sources.set(pack, { tier, color, relief });
  materials.set(pack, makeMaterial(pack));
}

async function unpack(r: Response): Promise<ArrayBuffer> {
  if (!r.ok || !r.body) throw new Error(`${r.url} ${r.status}`);
  return new Response(r.body.pipeThrough(new DecompressionStream("deflate"))).arrayBuffer();
}

async function loadSwapping(pack: string, pictures: string[], tier: Tier): Promise<[ArrayBuffer, Texture, Texture]> {
  const awake = PACKS[pack].swaps === "awake", [data, ...files] = await Promise.all([get(fileUrl(`${pack}.bin`)).then(unpack), ...pictures.map(download)]) as [ArrayBuffer, Blob, Blob], s: Swap = { files, tier, on: [awake, awake], next: null, ready: null, fresh: [null, null], broken: 0 }; swaps.set(pack, s);
  const [a, b] = awake ? await unpackPair(pack, s) : [null, null], t: [Texture, Texture] = [textureOf(a ?? standIn(0).data, tier), textureOf(b ?? standIn(1).data, tier)]; if (!awake) t.forEach((x, i) => { x.source = standIn(i as 0 | 1); x.needsUpdate = true; }); return [data, ...t];
}
async function download(file: string): Promise<Blob> {
  return (await get(fileUrl(file))).blob();
}
async function unpackPicture(file: Blob, half = false): Promise<ImageBitmap> {
  // The alpha is gloss, not transparency, so the colour must not be multiplied by it.
  const plain = { premultiplyAlpha: "none", colorSpaceConversion: "none" } as const; let image = await createImageBitmap(file, plain);
  if (half) { const whole = image; image = await createImageBitmap(whole, { ...plain, resizeWidth: whole.width / 2, resizeHeight: whole.height / 2, resizeQuality: "high" }); whole.close(); }
  return image;
}
const loadTexture = async (file: string, tier: Tier, half = false): Promise<Texture> => textureOf(await unpackPicture(await download(file), half), tier);
function textureOf(image: ImageBitmap, tier: Tier): Texture {
  const t = new Texture(image);
  t.flipY = false; t.magFilter = LinearFilter; t.minFilter = LinearMipmapLinearFilter;
  t.anisotropy = tier === "high" ? 8 : tier === "mid" ? 4 : 2; t.needsUpdate = true;
  return t;
}

function readMeshes(data: ArrayBuffer, pack: string): void {
  const headLength = new DataView(data).getUint32(0, true), bytes = new Uint8Array(data);
  const head = JSON.parse(new TextDecoder().decode(bytes.subarray(4, 4 + headLength))) as { meshes: MeshInfo[] };
  let at = 4 + headLength;
  /** Steps between numbers, low bytes first, then high bytes. The sign sits in the lowest bit. */
  const wide = (n: number) => {
    const out = new Uint16Array(n);
    for (let i = 0, v = 0; i < n; i++) { const z = bytes[at + i] | (bytes[at + n + i] << 8); v = (v + ((z >>> 1) ^ -(z & 1))) & 65535; out[i] = v; }
    at += n * 2;
    return out;
  };
  const narrow = (n: number) => {
    const out = new Uint8Array(n);
    for (let i = 0, v = 0; i < n; i++) { v = (v + bytes[at + i]) & 255; out[i] = v; }
    at += n;
    return out;
  };
  for (const m of head.meshes) {
    const n = m.verts, g = new BufferGeometry();
    const position = new Float32Array(n * 3), uv = new Float32Array(n * 2), normal = new Int8Array(n * 4), flags = new Uint8Array(n * 4);
    for (let k = 0; k < 3; k++) { const p = wide(n), s = (m.max[k] - m.min[k]) / 65535; for (let i = 0; i < n; i++) position[i * 3 + k] = m.min[k] + p[i] * s; }
    for (let k = 0; k < 2; k++) { const p = wide(n); for (let i = 0; i < n; i++) uv[i * 2 + k] = p[i] / 65535; }
    for (let k = 0; k < 3; k++) { const p = narrow(n); for (let i = 0; i < n; i++) normal[i * 4 + k] = p[i]; }
    for (let k = 0; k < 4; k++) { const p = narrow(n); for (let i = 0; i < n; i++) flags[i * 4 + k] = p[i]; }
    const bone = narrow(n);
    g.setAttribute("position", new BufferAttribute(position, 3));
    g.setAttribute("normal", new BufferAttribute(normal, 4, true));
    g.setAttribute("uv", new BufferAttribute(uv, 2));
    g.setAttribute("aFlag", new BufferAttribute(flags, 4, true));
    if (m.bones.length) {
      const index = new Uint8Array(n * 4), weight = new Uint8Array(n * 4);
      for (let i = 0; i < n; i++) { index[i * 4] = bone[i]; weight[i * 4] = 255; }
      g.setAttribute("skinIndex", new BufferAttribute(index, 4));
      g.setAttribute("skinWeight", new BufferAttribute(weight, 4, true));
    }
    g.setIndex(new BufferAttribute(wide(m.tris * 3), 1));
    g.computeBoundingBox(); g.computeBoundingSphere();
    meshes.set(m.name, { geometry: g, bones: m.bones, pack });
  }
}

function makeMaterial(pack: string, more?: Change): Material {
  const def = PACKS[pack], { tier, color, relief } = sources.get(pack)!;
  const shiny = def.hero || tier !== "low";
  const material = (shiny ? new MeshStandardMaterial({ map: color, normalMap: relief }) : new MeshLambertMaterial({ map: color, normalMap: relief })) as Material;
  material.name = pack; if (def.cut) material.side = DoubleSide;
  const glow = { value: new Vector2(...(def.glow ?? [1, 1])) };
  material.userData.glow = glow;
  finish(material, {
    ...def.look,
    extra: {
      name: `model ${shiny} ${def.village ?? false} ${def.ice ?? false}${def.breath ? " breath" : ""}${def.paint ? " paint" : ""}${def.honey ? " honey" : ""}${def.fill ? " fill" : ""}${def.hole ? " hole" : ""}${def.cut ? " cut" : ""}${def.panes ? ` panes ${def.panes}` : ""}${def.tint ? " tint" : ""}${def.lit ? " lit" : ""} ${more?.name ?? ""}`,
      change(s) {
        s.uniforms.uGlow = glow;
        s.vertexShader = s.vertexShader.replace("void main() {", "attribute vec4 aFlag; varying vec4 vFlag;\nvoid main() {\n vFlag = aFlag;");
        s.fragmentShader = s.fragmentShader
          .replace("void main() {", "varying vec4 vFlag; uniform vec2 uGlow;\nvoid main() {")
          .replace("#include <map_fragment>", "vec4 tex = texture2D(map, vMapUv); diffuseColor.rgb *= tex.rgb; float lamp = vFlag.y;")
          .replace("#include <roughnessmap_fragment>", "float roughnessFactor = clamp(1. - tex.a, .05, 1.);")
          .replace("#include <metalnessmap_fragment>", "float metalnessFactor = vFlag.x;")
          .replace("#include <emissivemap_fragment>", `
            totalEmissiveRadiance += diffuseColor.rgb * diffuseColor.rgb * (lamp * mix(uGlow.x, uGlow.y, vParty));
            diffuseColor.rgb *= 1. - .75 * lamp;`);
        if (def.village) livingVillage(s, !!def.breath);
        if (def.paint) painted(s);
        if (def.tint) s.fragmentShader = s.fragmentShader.replace("#include <color_fragment>", `
          #if defined(USE_COLOR) || defined(USE_COLOR_ALPHA)
            diffuseColor.rgb *= mix(vec3(1.), vColor.rgb, step(.1, vFlag.w) * step(vFlag.w, .25) * (1. - smoothstep(.28, .45, (tex.r - tex.b) / max(tex.r, .004))));
          #endif`);
        if (def.fill) s.fragmentShader = s.fragmentShader.replace("diffuseColor.rgb *= 1. - .75 * lamp;", `diffuseColor.rgb *= 1. - .75 * lamp; totalEmissiveRadiance += diffuseColor.rgb * vec3(${def.fill.map((x) => x.toFixed(3)).join(", ")});`)
          // Round lamps are bright in the middle and darker at the rim. Windows (glow 1) stay flat.
          .replace("(lamp * mix(uGlow.x", "(lamp * (lamp > .5 && lamp < .95 ? mix(.30, 1.45, pow(max(dot(normal, normalize(vViewPosition)), 0.), 1.6)) : 1.) * mix(uGlow.x");
        if (def.hole) { s.uniforms.uSeaHero = seaHero; s.fragmentShader = s.fragmentShader.replace("void main() {", `uniform vec4 uSeaHero;\nvoid main() {${HERO_HOLE}`); }
        if (def.cut) s.fragmentShader = s.fragmentShader
          // Far away a small picture is read, where the leaves are thinner, so more of them is kept. A sheet that is seen from its edge goes away.
          .replace("float lamp = vFlag.y;", `float lamp = vFlag.y; if (vFlag.z > .5) { vec2 wide = fwidth(vMapUv) * vec2(textureSize(map, 0)); vec3 flat_ = normalize(cross(dFdx(vViewPosition), dFdy(vViewPosition))); if (tex.a < .5 - .08 * clamp(log2(max(wide.x, wide.y)), 0., 4.) + .7 * smoothstep(.34, .08, abs(dot(flat_, normalize(vViewPosition))))) discard; tex.a = .22; }`)
          // The back of a leaf takes its light from the same side, or half of every crown would be black.
          .replace("#include <normal_fragment_maps>", "#include <normal_fragment_maps>\nif (vFlag.z > .5) normal = normalize(normal * faceDirection + normalize(vNormal));");
        if (def.honey) honeyed(s);
        if (def.ice) deepIce(s);
        if (def.lit) lit(s);
        if (def.panes) (def.panes === "inside" ? throughPane : glazed)(s);
        more?.change(s);
      },
    },
  });
  return material;
}

/** Leaves move in the wind and let light through. Burned walls are black toward the top. */
function livingVillage(s: Parameters<Change["change"]>[0], breath: boolean): void {
  if (breath) { Object.assign(s.uniforms, breathUniforms); s.vertexShader = s.vertexShader.replace("void main() {", `${BREATH}\nvoid main() {`); }
  s.vertexShader = s.vertexShader.replace("#include <project_vertex>", `
    if (aFlag.w > .75) {
      vec3 place = modelMatrix[3].xyz;
      #ifdef USE_INSTANCING
        place += instanceMatrix[3].xyz;
      #endif
      float phase = dot(place, vec3(.7, .9, .5)), h = max(transformed.y, 0.);
      transformed.xz += .02 * h * vec2(sin(uTime * 1.2 + phase), .6 * sin(uTime * 1.6 + phase * 1.3));
      transformed += .012 * sin(uTime * 3.1 + phase + transformed.yzx * 9.);${breath ? `
      // Cloth leans away from the breath and flaps in it.
      #ifdef USE_INSTANCING
        transformed += (awayAt(normalize(place)) * mat3(instanceMatrix)) * h * (.045 * uBreath + .022 * abs(uBreath) * sin(uTime * 11. + transformed.y * 5. + transformed.x * 4. + phase));
      #endif` : ""}
    }
    #include <project_vertex>`);
  s.fragmentShader = s.fragmentShader
    .replace("uFinish.y * (", "uFinish.y * step(.75, vFlag.w) * (")
    .replace("float lamp = vFlag.y;", `float lamp = vFlag.y;
      if (vFlag.w > .25 && vFlag.w < .75) {
        vec4 n = texture2D(uNoise, vMapUv * 5.);
        diffuseColor.rgb = mix(diffuseColor.rgb * .55, vec3(.018, .015, .02), smoothstep(.25, .6, n.r * .7 + n.g * .4));
        lamp = 0.;
      }`)
    // Snow changes `diffuseColor`, but standard materials take their light from `diffuseContribution`. Roofs are dull, so the sun must not bleach them.
    .replace("directLight.direction = normalize(", `
      #ifdef STANDARD
        material.diffuseContribution = material.diffuseColor * (1. - metalnessFactor);
        material.specularColor *= .3; material.specularColorBlended = mix(material.specularColor, material.specularColorBlended, metalnessFactor);
      #endif
      directLight.direction = normalize(`);
}

/** Walls are gray in the picture, with warm light around the windows. So the tint colours the wall, and the warm part shines on its own. */
function painted(s: Parameters<Change["change"]>[0]): void {
  // Lamps of the street light the walls. In a sewn mesh the alpha of the tint is the height over the street, in eighths of a metre.
  Object.assign(s.uniforms, lampUniforms);
  s.vertexShader = s.vertexShader.replace("void main() {", `${LAMPLIGHT}\nvoid main() {`).replace("vSun = sunAt(vW);", `vSun = sunAt(vW);
    #ifdef USE_COLOR_ALPHA
      float high = color.a * 8.;
    #else
      float high = max(position.y, 0.);
    #endif
    vLamp = lampAt(vW, transformNormalByInverseViewMatrix(transformedNormal, viewMatrix), high);`);
  s.fragmentShader = s.fragmentShader.replace("void main() {", "varying float vLamp; uniform float uLampOn;\nvoid main() {");
  s.fragmentShader = s.fragmentShader
    .replace("#include <color_fragment>", `
      float paint = step(.1, vFlag.w) * step(vFlag.w, .6), spill = paint * step(vFlag.w, .25) * step(vFlag.y, .02) * smoothstep(.12, .75, tex.r - tex.b);
      #if defined(USE_COLOR) || defined(USE_COLOR_ALPHA)
        diffuseColor.rgb *= mix(vec3(1.), vColor.rgb, paint);
        // Most slate roofs of the city are tiles of burnt orange. Which ones, the tint decides.
        if (uLampOn > .5 && paint < .5 && lamp < .02) { float slate = smoothstep(1.02, 1.35, tex.b / max(tex.r, .004)), l = dot(tex.rgb, vec3(.3, .5, .2)); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(1.9, .62, .26) * l * 1.5, slate * step(vColor.b, .3) * step(.002, abs(vColor.b - .0394)));
          // Awnings: orange and cream.
          float red = smoothstep(1.35, 2., tex.r / max(tex.g, .004)) * step(.12, tex.r); if (vColor.b < .048 && vColor.b > .0415 && vColor.g > .36) diffuseColor.rgb = mix(diffuseColor.rgb * vec3(1., .90, .70), vec3(1., .33, .035) * max(tex.r, .3), red); }
      #endif`)
    .replace("diffuseColor.rgb *= 1. - .75 * lamp;", `diffuseColor.rgb *= 1. - .75 * lamp; totalEmissiveRadiance += vec3(1., .40, .09) * (spill * .30 * mix(uGlow.x, uGlow.y, vParty)) + diffuseColor.rgb * (${LAMP_COLOR} * vLamp * .95 + vec3(.62, .36, .20) * uLampOn * (.55 + .45 * paint));`);
}

/** Honey and wax: light goes in and comes out again. The paint says how deep. Wings beat, and strings of honey run. */
function honeyed(s: Parameters<Change["change"]>[0]): void {
  s.vertexShader = s.vertexShader.replace("#include <project_vertex>", `
    if (aFlag.z > .15 && aFlag.z < .45) {
      float beat = modelMatrix[3].x * 3.;
      #ifdef USE_INSTANCING
        beat += instanceMatrix[3].x * 3. + instanceMatrix[3].z * 5.;
      #endif
      transformed.y += .42 * max(abs(transformed.x) - .17, 0.) * sin(uTime * 34. + beat);
    }
    // A string of honey swells where more of it runs down. Hot honey (it has a glow) runs four times as fast.
    if (aFlag.z > .5 && aFlag.w > .75) transformed.xz *= 1. + .34 * smoothstep(.2, 1., sin(transformed.y * 7. + uTime * (aFlag.y > .1 ? 7. : 1.6)));
    #include <project_vertex>`);
  s.fragmentShader = s.fragmentShader
    .replace("varying vec4 vFlag; uniform vec2 uGlow;\nvoid main() {", `varying vec4 vFlag; uniform vec2 uGlow;\n${HONEY}\nvoid main() {`)
    .replace("float lamp = vFlag.y;", `float amber = step(.5, vFlag.z) * (1. - step(.25, vFlag.w) * step(vFlag.w, .75)), warm = vFlag.y * amber, lamp = vFlag.y * (1. - amber);
      // Straw is golden: the violet sky would turn its brown into stone. Pale strands get less of it, or straw looks like split wood.
      float straw = (1. - amber) * (1. - step(.1, vFlag.y)) * (1. - step(.4, vFlag.x)) * (1. - step(.25, vFlag.w) * step(vFlag.w, .75)) * smoothstep(1.25, 1.9, tex.r / max(tex.b, .004)); diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(1.50, 1.42, .58) * (1. - .16 * smoothstep(.10, .60, tex.g)), straw);`)
    .replace("directLight.direction = normalize(", `
      if (amber > .5) {
        vec3 toEye = normalize(vViewPosition), wV = transformNormalByInverseViewMatrix(toEye, viewMatrix), along = toEye * tbn, paint = honeyThrough(honeyDepth(diffuseColor.rgb)); // the baked shade has blue in it, and blue on amber looks like plums
        float clear = smoothstep(.62, .86, tex.a);
        reflectedLight.directDiffuse += honeyLight(paint, clear, wN, wV, vSun, vSunC, wUp, vParty, vMapUv * 16., along.xy / (max(along.z, 0.) + .35), length(vViewPosition));
        // Fire behind it: only thin places and cracks let it out.
        totalEmissiveRadiance += warm * mix(uGlow.x, uGlow.y, vParty) * (paint * paint * vec3(1.7, 1.25, .8) + paint * vec3(.10, .03, .0));
        // Wax has a pale bloom on its skin, most where the paint is thin. Without it the yellow looks like plastic.
        material.diffuseColor = mix(mix(paint, vec3(.80, .66, .50), .22 * smoothstep(.15, .6, paint.g)) * .60, paint * .10, clear);
        #ifdef STANDARD
          material.diffuseContribution = material.diffuseColor; // The violet sky must not shine back from a deep cell, or the hole looks like a plum.
          material.specularColor = material.specularColorBlended = mix(vec3(.03, .024, .014) * smoothstep(.06, .45, paint.g), vec3(.012), clear); material.specularF90 = mix(.25, 1., clear); material.roughness = mix(material.roughness, .42, clear);
        #endif
        reflectedLight.directDiffuse += honeyShine(wN, wV, wUp, vSun, vSunC, vParty, clear);
      } else if (straw > .01) { // Light comes through loose stalks at the edge.
        float brim = 1. - abs(dot(wN, normalize(cameraPosition - vW))); totalEmissiveRadiance += diffuseColor.rgb * vSunC * straw * (brim * brim * brim * .30 + .035);
      }
      directLight.direction = normalize(`);
}

function deepIce(s: Parameters<Change["change"]>[0]): void {
  s.fragmentShader = s.fragmentShader
    .replace("varying vec4 vFlag; uniform vec2 uGlow;\nvoid main() {", `varying vec4 vFlag; uniform vec2 uGlow;\n${ICE}\nvoid main() {`)
    // The ice house glows from inside: the lamp flag there means warm light in the walls, not a lit window.
    .replace("float lamp = vFlag.y;", `float ice = step(.5, vFlag.z), warm = vFlag.y * ice, lamp = vFlag.y * (1. - ice); vec3 icy = vec3(0.);
      // A crystal between the eye and the rocket dissolves before it fills the picture.
      if (ice > .5 && smoothstep(4.8, 3.6, length(vViewPosition)) > fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715))))) discard;`)
    .replace("directLight.direction = normalize(", `
      if (ice > .5) {
        vec3 toEye = normalize(vViewPosition), wV = transformNormalByInverseViewMatrix(toEye, viewMatrix), along = toEye * tbn;
        icy = iceColor(diffuseColor.rgb, wN, wV, vMapUv * 16., along.xy / (max(along.z, 0.) + .35), length(vViewPosition));
        material.diffuseColor = icy;
        // Sun that comes through from behind, and light that wanders around inside.
        float through = max(dot(wV, -vSun), 0.);
        reflectedLight.directDiffuse += icy * (vSunC * (.05 + .30 * through * through) + skyLight(-wV, wUp, vParty) * .45);
        totalEmissiveRadiance += warm * mix(uGlow.x, uGlow.y, vParty) * vec3(1., .36, .07) * (.25 + .75 * clamp(dot(wN, wV), 0., 1.)) * 1.5 * clamp((diffuseColor.r - diffuseColor.b) * 1.6, 0., 1.);
        #ifdef STANDARD
          material.diffuseContribution = icy; material.specularColor = material.specularColorBlended = vec3(.06);
        #else
          reflectedLight.directDiffuse += iceShine(wN, wV, wUp, vSun, vSunC, vParty);
        #endif
      } else {
        // Painted snow gets the tones of the snow on the ground: less white, and turquoise where the light leaves it.
        vec3 d = material.diffuseColor; float white = smoothstep(.42, .62, min(d.r, min(d.g, d.b))), turn = dot(wN, vSun);
        material.diffuseColor = mix(d, d * vec3(.70, .75, .80), white); reflectedLight.directDiffuse += white * vec3(.02, .10, .13) * vSunC.g * .22 * smoothstep(.55, .0, abs(turn - .05));
        #ifdef STANDARD
          material.diffuseContribution = material.diffuseColor * (1. - metalnessFactor);
        #endif
      }
      directLight.direction = normalize(`);
}
