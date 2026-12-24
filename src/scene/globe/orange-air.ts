/**
 * The sky of the orange planet: the blue hour. The sun has just gone. A band of apricot and rose lies on the horizon on one side, the rest is deep clear blue,
 * the first stars are out, and a large moon stands over the roofs. `DUSK` gives the sky for any direction without a texture read, so that wet stone and water mirror the same light.
 */
import { BackSide, Mesh, ShaderMaterial, SphereGeometry, type Vector4 } from "three";
import { GLOBE_R } from "../../contract.ts";
import { look, SHADE } from "../shade.ts";

/** Radians from the side of the light around "up": where the afterglow is, and from there to the moon. */
const GLOWS = -1.62, MOON = 0.62;
const spun = (a: number) => `(way * ${Math.cos(a).toFixed(4)} + cross(up, way) * ${Math.sin(a).toFixed(4)})`;
const f = (x: number) => x.toFixed(4);

export const DUSK = /* glsl */ `
/** The way to the afterglow, flat over the ground. */
vec3 duskWay(vec3 up, vec3 sun) { vec3 way = normalize(sun - up * dot(sun, up)); return ${spun(GLOWS)}; }
/** high: radians over the edge of the planet. */
vec3 duskSky(vec3 rd, vec3 up, vec3 way, float high, float party) {
  vec3 flat1 = normalize(rd - up * dot(rd, up) + 1e-4); float s = .5 + .5 * dot(flat1, way), warm = pow(s, 7.), h = max(high, 0.);
  vec3 low = mix(vec3(.130, .270, .620), vec3(1.25, .520, .200), warm), rose = mix(vec3(.080, .180, .520), vec3(.560, .230, .420), warm), mid = mix(vec3(.028, .085, .350), vec3(.105, .140, .500), warm), top = vec3(.012, .036, .190);
  low = mix(low, low * vec3(.9, .8, 1.25), party);
  vec3 c = mix(low, rose, smoothstep(.0, .10, h)); c = mix(c, mid, smoothstep(.06, .24, h)); return mix(c, top, smoothstep(.20, .80, h));
}`;

const VERTEX = "varying vec3 vW; void main() { vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }";
/** Stars, a moon and thin clouds. Needs rd, up, way, c, high. */
const NIGHT = (moonHigh: string, size: number) => /* glsl */ `
  { vec3 p = rd * 58., i = floor(p), o = fract(p) - .5 - (vec3(shHash(i), shHash(i + 11.), shHash(i + 23.)) - .5) * .6; float pick = shHash(i + 41.), star = smoothstep(.13, .0, length(o)) * step(.90, pick) * smoothstep(.22, .60, high);
    c += mix(vec3(.75, .85, 1.2), vec3(1.2, 1., .75), shHash(i + 5.)) * star * (.35 + .65 * smoothstep(.90, 1., pick)) * (.75 + .25 * sin(uTime * (1. + pick * 9.) + pick * 90.)) * 1.5; }
  vec4 veil = texture2D(uNoise, vec2(dot(rd, cross(up, way)) * .38 + uTime * .0010, high * 1.9 + dot(rd, way) * .12)); float cloud = smoothstep(.52, .86, veil.r * .75 + veil.g * .3) * smoothstep(.03, .12, high) * smoothstep(.75, .25, high), side1 = pow(.5 + .5 * dot(normalize(rd - up * dot(rd, up) + 1e-4), way), 3.);
  c = mix(c, mix(vec3(.070, .120, .360), vec3(.80, .30, .36), side1), cloud * .5);
  { vec3 to = ${spun(GLOWS + MOON).replace(/way/g, "sunWay")}; float a1 = ${moonHigh}; vec3 m = normalize(to * sin(a1) - up * cos(a1)), x = normalize(cross(m, up)), y = cross(x, m); vec2 q = vec2(dot(rd, x), dot(rd, y)) / ${f(size)}; float r = length(q), front = step(0., dot(rd, m));
    float disc = smoothstep(1.03, .97, r) * front, sea = smoothstep(.42, .62, shNoise(vec3(q * 2.2, 4.)) * .7 + shNoise(vec3(q * 5., 9.)) * .3), ball = sqrt(max(0., 1. - r * r));
    vec3 light = mix(vec3(1.55, 1.36, 1.02), vec3(.98, .90, .82), sea * .75) * (.55 + .45 * ball) * mix(.16, 1., smoothstep(-.55, .10, q.x * .82 + q.y * .5 + .28)); c = mix(c, light + c * .25, disc * .97);
    c += vec3(.62, .60, .72) * (exp(-r * .95) * .42 + exp(-r * .30) * .13) * front * (1. - disc); }`;

