/** Water and steam that stand over the geysers for a moment. One draw call for all. */
import { AddEquation, CustomBlending, DoubleSide, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, OneFactor, OneMinusSrcAlphaFactor, PlaneGeometry, ShaderMaterial, Vector3, type Matrix4 } from "three";
import type { LevelState } from "../../contract.ts";
import { look, SHADE } from "../shade.ts";

/** Metres of a geyser that stands at 1. */
const TALL = 7.5, MOUTH = 0.66;
export function createGeysers(at: Matrix4[]): { mesh: Mesh; update(state: LevelState, dt: number): void; dispose(): void } {
  const shape = new InstancedBufferGeometry(), strip = new PlaneGeometry(2, 1, 1, 14).translate(0, 0.5, 0), root = new Float32Array(Math.max(1, at.length) * 3), high = new InstancedBufferAttribute(new Float32Array(Math.max(1, at.length)), 1), v = new Vector3();
  shape.index = strip.index; shape.setAttribute("position", strip.getAttribute("position")); at.forEach((m, i) => v.set(0, MOUTH - 0.1, 0).applyMatrix4(m).toArray(root, i * 3)); shape.setAttribute("aRoot", new InstancedBufferAttribute(root, 3)); shape.setAttribute("aHigh", high); shape.instanceCount = at.length;
  const mesh = new Mesh(shape, new ShaderMaterial({
    uniforms: look, transparent: true, depthWrite: false, side: DoubleSide, premultipliedAlpha: true, blending: CustomBlending, blendEquation: AddEquation, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor,
    vertexShader: `${SHADE} attribute vec3 aRoot; attribute float aHigh; varying vec3 vQ, vL, vW, vC; varying float vHigh, vBoil;
      void main() {
        vBoil = smoothstep(.0, .05, aHigh) * smoothstep(.34, .22, aHigh); vec3 up = normalize(aRoot), eye = normalize(cameraPosition - aRoot), side = normalize(cross(up, eye)); float h = position.y, tall = .5 + ${TALL.toFixed(1)} * aHigh, wide = .9 + 1.9 * h * h * aHigh + .5 * aHigh; tall = mix(tall, 3.6, vBoil); wide = mix(wide, 2.1, vBoil);
        vW = aRoot + (eye * .45 - up * .30) * vBoil + up * h * tall + side * position.x * wide + normalize(cross(up, vec3(.2, .9, .35))) * h * h * aHigh * .7;
        vec3 sun = sunAt(vW); vL = vec3(dot(side, sun), dot(up, sun), dot(eye, sun)); vQ = vec3(position.x * wide, h * tall, h); vHigh = aHigh; vC = sunColorAt(vW, partyAt(vW));
        gl_Position = aHigh < .01 ? vec4(2., 2., 2., 1.) : projectionMatrix * viewMatrix * vec4(vW, 1.);
      }`,
    fragmentShader: `#define SHADE_FRAGMENT
      ${SHADE} varying vec3 vQ, vL, vW, vC; varying float vHigh, vBoil;
      void main() {
        float h = vQ.z, x = vQ.x, froth = 0.; vec4 a = texture2D(uNoise, vec2(x * .16, vQ.y * .10 - uTime * .75)), b = texture2D(uNoise, vec2(x * .34 + .3, vQ.y * .17 - uTime * 1.05));
        float n = a.r * .6 + b.g * .5, body = .28 + .16 * h + 1.05 * h * h * vHigh, off = abs(x) + (n - .55) * (.35 + .9 * h);
        // A tight white jet that breaks into spray at the top, and thin steam around it.
        float jet = smoothstep(body, body * .45, off) * smoothstep(1., .82 - .3 * n, h), crown = exp(-dot(vec2(x * .75, (h - .82) * 3.2), vec2(x * .75, (h - .82) * 3.2)) * 1.6) * smoothstep(.35, .7, n) * smoothstep(.3, .8, vHigh), mist = exp(-x * x * 1.1) * smoothstep(1., .55, h) * smoothstep(.25, .8, a.r) * .32;
        // Before it jumps the water boils up in a dome, and drops hop out of it.
        if (vBoil > .01) {
          float k = vHigh * 5., y = vQ.y, wob = x + .05 * sin(y * 9. - uTime * 14.), dome = .12 + (.30 + .95 * k) * sqrt(max(1. - wob * wob * 4.2, 0.)) + (.07 * sin(x * 13. + uTime * 19.) + .05 * sin(x * 23. - uTime * 27.)) * k, water = smoothstep(dome + .05, dome - .05, y) * smoothstep(.50, .46, abs(wob)) * smoothstep(-.02, .06, y - .10 + x * x * .4), foam = max(smoothstep(.26, .02, abs(y - dome + .05)), smoothstep(.55, .8, b.g) * .8), hop = 0.;
          for (int i = 0; i < 2; i++) { float grid = x * (i == 0 ? 3.1 : 4.3) + float(i) * .4, c = floor(grid), r1 = fract(sin(c * 41.3 + float(i) * 9.) * 437.5), t = fract(uTime * (1.5 + r1) + r1 * 7.); vec2 d = vec2((fract(grid) - .5) / (i == 0 ? 3.1 : 4.3), y - .15 - (1.1 + 1.7 * r1) * (.35 + .65 * k) * 4. * t * (1. - t)); hop = max(hop, smoothstep(.10, .06, length(d))); }
          hop *= smoothstep(1.0, .8, abs(x) + y * -.1); jet = mix(jet, max(water, hop), vBoil); crown *= 1. - vBoil; mist = mix(mist, exp(-x * x * .7) * smoothstep(1., .3, h) * smoothstep(.25, .7, a.r) * .55, vBoil); n = mix(n, .5, vBoil); froth = max(foam * water, hop * .45);
        }
        float alpha = clamp(jet * .95 + crown * .8 + mist, 0., 1.) * smoothstep(0., .03, h) * smoothstep(1., .72, h + (n - .5) * .16); if (alpha < .01) discard;
        vec3 nn = normalize(vec3(clamp(x / max(body, .2), -1., 1.) + (b.r - .5), .3 + (a.g - .5), .8)); float lit = clamp(dot(nn, vL) * .6 + .45, 0., 1.);
        vec3 c = mix(vec3(.16, .42, .52), vec3(.92, .97, 1.), lit * (.45 + .6 * n)) * (.50 + mix(vC, vec3(vC.g), .7) * .16) + vec3(.02, .16, .20) * (1. - lit);
        c = mix(c, mix(vec3(.01, .30, .42) * (.7 + .5 * vQ.y), vec3(.75, 1.05, 1.1), froth), vBoil * clamp(jet * 1.2, 0., 1.));
        gl_FragColor = vec4(shadeGrade(mix(c, hazeColor(vW), hazeAt(vW))), alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        gl_FragColor.rgb *= gl_FragColor.a;
      }`,
  }));
  mesh.frustumCulled = false; mesh.renderOrder = 17; mesh.name = "geysers";
  return {
    mesh,
    update(state, dt) { let any = false; for (let i = 0; i < at.length; i++) { const h = high.getX(i), to = state.geysers?.[i] ?? 0, k = h + (to - h) * (1 - Math.exp(-14 * dt)); high.setX(i, k); any ||= k > 0.01; } high.needsUpdate = true; mesh.visible = any; },
    dispose() { shape.dispose(); (mesh.material as ShaderMaterial).dispose(); },
  };
}
