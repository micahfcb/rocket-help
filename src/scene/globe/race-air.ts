/**
 * The sky of the race planet: a dry afternoon. Dust makes the edge of the ground glow pale gold, over it the blue is washed out, and high above it gets deep.
 * `DESERT` gives the sky for any direction without a texture read, so that ponds, hot asphalt and chrome mirror the same sky.
 */
import { BackSide, Group, Mesh, ShaderMaterial, SphereGeometry } from "three";
import { GLOBE_R } from "../../contract.ts";
import { look, SHADE } from "../shade.ts";

export const DESERT = /* glsl */ `
/** Table mountains on the edge of a flat ground: x how much of one is here, y its tone. The layers of the rock run through from one mountain to the next, so no seam shows where they meet. */
vec2 tables(vec3 rd, float far) { float x = atan(rd.x, -rd.z) * mix(7., 11., far) + far * 2.3 + .35, id = floor(x), r = shHash(vec3(id, far * 9., 3.)), u = abs(fract(x) - .5) * 2., tall = mix(.030, .020, far) + mix(.050, .024, far) * r, cut = tall * smoothstep(.62 + .30 * r, .30 + .30 * r, u + .10 * shNoise(vec3(rd.y * 90., id, 1.))) + .006; return vec2(smoothstep(.0016, -.0016, rd.y - cut), .5 + .5 * sin(rd.y * 420. + 2. * shNoise(vec3(x * 3., rd.y * 60., far * 9.)))); }
/** high: radians over the edge of the planet. sunny: 0 away from the sun to 1 below it. */
vec3 desertSky(float high, float sunny, float party) {
  float h = max(high, 0.); vec3 dust = mix(vec3(.74, .62, .50), vec3(1.10, .88, .62), sunny), c = mix(dust, mix(vec3(.40, .58, .70), vec3(.70, .74, .68), sunny), smoothstep(.01, .11, h)); c = mix(c, vec3(.110, .350, .640), smoothstep(.05, .30, h)); c = mix(c, vec3(.022, .125, .360), smoothstep(.30, 1.05, h));
  return mix(c, c * vec3(1.15, .80, .85), party * .5);
}`;

export function createDesertAir(/** Height of a flat ground. Without it the sky stands over the ball. */ floor?: number): Group & { release(): void } {
  const group = new Group() as Group & { release(): void }; group.name = "desert air";
  const sky = new Mesh(new SphereGeometry(GLOBE_R * 5, 24, 16), new ShaderMaterial({
    uniforms: look, side: BackSide, transparent: true, depthWrite: false, dithering: true, defines: (floor === undefined ? {} : { FIELD: 1 }) as Record<string, number>,
    vertexShader: "varying vec3 vW; void main() { vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }",
    fragmentShader: `#define SHADE_FRAGMENT
      #include <common>
      #include <dithering_pars_fragment>
      ${SHADE} ${DESERT} varying vec3 vW;
      void main() {
        vec3 rd = normalize(vW - cameraPosition);
        #ifdef FIELD
          vec3 up = vec3(0., 1., 0.); float high = asin(clamp(rd.y, -1., 1.)) * 1.9 + .02, party = 0.;
        #else
          vec3 up = normalize(cameraPosition), side = normalize(cameraPosition - rd * dot(cameraPosition, rd)); float edge = asin(min(${GLOBE_R}. / length(cameraPosition), 1.)), high = acos(clamp(dot(rd, -up), -1., 1.)) - edge, party = partyAt(side * ${GLOBE_R}.);
        #endif
        vec3 sun = sunAt(cameraPosition), flat1 = normalize(rd - up * dot(rd, up) + 1e-4); float sunny = smoothstep(-.35, 1., dot(flat1, normalize(sun - up * dot(sun, up)))), h = max(high, 0.); vec3 c = desertSky(high, sunny, party);
        // Banks of dust lie on the edge of the ground and drift along it.
        vec2 q = vec2(flat1.x * 1.1 + flat1.z * .7, flat1.y * 1.1 - flat1.z * .6); vec4 a = texture2D(uNoise, vec2(q.x * .30 + uTime * .0024, high * .9 + q.y * .30)), b = texture2D(uNoise, vec2(q.x * .85 + uTime * .0050, high * 2.6 + q.y * .8 + a.r * .22));
        float bank = smoothstep(.17, .0, h - .10 * (a.r - .35) - .05 * b.g); c = mix(c, mix(vec3(.84, .68, .50), vec3(1.30, 1.00, .66), sunny) * (.86 + .28 * b.g), bank * .55);
        // Thin combed clouds, high up.
        float veil = smoothstep(.50, .86, a.r * .62 + b.r * .42) * smoothstep(.16, .36, h) * smoothstep(1.25, .55, h); c = mix(c, vec3(1.06, 1.02, .94), veil * .50);
        float s = max(dot(rd, sun), 0.); c += vec3(1., .80, .48) * (pow(s, 5.) * .16 + pow(s, 40.) * .34 + smoothstep(.9982, .9991, s) * 2.2);
        #ifdef FIELD
          for (int i = 1; i >= 0; i--) { vec2 t = tables(rd, float(i)); vec3 rock = mix(vec3(.46, .20, .115), vec3(.74, .40, .23), t.y) * mix(.8, 1.15, smoothstep(-.4, .5, -rd.x)); c = mix(c, mix(rock, desertSky(.03, sunny, 0.), i == 0 ? .42 : .68), t.x); }
        #endif
        gl_FragColor = vec4(shadeGrade(c), 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <dithering_fragment>
      }`,
  })); sky.renderOrder = -50; sky.frustumCulled = false; group.add(sky); group.release = () => { sky.geometry.dispose(); sky.material.dispose(); }; return group;
}
