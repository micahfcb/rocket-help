/**
 * Boss 6, the alarm clock: an old gentleman with one huge bare foot. He stomps, sticks, spins around, and shows his gears.
 *
 *   await loadClock(tier);                while the place loads
 *   const clock = createClock();          scene.add(clock.root) once, and leave root where it is: pose() moves the body itself
 *   clock.pose(state.boss, dt, rocket)    every frame. `boss.pos` is the middle of the drum when he stands at rest
 *   clock.gears, clock.sole               places in the world after pose(): the target behind the door, and the sole of the foot
 *   clock.setMark(false)                  if the world draws the shadow and the rings itself
 *
 * The ground is `STAND` metres below `boss.pos`. Every field in `boss.v` may be missing.
 * clock-pose.ts says what each act looks like, this file puts it on the bones.
 */
import { Color, Euler, Group, Quaternion, Vector3, type Bone } from "three";
import type { BossState, Tier, V3 } from "../../contract.ts";
import { createBits } from "./egg-bits.ts";
import { bossFiles, bossMaterial, bossMesh, clamp, hash, Lag, smooth, Spring, type BossActor } from "./boss-kit.ts";
import { CLOCK_GLSL, clockLook, createEffects } from "./clock-bits.ts";
import { createDrops } from "./letters-bits.ts";
import { BREAK, FAREWELL, HOPS, intoTime, POSE, poseAct, STAMPS, STUCK, THUD, type Cue } from "./clock-pose.ts";

const store = bossFiles("clock");
export const loadClock = (tier: Tier, from?: string): Promise<void> => store.load(tier, from);
export const freeClock = store.free;
export type ClockActor = BossActor & { gears: Vector3; sole: Vector3; setMark(on: boolean): void };

type Shape = { toes: [number, number, number, number, number][]; bells: [number, number]; gears: [number, number, number, number][]; hinge: V3; brow: V3; eye: V3; hammer: V3; hat: V3; ankle: number; long: number; drum: number; coil: number };
export const SIZE = 1.17;
/** The foot is a little larger than it was made. It is the joke. */
const GROW = 1.08;
/** From the ground to `boss.pos`. */
export const STAND = 5.82 * SIZE;
/** He stomps this far in front of his place in z: his big toe then lies just behind the rocket. */
const REACH = -1.6, RAD = Math.PI / 180;

