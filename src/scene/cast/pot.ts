/**
 * Boss 9, the iron pot on two hen's legs. It presses, its hat jumps, and three dumplings fly to marked places. Water on its fire makes it cold, and then its hat falls off.
 *
 *   await loadPot(tier);                 while the place loads
 *   const pot = createPot();             scene.add(pot.root) once, and leave root where it is: pose() moves the body itself
 *   pot.pose(state.boss, dt, rocket)     every frame. `boss.pos` is the ground under it
 *   pot.fire, pot.soup, pot.dumplings    places in the world after pose(): the target of the water, the target when it is open, and what flies
 *   pot.seats                            three places for children in `out` and `friend`. The world draws them, `pot.acts` says what they do
 *
 * Every field in `boss.v` may be missing. pot-pose.ts says what each act looks like, this file puts it on the bones.
 */
import { Euler, Group, Matrix4, Quaternion, Vector3, type Bone } from "three";
import type { BossState, Tier, V3 } from "../../contract.ts";
import { bossFiles, bossMaterial, bossMesh, clamp, hash, Lag, smooth, Spring, type BossActor } from "./boss-kit.ts";
import { createBits } from "./egg-bits.ts";
import type { KidAct } from "./kids.ts";
import { createPotBits, POT_GLSL, potLook } from "./pot-bits.ts";
import { FAREWELL, intoTime, LANDS, LAUNCH, POSE, poseAct, type Cue } from "./pot-pose.ts";

const store = bossFiles("pot");
export const loadPot = (tier: Tier, from?: string): Promise<void> => store.load(tier, from);
export const freePot = store.free;
export type PotActor = BossActor & { fire: Vector3; soup: Vector3; dumplings: Vector3[]; /** Children: on the hat, on the ground, and the cook on the handle. No size: nobody is there. */ seats: Matrix4[]; acts: KidAct[] };

type Shape = { rim: number; seat: number; eye: V3; beak: V3; wing: V3; hip: V3; leg: [number, number]; hang: number };
export const SIZE = 1.34;
/** The bottom of the belly above the ground when it stands. */
const STAND = 2.42, SOLE = 0.16, ASIDE = 0.42, /** Half of the lid. */ EDGE = 1.55, /** Between two marks, from middle to middle. */ APART = 4.6, /** The children are drawn larger than on the ground, or nobody would see them. */ KID = 3.2;

