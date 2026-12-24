/**
 * Boss 4, the orange S: a garden hose that wants to be a dragon, with one big eye, a zigzag nozzle, and a spear on its tail.
 *
 *   await loadHose(tier);                 while the place loads
 *   const hose = createHose();            scene.add(hose.root) once, and leave root where it is: pose() moves the body itself
 *   hose.pose(state.boss, dt, rocket)     every frame. `boss.pos` is the ground under it
 *   hose.nozzle, hose.tip, hose.aim       places in the world after pose(): the open nozzle, the tip of the spear, and where the beam ends
 *   hose.setRays(false)                   if the world draws the line and the beam itself
 *
 * Every field in `boss.v` may be missing. hose-pose.ts says what each act looks like, this file puts it on the bones.
 */
import { Color, Euler, Group, Matrix4, Quaternion, Vector3 } from "three";
import type { BossState, Tier, V3 } from "../../contract.ts";
import { createBits } from "./egg-bits.ts";
import { createDrops } from "./letters-bits.ts";
import { bossFiles, bossMaterial, bossMesh, clamp, hash, Lag, ramp, smooth, Spring, type BossActor } from "./boss-kit.ts";
import { createRays, HOSE_GLSL, hoseLook } from "./hose-bits.ts";
import { FAREWELL, intoTime, POP, POSE, poseAct, STUCK, type Cue } from "./hose-pose.ts";

const store = bossFiles("hose", true);
export const loadHose = (tier: Tier, from?: string): Promise<void> => store.load(tier, from);
export const freeHose = store.free;
export type HoseActor = BossActor & { nozzle: Vector3; tip: Vector3; aim: Vector3; setRays(on: boolean): void };

type Line = { base: V3[]; nb: number; nn: number; head: V3; t0: V3; t1: V3 };
/** The hose was made 5.8 m tall with its spear. In the fight it is larger, so that it fills almost half of the picture. */
export const SIZE = 1.5;
const TAILS = 6, TAIL_LONG = 1.9, SPEAR = 3.74, FOOT = { x: 1.62, y: 2.02, z: -0.45 }, TAP: V3 = [-0.02, 0.74, 0.93], EYE = { y: 0.58, z: 0.12 };
/** The knot that it gets into: a loop of its own neck, and the head looks out through the middle. */
const KNOT: readonly V3[] = [[-0.22, 1.66, -0.06], [0.45, 1.86, 0.05], [1.12, 2.28, 0.05], [1.2, 3.02, 0], [0.62, 3.6, -0.05], [-0.2, 3.5, -0.1], [-0.52, 2.8, -0.2], [-0.05, 2.35, -0.55]], KNOT_END: V3 = [0.36, 2.55, 0.3];

