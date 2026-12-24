/**
 * Paints the ground of the vegetable planet, once, while loading. The same two cube pictures as paint.ts, with one difference:
 *   relief: b = leaf, 0 bare earth, 1 a leaf or grass.
 * The idea: black earth in tidy rows, each bed with its own crop, and mown grass between the beds. Around the holes nothing grows, so the giant carrots stand alone.
 */
import { Vector3, Vector4 } from "three";
import { GLOBE_R, type PlaceDef } from "../../contract.ts";
import { SHADE } from "../shade.ts";
import { FIELDS, fieldsOf, PLANT, ROW } from "./farm-fields.ts";

const HOLES = 9;
export const farmPaintUniforms = (place: PlaceDef) => ({
  uField: { value: fieldsOf(place).map((f) => new Vector4(f.mid.x, f.mid.y, f.mid.z, f.kind)) }, uAxis1: { value: fieldsOf(place).map((f) => f.axis) },
  uWayIn: { value: (() => { const g = place.opening.gate, c = new Vector3(...place.opening.dir); return g ? new Vector3(...g).lerp(c, -0.35).normalize() : c; })() },
  uHoles: { value: Array.from({ length: HOLES }, (_, i) => { const h = place.holes?.[i]; return h ? new Vector4(...h.dir, 1) : new Vector4(0, 0, 0, 0); }) },
});

