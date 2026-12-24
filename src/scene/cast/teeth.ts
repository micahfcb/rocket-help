/**
 * Boss 5, the wind-up teeth: a hungry, happy toy with two rows of big teeth, a key on top and a spring as a tail.
 *
 *   await loadTeeth(tier);                while the place loads
 *   const teeth = createTeeth();          scene.add(teeth.root) once, and leave root where it is: pose() moves the body itself
 *   teeth.pose(state.boss, dt, rocket)    every frame. `boss.pos` is the middle of the closed box
 *   teeth.mouth, teeth.bad, teeth.bitten  places in the world after pose(): the middle of the open mouth, the bad tooth, and where it bites
 *   teeth.setMark(false)                  if the world draws the print of the bite itself
 *
 * Every field in `boss.v` may be missing. teeth-pose.ts says what each act looks like, this file puts it on the bones.
 */
import { Color, Euler, Group, Matrix4, Quaternion, Vector3, type Object3D } from "three";
import type { BossState, Tier, V3 } from "../../contract.ts";
import { createBits } from "./egg-bits.ts";
import { createDrops } from "./letters-bits.ts";
import { bossFiles, bossMaterial, bossMesh, clamp, hash, Lag, smooth, Spring, type BossActor } from "./boss-kit.ts";
import { createEffects, TEETH_GLSL, teethLook } from "./teeth-bits.ts";
import { CLACK, FAREWELL, intoTime, POP, POSE, poseAct, type Cue } from "./teeth-pose.ts";

const store = bossFiles("teeth");
export const loadTeeth = (tier: Tier, from?: string): Promise<void> => store.load(tier, from);
export const freeTeeth = store.free;
export type TeethActor = BossActor & { mouth: Vector3; bad: Vector3; bitten: Vector3; setMark(on: boolean): void; /** The rock that jams the mouth, about 1 m in radius. Without it the baked one is shown. */ hold(rock: Object3D): void; /** A place on a part, in the world, after pose(). The handle of the brush runs along +x from 1 to 4.4, the key stands up along +y. */ on(part: "brush" | "key", x: number, y: number, z: number, out: Vector3): Vector3 };

type Shape = { seats: V3[]; odd: V3[]; lip: number; top: number; key: V3; brows: V3; gears: [number, number, number, number][]; curl: V3[]; long: number };
/** The box was made 3.2 m tall. In the fight it is larger: with key and tail it fills almost half of the picture. */
export const SIZE = 1.4;
/** Size of the rock in the mouth. */
const HELD = 1.15;
const ROW = 10, COUNT = 20, TAIL = 9;
/** Teeth 0 to 9 are the upper row from left to right, 10 to 19 the lower one. If the rules do not say which one is bad, it is one of these. */
export const BAD: readonly number[] = [3, 16, 5];

