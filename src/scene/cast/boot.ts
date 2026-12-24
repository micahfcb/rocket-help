/**
 * Boss 8, the old walking boot with the very big nose. It breathes in, the nose swells, and it sneezes a storm of leaves.
 *
 *   await loadBoot(tier);                 while the place loads
 *   const boot = createBoot();            scene.add(boot.root) once, and leave root where it is: pose() moves the body itself
 *   boot.pose(state.boss, dt, rocket)     every frame. `boss.pos` is the ground under it
 *   boot.nostril, boot.inside             places in the world after pose(): where things go in, and the target behind the open sole
 *
 * Every field in `boss.v` may be missing. boot-pose.ts says what each act looks like, this file puts it on the bones.
 */
import { Color, Euler, Group, Matrix4, Quaternion, Vector3, type Bone } from "three";
import type { BossState, Tier, V3 } from "../../contract.ts";
import { bossFiles, bossMaterial, bossMesh, clamp, hash, Lag, smooth, Spring, type BossActor } from "./boss-kit.ts";
import { BOOT_GLSL, bootLook, createBootBits, createLeaves } from "./boot-bits.ts";
import { CONE, intoTime, POSE, poseAct, type Cue } from "./boot-pose.ts";
import { createBits } from "./egg-bits.ts";

const store = bossFiles("boot");
export const loadBoot = (tier: Tier, from?: string): Promise<void> => store.load(tier, from);
export const freeBoot = store.free;
export type BootActor = BossActor & { nostril: Vector3; inside: Vector3; /** Put the thrown star in here, 1 m in radius: then it sits in the nose instead of the painted one. */ held: Group };

type Shape = { rim: number; hinge: V3; nose: V3; eye: V3; strand: number; joints: number; hair: number; grid: [number, number]; cloth: [number, number] };
export const SIZE = 1.48;
const RAD = Math.PI / 180, HEEL: V3 = [0, -0.1, -1.95], TIP: V3 = [0, -0.05, 2.2], /** How far it stands turned to the side. */ ASIDE = 0.52;
/** Hair: where each lace leaves the rim (degrees, 0 is the front), and how far it leans out. The first two are the hands. */
const ROOTS: readonly [number, number, number][] = [[-52, 0.9, 1.35], [52, 0.9, 1.35], [-105, 0.55, 0.9], [105, 0.6, 0.85], [-160, 0.45, 1.05], [160, 0.5, 0.95], [-20, 0.35, 0.8]];

