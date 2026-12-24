/**
 * The sky of the sea planet: a pale full moon over milky air. Everything is light blue. The dark steps of the picture are the rocks and the boats, never the sky.
 * `MOONLIT` gives the sky for any direction without a texture read, so that the water mirrors the same light.
 */
import { BackSide, Mesh, ShaderMaterial, SphereGeometry, Vector4 } from "three";
import { GLOBE_R } from "../../contract.ts";
import { look, SHADE } from "../shade.ts";

export const MOONLIT = /* glsl */ `
/** The way to the moon, flat over the water. */
vec3 moonWay(vec3 up, vec3 sun) { return normalize(sun - up * dot(sun, up)); }
/** high: radians over the edge of the planet. */
vec3 moonSky(vec3 rd, vec3 up, vec3 way, float high, float party) {
  vec3 flat1 = normalize(rd - up * dot(rd, up) + 1e-4); float s = .5 + .5 * dot(flat1, way), near = s * s * s, h = max(high, 0.);
  vec3 low = mix(vec3(.170, .340, .500), vec3(.360, .570, .720), near), mid = mix(vec3(.058, .135, .330), vec3(.105, .225, .440), near), top = vec3(.048, .054, .185);
  vec3 c = mix(low, mid, smoothstep(.0, .34, h)); c = mix(c, top, smoothstep(.20, .72, h));
  return mix(c, c * vec3(1.06, .98, .98) + vec3(.150, .060, .050) * exp(-h * 4.), party * .8);
}`;

/** The fight with the umbrella: the same night, but darker away from the moon, and a band of haze where the water ends. Sky and water use the same haze, so there is no line between them. */
export const OPEN_NIGHT = /* glsl */ `
vec3 hazeAt(vec3 rd, vec3 way) { float s = .5 + .5 * dot(normalize(vec3(rd.x, 0., rd.z) + 1e-4), way); s = smoothstep(.80, 1., s); return mix(vec3(.060, .145, .270), vec3(.240, .410, .560), s * s); }
vec3 nightSky(vec3 rd, vec3 way, float e) {
  float s = .5 + .5 * dot(normalize(vec3(rd.x, 0., rd.z) + 1e-4), way), near = smoothstep(.84, 1., s), h = max(e, 0.);
  vec3 c = mix(mix(vec3(.030, .080, .215), vec3(.075, .175, .360), near), vec3(.018, .024, .110), smoothstep(.02, .30, h));
  return mix(c, hazeAt(rd, way), exp(-h * 19.));
}
/** Far shapes in the haze: an island with a small tower, a flat one, and two sails. x: radians from straight ahead, e: over the water. */
float farAway(vec2 q) {
  float a = q.x, ground = .021 * exp(-pow((a + .165) / .050, 2.)) + .013 * exp(-pow((a + .105) / .035, 2.)) + .012 * exp(-pow((a - .270) / .060, 2.)) + .0012 * sin(a * 170.) - .0045, k = smoothstep(.0015, -.0015, q.y - ground);
  k = max(k, smoothstep(.0012, -.0005, abs(a + .180) - .0022) * step(q.y, .036)); // the small tower
  for (int i = 0; i < 2; i++) { vec2 p = (q - (i == 0 ? vec2(.022, .001) : vec2(.066, .001))) * (i == 0 ? 1. : 1.5); float sail = max(max(-.0095 - p.x * .15 + p.y * .20, p.x - .0100 + p.y * .32), .0032 - p.y), jib = max(abs(p.x) - .0135, abs(p.y - .0012) - .0014); k = max(k, smoothstep(.0012, -.0008, min(sail, jib))); }
  return k;
}`;

