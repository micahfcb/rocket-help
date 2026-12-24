/**
 * Paints a planet's ground once, while loading, into two cube pictures:
 *   colour: rgb paint, a = sunlight that arrives (shadows of trees, houses, hills)
 *   relief: rg slope against the ball (see RELIEF), b = large patches for snow and scorch, a = sky light (contact shade)
 * The painting may be slow and rich. While playing, the ground costs two texture reads.
 */
import {
  AddEquation, Color, CubeCamera, CustomBlending, DoubleSide, DynamicDrawUsage, InstancedBufferAttribute, InstancedMesh, LinearFilter,
  LinearMipmapLinearFilter, Matrix4, Mesh, NoBlending, NoColorSpace, OneFactor, PlaneGeometry, Quaternion, Scene, ShaderMaterial,
  SRGBColorSpace, SrcAlphaFactor, Vector3, Vector4, WebGLCubeRenderTarget, ZeroFactor,
  type BufferGeometry, type WebGLRenderer,
} from "three";
import { GLOBE_R, type Dir, type PlaceDef } from "../../contract.ts";
import { look, SHADE } from "../shade.ts";
import { iceGround, iceUniforms } from "./ice-paint.ts";
import { greenGround } from "./green-paint.ts";
import { poolsOf } from "./green-land.ts";
import { HONEY_LAKES, honeyGround } from "./honey-paint.ts";
import { honeyLakes } from "./honey-ground.ts";
import { orangeGround } from "./orange-paint.ts";
import { redGround } from "./red-paint.ts";
import { seaGround } from "./sea-paint.ts";
import { autumnGround, autumnPaintUniforms } from "./autumn-paint.ts";
import { farmGround, farmPaintUniforms } from "./farm-paint.ts";
import { raceGround, racePaintUniforms } from "./race-paint.ts";
import { treeGround, treePaintUniforms } from "./tree-paint.ts";
import { styleOf } from "../styles.ts";
import { pathsOf, type Props, type Scatter } from "./layout.ts";
import { sunOver } from "./shape.ts";

/** The slope is stored along two directions of the ball. This turns it back into a normal. */
export const RELIEF = /* glsl */ `
mat3 ballFrame(vec3 u) { vec3 e = normalize(cross(vec3(.31, .85, .42), u)); return mat3(e, cross(u, e), u); }
vec3 reliefNormal(vec4 form, vec3 u) { vec2 s = form.rg * 2. - 1.; return ballFrame(u) * vec3(s, sqrt(max(1. - dot(s, s), .04))); }`;

export type Paint = {
  /** Meadow from deep to light, a second meadow hue, path, shore, rock. */
  deep: string; mid: string; light: string; warm: string; path: string; shore: string; rock: string;
};
export const PAINT: Partial<Record<PlaceDef["id"], Paint>> & { pink: Paint } = {
  ice: { deep: "#8fb4c4", mid: "#cfdde2", light: "#ffffff", warm: "#e8e4dc", path: "#b8c0c4", shore: "#e6eef0", rock: "#5e9fb4" },
  pink: { deep: "#6d4470", mid: "#c4749a", light: "#f5a2c0", warm: "#dd9aae", path: "#e2c3a4", shore: "#efdcbc", rock: "#86708c" },
};

const VERTEX = `attribute vec4 aInfo; varying vec3 vP, vN; varying vec4 vInfo;
  void main() { vP = position; vN = normal; vInfo = aInfo; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`;

