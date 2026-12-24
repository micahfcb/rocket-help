/**
 * Paints the crown of the pink tree, once, while loading. The same two cube pictures as paint.ts, with one difference:
 *   relief: b = light of the small lamps in the needles, 1 is the lamp itself.
 * The idea: below the branches that are models lie more rows of branches, painted. Each row lies over the next one, away from the top. Between them it is dark, on their backs lies blue snow.
 */
import { Vector3, Vector4 } from "three";
import { GLOBE_R, type PlaceDef } from "../../contract.ts";
import { SHADE } from "../shade.ts";
import { FIRST_ROW } from "./tree-land.ts";

/** Metres from row to row, and from branch to branch. */
const ROW = 2.15, WIDE = 2.3, LONG = 3.7;
/** The way around the top begins on the same side as in `crownRows`. */
export const treePaintUniforms = (place: PlaceDef) => {
  const top = new Vector3(...place.opening.dir).normalize(), side = new Vector3(0, 0, 1).cross(top).normalize(), front = new Vector3().crossVectors(top, side);
  const bare = [...(place.mirrors ?? []).map((m) => new Vector4(...m.dir, 1.0)), ...place.fires.map((f) => new Vector4(...f.dir, 1.2))]; while (bare.length < 6) bare.push(new Vector4(0, 0, 0, 0));
  return { uTop: { value: top }, uSideways: { value: side }, uFrontways: { value: front }, uBare: { value: bare.slice(0, 6) } };
};

