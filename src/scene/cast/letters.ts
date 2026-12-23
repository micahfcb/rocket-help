/**
 * Boss 2, the word B-O-S-S: four letters with two eyes and a nose on stalks, and two swords.
 *
 *   await loadLetters(tier);              while the place loads
 *   const word = createLetters();         scene.add(word.root) once, and leave root where it is: pose() moves the body itself
 *   word.pose(state.boss, dt, rocket)     every frame. The rocket's place is optional: the eyes follow it
 *
 * Do not scale the root: water and stars aim at places in the rules, and the drawn eyes and the stalk are exactly there.
 * The rules are never changed. letters-pose.ts says what each act looks like, this file puts it on the bones.
 */
import { Euler, Group, Object3D, Quaternion, Vector3, type Bone } from "three";
import type { BossState, V3 } from "../../contract.ts";
import { createBits } from "./egg-bits.ts";
import { createDrops } from "./letters-bits.ts";
import { buildLetters, lettersFiles, lettersLook } from "./letters-model.ts";
import { blendPose, copyPose, FLOOR, intoTime, LETTERS, newPose, poseAct, rowX, SOBS, TALL, type Cue, type Letter } from "./letters-pose.ts";

export { loadLetters, freeLetters } from "./letters-model.ts";
export type LettersActor = { root: Object3D; pose(state: BossState, dt: number, rocket?: V3): void; setCalm(on: boolean): void; dispose(): void };

const EYE = 1.45, EYE_Z = 1.2, JOINTS = 5, UP = 1.18;
/** How long each stalk and cable is at rest. */
const LONG = { eyeL: 1.45, nose: 1.15, eyeR: 1.5, linkA: 1.9, linkB: 1.7, linkC: 1.7, armL: 2.3, armR: 2.3 } as const;
/** Where a cable holds on to a letter: on its left and on its right side. */
const HOLD: Record<Letter, readonly [V3, V3]> = {
  B: [[-0.75, 1.0 * UP, 0.3], [0.75, 0.95 * UP, 0.35]], O: [[-0.6, 0.85 * UP, 0.3], [0.7, 1.3 * UP, 0.15]],
  S: [[-0.45, 1.6 * UP, 0.3], [0.55, 0.55 * UP, 0.25]], s: [[-0.5, 0.42 * UP, 0.3], [0.5, 1.2 * UP, 0]],
};
const SHOULDER: Record<Letter, readonly [V3, V3]> = {
  B: [[-0.85, 1.7 * UP, 0], [0.8, 1.7 * UP, 0]], O: [[-0.8, 1.2 * UP, 0], [0.8, 1.2 * UP, 0]], S: [[-0.6, 1.75 * UP, 0], [0.6, 1.75 * UP, 0]], s: [[-0.6, 1.4 * UP, 0], [0.5, 1.2 * UP, 0]],
};
const EYE_SEAT: V3 = [0.05, TALL.B + 0.62, 0.35], CORD: V3 = [0.55, 1.5 * UP, 0.25], CROWN: Record<Letter, V3> = { B: [0, TALL.B + 0.1, 0], O: [0, TALL.O + 0.1, 0], S: [0, TALL.S + 0.1, 0], s: [0, TALL.s + 0.1, 0] };
const TOP: Record<"B" | "O" | "S", V3> = { B: [0.35, 2.95 * UP, 0], O: [0.05, 2.25 * UP, 0.05], S: [-0.1, 2.45 * UP, 0] };

const clamp = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x)), smooth = (x: number) => { const k = clamp(x, 0, 1); return k * k * (3 - 2 * k); };
const hash = (n: number) => { const s = Math.sin(n * 127.1) * 43758.5453; return s - Math.floor(s); };

