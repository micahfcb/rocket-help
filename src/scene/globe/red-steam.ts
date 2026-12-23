/** Thin warm steam over the hot springs: soft puffs that rise, lean with the breath of the animal, and dissolve. One draw call. */
import { AddEquation, CustomBlending, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, OneFactor, OneMinusSrcAlphaFactor, PlaneGeometry, ShaderMaterial, Vector3, type Matrix4 } from "three";
import { GLOBE_R, type PlaceDef, type Tier } from "../../contract.ts";
import { look, SHADE } from "../shade.ts";
import { BREATH, breathUniforms } from "./breath.ts";
import { randomFrom, step } from "./layout.ts";
import { drawnPoint } from "./shape.ts";

const EACH: Record<Tier, number> = { low: 4, mid: 6, high: 8 };
/** `terraces`: where the basins stand. */
export function createSteam(place: PlaceDef, terraces: Matrix4[], tier: Tier): { mesh: Mesh; dispose(): void } {
  const rnd = randomFrom(19), at: number[] = [], own: number[] = [], p = new Vector3(), n = EACH[tier], put = (q: Vector3, big: number, k: number) => { at.push(q.x, q.y, q.z, big); own.push(k / n + rnd() * 0.08, rnd()); };
  for (const m of terraces) for (let k = 0; k < n; k++) put(p.set((rnd() - 0.5) * 1.3, 0.7, (rnd() - 0.5) * 1.3).applyMatrix4(m), 0.85, k);
  for (const l of place.lakes) for (let k = 0; k < n; k++) { const q = drawnPoint(place, step(l.dir, Math.sqrt(rnd()) * l.angle * GLOBE_R * 0.75, rnd() * 6.283), 0); if (q.length() < GLOBE_R - 0.25) q.setLength(GLOBE_R - 0.25); put(q, 1.25, k); }
  const shape = new InstancedBufferGeometry(), card = new PlaneGeometry(2, 2); shape.index = card.index; shape.setAttribute("position", card.getAttribute("position")); shape.setAttribute("aAt", new InstancedBufferAttribute(new Float32Array(at), 4)); shape.setAttribute("aOwn", new InstancedBufferAttribute(new Float32Array(own), 2)); shape.instanceCount = at.length / 4;
  const mesh = new Mesh(shape, new ShaderMaterial({
    uniforms: { ...look, ...breathUniforms }, transparent: true, depthWrite: false, premultipliedAlpha: true, blending: CustomBlending, blendEquation: AddEquation, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor,
    vertexShader: `${SHADE} ${BREATH} attribute vec4 aAt; attribute vec2 aOwn; varying vec2 vQ; varying vec3 vC, vW; varying vec2 vK;
      void main() {
        vec3 u = normalize(aAt.xyz); float age = fract(uTime * .16 + aOwn.x), grow = aAt.w * mix(.35, 1.25, sqrt(age)), turn = aOwn.y * 6.3 + age * 1.2; if (dot(u, normalize(cameraPosition)) < -.05) { gl_Position = vec4(2., 2., 2., 1.); return; }
        vec3 mid = aAt.xyz + u * (.1 + age * 2.3 * aAt.w) + awayAt(u) * age * age * (.3 + 1.5 * uBreath); vec4 v = viewMatrix * vec4(mid, 1.); v.xy += mat2(cos(turn), sin(turn), -sin(turn), cos(turn)) * position.xy * grow * .8; gl_Position = projectionMatrix * v;
        float party = partyAt(mid), back = pow(max(dot(normalize(cameraPosition - mid), -sunAt(mid)), 0.), 2.); vW = mid; vQ = position.xy; vC = vec3(1., .93, .86) * (sunColorAt(mid, party) * (.10 + .16 * back) + skyLight(u, u, party) * .55 + spotLight(mid, u) * .4); vK = vec2(smoothstep(0., .15, age) * smoothstep(1., .35, age) * smoothstep(2.5, 6., -v.z) * .34, aOwn.y);
      }`,
    fragmentShader: `#define SHADE_FRAGMENT
      ${SHADE} varying vec2 vQ; varying vec3 vC, vW; varying vec2 vK;
      void main() { float d = dot(vQ, vQ), n = texture2D(uNoise, vQ * .16 + vK.y * 9.).r; float a = smoothstep(1., .0, d + (n - .5) * 1.5) * smoothstep(1., .7, d) * vK.x; if (a < .004) discard;
        gl_FragColor = vec4(shadeFinish(vC, vW), a);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        gl_FragColor.rgb *= gl_FragColor.a; }`,
  }));
  mesh.frustumCulled = false; mesh.renderOrder = 16; mesh.name = "steam"; return { mesh, dispose() { shape.dispose(); card.dispose(); (mesh.material as ShaderMaterial).dispose(); } };
}