export function createBlueAir(): Mesh<SphereGeometry, ShaderMaterial> {
  const m = new Mesh(new SphereGeometry(GLOBE_R * 5, 24, 16), new ShaderMaterial({
    uniforms: look, side: BackSide, transparent: true, depthWrite: false, dithering: true, vertexShader: VERTEX,
    fragmentShader: `#define SHADE_FRAGMENT
      #include <common>
      #include <dithering_pars_fragment>
      ${SHADE} ${DUSK} varying vec3 vW;
      void main() {
        vec3 rd = normalize(vW - cameraPosition), up = normalize(cameraPosition), side = normalize(cameraPosition - rd * dot(cameraPosition, rd)); float far = length(cameraPosition), edge = asin(min(${GLOBE_R}. / far, 1.)), e = acos(clamp(dot(rd, -up), -1., 1.)) - edge, high = max(e, 0.);
        float party = partyAt(side * ${GLOBE_R}.); vec3 sun = sunAt(cameraPosition), sunWay = normalize(sun - up * dot(sun, up)), way = duskWay(up, sun);
        vec3 c = duskSky(rd, up, way, e, party);
        ${NIGHT("edge + .40", 0.075)}
        // The light of the city hangs in the air over its edge.
        c += vec3(.62, .30, .12) * exp(-high * high * 260.) * .34;
        gl_FragColor = vec4(shadeGrade(c), 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <dithering_fragment>
      }`,
  }));
  m.renderOrder = -50; return m;
}

/** The same evening behind the boss, over the edge of the planet `ball`: the afterglow stands on the left behind the roofs, and the middle is clear deep blue, so that white teeth stay easy to see. */
export function createNightAir(ball: Vector4): Mesh<SphereGeometry, ShaderMaterial> {
  const m = new Mesh(new SphereGeometry(180, 24, 16), new ShaderMaterial({
    uniforms: { ...look, uBig: { value: ball } }, side: BackSide, transparent: true, depthWrite: false, dithering: true, vertexShader: VERTEX,
    fragmentShader: `#define SHADE_FRAGMENT
      #include <common>
      #include <dithering_pars_fragment>
      ${SHADE} ${DUSK} varying vec3 vW; uniform vec4 uBig;
      void main() {
        vec3 to = uBig.xyz - cameraPosition, rd = normalize(vW - cameraPosition); float far = length(to), edge = asin(min(uBig.w / far, 1.)); vec3 up = -to / far; float e = acos(clamp(dot(rd, -up), -1., 1.)) - edge, high = max(e, 0.);
        vec3 sunWay = normalize(cross(up, cross(vec3(-.62, 0., -1.), up))), way = sunWay; vec3 c = duskSky(rd, up, way, e, 0.);
        ${NIGHT("edge + .56", 0.095).replace(/sunWay \* [-\d.]+ \+ cross\(up, sunWay\) \* [-\d.]+/, "sunWay * .60 - cross(up, sunWay) * .80")}
        c += vec3(.80, .38, .14) * exp(-high * high * 900.) * .35;
        gl_FragColor = vec4(shadeGrade(c * .92), 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <dithering_fragment>
      }`,
  }));
  m.renderOrder = -50; return m;
}
