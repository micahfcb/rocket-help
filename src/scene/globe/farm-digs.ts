/**
 * A fire that runs in the earth: a hump of fresh clods with a dark furrow behind it, a crack that opens a short way ahead of it, and smoke out of the hump. No flame.
 * All ways together are one mesh. Each way is laid out once, when its fire dives, and then only one number for each way changes.
 */
import { AddEquation, BufferAttribute, BufferGeometry, CustomBlending, DoubleSide, DynamicDrawUsage, Group, InstancedBufferAttribute, InstancedBufferGeometry, Matrix4, Mesh, OneFactor, OneMinusSrcAlphaFactor, PlaneGeometry, ShaderMaterial, Vector3, Vector4 } from "three";
import { GLOBE_R, type Dir, type LevelState, type PlaceDef } from "../../contract.ts";
import { digAt } from "../../sim/dig.ts";
import { changed, has, many } from "../kit.ts";
import { look, SHADE, type Finish } from "../shade.ts";
import { metres } from "./layout.ts";
import { drawnPoint } from "./shape.ts";

/** Ways that lie on the planet at once, steps along and across one way. */
const WAYS = 5, LONG = 72, WIDE = 8, HALF = 1.0, PUFFS = 44, LIFE = 1.7;
/** The cracks of the hump are dark red coals, no flame. */
export const COALS: NonNullable<Finish["extra"]> = { name: "coals", change(x) { x.fragmentShader = x.fragmentShader.replace("#include <opaque_fragment>", "outgoingLight = mix(outgoingLight, vec3(.50, .070, .014), .92 * smoothstep(.22, .60, outgoingLight.r - outgoingLight.b * 1.6));\n#include <opaque_fragment>"); } };
export type Digs = { group: Group; update(state: LevelState, dt: number): void; lamps(want: (key: number, at: Vector3, power: number, hot: boolean) => void): void; dispose(): void };

