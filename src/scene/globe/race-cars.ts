/**
 * Everything on the race planet that moves: the cars, the tanker, the lights over the road with their rings, the children on the stands, the mechanic, and the gate
 * of the great garage. All copies of one part are one draw call, and what is behind the horizon is not drawn.
 */
import { Color, DoubleSide, Group, InstancedBufferAttribute, InstancedBufferGeometry, Matrix4, Mesh, PlaneGeometry, ShaderMaterial, Vector3, type InstancedMesh } from "three";
import { GLOBE_R, type Fire, type LevelState, type PlaceDef, type Tier, type V3 } from "../../contract.ts";
import { roadAt } from "../../sim/track.ts";
import { has, many } from "../kit.ts";
import * as racers from "../racers.ts";
import { look, SHADE } from "../shade.ts";
import { createArrow } from "./arrow.ts";
import { createGuide } from "./race-guide.ts";
import { onRoad, pitAt, signalAt, standsAt } from "./race-land.ts";
import type { Ferry } from "./sea-ferry.ts";
import { drawnPoint } from "./shape.ts";
import { squareOf } from "./square.ts";

/** Metres from the eye at which a car is drawn from its light shape. */
const FAR: Record<Tier, number> = { low: 16, mid: 21, high: 26 };
/** The lap of honor in the last picture, in metres of the square: middle, half width and depth of the oval, and metres per second. */
const LAP = { x: 0.5, z: 6.5, wide: 5.6, deep: 1.7, pace: 2.6 };
/** How far the light turns its face to the eye, in radians: it hangs across the road, and from the sand one would see its thin side. */
const TURNS = 1.05;
const MOST: Record<string, number> = { car: 3, carno0: 1, carno1: 1, carno2: 1, racewheel: 18, racer: 4, "racer-arm": 4, tanker: 1, "tanker-lid": 1, carfar: 3, tankerfar: 1, racerfar: 31, signal: 3, "signal-red": 3, "signal-green": 3, "signal-hand": 3, "pit-gate": 1, mechanic: 1, cone: 1 };
const soft = (x: number) => { const k = Math.min(1, Math.max(0, x)); return k * k * (3 - 2 * k); };

/** The fires of the rules, put on the plate of their car, small enough that the car is seen, and blown back by the drive. */
export function carFires(place: PlaceDef, s: LevelState): Fire[] {
  return s.fires.map((f) => {
    const big = s.tanker?.id === f.id, c = big ? s.tanker! : s.cars?.find((x) => x.id === f.id); if (!c) return f;
    const at = onRoad(place, c.m, M), p = V.fromArray(big ? racers.TANKER_FIRE : racers.CAR_FIRE).applyMatrix4(at), blow = Math.min(0.62, c.speed * 0.075), r = roadAt(place, c.m), n = W.set(...r.dir).addScaledVector(U.set(...r.way), -blow).normalize();
    return { ...f, pos: p.toArray() as V3, normal: n.toArray() as V3, size: f.size <= 0 ? 0 : (big ? racers.tankerFire : racers.carFire)(f.size) };
  });
}
/** Where the pipe of the great garage ends. */
export const pipeAt = (place: PlaceDef): V3 => new Vector3(...racers.PIT_SMOKE).applyMatrix4(pitAt(place)).toArray() as V3;
const M = new Matrix4(), V = new Vector3(), U = new Vector3(), W = new Vector3();

