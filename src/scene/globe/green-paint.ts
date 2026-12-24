/**
 * Paints the garden of the green planet, once, while loading. The same two cube pictures as paint.ts, with one difference:
 *   relief: b = water, 0 dry, 0.35 wet moss, 1 a puddle that lies flat and mirrors the sky.
 * The idea: thick cushions of moss with bright tops and deep gaps, small carpets of clover, round stepping stones, and what the party left: a little gold and mint confetti.
 */
import { GLOBE_R } from "../../contract.ts";
import { SHADE } from "../shade.ts";

/** Most puddles that one garden has. */
export const POOLS = 14;

export const greenGround = (RELIEF: string) => /* glsl */ `
${SHADE}
${RELIEF}
varying vec3 vP, vN; varying vec4 vInfo;
uniform vec4 uLakes[3]; uniform vec3 uPathA[8], uPathB[8]; uniform vec4 uYards[8], uPools[${POOLS}], uCave; uniform float uRelief;
float fbm3(vec3 p) { return shNoise(p) * .55 + shNoise(p * 2.1 + 3.) * .3 + shNoise(p * 4.3 + 9.) * .15; }
vec3 bend(vec3 p) { return vec3(shNoise(p), shNoise(p + 7.), shNoise(p + 17.)) - .5; }
/** Metres from the shore of the nearest lake, negative over the water. */
float shoreAt(vec3 u) { float d = 99.; for (int i = 0; i < 3; i++) if (uLakes[i].w > 0.) d = min(d, (acos(clamp(dot(u, uLakes[i].xyz), -1., 1.)) - uLakes[i].w) * ${GLOBE_R}.); return d; }
float pathAt(vec3 u) {
  float best = 99.; vec3 w = u + bend(u * 16. + 4.) * .05;
  for (int i = 0; i < 8; i++) { vec3 ab = uPathB[i] - uPathA[i]; float l = dot(ab, ab); if (l < 1e-6) continue; best = min(best, distance(w, normalize(uPathA[i] + ab * clamp(dot(w - uPathA[i], ab) / l, 0., 1.))) * ${GLOBE_R}.); }
  for (int i = 0; i < 8; i++) if (uYards[i].w > 0.) best = min(best, distance(w, uYards[i].xyz) * ${GLOBE_R}. - uYards[i].w * .75);
  return best;
}
/** Metres from the edge of the nearest puddle, negative inside. Lumpy, never round. */
float poolAt(vec3 u) { float d = 99.; vec3 w = u + bend(u * 9. + 40.) * .11 + bend(u * 24. + 20.) * .030; for (int i = 0; i < ${POOLS}; i++) if (uPools[i].w > 0.) d = min(d, distance(w, uPools[i].xyz) * ${GLOBE_R}. - uPools[i].w); return d; }
/** Round cushions. x: height 0 to 1, y: a tone for each, z: how near its edge is. */
vec3 cushions(vec3 p) {
  vec3 i = floor(p), f = fract(p); float a = 9., b = 9., tone = 0.;
  for (int z = -1; z <= 1; z++) for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
    vec3 o = vec3(x, y, z), c = i + o, r = vec3(shHash(c), shHash(c + 31.7), shHash(c + 77.1)), v = o + r * .9 + .05 - f; float d = dot(v, v) * (.75 + .5 * r.y);
    if (d < a) { b = a; a = d; tone = r.x; } else if (d < b) b = d;
  }
  float edge = sqrt(b) - sqrt(a); return vec3(smoothstep(0., .55, edge) * sqrt(max(0., 1. - a * .85)), tone, 1. - smoothstep(0., .16, edge));
}
/** Clover leaves on the ground: x leaf, y tone, z the pale mark in its middle. */
vec3 clovers(vec3 p, vec3 u, float size) {
  vec3 q = p / size, i = floor(q), f = fract(q), e = normalize(cross(vec3(.31, .85, .42), u)), g = cross(u, e), best = vec3(0.);
  for (int z = -1; z <= 1; z++) for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
    vec3 o = vec3(x, y, z), c = i + o; float r1 = shHash(c + 3.3), r2 = shHash(c + 13.1); vec3 v = f - o - vec3(shHash(c), shHash(c + 31.7), shHash(c + 77.1)); if (abs(dot(v, u)) > .5) continue;
    vec2 d = vec2(dot(v, e), dot(v, g)); float r = length(d) / (.42 + .25 * r2), w = atan(d.y, d.x) + r1 * 6.283, lobe = abs(cos(w * 1.5)), leaf = smoothstep(.10, .0, r - (.38 + .62 * sqrt(lobe))) * smoothstep(.0, .10, r);
    if (leaf * (.5 + .5 * r1) > best.x * (.5 + .5 * best.y)) best = vec3(leaf, r1, smoothstep(.12, .0, abs(r - .52)) * lobe);
  }
  return best;
}
struct Land { float path, shore, wet, gap, high, stone, carpet, steep; vec3 big, mid, slab; };
Land landAt(vec3 p) {
  Land l; vec3 u = normalize(p); float shore = shoreAt(u) + (fbm3(p * 1.5) - .5) * .7, pool = poolAt(u);
  l.shore = 1. - smoothstep(.15, .75, shore); l.wet = smoothstep(.16, -.10, pool); l.steep = 1. - dot(normalize(vN), u);
  float way = pathAt(u); l.path = 1. - smoothstep(.42, .80, way + (shNoise(p * 4.) - .5) * .3);
  vec3 w = p + bend(p * 1.2) * .5; l.big = cushions(w / 1.75); l.mid = cushions(w / .62 + 5.);
  l.high = l.big.x * .62 + l.mid.x * .38; l.gap = max(l.big.z * .9, l.mid.z * .55);
  l.slab = cushions((p + bend(p * 2.) * .15) / .82 + 9.); l.stone = l.path * smoothstep(.10, .16, l.slab.x) * smoothstep(.95, .8, l.slab.z) * smoothstep(.22, .30, l.slab.y);
  l.carpet = smoothstep(.55, .62, fbm3(p * .40 + 71.)) * (1. - l.path) * (1. - l.shore); return l;
}
float relief(vec3 p) {
  Land l = landAt(p); vec3 u = normalize(p);
  float moss = l.big.x * .24 + l.mid.x * .10 + shNoise(p * 9.) * .022 + shNoise(p * 17.) * .012;
  if (l.carpet > .01) moss = mix(moss, l.big.x * .10 + clovers(p, u, .42).x * .045 + .10, l.carpet);
  float way = .05 + shNoise(p * 8.) * .02 + l.stone * (.075 + .012 * shNoise(p * 14.)); moss = mix(moss, way, l.path); moss = mix(moss, .03 + shNoise(p * 7.) * .03, l.shore);
  return mix(moss, -.02, l.wet);
}
void main() {
  vec3 u = normalize(vP);
#ifdef RELIEF
  float e = .03; vec3 n = normalize(vN), t = normalize(cross(vec3(.31, .85, .42), n)), b = cross(n, t);
  float h0 = relief(vP), h1 = relief(vP + t * e), h2 = relief(vP + b * e); n = normalize(n - (t * (h1 - h0) + b * (h2 - h0)) / e * uRelief);
  float around = (relief(vP + t * .22) + relief(vP - t * .22) + relief(vP + b * .22) + relief(vP - b * .22)) * .25; Land l = landAt(vP);
  float water = max(smoothstep(.55, .95, l.wet), max(.40 * l.wet, .34 * l.stone)); water = max(water, .30 * smoothstep(.40, .65, fbm3(vP * .7 + 15.)));
  gl_FragColor = vec4((n * ballFrame(u)).xy * .5 + .5, water, clamp(1. - (around - h0) * 4.2, .50, 1.) * mix(.65, 1., vInfo.y));
#else
  Land l = landAt(vP); float far = fbm3(vP * .27 + 21.), patches = fbm3(vP * .55 + 33.), grain = shNoise(vP * 15.) * .6 + shNoise(vP * 8.) * .4;
  // Deep between the cushions, juicy on their sides, yellow green where the light goes through the tips.
  vec3 deep = mix(vec3(.018, .066, .030), vec3(.014, .070, .048), smoothstep(.4, .7, far)), mid = mix(vec3(.082, .230, .044), vec3(.045, .215, .092), smoothstep(.40, .68, far)), tip = mix(vec3(.36, .50, .070), vec3(.20, .46, .150), smoothstep(.45, .7, far));
  float lift = l.high * .60 + .06 + grain * .13 + (l.big.y - .5) * .20 + (l.mid.y - .5) * .09;
  vec3 c = mix(deep, mid, smoothstep(.06, .46, lift)); c = mix(c, tip, smoothstep(.44, .98, lift + (patches - .5) * .55) * .72); c *= 1. - .26 * l.gap;
  // Some cushions are another kind of moss: silver mint, or rust brown gold where it bloomed.
  c = mix(c, vec3(.30, .42, .27) * (.55 + .75 * l.high) * (.8 + .4 * grain), step(.90, l.big.y) * smoothstep(.10, .30, l.big.x) * .36); c = mix(c, vec3(.40, .30, .070) * (.5 + .8 * l.high), step(.95, l.mid.y) * smoothstep(.2, .5, l.mid.x) * .4);
  if (l.carpet > .01) { vec3 k = clovers(vP, u, .42); vec3 leaf = mix(vec3(.050, .20, .065), vec3(.15, .40, .11), k.y) * (.75 + .5 * grain) + vec3(.09, .14, .07) * k.z; c = mix(c, mix(vec3(.018, .080, .032), leaf, k.x), l.carpet); }
  // White blossoms, far away only light dots.
  c = mix(c, vec3(.88, .90, .78), smoothstep(.88, .93, shNoise(vP * 10.)) * smoothstep(.56, .66, patches) * (1. - l.path) * .8);
  // Stepping stones: pale, blue gray and worn, with moss in the gaps.
  vec3 stone = mix(vec3(.30, .35, .35), vec3(.52, .53, .46), l.slab.y) * (.78 + .34 * grain) * mix(.72, 1., smoothstep(.12, .45, l.slab.x)); stone = mix(stone, vec3(.10, .24, .07), smoothstep(.56, .74, fbm3(vP * 2.4 + 5.)) * .6);
  c = mix(c, mix(vec3(.060, .110, .038), vec3(.105, .135, .050), grain) * 1.25, l.path * .9); c = mix(c, stone, l.stone);
  c = mix(c, mix(vec3(.075, .085, .050), vec3(.26, .25, .17), grain), l.shore);
  // Wet earth around a puddle, dark ground under it.
  float rim = smoothstep(.62, .16, poolAt(u) + (grain - .5) * .22); c = mix(c, vec3(.020, .034, .018) + c * .12, rim * .92 * (1. - l.wet)); c = mix(c, vec3(.030, .050, .036), l.wet);
  // Confetti, near the houses and the present.
  float party = 1. - smoothstep(.30, .72, distance(u, uCave.xyz)); for (int i = 0; i < 8; i++) if (uYards[i].w > 0.) party = max(party, 1. - smoothstep(.10, .34, distance(u, uYards[i].xyz)));
  vec3 q = vP / .30, id = floor(q), off = fract(q) - .5 - (vec3(shHash(id), shHash(id + 11.), shHash(id + 23.)) - .5) * .5; float pick = shHash(id + 41.), dot1 = smoothstep(.15, .10, max(length(off - u * dot(off, u)), abs(dot(off, u)) * .5)) * step(pick, .12 * party);
  float hue = shHash(id + 57.); c = mix(c, hue < .4 ? vec3(.86, .56, .10) : hue < .72 ? vec3(.86, .84, .72) : vec3(.12, .56, .52), dot1 * (1. - l.wet) * .9);
  c *= .90 + .22 * smoothstep(-.3, 2.5, vInfo.w); gl_FragColor = vec4(c, vInfo.x);
#endif
}`;
