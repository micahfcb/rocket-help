/** The sky over the ice planet: thin air, a band of dawn over the horizon, and the aurora. One draw call for the sky around the globe. */
import { AdditiveBlending, BackSide, Mesh, ShaderMaterial, SphereGeometry, Vector4 } from "three";
import { GLOBE_R } from "../../contract.ts";
import { AURORA } from "../aurora.ts";
import { look, SHADE, SPOTS } from "../shade.ts";

/** `ball`: another ball than the globe, middle and radius, for the backdrop of the boss. `high`: how far the aurora reaches up, in radians. */
export function createIceAir(ball = new Vector4(0, 0, 0, GLOBE_R), high = 0.24, /** Without a picture of real light values (low) the glow adds up faster. */ power = 1): Mesh<SphereGeometry, ShaderMaterial> {
  const m = new Mesh(new SphereGeometry(ball.w === GLOBE_R ? GLOBE_R * 5 : 180, 24, 16), new ShaderMaterial({
    uniforms: { ...look, uBig: { value: ball }, uHigh: { value: high } }, side: BackSide, transparent: true, depthWrite: false, blending: AdditiveBlending, dithering: true,
    vertexShader: "varying vec3 vW; void main() { vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }",
    fragmentShader: `#define SHADE_FRAGMENT
      #include <common>
      #include <dithering_pars_fragment>
      ${SHADE} ${AURORA} varying vec3 vW;
      uniform vec4 uBig; uniform float uHigh;
      void main() {
        // All in the space of the ball, in units of the globe.
        float unit = ${GLOBE_R}. / uBig.w; vec3 cam = (cameraPosition - uBig.xyz) * unit, rd = normalize(vW - cameraPosition), near = cam - rd * dot(cam, rd), side = normalize(near), up = normalize(cam); float far = length(cam), h = max(length(near) - ${GLOBE_R}., 0.);
        if (dot(rd, up) > 0.) h = max(h, far - ${GLOBE_R}.);
        float party = partyAt(side * ${GLOBE_R}.), e = acos(clamp(dot(rd, -up), -1., 1.)) - asin(min(${GLOBE_R}. / far, 1.));
        vec3 sun = uGlobe > .5 ? sunAt(side * ${GLOBE_R}.) : vec3(-.62, .1, -.78), flat1 = normalize(rd - up * dot(rd, up)); float warm = .5 + .5 * dot(flat1, normalize(sun - up * dot(sun, up)));
        if (uGlobe < .5) warm = smoothstep(.93, 1.02, warm) * .9 + .1;
        // Dawn is a thin line on the ground, ivory toward the sun, turquoise on the other side. Over it the air is a clear blue-green: ivory there turns grey beside the aurora.
        vec3 band = mix(vec3(.10, .42, .55), vec3(1.08, .72, .44), smoothstep(.35, 1., warm)), haze = mix(vec3(.05, .25, .42), vec3(.02, .20, .30), smoothstep(.5, 1., warm)), wide = vec3(.03, .30, .38);
        // After the party has come it is blue dusk with a last line of rose.
        band = mix(band, mix(vec3(.07, .16, .52), vec3(.78, .28, .30), smoothstep(.45, 1., warm)), party); haze = mix(haze, vec3(.035, .075, .26), party);
        wide = mix(wide, band, max(party, .12)); vec3 c = band * exp(-h * 1.5) * .75 + wide * exp(-h * .42) * .30 + haze * exp(-h * .16) * .50;
        c += auroraAt(rd, up, e, uHigh) * smoothstep(.0, .05, e) * (uGlobe > .5 ? smoothstep(3., 1.2, far / ${GLOBE_R}.) * (.46 + .5 * party) : .62);
        for (int i = 0; i < ${SPOTS}; i++) { vec3 s = normalize(uSpot[i].xyz); float a = distance(side, s); c += uSpotColor[i] * uSpot[i].w * .05 * exp(-a * a * 9.) * exp(-h * .8) * (1. - party); }
        gl_FragColor = vec4(shadeGrade(c * ${power.toFixed(2)}), 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <dithering_fragment>
      }`,
  }));
  m.renderOrder = -50; return m;
}
