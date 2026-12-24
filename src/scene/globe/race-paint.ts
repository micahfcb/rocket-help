/**
 * Paints the desert of the race planet, once, while loading. The same two cube pictures as paint.ts, with one difference:
 *   relief: b = loose sand, 0 bare rock or hard ground to 1 soft sand. There the wind drives the sand.
 * The idea: a yellow sea of sand. Long dunes with a pale crest, fine ripples across the wind, stones where the wind swept the ground clean,
 * layered rock under the table rocks, and near the road hard ground full of tracks.
 */
import { GLOBE_R, type PlaceDef } from "../../contract.ts";
import { Vector4 } from "three";
import { SHADE } from "../shade.ts";
import { TO_ROAD, trackLook, WIND_WAY } from "./race-dunes.ts";

export const racePaintUniforms = (place: PlaceDef) => ({ ...trackLook(place), uGarage: { value: new Vector4(...place.opening.dir, 1) } });
const WIND = `normalize(vec3(${WIND_WAY.map((x) => x.toFixed(3)).join(", ")}))`;

export const raceGround = (RELIEF: string) => /* glsl */ `
${SHADE}
${RELIEF}
${TO_ROAD}
varying vec3 vP, vN; varying vec4 vInfo;
uniform vec4 uLakes[3]; uniform vec4 uYards[8]; uniform vec4 uGarage; uniform float uRelief;
float fbm3(vec3 p) { return shNoise(p) * .55 + shNoise(p * 2.1 + 3.) * .3 + shNoise(p * 4.3 + 9.) * .15; }
/** Metres from the shore of the nearest pond, negative over the water. */
float shoreAt(vec3 u) { float d = 99.; for (int i = 0; i < 3; i++) if (uLakes[i].w > 0.) d = min(d, (acos(clamp(dot(u, uLakes[i].xyz), -1., 1.)) - uLakes[i].w) * ${GLOBE_R}.); return d; }
/** Metres from the yard of the nearest garage. */
float yardAt(vec3 u) { float d = distance(u, uGarage.xyz) * ${GLOBE_R}. - 3.4; for (int i = 0; i < 8; i++) if (uYards[i].w > 0.) d = min(d, distance(u, uYards[i].xyz) * ${GLOBE_R}. - 1.7); return d; }
/** Stones, one in some of the cells: x how much of one is here, 0 to 1 to its middle, y its tone. */
vec2 stones(vec3 p, float share) {
  vec3 i = floor(p), v = fract(p) - .34 - .32 * vec3(shHash(i), shHash(i + 31.7), shHash(i + 77.1)); float k = shHash(i + 5.5), r = .15 + .18 * shHash(i + 11.3);
  return k > share ? vec2(0.) : vec2(max(0., 1. - length(v + (shNoise(p * 3.) - .5) * .13) / r), k / share);
}
struct Land { vec3 road; float sand, rock, layer, hard, field, ripple, shore; vec3 trail; };
Land landAt(vec3 p, vec3 road) {
  Land l; vec3 u = normalize(p); float high = length(p) - ${GLOBE_R}.; l.road = road; l.shore = shoreAt(u) + (fbm3(p * 1.5) - .5) * .7;
  float steep = 1. - dot(normalize(vN), u); l.rock = smoothstep(.15, .27, steep + (fbm3(p * 1.3 + 40.) - .5) * .10) * smoothstep(.25, .7, high);
  l.layer = high * 2.3 + shNoise(p * .5 + 8.) * 2.4 + (shNoise(p * 1.7) - .5) * .9; l.layer += .28 * sin(l.layer * 2.6);
  // Hard ground: beside the road, in the yards, around the ponds.
  float yard = yardAt(u), n = (fbm3(p * .9 + 60.) - .5); l.hard = max(1. - smoothstep(1.75, 2.9, road.x + n * 1.7), 1. - smoothstep(-.2, 1.3, yard + n * 1.6)); l.hard = max(l.hard, (1. - smoothstep(.3, 1.5, l.shore)) * .8);
  // Fields that the wind swept clean: small stones lie there.
  l.field = smoothstep(.54, .66, fbm3(p * .28 + 21.)) * (1. - l.hard) * (1. - l.rock); l.sand = (1. - l.rock) * (1. - l.hard * .85) * (1. - .6 * l.field);
  // Ripples run across the wind, split and join.
  l.ripple = sin(dot(p, ${WIND}) * 17. + (fbm3(p * .62 + 12.) - .5) * 30. + (shNoise(p * 2.6) - .5) * 2.4);
  // Tracks: two lines beside the road that swing out and come back, and a circle in each yard.
  float s = road.y * 17.4, out1 = 2.25 + .55 * sin(s * .31 + road.z) + .35 * sin(s * .77), a = abs(abs(road.x - out1) - .20), b = abs(abs(yard - .4 + .5 * sin(s * .2)) - .20); l.trail = vec3(1. - smoothstep(.035, .11, min(a, b)), s, 0.); l.trail.x *= smoothstep(.40, .55, shNoise(p * .55 + 4.)) * (1. - l.rock) * step(.5, l.shore);
  return l;
}
float relief(vec3 p, Land l) {
  float at = fract(l.layer), stone = (smoothstep(.0, .22, at) * .85 - at * .85) * .16 + shNoise(p * vec3(3., 9., 3.)) * .03;
  float open = l.sand * (1. - l.field), calm = .35 + .65 * smoothstep(.30, .62, fbm3(p * .4 + 77.));
  float sand = (l.ripple * .5 + .5) * .034 * open * calm + fbm3(p * .8 + 5.) * .17 + shNoise(p * 14.) * .010;
  vec2 grit = stones(p * 1.9 + 3., .05 + .42 * l.field), small = stones(p * 4.6 + 9., .04 + .20 * l.field + .10 * l.hard); sand += sqrt(max(grit.x, 0.)) * .085 + sqrt(max(small.x, 0.)) * .034;
  sand -= l.trail.x * (.028 + .012 * sin(l.trail.y * 26.));
  return mix(sand, stone + .1, l.rock);
}
vec3 stoneAt(float layer, vec3 p) {
  float id = floor(layer), k = shHash(vec3(id, 3.1, 7.7)), at = fract(layer); vec3 c = mix(vec3(.375, .190, .115), vec3(.560, .335, .195), smoothstep(.15, .8, k)); c = mix(c, vec3(.70, .52, .345), step(.80, k));
  return c * (.84 + .30 * shNoise(p * vec3(4., 14., 4.))) * mix(.70, 1., smoothstep(.0, .22, at));
}
void main() {
  vec3 u = normalize(vP), road = toRoad(u); Land l = landAt(vP, road);
#ifdef RELIEF
  float e = .03; vec3 n = normalize(vN), t = normalize(cross(vec3(.31, .85, .42), n)), b = cross(n, t); float h0 = relief(vP, l), h1 = relief(vP + t * e, landAt(vP + t * e, road)), h2 = relief(vP + b * e, landAt(vP + b * e, road));
  n = normalize(n - (t * (h1 - h0) + b * (h2 - h0)) / e * uRelief);
  float around = (relief(vP + t * .18, landAt(vP + t * .18, road)) + relief(vP - t * .18, landAt(vP - t * .18, road)) + relief(vP + b * .18, landAt(vP + b * .18, road)) + relief(vP - b * .18, landAt(vP - b * .18, road))) * .25;
  gl_FragColor = vec4((n * ballFrame(u)).xy * .5 + .5, l.sand, clamp(1. - (around - h0) * 5., .5, 1.) * mix(.55, 1., vInfo.y) * mix(.72, 1., smoothstep(1.5, 2.3, road.x)));
#else
  vec3 n = normalize(vN); float high = vInfo.w, slope = dot(n, ${WIND}); // the steep side of a dune looks along the wind
  // Sand: gold, pale on the crests and where it is fresh, deep and warm in the hollows and on the steep side.
  float tone = fbm3(vP * .42 + 33.); vec3 sand = mix(vec3(.560, .385, .245), vec3(.745, .575, .400), smoothstep(.30, .62, tone)); sand = mix(sand, vec3(.930, .800, .630), smoothstep(.16, .62, high) * smoothstep(.25, -.02, slope) * (1. - l.rock) * .85); sand = mix(sand, vec3(.470, .300, .200), smoothstep(.04, .20, slope) * .55);
  sand *= .90 + .16 * smoothstep(-.6, .9, l.ripple) * l.sand; sand *= .93 + .14 * shNoise(vP * 11.);
  // Long pale streaks of blown sand along the wind.
  vec3 w = ${WIND}, across = normalize(cross(w, u) + 1e-4); float lane = dot(vP, across), streak = smoothstep(.56, .74, shNoise(vec3(lane * 1.7, dot(vP, w) * .22, 4.) + shNoise(vP * .6) * .8)) * (1. - l.rock); sand = mix(sand, vec3(.95, .82, .640), streak * .34);
  // Swept ground: a darker, redder crust with stones on it.
  vec3 crust = mix(vec3(.46, .260, .150), vec3(.62, .400, .250), shNoise(vP * 2.3 + 8.)); sand = mix(sand, crust, l.field * .62);
  // Hard ground: gray-brown, oiled in spots near the garages, dusted again by the wind.
  float yard = yardAt(u), dusty = fbm3(vP * 1.7 + 15.); vec3 hard = mix(vec3(.360, .215, .115), vec3(.600, .395, .205), smoothstep(.30, .66, dusty)); hard = mix(hard, vec3(.085, .055, .042), smoothstep(.62, .74, fbm3(vP * 1.3 + 51.)) * smoothstep(1.0, -.6, yard) * .5); sand = mix(sand, hard, l.hard * .78);
  // The dark seam along the kerbs, where rubber and oil collect, and heaps of blown sand on top of it.
  float heap = smoothstep(.46, .62, shNoise(vP * vec3(.9) + 31.)); sand = mix(sand, vec3(.17, .105, .070), smoothstep(2.35, 1.6, road.x) * (1. - heap) * .72);
  sand = mix(sand, sand * vec3(.50, .44, .40), l.trail.x * (.62 + .38 * step(0., sin(l.trail.y * 26.))));
  vec2 grit = stones(vP * 1.9 + 3., .05 + .42 * l.field), small = stones(vP * 4.6 + 9., .04 + .20 * l.field + .10 * l.hard); sand = mix(sand, mix(vec3(.30, .125, .060), vec3(.70, .44, .24), grit.y), smoothstep(.0, .16, grit.x)); sand = mix(sand, mix(vec3(.26, .115, .060), vec3(.62, .40, .23), small.y), smoothstep(.0, .22, small.x) * .85);
  // Damp sand around a pond, and a pale crust of salt outside of it.
  float wet = smoothstep(.75, .15, l.shore); sand = mix(sand, vec3(.88, .72, .50), smoothstep(.35, .05, abs(l.shore - 1.05)) * .42); sand = mix(sand, vec3(.250, .135, .060) * (.8 + .4 * dusty), wet * .86);
  vec3 c = mix(sand, stoneAt(l.layer, vP), l.rock); gl_FragColor = vec4(c, vInfo.x);
#endif
}`;
