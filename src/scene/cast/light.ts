/**
 * Boss 10, the old traffic light in its racing tyre. Yellow warns, in red nobody may move, in green one can hit its green lamp. A mirror ball in the red lamp sends the flash back.
 *
 *   await loadLight(tier);               while the place loads
 *   const light = createLight();         scene.add(light.root) once, and leave root where it is: pose() moves the body itself
 *   light.pose(state.boss, dt, rocket)   every frame. `boss.pos` is the ground under it
 *   light.glow                           the light that it throws on the world: place, colour, power. The world puts it into one of its spots
 *   light.seats, light.acts              three children in `out` and `friend`. The world draws them
 *   light.red, light.eye, light.green    places in the world after pose(): where the mirror ball goes, and the two targets
 *
 * Every field in `boss.v` may be missing. light-pose.ts says what each act looks like, this file puts it on the bones.
 */
import { Color, Euler, Group, Matrix4, Quaternion, Vector3, type Bone } from "three";
import type { BossState, Tier, V3 } from "../../contract.ts";
import { bossFiles, bossMaterial, bossMesh, clamp, hash, Lag, smooth, Spring, type BossActor } from "./boss-kit.ts";
import { createBits } from "./egg-bits.ts";
import type { KidAct } from "./kids.ts";
import { createLightBits, LIGHT_GLSL, lightLook } from "./light-bits.ts";
import { CROSS, intoTime, POSE, poseAct, type Cue } from "./light-pose.ts";

const store = bossFiles("light");
export const loadLight = (tier: Tier, from?: string): Promise<void> => store.load(tier, from);
export const freeLight = store.free;
export type LightActor = BossActor & { red: Vector3; eye: Vector3; green: Vector3; glow: { at: Vector3; color: Color; power: number }; seats: Matrix4[]; acts: KidAct[] };

type Shape = { red: V3; eye: V3; green: V3; tash: V3; shoulder: V3; top: number; floor: number; pole: number[]; arm: number; joints: number };
export const SIZE = 1.2;
/** Between the end of one flash and the start of the next one, in seconds. A faster one is not shown. */
const PAUSE = 1, /** 1 / the shortest time for up or down. */ FADE = 4, KID = 3.2, CAR = 1.25;
const /** The case bends between its two joints: from here to there. */ LOW = 3.55, HIGH = 6.35, UP = 4.97, Z = new Vector3(0, 0, 1);

