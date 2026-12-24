/**
 * Paints the streets of the orange planet, once, while loading. The same two cube pictures as paint.ts, with two differences:
 *   colour: a = the warm light of lamps and windows that lies on the street (see `GLOW` in paint.ts). The sun is gone.
 *   relief: b = water, 0 damp, 1 a puddle that lies flat and mirrors the sky.
 * The idea: blue gray setts, large pale slabs on the ways, moss and small gardens in quiet corners, and what children drew with chalk.
 */
import { GLOBE_R } from "../../contract.ts";
import { SHADE } from "../shade.ts";

export const orangeGround = (RELIEF: string) => /* glsl */ `
${SHADE}
${RELIEF}
varying vec3 vP, vN; varying vec4 vInfo;
uniform vec4 uLakes[3]; uniform vec3 uPathA[12], uPathB[12]; uniform vec4 uYards[8], uChalk[3]; uniform float uRelief;
float fbm3(vec3 p) { return shNoise(p) * .55 + shNoise(p * 2.1 + 3.) * .3 + shNoise(p * 4.3 + 9.) * .15; }
vec3 bend(vec3 p) { return vec3(shNoise(p), shNoise(p + 7.), shNoise(p + 17.)) - .5; }
/** Metres from the shore of the nearest basin, negative over the water. */
float shoreAt(vec3 u) { float d = 99.; for (int i = 0; i < 3; i++) if (uLakes[i].w > 0.) d = min(d, (acos(clamp(dot(u, uLakes[i].xyz), -1., 1.)) - uLakes[i].w) * ${GLOBE_R}.); return d; }
float pathAt(vec3 u) {
  float best = 99.; vec3 w = u + bend(u * 11. + 4.) * .035;
  for (int i = 0; i < 12; i++) { vec3 ab = uPathB[i] - uPathA[i]; float l = dot(ab, ab); if (l < 1e-6) continue; best = min(best, distance(w, normalize(uPathA[i] + ab * clamp(dot(w - uPathA[i], ab) / l, 0., 1.))) * ${GLOBE_R}.); }
  return best;
}
/** Laid stones. x: height 0 to 1 with worn shoulders, y: a tone for each, z: 1 in the joint. */
vec3 stones(vec3 p, float loose) {
  vec3 i = floor(p), f = fract(p); float a = 9., b = 9., tone = 0.;
  for (int z = -1; z <= 1; z++) for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
    vec3 o = vec3(x, y, z), c = i + o, r = vec3(shHash(c), shHash(c + 31.7), shHash(c + 77.1)), v = o + .5 + (r - .5) * loose - f; float d = dot(v, v);
    if (d < a) { b = a; a = d; tone = r.x; } else if (d < b) b = d;
  }
  float edge = sqrt(b) - sqrt(a); return vec3(smoothstep(.0, .26, edge), tone, 1. - smoothstep(.02, .15, edge));
}
/** Setts in rows, laid by hand: each side of the cube has its own rows, and landAt hides where two sides meet. The same numbers as in stones(). */
vec3 setts(vec3 u, float size) {
  vec3 a = abs(u); vec2 q = a.x > a.y && a.x > a.z ? u.zy / a.x : a.y > a.z ? u.xz / a.y : u.xy / a.z; float face = a.x > a.y && a.x > a.z ? 1. : a.y > a.z ? 2. : 3.;
  q = atan(q) * ${GLOBE_R}. / size; q += (vec2(shNoise(u * 14.), shNoise(u * 14. + 9.)) - .5) * 1.5 + (vec2(shNoise(u * 60.), shNoise(u * 60. + 9.)) - .5) * .22; q.y *= 1.12; float row = floor(q.y), wide = 1.22 + .22 * shHash(vec3(row, face, 1.)), x = q.x / wide + shHash(vec3(row, face, 2.)) * 9., id = floor(x);
  vec2 o = vec2((fract(x) - .5) * wide, fract(q.y) - .5), half1 = vec2(wide * .5, .5) - .06 - .05 * shHash(vec3(id, row, face)), d = abs(o) - half1 + .20; float edge = -(length(max(d, 0.)) + min(max(d.x, d.y), 0.) - .20);
  vec3 r = vec3(smoothstep(.0, .24, edge), shHash(vec3(id, row, face + 4.)), 1. - smoothstep(-.03, .07, edge)); return r;
}
struct Land { float path, shore, rim, wet, moss, steep; vec3 sett, slab; };
Land landAt(vec3 p) {
  Land l; vec3 u = normalize(p); float shore = shoreAt(u); l.steep = 1. - dot(normalize(vN), u);
  l.shore = 1. - smoothstep(-.12, .0, shore); l.rim = smoothstep(.02, .06, shore) * (1. - smoothstep(.60, .66, shore));
  float way = pathAt(u); l.path = 1. - smoothstep(.72, .80, way + (shNoise(p * 3.) - .5) * .12); for (int i = 0; i < 3; i++) if (uLakes[i].w > 0.) l.path = max(l.path, 1. - smoothstep(1.75, 1.85, shore));
  l.path *= 1. - l.rim;
  l.sett = setts(u, .36);
  // Rows of two directions never meet in a line: between them lies a crooked band of round cobbles.
  vec3 side = abs(u); float most = max(side.x, max(side.y, side.z)), least = min(side.x, min(side.y, side.z)), corner = (1. - (side.x + side.y + side.z - most - least) / most) * 8. + (shNoise(p * .9 + 5.) - .5) * 1.5 + (shNoise(p * 3.1) - .5) * .5;
  if (corner < .85) l.sett = stones((p + bend(p * .8) * .2) / .40 + 3., .72); l.slab = stones((p + bend(p * .8) * .2) / .86 + 9., .50);
  // Rings of long stones around the water.
  if (l.rim > .01) { float turn = atan(dot(u, normalize(cross(uLakes[0].xyz, vec3(.1, .9, .2)))), dot(u, cross(uLakes[0].xyz, normalize(cross(uLakes[0].xyz, vec3(.1, .9, .2)))))) * 3.82, k = abs(fract(turn) - .5) * 2.; l.slab = mix(l.slab, vec3(smoothstep(1., .90, k), shHash(vec3(floor(turn), 3., 5.)), smoothstep(.92, .98, k)), l.rim); }
  // Moss and little gardens, never on the ways.
  l.moss = smoothstep(.60, .70, fbm3(p * .62 + 71.) + .10 * smoothstep(1.2, 3., way) - .06 + .5 * l.steep) * (1. - l.path) * (1. - l.shore) * (1. - l.rim);
  // Rain stays in the hollows of the setts and along the edges of the ways.
  float low = fbm3(p * .85 + 33.) + .11 * smoothstep(.7, .0, abs(way - .95)); l.wet = smoothstep(.61, .66, low) * (1. - l.moss) * (1. - l.rim) * (1. - smoothstep(.02, .06, l.steep)) * (1. - l.shore); return l;
}
float relief(vec3 p) {
  Land l = landAt(p); float h = l.sett.x * .050 + (l.sett.y - .5) * .030 + shNoise(p * 9.) * .010;
  h = mix(h, .030 + l.slab.x * .034 + (l.slab.y - .5) * .016 + shNoise(p * 7.) * .008, l.path); h = mix(h, .10 + l.slab.x * .045, l.rim);
  h = mix(h, .05 + shNoise(p * 5.) * .10 + shNoise(p * 12.) * .045, l.moss); h = mix(h, shNoise(p * 3.) * .04, l.shore); return mix(h, .028, l.wet);
}
/** What children drew: a sun, a house for hopping, a rocket. White, pink and yellow lines on the slabs. */
vec4 chalkAt(vec3 u) {
  vec4 c = vec4(0.);
  for (int i = 0; i < 3; i++) {
    if (uChalk[i].w <= 0. || dot(u, uChalk[i].xyz) < .985) continue;
    vec3 e = normalize(cross(vec3(0., 1., 0.), uChalk[i].xyz)), g = cross(uChalk[i].xyz, e); vec2 q = vec2(dot(u, e), dot(u, g)) * ${GLOBE_R}. / uChalk[i].w; q += (vec2(shNoise(u * 130.), shNoise(u * 130. + 9.)) - .5) * .05; float d = 9.; vec3 hue = vec3(.95, .93, .86);
    if (i == 0) { float r = length(q), a = atan(q.y, q.x); d = min(abs(r - .42), max(abs(sin(a * 5.)) * r * .28, max(.55 - r, r - .95))); d = min(d, max(abs(r - .22), q.y + .02)); d = min(d, length(vec2(abs(q.x) - .13, q.y - .12)) - .03); hue = vec3(1., .80, .30); }
    else if (i == 1) { vec2 b = vec2(q.x, fract(q.y * 1.6 + .5) - .5); float n = floor(q.y * 1.6 + .5), w = mod(n, 2.) < .5 ? .30 : .60; d = max(min(abs(abs(b.x) - w), abs(abs(b.y) - .5) / 1.6), max(abs(b.x) - w - .02, abs(q.y) - 1.57)); if (w > .5) d = min(d, max(abs(b.x), abs(q.y) - 1.55)); hue = mod(n, 3.) < 1. ? vec3(1., .55, .65) : vec3(.90, .92, .96); }
    else { float body = max(abs(q.x) - .30 * sqrt(max(0., 1. - max(q.y, 0.) / .9)), max(-.45 - q.y, q.y - .9)); d = min(abs(body), abs(length(q - vec2(0., .25)) - .12)); d = min(d, max(abs(abs(q.x) - .30 - (-.10 - q.y) * .55), max(-.62 - q.y, q.y + .10))); d = min(d, max(abs(abs(abs(q.x) - .12) - .05 * (q.y + 1.2)), max(-.95 - q.y, q.y + .5))); hue = vec3(.55, .85, 1.); }
    float a = 1. - smoothstep(.030, .062, d); if (a > c.a) c = vec4(hue, a);
  }
  return c;
}
void main() {
  vec3 u = normalize(vP);
#ifdef RELIEF
  float e = .03; vec3 n = normalize(vN), t = normalize(cross(vec3(.31, .85, .42), n)), b = cross(n, t);
  float h0 = relief(vP), h1 = relief(vP + t * e), h2 = relief(vP + b * e); n = normalize(n - (t * (h1 - h0) + b * (h2 - h0)) / e * uRelief);
  float around = (relief(vP + t * .16) + relief(vP - t * .16) + relief(vP + b * .16) + relief(vP - b * .16)) * .25; Land l = landAt(vP);
  gl_FragColor = vec4((n * ballFrame(u)).xy * .5 + .5, l.wet, clamp(1. - (around - h0) * 7., .45, 1.) * mix(.65, 1., vInfo.y));
#else
  Land l = landAt(vP); float grain = shNoise(vP * 15.) * .6 + shNoise(vP * 8.) * .4, far = fbm3(vP * .30 + 21.), old = fbm3(vP * 1.7 + 5.);
  // Setts: warm brick and terracotta, a few slate blue. The joints are dark.
  vec3 sett = mix(vec3(.150, .090, .098), vec3(.285, .165, .130), l.sett.y); sett = mix(sett, vec3(.480, .215, .100), step(.66, l.sett.y) * .8); sett = mix(sett, vec3(.130, .120, .185), step(l.sett.y, .16) * .8); sett *= mix(.80, 1.22, smoothstep(.35, .65, far)) * (.80 + .40 * grain) * mix(1., .42, l.sett.z);
  // Slabs of the ways: terracotta and apricot sandstone, worn in the middle.
  vec3 slab = mix(vec3(.400, .195, .105), vec3(.600, .340, .185), l.slab.y) * (.80 + .36 * grain) * (.80 + .35 * old) * mix(1., .50, l.slab.z);
  vec3 c = mix(sett, slab, max(l.path, l.rim)); c = mix(c, c * vec3(1.12, 1.08, 1.05), l.rim);
  // Moss: deep blue green with light tips, and small white and yellow blossoms.
  vec3 green = mix(vec3(.022, .085, .068), vec3(.085, .235, .125), smoothstep(.25, .8, shNoise(vP * 5.) * .55 + grain * .5)); green = mix(green, vec3(.90, .86, .62), smoothstep(.86, .92, shNoise(vP * 10.5)) * .85); c = mix(c, green, l.moss); c = mix(c, green * .9, l.sett.z * (1. - l.path) * smoothstep(.45, .62, far + .2 * old) * (1. - l.rim) * .6);
  c = mix(c, vec3(.040, .075, .100) * (.8 + .4 * grain), l.shore); vec4 chalk = chalkAt(u); c = mix(c, chalk.rgb * .85, chalk.a * (.35 + .65 * grain) * (1. - l.wet) * smoothstep(.0, .4, l.path + l.sett.x) * .9);
  c = mix(c, c * .45, l.wet); gl_FragColor = vec4(c * (.92 + .16 * smoothstep(-.3, 2.5, vInfo.w)), 0.);
#endif
}`;
