/**
 * Paints the floor of the autumn wood, once, while loading. The same two cube pictures as paint.ts, with one difference:
 *   relief: b = fallen leaves, 0 moss, 1 a carpet of leaves.
 * The idea: rich green moss, and copper leaves only under the trees. Around each pile nothing lies on the ground for 6 m, and close to it the earth is raked in rings: so the piles are the only heaps of leaves that a child can see.
 */
import { Vector4 } from "three";
import { GLOBE_R, type PlaceDef } from "../../contract.ts";
import { SHADE } from "../shade.ts";
import { pilesOf } from "./autumn-wind.ts";

export const AUTUMN_TREES = 112, AUTUMN_PILES = 9;
export const autumnPaintUniforms = (place: PlaceDef) => ({
  uTrees: { value: Array.from({ length: AUTUMN_TREES }, (_, i) => { const t = place.trees[i]; return t ? new Vector4(...t.dir, t.scale) : new Vector4(0, 0, 0, 0); }) },
  uPiles: { value: Array.from({ length: AUTUMN_PILES }, (_, i) => { const p = pilesOf(place)[i]; return p ? new Vector4(...p.dir, 1) : new Vector4(0, 0, 0, 0); }) },
});

export const autumnGround = (RELIEF: string) => /* glsl */ `
${SHADE}
${RELIEF}
varying vec3 vP, vN; varying vec4 vInfo;
uniform vec4 uLakes[3]; uniform vec3 uPathA[8], uPathB[8]; uniform vec4 uYards[8], uTrees[${AUTUMN_TREES}], uPiles[${AUTUMN_PILES}]; uniform float uRelief;
float fbm3(vec3 p) { return shNoise(p) * .55 + shNoise(p * 2.1 + 3.) * .3 + shNoise(p * 4.3 + 9.) * .15; }
vec3 bend(vec3 p) { return vec3(shNoise(p), shNoise(p + 7.), shNoise(p + 17.)) - .5; }
float lakeAt(vec3 u) { float d = 9.; for (int i = 0; i < 3; i++) if (uLakes[i].w > 0.) d = min(d, (acos(clamp(dot(u, uLakes[i].xyz), -1., 1.)) - uLakes[i].w) * ${GLOBE_R}.); return d; }
float pathAt(vec3 u) {
  float best = 99.; vec3 w = u + bend(u * 13. + 4.) * .055;
  for (int i = 0; i < 8; i++) { vec3 ab = uPathB[i] - uPathA[i]; float l = dot(ab, ab); if (l < 1e-6) continue; best = min(best, distance(w, normalize(uPathA[i] + ab * clamp(dot(w - uPathA[i], ab) / l, 0., 1.))) * ${GLOBE_R}.); }
  for (int i = 0; i < 8; i++) if (uYards[i].w > 0.) best = min(best, distance(w, uYards[i].xyz) * ${GLOBE_R}. - uYards[i].w * .8);
  return best;
}
/** Metres from the middle of the nearest pile. */
float pileAt(vec3 u) { float d = 99.; for (int i = 0; i < ${AUTUMN_PILES}; i++) if (uPiles[i].w > 0.) d = min(d, distance(u, uPiles[i].xyz) * ${GLOBE_R}.); return d; }
/** How thick the leaves lie, from the trees that stand around. */
float underTrees(vec3 u) { float s = 0.; for (int i = 0; i < ${AUTUMN_TREES}; i++) { if (uTrees[i].w <= 0.) break; float d = distance(u, uTrees[i].xyz) * ${GLOBE_R}.; s += exp(-d * d * .42); } return s; }
/** Single leaves that lie over each other. x height, y a number for each leaf, z its middle rib. */
vec3 leavesAt(vec3 p, float size) {
  vec3 q = p / size, i = floor(q), f = fract(q), best = vec3(0.);
  for (int z = -1; z <= 1; z++) for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
    vec3 o = vec3(x, y, z), c = i + o; float a = shHash(c), b = shHash(c + 31.7), g = shHash(c + 77.1); vec3 v = f - o - vec3(a, b, g), n = normalize(p), e = normalize(cross(n, vec3(a - .5, b - .5, g - .5) + .01)), t = cross(n, e);
    float l = dot(v, e) / .72, w = dot(v, t) / .40, edge = 1. - abs(l); float in1 = smoothstep(.0, .14, edge * (1. - .35 * l) - abs(w) * 1.0) * smoothstep(.75, .35, abs(dot(v, n))); float h = in1 * (.35 + .65 * g);
    if (h > best.x) best = vec3(h, b, smoothstep(.10, .02, abs(w)));
  }
  return best;
}
void main() {
  vec3 u = normalize(vP); float lake = lakeAt(u), way = pathAt(u), pile = pileAt(u), soft = fbm3(vP * .42 + 11.), grain = shNoise(vP * 14.) * .6 + shNoise(vP * 7.) * .4;
  float shore = 1. - smoothstep(.10, .75, lake + (soft - .5) * .7), path = (1. - smoothstep(.45, .80, way + (shNoise(vP * 5.) - .5) * .3)) * (1. - shore), raked = (1. - smoothstep(1.45, 2.1, pile + (shNoise(vP * 2.5) - .5) * .7));
  float litter = smoothstep(.10, .62, underTrees(u) * (.55 + .9 * shNoise(vP * 1.3 + 5.)) + smoothstep(.60, .74, soft) * .42) * (1. - .75 * path) * (1. - shore) * (1. - raked);
  // Loose leaves lie everywhere, only thin. The wind has pushed them into lines.
  float loose = smoothstep(.72, .82, shNoise(vP * 1.9 + 33.)) * .4 * (1. - shore), clean = smoothstep(5.2, 6.6, pile + (soft - .5) * 1.2); loose *= clean; litter *= clean;
  float lies = max(litter, loose), rings = .5 + (.5 * sin(pile * 27. + shNoise(vP * 3.) * 2.2)) * smoothstep(.35, .65, shNoise(vP * 2.2 + 8.));
#ifdef RELIEF
  float e = .03; vec3 n = normalize(vN), t = normalize(cross(vec3(.31, .85, .42), n)), b = cross(n, t); float h[3]; float leaf0 = 0.;
  for (int k = 0; k < 3; k++) { vec3 p = vP + (k == 1 ? t * e : k == 2 ? b * e : vec3(0.)); float moss = shNoise(p * 1.7 + 3.) * .10 + shNoise(p * 5.) * .045 + shNoise(p * 12.) * .014, lf = leavesAt(p, .30).x; float m = mix(moss, moss * .4 + lf * .065, smoothstep(.15, .6, lies)); m = mix(m, sin(pileAt(normalize(p)) * 27. + shNoise(p * 3.) * 2.2) * .010 + shNoise(p * 9.) * .012 - .05, raked); m = mix(m, shNoise(p * 4.) * .035 + smoothstep(.62, .8, shNoise(p * 6.5)) * .05 - .06, max(path, shore)); h[k] = m; if (k == 0) leaf0 = lf; }
  n = normalize(n - (t * (h[1] - h[0]) + b * (h[2] - h[0])) / e * uRelief);
  gl_FragColor = vec4((n * ballFrame(u)).xy * .5 + .5, lies, mix(.62, 1., vInfo.y) * mix(1., .55 + .45 * leaf0, lies * .8));
#else
  // Moss and dry grass, cool.
  vec3 moss = mix(vec3(.040, .125, .050), vec3(.125, .270, .075), smoothstep(.25, .75, shNoise(vP * 1.7 + 3.) * .6 + grain * .4)), grass = mix(vec3(.225, .300, .070), vec3(.430, .420, .110), grain); vec3 c = mix(moss, grass, smoothstep(.40, .66, fbm3(vP * .8 + 40.)) * .75);
  // Leaves: copper, rust, old gold, wine. Never as bright as a flame.
  vec3 l1 = leavesAt(vP, .30), l2 = leavesAt(vP * 1.01 + 5., .23); vec3 l = l1.x > l2.x * .8 ? l1 : l2; vec3 tint = l.y < .30 ? vec3(.330, .105, .030) : l.y < .55 ? vec3(.400, .175, .040) : l.y < .78 ? vec3(.230, .062, .036) : vec3(.440, .250, .060);
  vec3 bed = mix(vec3(.105, .060, .040), tint * (.70 + .5 * l.x) * (1. - .22 * l.z), smoothstep(.05, .25, l.x)); c = mix(c, bed, smoothstep(.12, .55, lies) * mix(smoothstep(.02, .2, l.x), 1., smoothstep(.4, .9, lies)));
  // The raked rings, trodden ways, dark wet earth at the ponds.
  vec3 earth = mix(vec3(.265, .215, .150), vec3(.400, .330, .230), rings * .35 + .6 * grain); c = mix(c, earth, raked * .80);
  c = mix(c, mix(vec3(.270, .205, .145), vec3(.420, .335, .240), grain) * (.9 + .2 * soft), path); c = mix(c, mix(vec3(.050, .062, .050), vec3(.17, .165, .115), smoothstep(-.1, .55, lake)), shore);
  c *= mix(.84, 1.14, smoothstep(.3, .7, fbm3(vP * .26 + 21.))); gl_FragColor = vec4(c, vInfo.x);
#endif
}`;
