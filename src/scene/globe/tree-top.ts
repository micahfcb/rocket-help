/**
 * What lives on the last planet: the star, the lamps in the needles with their wave, the mirrors outside and the five balls at the top.
 * Outside a mirror shows a flame of cool silver. It has no smoke and no light, and the snow under it stays white. At the top the five balls are dark until nothing burns outside. Then the real one shows its signs one after the other: dark smoke from its cap (columns.ts), a picture that trembles, snow that melts below it.
 * The same face to the rest of the globe as the other ways in (mouth.ts).
 */
import { AdditiveBlending, CustomBlending, Group, InstancedMesh, Matrix4, Mesh, MeshLambertMaterial, OneFactor, OneMinusSrcAlphaFactor, PlaneGeometry, Quaternion, ShaderMaterial, SphereGeometry, Vector3 } from "three";
import { GLOBE_R, type LevelState, type PlaceDef, type Tier, type V3 } from "../../contract.ts";
import { finish, look, SHADE } from "../shade.ts";
import { createMirrors, createTopStar, createTreeLights, lampsOf, treeLampLook } from "../tree.ts";
import { createArrow } from "./arrow.ts";
import type { Mouth } from "./mouth.ts";
import { ballAt, BALL_R, GLASS_R, MIRROR_UP, STAR, TOP_HIGH, type Crown } from "./tree-land.ts";
import { FLAME } from "./tree-props.ts";
import { drawnPoint } from "./shape.ts";
import { hillAt } from "./stand.ts";

/** The ring in which lamps go on again runs so fast, metres a second. */
const RING = 7.5, DROPS = 9;
export type TreeTop = Mouth & { lamps(want: (key: number, at: Vector3, power: number, hot: boolean) => void): void; follow(state: LevelState, dt: number): void; event(name: string, i: number, pos: V3): void };

