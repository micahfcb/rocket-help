/**
 * The sky of the honey planet: very late sun. A band of molten honey lies on the horizon under the low sun, rose on the other side, and violet above, so that the yellow has a partner.
 * `EVE` gives the sky for any direction without a texture read, so that honey, wax and dew mirror the same light.
 */
import { BackSide, Mesh, ShaderMaterial, SphereGeometry, Vector4 } from "three";
import { GLOBE_R } from "../../contract.ts";
import { look, SHADE } from "../shade.ts";

export const EVE = /* glsl */ `
/** The way to the sun, flat over the ground. */
vec3 eveWay(vec3 up, vec3 sun) { return normalize(sun - up * dot(sun, up)); }
/** high: radians over the edge of the planet. */
vec3 eveSky(vec3 rd, vec3 up, vec3 way, float high, float party) {
  vec3 flat1 = normalize(rd - up * dot(rd, up) + 1e-4); float s = .5 + .5 * dot(flat1, way), warm = pow(s, 2.6), h = max(high, 0.);
  vec3 low = mix(vec3(.60, .225, .270), vec3(1.42, .53, .215), warm), mid = mix(vec3(.265, .125, .310), vec3(.80, .260, .235), warm), high1 = mix(vec3(.105, .065, .250), vec3(.300, .125, .310), warm), top = vec3(.040, .026, .135);
  vec3 c = mix(low, mid, smoothstep(.0, .22, h)); c = mix(c, high1, smoothstep(.14, .46, h)); c = mix(c, top, smoothstep(.40, 1.05, h));
  return mix(c, c * vec3(.62, .60, .98), party * .75);
}`;

const VERTEX = "varying vec3 vW; void main() { vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }";
/** Sun, long clouds and first stars. Needs rd, up, way, c, high, party. */
const EVENING = (sunHigh: string, size: string) => /* glsl */ `
  { vec3 p = rd * 58., i = floor(p), o = fract(p) - .5 - (vec3(shHash(i), shHash(i + 11.), shHash(i + 23.)) - .5) * .6; float pick = shHash(i + 41.), star = smoothstep(.12, .0, length(o)) * step(.93, pick) * smoothstep(.50, .95, high);
    c += vec3(1.1, .9, 1.1) * star * (.35 + .65 * smoothstep(.93, 1., pick)) * (.75 + .25 * sin(uTime * (1. + pick * 9.) + pick * 90.)); }
  vec3 across = cross(up, way); float side1 = .5 + .5 * dot(normalize(rd - up * dot(rd, up) + 1e-4), way);
  // Long soft clouds: honey below, plum above.
  vec4 veil = texture2D(uNoise, vec2(dot(rd, across) * .30 + uTime * .0012, high * 1.55 + dot(rd, way) * .10)), thin = texture2D(uNoise, vec2(dot(rd, across) * .75 - uTime * .0016, high * 4.2)); float body = smoothstep(.50, .80, veil.r * .72 + thin.g * .34) * smoothstep(.02, .12, high) * smoothstep(.85, .28, high);
  vec3 lit = mix(vec3(.62, .21, .26), vec3(1.80, .74, .30), side1 * side1), dark = mix(vec3(.155, .085, .245), vec3(.56, .195, .245), side1 * side1);
  c = mix(c, mix(dark, lit, smoothstep(.30, .72, thin.r + .35 * (.5 - veil.r))) * mix(1., .6, party), body * .62);
  { float a1 = ${sunHigh}; vec3 m = normalize(way * sin(a1) - up * cos(a1)); float r = acos(clamp(dot(rd, m), -1., 1.)) / ${size};
    c += (vec3(1.5, .72, .18) * exp(-r * .62) * .85 + vec3(1.1, .42, .12) * exp(-r * .19) * .32) * (1. - .75 * party);
    float disc = smoothstep(1.04, .96, r); c = mix(c, mix(vec3(3.1, 1.75, .58), vec3(3.6, 2.6, 1.25), smoothstep(1., .2, r)) * mix(1., .55, party), disc * (1. - .35 * body)); }`;

export function createEveAir(): Mesh<SphereGeometry, ShaderMaterial> {
  const m = new Mesh(new SphereGeometry(GLOBE_R * 5, 24, 16), new ShaderMaterial({
    uniforms: look, side: BackSide, transparent: true, depthWrite: false, dithering: true, vertexShader: VERTEX,
    fragmentShader: `#define SHADE_FRAGMENT
      #include <common>
      #include <dithering_pars_fragment>
      ${SHADE} ${EVE} varying vec3 vW;
      void main() {
        vec3 rd = normalize(vW - cameraPosition), up = normalize(cameraPosition), side = normalize(cameraPosition - rd * dot(cameraPosition, rd)); float far = length(cameraPosition), edge = asin(min(${GLOBE_R}. / far, 1.)), e = acos(clamp(dot(rd, -up), -1., 1.)) - edge, high = max(e, 0.);
        float party = partyAt(side * ${GLOBE_R}.); vec3 sun = sunAt(cameraPosition), way = eveWay(up, sun);
        vec3 c = eveSky(rd, up, way, e, party);
        ${EVENING("edge + .085", ".062")}
        c += vec3(1.1, .50, .16) * exp(-high * high * 300.) * (.12 + .38 * side1 * side1) * (1. - .5 * party);
        gl_FragColor = vec4(shadeGrade(c), 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <dithering_fragment>
      }`,
  }));
  m.renderOrder = -50; return m;
}

/** The same evening behind the boss, over the edge of the planet `ball`. The sun stands on the left, so that the brass of the clock gets a bright edge and its face stays easy to read. */
export function createAmberAir(ball: Vector4): Mesh<SphereGeometry, ShaderMaterial> {
  const m = new Mesh(new SphereGeometry(180, 24, 16), new ShaderMaterial({
    uniforms: { ...look, uBig: { value: ball } }, side: BackSide, transparent: true, depthWrite: false, dithering: true, vertexShader: VERTEX,
    fragmentShader: `#define SHADE_FRAGMENT
      #include <common>
      #include <dithering_pars_fragment>
      ${SHADE} ${EVE} varying vec3 vW; uniform vec4 uBig;
      void main() {
        vec3 to = uBig.xyz - cameraPosition, rd = normalize(vW - cameraPosition); float far = length(to), edge = asin(min(uBig.w / far, 1.)), party = 0.; vec3 up = -to / far; float e = acos(clamp(dot(rd, -up), -1., 1.)) - edge, high = max(e, 0.);
        vec3 way = normalize(cross(up, cross(vec3(-.42, 0., -1.), up))); vec3 c = eveSky(rd, up, way, e * .8, 0.);
        ${EVENING("edge + .15", ".070")}
        gl_FragColor = vec4(shadeGrade(c * .86), 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <dithering_fragment>
      }`,
  }));
  m.renderOrder = -50; return m;
}
