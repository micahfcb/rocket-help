/** Dust of the race planet, two draw calls: long low veils that travel with the wind around the whole ball, and the clouds behind the wheels of the cars. */
import { AddEquation, CustomBlending, DoubleSide, Group, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, OneFactor, OneMinusSrcAlphaFactor, PlaneGeometry, ShaderMaterial, Vector3 } from "three";
import { GLOBE_R, type LevelState, type PlaceDef, type Tier } from "../../contract.ts";
import { roadAt } from "../../sim/track.ts";
import { look, SHADE } from "../shade.ts";
import { WIND_WAY } from "./race-dunes.ts";
import { randomFrom } from "./layout.ts";
import { SOFT_EDGE } from "./red-dust.ts";

const VEILS: Record<Tier, number> = { low: 26, mid: 44, high: 64 }, PUFFS: Record<Tier, number> = { low: 40, mid: 64, high: 88 };
/** A puff lives so many seconds, and a car leaves one after so many metres. */
const LIFE = 1.7, EACH: Record<Tier, number> = { low: 1.0, mid: 0.72, high: 0.55 };
const COVER = { transparent: true, depthWrite: false, side: DoubleSide, premultipliedAlpha: true, blending: CustomBlending, blendEquation: AddEquation, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor } as const;
const R = GLOBE_R.toFixed(1), WIND = `vec3(${WIND_WAY.map((x) => x.toFixed(3)).join(", ")})`;

