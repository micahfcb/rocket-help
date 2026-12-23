/**
 * Loads the egg boss and gives it its material. art/egg.py writes the files.
 *
 * It has an own file format because its shell is soft: a point follows up to four bones, and `aGap` says which way
 * a crack pushes it. One mesh holds the egg (skin, then the inside of the shell), a second one the chick.
 */
import { asset } from "../../asset.ts";
import {
  Bone, BufferAttribute, BufferGeometry, LinearFilter, LinearMipmapLinearFilter, MeshStandardMaterial, Skeleton, SkinnedMesh,
  SRGBColorSpace, Texture, Vector2, Vector3, Vector4, Color,
} from "three";
import type { Tier } from "../../contract.ts";
import { finish } from "../shade.ts";

export type Head = { verts: number; /** false: no place for cracks in this file. */ gap?: boolean; tris: [number, number, number]; /** Triangles of the face at the start of the skin and at the end of the inside. */ face: [number, number]; min: number[]; max: number[]; bones: [string, number[], string | null][] };
type Files = { geometry: BufferGeometry; head: Head; color: Texture; relief: Texture; tier: Tier };

const url = (file: string) => asset(`models/${file}`);
let loading: Promise<Files> | null = null, files: Files | null = null;

/** Call while loading a place. A second call costs nothing. */
export async function loadEgg(tier: Tier): Promise<void> {
  if (files && files.tier !== tier) freeEgg();
  loading ??= load(tier);
  try { files = await loading; } catch (e) { loading = null; throw e; } // a failed download can be tried again
}
export const eggFiles = (): Files | null => files;
export function freeEgg(): void {
  files?.geometry.dispose(); files?.color.dispose(); files?.relief.dispose(); files = loading = null;
}

async function load(tier: Tier): Promise<Files> {
  const s = tier === "low" ? "-s" : "";
  const [data, color, relief] = await Promise.all([bytes(`egg${s}.bin`), picture(`egg-color${s}.webp`, tier), picture(`egg-relief${s}.webp`, tier)]);
  color.colorSpace = SRGBColorSpace;
  return { ...read(data), color, relief, tier };
}
async function get(file: string, from?: string): Promise<Response> { const r = await fetch(from ? from + file : url(file)); if (!r.ok || !r.body) throw new Error(`${r.url} ${r.status}`); return r; }
/** `from` is another folder than the public one, for the viewer. */
export const bytes = async (file: string, from?: string) => new Response((await get(file, from)).body!.pipeThrough(new DecompressionStream("deflate"))).arrayBuffer();
export async function picture(file: string, tier: Tier, from?: string): Promise<Texture> {
  // The alpha is gloss, not transparency, so the colour must not be multiplied by it.
  const t = new Texture(await createImageBitmap(await (await get(file, from)).blob(), { premultiplyAlpha: "none", colorSpaceConversion: "none" }));
  t.flipY = false; t.magFilter = LinearFilter; t.minFilter = LinearMipmapLinearFilter; t.anisotropy = tier === "high" ? 8 : tier === "mid" ? 4 : 2; t.needsUpdate = true;
  return t;
}

export function read(data: ArrayBuffer): { geometry: BufferGeometry; head: Head } {
  const size = new DataView(data).getUint32(0, true), b = new Uint8Array(data), head = JSON.parse(new TextDecoder().decode(b.subarray(4, 4 + size))) as Head, n = head.verts;
  let at = 4 + size;
  /** Steps between numbers: all low bytes, then all high bytes. The sign sits in the lowest bit. */
  const wide = (count: number) => {
    const out = new Uint16Array(count);
    for (let i = 0, v = 0; i < count; i++) { const z = b[at + i] | (b[at + count + i] << 8); v = (v + ((z >>> 1) ^ -(z & 1))) & 65535; out[i] = v; }
    at += count * 2; return out;
  };
  const four = (count: number) => {
    const out = new Uint8Array(n * 4);
    for (let k = 0; k < count; k++) { for (let i = 0, v = 0; i < n; i++) { v = (v + b[at + i]) & 255; out[i * 4 + k] = v; } at += n; }
    return out;
  };
  const position = new Float32Array(n * 3), uv = new Float32Array(n * 2), g = new BufferGeometry();
  for (let k = 0; k < 3; k++) { const p = wide(n), s = (head.max[k] - head.min[k]) / 65535; for (let i = 0; i < n; i++) position[i * 3 + k] = head.min[k] + p[i] * s; }
  for (let k = 0; k < 2; k++) { const p = wide(n); for (let i = 0; i < n; i++) uv[i * 2 + k] = p[i] / 65535; }
  g.setAttribute("position", new BufferAttribute(position, 3)); g.setAttribute("uv", new BufferAttribute(uv, 2));
  g.setAttribute("normal", new BufferAttribute(new Int8Array(four(3).buffer), 4, true)); g.setAttribute("aFlag", new BufferAttribute(four(4), 4, true));
  if (head.gap !== false) g.setAttribute("aGap", new BufferAttribute(new Int8Array(four(4).buffer), 4, true));
  g.setAttribute("skinIndex", new BufferAttribute(four(4), 4)); g.setAttribute("skinWeight", new BufferAttribute(four(4), 4, true));
  g.setIndex(new BufferAttribute(wide((head.tris[0] + head.tris[1] + head.tris[2]) * 3), 1));
  return { geometry: g, head };
}

