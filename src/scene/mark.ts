/** The mark on the ground where the water will land. Quiet white in general, gold when it lies on something that counts. */
import { AdditiveBlending, Color, Mesh, PlaneGeometry, ShaderMaterial, Vector3 } from "three";
import type { Jet } from "../contract.ts";
import { look } from "./shade.ts";

export type Mark = { mesh: Mesh; update(jet: Jet, globe: boolean, dt: number, /** False while nobody aims: at a landing, a hatching egg, a party. */ aims: boolean): void };

export function createMark(): Mark {
  const u = { uTime: look.uTime, uColor: { value: new Color() }, uShow: { value: 0 }, uOn: { value: 0 } }, white = new Color("#cfe6ff"), gold = new Color("#ffc21a").multiplyScalar(1.7);
  const mesh = new Mesh(new PlaneGeometry(2.6, 2.6), new ShaderMaterial({
    uniforms: u, transparent: true, depthWrite: false, blending: AdditiveBlending, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8,
    vertexShader: "varying vec2 vQ; void main() { vQ = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }",
    // A ring with four gaps that turns slowly, and a small dot. On a target it draws together.
    fragmentShader: `varying vec2 vQ; uniform vec3 uColor; uniform float uTime, uShow, uOn;
      void main() { float r = length(vQ), a = atan(vQ.y, vQ.x) + uTime * .5, w = fwidth(r) + .012, wide = mix(1.02, .84 + .05 * sin(uTime * 6.), uOn);
        float gap = smoothstep(.25, .33, abs(fract(a / 1.5708) - .5) * 2. * .6 + .12), ring = smoothstep(.045 + w, .045, abs(r - wide)) * gap;
        float dot1 = smoothstep(.085 + w, .085, r), soft = exp(-pow((r - wide) * 5., 2.)) * .16;
        gl_FragColor = vec4(uColor * (ring + dot1 * .8 + soft) * uShow, 1.); }`,
  }));
  mesh.renderOrder = 19; mesh.frustumCulled = false; mesh.name = "mark";
  const at = new Vector3(), n = new Vector3(), Z = new Vector3(0, 0, 1);
  return {
    mesh,
    update(jet, globe, dt, aims) {
      const show = jet.aim && aims ? (jet.on ? 0.25 : 0.62) : 0; u.uShow.value += (show - u.uShow.value) * (1 - Math.exp(-10 * dt)); u.uOn.value += ((jet.aimOn ? 1 : 0) - u.uOn.value) * (1 - Math.exp(-12 * dt));
      mesh.visible = u.uShow.value > 0.01; if (!jet.aim) return;
      at.set(...jet.aim); if (jet.hit) n.set(...jet.hit); else if (globe) n.copy(at).normalize(); else n.set(0, 1, 0);
      mesh.position.copy(at).addScaledVector(n, 0.12); mesh.quaternion.setFromUnitVectors(Z, n.normalize()); u.uColor.value.copy(white).lerp(gold, u.uOn.value);
    },
  };
}