const GROUND = /* glsl */ `
${SHADE}
${RELIEF}
varying vec3 vP, vN; varying vec4 vInfo;
uniform vec4 uLakes[3]; uniform vec3 uPathA[8], uPathB[8]; uniform vec4 uYards[8]; uniform vec4 uCave;
uniform vec3 uDeep, uMid, uLight, uWarm, uPath, uShore, uRock;
uniform float uRelief;
float fbm3(vec3 p) { return (shNoise(p) * .55 + shNoise(p * 2.1 + 3.) * .3 + shNoise(p * 4.3 + 9.) * .15); }
/** Fine noise, and the way the grass is combed. */
float strokes(vec3 p, vec3 u, out vec3 comb) {
  float a = fbm3(p * .1) * 5.; // long lines without curls
  vec3 e = normalize(cross(vec3(.3, .9, .2), u)), f = cross(u, e);
  comb = e * cos(a) + f * sin(a);
  return shNoise(p * 6.) * .6 + shNoise(p * 13.) * .4;
}
/** Clumps of grass that lie over each other like scales. x: height over the ground, y: a tone for each clump. */
vec2 clumps(vec3 p, vec3 comb, vec3 side, float size) {
  vec3 q = p / size, i = floor(q), f = fract(q); float best = 0., tone = 0.;
  for (int z = -1; z <= 1; z++) for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
    vec3 o = vec3(x, y, z), c = i + o; float a = shHash(c), b = shHash(c + 31.7), g = shHash(c + 77.1);
    vec3 v = f - o - vec3(a, b, g) * .8 - .1; float along = dot(v, comb) * cos(g - .5) + dot(v, side) * sin(g - .5), across = dot(v, side) * cos(g - .5) - dot(v, comb) * sin(g - .5);
    // A bunch of blades: they start close together and spread toward the tip. Each blade ends at its own length.
    float fan = across / (.34 + .42 * clamp(along + .55, 0., 1.3)), blade = fan * 4.2 + a * 9. + (shNoise(p * 5.) - .5) * 1.5, id = floor(blade), ridge = 1. - abs(fract(blade) * 2. - 1.);
    // No two blades have the same width and height, or the meadow looks like a fingerprint.
    ridge = smoothstep(0., .4 + .9 * shHash(c + id * 7.7), ridge) * (.35 + .65 * shHash(c + id * 5.3));
    float tip = .35 + .55 * shHash(c + id * 3.1), depth = abs(dot(v, cross(comb, side)));
    float h = smoothstep(1.05, .8, abs(fan)) * smoothstep(-.62, -.45, along) * smoothstep(tip, tip - .22, along) * (.35 + .65 * ridge) * (.5 + .5 * clamp(along + .6, 0., 1.)) * (.6 + .4 * a) * smoothstep(1., .5, depth);
    if (h > best) { best = h; tone = b; }
  }
  return vec2(best, tone);
}
/** Broken stone: tilted slabs with worn edges. x: height, y: a tone for each slab, z: near an edge. */
vec3 slabs(vec3 p) {
  p += (vec3(shNoise(p * 1.3), shNoise(p * 1.3 + 9.), shNoise(p * 1.3 + 21.)) - .5) * .7;
  vec3 i = floor(p), f = fract(p), tilt = vec3(0.); float a = 9., b = 9., tone = 0., slope = 0.;
  for (int z = -1; z <= 1; z++) for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
    vec3 o = vec3(x, y, z), c = i + o, r = vec3(shHash(c), shHash(c + 31.7), shHash(c + 77.1)), v = o + r - f; float d = dot(v, v);
    if (d < a) { b = a; a = d; tone = r.x; slope = dot(v, normalize(r - .5)); } else if (d < b) b = d;
  }
  float edge = sqrt(b) - sqrt(a);
  return vec3(tone * .5 + slope * .55 + smoothstep(0., .22, edge) * .22, tone, 1. - smoothstep(0., .16, edge));
}
float lakeAt(vec3 u) { float d = 9.; for (int i = 0; i < 3; i++) if (uLakes[i].w > 0.) d = min(d, acos(clamp(dot(u, uLakes[i].xyz), -1., 1.)) / uLakes[i].w); return d; }
float pathAt(vec3 u) {
  float best = 99.;
  vec3 w = u + (vec3(shNoise(u * 16. + 4.), shNoise(u * 16. + 14.), shNoise(u * 16. + 24.)) - .5) * .055;
  for (int i = 0; i < 8; i++) {
    vec3 ab = uPathB[i] - uPathA[i]; float l = dot(ab, ab); if (l < 1e-6) continue;
    float t = clamp(dot(w - uPathA[i], ab) / l, 0., 1.);
    best = min(best, distance(w, normalize(uPathA[i] + ab * t)) * ${GLOBE_R}.);
  }
  // Trodden yards in front of the houses.
  for (int i = 0; i < 8; i++) if (uYards[i].w > 0.) best = min(best, distance(w, uYards[i].xyz) * ${GLOBE_R}. - uYards[i].w);
  return best;
}
struct Land { float path, shore, rock, stroke, clump, field, worn, mown, calm; vec2 tuft; vec3 comb; };
Land landAt(vec3 p) {
  Land l; vec3 u = normalize(p);
  l.path = 1. - smoothstep(.32, .62, pathAt(u) + (shNoise(p * 5.) - .5) * .34);
  l.shore = (1. - smoothstep(-.02, .30, vInfo.z + (fbm3(p * 1.6) - .5) * .35)) * (1. - smoothstep(1.1, 1.22, lakeAt(u)));
  float steep = 1. - dot(normalize(vN), u);
  l.rock = smoothstep(.10, .2, steep + (fbm3(p * 1.3 + 40.) - .5) * .16) * (1. - l.shore);
  float cave = distance(u, uCave.xyz) * ${GLOBE_R}.;
  l.rock = max(l.rock, 1. - smoothstep(1.6, 3.4, cave + (fbm3(p * 1.2) - .5) * 2.));
  l.stroke = strokes(p, u, l.comb);
  vec3 side = cross(u, l.comb); l.tuft = clumps(p, l.comb, side, .52); vec2 fine = clumps(p + 9.3, l.comb, side, .33); if (fine.x * .8 > l.tuft.x) l.tuft = vec2(fine.x * .8, fine.y);
  l.clump = shNoise(p * 1.9 + 3.) * .6 + shNoise(p * 3.7) * .4;
  l.field = fbm3(p * .33 + 60.); 
  // Three scales: wide mown lanes and quiet lawns, clumps in groups between them, and worn earth where feet go.
  float way = pathAt(u), wild = smoothstep(.47, .62, fbm3(p * .42 + 44.) + .12 * smoothstep(1.4, 3.2, way) - .06);
  l.calm = 1. - wild; l.tuft.x *= wild * mix(.55, 1., shNoise(p * 1.1 + 5.));
  float lane = dot(p, normalize(vec3(.62, -.18, .5))) * 2.1 + (fbm3(p * .5 + 12.) - .5) * 2.2; l.mown = smoothstep(-.35, .35, sin(lane)) * l.calm;
  l.worn = smoothstep(.52, .70, fbm3(p * 1.15 + 71.) * .62 + shNoise(p * 4.2) * .16 + .30 * smoothstep(1.5, .3, way)) * (1. - l.shore);
  return l;
}
/** Height of the small forms in metres. */
float relief(vec3 p) {
  Land l = landAt(p);
  float grass = l.clump * .09 + l.tuft.x * .05 + (shNoise(p * 11.) * .010 + shNoise(p * 19.) * .006) * l.calm; grass = mix(grass, l.clump * .05 + shNoise(p * 8.) * .02 - .035, l.worn);
  float rock = l.rock > .01 ? slabs(p * .85).x * .46 + slabs(p * 2.1 + 7.).x * .15 + shNoise(p * 7.) * .03 : 0.;
  float sand = shNoise(p * 9.) * .02 + smoothstep(.62, .8, shNoise(p * 6.5 + 8.)) * .05;
  float h = mix(grass, rock, l.rock);
  h = mix(h, sand - .05, l.shore);
  return mix(h, sand - .07 + shNoise(p * 2.) * .03, l.path * (1. - l.rock * .7));
}
void main() {
  vec3 u = normalize(vP);
#ifdef RELIEF
  float e = .035; vec3 n = normalize(vN);
  vec3 t = normalize(cross(vec3(.31, .85, .42), n)), b = cross(n, t);
  float h0 = relief(vP), h1 = relief(vP + t * e), h2 = relief(vP + b * e);
  n = normalize(n - (t * (h1 - h0) + b * (h2 - h0)) / e * uRelief);
  // Small hollows keep less sky light.
  float around = (relief(vP + t * .22) + relief(vP - t * .22) + relief(vP + b * .22) + relief(vP - b * .22)) * .25;
  float sky = clamp(1. - (around - h0) * 4.5, .45, 1.) * mix(.6, 1., vInfo.y);
  float patches = smoothstep(.28, .72, fbm3(vP * .55 + 90.) * .75 + shNoise(vP * 3.1 + 30.) * .25);
  gl_FragColor = vec4((n * ballFrame(u)).xy * .5 + .5, patches, sky);
#else
  Land l = landAt(vP);
  float big = smoothstep(.3, .72, l.field), fine = l.stroke;
  float high = l.tuft.x, tone = l.tuft.y;
  vec3 c = mix(uDeep, uMid, smoothstep(.12, .6, high * .62 + l.clump * .3 + fine * .15 + (big - .5) * .3));
  c = mix(c, uLight, smoothstep(.5, 1.05, high * .55 + tone * .22 + fine * .2 + big * .32));
  c = mix(c, uWarm * (.6 + .55 * high + .15 * fine), smoothstep(.55, .75, fbm3(vP * .27 + 21.)) * .55);
  // Quiet lawn: one soft tone, a little lighter in every second lane.
  vec3 lawn = mix(uMid * .86, uMid * 1.12, l.mown) * (.9 + .2 * shNoise(vP * 9.)) * (.86 + .28 * big); c = mix(c, lawn, l.calm * .85);
  c = mix(c, mix(uPath, uMid, .45) * (.52 + .32 * shNoise(vP * 8.) + .16 * shNoise(vP * 17.)), l.worn * .72);
  // Hill tops are paler, hollows deeper.
  c *= .86 + .3 * smoothstep(-.4, 3.5, vInfo.w);
  // Tiny blossoms far away are only light dots.
  float dots = smoothstep(.86, .93, shNoise(vP * 11.)) * smoothstep(.5, .7, fbm3(vP * .8 + 77.));
  c = mix(c, vec3(.95, .82, .72), dots * .75);
  float grit = shNoise(vP * 16.) * .6 + shNoise(vP * 7.) * .4, stone = smoothstep(.62, .8, shNoise(vP * 6.5 + 8.));
  vec3 s1 = slabs(vP * .85), s2 = slabs(vP * 2.1 + 7.);
  vec3 rock = uRock * (.62 + .5 * s1.y + .22 * s2.y) * (1. - .45 * s1.z) * (1. - .22 * s2.z) * (.8 + .4 * fbm3(vP * 1.5));
  rock = mix(rock, uMid * .62, smoothstep(.5, .75, fbm3(vP * 2.2 + 12.)) * smoothstep(.75, .95, dot(vN, u)) * .8);
  c = mix(c, rock, l.rock);
  vec3 sand = uShore * (.72 + .3 * grit) * mix(1., .8, stone);
  // Wet at the water line, green-dark below it.
  sand *= mix(.42, 1., smoothstep(.0, .2, vInfo.z + (shNoise(vP * 3.) - .5) * .08));
  c = mix(c, sand, l.shore);
  vec3 trod = uPath * (.62 + .42 * grit) * (.86 + .28 * shNoise(vP * 2.)) * mix(1., 1.22, stone);
  c = mix(c, trod, l.path * (1. - l.rock * .7));
  // A darker edge where grass meets path and shore gives the border some thickness.
  float edge = l.path * (1. - l.path) * 4. + l.shore * (1. - l.shore) * 2.;
  c *= 1. - .3 * edge;
  gl_FragColor = vec4(c, vInfo.x);
#endif
}`;