export function createTop(place: PlaceDef, crown: Crown, tier: Tier): TreeTop {
  const group = new Group(), hill = hillAt(place), up = new Vector3().setFromMatrixColumn(hill, 1), n = place.comb!.lids.length, outside = place.mirrors ?? [], p = new Vector3(), side = new Vector3(), v = new Vector3(), m = new Matrix4(), q = new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), up), one = new Vector3(); group.name = "top of the tree";
  const star = createTopStar(); star.mesh.applyMatrix4(hill.clone().multiply(new Matrix4().makeTranslation(0, 6.3 * TOP_HIGH, 0)).scale(new Vector3(STAR, STAR, STAR))); star.mesh.frustumCulled = false; group.add(star.mesh);
  // Light around the star: a soft glow and long thin rays that breathe.
  const aura = new Mesh(new PlaneGeometry(2, 2), new ShaderMaterial({ uniforms: { ...look, uAt: { value: new Vector3(0, 7.25 * TOP_HIGH, 0).applyMatrix4(hill) }, uOn: { value: 0 } }, transparent: true, depthWrite: false, depthTest: false, blending: AdditiveBlending,
    vertexShader: `uniform vec3 uAt; varying vec2 vQ; varying float vSeen; void main() { vQ = position.xy; vec3 to = uAt - cameraPosition; float far = length(to); to /= far; float k = clamp(-dot(cameraPosition, to), 0., far); vSeen = smoothstep(${GLOBE_R}.2, ${GLOBE_R + 1}.4, length(cameraPosition + to * k)); /* the planet may stand before it */ vec4 c = viewMatrix * vec4(uAt, 1.); c.xy += position.xy * 9.; gl_Position = projectionMatrix * c; }`,
    fragmentShader: `#define SHADE_FRAGMENT
      ${SHADE} uniform float uOn; varying vec2 vQ; varying float vSeen;
      void main() { float d = length(vQ), a = atan(vQ.y, vQ.x), ray = pow(.5 + .5 * cos(a * 5. - 1.5708 * 5.), 26.) + .55 * pow(.5 + .5 * cos(a * 10. + .3 + .1 * sin(uTime * .7)), 60.), fade = smoothstep(1., .25, d);
        vec3 c = vec3(1., .62, .20) * (exp(-d * d * 26.) * .75 + exp(-d * 5.) * .30 + ray * exp(-d * 4.2) * .42 * (.9 + .1 * sin(uTime * 1.9))) * fade; gl_FragColor = vec4(c * uOn * vSeen * ${tier === "low" ? ".26" : ".85"}, 1.);
        #include <colorspace_fragment>
      }` }));
  aura.name = "aura"; aura.frustumCulled = false; aura.renderOrder = 19; aura.visible = false; group.add(aura); const shine = (aura.material as ShaderMaterial).uniforms.uOn; let ring = -1;
  const balls = Array.from({ length: n }, (_, i) => ballAt(place, i)), at = balls.map((b) => new Vector3().setFromMatrixPosition(b)), out = balls.map((b) => new Vector3().setFromMatrixColumn(b, 2));
  const glass = createMirrors(outside.length + n, tier); group.add(glass.mesh); outside.forEach((d, i) => glass.put(i, drawnPoint(place, d.dir, MIRROR_UP), GLASS_R)); at.forEach((b, i) => glass.put(outside.length + i, b, BALL_R));
  // Every lamp of every branch is one point. A candle has its flame.
  const lamps = [...crown.strings, ...lampsOf([...crown.branches, ...crown.pieces.filter((x) => x.name !== "trunk")], tier === "low" ? 2 : 1), ...lampsOf(crown.pieces.filter((x) => x.name === "trunk")), ...crown.bits.filter((b) => !b.kind).flatMap((b) => { p.set(0, FLAME, 0).applyMatrix4(b.at); return [p.x, p.y, p.z]; })];
  const lights = createTreeLights(lamps, tier); group.add(lights.points);
  const drops = new InstancedMesh(new SphereGeometry(0.15, 10, 8).scale(1, 1.45, 1), finish(new MeshLambertMaterial({ color: "#9ad8ff", emissive: "#1f6fa8" }), { rim: 0.9 }), DROPS); drops.frustumCulled = false; drops.visible = false; drops.name = "drops"; group.add(drops);
  // Sign 3: the snow under the real ball melts. A wet place with rings in it grows there, and the fire above shines on it.
  const pool = new Mesh(new PlaneGeometry(6.4, 6.4, 8, 8).rotateX(-Math.PI / 2), new ShaderMaterial({ uniforms: { ...look, uMelt: { value: 0 } }, transparent: true, depthWrite: false, premultipliedAlpha: true, blending: CustomBlending, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8,
    vertexShader: "varying vec2 vQ; varying vec3 vW; void main() { vQ = position.xz / 3.2; vec4 w = modelMatrix * vec4(position, 1.); w.xyz *= 1. + (GROUND - length(w.xyz)) / length(w.xyz); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }".replace("GROUND - length", `${(GLOBE_R + 0.14).toFixed(2)} - length`),
    fragmentShader: `#define SHADE_FRAGMENT
      ${SHADE} uniform float uMelt; varying vec2 vQ; varying vec3 vW;
      void main() {
        float d = length(vQ) + (texture2D(uNoise, vQ * .30).r - .5) * .34, reach = .68 * uMelt, in_ = smoothstep(reach, reach - .10, d), edge = smoothstep(.10, .0, abs(d - reach + .02)); if (in_ + edge < .01) discard;
        float ring = fract(d * 3.4 - uTime * .9), rings = smoothstep(.16, .0, abs(ring - .5)) * smoothstep(1., .2, d); vec3 c = mix(vec3(.05, .16, .42), vec3(1.9, .60, .10), smoothstep(reach * .95, reach * .25, d)) * (.70 + .5 * texture2D(uNoise, vQ * .7 + uTime * .02).g) * (.9 + .1 * sin(uTime * 9.)) + vec3(1.0, .80, .45) * rings * .45; c = mix(c, vec3(.92, .95, 1.05), edge * .8);
        float a = max(in_ * .92, edge) * smoothstep(.0, .1, uMelt); gl_FragColor = vec4(shadeFinish(c, vW), 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        gl_FragColor = vec4(gl_FragColor.rgb * a, a);
      }` }));
  pool.name = "melted snow"; pool.frustumCulled = false; pool.renderOrder = 2; pool.visible = false; group.add(pool); const melt = (pool.material as ShaderMaterial).uniforms.uMelt;
  const arrow = createArrow(), glow = at[2].clone(), dark = treeLampLook.uTreeDark.value, wave = treeLampLook.uTreeWave.value, burns = [0, 0, 0], shown = new Float32Array(n), kick = new Float32Array(outside.length + n); let starWas: boolean | null = null, hot = 2, lit = 0, starOn = 0, fresh = true;
  dark.forEach((d) => d.set(0, 1, 0, 0)); wave.fill(-9);

  return {
    group, arrow: arrow.mesh, glow,
    update(opening, call, eye, calm, near) {
      if (!opening || call < 0.01 || opening.open <= 0) { arrow.mesh.visible = false; return; }
      side.crossVectors(up, out[hot]); if (side.dot(v.copy(at[hot]).sub(p.setFromMatrixPosition(hill))) < 0) side.negate(); p.copy(at[hot]).addScaledVector(up, 1.4); v.copy(up).addScaledVector(side.normalize(), 0.35).normalize(); arrow.update(p, v, eye, call, calm, near);
    },
    follow(state, dt) {
      const t = look.uTime.value, lids = state.lids, over = state.party > 0 || state.phase === "won" || state.phase === "gift" || state.phase === "presents"; if (lids) { hot = lids.hot; glow.copy(at[hot]).addScaledVector(out[hot], 1.2); }
      starOn += ((state.star || over ? 1 : 0) - starOn) * (1 - Math.exp(-1.6 * dt)); if (fresh) starOn = state.star || over ? 1 : 0; star.set(starOn); shine.value = starOn; aura.visible = starOn > 0.01; lights.power.value = 1 + 0.45 * starOn;
      if (state.star && starWas === false) ring = 0; starWas = !!state.star; if (ring >= 0) { ring += RING * dt; if (ring > GLOBE_R * 2) ring = -1; }
      // The lamps around a fire are out. When it is out, a ring of light runs away from there.
      for (let i = 0; i < 3; i++) {
        let size = 0; for (const f of state.fires) if ((f.source ?? state.fires.indexOf(f)) === i && f.size > size) { size = f.size; v.set(...f.pos).normalize(); dark[i].set(v.x, v.y, v.z, dark[i].w); }
        if (size > 0.05) { burns[i] = 1; wave[i] = -9; const want = 3.6 + 0.8 * size; dark[i].w += (want - dark[i].w) * (fresh ? 1 : 1 - Math.exp(-1.5 * dt)); }
        else if (burns[i] && !fresh) { wave[i] = wave[i] < 0 ? 0 : wave[i] + RING * dt; if (wave[i] > GLOBE_R * 2) { burns[i] = 0; wave[i] = -9; dark[i].w = 0; } } else { wave[i] = -9; dark[i].w = 0; burns[i] = 0; }
      }
      // The star is lit again: the light runs from the top over the whole tree.
      if (ring >= 0 && !burns[0]) { dark[0].set(up.x, up.y, up.z, 0); wave[0] = ring; }
      outside.forEach((d, i) => { const x = state.mirrors?.[i], k = (kick[i] = Math.max(0, kick[i] - dt * 1.4)); glass.set(i, over ? 0 : x?.on ?? (state.fires.some((f) => (f.source ?? f.id) === d.fire && f.size > 0.05) ? 1 : 0), x?.wash ?? 0, k); });
      const awake = lids && !over && (lids.signs ?? 0) > 0; lit += ((awake ? 1 : 0) - lit) * (1 - Math.exp(-2.2 * dt)); if (fresh) lit = awake ? 1 : 0;
      for (let i = 0; i < n; i++) {
        const l = lids?.all[i], j = outside.length + i, gone = l && l.soft >= 1 && i !== hot ? 1 : 0; shown[i] += ((awake && !gone ? 1 : 0) - shown[i]) * (1 - Math.exp(-(2.2 + i * 0.35) * dt)); if (fresh) shown[i] = awake && !gone ? 1 : 0; const k = (kick[j] = Math.max(0, kick[j] - dt * 1.4));
        // Sign 2: the picture in the real ball trembles, because the air over it is hot.
        glass.set(j, shown[i], l ? l.wet * 1.3 : 0, k + (i === hot && awake && lids!.signs! > 1 ? 0.8 + 0.3 * Math.sin(t * 3.1) : 0) + (l && l.soft > 0 && l.soft < 1 ? l.soft * 0.5 : 0));
      }
      // Sign 3: the snow on the real ball melts and drops.
      const melts = awake && lids!.signs! > 2 && lids!.all[hot].open < 0.5; drops.visible = !!melts;
      melt.value += ((melts ? 1 : 0) - melt.value) * (1 - Math.exp(-(melts ? 1.6 : 3) * dt)); if (fresh) melt.value = melts ? 1 : 0; pool.visible = melt.value > 0.01; if (pool.visible) { pool.position.copy(p.copy(at[hot]).normalize()).multiplyScalar(GLOBE_R); pool.quaternion.setFromUnitVectors(v.set(0, 1, 0), p); }
      if (melts) { for (let i = 0; i < DROPS; i++) { const a = (t * 0.85 + i * 0.381) % 1, b = (i / DROPS) * 6.283; side.crossVectors(up, out[hot]); /* They hang at the belt first, then they fall all around the ball. */ const fall = Math.max(0, a - 0.35) / 0.65; p.copy(at[hot]).addScaledVector(up, -0.35 - fall * fall * 2.5).addScaledVector(out[hot], (BALL_R + 0.12) * Math.cos(b)).addScaledVector(side, (BALL_R + 0.12) * Math.sin(b)); drops.setMatrixAt(i, m.compose(p, q, one.setScalar(Math.min(1, a * 3.2)))); } drops.instanceMatrix.needsUpdate = true; }
      fresh = false;
    },
    event(name, i) { if (name === "ring" && i < kick.length) kick[i] = 1; },
    lamps(want) {
      // The star lights the crown around it when it is on again. The five balls give a cool shine.
      if (starOn > 0.02) want(-80, p.copy(up).multiplyScalar(GLOBE_R + 11), 9 * starOn, false);
    },
    dispose() { arrow.dispose(); star.dispose(); aura.geometry.dispose(); (aura.material as ShaderMaterial).dispose(); glass.dispose(); lights.dispose(); drops.geometry.dispose(); (drops.material as MeshLambertMaterial).dispose(); drops.dispose(); pool.geometry.dispose(); (pool.material as ShaderMaterial).dispose(); dark.forEach((d) => d.set(0, 1, 0, 0)); wave.fill(-9); },
  };
}
