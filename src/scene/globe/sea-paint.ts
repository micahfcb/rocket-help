/**
 * Paints the sea planet once, while loading: the islands and the water in one picture.
 *   colour: a = moonlight that arrives. Under water: the colour of the water body, from pale turquoise at the shore to light blue.
 *   relief: b = height over the water, (metres + 0.9) / 1.2. The water starts at 0.75. All foam lines come from it.
 */
import { SHADE } from "../shade.ts";

export const seaGround = (RELIEF: string) => /* glsl */ `
${SHADE}
${RELIEF}
varying vec3 vP, vN; varying vec4 vInfo; uniform vec4 uYards[8]; uniform float uRelief;
float fbm3(vec3 p) { return shNoise(p) * .55 + shNoise(p * 2.1 + 3.) * .3 + shNoise(p * 4.3 + 9.) * .15; }
/** Metres over the water. The shore is never a clean curve. */
float overSea(vec3 p) { float z = vInfo.z; return z + ((fbm3(p * 1.1 + 5.) - .5) * .30 + (shNoise(p * 4.1) - .5) * .06) * smoothstep(-.8, -.3, z) * smoothstep(.7, .2, z); }
float grassAt(vec3 p, float z) { return smoothstep(.44, .60, z + (fbm3(p * 1.7 + 31.) - .5) * .55); }
float relief(vec3 p) {
  float z = overSea(p); if (z < 0.) return 0.;
  float sand = shNoise(p * 5.) * .030 + sin(dot(p, vec3(4.1, 5.3, 3.7)) + fbm3(p * 1.2) * 9.) * .008 + smoothstep(.70, .84, shNoise(p * 6.5 + 8.)) * .040, grass = shNoise(p * 6.) * .075 + shNoise(p * 14.) * .040;
  return mix(sand, grass, grassAt(p, z));
}
void main() {
  vec3 u = normalize(vP); float z = overSea(vP);
#ifdef RELIEF
  float e = .035; vec3 n = normalize(vN), t = normalize(cross(vec3(.31, .85, .42), n)), b = cross(n, t); float h0 = relief(vP), h1 = relief(vP + t * e), h2 = relief(vP + b * e);
  n = normalize(n - (t * (h1 - h0) + b * (h2 - h0)) / e * uRelief * 1.2);
  gl_FragColor = vec4((n * ballFrame(u)).xy * .5 + .5, clamp((z + .9) / 1.2, 0., 1.), mix(.6, 1., vInfo.y));
#else
  float grit = shNoise(vP * 16.) * .6 + shNoise(vP * 7.) * .4, wide = fbm3(vP * .28 + 11.);
  // Under water: the pale sand shines through at the shore, then light blue with wide soft patches.
  float deep = -z; vec3 sea = mix(vec3(.380, .740, .780), vec3(.170, .510, .650), smoothstep(.02, .42, deep)); sea = mix(sea, vec3(.075, .335, .500), smoothstep(.38, .80, deep) * (.55 + .45 * smoothstep(.35, .7, wide))); sea *= .92 + .16 * fbm3(vP * .9);
  vec3 sand = mix(vec3(.640, .560, .440), vec3(.760, .690, .560), grit) * mix(1., .80, smoothstep(.70, .84, shNoise(vP * 6.5 + 8.)));
  vec3 grass = mix(vec3(.075, .175, .160), vec3(.235, .390, .285), smoothstep(.25, .8, shNoise(vP * 6.) * .6 + shNoise(vP * 14.) * .4)); grass = mix(grass, vec3(.360, .380, .240), smoothstep(.55, .75, fbm3(vP * 1.4 + 55.)) * .6);
  float yard = 9.; for (int i = 0; i < 8; i++) if (uYards[i].w > 0.) yard = min(yard, distance(u, uYards[i].xyz) * 16.);
  vec3 land = mix(sand, grass, grassAt(vP, z) * smoothstep(1.2, 1.9, yard + (grit - .5) * .8)); land *= mix(.62, 1., smoothstep(.02, .16, z)); // wet sand
  gl_FragColor = vec4(mix(sea, land, smoothstep(-.012, .012, z)), vInfo.x);
#endif
}`;