/** Soft shapes on the ground. They only change alpha, which holds the light. */
const DECAL_VERTEX = `attribute vec4 aShape; varying vec2 vQ; varying vec4 vShape;
  void main() { vQ = uv * 2. - 1.; vShape = aShape; gl_Position = projectionMatrix * viewMatrix * instanceMatrix * vec4(position, 1.); }`;
/** x kind: 0 round tree, 1 pointed tree, 2 house, 3 bush or stone, 4 tall thin tree. vQ.y runs away from the sun, -1 at the root. */
const SHADOW = `varying vec2 vQ; varying vec4 vShape;
  void main() {
    float far = vQ.y * .5 + .5, x = abs(vQ.x), blur = mix(.05, .34, far), k;
    float stem = 1. - smoothstep(.07 - .02, .07 + .06, x); stem *= step(.02, far) * (1. - smoothstep(.5, .6, far));
    if (vShape.x < .5) { vec2 q = vec2(vQ.x / .78, (far - .62) / .34); k = max(1. - smoothstep(1. - blur * 2., 1. + blur, length(q)), stem); }
    else if (vShape.x < 1.5) { float w = .74 * (1. - (far - .12) / .84); k = (1. - smoothstep(w - blur, w + blur * .6, x)) * smoothstep(.08, .16, far) * (1. - smoothstep(.8, 1., far)); k = max(k, stem * step(far, .3)); }
    else if (vShape.x > 3.5) { float trunk = (1. - smoothstep(.045, .10 + .10 * far, x)) * smoothstep(.0, .02, far) * (1. - smoothstep(.55, .65, far)), lump = .60 + .30 * abs(sin(far * 17. + vShape.x * 9.)), crown = (1. - smoothstep(lump - .10 - .25 * far, lump + .10, x)) * smoothstep(.40, .46, far) * (1. - smoothstep(.86, 1., far)); k = max(trunk, crown); }
    else if (vShape.x < 2.5) { float top = .60 + .30 * (1. - x / .7); k = (1. - smoothstep(.68 - blur * .5, .68 + blur * .6, x)) * (1. - smoothstep(top - blur * .4, top + blur * .3, far)); }
    else { k = 1. - smoothstep(.55, 1., length(vec2(vQ.x, vQ.y))); }
    gl_FragColor = vec4(0., 0., 0., 1. - k * vShape.y);
  }`;