export function createRaceDust(place: PlaceDef, tier: Tier): { group: Group; update(state: LevelState, dt: number): void; dispose(): void } {
  const group = new Group(), rnd = randomFrom(91), n = VEILS[tier], strip = new PlaneGeometry(1, 1, 6, 1).translate(0, 0.5, 0), shape = new InstancedBufferGeometry(), from = new InstancedBufferAttribute(new Float32Array(n * 3), 3), kind = new InstancedBufferAttribute(new Float32Array(n * 4), 4); group.name = "dust";
  for (let i = 0; i < n; i++) { const y = 1 - (2 * i + 1) / n, r = Math.sqrt(1 - y * y), a = i * 2.399963 + 0.7; from.setXYZ(i, Math.cos(a) * r, y, Math.sin(a) * r); kind.setXYZW(i, 3.6 + rnd() * 3.4, 0.6 + rnd() * 0.8, rnd(), 0.75 + rnd() * 0.6); }
  shape.index = strip.index; shape.setAttribute("position", strip.getAttribute("position")); shape.setAttribute("aFrom", from); shape.setAttribute("aKind", kind); shape.instanceCount = n;
  const veils = new Mesh(shape, new ShaderMaterial({
    ...COVER, uniforms: look,
    vertexShader: `${SHADE} attribute vec3 aFrom; attribute vec4 aKind; varying vec3 vC, vW; varying vec4 vK;
      void main() {
        // The veil travels on a circle around the axis that lies across the wind, and starts again after a gust.
        vec3 axis = normalize(cross(aFrom, ${WIND} - aFrom * dot(${WIND}, aFrom))); float gust = uTime * .16 * aKind.w + aKind.z * 7., t = fract(gust), a = (t - .5) * .95; vec3 u = normalize(aFrom * cos(a) + cross(axis, aFrom) * sin(a)), way = cross(axis, u);
        float x = position.x, show = smoothstep(0., .25, t) * smoothstep(1., .70, t); vec3 on = normalize(u + way * x * aKind.x / ${R}), side = normalize(cross(way, normalize(cameraPosition - u * ${R}))); if (dot(side, u) < 0.) side = -side; side = normalize(side + u * .8);
        float wave = sin(x * 5. + aKind.z * 40. + uTime * 1.1) * .16; vW = on * (${R} + .30 + wave * .5) + side * (position.y - .22) * aKind.y;
        vec3 toEye = cameraPosition - vW; float dist = length(toEye), back = pow(max(dot(toEye / dist, -sunAt(vW)), 0.), 2.), party = partyAt(vW); vC = vec3(1., .77, .47) * (sunColorAt(vW, party) * (.25 + .26 * back) + skyLight(u, u, party) * .40);
        vK = vec4(x + .5, position.y, aKind.z, show * smoothstep(.97, .75, abs(dot(way, toEye / dist))) * step(-.2, dot(u, cameraPosition))); gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.);
      }`,
    fragmentShader: `#define SHADE_FRAGMENT
      ${SHADE} varying vec3 vC, vW; varying vec4 vK;
      ${SOFT_EDGE}
      void main() {
        vec4 n = texture2D(uNoise, vec2(vK.x * .38 + vK.z * 7. - uTime * .05, vK.y * .16 + vK.z * 3.)), t = texture2D(uNoise, vec2(vK.x * .30 + vK.z * 3. - uTime * .09, vK.y * .95 + n.g * .12)); float ends = vK.x * (1. - vK.x) * 4., high = vK.y + (n.g - .5) * .45;
        float a = smoothstep(.30, .72, n.r * .62 + n.b * .2 + .22 * ends) * (.45 + 1.1 * smoothstep(.42, .74, t.r)) * smoothstep(0., .6, ends) * smoothstep(.0, .30, high) * smoothstep(1., .38, high); a = .42 * (1. - exp(-a * vK.w * 3.2)) * soft(vK.xy) * smoothstep(8., 20., distance(vW, cameraPosition)); if (a < .004) discard;
        gl_FragColor = vec4(shadeGrade(mix(vC, hazeColor(vW), hazeAt(vW) * .7)), a);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        gl_FragColor.rgb *= gl_FragColor.a;
      }`,
  })); veils.frustumCulled = false; veils.renderOrder = 17; veils.name = "veils"; group.add(veils);

  const many = PUFFS[tier], quad = new PlaneGeometry(2, 2), cloud = new InstancedBufferGeometry(), at = new InstancedBufferAttribute(new Float32Array(many * 4), 4), more = new InstancedBufferAttribute(new Float32Array(many * 4), 4); cloud.index = quad.index; cloud.setAttribute("position", quad.getAttribute("position")); cloud.setAttribute("aAt", at); cloud.setAttribute("aMore", more); cloud.instanceCount = 0;
  const puffs = new Mesh(cloud, new ShaderMaterial({
    ...COVER, uniforms: look,
    // aAt: place and age 0 to 1. aMore: the way it was thrown, and a number of its own.
    vertexShader: `${SHADE} attribute vec4 aAt, aMore; varying vec2 vQ; varying vec4 vK; varying vec3 vL, vC, vW;
      void main() {
        vec3 u = normalize(aAt.xyz), eye = normalize(cameraPosition - aAt.xyz), side = normalize(cross(u, eye)), rise = cross(eye, side); float old = aAt.w, out1 = 1. - pow(1. - old, 2.), size = (.34 + 1.05 * out1) * (.8 + .5 * fract(aMore.w * 7.3)), turn = aMore.w * 20. + old * 1.2;
        vec3 w = ${WIND}; w = normalize(w - u * dot(w, u)); vec3 mid = aAt.xyz + aMore.xyz * out1 + u * (.18 + .75 * out1) + w * old * old * 1.4; vQ = position.xy; vW = mid + (side * position.x + rise * position.y) * size + eye * .3; vec3 sun = sunAt(vW); vL = vec3(dot(sun, side), dot(sun, rise), dot(sun, eye));
        float party = partyAt(vW); vC = sunColorAt(vW, party); vK = vec4(smoothstep(0., .10, old) * pow(1. - old, 1.3), aMore.w, cos(turn), sin(turn)); gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.);
      }`,
    fragmentShader: `#define SHADE_FRAGMENT
      ${SHADE} varying vec2 vQ; varying vec4 vK; varying vec3 vL, vC, vW;
      void main() {
        vec2 q = mat2(vK.z, vK.w, -vK.w, vK.z) * vQ; vec4 n = texture2D(uNoise, q * .16 + vK.y * 5.); float l = length(vQ) + (n.r - .5) * .75 + (n.b - .5) * .3, a = smoothstep(1., .30, l) * smoothstep(1., .86, length(vQ)) * vK.x * .74; if (a < .005) discard;
        vec3 d = normalize(vec3(vQ + (n.rg - .5) * 1.2, sqrt(max(.05, 1. - dot(vQ, vQ))))); float lit = clamp(dot(d, vL) * .6 + .45, 0., 1.); vec3 c = vec3(.92, .66, .38) * (vC * .34 * lit + uSky * .45) + spotLight(vW, normalize(vW)) * vec3(.34, .22, .12);
        gl_FragColor = vec4(shadeGrade(mix(c, hazeColor(vW), hazeAt(vW))), a);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        gl_FragColor.rgb *= gl_FragColor.a;
      }`,
  })); puffs.frustumCulled = false; puffs.renderOrder = 16; puffs.name = "puffs"; group.add(puffs);
  type Puff = { x: number; y: number; z: number; t: number; vx: number; vy: number; vz: number; seed: number }; const all: Puff[] = Array.from({ length: many }, () => ({ x: 0, y: 0, z: 0, t: 9, vx: 0, vy: 0, vz: 0, seed: 0 })), last = new Map<number, number>(), side = new Vector3(), w = new Vector3(); let next = 0, count = 0;
  return {
    group,
    update(state, dt) {
      for (const p of all) p.t += dt;
      for (const c of [...(state.cars ?? []), ...(state.tanker ? [state.tanker] : [])]) {
        const was = last.get(c.id), gone = was === undefined ? 99 : Math.abs(c.m - was); if (gone < EACH[tier] * (c.brake > 0.2 && c.brake < 1 ? 0.6 : 1)) continue; last.set(c.id, c.m); if (gone > 5 || c.speed < 0.6) continue;
        const r = roadAt(place, c.m - 1.2), s = ++count % 2 ? 1 : -1, strong = Math.min(1, c.speed / 6) * (c.brake > 0.2 ? 1.5 : 1); w.set(...r.way); side.crossVectors(w, side.set(...r.dir)); const q = all[next = (next + 1) % many];
        q.x = r.pos[0] + side.x * s * 0.75; q.y = r.pos[1] + side.y * s * 0.75; q.z = r.pos[2] + side.z * s * 0.75; q.t = 0; q.seed = (count * 0.618034) % 1; const out1 = 0.55 * strong; q.vx = side.x * s * out1 - w.x * 0.5 * strong; q.vy = side.y * s * out1 - w.y * 0.5 * strong; q.vz = side.z * s * out1 - w.z * 0.5 * strong;
      }
      let k = 0; for (const p of all) if (p.t < LIFE) { at.setXYZW(k, p.x, p.y, p.z, p.t / LIFE); more.setXYZW(k++, p.vx, p.vy, p.vz, p.seed); } cloud.instanceCount = k; puffs.visible = k > 0; at.needsUpdate = more.needsUpdate = k > 0;
    },
    dispose() { for (const m of [veils, puffs]) { m.geometry.dispose(); m.material.dispose(); } strip.dispose(); quad.dispose(); },
  };
}