export function createTeeth(): TeethActor {
  const files = store.now(); if (!files) throw new Error("Call loadTeeth(tier) before createTeeth()");
  const H = files.head as unknown as Shape, parts = bossMesh("teeth", files, bossMaterial("teeth", files, teethLook, TEETH_GLSL)), J = parts.joint, bits = createBits(new Color("#ffc93c").multiplyScalar(3.5)), drops = createDrops(), fx = createEffects();
  const root = new Group(), place = new Group(); root.name = "teeth boss"; place.add(parts.mesh); root.add(place, bits.group, drops.mesh, fx.mesh);
  let held: Object3D | null = null;
  const now = POSE.fresh(), from = POSE.fresh(), goal = POSE.fresh(), cue: Cue = { t: 0, len: 1, clock: 0, stage: 0, locked: false, react: 0, wrong: 0, show: -1, free: 1, side: 1 };
  let act = "", last = 0, clock = 0, calm = false, first = true, puff = 0, wet = 0, showMark = true, done = 0, spat = false, popped = 0, lastBad = -1; const lost: number[] = [];
  const free = new Lag(), turn = [new Lag(), new Lag(), new Lag()], spot = [new Lag(), new Lag()], brows = [new Spring(), new Spring(), new Spring()], drag = [new Spring(), new Spring()], jaw = new Lag();
  const mouth = new Vector3(), bad = new Vector3(), bitten = new Vector3(), fly = { on: 0, at: new Vector3(), v: new Vector3(), i: 0 };

  // Scratch. Nothing is made while the game runs.
  const e = new Euler(), q = new Quaternion(), q2 = new Quaternion(), qU = new Quaternion(), qD = new Quaternion(), pU = new Vector3(), pD = new Vector3(), v = new Vector3(), w = new Vector3(), old = new Vector3(), Y = new Vector3(0, 1, 0), HINGE = 1.5;
  const jawU = J("jawU"), jawD = J("jawD"), key = J("key"), browL = J("browL"), browR = J("browR"), gears = [J("gearA"), J("gearB")], stone = J("stone"), brush = J("brush"), teeth = Array.from({ length: COUNT }, (_, i) => J(`o${i}`)), tail = Array.from({ length: TAIL }, (_, i) => ({ bone: J(`s${i}`), at: new Vector3() }));
  /** The curl as nine places in equal steps. */
  const curl = (() => {
    const c = H.curl, fine: Vector3[] = [], at = (i: number) => c[clamp(i, 0, c.length - 1)]; for (let i = 0; i < c.length - 1; i++) for (let k = 0; k < 20; k++) { const t = k / 20, p = [0, 1, 2].map((n) => { const a = at(i - 1)[n], b = at(i)[n], d = at(i + 1)[n], g = at(i + 2)[n]; return 0.5 * (2 * b + (d - a) * t + (2 * a - 5 * b + 4 * d - g) * t * t + (3 * b - a - 3 * d + g) * t * t * t); }); fine.push(new Vector3(p[0], p[1], p[2])); } fine.push(new Vector3(...c[c.length - 1]));
    let far = 0; const l = fine.map((p, i) => (i ? (far += p.distanceTo(fine[i - 1])) : 0)); return Array.from({ length: TAIL }, (_, i) => { const goal = (far * i) / (TAIL - 1); let k = 1; while (k < fine.length - 1 && l[k] < goal) k++; return fine[k - 1].clone().lerp(fine[k], clamp((goal - l[k - 1]) / Math.max(1e-6, l[k] - l[k - 1]))); });
  })();

  const begin = (s: BossState) => { POSE.copy(from, now); if (s.act === "idle") cue.show++; act = s.act; done = 0; spat = false; };
  const badOne = (s: BossState): number => { const f = s.v ?? {}; return f.bad !== undefined && f.bad >= 0 ? Math.floor(f.bad) % COUNT : BAD[Math.min(lost.length, 2)]; };
  /** A part of a jaw: `at` in the coordinates of the closed box. */
  const onJaw = (out_: Vector3, up: boolean, x: number, y: number, z: number) => out_.set(x, y, z).applyQuaternion(up ? qU : qD).add(up ? pU : pD);

  const pose = (s: BossState, dt: number, rocket?: V3): void => {
    const f = s.v ?? {}, T = s.t, quick = first ? 9 : dt, still = calm ? 0.25 : 1; clock += dt;
    if (!first && T > 1e6) { bits.update(dt); drops.update(dt); return; } // one strange frame between two phases
    if (s.act !== act || T < last - 0.05) begin(s); last = T; const P = s.pos;
    const stage = s.stage ?? 0, gone = clamp(Math.round(f.gone ?? Math.min(stage, 3)), 0, 3); while (lost.length > gone) lost.pop();
    cue.t = T; cue.len = Math.max(0.05, s.len || 1); cue.clock = clock; cue.stage = stage; cue.locked = (f.locked ?? 0) > 0; cue.react = f.react ?? 0; cue.wrong = clamp(f.wrong ?? 0); cue.free = clamp(free.to(cue.wrong > 0 && cue.react ? 0 : 1, 0.06, quick));
    const rx = rocket ? rocket[0] - P[0] : 0, ry = rocket ? rocket[1] - P[1] : 0, gx = spot[0].to(f.tx ?? rx, cue.locked ? 0.01 : 0.06, quick), gy = spot[1].to(f.ty ?? ry, cue.locked ? 0.01 : 0.06, quick); cue.side = clamp(gx / 3, -1, 1);
    poseAct(goal, act, cue); POSE.blend(now, from, goal, first ? 1 : smooth(T / intoTime(act))); const p = now; if (f.open !== undefined) p.open = f.open + 0.05 * p.chat;
    // A tooth is out as soon as the rules say so. It flies away if this happens in front of the player.
while (lost.length < gone) { const i = lastBad >= 0 && lost.length === gone - 1 && !lost.includes(lastBad) ? lastBad : BAD.find((n) => !lost.includes(n)) ?? lost.length; lost.push(i); if (act === "hurt") { popped = i; fly.on = -1; fly.i = i; } }

    // The whole box.
    const sh = p.shake * 0.05 * still, yawTo = Math.atan2(rx, 16), pitchTo = -Math.atan2(ry, 16), yaw = turn[0].to(p.yaw + yawTo * p.look, 0.045, quick), pitch = turn[1].to(p.pitch + pitchTo * p.look, 0.045, quick), roll = turn[2].to(p.roll - yaw * 0.12, 0.03, quick), g = p.lunge;
    old.copy(place.position); place.position.set(P[0] + p.x + (gx - p.x) * g + sh * Math.sin(clock * 67), P[1] + p.y + (gy - p.y) * g + sh * Math.sin(clock * 79), P[2] + p.z + (-1.7 - P[2] - p.z) * g); place.quaternion.setFromEuler(e.set(pitch, yaw, roll, "YXZ")); const fat = 1 / Math.sqrt(clamp(p.tall, 0.5, 1.6)); place.scale.set(fat * SIZE, p.tall * SIZE, fat * SIZE); place.updateMatrix(); lastBad = badOne(s); bitten.set(P[0] + gx, P[1] + gy, 0);

    // Two halves with one hinge at the back.
    const open = Math.max(0, jaw.to(p.open, 0.012, quick)) + 0.085 * p.chat * Math.abs(Math.sin(clock * (calm ? 14 : 29))), a = 0.20 * open; qU.setFromEuler(e.set(-a, 0, 0)); qD.setFromEuler(e.set(a, 0, p.slide * 0.12)); pU.set(0, 0, HINGE).applyQuaternion(qU); pU.set(0, 0.52 * open - pU.y, -HINGE + pU.z); pD.set(0, 0, HINGE).applyQuaternion(qD); pD.set(p.slide, -0.52 * open - pD.y, -HINGE + pD.z);
    jawU.position.copy(pU); jawU.quaternion.copy(qU); jawD.position.copy(pD); jawD.quaternion.copy(qD);

    // Every tooth on its own.
    const which = act === "hurt" && T < 1.35 ? -1 : badOne(s), hurting = act === "hurt" && T < POP, tone = teethLook.uTooth.value;
    for (let i = 0; i < COUNT; i++) {
      const top = i < ROW, k = i % ROW, seat = H.seats[k], odd = H.odd[i], b = teeth[i], isBad = i === which || (hurting && i === popped), n = lost.indexOf(i), out_ = n >= 0 && !(hurting && i === popped), gold = out_ && act === "out" ? smooth((p.gold - n) * 2.5) : 0;
      const wave = p.wave * 0.13 * Math.max(0, Math.sin(clock * 15 - k * 0.75 + (top ? 0 : 1.2))), wob = isBad ? p.wobble : 0, hang = isBad && act !== "out" ? 1 + 0.25 * lost.length : 0, lean = hang * 0.13 * (seat[0] > 0 ? 1 : -1), tilt = 0.038 * odd[1] + lean + wob * 0.12 * Math.sin(clock * 13), deep = 1 + 0.05 * odd[2] + (gold > 0 ? 0.35 * Math.sin(gold * Math.PI) : 0);
      onJaw(b.position, top, seat[0], (H.lip + wave - hang * 0.05) * (top ? 1 : -1), seat[1] + hang * 0.11); b.quaternion.copy(top ? qU : qD).multiply(q.setFromAxisAngle(Y, seat[2])).multiply(q2.setFromEuler(e.set(wob * 0.10 * Math.cos(clock * 11), 0, tilt + (top ? 0 : Math.PI))));
      const size = out_ ? Math.max(gold, 0.0001) : 1; b.scale.set((1 + 0.05 * odd[0]) * size, deep * size, size); tone[i] = gold > 0 ? 1 : isBad && act !== "out" ? -1 : 0;
      if (i === which) onJaw(bad, top, seat[0], H.lip * (top ? 1 : -1) * 0.55, seat[1] + 0.2).applyMatrix4(place.matrix);
    }
    if (fly.on < 0 && !hurting) { // It flies in a high arc to the player's side, and turns.
      fly.on = 1.4; fly.at.copy(teeth[fly.i].position); fly.v.set(1.6 + 2 * hash(fly.i), 7.5, 7); }
    if (fly.on > 0) { fly.on = Math.max(0, fly.on - dt); fly.v.y -= 15 * dt; fly.at.addScaledVector(fly.v, dt); if (lost.includes(fly.i) && act !== "out") { const b = teeth[fly.i]; b.position.copy(fly.at); b.quaternion.setFromEuler(e.set(clock * 9, 0.4, clock * 7)); b.scale.setScalar(Math.max(0.0001, Math.min(1.15, fly.on * 4))); tone[fly.i] = -1; } }

    // Key, eyebrows, gears, and the two things that come later.
    onJaw(key.position, true, H.key[0], H.key[1], H.key[2]); key.quaternion.copy(qU).multiply(q.setFromAxisAngle(Y, 0.2 + p.key)); const k3 = quick > 1 ? 0 : dt, bl = brows[0].to(p.browL, 380, 19, k3), br = brows[1].to(p.browR, 380, 19, k3), by = brows[2].to(p.browY, 380, 19, k3); if (first) { brows[0].set(p.browL); brows[1].set(p.browR); brows[2].set(p.browY); }
    onJaw(browL.position, true, -H.brows[0], H.brows[1] + 0.06 + by, H.brows[2] + 0.12); browL.quaternion.copy(qU).multiply(q.setFromEuler(e.set(0, 0, 0.10 - bl))); onJaw(browR.position, true, H.brows[0], H.brows[1] + 0.06 + by, H.brows[2] + 0.12); browR.quaternion.copy(qU).multiply(q.setFromEuler(e.set(0, 0, -0.10 + br))); browL.scale.setScalar(1.12); browR.scale.setScalar(1.12);
    gears[0].position.set(H.gears[0][0], H.gears[0][1], H.gears[0][2]); gears[1].position.set(H.gears[1][0], H.gears[1][1], H.gears[1][2]); gears[0].quaternion.setFromEuler(e.set(0, 0, p.gears)); gears[1].quaternion.setFromEuler(e.set(0, 0, -p.gears * 1.35 + 0.2)); for (const o of gears) o.scale.setScalar(clamp(0.45 + open, 0.45, 1));
    stone.position.set(0.05, 0.02, 0.55); stone.scale.setScalar(held ? 0.0001 : Math.max(0.0001, p.stone * 1.06)); stone.quaternion.setFromEuler(e.set(0.1, 0.5, 0.15 + 0.04 * Math.sin(clock * 23) * p.stone));
    if (held) { held.visible = p.stone > 0.02; held.position.copy(stone.position); held.quaternion.setFromEuler(e.set(0.75, 0.5, 0.15 + 0.04 * Math.sin(clock * 23) * p.stone)); held.scale.setScalar(p.stone * HELD); }
    const far = 1 - p.brush; brush.position.set(p.brushX + far * 9 + 0.1, p.brushY + far * 2.5 + 0.40, 1.95 + far * 1.5); brush.quaternion.setFromEuler(e.set(-1.05 + 0.10 * Math.sin(clock * 11), 0.06, 0.20 + 0.06 * Math.sin(clock * 9))); brush.scale.setScalar(p.brush < 0.002 ? 0.0001 : 1.25);

    // The tail is a spring: it is late, and it swings on.
    if (dt > 0 && !first) { drag[0].to(clamp((place.position.x - old.x) / dt, -14, 14) * -0.055, 90, 7, dt); drag[1].to(clamp((place.position.y - old.y) / dt, -14, 14) * -0.036, 110, 7, dt); }
    for (let i = 0; i < TAIL; i++) { const u = i / (TAIL - 1), t = tail[i].at, c = curl[i], c0 = curl[0]; t.set(c0.x + 0.05 * Math.sin(u * 5), c0.y - u * H.long * 0.92, c0.z).lerp(c, clamp(p.curl, -0.1, 1.2)); const sway = p.wag * 0.24 * Math.sin(clock * 6.5 - u * 3.2) * u; t.x += sway + drag[0].x * u * u; t.y += clamp(drag[1].x, -0.9, 0.9) * u * u + 0.05 * Math.sin(clock * 5 - u * 4) * u * p.wag; t.x += pD.x; t.y += pD.y; t.z += pD.z * (1 - u); }
    for (let i = 0; i < TAIL; i++) { const b = tail[i].bone; v.copy(tail[Math.min(TAIL - 1, i + 1)].at).sub(tail[Math.max(0, i - 1)].at); const step = ((i === 0 || i === TAIL - 1 ? 1 : 2) * H.long) / (TAIL - 1), long = v.length(); b.position.copy(tail[i].at); if (long > 1e-5) b.quaternion.setFromUnitVectors(Y, v.divideScalar(long)); const thin = i === TAIL - 1 ? 1 : clamp(Math.sqrt(step / Math.max(long, 0.05)), 0.75, 1.25); b.scale.set(thin, i === TAIL - 1 ? 1 : clamp(long / step, 0.4, 2), thin); }

    teethLook.uState.value.set(p.light * clamp(open * 2), p.clean, act === "jam" || act === "gape" ? p.call : 0, p.hot);
    mouth.set(0, (pU.y + pD.y) / 2, 0.7).applyMatrix4(place.matrix); fx.mouth.copy(mouth); fx.mark.copy(bitten); fx.body.copy(place.matrix); fx.on.set(showMark ? p.mark : 0, p.shut, f.pull !== undefined ? Math.max(f.pull, 0) * (act === "sign" || act === "bite" ? 1 : 0) * clamp(p.wind * 2) : p.wind, p.foam);
    fx.more.set(p.shine0, p.shine1, p.shine2, p.pick); for (let i = 0; i < 3; i++) { const b = act === "out" ? teeth[lost[i] ?? BAD[i]] : null; if (b && now.shine1 < 1.05) fx.shine[i].copy(b.position); else fx.shine[i].set(i === 1 ? 1.35 : i ? 0.8 : -0.4, i === 1 ? 0.55 : i ? -0.3 : 0.1, 1.4); fx.shine[i].z += 0.35; fx.shine[i].applyMatrix4(place.matrix); }
    fx.pick.set(p.pickX, 0.02 + 0.10 * Math.sin(clock * 26), 1.55 + 0.12 * Math.sin(clock * 26)).applyMatrix4(place.matrix); fx.mesh.visible = fx.on.x + fx.on.z + fx.on.w + fx.more.x + fx.more.y + fx.more.z + fx.more.w > 0.004;
    loosen(s, dt); first = false; bits.update(dt); drops.update(dt);
  };

  /** Breath, water, foam bubbles, crumbs and glitter. */
  const loosen = (s: BossState, dt: number) => {
    if (dt <= 0) return; const p = now, less = calm ? 0.5 : 1; w.set(0, 0, 1).applyQuaternion(place.quaternion); const r = hash(clock * 43), r2 = hash(clock * 19), r3 = hash(clock * 31);
    puff += dt * less * p.breath * 9; if (puff > 1) { puff--; const hole = act === "hurt" && lost.length ? v.copy(teeth[lost[lost.length - 1]].position).applyMatrix4(place.matrix) : mouth; bits.puff(hole.x + (r - 0.5) * (act === "hurt" ? 0.1 : 1), hole.y, hole.z + 0.8, w.x * 2 + (r - 0.5), 0.8 + r2, 2.2, act === "hurt" ? 0.55 : 0.9, 0.6, 1); }
    wet += dt * less * (110 * p.rinse + 14 * p.foam * p.brush); while (wet > 1) { wet--; const a = hash(clock * 7 + wet), b = hash(clock * 11 + wet * 3), c = hash(clock * 23 + wet * 5); v.set((a - 0.5) * 3.8, (b - 0.5) * 1.8, 1.4).applyMatrix4(place.matrix); drops.drop(v.x, v.y, v.z, (a - 0.5) * 9, 1.5 + 3 * b, 2 * c, 0.06 + 0.06 * c, 0.9); }
    if (act === "bite" && !done && s.t > cue.len * CLACK) { done = 1; for (let i = 0; i < 6; i++) { const k = i * 1.05; bits.puff(place.position.x + Math.cos(k) * 2.6, place.position.y + Math.sin(k) * 0.5, place.position.z + 2.2, Math.cos(k) * 5, Math.sin(k) * 3, 1, 0.9, 0.35, 1); } }
    if (act === "jam" && !done && s.t > cue.len - 0.3) { done = 1; for (let i = 0; i < 9; i++) bits.crumb(mouth.x, mouth.y, mouth.z + 0.6, (hash(i) - 0.5) * 7, 3 * hash(i + 4), 3, 0.09 + 0.10 * hash(i + 8)); }
    if (act === "hurt" && !done && s.t > POP) { done = 1; for (let i = 0; i < 5; i++) bits.puff(bad.x, bad.y, bad.z + 0.5, (hash(i) - 0.5) * 4, (hash(i + 5) - 0.3) * 4, 2, 0.7, 0.4, 1); }
    if (act === "out" && done < 3 && s.t > FAREWELL.gold + done * 0.3) { const b = v.copy(teeth[lost[done] ?? BAD[done]].position).applyMatrix4(place.matrix); done++; for (let i = 0; i < 5; i++) bits.crumb(b.x, b.y, b.z + 0.4, (hash(i + done) - 0.5) * 5, 2 + 3 * hash(i + 4), 2, 0.05 + 0.05 * hash(i)); }
    if (cue.react === 2 && cue.wrong > 0) { if (!spat && cue.wrong < 0.52) { spat = true; for (let i = 0; i < 22; i++) { const k = i * 0.62; bits.crumb(mouth.x, mouth.y, mouth.z + 0.9, Math.cos(k) * (3 + 4 * hash(i)), Math.sin(k) * (2 + 4 * hash(i + 3)) + 1, 3, 0.05 + 0.08 * hash(i + 6)); } } } else spat = false;
  };
  return { root, pose, mouth, bad, bitten, on(part, x, y, z, out_) { const b = part === "key" ? key : brush; return out_.set(x, y, z).multiply(b.scale).applyQuaternion(b.quaternion).add(b.position).applyMatrix4(place.matrix); }, setMark(on) { showMark = on; }, hold(rock) { if (held) place.remove(held); held = rock; rock.visible = false; place.add(rock); }, setCalm(on) { calm = on; }, dispose() { parts.dispose(); bits.dispose(); drops.dispose(); fx.dispose(); root.removeFromParent(); } };
}
