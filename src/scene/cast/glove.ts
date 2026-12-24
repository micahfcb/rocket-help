/**
 * Boss 11, the last one: a huge knitted glove. It shows a fist, a flat hand or scissors, and then it does it. After each one its palm is open.
 *
 *   await loadGlove(tier);               while the place loads
 *   const glove = createGlove();         scene.add(glove.root) once, and leave root where it is: pose() moves the body itself
 *   glove.pose(state.boss, dt, rocket)   every frame. `boss.pos` is the ground under its cuff
 *   glove.eye                            the target while the palm is open, in the world
 *   glove.meet                           where the rocket has to be for the high five, in the world
 *   glove.ring()                         0 to 1 while the light runs up the tree: the lamps of the tree can follow it
 *
 * Every field in `boss.v` may be missing. glove-pose.ts says what each act looks like, this file puts it on the bones.
 */
import { Euler, Group, Matrix4, Quaternion, Vector3, type Bone } from "three";
import type { BossState, Tier, V3 } from "../../contract.ts";
import { bossFiles, bossMaterial, bossMesh, clamp, hash, Lag, smooth, type BossActor } from "./boss-kit.ts";
import { createBits } from "./egg-bits.ts";
import { createFuzz, createGloveBits, GLOVE_GLSL, gloveLook } from "./glove-bits.ts";
import { intoTime, MARK, NEAR, POSE, poseAct, type Cue } from "./glove-pose.ts";

const store = bossFiles("glove");
export const loadGlove = (tier: Tier, from?: string): Promise<void> => store.load(tier, from);
export const freeGlove = store.free;
export type GloveActor = BossActor & { eye: Vector3; high: Vector3; /** The place where the hands meet. It is fixed from the first frame of `out`, and at `FIVE.slap` the palm is exactly there. */ meet: Vector3; /** The tree, for the ring of light: the middle of its foot, its height, and how wide it is below. */ tree: { x: number; y: number; z: number; high: number; wide: number }; /** Where the ring is: 0 nowhere, up to 1 at the top. */ ring(): number };
type Shape = { top: number; finger: number; lowY: number; upY: number; eye: V3; er: number; place: V3[]; size: [number, number][]; joint: V3; thumb: V3; tjoint: V3; brow: V3; button: V3; anchor: V3; thread: number; links: number };
export const SIZE = 1.15;
const X = new Vector3(1, 0, 0), Z = new Vector3(0, 0, 1), /** The palm bends between these heights. */ LOW = 2.1, HIGH = 4.4;