/** Arrives late and without a bounce. `half` is the time for half of the way. */
class Lag {
  x = 0; v = 0;
  to(goal: number, half: number, dt: number) { const y = 1.386 / half, gap = this.x - goal, push = this.v + gap * y, e = Math.exp(-y * dt); this.x = goal + e * (gap + push * dt); this.v = e * (this.v - push * y * dt); return this.x; }
  set(x: number) { this.x = x; this.v = 0; }
}
/** Goes past its goal and swings back: for things on a stalk. */
class Spring {
  x = 0; v = 0;
  to(goal: number, stiff: number, brake: number, dt: number) { const n = Math.max(1, Math.ceil(dt * 90)), h = dt / n; for (let i = 0; i < n; i++) { this.v += ((goal - this.x) * stiff - this.v * brake) * h; this.x += this.v * h; } return this.x; }
  set(x: number) { this.x = x; this.v = 0; }
}

export function createLetters(): LettersActor {
  const files = lettersFiles(); if (!files) throw new Error("Call loadLetters(tier) before createLetters()");
  const parts = buildLetters(files), bone = (n: string): Bone => parts.bones.get(n)!, bits = createBits("#d8f2fb"), drops = createDrops();
  const root = new Group(), body = new Group(); root.name = "letters boss"; body.add(parts.mesh, parts.swoosh); root.add(body, bits.group, drops.mesh);

  const now = newPose(), from = newPose(), goal = newPose();
  const cue: Cue = { t: 0, len: 1, clock: 0, stage: 0, loose: 0, side: 0, raise: 0, lock: -1, wetL: 0, wetR: 0, shutL: 0, shutR: 0, blind: false, fake: false, angry: false, umbrella: 0, react: 0, wrong: 0, turn: 0, go: [0, 0, 0, 0] };
  let act = "", last = 0, clock = 0, calm = false, first = true, blinkAt = 2, blinks = 0, drip = 0, steam = 0, landed = false, struck = false, tugs = 0;
  const raise = new Lag(), gaze = [new Lag(), new Lag(), new Lag(), new Lag()], nose = [new Spring(), new Spring(), new Spring()], sway = [new Spring(), new Spring()], beforeEye = [0, 0];

  // Scratch. Nothing is made while the game runs.
  const e = new Euler(), q = new Quaternion(), q2 = new Quaternion(), Y = new Vector3(0, 1, 0), v = new Vector3(), w = new Vector3(), a = new Vector3(), b = new Vector3(), ta = new Vector3(), tb = new Vector3(), way = new Vector3(), noseAt = new Vector3(), aim = new Vector3();
  const xs = [0, 0, 0, 0], slots = [0, 1, 2, 3];
  const body4 = LETTERS.map((name) => ({ name, tall: TALL[name], bones: [0, 1, 2].map((i) => bone(`${name}${i}`)), foot: new Vector3(), up: new Quaternion(), thin: 1, high: 1, /** Without the spin around the middle. */ still: [0, 1, 2].map(() => ({ at: new Vector3(), turn: new Quaternion() })) }));
  const chain = (n: keyof typeof LONG) => ({ long: LONG[n], first: parts.index(`${n}0`), bones: Array.from({ length: JOINTS }, (_, i) => bone(`${n}${i}`)) });
  const chains = { eyeL: chain("eyeL"), nose: chain("nose"), eyeR: chain("eyeR"), linkA: chain("linkA"), linkB: chain("linkB"), linkC: chain("linkC"), armL: chain("armL"), armR: chain("armR") }, links = [chains.linkA, chains.linkB, chains.linkC];
  const eyes = (["L", "R"] as const).map((n, i) => ({ side: i ? 1 : -1, socket: bone(`eye${n}`), ball: bone(`ball${n}`), up: bone(`lidU${n}`), down: bone(`lidD${n}`), at: new Vector3(), turn: new Quaternion(), neck: i ? chains.eyeR : chains.eyeL, on: i ? 2 : 0 }));
  const swords = [{ side: -1, bone: bone("swordL"), arm: chains.armL, size: 1.12 }, { side: 1, bone: bone("swordR"), arm: chains.armR, size: 1.12 }], noseBone = bone("nose"), wrap = bone("wrap"), stick = bone("umbrella"), canopy = bone("canopy"), floe = bone("floe");

  /** Puts a letter on its foot, with a soft bend in two places. */
  const stand = (i: number, p: typeof now, jx: number, jy: number) => {
    const l = body4[i], n = l.name, h = l.tall, high = p[`${n}_tall`], thin = 1 / Math.sqrt(high), bend = p[`${n}_bend`], nod = p[`${n}_nod`], spin = p[`${n}_spin`];
    l.high = high; l.thin = thin; l.foot.set(xs[i] + p[`${n}_x`] + jx, FLOOR + p[`${n}_y`] + jy, p[`${n}_z`]); l.up.setFromEuler(e.set(p[`${n}_pitch`], p[`${n}_yaw`], p[`${n}_roll`], "ZYX"));
    for (let k = 0; k < 3; k++) {
      const s = l.still[k]; s.turn.copy(l.up).multiply(q.setFromEuler(e.set((nod * k) / 2, 0, (bend * k) / 2, "XYZ")));
      if (k === 0) s.at.set(0, 0.02 * h * high, 0).applyQuaternion(l.up).add(l.foot); else s.at.set(0, 0.46 * h * high, 0).applyQuaternion(l.still[k - 1].turn).add(l.still[k - 1].at);
    }
    // The spin goes around the middle of the letter, like a coin that is thrown.
    q2.setFromAxisAngle(v.set(0, 0, 1).applyQuaternion(l.up), spin); w.copy(l.still[1].at);
    for (let k = 0; k < 3; k++) { const s = l.still[k], o = l.bones[k]; o.position.copy(s.at).sub(w).applyQuaternion(q2).add(w); o.quaternion.copy(q2).multiply(s.turn); o.scale.set(thin, high, thin); }
  };
  /** A place on a letter, in the space of the body. */
  const on = (i: number, at: V3, out: Vector3, spun = false) => {
    const l = body4[i], u = at[1] / l.tall, k = u < 0.25 ? 0 : u < 0.71 ? 1 : 2; out.set(at[0] * l.thin, (at[1] - (0.02 + 0.46 * k) * l.tall) * l.high, at[2] * l.thin);
    return spun ? out.applyQuaternion(l.bones[k].quaternion).add(l.bones[k].position) : out.applyQuaternion(l.still[k].turn).add(l.still[k].at);
  };
  /** Bends a stalk or a cable from `p` to `r`. The skin blends softly between two joints, and half of the length (0.5) makes that a round curve. `t0` and `t1` are the ways out and in, with their strength as length. */
  const lay = (c: { long: number; bones: Bone[] }, p: Vector3, t0: Vector3, r: Vector3, t1: Vector3, show = 1) => {
    if (show < 0.02) { for (const o of c.bones) { o.position.copy(p); o.scale.setScalar(0); } return; }
    let far = 0; const last = JOINTS - 1;
    for (let k = 0; k < JOINTS; k++) {
      const t = k / last, i = 1 - t, o = c.bones[k], c0 = i * i * i + 3 * i * i * t, c1 = 3 * i * i * t, c2 = 3 * i * t * t, c3 = t * t * t + 3 * i * t * t;
      o.position.set(0, 0, 0).addScaledVector(p, c0).addScaledVector(t0, c1).addScaledVector(r, c3).addScaledVector(t1, -c2);
      if (k) far += o.position.distanceTo(c.bones[k - 1].position);
    }
    const thin = clamp(Math.sqrt(c.long / Math.max(far, 0.05)), 0.72, 1.2) * show;
    for (let k = 0; k < JOINTS; k++) {
      const t = k / last, i = 1 - t, o = c.bones[k]; way.copy(r).sub(p).multiplyScalar(6 * i * t).addScaledVector(t0, 3 * i * i - 6 * i * t).addScaledVector(t1, 3 * t * t - 6 * i * t);
      const s = (0.5 * Math.max(way.length(), 0.02)) / c.long; if (way.lengthSq() < 1e-6) way.copy(Y); o.quaternion.setFromUnitVectors(Y, way.normalize()); o.scale.set(thin, s, thin);
    }
  };

  const chips = (x: number, y: number, z: number, n: number, fast: number) => {
    for (let i = 0; i < n; i++) { const k = hash(i + clock) * 6.28; bits.crumb(x, y, z, Math.cos(k) * fast, 2 + fast * hash(i + 7), 1 + Math.abs(Math.sin(k)) * fast, 0.07 + 0.15 * hash(i + 21)); }
    for (let i = 0; i < n / 4; i++) bits.puff(x, y + 0.1, z + 0.2, (hash(i + 3) - 0.5) * 6, 1, 1 + hash(i), 1.2 + hash(i), 0.7, 1);
  };

  const begin = (s: BossState) => {
    copyPose(from, now); for (const l of LETTERS) from[`${l}_spin`] -= Math.round(from[`${l}_spin`] / (Math.PI * 2)) * Math.PI * 2;
    if (s.act === "idle") cue.turn++; if (s.act === "intro") cue.turn = 2; // the first pause shows the boxer
    if (s.act === "hurt") for (let i = 0; i < 3; i++) nose[i].v += [2, 9, 3][i] * (s.stage === 1 ? 1 : 0.3);
    act = s.act; landed = struck = false; tugs = 0; if (act !== "slash") cue.lock = -1;
    if (act === "slash") cue.blind = (s.v.shutL ?? 0) + (s.v.shutR ?? 0) >= (s.stage === 0 ? 1 : 2);
    if (act === "hurt") { // Sparks and splinters where the stalk was cut.
      const x = s.pos[0] + (s.stage === 1 ? xs[1] : s.stage === 2 ? xs[3] : xs[0]), y = s.pos[1] + 2.7, z = s.pos[2] + 1.3; for (let i = 0; i < 14; i++) { const k = i * 0.45; bits.crumb(x, y, z, Math.cos(k) * 5, Math.sin(k) * 5 + 2, 2 + 3 * hash(i), 0.06 + 0.1 * hash(i + 5)); }
      for (let i = 0; i < 4; i++) bits.puff(x, y, z, (i - 1.5) * 2.4, 1, 1, 1.3, 0.5, 1);
    }
  };
  const blink = (late: number) => { const t = clock - blinkAt - late; return t < 0 ? 0 : t < 0.05 ? t / 0.05 : Math.max(0, 1 - (t - 0.05) / 0.11); };

  const pose = (s: BossState, dt: number, rocket?: V3): void => {
    const f = s.v, still = calm ? 0.25 : 1; clock += dt;
    // Between two phases the rules show one frame with an old act and a strange clock. The pose waits for the next frame.
    if (!first && (s.t > 1e6 || (act === "hurt" && s.act === act && s.stage >= 3 && s.t < 0.05 && last > 1))) { bits.update(dt); drops.update(dt); return; }
    if (s.act !== act || s.t < last - 0.05) begin(s); last = s.t;
    if (clock > blinkAt + 0.4) blinkAt = clock + 1.4 + 2.8 * hash(++blinks);
    const loose = f.loose ?? 0, over = s.act === "out", side = f.side ?? 0;

    // Who stands where.
    const order = f.order ?? 0, was = f.was ?? order, k = s.act === "shuffle" ? smooth(s.t / Math.max(0.05, s.len)) : over ? smooth(s.t / SOBS.stand) : 1;
    for (let i = 0; i < 4; i++) { const to = rowX(order, i), old = s.act === "shuffle" || over ? rowX(was, i) : to; xs[i] = old + (to - old) * k; cue.go[i] = to - old; slots[((k < 0.5 ? old : to) + 3) / 2] = i; }

    cue.t = s.t; cue.len = Math.max(0.05, s.len); cue.clock = clock; cue.stage = s.stage; cue.loose = loose; if (side) cue.side = side; cue.raise = raise.to(side, 0.07, dt);
    if (s.act === "sign") { cue.lock = f.locked ? Math.max(0, cue.lock) + dt : -1; cue.blind = f.shutL + f.shutR >= (s.stage === 0 ? 1 : 2); }
    cue.wetL = f.eyeL ?? 0; cue.wetR = f.eyeR ?? 0; cue.shutL = f.shutL ?? 0; cue.shutR = f.shutR ?? 0; cue.fake = (f.fake ?? 0) > 0; cue.angry = (f.angry ?? 0) > 0; cue.umbrella = f.umbrella ?? 0; cue.react = f.react ?? 0; cue.wrong = f.wrong ?? 0;
    poseAct(goal, s.act, cue); blendPose(now, from, goal, first ? 1 : smooth(s.t / intoTime(s.act))); const p = now;
    body.position.set(s.pos[0], s.pos[1], s.pos[2]);

    const sh = p.shake * 0.06 * still; for (let i = 0; i < 4; i++) stand(i, p, sh * Math.sin(clock * 61 + i * 2), sh * 0.5 * Math.sin(clock * 73 + i));
    floe.position.set(0, FLOOR, 0); floe.rotation.set(0, 0, p.floe + 0.006 * Math.sin(clock * 0.9) * still);

    // The eyes. Their places belong to the rules. The socket turns a little, the ball turns the rest.
    for (let i = 0; i < 2; i++) {
      const y = eyes[i], L = i === 0, lid0 = L ? p.L_lid : p.R_lid, ang = L ? p.L_ang : p.R_ang, size = EYE * (L ? p.L_big : p.R_big), g = L ? p.L_gaze : p.R_gaze, sit = L && loose >= 3 ? (s.act === "hurt" ? smooth((s.t - 0.1) / 0.52) : 1) : 0;
      y.at.set((L ? f.lx + p.L_x : f.rx + p.R_x) + sh * Math.sin(clock * 55 + i), L ? f.ly + p.L_y : f.ry + p.R_y, EYE_Z + (L ? p.L_z : p.R_z));
      if (over) y.at.y += 0.75 * p[L ? "B_y" : "S_y"];
      if (sit > 0) { on(0, EYE_SEAT, v); v.y += 1.3 * Math.sin(sit * Math.PI) * (s.act === "hurt" ? 1 : 0); y.at.lerp(v, sit); }
      if (rocket) aim.set(rocket[0], rocket[1], rocket[2]).sub(body.position); else aim.set(0, 2, 40); aim.sub(y.at);
      const lx = clamp(Math.atan2(aim.x, Math.abs(aim.z) + 0.1), -0.8, 0.8) * g + (L ? p.L_lookX : p.R_lookX), ly = clamp(Math.atan2(aim.y, Math.hypot(aim.x, aim.z)), -0.6, 0.6) * g + (L ? p.L_lookY : p.R_lookY);
      const gx = gaze[i * 2].to(clamp(lx, -1.1, 1.1), 0.03, dt), gy = gaze[i * 2 + 1].to(clamp(ly, -0.9, 0.9), 0.03, dt);
      // The stalk lags behind, so the head of the eye tilts when it moves.
      const speed = dt > 0 ? clamp((y.at.x - beforeEye[i]) / dt, -12, 12) : 0; beforeEye[i] = y.at.x; const tilt = first ? 0 : sway[i].to(-speed * 0.035, 260, 13, dt);
      y.turn.setFromEuler(e.set(-gy * 0.6, gx * 0.6, tilt, "YXZ")); y.socket.position.copy(y.at); y.socket.quaternion.copy(y.turn); y.socket.scale.setScalar(size);
      y.ball.position.copy(y.at); y.ball.quaternion.copy(y.turn).multiply(q.setFromEuler(e.set(-gy * 0.5, gx * 0.5, 0, "YXZ"))); y.ball.scale.setScalar(size);
      const shut = over ? 0 : blink(i ? 0.05 + 0.12 * hash(blinks) : 0), lid = clamp(Math.max(lid0, shut), 0, 1), low = clamp(Math.max(L ? p.L_low : p.R_low, shut * 0.9), 0, 1), slant = y.side * ang * 0.62 * (1 - 0.7 * lid);
      y.up.position.copy(y.at); y.up.scale.setScalar(size); y.down.position.copy(y.at); y.down.scale.setScalar(size);
      y.up.quaternion.copy(y.turn).multiply(q.setFromEuler(e.set(-0.73 + 1.6 * lid - gy * 0.2 * (1 - lid), 0, slant, "ZXY"))); y.down.quaternion.copy(y.turn).multiply(q.setFromEuler(e.set(0.56 - 0.91 * low, 0, -slant * 0.3, "ZXY")));
      // Its stalk goes up behind the lamp and into it from the back.
      on(y.on, L ? TOP.B : TOP.S, a); b.set(0, 0, -0.84 * size).applyQuaternion(y.turn).add(y.at); const far = a.distanceTo(b); ta.copy(Y).applyQuaternion(body4[y.on].still[2].turn).multiplyScalar(far * 0.45); tb.set(0, 0.55, 0.45).applyQuaternion(y.turn).multiplyScalar(far * 0.5);
      if (sit > 0 && s.act === "hurt" && s.t < 0.62) { b.copy(a).add(v.set(0.5 * Math.sin(s.t * 24), 1.0 - s.t, 0.3)); tb.set(0.3 * Math.cos(s.t * 24), 0.3, 0.3); } // cut: the rest of the stalk whips around
      lay(y.neck, a, ta, b, tb);
    }

    // The nose. After the first cut its stalk is short and has a bandage.
    const mended = loose >= 1, flying = act === "hurt" && s.stage === 1 && s.t < 0.62; on(1, TOP.O, a);
    if (mended && !flying) { v.set(p.noseX * 0.6 - 0.32, 0.98 + 0.03 * Math.sin(clock * 3), 0.3).applyQuaternion(body4[1].still[2].turn).add(a); noseAt.copy(v); } else noseAt.set(xs[1] + p.noseX, p.noseY + (over ? p.O_y : 0), p.noseZ);
    if (flying) { const u = s.t / 0.62; noseAt.set(xs[1] + 1.1 * Math.sin(u * Math.PI), 3.9 + 5.2 * u - 7.6 * u * u, 1.4); }
    if (first) { nose[0].set(noseAt.x); nose[1].set(noseAt.y); nose[2].set(noseAt.z); }
    const quick = s.act === "stuck" || flying ? 900 : 420, soft = s.act === "stuck" || flying ? 44 : 19; noseAt.set(nose[0].to(noseAt.x, quick, soft, dt), nose[1].to(noseAt.y, quick, soft, dt), nose[2].to(noseAt.z, quick, soft, dt));
    const nb = 1.12 * p.noseBig; noseBone.position.copy(noseAt); noseBone.scale.setScalar(nb); way.copy(noseAt).sub(a).normalize().lerp(Y, 0.5).normalize(); noseBone.quaternion.setFromUnitVectors(Y, way); if (flying) noseBone.quaternion.multiply(q.setFromAxisAngle(v.set(1, 0, 0), s.t * 11));
    b.set(0, -0.47 * nb, 0).applyQuaternion(noseBone.quaternion).add(noseAt); { const far = a.distanceTo(b); ta.copy(Y).applyQuaternion(body4[1].still[2].turn).multiplyScalar(far * 0.4); tb.copy(way).multiplyScalar(far * 0.4); }
    if (flying) { b.copy(a).add(v.set(0.4 * Math.sin(s.t * 26), 0.9, 0.2)); tb.set(0.4 * Math.cos(s.t * 26), 0.2, 0); }
    lay(chains.nose, a, ta, b, tb); { const o = chains.nose.bones[2]; wrap.position.copy(o.position); wrap.quaternion.copy(o.quaternion); wrap.scale.setScalar(mended && !flying ? 1.35 : 0); }

    // Cables between neighbours. The third one is cut in the second stage, and hangs down from then on.
    const cut2 = loose >= 2;
    for (let i = 0; i < 3; i++) {
      const c = links[i], l = slots[i], r = slots[i + 1];
      if (i === 2 && cut2) { on(2, HOLD.S[1], a, true); const u = act === "hurt" && s.stage === 2 ? s.t : 9, d = Math.exp(-u * 3); b.set(a.x + 0.45 + 0.7 * d * Math.sin(u * 20), Math.max(FLOOR + 0.12 + body4[2].foot.y - FLOOR, a.y - 0.75 + 1.6 * d * Math.cos(u * 16)), a.z + 0.35 + 0.08 * Math.sin(clock * 2)); ta.set(0.5, -0.1, 0.3); tb.set(0.35, -0.12, 0.1); lay(c, a, ta, b, tb, p.arms); continue; }
      const loop = i === 2 ? p.loop : 0;
      on(l, HOLD[body4[l].name][1], a, act !== "idle" || body4[l].name !== "O"); on(r, HOLD[body4[r].name][0], b, body4[r].name !== "O"); const far = a.distanceTo(b), sag = Math.max(0.15, 0.75 - far * 0.35);
      ta.set(far * 0.3, -sag, 0.28); tb.set(far * 0.3, sag, -0.28);
      if (loop > 0.01) { on(3, CORD, w); b.lerp(w, smooth(loop)); v.set(xs[3], 3.6, 1.15).sub(a).multiplyScalar(1); v.x = xs[3] - 0.75 - a.x; ta.lerp(v, loop); v.set(b.x - (xs[3] + 0.8), b.y - 3.6 - 0.3 * Math.sin(clock * 38) * 0.2, b.z - 1.15); tb.lerp(v, loop); }
      lay(c, a, ta, b, tb, p.arms * (loop > 0.01 ? 1 : 1 - smooth((far - 2.2) / 0.9))); // too far apart: they let go
    }

    // The swords, and the arms that hold them.
    for (const o of swords) {
      const L = o.side < 0, l = slots[L ? 0 : 3], big = (o.size += ((o.side === side && act !== "idle" ? 1.42 : 1.12) - o.size) * Math.min(1, dt * 14)), lean = L ? p.wL_a : p.wR_a, tip = L ? p.wL_t : p.wR_t; o.bone.position.set((L ? p.wL_x : p.wR_x) + sh * Math.sin(clock * 67), L ? p.wL_y : p.wR_y, L ? p.wL_z : p.wR_z);
      o.bone.quaternion.setFromEuler(e.set(tip, 0, o.side * lean, "ZXY")); on(l, SHOULDER[body4[l].name][L ? 0 : 1], a); o.bone.scale.setScalar(big); b.set(0, -0.02, -0.46 * big).applyQuaternion(o.bone.quaternion).add(o.bone.position); const far = a.distanceTo(b);
      ta.set(o.side * far * 0.4, -0.35, 0.1); tb.set(0, 0, far * 0.35).applyQuaternion(o.bone.quaternion); lay(o.arm, a, ta, b, tb, p.arms);
    }

    // The tiny umbrella. It stands on the nose.
    const open = clamp(p.umbrella, 0, 1), us = open < 0.02 ? 0 : 1.7 * Math.min(1, open * 4); q.setFromEuler(e.set(0.12, 0, 0.12 * Math.sin(clock * 5), "XYZ")); v.set(0, 0.34 * nb + 0.76 * us, 0).applyQuaternion(q).add(noseAt);
    stick.position.copy(v); stick.quaternion.copy(q); stick.scale.setScalar(us); canopy.position.copy(v); canopy.quaternion.copy(q); const flat = 0.2 + 0.8 * open; canopy.scale.set(us * flat, us * (1.5 - 0.5 * open), us * flat);

    // Light on the creature.
    const L = lettersLook; L.uLamps.value.set(clock, p.lamps, p.all, p.alarm); const g = cue.lock >= 0 && act === "sign" && !cue.blind ? (cue.lock * 1.7) % 1.25 : -1; L.uGlint.value.set(side < 0 ? g : -1, side > 0 ? g : -1);
    const cut = s.stage === 0 ? chains.nose : s.stage === 1 ? chains.linkC : chains.eyeL; L.uCut.value.set(cut.first, cut.first + JOINTS - 1, act === "stuck" ? p.cut : 0);
    const sw = parts.swoosh; sw.visible = act === "slash" && p.swoosh > 0.01;
    if (sw.visible) { const d = side < 0 ? -1 : 1, u = p.sweep; sw.material.uniforms.uCurve.value.set(u * 1.05, p.swoosh * (calm ? 0.45 : 0.9)); sw.position.set(d * 0.9, -0.6, 1.5 + 5.5 * u); sw.scale.set(d * 7.6, 7.6, 7.6); sw.rotation.set(0, 0, d * 0.1); }

    loosen(s, dt); first = false; bits.update(dt); drops.update(dt);
  };

  /** Ice chips, steam, and water. */
  const loosen = (s: BossState, dt: number) => {
    const X = s.pos[0], G = s.pos[1] + FLOOR, Z = s.pos[2], p = now, side = s.v.side < 0 ? -1 : 1;
    if (act === "slash" && cue.blind && !struck && s.t / s.len > 0.48) { struck = true; chips(X + side * 4.2, G + 0.5, Z + 1.3, 16, 4.5); }
    if (act === "stuck") { const n = Math.floor((s.t % 1.35) / 0.45) + 3 * Math.floor(s.t / 1.35); if (n > tugs) { tugs = n; chips(X + side * 4.2, G + 0.5, Z + 1.3, 4, 2.4); } }
    if (act === "hurt" && !landed && s.t > 0.62) { landed = true; chips(X + xs[s.stage === 1 ? 1 : s.stage === 2 ? 3 : 0], G + 0.15, Z + 0.8, 10, 3); }
    if (act === "out" && !landed && s.t > SOBS.stand - 0.03) { landed = true; for (let i = 0; i < 4; i++) chips(X + xs[i], G + 0.15, Z + 0.8, 6, 2.6); }
    if (act === "shuffle" && !landed && s.t > s.len * 0.9) { landed = true; for (let i = 0; i < 4; i++) if (cue.go[i] < 0) chips(X + xs[i], G + 0.12, Z + 0.7, 4, 2.2); }
    if (dt <= 0) return;
    if (cue.angry && act !== "out" && act !== "hurt") { steam += dt * 7; if (steam > 1) { steam = 0; const i = Math.floor(hash(clock) * 4); on(i, CROWN[LETTERS[i]], v); bits.puff(v.x + X, v.y + s.pos[1], v.z + Z, (hash(clock * 3) - 0.5) * 1.5, 2.6, 0.4, 1.7, 0.8, 1); } }
    if (p.tears > 0.02) {
      // Two fountains, one from each eye, like a lawn sprinkler in a cartoon.
      drip += dt * 62 * p.tears * (calm ? 0.5 : 1);
      while (drip > 1) { drip--; const y = eyes[hash(clock * 13 + drip) > 0.5 ? 1 : 0], d = hash(clock * 29 + drip) > 0.5 ? 1 : -1, sob = 0.75 + 0.35 * Math.abs(Math.sin(cue.t * 6.2 + y.on * 0.7)), r = hash(clock * 41 + drip); drops.drop(X + y.at.x + d * 0.42, s.pos[1] + y.at.y + 0.15, Z + y.at.z + 0.35, d * (2.0 + 1.1 * r) * sob, (5.0 + 1.4 * r) * sob, 0.9, 0.10 + 0.07 * r, 1.25); }
    } else {
      drip += dt * 7 * (cue.wetL + cue.wetR + 6 * Math.max(0, cue.umbrella - 0.3)) * (act === "hurt" ? 0 : 1);
      while (drip > 1) {
        drip--; const r = hash(clock * 41 + drip), um = cue.umbrella > 0.3 && r < 0.85;
        if (um) { const k = r * 40; drops.drop(X + canopy.position.x + Math.cos(k) * 1.0, s.pos[1] + canopy.position.y + 0.15, Z + canopy.position.z + Math.sin(k) * 1.0, Math.cos(k) * 1.6, 0.8, Math.sin(k) * 1.6, 0.09, 0.9); }
        else { const y = eyes[hash(clock * 7 + drip) * (cue.wetL + cue.wetR) > cue.wetL ? 1 : 0]; drops.drop(X + y.at.x + (r - 0.5) * 0.7, s.pos[1] + y.at.y - 0.5, Z + y.at.z + 0.35, (r - 0.5) * 0.6, -0.5, 0.2, 0.10 + 0.05 * r, 0.8); }
      }
    }
  };

  return { root, pose, setCalm(o) { calm = o; }, dispose() { parts.dispose(); bits.dispose(); drops.dispose(); root.removeFromParent(); } };
}
