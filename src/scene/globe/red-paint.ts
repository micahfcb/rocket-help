/**
 * Paints the desert of the red planet, once, while loading. The same two cube pictures as paint.ts, with one difference:
 *   relief: b = loose sand, 0 bare stone to 1 sand. There the wind drives the dust.
 * The idea: the whole planet is one block of layered stone. Where the wind swept it clean the layers lie open as long flowing steps,
 * and soft sand with fine ripples fills everything between.
 */
import { GLOBE_R } from "../../contract.ts";
import { SHADE } from "../shade.ts";

export const redGround = (RELIEF: string) => /* glsl */ `
${SHADE}
${RELIEF}
varying vec3 vP, vN; varying vec4 vInfo;
uniform vec4 uLakes[3]; uniform vec3 uPathA[8], uPathB[8]; uniform vec4 uYards[8]; uniform float uRelief;
float fbm3(vec3 p) { return shNoise(p) * .55 + shNoise(p * 2.1 + 3.) * .3 + shNoise(p * 4.3 + 9.) * .15; }
/** Metres from the shore of the nearest spring, negative over the water. */
float shoreAt(vec3 u) { float d = 99.; for (int i = 0; i < 3; i++) if (uLakes[i].w > 0.) d = min(d, (acos(clamp(dot(u, uLakes[i].xyz), -1., 1.)) - uLakes[i].w) * ${GLOBE_R}.); return d; }
float pathAt(vec3 u) {
  float best = 99.; vec3 w = u + (vec3(shNoise(u * 16. + 4.), shNoise(u * 16. + 14.), shNoise(u * 16. + 24.)) - .5) * .05;
  for (int i = 0; i < 8; i++) { vec3 ab = uPathB[i] - uPathA[i]; float l = dot(ab, ab); if (l < 1e-6) continue; best = min(best, distance(w, normalize(uPathA[i] + ab * clamp(dot(w - uPathA[i], ab) / l, 0., 1.))) * ${GLOBE_R}.); }
  for (int i = 0; i < 8; i++) if (uYards[i].w > 0.) best = min(best, distance(w, uYards[i].xyz) * ${GLOBE_R}. - uYards[i].w * .9);
  return best;
}
/** Cells: x distance to the nearest edge, y a tone for the cell. */
vec2 plates(vec3 p) {
  vec3 i = floor(p), f = fract(p); float a = 9., b = 9., tone = 0.; vec3 pa = vec3(0.), pb = vec3(0.);
  for (int z = -1; z <= 1; z++) for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
    vec3 o = vec3(x, y, z), c = i + o, v = o + vec3(shHash(c), shHash(c + 31.7), shHash(c + 77.1)) - f; float d = dot(v, v);
    if (d < a) { b = a; pb = pa; a = d; pa = v; tone = shHash(c + 5.5); } else if (d < b) { b = d; pb = v; }
  }
  return vec2(dot((pa + pb) * .5, normalize(pb - pa + 1e-5)), tone);
}
struct Land { float sand, way, crust, layer, steep, ripple; vec2 pan; };
Land landAt(vec3 p) {
  Land l; vec3 u = normalize(p); float high = length(p) - ${GLOBE_R}.;
  l.steep = smoothstep(.05, .14, 1. - dot(normalize(vN), u) + (fbm3(p * 1.3 + 40.) - .5) * .05);
  l.way = 1. - smoothstep(.30, .75, pathAt(u) + (shNoise(p * 4.) - .5) * .35);
  // The layers: real height on slopes, slow noise on the plain, bent a little everywhere.
  l.layer = shNoise(p * vec3(.17, .26, .17) + 60.) * 29. + shNoise(p * .52 + 8.) * 5.6 + high * 3.4 + (shNoise(p * 2.1) - .5) * .16;
  float swept = shNoise(p * .33 + 20.) * .62 + shNoise(p * .8 + 27.) * .28 + shNoise(p * 2.4 + 7.) * .10;
  l.sand = max(1. - smoothstep(.448, .512, swept + l.steep * .5), l.way);
  float shore = shoreAt(u) + (fbm3(p * 1.5) - .5) * .9; l.crust = 1. - smoothstep(.55, 1.5, shore); l.sand *= 1. - l.crust;
  // Ripples run across the wind, split and join.
  vec3 wind = normalize(vec3(.62, -.18, .5)); l.ripple = sin(dot(p, wind) * 15. + (fbm3(p * .75 + 12.) - .5) * 26. + (shNoise(p * 2.6) - .5) * 3.);
  l.pan = plates((p + (vec3(shNoise(p * 2.), shNoise(p * 2. + 7.), shNoise(p * 2. + 17.)) - .5) * .3) / .62); return l;
}
/** Dry mud: the flat middle of some sand fields broke into plates. */
float mudAt(vec3 p, Land l) { return smoothstep(.64, .70, fbm3(p * .45 + 90.)) * l.sand * (1. - l.way) * (1. - l.steep); }
float relief(vec3 p) {
  Land l = landAt(p); float at = fract(l.layer), mud = mudAt(p, l);
  // Each layer is a worn step with a rounded lip. Only the steps count, not the long climb, so that sand lies level beside them.
  float stone = .10 + (smoothstep(.0, .22, at) * .85 - at * .85) * .13 + shNoise(p * vec3(3., 9., 3.)) * .02 + shNoise(p * 13.) * .010;
  float sand = .06 + (l.ripple * .5 + .5) * .030 * (1. - l.way) * (1. - mud) + fbm3(p * .7 + 5.) * .16 + shNoise(p * 15.) * .008;
  sand = mix(sand, .10 + shNoise(p * 7.) * .035, l.way); sand -= mud * smoothstep(.05, .0, l.pan.x) * .05; sand += mud * l.pan.y * .02;
  float ring = shoreAt(normalize(p)) + (shNoise(p * 2.2) - .5) * .35, crust = smoothstep(.12, .0, abs(fract(ring * 1.6) - .5)) * .07 + shNoise(p * 8.) * .02;
  return mix(mix(stone, sand, l.sand), crust, l.crust);
}
vec3 stoneAt(float layer) {
  // Brick, rust, plum, and now and then a thin pale line. Every layer has its own tone.
  float id = floor(layer), k = shHash(vec3(id, 3.1, 7.7)), at = fract(layer);
  vec3 c = mix(vec3(.335, .110, .075), vec3(.52, .225, .125), smoothstep(.15, .75, k)); c = mix(c, vec3(.225, .095, .100), step(.78, k)); c = mix(c, vec3(.70, .46, .31), step(shHash(vec3(id, 9.1, 1.7)), .22));
  float thin = shHash(vec3(floor(layer * 5.), 2.2, 4.4)); c *= .80 + .40 * thin;
  return mix(c, vec3(.88, .60, .38), smoothstep(.10, .0, abs(at - .10)) * .6) * mix(.42, 1., smoothstep(.0, .10, at));
}
void main() {
  vec3 u = normalize(vP);
#ifdef RELIEF
  float e = .03; vec3 n = normalize(vN), t = normalize(cross(vec3(.31, .85, .42), n)), b = cross(n, t);
  float h0 = relief(vP), h1 = relief(vP + t * e), h2 = relief(vP + b * e);
  n = normalize(n - (t * (h1 - h0) + b * (h2 - h0)) / e * uRelief);
  float around = (relief(vP + t * .2) + relief(vP - t * .2) + relief(vP + b * .2) + relief(vP - b * .2)) * .25;
  gl_FragColor = vec4((n * ballFrame(u)).xy * .5 + .5, landAt(vP).sand, clamp(1. - (around - h0) * 4.5, .55, 1.) * mix(.55, 1., vInfo.y));
#else
  Land l = landAt(vP); float mud = mudAt(vP, l);
  vec3 stone = stoneAt(l.layer) * (.84 + .32 * shNoise(vP * vec3(4., 14., 4.)));
  // Sand: peach where it is fresh, rosy where it lies thin over the stone.
  vec3 sand = mix(vec3(.50, .275, .190), vec3(.74, .520, .360), smoothstep(.30, .72, fbm3(vP * .6 + 33.))); sand = mix(sand, vec3(.50, .270, .215), smoothstep(.50, .74, fbm3(vP * .33 + 71.)) * .55);
  sand *= .92 + .13 * smoothstep(-.6, .9, l.ripple) * (1. - l.way); sand *= .93 + .14 * shNoise(vP * 11.);
  sand = mix(sand, vec3(.80, .56, .39) * (.86 + .24 * l.pan.y), mud * .75); sand *= 1. - .62 * mud * smoothstep(.07, .015, l.pan.x);
  sand = mix(sand, vec3(.90, .66, .45) * (.86 + .26 * shNoise(vP * 6.)), l.way * .72);
  // Pebbles
  float grit = smoothstep(.80, .86, shNoise(vP * 8.5 + 3.)) * (1. - l.way * .6); sand = mix(sand, vec3(.30, .11, .085), grit * .7);
  vec3 c = mix(stone, sand, l.sand);
  // The crust of minerals around a spring: cream, gold, then turquoise to the water.
  float ring = shoreAt(u) + (shNoise(vP * 2.2) - .5) * .35; vec3 crust = mix(vec3(.10, .52, .50), vec3(.86, .80, .66), smoothstep(-.15, .30, ring)); crust = mix(crust, vec3(.86, .52, .20), smoothstep(.45, .8, ring) * .7); crust *= .82 + .3 * smoothstep(.1, .5, abs(fract(ring * 1.6) - .5));
  c = mix(c, crust, l.crust); gl_FragColor = vec4(c, vInfo.x);
#endif
}`;
