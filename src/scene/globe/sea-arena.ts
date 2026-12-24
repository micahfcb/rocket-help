/**
 * The fight with the umbrella on the open water: a flat sea under the moon, small islands with warm windows far behind, and the lighthouse on the left. Its beam lies on the umbrella, and gets bright while the umbrella is stuck.
 * Children watch from boats and from rubber rings. Only pictures: the rules know nothing of all this.
 */
import { AddEquation, Color, CustomBlending, DoubleSide, Group, InstancedBufferAttribute, InstancedBufferGeometry, InstancedMesh, Matrix4, Mesh, MeshLambertMaterial, OneFactor, OneMinusSrcAlphaFactor, PlaneGeometry, Quaternion, ShaderMaterial, TorusGeometry, Vector3, Vector4 } from "three";
import type { Tier } from "../../contract.ts";
import { createKids, SCARVES } from "../cast/kids.ts";
import type { UmbrellaActor } from "../cast/umbrella.ts";
import { finish, look, SHADE } from "../shade.ts";
import type { Arena } from "./honey-arena.ts";
import { randomFrom } from "./layout.ts";
import { MOONLIT, OPEN_NIGHT } from "./sea-air.ts";
import { SWELL, washUniform, WATER } from "./sea-ground.ts";
import { LAMP_UP, type SeaPiece } from "./sea-props.ts";
import { seaSet } from "./sea-real.ts";

/** Height of the water: the hook of the umbrella stands on it, see run/notes/umbrella.md. */
export const OPEN_SEA = -4.85;
/** Where the moon stands: behind on the right. x and z its side, w its height in radians. */
export const MOON_AT = new Vector4(0.36, 0, -0.93, 0.108);
const Y = new Vector3(0, 1, 0), TOWER = new Vector3(-20, OPEN_SEA, -40), BIG = 1.7;
/** Writes the colour `c` that covers by `cover`, after the tone curve, as in sea-beam.ts. */
export const SOFT = `
        gl_FragColor = vec4(shadeGrade(c), 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        gl_FragColor = vec4(gl_FragColor.rgb * cover, cover);`;
export const PRE = { transparent: true, depthWrite: false, premultipliedAlpha: true, blending: CustomBlending, blendEquation: AddEquation, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor } as const;