export function createGlove(): GloveActor {
  const files = store.now(); if (!files) throw new Error("Call loadGlove(tier) before createGlove()");
  const H = files.head as unknown as Shape, parts = bossMesh("glove", files, bossMaterial("glove", files, gloveLook, GLOVE_GLSL)), J = parts.joint, bits = createBits("#f4f2ff", "#eef0ff"), fx = createGloveBits(), root = new Group(), place = new Group(), fuzz = files.tier === "low" ? null : createFuzz(files.geometry, parts.mesh); root.name = "glove boss"; place.add(parts.mesh); if (fuzz) place.add(fuzz.mesh); root.add(place, bits.group, fx.mesh);
  const now = POSE.fresh(), from = POSE.fresh(), goal = POSE.fresh(), cue: Cue = { t: 0, len: 1, clock: 0, stage: 0, show: -1, side: 1, soft: 1, sign: 1, a: 1, b: 2, real: 0, react: 0, wrong: 0, free: 1 };
  let act = "", last = 0, clock = 0, calm = false, first = true, blinkAt = 1.5, blinks = 0, puff = 0, facing = 1;
  const free = new Lag(), soft = new Lag(), spot = [new Lag(), new Lag()], eyes = [new Lag(), new Lag()], turn = new Lag(), aim = new Lag(), eyeAt = new Vector3(), high = new Vector3(), meet = new Vector3(), tree = { x: 0, y: -4.9, z: -30, high: 32, wide: 30 }; let ringAt = 0, aimed = 0;

  // Scratch. Nothing is made while the game runs.
  const e = new Euler(), q = new Quaternion(), q2 = new Quaternion(), qLow = new Quaternion(), qUp = new Quaternion(), qMid = new Quaternion(), qYaw = new Quaternion(), v = new Vector3(), w = new Vector3(), low = new Vector3(), up = new Vector3(), m = new Matrix4();
  const body = J("body"), lowB = J("low"), upB = J("up"), eye = J("eye"), lidU = J("lidU"), lidD = J("lidD"), brow = J("brow"), button = J("button"), finger = H.place.map((_, i) => [0, 1, 2].map((k) => J(`f${i}_${k}`))), thumb = [0, 1, 2].map((k) => J(`t_${k}`)), string: Bone[] = Array.from({ length: H.links }, (_, i) => J(`s${i}`)), LINK = H.thread / (H.links - 1);
  const thread = string.map(() => new Vector3()), before = string.map(() => new Vector3()), local = string.map(() => new Vector3());
  /** A point of the hand, which bends like a cushion. The turn there goes to qMid. */
  const onHand = (o: Vector3, x: number, y: number, z: number) => { const t = smooth((y - LOW) / (HIGH - LOW)); w.set(x, y - H.upY, z).applyQuaternion(qUp).add(up); o.set(x, y - H.lowY, z).applyQuaternion(qLow).add(low).lerp(w, t); qMid.copy(qLow).slerp(qUp, t); return o; };
  /** Three joints that fold one after the other. */
  const fold = (b: Bone[], start: Vector3, turn_: Quaternion, long: number, joint: V3, c: number, thick: number) => {
    q2.copy(turn_); v.copy(start); for (let k = 0; k < 3; k++) { q2.multiply(q.setFromAxisAngle(X, c * [1.40, 1.62, 1.15][k] * (c < 0 ? 0.6 : 1))); b[k].position.copy(v); b[k].quaternion.copy(q2); b[k].scale.set(thick, 1, thick); if (k < 2) v.add(w.set(0, (joint[k + 1] - joint[k]) * long, 0).applyQuaternion(q2)); }
  };

  const pose = (s: BossState, dt: number, rocket?: V3): void => {
    const n = s.v ?? {}, time = s.t, quick = first ? 9 : dt, P = s.pos; clock += dt;
    if (!first && time > 1e6) { bits.update(dt); return; } // one strange frame between two phases
    if (s.act !== act || time < last - 0.05) { POSE.copy(from, now); if (s.act === "idle") cue.show++; act = s.act; aimed = clamp(n.ax ?? (rocket ? rocket[0] - P[0] : 0), -5, 5); } last = time; if (clock > blinkAt + 0.4) blinkAt = clock + 1.8 + 2.4 * hash(++blinks);
    const gx = spot[0].to(n.tx ?? (rocket ? rocket[0] - P[0] : 0), 0.05, quick), gy = spot[1].to(n.ty ?? (rocket ? rocket[1] - P[1] : 4), 0.05, quick), still = calm ? 0.3 : 1, kind = MARK[Math.round(n.sign ?? 1) as 1 | 2 | 3] ?? MARK[1], hitX = aim.to(clamp(n.ax ?? gx, -kind.most, kind.most), act === "hit" ? 0.001 : 0.05, quick), last_ = act === "five" || act === "out";
    if (act !== "hit" && !last_ && (first ? gx !== 0 : Math.abs(gx) > 1.0)) facing = Math.sign(gx);
    cue.t = time; cue.len = Math.max(0.05, s.len || 1); cue.clock = clock; cue.stage = s.stage ?? 0; cue.side = n.side ? Math.sign(n.side) : facing; cue.soft = soft.to(cue.side, 0.25, quick); cue.sign = Math.round(n.sign ?? 1); cue.a = Math.round(n.a ?? 1); cue.b = Math.round(n.b ?? 2); cue.real = n.real ?? 0; cue.react = Math.round(n.react ?? 0); cue.wrong = clamp(n.wrong ?? 0); cue.free = clamp(free.to(cue.wrong > 0 && cue.react ? 0 : 1, 0.06, quick));
    poseAct(goal, act, cue); POSE.blend(now, from, goal, first ? 1 : smooth(time / intoTime(act))); const p = now; p.c1 = Math.max(p.c1, Math.min(p.c0, p.c2) - 0.08); const sh = p.shake * 0.04 * still;

    const to = clamp(Math.atan2(gx, -P[2]), -0.6, 0.6) * 0.8, yaw = turn.to(to * p.face, 0.10, quick) + p.yaw * cue.side; const gone = p.x + p.go * (last_ ? aimed - 2.9 * cue.side : hitX), flip = p.flip * Math.PI, half = (H.place[1][1] + H.finger * H.size[1][1]) * SIZE * 0.5;
    qYaw.setFromEuler(e.set(0, yaw + p.spin, 0)); if (flip) qYaw.multiply(q.setFromAxisAngle(Z, flip)); place.position.set(0, -half, 0).applyQuaternion(qYaw); place.position.x += P[0] + gone; place.position.y += P[1] + p.y + half; place.position.z += P[2] + p.z; place.quaternion.copy(qYaw); place.scale.setScalar(SIZE); place.updateMatrix();

    // The cuff is soft and stands on the snow. The hand leans out of it.
    const flat = 1 - 0.22 * clamp(p.squash, -0.6, 1), fat = 1 / Math.sqrt(flat); body.scale.set(fat, flat, fat); body.position.set(0, 0, 0); body.quaternion.setFromEuler(e.set(p.bendZ * 0.62, 0, -p.bendX * 0.62));
    qLow.setFromEuler(e.set(p.bendZ, 0, -p.bendX + 0.02 * Math.sin(clock * 63) * p.shake * still)); qUp.copy(qLow).multiply(q.setFromEuler(e.set(p.curlZ, 0, -p.curlX))); low.set(0, H.lowY * flat, 0).applyQuaternion(body.quaternion); low.x += sh * Math.sin(clock * 71); low.y += sh * Math.sin(clock * 57);
    up.set(0, (H.upY - H.lowY) * p.tall * (0.5 + 0.5 * flat), 0).applyQuaternion(qLow).add(low); lowB.position.copy(low); lowB.quaternion.copy(qLow); upB.position.copy(up); upB.quaternion.copy(qUp); lowB.scale.set(1 / Math.sqrt(p.tall), p.tall, 1 / Math.sqrt(p.tall)); upB.scale.copy(lowB.scale);

    // The slap: here the palm must be exactly where the rocket comes.
    if (last_) { meet.set(P[0] + aimed, P[1] + 7.2, P[2] + 6.1); onHand(high, 0, 5.3, 0.95).applyMatrix4(place.matrix); place.position.addScaledVector(v.copy(meet).sub(high), clamp(p.go)); place.updateMatrix(); }

    // Fingers and thumb.
    for (let i = 0; i < 4; i++) { const c = i === 0 ? p.c0 : i === 1 ? p.c1 : i === 2 ? p.c2 : p.c3, a = i === 0 ? p.s0 : i === 1 ? p.s1 : i === 2 ? p.s2 : p.s3, o = H.place[i]; onHand(keep, o[0], o[1], o[2]); q2.copy(qMid).multiply(q.setFromAxisAngle(Z, -a)); fold(finger[i], keep, keepQ.copy(q2), H.size[i][1], H.joint, c, 1); }
    onHand(keep, H.thumb[0] + 0.34 * smooth(1 - Math.abs(p.ts - 0.1) / 0.6) * (1 - p.tf), H.thumb[1] - 0.80 * clamp(-p.ts) * p.tf, H.thumb[2] + 0.55 * p.tf); /* Beside the flat hand it slips in, and before the fist it lies low, so the eye is free. */ qMid.multiply(q.setFromEuler(e.set(0.95 * p.tf, 0, p.ts, "ZXY"))); fold(thumb, keep, keepQ.copy(qMid), 1, H.tjoint, p.tc * 0.8, 1);

    // Eye, lids, brow.
    const bt = clock - blinkAt, blink = bt < 0 ? 0 : bt < 0.05 ? bt / 0.05 : Math.max(0, 1 - (bt - 0.05) / 0.12), shut = clamp(Math.max(p.lid, blink)), lo = clamp(Math.max(p.low, blink * 0.6)), E = H.eye; onHand(eye.position, E[0], E[1] + p.eyeY, E[2] + p.eyeZ); for (const o of [lidU, lidD]) o.position.copy(eye.position); for (const o of [eye, lidU, lidD]) { o.quaternion.copy(qMid); o.scale.setScalar(p.eye); }
    if (rocket) v.set(rocket[0], rocket[1], rocket[2]).applyMatrix4(m.copy(place.matrix).invert()).sub(eye.position).applyQuaternion(q.copy(qMid).invert()); else v.set(0, 0, 10);
    const lx = eyes[0].to(clamp(Math.atan2(v.x, Math.max(0.5, v.z)) * p.gaze + p.lookX * 0.6, -0.62, 0.62), 0.03, quick), ly = eyes[1].to(clamp(Math.atan2(v.y, Math.max(0.5, Math.hypot(v.x, v.z))) * p.gaze + p.lookY * 0.5, -0.5, 0.5), 0.03, quick); eye.quaternion.multiply(q.setFromEuler(e.set(-ly, lx, 0, "YXZ")));
    lidU.quaternion.multiply(q.setFromEuler(e.set(-0.78 + 1.45 * shut - 0.2 * ly * (1 - shut), 0, 0, "XYZ"))); lidD.quaternion.multiply(q.setFromEuler(e.set(0.62 - 1.15 * lo, 0, 0))); onHand(brow.position, H.brow[0], H.brow[1] + p.browY - 0.16 * shut - 0.10 * p.browF, H.brow[2] + 1.42 * p.browF + 0.12 * (p.eye - 1)); brow.quaternion.copy(qMid).multiply(q.setFromEuler(e.set(-0.1, 0, -p.browR))); brow.scale.set(1.08, 1 - 1.5 * p.browA, 1); // An angry brow hangs through, a happy one is a bow.
    if (Math.abs(brow.scale.y) < 0.2) brow.scale.y = 0.2 * (Math.sign(brow.scale.y) || 1); brow.scale.y = clamp(brow.scale.y, -1.3, 1.9);
    v.set(H.button[0], H.button[1], H.button[2]).multiply(body.scale).applyQuaternion(body.quaternion); button.position.copy(v); button.quaternion.copy(body.quaternion).multiply(q.setFromEuler(e.set(-0.03, 0.44, 0.1 * Math.sin(clock * 2)))); button.scale.setScalar(1);

    // The loose thread hangs in the world and has its own mind.
    onHand(v, H.anchor[0], H.anchor[1], H.anchor[2]).applyMatrix4(place.matrix); thread[0].copy(v); const long = LINK * SIZE, h = Math.min(0.033, dt);
    if (first) for (let i = 1; i < thread.length; i++) { thread[i].set(v.x + 0.22 * i * long, v.y - 0.9 * i * long, v.z + 0.12 * i); before[i].copy(thread[i]); }
    else if (h > 0) for (let i = 1; i < thread.length; i++) { const o = thread[i], b = before[i], k = i / thread.length, slow = Math.exp(-3.2 * h), dx = (o.x - b.x) * slow, dy = (o.y - b.y) * slow, dz = (o.z - b.z) * slow; b.copy(o); o.x += dx + (5 + 9 * Math.sin(clock * 2.3 - i * 0.9)) * k * h * h * still; o.y += dy + (-13 + 17 * k * k * Math.max(0, Math.sin(clock * 1.1)) * p.thread * still) * h * h; o.z += dz + 5 * Math.sin(clock * 1.7 - i * 0.7) * k * h * h * still; }
    for (let r = 0; r < 3; r++) for (let i = 1; i < thread.length; i++) { const a = thread[i - 1], b = thread[i]; w.copy(b).sub(a); const l = Math.max(1e-4, w.length()); if (i === 1 || r === 2) b.copy(a).addScaledVector(w, long / l); else { const g = (l - long) / l * 0.5; a.addScaledVector(w, i > 1 ? g : 0); b.addScaledVector(w, -g); } if (b.y < P[1] + 0.12) b.y = P[1] + 0.12; }
    m.copy(place.matrix).invert(); for (let i = 0; i < thread.length; i++) local[i].copy(thread[i]).applyMatrix4(m); dir.set(0.259, -0.966, 0); q2.setFromAxisAngle(Z, -2.88); for (let i = 0; i < string.length; i++) { v.copy(local[Math.min(string.length - 1, i + 1)]).sub(local[Math.max(0, i - 1)]); const l = Math.max(1e-4, v.length()); v.divideScalar(l); q2.premultiply(q.setFromUnitVectors(dir, v)); dir.copy(v); string[i].position.copy(local[i]); string[i].quaternion.copy(q2); }

    // Places in the world, light, effects.
    onHand(eyeAt, E[0], E[1] + p.eyeY, E[2] + p.eyeZ + 1).applyMatrix4(place.matrix); onHand(high, 0, 5.3, 0.95).applyMatrix4(place.matrix); gloveLook.uBend.value.set(clamp(p.c0), clamp(p.c1), clamp(p.c2), clamp(p.c3)); gloveLook.uSoul.value.set(clamp(p.shine), clamp(p.tc), 0, 0);
    ringAt = p.ring; fx.tree.set(tree.x, tree.y, tree.z, tree.high); fx.ring.set(p.ring, p.ring > 0 && p.ring < 1 ? Math.min(1, p.ring * 8, (1 - p.ring) * 5) * (calm ? 0.6 : 1) : 0, tree.wide, 0); fx.ground.set(P[0] + gone, P[1] + 0.03, P[2] + p.z + 0.2 + 2.5 * Math.sin(clamp(p.bendZ, 0, 1.5)), 1 - 0.4 * clamp(p.y * 0.5)); fx.mark.set(P[0] + (cue.sign === 3 ? 0 : hitX), cue.sign, cue.side, act === "sign" || act === "hit" || act === "attack" ? clamp(p.mark) : 0); fx.lane.set(P[1] + 0.05, clamp(p.full), P[2] + NEAR, 0); fx.size.set(kind.wide, kind.deep); fx.gleam.set(eyeAt.x, eyeAt.y, eyeAt.z, clamp(p.shine) * (files.tier === "high" ? 0.5 : 1)); fx.burst.set(high.x, high.y, high.z, clamp(p.burst) * (calm ? 0.55 : 1));
    if (dt > 0) { puff += dt * 26 * p.dust * (calm ? 0.5 : 1); while (puff > 1) { puff--; const r = hash(clock * 13 + puff), an = r * 6.28; bits.puff(P[0] + gone + Math.cos(an) * 1.7, P[1] + 0.25, P[2] + p.z + 0.8 + 4 * clamp(p.bendZ), Math.cos(an) * 3.4, 1, 1, 1.6, 0.8, 1); if (r > 0.35) bits.crumb(P[0] + gone + Math.cos(an) * 1.6, P[1] + 0.2, P[2] + p.z + 1 + 4 * clamp(p.bendZ), Math.cos(an) * 4.5, 2 + 2 * r, 1, 0.08 + 0.09 * r); } }
    bits.update(dt); first = false;
  };
  const keep = new Vector3(), keepQ = new Quaternion(), dir = new Vector3();
  return { root, pose, eye: eyeAt, high, meet, tree, ring: () => ringAt, setCalm(on) { calm = on; }, dispose() { parts.dispose(); bits.dispose(); fx.dispose(); fuzz?.dispose(); root.removeFromParent(); } };
}
