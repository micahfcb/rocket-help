/** The sky over the red planet: gold and rose dust on the horizon, long clouds that burn from below, plum above. One draw call. */
import { AdditiveBlending, BackSide, Mesh, ShaderMaterial, SphereGeometry } from "three";
import { GLOBE_R } from "../../contract.ts";
import { look, SHADE, SPOTS } from "../shade.ts";
import { breathUniforms } from "./red-ground.ts";

/** `power`: without a picture of real light values (low) the glow adds up faster. */
export function createRedAir(power = 1): Mesh<SphereGeometry, ShaderMaterial> {
  const m = new Mesh(new SphereGeometry(GLOBE_R * 5, 24, 16), new ShaderMaterial({
    uniforms: { ...look, ...breathUniforms }, side: BackSide, transparent: true, depthWrite: false, blending: AdditiveBlending, dithering: true,
    vertexShader: "varying vec3 vW; void main() { vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }",
    fragmentShader: `#define SHADE_FRAGMENT
      #include <common>
      #include <dithering_pars_fragment>
      ${SHADE} varying vec3 vW; uniform float uBreath, uDrift;
      void main() {
        vec3 rd = normalize(vW - cameraPosition), near = cameraPosition - rd * dot(cameraPosition, rd), side = normalize(near), up = normalize(cameraPosition); float far = length(cameraPosition), h = max(length(near) - ${GLOBE_R}., 0.);
        if (dot(rd, up) > 0.) h = max(h, far - ${GLOBE_R}.);
        float party = partyAt(side * ${GLOBE_R}.), e = acos(clamp(dot(rd, -up), -1., 1.)) - asin(min(${GLOBE_R}. / far, 1.));
        vec3 sun = sunAt(side * ${GLOBE_R}.), flat1 = normalize(rd - up * dot(rd, up) + 1e-4); float warm = .5 + .5 * dot(flat1, normalize(sun - up * dot(sun, up)));
        // From the ground up: gold dust, coral, mauve, and the first dark of the night. Away from the sun all of it is quieter.
        float w = smoothstep(.25, 1., warm), dusty = 1. + .15 * uBreath; vec3 gold = mix(vec3(1.02, .47, .215), vec3(1.85, .90, .30), w), coral = mix(vec3(.40, .145, .095), vec3(.74, .27, .12), w), mauve = mix(vec3(.090, .042, .070), vec3(.160, .068, .075), w);
        gold = mix(gold, mix(vec3(.24, .10, .20), vec3(1.05, .36, .16), w), party); coral = mix(coral, mix(vec3(.085, .045, .15), vec3(.26, .085, .13), w), party); mauve = mix(mauve, vec3(.040, .026, .10), party);
        float high = max(e, 0.); vec3 c = gold * exp(-high * high * 90.) * .55 * dusty + mix(mix(gold * .62, coral, smoothstep(.0, .13, high)), mauve, smoothstep(.10, .42, high)) * smoothstep(1.35, .30, high);
        c += gold * exp(-h * 2.2) * .30 * dusty;
        // A few long thin clouds. Their edge takes the light of the sun that is nearly gone.
        vec2 q = vec2(flat1.x * 1.1 + flat1.z * .7, flat1.y * 1.1 - flat1.z * .6);
        vec4 a = texture2D(uNoise, vec2(q.x * .24 + q.y * .13 + uTime * .0010, high * 1.15 + q.y * .10)), b = texture2D(uNoise, vec2(q.x * .55 - q.y * .3 - uTime * .0016, high * 3.4 + a.r * .25));
        float f = a.r * .78 + b.r * .30, sheet = smoothstep(.56, .86, f) * smoothstep(.05, .16, high) * smoothstep(.80, .28, high);
        c = mix(c, c * .62 + gold * .10, sheet * .55); c += mix(coral, gold, .55) * sheet * (1. - sheet) * 1.5 * (.35 + .65 * w) * (1. - .5 * party);
        for (int i = 0; i < ${SPOTS}; i++) { vec3 s = normalize(uSpot[i].xyz); float d = distance(side, s); c += uSpotColor[i] * uSpot[i].w * .05 * exp(-d * d * 9.) * exp(-h * .8) * (1. - party); }
        gl_FragColor = vec4(shadeGrade(c * ${power.toFixed(2)}), 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <dithering_fragment>
      }`,
  }));
  m.renderOrder = -50; return m;
}
