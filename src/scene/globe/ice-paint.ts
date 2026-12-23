/**
 * Paints the snow and the ice of the ice planet, once, while loading. The same two cube pictures as paint.ts, with one difference:
 *   colour: rgb is the colour of snow, or on ice the painted skin (cracks and bubbles are light, the rest is dark)
 *   relief: b = ice, 0 snow to 1 clear ice
 */
import { GLOBE_R, type Dir, type PlaceDef } from "../../contract.ts";
import { Vector3, Vector4 } from "three";
import { SHADE } from "../shade.ts";
import { step } from "./layout.ts";

/** Everywhere on the planet the same wind that bends the firs. */
export const WIND = "vec3 windAt(vec3 u) { return vec3(1., 0., 0.) - u.x / (1.02 + u.y) * (u + vec3(0., 1., 0.)); }";

/** Tracks of sledges and of feet: from, to. They cross the open snow, so that somebody lives here. */
export function tracksOf(place: PlaceDef): { sledges: [Dir, Dir][]; feet: [Dir, Dir][] } {
  const h = place.houses, k = place.kids, hole = place.lakes.find((l) => !l.frozen); if (h.length < 5 || k.length < 7) return { sledges: [], feet: [] };
  return {
    sledges: [[step(h[0].dir, 1.9, 5.2), step(h[0].dir, 13, 4.5)], [step(h[2].dir, 2, 0.2), step(k[6].dir, 3, 0.8)], [step(h[3].dir, 1.8, 3.4), step(h[3].dir, 14, 3.9)], ...(hole ? [[step(hole.dir, 2.6, 3.6), step(h[0].dir, 2.2, 1.7)] as [Dir, Dir]] : [])],
    feet: [...(hole ? [[h[0].dir, step(hole.dir, 2.1, 4.9)] as [Dir, Dir]] : []), [h[2].dir, k[6].dir], [k[0].dir, k[9].dir], [h[4].dir, step(h[4].dir, 9, 5.1)]],
  };
}
export function iceUniforms(place: PlaceDef) {
  const { sledges, feet } = tracksOf(place), v3 = (d?: Dir) => new Vector3(...(d ?? [0, 0, 0])), four = (list: [Dir, Dir][], i: 0 | 1) => ({ value: Array.from({ length: 4 }, (_, k) => v3(list[k]?.[i])) }), big = place.lakes.find((l) => l.frozen), hole = place.lakes.find((l) => !l.frozen);
  return {
    uSledA: four(sledges, 0), uSledB: four(sledges, 1), uFeetA: four(feet, 0), uFeetB: four(feet, 1),
    uThin: { value: Array.from({ length: 4 }, (_, i) => v3(place.thin?.[i])) }, uSheet: { value: big ? new Vector4(...big.dir, big.angle) : new Vector4(0, 0, 0, 0) }, uGap: { value: hole ? new Vector4(...hole.dir, hole.angle) : new Vector4(0, 0, 0, 0) },
  };
}

