/**
 * Loads the letters boss and gives it its material. art/letters.py writes the files.
 *
 * Everything that belongs to the creature is one mesh and one draw call: four letters, two eyes and a nose on stalks,
 * cables, two swords, the umbrella and the ice floe. All bones hang side by side, and letters.ts puts each one in its place.
 */
import { AdditiveBlending, Bone, BufferAttribute, BufferGeometry, Color, DoubleSide, Matrix4, Mesh, MeshStandardMaterial, ShaderMaterial, Skeleton, SkinnedMesh, SRGBColorSpace, Vector2, Vector3, Vector4, type Texture } from "three";
import type { Tier } from "../../contract.ts";
import { finish } from "../shade.ts";
import { bytes, picture, read, type Head } from "./egg-model.ts";

type Files = { geometry: BufferGeometry; head: Head; color: Texture; relief: Texture; tier: Tier };
let loading: Promise<Files> | null = null, files: Files | null = null;

/** Call while loading a place. A second call costs nothing. `from` is another folder than the public one, for the viewer. */
export async function loadLetters(tier: Tier, from?: string): Promise<void> {
  if (files && files.tier !== tier) freeLetters();
  loading ??= load(tier, from);
  try { files = await loading; } catch (e) { loading = null; throw e; }
}
export const lettersFiles = (): Files | null => files;
export function freeLetters(): void { files?.geometry.dispose(); files?.color.dispose(); files?.relief.dispose(); files = loading = null; }

async function load(tier: Tier, from?: string): Promise<Files> {
  const s = tier === "low" ? "-s" : "";
  const [data, color, relief] = await Promise.all([bytes(`letters${s}.bin`, from), picture(`letters-color${s}.webp`, tier, from), picture(`letters-relief${s}.webp`, tier, from)]);
  color.colorSpace = SRGBColorSpace; return { ...read(data), color, relief, tier };
}

/** What the pose tells the material. */
export const lettersLook = {
  /** The lamps: x a clock for the running light, y how strong, z 0 runs, 1 all blink together, w the colour from warm (0) to alarm (1). */
  uLamps: { value: new Vector4(0, 1, 0, 0) },
  /** The light that runs along a blade: x left sword, y right sword, from 0 (grip) to 1 (tip). Outside of that it is off. */
  uGlint: { value: new Vector2(-1, -1) },
  /** The stalk that can be cut now: its first and last bone, and how strongly it glows. */
  uCut: { value: new Vector3(-1, -1, 0) },
  /** Bones of the eyes that are wet: x the left one, y the right one. */
  uWet: { value: new Vector2() },
  /** A soft light on the faces of the letters, because the boss mood lights from behind. */
  uFaceWay: { value: new Vector3(-0.38, 0.52, 0.76).normalize() },
  uFace: { value: new Color("#fff4e2").multiplyScalar(1.75) },
  /** How much of the coloured light of a fight stays on the letters. Their own paint must stay readable. */
  uKeep: { value: 0.35 },
};

const VERTEX = /* glsl */ `attribute vec4 aFlag; varying vec4 vFlag; varying vec3 vRest; varying float vCut; uniform vec3 uCut;
void main() { vFlag = aFlag; vRest = position; vCut = step(uCut.x, skinIndex.x) * step(skinIndex.x, uCut.y);`;
const COLOR = /* glsl */ `vec4 tex = texture2D(map, vMapUv); diffuseColor.rgb *= tex.rgb;
float isBulb = step(.15, vFlag.w) * step(vFlag.w, .35), isNeon = step(.4, vFlag.w) * step(vFlag.w, .58), isBlade = step(.6, vFlag.w) * step(vFlag.w, .85), isIce = step(.9, vFlag.w);
diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(3.) + vec3(.09, .085, .08), isBlade); `;
// The blades are painted as dark iron, and would vanish in front of the night: so COLOR lifts them.
const LIGHT = /* glsl */ `#include <lights_fragment_end>
{ vec3 plain = max(diffuseColor.rgb, vec3(.02)), light = (reflectedLight.directDiffuse + reflectedLight.indirectDiffuse) / plain;
  light = mix(dot(light, vec3(.30, .55, .15)) * vec3(1.02, 1., .97), light, mix(uKeep * (1. - .7 * isBlade), .5, isIce)); reflectedLight.directDiffuse = light * plain; reflectedLight.indirectDiffuse = vec3(0.);
  vec3 way = normalize((viewMatrix * vec4(uFaceWay, 0.)).xyz), half_ = normalize(way + geometryViewDir); float k = max((dot(geometryNormal, way) + .25) / 1.25, 0.);
  reflectedLight.directDiffuse += uFace * (k * k * .318) * diffuseColor.rgb * (1. - .6 * metalnessFactor) * mix(1. + .9 * isBlade, .72, isIce);
  float shine = 1. - roughnessFactor, tight = 6. + 220. * shine * shine * shine;
  reflectedLight.directSpecular += uFace * pow(max(dot(geometryNormal, half_), 0.), tight) * k * shine * shine * mix(vec3(.22), diffuseColor.rgb, metalnessFactor);
  #ifndef USE_ENVMAP
    vec3 mirror = transformNormalByInverseViewMatrix(reflect(-geometryViewDir, geometryNormal), viewMatrix); float edge = pow(1. - max(dot(geometryNormal, geometryViewDir), 0.), 4.);
    reflectedLight.indirectSpecular += skyLight(mirror, vec3(0., 1., 0.), vParty) * mix(vec3(.04 + .5 * edge), diffuseColor.rgb, metalnessFactor) * shine;
  #endif
}`;
const GLOW = /* glsl */ `
{ vec3 warm = mix(vec3(1.5, .82, .30), vec3(1.9, .30, .10), uLamps.w);
  float run = fract(vFlag.z - uLamps.x * .55), chase = .28 + .95 * smoothstep(.62, .95, run), all = .35 + .9 * step(.5, fract(uLamps.x * 2.4));
  totalEmissiveRadiance += warm * tex.rgb * isBulb * uLamps.y * mix(chase, all, uLamps.z);
  float buzz = .82 + .18 * step(.12, fract(sin(floor(uLamps.x * 11.)) * 43758.5));
  totalEmissiveRadiance += mix(vec3(1.35, .50, .26), vec3(1.7, .16, .12), uLamps.w) * isNeon * uLamps.y * buzz * mix(1., all, uLamps.z);
  float at = vFlag.w > .7 ? uGlint.x : uGlint.y, glint = isBlade * exp(-pow((vFlag.z - at) * 9., 2.)) * step(0., at) * step(at, 1.15);
  totalEmissiveRadiance += vec3(1.1, 1.5, 2.1) * glint * 1.6;
  float beat = .55 + .45 * sin(uTime * 9.); totalEmissiveRadiance += vec3(1.9, 1.05, .16) * vCut * uCut.z * beat; diffuseColor.rgb = mix(diffuseColor.rgb, vec3(1., .72, .2), vCut * uCut.z * .7);
  totalEmissiveRadiance += vec3(.05, .20, .26) * isIce * (1. - smoothstep(-.9, .1, vRest.y)) * tex.g; }`;

