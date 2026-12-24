/**
 * The light of the lighthouse and the fog that it melts. This file is the only one that writes `uMist`, `uBeam` and `uWash` of the shared look.
 * Beam: one long soft strip in the air, along the round water, plus `beamAt` in shade.ts, which brightens everything in its way.
 * Fog: `mistAt` in shade.ts lies on the water everywhere. Here come the soft banks that one can see: some drift between the islands, the others wrap each fire until the beam lies on it.
 */
import { AddEquation, CustomBlending, DoubleSide, Group, InstancedBufferAttribute, InstancedBufferGeometry, Matrix4, Mesh, OneFactor, OneMinusSrcAlphaFactor, PlaneGeometry, ShaderMaterial, Vector3 } from "three";
import { GLOBE_R, HOVER, type Dir, type LevelState, type PlaceDef, type Tier } from "../../contract.ts";
import { groundHeight, LAKE_LEVEL } from "../../sim/ground.ts";
import { look, SHADE } from "../shade.ts";
import { metres, randomFrom, step } from "./layout.ts";
import { washUniform } from "./sea-ground.ts";
import { has } from "../kit.ts";
import { createLampGlass, setLampGlass } from "../lampglass.ts";
import { seaHero } from "../hero-hole.ts";
import { LAMP_UP } from "./sea-props.ts";
import { seaThing } from "./sea-real.ts";

/** Seconds that the light needs from one place to the next, and metres of its bright place. */
const SWING = 0.5, WIDE = 4.2, LEVEL = GLOBE_R + LAKE_LEVEL;
const ease = (x: number) => { const t = Math.min(1, Math.max(0, x)); return t * t * (3 - 2 * t); };
const PRE = { transparent: true, depthWrite: false, premultipliedAlpha: true, blending: CustomBlending, blendEquation: AddEquation, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor } as const;
/** Writes a colour `c` that covers by `cover`. The cover comes after the tone curve: on low the picture goes straight to the screen, and fog over fog would add up to white. */
const END = `
        gl_FragColor = vec4(shadeGrade(c), 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        gl_FragColor = vec4(gl_FragColor.rgb * cover, cover);`;

export type SeaLight = { group: Group; update(state: LevelState, dt: number): void; dispose(): void };

