/**
 * Loads the winged unicorn and gives it its material. art/unicorn.py writes the files.
 *
 * The whole creature is one mesh and one draw call: face, horn, hair, body, both wings with 26 long feathers, the two very
 * small white wings, and the brass rail. The bones form a tree here (PARENT), so a turn of the head takes the horn, the eyes and the ears along.
 */
import { Bone, Color, Matrix4, MeshStandardMaterial, Skeleton, SkinnedMesh, SRGBColorSpace, Vector2, Vector3, Vector4, DoubleSide, type BufferGeometry, type Texture } from "three";
import type { Tier } from "../../contract.ts";
import { finish } from "../shade.ts";
import { bytes, picture, read, type Head } from "./egg-model.ts";

type Files = { geometry: BufferGeometry; head: Head; color: Texture; relief: Texture; tier: Tier };
let loading: Promise<Files> | null = null, files: Files | null = null;

/** Call while loading a place. A second call costs nothing. `from` is another folder than the public one, for the viewer. */
export async function loadUnicorn(tier: Tier, from?: string): Promise<void> {
  if (files && files.tier !== tier) freeUnicorn();
  loading ??= load(tier, from);
  try { files = await loading; } catch (e) { loading = null; throw e; }
}
export const unicornFiles = (): Files | null => files;
export function freeUnicorn(): void { files?.geometry.dispose(); files?.color.dispose(); files?.relief.dispose(); files = loading = null; }

async function load(tier: Tier, from?: string): Promise<Files> {
  const s = tier === "low" ? "-s" : "";
  const [data, color, relief] = await Promise.all([bytes(`unicorn${s}.bin`, from), picture(`unicorn-color${s}.webp`, tier, from), picture(`unicorn-relief${s}.webp`, tier, from)]);
  color.colorSpace = SRGBColorSpace; return { ...read(data), color, relief, tier };
}

/** The seven colors of its fire, from the outer edge to the inner one. The wave in the world uses the same function. */
export const RAINBOW = /* glsl */ `vec3 rainbow(float k) { k = clamp(k, 0., 1.) * 5.; vec3 c = mix(vec3(1., .12, .10), vec3(1., .42, .06), smoothstep(.25, .75, k)); c = mix(c, vec3(1., .82, .12), smoothstep(1.25, 1.75, k)); c = mix(c, vec3(.18, .86, .30), smoothstep(2.25, 2.75, k)); c = mix(c, vec3(.10, .55, 1.), smoothstep(3.25, 3.75, k)); return mix(c, vec3(.58, .22, .95), smoothstep(4.25, 4.75, k)); }
`;

/** What the pose tells the material. */
export const unicornLook = {
  /** The three bands of the horn, from the lowest one to the tip: 0 dead and grey, 1 alive. w: how far the light has climbed, 0 to 1. */
  uBands: { value: new Vector4(1, 1, 1, 0) },
  /** x a flash of the whole horn, y the wings are wet, z the dark paint has run off (0 to 1), w pink cheeks. */
  uState: { value: new Vector4() },
  /** A soft light on the face, because the boss mood lights from behind. */
  uFaceWay: { value: new Vector3(-0.38, 0.52, 0.76).normalize() },
  uFace: { value: new Color("#fff4e2").multiplyScalar(1.6) },
  /** How much of the coloured light of a fight stays on it. Its own paint must stay readable. */
  uKeep: { value: 0.35 },
  /** The low sun behind it draws a warm line along the feathers. Strong while the wings are closed: then nothing else shows them. */
  uEdge: { value: 0.1 },
  uCuts: { value: new Vector2(0.4, 0.72) },
};