export const iceGround = (RELIEF: string) => /* glsl */ `
${SHADE}
${RELIEF}
${WIND}
varying vec3 vP, vN; varying vec4 vInfo;
uniform vec4 uYards[8], uSheet, uGap; uniform vec3 uPathA[8], uPathB[8], uSledA[4], uSledB[4], uFeetA[4], uFeetB[4], uThin[4];
uniform float uRelief;
float fbm3(vec3 p) { return shNoise(p) * .55 + shNoise(p * 2.1 + 3.) * .3 + shNoise(p * 4.3 + 9.) * .15; }
/** Noise drawn out along the wind. */
float combed(vec3 p, vec3 w, float size, float far) { float s = 0.; for (int i = -3; i <= 3; i++) s += shNoise((p + w * float(i) * far * .33) / size); return s / 7.; }
/** Cells: x distance to the nearest edge, y a tone for the cell. */
vec2 plates(vec3 p) {
  vec3 i = floor(p), f = fract(p); float a = 9., b = 9., tone = 0.; vec3 pa = vec3(0.), pb = vec3(0.);
  for (int z = -1; z <= 1; z++) for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
    vec3 o = vec3(x, y, z), c = i + o, v = o + vec3(shHash(c), shHash(c + 31.7), shHash(c + 77.1)) - f; float d = dot(v, v);
    if (d < a) { b = a; pb = pa; a = d; pa = v; tone = shHash(c + 5.5); } else if (d < b) { b = d; pb = v; }
  }
  return vec2(dot((pa + pb) * .5, normalize(pb - pa + 1e-5)), tone);
}
/** x metres beside the way from a to b, y metres along it, z its length. The way swings a little. */
vec3 along(vec3 u, vec3 a, vec3 b, float swing) {
  vec3 ab = b - a; float l = length(ab); if (l < 1e-4) return vec3(99., 0., 0.); vec3 t = ab / l, s = normalize(cross(a + b, t)); vec3 q = u - a; float y = dot(q, t) * ${GLOBE_R}.;
  float side = dot(q, s) * ${GLOBE_R}. + swing * (sin(y * .55 + a.x * 40.) + .5 * sin(y * 1.3 + b.y * 30.)); if (dot(u, a + b) < 0.) side = 99.; return vec3(side, y, l * ${GLOBE_R}.);
}
/** Depth of the footprints of one walker. */
float steps(vec3 g) {
  if (abs(g.x) > .5 || g.y < 0. || g.y > g.z) return 0.;
  float k = g.y / .36, i = floor(k), way = mod(i, 2.) < .5 ? -1. : 1.; vec2 d = vec2(g.x - way * .11 - .05 * (shHash(vec3(i, g.z, 1.)) - .5), (fract(k) - .5) * .36);
  return smoothstep(1.25, .75, length(d / vec2(.075, .135)));
}
struct Land { float ice, way, trod, sled, crust, dune, comb, cliff, bank, thin; vec2 crack, fine; };
float pathAt(vec3 u) {
  float best = 99.; vec3 w = u + (vec3(shNoise(u * 16. + 4.), shNoise(u * 16. + 14.), shNoise(u * 16. + 24.)) - .5) * .05;
  for (int i = 0; i < 8; i++) { vec3 ab = uPathB[i] - uPathA[i]; float l = dot(ab, ab); if (l < 1e-6) continue; best = min(best, distance(w, normalize(uPathA[i] + ab * clamp(dot(w - uPathA[i], ab) / l, 0., 1.))) * ${GLOBE_R}.); }
  for (int i = 0; i < 8; i++) if (uYards[i].w > 0.) best = min(best, distance(w, uYards[i].xyz) * ${GLOBE_R}. - uYards[i].w * .9);
  return best;
}
Land landAt(vec3 p) {
  Land l; vec3 u = normalize(p), w = windAt(u);
  l.way = 1. - smoothstep(.30, .72, pathAt(u) + (shNoise(p * 4.) - .5) * .3);
  // Long soft dunes with a sharper back, and thin lines that the wind combs into them.
  float big = combed(p, w, 2.7, 2.6), sharp = 1. - abs(combed(p + 40., w, 1.25, 2.2) * 2. - 1.); l.dune = big * .75 + sharp * .45;
  l.comb = combed(p + 9., w, .26, 1.5); l.crust = smoothstep(.40, .64, combed(p + 70., w, 1.7, 3.));
  l.trod = l.sled = 0.;
  for (int i = 0; i < 4; i++) {
    vec3 g = along(u, uSledA[i], uSledB[i], .30); if (g.y > 0. && g.y < g.z) { float side = abs(abs(g.x) - .24); l.sled = max(l.sled, smoothstep(.085, .035, side) * smoothstep(0., .8, g.y) * smoothstep(g.z, g.z - 3., g.y)); }
    l.trod = max(l.trod, steps(along(u, uFeetA[i], uFeetB[i], .22)));
  }
  // On the paths many feet went both ways.
  for (int i = 0; i < 8; i++) { vec3 g = along(u, uPathA[i], uPathB[i], .16); l.trod = max(l.trod, max(steps(g + vec3(.34, .1, 0.)), max(steps(g - vec3(.36, .2, 0.)), steps(g + vec3(.02, .23, 0.))) * .8)); }
  // The sheet of the lake: clear where the wind swept it, snow in long tongues, most of it at the shore.
  float off = uSheet.w > 0. ? (acos(clamp(dot(u, uSheet.xyz), -1., 1.)) - uSheet.w) * ${GLOBE_R}. : 9., gap = uGap.w > 0. ? (acos(clamp(dot(u, uGap.xyz), -1., 1.)) - uGap.w) * ${GLOBE_R}. : 9.;
  float shore = off + (fbm3(p * .9) - .5) * 1.8, tongue = combed(p + 21., w, .95, 3.4) * .8 + fbm3(p * .42 + 8.) * .45;
  float clear = smoothstep(.1, -.5, shore) * smoothstep(.70, .62, tongue + .30 * smoothstep(-3.4, -.2, shore));
  l.thin = 0.; for (int i = 0; i < 4; i++) l.thin = max(l.thin, 1. - smoothstep(1.7, 2.5, distance(u, uThin[i]) * ${GLOBE_R}. + (shNoise(p * 2.3 + 3.) - .5) * .9));
  if (off < 0.) clear = max(clear, l.thin);
  l.bank = smoothstep(1.3, .1, abs(off - .25 + (fbm3(p * 1.4) - .5) * .7)) * (1. - clear);
  clear *= smoothstep(.12, .5, gap + (shNoise(p * 3.) - .5) * .3); l.bank = max(l.bank, smoothstep(.75, .2, abs(gap - .28)) * .8);
  // Steep sides are bare ice.
  float steep = 1. - dot(normalize(vN), u); l.cliff = smoothstep(.13, .2, steep + (fbm3(p * 1.1 + 40.) - .5) * .16);
  // Drifts at the houses are steep too, but they stay snow.
  for (int i = 0; i < 8; i++) if (uYards[i].w > 0.) l.cliff *= smoothstep(3.6, 4.6, distance(u, uYards[i].xyz) * ${GLOBE_R}.);
  l.ice = max(clear, l.cliff);
  // Three sizes of cracks. The largest run over the whole lake.
  vec3 bent = p + (vec3(shNoise(p * .9), shNoise(p * .9 + 7.), shNoise(p * .9 + 17.)) - .5) * .9;
  l.crack = plates(bent / 3.4); l.fine = plates(bent / 1.15 + 11.); return l;
}
/** Height of the small forms in metres. */
float relief(vec3 p) {
  Land l = landAt(p);
  float snow = l.dune * .52 + l.comb * .17 + shNoise(p * 17.) * .006 + l.bank * .16 - l.crust * .03;
  snow = mix(snow, .10 + shNoise(p * 6.) * .03 + shNoise(p * 14.) * .012, l.way) - l.trod * .05 - l.sled * .055;
  float cliff = l.fine.y * .20 + l.crack.y * .34 + smoothstep(0., .06, l.fine.x) * .05, ice = mix(l.crack.y * .012 - .015 * smoothstep(.012, .0, l.crack.x), cliff, l.cliff);
  return mix(snow, ice, l.ice);
}
/** Discs of air that froze one over the other. */
float bubbles(vec3 p) {
  float s = 0.; for (int k = 0; k < 2; k++) { vec3 q = p * (k == 0 ? 5.5 : 9.) + float(k) * 13., i = floor(q); float h = shHash(i), r = .12 + .34 * shHash(i + 9.); vec3 c = i + .5 + (vec3(shHash(i + 3.), shHash(i + 5.), shHash(i + 7.)) - .5) * .5; float d = distance(q, c); s = max(s, step(.62, h) * (smoothstep(r, r - .07, d) * .28 + smoothstep(.07, .0, abs(d - r)) * .5)); }
  return s * smoothstep(.52, .66, fbm3(p * .8 + 50.));
}
void main() {
  vec3 u = normalize(vP);
#ifdef RELIEF
  float e = .03; vec3 n = normalize(vN), t = normalize(cross(vec3(.31, .85, .42), n)), b = cross(n, t);
  float h0 = relief(vP), h1 = relief(vP + t * e), h2 = relief(vP + b * e);
  n = normalize(n - (t * (h1 - h0) + b * (h2 - h0)) / e * uRelief);
  float around = (relief(vP + t * .2) + relief(vP - t * .2) + relief(vP + b * .2) + relief(vP - b * .2)) * .25;
  gl_FragColor = vec4((n * ballFrame(u)).xy * .5 + .5, landAt(vP).ice, clamp(1. - (around - h0) * 5., .4, 1.) * mix(.6, 1., vInfo.y));
#else
  Land l = landAt(vP);
  // Snow: fresh in the dunes, harder and greyer where the wind polished it, packed on the paths.
  vec3 fresh = vec3(.88, .89, .90), crust = vec3(.68, .77, .82), packed = vec3(.62, .66, .70);
  vec3 snow = mix(fresh, crust, l.crust * .62 + .25 * (.5 - l.comb)); snow *= .84 + .22 * smoothstep(.3, .75, l.dune) + .05 * (shNoise(vP * 9.) - .5);
  snow *= .93 + .16 * smoothstep(.35, .65, l.comb); snow = mix(snow, packed * (.88 + .24 * shNoise(vP * 5.)), l.way * .8); snow = mix(snow, vec3(.36, .50, .60), max(l.trod * .7, l.sled * .75)); snow = mix(snow, fresh, l.bank * .7);
  // The skin of the ice: white cracks, a softer light beside them, frozen air.
  float wide = .010 + .016 * shNoise(vP * 1.7), line = smoothstep(wide * 1.5, wide * .3, l.crack.x) + smoothstep(.10, .0, l.crack.x) * .16, thin = smoothstep(.022, .004, l.fine.x) * smoothstep(.45, .7, fbm3(vP * .7 + 31.)) * .6;
  float ring = 0.; for (int i = 0; i < 4; i++) { float d = distance(u, uThin[i]) * ${GLOBE_R}. + (shNoise(vP * 1.6) - .5) * .35; ring = max(ring, smoothstep(.05, .0, abs(d - 1.15)) * .55 + smoothstep(.07, .0, abs(d - 1.85)) * .8 + smoothstep(.5, .0, abs(d - 2.35)) * .3); }
  float white = max(max(line, thin), max(bubbles(vP) * (1. - l.cliff), ring * step(.01, l.thin + ring)));
  white = max(white, l.cliff * smoothstep(.05, .0, l.fine.x) * .35);
  vec3 skin = vec3(.012) + vec3(.74, .88, .92) * clamp(white, 0., 1.);
  gl_FragColor = vec4(mix(snow, skin, smoothstep(.35, .65, l.ice)), vInfo.x);
#endif
}`;
