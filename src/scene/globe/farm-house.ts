/** The greenhouse as the way in: two tall glass doors before its porch. While something burns outside they are shut. Then they swing wide open, warm light falls out on the ground, and the arrow stands over the path. Also the holes and the humps, which live as long as the planet. */
import { AdditiveBlending, BufferAttribute, BufferGeometry, Group, Matrix4, Mesh, PlaneGeometry, ShaderMaterial, TorusGeometry, Vector3 } from "three";
import type { Dir, LevelState, PlaceDef, Tier, V3 } from "../../contract.ts";
import { seaHero } from "../hero-hole.ts";
import { look, SHADE } from "../shade.ts";
import { createArrow } from "./arrow.ts";
import { createCarrots } from "./farm-carrots.ts";
import { createDigs } from "./farm-digs.ts";
import { glassAt } from "./farm-land.ts";
import type { Ferry } from "./sea-ferry.ts";
import { drawnRadius } from "./shape.ts";
import { box, put, sewBits, type Bit } from "./sea-props.ts";

/** In the space of the model: half width of the way in, height of a door, how far before the porch its hinges are. */
const DOOR = { half: 0.80, high: 2.32, z: 3.78 };
const TEAL = "#2f9a86", WHITE = "#f4f1e6", PANE = "#8fd0dc", GOLD = "#e8b84a";
/** The wing on the right of the picture hangs at x = half and reaches to 0. The other one is its mirror. */
function wing(side: number): Bit[] {
  const w = DOOR.half, h = DOOR.high, x = (v: number) => -side * v, out: Bit[] = [{ shape: box(0.09, h, 0.07, x(0.045), h / 2, 0), color: TEAL }, { shape: box(0.09, h, 0.07, x(w - 0.045), h / 2, 0), color: TEAL }];
  for (const y of [0.05, 0.72, h - 0.05]) out.push({ shape: box(w, 0.10, 0.07, x(w / 2), y, 0), color: TEAL }); out.push({ shape: box(w - 0.1, 0.62, 0.045, x(w / 2), 0.38, 0), color: "#257a6c" }, { shape: box(w - 0.12, h - 0.8, 0.02, x(w / 2), 0.72 + (h - 0.77) / 2, 0), color: PANE, glow: 0.22 });
  for (const y of [1.22, 1.72]) out.push({ shape: box(w, 0.045, 0.05, x(w / 2), y, 0), color: WHITE }); out.push({ shape: box(0.045, h - 0.8, 0.05, x(w / 2), 0.72 + (h - 0.8) / 2, 0), color: WHITE }, { shape: put(new TorusGeometry(0.075, 0.022, 6, 14), x(w - 0.14), 1.0, 0.07), color: GOLD, glow: 0.3 }); return out;
}
export type House = Ferry & { event(name: string, hole: number, pos: V3): void };

