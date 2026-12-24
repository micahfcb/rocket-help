/** The shadows of the children on the race planet. They run together for the party, so their shadows cannot be painted into the sand: one draw call of soft dark spots goes with them. */
import { CustomBlending, DynamicDrawUsage, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, PlaneGeometry, ShaderMaterial, SrcColorFactor, ZeroFactor, type Vector3 } from "three";
import { look, SHADE } from "../shade.ts";

/** Metres: how wide a child is, how long its shadow may get, and how far the spot is pulled to the eye, over the small waves of the sand. */
const WIDE = 0.5, LONG = 1.7, PULL = 0.16;

export function createFeet(count: number): { mesh: Mesh; set(i: number, at: Vector3): void; dispose(): void } {
  const quad = new PlaneGeometry(2, 2), shape = new InstancedBufferGeometry(), at = new InstancedBufferAttribute(new Float32Array(count * 3), 3).setUsage(DynamicDrawUsage); shape.index = quad.index; shape.setAttribute("position", quad.getAttribute("position")); shape.setAttribute("aAt", at); shape.instanceCount = count;
  // It multiplies what is behind it, so it is as dark on a weak tablet as with glow. White changes nothing.
  const paint = new ShaderMaterial({
    uniforms: look, transparent: true, depthWrite: false, blending: CustomBlending, blendSrc: ZeroFactor, blendDst: SrcColorFactor,
    vertexShader: `${SHADE} attribute vec3 aAt; varying vec2 vP; varying float vLong;
      void main() {
        vec3 u = normalize(aAt), sun = normalize(sunAt(aAt)); float high = max(dot(sun, u), .2); vec3 flat1 = sun - u * dot(sun, u), away = length(flat1) > .02 ? -normalize(flat1) : normalize(cross(u, vec3(.3, .5, .8))), side = cross(away, u);
        vLong = clamp(.95 * length(flat1) / high, .1, ${LONG.toFixed(2)}); float half1 = ${WIDE.toFixed(2)} + vLong * .5 + .25, wide = ${(WIDE + 0.25).toFixed(2)};
        vP = vec2(position.x * wide, position.y * half1 + vLong * .5); vec3 w = aAt + u * .05 + side * vP.x + away * vP.y; w += normalize(cameraPosition - w) * ${PULL.toFixed(2)}; gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.);
      }`,
    fragmentShader: `varying vec2 vP; varying float vLong;
      void main() {
        // A rounded stroke from the feet to the head: hard and dark at the feet, soft and pale at the end.
        float k = clamp(vP.y / max(vLong, .01), 0., 1.), d = length(vec2(vP.x, vP.y - k * vLong)), soft = mix(.12, .30, k), a = smoothstep(${WIDE.toFixed(2)} * .86 + soft * .5, ${WIDE.toFixed(2)} * .86 - soft, d) * mix(.96, .72, k); if (a < .004) discard;
        // With glow the light is squeezed after this, and the same shadow would look pale: it is darker there.
        vec3 dark = linearToOutputTexel(vec4(.5)).r > .6 ? vec3(.19, .145, .34) : vec3(.085, .070, .165); gl_FragColor = vec4(mix(vec3(1.), dark, a), 1.);
        #include <colorspace_fragment>
      }`,
  }), mesh = new Mesh(shape, paint);
  mesh.name = "feet"; mesh.frustumCulled = false; mesh.renderOrder = 2;
  return { mesh, set(i, p) { at.setXYZ(i, p.x, p.y, p.z); at.needsUpdate = true; }, dispose() { shape.dispose(); quad.dispose(); paint.dispose(); } };
}
