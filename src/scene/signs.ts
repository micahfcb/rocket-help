/** Short signs in the world: the ring on what the player tapped, the golden crack of a hit on the boss, and the wind of a blade that missed. */
import { AdditiveBlending, Mesh, PlaneGeometry, ShaderMaterial, Vector3, type Camera } from "three";
import type { V3 } from "../contract.ts";
import { look } from "./shade.ts";

const card = (name: string, order: number, fragmentShader: string, uniforms: Record<string, { value: unknown }>) => {
  const mesh = new Mesh(new PlaneGeometry(2, 2), new ShaderMaterial({ uniforms: { uTime: look.uTime, ...uniforms }, transparent: true, depthWrite: false, depthTest: false, blending: AdditiveBlending, toneMapped: false, fragmentShader,
    vertexShader: "varying vec2 vQ; void main() { vQ = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }" }));
  mesh.name = name; mesh.renderOrder = order; mesh.frustumCulled = false; mesh.visible = false; return mesh;
};

export type Ring = { mesh: Mesh; /** `n`: the ground there, or null for a thing that floats. `r`: metres. */ update(at: V3 | null, n: V3 | null, r: number, camera: Camera, dt: number): void };
/** It jumps on the target, closes around it, and stays until the rocket has done its work there. */
export function createRing(): Ring {
  const u = { uShow: { value: 0 }, uAge: { value: 0 } }, last = new Vector3(1e9, 0, 0), n1 = new Vector3(), Z = new Vector3(0, 0, 1), p = new Vector3();
  const mesh = card("goal", 26, `varying vec2 vQ; uniform float uTime, uShow, uAge;
    void main() {
      float r = length(vQ), a = atan(vQ.y, vQ.x) / 6.28318, w = fwidth(r) + .01, wide = .74 + .035 * sin(uTime * 6.);
      // A thick golden ring with a pale core, four arrow tips that point in, and one wave right after the tap.
      float ring = smoothstep(.075 + w, .03, abs(r - wide)), core = smoothstep(.028 + w, .008, abs(r - wide)), soft = exp(-pow((r - wide) * 6., 2.)) * .35;
      float q = (fract(a * 4. + uTime * .12) - .5) / 4. * 6.28318 * r, tip = smoothstep(.02, -.02, abs(q) - (r - .80) * .8) * step(.80, r) * smoothstep(.985, .95, r);
      float wave = smoothstep(.09, .0, abs(r - uAge * 1.6)) * max(0., 1. - uAge * 1.7);
      gl_FragColor = vec4((vec3(1.7, .95, .10) * (ring + tip + soft) + vec3(1.2, 1.1, .8) * (core + wave)) * uShow, 1.);
    }`, u);
  let size = 1;
  return {
    mesh,
    update(at, n, r, camera, dt) {
      u.uAge.value += dt;
      if (at) { p.set(...at); if (p.distanceTo(last) > 1.2) u.uAge.value = 0; last.copy(p); size = r; }
      u.uShow.value += ((at ? 1 : 0) - u.uShow.value) * (1 - Math.exp(-(at ? 22 : 7) * dt)); mesh.visible = u.uShow.value > 0.01; if (!mesh.visible) { last.setX(1e9); return; }
      const k = Math.min(1, u.uAge.value / 0.28), far = camera.position.distanceTo(last); // never smaller than a finger can see
      mesh.scale.setScalar(Math.max(size, far * 0.055) * (1 + 0.9 * (1 - k) ** 3));
      if (n) { n1.set(...n).normalize(); mesh.quaternion.setFromUnitVectors(Z, n1); mesh.position.copy(last).addScaledVector(n1, 0.25); } else { mesh.quaternion.copy(camera.quaternion); mesh.position.copy(last); }
    },
  };
}

