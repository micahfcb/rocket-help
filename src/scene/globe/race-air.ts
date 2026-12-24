/**
 * The sky of the race planet: a dry afternoon. Dust makes the edge of the ground glow pale gold, over it the blue is washed out, and high above it gets deep.
 * `DESERT` gives the sky for any direction without a texture read, so that ponds, hot asphalt and chrome mirror the same sky.
 */
import { BackSide, Group, Mesh, ShaderMaterial, SphereGeometry } from "three";
import { GLOBE_R } from "../../contract.ts";
import { look, SHADE } from "../shade.ts";

export const DESERT = /* glsl */ `
/** high: radians over the edge of the planet. sunny: 0 away from the sun to 1 below it. */
vec3 desertSky(float high, float sunny, float party) {
  float h = max(high, 0.); vec3 dust = mix(vec3(.80, .56, .36), vec3(1.16, .82, .46), sunny), c = mix(dust, mix(vec3(.50, .56, .55), vec3(.86, .74, .54), sunny), smoothstep(.02, .24, h)); c = mix(c, vec3(.150, .330, .440), smoothstep(.14, .62, h)); c = mix(c, vec3(.030, .105, .215), smoothstep(.50, 1.30, h));
  return mix(c, c * vec3(1.15, .80, .85), party * .5);
}`;

export function createDesertAir(): Group & { release(): void } {
  const group = new Group() as Group & { release(): void }; group.name = "desert air";
  const sky = new Mesh(new SphereGeometry(GLOBE_R * 5, 24, 16), new ShaderMaterial({
    uniforms: look, side: BackSide, transparent: true, depthWrite: false, dithering: true,
    vertexShader: "varying vec3 vW; void main() { vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }",
    fragmentShader: `#define SHADE_FRAGMENT
      #include <common>
      #include <dithering_pars_fragment>
      ${SHADE} ${DESERT} varying vec3 vW;
      void main() {
        vec3 rd = normalize(vW - cameraPosition), up = normalize(cameraPosition), side = normalize(cameraPosition - rd * dot(cameraPosition, rd)); float edge = asin(min(${GLOBE_R}. / length(cameraPosition), 1.)), high = acos(clamp(dot(rd, -up), -1., 1.)) - edge, party = partyAt(side * ${GLOBE_R}.);
        vec3 sun = sunAt(cameraPosition), flat1 = normalize(rd - up * dot(rd, up) + 1e-4); float sunny = smoothstep(-.35, 1., dot(flat1, normalize(sun - up * dot(sun, up)))), h = max(high, 0.); vec3 c = desertSky(high, sunny, party);
        // Banks of dust lie on the edge of the ground and drift along it.
        vec2 q = vec2(flat1.x * 1.1 + flat1.z * .7, flat1.y * 1.1 - flat1.z * .6); vec4 a = texture2D(uNoise, vec2(q.x * .30 + uTime * .0024, high * .9 + q.y * .30)), b = texture2D(uNoise, vec2(q.x * .85 + uTime * .0050, high * 2.6 + q.y * .8 + a.r * .22));
        float bank = smoothstep(.26, .0, h - .10 * (a.r - .35) - .05 * b.g); c = mix(c, mix(vec3(.92, .60, .33), vec3(1.42, .96, .50), sunny) * (.86 + .28 * b.g), bank * .72);
        // Thin combed clouds, high up.
        float veil = smoothstep(.50, .86, a.r * .62 + b.r * .42) * smoothstep(.16, .36, h) * smoothstep(1.25, .55, h); c = mix(c, vec3(1.02, .90, .72), veil * .46);
        float s = max(dot(rd, sun), 0.); c += vec3(1., .80, .48) * (pow(s, 5.) * .16 + pow(s, 40.) * .34 + smoothstep(.9982, .9991, s) * 2.2);
        gl_FragColor = vec4(shadeGrade(c), 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <dithering_fragment>
      }`,
  })); sky.renderOrder = -50; sky.frustumCulled = false; group.add(sky); group.release = () => { sky.geometry.dispose(); sky.material.dispose(); }; return group;
}