export const farmGround = (RELIEF: string) => /* glsl */ `
${SHADE}
${RELIEF}
varying vec3 vP, vN; varying vec4 vInfo;
uniform vec4 uLakes[3]; uniform vec3 uPathA[8], uPathB[8], uAxis1[${FIELDS}]; uniform vec4 uYards[8], uField[${FIELDS}], uHoles[${HOLES}], uCave; uniform vec3 uWayIn; uniform float uRelief;
float fbm3(vec3 p) { return shNoise(p) * .55 + shNoise(p * 2.1 + 3.) * .3 + shNoise(p * 4.3 + 9.) * .15; }
vec3 bend(vec3 p) { return vec3(shNoise(p), shNoise(p + 7.), shNoise(p + 17.)) - .5; }
float lakeAt(vec3 u) { float d = 9.; for (int i = 0; i < 3; i++) if (uLakes[i].w > 0.) d = min(d, (acos(clamp(dot(u, uLakes[i].xyz), -1., 1.)) - uLakes[i].w) * ${GLOBE_R}.); return d; }
float pathAt(vec3 u) {
  float best = 99.; vec3 w = u + bend(u * 9. + 4.) * .020;
  for (int i = 0; i < 8; i++) { vec3 ab = uPathB[i] - uPathA[i]; float l = dot(ab, ab); if (l < 1e-6) continue; best = min(best, distance(w, normalize(uPathA[i] + ab * clamp(dot(w - uPathA[i], ab) / l, 0., 1.))) * ${GLOBE_R}.); }
  for (int i = 0; i < 8; i++) if (uYards[i].w > 0.) best = min(best, distance(w, uYards[i].xyz) * ${GLOBE_R}. - uYards[i].w * 1.2);
  // One clear way to the doors of the greenhouse. The rest of its hill is beds.
  vec3 ab = uWayIn - uCave.xyz; return min(best, distance(w, normalize(uCave.xyz + ab * clamp(dot(w - uCave.xyz, ab) / max(dot(ab, ab), 1e-5), 0., 1.))) * ${GLOBE_R}. - .55);
}
float holeAt(vec3 u) { float d = 99.; for (int i = 0; i < ${HOLES}; i++) if (uHoles[i].w > 0.) d = min(d, distance(u, uHoles[i].xyz) * ${GLOBE_R}.); return d; }
/** The bed at a place: its number, and metres to its edge. */
int bedAt(vec3 u, out float edge) {
  int at = 0; float best = -2.; for (int i = 0; i < ${FIELDS}; i++) { float k = dot(u, uField[i].xyz); if (k > best) { best = k; at = i; } }
  edge = 99.; for (int i = 0; i < ${FIELDS}; i++) if (i != at) edge = min(edge, (best - dot(u, uField[i].xyz)) / distance(uField[at].xyz, uField[i].xyz)); edge *= ${GLOBE_R}.; return at;
}
/** What grows. x height in metres, y how much leaf, z a tone from 0 to 1, w the kind of colour: 0 earth, 1 lettuce, 2 carrot tops, 3 red cabbage. */
vec4 rowsAt(vec3 p, int bed, float free) {
  vec3 u = normalize(p), axis = uAxis1[bed], mid = uField[bed].xyz; float kind = uField[bed].w, r = dot(u, axis) * ${GLOBE_R}. / ${ROW}, s = dot(u, cross(axis, mid)) * ${GLOBE_R}. / ${PLANT}, row = floor(r), x = fract(r) - .5, crest = .5 + .5 * cos(x * 6.2832);
  float clods = shNoise(p * 7.) * .6 + shNoise(p * 15.) * .4, h = smoothstep(.12, .85, crest) * .15 + clods * .055; vec4 o = vec4(h, 0., clods, 0.); if (kind < 1.5 || free < .5) return o;
  if (kind < 2.5 || kind > 3.5) {
    float along = s + (mod(abs(row), 2.) > .5 ? -.5 : 0.), k = floor(along + .5); vec2 q = vec2(x * ${ROW}, (along - k) * ${PLANT}); float a = atan(q.y, q.x), d = length(q), seed = shHash(vec3(k, row, 3.)), size = .36 + .07 * seed, leaf = d + .035 * sin(a * 6. + seed * 20.) + .015 * sin(a * 17. + seed * 9.);
    float in1 = smoothstep(size, size - .06, leaf), ring = abs(fract(leaf * 6.5 + .12 * sin(a * 5. + seed * 30.)) - .5) * 2.; o = mix(o, vec4(h + .05 + .17 * (1. - d / size), 1., clamp(.35 + .65 * ring - d * .6 + .25 * seed, 0., 1.), kind < 3. ? 1. : 3.), in1);
  } else {
    float fern = shNoise(p * vec3(19.) + 5.) * .55 + shNoise(p * 34.) * .45, w = .23 + .09 * shNoise(p * 3.3), in1 = smoothstep(w, w - .10, abs(x) + (fern - .5) * .20); o = mix(o, vec4(h + .07 + .13 * fern, 1., fern, 2.), in1);
  }
  return o;
}
void main() {
  vec3 u = normalize(vP); float edge, lake = lakeAt(u), way = pathAt(u), hole = holeAt(u); int bed = bedAt(u, edge); float kind = uField[bed].w, soft = fbm3(vP * .42 + 11.), grain = shNoise(vP * 14.) * .6 + shNoise(vP * 7.) * .4;
  float shore = 1. - smoothstep(.05, .55, lake + (soft - .5) * .5), path = (1. - smoothstep(.42, .62, way + (shNoise(vP * 5.) - .5) * .16)) * (1. - shore), lawn = kind < .5 ? 1. : 1. - smoothstep(.34, .46, edge + (shNoise(vP * 6.) - .5) * .12);
  float free = smoothstep(2.5, 2.9, hole) * step(.85, edge) * step(.85, way), dug = 1. - smoothstep(2.35, 2.75, hole + (shNoise(vP * 3.) - .5) * .5); lawn *= 1. - dug;
#ifdef RELIEF
  float e = .03; vec3 n = normalize(vN), t = normalize(cross(vec3(.31, .85, .42), n)), b = cross(n, t); float h[3]; float leaf = 0.;
  for (int k = 0; k < 3; k++) { vec3 p = vP + (k == 1 ? t * e : k == 2 ? b * e : vec3(0.)); vec4 g = rowsAt(p, bed, free); float grass = .17 + shNoise(p * 12.) * .035 + shNoise(p * 25.) * .03, trod = shNoise(p * 4.) * .03 + shNoise(p * 13.) * .015; h[k] = mix(mix(mix(g.x, shNoise(p * 5.) * .10 + shNoise(p * 13.) * .05, dug), grass, lawn), trod, max(path, shore)); if (k == 0) leaf = max(g.y * (1. - lawn), lawn) * (1. - max(path, shore)); }
  n = normalize(n - (t * (h[1] - h[0]) + b * (h[2] - h[0])) / e * uRelief);
  gl_FragColor = vec4((n * ballFrame(u)).xy * .5 + .5, leaf, mix(.66, 1., vInfo.y) * mix(mix(.55, 1., smoothstep(.02, .16, h[0])), 1., lawn));
#else
  vec4 g = rowsAt(vP, bed, free); float r = dot(u, uAxis1[bed]) * ${GLOBE_R}.;
  vec3 earth = mix(vec3(.026, .017, .014), vec3(.098, .062, .042), smoothstep(.03, .19, g.x) * .75 + (g.z - .5) * .35 * (1. - g.y)), c = max(earth, vec3(.018));
  c = mix(c, vec3(.070, .042, .029) * (.6 + .9 * grain), dug);
  if (g.w > .5 && g.w < 1.5) c = mix(vec3(.055, .150, .030), vec3(.270, .440, .105), g.z); else if (g.w > 1.5 && g.w < 2.5) c = mix(vec3(.022, .066, .022), vec3(.088, .190, .056), g.z); else if (g.w > 2.5) c = mix(vec3(.070, .026, .105), vec3(.250, .120, .330), g.z);
  // Grass: mown in lanes, light and dark in turn.
  float lane = smoothstep(-.12, .12, sin(r * 3.1416 / 1.5)); vec3 grass = mix(vec3(.060, .098, .032), vec3(.108, .152, .052), lane * (kind < .5 ? .75 : .4) + (grain - .5) * .55); float daisy = smoothstep(.80, .87, shNoise(vP * 9.)) * smoothstep(.52, .62, fbm3(vP * .8 + 70.)); grass = mix(grass, vec3(.80, .80, .70), daisy * .8);
  c = mix(c, grass, lawn); c = mix(c, vec3(.022, .030, .012), smoothstep(.10, .0, abs(edge - .42)) * (kind < .5 ? 0. : .55) * (1. - dug));
  // Ways of trodden pale earth, wet dark earth at the ponds.
  c = mix(c, mix(vec3(.200, .148, .100), vec3(.350, .270, .185), grain) * (.88 + .25 * soft), path); c = mix(c, mix(vec3(.060, .110, .090), mix(vec3(.30, .26, .19), vec3(.52, .46, .36), smoothstep(.35, .6, shNoise(vP * 4.5))), smoothstep(-.12, .10, lake)), shore);
  c *= mix(.88, 1.12, smoothstep(.3, .7, fbm3(vP * .26 + 21.))); gl_FragColor = vec4(c, vInfo.x);
#endif
}`;