export function createSeaLight(place: PlaceDef, tower: Matrix4, tier: Tier): SeaLight {
  const group = new Group(), low = tier === "low", rnd = randomFrom(91), light = new Vector3(...place.sea!.light), top = new Vector3(0, LAMP_UP, 0).applyMatrix4(tower); group.name = "sea light";
  const bulb = seaThing("sealamp"), lamp = bulb.root, glass = has("lighthouse") ? createLampGlass() : null; group.add(lamp); if (glass) { glass.matrixAutoUpdate = false; glass.matrix.copy(tower); group.add(glass); }

  // The strip: x along the way from the lamp (0) to the end (1), y across. The vertex shader bends it over the ball and turns it to the eye.
  const beamShape = new PlaneGeometry(1, 2, 26, 1).translate(0.5, 0, 0), beamU = { ...look, uLamp: { value: top.clone() }, uPower: { value: 0 }, uAir: { value: 1 } };
  const beam = new Mesh(beamShape, new ShaderMaterial({
    ...PRE, uniforms: beamU, side: DoubleSide,
    vertexShader: `${SHADE} uniform vec3 uLamp; varying vec3 vW; varying vec2 vQ; varying float vLong;
      // Light is straight. It leaves the lamp in one line, down to the fire. When the fire is behind the horizon, the line touches the sea there and then runs along the water.
      vec3 wayAt(float k, vec3 n, float reach) { float a = k * reach, h = ${(LEVEL + 1.0).toFixed(2)}, r0 = length(uLamp), e = min(reach, acos(h / r0)), r = a < e ? r0 * h * sin(e) / (r0 * sin(a) + h * sin(e - a)) : h; return (uBeam.xyz * cos(a) + cross(n, uBeam.xyz) * sin(a)) * r; }
      void main() {
        vec3 n = normalize(cross(uBeam.xyz, uBeamTo.xyz)); float reach = acos(clamp(dot(uBeam.xyz, uBeamTo.xyz), -1., 1.)), k = position.x; vec3 at = wayAt(k, n, reach), on = normalize(wayAt(k + .02, n, reach) - at), eye = normalize(cameraPosition - at), side = normalize(cross(on, eye));
        vW = at + side * position.y * mix(.26, uBeamTo.w * 9.5, min(1., k * max(reach, .75) / .9)); vQ = vec2(k, position.y); vLong = reach * 16.; gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.); }`,
    fragmentShader: `#define SHADE_FRAGMENT
      #include <common>
      ${SHADE} uniform float uPower, uAir; varying vec3 vW; varying vec2 vQ; varying float vLong;
      void main() {
        float y = abs(vQ.y), k = vQ.x, body = smoothstep(1., .55, y) * (.55 + .45 * y * y), core = exp(-y * y * 26.); vec2 q = vec2(k * vLong * .10 - uTime * .035, vQ.y * mix(.05, .28, k) + .3);
        float dust = .80 + .45 * texture2D(uNoise, q).r * texture2D(uNoise, q * 2.3 + uTime * .02).g * 1.7, end = smoothstep(1., .60, k) * smoothstep(0., .015, k);
        vec3 c = (vec3(1.45, 1.08, .52) * body * mix(1.0, .42, k) + vec3(1.9, 1.6, 1.) * core * mix(1.5, .12, smoothstep(.0, .6, k))) * dust * end * uPower * uAir;
        float cover = min(.80, dot(c, vec3(.36))); c = c / max(max(c.r, c.g), .001) * 1.75;${END}
      }`,
  })); beam.frustumCulled = false; beam.renderOrder = 22.6; group.add(beam);

  // Banks of fog. aAt: place and size, aKind: x 0 drifts, 1 to 3 wraps the fire with this number, 4 the flare of the lamp. y wide against high, z seed.
  type Bank = { at: Vector3; size: number; kind: number; wide: number; off?: Vector3 }; const banks: Bank[] = [], isles = place.bumps.slice(1), a3 = new Vector3(), away = Math.min(3, place.fires.length);
  for (let i = 0, k = 0; i < 900 && k < (low ? 16 : 30); i++) { const y = rnd() * 1.7 - 0.85, a = rnd() * 6.283, r = Math.sqrt(1 - y * y), d: Dir = [Math.cos(a) * r, y, Math.sin(a) * r]; if (groundHeight(place, d) > LAKE_LEVEL - 0.2) continue; const near = Math.min(...isles.map((b) => metres(b.dir, d) - b.angle * GLOBE_R)); if (near > 3.4 || banks.some((b) => b.at.distanceTo(a3.set(...d).multiplyScalar(LEVEL)) < 4)) continue; banks.push({ at: new Vector3(...d).multiplyScalar(LEVEL + 0.45), size: 1.15 + rnd() * 0.6, kind: 0, wide: 3.4 + rnd() * 1.6 }); k++; }
  for (let f = 0; f < away; f++) for (let k = 0; k < (low ? 5 : 8); k++) banks.push({ at: new Vector3(), size: k < 2 ? 2.5 : 1.7 + rnd() * 0.5, kind: f + 1, wide: k < 2 ? 1.35 : 1.6 + rnd() * 0.5, off: new Vector3(Math.sin(k * 2.4) * (k < 2 ? 0.5 : 2.5), k < 2 ? 1.5 + k * 0.7 : 0.7 + rnd() * 0.9, Math.cos(k * 2.4) * (k < 2 ? 0.5 : 2.5)) });
  banks.push({ at: top.clone(), size: 2.6, kind: 4, wide: 1 });
  const bankShape = new InstancedBufferGeometry(), quad = new PlaneGeometry(2, 2); bankShape.index = quad.index; bankShape.setAttribute("position", quad.getAttribute("position"));
  const aAt = new InstancedBufferAttribute(new Float32Array(banks.length * 4), 4), aKind = new InstancedBufferAttribute(new Float32Array(banks.length * 4), 4); bankShape.setAttribute("aAt", aAt); bankShape.setAttribute("aKind", aKind); bankShape.instanceCount = banks.length;
  banks.forEach((b, i) => { aAt.setXYZW(i, b.at.x, b.at.y, b.at.z, b.size); aKind.setXYZW(i, b.kind, b.wide, rnd(), b.kind === 0 ? 1 : 0); });
  const fog = new Mesh(bankShape, new ShaderMaterial({
    ...PRE, uniforms: look,
    vertexShader: `attribute vec4 aAt, aKind; varying vec3 vW; varying vec2 vQ; varying vec4 vK; uniform float uTime;
      void main() { vec3 up = normalize(aAt.xyz), eye = normalize(cameraPosition - aAt.xyz), side = normalize(cross(up, eye)), rise = normalize(mix(cross(eye, side), up, aKind.x > 3.5 ? 0. : .45)); float roll = aKind.x < .5 ? sin(uTime * .07 + aKind.z * 40.) * .9 : 0.;
        vK = aKind; vQ = position.xy; vW = aAt.xyz + side * (position.x * aAt.w * aKind.y + roll) + rise * position.y * aAt.w; gl_Position = projectionMatrix * viewMatrix * vec4(vW + eye * (aKind.x > 3.5 ? .8 : 0.), 1.); }`,
    fragmentShader: `#define SHADE_FRAGMENT
      #include <common>
      ${SHADE} varying vec3 vW; varying vec2 vQ; varying vec4 vK;
      void main() {
        if (vK.w < .004) discard; float r = length(vQ), high = length(vW) - ${LEVEL.toFixed(2)};
        if (vK.x > 3.5) { float ray = pow(max(1. - abs(vQ.y) * 9., 0.), 2.) * smoothstep(1., 0., abs(vQ.x)) + pow(max(1. - abs(vQ.x) * 12., 0.), 2.) * smoothstep(.7, 0., abs(vQ.y)); vec3 c = (vec3(2.6, 1.9, 1.) * exp(-r * r * 34.) + vec3(1., .66, .30) * exp(-r * 4.4) * smoothstep(1., .6, r) * .85 + vec3(1.2, .9, .5) * ray * .30) * vK.w; float cover = min(1., max(c.r, c.g) * .62); c = c / max(max(c.r, c.g), .001) * 2.0;${END}
          return; }
        vec4 a = texture2D(uNoise, vQ * vec2(.20 * vK.y, .20) + vK.z * 7. + uTime * vec2(.010, .004)); float puff = smoothstep(1., .15, r + (a.r - .5) * .95) * (.72 + .4 * a.g) * smoothstep(1., .72, max(abs(vQ.x), abs(vQ.y))) * smoothstep(-.02, .55, high);
        vec3 up = normalize(vW), v = normalize(vW - cameraPosition), s = sunAt(vW), flat1 = normalize(s - up * dot(s, up)); float toward = .5 + .5 * dot(v, flat1), beam = beamAt(vW) * uBeam.w, mine = step(.5, vK.x);
        // Fire inside the fog: a wide warm glow, strongest low in the middle, and never a flame that one could aim at.
        vec3 warm = vec3(0.); for (int i = 0; i < 4; i++) { vec3 q = uSpot[i].xyz + up * .5 + .7 * vec3(sin(uTime * .7), sin(uTime * .9 + 2.), sin(uTime * .6 + 4.)) - vW; warm += uSpotColor[i] * uSpot[i].w / (1. + dot(q, q) * .30); }
        vec3 c = mix(uMistColor, uMistMoon, clamp(toward * toward * toward * .8 + vQ.y * .22 + (a.g - .5) * .3, 0., 1.)); c = mistGlow(c, warm * mix(.10, .20, mine) * (.75 + .5 * a.g)) + vec3(.55, .42, .20) * beam;
        float cover = puff * vK.w * mix(.72, .97, mine) * uMist.w; cover *= mix(1. - .8 * beam * uBeamClear, 1., mine);
        ${END}
      }`,
  })); fog.frustumCulled = false; fog.renderOrder = 22.5; group.add(fog);

  const e = new Vector3(0, 1, 0).cross(light).normalize(), f = light.clone().cross(e), v = new Vector3(), w = new Vector3(), q = new Matrix4(), side = new Vector3(), hidden = [1, 1, 1];
  // Nobody has tapped yet: a weak short light that sways over the empty water, as far from every fire and from the ferry as it can. So it never looks as if it had found one.
  const taken = [...place.fires.flatMap((x) => (x.way && "to" in x.way ? [x.dir, x.way.to] : [x.dir])), place.sea!.ferry.dir].map((d) => { v.set(...(d as Dir)); return Math.atan2(v.dot(f), v.dot(e)); }); let rest = 0, best = -1; for (let i = 0; i < 48; i++) { const a = (i / 48) * 6.28319, room = Math.min(...taken.map((b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b))))); if (room > best) { best = room; rest = a; } }
  let turn = rest, reach = 0.5, fromTurn = 0, fromReach = 0, t = 1, was = "", power = 0.3, clear = 0, wash = 0;
  const mist = look.uMist.value, bright = look.uBeam.value, to = look.uBeamTo.value;
  return {
    group,
    update(state, dt) {
      const b = state.beam, on = !!b?.on, party = state.party, key = on ? `${b!.to}` : "idle", free = party > 0.02; let wantTurn = free ? turn + dt * 0.55 : rest + 0.28 * Math.sin(look.uTime.value * 0.5), wantReach = free ? 0.62 : 0.40;
      if (on && !free) { v.set(...b!.dir).normalize(); wantTurn = Math.atan2(v.dot(f), v.dot(e)); wantReach = Math.max(0.12, Math.acos(Math.min(1, v.dot(light)))); }
      if (key !== was && (on || was)) { fromTurn = turn; fromReach = reach; t = on ? 0 : 1; } was = key;
      if (t < 1) { t = Math.min(1, t + dt / SWING); let d = (wantTurn - fromTurn) % 6.28319; if (d > Math.PI) d -= 6.28319; if (d < -Math.PI) d += 6.28319; const k = 1 - (1 - t) ** 3; turn = fromTurn + d * k; reach = fromReach + (wantReach - fromReach) * ease(t * 1.15); }
      else { if (on || free) turn = wantTurn; else { const d = Math.atan2(Math.sin(wantTurn - turn), Math.cos(wantTurn - turn)); turn += d * (1 - Math.exp(-2 * dt)); } reach += (wantReach - reach) * (on ? 1 : 1 - Math.exp(-3 * dt)); }
      // A short flash when it lands. Without a target it is a weak light that turns slowly, and it melts nothing.
      const lands = on && t >= 1; power += ((on ? 1 : free ? 0.34 : 0.17) - power) * (1 - Math.exp(-(on ? 14 : 3) * dt)); clear += ((lands ? 1 : on ? 0.35 : 0) - clear) * (1 - Math.exp(-(lands ? 7 : 5) * dt));
      bright.set(light.x, light.y, light.z, power * (free ? 0.5 : 1)); v.copy(e).multiplyScalar(Math.cos(turn)).addScaledVector(f, Math.sin(turn)); w.copy(light).multiplyScalar(Math.cos(reach)).addScaledVector(v, Math.sin(reach)); to.set(w.x, w.y, w.z, (on ? (b!.wide ?? WIDE) : 2.6) / GLOBE_R); look.uBeamClear.value = clear * (on ? 1 : 0);
      beamU.uPower.value = power * (on ? 1 : 0.8); beamU.uAir.value = 1 - 0.45 * party;
      setLampGlass(Math.min(1, power * 1.4)); w.copy(top).normalize(); side.crossVectors(w, v).normalize(); v.crossVectors(side, w); lamp.matrix.copy(q.makeBasis(side, w, v).setPosition(top)); lamp.matrixWorldNeedsUpdate = true;
      mist.set(0.36, 0.80, LEVEL, 1 - 0.9 * ease(party * 1.3));

      seaHero.value.set(state.rocket.pos[0], state.rocket.pos[1], state.rocket.pos[2], state.phase === "planet" || state.phase === "presents" ? 1 : 0);
      // The banks around the fires go apart when the light comes.
      for (let i = 0; i < away; i++) { let cover = 0; for (const x of state.fires) if ((x.source ?? x.id) === i && x.size > 0.05) { cover = x.fog ?? 1; a3.set(...x.pos); hidden[i] += (cover - hidden[i]) * (1 - Math.exp(-6 * dt)); if (hidden[i] < 0.02) hidden[i] = 0; w.copy(a3).normalize(); side.set(0, 1, 0).cross(w).normalize(); v.copy(w).cross(side); const apart = 1 + (1 - hidden[i]) * 0.9; banks.forEach((k, n) => { if (k.kind !== i + 1) return; aAt.setXYZ(n, a3.x + side.x * k.off!.x * apart + v.x * k.off!.z * apart + w.x * k.off!.y, a3.y + side.y * k.off!.x * apart + v.y * k.off!.z * apart + w.y * k.off!.y, a3.z + side.z * k.off!.x * apart + v.z * k.off!.z * apart + w.z * k.off!.y); aKind.setW(n, hidden[i]); }); cover = 1; break; }
        if (!cover) banks.forEach((k, n) => { if (k.kind === i + 1) aKind.setW(n, Math.max(0, aKind.getW(n) - dt * 1.2)); }); }
      banks.forEach((k, n) => { if (k.kind === 4) aKind.setW(n, on || free ? power * (0.9 + 0.1 * Math.sin(look.uTime.value * 7)) : 0.22 + 0.38 * Math.max(0, Math.sin(look.uTime.value * 2.2))); /* a lamp that blinks: "tap me" */ }); aAt.needsUpdate = aKind.needsUpdate = true;

      // The wind of the exhaust on the water, right under the engine.
      const p = state.rocket.pos, l = Math.hypot(p[0], p[1], p[2]) || 1, d: Dir = [p[0] / l, p[1] / l, p[2] / l], over = groundHeight(place, d) < LAKE_LEVEL - 0.15, near = 1 - ease((l - LEVEL - HOVER + 1.5) / 1.5); /* only low over the water: at its usual height the rocket leaves a trace that one hardly sees */ wash += ((over ? 0.12 + 0.88 * near : 0) - wash) * (1 - Math.exp(-3 * dt)); washUniform.uWash.value.set(d[0] * LEVEL, d[1] * LEVEL, d[2] * LEVEL, wash);
    },
    dispose() { seaHero.value.w = 0; mist.w = 0; bright.w = 0; look.uBeamClear.value = 0; washUniform.uWash.value.w = 0; bulb.dispose(); glass?.geometry.dispose(); beamShape.dispose(); beam.material.dispose(); bankShape.dispose(); (fog.material as ShaderMaterial).dispose(); },
  };
}