/** Around each light: the ring that runs down while it is red, and the mark over the light that is the next one to tap. One draw call. */
export function createRings(count: number) {
  const quad = new PlaneGeometry(2, 2), shape = new InstancedBufferGeometry(), at = new InstancedBufferAttribute(new Float32Array(count * 3), 3), kind = new InstancedBufferAttribute(new Float32Array(count * 3), 3); shape.index = quad.index; shape.setAttribute("position", quad.getAttribute("position")); shape.setAttribute("aAt", at); shape.setAttribute("aKind", kind); shape.instanceCount = 0;
  const mesh = new Mesh(shape, new ShaderMaterial({
    uniforms: look, transparent: true, depthWrite: false, side: DoubleSide,
    vertexShader: `attribute vec3 aAt, aKind; varying vec2 vQ; varying vec3 vK;
      void main() { vec3 to = cameraPosition - aAt, eye = normalize(to), side = normalize(cross(normalize(aAt), eye)), rise = cross(eye, side); float size = 1.95 * clamp(length(to) / 15., 1., 2.); vQ = position.xy * 2.55; vK = aKind; gl_Position = projectionMatrix * viewMatrix * vec4(aAt + eye * .5 + (side * position.x + rise * position.y) * size, 1.); }`,
    fragmentShader: `#define SHADE_FRAGMENT
      ${SHADE} varying vec2 vQ; varying vec3 vK;
      float band(float x, float a, float b) { float w = fwidth(x) * .8; return smoothstep(a - w, a + w, x) * smoothstep(b + w, b - w, x); }
      void main() {
        float l = length(vQ), turn = fract(atan(vQ.x, vQ.y) / 6.28318 + 1.), left = step(turn, vK.x) * step(.001, vK.x), beat = .5 + .5 * sin(uTime * 6.); vec4 c = vec4(0.);
        // The ring of time: white and red on a dark band, so that it shows on sand and sky. It runs down around the clock.
        float on = step(.001, vK.x); c = mix(c, vec4(.03, .02, .02, .62), band(l, 1.28, 1.62) * on); vec3 hot = mix(vec3(2.2, .16, .07), vec3(1.9, 1.75, 1.6), step(.5, fract(turn * 12.))); c = mix(c, vec4(hot, 1.), band(l, 1.35, 1.55) * left);
        // The next light: a gold ring that beats, a wave that runs out of it, and three arrows that fall onto it.
        float ask = vK.y; vec3 gold = vec3(2.3, 1.35, .16); float wave = fract(uTime * .8); c = mix(c, vec4(.10, .035, .0, .55), band(l, 1.22, 1.58) * ask * (1. - on)); c = mix(c, vec4(gold * (.75 + .5 * beat), 1.), band(l, 1.30, 1.50) * ask * (1. - on)); c = mix(c, vec4(gold, 1.), band(l, 1.5 + wave * .8, 1.6 + wave * .8) * ask * (1. - wave) * .8);
        gl_FragColor = vec4(shadeGrade(c.rgb), c.a * vK.z); if (gl_FragColor.a < .01) discard;
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  })); mesh.frustumCulled = false; mesh.renderOrder = 26; mesh.name = "rings";
  return { mesh, at, kind, set(n: number) { shape.instanceCount = n; mesh.visible = n > 0; at.needsUpdate = kind.needsUpdate = true; }, dispose() { quad.dispose(); shape.dispose(); mesh.material.dispose(); } };
}

export function createRace(place: PlaceDef, tier: Tier): Ferry {
  const group = new Group(), arrow = createArrow(), mark = createArrow(), k = place.track!, pit = pitAt(place), stands = standsAt(place), rings = createRings(k.lights.length), guide = createGuide(place, k.lights.map((_, i) => signalAt(place, i))); group.name = "race"; group.add(rings.mesh, mark.mesh, guide.mesh);
  const pool = new Map<string, { parts: InstancedMesh[]; n: number }>(), white = new Color("#ffffff"), colors = racers.CAR_COLORS.map((c) => new Color(c));
  for (const [name, most] of Object.entries(MOST)) { if (!has(name)) continue; const parts = many(name, most); for (const p of parts) { p.frustumCulled = false; for (let i = 0; i < most; i++) p.setColorAt(i, white); group.add(p); } pool.set(name, { parts, n: 0 }); }
  let paint = white; const put: racers.Put = (name, at) => { const x = pool.get(name); if (!x || x.n >= MOST[name]) return; for (const p of x.parts) { p.setMatrixAt(x.n, at); p.setColorAt(x.n, racers.PAINTED.has(name) ? paint : white); } x.n++; };
  const up = new Vector3(...place.opening.dir), glow = new Vector3(0, 1.6, 3.2).applyMatrix4(pit), foot = new Vector3(0, 3.0, 3.6).applyMatrix4(pit), eye = new Vector3(0, 0, 40), none = new Vector3();
  // The mechanic waits beside the gate, where the road is seen.
  const post = new Vector3(-3.3, 0, 4.1).applyMatrix4(pit).normalize(), postAt = new Matrix4(), helper = drawnPoint(place, post.toArray() as V3), signals = k.lights.map((_, i) => signalAt(place, i)), wayOf = k.lights.map((l) => new Vector3(...roadAt(place, l).way)), faces = k.lights.map(() => 0), hands = k.lights.map(() => 0), asks = k.lights.map(() => 0), heads = stands.map(() => 0);
  const m = new Matrix4(), v = new Vector3(), w = new Vector3(), u = new Vector3(), side = new Vector3(), wave = new Map<number, number>(); let open = 0, lid = 0;
  /** Over the horizon for the eye. */
  const seen = (p: Vector3, high = 2) => { const far = eye.length(); return Math.acos(Math.min(1, Math.max(-1, p.dot(eye) / (p.length() * far)))) < Math.acos(Math.min(1, GLOBE_R / far)) + Math.acos(GLOBE_R / (GLOBE_R + high)) + 0.05; };
  const square = squareOf(place), a1 = new Vector3(), a2 = new Vector3(); let lap = 0;
  /** A place on the lap of honor, `k` in radians. */
  const onLap = (k: number, out: Matrix4) => { const at = (o: Vector3, x: number) => o.copy(drawnPoint(place, square.at(LAP.x + LAP.wide * Math.sin(x), LAP.z + LAP.deep * Math.cos(x)), 0.02)); at(a1, k); at(a2, k + 0.05); a2.sub(a1); u.copy(a1).normalize(); a2.addScaledVector(u, -a2.dot(u)).normalize(); side.crossVectors(u, a2); return out.makeBasis(side, u, a2).setPosition(a1); };
  const follow = (s: LevelState, dt: number) => {
    const t = look.uTime.value, ease = (r: number) => 1 - Math.exp(-r * dt); for (const x of pool.values()) x.n = 0;
    const drive = (c: { id: number; m: number; speed: number; brake: number }) => {
      const a = roadAt(place, c.m - 1.2).way, b = roadAt(place, c.m + 1.8).way, steer = Math.max(-1, Math.min(1, v.set(...a).cross(w.set(...b)).dot(u.set(...roadAt(place, c.m).dir)) * 3.2)), burns = s.fires.some((f) => f.id === c.id && f.size > 0), now = wave.get(c.id) ?? 1; wave.set(c.id, now + ((burns ? 1 : 0) - now) * ease(3));
      return { m: c.m, steer, brake: c.brake > 0.98 ? 0.25 : c.brake, t: t + c.id * 3.1, wave: wave.get(c.id)! };
    };
    let best: Vector3 | null = null; const nearest = new Vector3();
    const feast = s.phase === "gift" || s.phase === "won"; if (feast) { lap += (dt * LAP.pace) / 4.6; for (let i = 0; i < 3; i++) { onLap(lap + i * 2.0944, m); v.setFromMatrixPosition(m); best = nearest.copy(v); paint = colors[i]; racers.car(m, i, { m: lap * 4.6, steer: 0.5, t: t + i * 3.1, wave: 1 }, put); } }
    else (s.cars ?? []).forEach((c, i) => {
      onRoad(place, c.m, m); v.setFromMatrixPosition(m); const d = v.distanceTo(eye); if (s.fires.some((f) => f.id === c.id && f.size > 0) || !best) best = nearest.copy(v); if (!seen(v)) return;
      paint = colors[i % 3]; if (d > FAR[tier]) racers.far(m, "car", put); else racers.car(m, i, drive(c), put);
    });
    lid += ((s.tanker && s.fires.some((f) => f.id === s.tanker!.id) && !s.fires.some((f) => f.id === s.tanker!.id && f.size > 0) ? 1 : 0) - lid) * ease(4);
    if (s.tanker) { onRoad(place, s.tanker.m, m); v.setFromMatrixPosition(m); best = nearest.copy(v); if (seen(v, 3)) { paint = colors[1]; if (v.distanceTo(eye) > FAR[tier] + 3) racers.far(m, "tanker", put); else racers.tanker(m, drive(s.tanker), lid, put); } }
    // The lights: the glove goes up at red. They turn their face to the eye, as far as their bolt lets them.
    let n = 0, next = -1; signals.forEach((p, i) => {
      const g = s.signals?.[i], red = g?.red ?? 0; hands[i] += ((red > 0 ? 1 : 0) - hands[i]) * ease(14); asks[i] += ((g?.ask && red <= 0 ? 1 : 0) - asks[i]) * ease(6); if (asks[i] > 0.4) next = i; if (!seen(p, 4)) return;
      u.copy(p).normalize(); w.copy(eye).sub(p); w.addScaledVector(u, -w.dot(u)).normalize(); v.copy(wayOf[i]); if (v.dot(w) < 0) v.negate(); let a = Math.atan2(side.crossVectors(v, w).dot(u), v.dot(w)); a = Math.max(-TURNS, Math.min(TURNS, a)); if (Math.abs(a - faces[i]) > 1.2) faces[i] = a; faces[i] += (a - faces[i]) * ease(4);
      v.applyAxisAngle(u, faces[i] + 0.03 * Math.sin(t * 1.3 + i)); side.crossVectors(u, v); m.makeBasis(side, u, v).setPosition(p); racers.light(m, hands[i], (name, at) => (name === "signal-red" && red <= 0 ? put("signal-green", at) : name === "signal-green" && red > 0 ? put("signal-red", at) : put(name, at)));
      if (red > 0 || asks[i] > 0.02) { rings.at.setXYZ(n, p.x, p.y, p.z); rings.kind.setXYZ(n++, red, asks[i], 1); }
    }); rings.set(n); guide.update(s, next, dt);
    // Children look at the car that burns, and hop when nothing burns any more.
    const calm = !(s.cars ?? []).some((c) => s.fires.some((f) => f.id === c.id && f.size > 0)) && !s.tanker;
    stands.forEach((x, i) => {
      v.setFromMatrixPosition(x.at); if (!seen(v) || v.distanceTo(eye) > FAR[tier] + 6) return; let to = 0; if (best) { w.copy(best).sub(v).transformDirection(m.copy(x.at).invert()); to = Math.max(-0.9, Math.min(0.9, Math.atan2(w.x, Math.max(0.05, w.z)))); }
      heads[i] += (to - heads[i]) * ease(5); let seat = 0; racers.stand(x.at, t + i * 5, heads[i], calm ? 1 : 0.12, (name, at) => { if (name === "stand") return; paint = colors[seat++ % 3]; put(name, at); });
    });
    if (seen(helper) && helper.distanceTo(eye) < FAR[tier] + 6) { u.copy(helper).normalize(); w.set(...s.rocket.pos).sub(helper); w.addScaledVector(u, -w.dot(u)).normalize(); side.crossVectors(u, w); postAt.makeBasis(side, u, w).setPosition(helper); racers.mechanic(postAt, t, true, put); }
    // The gate, and behind it only the dark.
    open += ((s.opening?.open ?? 0) - open) * ease(6); if (seen(v.setFromMatrixPosition(pit), 5)) racers.pit(pit, soft(open), (name, at) => { if (name === "pit-gate") put(name, at); });
    for (const x of pool.values()) for (const p of x.parts) { p.count = x.n; p.visible = x.n > 0; if (x.n) { p.instanceMatrix.needsUpdate = true; p.instanceColor!.needsUpdate = true; } }
    if (next >= 0) { u.copy(signals[next]).normalize(); mark.update(v.copy(signals[next]).addScaledVector(u, 0.95), u, eye, asks[next] * 0.62, false); } else mark.update(none, up, eye, 0, true);
  };
  return {
    group, arrow: arrow.mesh, glow, lamps(want) { signals.forEach((p, i) => { if (hands[i] > 0.5) want(-90 - i, p, 1.5, true); }); },
    update(_, call, from, calm, rocket) { eye.copy(from); arrow.update(foot, up, from, call, calm, rocket); }, follow,
    dispose() { arrow.dispose(); mark.dispose(); rings.dispose(); guide.dispose(); for (const x of pool.values()) for (const p of x.parts) p.dispose(); },
  };
}