export function createLight(): LightActor {
  const files = store.now(); if (!files) throw new Error("Call loadLight(tier) before createLight()");
  const H = files.head as unknown as Shape, parts = bossMesh("light", files, bossMaterial("light", files, lightLook, LIGHT_GLSL)), J = parts.joint, bits = createBits("#7a5a38", "#f4d8a8"), fx = createLightBits(), root = new Group(), place = new Group(); root.name = "light boss"; place.add(parts.mesh); root.add(place, bits.group, fx.mesh);
  const now = POSE.fresh(), from = POSE.fresh(), goal = POSE.fresh(), cue: Cue = { t: 0, len: 1, clock: 0, stage: 0, show: -1, side: 1, caught: 0, lie: 0, react: 0, wrong: 0, free: 1 };
  let act = "", last = 0, clock = 0, calm = false, first = true, blinkAt = 1.5, blinks = 0, puff = 0, facing = 1, flashed = -9, shown = 0, flashing = false, dark = false; const glow = { at: new Vector3(), color: new Color(), power: 0 }, seats = [new Matrix4(), new Matrix4(), new Matrix4()], acts: KidAct[] = ["idle", "idle", "idle"], car = parts.joint("car");
  const free = new Lag(), spot = [new Lag(), new Lag()], eyes = [new Lag(), new Lag()], turn = new Lag(), side = new Lag(), tipX = new Spring(), tashS = new Spring(), redAt = new Vector3(), eyeAt = new Vector3(), greenAt = new Vector3(), world = [redAt, eyeAt, greenAt];

  // Scratch. Nothing is made while the game runs.
  const e = new Euler(), q = new Quaternion(), qTop = new Quaternion(), qLow = new Quaternion(), qUp = new Quaternion(), qMid = new Quaternion(), qYaw = new Quaternion(), v = new Vector3(), w = new Vector3(), a = new Vector3(), low = new Vector3(), up = new Vector3(), old = new Vector3(), old2 = new Vector3(), S = new Vector3(), E = new Vector3(), W = new Vector3(), m = new Matrix4(), line = Array.from({ length: H.joints }, () => new Vector3()), joints = H.pole.map(() => new Vector3()), SEG = H.arm / (H.joints - 1);
  const body = J("body"), pole = H.pole.map((_, i) => J(`p${i}`)), lowB = J("low"), upB = J("up"), redB = J("red"), greenB = J("green"), hoodR = J("hoodR"), hoodG = J("hoodG"), hoodE = J("hoodE"), eye = J("eye"), lidU = J("lidU"), lidD = J("lidD"), tash = [J("tashL"), J("tashR")], hat = J("hat"), tip = J("tip"), ball = J("ball"), hand = [J("handL"), J("handR")], fing = [J("fingL"), J("fingR")], thumb = [J("thumbL"), J("thumbR")], arm = [1, 0].map((h) => Array.from({ length: H.joints }, (_, i) => J(`a${h}_${i}`))), FING = parts.rest.get("fingR")!.clone(), THUMB = parts.rest.get("thumbR")!.clone(), TIP = parts.rest.get("tip")!.clone();
  /** A point on the case, which bends like rubber. The turn there goes to qMid. */
  const onCase = (o: Vector3, x: number, y: number, z: number) => { const t = smooth((y - LOW) / (HIGH - LOW)); w.set(x, y - UP, z).applyQuaternion(qUp).add(up); o.set(x, y - H.floor, z).applyQuaternion(qLow).add(low).lerp(w, t); qMid.copy(qLow).slerp(qUp, t); return o; };
  const put = (b: Bone, p: V3, dz = 0) => { onCase(b.position, p[0], p[1], p[2] + dz); b.quaternion.copy(qMid); };

  const pose = (s: BossState, dt: number, rocket?: V3): void => {
    const f = s.v ?? {}, time = s.t, quick = first ? 9 : dt, k3 = quick > 1 ? 0 : dt, P = s.pos; clock += dt;
    if (!first && time > 1e6) { bits.update(dt); return; } // one strange frame between two phases
    if (s.act !== act || time < last - 0.05) { POSE.copy(from, now); if (s.act === "idle") cue.show++; act = s.act; } last = time; if (clock > blinkAt + 0.4) blinkAt = clock + 1.8 + 2.4 * hash(++blinks);
    const gx = spot[0].to(f.tx ?? (rocket ? rocket[0] - P[0] : 0), 0.05, quick), gy = spot[1].to(f.ty ?? (rocket ? rocket[1] - P[1] : 4), 0.05, quick), still = calm ? 0.25 : 1;
    if (act !== "red" && act !== "green" && (first ? gx !== 0 : Math.abs(gx) > 1.0)) facing = Math.sign(gx);
    cue.t = time; cue.len = Math.max(0.05, s.len || 1); cue.clock = clock; cue.stage = s.stage ?? 0; cue.side = facing; cue.caught = clamp(f.caught ?? 0); cue.lie = (f.lie ?? 0) > 0.5 ? 1 : 0; cue.react = f.react ?? 0; cue.wrong = clamp(f.wrong ?? 0); cue.free = clamp(free.to(cue.wrong > 0 && cue.react ? 0 : 1, 0.06, quick));
    poseAct(goal, act, cue); POSE.blend(now, from, goal, first ? 1 : smooth(time / intoTime(act))); const p = now, sh = p.shake * 0.035 * still;

    const to = clamp(Math.atan2(gx, -P[2]), -0.6, 0.6) * 0.8, sd = side.to(facing, 0.12, quick), yaw = turn.to(to * p.face, 0.10, quick) + p.yaw * (act === "intro" ? 1 : sd * sd);
    qYaw.setFromEuler(e.set(0, yaw, 0)); place.position.set(P[0] + p.x, P[1] + p.y, P[2] + p.z); place.quaternion.copy(qYaw); place.scale.setScalar(SIZE); place.updateMatrix();

    // The tyre is soft. The leg folds like a spring and leans.
    const flat = 1 - 0.28 * clamp(p.squash, -0.6, 1); body.position.set(0, 0, 0); body.scale.set(1 / Math.sqrt(flat), flat, 1 / Math.sqrt(flat)); const seg = [p.fold, -p.fold * 1.15, p.fold * 0.30], lean = [0.35, 0.75, 1.0], angle = (k: number, o: Quaternion) => o.setFromEuler(e.set(p.bendZ * lean[k] + 0.35 * seg[k], 0, -(p.bendX * lean[k] + seg[k] * -facing * 0.8), "XYZ"));
    joints[0].set(0, H.pole[0] * flat, 0); for (let i = 0; i < 3; i++) { angle(i, q); joints[i + 1].set(0, (H.pole[i + 1] - H.pole[i]) * p.tall, 0).applyQuaternion(q).add(joints[i]); if (i === 0) { pole[0].quaternion.identity().slerp(q, 0.5); qTop.copy(q); } else { pole[i].quaternion.copy(qTop).slerp(q, 0.5); qTop.copy(q); } }
    for (let i = 0; i < 4; i++) { pole[i].position.copy(joints[i]); pole[i].scale.set(1, p.tall, 1); }
    qLow.setFromEuler(e.set(p.bendZ * 0.55 + p.tiltZ, 0, -(p.bendX * 0.55 + p.tiltX) + 0.03 * Math.sin(clock * 63) * p.shake * still, "XYZ")); pole[3].quaternion.copy(qTop).slerp(qLow, 0.6); qUp.copy(qLow).multiply(q.setFromEuler(e.set(p.curlZ, 0, -p.curlX, "XYZ"))); low.copy(joints[3]); low.x += sh * Math.sin(clock * 71); low.y += sh * Math.sin(clock * 57) - 0.03; up.set(0, (UP - H.floor) * (0.5 + 0.5 * p.tall), 0).applyQuaternion(qLow).add(low); lowB.position.copy(low); lowB.quaternion.copy(qLow); upB.position.copy(up); upB.quaternion.copy(qUp);

    // Lamps, hoods, eye.
    put(redB, H.red); put(greenB, H.green); greenB.scale.setScalar(1 + 0.14 * clamp(p.puff)); put(hoodR, H.red); put(hoodG, H.green); hoodG.scale.setScalar(1 + 0.14 * clamp(p.puff)); hoodG.quaternion.multiply(q.setFromEuler(e.set(-0.30 * p.puff, 0, 0))); hoodR.quaternion.multiply(q.setFromEuler(e.set(-0.34 * clamp(p.red), 0, 0)));
    const bt = clock - blinkAt, blink = bt < 0 ? 0 : bt < 0.05 ? bt / 0.05 : Math.max(0, 1 - (bt - 0.05) / 0.12), shut = clamp(Math.max(p.lid, blink)), lo = clamp(Math.max(p.low, blink * 0.6)); put(eye, H.eye, 0.35 * (p.eye - 1)); lidU.position.copy(eye.position); lidD.position.copy(eye.position); lidU.quaternion.copy(qMid); lidD.quaternion.copy(qMid); for (const o of [eye, lidU, lidD]) o.scale.setScalar(p.eye);
    if (rocket) v.set(rocket[0], rocket[1], rocket[2]).applyMatrix4(m.copy(place.matrix).invert()).sub(eye.position).applyQuaternion(q.copy(qMid).invert()); else v.set(0, 0, 10);
    const lx = eyes[0].to(clamp(Math.atan2(v.x, Math.max(0.5, v.z)) * p.gaze + p.lookX * 0.6, -0.62, 0.62), 0.03, quick), ly = eyes[1].to(clamp(Math.atan2(v.y, Math.max(0.5, Math.hypot(v.x, v.z))) * p.gaze + p.lookY * 0.5, -0.5, 0.5), 0.03, quick); eye.quaternion.multiply(q.setFromEuler(e.set(-ly, lx, 0, "YXZ")));
    lidU.quaternion.multiply(q.setFromEuler(e.set(-0.80 + 1.45 * shut - 0.2 * ly * (1 - shut), 0, 0))); lidD.quaternion.multiply(q.setFromEuler(e.set(0.62 - 0.85 * lo, 0, 0))); put(hoodE, [H.eye[0], H.eye[1] + 0.10 * p.hood, 0.52]); hoodE.quaternion.multiply(q.setFromEuler(e.set(-0.55 * p.hood, 0, p.hoodRoll)));

    // The moustache is a broom: its ends come late.
    const tw = tashS.to(p.tash, 260, 11, k3); if (first) tashS.set(p.tash); for (let i = 0; i < 2; i++) { const sg = i ? 1 : -1; put(tash[i], [0, H.tash[1] + 0.05 * p.puff, H.tash[2]]); tash[i].quaternion.multiply(q.setFromEuler(e.set(-0.15 * p.puff, 0, sg * 0.42 * tw))); }
    // The cone sits on top, and its tip is soft.
    onCase(hat.position, 0, H.top + 0.20, 0); hat.position.add(v.set(0, p.hatUp, 0).applyQuaternion(qUp)); hat.quaternion.copy(qUp).multiply(q.setFromEuler(e.set(0, 0, -p.hatRoll))); hat.position.add(v.set(-0.80 * (1 - Math.cos(p.hatRoll)) * Math.sign(p.hatRoll), 0.85 * Math.abs(Math.sin(p.hatRoll)), 0).applyQuaternion(qUp));
    v.copy(hat.position).applyMatrix4(place.matrix).sub(old); if (first || dt <= 0) v.set(0, 0, 0); else v.divideScalar(dt); old.copy(hat.position).applyMatrix4(place.matrix); const bend = tipX.to(clamp(-v.x * 0.10, -0.7, 0.7) + p.hatTip, 130, 6, k3); tip.position.copy(TIP).applyQuaternion(hat.quaternion).add(hat.position); tip.quaternion.copy(hat.quaternion).multiply(q.setFromEuler(e.set(0, 0, -bend)));

    // Arms of rubber, from the shoulder over a soft elbow to the wrist.
    for (let i = 0; i < 2; i++) {
      const sg = i ? 1 : -1, g = i ? [p.Rx, p.Ry, p.Rz, p.Rr, p.Rp, p.Rw, p.Rc, p.Rs] : [p.Lx, p.Ly, p.Lz, p.Lr, p.Lp, p.Lw, p.Lc, p.Ls]; onCase(S, H.shoulder[0] * sg, H.shoulder[1], H.shoulder[2]); W.set(sg * g[0], g[1], g[2]).add(S); const slack = Math.max(0, H.arm + 0.3 - W.distanceTo(S)); E.copy(S).lerp(W, 0.5); E.x += sg * (0.25 + slack * 0.75); E.y -= 0.15 + slack * 0.35; E.z += 0.15 * g[2] - 0.1;
      for (let k = 0; k < H.joints; k++) { const u = k / (H.joints - 1), n = 1 - u; line[k].copy(S).multiplyScalar(n * n).addScaledVector(E, 2 * n * u).addScaledVector(W, u * u); }
      const list = arm[i]; old2.set(sg * 0.5, -0.866, 0); qTop.setFromAxisAngle(Z, sg * -2.618); for (let k = 0; k < H.joints; k++) { const n = k === 0 || k === H.joints - 1 ? 1 : 2; v.copy(line[Math.min(H.joints - 1, k + 1)]).sub(line[Math.max(0, k - 1)]); const l = Math.max(1e-4, v.length()); v.divideScalar(l); list[k].position.copy(line[k]); /* The turn is carried along the arm, so that it never twists. */ qTop.premultiply(q.setFromUnitVectors(old2, v)); old2.copy(v); list[k].quaternion.copy(qTop); list[k].scale.set(1, l / n / SEG, 1); }
      hand[i].position.copy(W); hand[i].quaternion.setFromEuler(e.set(0, 0, -sg * g[3])).multiply(q.setFromEuler(e.set(g[4], 0, 0))).multiply(q.setFromEuler(e.set(0, sg * Math.PI * g[5], 0))); hand[i].scale.setScalar(g[7]);
      fing[i].position.copy(FING).multiplyScalar(g[7]).applyQuaternion(hand[i].quaternion).add(W); fing[i].quaternion.copy(hand[i].quaternion).multiply(q.setFromEuler(e.set(1.9 * g[6], 0, 0))); fing[i].scale.setScalar(g[7]); a.copy(THUMB).multiplyScalar(g[7]); a.x *= sg; thumb[i].position.copy(a).applyQuaternion(hand[i].quaternion).add(W); thumb[i].quaternion.copy(hand[i].quaternion).multiply(q.setFromEuler(e.set(0.5 * Math.max(0, g[6]), sg * 0.9 * Math.max(0, g[6]), -sg * 0.5 * Math.max(0, g[6])))); thumb[i].scale.setScalar(g[7]);
    }
    if (p.ball > 0.01) { put(ball, H.red, 0.62); ball.scale.setScalar(1.08 * p.ball); ball.quaternion.multiply(q.setFromEuler(e.set(0, clock * 2, 0.35))); } else ball.scale.setScalar(0.0001);

    // Places in the world, lamps, flash.
    onCase(redAt, H.red[0], H.red[1], H.red[2] + 0.25).applyMatrix4(place.matrix); onCase(eyeAt, H.eye[0], H.eye[1], H.eye[2] + 0.75).applyMatrix4(place.matrix); onCase(greenAt, H.green[0], H.green[1], H.green[2] + 0.25).applyMatrix4(place.matrix);
    // Safe for the eyes, whatever the rules do: never faster than a quarter of a second up or down, and a pause between two.
    let want = clamp(p.flash); if (want > 0.01) { if (!flashing && !dark) { if (clock - flashed < PAUSE) dark = true; else flashing = true; } if (dark) want = 0; } else flashing = dark = false; shown = first ? want : shown + clamp(want - shown, -dt * FADE, dt * FADE); if (shown > 0.01) flashed = clock; const flash = shown * (calm ? 0.6 : 1); lightLook.uSoft.value = calm ? 1 : 0; lightLook.uLamp.value.set(Math.max(0, p.red), Math.max(0, p.amber), Math.max(0, p.green), flash); fx.lamps[0].set(redAt.x, redAt.y, redAt.z, p.red); fx.lamps[1].set(eyeAt.x, eyeAt.y, eyeAt.z, p.amber); fx.lamps[2].set(greenAt.x, greenAt.y, greenAt.z, p.green); fx.watch.value = clamp(p.watch); fx.bang.value = act === "mirror" ? flash : 0; fx.to.set(P[0] + gx, P[1] + gy, rocket ? rocket[2] : 0, act === "mirror" ? 0 : flash);
    fx.ground.set(place.position.x, P[1] + 0.03, place.position.z + 0.2, 1 - 0.4 * clamp(p.y)); hat.getWorldPosition(v); v.copy(hat.position).applyMatrix4(place.matrix); fx.head.set(v.x, v.y + 0.9, v.z, clamp(p.dizzy)); crossing(P, m.copy(place.matrix).invert());
    glow.color.setRGB(1.9 * Math.max(0, p.red) + 0.1 * p.green + 1.8 * p.amber + 1.6 * flash, 0.1 * p.red + 1.2 * p.green + 0.95 * p.amber + 1.4 * flash, 0.05 * p.red + 0.3 * p.green + 0.05 * p.amber + 1.2 * flash); glow.power = Math.min(1.6, Math.max(0, p.red) + Math.max(0, p.amber) + Math.max(0, p.green) + flash); const top = p.red + flash, sum = Math.max(0.001, top + p.amber + p.green); glow.at.set(0, 0, 0).addScaledVector(redAt, top / sum).addScaledVector(eyeAt, p.amber / sum).addScaledVector(greenAt, p.green / sum); if (glow.power < 0.01) glow.at.copy(eyeAt);
    if (dt > 0) { puff += dt * 26 * p.dust * (calm ? 0.5 : 1); if (act === "out" && p.dip > 0.4 && clock % 0.05 < dt) bits.puff(P[0] + 4.7 + (hash(clock) - 0.5) * 3, P[1] + 0.3, P[2] + 0.6, (hash(clock * 3) - 0.5) * 5, 0.8, 1, 1.6, 0.8, 0); while (puff > 1) { puff--; const r = hash(clock * 13 + puff), an = r * 6.28; bits.puff(place.position.x + Math.cos(an) * 1.2, P[1] + 0.25, place.position.z + 0.8, Math.cos(an) * 3, 0.8, 0.8, 1.4, 0.7, 0); if (r > 0.4) bits.crumb(place.position.x + Math.cos(an), P[1] + 0.2, place.position.z + 0.8, Math.cos(an) * 4, 2 + 2 * r, 1, 0.08 + 0.08 * r); } }
    bits.update(dt); first = false;
  };
  /** The farewell: the first car that ever stopped, and three children who cross in front of it. */
  const crossing = (P: V3, back: Matrix4) => {
    const p = now; fx.zebra.set(P[0] + 0.6, P[1], P[2] + 3.4, clamp(p.zebra)); if (p.car > 0.004) { const far = 1 - p.car; v.set(P[0] + 4.7 + 3.5 * far, P[1] + 0.35 * clamp(p.honk), P[2] - 1.2 - 34 * far).applyMatrix4(back); car.position.copy(v); car.quaternion.copy(qYaw).invert().multiply(q.setFromEuler(e.set(0.16 * p.dip, -0.10 - 0.10 * far, 0.02 * Math.sin(clock * 31)))); car.scale.setScalar(CAR); car.scale.y *= 1 - 0.10 * p.dip + 0.10 * clamp(p.honk); } else car.scale.setScalar(0.0001);
    const t = act === "out" ? last : 99, C = CROSS; for (let i = 0; i < 3; i++) {
      const come = clamp(p.kids * 1.4 - i * 0.2), w_ = clamp(p.walk * 1.35 - i * 0.175); if (p.kids < 0.001 || come <= 0) { seats[i].makeScale(0, 0, 0); continue; } const go = 1 - smooth(come), walk = w_ > 0 && w_ < 1, start = -4.6 - 1.7 * i, goal = i === 2 ? 1.75 : 7.9 - 1.7 * i, hop = (come < 1 ? Math.abs(Math.sin(come * 9)) : 0) + (walk ? Math.abs(Math.sin(w_ * (i === 2 ? 12 : 19) + i)) : 0);
      v.set(P[0] + start - 9 * go + (goal - start) * w_, P[1] + 0.55 * hop, P[2] + 3.3 + 0.35 * (i - 1)); q.setFromEuler(e.set(0, walk || come < 1 ? 1.15 : w_ <= 0 ? 0.45 : i === 2 ? -0.5 : -0.35, 0)); seats[i].compose(v, q, a.setScalar(KID)); acts[i] = come < 1 ? "idle" : w_ <= 0 ? (t < C.yellow ? "wave" : "idle") : walk ? "idle" : t < C.end + 1 || (i + Math.floor(clock / 2.4)) % 3 === 0 ? "cheer" : "wave";
    }
  };
  parts.mesh.onBeforeRender = (_r, _s, camera) => { for (let i = 0; i < 3; i++) lightLook.uLampAt.value[i].copy(world[i]).applyMatrix4(camera.matrixWorldInverse); };
  return { root, pose, red: redAt, eye: eyeAt, green: greenAt, glow, seats, acts, setCalm(on) { calm = on; }, dispose() { parts.dispose(); bits.dispose(); fx.dispose(); root.removeFromParent(); } };
}
