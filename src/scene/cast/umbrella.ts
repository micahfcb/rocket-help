/**
 * Boss 7, the old seaside umbrella with the very long tongue. Open it keeps water off, thin it aims, and its tongue holds on to things.
 *
 *   await loadUmbrella(tier);                 while the place loads
 *   const umbrella = createUmbrella();        scene.add(umbrella.root) once, and leave root where it is: pose() moves the body itself
 *   umbrella.pose(state.boss, dt, rocket)     every frame. `boss.pos` is the place where its hook stands
 *   umbrella.belly, umbrella.tip              places in the world after pose(): the ticklish middle under the cloth, and the tip of the tongue
 *   umbrella.seats                            three places on the hook for children in `friend`. The world draws them with the act `cheer`
 *   umbrella.setMark(false)                   if the world draws the mark of the lick itself
 *
 * Every field in `boss.v` may be missing. umbrella-pose.ts says what each act looks like, this file puts it on the bones.
 */
import { Color, Euler, Group, Matrix4, Quaternion, Vector3 } from "three";
import type { BossState, Tier, V3 } from "../../contract.ts";
import { bossFiles, bossMaterial, bossMesh, clamp, hash, Lag, smooth, Spring, type BossActor } from "./boss-kit.ts";
import { createBits } from "./egg-bits.ts";
import { createDrops } from "./letters-bits.ts";
import { createUmbrellaBits, UMBRELLA_GLSL, umbrellaLook } from "./umbrella-bits.ts";
import { intoTime, POSE, poseAct, type Cue } from "./umbrella-pose.ts";

const store = bossFiles("umbrella");
export const loadUmbrella = (tier: Tier, from?: string): Promise<void> => store.load(tier, from);
export const freeUmbrella = store.free;
export type UmbrellaActor = BossActor & { belly: Vector3; tip: Vector3; /** Three places on the hook for children. They hang on their arms, front to the viewer. No size: nobody hangs there. */ seats: Matrix4[]; setMark(on: boolean): void };

type Shape = { n: number; rib: number; rings: number[]; edge: number; frames: number[][]; crownAt: number; headAt: number; eye: V3; mouth: V3; long: number; tongue: number; stick: number };
export const SIZE = 1.18;
/** The tongue is wider and thicker than it was made. It is the joke. */
const FAT = 1.55;
/** Children in the air are drawn larger than on the ground, or nobody would see them. */
const KID = 2.7, /** One holds the stick, one hangs under the bow, one at the tip of the hook. */ SEATS: readonly V3[] = [[-0.42, 2.0, 0.15], [0.74, 0.16, 0.25], [1.95, 1.75, 0.05]];
const RAD = Math.PI / 180, STEPS = 20, /** Angle of a rib at the crown and at its tip, from straight down: thin, open, inside out. */ FOLD = [[15, 0], [86, 40], [104, 156]] as const;
/** The rib that was sat on, the rib that pops out, a strut, and where it holds the rib. */
const BENT = 1, POPPED = 6, STRUT = 2.05, HOLDS = 0.5, STICK = 2.28, THICK = 0.30;

