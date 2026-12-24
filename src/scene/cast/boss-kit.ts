/**
 * What the bosses of the later planets share: loading, a material with an own soft light, late and springy numbers,
 * and the small curves that the poses are made of. The hose and the teeth use it.
 */
import { Bone, Color, DoubleSide, Matrix4, MeshStandardMaterial, Skeleton, SkinnedMesh, SRGBColorSpace, Vector3, type BufferGeometry, type Texture } from "three";
import type { BossState, Tier, V3 } from "../../contract.ts";
import { finish } from "../shade.ts";
import { bytes, picture, read, type Head } from "./egg-model.ts";

export type BossActor = { root: import("three").Object3D; pose(state: BossState, dt: number, rocket?: V3): void; setCalm(on: boolean): void; dispose(): void };
export type Files = { geometry: BufferGeometry; head: Head; color: Texture; relief: Texture; tier: Tier };

/** Loading of `name.bin` and its two pictures. A second call costs nothing. `from` is another folder than the public one, for the viewer. `light`: on mid its relief has half the size, because the planet needs the memory. */
export function bossFiles(name: string, light = false) {
  let loading: Promise<Files> | null = null, files: Files | null = null;
  const get = async (tier: Tier, from?: string): Promise<Files> => {
    const s = tier === "low" ? "-s" : "", [data, color, relief] = await Promise.all([bytes(`${name}${s}.bin`, from), picture(`${name}-color${s}.webp`, tier, from), picture(`${name}-relief${light && tier === "mid" ? "-s" : s}.webp`, tier, from)]);
    color.colorSpace = SRGBColorSpace; return { ...read(data), color, relief, tier };
  };
  const free = (): void => { files?.geometry.dispose(); files?.color.dispose(); files?.relief.dispose(); files = loading = null; };
  return { free, now: () => files, async load(tier: Tier, from?: string): Promise<void> { if (files && files.tier !== tier) free(); loading ??= get(tier, from); try { files = await loading; } catch (e) { loading = null; throw e; } } };
}

/** Uniforms that every boss needs: a soft light on its front, because the boss mood lights from behind, and how much of the coloured light stays. */
export const bossLook = () => ({ uFaceWay: { value: new Vector3(-0.38, 0.52, 0.76).normalize() }, uFace: { value: new Color("#fff4e2").multiplyScalar(1.6) }, uKeep: { value: 0.3 } });

const LIGHT = /* glsl */ `#include <lights_fragment_end>
{ vec3 plain = max(diffuseColor.rgb, vec3(.02)), light = (reflectedLight.directDiffuse + reflectedLight.indirectDiffuse) / plain;
  light = mix(dot(light, vec3(.30, .55, .15)) * vec3(1.01, 1., .98), light, uKeep); reflectedLight.directDiffuse = light * plain; reflectedLight.indirectDiffuse = vec3(0.);
  vec3 way = normalize((viewMatrix * vec4(uFaceWay, 0.)).xyz), half_ = normalize(way + geometryViewDir); float k = max((dot(geometryNormal, way) + .25) / 1.25, 0.);
  reflectedLight.directDiffuse += uFace * (k * k * .318) * diffuseColor.rgb * (1. - .5 * metalnessFactor);
  float shine = 1. - roughnessFactor, tight = 6. + 220. * shine * shine * shine;
  reflectedLight.directSpecular += uFace * pow(max(dot(geometryNormal, half_), 0.), tight) * k * shine * shine * mix(vec3(.22), diffuseColor.rgb, metalnessFactor);
  #ifndef USE_ENVMAP
    vec3 mirror = transformNormalByInverseViewMatrix(reflect(-geometryViewDir, geometryNormal), viewMatrix); float edge = pow(1. - max(dot(geometryNormal, geometryViewDir), 0.), 4.);
    reflectedLight.indirectSpecular += skyLight(mirror, vec3(0., 1., 0.), vParty) * mix(vec3(.04 + .5 * edge), diffuseColor.rgb, metalnessFactor) * shine;
  #endif
}`;

/** `head` declares uniforms, `color` may change `diffuseColor` (the texture is in `tex`), `glow` may add to `totalEmissiveRadiance`, `rough` may change `roughnessFactor`. vFlag: metal, glow, a place, the kind. */
export function bossMaterial(name: string, f: Files, uniforms: object, glsl: { head?: string; color?: string; glow?: string; rough?: string; rim?: number }): MeshStandardMaterial {
  const m = new MeshStandardMaterial({ map: f.color, normalMap: f.relief, side: DoubleSide }); m.name = name;
  finish(m, { rim: glsl.rim ?? 0.45, env: f.tier !== "low", extra: { name, change(s) {
    Object.assign(s.uniforms, uniforms);
    s.vertexShader = s.vertexShader.replace("void main() {", "attribute vec4 aFlag; varying vec4 vFlag; varying vec3 vRest;\nvoid main() { vFlag = aFlag; vRest = position;");
    s.fragmentShader = s.fragmentShader.replace("void main() {", `varying vec4 vFlag; varying vec3 vRest; uniform vec3 uFace, uFaceWay; uniform float uKeep; ${glsl.head ?? ""}\nvoid main() {`)
      .replace("#include <map_fragment>", `vec4 tex = texture2D(map, vMapUv); diffuseColor.rgb *= tex.rgb; ${glsl.color ?? ""}`)
      .replace("#include <roughnessmap_fragment>", `float roughnessFactor = clamp(1. - tex.a, .05, 1.); ${glsl.rough ?? ""}`)
      .replace("#include <metalnessmap_fragment>", "float metalnessFactor = vFlag.x;")
      .replace("#include <emissivemap_fragment>", glsl.glow ?? "")
      .replace("#include <lights_fragment_end>", LIGHT);
  } } });
  return m;
}