const CONTACT = `varying vec2 vQ; varying vec4 vShape;
  void main() { float d = vShape.x > 1.5 && vShape.x < 2.5 ? length(max(abs(vQ) - .42, 0.)) / .58 : length(vQ);
    float k = 1. - smoothstep(0., 1., d); gl_FragColor = vec4(0., 0., 0., 1. - (vShape.x > 1.5 && vShape.x < 2.5 ? max(k * k, smoothstep(.62, .95, k)) : k * k) * vShape.y); }`;

/** Warm light on the street, painted into the alpha of a town. kind 0: a round pool under a lamp, 1: light out of two windows. */
export type Glow = { dir: Dir; toward: Dir; kind: number; wide: number; long: number; power: number; seed: number };
const GLOW = `varying vec2 vQ; varying vec4 vShape;
  void main() {
    float k;
    if (vShape.x < .5) { float d = length(vQ); k = exp(-d * d * 6.) * .50 + exp(-d * d * 60.) * .52; k *= 1. - smoothstep(.75, 1., d); }
    else {
      float far = vQ.y * .5 + .5, w = mix(.62, 1., far), x = vQ.x / w, soft = mix(.04, .20, far), fade = (1. - smoothstep(.25, 1., far));
      float pane = 0.; for (int i = -1; i <= 1; i += 2) { float c = float(i) * .40; pane = max(pane, smoothstep(.25 + soft, .25 - soft, abs(x - c)) * (.72 + .28 * smoothstep(.0, .03 + soft * .5, abs(x - c)))); }
      pane *= mix(1., smoothstep(.0, .05 + soft * .5, abs(fract(far * 2.2 + .1) - .5)), .55);
      k = pane * fade * .85 + .13 * exp(-dot(vQ * vec2(1.3, 1.1), vQ * vec2(1.3, 1.1)) * 2.2) * smoothstep(1., .6, max(abs(vQ.x), abs(vQ.y)));
    }
    gl_FragColor = vec4(0., 0., 0., k * vShape.y);
  }`;

