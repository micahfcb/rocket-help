/**
 * The sky of the green planet: a pearl morning after rain. The clouds open on one side, long rays come through, and a faint rainbow stands on the other side.
 * `PEARL` gives the sky for any direction without a texture read, so that puddles, lakes and wet moss mirror the same light.
 */
import { BackSide, Mesh, ShaderMaterial, SphereGeometry, Vector2, type Vector4 } from "three";
import { GLOBE_R } from "../../contract.ts";
import { look, SHADE } from "../shade.ts";

/** Where the clouds are open, in radians from the side of the sun around "up", and where the middle of the rainbow stands. */
const OPEN = -1.86, BOW = -2.72;
const spun = (a: number) => `(way * ${Math.cos(a).toFixed(4)} + cross(up, way) * ${Math.sin(a).toFixed(4)})`;

export const PEARL = /* glsl */ `
/** The way to the opening in the clouds, flat over the ground. */
vec3 pearlOpen(vec3 up, vec3 sun) { vec3 way = normalize(sun - up * dot(sun, up)); return ${spun(OPEN)}; }
/** high: radians over the edge of the planet. cloud: 0 blue gap to 1 thick. */
vec3 pearlSky(vec3 rd, vec3 up, vec3 sun, float high, float cloud, float party) {
  vec3 flat1 = normalize(rd - up * dot(rd, up) + 1e-4); float s = .5 + .5 * dot(flat1, pearlOpen(up, sun)), warm = pow(s, 12.), h = max(high, 0.);
  vec3 low = mix(vec3(.66, .85, .85), vec3(.74, .56, .34), warm), mid = mix(vec3(.24, .52, .64), vec3(.20, .40, .50), warm), top = mix(vec3(.085, .30, .47), vec3(.26, .47, .56), warm);
  low = mix(low, mix(vec3(.28, .30, .44), vec3(1.05, .46, .26), warm), party); mid = mix(mid, mix(vec3(.10, .17, .32), vec3(.42, .24, .30), warm), party); top = mix(top, vec3(.035, .070, .19), party);
  vec3 c = mix(low, mid, smoothstep(.0, .26, h)); c = mix(c, top, smoothstep(.20, .85, h));
  // Pearl clouds: light where they are thick and near the opening, blue green between them.
  vec3 lit = mix(vec3(.78, .84, .84), vec3(.47, .49, .47), warm) * (1.08 - .42 * smoothstep(.45, 1., cloud)); lit = mix(lit, mix(vec3(.18, .19, .33), vec3(.78, .34, .26), warm), party);
  return mix(c * .93, lit * mix(1., .86, smoothstep(.3, .9, h)), smoothstep(.0, .55, cloud) * smoothstep(.02, .14, h) * .86);
}`;