export function createBoot(): BootActor {
  const files = store.now(); if (!files) throw new Error("Call loadBoot(tier) before createBoot()");
  const H = files.head as unknown as Shape, CW = H.cloth[0] * 1.4, CT = H.cloth[1] * 1.2, parts = bossMesh("boot", files, bossMaterial("boot", files, bootLook, BOOT_GLSL)), J = parts.joint, bits = createBits(new Color("#7a5434"), "#e8c8a0"), leaves = createLeaves(), fx = createBootBits(), root = new Group(), place = new Group(), held = new Group(); root.name = "boot boss"; held.visible = false; place.add(parts.mesh, held); root.add(place, bits.group, leaves.mesh, fx.mesh);
  const now = POSE.fresh(), from = POSE.fresh(), goal = POSE.fresh(), cue: Cue = { t: 0, len: 1, clock: 0, stage: 0, show: -1, side: 1, react: 0, wrong: 0, free: 1 };
  let act = "", last = 0, clock = 0, calm = false, first = true, blinkAt = 1.5, blinks = 0, puff = 0, crumbs = 0, spray = 0, steam = 0, facing = -1;
  const free = new Lag(), spot = [new Lag(), new Lag()], eyes = [new Lag(), new Lag()], turn = new Lag(), side = new Lag(), soft = [new Spring(), new Spring()], noseS = new Spring(), sway = [new Spring(), new Spring()], flapS = new Spring(), jawS = new Spring(), nostril = new Vector3(), inside = new Vector3();

  // Scratch. Nothing is made while the game runs.
  const e = new Euler(), q = new Quaternion(), q2 = new Quaternion(), qBody = new Quaternion(), qYaw = new Quaternion(), qShaft = new Quaternion(), qCuff = new Quaternion(), qToe = new Quaternion(), m = new Matrix4(), v = new Vector3(), w = new Vector3(), a = new Vector3(), b = new Vector3(), d = new Vector3(), dir = new Vector3(), shaftAt = new Vector3(), cuffAt = new Vector3(), noseAt = new Vector3(), Y = new Vector3(0, 1, 0), X = new Vector3(), Yv = new Vector3(), Z = new Vector3(), down = new Vector3(), way = new Vector3(), old = new Vector3(), ground = new Vector3();
  const base = J("base"), shaft = J("shaft"), cuff = J("cuff"), toe = J("toe"), soleB = J("soleB"), soleF = J("soleF"), nails = J("nails"), dark = J("inside"), sock = J("sock"), nose = J("nose"), wings = [J("wingL"), J("wingR")], eye = [J("eyeL"), J("eyeR")], lidU = [J("lidUL"), J("lidUR")], lidD = [J("lidDL"), J("lidDR")], brow = [J("browL"), J("browR")], flap = J("flap"), star = J("star"), glass = J("glass"), mice = [J("m0"), J("m1"), J("m2")];
  const hair = Array.from({ length: H.hair }, (_, h) => Array.from({ length: H.joints }, (_2, i) => J(`l${h}_${i}`))), line = Array.from({ length: H.joints }, () => new Vector3()), [GX, GY] = H.grid, sheet = Array.from({ length: GX }, (_, i) => Array.from({ length: GY }, (_2, j) => ({ bone: J(`h${i}_${j}`), at: new Vector3() }))), wingRest = [parts.rest.get("wingL")!.clone(), parts.rest.get("wingR")!.clone()], B0 = parts.rest.get("base")!.clone(), S0 = parts.rest.get("shaft")!.clone(), C0 = parts.rest.get("cuff")!.clone(), T0 = parts.rest.get("toe")!.clone();
  const SEG = H.strand / (H.joints - 1);
  /** A place on the toe, which can bend up. */
  const onToe = (o: Vector3, x: number, y: number, z: number) => o.set(x - T0.x, y - T0.y, z - T0.z).applyQuaternion(qToe).add(T0);
  const onCuff = (o: Vector3, x: number, y: number, z: number) => o.set(x - C0.x, y - C0.y, z - C0.z).applyQuaternion(qCuff).add(cuffAt);
  const chain = (list: Bone[], size: number) => { for (let i = 0; i < list.length; i++) { const lo = line[Math.max(0, i - 1)], hi = line[Math.min(list.length - 1, i + 1)], n = i === 0 || i === list.length - 1 ? 1 : 2; v.copy(hi).sub(lo); const l = Math.max(1e-4, v.length()); list[i].position.copy(line[i]); list[i].quaternion.setFromUnitVectors(Y, v.divideScalar(l)); list[i].scale.set(size, l / n / SEG, size); } };

  const pose = (s: BossState, dt: number, rocket?: V3): void => {
    const f = s.v ?? {}, time = s.t, quick = first ? 9 : dt, k3 = quick > 1 ? 0 : dt, P = s.pos; clock += dt;
    if (!first && time > 1e6) { bits.update(dt); return; } // one strange frame between two phases
    if (s.act !== act || time < last - 0.05) { POSE.copy(from, now); if (s.act === "idle") cue.show++; act = s.act; } last = time; if (clock > blinkAt + 0.4) blinkAt = clock + 1.8 + 2.4 * hash(++blinks);
    const locked = (f.locked ?? 0) > 0, gx = spot[0].to(f.tx ?? (rocket ? rocket[0] - P[0] : 0), locked ? 0.01 : 0.07, quick), gy = spot[1].to(f.ty ?? (rocket ? rocket[1] - P[1] : 3), locked ? 0.01 : 0.07, quick), still = calm ? 0.25 : 1;
    cue.t = time; cue.len = Math.max(0.05, s.len || 1); cue.clock = clock; cue.stage = s.stage ?? 0; cue.side = clamp(gx / 3, -1, 1); cue.react = f.react ?? 0; cue.wrong = clamp(f.wrong ?? 0); cue.free = clamp(free.to(cue.wrong > 0 && cue.react ? 0 : 1, 0.06, quick));
    poseAct(goal, act, cue); POSE.blend(now, from, goal, first ? 1 : smooth(time / intoTime(act))); const p = now, sh = p.shake * 0.045 * still;

    // The whole boot. It turns on the spot, and it tips over its heel or its toe.
    if (first ? gx !== 0 : Math.abs(gx) > 1.2) facing = Math.sign(gx); const lies = act === "back" || act === "open" || act === "hurt", flat = lies || act === "hanky" || act === "out" || act === "friend", to = Math.atan2(gx, -P[2] - 2 * SIZE), aimed = flat ? facing * (lies ? 0.80 : act === "hanky" ? 0.22 : 0.45) : Math.abs(to) < 0.24 && act !== "sneeze" && act !== "attack" ? facing * 0.24 : clamp(to, -1.05, 1.05), yaw = turn.to(facing * ASIDE * (1 - p.face) + aimed * p.face, 0.11, quick) + p.yaw * side.to(facing, 0.12, quick);
    qYaw.setFromAxisAngle(Y, yaw); q.setFromEuler(e.set(p.pitch, 0, p.roll, "ZXY")); qBody.copy(qYaw).multiply(q); const pivot = p.pitch < 0 ? HEEL : TIP, wide = 1 / Math.sqrt(p.tall); a.set(pivot[0], pivot[1], pivot[2]); b.copy(a).applyQuaternion(q); a.sub(b).applyQuaternion(qYaw).multiplyScalar(SIZE);
    place.position.set(P[0] + a.x + p.x + sh * Math.sin(clock * 71), P[1] + a.y + p.y + 0.1 * SIZE, P[2] + a.z + p.z + sh * Math.sin(clock * 57)); place.quaternion.copy(qBody); place.scale.set(SIZE * wide, SIZE * p.tall, SIZE * wide);

    // Soft leather: the shaft bends late, and the toe carries the face.
    const bx = soft[0].to(p.bendX - 0.05 * turn.v, 150, 10, k3), bz = soft[1].to(p.bendZ, 190, 12, k3); if (first) { soft[0].set(p.bendX); soft[1].set(p.bendZ); }
    base.position.copy(B0); qShaft.setFromEuler(e.set(bz * 0.5, 0, -bx * 0.5, "XYZ")); shaftAt.set(0, S0.y - 1.9, 0).applyQuaternion(qShaft).add(v.set(0, 1.9, S0.z)); shaft.position.copy(shaftAt); shaft.quaternion.copy(qShaft); qCuff.copy(qShaft).multiply(qShaft); cuffAt.set(0, C0.y - S0.y, 0).applyQuaternion(qCuff).add(shaftAt); cuff.position.copy(cuffAt); cuff.quaternion.copy(qCuff); const open_ = 1 + 0.10 * p.wild * Math.sin(clock * 40) * still; cuff.scale.set(open_, 1, open_);
    qToe.setFromEuler(e.set(-p.toe, 0, 0)); toe.position.copy(T0); toe.quaternion.copy(qToe);
    const jaw = jawS.to(p.jaw, 260, 13, k3); if (first) jawS.set(p.jaw); soleB.position.set(H.hinge[0], H.hinge[1], H.hinge[2]); soleF.position.copy(soleB.position); soleF.quaternion.setFromEuler(e.set(Math.max(-0.02, jaw), 0, 0)); onToe(nails.position, 0, 0.13, 1.38); nails.quaternion.copy(qToe); onToe(dark.position, 0, 0.36, 1.35); dark.quaternion.copy(qToe); onToe(sock.position, 0, 0.36 - 0.42 * p.sock, 1.35 + 0.05 * p.sock); sock.quaternion.copy(qToe); sock.scale.setScalar(1 + 0.24 * p.sock + 0.05 * p.sock * Math.sin(clock * 5));

    // The nose. It is soft too: it swells and wobbles.
    const N = noseS.to(p.nose, 420, 15, k3), size = Math.max(0.5, first ? p.nose : N); if (first) noseS.set(p.nose); onToe(noseAt, H.nose[0], H.nose[1] + 0.30 * p.away, H.nose[2] - 0.75 * p.away + 0.55 * (size - 1) + 0.45 * (p.long - 1)); q2.copy(qToe).multiply(q.setFromEuler(e.set(-p.tipUp, 0, 0.05 * Math.sin(clock * 34) * p.gust))); nose.position.copy(noseAt); nose.quaternion.copy(q2); const thin = size / Math.sqrt(p.long); nose.scale.set(thin, thin, size * p.long);
    const stuck = f.what === 0 ? 0 : p.plug; for (let i = 0; i < 2; i++) { const g = 1 + 0.27 * p.flare / (size * size * size) + (i ? 0.75 * stuck : -0.1 * stuck); wings[i].position.copy(wingRest[i]).multiply(nose.scale).multiplyScalar(1 + (0.08 * p.flare - 0.05 * (size - 1)) / size).applyQuaternion(q2).add(noseAt); wings[i].quaternion.copy(q2); wings[i].scale.copy(nose.scale).multiplyScalar(g); }
    const ball = (f.what ?? 1) > 1.5, none = (f.what ?? 1) < 0.5; a.set(0.36, -0.40, 0.84).normalize().multiplyScalar(ball ? 1.06 : 1.16).multiply(nose.scale).multiplyScalar(1 + 0.14 * p.plug).applyQuaternion(q2).add(noseAt); for (const [o, on] of [[star, !ball], [glass, ball]] as const) { o.position.copy(a); o.quaternion.copy(q2).multiply(q.setFromEuler(e.set(0.25, 0.3, 0.3 + 0.12 * Math.sin(clock * 21) * p.held))); o.scale.setScalar(on && !none && p.held > 0.01 ? 1.7 * p.held : 0.0001); }
    if (held.children.length) { held.visible = !ball && !none && p.held > 0.01; held.position.copy(star.position); held.position.addScaledVector(v.copy(star.position).sub(noseAt).normalize(), 0.18 * p.held); /* a flat star would be a line from the side: it turns to the eye */ held.quaternion.copy(star.quaternion).slerp(q.copy(qBody).invert().multiply(q2.setFromEuler(e.set(-0.15, facing * 0.35, 0.3 + 0.12 * Math.sin(clock * 21) * p.held))), 0.72); held.scale.setScalar(1.25 * Math.max(0.001, p.held)); star.scale.setScalar(0.0001); }

    // Eyes sit behind the nose and are pushed up when it swells.
    const E = H.eye, lift = 2.05 * Math.max(0, size - 1) * (1 - p.gust) + 0.08 + p.eyeUp, bt = clock - blinkAt, blink = bt < 0 ? 0 : bt < 0.05 ? bt / 0.05 : Math.max(0, 1 - (bt - 0.05) / 0.12), lid = clamp(Math.max(p.lid, blink)), low = clamp(Math.max(p.low, blink * 0.6)), faceYaw = -yaw * 0.62 * (1 - p.face * 0.5);
    if (rocket) v.set(rocket[0], rocket[1], rocket[2]).sub(place.position).applyQuaternion(q.copy(qBody).invert()).divideScalar(SIZE).sub(w.set(0, E[1], E[2])); else v.set(0, 0, 10); const lx = eyes[0].to(clamp((Math.atan2(v.x, Math.max(0.5, v.z)) - faceYaw) * p.gaze + p.lookX * 0.6, -0.6, 0.6), 0.03, quick), ly = eyes[1].to(clamp(Math.atan2(v.y, Math.max(0.5, Math.hypot(v.x, v.z))) * p.gaze + p.lookY * 0.5, -0.5, 0.5), 0.03, quick);
    for (let i = 0; i < 2; i++) {
      const sgn = i ? 1 : -1, k = p.eye; onToe(a, E[0] * sgn * (1 + 0.5 * (k - 1)), E[1] + lift, E[2] - 0.35 * lift); q2.copy(qToe).multiply(q.setFromEuler(e.set(0, faceYaw, 0))); for (const o of [eye[i], lidU[i], lidD[i]]) { o.position.copy(a); o.scale.setScalar(k); o.quaternion.copy(q2); } eye[i].quaternion.multiply(q.setFromEuler(e.set(-ly, lx * (1 - p.cross) - sgn * 0.52 * p.cross, 0, "YXZ")));
      const tl = p.tilt * 0.45 * sgn; lidU[i].quaternion.multiply(q.setFromEuler(e.set(-0.80 + 1.45 * lid - 0.2 * ly * (1 - lid), 0, -tl, "ZXY"))); lidD[i].quaternion.multiply(q.setFromEuler(e.set(0.62 - 0.85 * low, 0, 0, "ZXY")));
      brow[i].position.copy(v.set(0, 0.54 + p.browY - 0.10 * lid + 0.5 * (k - 1), 0.24).applyQuaternion(q2)).add(a); brow[i].quaternion.copy(q2).multiply(q.setFromEuler(e.set(0, -sgn * 0.12, -sgn * (0.06 - 0.55 * p.browA)))); brow[i].scale.setScalar(1);
    }

    // Laces. Their roots are on the rim, and down is always down, also when it lies on its back.
    q.copy(qBody).invert(); down.set(0, -1, 0).applyQuaternion(q); v.copy(place.position).sub(old); if (first || dt <= 0) v.set(0, 0, 0); else v.divideScalar(dt); old.copy(place.position); v.applyQuaternion(q); const sx = sway[0].to(clamp(-v.x * 0.10 - bx * 1.2, -1, 1), 90, 7, k3), sz = sway[1].to(clamp(-v.z * 0.10 - bz * 1.2, -1.2, 1.2), 90, 7, k3);
    const floor_ = (place.position.y - P[1]) / SIZE - 0.12; // no lace goes into the ground
    for (let h = 0; h < H.hair; h++) {
      const [deg, lean, long] = ROOTS[h], an = deg * RAD, hand = h < 2, sgn = h === 0 ? -1 : 1, up = hand ? (h ? p.handR : p.handL) : p.hair; onCuff(line[0], Math.sin(an) * (hand ? 1.12 : 1.02), H.rim - (hand ? 0.35 : 0.05), C0.z + Math.cos(an) * 1.02);
      if (hand && p.grab > 0.01) { const i = h ? GX - 1 : 0; b.copy(sheet[i][0].at); }
      for (let i = 1; i < H.joints; i++) {
        const u = i / (H.joints - 1), curl = p.curl * 1.15, ph = i * 1.75 + h * 1.3 + clock * 0.6; dir.set(Math.sin(an) * lean, hand ? 1.6 * up - 0.2 : 0.35 + 1.1 * up, Math.cos(an) * lean); if (hand) dir.set(sgn * (0.75 - 0.3 * up), 1.9 * up - 0.15, 0.35 + 0.3 * up); dir.applyQuaternion(qCuff).multiplyScalar(1 - 0.8 * p.limp).addScaledVector(down, (hand ? 1.5 * (1 - up) : 1.25) * (u + 0.5 * p.limp) * (1 - 0.65 * Math.max(0, up)) * (1 - 0.6 * p.blown)); dir.x += sx * u * 1.2 + curl * Math.cos(ph); dir.z += sz * u * 1.2 + curl * Math.sin(ph) - p.blown * 1.7 * u; dir.x += p.wild * 0.5 * Math.sin(clock * 31 + h * 2 + i) * still; dir.y += 0.06 * Math.sin(clock * 2.3 + h + i) + p.wild * 0.3 * Math.cos(clock * 27 + h + i) * still;
        dir.normalize(); line[i].copy(line[i - 1]).addScaledVector(dir, SEG * long * (1 - 0.1 * p.curl)); const under = line[i].dot(down) - floor_; if (under > 0) line[i].addScaledVector(down, -under);
      }
      if (hand && p.grab > 0.01) for (let i = 1; i < H.joints; i++) { const u = i / (H.joints - 1), n = 1 - u; v.copy(line[0]).multiplyScalar(n * n).addScaledVector(w.copy(line[0]).lerp(b, 0.45).add(d.set(sgn * 1.0, 1.1, 0.5)), 2 * n * u).addScaledVector(b, u * u); line[i].lerp(v, p.grab); }
      chain(hair[h], (hand ? 1.15 : 1) * (1 + 0.35 * p.curl));
    }
    const fl = flapS.to(p.flap - 0.4 * bz, 160, 8, k3); onCuff(flap.position, 0, 4.9, 0.30); flap.quaternion.copy(qCuff).multiply(q.setFromEuler(e.set(-fl, 0, 0)));
    // Three mice look over the rim, one after the other.
    for (let i = 0; i < 3; i++) { const o = mice[i], on = smooth(clamp(p.mice * 2.2 - i * 0.6)) * (1 - p.duck * 0.75); if (p.mice < 0.01) { o.scale.setScalar(0.0001); continue; } const an = [-0.62, 0.62, 0][i], r = i === 2 ? -0.42 : 0.74; onCuff(o.position, Math.sin(an) * r * 1.15, H.rim - 0.85 + (i === 2 ? 1.62 : 1.18) * on + 0.05 * Math.sin(clock * 5 + i * 2), C0.z + Math.cos(an) * r); o.quaternion.copy(qCuff).multiply(q.setFromEuler(e.set(0, an * 0.5 - yaw * 0.6 + 0.35 * Math.sin(clock * 1.3 + i * 2.4), 0.12 * Math.sin(clock * 3 + i)))); o.scale.setScalar(1.5); }

    // The handkerchief hangs over the nose from its two upper corners, and the wind of the nose fills it like a sail.
    if (p.cloth > 0.01) {
      const wideC = CW, tallC = CT, far = 1 - p.cloth;
      for (let i = 0; i < GX; i++) for (let j = 0; j < GY; j++) {
        const u = i / (GX - 1) - 0.5, t = j / (GY - 1), full = Math.cos(u * Math.PI) * Math.sin(Math.PI * (0.18 + 0.72 * t)), rip = Math.sin(clock * 13 - t * 5 + u * 4) * (0.10 + 0.10 * p.billow) * t; const o = sheet[i][j].at; onToe(o, u * wideC * (1 - 0.12 * p.billow), 3.05 - tallC * t * (0.92 - 0.10 * p.billow) - 0.35 * (1 - 4 * u * u) * (1 - t), H.nose[2] + 0.35 + 0.95 * smooth(t * 2.2) * Math.cos(u * 2.4) * size + 2.1 * p.billow * full + rip);
        // As a sail it stands behind the shaft, and the laces hold its upper corners.
        if (p.sail > 0.001) { const belly = Math.cos(u * Math.PI) * Math.sin(Math.PI * (0.1 + 0.8 * t)); onCuff(w, u * wideC * 1.06, H.rim + 1.75 - 3.7 * t - 0.5 * 4 * u * u * (t < 0.5 ? 1 : 0.4), C0.z - 1.75 + 1.3 * p.billow * belly * (t < 0.35 ? 0.6 : -0.5) - 0.4 * Math.sin(clock * 2 + u * 3) * t + rip * still); o.lerp(w, p.sail); o.y += 3.2 * Math.sin(Math.PI * p.sail); }
        o.x += -14 * far * facing + rip * 0.5; o.y += 5 * far + 1.2 * Math.sin(far * 8 + t); o.z += 1.5 * far;
      }
      for (let i = 0; i < GX; i++) for (let j = 0; j < GY; j++) { const o = sheet[i][j], l = sheet[Math.max(0, i - 1)][j].at, r = sheet[Math.min(GX - 1, i + 1)][j].at, u = sheet[i][Math.max(0, j - 1)].at, lo = sheet[i][Math.min(GY - 1, j + 1)].at; X.copy(r).sub(l); const lx_ = X.length() / ((H.cloth[0] / (GX - 1)) * (i === 0 || i === GX - 1 ? 1 : 2)); Yv.copy(u).sub(lo); const ly_ = Yv.length() / ((H.cloth[1] / (GY - 1)) * (j === 0 || j === GY - 1 ? 1 : 2)); X.normalize(); Yv.addScaledVector(X, -Yv.dot(X)).normalize(); Z.crossVectors(X, Yv); m.makeBasis(X, Yv, Z); o.bone.position.copy(o.at); o.bone.quaternion.setFromRotationMatrix(m); o.bone.scale.set(clamp(lx_, 0.3, 2), clamp(ly_, 0.3, 2), 1); }
    } else for (const row of sheet) for (const o of row) { o.bone.scale.setScalar(0.0001); o.bone.position.copy(noseAt); }

    // Places in the world, wind and leaves.
    place.updateMatrix(); nostril.set(0, -0.38, 1.0).multiply(nose.scale).applyQuaternion(nose.quaternion).add(noseAt).applyMatrix4(place.matrix); onToe(inside, 0, 0.2, 1.4).applyMatrix4(place.matrix); way.set(Math.sin(yaw), clamp((P[1] + gy - nostril.y) / Math.max(4, Math.hypot(P[0] + gx - nostril.x, nostril.z)), -0.5, 0.9), Math.cos(yaw)).normalize(); if (act === "hurt") way.set(0, 0, 1).applyQuaternion(nose.quaternion).applyQuaternion(qBody); ground.set(P[0], P[1], P[2]);
    bootLook.uState.value.set(clamp(p.red), clamp(p.sock), clamp(p.plug), clamp(p.held)); fx.nose.copy(nostril); fx.end.copy(nostril).addScaledVector(way, p.gust > 0.05 ? CONE.length : 9); fx.on.set(Math.max(p.suck, p.gust), p.gust > 0.05 ? 1 : -1, clamp(p.dizzy), 1 - 0.5 * clamp(p.y / 2)); fx.ground.set(P[0] + p.x + 0.5 * SIZE * Math.sin(yaw), P[1], P[2] + p.z + (p.pitch < -0.4 ? -1.4 : 0.4) * SIZE * Math.cos(yaw), SIZE * 0.72); fx.stars.set(nostril.x, nostril.y + 1.6 * SIZE, nostril.z - 0.4);
    leaves.update(dt, ground, nostril, way, p.suck, p.gust, p.leaves * (calm ? 0.5 : 1)); loosen(dt); bits.update(dt); first = false;
  };
  /** Mud and dust from under the sole. */
  const loosen = (dt: number) => {
    if (dt <= 0) return; const p = now, less = calm ? 0.5 : 1; puff += dt * 26 * p.dust * less; spray += dt * 34 * p.gust * less; crumbs += dt * 60 * p.dust * less;
    while (puff > 1) { puff--; const r = hash(clock * 13 + puff), an = r * 6.28; bits.puff(ground.x + p.x + Math.cos(an) * 2, ground.y + 0.3, ground.z + p.z + 1.2 + Math.sin(an) * 1.5, Math.cos(an) * 2.4, 1.0, 0.6, 1.5, 0.7, 1); }
    while (spray > 1) { spray--; const r = hash(clock * 17 + spray), r2 = hash(clock * 11 + spray * 5), f = 9 + 8 * r; bits.puff(nostril.x, nostril.y, nostril.z, way.x * f + (r2 - 0.5) * 3, way.y * f + (r - 0.5) * 3, way.z * f, 1.1 + r2, 0.6, 1); }
    steam += dt * 22 * p.steam * less; while (steam > 1) { steam--; const r = hash(clock * 23 + steam), s = r > 0.5 ? 1 : -1; bits.puff(nostril.x, nostril.y, nostril.z, way.x * 3 + s * 2.2 * way.z, 0.6 + r, way.z * 3 - s * 2.2 * way.x, 0.9 + 0.6 * r, 0.6, 0.4); }
    while (crumbs > 1) { crumbs--; const r = hash(clock * 29 + crumbs), r2 = hash(clock * 7 + crumbs * 3); bits.crumb(ground.x + p.x + (r - 0.5) * 4, ground.y + 0.3, ground.z + p.z + 1.5, (r - 0.5) * 7, 2.5 + 3 * r2, 2 * r2, 0.08 + 0.10 * r2); }
  };
  return { root, pose, nostril, inside, held, setCalm(on) { calm = on; }, dispose() { parts.dispose(); bits.dispose(); leaves.dispose(); fx.dispose(); root.removeFromParent(); } };
}
