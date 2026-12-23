/** The sky over the red planet: gold and rose dust on the horizon, long clouds that burn from below, plum above. One draw call. */
import { AdditiveBlending, BackSide, Mesh, ShaderMaterial, SphereGeometry, type Vector4 } from "three";
import { GLOBE_R } from "../../contract.ts";
import { look, SHADE, SPOTS } from "../shade.ts";
import { breathUniforms } from "./breath.ts";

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

/** Behind the boss: the last light of the day over the edge of the planet, and long rays like the lights of a stage. `ball`: middle and radius of the planet there. */
export function createDuskAir(ball: Vector4, power = 1): Mesh<SphereGeometry, ShaderMaterial> {
  const m = new Mesh(new SphereGeometry(180, 24, 16), new ShaderMaterial({
    uniforms: { ...look, uBig: { value: ball } }, side: BackSide, transparent: true, depthWrite: false, blending: AdditiveBlending, dithering: true,
    vertexShader: "varying vec3 vW; void main() { vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }",
    fragmentShader: `#define SHADE_FRAGMENT
      #include <common>
      #include <dithering_pars_fragment>
      ${SHADE} varying vec3 vW; uniform vec4 uBig;
      void main() {
        vec3 to = uBig.xyz - cameraPosition, rd = normalize(vW - cameraPosition); float far = length(to), e = acos(clamp(dot(rd, to / far), -1., 1.)) - asin(min(uBig.w / far, 1.)), high = max(e, 0.);
        // The sun went down a little to the right of the middle.
        vec3 sun = normalize(vec3(.10, -.12, -1.)); vec2 off = rd.xy / max(-rd.z, .05) - sun.xy / -sun.z; float away = length(off), way = atan(off.x, off.y), w = exp(-away * away * 3.4);
        vec3 c = mix(vec3(.46, .13, .075), vec3(1.25, .48, .12), w) * exp(-high * 13.) * .55 + mix(vec3(.20, .055, .085), vec3(.46, .13, .095), w) * exp(-high * 4.2) * .48 + vec3(.060, .026, .075) * exp(-high * 1.2);
        vec4 n = texture2D(uNoise, vec2(way * .42 + uTime * .0035, .31)), b = texture2D(uNoise, vec2(way * .95 - uTime * .005, .77)); float ray = smoothstep(.40, .78, n.r * .62 + b.r * .42) * smoothstep(0., .25, high + .02) * exp(-away * 1.5);
        c += vec3(.95, .38, .16) * ray * .34 * smoothstep(1.9, .5, abs(way));
        vec4 d = texture2D(uNoise, vec2(rd.x * .55 + uTime * .0012, high * 2.6 + rd.x * .12)); float cloud = smoothstep(.52, .80, d.r) * smoothstep(.04, .14, high) * smoothstep(.62, .22, high); c = mix(c, c * .55, cloud * .5) + mix(vec3(.30, .09, .10), vec3(.95, .38, .13), w) * cloud * (1. - cloud) * .9;
        gl_FragColor = vec4(shadeGrade(c * ${power.toFixed(2)}), 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <dithering_fragment>
      }`,
  }));
  m.renderOrder = -50; m.name = "dusk"; return m;
}
