/**
 * Smoke of the orange city, one draw call: warm steam from many chimneys, lit from below, and a few puffs that other files switch on: dark smoke from a washing line before the fire jumps,
 * and thin smoke over the curtain that hides the fire.
 */
import { AddEquation, CustomBlending, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, OneFactor, OneMinusSrcAlphaFactor, PlaneGeometry, ShaderMaterial, type Vector3 } from "three";
import type { Tier } from "../../contract.ts";
import { look, SHADE } from "../shade.ts";
import { randomFrom } from "./layout.ts";

const EACH: Record<Tier, number> = { low: 5, mid: 7, high: 9 };
/** Places that smoke only now and then. Each has a line from a to b along which its puffs begin. */
export type Vent = { /** `size`: metres of a puff, when it changes. */ set(a: Vector3, b: Vector3, amount: number, size?: number): void };
export type Smoke = { mesh: Mesh; vents: Vent[]; flush(): void; dispose(): void };

/** `size` of a puff in metres for each vent, and how dark it is, 0 to 1. */
export function createChimneySmoke(chimneys: Vector3[], vents: { size: number; dark: number; puffs: number }[], tier: Tier): Smoke {
  const rnd = randomFrom(29), n = EACH[tier], total = chimneys.length * n + vents.reduce((a, v) => a + v.puffs, 0), at = new Float32Array(total * 4), own = new Float32Array(total * 4); let i = 0;
  const put = (x: number, y: number, z: number, size: number, phase: number, dark: number, amount: number) => { at.set([x, y, z, size], i * 4); own.set([phase, rnd(), dark, amount], i * 4); i++; };
  for (const c of chimneys) { const big = 0.75 + rnd() * 0.45, start = rnd(); for (let k = 0; k < n; k++) put(c.x, c.y, c.z, 0.85 * big, start + k / n, 0, 0.62 + 0.3 * rnd()); }
  const from = i, first: number[] = []; for (const v of vents) { first.push(i); for (let k = 0; k < v.puffs; k++) put(0, 0, 0, v.size, k / v.puffs + rnd() * 0.05, v.dark, 0); }
  const shape = new InstancedBufferGeometry(), card = new PlaneGeometry(2, 2), aAt = new InstancedBufferAttribute(at, 4), aOwn = new InstancedBufferAttribute(own, 4); shape.index = card.index; shape.setAttribute("position", card.getAttribute("position")); shape.setAttribute("aAt", aAt); shape.setAttribute("aOwn", aOwn); shape.instanceCount = total;
  const mesh = new Mesh(shape, new ShaderMaterial({
    uniforms: look, transparent: true, depthWrite: false, premultipliedAlpha: true, blending: CustomBlending, blendEquation: AddEquation, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor,
    vertexShader: `${SHADE} attribute vec4 aAt, aOwn; varying vec2 vQ; varying vec3 vC, vFoot, vW; varying vec3 vK;
      void main() {
        if (aOwn.w < .01 || dot(aAt.xyz, cameraPosition) < 0.) { gl_Position = vec4(2., 2., 2., 1.); return; } vec3 u = normalize(aAt.xyz);
        float dark = aOwn.z, age = fract(uTime * mix(.115, .42, dark) + aOwn.x), size = aAt.w, grow = size * mix(mix(.20, .42, step(.95, dark)), 1., sqrt(age)), turn = aOwn.y * 6.3 + age * 1.4; vec3 wind = normalize(cross(vec3(.31, .85, .42), u));
        vec3 mid = aAt.xyz + u * (age * mix(3.1, 1.5, dark) * mix(1., size * 2.2, dark)) + wind * (age * age * mix(1.5, .25, dark) + .10 * sin(uTime * .7 + aOwn.x * 20. + age * 5.) * age); vec4 v = viewMatrix * vec4(mid, 1.);
        v.xy += mat2(cos(turn), sin(turn), -sin(turn), cos(turn)) * position.xy * grow; gl_Position = projectionMatrix * v; vW = mid; float party = partyAt(mid);
        // Warm at the pot, blue above the roofs, and rose where the last light of the sky still reaches.
        vC = mix(skyLight(u, u, party) * .62 + vec3(.10, .07, .12), vec3(.030, .026, .030) + skyLight(u, u, party) * .05, dark); float soot = smoothstep(.85, 1., dark); /* 1: a line that is about to burn. Black smoke, with a red foot. */ vFoot = mix(vec3(1.7, .72, .22) * exp(-age * mix(4.2, 5., dark)) * mix(1., .8, dark), vec3(1.1, .14, .03) * exp(-age * 20.), soot) + spotLight(mid, u) * mix(.25, mix(.5, .05, soot), dark);
        vQ = position.xy; vK = vec3(smoothstep(0., .08, age) * smoothstep(1., mix(.25, .5, dark), age) * smoothstep(3., 6.5, -v.z) * aOwn.w * mix(.55, mix(.85, 1.25, soot), dark), aOwn.y, (viewMatrix * vec4(u, 0.)).x * 0. + cos(turn)); 
      }`,
    fragmentShader: `#define SHADE_FRAGMENT
      ${SHADE} varying vec2 vQ; varying vec3 vC, vFoot, vW; varying vec3 vK;
      void main() { float d = dot(vQ, vQ), n = texture2D(uNoise, vQ * .24 + vK.y * 9.).r, soft = max(0., 1. - d); float a = soft * sqrt(soft) * smoothstep(.22, .72, n * .75 + soft * .42) * 1.15 * vK.x; if (a < .004) discard;
        gl_FragColor = vec4(shadeFinish(vC * (.75 + .5 * n) + vFoot * (.5 + n), vW), a);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        gl_FragColor.rgb *= gl_FragColor.a; }`,
  }));
  mesh.frustumCulled = false; mesh.renderOrder = 16; mesh.name = "smoke"; let dirty = false;
  return {
    mesh, vents: vents.map((v, k) => ({ set(a, b, amount, size = v.size) { for (let p = 0; p < v.puffs; p++) { const j = first[k] + p, t = v.puffs > 1 ? ((p * 0.618) % 1) : 0.5; if (amount <= 0.01 && own[j * 4 + 3] <= 0.01) continue; dirty = true; at[j * 4] = a.x + (b.x - a.x) * t; at[j * 4 + 1] = a.y + (b.y - a.y) * t; at[j * 4 + 2] = a.z + (b.z - a.z) * t; at[j * 4 + 3] = size; own[j * 4 + 3] = amount; } } })),
    flush() { if (!dirty) return; dirty = false; for (const x of [aAt, aOwn]) { x.clearUpdateRanges(); x.addUpdateRange(from * 4, (total - from) * 4); x.needsUpdate = true; } },
    dispose() { shape.dispose(); card.dispose(); (mesh.material as ShaderMaterial).dispose(); },
  };
}