const VERTEX = /* glsl */ `attribute vec4 aFlag; varying vec4 vFlag; varying vec3 vRest;
void main() { vFlag = aFlag; vRest = position;`;
const COLOR = /* glsl */ `vec4 tex = texture2D(map, vMapUv); diffuseColor.rgb *= tex.rgb;
float isHorn = step(.12, vFlag.w) * step(vFlag.w, .35), isPlume = step(.4, vFlag.w) * step(vFlag.w, .62), band = step(uCuts.x, vFlag.z) + step(uCuts.y, vFlag.z), alive = band < .5 ? uBands.x : band < 1.5 ? uBands.y : uBands.z;
{ float grey = dot(diffuseColor.rgb, vec3(.35, .5, .15)); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.20, .19, .24) + grey * .35, isHorn * (1. - alive));
  // The feathers are dark blue. In front of the night they need a little more light than the rest.
  float gold = step(diffuseColor.b, diffuseColor.r); vec3 dry = mix(diffuseColor.rgb * vec3(.20, .42, .52) * mix(.30, .80, smoothstep(.08, .42, diffuseColor.b * .5 + diffuseColor.g * .5)) + vec3(.002, .005, .014), diffuseColor.rgb * 1.3, gold), wet = diffuseColor.rgb * vec3(.13, .30, .40) + vec3(.001, .004, .011);
  float streak = smoothstep(.45, .8, shNoise(vec3(vRest.x * 9., vFlag.z * 2.2, 3.)) + uState.y * .35 - .25) * smoothstep(.45, 1., vFlag.z);
  vec3 plume = mix(dry, mix(wet, vec3(.12, .22, .38), streak * .45), uState.y);
  // The exit: the paint runs down and off, and leaves white feathers.
  float run = uState.z * 1.5 - vFlag.z * .9 - .35 * shNoise(vec3(vRest.x * 11., vFlag.z * 1.2, 7.)), clean = smoothstep(0., .10, run);
  plume = mix(plume, vec3(.80, .80, .88) * (.55 + 1.6 * grey), clean);
  diffuseColor.rgb = mix(diffuseColor.rgb, plume, isPlume);
  vec2 cheek = (vec2(abs(vRest.x), vRest.y) - vec2(.76, -.12)) * vec2(4.2, 5.2); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(1., .36, .34), exp(-dot(cheek, cheek)) * step(.35, vRest.z) * step(vFlag.w, .05) * uState.w * .6); }`;
const LIGHT = /* glsl */ `#include <lights_fragment_end>
{ vec3 plain = max(diffuseColor.rgb, vec3(.02)), light = (reflectedLight.directDiffuse + reflectedLight.indirectDiffuse) / plain;
  light = mix(dot(light, vec3(.30, .55, .15)) * vec3(.94, 1., 1.03), light, uKeep * .4 * (1. - .7 * isPlume)); reflectedLight.directDiffuse = light * plain; reflectedLight.indirectDiffuse = vec3(0.);
  vec3 way = normalize((viewMatrix * vec4(uFaceWay, 0.)).xyz), half_ = normalize(way + geometryViewDir); float k = max((dot(geometryNormal, way) + .25) / 1.25, 0.);
  reflectedLight.directDiffuse += uFace * (k * k * .318) * diffuseColor.rgb * (1. - .6 * metalnessFactor) * (1. + .5 * isPlume);
  float shine = 1. - roughnessFactor, tight = 6. + 220. * shine * shine * shine;
  reflectedLight.directSpecular += uFace * pow(max(dot(geometryNormal, half_), 0.), tight) * k * shine * shine * mix(vec3(.22), diffuseColor.rgb, metalnessFactor);
  reflectedLight.directSpecular *= mix(vec3(1.), vec3(.14, .34, .60), isPlume); reflectedLight.indirectSpecular *= mix(vec3(1.), vec3(.22, .45, .75), isPlume);
  #ifndef USE_ENVMAP
    vec3 mirror = transformNormalByInverseViewMatrix(reflect(-geometryViewDir, geometryNormal), viewMatrix); float edge = pow(1. - max(dot(geometryNormal, geometryViewDir), 0.), 4.);
    reflectedLight.indirectSpecular += skyLight(mirror, vec3(0., 1., 0.), vParty) * mix(vec3(.04 + .5 * edge), diffuseColor.rgb, metalnessFactor) * shine * (1. - .7 * isPlume);
  #endif
}`;
const GLOW = /* glsl */ `
{ // The light climbs in the horn. Each band shines in its own color, and the edge of the light is white.
  float beat = .86 + .14 * sin(uTime * 7. - vFlag.z * 12.), at = uBands.w * 1.12, lit = smoothstep(at + .02, at - .06, vFlag.z) * step(.01, uBands.w), edge = exp(-pow((vFlag.z - at + .04) * 16., 2.)) * step(.01, uBands.w) * step(uBands.w, .99);
  totalEmissiveRadiance += isHorn * alive * (tex.rgb * tex.rgb * (.35 + 2.3 * lit * beat + 2.5 * uState.x) + vec3(1.5, 1.35, 1.1) * edge);
  totalEmissiveRadiance += isPlume * vec3(.06, .22, .50) * pow(1. - max(dot(normalize(vNormal), normalize(vViewPosition)), 0.), 3.) * .35 * (1. - uState.y);
  { float side = 1. - max(dot(normal, normalize(vViewPosition)), 0.), tip = smoothstep(.88, 1., vFlag.z); totalEmissiveRadiance += isPlume * uEdge * (1. - uState.y) * (vec3(1.5, .56, .16) * (side * side * .42 + tip * .26) + vec3(.05, .09, .22) * (.2 + side)); }
  // Wet feathers hang dark. A thin edge of light keeps them apart from the night.
  float thin = pow(1. - max(dot(normal, normalize(vViewPosition)), 0.), 5.) + .35 * smoothstep(.93, 1., vFlag.z); totalEmissiveRadiance += isPlume * uState.y * (1. - uState.z) * vec3(.16, .34, .62) * min(thin, 1.) * .34; }`;