/** What the pose tells the material. */
export const eggLook = {
  /** How far the two cracks stand open, in metres. */
  uGap: { value: new Vector2() },
  /** x leans the top sideways, y forward, z turns the top, w swells the belly. */
  uBend: { value: new Vector4() },
  /** x cooked, y wet, z blushing, w angry eyes. */
  uMood: { value: new Vector4() },
  /** x heat in the horns from root (0) to tip (1), y light inside the shell. */
  uHeat: { value: new Vector2(0, 1) },
  /** A soft light on the face, so that the signs stay readable against the light from behind. Seen from the egg's own place. */
  uKeyWay: { value: new Vector3(-0.42, 0.5, 0.76).normalize() },
  uKey: { value: new Color("#fff6e6").multiplyScalar(1.7) },
  /** How much of the coloured light of a fight stays on the egg. With all of it, the cream shell looks like skin. */
  /** 1 when the shell falls apart: then each point follows only its own piece. */
  uApart: { value: 0 },
  /** Brightness of that soft light. The chick gets more. */
  uShow: { value: 1 },
  uTone: { value: 0.18 },
};

const VERTEX = /* glsl */ `attribute vec4 aFlag, aGap; varying vec4 vFlag; varying vec3 vRest; uniform vec2 uGap; uniform vec4 uBend; uniform float uApart;
vec4 ownWeight() { return mix(skinWeight, vec4(1., 0., 0., 0.), uApart * step(.9, aFlag.w)); }
#define skinWeight ownWeight()
void main() { vFlag = aFlag; vRest = position;`;
/** The whole egg is a little soft: it bends like a proud chest or a hanging head. */
const SOFT = /* glsl */ `#include <skinning_vertex>
{ float h = transformed.y / 3.1, a = uBend.z * h, c = cos(a), s = sin(a);
  transformed.xz *= 1. + uBend.w * exp(-(h + .35) * (h + .35) * 3.);
  transformed.xz = mat2(c, -s, s, c) * transformed.xz;
  vec2 lean = uBend.xy * h; transformed.y -= dot(transformed.xz, lean); transformed.xz += lean * h * 1.55; }`;
const COLOR = /* glsl */ `vec4 tex = texture2D(map, vMapUv); diffuseColor.rgb *= tex.rgb;
float isShell = step(.75, vFlag.w), isEye = step(.25, vFlag.w) * (1. - isShell);
{ // Cooked: toasted brown, darker below and in spots. The speckles stay.
  float spots = uMood.x > .001 ? shNoise(vRest * 1.7) * .6 + shNoise(vRest * 4.1) * .4 : .5;
  float cook = isShell * smoothstep(0., 1., uMood.x * 1.7 - spots * .7) * (1. - .6 * vFlag.y);
  diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * mix(vec3(.62, .27, .10), vec3(.30, .105, .04), clamp(spots * 1.5 - .35 - vRest.y * .05, 0., 1.)), cook);
  float cheek = exp(-dot((abs(vRest.xy) - vec2(1.12, .22)) * vec2(2.3, 2.6), (abs(vRest.xy) - vec2(1.12, .22)) * vec2(2.3, 2.6))) * step(0., vRest.z) * step(vRest.y, .6);
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.86, .34, .22), cheek * uMood.z * isShell * .62);
  diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(1.1, .72, .40), isEye * uMood.w * .8); }`;