function makeMaterial(f: Files): MeshStandardMaterial {
  const m = new MeshStandardMaterial({ map: f.color, normalMap: f.relief }); m.name = "letters";
  finish(m, {
    rim: 0.55, env: f.tier !== "low",
    extra: {
      name: "letters",
      change(s) {
        Object.assign(s.uniforms, lettersLook);
        s.vertexShader = s.vertexShader.replace("void main() {", VERTEX);
        s.fragmentShader = s.fragmentShader.replace("void main() {", "varying vec4 vFlag; varying vec3 vRest; varying float vCut; uniform vec4 uLamps; uniform vec2 uGlint; uniform vec3 uCut, uFace, uFaceWay; uniform float uKeep;\nvoid main() {")
          .replace("#include <map_fragment>", COLOR)
          .replace("#include <roughnessmap_fragment>", "float roughnessFactor = clamp(1. - tex.a, .05, 1.);")
          .replace("#include <metalnessmap_fragment>", "float metalnessFactor = vFlag.x * (1. - .55 * isBlade);")
          .replace("#include <emissivemap_fragment>", GLOW)
          .replace("#include <lights_fragment_end>", LIGHT);
      },
    },
  });
  return m;
}

export type LettersParts = { mesh: SkinnedMesh; bones: Map<string, Bone>; /** The place of a bone in the list of the skeleton. */ index(name: string): number; swoosh: Mesh<BufferGeometry, ShaderMaterial>; dispose(): void };

/** The bright path of a blade, 1 metre in radius. `uCurve` x is how far the blade is (0 to 1), y how visible. */
function makeSwoosh(): Mesh<BufferGeometry, ShaderMaterial> {
  const n = 28, at = new Float32Array((n + 1) * 2 * 3), uv = new Float32Array((n + 1) * 2 * 2), idx: number[] = [], g = new BufferGeometry();
  for (let i = 0; i <= n; i++) for (let k = 0; k < 2; k++) { const j = i * 2 + k, a = i / n, r = k ? 1 : 0.42; at[j * 3] = Math.sin(a * 2.5) * r; at[j * 3 + 1] = Math.cos(a * 2.5) * r; uv[j * 2] = a; uv[j * 2 + 1] = k; if (i < n && k === 0) idx.push(j, j + 2, j + 1, j + 1, j + 2, j + 3); }
  g.setAttribute("position", new BufferAttribute(at, 3)); g.setAttribute("uv", new BufferAttribute(uv, 2)); g.setIndex(idx);
  const m = new ShaderMaterial({
    uniforms: { uCurve: { value: new Vector2() } }, transparent: true, depthWrite: false, side: DoubleSide, blending: AdditiveBlending,
    vertexShader: "varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }",
    fragmentShader: `uniform vec2 uCurve; varying vec2 vUv;
      void main() { float behind = uCurve.x - vUv.x, tail = step(0., behind) * exp(-behind * 3.2), edge = smoothstep(0., .75, vUv.y) * smoothstep(1., .93, vUv.y);
        gl_FragColor = vec4(mix(vec3(.25, .65, 1.), vec3(1.), pow(vUv.y, 5.)) * tail * edge * uCurve.y, 1.);
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new Mesh(g, m); mesh.frustumCulled = false; mesh.renderOrder = 5; mesh.visible = false; return mesh;
}

export function buildLetters(f: Files): LettersParts {
  const material = makeMaterial(f), bones = new Map<string, Bone>(), list: Bone[] = [], inverses: Matrix4[] = [], mesh = new SkinnedMesh(f.geometry, material);
  for (const [name, at] of f.head.bones) { const b = new Bone(); b.name = name; b.position.set(at[0], at[1], at[2]); mesh.add(b); bones.set(name, b); list.push(b); inverses.push(new Matrix4().makeTranslation(-at[0], -at[1], -at[2])); }
  mesh.bind(new Skeleton(list, inverses), new Matrix4()); mesh.frustumCulled = false; mesh.name = "letters";
  const swoosh = makeSwoosh();
  return { mesh, bones, index: (name) => list.indexOf(bones.get(name)!), swoosh, dispose() { material.dispose(); mesh.skeleton.dispose(); swoosh.geometry.dispose(); swoosh.material.dispose(); } };
}