function makeMaterial(f: Files): MeshStandardMaterial {
  const m = new MeshStandardMaterial({ map: f.color, normalMap: f.relief, side: DoubleSide }); m.name = "unicorn"; // both sides, because the lids are thin
  finish(m, {
    rim: 0.55, env: f.tier !== "low",
    extra: {
      name: "unicorn",
      change(s) {
        Object.assign(s.uniforms, unicornLook);
        s.vertexShader = s.vertexShader.replace("void main() {", VERTEX);
        s.fragmentShader = s.fragmentShader.replace("void main() {", "varying vec4 vFlag; varying vec3 vRest; uniform vec4 uBands, uState; uniform vec3 uFace, uFaceWay; uniform float uKeep, uEdge; uniform vec2 uCuts;\nvoid main() {")
          .replace("#include <map_fragment>", COLOR)
          .replace("#include <roughnessmap_fragment>", "float roughnessFactor = clamp(1. - tex.a, .05, 1.); roughnessFactor = mix(roughnessFactor, .38, isPlume * uState.y * (1. - uState.z));")
          .replace("#include <metalnessmap_fragment>", "float metalnessFactor = vFlag.x;")
          .replace("#include <emissivemap_fragment>", GLOW)
          .replace("#include <lights_fragment_end>", LIGHT)
          .replace("uFinish.x * edge", "uFinish.x * (1. - .8 * isPlume) * edge");
      },
    },
  });
  return m;
}

/** Who hangs on whom. A bone that is not named here hangs on the body. The rail follows by itself. */
const PARENT: Record<string, string> = { hair1: "hair0", star: "trunk", tail0: "trunk", tail1: "tail0", tail2: "tail1", earL1: "earL0", earR1: "earR0", armL1: "armL0", armR1: "armR0" };
for (const n of ["horn", "hair0", "hair2", "cheekL", "cheekR", "mU", "mD", "mcL", "mcR", "earL0", "earR0", "eyeL", "eyeR", "lidUL", "lidUR", "lidDL", "lidDR"]) PARENT[n] = "head";
for (const e of ["L", "R"]) for (let k = 0; k < 13; k++) PARENT[`f${e}${k}b`] = `f${e}${k}a`;
/** Parts that were made around their own joint: here is the place where they belong. */
const TAIL: readonly number[] = [0, -1.35, -0.62], OWN = /^(earL1|earR1|tail\d|arm..|f[LR]\d+.|puff.|rail)$/;

export type Joint = Bone & { rest: Vector3 };
export type UnicornParts = { mesh: SkinnedMesh; joints: Map<string, Joint>; dispose(): void };

export function buildUnicorn(f: Files): UnicornParts {
  const material = makeMaterial(f), joints = new Map<string, Joint>(), list: Bone[] = [], inverses: Matrix4[] = [], mesh = new SkinnedMesh(f.geometry, material), at = new Map(f.head.bones.map(([n, p]) => [n, p]));
  for (const [name, p] of f.head.bones) {
    const j = new Bone() as Joint, up = PARENT[name], q = up ? at.get(up)! : [0, 0, 0]; j.name = name;
    j.rest = new Vector3(p[0], p[1], p[2]); if (name === "tail0") j.rest.set(TAIL[0] - q[0], TAIL[1] - q[1], TAIL[2] - q[2]); else if (up && !(OWN.test(name) && !OWN.test(up))) j.rest.sub(new Vector3(q[0], q[1], q[2]));
    j.position.copy(j.rest); joints.set(name, j); list.push(j); inverses.push(new Matrix4().makeTranslation(-p[0], -p[1], -p[2]));
  }
  // An ear lies around its own joint in the file, and its joint stands on the head.
  for (const j of joints.values()) (j.name === "body" || j.name === "rail" ? mesh : joints.get(PARENT[j.name] ?? "body")!).add(j);
  for (const e of ["L", "R"]) { const i = list.indexOf(joints.get(`ear${e}0`)!); inverses[i].identity(); joints.get(`ear${e}1`)!.rest.copy(new Vector3(...(at.get(`ear${e}1`) as [number, number, number]))); joints.get(`ear${e}1`)!.position.copy(joints.get(`ear${e}1`)!.rest); }
  for (const n of ["horn", "star", "eyeL", "eyeR", "lidUL", "lidUR", "lidDL", "lidDR", "legAL", "legAR", "legBL", "legBR"]) inverses[list.indexOf(joints.get(n)!)].identity();
  mesh.bind(new Skeleton(list, inverses), new Matrix4()); mesh.frustumCulled = false; mesh.name = "unicorn";
  return { mesh, joints, dispose() { material.dispose(); mesh.skeleton.dispose(); } };
}
