/** Soft cool shade in the air behind the rocket. In an arena of cream and gold it keeps the small cream rocket apart from the ground, the haze and the body of the boss. One draw call, and nothing in front of the rocket gets darker. */
import { AddEquation, Color, CustomBlending, Mesh, OneFactor, OneMinusSrcAlphaFactor, PlaneGeometry, ShaderMaterial, Vector3, type Camera } from "three";
import { look, SHADE } from "./shade.ts";

export type Veil = { mesh: Mesh; /** `power` 0 to 1 is how much of the light behind it goes away in the middle. */ set(color: string, power: number): void; update(at: Vector3, camera: Camera, on: boolean): void };
/** Half its size, and how far behind the middle of the rocket it stands, in metres. */
const SIZE = 3.6, BEHIND = 1.5;

export function createVeil(): Veil {
  const u = { ...look, uTint: { value: new Color() }, uPower: { value: 0 } }, away = new Vector3();
  const mesh = new Mesh(new PlaneGeometry(2 * SIZE, 2 * SIZE), new ShaderMaterial({
    uniforms: u, transparent: true, depthWrite: false, dithering: true, premultipliedAlpha: true, blending: CustomBlending, blendEquation: AddEquation, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor,
    vertexShader: `varying vec2 vQ; void main() { vQ = position.xy / ${SIZE.toFixed(2)}; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
    fragmentShader: `#define SHADE_FRAGMENT
      ${SHADE} varying vec2 vQ; uniform vec3 uTint; uniform float uPower;
      void main() {
        float r = length(vQ); if (r > 1.) discard;
        float k = 1. - smoothstep(.12, 1., r); k *= k * uPower; gl_FragColor = vec4(shadeGrade(uTint), 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        gl_FragColor = vec4(gl_FragColor.rgb * k, k);
      }`,
  }));
  mesh.name = "veil"; mesh.frustumCulled = false; mesh.renderOrder = -6; mesh.visible = false;
  return {
    mesh,
    set(color, power) { u.uTint.value.set(color); u.uPower.value = power; },
    update(at, camera, on) { mesh.visible = on && u.uPower.value > 0; if (!mesh.visible) return; mesh.position.copy(at).add(away.copy(at).sub(camera.position).normalize().multiplyScalar(BEHIND)); mesh.quaternion.copy(camera.quaternion); },
  };
}