export const treeGround = (RELIEF: string) => /* glsl */ `
${SHADE}
${RELIEF}
varying vec3 vP, vN; varying vec4 vInfo;
uniform vec4 uLakes[3]; uniform vec3 uPathA[8], uPathB[8], uTop, uSideways, uFrontways; uniform vec4 uYards[8], uBare[6]; uniform float uRelief;
float fbm3(vec3 p) { return shNoise(p) * .55 + shNoise(p * 2.1 + 3.) * .3 + shNoise(p * 4.3 + 9.) * .15; }
vec3 bend(vec3 p) { return vec3(shNoise(p), shNoise(p + 7.), shNoise(p + 17.)) - .5; }
float shoreAt(vec3 u) { float d = 99.; for (int i = 0; i < 3; i++) if (uLakes[i].w > 0.) d = min(d, (acos(clamp(dot(u, uLakes[i].xyz), -1., 1.)) - uLakes[i].w) * ${GLOBE_R}.); return d; }
/** Trodden snow: metres to the nearest way or yard. */
float wayAt(vec3 u) {
  float best = 99.; vec3 w = u + bend(u * 9. + 4.) * .028;
  for (int i = 0; i < 8; i++) { vec3 ab = uPathB[i] - uPathA[i]; float l = dot(ab, ab); if (l < 1e-6) continue; best = min(best, distance(w, normalize(uPathA[i] + ab * clamp(dot(w - uPathA[i], ab) / l, 0., 1.))) * ${GLOBE_R}.); }
  for (int i = 0; i < 8; i++) if (uYards[i].w > 0.) best = min(best, distance(w, uYards[i].xyz) * ${GLOBE_R}. - 1.1);
  for (int i = 0; i < 6; i++) if (uBare[i].w > 0.) best = min(best, distance(w, uBare[i].xyz) * ${GLOBE_R}. - uBare[i].w); return best;
}
/** One painted branch. x height in metres, y 0 below to 1 at the tips of the needles, z snow, w light of its lamps. */
struct Leaf { float high, tone, snow, lamp, there; };
Leaf branch(float way, float around, float ring, vec3 p) {
  Leaf l = Leaf(0., 0., 0., 0., 0.); float row = floor((way - ${FIRST_ROW.toFixed(1)}) / ${ROW}), start = ${FIRST_ROW.toFixed(1)} + (row) * ${ROW}; if (row < -1.) return l;
  // The row nearer to the top lies over the others, so it is asked first.
  for (int k = 1; k >= 0; k--) {
    float r = row - float(k), from = ${FIRST_ROW.toFixed(1)} + r * ${ROW}, z = way - from, n = max(5., floor(6.28318 * sin((from + 2.) / ${GLOBE_R}.) * ${GLOBE_R}. / ${WIDE} + .5)), cell = around / 6.28318 * n - (mod(r, 2.) > .5 ? .5 : 0.), id0 = floor(cell + .5);
    for (int j = 0; j < 3; j++) {
      float id = id0 + float(j == 0 ? 0 : j == 1 ? -1 : 1), idw = mod(id + n * 4., n); vec3 h3 = vec3(shHash(vec3(idw, r, 1.)), shHash(vec3(idw, r, 2.)), shHash(vec3(idw, r, 3.)));
      float x = (cell - id - (h3.x - .5) * .22) * ring / n, lean = (h3.y - .5) * .34, zz = z - (h3.z - .5) * .5, xx = x - lean * zz, size = ${LONG} * (.90 + .22 * h3.x), t = zz / size; if (t < 0. || t > 1.) continue;
      // Twigs leave the stem to both sides, longest in the middle. Needles stand on them like a comb.
      float a = abs(xx + (shNoise(p * 1.9) - .5) * .35), along = zz - a * (.62 + .5 * h3.x) + (shNoise(p * 2.7 + 7.) - .5) * .42, id1 = floor(along / .46 + h3.y * 3.), tw = fract(along / .46 + h3.y * 3.), reach = 2.05 * pow(max(t, .001), .28) * pow(max(1. - t, 0.), .55) * (.74 + .42 * shHash(vec3(id1, idw, r + step(0., xx) * 7.)));
      float ridge = 1. - abs(tw * 2. - 1.), rough = (shNoise(p * 21.) - .5), in1 = smoothstep(.0, .10, reach - a + rough * .22 - (1. - ridge) * .30 * smoothstep(.2, .9, a)); if (in1 < .02) continue;
      float stem = smoothstep(.16, .04, a), comb = shNoise(vec3((zz * .55 + a * 1.35) * 9. + h3.y * 40., (zz - a) * 2.2, id1)), edge = clamp(1. - (reach - a) / .7, 0., 1.);
      Leaf m; m.there = in1; m.high = (.10 + .34 * (1. - t * .6) * (1. - a / 2.0) + .060 * ridge + .030 * comb) * in1; m.tone = clamp(.20 + .26 * ridge + .36 * edge + .20 * comb * ridge + .18 * t, 0., 1.);
      float lie = shNoise(p * 2.3 + 40.) * .55 + shNoise(p * 6.) * .30 + ridge * .07 - edge * .20; m.snow = smoothstep(.50, .66, lie + (vInfo.w > 1. ? .05 : 0.)); m.high += .055 * m.snow;
      // A lamp hangs at the end of some twigs.
      float has1 = step(.55, shHash(vec3(id1 + 3., idw + 5., r))); vec2 at = vec2(a - reach * .82, (tw - .5) * .46); float d = length(at); m.lamp = has1 * (exp(-d * d * 9.) * .62 + smoothstep(.085, .055, d) * .38);
      if (m.there > .5 || l.there < .01) { l = m; if (m.there > .5) return l; }
    }
    if (l.there > .5) return l;
  }
  return l;
}
struct Land { Leaf leaf; float way, shore, snow, high; };
Land landAt(vec3 p) {
  Land l; vec3 u = normalize(p), w = normalize(u + bend(u * 5.) * .02); float a = acos(clamp(dot(w, uTop), -1., 1.)); l.leaf = branch(a * ${GLOBE_R}., atan(dot(w, uSideways), dot(w, uFrontways)) + 3.14159, 6.28318 * sin(a) * ${GLOBE_R}., p);
  l.way = wayAt(u); l.shore = shoreAt(u); float soft = fbm3(p * 1.4 + 20.);
  // Snow over all: on the ways, around the bowls, and in some drifts between the branches.
  l.snow = max(1. - smoothstep(.55, 1.15, l.way + (soft - .5) * 1.1), 1. - smoothstep(.35, 1.0, l.shore + (soft - .5) * .8)); l.snow = max(l.snow, smoothstep(.60, .70, fbm3(p * .55 + 3.) + (soft - .5) * .25) * (1. - l.leaf.there * .75));
  float drift = .20 + .12 * soft + .03 * shNoise(p * 7.); l.high = mix(mix(-.12 + .10 * soft, l.leaf.high, l.leaf.there), max(drift, l.leaf.high * .35 + .10), l.snow); return l;
}
void main() {
  Land l = landAt(vP);
#ifdef RELIEF
  vec3 u = normalize(vP); float e = .035; vec3 n = normalize(vN), t = normalize(cross(vec3(.31, .85, .42), n)), b = cross(n, t); float h1 = landAt(vP + t * e).high, h2 = landAt(vP + b * e).high;
  n = normalize(n - (t * (h1 - l.high) + b * (h2 - l.high)) / e * uRelief * .38);
  gl_FragColor = vec4((n * ballFrame(u)).xy * .5 + .5, l.leaf.lamp * l.leaf.there * (1. - l.snow * .8), mix(.62, 1., vInfo.y) * mix(.42 + .58 * smoothstep(-.08, .34, l.high), 1., l.snow * .8));
#else
  // Needles: almost black in the depth, plum, rose, and pale at the tips.
  float t = l.leaf.tone, spots1 = fbm3(vP * .5 + 60.); vec3 c = mix(vec3(.022, .005, .030), vec3(.120, .014, .078), smoothstep(.05, .45, t)); c = mix(c, vec3(.330, .046, .175), smoothstep(.40, .78, t)); c = mix(c, vec3(.560, .170, .320), smoothstep(.76, 1.05, t)); c *= mix(vec3(.80, .78, 1.02), vec3(1.12, 1.02, .92), smoothstep(.35, .65, spots1));
  vec3 snow = mix(vec3(.170, .240, .560), vec3(.420, .520, .820), smoothstep(.25, .75, fbm3(vP * 2.6 + 8.))), deep = mix(vec3(.030, .010, .055), vec3(.150, .030, .120), smoothstep(.42, .75, shNoise(vP * vec3(5., 13., 5.)) * .6 + shNoise(vP * 17.) * .4));
  c = mix(c, snow, l.leaf.snow * .92); c = mix(deep, c, l.leaf.there);
  // Trodden snow has small hollows of feet, and old needles lie on it.
  float feet = smoothstep(.60, .72, shNoise(vP * 5.2)) * (1. - smoothstep(.1, .7, l.way)), needle = smoothstep(.80, .86, shNoise(vP * vec3(9., 31., 9.))); vec3 trod = mix(snow, vec3(.250, .320, .620), feet * .7); trod = mix(trod, vec3(.42, .08, .24), needle * .7); c = mix(c, trod, l.snow);
  c = mix(c, vec3(.10, .07, .16), smoothstep(.10, -.10, l.shore)); gl_FragColor = vec4(c, vInfo.x);
#endif
}`;
