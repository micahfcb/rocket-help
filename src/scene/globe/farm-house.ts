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
/** The hill falls away under both ends of the greenhouse. There it stands on courses of rough stone. */
function plinth(): Bit[] {
  const out: Bit[] = [], tones = ["#a8987c", "#b8a88a", "#9a8a6e", "#c2b498"];
  for (const s of [-1, 1]) for (let row = 0; row < 4; row++) { const y = -0.94 - row * 0.40, wide = 1.44 + 0.06 * row, end = 4.86 + 0.07 * row, n = 6; for (let i = 0; i < n; i++) { const w = (end - 1.6) / n, x = s * (1.6 + w * (i + 0.5)) + (row % 2 ? 0.10 * s : 0), t = 0.03 * Math.sin(i * 7.1 + row * 3.3); out.push({ shape: box(w - 0.035, 0.37, (wide + t) * 2, x, y, 0), color: tones[(i * 3 + row) % 4], glow: 0.16 }); } }
  return out;
}
/** The sun in two panes of the glass: a hard white flash with a star at its corner. It is brightest from where the player arrives, and it goes out when the eye moves away. [place, normal, half width, half height] in the space of the model. */
const FLASHES: [V3, V3, number, number][] = [[[-1.25, 4.29, 1.62], [-0.68, 0.28, 0.68], 0.24, 0.30], [[2.49, 2.33, 1.17], [0, 0.34, 0.94], 0.20, 0.27]], ARRIVAL = new Vector3(-4.99, -8.86, 23.79);
function sunFlash(at: Matrix4) {
  const pos: number[] = [], home: number[] = [], way: number[] = [], q: number[] = [], index: number[] = [], p = new Vector3(), n = new Vector3(), x = new Vector3(), y = new Vector3(), v = new Vector3();
  FLASHES.forEach(([a, b, w, h], i) => { p.set(...a); n.set(...b).normalize(); x.set(0, 1, 0).cross(n).normalize(); y.crossVectors(n, x); for (const star of [0, 1]) { const base = pos.length / 3; for (const [u, k] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
    v.copy(p).addScaledVector(n, 0.04); if (star) v.addScaledVector(x, w * 0.6).addScaledVector(y, h * 0.6).addScaledVector(n, 0.1); else v.addScaledVector(x, u * w).addScaledVector(y, k * h); v.applyMatrix4(at); pos.push(v.x, v.y, v.z); v.copy(ARRIVAL).sub(p).normalize().transformDirection(at); way.push(v.x, v.y, v.z); q.push(u, k); home.push(star, i); } index.push(base, base + 1, base + 2, base, base + 2, base + 3); } });
  const g = new BufferGeometry(); g.setAttribute("position", new BufferAttribute(new Float32Array(pos), 3)); g.setAttribute("aWay", new BufferAttribute(new Float32Array(way), 3)); g.setAttribute("uv", new BufferAttribute(new Float32Array(q), 2)); g.setAttribute("aKind", new BufferAttribute(new Float32Array(home), 2)); g.setIndex(index);
  const m = new Mesh(g, new ShaderMaterial({ uniforms: { ...look }, transparent: true, depthWrite: false,
    vertexShader: `${SHADE} attribute vec3 aWay; attribute vec2 aKind; varying vec4 vK; void main() { vec3 e = cameraPosition - position; float k = smoothstep(.80, .97, dot(normalize(e), aWay)) * (.86 + .14 * sin(uTime * 2.3 + aKind.y * 2.)); vK = vec4(uv, aKind.x, k); vec4 p = viewMatrix * vec4(position, 1.); p.xy += uv * aKind.x * (.95 - .25 * aKind.y) * k; gl_Position = projectionMatrix * p; }`,
    fragmentShader: `#define SHADE_FRAGMENT
      ${SHADE} varying vec4 vK;
      void main() { float a; if (vK.z < .5) a = smoothstep(1.55, .35, abs(vK.x * .8 - vK.y * .5 + .1) + .3) * smoothstep(1., .9, abs(vK.x)) * smoothstep(1., .92, abs(vK.y)); else { vec2 q = abs(vK.xy); float l = length(q); a = clamp(.030 / (q.x * q.y * 9. + .02) * pow(max(0., 1. - max(q.x, q.y)), 2.) , 0., 1.) + .55 * smoothstep(.45, .0, l); }
        a = clamp(a, 0., 1.) * vK.w; if (a < .01) discard; gl_FragColor = vec4(shadeGrade(vec3(2.6, 2.45, 2.1)), a);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }` })); m.frustumCulled = false; m.renderOrder = 4; return m;
}
export type House = Ferry & { event(name: string, hole: number, pos: V3): void };