export function createHose(): HoseActor {
  const files = store.now(); if (!files) throw new Error("Call loadHose(tier) before createHose()");
  const L = (files.head as unknown as { line: Line }).line, N = L.nb + L.nn - 1, parts = bossMesh("hose", files, bossMaterial("hose", files, hoseLook, HOSE_GLSL)), J = parts.joint, bits = createBits(new Color("#7ee02a").multiplyScalar(3)), drops = createDrops(), rays = createRays();
  const root = new Group(), place = new Group(); root.name = "hose boss"; place.add(parts.mesh); root.add(place, bits.group, drops.mesh, rays.mesh);
  const now = POSE.fresh(), from = POSE.fresh(), goal = POSE.fresh(), cue: Cue = { t: 0, len: 1, clock: 0, stage: 0, lock: -1, back: false, missed: false, react: 0, wrong: 0, show: -1, free: 1, side: 1 };
  let act = "", last = 0, clock = 0, calm = false, first = true, blinkAt = 2, blinks = 0, wetness = 0, puff = 0, showRays = true, done = 0, turnTap = 0;
  const free = new Lag(), gaze = [new Lag(), new Lag()], headLag = [new Lag(), new Lag(), new Lag()], spearLag = [new Spring(), new Spring()], neck = [new Lag(), new Lag(), new Lag()], browLag = new Spring(), aimAt = [new Lag(), new Lag()];
  const nozzle = new Vector3(), tip = new Vector3(), target = new Vector3(), inMoss = new Vector3();

  // Scratch. Nothing is made while the game runs.
  const e = new Euler(), q = new Quaternion(), q2 = new Quaternion(), headTurn = new Quaternion(), v = new Vector3(), w = new Vector3(), a = new Vector3(), b = new Vector3(), ta = new Vector3(), tb = new Vector3(), up = new Vector3(), side = new Vector3(), way = new Vector3(), Y = new Vector3(0, 1, 0), m = new Matrix4();
  const chain = Array.from({ length: N }, (_, i) => ({ bone: J(`b${i}`), rest: parts.rest.get(`b${i}`)!.clone(), at: new Vector3(), turn: new Quaternion(), long: 1 }));
  const tail = Array.from({ length: TAILS }, (_, i) => J(`t${i}`)), spear = J("spear"), head = J("head"), jawU = J("jawU"), jawD = J("jawD"), eye = J("eye"), bezel = J("bezel"), lidU = J("lidU"), lidD = J("lidD"), brow = J("brow"), tap = J("tap"), patches = [J("patchA"), J("patchB")], moss = J("moss");
  const T0 = new Vector3(...L.t0), T1 = new Vector3(...L.t1), knots = [...KNOT, KNOT_END];

  /** Turns of a chain of places: each one follows its line, and none twists against the one before. The same sum runs for the rest and for every pose. */
  const frames = () => {
    up.set(0, 0, 1);
    for (let i = 0; i < N; i++) {
      const lo = chain[Math.max(0, i - 1)].at, hi = chain[Math.min(N - 1, i + 1)].at; way.copy(hi).sub(lo); chain[i].long = Math.max(way.length(), 1e-3); way.divideScalar(chain[i].long); up.addScaledVector(way, -up.dot(way)); if (up.lengthSq() < 1e-6) up.set(1, 0, 0); up.normalize(); side.crossVectors(way, up); m.makeBasis(side, way, up); chain[i].turn.setFromRotationMatrix(m);
    }
  };
  for (const c of chain) c.at.copy(c.rest); frames(); const restLong = chain.map((c) => c.long); for (const c of chain) parts.inverses[parts.index(c.bone.name)].compose(c.rest, c.turn, v.set(1, 1, 1)).invert();

  const begin = (s: BossState) => { POSE.copy(from, now); from.tap = now.tap % (Math.PI * 2); if (s.act === "idle") cue.show++; act = s.act; done = 0; cue.lock = -1; };
  const blink = () => { const t = clock - blinkAt; return t < 0 ? 0 : t < 0.05 ? t / 0.05 : Math.max(0, 1 - (t - 0.05) / 0.12); };
  /** A soft tube with six joints from `p` to `r`. */
  const lay = (p: Vector3, t0: Vector3, r: Vector3, t1: Vector3) => {
    let far = 0; for (let k = 0; k < TAILS; k++) { const t = k / (TAILS - 1), i = 1 - t; tail[k].position.set(0, 0, 0).addScaledVector(p, i * i * i + 3 * i * i * t).addScaledVector(t0, 3 * i * i * t).addScaledVector(r, t * t * t + 3 * i * t * t).addScaledVector(t1, -3 * i * t * t); if (k) far += tail[k].position.distanceTo(tail[k - 1].position); }
    const thin = clamp(Math.sqrt(TAIL_LONG / Math.max(far, 0.05)), 0.5, 1.1);
    for (let k = 0; k < TAILS; k++) { const t = k / (TAILS - 1), i = 1 - t; way.copy(r).sub(p).multiplyScalar(6 * i * t).addScaledVector(t0, 3 * i * i - 6 * i * t).addScaledVector(t1, 3 * t * t - 6 * i * t); const s = (0.5 * Math.max(way.length(), 0.02)) / TAIL_LONG; if (way.lengthSq() < 1e-6) way.copy(Y); tail[k].quaternion.setFromUnitVectors(Y, way.normalize()); tail[k].scale.set(thin, s, thin); }
  };

  const pose = (s: BossState, dt: number, rocket?: V3): void => {
    const f = s.v ?? {}, T = s.t, quick = first ? 9 : dt, still = calm ? 0.25 : 1; clock += dt;
    if (!first && T > 1e6) { bits.update(dt); drops.update(dt); return; } // one strange frame between two phases
    if (s.act !== act || T < last - 0.05) begin(s); last = T; if (clock > blinkAt + 0.4) blinkAt = clock + 1.8 + 2.6 * hash(++blinks);
    const P = s.pos, gx = aimAt[0].to(f.ax ?? (rocket ? rocket[0] - P[0] : 0), f.locked ? 0.01 : 0.05, quick), gy = aimAt[1].to(f.ay ?? (rocket ? rocket[1] - P[1] : 0.7), f.locked ? 0.01 : 0.05, quick);
    cue.t = T; cue.len = Math.max(0.05, s.len || 1); cue.clock = clock; cue.stage = s.stage ?? 0; cue.back = (f.back ?? 0) > 0; cue.missed = act === "sting" && (f.stuck ?? 0) > 0; cue.react = f.react ?? 0; cue.wrong = clamp(f.wrong ?? 0); cue.free = clamp(free.to(cue.wrong > 0 && cue.react ? 0 : 1, 0.06, quick)); cue.side = clamp((act === "sting" ? (f.tx ?? gx) : gx) / 3, -1, 1);
    if (act === "aim" || act === "sign") cue.lock = (f.locked ?? (cue.len - T < 1.2 ? 1 : 0)) ? Math.max(0, cue.lock) + dt : -1; else cue.lock = -1;
    poseAct(goal, act, cue); POSE.blend(now, from, goal, first ? 1 : smooth(T / intoTime(act))); const p = now; place.position.set(P[0], P[1], P[2]); place.scale.setScalar(SIZE); target.set(P[0] + gx, P[1] + gy, 0);

    // The head goes first, and the neck follows. When it aims, the nozzle points exactly along the line.
    const sh = p.shake * 0.035 * still, half = p.whip > 0.1 || p.beam > 0.1 ? 0.012 : 0.03, hx = neck[0].to(L.head[0] + p.hx + p.lean * 3, half, quick), hy = neck[1].to((L.head[1] + p.hy) * (0.45 + 0.55 * p.tall), half, quick), hz = neck[2].to(L.head[2] + p.hz, half, quick), end = chain[N - 1].at.set(hx + sh * Math.sin(clock * 61), hy + sh * Math.sin(clock * 73), hz);
    if (p.knot > 0) end.lerp(v.set(...KNOT_END), p.knot);
    v.copy(target).sub(place.position).divideScalar(SIZE).sub(end); const yawTo = Math.atan2(v.x, v.z), pitchTo = -Math.atan2(v.y, Math.hypot(v.x, v.z)), yaw = headLag[0].to(p.yaw + (yawTo - p.yaw) * p.aim, half, quick), pitch = headLag[1].to(p.pitch + (pitchTo - p.pitch) * p.aim, half, quick), roll = headLag[2].to(p.roll, half, quick);
    headTurn.setFromEuler(e.set(pitch, yaw, roll, "YXZ")); way.set(0, 0, 1).applyQuaternion(headTurn);

    // The body: the base only leans and is squashed, the neck is one curve from the base to the head.
    for (let i = 0; i < L.nb; i++) { const c = chain[i], y = c.rest.y * p.tall; c.at.set(c.rest.x + p.lean * y * 0.6, y, c.rest.z); }
    const foot = chain[L.nb - 1].at; ta.copy(T0).multiplyScalar(1 + 0.5 * p.bow); ta.x += p.bow * 0.8; ta.y *= p.tall; tb.copy(way).multiplyScalar(T1.length() * (1 - 0.35 * p.whip)); tb.y += 1.1; if (end.y < 2.2) { ta.multiplyScalar(0.75); tb.multiplyScalar(0.8); }
    for (let k = 1; k < L.nn - 1; k++) { const u = k / (L.nn - 1), u2 = u * u, u3 = u2 * u, c = chain[L.nb - 1 + k]; c.at.set(0, 0, 0).addScaledVector(foot, 2 * u3 - 3 * u2 + 1).addScaledVector(ta, u3 - 2 * u2 + u).addScaledVector(end, 3 * u2 - 2 * u3).addScaledVector(tb, u3 - u2); if (p.whip > 0) { c.at.x += p.whip * 0.28 * Math.sin(clock * 19 - k * 1.1) * Math.sin(u * Math.PI) * still; c.at.z += p.whip * 0.25 * Math.cos(clock * 16 - k) * Math.sin(u * Math.PI) * still; } if (p.knot > 0) c.at.lerp(v.set(...knots[k]), p.knot); c.at.y = Math.max(c.at.y, 0.42); }
    frames();
    for (let i = 0; i < N; i++) { const c = chain[i], u = i / (N - 1), lump = p.lump * Math.exp(-(((u - p.bulge) * (N - 1)) ** 2) / 1.6), fill = i < L.nb ? 1 + (p.fat - 1) * 0.55 : p.fat, stretch = c.long / restLong[i], thin = clamp(1 / Math.sqrt(Math.max(stretch, 0.2)), 0.82 - 0.1 * p.knot, 1.12) * (fill + lump * (i < L.nb ? 0.55 : 1)) * (i < L.nb ? 1 + (1 - p.tall) * 0.5 : 1); c.bone.position.copy(c.at); c.bone.quaternion.copy(c.turn); c.bone.scale.set(thin, clamp(stretch, 0.35, 2.2), thin); }

    // Head, beak and eye.
    const puffed = 1 + 0.42 * p.cheeks; head.position.copy(end); head.quaternion.copy(headTurn); head.scale.set(puffed, puffed, 1 + 0.12 * p.cheeks); const jy = 0.62 * (1 + 0.12 * p.cheeks), open = 0.36 * (1 - p.jaw) - 0.42 * p.jaw;
    for (const [bone, s_] of [[jawU, 1], [jawD, -1]] as const) { bone.position.copy(v.set(0, 0, jy).applyQuaternion(headTurn)).add(end); bone.quaternion.copy(headTurn).multiply(q.setFromAxisAngle(v.set(1, 0, 0), s_ * open)); bone.scale.setScalar(1 + 0.12 * p.cheeks); }
    // The eye sits on top. It stays turned to you more than the head does.
    const size = p.eye, own = 1 - p.front, ey = headLag[0].x * 0.42 * own, ep = headLag[1].x * 0.25 * own; a.set(0, EYE.y * (0.55 + 0.45 * puffed) + 0.38 * (size - 1), EYE.z).applyQuaternion(headTurn).add(end); q2.setFromEuler(e.set(ep, ey, headLag[2].x * (1 - 2 * p.front), "YXZ"));
    if (rocket) v.set(rocket[0], rocket[1], rocket[2]).sub(place.position).divideScalar(SIZE).sub(a); else v.set(0, 0, 40); const roll_ = clock * 7.5, lx = gaze[0].to(clamp((Math.atan2(v.x, Math.abs(v.z) + 0.1) - ey) * p.gaze + p.lookX * 0.6 + 0.42 * p.spin * Math.cos(roll_), -0.75, 0.75), 0.025, quick), ly = gaze[1].to(clamp((Math.atan2(v.y, Math.hypot(v.x, v.z)) + ep) * p.gaze + p.lookY * 0.55 + 0.42 * p.spin * Math.sin(roll_), -0.6, 0.6), 0.025, quick);
    const shut = p.spin > 0.3 || act === "aim" ? 0 : blink(), lid = clamp(Math.max(p.lid, shut)), low = clamp(Math.max(p.low, shut * 0.7));
    for (const o of [eye, bezel, lidU, lidD]) { o.position.copy(a); o.scale.setScalar(size); } eye.quaternion.copy(q2).multiply(q.setFromEuler(e.set(-ly, lx, 0, "YXZ"))); bezel.quaternion.copy(q2);
    lidU.quaternion.copy(q2).multiply(q.setFromEuler(e.set(-0.66 + 1.5 * lid - ly * 0.2 * (1 - lid), 0, -0.22 * p.browA * (1 - lid), "ZXY"))); lidD.quaternion.copy(q2).multiply(q.setFromEuler(e.set(0.56 - 1.05 * low, 0, 0, "ZXY")));
    const by = browLag.to(p.browY - 0.16 * lid, 300, 17, quick > 1 ? 0 : dt); brow.position.copy(v.set(0, 0.60 * size + 0.10 * (size - 1) + 0.45 * by, 0.20 * size).applyQuaternion(q2)).add(a); brow.quaternion.copy(q2).multiply(q.setFromEuler(e.set(0.1, 0, -0.12 - 0.5 * p.browA, "ZXY"))); brow.scale.setScalar(0.92);

    // The tap, the plasters, and the moss that it squashes.
    turnTap = p.tap; const sink = chain[2].at.y - chain[2].rest.y; tap.position.set(TAP[0] + p.lean * 0.4, TAP[1] * p.tall + sink * 0.3, TAP[2] * (1 + (p.fat - 1) * 0.5 + (1 - p.tall) * 0.5)); tap.quaternion.setFromEuler(e.set(0.12, 0, -turnTap, "XYZ")); moss.scale.set(1 + (1 - p.tall) * 0.3, 1 - (1 - p.tall) * 0.5, 1 + (1 - p.tall) * 0.3);
    for (let i = 0; i < 2; i++) { const c = chain[i ? 5 : 9], k = Math.max(0.0001, i ? p.patchB : p.patchA), r = (i ? 1.24 : 0.88) * c.bone.scale.x; patches[i].position.copy(c.at); patches[i].quaternion.copy(c.turn).multiply(q.setFromAxisAngle(Y, i ? 0.35 : -0.1)); patches[i].scale.set(r * k, k * (i ? 1.15 : 0.9), r * k); }

    // The spear stands on its tail like a fishing rod, and swings a little late.
    const sa = spearLag[0].to(p.sa + (headLag[0].v * -0.02), 130, 9, quick > 1 ? 0 : dt), st = spearLag[1].to(p.st, 130, 10, quick > 1 ? 0 : dt); if (first) { spearLag[0].set(p.sa); spearLag[1].set(p.st); }
    b.set(FOOT.x + p.sx + p.lean * 1.2, (FOOT.y + p.sy) * (0.5 + 0.5 * p.tall), FOOT.z + p.sz); q.setFromEuler(e.set(st, 0, 0.05 + sa, "ZXY")); w.set(0, 1, 0).applyQuaternion(q);
    if (p.jab > 0) { v.set(f.tx ?? gx, f.ty ?? gy, -P[2]).divideScalar(SIZE); way.copy(v).sub(b).normalize(); q2.setFromUnitVectors(Y, way); q.slerp(q2, smooth(p.jab * 1.6)); way.copy(v).addScaledVector(w.copy(Y).applyQuaternion(q), -SPEAR); b.lerp(way, p.jab); }
    if (p.stick < 0.01) inMoss.set(1.05 + 0.02 * clamp(f.tx ?? gx, -5, 5), -0.1, 0.84); // Always on its free side, or the spear would go through the body.
    if (p.stick > 0) { v.set(FOOT.x + 0.35 - 0.35 * p.pull, FOOT.y + 0.7 + 0.55 * p.pull, FOOT.z - 0.55 * p.pull); way.copy(inMoss).sub(v).normalize(); q2.setFromUnitVectors(Y, way); way.multiplyScalar(-SPEAR + 0.12 * p.pull).add(inMoss); q.slerp(q2, p.stick); b.lerp(way, p.stick); w.copy(Y).applyQuaternion(q); }
    if (p.hop > 0) { b.x += 0.6 * p.hop; b.y += 0.7 * p.hop; b.z += 0.5 * p.hop; q.premultiply(q2.setFromAxisAngle(v.set(0, 0, 1), -0.75 * p.hop)); w.copy(Y).applyQuaternion(q); } // Out and around, not through its own body.
    spear.position.copy(b); spear.quaternion.copy(q); const c0 = chain[0]; a.copy(c0.at).addScaledVector(v.set(0, -0.12, 0), 1); ta.set(0.05, 0.55, -0.1); tb.copy(w).multiplyScalar(0.55 + 0.9 * p.jab); b.addScaledVector(w, -0.06); if (p.jab > 0) ta.multiplyScalar(1 + p.jab); lay(a, ta, b, tb);

    hoseLook.uState.value.set(Math.min(1.4, p.glow * (calm ? 0.7 : 1)), clamp(p.wet), clamp((p.fat - 1.15) * 1.6), clamp(p.red));
    tip.copy(Y).applyQuaternion(q).multiplyScalar(SPEAR).add(spear.position).multiplyScalar(SIZE).add(place.position); nozzle.set(0, 0, jy + 0.5).applyQuaternion(headTurn).add(end).multiplyScalar(SIZE).add(place.position);
    const R = rays; R.a.copy(nozzle); R.dot.copy(act === "sting" ? v.set(P[0] + (f.tx ?? gx), P[1] + (f.ty ?? gy), 0) : target); v.copy(target).sub(nozzle).normalize(); R.b.copy(cue.back ? target : v.multiplyScalar(48).add(nozzle)); const rayOn = showRays ? 1 : 0;
    R.on.set(p.line * rayOn * (1 - p.beam), p.beam * rayOn, act === "laser" ? 0 : p.dot * rayOn, p.glow * 0.8); R.more.set(cue.back && act === "laser" ? ramp(T, cue.len * 0.12, cue.len * 0.34) : 0, p.stars, p.gunk, p.bow7);
    R.stars.copy(eye.position).multiplyScalar(SIZE).add(place.position); R.stars.y += 0.75 * SIZE; R.gunk.copy(nozzle).lerp(target, p.gunkGo); R.gunk.y += 1.6 * Math.sin(p.gunkGo * Math.PI); R.bow.set(P[0] - 0.1 * SIZE, P[1] + 1.2 * SIZE, P[2] - 0.6);
    R.mesh.visible = R.on.x + R.on.y + R.on.z + R.on.w + R.more.y + R.more.z + R.more.w > 0.004;
    loosen(s, dt); first = false; bits.update(dt); drops.update(dt);
  };

  /** Water, steam and green splashes. */
  const loosen = (s: BossState, dt: number) => {
    if (dt <= 0) return; const p = now, less = calm ? 0.5 : 1, P = s.pos; way.set(0, 0, 1).applyQuaternion(headTurn);
    wetness += dt * less * (130 * p.water + 120 * p.sprinkle + (act === "dizzy" ? 5 : 0));
    while (wetness > 1) {
      wetness--; const r = hash(clock * 41 + wetness), r2 = hash(clock * 17 + wetness * 3), r3 = hash(clock * 29 + wetness * 7);
      if (p.sprinkle > 0.02) { const a_ = (r - 0.5) * 2.1 + 0.7 * Math.sin(clock * 2.6), fast = 8.6 + 1.8 * r2; drops.drop(nozzle.x, nozzle.y, nozzle.z, Math.sin(a_) * fast, Math.cos(a_) * fast, 0.8 + 2 * r3, 0.075 + 0.07 * r3, 1.7); }
      else if (p.water > 0.4 && r < 0.4) { const back = r2 > 0.5; drops.drop(back ? P[0] - 0.7 * SIZE : P[0] + 0.9 * SIZE, P[1] + (back ? 1.1 : 1.3) * SIZE, P[2] + 0.7 * SIZE, (back ? -4 : 4) * (0.6 + r3), 3 + 3 * r3, 2, 0.09 + 0.05 * r2, 1); }
      else { const fast = p.water > 0.4 ? 9 : 1.2; drops.drop(nozzle.x, nozzle.y, nozzle.z, way.x * fast + (r - 0.5) * 2, way.y * fast + (r2 - 0.4) * 2, way.z * fast + (r3 - 0.5), 0.08 + 0.07 * r3, 1.1); }
    }
    if (act === "sting" && cue.missed) { const k = s.t / cue.len, n = k > STUCK.plop ? 2 : k > STUCK.in ? 1 : 0; if (n > done) { done = n; for (let i = 0; i < 7 * n; i++) bits.crumb(P[0] + inMoss.x * SIZE, P[1] + 0.3, P[2] + inMoss.z * SIZE, (hash(i + n) - 0.5) * 5, 2 + 3 * hash(i + 4), 1.5 * hash(i + 6), 0.07 + 0.08 * hash(i + 8)); } }
    puff += dt * less * 16 * p.steam; if (puff > 1) { puff--; if (act === "out") { const r = hash(clock * 13); bits.puff(P[0] + 0.05, P[1] + 0.8 * SIZE, P[2] + 1.1 * SIZE, (r - 0.5) * 5, 2.4 + r * 2, 2.5, 2.0 + r * 0.8, 0.8, 1); } else bits.puff(nozzle.x, nozzle.y, nozzle.z, (hash(clock) - 0.5) * 1.6, 1.8, 0.6, 1.1, 0.8, 1); }
    if (act === "gunk" && !done && p.gunkGo > 0.02) { done = 1; for (let i = 0; i < 9; i++) bits.crumb(nozzle.x, nozzle.y, nozzle.z, way.x * 5 + (hash(i) - 0.5) * 6, way.y * 5 + 3 * hash(i + 4), way.z * 5, 0.09 + 0.10 * hash(i + 8)); }
    if (act === "hurt" && !done && s.t > POP) { done = 1; for (let i = 0; i < 30; i++) { const k = i * 0.7; drops.drop(P[0] + 0.3 * SIZE * Math.cos(k), P[1] + (0.6 + 2.8 * hash(i)) * SIZE, P[2] + 0.6 * SIZE, Math.cos(k) * 7, 2 + 5 * hash(i + 3), 2 + Math.sin(k) * 3, 0.09 + 0.07 * hash(i + 6), 1.1); } }
    if (act === "out" && done < 1 && s.t > FAREWELL.tied) { done = 1; for (let i = 0; i < 4; i++) bits.puff(P[0] + 0.4 * SIZE, P[1] + 2.7 * SIZE, P[2] + 0.9 * SIZE, (i - 1.5) * 2, 1, 1, 0.9, 0.5, 0); }
  };
  return { root, pose, nozzle, tip, aim: target, setRays(on) { showRays = on; }, setCalm(on) { calm = on; }, dispose() { parts.dispose(); bits.dispose(); drops.dispose(); rays.dispose(); root.removeFromParent(); } };
}