/** Flat open water that melts into the sky. `level`: its height. Also around the deck of the ferry. */
export function createOpenWater(level: number, middle: number, moon: Vector4, low: boolean, /** The dark night of the umbrella: deep water, a path of broken moonlight, sharp crests near the eye. */ dark = false): Mesh<PlaneGeometry, ShaderMaterial> {
  const water = new Mesh((dark ? new PlaneGeometry(620, 420, 1, 1).rotateX(-Math.PI / 2).translate(0, level, middle - 115) : new PlaneGeometry(340, 300, 1, 1).rotateX(-Math.PI / 2).translate(0, level, middle)), new ShaderMaterial({
    uniforms: { ...look, ...washUniform, uMoonAt: { value: moon } }, dithering: true, defines: { PATH: "70.", ...(low ? { PLAIN: 1 } : {}), ...(dark ? { DARK: 1 } : {}) },
    vertexShader: "varying vec3 vW; void main() { vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }",
    fragmentShader: `#define SHADE_FRAGMENT
      #include <common>
      #include <dithering_pars_fragment>
      ${SHADE} ${MOONLIT} ${OPEN_NIGHT} ${SWELL} varying vec3 vW; uniform vec4 uMoonAt;
      void main() {
        vec3 p = vW, u = vec3(0., 1., 0.), to = cameraPosition - p; float dist = length(to), party = 0., shade = 1., depth = .8; vec3 view = to / dist, way = normalize(vec3(uMoonAt.x, 0., uMoonAt.z)), vSun = normalize(vec3(uMoonAt.x, .35, uMoonAt.z)), vSunC = vec3(2.1, 2.7, 3.3); // the moon, not the lamp that lights the umbrella
        vec2 drift = vec2(.013, .009) * uTime; vec4 rip = texture2D(uNoise, p.xz * .30 + drift);
        #ifndef PLAIN
          rip = clamp(((rip + texture2D(uNoise, p.zx * .43 - drift * 1.3 + .31)) * .5 - .5) * 1.45 + .5, 0., 1.);
        #endif
        float far = smoothstep(16., 74., dist), glint = mix(glintAt(p), .5, far); rip = mix(rip, vec4(.5), far * .8); vec4 w = swell(p) * mix(1., .25, far); vec3 paint = mix(vec3(.080, .345, .510), vec3(.120, .420, .580), .5 + .5 * w.w);
        #ifdef DARK
          // Wavelets: each is a sharp bright brow over a dark hollow. They grow toward the eye, and far away the water is calm.
          float close = smoothstep(46., 13., dist); vec2 q = p.xz + .5 * w.xz + vec2(uTime * .10, uTime * .16); vec4 a = texture2D(uNoise, q * vec2(.050, .115)), b = texture2D(uNoise, q.yx * vec2(.260, .110) + vec2(.3, -uTime * .010));
          float h1 = a.r * .62 + b.g * .38 + w.w * .10, brow = 1. - abs(h1 * 2. - 1.), crest = smoothstep(.90, .985, brow) * smoothstep(.42, .66, b.r * .6 + rip.g * .5), hollow = smoothstep(.52, .30, h1);
          vec3 n = normalize(vec3((rip.r - .5) * .30 * close - w.x * .8 + (a.g - .5) * .5, 1., (rip.g - .5) * .40 * close - w.z * .8 + (b.b - .5) * .6)); vec3 r = reflect(-view, n); r.y = abs(r.y) + .01;
          float graze = 1. - max(dot(n, view), 0.), fres = .04 + .60 * graze * graze * graze * graze;
          vec3 body = mix(vec3(.012, .072, .150), vec3(.026, .150, .250), smoothstep(.30, .70, h1)) * (1. - .45 * hollow * close), c = mix(body, nightSky(r, way, asin(clamp(r.y, 0., 1.))), fres);
          #ifdef PLAIN
            float broken = a.b * .45 + b.b * .55;
          #else
            float broken = texture2D(uNoise, vec2(p.x * .16, p.z * .21) + uTime * vec2(.006, .010)).r * .75 + .25 * b.r;
          #endif
          // The path of the moon: broken lights that lie under it and come toward the eye, wide near and narrow far.
          vec3 flat1 = normalize(vec3(-view.x, 0., -view.z)); float off = acos(clamp(dot(flat1, way), -1., 1.)), wide = mix(.120, .070, smoothstep(12., 80., dist)) * (.75 + .6 * a.g), path = exp(-off * off / (wide * wide)), fine = mix(glintAt(vec3(p.x * .62, 0., p.z * 1.15)), broken, smoothstep(30., 62., dist)), spark = smoothstep(.56, .70, fine * .72 + b.g * .30 + .05 * w.w);
          c += vec3(.42, .60, .74) * path * (.10 + .30 * smoothstep(.45, .7, h1)) + vec3(2.1, 2.35, 2.35) * spark * path * mix(1., .42, smoothstep(30., 62., dist)); c += vec3(.30, .48, .62) * spark * exp(-off * off * 9.) * .16;
          c += vec3(.20, .42, .56) * crest * close * (.55 + 1.5 * path); c += spotLight(p, n) * body * 1.6;
          vec3 away; vec2 wash = washAt(p, away); c = mix(c, vec3(.42, .62, .76), clamp(wash.y * smoothstep(.34, .70, glint * .5 + rip.g * .5), 0., 1.) * .55);
          c = mix(c, hazeAt(-view, way), smoothstep(26., 105., dist) * .97); gl_FragColor = vec4(shadeGrade(c), 1.);
        #else
        ${WATER}
        // Far away the water melts into the milky air over it.
        float low = asin(clamp(-view.y, -1., 1.)) + .02, melt = smoothstep(20., 92., dist); vec3 air = moonSky(-view, u, way, max(low, 0.) * 2.7, 0.); /* the same as createOpenAir and without haze of its own, so there is no line */ gl_FragColor = vec4(mix(shadeFinish(c, p), shadeGrade(air), melt), 1.);
        #endif
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <dithering_fragment>
      }`,
  })); water.frustumCulled = false; return water;
}
/** Long low banks of fog that stand behind. at: x, y, z, seed for each. The uniform `uThick` says how much they cover. */
export function createFogBanks(at: Float32Array, level: number, moon: Vector4): Mesh<InstancedBufferGeometry, ShaderMaterial> {
  const quad = new PlaneGeometry(2, 2), shape = new InstancedBufferGeometry(); shape.index = quad.index; shape.setAttribute("position", quad.getAttribute("position")); shape.setAttribute("aAt", new InstancedBufferAttribute(at, 4)); shape.instanceCount = at.length / 4;
  const fog = new Mesh(shape, new ShaderMaterial({
    ...PRE, uniforms: { ...look, uMoonAt: { value: moon }, uThick: { value: 0.5 }, uTall: { value: 2.3 } },
    vertexShader: "attribute vec4 aAt; uniform float uTime, uTall; varying vec2 vQ; varying vec3 vW; varying float vS; void main() { vQ = position.xy; vS = aAt.w; vec3 eye = cameraPosition - aAt.xyz, side = normalize(vec3(eye.z, 0., -eye.x)); vW = aAt.xyz + side * (position.x * 8.5 + sin(uTime * .05 + aAt.w * 30.) * 3.) + vec3(0., position.y * uTall, 0.); gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.); }",
    fragmentShader: `#define SHADE_FRAGMENT
      ${SHADE} varying vec2 vQ; varying vec3 vW; varying float vS; uniform vec4 uMoonAt; uniform float uThick;
      void main() { vec4 a = texture2D(uNoise, vQ * vec2(.5, .18) + vS * 7. + uTime * vec2(.008, .003)); float cover = smoothstep(1., .1, length(vQ) + (a.r - .5) * .9) * smoothstep(1., .72, max(abs(vQ.x), abs(vQ.y))) * (.6 + .4 * a.g) * uThick * smoothstep(5., 12., distance(vW, cameraPosition)) * smoothstep(${level.toFixed(2)}, ${(level + 1).toFixed(2)}, vW.y); vec3 v = normalize(vW - cameraPosition), c = mix(uMistColor, uMistMoon, pow(max(dot(v, normalize(vec3(uMoonAt.x, .1, uMoonAt.z))), 0.), 9.));${SOFT} }`,
  })); fog.frustumCulled = false; fog.renderOrder = 1; return fog;
}