export function createDigs(place: PlaceDef, low: boolean): Digs {
  const group = new Group(), verts = WAYS * (LONG + 1) * (WIDE + 1), at = new Float32Array(verts * 3), q = new Float32Array(verts * 3), index: number[] = []; group.name = "digs";
  for (let w = 0; w < WAYS; w++) for (let i = 0; i <= LONG; i++) for (let k = 0; k <= WIDE; k++) { const v = w * (LONG + 1) * (WIDE + 1) + i * (WIDE + 1) + k; q[v * 3] = (k / WIDE) * 2 - 1; q[v * 3 + 2] = w; if (i < LONG && k < WIDE) index.push(v, v + 1, v + WIDE + 1, v + 1, v + WIDE + 2, v + WIDE + 1); }
  const shape = new BufferGeometry(), aAt = new BufferAttribute(at, 3).setUsage(DynamicDrawUsage), aQ = new BufferAttribute(q, 3).setUsage(DynamicDrawUsage); shape.setAttribute("position", aAt); shape.setAttribute("aQ", aQ); shape.setIndex(index);
  /** For each way: x metres that it has run, y its whole length, z how high the hump stands, w 1 fresh to 0 gone. */
  const real = has("hump"), uWay = { value: Array.from({ length: WAYS }, () => new Vector4(0, 1, 0, 0)) };
  const earth = new Mesh(shape, new ShaderMaterial({
    uniforms: { ...look, uWay }, side: DoubleSide, dithering: true, defines: { ...(low ? { PLAIN: 1 } : {}), BODY: real ? ".30" : "1.10" },
    vertexShader: `${SHADE} attribute vec3 aQ; uniform vec4 uWay[${WAYS}]; varying vec3 vW, vQ; varying vec2 vD; varying float vHump;
      void main() {
        vec4 w = uWay[int(aQ.z + .5)]; float d = aQ.y - w.x, x = aQ.x, left = w.y - aQ.y; vQ = vec3(aQ.x, aQ.y, w.w); vD = vec2(d, left); if (w.w < .01) { gl_Position = vec4(2., 2., 2., 1.); vW = position; vHump = 0.; return; }
        vec3 up = normalize(position); float clods = shNoise(position * 3.7) * .6 + shNoise(position * 7.9) * .4, across = 1. - x * x, near = smoothstep(.6, 2.2, left);
        // Behind the hump: two walls of loose earth with a dent between them. Ahead: only the skin of the ground rises.
        float open = smoothstep(.0, .35, aQ.y), trail = smoothstep(.25, -.55, d) * (.20 * smoothstep(.66, .46, abs(x)) * smoothstep(.0, .42, abs(x)) + .03) * (.4 + 1.2 * clods) * open, ahead = smoothstep(2.9, .2, d) * smoothstep(-.2, .3, d) * .16 * across;
        float body = exp(-(d + .35) * (d + .35) / (d > -.35 ? .40 : .75)) * w.z, hump = body * (BODY * pow(max(across, 0.), .60) * (.72 + .60 * clods) + .10 * sin(uTime * 19. + aQ.y * 5.)); vHump = body;
        float h = (max(trail, ahead) * near + hump) * w.w - .07 * smoothstep(.75, 1., abs(x)) - .05 * smoothstep(.55, .75, abs(x)) * (1. - body) - .02; vec3 p = position + up * (h + .035); vW = p; gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.);
      }`,
    fragmentShader: `#define SHADE_FRAGMENT
      #include <common>
      #include <dithering_pars_fragment>
      ${SHADE} varying vec3 vW, vQ; varying vec2 vD; varying float vHump;
      void main() {
        float x = vQ.x, d = vD.x; if (vQ.z < .01) discard;
        // The outline is torn. Ahead only cracks show: one that runs on, and short ones to its sides.
        vec4 a = texture2D(uNoise, vec2(vQ.y * .16, x * .22) + .3), b = texture2D(uNoise, vec2(vQ.y * .055, .7)); float torn = abs(x) + (a.g - .5) * .55, behind = smoothstep(.30, .0, d); if (torn > mix(.62, .97, smoothstep(.1, .5, vHump)) * smoothstep(-.1, .9, vQ.y + (a.r - .5) * .8)) discard; if (vD.y < .9 && vHump < .15) discard;
        float line = abs(x * ${HALF.toFixed(2)} - (b.r - .5) * 1.1 - .18 * sin(vQ.y * 5.)), crack = smoothstep(.13, .05, line * mix(1., 2.2, smoothstep(.4, 2.6, d))), split = smoothstep(.10, .03, abs(fract(vQ.y * 1.15) - .5 + x * .22 * sign(x)) * .5) * smoothstep(.62, .2, abs(x)); crack = max(crack, split * .8) * smoothstep(2.7, 2.1, d);
        if (d > .30 && crack < .5) discard;
        vec3 n = normalize(cross(dFdx(vW), dFdy(vW))), u = normalize(vW); n *= sign(dot(n, cameraPosition - vW)); n = normalize(n + u * .7 + (vec3(a.r, a.g, a.b) - .5) * .9); vec3 sun = sunAt(vW);
        vec3 c = mix(vec3(.070, .042, .028), vec3(.200, .128, .080), smoothstep(.40, .75, a.g)); c = mix(c * .50, c * 1.25, smoothstep(.1, .5, vHump)); c = mix(c, vec3(.030, .018, .014), max(d > .30 ? 1. : 0., (1. - smoothstep(.10, .34, abs(x))) * smoothstep(-.4, -1.4, d) * .75));
        vec3 col = c * (sunColorAt(vW, 0.) * max(dot(n, sun), 0.) + skyLight(n, u, 0.)) + c * spotLight(vW, n);
        // Heat in the cracks of the hump, dark red. It is no flame.
        float veins = smoothstep(.075, .0, abs(a.b - .42)) * smoothstep(.45, .95, vHump); col += vec3(.75, .10, .012) * veins * (.75 + .25 * sin(uTime * 8. + vQ.y * 3.)); if (d > .30) col += vec3(.42, .06, .01) * smoothstep(2., .3, d) * .5;
        gl_FragColor = vec4(shadeFinish(col, vW), 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <dithering_fragment>
      }`,
  })); earth.frustumCulled = false; earth.name = "furrows"; earth.visible = false; group.add(earth);
  // The hump itself: clods with glowing cracks. It rises where a fire dives, and shakes while it runs.
  // Its cracks are dark red coals: it must not look like a flame, and it must stay quieter than the carrot.
  const coals = real ? changed("hump", COALS) : null;
  const humps = real ? many("hump", WAYS) : [], seat = new Matrix4(), size = new Vector3(), ahead = new Vector3(); for (const h of humps) { h.frustumCulled = false; h.visible = false; if (coals) h.material = coals; group.add(h); }

  // Smoke out of the hump: puffs that stay where they came out, so they draw the way that it has run.
  const puff = new InstancedBufferGeometry(), card = new PlaneGeometry(2, 2); puff.index = card.index; puff.setAttribute("position", card.getAttribute("position")); const aPuff = new InstancedBufferAttribute(new Float32Array(PUFFS * 4), 4).setUsage(DynamicDrawUsage), aAge = new InstancedBufferAttribute(new Float32Array(PUFFS * 2), 2).setUsage(DynamicDrawUsage); puff.setAttribute("aPuff", aPuff); puff.setAttribute("aAge", aAge); puff.instanceCount = 0;
  const smoke = new Mesh(puff, new ShaderMaterial({
    uniforms: look, transparent: true, depthWrite: false, premultipliedAlpha: true, blending: CustomBlending, blendEquation: AddEquation, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor,
    vertexShader: `${SHADE} attribute vec4 aPuff; attribute vec2 aAge; varying vec2 vQ; varying vec3 vK, vL, vW;
      void main() {
        float k = aAge.x; vec3 up = normalize(aPuff.xyz), wind = normalize(cross(up, vec3(.2, .9, .35))), mid = aPuff.xyz + up * (.60 + 1.3 * (1. - pow(1. - k, 1.7))) + wind * k * k * .9; float size = (.28 + .72 * pow(k, .7)) * (.8 + .4 * aPuff.w);
        vec3 eye = normalize(cameraPosition - mid), side = normalize(cross(up, eye)), rise = cross(eye, side); vW = mid + (side * position.x + rise * position.y) * size; vQ = position.xy; vK = vec3(k, aPuff.w, aAge.y); vec3 sun = sunAt(mid); vL = vec3(dot(sun, side), dot(sun, rise), dot(sun, eye)); gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.);
      }`,
    fragmentShader: `#define SHADE_FRAGMENT
      ${SHADE} varying vec2 vQ; varying vec3 vK, vL, vW;
      void main() {
        vec4 a = texture2D(uNoise, vQ * .16 + vK.y * 7.); vec2 d = vQ + (a.rg - .5) * .75; float l = length(d); if (l > 1.) discard; vec3 n = normalize(vec3(d, sqrt(max(0., 1. - l * l)) + .2)); float lit = clamp(dot(n, vL) * .6 + .4, 0., 1.);
        vec3 c = mix(vec3(.060, .050, .058), vec3(.40, .35, .33), lit * (.6 + .5 * a.g)) + vec3(1.1, .22, .03) * exp(-vK.x * 9.) * clamp(.3 - n.y, 0., 1.); float alpha = smoothstep(1., .55, l) * smoothstep(0., .08, vK.x) * smoothstep(1., .35, vK.x) * vK.z * .85;
        gl_FragColor = vec4(shadeGrade(mix(c, hazeColor(vW), hazeAt(vW) * .5)), alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        gl_FragColor.rgb *= gl_FragColor.a;
      }`,
  })); smoke.frustumCulled = false; smoke.renderOrder = 18; smoke.name = "hump smoke"; smoke.visible = false; group.add(smoke);

  type Way = { id: number; key: string; run: number; all: number; hump: number; fresh: number; alive: boolean; at: Vector3; way: Vector3 };
  const ways: Way[] = Array.from({ length: WAYS }, () => ({ id: -1, key: "", run: 0, all: 1, hump: 0, fresh: 0, alive: false, at: new Vector3(), way: new Vector3() })), cloud = Array.from({ length: PUFFS }, () => ({ x: 0, y: 0, z: 0, age: 9, seed: 0, thick: 0 })), side = new Vector3(), up = new Vector3(), next1 = new Vector3(); let turn = 0, due = 0, puffAt = 0;
  const lay = (slot: number, d: { from: Dir; by: Dir; to: number }) => {
    const points = Array.from({ length: LONG + 1 }, (_, i) => digAt(place, d, i / LONG)); let far = 0, v = slot * (LONG + 1) * (WIDE + 1);
    points.forEach((p, i) => { if (i) far += metres(points[i - 1], p); up.set(...p); next1.set(...points[Math.min(LONG, i + 1)]).sub(side.set(...points[Math.max(0, i - 1)])); side.crossVectors(up, next1).normalize(); const own = new Vector3(); for (let k = 0; k <= WIDE; k++, v++) { own.copy(up).addScaledVector(side, (((k / WIDE) * 2 - 1) * HALF) / GLOBE_R).normalize(); drawnPoint(place, own.toArray() as Dir).toArray(at, v * 3); q[v * 3 + 1] = far; } });
    aAt.needsUpdate = aQ.needsUpdate = true; return far;
  };
  return {
    group,
    update(state, dt) {
      for (const w of ways) w.alive = false;
      for (const d of state.digs ?? []) {
        const key = `${d.id} ${d.to} ${d.from[0].toFixed(3)}`; let w = ways.find((x) => x.key === key);
        if (!w) { const slot = turn++ % WAYS; w = ways[slot]; w.key = key; w.id = d.id; w.all = lay(slot, d); w.hump = 0; } w.fresh = 1; w.alive = true; w.run = d.p * w.all; const p = digAt(place, d, d.p); drawnPoint(place, p).toArray(at1); w.at.set(at1[0], at1[1], at1[2]); const before = digAt(place, d, Math.max(0, d.p - 0.04)), after = digAt(place, d, Math.min(1, d.p + 0.04)); w.way.set(after[0] - before[0], after[1] - before[1], after[2] - before[2]);
      }
      let any = false, risen = 0; ways.forEach((w, i) => { w.hump += ((w.alive ? 1 : 0) - w.hump) * (1 - Math.exp(-(w.alive ? 9 : 12) * dt)); if (!w.alive && w.fresh > 0) { w.fresh = Math.max(0, w.fresh - dt / 16); if (w.fresh === 0) w.key = ""; } if (w.fresh > 0) any = true; uWay.value[i].set(w.run, w.all, w.hump, Math.min(1, w.fresh * 2.5)); }); earth.visible = any;
      for (const w of ways) if (w.hump > 0.02 && w.fresh > 0 && humps.length) {
        const t = look.uTime.value * 9 + w.id * 2; up.copy(w.at).normalize(); ahead.copy(w.way).projectOnPlane(up).normalize(); side.crossVectors(up, ahead); seat.makeBasis(side, up, ahead).scale(size.set(1.25 + 0.03 * Math.sin(t), (1.55 + 0.10 * Math.sin(t * 1.3)) * w.hump, 1.25)).setPosition(next1.copy(w.at).addScaledVector(up, 0.02).addScaledVector(side, 0.05 * Math.sin(t * 0.7)));
        for (const h of humps) h.setMatrixAt(risen, seat); risen++;
      }
      for (const h of humps) { h.count = risen; h.visible = risen > 0; h.instanceMatrix.needsUpdate = true; }
      due -= dt; if (due < 0) { due = low ? 0.085 : 0.06; for (const w of ways) if (w.alive) { const c = cloud[puffAt++ % PUFFS], r = 0.35; c.seed = (puffAt * 0.618034) % 1; c.x = w.at.x + (c.seed - 0.5) * r; c.y = w.at.y + (((c.seed * 7) % 1) - 0.5) * r; c.z = w.at.z + (((c.seed * 13) % 1) - 0.5) * r; c.age = 0; c.thick = Math.min(1, Math.max(0.08, (w.all - w.run - 2) / 3)); } }
      let n = 0; for (const c of cloud) { if (c.age >= LIFE) continue; c.age += dt; if (c.age >= LIFE) continue; aPuff.setXYZW(n, c.x, c.y, c.z, c.seed); aAge.setXY(n, c.age / LIFE, c.thick); n++; } puff.instanceCount = n; smoke.visible = n > 0; aPuff.needsUpdate = aAge.needsUpdate = true;
    },
    lamps(want) { ways.forEach((w, i) => { if (w.alive) want(-80 - i, next1.copy(w.at).multiplyScalar(1 + 0.9 / GLOBE_R), 0.55 * w.hump, true); }); },
    dispose() { for (const h of humps) h.dispose(); coals?.dispose(); shape.dispose(); earth.material.dispose(); puff.dispose(); card.dispose(); smoke.material.dispose(); },
  };
}
const at1: number[] = [0, 0, 0];
