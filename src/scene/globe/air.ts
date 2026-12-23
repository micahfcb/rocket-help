/** The thin air of a small planet: a glow around its edge, brighter toward the sun and warm above fires. */
import { AdditiveBlending, BackSide, Mesh, ShaderMaterial, SphereGeometry } from "three";
import { GLOBE_R } from "../../contract.ts";
import { look, SHADE, SPOTS } from "../shade.ts";

export function createAir(): Mesh<SphereGeometry, ShaderMaterial> {
  const m = new Mesh(new SphereGeometry(GLOBE_R * 1.42, 48, 32), new ShaderMaterial({
    uniforms: look, side: BackSide, transparent: true, depthWrite: false, blending: AdditiveBlending,
    vertexShader: "varying vec3 vW; void main() { vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }",
    fragmentShader: `#define SHADE_FRAGMENT
      ${SHADE} varying vec3 vW;
      void main() {
        // How close the view ray passes to the planet's middle.
        vec3 rd = normalize(vW - cameraPosition), near = cameraPosition - rd * dot(cameraPosition, rd);
        float h = length(near) - ${GLOBE_R}.; vec3 side = normalize(near);
        float party = partyAt(side * ${GLOBE_R}.), k = exp(-max(h, 0.) * .95) * .75 + exp(-max(h, 0.) * .36) * .2;
        k *= smoothstep(${(GLOBE_R * 0.42).toFixed(2)}, ${(GLOBE_R * 0.25).toFixed(2)}, h);
        vec3 cool = mix(vec3(.10, .20, .62), vec3(.34, .55, .85), party), c = cool * k * (.45 + .75 * smoothstep(-.6, .8, dot(side, uSun)));
        // Smoke and light above the fires.
        for (int i = 0; i < ${SPOTS}; i++) { vec3 s = normalize(uSpot[i].xyz); float a = distance(side, s); c += uSpotColor[i] * uSpot[i].w * .055 * exp(-a * a * 9.) * k * (1. - party); }
        gl_FragColor = vec4(shadeGrade(c), 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  }));
  m.renderOrder = -50; return m;
}