const LIGHT = /* glsl */ `#include <lights_fragment_end>
{ // Only the brightness of the warm sky, and little of its colour. The rim light behind the egg keeps its orange.
  vec3 sum = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse, plain = max(diffuseColor.rgb, vec3(.02)), light = sum / plain; float tone = mix(mix(uTone, .8, uApart * step(vFlag.w, .9)), 1., vFlag.y); // the chick may be golden
  vec3 calm = mix(dot(light, vec3(.30, .55, .15)) * vec3(1.02, 1., .95), light, tone); reflectedLight.directDiffuse = calm * plain; reflectedLight.indirectDiffuse = vec3(0.);
  float shellOnly = step(.75, vFlag.w) * (1. - vFlag.y); reflectedLight.indirectSpecular *= mix(vec3(1.), vec3(.30, .38, .48), shellOnly);
}
{ vec3 way = normalize((viewMatrix * vec4(uKeyWay, 0.)).xyz); float k = max((dot(geometryNormal, way) + .30) / 1.30, 0.); vec3 half_ = normalize(way + geometryViewDir);
  reflectedLight.directDiffuse += uKey * uShow * (k * k * .318) * diffuseColor.rgb * (1. - .7 * metalnessFactor);
  float shine = 1. - roughnessFactor, tight = 6. + 220. * shine * shine * shine;
  reflectedLight.directSpecular += uKey * pow(max(dot(geometryNormal, half_), 0.), tight) * k * shine * shine * mix(vec3(.22), diffuseColor.rgb, metalnessFactor);
  #ifndef USE_ENVMAP
    // The weakest tablet has no reflection picture. The sky colour from the mirrored direction stands in for it.
    vec3 mirror = transformNormalByInverseViewMatrix(reflect(-geometryViewDir, geometryNormal), viewMatrix); float edge = pow(1. - max(dot(geometryNormal, geometryViewDir), 0.), 4.);
    reflectedLight.indirectSpecular += skyLight(mirror, vec3(0., 1., 0.), vParty) * mix(vec3(.04 + .5 * edge), diffuseColor.rgb, metalnessFactor) * shine;
  #endif
}`;
const GLOW = /* glsl */ `
{ float beat = .86 + .14 * sin(uTime * 5.3 + vRest.y * 2.) * sin(uTime * 3.1 + vRest.x * 1.7);
  totalEmissiveRadiance += diffuseColor.rgb * diffuseColor.rgb * (vFlag.y * uHeat.y * beat); diffuseColor.rgb *= 1. - .6 * vFlag.y;
  float hot = vFlag.z > .01 ? smoothstep(vFlag.z - .22, vFlag.z + .10, uHeat.x * 1.25 - .05) * min(uHeat.x * 3., 1.) : 0.;
  totalEmissiveRadiance += mix(vec3(1.5, .16, .02), vec3(3.2, 1.25, .30), vFlag.z * vFlag.z) * hot * (.45 + .9 * tex.g); }`;

function makeMaterial(f: Files): MeshStandardMaterial {
  const m = new MeshStandardMaterial({ map: f.color, normalMap: f.relief }); m.name = "egg";
  finish(m, {
    rim: 0.4, env: f.tier !== "low",
    extra: {
      name: "egg",
      change(s) {
        Object.assign(s.uniforms, eggLook);
        s.vertexShader = s.vertexShader.replace("void main() {", VERTEX)
          .replace("#include <begin_vertex>", "#include <begin_vertex>\n transformed += aGap.xyz * mix(uGap.x, uGap.y, step(.5, aGap.w));")
          .replace("#include <skinning_vertex>", SOFT);
        s.fragmentShader = s.fragmentShader.replace("void main() {", "varying vec4 vFlag; varying vec3 vRest; uniform vec4 uMood; uniform vec2 uHeat; uniform vec3 uKey, uKeyWay; uniform float uTone, uShow, uApart;\nvoid main() {")
          .replace("#include <map_fragment>", COLOR)
          .replace("#include <roughnessmap_fragment>", "float roughnessFactor = clamp(1. - tex.a, .05, 1.); roughnessFactor = mix(roughnessFactor, .16, uMood.y * isShell * .8);")
          .replace("#include <metalnessmap_fragment>", "float metalnessFactor = vFlag.x;")
          .replace("#include <emissivemap_fragment>", GLOW)
          .replace("#include <lights_fragment_end>", LIGHT);
      },
    },
  });
  return m;
}

export type Joint = Bone & { rest: Vector3 };
export type EggParts = { egg: SkinnedMesh; chick: SkinnedMesh; joints: Map<string, Joint>; /** Also draws the inside of the shell. */ open(on: boolean, faceless?: boolean): void; dispose(): void };

export function buildEgg(f: Files): EggParts {
  const material = makeMaterial(f), { tris } = f.head, joints = new Map<string, Joint>(), list: Bone[] = [];
  const part = (from: number, count: number) => { const g = new BufferGeometry(); for (const [k, a] of Object.entries(f.geometry.attributes)) g.setAttribute(k, a); g.setIndex(f.geometry.index); g.setDrawRange(from * 3, count * 3); return g; };
  const egg = new SkinnedMesh(part(0, tris[0]), material), chick = new SkinnedMesh(part(tris[0] + tris[1], tris[2]), material);
  for (const [name, at, parent] of f.head.bones) {
    const j = new Bone() as Joint, up = parent ? joints.get(parent)! : null, p = new Vector3(...at); j.name = name;
    j.userData.at = p; j.rest = up ? p.clone().sub(up.userData.at as Vector3) : p.clone(); j.position.copy(j.rest);
    (up ?? egg).add(j); joints.set(name, j); list.push(j);
  }
  egg.updateMatrixWorld(true);
  const skeleton = new Skeleton(list); egg.bind(skeleton); chick.bind(skeleton, egg.bindMatrix);
  egg.frustumCulled = chick.frustumCulled = false; // the pieces fly out of any box, and a boss is always in view
  egg.name = "egg"; chick.name = "chick";
  return { egg, chick, joints, open(on, faceless = false) { const from = faceless ? f.head.face[0] : 0, to = tris[0] + (on ? tris[1] - (faceless ? f.head.face[1] : 0) : 0); egg.geometry.setDrawRange(from * 3, (to - from) * 3); }, dispose() { material.dispose(); skeleton.dispose(); egg.geometry.dispose(); chick.geometry.dispose(); } };
}