const VERTEX = "varying vec3 vW; void main() { vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }";
/** Moon with its halo, thin long clouds, a few stars. Needs rd, up, way, c, high, party. */
const NIGHT = (moonHigh: string, size: string) => /* glsl */ `
  // A few large stars, each with a soft glow, and some small ones.
  for (int k = 0; k < 2; k++) { vec3 p = rd * (k == 0 ? 13. : 46.), i = floor(p), o = fract(p) - .5 - (vec3(shHash(i), shHash(i + 11.), shHash(i + 23.)) - .5) * .5; float pick = shHash(i + 41.), l = length(o), star = (k == 0 ? smoothstep(.060, .030, l) * 1.6 + exp(-l * l * 90.) * .22 : smoothstep(.13, .02, l) * .75) * step(k == 0 ? .80 : .93, pick) * smoothstep(.16, .50, high);
    c += vec3(.80, .90, 1.10) * star * (.80 + .20 * sin(uTime * (1. + pick * 5.) + pick * 90.)); }
  vec3 across = cross(up, way); float a1 = ${moonHigh}; vec3 m = normalize(way * sin(a1) - up * cos(a1)); float r = acos(clamp(dot(rd, m), -1., 1.)) / ${size};
  vec4 veil = texture2D(uNoise, vec2(dot(rd, across) * .26 + uTime * .0010, high * 1.35 + dot(rd, way) * .08)), thin = texture2D(uNoise, vec2(dot(rd, across) * .62 - uTime * .0014, high * 3.6)); float body = smoothstep(.50, .84, veil.r * .72 + thin.g * .34) * smoothstep(.03, .16, high) * smoothstep(1.1, .30, high);
  float disc = smoothstep(1.03, .97, r);
  c += vec3(.36, .60, .92) * exp(-max(r - 1., 0.) * 1.5) * .50 + vec3(.20, .38, .66) * exp(-r * .36) * .34;
  // The moon is a ball: soft gray seas, and round craters with a bright edge on the far side of the light.
  vec3 q = (rd - m) / ${size}; float seas = smoothstep(.40, .66, texture2D(uNoise, vec2(dot(q, across), dot(q, cross(across, m))) * .16 + .37).r); vec2 on = vec2(dot(q, across), dot(q, cross(across, m))); float pits = 0.;
  for (int k = 0; k < 7; k++) { vec3 o = k == 0 ? vec3(-.38, .30, .25) : k == 1 ? vec3(.34, .42, .16) : k == 2 ? vec3(.12, -.12, .21) : k == 3 ? vec3(-.48, -.32, .17) : k == 4 ? vec3(.52, -.28, .20) : k == 5 ? vec3(-.02, -.60, .15) : vec3(-.02, .66, .11); vec2 d = on - o.xy; float l = length(d) / o.z, lean = dot(d / max(length(d), .001), vec2(-.6, .8)); pits += smoothstep(1., .75, l) * (.16 + .13 * lean) - smoothstep(.22, .0, abs(l - 1.02)) * (.05 - .13 * lean); }
  c = mix(c, vec3(1.34, 1.50, 1.68) * (1. - .22 * seas - pits) * (1. - .22 * r * r), disc);
  c = mix(c, mix(vec3(.110, .220, .420), vec3(.440, .600, .800), exp(-r * .24)), body * mix(.45, .12, disc));`;

export function createMoonAir(): Mesh<SphereGeometry, ShaderMaterial> {
  const m = new Mesh(new SphereGeometry(GLOBE_R * 5, 24, 16), new ShaderMaterial({
    uniforms: look, side: BackSide, transparent: true, depthWrite: false, dithering: true, vertexShader: VERTEX,
    fragmentShader: `#define SHADE_FRAGMENT
      #include <common>
      #include <dithering_pars_fragment>
      ${SHADE} ${MOONLIT} varying vec3 vW;
      void main() {
        vec3 rd = normalize(vW - cameraPosition), up = normalize(cameraPosition), side = normalize(cameraPosition - rd * dot(cameraPosition, rd)); float far = length(cameraPosition), edge = asin(min(${(GLOBE_R - 0.3).toFixed(1)} / far, 1.)), e = acos(clamp(dot(rd, -up), -1., 1.)) - edge, high = max(e, 0.);
        float party = partyAt(side * ${GLOBE_R}.); vec3 way = moonWay(up, sunAt(cameraPosition)); vec3 c = moonSky(rd, up, way, e, party);
        ${NIGHT("edge + .235", ".082")}
        c += vec3(.22, .36, .46) * exp(-high * high * 200.) * .45;
        gl_FragColor = vec4(shadeGrade(c), 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <dithering_fragment>
      }`,
  }));
  m.renderOrder = -50; return m;
}

/** The same night over the flat open water of the arena. `level`: height of the water. */
export function createOpenAir(at: Vector4, /** The dark night of the umbrella, see `OPEN_NIGHT`. */ dark = false): Mesh<SphereGeometry, ShaderMaterial> {
  const m = new Mesh(new SphereGeometry(180, 24, 16), new ShaderMaterial({
    uniforms: { ...look, uMoonAt: { value: at } }, defines: dark ? { DARK: 1 } : {}, side: BackSide, transparent: true, depthWrite: false, dithering: true, vertexShader: VERTEX,
    fragmentShader: `#define SHADE_FRAGMENT
      #include <common>
      #include <dithering_pars_fragment>
      ${SHADE} ${MOONLIT} ${OPEN_NIGHT} varying vec3 vW; uniform vec4 uMoonAt;
      void main() {
        vec3 rd = normalize(vW - cameraPosition), up = vec3(0., 1., 0.); float e = asin(clamp(rd.y, -1., 1.)) + .02, high = max(e, 0.), party = 0.;
        vec3 way = normalize(vec3(uMoonAt.x, 0., uMoonAt.z)); vec3 c = moonSky(rd, up, way, e * 2.7, 0.); high *= 1.6;
        #ifdef DARK
          c = nightSky(rd, way, e - .02);
        #endif
        ${NIGHT("1.5708 + uMoonAt.w", ".062")}
        #ifdef DARK
          float low = e + .010, veiled = exp(-max(low, 0.) * 16.); c = mix(c, hazeAt(rd, way), veiled); c = mix(c, hazeAt(rd, way) * .58, farAway(vec2(atan(rd.x, -rd.z), low)) * mix(.45, .80, smoothstep(.0, .012, low)));
        #endif
        gl_FragColor = vec4(shadeGrade(c), 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <dithering_fragment>
      }`,
  }));
  m.renderOrder = -50; return m;
}
