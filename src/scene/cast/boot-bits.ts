/** The material of the boot, its leaves, and its light effects in one draw call: the wind lines, the shadow under it, and the stars around its nose. */
import { BufferAttribute, BufferGeometry, Color, CustomBlending, DoubleSide, InstancedMesh, Matrix4, Mesh, MeshLambertMaterial, OneFactor, OneMinusSrcAlphaFactor, Quaternion, ShaderMaterial, Vector3, Vector4 } from "three";
import { CONE } from "./boot-pose.ts";
import { finish, look, SHADE } from "../shade.ts";
import { bossLook, hash } from "./boss-kit.ts";

/** What the pose tells the material. x redness of the nose, y light on the sock, z how thick one side is. */
export const bootLook = { ...bossLook(), uState: { value: new Vector4() } };
bootLook.uFace.value.set("#ffd2a4").multiplyScalar(1.45);
export const BOOT_GLSL = {
  head: "uniform vec4 uState;", rim: 0.25,
  color: /* glsl */ `float kind = vFlag.w, isNose = step(.40, kind) * step(kind, .49), hole = isNose * smoothstep(.950, .975, dot(normalize(vec3(abs(vRest.x) / 1.04, vRest.y / .98, vRest.z)), normalize(vec3(.36, -.40, .84)))), isSock = step(.56, kind) * step(kind, .65), isDark = step(.495, kind) * step(kind, .55), isLace = step(.16, kind) * step(kind, .24), isEye = step(.05, kind) * step(kind, .15), isHanky = step(.66, kind) * step(kind, .75), isStar = step(.76, kind), isBall = step(.86, kind);
    diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(1.12, .55, .50), isNose * clamp(uState.x + uState.z * smoothstep(.0, .7, vRest.x), 0., 1.) * .8) * (1. - .9 * hole);
    // The dark contact shadow of the thing that sits in the nose.
    diffuseColor.rgb *= 1. - .72 * uState.w * isNose * step(0., vRest.x) * smoothstep(.58, .86, dot(normalize(vRest), normalize(vec3(.36, -.40, .84))));`,
  rough: "roughnessFactor = mix(roughnessFactor, 1., hole);",
  // The low red sun is behind it. A cool edge from the open sky keeps the green leather apart from the wood.
  glow: /* glsl */ `{ vec3 view_ = normalize(vViewPosition); float edge = 1. - clamp(abs(dot(normal, view_)), 0., 1.), own = step(.01, uFace.x); edge *= edge;
      totalEmissiveRadiance += own * (vec3(1., .50, .18) * smoothstep(-.1, .9, -normal.x * .8 + normal.y * .4) + vec3(.16, .42, .52) * smoothstep(.0, .9, normal.x * .8 + normal.y * .3)) * edge * edge * .65 * (1. - isEye - isHanky) * (1. - hole);
      totalEmissiveRadiance += own * diffuseColor.rgb * (isNose * vec3(.17, .08, .07) + isLace * .12 + isEye * .14 + isHanky * vec3(.20, .17, .14) + isStar * (.55 - .3 * isBall) + isSock * (.12 + uState.y * vec3(1.25, .95, .80)) + isDark * uState.y * vec3(1.6, .5, .3)) + isStar * vec3(1., .93, .72) * edge * edge * .9; }`,
};

