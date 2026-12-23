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
  MeshLambertMaterial, MeshStandardMaterial, Object3D, Skeleton, SkinnedMesh, SRGBColorSpace, Texture, Vector2, Vector3,
} from "three";
import { asset } from "../asset.ts";
import type { Tier } from "../contract.ts";
import { finish, type Finish } from "./shade.ts";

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
  /** The flag z marks ice: a deep core that changes with the view, see `ICE`. */
  ice?: boolean;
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
      "crystal0", "crystal1", "crystal2", "slab0", "slab1", "slab2", "drift0", "geyser", "waterfall", "icepillar0", "icepillar1",
      "block0", "block1", "block2", "block3", "spaceplant"],
    look: { rim: 0.25, snow: 0.6, thin: 0.5 }, glow: [1.5, 2.6], village: true, ice: true,
  },
  floats: {
    names: ["land0", "land1", "land2", "wheel", "star", "ornament0", "ornament1", "ornament2", "present0", "present1", "present2",
      "racecar", "icechunk", "shell0", "shell1", "shell2", "sprinkle"],
    look: { rim: 0.6 }, hero: true,
  },
  cast: { names: ["kid0", "kid1", "monster"], look: { rim: 0.5 }, glow: [2, 2] },
};
const packOf = new Map(Object.entries(PACKS).flatMap(([pack, def]) => def.names.map((n) => [n, pack] as const)));

const meshes = new Map<string, Loaded>();
const materials = new Map<string, Material>();
/** What a pack was made from, so that another material can use the same pictures. */
const sources = new Map<string, { tier: Tier; color: Texture; relief: Texture }>();
const loading = new Map<string, Promise<void>>();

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
    materials.delete(pack); sources.delete(pack); loading.delete(pack);
  }
}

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
  const def = PACKS[pack], small = tier === "low" ? "-s" : "";
  const [data, color, relief] = await Promise.all([
    fetch(fileUrl(`${pack}.bin`)).then(unpack), loadTexture(`${pack}-color${small}.webp`, tier), loadTexture(`${pack}-relief${small}.webp`, tier),
  ]);
  color.colorSpace = SRGBColorSpace;
  readMeshes(data, pack);
  sources.set(pack, { tier, color, relief });
  materials.set(pack, makeMaterial(pack));
}

async function unpack(r: Response): Promise<ArrayBuffer> {
  if (!r.ok || !r.body) throw new Error(`${r.url} ${r.status}`);
  return new Response(r.body.pipeThrough(new DecompressionStream("deflate"))).arrayBuffer();
}

async function loadTexture(file: string, tier: Tier): Promise<Texture> {
  const r = await fetch(fileUrl(file));
  if (!r.ok) throw new Error(`${r.url} ${r.status}`);
  // The alpha is gloss, not transparency, so the colour must not be multiplied by it.
  const t = new Texture(await createImageBitmap(await r.blob(), { premultiplyAlpha: "none", colorSpaceConversion: "none" }));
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
  material.name = pack;
  const glow = { value: new Vector2(...(def.glow ?? [1, 1])) };
  material.userData.glow = glow;
  finish(material, {
    ...def.look,
    extra: {
      name: `model ${shiny} ${def.village ?? false} ${def.ice ?? false} ${more?.name ?? ""}`,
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
        if (def.village) livingVillage(s);
        if (def.ice) deepIce(s);
        more?.change(s);
      },
    },
  });
  return material;
}

/** Leaves move in the wind and let light through. Burned walls are black toward the top. */
function livingVillage(s: Parameters<Change["change"]>[0]): void {
  s.vertexShader = s.vertexShader.replace("#include <project_vertex>", `
    if (aFlag.w > .75) {
      vec3 place = modelMatrix[3].xyz;
      #ifdef USE_INSTANCING
        place += instanceMatrix[3].xyz;
      #endif
      float phase = dot(place, vec3(.7, .9, .5)), h = max(transformed.y, 0.);
      transformed.xz += .02 * h * vec2(sin(uTime * 1.2 + phase), .6 * sin(uTime * 1.6 + phase * 1.3));
      transformed += .012 * sin(uTime * 3.1 + phase + transformed.yzx * 9.);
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

/**
 * Ice that looks deep without a see-through layer. Works the same on models, on the frozen lake and in the cavern.
 * Needs SHADE (uNoise) before it. All colours are linear.
 *   paint  the painted skin: cracks, bubbles and bright edges are light, the rest is dark
 *   n, v   surface normal and direction to the eye, same space, unit length
 *   at     a place on the surface, about 1.5 units per metre
 *   slide  the direction to the eye along the surface, in the units of `at`, divided by dot(n, v) + 0.35
 *   dist   metres to the eye
 * Gives the colour of the ice. Light it like any colour, then add `iceShine`.
 */
export const ICE = /* glsl */ `
vec3 iceColor(vec3 paint, vec3 n, vec3 v, vec2 at, vec2 slide, float dist) {
  float straight = clamp(dot(n, v), 0., 1.), lod = clamp(log2(dist * .22), 0., 5.);
  // Two layers inside. The deeper one slides more when the eye moves, and that reads as depth.
  float deep = textureLod(uNoise, (at - slide * .75) * .22, lod).r, near = textureLod(uNoise, (at - slide * .30) * vec2(.30, .17) + deep * .22, lod).g;
  float cloud = smoothstep(.42, .72, deep), sheet = smoothstep(.45, .85, near) * smoothstep(.40, .75, deep);
  vec3 inside = mix(vec3(.006, .060, .110), vec3(.020, .235, .320), cloud) + vec3(.10, .30, .33) * sheet * .55;
  // Looked at from the side the way through the ice is short and pale. Looked into, it is long and dark.
  float side = 1. - straight; inside = mix(inside, vec3(.26, .62, .70), side * side * .85);
  float light = dot(paint, vec3(.3, .5, .2));
  return mix(inside, paint, smoothstep(.16, .62, light));
}
/** Mirror light of the sky and the sun, for devices without a reflection picture. */
vec3 iceShine(vec3 n, vec3 v, vec3 up, vec3 sun, vec3 sunColor, float party) {
  vec3 r = reflect(-v, n); float f = 1. - clamp(dot(n, v), 0., 1.); f = .05 + .75 * f * f * f * f;
  float spot = max(dot(r, sun), 0.); spot *= spot; spot *= spot; spot *= spot; spot *= spot; spot *= spot;
  return skyLight(r, up, party) * f * 1.6 + sunColor * (spot * .55);
}`;

function deepIce(s: Parameters<Change["change"]>[0]): void {
  s.fragmentShader = s.fragmentShader
    .replace("varying vec4 vFlag; uniform vec2 uGlow;\nvoid main() {", `varying vec4 vFlag; uniform vec2 uGlow;\n${ICE}\nvoid main() {`)
    // The ice house glows from inside: the lamp flag there means warm light in the walls, not a lit window.
    .replace("float lamp = vFlag.y;", "float ice = step(.5, vFlag.z), warm = vFlag.y * ice, lamp = vFlag.y * (1. - ice); vec3 icy = vec3(0.);")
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
      }
      directLight.direction = normalize(`);
}
