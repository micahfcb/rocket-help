/**
 * What the rocket passes on its way up. The pieces hang at true places beside the path, so near ones rush by and far
 * ones drift. The path has four parts: rocks near home, a belt of glass ornaments, an ice field, and embers near the goal.
 */
import { AddEquation, Color, CustomBlending, DoubleSide, Euler, Group, InstancedBufferAttribute, InstancedBufferGeometry, InstancedMesh, Matrix4, Mesh, MeshLambertMaterial, OneFactor, OneMinusSrcAlphaFactor, PlaneGeometry, Quaternion, RingGeometry, ShaderMaterial, SphereGeometry, Vector3, type Camera } from "three";
import type { Tier } from "../contract.ts";
import { randomFrom } from "./globe/layout.ts";
import { has, many } from "./kit.ts";
import { finish, look, SHADE } from "./shade.ts";

type Bit = { at: Vector3; size: number; turn: Vector3; tint: Color };
export type Journey = { group: Group; update(camera: Camera, time: number): void; dispose(): void };
const AHEAD = 170, BEHIND = 34;
/** A small piece beside the path must not look like something to catch: everything starts this far from the middle. */
const FREE = 13;

/** `cold`: the way to the ice planet. Its last part is a field of ice in green light, not embers. */
export function createJourney(tier: Tier, length: number, cold = false): Journey {
  const group = new Group(), rnd = randomFrom(31), sets = new Map<string, Bit[]>(), full = tier === "low" ? 0.6 : 1; group.name = "journey";
  const put = (name: string, x: number, y: number, z: number, size: number, tint = "#a59cc8") => {
    let list = sets.get(name); if (!list) sets.set(name, list = []);
    list.push({ at: new Vector3(x, y, z), size, turn: new Vector3((rnd() - 0.5) * 1.2, rnd() * 6, (rnd() - 0.5) * 1.2), tint: new Color(tint) });
  };
  const along = (from: number, to: number, count: number, make: (y: number, side: number, far: number, k: number) => void) => {
    const n = Math.round(count * full); for (let i = 0; i < n; i++) { const k = (i + rnd() * 0.8) / n; make((from + (to - from) * k) * length, i % 2 ? 1 : -1, rnd(), k); }
  };
  const land = (i: number) => (has("land0") ? `land${i % 3}` : "land0"); let i = 0;
  // Rocks: thick near home, a few everywhere, and glowing from the heat of the goal at the end.
  along(-0.05, 0.36, 26, (y, side, far) => put(land(i++), side * (FREE + far * 30 + rnd() * 5), y, 4 - far * 46, 1 + far * 3.6 * (0.4 + rnd() * 0.8)));
  along(0.36, 0.82, 10, (y, side, far) => put(land(i++), side * (FREE + 6 + far * 26), y, -8 - far * 40, 1.6 + far * 3));
  along(0.8, 1.3, 26, (y, side, far) => put(cold ? "icechunk" : land(i++), side * (FREE + far * 26 + rnd() * 5), y, 2 - far * 44, 1.2 + far * 3.6 * (0.4 + rnd() * 0.8), cold ? "#c4e4f4" : "#a88890"));
  // Glass ornaments as large as houses, on two swinging lines.
  along(0.3, 0.62, 18, (y, side, far, k) => put(`ornament${i++ % 3}`, side * (FREE + 11 + 9 * (0.5 + 0.5 * Math.sin(k * 9 + side)) + far * 6), y, -10 - 16 * (0.5 + 0.5 * Math.cos(k * 9)) - far * 8, 3 + rnd() * 3, "#d8d8e8"));
  // Ice: many pieces, from splinters to towers.
  along(0.58, 0.86, 34, (y, side, far) => { i++; put("icechunk", side * (FREE + far * 32 + rnd() * 6), y, 5 - far * 44, 0.9 + rnd() ** 2 * 2.2 + far * 3.4, "#c4d4f4"); });

  const meshes = [...sets].map(([name, bits]) => {
    bits.sort((a, b) => a.at.y - b.at.y); let most = 1;
    for (let a = 0, b = 0; b < bits.length; b++) { while (bits[b].at.y - bits[a].at.y > AHEAD + BEHIND) a++; most = Math.max(most, b - a + 1); }
    const copies = many(name, most); for (const m of copies) { m.frustumCulled = false; for (let k = 0; k < most; k++) m.setColorAt(k, bits[0].tint); group.add(m); } return { copies, bits, most };
  });

  // Two worlds that the path leads past: a striped giant with a ring, and a pitted moon. Their own light stands at the side, so they are half in shade.
  const place = `varying vec3 vO, vWay;
    float seen(vec3 p, float k) { vec3 w = pow(abs(normalize(p)), vec3(6.)); w /= w.x + w.y + w.z; vec4 x = texture2D(uNoise, p.zy * k), y = texture2D(uNoise, p.xz * k + .4), z = texture2D(uNoise, p.xy * k + .7); vec4 n = x * w.x + y * w.y + z * w.z; return n.r * .65 + n.g * .35; }
    float pits(vec3 p, float k) { vec3 w = pow(abs(normalize(p)), vec3(6.)); w /= w.x + w.y + w.z; return texture2D(uNoise, p.zy * k).b * w.x + texture2D(uNoise, p.xz * k + .4).b * w.y + texture2D(uNoise, p.xy * k + .7).b * w.z; }`;
  const world = (name: string, paint: string) => finish(new MeshLambertMaterial(), { rim: 1.1, extra: { name, change(s) {
    s.vertexShader = s.vertexShader.replace("void main() {", "varying vec3 vO, vWay;\nvoid main() { vO = position; vWay = normalize(mat3(modelMatrix) * position);").replace("vSun = sunAt(vW);", "vSun = normalize(vec3(-.8, .42, .3));");
    s.fragmentShader = s.fragmentShader.replace("void main() {", `${place}\nvoid main() {`).replace("#include <map_fragment>", `vec3 o = normalize(vO); float relief = 0.; ${paint}`)
      .replace("#include <normal_fragment_maps>", `{ vec3 a = dFdx(vViewPosition), b = dFdy(vViewPosition), r1 = cross(b, normal), r2 = cross(normal, a); float det = dot(a, r1); normal = normalize(abs(det) * normal + sign(det) * (dFdx(relief) * r1 + dFdy(relief) * r2)); }`)
      // Far away, but large: only a little of the haze.
      .replace("gl_FragColor.rgb = shadeFinish(gl_FragColor.rgb, vW);", "gl_FragColor.rgb = shadeGrade(mix(gl_FragColor.rgb, uHazeColor, .22 + .3 * pow(1. - abs(dot(normal, normalize(vViewPosition))), 3.)));");
  } } });
  const ball = new SphereGeometry(1, tier === "low" ? 32 : 48, tier === "low" ? 20 : 32);
  const striped = new Mesh(ball, world("striped", `float n = seen(o, .55), l = o.y * 5.5 + (n - .5) * 1.5 + (seen(o * vec3(1., 3., 1.), .9) - .5) * .7, k = .5 + .5 * sin(l * 2.1), f = .5 + .5 * sin(l * 6.7 + 1.);
    diffuseColor.rgb = mix(mix(vec3(.10, .27, .56), vec3(.80, .72, .62), smoothstep(.2, .8, k)), vec3(.78, .30, .26), smoothstep(.62, .95, f) * smoothstep(.5, 0., k) * .8) * (.7 + .6 * f * n);`));
  const moon = new Mesh(ball, world("moon", `float a = pits(o, .42), b = pits(o + 3., 1.1), n = seen(o, .8);
    relief = (smoothstep(.12, .42, a) - .55 * smoothstep(.42, .62, a) + .45 * smoothstep(.1, .4, b) + n * .8) * .9; diffuseColor.rgb = mix(vec3(.30, .20, .46), vec3(.80, .58, .74), smoothstep(.15, .5, a) * .6 + n * .5);`));
  striped.position.set(-50, length * 0.36, -52); striped.scale.setScalar(19); striped.rotation.set(0.5, 0.4, 0.42);
  moon.position.set(41, length * 0.7, -46); moon.scale.setScalar(11); moon.rotation.set(0.2, 0, -0.5);
  const ringShape = new RingGeometry(1.35, 2.15, tier === "low" ? 64 : 96, 1).rotateX(-Math.PI / 2);
  const ring = new Mesh(ringShape, new ShaderMaterial({
    uniforms: look, transparent: true, depthWrite: false, side: DoubleSide, premultipliedAlpha: true, blending: CustomBlending, blendEquation: AddEquation, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor,
    vertexShader: "varying vec3 vO, vS; varying float vEdge; void main() { vO = position; vEdge = smoothstep(.02, .14, abs(dot(normalize(cameraPosition - (modelMatrix * vec4(position, 1.)).xyz), normalize(modelMatrix[1].xyz)))); vS = normalize(vec3(-.8, .42, .3)) * mat3(modelMatrix); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }",
    fragmentShader: `#define SHADE_FRAGMENT
      ${SHADE} varying vec3 vO, vS; varying float vEdge;
      void main() {
        float r = length(vO.xz), n = texture2D(uNoise, vec2(r * 1.3, .3)).r * .55 + texture2D(uNoise, vec2(r * 4., .7)).g * .45, w = fwidth(r);
        // The giant throws its shadow over the far part of the ring.
        vec3 s = normalize(vS); float away = -dot(vO, s), off = length(vO + s * away), shade = away > 0. ? smoothstep(.93, 1.05, off) : 1.;
        float a = smoothstep(.28, .62, n) * .9 * vEdge * smoothstep(1.35, 1.38 + w, r) * smoothstep(2.15, 2.12 - w, r) * (1. - .8 * smoothstep(.02, .0, abs(r - 1.82)));
        vec3 c = mix(vec3(.42, .30, .50), vec3(1.05, .82, .60), n) * (.12 + .75 * shade);
        gl_FragColor = vec4(shadeGrade(mix(c, uHazeColor, .2) * a), a);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  })); ring.renderOrder = -2; striped.add(ring); group.add(striped, moon);

  // Banks of thin cloud between the layers. They carry the colour of the part.
  const count = tier === "low" ? 12 : 22, shape = new InstancedBufferGeometry(), quad = new PlaneGeometry(2, 2); shape.index = quad.index; shape.setAttribute("position", quad.getAttribute("position"));
  const at = new Float32Array(count * 4), tint = new Float32Array(count * 4), hues = (cold ? ["#3f7dff", "#4a6cff", "#3f9cff", "#3fc4e8", "#38d8c0", "#4ff0b0", "#8ff4d8"] : ["#3f7dff", "#7a5cff", "#c05ad8", "#4fa8f0", "#8a5cff", "#f0508a", "#ff7a4e"]).map((h) => new Color(h)), c = new Color();
  for (let k = 0; k < count; k++) {
    const f = (k + rnd() * 0.5) / count, far = rnd(), h = Math.min(f, 0.999) * (hues.length - 1); c.copy(hues[Math.floor(h)]).lerp(hues[Math.floor(h) + 1], h % 1);
    at.set([(k % 2 ? 1 : -1) * (20 + far * 26), f * 1.15 * length, -14 - far * 44, 13 + far * 16], k * 4); tint.set([c.r, c.g, c.b, rnd()], k * 4);
  }
  shape.setAttribute("aAt", new InstancedBufferAttribute(at, 4)); shape.setAttribute("aTint", new InstancedBufferAttribute(tint, 4)); shape.instanceCount = count;
  const mist = new Mesh(shape, new ShaderMaterial({
    uniforms: look, transparent: true, depthWrite: false, premultipliedAlpha: true, blending: CustomBlending, blendEquation: AddEquation, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor,
    vertexShader: `attribute vec4 aAt, aTint; varying vec2 vQ; varying vec4 vC;
      void main() {
        vQ = position.xy; vec4 mv = viewMatrix * vec4(aAt.xyz, 1.); float d = -mv.z; mv.xy += position.xy * aAt.w * vec2(1.35, 1.);
        vC = vec4(aTint.rgb * smoothstep(8., 26., d) * smoothstep(190., 90., d), aTint.a); gl_Position = vC.r + vC.g + vC.b < .004 ? vec4(2., 2., 2., 1.) : projectionMatrix * mv;
      }`,
    fragmentShader: `#define SHADE_FRAGMENT
      ${SHADE} varying vec2 vQ; varying vec4 vC;
      void main() {
        float r = dot(vQ, vQ); if (r > 1.) discard;
        vec2 q = vQ * .28 + vC.a * 7.; float n = texture2D(uNoise, q + uTime * .003).r, m = texture2D(uNoise, q * 2.3 + n * .22).r;
        float body = smoothstep(.36, .86, n * .6 + m * .5) * (1. - r) * (1. - r);
        // The side toward the light is brighter.
        float lit = clamp(.55 + (texture2D(uNoise, q + vec2(-.02, .025)).r - n) * -4., .2, 1.4);
        gl_FragColor = vec4(shadeGrade(vC.rgb * body * lit * .42), body * .35);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  }));
  mist.frustumCulled = false; mist.renderOrder = -30; mist.name = "mist"; group.add(mist);

  const m = new Matrix4(), q = new Quaternion(), e = new Euler(), p = new Vector3(), s = new Vector3();
  return {
    group,
    update(camera, time) {
      const eye = camera.position.y;
      for (const set of meshes) {
        let n = 0;
        for (const b of set.bits) {
          const y = b.at.y - eye; if (y < -BEHIND) continue; if (y > AHEAD || n >= set.most) break;
          q.setFromEuler(e.set(b.turn.x + time * 0.05 * (b.turn.y > 3 ? 1 : -1), b.turn.y + time * 0.07, b.turn.z)); m.compose(p.copy(b.at), q, s.setScalar(b.size * Math.min(1, (AHEAD - y) / 40)));
          for (const mesh of set.copies) { mesh.setMatrixAt(n, m); mesh.setColorAt(n, b.tint); } n++;
        }
        for (const mesh of set.copies) { mesh.count = n; mesh.visible = n > 0; mesh.instanceMatrix.needsUpdate = true; mesh.instanceColor!.needsUpdate = true; }
      }
      striped.visible = Math.abs(striped.position.y - eye) < 190; moon.visible = Math.abs(moon.position.y - eye) < 170; striped.rotation.y = 0.4 + time * 0.02; moon.rotation.y = time * 0.03;
    },
    dispose() { for (const o of [striped, moon, ring, mist]) { o.geometry.dispose(); o.material.dispose(); } },
  };
}