const LEAVES = 84;
export type Leaves = { mesh: InstancedMesh; /** nose: where the air goes in or comes out. way: its direction. */ update(dt: number, ground: Vector3, nose: Vector3, way: Vector3, suck: number, gust: number, amount: number): void; dispose(): void };
/** Leaves show the wind. They drift by, fly into the nose, and come out again a little greener. */
export function createLeaves(): Leaves {
  const g = new BufferGeometry(); g.setAttribute("position", new BufferAttribute(new Float32Array([0, -0.6, 0, 0.3, -0.12, 0.1, 0.2, 0.32, 0.08, 0, 0.62, -0.02, -0.2, 0.32, 0.08, -0.3, -0.12, 0.1, 0, 0, -0.04]), 3)); g.setIndex([0, 1, 6, 1, 2, 6, 2, 3, 6, 3, 4, 6, 4, 5, 6, 5, 0, 6]); g.computeVertexNormals();
  const skin = finish(new MeshLambertMaterial({ color: "#ffffff", side: DoubleSide }), { rim: 0.6 }), mesh = new InstancedMesh(g, skin, LEAVES), DRY = ["#e8641c", "#f6a820", "#c8321c", "#f0c840", "#a84818"].map((c) => new Color(c)), GREEN = ["#7ec83a", "#a8d84a", "#5aa838"].map((c) => new Color(c)); mesh.frustumCulled = false; mesh.name = "boot leaves"; for (let i = 0; i < LEAVES; i++) mesh.setColorAt(i, DRY[i % 5]);
  const at = Array.from({ length: LEAVES }, () => new Vector3()), v = Array.from({ length: LEAVES }, () => new Vector3()), life = new Float32Array(LEAVES), size = new Float32Array(LEAVES), wet = new Uint8Array(LEAVES), q = new Quaternion(), ax = new Vector3(), d = new Vector3(), m = new Matrix4(), s = new Vector3(); let time = 0, rest = 0, seed = 0;
  return {
    mesh,
    update(dt, ground, nose, way, suck, gust, amount) {
      time += dt; rest += dt * (amount * 9 + suck * 46 + gust * 190); let painted = false;
      for (let i = 0; i < LEAVES && rest >= 1; i++) {
        if (life[i] > 0) continue; rest--; const r = hash(++seed), r2 = hash(seed + 0.31), r3 = hash(seed + 0.77); size[i] = 0.42 + 0.34 * r3; life[i] = 5; painted = true;
        if (gust > 0.1 && r3 < 0.9) { at[i].copy(nose); v[i].copy(way).multiplyScalar(17 + 12 * r); v[i].x += (r2 - 0.5) * 8; v[i].y += (r3 - 0.45) * 8; life[i] = 1.5; wet[i] = 1; mesh.setColorAt(i, GREEN[seed % 3]); }
        else if (suck > 0.1 && r3 < 0.9) { d.set(r - 0.5, r2 - 0.45, 0).multiplyScalar(13); at[i].copy(nose).addScaledVector(way, 7 + 3 * r3).add(d); v[i].set(0, 0, 0); life[i] = 2; wet[i] = 0; mesh.setColorAt(i, DRY[seed % 5]); }
        else { at[i].set(ground.x - 13 - 4 * r, ground.y + 11 * r2, ground.z - 4 + 7 * r3); v[i].set(3 + 2 * r, -0.6, 0); wet[i] = 0; life[i] = 8; mesh.setColorAt(i, DRY[seed % 5]); }
      } if (rest > 4) rest = 4;
      let n = 0; for (let i = 0; i < LEAVES; i++) {
        if (life[i] <= 0) { m.makeScale(0, 0, 0); mesh.setMatrixAt(i, m); continue; } n++; life[i] -= dt; const p = at[i], w = v[i]; d.copy(nose).sub(p); const far = d.length();
        if (suck > 0.05 && !wet[i] && far < 13) { w.addScaledVector(d.divideScalar(Math.max(far, 0.1)), dt * suck * 95); w.multiplyScalar(1 - 2.4 * dt); if (far < 1.1) { life[i] = 0; } }
        else { w.x += (3.4 - w.x) * dt * (wet[i] ? 1.6 : 0.9); w.y += (-1.0 + 0.9 * Math.sin(time * 2.2 + i) - w.y) * dt * 2; w.z += (0 - w.z) * dt * (wet[i] ? 0.5 : 1.2); }
        p.addScaledVector(w, dt); if (p.y < ground.y + 0.08) { p.y = ground.y + 0.08; w.multiplyScalar(1 - 3 * dt); } if (p.x > ground.x + 17) life[i] = 0;
        const k = size[i] * Math.min(1, life[i] * 2.5, suck > 0.05 && !wet[i] ? Math.max(0.35, Math.min(1, far * 0.3)) : 1); q.setFromAxisAngle(ax.set(Math.sin(i * 1.7), Math.cos(i * 2.3), Math.sin(i * 0.9 + 1)).normalize(), time * (2.2 + (i % 5) * 0.7) + i); m.compose(p, q, s.setScalar(k)); mesh.setMatrixAt(i, m);
      }
      mesh.visible = n > 0; mesh.instanceMatrix.needsUpdate = true; if (painted && mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    },
    dispose() { g.dispose(); skin.dispose(); mesh.dispose(); },
  };
}

const LINES = 12;
export type BootBits = { mesh: Mesh<BufferGeometry, ShaderMaterial>; nose: Vector3; /** The far end of the wind. */ end: Vector3; /** x strength of the wind lines, y -1 into the nose, 1 out, z stars, w shadow. */ on: Vector4; ground: Vector4; stars: Vector3; dispose(): void };
export function createBootBits(): BootBits {
  const at: number[] = [], uv: number[] = [], part: number[] = [], idx: number[] = [], strip = (kind: number, n: number) => { const s = part.length; for (let i = 0; i <= n; i++) for (const x of [0, 1]) { at.push(x - 0.5, i / n - 0.5, 0); uv.push(x, i / n); part.push(kind); } for (let i = 0; i < n; i++) { const a = s + i * 2; idx.push(a, a + 1, a + 3, a, a + 3, a + 2); } };
  strip(0, 1); for (let i = 0; i < 3; i++) strip(1 + i, 1); for (let i = 0; i < LINES; i++) strip(10 + i, 10);
  const g = new BufferGeometry(); g.setAttribute("position", new BufferAttribute(new Float32Array(at), 3)); g.setAttribute("uv", new BufferAttribute(new Float32Array(uv), 2)); g.setAttribute("aPart", new BufferAttribute(new Float32Array(part), 1)); g.setIndex(idx); const nose = new Vector3(), end = new Vector3(), on = new Vector4(), ground = new Vector4(), stars = new Vector3();
  const m = new ShaderMaterial({
    uniforms: { ...look, uNose: { value: nose }, uEnd: { value: end }, uOn: { value: on }, uGround: { value: ground }, uStars: { value: stars } } as never, transparent: true, depthWrite: false, side: DoubleSide, premultipliedAlpha: true, blending: CustomBlending, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor,
    vertexShader: `attribute float aPart; uniform vec3 uNose, uEnd, uStars; uniform vec4 uOn, uGround; uniform float uTime; varying vec2 vUv; varying float vPart;
      void main() { vUv = uv; vPart = aPart; float live = 1.; vec4 v;
        if (aPart < .5) { live = uOn.w; v = viewMatrix * vec4(uGround.x + position.x * 8.4 * uGround.w, uGround.y + .04, uGround.z - position.y * 8.4 * uGround.w, 1.); }
        else if (aPart < 5.) { float a = uTime * 3.2 + aPart * 2.094; live = uOn.z; v = viewMatrix * vec4(uStars + vec3(cos(a) * 2.0, .3 * sin(a * 2.), sin(a) * 1.2), 1.); v.xy += position.xy * 1.05 * uOn.z; }
        else { float i = aPart - 10., a = i * 2.4, r = (.35 + .65 * fract(i * .618)); live = uOn.x; vec3 along = uEnd - uNose, d = normalize(along), s = normalize(cross(d, vec3(0., 1., 0.))), u = cross(s, d); float t = uv.y; vec3 p = uNose + along * t + (s * cos(a) + u * sin(a)) * r * mix(${CONE.near.toFixed(2)}, ${CONE.far.toFixed(2)}, t) + u * .25 * sin(t * 9. + i + uTime * 3.) * t; vec4 c0 = viewMatrix * vec4(p, 1.); vec3 dv = (viewMatrix * vec4(d, 0.)).xyz; vec2 n = normalize(vec2(-dv.y, dv.x) + 1e-4); c0.xy += n * position.x * mix(.20, .62, t); v = c0; }
        gl_Position = live < .004 ? vec4(2., 2., 2., 1.) : projectionMatrix * v; }`,
    fragmentShader: `#define SHADE_FRAGMENT
      ${SHADE}
      uniform vec4 uOn; varying vec2 vUv; varying float vPart;
      void main() { vec3 c = vec3(0.); float a = 0.; vec2 p = (vUv - .5) * 2.; float d = length(p);
        if (vPart < .5) { a = smoothstep(1., .1, length(p * vec2(1., 1.15))) * .62 * uOn.w; c = vec3(.05, .015, .02) * a; }
        else if (vPart < 5.) { float k = atan(p.x, p.y) + uTime * 2., r = .55 + .33 * cos(k * 5.), in_ = smoothstep(r + .06, r - .06, d); c = mix(vec3(1., .66, .10), vec3(1.5, 1.3, .6), smoothstep(.6, 0., d)) * in_ * uOn.z; a = in_ * uOn.z; }
        else { float i = vPart - 10., go = fract(vUv.y * 1.1 - uOn.y * uTime * (1.5 + .5 * fract(i * .37)) + i * .29), dash = smoothstep(0., .25, go) * smoothstep(.62, .40, go), w = smoothstep(1., .2, abs(p.x)) * dash * smoothstep(0., .08, vUv.y) * smoothstep(1., .75, vUv.y); vec3 tone = uOn.y > 0. ? vec3(.86, 1., .42) : vec3(1., .93, .80); a = w * .62 * uOn.x; c = tone * a; }
        if (a < .003) discard; gl_FragColor = vec4(c / max(a, .001), 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        gl_FragColor = vec4(gl_FragColor.rgb * a, a);
      }`,
  });
  const mesh = new Mesh(g, m); mesh.frustumCulled = false; mesh.renderOrder = 5; mesh.name = "boot effects"; return { mesh, nose, end, on, ground, stars, dispose() { g.dispose(); m.dispose(); } };
}