export function createPot(): PotActor {
  const files = store.now(); if (!files) throw new Error("Call loadPot(tier) before createPot()");
  const H = files.head as unknown as Shape, [L1, L2] = H.leg, parts = bossMesh("pot", files, bossMaterial("pot", files, potLook, POT_GLSL)), J = parts.joint, bits = createBits("#6a4a34", "#fbfdff"), drops = createBits("#ff9a1e"), fx = createPotBits(), root = new Group(), place = new Group(); root.name = "pot boss"; place.add(parts.mesh); root.add(place, bits.group, drops.group, fx.mesh);
  const now = POSE.fresh(), from = POSE.fresh(), goal = POSE.fresh(), cue: Cue = { t: 0, len: 1, clock: 0, stage: 0, show: -1, side: 1, wet: 0, react: 0, wrong: 0, free: 1 };
  let act = "", last = 0, clock = 0, calm = false, first = true, blinkAt = 1.5, blinks = 0, puff = 0, steam = 0, hiss = 0, crumbs = 0, facing = -1, landed = 0, spill = 0, stirred = 0; const seats = [new Matrix4(), new Matrix4(), new Matrix4()], acts: KidAct[] = ["idle", "idle", "idle"];
  const free = new Lag(), spot = [new Lag(), new Lag()], eyes = [new Lag(), new Lag()], turn = new Lag(), side = new Lag(), basket = [new Spring(), new Spring()], fire = new Vector3(), soupAt = new Vector3(), dumplings = [new Vector3(), new Vector3(), new Vector3()], lands = [new Vector3(), new Vector3(), new Vector3()];

  const bowl = [0, 0];
  // Scratch. Nothing is made while the game runs.
  const e = new Euler(), q = new Quaternion(), q2 = new Quaternion(), qBody = new Quaternion(), qYaw = new Quaternion(), qLid = new Quaternion(), m = new Matrix4(), v = new Vector3(), w = new Vector3(), a = new Vector3(), hip = new Vector3(), heel = new Vector3(), ankle = new Vector3(), bodyAt = new Vector3(), squash = new Vector3(1, 1, 1), DOWN = new Vector3(0, -1, 0), old = new Vector3();
  const body = J("body"), rim = J("rim"), soup = J("soup"), lid = J("lid"), wing = [J("wingL"), J("wingR")], eye = [J("eyeL"), J("eyeR")], lidU = [J("lidUL"), J("lidUR")], lidD = [J("lidDL"), J("lidDR")], brow = [J("browL"), J("browR")], beakU = J("beakU"), beakD = J("beakD"), thigh = [J("thighL"), J("thighR")], shin = [J("shinL"), J("shinR")], foot = [J("footL"), J("footR")], toe = [J("toeL"), J("toeR")], grate = J("grate"), dough = [J("d0"), J("d1"), J("d2")], spoon = J("spoon"), dish = [J("dish0"), J("dish1")], B0 = parts.rest.get("body")!.clone(), R0 = parts.rest.get("rim")!.clone(), TOE = parts.rest.get("toeR")!.clone();
  const onBody = (o: Vector3, x: number, y: number, z: number) => o.set(x, y, z).multiply(squash).applyQuaternion(qBody).add(bodyAt);
  const bone = (o: Bone, from_: Vector3, to: Vector3, long: number) => { v.copy(to).sub(from_); const l = Math.max(0.01, v.length()); o.position.copy(from_); o.quaternion.setFromUnitVectors(DOWN, v.divideScalar(l)); o.scale.set(1, l / long, 1); };

  /** First straight up out of the opening, then in a bow around the side, so that nothing flies in front of the face. */
  const flight = (i: number, u: number, o: Vector3) => {
    const L = lands[i], g = clamp((u - 0.20) / 0.80), h = g * (0.45 + 0.55 * g), gap = L.x - place.position.x, way = Math.abs(gap) > 0.5 ? Math.sign(gap) : i === 0 ? -1 : i === 2 ? 1 : facing, near = Math.max(0, 5.6 - Math.abs(gap));
    o.x = soupAt.x + (L.x - soupAt.x) * h + way * near * Math.sin(Math.PI * Math.pow(g, 0.75)) * 1.05; o.z = soupAt.z + (L.z - soupAt.z) * h; o.y = soupAt.y + (L.y + 0.45 * SIZE - soupAt.y) * h + 4 * (3.5 + 0.25 * i) * u * (1 - u);
  };
  const pose = (s: BossState, dt: number, rocket?: V3): void => {
    const f = s.v ?? {}, time = s.t, quick = first ? 9 : dt, k3 = quick > 1 ? 0 : dt, P = s.pos; clock += dt;
    if (!first && time > 1e6) { bits.update(dt); drops.update(dt); return; } // one strange frame between two phases
    if (s.act !== act || time < last - 0.05) { POSE.copy(from, now); if (s.act === "idle") cue.show++; act = s.act; landed = 0; if (act === "cold" && dt > 0) hiss = 9; } last = time; if (clock > blinkAt + 0.4) blinkAt = clock + 1.8 + 2.4 * hash(++blinks);
    const locked = (f.locked ?? 0) > 0, gx = spot[0].to(f.bx ?? (rocket ? rocket[0] - P[0] : 0), locked ? 0.01 : 0.07, quick), still = calm ? 0.25 : 1;
    cue.t = time; cue.len = Math.max(0.05, s.len || 1); cue.clock = clock; cue.stage = s.stage ?? 0; cue.wet = clamp(f.wet ?? 0); cue.react = f.react ?? 0; cue.wrong = clamp(f.wrong ?? 0); cue.free = clamp(free.to(cue.wrong > 0 && cue.react ? 0 : 1, 0.06, quick));
    if (first ? gx !== 0 : Math.abs(gx) > 1.2) facing = Math.sign(gx); cue.side = facing;
    poseAct(goal, act, cue); POSE.blend(now, from, goal, first ? 1 : smooth(time / intoTime(act))); const p = now, sh = p.shake * 0.035 * still;

    // It turns on the spot, and the belly hangs between the hips.
    const to = clamp(Math.atan2(gx, -P[2]), -0.6, 0.6) * 0.75, sd = side.to(facing, 0.12, quick), yaw = turn.to(facing * ASIDE * (1 - p.face) + to * p.face, 0.10, quick) + p.yaw * sd;
    qYaw.setFromEuler(e.set(0, yaw, 0)); place.position.set(P[0] + p.x, P[1], P[2] + p.z); place.quaternion.copy(qYaw); place.scale.setScalar(SIZE); place.updateMatrix();
    qBody.setFromEuler(e.set(p.pitch, 0, p.roll + 0.03 * Math.sin(clock * 63) * p.shake * still, "XYZ")); const fat = 1 / Math.sqrt(p.tall); squash.set(fat, p.tall, fat); bodyAt.set(sh * Math.sin(clock * 71), STAND + H.hip[1] + p.y + sh * Math.sin(clock * 57), 0); v.set(0, H.hip[1], 0).applyQuaternion(qBody); bodyAt.sub(v);
    onBody(body.position, B0.x, B0.y, B0.z); body.quaternion.copy(qBody); body.scale.copy(squash); onBody(rim.position, R0.x, R0.y, R0.z); rim.quaternion.copy(qBody); rim.scale.copy(squash);
    onBody(soup.position, 0, 2.24 + 0.22 * p.boil + 0.02 * Math.sin(clock * 5), 0); soup.quaternion.copy(qBody).multiply(q.setFromEuler(e.set(0.03 * Math.sin(clock * 3.1) - 0.10 * p.pitch, 0, 0.04 * Math.sin(clock * 2.3) * still))); soup.scale.set(1, 1 + 1.4 * p.boil, 1);

    // The hat sits on the rim. It opens around its back edge, or it lies on the ground beside the feet.
    qLid.setFromEuler(e.set(-p.lidOpen, 0, p.lidRoll, "XYZ")); a.set(0, 0, EDGE).applyQuaternion(q.setFromEuler(e.set(-p.lidOpen, 0, 0))); onBody(lid.position, a.x, H.seat + p.lidUp + a.y, a.z - EDGE); lid.quaternion.copy(qBody).multiply(qLid);
    if (p.off > 0.001) { const k = p.off, r = p.wobble; v.set(-3.15 * facing, 0.12 + 0.30 * Math.abs(r), 0.55).applyQuaternion(q.copy(qYaw).invert()); lid.position.lerp(v, k); lid.position.y += 0.5 * Math.sin(Math.PI * k); lid.position.x -= 0.9 * facing * Math.sin(Math.PI * k); q.setFromEuler(e.set(0.10 + 0.22 * r, -0.75 * facing, 0.16 * facing + 0.20 * Math.cos(clock * 15) * Math.abs(r))); lid.quaternion.slerp(q, k); }
    lid.scale.setScalar(1 + 0.30 * p.cap);

    // Face. All of it sits on the belly.
    for (let i = 0; i < 2; i++) { const sgn = i ? 1 : -1, up = i ? p.wingR : p.wingL; onBody(wing[i].position, H.wing[0] * sgn, H.wing[1], H.wing[2]); wing[i].quaternion.copy(qBody).multiply(q.setFromEuler(e.set(0, up < 0 ? sgn * -0.75 * -up : 0, sgn * (0.75 * Math.max(0, up) - 0.95 * Math.max(0, -up)), "ZYX"))); wing[i].scale.setScalar(1); }
    const E = H.eye, bt = clock - blinkAt, blink = bt < 0 ? 0 : bt < 0.05 ? bt / 0.05 : Math.max(0, 1 - (bt - 0.05) / 0.12), shut = clamp(Math.max(p.lid, blink)), low = clamp(Math.max(p.low, blink * 0.6));
    if (rocket) v.set(rocket[0], rocket[1], rocket[2]).applyMatrix4(m.copy(place.matrix).invert()).sub(w.copy(bodyAt)).applyQuaternion(q.copy(qBody).invert()).sub(w.set(0, E[1], E[2])); else v.set(0, 0, 10);
    const lx = eyes[0].to(clamp(Math.atan2(v.x, Math.max(0.5, v.z)) * p.gaze + p.lookX * 0.6, -0.6, 0.6), 0.03, quick), ly = eyes[1].to(clamp(Math.atan2(v.y, Math.max(0.5, Math.hypot(v.x, v.z))) * p.gaze + p.lookY * 0.5, -0.5, 0.5), 0.03, quick);
    for (let i = 0; i < 2; i++) {
      const sgn = i ? 1 : -1, k = p.eye; onBody(a, E[0] * sgn * (1 + 0.5 * (k - 1)), E[1], E[2]); for (const o of [eye[i], lidU[i], lidD[i]]) { o.position.copy(a); o.scale.setScalar(k); o.quaternion.copy(qBody); } eye[i].quaternion.multiply(q.setFromEuler(e.set(-ly, lx - sgn * 0.45 * p.cross, 0, "YXZ")));
      lidU[i].quaternion.multiply(q.setFromEuler(e.set(-0.80 + 1.45 * shut - 0.2 * ly * (1 - shut), 0, -p.tilt * 0.45 * sgn, "ZXY"))); lidD[i].quaternion.multiply(q.setFromEuler(e.set(0.62 - 0.85 * low, 0, 0, "ZXY")));
      brow[i].position.copy(v.set(-sgn * 0.05 * p.browA, 0.55 + p.browY - 0.10 * shut + 0.5 * (k - 1), 0.30).applyQuaternion(qBody)).add(a); brow[i].quaternion.copy(qBody).multiply(q.setFromEuler(e.set(0, sgn * 0.12, sgn * (0.02 + 0.5 * p.browA)))); brow[i].scale.setScalar(1);
    }
    onBody(beakU.position, H.beak[0], H.beak[1], H.beak[2]); beakD.position.copy(beakU.position); beakU.quaternion.copy(qBody).multiply(q.setFromEuler(e.set(-0.30 * p.beak, 0, 0))); beakD.quaternion.copy(qBody).multiply(q.setFromEuler(e.set(0.62 * p.beak, 0, 0)));

    // Legs: the feet stand, the hips move, and the heel bends back.
    for (let i = 0; i < 2; i++) {
      const sgn = i ? 1 : -1, up = i ? p.upR : p.upL, on = i ? p.onR : p.onL, t = i ? p.toeR : p.toeL; onBody(hip, H.hip[0] * sgn, H.hip[1], H.hip[2]); ankle.set((H.hip[0] + 0.12 + p.wide) * sgn, SOLE + up + Math.max(0, p.y - 0.35), 0.10 + on);
      w.copy(ankle).sub(hip); const far = Math.min(w.length(), L1 + L2 - 0.01), x = (L1 * L1 - L2 * L2 + far * far) / (2 * far), h = Math.sqrt(Math.max(0, L1 * L1 - x * x)); w.normalize(); a.set(sgn * (0.12 - 0.75 * p.knock), 0, -1); a.addScaledVector(w, -a.dot(w)).normalize(); heel.copy(hip).addScaledVector(w, x).addScaledVector(a, h);
      bone(thigh[i], hip, heel, L1); bone(shin[i], heel, ankle, L2); const fat2 = 1; thigh[i].scale.x = thigh[i].scale.z = fat2; q2.setFromEuler(e.set(0.55 * Math.min(1, up), sgn * (0.24 - 0.40 * p.knock), 0, "YXZ")); foot[i].position.copy(ankle); foot[i].quaternion.copy(q2); foot[i].scale.setScalar(1); toe[i].position.copy(v.set(TOE.x, TOE.y, TOE.z).applyQuaternion(q2)).add(ankle); toe[i].quaternion.copy(q2).multiply(q.setFromEuler(e.set(-0.6 * t, 0, 0))); toe[i].scale.setScalar(1);
    }

    // The basket hangs from the bottom, and it always wants to hang down.
    v.copy(bodyAt).applyMatrix4(place.matrix).sub(old); if (first || dt <= 0) v.set(0, 0, 0); else v.divideScalar(dt); old.copy(bodyAt).applyMatrix4(place.matrix); v.applyQuaternion(q.copy(qYaw).invert()); const bx = basket[0].to(clamp(v.x * 0.05, -0.5, 0.5), 60, 4, k3), bz = basket[1].to(clamp(-v.z * 0.05, -0.5, 0.5) - 0.6 * p.pitch, 60, 4, k3); onBody(grate.position, 0, 0.02, 0); grate.quaternion.copy(qBody).multiply(q.setFromEuler(e.set(bz, 0, bx - 0.6 * p.roll))); grate.scale.setScalar(1);

    // Places in the world.
    fire.set(0, 0.16 - H.hang, 0).applyQuaternion(grate.quaternion).add(grate.position).applyMatrix4(place.matrix); onBody(soupAt, 0, 2.5, 0); soupAt.applyMatrix4(place.matrix); m.copy(place.matrix).invert(); const z = -P[2];
    for (let i = 0; i < 3; i++) {
      const x = (i === 0 ? f.ax : i === 1 ? f.bx : f.cx) ?? gx + (i - 1) * APART; lands[i].set(P[0] + x, P[1], P[2] + ((i === 0 ? f.az : i === 1 ? f.bz : f.cz) ?? z)); const t = p.fly - i * 0.05, all = LANDS[i] - LAUNCH - i * 0.05, k = t / all, o = dumplings[i], b = dough[i];
      if (p.fly < 0 || (act !== "toss" && act !== "attack")) { b.scale.setScalar(0.0001); o.copy(soupAt); fx.falls.setComponent(i, 0); } else { const u = clamp(k), hit = clamp((t - all) / 0.3), gone = 1 - smooth((t - all - 0.15) / 0.25), sq = k > 1 ? 1 - 0.45 * Math.sin(Math.min(1, hit) * Math.PI) : 1 + 0.12 * Math.cos(u * 9); flight(i, u, o); b.scale.set(1.35 / Math.sqrt(sq), 1.35 * sq, 1.35 / Math.sqrt(sq)).multiplyScalar(Math.max(0.0001, Math.min(1, 0.35 + u * 4) * gone)); fx.falls.setComponent(i, u * gone); if (k > 1 && landed === i) { landed++; for (let n = 0; n < 5; n++) { const r = hash(n + i * 7 + clock); bits.crumb(o.x, o.y, o.z, (r - 0.5) * 7, 2 + 3 * r, (hash(r) - 0.5) * 5, 0.08 + 0.08 * r); } bits.puff(o.x, o.y, o.z, 0, 0.8, 0.5, 1.8, 0.6, 1); } }
      b.position.copy(o).applyMatrix4(m); b.quaternion.setFromEuler(e.set(k > 1 ? 0 : 0.35 + 0.45 * Math.sin(clock * 6 + i * 2), clock * 3 + i, k > 1 ? 0 : 0.5 * Math.cos(clock * 5 + i * 2))); fx.marks[i].set(lands[i].x, P[1] + 0.05 + 0.005 * i, lands[i].z, p.mark);
    }
    // The kitchen: a spoon that stirs, two bowls, and places for three children.
    stirred += dt * (1.2 + 5 * p.stir); if (p.spoon > 0.01) { const sn = Math.sin(stirred), cs = Math.cos(stirred); onBody(spoon.position, 0.45 * cs * p.stir + (0.35 + 1.6 * (1 - p.spoon)) * facing, 2.35 + 1.5 * (1 - p.spoon), 0.40 * sn * p.stir + 0.15); spoon.quaternion.copy(qBody).multiply(q.setFromEuler(e.set(0.05 + 0.10 * sn * p.stir, 0.4 * facing, -facing * (0.42 - 0.10 * cs * p.stir)))); spoon.scale.setScalar(Math.max(0.0001, Math.min(1, p.spoon * 2))); } else spoon.scale.setScalar(0.0001);
    for (let i = 0; i < 3; i++) {
      const u = clamp(p.kids * 1.7 - [0, 0.25, 0.7][i]), go = 1 - smooth(u), sd = [-facing, facing, facing][i]; if (p.kids < 0.001 || u <= 0) { seats[i].makeScale(0, 0, 0); if (i < 2) dish[i].scale.setScalar(0.0001); continue; }
      const hops = Math.abs(Math.sin(u * Math.PI * (i === 2 ? 4 : 3))) * (u < 1 ? 1 : 0); if (i === 0) v.copy(lid.position).add(w.set(0, 0.86, 0)); else if (i === 1) v.set(2.75 * facing, 0, 1.7); else { const o = wing[facing > 0 ? 1 : 0]; v.set(0.46 * facing, 0.60, 0.10).applyQuaternion(o.quaternion).add(o.position); }
      v.applyMatrix4(place.matrix); v.x += sd * 9 * go; v.y += 0.9 * hops * (1 - 0.6 * go); if (i !== 1) v.y = v.y * smooth(u * 2 - 1) + (P[1] + 0.9 * hops) * (1 - smooth(u * 2 - 1)); q.setFromEuler(e.set(0, u < 1 ? -sd * 1.1 * go : [0.35, -0.35, -0.9][i] * facing, 0)); seats[i].compose(v, q, w.setScalar(KID));
      const t = act === "out" ? time : 99, F = FAREWELL; acts[i] = u < 1 ? "idle" : i === 2 ? (t < F.stir - 0.3 ? "wave" : t < F.proud || t > 90 ? "point" : "cheer") : t < F.pour ? "wave" : t < F.proud || t > F.proud + 1.6 ? "hug" : "cheer";
      if (i < 2) { const k = p.dish * (acts[i] === "cheer" ? 0 : 1), o = dish[i]; bowl[i] = first ? k : bowl[i] + (k - bowl[i]) * Math.min(1, dt * 14); v.set(0, 0.24, 0.33).applyMatrix4(seats[i]).applyMatrix4(m); o.position.copy(v); o.quaternion.copy(qYaw).invert().multiply(q); o.scale.setScalar(Math.max(0.0001, 0.85 * bowl[i])); }
    }
    potLook.uGray.value = clamp(p.gray); potLook.uState.value.set(Math.max(0, p.fire), clamp(p.frost), clamp(p.hot), clamp(p.off * 1.2)); potLook.uFire.value.set(fire.x, fire.y, fire.z, 1.75 * SIZE); fx.fire.set(fire.x, fire.y, fire.z, Math.max(0, p.fire) * SIZE); onBody(v, 0, 1.12, 0).applyMatrix4(place.matrix); fx.belly.set(v.x, v.y, v.z, 1.71 * SIZE * squash.x); fx.near.value = p.near; fx.ground.set(place.position.x, P[1] + 0.03, place.position.z + 0.2, 1 - 0.35 * clamp(p.y)); v.copy(lid.position).applyMatrix4(place.matrix); fx.hat.set(v.x, P[1] + 0.035, v.z, smooth((p.off - 0.5) * 2)); loosen(dt); bits.update(dt); drops.update(dt); first = false;
  };
  /** Steam from under the hat and from the wet fire, and earth from under the feet. */
  const loosen = (dt: number) => {
    if (dt <= 0) return; const p = now, less = calm ? 0.5 : 1; steam += dt * 7 * p.steam * less; hiss += dt * 24 * p.hiss * less; puff += dt * 20 * p.dust * less; crumbs += dt * 50 * p.dust * less;
    while (steam > 1) { steam--; const r = hash(clock * 23 + steam), an = r * 6.28; onBody(v, Math.sin(an) * 1.5, H.rim + 0.1, Math.cos(an) * 1.5).applyMatrix4(place.matrix); bits.puff(v.x, v.y, v.z, Math.sin(an) * 2, 1.6 + r, Math.cos(an) * 1.5, 0.9 + 0.8 * r, 0.8, 1); }
    while (hiss > 1) { hiss--; const r = hash(clock * 31 + hiss), an = r * 6.28; bits.puff(fire.x, fire.y, fire.z + 0.9, Math.sin(an) * 9, 0.6 + 2.2 * r, Math.abs(Math.cos(an)) * 4 + 1.5, 3.4 + 1.6 * r, 1.1, 1); }
    spill += dt * 130 * p.splash * less; while (spill > 1) { spill--; const r = hash(clock * 19 + spill), an = r * 6.28, r2 = hash(clock * 5 + spill * 3); drops.crumb(soupAt.x, soupAt.y + 0.3, soupAt.z, Math.sin(an) * (2 + 4 * r2), 4 + 4 * r, Math.cos(an) * 2 + 2.5, 0.12 + 0.16 * r2); }
    while (puff > 1) { puff--; const r = hash(clock * 13 + puff), an = r * 6.28; bits.puff(place.position.x + Math.cos(an) * 1.4, place.position.y + 0.25, place.position.z + 0.6, Math.cos(an) * 2.4, 0.8, 0.8, 1.3, 0.6, 0); }
    while (crumbs > 1) { crumbs--; const r = hash(clock * 29 + crumbs), r2 = hash(clock * 7 + crumbs * 3); bits.crumb(place.position.x + (r - 0.5) * 3, place.position.y + 0.2, place.position.z + 0.6, (r - 0.5) * 6, 2.2 + 3 * r2, 1.5 * r2, 0.07 + 0.09 * r2); }
  };
  parts.mesh.onBeforeRender = (_r, _s, camera) => { const u = potLook.uFire.value; v.copy(fire).applyMatrix4(camera.matrixWorldInverse); u.x = v.x; u.y = v.y; u.z = v.z; };
  return { root, pose, fire, soup: soupAt, dumplings, seats, acts, setCalm(on) { calm = on; }, dispose() { parts.dispose(); bits.dispose(); drops.dispose(); fx.dispose(); root.removeFromParent(); } };
}