export function createGreenAir(): Mesh<SphereGeometry, ShaderMaterial> {
  const m = new Mesh(new SphereGeometry(GLOBE_R * 5, 24, 16), new ShaderMaterial({
    uniforms: { ...look, uShift: { value: new Vector2(1.4, .6) } }, side: BackSide, transparent: true, depthWrite: false, dithering: true,
    vertexShader: "varying vec3 vW; void main() { vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }",
    fragmentShader: `#define SHADE_FRAGMENT
      #include <common>
      #include <dithering_pars_fragment>
      ${SHADE} ${PEARL} varying vec3 vW; uniform vec2 uShift;
      void main() {
        vec3 rd = normalize(vW - cameraPosition), up = normalize(cameraPosition), side = normalize(cameraPosition - rd * dot(cameraPosition, rd)); float far = length(cameraPosition), edge = asin(min(${GLOBE_R}. / far, 1.)), e = acos(clamp(dot(rd, -up), -1., 1.)) - edge, high = max(e, 0.);
        float party = partyAt(side * ${GLOBE_R}.); vec3 sun = sunAt(cameraPosition), way = normalize(sun - up * dot(sun, up)), flat1 = normalize(rd - up * dot(rd, up) + 1e-4), open = pearlOpen(up, sun);
        vec2 q = vec2(flat1.x * 1.1 + flat1.z * .7, flat1.y * 1.1 - flat1.z * .6) + uShift;
        vec4 a = texture2D(uNoise, vec2(q.x * .30 + q.y * .13 + uTime * .0012, high * .85 + q.y * .14)), b = texture2D(uNoise, vec2(q.x * .72 - q.y * .3 - uTime * .0018, high * 2.1 + a.r * .30));
        float f = a.r * .70 + b.r * .36, cloud = smoothstep(.44, .80, f);
        vec3 c = pearlSky(rd, up, sun, e, cloud, party);
        // The edge of a cloud toward the opening shines.
        float s = max(dot(flat1, open), 0.); c += vec3(1., .80, .52) * cloud * (1. - cloud) * .55 * s * s * s * smoothstep(.03, .2, high) * (1. - .7 * party);
        // The opening itself, high on that side, and rays that fall from it to the ground.
        float down = edge + .385; vec3 hole = normalize(open * sin(down) - up * cos(down)), x = normalize(cross(hole, up)), y = cross(x, hole); vec2 off = vec2(dot(rd, x), dot(rd, y)); float away = length(off), turn = atan(off.x, -off.y);
        c += vec3(1.35, .92, .44) * (exp(-away * away * 300.) * 3. + exp(-away * 8.) * 1.0 + exp(-away * 3.) * .16) * (1. - .8 * party);
        float ray = texture2D(uNoise, vec2(turn * .34 + uTime * .0016, .37)).r * .6 + texture2D(uNoise, vec2(turn * .95 - uTime * .0025, .81)).r * .4; ray = smoothstep(.50, .66, ray) * smoothstep(1.75, .5, abs(turn)) * smoothstep(.05, .30, away) * exp(-away * 1.7);
        c += vec3(1., .82, .55) * ray * .95 * (1. - party);
        // Soft light all around the edge of the planet.
        c += mix(vec3(.16, .17, .15), vec3(.42, .32, .18), s * s) * exp(-high * high * 160.) * (1. - .5 * party);
        // The rainbow. Red is outside, and the sky inside of it is a little lighter.
        vec3 foot = ${spun(BOW)}; float at = edge + .03; vec3 heart = normalize(foot * sin(at) - up * cos(at)); float r = acos(clamp(dot(rd, heart), -1., 1.)) - .385, band = r / .050;
        vec3 bow = vec3(smoothstep(-.1, .55, band) * smoothstep(1.25, .75, band), smoothstep(-.55, .15, band) * smoothstep(.85, .25, band), smoothstep(-1.2, -.55, band) * smoothstep(.25, -.35, band)) + vec3(.35, .0, .5) * smoothstep(-1.35, -1., band) * smoothstep(-.55, -.95, band);
        c += (bow * vec3(.21, .17, .21) + vec3(.030, .032, .030) * smoothstep(.0, -.05, r)) * (.55 + .45 * (1. - cloud)) * smoothstep(-.02, .10, e) * (1. - party);
        gl_FragColor = vec4(shadeGrade(c), 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <dithering_fragment>
      }`,
  }));
  m.renderOrder = -50; return m;
}

/** The same morning seen from above the clouds, behind the boss: pearl light over the edge of the planet `ball`, and clear deep blue green over it, so that beams stay easy to see. */
export function createPearlAir(ball: Vector4): Mesh<SphereGeometry, ShaderMaterial> {
  const m = new Mesh(new SphereGeometry(180, 24, 16), new ShaderMaterial({
    uniforms: { ...look, uBig: { value: ball } }, side: BackSide, transparent: true, depthWrite: false, dithering: true,
    vertexShader: "varying vec3 vW; void main() { vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }",
    fragmentShader: `#define SHADE_FRAGMENT
      #include <common>
      #include <dithering_pars_fragment>
      ${SHADE} varying vec3 vW; uniform vec4 uBig;
      void main() {
        vec3 to = uBig.xyz - cameraPosition, rd = normalize(vW - cameraPosition); float far = length(to), e = acos(clamp(dot(rd, to / far), -1., 1.)) - asin(min(uBig.w / far, 1.)), high = max(e, 0.); vec2 q = rd.xy / max(-rd.z, .05);
        // The sun stands at the left, outside of the picture.
        float warm = exp(-dot(q - vec2(-.95, .42), q - vec2(-.95, .42)) * 2.2);
        vec3 c = mix(mix(vec3(.17, .40, .42), vec3(.52, .40, .24), warm), mix(vec3(.060, .26, .33), vec3(.20, .30, .29), warm), smoothstep(.0, .22, high)); c = mix(c, mix(vec3(.016, .105, .165), vec3(.07, .18, .22), warm), smoothstep(.14, .62, high));
        // Thin banks of cloud lie along the edge.
        vec4 a = texture2D(uNoise, vec2(q.x * .42 + uTime * .0010, high * 2.0)), b = texture2D(uNoise, vec2(q.x * 1.1 - uTime * .0016 + a.r * .3, high * 5.)); float cloud = smoothstep(.50, .80, a.r * .68 + b.r * .38) * smoothstep(.0, .05, high) * smoothstep(.50, .12, high);
        c = mix(c, mix(vec3(.34, .50, .51), vec3(.66, .55, .42), warm), cloud * .55);
        float turn = atan(q.x + 1.05, -(q.y - .60)); float ray = smoothstep(.50, .68, texture2D(uNoise, vec2(turn * .42 + uTime * .0018, .37)).r); c += vec3(1., .82, .55) * ray * warm * .22;
        c += mix(vec3(.50, .66, .56), vec3(.95, .80, .50), warm) * exp(-high * high * 2600.) * .30;
        gl_FragColor = vec4(shadeGrade(c * .82), 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <dithering_fragment>
      }`,
  }));
  m.renderOrder = -50; return m;
}
