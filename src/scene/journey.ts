/**
 * What the rocket passes on its way up. The pieces hang at true places beside the path, so near ones rush by and far
 * ones drift. The path has four parts: rocks near home, a belt of glass ornaments, an ice field, and embers near the goal.
 */
import { AddEquation, Color, CustomBlending, Euler, Group, InstancedBufferAttribute, InstancedBufferGeometry, InstancedMesh, Matrix4, Mesh, OneFactor, OneMinusSrcAlphaFactor, PlaneGeometry, Quaternion, ShaderMaterial, SphereGeometry, Vector3, type Camera } from "three";
import type { PlaceId, Tier } from "../contract.ts";
import { createGiant, giantSide, world } from "./giants.ts";
import { randomFrom } from "./globe/layout.ts";
import { has, many } from "./kit.ts";
import { look, SHADE } from "./shade.ts";

type Bit = { at: Vector3; size: number; turn: Vector3; tint: Color };
export type Journey = { group: Group; update(camera: Camera, time: number): void; dispose(): void };
const AHEAD = 170, BEHIND = 34;
/** A small piece beside the path must not look like something to catch: everything starts this far from the middle. */
const FREE = 13;

/** `cold`: the way to the ice planet. Its last part is a field of ice in green light, not embers. */
export function createJourney(tier: Tier, length: number, cold: boolean, place: PlaceId, losses: number): Journey {
  const group = new Group(), aside = giantSide(place, losses), /** Each planet has its own field of rocks, on the sides that belong to its giant. */ rnd = randomFrom(place === "pink" ? 31 : 31 + place.length * 97 + place.charCodeAt(0) * 13 + place.charCodeAt(1)), sets = new Map<string, Bit[]>(), full = tier === "low" ? 0.6 : 1; group.name = "journey";
  const put = (name: string, x: number, y: number, z: number, size: number, tint = "#a59cc8") => {
    let list = sets.get(name); if (!list) sets.set(name, list = []);
    list.push({ at: new Vector3(-aside * x, y, z), size, turn: new Vector3((rnd() - 0.5) * 1.2, rnd() * 6, (rnd() - 0.5) * 1.2), tint: new Color(tint) });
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

  // Two large things that the path leads past: the one of this planet (giants.ts), and later a pitted moon on the other side.
  const ball = new SphereGeometry(1, tier === "low" ? 32 : 48, tier === "low" ? 20 : 32), giant = createGiant(place, losses, tier, length, ball);
  const moon = new Mesh(ball, world("moon", `float a = pits(o, .42), b = pits(o + 3., 1.1), n = seen(o, .8);
    relief = (smoothstep(.12, .42, a) - .55 * smoothstep(.42, .62, a) + .45 * smoothstep(.1, .4, b) + n * .8) * .9; diffuseColor.rgb = mix(vec3(.30, .20, .46), vec3(.80, .58, .74), smoothstep(.15, .5, a) * .6 + n * .5);`));
  moon.position.set(-41 * aside, length * 0.7, -46); moon.scale.setScalar(11); moon.rotation.set(0.2, 0, -0.5); group.add(giant.group, moon);

  // Banks of thin cloud between the layers. They carry the colour of the part.
  const count = tier === "low" ? 12 : 22, shape = new InstancedBufferGeometry(), quad = new PlaneGeometry(2, 2); shape.index = quad.index; shape.setAttribute("position", quad.getAttribute("position"));
  const at = new Float32Array(count * 4), tint = new Float32Array(count * 4), hues = (cold ? ["#3f7dff", "#4a6cff", "#3f9cff", "#3fc4e8", "#38d8c0", "#4ff0b0", "#8ff4d8"] : ["#3f7dff", "#7a5cff", "#c05ad8", "#4fa8f0", "#8a5cff", "#f0508a", "#ff7a4e"]).map((h) => new Color(h)), c = new Color();
  for (let k = 0; k < count; k++) {
    const f = (k + rnd() * 0.5) / count, far = rnd(), h = Math.min(f, 0.999) * (hues.length - 1); c.copy(hues[Math.floor(h)]).lerp(hues[Math.floor(h) + 1], h % 1);
    at.set([(k % 2 ? -aside : aside) * (20 + far * 26), f * 1.15 * length, -14 - far * 44, 13 + far * 16], k * 4); tint.set([c.r, c.g, c.b, rnd()], k * 4);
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
      giant.update(eye, time); moon.visible = Math.abs(moon.position.y - eye) < 170; moon.rotation.y = time * 0.03;
    },
    dispose() { giant.dispose(); for (const o of [moon, mist]) { o.geometry.dispose(); o.material.dispose(); } },
  };
}
