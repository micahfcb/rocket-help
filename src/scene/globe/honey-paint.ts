/**
 * Paints the ground of the honey planet, once, while loading. The same two cube pictures as paint.ts, with one difference:
 *   relief: b = honey, 0 dull wax, 1 an open cell full of clear honey that lies flat and shines.
 * The idea: a middle tone. Fields of six-sided cells lie in smooth wax. Closed cells are pale, open ones deep amber, and the ways run over closed cells. Violet thyme grows where nobody walks.
 */
import { GLOBE_R } from "../../contract.ts";
import { SHADE } from "../shade.ts";

export const HONEY_LAKES = 6;
export const honeyGround = (RELIEF: string) => /* glsl */ `
${SHADE}
${RELIEF}
varying vec3 vP, vN; varying vec4 vInfo;
uniform vec4 uLakes[3]; uniform vec3 uPathA[8], uPathB[8]; uniform vec4 uYards[8], uHoney[${HONEY_LAKES}], uDrops[${HONEY_LAKES}], uCave; uniform float uRelief;
float fbm3(vec3 p) { return shNoise(p) * .55 + shNoise(p * 2.1 + 3.) * .3 + shNoise(p * 4.3 + 9.) * .15; }
vec3 bend(vec3 p) { return vec3(shNoise(p), shNoise(p + 7.), shNoise(p + 17.)) - .5; }
/** Metres from the shore of the nearest lake of honey, negative inside. */
float shoreAt(vec3 u) { float d = 99.; for (int i = 0; i < ${HONEY_LAKES}; i++) if (uHoney[i].w > 0.) d = min(d, (acos(clamp(dot(u, uHoney[i].xyz), -1., 1.)) - uHoney[i].w) * ${GLOBE_R}.); return d; }
/** Metres from the edge of the nearest drop of dew. */
float dewAt(vec3 u) { float d = 99.; for (int i = 0; i < ${HONEY_LAKES}; i++) if (uDrops[i].w > 0.) d = min(d, (acos(clamp(dot(u, uDrops[i].xyz), -1., 1.)) - uDrops[i].w) * ${GLOBE_R}.); return d; }
float pathAt(vec3 u) {
  float best = 99.; vec3 w = u + bend(u * 11. + 4.) * .05;
  for (int i = 0; i < 8; i++) { vec3 ab = uPathB[i] - uPathA[i]; float l = dot(ab, ab); if (l < 1e-6) continue; best = min(best, distance(w, normalize(uPathA[i] + ab * clamp(dot(w - uPathA[i], ab) / l, 0., 1.))) * ${GLOBE_R}.); }
  for (int i = 0; i < 8; i++) if (uYards[i].w > 0.) best = min(best, distance(w, uYards[i].xyz) * ${GLOBE_R}. - uYards[i].w * .85);
  return best;
}
/** Six-sided cells. x: metres from the wall, y: a number for each cell, z: how far from the edge of a side of the cube. */
vec3 cellsAt(vec3 u, float size) {
  vec3 a = abs(u); vec2 q = a.x > a.y && a.x > a.z ? u.zy / a.x : a.y > a.z ? u.xz / a.y : u.xy / a.z; float face = a.x > a.y && a.x > a.z ? 1. : a.y > a.z ? 2. : 3.; vec2 rim = abs(q);
  vec2 p = atan(q) * ${GLOBE_R}. / size; p += (vec2(shNoise(u * 26.), shNoise(u * 26. + 9.)) - .5) * .16;
  vec2 r = vec2(1., 1.7320508), h = r * .5, x = mod(p, r) - h, y = mod(p - h, r) - h, g = dot(x, x) < dot(y, y) ? x : y, id = floor((p - g) * 2. + .5); vec2 b = abs(g);
  float wall = .5 - max(b.x, dot(b, vec2(.5, .8660254))); return vec3(wall * size, shHash(vec3(id, face * 7.)), 1. - max(rim.x, rim.y));
}
struct Land { float cells, wall, inside, tone, open, lid, path, shore, rim, dew, lip, thyme, comb; };
Land landAt(vec3 p) {
  Land l; vec3 u = normalize(p); float shore = shoreAt(u), drop = dewAt(u), way = pathAt(u), wide = fbm3(p * .24 + 11.); vec3 cell = cellsAt(u, 1.02);
  l.shore = 1. - smoothstep(-.10, .06, shore); l.rim = smoothstep(.02, .20, shore) * (1. - smoothstep(.45, .95, shore + (shNoise(p * 1.4) - .5) * .5)); l.dew = 1. - smoothstep(-.2, 1.1, drop); l.lip = smoothstep(-.50, -.30, drop) * (1. - smoothstep(.10, .34, drop + (shNoise(p * 2.) - .5) * .3));
  l.path = 1. - smoothstep(.70, .95, way);
  // Fields of cells, with smooth wax between them. Where two sides of the cube meet there is always smooth wax.
  float field = max(smoothstep(.435, .465, wide + .05 * (shNoise(p * 1.7) - .5)), smoothstep(1.35, 1.15, way)); l.cells = field * smoothstep(.030, .055, cell.z) * smoothstep(.10, .40, shore) * smoothstep(.0, .3, drop);
  l.wall = 1. - smoothstep(.055, .105, cell.x); l.inside = smoothstep(.10, .20, cell.x); l.tone = cell.y;
  float worn = smoothstep(1.05, .75, way); l.open = step(cell.y, .30) * (1. - worn); l.lid = max(step(.62, cell.y), worn);
  // Folds of wax that once was soft.
  vec3 w = p * .55 + bend(p * .35) * 1.6; l.comb = .5 + .5 * sin((w.x + w.y * .6 + w.z * .8) * 5.2 + shNoise(p * .9) * 5.);
  l.thyme = smoothstep(.60, .66, fbm3(p * .50 + 71.) - .10 * step(way, 1.5) + .07 * smoothstep(2., 3.6, way)) * (1. - l.path) * (1. - l.shore) * (1. - l.rim) * (1. - l.dew) * smoothstep(.40, .30, wide + .1 * shNoise(p * 2.)) ; return l;
}
float relief(vec3 p) {
  Land l = landAt(p); float smooth1 = l.comb * .045 + shNoise(p * 1.9) * .06 + shNoise(p * 7.) * .010;
  float full = mix(.052, mix(.012, .085 + .035 * l.inside, l.lid), 1. - l.open) + (l.tone - .5) * .012, cell = mix(full * l.inside, .110, l.wall) + shNoise(p * 9.) * .006 * (1. - l.open);
  cell = mix(cell, -.02, l.open * l.inside * (1. - l.wall)); float h = mix(smooth1, cell, l.cells);
  h = mix(h, .10 + .05 * sin(l.rim * 3.14), l.rim); h = mix(h, .16, l.lip); h = mix(h, shNoise(p * 2.) * .05, l.shore); return mix(h, .06 + shNoise(p * 6.) * .10 + shNoise(p * 15.) * .05, l.thyme);
}
void main() {
  vec3 u = normalize(vP);
#ifdef RELIEF
  float e = .03; vec3 n = normalize(vN), t = normalize(cross(vec3(.31, .85, .42), n)), b = cross(n, t); Land l = landAt(vP);
  float h0 = relief(vP), h1 = relief(vP + t * e), h2 = relief(vP + b * e); n = normalize(n - (t * (h1 - h0) + b * (h2 - h0)) / e * uRelief);
  float around = (relief(vP + t * .16) + relief(vP - t * .16) + relief(vP + b * .16) + relief(vP - b * .16)) * .25;
  float clear = l.open * l.cells * l.inside * (1. - l.wall) + .55 * l.rim * (1. - l.thyme);
  gl_FragColor = vec4((n * ballFrame(u)).xy * .5 + .5, clamp(clear, 0., 1.), clamp(1. - (around - h0) * 6., .45, 1.) * mix(.6, 1., vInfo.y));
#else
  Land l = landAt(vP); float grain = shNoise(vP * 13.) * .6 + shNoise(vP * 7.) * .4, far = fbm3(vP * .30 + 21.);
  // Smooth wax: warm ochre, a little plum in the folds.
  vec3 wax = mix(vec3(.560, .350, .075), vec3(.780, .550, .130), smoothstep(.15, .85, l.comb * .55 + far * .5)) * (.86 + .26 * grain);
  // Cells: pale lids, golden honey, deep amber.
  vec3 lid = mix(vec3(.740, .540, .140), vec3(.850, .660, .230), smoothstep(.62, 1., l.tone) * .7 + .3 * grain), gold = mix(vec3(.730, .470, .050), vec3(.640, .365, .034), smoothstep(.30, .62, l.tone)), deep = mix(vec3(.430, .185, .016), vec3(.540, .260, .022), smoothstep(0., .30, l.tone));
  vec3 cell = mix(mix(gold, lid, l.lid), deep, l.open); cell = mix(cell * mix(.55, 1., l.inside), vec3(.780, .570, .180) * (.85 + .3 * grain), l.wall);
  vec3 c = mix(wax, cell, l.cells); c = mix(c, vec3(.700, .400, .070) * (.9 + .2 * grain), l.rim); c = mix(c, vec3(.200, .062, .012), l.shore);
  // Around a pond of dew: a pale lip of wax, and wet ground outside it. A little turquoise lies on both.
  c = mix(c, c * vec3(.62, .86, .86) + vec3(.0, .030, .034), l.dew * .8); c = mix(c, vec3(.840, .640, .300) * (.86 + .28 * grain) + vec3(.0, .03, .03), l.lip);
  // Thyme: dark leaves and many small violet heads.
  vec3 heads = mix(vec3(.150, .058, .300), vec3(.420, .230, .640), smoothstep(.35, .8, shNoise(vP * 9.))); vec3 green = mix(vec3(.036, .060, .042), vec3(.110, .150, .060), grain); c = mix(c, mix(green, heads, smoothstep(.40, .56, shNoise(vP * 6.) * .5 + shNoise(vP * 17.) * .5)), l.thyme);
  c *= mix(.86, 1.12, smoothstep(.32, .68, far)); gl_FragColor = vec4(c, vInfo.x);
#endif
}`;
