/**
 * The sky of the autumn planet, a happy golden evening: golden peach around the low sun, soft teal only far away from it, clear blue-green above. Behind the edge of the planet stands more wood, thin and pale, so that the trees seem to go on for ever.
 * `FALL` gives the sky for any direction without a texture read, so that ponds and wet leaves mirror the same light.
 */
import { BackSide, Mesh, ShaderMaterial, SphereGeometry } from "three";
import { GLOBE_R } from "../../contract.ts";
import { look, SHADE } from "../shade.ts";

export const FALL = /* glsl */ `
/** The way to the sun, flat over the ground. */
vec3 fallWay(vec3 up, vec3 sun) { return normalize(sun - up * dot(sun, up)); }
/** high: radians over the edge of the planet. */
vec3 fallSky(vec3 rd, vec3 up, vec3 way, float high, float party) {
  vec3 flat1 = normalize(rd - up * dot(rd, up) + 1e-4); float s = .5 + .5 * dot(flat1, way), warm = pow(s, 5.), h = max(high, 0.);
  vec3 low = mix(vec3(.190, .275, .245), vec3(.92, .455, .215), warm), mid = mix(vec3(.085, .200, .225), vec3(.690, .325, .205), warm), high1 = mix(vec3(.034, .115, .165), vec3(.270, .185, .210), warm), top = vec3(.016, .058, .108);
  vec3 c = mix(low, mid, smoothstep(.0, .26, h)); c = mix(c, high1, smoothstep(.18, .60, h)); c = mix(c, top, smoothstep(.50, 1.15, h));
  return mix(c, c * vec3(.80, .74, 1.10), party * .6);
}`;
/** One row of trees behind the horizon. a: angle around, h: height over the edge. x how much tree, y how high in it. */
export const WOOD = /* glsl */ `
vec2 rowAt(float a, float h, float wide, float tall, float seed) {
  float x = a / wide, best = 0., up1 = 0.; for (int k = -1; k <= 1; k++) {
    float c = floor(x) + float(k), r = shHash(vec3(c, seed, 3.)), q = shHash(vec3(c, seed, 9.)), H = tall * (.55 + .6 * q), d = (x - c - .2 - .6 * r) * wide; if (r < .12) continue;
    // All waves and widths go with the height of the row, so a small far row has the same trees as a near one.
    float T = tall, stem = smoothstep(.015 * T, .006 * T, abs(d + .02 * T * sin(h * 6. / T + q * 9.))) * step(h, H * .9), y = (h - H * .68) / (H * .36), lump = .62 + .38 * abs(sin(h * 10.4 / T / (.7 + q) + r * 9.)), crown = smoothstep(1.04, .86, length(vec2((d + .06 * T * sin(h * 8. / T + r * 20.)) / (H * .125 * lump), y)) + .10 * sin(h * 52. / T + q * 40.) * sin(d * 60. / T)); float in1 = max(stem, crown); if (in1 > best) { best = in1; up1 = clamp(h / H, 0., 1.); }
  }
  return vec2(best, up1);
}`;

export function createFallAir(low: boolean): Mesh<SphereGeometry, ShaderMaterial> {
  const m = new Mesh(new SphereGeometry(GLOBE_R * 5, 24, 16), new ShaderMaterial({
    uniforms: look, defines: low ? { PLAIN: 1 } : {}, side: BackSide, transparent: true, depthWrite: false, dithering: true,
    vertexShader: "varying vec3 vW; void main() { vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }",
    fragmentShader: `#define SHADE_FRAGMENT
      #include <common>
      #include <dithering_pars_fragment>
      ${SHADE} ${FALL} ${WOOD} varying vec3 vW;
      void main() {
        vec3 rd = normalize(vW - cameraPosition), up = normalize(cameraPosition), side = normalize(cameraPosition - rd * dot(cameraPosition, rd)); float far = length(cameraPosition), edge = asin(min(${GLOBE_R}. / far, 1.)), high = acos(clamp(dot(rd, -up), -1., 1.)) - edge, h0 = max(high, 0.);
        float party = partyAt(side * ${GLOBE_R}.); vec3 sun = sunAt(cameraPosition), way = fallWay(up, sun), across = cross(up, way), flat1 = normalize(rd - up * dot(rd, up) + 1e-4); float s1 = .5 + .5 * dot(flat1, way), around = atan(dot(flat1, across), dot(flat1, way));
        vec3 c = fallSky(rd, up, way, high, party);
        // Long thin clouds, lit from below.
        vec4 veil = texture2D(uNoise, vec2(dot(rd, across) * .26 + uTime * .0014, high * 1.35 + dot(rd, way) * .10)); float body = smoothstep(.46, .80, veil.r * .8 + veil.g * .26) * smoothstep(.10, .30, high) * smoothstep(1.05, .45, high); c = mix(c, mix(vec3(.26, .31, .29), vec3(1.10, .56, .33), pow(s1, 4.)) * mix(1., .7, party), body * .55);
        // The sun: a copper disc in the mist. It stays darker than the fire, also in gray.
        { float a1 = edge + .155; vec3 m = normalize(way * sin(a1) - up * cos(a1)); float r = acos(clamp(dot(rd, m), -1., 1.)) / .066; c += (vec3(1.05, .62, .24) * exp(-r * .62) * .34 + vec3(.72, .40, .14) * exp(-r * .21) * .16) * (1. - .6 * party); c = mix(c, mix(vec3(.84, .47, .165), vec3(1.02, .45, .24), party), smoothstep(1.05, .93, r)); }
        // Wood behind the wood. Each row is paler, and mist lies at its feet.
        vec3 mist = fallSky(rd, up, way, .02, party); vec2 w2 = rowAt(around, h0 + .015, .052, .20, 7.); c = mix(c, mix(mist, mix(vec3(.105, .165, .165), vec3(.30, .165, .085), pow(s1, 9.)), .30 + .25 * w2.y), w2.x * .75 * smoothstep(.0, .07, h0));
        #ifndef PLAIN
          vec2 w1 = rowAt(around + 1.7, h0 + .03, .085, .27, 23.); c = mix(c, mix(mist, mix(vec3(.062, .100, .102), vec3(.23, .105, .045), pow(s1, 9.)), .42 + .35 * w1.y), w1.x * .85 * smoothstep(.0, .09, h0));
        #endif
        c = mix(c, mist * 1.06, exp(-h0 * h0 * 190.) * .8);
        gl_FragColor = vec4(shadeGrade(c), 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <dithering_fragment>
      }`,
  }));
  m.renderOrder = -50; return m;
}