export function createGreenhouse(place: PlaceDef, tier: Tier): House {
  const low = tier === "low", group = new Group(), arrow = createArrow(), at = glassAt(place), up = new Vector3(...place.opening.dir), carrots = createCarrots(place, low), digs = createDigs(place, low); group.name = "greenhouse door"; group.add(carrots.group, digs.group);
  const front = new Vector3().setFromMatrixColumn(at, 2).normalize(), glow = new Vector3(0, 1.5, 2.6).applyMatrix4(at), foot = new Vector3(0, 3.9, DOOR.z + 0.3).applyMatrix4(at);
  const frame = sewBits([{ bits: [{ shape: box(0.13, DOOR.high + 0.14, 0.20, -DOOR.half - 0.06, DOOR.high / 2, 0), color: WHITE }, { shape: box(0.13, DOOR.high + 0.14, 0.20, DOOR.half + 0.06, DOOR.high / 2, 0), color: WHITE }, { shape: box(DOOR.half * 2 + 0.34, 0.16, 0.24, 0, DOOR.high + 0.10, 0), color: WHITE }], at: new Matrix4().makeTranslation(0, 0, DOOR.z - 0.03) }, { bits: [...plinth(), /* the pole of the weathercock, thick enough to be seen from afar */ { shape: box(0.09, 0.95, 0.09, -0.02, 8.0, 0), color: GOLD, glow: 0.2 }], at: new Matrix4() }]);
  const wings = [-1, 1].map((s) => sewBits([{ bits: wing(s), at: new Matrix4() }])); for (const o of [frame, ...wings]) { o.matrixAutoUpdate = false; o.frustumCulled = false; group.add(o); } frame.matrix.copy(at); frame.matrixWorldNeedsUpdate = true;
  // Behind the doors: a dim hall that goes far in, with a fire in the heap at its end. And its light on the ground before the steps.
  const uOpen = { value: 0 }, uCall = { value: 0 }, w = DOOR.half - 0.01, hall = new Mesh(new PlaneGeometry(w * 2, DOOR.high).translate(0, DOOR.high / 2, DOOR.z - 0.09), new ShaderMaterial({
    uniforms: { ...look, uOpen }, dithering: true,
    vertexShader: `${SHADE} varying vec3 vW, vE; varying vec2 vQ; void main() { vQ = uv; vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; vE = (inverse(modelMatrix) * vec4(cameraPosition, 1.)).xyz - position; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `#define SHADE_FRAGMENT
      #include <common>
      #include <dithering_pars_fragment>
      ${SHADE} uniform float uOpen; varying vec3 vW, vE; varying vec2 vQ;
      void main() {
        // A real look into a dim hall: the ray of the eye goes on behind the door and meets the floor, a side wall, the heap or the end. The slope is flattened, because the eye stands high and would see only the first tiles.
        vec3 p = vec3((vQ.x * 2. - 1.) * ${DOOR.half.toFixed(2)}, vQ.y * ${DOOR.high.toFixed(2)}, 0.), d = -vE; d = normalize(vec3(d.x * .8, d.y * .42, min(d.z, -.4)));
        float beat = .86 + .14 * sin(uTime * 9.) * sin(uTime * 5.3), tf = d.y < -.001 ? -p.y / d.y : 99., ts = d.x > 0. ? (2.1 - p.x) / max(d.x, .001) : (2.1 + p.x) / max(-d.x, .001), te = 7.5 / -d.z, th = 4.3 / -d.z; vec3 c;
        float t = min(min(tf, ts), te); vec3 h = p + d * t; float deep = -h.z;
        if (t == tf) { vec2 q = h.xz / .52, w = fwidth(q); float r = max(w.x, w.y), check = mod(floor(q.x) + floor(q.y), 2.), joint = smoothstep(.0, .05 + r, min(min(fract(q.x), 1. - fract(q.x)), min(fract(q.y), 1. - fract(q.y)))); c = mix(vec3(.20, .085, .052), vec3(.36, .27, .19), mix(check, .5, smoothstep(.5, 1.2, r))) * mix(.45, 1., mix(joint, .8, smoothstep(.2, .7, r))); c *= .55 + 1.5 * smoothstep(1.5, 0., deep); }
        else if (t == ts) { float post = smoothstep(.10, .06, abs(fract(h.z / 1.5) - .5) * 1.5), leaf = texture2D(uNoise, h.zy * vec2(.22, .30)).g; c = mix(vec3(.010, .045, .040), vec3(.030, .13, .045), smoothstep(.35, .75, leaf)); c = mix(c, vec3(.05, .16, .22), smoothstep(1.5, 2.1, h.y + (leaf - .5) * .8)); c = mix(c, vec3(.04, .20, .17), post); }
        else { float leaf = texture2D(uNoise, h.xy * .24).g; c = mix(vec3(.008, .032, .030), vec3(.022, .085, .13), smoothstep(1.0, 1.9, h.y + (leaf - .5) * 2.)); vec2 bar = abs(fract(h.xy / vec2(.8, .9) + .5) - .5) * vec2(.8, .9); c = mix(c, vec3(.03, .10, .09), smoothstep(.07, .04, min(bar.x, bar.y)) * smoothstep(.9, 1.5, h.y)); }
        // The fire sits in the heap. It lights the tiles before it, the edge of the heap, and the air.
        vec3 warm = vec3(2.6, .80, .13) * beat; vec2 g = (p + d * th).xy; float hill = 1.02 * exp(-g.x * g.x * .55) + .10 * (texture2D(uNoise, g * .5).g - .5), fire = length((g - vec2(0., 1.15)) * vec2(1., .72));
        if (t == tf) c += c * warm * 2.4 * exp(-1.1 * length(vec2(h.x * .8, max(0., 3.9 - deep)))); else c += c * warm * 1.6 * exp(-.6 * abs(deep - 4.3));
        if (th < t) { float flame = smoothstep(.62, .10, length(vec2(g.x * 1.25 + sin(g.y * 5. - uTime * 6.) * .07 * g.y, (g.y - 1.18) * (g.y > 1.18 ? .62 : 1.5)))); c = mix(c, mix(vec3(2.2, .55, .05), vec3(3.0, 1.9, .55), flame), smoothstep(.05, .5, flame)); c = mix(c, vec3(.030, .017, .012) + warm * .30 * smoothstep(.30, .0, hill - g.y) * exp(-g.x * g.x * .7), smoothstep(.0, .05, hill - g.y)); }
        c += warm * .16 * exp(-1.5 * fire * fire); gl_FragColor = vec4(shadeGrade(c * mix(.5, 1., uOpen)), 1.);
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
      void main() { float a = (1. - vQ.x * vQ.x) * smoothstep(1., .15, vQ.y) * uOpen, run = smoothstep(.35, .0, abs(fract(vQ.y * 1.6 + uTime * .7) - .5)) * uCall; gl_FragColor = vec4(shadeGrade(vec3(1.3, .86, .26) * a * (.34 + .55 * run) * ${low ? ".06" : ".7"}), 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  })); light.renderOrder = 3; light.frustumCulled = false; group.add(light);
  const flash = sunFlash(at); group.add(flash);
  const m = new Matrix4(), t = new Matrix4(); const seenFrom = new Vector3(0, 0, 40); let open = 0, speed = 0, hot = 0;
  return {
    group, arrow: arrow.mesh, glow,
    update(o, call, eye, calm, rocket) { seenFrom.copy(eye); const want = o?.open ?? 0; speed += ((want - open) * 60 - speed * 9) / 60; open += speed / 60; hot = Math.max(0, Math.min(1, open)); uOpen.value = hot; uCall.value = call; arrow.update(foot, up, eye, call, calm, rocket); wings.forEach((x, i) => { const s = i ? 1 : -1; x.matrix.copy(at).multiply(m.makeTranslation(s * DOOR.half, 0, DOOR.z)).multiply(t.makeRotationY(s * 1.95 * open)); x.matrixWorldNeedsUpdate = true; }); light.visible = hot > 0.02; },
    follow(state: LevelState, dt: number) { carrots.update(state, dt, seenFrom); digs.update(state, dt); const p = state.rocket.pos; seaHero.value.set(p[0], p[1], p[2], state.phase === "planet" || state.phase === "presents" ? 1 : 0); },
    lamps(want) { digs.lamps(want); if (hot > 0.05) want(-70, v.copy(glow).addScaledVector(front, 2.2), 2.4 * hot, false); },
    event: carrots.event,
    dispose() { seaHero.value.w = 0; flash.geometry.dispose(); flash.material.dispose(); arrow.dispose(); carrots.dispose(); digs.dispose(); for (const o of [frame, ...wings]) o.geometry.dispose(); hall.geometry.dispose(); hall.material.dispose(); rug.dispose(); light.material.dispose(); },
  };
}