export function createGreenhouse(place: PlaceDef, tier: Tier): House {
  const low = tier === "low", group = new Group(), arrow = createArrow(), at = glassAt(place), up = new Vector3(...place.opening.dir), carrots = createCarrots(place, low), digs = createDigs(place, low); group.name = "greenhouse door"; group.add(carrots.group, digs.group);
  const front = new Vector3().setFromMatrixColumn(at, 2).normalize(), glow = new Vector3(0, 1.5, 2.6).applyMatrix4(at), foot = new Vector3(0, 3.9, DOOR.z + 0.3).applyMatrix4(at);
  const frame = sewBits([{ bits: [{ shape: box(0.13, DOOR.high + 0.14, 0.20, -DOOR.half - 0.06, DOOR.high / 2, 0), color: WHITE }, { shape: box(0.13, DOOR.high + 0.14, 0.20, DOOR.half + 0.06, DOOR.high / 2, 0), color: WHITE }, { shape: box(DOOR.half * 2 + 0.34, 0.16, 0.24, 0, DOOR.high + 0.10, 0), color: WHITE }], at: new Matrix4().makeTranslation(0, 0, DOOR.z - 0.03) }]);
  const wings = [-1, 1].map((s) => sewBits([{ bits: wing(s), at: new Matrix4() }])); for (const o of [frame, ...wings]) { o.matrixAutoUpdate = false; o.frustumCulled = false; group.add(o); } frame.matrix.copy(at); frame.matrixWorldNeedsUpdate = true;
  // Behind the doors: a bright green hall that goes far in. And its light on the ground before the steps.
  const uOpen = { value: 0 }, uCall = { value: 0 }, w = DOOR.half - 0.01, hall = new Mesh(new PlaneGeometry(w * 2, DOOR.high).translate(0, DOOR.high / 2, DOOR.z - 0.09), new ShaderMaterial({
    uniforms: { ...look, uOpen }, dithering: true,
    vertexShader: `${SHADE} varying vec3 vW, vE; varying vec2 vQ; void main() { vQ = uv; vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; vE = (inverse(modelMatrix) * vec4(cameraPosition, 1.)).xyz - position; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `#define SHADE_FRAGMENT
      #include <common>
      #include <dithering_pars_fragment>
      ${SHADE} uniform float uOpen; varying vec3 vW, vE; varying vec2 vQ;
      void main() {
        // A look along the hall: each deeper arch is smaller and brighter, and at the end the sun stands in the leaves.
        vec2 e = vE.xy / max(vE.z, .5), p = vec2(vQ.x * 2. - 1., vQ.y); vec3 c = vec3(2.3, 1.75, .75);
        for (int i = 3; i >= 0; i--) { float deep = .5 + float(i) * 1.15; vec2 q = (vec2(p.x * ${DOOR.half.toFixed(2)}, p.y * ${DOOR.high.toFixed(2)}) - e * deep - vec2(0., .9)) ; float k = 1. - .16 * float(i); q /= vec2(.66, 1.15) * k; vec4 a = texture2D(uNoise, q * .22 + float(i) * .37); float arch = length(vec2(q.x, max(q.y, 0.))) + (a.g - .5) * .55; float leaf = smoothstep(.74, .82, arch); vec3 green = mix(vec3(.012, .070, .016), vec3(.12, .36, .050), smoothstep(.25, .80, texture2D(uNoise, q * vec2(1.1, .8) + float(i) * .61).b)) * (1. + .55 * float(i)) + vec3(.34, .26, .06) * float(i) * float(i) * .13; c = mix(c, green, leaf); }
        float floor1 = smoothstep(.16, .05, vQ.y); c = mix(c, vec3(.62, .44, .24), floor1 * .8); gl_FragColor = vec4(shadeGrade(c * mix(.5, 1., uOpen)), 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <dithering_fragment>
      }`,
  })); hall.matrixAutoUpdate = false; hall.matrix.copy(at); hall.matrixWorldNeedsUpdate = true; hall.frustumCulled = false; group.add(hall);
  const rug = new BufferGeometry(), v = new Vector3(), pts: number[] = [], q: number[] = [], index: number[] = [], ROWS = 6; for (let i = 0; i <= ROWS; i++) for (const s of [-1, 0, 1]) { const k = i / ROWS; v.set(s * (0.75 + 1.5 * k), 0, DOOR.z + 0.55 + k * 4.4).applyMatrix4(at); v.setLength(drawnRadius(place, v.clone().normalize().toArray() as Dir) + 0.06); pts.push(v.x, v.y, v.z); q.push(s, k); if (i && s < 1) { const b = i * 3 + s + 1; index.push(b - 3, b, b - 2, b - 2, b, b + 1); } }
  rug.setAttribute("position", new BufferAttribute(new Float32Array(pts), 3)); rug.setAttribute("uv", new BufferAttribute(new Float32Array(q), 2)); rug.setIndex(index); const light = new Mesh(rug, new ShaderMaterial({
    uniforms: { ...look, uOpen, uCall }, transparent: true, depthWrite: false, blending: AdditiveBlending, side: 2,
    vertexShader: "varying vec2 vQ; void main() { vQ = uv; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.); }",
    fragmentShader: `#define SHADE_FRAGMENT
      ${SHADE} uniform float uOpen, uCall; varying vec2 vQ;
      void main() { float a = (1. - vQ.x * vQ.x) * smoothstep(1., .15, vQ.y) * uOpen, run = smoothstep(.35, .0, abs(fract(vQ.y * 1.6 + uTime * .7) - .5)) * uCall; gl_FragColor = vec4(shadeGrade(vec3(1.3, .86, .26) * a * (.34 + .55 * run) * ${low ? ".28" : "1."}), 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  })); light.renderOrder = 3; light.frustumCulled = false; group.add(light);
  const m = new Matrix4(), t = new Matrix4(); const seenFrom = new Vector3(0, 0, 40); let open = 0, speed = 0, hot = 0;
  return {
    group, arrow: arrow.mesh, glow,
    update(o, call, eye, calm, rocket) { seenFrom.copy(eye); const want = o?.open ?? 0; speed += ((want - open) * 60 - speed * 9) / 60; open += speed / 60; hot = Math.max(0, Math.min(1, open)); uOpen.value = hot; uCall.value = call; arrow.update(foot, up, eye, call, calm, rocket); wings.forEach((x, i) => { const s = i ? 1 : -1; x.matrix.copy(at).multiply(m.makeTranslation(s * DOOR.half, 0, DOOR.z)).multiply(t.makeRotationY(s * 1.95 * open)); x.matrixWorldNeedsUpdate = true; }); light.visible = hot > 0.02; },
    follow(state: LevelState, dt: number) { carrots.update(state, dt, seenFrom); digs.update(state, dt); const p = state.rocket.pos; seaHero.value.set(p[0], p[1], p[2], state.phase === "planet" || state.phase === "presents" ? 1 : 0); },
    lamps(want) { digs.lamps(want); if (hot > 0.05) want(-70, v.copy(glow).addScaledVector(front, 2.2), 2.4 * hot, false); },
    event: carrots.event,
    dispose() { seaHero.value.w = 0; arrow.dispose(); carrots.dispose(); digs.dispose(); for (const o of [frame, ...wings]) o.geometry.dispose(); hall.geometry.dispose(); hall.material.dispose(); rug.dispose(); light.material.dispose(); },
  };
}