export function createUmbrella(): UmbrellaActor {
  const files = store.now(); if (!files) throw new Error("Call loadUmbrella(tier) before createUmbrella()");
  const H = files.head as unknown as Shape, N = H.n, C = N * 2, K = H.rings.length, T = H.tongue, parts = bossMesh("umbrella", files, bossMaterial("umbrella", files, umbrellaLook, UMBRELLA_GLSL)), J = parts.joint, drops = createDrops(), bits = createBits(new Color("#cfe6f2"), "#e6f2ff"), fx = createUmbrellaBits(), root = new Group(), place = new Group();
  root.name = "umbrella boss"; place.add(parts.mesh); root.add(place, drops.mesh, bits.group, fx.mesh);
  const now = POSE.fresh(), from = POSE.fresh(), goal = POSE.fresh(), cue: Cue = { t: 0, len: 1, clock: 0, stage: 0, show: -1, side: 1, react: 0, wrong: 0, free: 1 };
  let act = "", last = 0, clock = 0, calm = false, first = true, showMark = true, spin = 0, wet = 0, blinkAt = 1.5, blinks = 0, splashed = 0, high = 0;
  const free = new Lag(), spot = [new Lag(), new Lag()], eyes = [new Lag(), new Lag()], cloth = Array.from({ length: N }, () => new Spring()), belly = new Vector3(), tip = new Vector3(), bends = [new Spring(), new Spring()], seats = [new Matrix4(), new Matrix4(), new Matrix4()], swing = new Spring(), leans = [new Lag(), new Lag()];

  // Scratch. Nothing is made while the game runs.
  const e = new Euler(), q = new Quaternion(), qS = new Quaternion(), qH = new Quaternion(), qB = new Quaternion(), q2 = new Quaternion(), m = new Matrix4(), v = new Vector3(), w = new Vector3(), a = new Vector3(), b = new Vector3(), c0 = new Vector3(), base = new Vector3(), headAt = new Vector3(), mouthAt = new Vector3(), fwd = new Vector3(), headUp = new Vector3(), X = new Vector3(), Yv = new Vector3(), Z = new Vector3(), Y = new Vector3(0, 1, 0), end = new Vector3(), t0 = new Vector3(), t1 = new Vector3(), target = new Vector3(), side = new Vector3(), upT = new Vector3();
  const cols = Array.from({ length: C }, (_, i) => H.rings.map((_r, k) => ({ bone: J(`c${i}_${k}`), at: new Vector3(), up: new Vector3() }))), restWide: number[] = [], line = Array.from({ length: N }, () => new Float32Array((STEPS + 1) * 2));
  // The joints of the cloth stand along the cloth, so their rest places have a turn.
  { const restAt = (i: number, k: number) => parts.rest.get(`c${i % C}_${k}`)!; for (let i = 0; i < C; i++) for (let k = 0; k < K; k++) { const f = H.frames[i * K + k]; m.makeBasis(X.set(f[0], f[1], f[2]), Yv.set(f[3], f[4], f[5]), Z.set(f[6], f[7], f[8])); m.setPosition(restAt(i, k)); parts.inverses[parts.index(`c${i}_${k}`)].copy(m).invert(); if (i === 0) restWide[k] = restAt(0, k).distanceTo(restAt(1, k)); } }
  const crown = J("crown"), hook = J("hook"), head = J("head"), runner = J("runner"), eye = [J("eyeL"), J("eyeR")], rings = [J("ringL"), J("ringR")], lidU = [J("lidUL"), J("lidUR")], lidD = [J("lidDL"), J("lidDR")], lips = J("lips"), gullet = J("gullet"), broken = J("broken"), land = J("land"), glass = J("glass"), strut = Array.from({ length: N }, (_, i) => J(`b${i}`)), stick = Array.from({ length: H.stick }, (_, i) => J(`s${i}`));
  const tongue = Array.from({ length: T }, (_, i) => ({ bone: J(`t${i}`), goal: new Vector3(), at: new Vector3(), v: new Vector3(), out: false, s: 0 })), SEG = H.long / (T - 1);

  /** A place on the stick, `y` metres above the hook. The stick bends like a fishing rod. */
  const onStick = (o: Vector3, y: number, x = 0, z = 0) => { const u = Math.max(0, y - 1.6) / (H.crownAt - 1.6); return o.set(x + bends[0].x * u * u, y - 0.12 * (bends[0].x ** 2 + bends[1].x ** 2) * u, z + bends[1].x * u * u).applyQuaternion(qS).add(base); };
  const tiltOf = (o: Quaternion, y: number) => { const u = Math.max(0, y - 1.6) / (H.crownAt - 1.6), k = (2 * u) / (H.crownAt - 1.6); return o.setFromEuler(e.set(bends[1].x * k, 0, -bends[0].x * k, "XYZ")).premultiply(qS); };
  const fold = (o: number, end_: 0 | 1) => { const x = clamp(o, -0.1, 2.15); return x < 1 ? FOLD[0][end_] + (FOLD[1][end_] - FOLD[0][end_]) * x : FOLD[1][end_] + (FOLD[2][end_] - FOLD[1][end_]) * (x - 1); };
  const along = (i: number, u: number, o: { r: number; y: number }) => { const l = line[i], f = clamp(u) * STEPS, n = Math.min(STEPS - 1, Math.floor(f)), k = f - n; o.r = l[n * 2] + (l[n * 2 + 2] - l[n * 2]) * k; o.y = l[n * 2 + 1] + (l[n * 2 + 3] - l[n * 2 + 1]) * k; };
  /** The head sits just under the edge of the cloth, wherever that is, like under a hat. */
  const headUnder = (o: number) => H.headAt + (o < 1 ? -0.22 + 1.42 * Math.max(0, o) ** 0.75 : 1.20 - 0.35 * clamp(o - 1));
  const A = { r: 0, y: 0 }, B = { r: 0, y: 0 };

  /** The path of the tongue. s: metres from the lips. `far`: metres that are out. */
  const coil = { from: 1e9, R: 0, at: new Vector3(), t: new Vector3(), n: new Vector3() };
  const bow = (o: Vector3, u: number) => { const u2 = u * u, u3 = u2 * u, k1 = u3 - 2 * u2 + u, k3 = u3 - u2, k0 = 2 * u3 - 3 * u2 + 1, k2 = 3 * u2 - 2 * u3; return o.set(mouthAt.x * k0 + t0.x * k1 + end.x * k2 + t1.x * k3, mouthAt.y * k0 + t0.y * k1 + end.y * k2 + t1.y * k3 - now.sag * 4 * u * (1 - u), mouthAt.z * k0 + t0.z * k1 + end.z * k2 + t1.z * k3); };
  const spiral = (o: Vector3, s: number) => { const x = s - coil.from, g = THICK, root_ = Math.sqrt(Math.max(0.03, coil.R * coil.R - (g * x) / Math.PI)), an = ((coil.R - root_) * Math.PI * 2) / g, c = Math.cos(an), n = Math.sin(an); return o.copy(coil.at).addScaledVector(coil.n, coil.R - root_ * c).addScaledVector(coil.t, root_ * n); };

  const pose = (s: BossState, dt: number, rocket?: V3): void => {
    const f = s.v ?? {}, time = s.t, quick = first ? 9 : dt, P = s.pos; clock += dt;
    if (!first && time > 1e6) { drops.update(dt); bits.update(dt); return; } // one strange frame between two phases
    if (s.act !== act || time < last - 0.05) { POSE.copy(from, now); if (s.act === "idle") cue.show++; act = s.act; splashed = 0; } last = time; if (clock > blinkAt + 0.4) blinkAt = clock + 1.8 + 2.4 * hash(++blinks);
    const locked = (f.locked ?? 0) > 0, gx = spot[0].to(f.tx ?? (rocket ? rocket[0] - P[0] : 0), locked ? 0.01 : 0.06, quick), gy = spot[1].to(f.ty ?? (rocket ? rocket[1] - P[1] : 3), locked ? 0.01 : 0.06, quick), gz = f.tz ?? -P[2];
    cue.t = time; cue.len = Math.max(0.05, s.len || 1); cue.clock = clock; cue.stage = s.stage ?? 0; cue.side = clamp(gx / 3, -1, 1); cue.react = f.react ?? 0; cue.wrong = clamp(f.wrong ?? 0); cue.free = clamp(free.to(cue.wrong > 0 && cue.react ? 0 : 1, 0.06, quick));
    poseAct(goal, act, cue); POSE.blend(now, from, goal, first ? 1 : smooth(time / intoTime(act))); const p = now, still = calm ? 0.25 : 1, k3 = quick > 1 ? 0 : dt, sh = p.shake * 0.05 * still, wide = 1 / Math.sqrt(p.tall);
    place.position.set(P[0], P[1], P[2]); place.scale.set(SIZE * wide, SIZE * p.tall, SIZE * wide); target.set(gx / place.scale.x, gy / place.scale.y, gz / place.scale.z);

    // The stick: it leans around its hook, and the crown lags behind.
    base.set(p.x + sh * Math.sin(clock * 71), p.y, p.z + sh * Math.sin(clock * 57)); const px = leans[0].to(p.pitch, 0.03, quick), rz = leans[1].to(p.roll, 0.03, quick); qS.setFromEuler(e.set(px, p.yaw, -rz, "ZXY"));
    bends[0].to(p.bendX - 0.10 * leans[1].v, 220, 11, k3); bends[1].to(p.bendZ - 0.10 * leans[0].v, 220, 11, k3); for (const x of bends) x.x = clamp(x.x, -1.4, 1.4);
    hook.position.copy(base); hook.quaternion.copy(qS); for (let i = 0; i < stick.length; i++) { const y = STICK + ((H.crownAt - STICK) * i) / (stick.length - 1); onStick(stick[i].position, y); tiltOf(stick[i].quaternion, y); stick[i].scale.set(1, H.crownAt - STICK, 1); }

    // The cloth: every rib is one bow from the crown, and between two ribs the cloth is a little shorter and pulled in.
    if (p.spin > 0.03) spin += p.spin * Math.PI * 2 * dt * still; else spin += (Math.round(spin / (Math.PI * 2)) * Math.PI * 2 - spin) * (1 - Math.exp(-6 * dt)); onStick(c0, H.crownAt); tiltOf(qB, H.crownAt); crown.position.copy(c0); crown.quaternion.copy(qB).multiply(q.setFromAxisAngle(Y, spin));
    let grip = 0, open_ = 0;
    for (let i = 0; i < N; i++) {
      const wind = p.flutter * 0.045 * still * Math.sin(clock * 7.3 + i * 2.4), o = cloth[i].to(p.open + wind - (i === POPPED ? 0.10 * p.pop * Math.min(1, p.open * 2) : 0), 260 - 14 * i, 17, k3); if (first) cloth[i].set(p.open); open_ += cloth[i].x / N;
      const l = line[i], A0 = fold(cloth[i].x, 0) * RAD, A1 = fold(cloth[i].x, 1) * RAD, h = (H.rib * p.grow) / STEPS; let r = 0.12 * clamp(1 - o), y = 0;
      for (let n = 0; n <= STEPS; n++) { l[n * 2] = Math.max(0.05, r); l[n * 2 + 1] = y; const u = (n + 0.5) / STEPS, own = i === BENT ? 0.62 * smooth((u - 0.60) / 0.12) * (0.35 + 0.65 * clamp(cloth[i].x * 1.4)) : i === POPPED ? 0.42 * p.pop * smooth((u - 0.62) / 0.1) * -1 : 0, an = A0 + (A1 - A0) * u ** 1.2 + own + p.flutter * still * 0.05 * u * Math.sin(clock * 11 + i * 1.7 - u * 4); r += Math.sin(an) * h; y -= Math.cos(an) * h; }
      along(i, HOLDS, A); grip += Math.max(-2.7, A.y - Math.sqrt(Math.max(0.05, STRUT * STRUT - (A.r - 0.42) ** 2))) / N;
    }
    const shut = clamp(1 - open_), pleat = 0.945 - 0.16 * shut * shut, puff = 0.10 * clamp(open_ * 1.5) * (open_ > 1 ? 1 - 1.6 * (open_ - 1) : 1);
    for (let i = 0; i < C; i++) {
      const n = i >> 1, odd = i & 1, n1 = (n + 1) % N;
      for (let k = 0; k <= K; k++) { // The last round only finds the place a little before the hem.
        const vv = k < K ? H.rings[k] : H.rings[K - 1] - 0.06, u = odd ? vv * (1 - H.edge) : vv; along(n, u, A); if (odd) { along(n1, u, B); A.r = (A.r + B.r) * 0.5 * pleat; A.y = (A.y + B.y) * 0.5 + puff * Math.sin(Math.PI * Math.min(1, vv)) ** 0.8; }
        const an = (i / C) * Math.PI * 2 + spin + p.twist * vv * (0.4 + 0.6 * shut) + (odd ? 0.16 * shut : 0); (k < K ? cols[i][k].at : v).set(Math.sin(an) * A.r, A.y, Math.cos(an) * A.r);
      }
      for (let k = 0; k < K; k++) { const low = cols[i][k].at, before = k ? cols[i][k - 1].at : w.set(0, 0, 0), after = k < K - 1 ? cols[i][k + 1].at : null; if (after) cols[i][k].up.copy(before).sub(after).normalize(); else cols[i][k].up.copy(v).sub(low).normalize(); }
    }
    for (let i = 0; i < C; i++) for (let k = 0; k < K; k++) {
      const o = cols[i][k], l = cols[(i + C - 1) % C][k].at, r = cols[(i + 1) % C][k].at, wideNow = (l.distanceTo(o.at) + r.distanceTo(o.at)) / 2; X.copy(r).sub(l); Yv.copy(o.up); X.addScaledVector(Yv, -X.dot(Yv)); if (X.lengthSq() < 1e-6) X.set(1, 0, 0); X.normalize(); Z.crossVectors(X, Yv); m.makeBasis(X, Yv, Z);
      o.bone.quaternion.setFromRotationMatrix(m).premultiply(qB); o.bone.position.copy(o.at).applyQuaternion(qB).add(c0); o.bone.scale.set(clamp(wideNow / restWide[k], 0.18, 1.5), p.grow, 1 + 0.6 * shut);
    }
    // The runner slides on the stick, and the struts hold the ribs. The popped rib has lost its strut.
    const ry = Math.max(H.crownAt + grip, headUnder(open_) + p.headY + 1.36); runner.scale.set(1 - 0.35 * shut, 1, 1 - 0.35 * shut); onStick(runner.position, ry); tiltOf(runner.quaternion, ry).multiply(q.setFromAxisAngle(Y, spin));
    for (let i = 0; i < N; i++) { const an = (i / N) * Math.PI * 2 + spin + p.twist * HOLDS * (0.4 + 0.6 * shut); along(i, HOLDS, A); const rr = Math.max(0.05, A.r - 0.13 - 0.08 * shut); a.set(Math.sin(an) * rr, A.y - 0.12, Math.cos(an) * rr).applyQuaternion(qB).add(c0); b.set(Math.sin(an) * 0.36, 0, Math.cos(an) * 0.36).applyQuaternion(qB).add(runner.position); a.sub(b); const l = a.length(); strut[i].position.copy(b); strut[i].quaternion.setFromUnitVectors(Y, a.divideScalar(l)); strut[i].scale.set(1, l, 1); }
    { const an = (POPPED / N) * Math.PI * 2 + spin; along(POPPED, 0.5, A); a.set(Math.sin(an), 0, Math.cos(an)); broken.position.copy(a).multiplyScalar(A.r).setY(A.y + 0.05).applyQuaternion(qB).add(c0); broken.quaternion.setFromUnitVectors(Y, w.copy(a).multiplyScalar(0.8).setY(0.75 + 0.12 * Math.sin(clock * 9) * p.flutter).normalize()).premultiply(qB); broken.scale.setScalar(Math.max(0.0001, p.pop)); }

    // Head and face.
    const hy = headUnder(open_) + p.headY, E = H.eye, M = H.mouth; onStick(headAt, hy); tiltOf(qH, hy).multiply(q.setFromEuler(e.set(p.hpitch, p.hyaw, p.hroll, "YXZ"))); head.position.copy(headAt); head.quaternion.copy(qH);
    if (rocket) v.set((rocket[0] - P[0]) / SIZE, (rocket[1] - P[1]) / SIZE, (rocket[2] - P[2]) / SIZE).sub(headAt).applyQuaternion(q.copy(qH).invert()); else v.set(0, 0, 10);
    const lx = eyes[0].to(clamp(Math.atan2(v.x, Math.max(0.5, v.z)) * p.gaze + p.lookX * 0.6, -0.55, 0.55), 0.03, quick), ly = eyes[1].to(clamp(Math.atan2(v.y, Math.max(0.5, Math.hypot(v.x, v.z))) * p.gaze + p.lookY * 0.5, -0.5, 0.5), 0.03, quick), bt = clock - blinkAt, blink = bt < 0 ? 0 : bt < 0.05 ? bt / 0.05 : Math.max(0, 1 - (bt - 0.05) / 0.12), lid = clamp(Math.max(p.lid, blink)), low = clamp(Math.max(p.low, blink * 0.6));
    for (let i = 0; i < 2; i++) {
      const sgn = i ? 1 : -1, size = p.eye * (i ? 1 : 1.04); a.set(E[0] * sgn * (1 + 0.5 * (size - 1)), E[1], E[2]).applyQuaternion(qH).add(headAt); for (const o of [eye[i], rings[i], lidU[i], lidD[i]]) { o.position.copy(a); o.scale.setScalar(size); o.quaternion.copy(qH); } rings[i].position.add(v.set(0, 0, 0.06).applyQuaternion(qH));
      eye[i].quaternion.multiply(q.setFromEuler(e.set(-ly, lx, 0, "YXZ"))); const tl = p.tilt * 0.45 * sgn * (1 - 0.5 * lid); lidU[i].quaternion.multiply(q.setFromEuler(e.set(-0.80 + 1.45 * lid - 0.2 * ly * (1 - lid), 0, -tl, "ZXY"))); lidD[i].quaternion.multiply(q.setFromEuler(e.set(0.62 - 0.85 * low, 0, 0, "ZXY")));
    }
    mouthAt.set(M[0], M[1], M[2]); lips.position.copy(mouthAt).applyQuaternion(qH).add(headAt); lips.quaternion.copy(qH); lips.scale.set(p.mw, 0.42 + 0.78 * p.mh, 1); gullet.position.set(M[0], M[1], M[2] - 0.09).applyQuaternion(qH).add(headAt); gullet.quaternion.copy(qH); gullet.scale.set(p.mw * 0.96, Math.max(0.05, 0.10 + 1.1 * p.mh), 1);

    layTongue(p, dt);
    const heldLand = (f.what ?? 1) < 1.5, tipBone = tongue[T - 2]; land.position.copy(tongue[T - 1].at).addScaledVector(v.set(0, 0, -0.35).applyQuaternion(tipBone.bone.quaternion), 1); land.quaternion.setFromEuler(e.set(0.2, 0.4, 0.2 * Math.sin(clock * 3) * (1 - p.taut), "XYZ")); land.scale.setScalar(heldLand ? Math.max(0.0001, p.held * 1.35) : 0.0001); glass.position.copy(land.position); glass.quaternion.copy(land.quaternion); glass.scale.setScalar(heldLand ? 0.0001 : Math.max(0.0001, p.held * 1.25));

    // Children on the hook: the arms go up to the wood, the bodies swing late.
    swing.to(-0.5 * leans[1].x - 0.12 * leans[1].v, 40, 3, k3);
    for (let i = 0; i < 3; i++) { const at = SEATS[i]; v.set(at[0], at[1], at[2]).applyQuaternion(qS).add(base).multiply(place.scale).add(place.position); q.setFromEuler(e.set(0.05 * Math.sin(clock * 2 + i), 0, swing.x + 0.10 * Math.sin(clock * 2.6 + i * 1.9), "XYZ")); const size = Math.max(0.0001, KID * p.kids); v.addScaledVector(w.set(0, 1, 0).applyQuaternion(q), -0.74 * size); seats[i].compose(v, q, w.setScalar(size)); }

    umbrellaLook.uState.value.set(p.hole, clamp(p.blush), clamp(p.red), 1);
    onStick(belly, H.crownAt - 1.4).multiply(place.scale).add(place.position); tip.copy(tongue[T - 1].at).multiply(place.scale).add(place.position);
    fx.spot.set(P[0] + gx, P[1] + gy, P[2] + gz, 1 + 0.10 * (1 - p.near)); fx.on.set(showMark ? p.mark : 0, p.near, p.slap, clamp(p.foam)); fx.foot.set(P[0] + base.x * SIZE + Math.sin(rz) * 0.3 + 0.7 * SIZE, P[1] - 0.05, P[2] + base.z * SIZE, SIZE); fx.mesh.visible = fx.on.x + fx.on.z + fx.on.w > 0.004;
    loosen(s, dt); first = false; drops.update(dt); bits.update(dt);
  };

  /** Soft and heavy: every joint runs to its place on the path like on a rubber band, the middle ones latest. */
  const layTongue = (p: typeof now, dt: number) => {
        mouthAt.set(H.mouth[0], H.mouth[1] - 0.05, H.mouth[2] - 0.12).applyQuaternion(qH).add(headAt); fwd.set(0, 0, 1).applyQuaternion(qH); headUp.set(0, 1, 0).applyQuaternion(qH); side.set(1, 0, 0).applyQuaternion(qH);
let far = Math.max(0.0001, p.reach > 0 ? Math.min(p.out, 1.2) : p.out); const reach = p.reach;
    // Where it hangs: over the lip and down, or straight out like a paper horn (`round`), or around the lips.
    const horn = p.lips > 0.01 ? 0 : p.round; end.copy(mouthAt).addScaledVector(fwd, 0.45 + horn * far * 0.8).addScaledVector(side, p.wag * far * 0.5); end.y -= (1 - horn) * Math.max(0, far - 0.4) - horn * 0.12 * far; t0.copy(fwd).multiplyScalar(0.8 + horn * far * 0.7); t1.set(0, -1 + 1.2 * horn, 0).multiplyScalar(0.3 * far).addScaledVector(fwd, 0.25 + horn * far * 0.6);
    if (p.lips > 0) { const an = p.round * Math.PI * 2 - Math.PI * 0.5; w.copy(mouthAt).addScaledVector(fwd, 0.30).addScaledVector(side, 0.66 * Math.sin(an) * p.mw).addScaledVector(headUp, 0.10 + 0.46 * Math.cos(an)); end.lerp(w, p.lips); t1.lerp(v.copy(headUp).multiplyScalar(Math.cos(an) * 0.6).addScaledVector(side, Math.sin(an) * 0.6), p.lips); }
    // In the wind it flies to the side like a scarf.
    if (p.stream > 0) { const lee = leans[1].x > 0 ? -1 : 1, blow = clamp(Math.abs(leans[1].x) * 5); w.copy(mouthAt); w.x += lee * far * 0.92 * blow; w.y -= far * (0.12 + 0.75 * (1 - blow)) + 0.2 * Math.sin(clock * 6); w.z += 0.6; end.lerp(w, p.stream); t1.lerp(v.set(lee * far * 0.8 * blow, -0.3 * far * (1 - blow) - 0.8 * Math.sin(clock * 7), 0), p.stream); }
    if (reach > 0) { w.copy(target).sub(mouthAt); const l = w.length(); end.lerp(v.copy(target).addScaledVector(w, (0.75 * (1 - p.taut * 0.3)) / Math.max(l, 0.1)), reach); const front = 1 - smooth(Math.abs(w.x) / 5.5), arch = p.arch * (1 + 1.6 * front) + front * (1 - p.sag) * (1 - p.taut) * (1 - p.coil) * (p.held > 0 ? 0.4 : 1.5); end.y += arch * reach * (1 - reach) * 1.2; v.copy(w).multiplyScalar(0.75); v.y += arch * 2.2 + 0.05 * l; t0.lerp(v, reach); v.copy(w).multiplyScalar(0.7); v.y -= arch * 3.2; t1.lerp(v, reach); far = far + (Math.max(0.8, mouthAt.distanceTo(end) * (1 + 0.06 * arch)) - far) * smooth(reach * 3); }
    // The roll at its end.
    const straight = far * (1 - p.coil), total = Math.max(far, reach > 0 ? Math.min(far, H.long) : far), rolled = p.coil > 0.005 ? Math.max(0.02, Math.min(total, H.long) * p.coil) : 0; coil.from = rolled ? straight : 1e9; coil.R = Math.sqrt(0.075 + (THICK * rolled) / Math.PI);
    if (rolled) { const u = clamp(straight / far); bow(coil.at, u); bow(v, Math.min(1, u + 0.02)).sub(bow(w, Math.max(0, u - 0.02))).normalize(); coil.t.copy(v); coil.n.copy(Y).addScaledVector(v, -v.y); if (coil.n.lengthSq() < 0.05) coil.n.copy(fwd); coil.n.normalize(); }
    const length = rolled ? straight + rolled : far, L = Math.max(H.long, length), stiff = p.coil > 0.01 ? 2600 : 520, h = Math.min(dt, 0.05), n = Math.max(1, Math.ceil(h * 120));
    for (let i = 0; i < T; i++) {
      const o = tongue[i], s = length - L * (1 - i / (T - 1)); o.s = s; if (s < 0) { o.goal.copy(mouthAt).addScaledVector(fwd, Math.max(-0.30, s * 0.3)); o.at.copy(o.goal); o.v.set(0, 0, 0); o.out = false; continue; }
      if (s > coil.from) spiral(o.goal, s); else { bow(o.goal, clamp(s / far)); const u = s / far; if (p.wave > 0) o.goal.y += p.wave * 0.55 * Math.sin(u * 13 - clock * 26) * Math.sin(Math.PI * Math.min(1, u * 1.02)); if (p.taut > 0) o.goal.y += p.taut * 0.05 * Math.sin(clock * 90 + i) * Math.sin(Math.PI * u); }
      if (!o.out || first || dt <= 0) { o.at.copy(o.goal); o.v.set(0, 0, 0); o.out = true; continue; }
      // Close to the lips and at the tip it obeys at once. In between it drags behind and swings.
      const u = s / length, hold_ = clamp(Math.max(1 - u * 5, reach > 0.02 ? (u - 0.85) * 6 : 0)), kk = stiff * (1 - 0.62 * Math.sin(Math.PI * u)); for (let j = 0; j < n; j++) { const d = h / n; v.copy(o.goal).sub(o.at).multiplyScalar(kk).addScaledVector(o.v, -2 * Math.sqrt(kk) * 0.42); o.v.addScaledVector(v, d); o.at.addScaledVector(o.v, d); } o.at.lerp(o.goal, hold_);
    }
    upT.copy(headUp);
    for (let i = 0; i < T; i++) {
      const o = tongue[i], lo = tongue[Math.max(0, i - 1)].at, hi = tongue[Math.min(T - 1, i + 1)].at, count = i === 0 || i === T - 1 ? 1 : 2; Yv.copy(hi).sub(lo); let l = Yv.length() / count; if (l < 1e-4) { Yv.copy(fwd); l = 0.02; } else Yv.divideScalar(l * count);
      upT.addScaledVector(Yv, -upT.dot(Yv)); if (upT.lengthSq() < 1e-4) upT.copy(fwd).multiplyScalar(-Math.sign(Yv.y) || 1).addScaledVector(Yv, -upT.dot(Yv)); upT.normalize();
      // On its way to the place it turns its wide side to the viewer, or it would be a thin line.
      if (reach > 0.02 && p.coil < 0.99) { const near = smooth(clamp(o.s / 1.6)) * smooth(reach * 4) * (o.s > coil.from ? 0 : 1) * smooth(Math.abs(target.x - mouthAt.x) / 4); v.set(0, 0.5, 0.87).addScaledVector(Yv, -(0.5 * Yv.y + 0.87 * Yv.z)); if (v.lengthSq() > 0.02) upT.lerp(v.normalize(), near).addScaledVector(Yv, -upT.dot(Yv)).normalize(); } X.crossVectors(Yv, upT); m.makeBasis(X, Yv, upT); const k = l / SEG, inside = o.s < 0 ? 0.5 : 1, thin = FAT * (1 - 0.48 * p.lips) * clamp(1 / Math.sqrt(Math.max(k, 0.3)), 0.72, 1.12) * inside * smooth(p.out * 3); o.bone.position.copy(o.at); o.bone.quaternion.setFromRotationMatrix(m); o.bone.scale.set(Math.max(0.001, thin), clamp(k, 0.02, 3), Math.max(0.001, thin * (o.s < 0 ? 0.6 : 1)));
    }
  };

  /** Drops from the hem, and water around the hook. */
  const loosen = (s: BossState, dt: number) => {
    if (dt <= 0) return; const p = now, less = calm ? 0.4 : 1, P = s.pos; wet += dt * less * (40 * p.drops + 60 * p.throw_);
    while (wet > 1) {
      wet--; const r = hash(clock * 31 + wet), r2 = hash(clock * 47 + wet * 3), i = Math.floor(r * C) % C, o = cols[i][K - 1]; a.copy(o.bone.position).multiply(place.scale).add(place.position); v.copy(o.at).setY(0).normalize(); w.set(v.z, 0, -v.x).multiplyScalar(5 * Math.max(0.3, p.spin)).addScaledVector(v, 2.5 + 2 * r2).applyQuaternion(qB);
      if (p.throw_ > 0.3 && r2 > 0.35) { const u = hash(clock * 13 + wet * 7); a.copy(c0).lerp(o.bone.position, 0.3 + 0.7 * u).multiply(place.scale).add(place.position); w.multiplyScalar(0.8); w.z += 9 + 5 * u; w.y += 2.5; }
      drops.drop(a.x, a.y, a.z, w.x, w.y + 1.5 * r2, w.z, 0.06 + 0.07 * r2, 1.0);
    }
    // It splashes where it lands.
    if (high > 0.35 && p.y < 0.25 && p.foam > 0.5 && splashed < 3) { splashed++; high = 0; for (let i = 0; i < 16; i++) { const an = i * 0.393; drops.drop(P[0] + (base.x + 0.7) * SIZE + Math.cos(an) * 0.6, P[1] + 0.1, P[2] + base.z + Math.sin(an) * 0.6, Math.cos(an) * 3, 3.5 + 2.5 * hash(i + clock), Math.sin(an) * 3, 0.09 + 0.07 * hash(i + 3), 0.9); } bits.puff(P[0] + 0.7, P[1] + 0.2, P[2] + 1, 0, 1, 0.5, 1.6, 0.6, 1); } high = Math.max(high * (1 - dt * 2), p.y);
  };
  return { root, pose, belly, tip, seats, setMark(on) { showMark = on; }, setCalm(on) { calm = on; }, dispose() { parts.dispose(); drops.dispose(); bits.dispose(); fx.dispose(); root.removeFromParent(); } };
}