/** All joints hang side by side. A part that was made around its own joint is simply put in its place. */
export function bossMesh(name: string, f: Files, material: MeshStandardMaterial) {
  const joints = new Map<string, Bone>(), rest = new Map<string, Vector3>(), list: Bone[] = [], inverses: Matrix4[] = [], mesh = new SkinnedMesh(f.geometry, material);
  for (const [n, p] of f.head.bones) { const b = new Bone(); b.name = n; b.position.set(p[0], p[1], p[2]); mesh.add(b); joints.set(n, b); rest.set(n, b.position.clone()); list.push(b); inverses.push(new Matrix4().makeTranslation(-p[0], -p[1], -p[2])); }
  mesh.bind(new Skeleton(list, inverses), new Matrix4()); mesh.frustumCulled = false; mesh.name = name;
  return { mesh, rest, inverses: mesh.skeleton.boneInverses, joint: (n: string): Bone => { const j = joints.get(n); if (!j) throw new Error(`${name} has no joint ${n}`); return j; }, index: (n: string) => list.indexOf(joints.get(n)!), dispose() { material.dispose(); mesh.skeleton.dispose(); } };
}

export const clamp = (x: number, a = 0, b = 1): number => (x < a ? a : x > b ? b : x);
export const smooth = (x: number): number => { const k = clamp(x); return k * k * (3 - 2 * k); };
export const hash = (n: number): number => { const s = Math.sin(n * 127.1) * 43758.5453; return s - Math.floor(s); };
/** 0 before a, 1 after b, soft at both ends. */
export const ramp = (t: number, a: number, b: number): number => smooth((t - a) / (b - a));
/** Like ramp, but fast at the start. */
export const snap = (t: number, a: number, b: number): number => { const k = 1 - clamp((t - a) / (b - a)); return 1 - k * k * k; };
/** Goes too far and comes back. */
export const over = (t: number, a: number, b: number, much = 1.7): number => { const k = clamp((t - a) / (b - a)) - 1; return 1 + (much + 1) * k * k * k + much * k * k; };
export const hump = (t: number, a: number, b: number): number => Math.sin(clamp((t - a) / (b - a)) * Math.PI);
/** Up, a while on top, and down. */
export const hold = (t: number, a: number, b: number, c: number, d: number): number => ramp(t, a, b) * (1 - ramp(t, c, d));
/** A bell that dies out. */
export const ring = (t: number, speed: number, die: number): number => (t < 0 ? 0 : Math.sin(t * speed) * Math.exp(-t * die));

/** Arrives late and without a bounce. `half` is the time for half of the way. */
export class Lag {
  x = 0; v = 0;
  to(goal: number, half: number, dt: number): number { const y = 1.386 / half, gap = this.x - goal, push = this.v + gap * y, e = Math.exp(-y * dt); this.x = goal + e * (gap + push * dt); this.v = e * (this.v - push * y * dt); return this.x; }
  set(x: number): void { this.x = x; this.v = 0; }
}
/** Goes past its goal and swings back. */
export class Spring {
  x = 0; v = 0;
  to(goal: number, stiff: number, brake: number, dt: number): number { const n = Math.max(1, Math.ceil(dt * 90)), h = dt / n; for (let i = 0; i < n; i++) { this.v += ((goal - this.x) * stiff - this.v * brake) * h; this.x += this.v * h; } return this.x; }
  set(x: number): void { this.x = x; this.v = 0; }
}

/** A pose is a list of named numbers. */
export function channels<N extends string>(start: Record<N, number>) {
  type Pose = Record<N, number>; const names = Object.keys(start) as N[];
  return {
    fresh: (): Pose => ({ ...start }), reset(p: Pose): void { for (let i = 0; i < names.length; i++) p[names[i]] = start[names[i]]; },
    copy(to: Pose, from: Pose): void { for (let i = 0; i < names.length; i++) to[names[i]] = from[names[i]]; },
    blend(out: Pose, a: Pose, b: Pose, k: number): void { for (let i = 0; i < names.length; i++) { const n = names[i]; out[n] = a[n] + (b[n] - a[n]) * k; } },
    /** Moves some numbers toward new ones. */
    go(p: Pose, to: Partial<Pose>, k = 1): void { for (const n in to) p[n] += ((to[n] as number) - p[n]) * k; },
  };
}