export type Caster = { dir: Dir; kind: number; wide: number; high: number; dark: number; turn: number };

function castersOf(place: PlaceDef, small: Scatter, props: Props | null, pointed: (i: number) => boolean): Caster[] {
  return [
    ...(props?.wells ?? []).map((p) => ({ dir: p.dir, kind: 2, wide: 0.7, high: 1.4, dark: 0.95, turn: 0 })),
    ...[...(props?.lamps ?? []), ...(props?.fences ?? [])].map((p) => ({ dir: p.dir, kind: 3, wide: 0.42, high: 0.7, dark: 0.7, turn: 0 })),
    ...(place.wind || place.holes || place.track || place.mirrors ? [] : place.trees).map((t, i) => ({ dir: t.dir, kind: pointed(i) ? 1 : 0, wide: 1.15 * t.scale, high: 3.1 * t.scale, dark: 0.92, turn: 0 })),
    ...place.houses.map((h) => ({ dir: h.dir, kind: 2, wide: 1.55, high: 2.6, dark: 1, turn: h.turn })),
    ...small.bushes.map((b) => ({ dir: b.dir, kind: 3, wide: 0.62 * b.scale, high: 0.75 * b.scale, dark: 0.8, turn: 0 })),
    ...small.rocks.map((b) => ({ dir: b.dir, kind: 3, wide: 0.6 * b.scale, high: 0.6 * b.scale, dark: 0.85, turn: 0 })),
  ];
}

