/** Dust on its way over the desert: long low veils that run out from the nose of the sleeping animal, stop, and are drawn back. One draw call, on all devices. */
import { AddEquation, CustomBlending, DoubleSide, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, OneFactor, OneMinusSrcAlphaFactor, PlaneGeometry, ShaderMaterial, Vector3 } from "three";
import { GLOBE_R, type Dir, type PlaceDef, type Tier } from "../../contract.ts";
import { backHeight, groundHeight } from "../../sim/ground.ts";
import { look, SHADE } from "../shade.ts";
import { BREATH, breathUniforms } from "./breath.ts";
import { randomFrom } from "./layout.ts";

/** The noise pushes the body of a veil over the sides of its strip. There it must be gone, or the strip shows as a slab with straight edges. */
export const SOFT_EDGE = "float soft(vec2 q) { q = 4. * q * (1. - q); return smoothstep(0., .95, q.y) * smoothstep(0., 1., q.x); }";
const MANY: Record<Tier, number> = { low: 34, mid: 54, high: 76 };
export function createDust(place: PlaceDef, tier: Tier): { mesh: Mesh; update(): void; dispose(): void } {
  const n = MANY[tier], rnd = randomFrom(77), nose = breathUniforms.uNose.value, e = new Vector3(0.02, 1, 0.01).cross(nose).normalize(), f = new Vector3().crossVectors(nose, e), d: Dir = [0, 0, 1];
  const shape = new InstancedBufferGeometry(), strip = new PlaneGeometry(1, 1, 6, 1).translate(0, 0.5, 0), at = new InstancedBufferAttribute(new Float32Array(n * 4), 4), kind = new InstancedBufferAttribute(new Float32Array(n * 3), 3); shape.index = strip.index; shape.setAttribute("position", strip.getAttribute("position")); shape.setAttribute("aAt", at); shape.setAttribute("aKind", kind); shape.instanceCount = n;
  // Each veil keeps its line: an angle around the nose, and where on it it started. More of them run toward the village and the gap.
  const lines = Array.from({ length: n }, (_, i) => { const a = (i * 2.39996) % 6.28318, first = rnd(); kind.setXYZ(i, 3.4 + rnd() * 3.6, 0.7 + rnd() * 0.9, rnd()); return { x: e.x * Math.cos(a) + f.x * Math.sin(a), y: e.y * Math.cos(a) + f.y * Math.sin(a), z: e.z * Math.cos(a) + f.z * Math.sin(a), first, fast: 0.8 + rnd() * 0.5 }; });
  const mesh = new Mesh(shape, new ShaderMaterial({
    uniforms: { ...look, ...breathUniforms }, transparent: true, depthWrite: false, side: DoubleSide, premultipliedAlpha: true, blending: CustomBlending, blendEquation: AddEquation, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor,
    vertexShader: `${SHADE} ${BREATH} attribute vec4 aAt; attribute vec3 aKind; varying vec3 vC, vW; varying vec4 vK;
      void main() {
        vec3 u = aAt.xyz, way = awayAt(u), side = normalize(cross(way, normalize(cameraPosition - u * ${GLOBE_R.toFixed(1)}))); float x = position.x, blow = abs(uBreath);
        // A ribbon along the ground that bends with the ball, stands up a little toward the eye, and rises at its tail.
        vec3 on = normalize(u + way * x * aKind.x * (.7 + .5 * blow) / ${GLOBE_R.toFixed(1)}), up = u; if (dot(side, up) < 0.) side = -side; side = normalize(side + up * .8);
        float wave = sin(x * 5. + aKind.z * 40. + uTime * .9) * .16; vW = on * (${GLOBE_R.toFixed(1)} + aAt.w + .06 + wave * .5 + .10) + side * (position.y - .18) * aKind.y * (.75 + .55 * blow);
        vec3 toEye = cameraPosition - vW; float dist = length(toEye), back = pow(max(dot(toEye / dist, -sunAt(vW)), 0.), 2.), party = partyAt(vW);
        vC = vec3(1., .80, .58) * (sunColorAt(vW, party) * (.27 + .26 * back) + skyLight(u, u, party) * .40);
        // From its end a veil is only a hard line, so it goes. So does all dust near the eye, below.
        vK = vec4(x + .5, position.y, aKind.z, (.10 + .80 * smoothstep(.05, .7, blow)) * smoothstep(.97, .75, abs(dot(way, toEye / dist))) * step(-.2, dot(u, cameraPosition)) * step(0., aAt.w));
        gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.);
      }`,
    fragmentShader: `#define SHADE_FRAGMENT
      ${SHADE} varying vec3 vC, vW; varying vec4 vK;
      ${SOFT_EDGE}
      void main() {
        // Long threads inside one soft body, denser at its front.
        vec4 n = texture2D(uNoise, vec2(vK.x * .38 + vK.z * 7. - uTime * .03, vK.y * .16 + vK.z * 3.)), t = texture2D(uNoise, vec2(vK.x * .30 + vK.z * 3. - uTime * .05, vK.y * .95 + n.g * .12)); float ends = vK.x * (1. - vK.x) * 4., high = vK.y + (n.g - .5) * .45;
        float a = smoothstep(.30, .72, n.r * .62 + n.b * .2 + .22 * ends) * (.45 + 1.1 * smoothstep(.42, .74, t.r)) * smoothstep(0., .6, ends) * smoothstep(.0, .30, high) * smoothstep(1., .38, high); a = .66 * (1. - exp(-a * vK.w * 2.6)) * soft(vK.xy) * smoothstep(8., 20., distance(vW, cameraPosition)); if (a < .004) discard;
        gl_FragColor = vec4(shadeGrade(mix(vC, hazeColor(vW), hazeAt(vW) * .7)), a);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        gl_FragColor.rgb *= gl_FragColor.a;
      }`,
  }));
  mesh.frustumCulled = false; mesh.renderOrder = 17; mesh.name = "dust";
  return {
    mesh,
    update() {
      const gone = breathUniforms.uDrift.value / GLOBE_R;
      for (let i = 0; i < n; i++) {
        // From the nose to the other side of the ball, then again. The way is a little shorter than half around, so that no veil gathers at the end.
        const l = lines[i], far = 0.16 + ((((l.first * 2.6 + gone * l.fast) % 2.6) + 2.6) % 2.6), c = Math.cos(far), s = Math.sin(far); d[0] = nose.x * c + l.x * s; d[1] = nose.y * c + l.y * s; d[2] = nose.z * c + l.z * s;
        at.setXYZW(i, d[0], d[1], d[2], backHeight(place, d) > 0.4 ? -1 : Math.max(0, groundHeight(place, d)));
      }
      at.needsUpdate = true;
    },
    dispose() { shape.dispose(); strip.dispose(); mesh.material instanceof ShaderMaterial && mesh.material.dispose(); },
  };
}