export function createSeaArena(tier: Tier, umbrella: UmbrellaActor): Arena {
  const group = new Group(), low = tier === "low", rnd = randomFrom(37), water = createOpenWater(OPEN_SEA, -60, MOON_AT, low, true); group.name = "arena"; group.add(water);
  // Islands, boats and the tower, all in one mesh. Dark rocks first, so that the bright water has an edge.
  const pieces: SeaPiece[] = [], put = (name: string, x: number, y: number, z: number, size: number, turn = 0, flat = 1) => pieces.push({ name, at: new Matrix4().compose(new Vector3(x, OPEN_SEA + y, z), new Quaternion().setFromAxisAngle(Y, turn), new Vector3(size, size * flat, size)) });
  const isle = (x: number, z: number, wide: number, house: string | null, turn: number) => { for (let i = 0; i < 5; i++) { const a = i * 1.257 + rnd(), r = wide * (i ? 0.62 : 0); put(`searock${i % 2}`, x + Math.sin(a) * r, -0.25, z + Math.cos(a) * r, wide * (i ? 0.42 + rnd() * 0.2 : 0.95), rnd() * 6, i ? 1 : 0.75); } if (house) put(house, x, wide * 0.42, z, wide * 0.52, turn); };
  isle(TOWER.x, TOWER.z, 4.2, null, 0); put("lighthouse", TOWER.x, 1.9, TOWER.z, BIG, 0.5); isle(16, -34, 3.0, "stilt1", -0.4); isle(27, -30, 2.6, "stilt2", -0.7); isle(-31, -30, 2.8, "stilt0", 0.8); isle(2, -58, 3.4, null, 0); isle(-13.5, -17, 0.9, null, 0); isle(14.5, -15, 1.0, null, 0); isle(-9, -46, 2.2, null, 0);
  put("pier", 15.2, 0, -30.6, 1.3, -0.5); put("boat0", -12.2, 0, -12.5, 1.35, 0.9); put("boat1", 12.4, 0, -11.5, 1.35, -0.8); put("boat1", 20, 0, -25, 1.3, 1.1); put("boat0", -21, 0, -24, 1.3, -0.5); for (const [x, z] of [[-9, -20], [9.5, -22], [-17, -8], [18, -7]] as const) put("buoy", x, 0, z, 1.05, x);
  const top = TOWER.clone().add(new Vector3(0, 1.9 + LAMP_UP * BIG, 0)); put("sealamp", top.x, top.y - OPEN_SEA, top.z, BIG, 0.6);
  const props = seaSet(pieces); group.add(props.group);

  // The beam: from the lamp to the umbrella, always broad side to the eye. It ends behind it. And fog that drifts over the water.
  const beamU = { ...look, uFrom: { value: top }, uTo: { value: new Vector3() }, uPower: { value: 0.5 } }, beam = new Mesh(new PlaneGeometry(1, 2, 8, 1).translate(0.5, 0, 0), new ShaderMaterial({
    ...PRE, uniforms: beamU, side: DoubleSide,
    vertexShader: "uniform vec3 uFrom, uTo; varying vec2 vQ; void main() { vec3 at = mix(uFrom, uTo, position.x), side = normalize(cross(uTo - uFrom, cameraPosition - at)); vQ = position.xy; gl_Position = projectionMatrix * viewMatrix * vec4(at + side * position.y * mix(.45, 4.6, position.x), 1.); }",
    fragmentShader: `#define SHADE_FRAGMENT
      ${SHADE} uniform float uPower; varying vec2 vQ;
      void main() { float y = abs(vQ.y), k = vQ.x, body = smoothstep(1., .5, y) * mix(1., .42, k) * smoothstep(1., .75, k) * (.75 + .5 * texture2D(uNoise, vec2(k * 2.2 - uTime * .03, vQ.y * mix(.05, .3, k) + .3)).r); vec3 c = vec3(1.75, 1.35, .72); float cover = min(.8, (body * .50 + exp(-y * y * 30.) * .5 * smoothstep(.5, 0., k)) * uPower);${SOFT} }`,
  })); beam.frustumCulled = false; beam.renderOrder = 2; group.add(beam);
  const n = low ? 9 : 16, at = new Float32Array(n * 4); for (let i = 0; i < n; i++) at.set([-34 + (68 * (i + 0.5)) / n + rnd() * 3, OPEN_SEA + 0.8, -18 - rnd() * 32, rnd()], i * 4); const fog = createFogBanks(at, OPEN_SEA, MOON_AT); group.add(fog);

  // Children: two in the near boats, two in rubber rings, three who fly with the umbrella at the end.
  const seats = [{ x: -12.2, y: 0.35, z: -12.3 }, { x: 12.3, y: 0.35, z: -11.0 }, { x: -9.6, y: -0.55, z: -14.5 }, { x: 10.2, y: -0.55, z: -15 }], SIZE = 1.7, m = new Matrix4(), q = new Quaternion(), p = new Vector3(), one = new Vector3(SIZE, SIZE, SIZE), gone = new Matrix4().makeScale(0, 0, 0);
  const kids = createKids([...seats.map((_, i) => ({ matrix: new Matrix4(), body: (i % 2) as 0 | 1, color: i % 3 })), ...[0, 1, 2].map((i) => ({ matrix: gone.clone(), body: (i % 2) as 0 | 1, color: i, scarf: SCARVES[i] }))]); group.add(kids.root);
  const rings = new InstancedMesh(new TorusGeometry(0.44, 0.16, 10, 26).rotateX(Math.PI / 2), finish(new MeshLambertMaterial({ color: "#ffffff" }), { rim: 0.4 }), 2); rings.frustumCulled = false; rings.setColorAt(0, new Color("#f2542d")); rings.setColorAt(1, new Color("#ffc02e")); group.add(rings);
  let act = "", power = 0.5; const mist = look.uMist.value, wash = washUniform.uWash.value;
  return {
    group,
    update(state, time, dt) {
      const b = state.boss, now = b?.act ?? "", over = now === "friend" || now === "sleep" || (now === "out" && (b?.t ?? 0) > 3), stuck = now === "stuck" || now === "tickled", r = state.rocket.pos;
      mist.set(0.022, 0.8, OPEN_SEA, 1); wash.set(r[0], OPEN_SEA, r[2], 0.85 * Math.min(1, Math.max(0, (3.6 - (r[1] - OPEN_SEA)) / 1.6)));
      const want = over || now === "hurt" ? "cheer" : now === "sign" || now === "lick" ? "hide" : "idle"; if (want !== act) { act = want; seats.forEach((_, i) => kids.act(i, want, i * 0.17)); for (let i = 0; i < 3; i++) kids.act(4 + i, "cheer", i * 0.2); }
      seats.forEach((s, i) => { const bob = Math.sin(time * 1.1 + i * 2) * 0.10; q.setFromAxisAngle(Y, Math.atan2(-s.x, 8 - s.z)); m.compose(p.set(s.x, OPEN_SEA + s.y + bob, s.z), q, one); kids.place(i, m); if (i > 1) { m.compose(p.set(s.x, OPEN_SEA + 0.10 + bob, s.z), q, one); rings.setMatrixAt(i - 2, m); } }); rings.instanceMatrix.needsUpdate = true;
      for (let i = 0; i < 3; i++) kids.place(4 + i, now === "friend" ? umbrella.seats[i] : gone); kids.update(dt);
      power += ((stuck ? 1.25 : over ? 0.9 : 0.55) - power) * (1 - Math.exp(-5 * dt)); beamU.uPower.value = power * (low ? 1.45 : 1) * (0.96 + 0.04 * Math.sin(time * 2)); const sway = stuck ? 0 : Math.sin(time * 0.35) * 2.2; beamU.uTo.value.set((b?.pos[0] ?? 0) + sway, 1.2, (b?.pos[2] ?? -7) - 3);
    },
    dispose() { mist.w = 0; wash.w = 0; kids.dispose(); for (const x of [water, beam, fog]) { x.geometry.dispose(); (x.material as ShaderMaterial).dispose(); } props.dispose(); rings.geometry.dispose(); (rings.material as MeshLambertMaterial).dispose(); rings.dispose(); },
  };
}