export type Crack = { mesh: Mesh; start(at: V3, size: number): void; update(camera: Camera, dt: number): void };
/** Zigzag lines of light burst from the hit. Nothing that hurts the player looks like this. */
export function createCrack(): Crack {
  const u = { uAge: { value: 9 }, uSeed: { value: 0 } };
  const mesh = card("crack", 27, `varying vec2 vQ; uniform float uAge, uSeed;
    float hash(float x) { return fract(sin(x * 91.7 + uSeed) * 4375.5); }
    void main() {
      float r = length(vQ), a = atan(vQ.y, vQ.x) / 6.28318 + .5, open = min(1., uAge / .09), fade = smoothstep(.85, .3, uAge), light = 0.;
      // Nine main lines, each with its own zigzag and length.
      for (int i = 0; i < 3; i++) {
        float n = i == 0 ? 9. : i == 1 ? 7. : 13., cell = floor(a * n), bend = (abs(fract(r * (3.5 + float(i))+ hash(cell + float(i) * 31.)) - .5) - .25) * .42, x = fract(a * n) - .5 + bend * (.4 + hash(cell + 7.)), d = abs(x) / n * 6.28318 * r;
        float reach = open * (i == 2 ? .5 : .6 + .38 * hash(cell + float(i) * 17. + 3.)), w = .036 * (1. - r / max(reach, .01));
        light += smoothstep(w + .012, w * .3, d) * step(r, reach);
      }
      float flash = exp(-r * r * 9.) * smoothstep(.22, 0., uAge) * 2., ring = smoothstep(.06, 0., abs(r - uAge * 2.6)) * smoothstep(.4, .1, uAge);
      gl_FragColor = vec4((vec3(3.2, 2., .45) * min(light, 1.3) + vec3(2.4, 1.9, 1.) * flash + vec3(2.2, 1.4, .3) * ring) * fade, 1.);
    }`, u);
  return {
    mesh,
    start(at, size) { u.uAge.value = 0; u.uSeed.value = (u.uSeed.value + 1.37) % 10; mesh.position.set(...at); mesh.scale.setScalar(size); mesh.visible = true; },
    update(camera, dt) { u.uAge.value += dt; mesh.visible = u.uAge.value < 0.86; if (mesh.visible) mesh.quaternion.copy(camera.quaternion); },
  };
}

export type Whoosh = { mesh: Mesh; start(at: V3, size: number, side: number): void; update(camera: Camera, dt: number): void };
/** The wind of a blade that goes past: a pale crescent that runs from above to below and tears into threads. */
export function createWhoosh(): Whoosh {
  const u = { uAge: { value: 9 }, uSide: { value: 1 } };
  const mesh = card("whoosh", 25, `varying vec2 vQ; uniform float uAge, uSide;
    void main() {
      vec2 q = vec2(vQ.x * uSide + .55, vQ.y); float r = length(q), a = atan(q.y, q.x), t = uAge / .16, along = (1.15 - a) / 2.3, front = min(t, 1.);
      float body = smoothstep(front, front - .06, along) * smoothstep(front - 1.1 - max(t - 1., 0.) * -.8, front, along + .25) * step(0., along) * smoothstep(1.02, .9, along), wide = .16 * sin(clamp(along, 0., 1.) * 3.1416), d = (r - .98) / max(wide, .001);
      float edge = smoothstep(1., .75, d) * smoothstep(-1., .6, d), lines = .55 + .45 * sin(r * 90. + a * 3.), fade = smoothstep(.46, .12, uAge);
      gl_FragColor = vec4((vec3(.55, .95, 1.) * edge * lines + vec3(1.2, 1.4, 1.4) * smoothstep(.22, .0, abs(d - .55))) * body * fade, 1.);
    }`, u);
  return {
    mesh,
    start(at, size, side) { u.uAge.value = 0; u.uSide.value = side; mesh.position.set(...at); mesh.scale.setScalar(size); mesh.visible = true; },
    update(camera, dt) { mesh.visible = u.uAge.value < 0.46; if (mesh.visible) mesh.quaternion.copy(camera.quaternion); u.uAge.value += dt; },
  };
}