export function createClock(): ClockActor {
  const files = store.now(); if (!files) throw new Error("Call loadClock(tier) before createClock()");
  const H = files.head as unknown as Shape, parts = bossMesh("clock", files, bossMaterial("clock", files, clockLook, CLOCK_GLSL)), J = parts.joint, bits = createBits(new Color("#ffb52e").multiplyScalar(1.6), "#fff1e0"), fx = createEffects(), drops = createDrops(), root = new Group(), place = new Group(); root.name = "clock boss"; place.add(parts.mesh); place.scale.setScalar(SIZE); root.add(place, bits.group, drops.mesh, fx.mesh);
  const now = POSE.fresh(), from = POSE.fresh(), goal = POSE.fresh(), cue: Cue = { t: 0, len: 1, clock: 0, stage: 0, show: -1, side: 1, react: 0, wrong: 0, free: 1, was: from };
  let act = "", last = 0, clock = 0, calm = false, first = true, done = 0, showMark = true, breath = 0, wetness = 0, healed = 0, spill = 0;
  const free = new Lag(), spot = new Lag(), turn = [new Lag(), new Lag()], eyes = [new Lag(), new Lag()], loose = new Spring(), bob = [new Spring(), new Spring()], hatLag = new Spring(), seat = new Spring(), gears = new Vector3(), sole = new Vector3();

  // Scratch. Nothing is made while the game runs.
  const e = new Euler(), qF = new Quaternion(), qB = new Quaternion(), qC = new Quaternion(), q = new Quaternion(), q2 = new Quaternion(), ankle = new Vector3(), mid = new Vector3(), ball = new Vector3(), v = new Vector3(), w = new Vector3(), a = new Vector3(), b = new Vector3(), ta = new Vector3(), tb = new Vector3(), old = new Vector3(), Y = new Vector3(0, 1, 0), X = new Vector3(1, 0, 0), Z = new Vector3(0, 0, 1);
  const foot = J("foot"), cup = J("cup"), front = J("ball"), wax = J("wax"), toes = H.toes.map((_, i) => J(`t${i}`)), coilS = [0, 1, 2, 3, 4, 5].map((i) => J(`s${i}`)), coilP = [0, 1, 2, 3].map((i) => J(`p${i}`)), coilQ = [0, 1, 2, 3].map((i) => J(`q${i}`)), ROOT = new Vector3(0, 0.30, 1.55);
  const drum = J("case"), wheels = [J("gearA"), J("gearB"), J("gearC")], ruby = J("ruby"), door = J("door"), hat = J("hat"), hammer = J("hammer"), mouth = J("mouth"), eye = [J("eyeL"), J("eyeR")], lidU = [J("lidUL"), J("lidUR")], lidD = [J("lidDL"), J("lidDR")], brow = [J("browL"), J("browR")], hand = [J("handL"), J("handR")], bell = [J("bellL"), J("bellR")], bee = J("bee"), wings = [J("beeL"), J("beeR")];

  /** A part of the drum: its place in the drum and its own turn. */
  const onDrum = (o: Bone, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0) => { o.position.set(x, y, z).applyQuaternion(qC).add(mid); o.quaternion.copy(qC).multiply(q.setFromEuler(e.set(rx, ry, rz))); };
  /** Lays a spring from a to b. It leaves a along ta and arrives along tb. `twist` turns its end. */
  const lay = (list: Bone[], long: number, twist: number, size: number) => {
    const n = list.length, reach = a.distanceTo(b) * 0.9, at = (o: Vector3, u: number) => { const u2 = u * u, u3 = u2 * u, k0 = 2 * u3 - 3 * u2 + 1, k1 = (u3 - 2 * u2 + u) * reach, k2 = 3 * u2 - 2 * u3, k3 = (u3 - u2) * reach; return o.set(a.x * k0 + ta.x * k1 + b.x * k2 + tb.x * k3, a.y * k0 + ta.y * k1 + b.y * k2 + tb.y * k3, a.z * k0 + ta.z * k1 + b.z * k2 + tb.z * k3); };
    for (let i = 0; i < n; i++) { const u = i / (n - 1), s = 0.5 / (n - 1), u0 = Math.max(0, u - s), u1 = Math.min(1, u + s), o = list[i]; at(v, u1).sub(at(w, u0)); const l = v.length(), step = (u1 - u0) * long, k = clamp(l / Math.max(step, 1e-4), 0.15, 5), thin = size < 0.01 ? 0.0001 : clamp(1 / Math.sqrt(k), 0.72, 1.18); if (l > 1e-5) o.quaternion.setFromUnitVectors(Y, v.divideScalar(l)); o.quaternion.multiply(q.setFromAxisAngle(Y, twist * u)); at(o.position, u); o.scale.set(thin, size < 0.01 ? 0.0001 : k, thin); }
  };

  const pose = (s: BossState, dt: number, rocket?: V3): void => {
    const f = s.v ?? {}, T = s.t, quick = first ? 9 : dt, P = s.pos; clock += dt;
    if (!first && T > 1e6) { bits.update(dt); drops.update(dt); return; } // one strange frame between two phases
    if (s.act !== act || T < last - 0.05) { POSE.copy(from, now); if (s.act === "idle") cue.show++; act = s.act; done = 0; } last = T;
    const rx = rocket ? rocket[0] - P[0] : 0, ry = rocket ? rocket[1] - P[1] : 0, locked = (f.locked ?? 0) > 0, gx = spot.to(f.tx ?? rx, locked ? 0.01 : 0.07, quick), broken = act === "hurt" && T < BREAK ? Math.max(0, (s.stage ?? 0) - 1) : s.stage ?? 0;
    cue.t = T; cue.len = Math.max(0.05, s.len || 1); cue.clock = clock; cue.stage = s.stage ?? 0; cue.side = clamp(gx / 3, -1, 1); cue.react = f.react ?? 0; cue.wrong = clamp(f.wrong ?? 0); cue.free = clamp(free.to(cue.wrong > 0 && cue.react ? 0 : 1, 0.06, quick)); poseAct(goal, act, cue); POSE.blend(now, from, goal, first ? 1 : smooth(T / intoTime(act))); const p = now; healed = act === "friend" ? Math.max(healed, p.mend) : 0; const still = calm ? 0.25 : 1, k3 = quick > 1 ? 0 : dt;

    // The ground under him is the origin. The foot turns around the ankle.
    const sh = p.shake * 0.045 * still; old.copy(place.position); place.position.set(P[0] + (gx - 0.0) * p.go + p.x + sh * Math.sin(clock * 67), P[1] - STAND, P[2] + (REACH - P[2]) * p.go + p.z); const speed = dt > 0 && !first ? clamp((place.position.x - old.x) / dt, -14, 14) : 0;
    qF.setFromEuler(e.set(-p.tip, p.footYaw, 0, "YXZ")); e.order = "XYZ"; const press = GROW * (1 - 0.16 * p.flat), wide = GROW * (1 + 0.10 * p.flat); ankle.set(0, p.lift + H.ankle * press, 0); foot.quaternion.copy(qF); foot.scale.set(wide, press, wide); foot.position.set(0, -H.ankle * press, 0).applyQuaternion(qF).add(ankle);
    ball.copy(ROOT).multiply(foot.scale).applyQuaternion(qF).add(foot.position); qB.copy(qF).multiply(q.setFromAxisAngle(X, -p.ball)); front.position.copy(ball); front.quaternion.copy(qB); front.scale.copy(foot.scale);
    for (let i = 0; i < 5; i++) { const t = H.toes[i], play = p.wig * 0.16 * Math.max(0, Math.sin(clock * 5.2 - i * 0.8)) + (i === 0 ? p.big : 0), o = toes[i], sz = t[4] * GROW * (1 + 0.06 * p.flat) * (i ? 1 : 1 + 0.55 * p.swell); o.position.set(t[0] * (1 + 0.05 * p.splay), t[1], t[2]).sub(ROOT).multiply(foot.scale).applyQuaternion(qB).add(ball); o.quaternion.copy(qB).multiply(q.setFromEuler(e.set(p.curl - play - p.ball * 0.15, t[3] * RAD + p.splay * 0.16 * (i - 1.6), 0))); o.scale.set(sz, (sz * press) / GROW, sz); }
    cup.quaternion.copy(qF); cup.scale.setScalar(GROW); cup.position.set(0, -0.05, 0).applyQuaternion(qF).add(ankle); sole.set(0, p.lift, 0.9).applyMatrix4(place.matrix.compose(place.position, q2.identity(), place.scale));

    // The drum on its spring. It is late when he moves.
    const swing = bob[0].to(-speed * 0.045, 70, 6, k3), yaw = turn[0].to(p.yaw + Math.atan2(rx, 18) * p.look, 0.05, quick) + p.spin * Math.PI, pitch = turn[1].to(p.pitch - Math.atan2(ry, 18) * p.look * 0.7, 0.05, quick);
    mid.set(p.bendX + swing, ankle.y + H.long * p.long + H.drum + 0.24, p.bendZ); qC.setFromEuler(e.set(pitch, yaw, -p.roll - swing * 0.35 + 0.35 * sh * Math.sin(clock * 53), "YXZ")); e.order = "XYZ"; if (p.spin > 0.5) q.setFromAxisAngle(X, 2 * pitch * (p.spin > 1 ? 1 : p.spin * 2 - 1)), qC.multiply(q); // after the turn he still leans to the same side of the world
    drum.position.copy(mid); drum.quaternion.copy(qC);
    a.set(0, 0.16, 0).applyQuaternion(qF).add(ankle); ta.copy(Y).applyQuaternion(qF); b.set(0, -H.drum - 0.12, 0).applyQuaternion(qC).add(mid); tb.copy(Y).applyQuaternion(qC); lay(coilS, H.long, yaw - p.footYaw, 1);

    // The face.
    const E = H.eye, wild = p.dizzy, gazeX = eyes[0].to(clamp(rx * 0.055, -0.45, 0.45) * p.look + p.eyeX, 0.04, quick), gazeY = eyes[1].to(clamp(ry * 0.055, -0.35, 0.35) * p.look + p.eyeY, 0.04, quick);
    for (let i = 0; i < 2; i++) {
      const s_ = i ? 1 : -1, shut = clamp(i ? p.lidR : p.lidL, -0.1, 1), a_ = clock * 7 + i * 2.4, big = 1 - 0.12 * p.small; onDrum(eye[i], s_ * E[0], E[1], E[2], -gazeY * (1 - wild) + wild * 0.35 * Math.sin(a_), gazeX * (1 - wild) - s_ * p.cross * 0.42 + wild * 0.38 * Math.cos(a_) * s_, 0); eye[i].scale.setScalar(big);
      onDrum(lidU[i], s_ * E[0], E[1], E[2], -0.42 + shut * 1.56, 0, -s_ * (0.10 + 0.05 * (1 - shut))); onDrum(lidD[i], s_ * E[0], E[1], E[2], 0.34 - 0.42 * clamp(p.low), 0, 0);
      const angry = i ? p.browR : p.browL; onDrum(brow[i], s_ * H.brow[0], H.brow[1] + p.browY - 0.09 * Math.max(0, angry), H.brow[2], 0, 0, s_ * (angry - 0.06)); const tipUp = i ? p.handR : p.handL; onDrum(hand[i], 0, -0.13, 1.0, 0, 0, s_ * tipUp); hand[i].scale.setScalar(i ? 1 : 0.92);
    }
    onDrum(mouth, 0, -0.52, 0.76); mouth.scale.set(Math.max(0.05, p.mouthW), Math.max(0.05, p.mouthH), 0.7);

    // Bells, hammer, hat. One bell hangs on a thin spring from the second hit on.
    const hang = loose.to(p.roll * 0.8 + swing, 46, 2.4, k3), B = H.bells, ringing = p.bells * 0.10 * Math.sin(clock * 71) * still;
    for (let i = 0; i < 2; i++) { const s_ = i ? 1 : -1, t = -s_ * B[0] * RAD; if (!i && broken >= 2 && healed < 0.999) { const h = 1 - healed; onDrum(bell[0], -2.20 * h - Math.sin(t) * B[1] * healed, 0.42 * h + Math.cos(t) * B[1] * healed + 0.9 * h * healed, 0.10 * h, 0.10 * Math.sin(clock * 3) * h, 0, (2.75 + hang * 1.2) * h + t * healed + ringing); } else onDrum(bell[i], -Math.sin(t) * B[1], Math.cos(t) * B[1], 0, 0, 0, t + s_ * ringing); }
    if (broken >= 2 && healed < 0.98) { const t = B[0] * RAD; a.set(-Math.sin(t) * 1.52, Math.cos(t) * 1.52, 0).applyQuaternion(qC).add(mid); ta.set(-0.95, 0.45, 0).applyQuaternion(qC); b.copy(bell[0].position); tb.set(0, 1, 0).applyQuaternion(bell[0].quaternion); lay(coilQ, H.coil, 0, 1); } else for (const o of coilQ) { o.position.copy(mid); o.scale.setScalar(0.0001); }
    if (broken >= 3 && healed < 0.5) { const u = bob[1].to(p.roll * 1.6 + 0.5 * swing, 60, 2.2, k3); a.set(1.42, -0.62, 0.20).applyQuaternion(qC).add(mid); ta.set(1, -0.25, 0.25).applyQuaternion(qC); b.set(2.55 + 0.1 * u - 2 * healed, -0.28 + 0.12 * Math.sin(clock * 6) + 0.6 * u, 0.55).applyQuaternion(qC).add(mid); tb.set(0.35, 1, 0.1).applyQuaternion(qC); lay(coilP, H.coil, 0, 1); } else for (const o of coilP) { o.position.copy(mid); o.scale.setScalar(0.0001); }
    onDrum(hammer, H.hammer[0], H.hammer[1], H.hammer[2], 0, 0, p.hammer * -1); const tipHat = hatLag.to(p.hatTip + swing * 0.5, 120, 9, k3); if (first) hatLag.set(p.hatTip); onDrum(hat, H.hat[0] + 0.10 * tipHat, H.hat[1] + p.hatUp - 0.20 * clamp(p.hat), H.hat[2], 0, 0, tipHat); const flat = clamp(p.hat, 0, 1.2); hat.scale.set(1 + 0.08 * flat, 1 - 0.30 * flat, 1 + 0.08 * flat);
    // The bee. On the hat it is thrown up a little later than the hat.
    if (p.bee > 0.01) {
      const sit = p.sit, late = seat.to(p.hatUp, 150, 8, k3), hatTop = v.set(0, 0.92 - 0.24 * flat, 0).applyQuaternion(hat.quaternion).add(hat.position); hatTop.y += Math.max(0, late - p.hatUp) * 0.8; w.set(p.beeX, p.beeY, p.beeZ).add(mid); bee.position.copy(w).lerp(hatTop, sit); q2.setFromEuler(e.set(0.10 * (1 - sit), p.beeTurn + 0.85 * sit, 0.10 * Math.sin(clock * 5) * (1 - sit), "YXZ")); e.order = "XYZ"; bee.quaternion.copy(q2).slerp(hat.quaternion, 0.6 * sit); const size = 1.3 * smooth(p.bee); bee.scale.set(size, size * (1 - 0.10 * flat * sit + 0.03 * Math.sin(clock * 2.1) * sit), size);
      for (let i = 0; i < 2; i++) { const s_ = i ? 1 : -1, up = (0.35 + 0.75 * Math.sin(clock * 83)) * (1 - sit) + 0.55 * sit; wings[i].position.copy(v.set(s_ * 0.14, 0.28, -0.06).multiplyScalar(size).applyQuaternion(bee.quaternion)).add(bee.position); wings[i].quaternion.copy(bee.quaternion).multiply(q.setFromEuler(e.set(0, s_ * 1.05 * sit, s_ * up))); wings[i].scale.setScalar(size); }
    } else for (const o of [bee, ...wings]) { o.position.copy(mid); o.scale.setScalar(0.0001); }

    // The back.
    onDrum(door, H.hinge[0], H.hinge[1], H.hinge[2], 0, -p.door * Math.PI / 2, 0); for (let i = 0; i < 3; i++) { const g = H.gears[i], o = wheels[i]; onDrum(o, g[0], g[1], g[2], 0, 0, (i ? -1 / g[3] : 1) * p.gears + i * 0.2); o.scale.setScalar(g[3]); } onDrum(ruby, 0, 0, -0.50); const at = (clock * 1.35) % 1, beat = Math.exp(-(((at - 0.10) * 13) ** 2)) + 0.7 * Math.exp(-(((at - 0.34) * 13) ** 2)); ruby.scale.setScalar(1 + (0.04 + 0.26 * p.call) * beat);
    const wx = Math.max(0, p.wax); wax.position.set(0, 0, 0); wax.quaternion.setFromAxisAngle(Y, p.footYaw); const ww = GROW * (0.8 + 0.2 * wx); if (wx < 0.01) wax.scale.setScalar(0.0001); else wax.scale.set(ww, wx * GROW * (1 + 0.25 * p.pull), ww);

    wetness += (p.wet - wetness) * Math.min(1, quick * 9); clockLook.uState.value.set(p.light, p.call, p.blush, p.anger); clockLook.uMore2.value.set(wetness, p.hot, beat, p.swell); place.updateMatrix(); gears.set(0, 0, -0.55).applyQuaternion(qC).add(mid).applyMatrix4(place.matrix); fx.heart.copy(gears); fx.drum.compose(mid, qC, v.set(1, 1, 1)).premultiply(place.matrix);
    const back = Math.max(0, -w.copy(Z).applyQuaternion(qC).z); fx.spot.set(place.position.x, place.position.y + 0.07, place.position.z, p.footYaw); fx.mark.set(showMark ? p.shade : 0, p.rings, p.shut, p.thud); fx.on.set(Math.min(3, broken) * (healed > 0.5 ? 0 : 1), clamp(p.light) * back, p.dizzy, Math.max(p.snore, p.notes, p.bubbles)); fx.more.set(p.wax > 0.5 ? p.pull : 0, p.glint, SIZE, p.notes > p.snore ? 1 : p.bubbles > p.snore ? 2 : 0); fx.beat.set(at, p.call);
    loosen(s, dt); first = false; bits.update(dt); drops.update(dt);
  };

  /** Drops of wax, dust, and small brass things. */
  const loosen = (s: BossState, dt: number) => {
    if (dt <= 0) return; const p = now, x = place.position.x, y = place.position.y, z = place.position.z + 1;
    const thud = act === "intro" ? cue.len * 0.34 : cue.len * THUD; if ((act === "stomp" || act === "attack" || act === "intro") && !done && s.t > thud) { done = 1; for (let i = 0; i < 16; i++) { const k = i * 0.3927 + 0.2; bits.crumb(x + Math.cos(k) * 2, y + 0.3, z + Math.sin(k) * 2.4, Math.cos(k) * (2.5 + 2 * hash(i)), 4 + 3.5 * hash(i + 4), Math.sin(k) * 3, 0.12 + 0.16 * hash(i + 9)); } for (let i = 0; i < 10; i++) { const k = i * 0.63; bits.puff(x + Math.cos(k) * 2.4, y + 0.4, z + Math.sin(k) * 2, Math.cos(k) * 6, 0.8, Math.sin(k) * 4, 1.5, 0.7, 0.6); } }
    if (act === "open" && !done && s.t > STUCK.door + 0.1) { done = 1; for (let i = 0; i < 6; i++) bits.crumb(gears.x, gears.y, gears.z + 0.4, (hash(i) - 0.5) * 6, 2 + 3 * hash(i + 3), 2, 0.05 + 0.05 * hash(i + 6)); }
    if (act === "hurt" && done === 0) { done = 1; for (let i = 0; i < 12; i++) { const k = i * 0.52; bits.crumb(gears.x, gears.y, gears.z + 0.5, Math.cos(k) * 5, Math.sin(k) * 5 + 2, 3, 0.07 + 0.08 * hash(i)); } }
    if (act === "hurt" && done === 1 && s.t > BREAK) { done = 2; v.set(broken3(s), 0.4, 1.1).applyQuaternion(qC).add(mid).applyMatrix4(place.matrix); for (let i = 0; i < 9; i++) bits.crumb(v.x, v.y, v.z, (hash(i) - 0.5) * 7, 3 * hash(i + 4), 3, 0.06 + 0.08 * hash(i + 8)); }
    // Small stamps and hops: a little dust each time. Water jumps out of the lower bell with every hop.
    const steps = act === "gurgle" ? HOPS : act === "angry" ? STAMPS : null; if (steps && done < steps.length && s.t > (steps[done] + (act === "gurgle" ? 0.085 : 0)) * cue.len) { const i = done++, low = bell[i > 2 ? 1 : 0]; for (let j = 0; j < 4; j++) { const k = j * 1.57 + 0.4; bits.puff(x + Math.cos(k) * 1.8, y + 0.3, z + Math.sin(k) * 1.8, Math.cos(k) * 4, 0.6, Math.sin(k) * 3, 0.9, 0.5, 0.5); }
      if (act === "gurgle") { v.set(0, 0.2, 0).applyQuaternion(low.quaternion).add(low.position).applyMatrix4(place.matrix); const side = i > 2 ? 1 : -1; for (let j = 0; j < 14; j++) drops.drop(v.x, v.y, v.z + 0.4, side * (1.5 + 4 * hash(j + i)), 3 * hash(j + 5) - 0.5, 3 * (hash(j + 9) - 0.3), 0.10 + 0.12 * hash(j + 2), 1.1); } }
    if (act === "out" && !done && s.t > FAREWELL.limp + 0.05) { done = 1; for (let j = 0; j < 5; j++) { const k = j * 1.26; bits.puff(x + Math.cos(k) * 1.8, y + 0.3, z + Math.sin(k) * 1.8, Math.cos(k) * 4, 0.6, Math.sin(k) * 3, 1.1, 0.6, 0.5); } }
    spill += dt * (p.steam * 22 + p.hot * 7 + wetness * 26); while (spill > 1) { spill--; const r = hash(clock * 37 + spill), r2 = hash(clock * 53 + spill * 3); if (p.steam > 0.05) { const b_ = bell[r > 0.5 ? 1 : 0], side = r > 0.5 ? 1 : -1; v.set(side * 0.3, 0.35, 0).applyQuaternion(b_.quaternion).add(b_.position).applyMatrix4(place.matrix); bits.puff(v.x, v.y, v.z + 0.3, side * (5 + 2 * r2), 2.6 + r2, 0.6, 2.3, 0.8, 1); } else if (wetness > 0.05) { const b_ = bell[r > 0.5 ? 1 : 0], a_ = r2 * 6.28; v.set(Math.cos(a_) * 0.66, 0.26, Math.sin(a_) * 0.66).applyQuaternion(b_.quaternion).add(b_.position).applyMatrix4(place.matrix); const wild = p.shake > 0.3 ? 7 : 0.8; drops.drop(v.x, v.y, v.z, (r2 - 0.5) * wild, wild * 0.5 * r, (r - 0.4) * wild, 0.07 + 0.07 * r2, 1.2); } else { v.copy(toes[Math.floor(r * 5)].position).applyMatrix4(place.matrix); bits.puff(v.x, v.y + 0.3, v.z + 1, (r2 - 0.5), 2.2, 0.4, 0.55, 0.7, 1); } }
    breath += dt * p.pull * 14; if (breath > 1) { breath--; const k = hash(clock * 41) * 6.28; bits.crumb(x + Math.cos(k) * 1.9, y + 0.5, z + Math.sin(k) * 2, Math.cos(k) * 1.5, 2.5, 1, 0.08 + 0.08 * hash(clock * 17)); }
  };
  /** Which side breaks: the glass, the bell on the left, the side on the right. */
  const broken3 = (s: BossState): number => (s.stage === 2 ? -1.4 : s.stage === 3 ? 1.5 : 0.4);
  return { root, pose, gears, sole, setMark(on) { showMark = on; }, setCalm(on) { calm = on; }, dispose() { parts.dispose(); bits.dispose(); drops.dispose(); fx.dispose(); root.removeFromParent(); } };
}