export type Painted = { colour: WebGLCubeRenderTarget; relief: WebGLCubeRenderTarget; dispose(): void };

export function paintGlobe(renderer: WebGLRenderer, place: PlaceDef, faces: BufferGeometry[], small: Scatter, props: Props | null, pointed: (i: number) => boolean, axis: Dir, rise: number, size: number, more: Caster[] = [], glows: Glow[] | null = null): Painted {
  const options = { depthBuffer: true, generateMipmaps: true, minFilter: LinearMipmapLinearFilter, magFilter: LinearFilter, anisotropy: 2 } as const;
  const colour = new WebGLCubeRenderTarget(size, { ...options, colorSpace: SRGBColorSpace });
  // The sleeping animal and the giant present need their own pictures, so on the middle step their ground has a smaller relief.
  const relief = new WebGLCubeRenderTarget((place.sleeper || styleOf(place).wet || glows || place.honey || place.wind || place.holes || place.track || place.mirrors) && size === 768 ? 576 : size, { ...options, colorSpace: NoColorSpace });

  const paint = PAINT[place.id] ?? PAINT.pink, paths = pathsOf(place);
  const v3 = (d: Dir | undefined) => new Vector3(...(d ?? [0, 0, 0]));
  const uniforms = {
    ...look,
    uLakes: { value: Array.from({ length: 3 }, (_, i) => place.lakes[i] ? new Vector4(...place.lakes[i].dir, place.lakes[i].angle) : new Vector4(0, 0, 0, 0)) },
    uPathA: { value: Array.from({ length: glows ? 12 : 8 }, (_, i) => v3(paths[i]?.[0])) }, uPathB: { value: Array.from({ length: glows ? 12 : 8 }, (_, i) => v3(paths[i]?.[1])) },
    uYards: { value: Array.from({ length: 8 }, (_, i) => place.houses[i] ? new Vector4(...place.houses[i].dir, 1.15) : new Vector4(0, 0, 0, 0)) },
    uCave: { value: new Vector4(...place.opening.dir, 1) }, uRelief: { value: 1 },
    uDeep: { value: new Color(paint.deep) }, uMid: { value: new Color(paint.mid) }, uLight: { value: new Color(paint.light) }, uWarm: { value: new Color(paint.warm) },
    uPath: { value: new Color(paint.path) }, uShore: { value: new Color(paint.shore) }, uRock: { value: new Color(paint.rock) },
  };
  const frozen = place.lakes.some((l) => l.frozen); if (frozen) Object.assign(uniforms, iceUniforms(place));
  const wet = !!styleOf(place).wet; if (wet) Object.assign(uniforms, { uPools: { value: poolsOf(place) } });
  const waxen = !!styleOf(place).honey, balls = (list: { dir: Dir; angle: number }[]) => ({ value: Array.from({ length: HONEY_LAKES }, (_, i) => (list[i] ? new Vector4(...list[i].dir, list[i].angle) : new Vector4(0, 0, 0, 0))) }); if (waxen) Object.assign(uniforms, { uHoney: balls(honeyLakes(place)), uDrops: balls(place.lakes) });
  if (place.wind) Object.assign(uniforms, autumnPaintUniforms(place)); if (place.holes) Object.assign(uniforms, farmPaintUniforms(place)); if (place.track) Object.assign(uniforms, racePaintUniforms(place)); if (place.mirrors) Object.assign(uniforms, treePaintUniforms(place));
  if (glows) Object.assign(uniforms, { uChalk: { value: Array.from({ length: 3 }, (_, i) => { const c = place.chalk?.[i]; return c ? new Vector4(...c.dir, c.size) : new Vector4(0, 0, 0, 0); }) } });
  const ground = (defines: Record<string, number>) => new ShaderMaterial({ uniforms, defines, vertexShader: VERTEX, fragmentShader: frozen ? iceGround(RELIEF) : place.sleeper ? redGround(RELIEF) : wet ? greenGround(RELIEF) : waxen ? honeyGround(RELIEF) : glows ? orangeGround(RELIEF) : place.sea ? seaGround(RELIEF) : place.wind ? autumnGround(RELIEF) : place.holes ? farmGround(RELIEF) : place.track ? raceGround(RELIEF) : place.mirrors ? treeGround(RELIEF) : GROUND, side: DoubleSide, blending: NoBlending, toneMapped: false });
  const land = { colour: ground({}), relief: ground({ RELIEF: 1 }) };
  const scene = new Scene(), meshes = faces.map((f) => { const m = new Mesh(f, land.colour); m.frustumCulled = false; scene.add(m); return m; });

  // Shadows and contact shade: one flat shape per thing, laid on the ground.
  const casters = [...castersOf(place, small, props, pointed), ...more];
  const flat = new PlaneGeometry(1, 1);
  const decal = (fragment: string) => new ShaderMaterial({
    vertexShader: DECAL_VERTEX, fragmentShader: fragment, side: DoubleSide, depthTest: false, depthWrite: false, transparent: true, toneMapped: false,
    blending: CustomBlending, blendEquation: AddEquation, blendSrc: ZeroFactor, blendDst: OneFactor, blendSrcAlpha: ZeroFactor, blendDstAlpha: SrcAlphaFactor,
  });
  const layer = (fragment: string, lay: (c: Caster, m: Matrix4) => void) => {
    const mesh = new InstancedMesh(flat.clone(), decal(fragment), casters.length), m = new Matrix4(), shape = new Float32Array(casters.length * 4);
    mesh.instanceMatrix.setUsage(DynamicDrawUsage); mesh.frustumCulled = false; mesh.renderOrder = 1;
    casters.forEach((c, i) => { lay(c, m); mesh.setMatrixAt(i, m); shape.set([c.kind, c.dark, 0, 0], i * 4); });
    mesh.geometry.setAttribute("aShape", new InstancedBufferAttribute(shape, 4)); scene.add(mesh); return mesh;
  };
  const up = new Vector3(), along = new Vector3(), side = new Vector3(), at = new Vector3(), spin = new Quaternion();
  const basis = (c: Caster, away: Vector3, width: number, length: number, from: number, m: Matrix4) => {
    side.crossVectors(away, up).normalize();
    at.copy(up).multiplyScalar(GLOBE_R).addScaledVector(away, length / 2 + from);
    m.makeBasis(side, away, up).scale(new Vector3(width, length, 1)).setPosition(at);
  };
  const shadows = layer(SHADOW, (c, m) => {
    up.set(...c.dir); const sun = new Vector3(...sunOver(axis, rise, c.dir));
    const high = sun.dot(up); along.copy(sun).addScaledVector(up, -high).normalize().negate();
    if (c.kind === 4) basis(c, along, c.wide * 2.7, Math.min((c.high * Math.sqrt(1 - high * high)) / high, 13), 0, m);
    else if (c.kind === 3) basis(c, along, c.wide * 2.3, c.wide * 2.2 + c.high * 0.9, -c.wide * 1.0, m);
    else basis(c, along, c.wide * (c.kind === 2 ? 2.4 : 2.5), Math.min(c.high * Math.sqrt(1 - high * high) / high, c.high * 2) * 1.12 + 0.2, c.kind === 2 ? -0.3 : 0, m);
  });
  const contact = layer(CONTACT, (c, m) => {
    up.set(...c.dir); along.set(0, 1, 0).addScaledVector(up, -c.dir[1]).normalize().applyQuaternion(spin.setFromAxisAngle(up, c.turn));
    const w = c.wide * (c.kind === 2 ? 3.4 : c.kind === 3 ? 3 : 2.2); basis(c, along, w, w, -w / 2, m);
  });

  // In a town at night the alpha holds the light of lamps instead, and it adds up.
  const lamps = glows && (() => {
    const material = decal(GLOW); material.blendSrcAlpha = OneFactor; material.blendDstAlpha = OneFactor; const mesh = new InstancedMesh(flat.clone(), material, glows.length), m = new Matrix4(), shape = new Float32Array(glows.length * 4); mesh.frustumCulled = false; mesh.renderOrder = 1;
    glows.forEach((g, i) => { up.set(...g.dir); along.set(...g.toward).addScaledVector(up, -up.dot(along.set(...g.toward))).normalize(); side.crossVectors(along, up).normalize(); at.copy(up).multiplyScalar(GLOBE_R).addScaledVector(along, g.kind === 1 ? g.long / 2 : 0); m.makeBasis(side, along, up).scale(new Vector3(g.wide, g.long, 1)).setPosition(at); mesh.setMatrixAt(i, m); shape.set([g.kind, g.power, g.seed, 0], i * 4); });
    mesh.geometry.setAttribute("aShape", new InstancedBufferAttribute(shape, 4)); scene.add(mesh); return mesh;
  })();
  const draw = (target: WebGLCubeRenderTarget, land: ShaderMaterial, on: InstancedMesh, off: InstancedMesh) => {
    for (const m of meshes) m.material = land; on.visible = true; off.visible = false; if (lamps) { lamps.visible = on === shadows; if (on === shadows) on.visible = false; }
    new CubeCamera(1, 60, target).update(renderer, scene);
  };
  draw(colour, land.colour, shadows, contact);
  draw(relief, land.relief, contact, shadows);
  for (const m of [land.colour, land.relief, shadows.material, contact.material]) (m as ShaderMaterial).dispose();
  if (lamps) { (lamps.material as ShaderMaterial).dispose(); lamps.geometry.dispose(); lamps.dispose(); } shadows.geometry.dispose(); contact.geometry.dispose(); shadows.dispose(); contact.dispose(); flat.dispose();
  return { colour, relief, dispose() { colour.dispose(); relief.dispose(); } };
}
