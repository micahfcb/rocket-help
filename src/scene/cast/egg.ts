/**
 * Boss 1, the giant egg with horns, and the chick inside it.
 *
 *   await loadEgg(tier);              while the place loads
 *   const egg = createEgg();          scene.add(egg.root) once, and leave root where it is: pose() moves the body itself
 *   egg.pose(state.boss, dt, rocket)  every frame. The rocket's place is optional: the eyes follow it
 *
 * The rules are never changed. egg-pose.ts says what each act looks like, this file puts it on the bones.
 */
import { Euler, Group, Object3D, Quaternion, Vector3 } from "three";
import type { BossState, V3 } from "../../contract.ts";
import { createBits } from "./egg-bits.ts";
import { buildEgg, eggFiles, eggLook, type Joint } from "./egg-model.ts";
import { blendPose, copyPose, HATCH, intoTime, newPose, poseAct, react, type Cue } from "./egg-pose.ts";

export { loadEgg, freeEgg } from "./egg-model.ts";
export type EggActor = { root: Object3D; pose(state: BossState, dt: number, rocket?: V3): void; setCalm(on: boolean): void; dispose(): void };

const PIECES = ["capL", "capF", "capR", "chip", "face", "sideL", "lowL", "sideR", "lowR", "backR", "backL", "backD", "footL", "footR"] as const;
/** Seconds after the shell comes apart when each piece lets go. The cap goes first. The face is dust at once: nobody should see a broken face fly. */
const LET_GO: Record<(typeof PIECES)[number], number> = { capL: -0.93, capF: -0.9, capR: -0.95, chip: -0.93, sideL: 0.04, sideR: 0, backR: 0.05, backL: 0.09, lowL: 0.14, lowR: 0.1, backD: 0.17, footL: 0.24, footR: 0.21, face: 0 };
const NOSTRIL = new Vector3(0, -0.16, 1.95);
const clamp = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x)), smooth = (x: number) => { const k = clamp(x, 0, 1); return k * k * (3 - 2 * k); };
const hash = (n: number) => { const s = Math.sin(n * 127.1) * 43758.5453; return s - Math.floor(s); };

/** Arrives late and without a bounce. `half` is the time for half of the way. */
class Lag {
  x = 0; v = 0;
  to(goal: number, half: number, dt: number) { const y = 1.386 / half, gap = this.x - goal, push = this.v + gap * y, e = Math.exp(-y * dt); this.x = goal + e * (gap + push * dt); this.v = e * (this.v - push * y * dt); return this.x; }
  set(x: number) { this.x = x; this.v = 0; }
}

export function createEgg(): EggActor {
  const files = eggFiles(); if (!files) throw new Error("Call loadEgg(tier) before createEgg()");
  const parts = buildEgg(files), { joints } = parts, joint = (n: string): Joint => joints.get(n)!, bits = createBits();
  const root = new Group(), body = new Group(); root.name = "egg boss"; body.add(parts.egg, parts.chick); root.add(body, bits.group);

  const now = newPose(), from = newPose(), goal = newPose();
  const cue: Cue = { t: 0, len: 1, clock: 0, stage: 0, fake: false, angry: false, turn: 0, worry: false, way: 1 };
  let act = "", last = 0, clock = 0, calm = false, first = true, blinkAt = 2, blinks = 0, dust = 0, steam = 0, chipAt = -1, stapleAt = -1, tugs = 0, sneezed = false, burst = false;
  const yaw = new Lag(), gazeX = new Lag(), gazeY = new Lag(), headX = new Lag(), headY = new Lag(), flop = new Lag(), slip = new Lag(), heat = new Lag(); let pitchBefore = 0;
  const e = new Euler(0, 0, 0, "YXZ"), q = new Quaternion(), turn = new Quaternion(), v = new Vector3(), w = new Vector3(), Y = new Vector3(0, 1, 0);
  const eyes = [["L", -1], ["R", 1]].map(([n, s]) => ({ side: s as number, eye: joint(`eye${n}`), up: joint(`lidU${n}`), down: joint(`lidD${n}`), brow: joint(`brow${n}`), ridge: joint(`ridge${n}`), corner: joint(`corner${n}`), cheek: joint(`cheek${n}`), horn: joint(`horn${n}`) }));
  const jaw = joint("jaw"), lip = joint("lip"), band = joint("band"), pieces = PIECES.map((n) => ({ name: n, bone: joint(`p_${n}`), way: joint(`p_${n}`).rest.clone().multiply(new Vector3(1, 0.35, 1)).normalize() })), staples = [0, 1, 2].map((i) => joint(`staple${i}`));
  const chick = joint("chick"), chead = joint("chead"), beak = joint("cbeak"), wings = [joint("wingL"), joint("wingR")], ceyes = [joint("ceyeL"), joint("ceyeR")];

  /** A place on the body in the world. */
  const place = (x: number, y: number, z: number, out: Vector3) => out.set(x, y, z).applyQuaternion(body.quaternion).add(body.position);

  const begin = (s: BossState) => {
    copyPose(from, now); if (s.act === "idle") { cue.turn++; cue.worry = act !== "" && s.stage > stageSeen; stageSeen = s.stage; }
    act = s.act; tugs = 0; sneezed = burst = false;
    if (act === "open") for (let i = 0; i < 9; i++) { const a = i * 0.7; bits.puff(s.pos[0] + Math.cos(a) * 1.6, s.pos[1] - 1.6 + 0.3 * hash(i), s.pos[2] + 1.4 + Math.sin(a) * 1.2, Math.cos(a) * 3.4, 1.4, Math.sin(a) * 3 + 0.8, 1.3 + hash(i + 4), 0.8, 0); }
    if (act === "hurt") {
      if (s.stage === 1) stapleAt = clock; if (s.stage === 2) chipAt = clock;
      for (let i = 0; i < 16; i++) { const a = hash(i + 3) * 6.28, r = 0.5 + hash(i + 9); bits.crumb(s.pos[0] + Math.cos(a) * r, s.pos[1] + 0.8 + Math.sin(a) * r, s.pos[2] + 1.3, Math.cos(a) * 5 * r, Math.sin(a) * 4 + 3, 2 + 4 * hash(i), 0.06 + 0.13 * hash(i + 20)); }
      for (let i = 0; i < 4; i++) bits.puff(s.pos[0] + i - 1.5, s.pos[1] + 0.8, s.pos[2] + 1.4, (i - 1.5) * 2, 1, 1, 1.6, 0.6, 0);
    }
  };
  let stageSeen = 0, beforeX = 0;

  const blink = () => { const t = clock - blinkAt; if (t > 0.16) { blinks++; blinkAt = clock + 1.6 + 3 * hash(blinks); } return t < 0 ? 0 : t < 0.05 ? t / 0.05 : Math.max(0, 1 - (t - 0.05) / 0.1); };

  const pose = (s: BossState, dt: number, rocket?: V3): void => {
    clock += dt; if (s.act !== act || s.t < last - 0.05) begin(s); last = s.t;
    if (s.stage < stageSeen || (s.stage === 0 && (chipAt >= 0 || stapleAt >= 0))) { stageSeen = s.stage; chipAt = stapleAt = -1; cue.turn = 0; bits.clear(); }
    const over = s.act === "out", hard = s.v.hard ?? 0, angry = (s.v.angry ?? 0) > 0 && !over;
    cue.t = s.t; cue.len = Math.max(0.05, s.len); cue.clock = clock; cue.stage = s.stage; cue.fake = (s.v.fake ?? 0) > 0; cue.angry = angry;
    if (Math.abs(s.pos[0] - beforeX) > 0.004) cue.way = Math.sign(s.pos[0] - beforeX); beforeX = s.pos[0];
    poseAct(goal, s.act, cue); react(goal, s.act, s.v.wrong ?? 0, s.v.blink ?? 0, hard, clock);
    blendPose(now, from, goal, first ? 1 : smooth(s.t / intoTime(s.act)));
    const p = now, still = calm ? 0.25 : 1;

    // The body: turned toward the nose of the rules, then the pose on top.
    const wantYaw = Math.atan2(s.nose[0], s.nose[2]); if (first) yaw.set(wantYaw * p.face);
    const y = yaw.to(wantYaw * p.face, s.act === "attack" ? 0.02 : 0.11, dt), sh = p.shake * 0.05 * still;
    body.position.set(s.pos[0] + p.x + sh * Math.sin(clock * 61), s.pos[1] + p.y + sh * Math.sin(clock * 73 + 1), s.pos[2] + p.z);
    q.setFromEuler(e.set(p.pitch, y, p.roll + sh * 0.5 * Math.sin(clock * 67 + 2), "YXZ")).multiply(turn.setFromAxisAngle(Y, p.spin));
    body.quaternion.copy(q); const thin = 1 / Math.sqrt(p.tall); body.scale.set(thin, p.tall, thin);

    // Eyes lead, the head follows a moment later. Both work in the space of the body.
    if (rocket) v.set(rocket[0], rocket[1], rocket[2]).sub(body.position); else v.set(s.nose[0], s.nose[1], s.nose[2]);
    v.applyQuaternion(turn.copy(q).invert()).normalize();
    const lookX = clamp(Math.atan2(v.x, Math.abs(v.z) + 0.05), -0.6, 0.6) * p.gaze + p.eyeX, lookY = clamp(Math.asin(clamp(v.y, -1, 1)), -0.4, 0.5) * p.gaze + p.eyeY;
    const ex = gazeX.to(clamp(lookX, -0.62, 0.62), 0.03, dt), ey = gazeY.to(clamp(lookY, -0.45, 0.55), 0.03, dt), hx = headX.to(ex, 0.13, dt), hy = headY.to(ey, 0.13, dt);

    // Horns and band hang a little behind every fast nod.
    const nod = dt > 0 ? clamp((p.pitch - pitchBefore) / dt, -9, 9) : 0; pitchBefore = p.pitch; const lag = flop.to(-nod * 0.035, 0.06, dt);
    const shut = blink(), hot = heat.to(p.heat, p.heat > heat.x ? 0.05 : 0.12, dt), hatch = over ? s.t - HATCH.apart : -9;
    eggLook.uGap.value.set(p.gap1 + 0.016 * Math.sin(clock * 4.1) * (s.stage > 0 ? 1 : 0), p.gap2 + 0.016 * Math.sin(clock * 5.3 + 1) * (s.stage > 1 ? 1 : 0));
    eggLook.uBend.value.set(p.bendX + 0.10 * hx, p.bendZ - 0.12 * hy, p.twist + 0.16 * hx, p.fat);
    eggLook.uMood.value.set(hard, Math.max(s.v.blink ?? 0, 0), p.blush, angry ? 1 : 0); eggLook.uHeat.value.set(hot, over ? 1.6 + 2.2 * smooth((s.t - 0.4) / 0.7) * (1 - 1.25 * smooth((s.t - HATCH.apart) / 0.5)) : 1.5);

    if (over && hatch >= 0 && !burst) {
      burst = true;
      for (let i = 0; i < 26; i++) { const a = hash(i + 40) * 6.28, m = 1.5 * Math.sqrt(hash(i + 71)); place(Math.cos(a) * m, Math.sin(a) * m * 1.3, 1.5, v); if (i < 11) bits.puff(v.x, v.y, v.z, Math.cos(a) * 3.4, Math.sin(a) * 3 + 0.5, 1.5, 2.6 + hash(i), 0.8, 0); bits.crumb(v.x, v.y, v.z, Math.cos(a) * 5 * m, Math.sin(a) * 4 * m + 3, 2 + 3 * hash(i), 0.08 + 0.14 * hash(i + 9)); }
    }
    for (const f of eyes) {
      const d = f.side, L = d < 0, lid = Math.min(1, Math.max(L ? p.lidL : p.lidR, shut * (over ? 0 : 1))), low = Math.max(p.low, shut), ang = L ? p.angL : p.angR, lift = L ? p.browL : p.browR, side = L ? p.cornerL : p.cornerR;
      f.eye.rotation.set(-ey * 0.62, ex * 0.68, 0, "YXZ"); f.up.rotation.set(-0.86 + 1.66 * lid - ey * 0.25 * (1 - lid), 0, d * ang * 0.42 * (1 - 0.7 * lid)); f.down.rotation.set(0.62 - 0.86 * low, 0, -d * ang * 0.12);
      f.brow.position.set(f.brow.rest.x - d * Math.max(0, ang) * 0.12, f.brow.rest.y + lift * 0.85 + hy * 0.06, f.brow.rest.z - Math.max(0, lift) * 0.16); f.brow.rotation.z = d * ang * 0.85;
      f.ridge.position.set(f.ridge.rest.x, f.ridge.rest.y + lift * 0.7, f.ridge.rest.z); f.corner.position.set(f.corner.rest.x + d * p.wide, f.corner.rest.y + side, f.corner.rest.z - p.wide * 0.35);
      f.cheek.position.set(f.cheek.rest.x + d * p.cheek * 0.4, f.cheek.rest.y + p.cheek + side * 0.5, f.cheek.rest.z + p.cheek * 0.5);
      f.horn.rotation.set(p.hornFwd + lag, 0, d * p.hornIn + d * (L ? p.hornL : p.hornR));
    }
    jaw.position.set(jaw.rest.x + p.jawX, jaw.rest.y - p.jaw * 0.85, jaw.rest.z); jaw.rotation.set(Math.max(0, p.jaw) * 0.42, 0, p.jawX * 0.5); lip.position.set(lip.rest.x, lip.rest.y + p.lip, lip.rest.z + p.lip * 0.3);

    // The belt sits looser after every hit.
    const loose = slip.to(p.bandDown + (over ? 0 : 0.05 * s.stage), 0.08, dt); band.position.copy(band.rest).setY(band.rest.y - loose); band.rotation.set(lag * 0.25, 0, p.bandTilt + (over ? 0 : 0.03 * s.stage)); band.scale.setScalar(1 + loose * 0.22);
    shell(s, hatch, over); inside(s, over, rocket); breathe(s, dt, angry, hot, over);
    first = false; bits.update(dt);
  };

  /** Pieces, chip and staples: at home, or on their way. */
  const shell = (s: BossState, hatch: number, over: boolean) => {
    const gone = over && hatch >= 0; parts.open(s.stage > 0 || over, gone); eggLook.uApart.value = gone ? 1 : 0; eggLook.uShow.value = over ? 1 + 0.4 * smooth((hatch + 0.2) / 0.5) : 1;
    for (let i = 0; i < pieces.length; i++) {
      const { name, bone, way } = pieces[i]; let t = hatch - LET_GO[name]; bone.scale.setScalar(1);
      if (name === "chip" && s.stage > 1) t = clock - chipAt;
      if (t <= 0 || (!over && name !== "chip") || (name === "chip" && s.stage < 2 && !over)) { bone.position.copy(bone.rest); bone.rotation.set(0, 0, 0); continue; }
      if (name === "face") { bone.position.copy(bone.rest); bone.rotation.set(0, 0, 0); continue; } // not drawn any more
      const cap = name.startsWith("cap"), fast = cap ? 2.6 : name === "chip" ? 4 : 2.8, lift = cap ? 6.4 : 1.8, h = hash(i + 2) - 0.5;
      bone.position.copy(bone.rest).addScaledVector(way, fast * t); bone.position.y += lift * t - 4.2 * t * t;
      bone.rotation.set((cap ? -1.6 : 1.3 * way.z) * t + h * t, h * 3 * t, -1.5 * way.x * t); if (name === "chip" && t > 2.5) bone.scale.setScalar(0);
    }
    for (let i = 0; i < 3; i++) {
      const b = staples[i], t = s.stage < 1 ? 0 : clock - stapleAt - i * 0.04; b.position.copy(b.rest); b.rotation.set(0, 0, 0); b.scale.setScalar(t > 1.6 ? 0 : 1);
      if (t > 0 && t < 1.6) { b.position.x += (i - 1) * 2.4 * t; b.position.y += 3 * t - 4 * t * t; b.position.z -= (3 + i) * t; b.rotation.set(9 * t, 5 * t * (i - 1), 7 * t); }
    }
    if (over) {
      // Belt and horns jump off like a hat.
      const t = hatch - LET_GO.capR; if (t > 0) { band.position.y += 7.2 * t - 4.4 * t * t; band.position.z -= 1.2 * t; band.position.x += 0.9 * t; band.rotation.set(-0.9 * t, 0.7 * t, -1.5 * t); }
    }
  };

  /** Somebody is in there. First a shadow in the crack, then an eye at the hole, then a chick. */
  const inside = (s: BossState, over: boolean, rocket?: V3) => {
    parts.chick.visible = over || s.stage > 0; if (!parts.chick.visible) return;
    const c = clock, t = s.t; let blinkC = Math.max(0, 1 - Math.abs(((c * 0.43) % 1) - 0.5) * 24), open = 0, flap = 0.12 + 0.08 * Math.sin(c * 3), squash = 1, size = 1, greet = 0;
    chead.rotation.set(0, 0, 0); chick.rotation.set(0, 0, 0);
    if (!over) {
      if (s.stage === 1) { chick.position.set(-0.34 + 0.22 * Math.sin(c * 1.7), 1.55 + 0.22 * Math.sin(c * 2.6), 0.30); chick.rotation.set(0.1, -0.5 + 0.3 * Math.sin(c * 1.1), 0.12 * Math.sin(c * 5)); }
      else { const duck = smooth(Math.sin(c * 0.9) * 3 - 1.6); chick.position.set(0.40, 1.92 - 0.75 * duck + 0.04 * Math.sin(c * 6), 0.42); chick.rotation.set(-0.05, 0.62 + 0.18 * Math.sin(c * 1.4), 0.1 * Math.sin(c * 2)); }
      size = 0.92;
    } else {
      // It peeks over the edge, hops out to the player and stands there large and proud. It looks, sneezes, is surprised, waves, and flies off.
      const { peek, apart, sneeze, wave, off } = HATCH, up = smooth((t - peek) / 0.3), free = smooth((t - apart) / 0.5), go = Math.max(0, t - off), in_ = smooth((t - sneeze + 0.45) / 0.38) * (t < sneeze ? 1 : 0), puff = t >= sneeze ? Math.exp(-(t - sneeze) * 6) : 0;
      const near = smooth((t - apart - 0.05) / 0.45), hello = smooth((t - wave) / 0.12) * (1 - smooth((t - off + 0.12) / 0.12)), look = smooth((t - apart - 0.4) / 0.12);
      size = 1.25 + 0.3 * near;
      // Where it stands is a place in the picture, not on the egg: in the middle, or beside the rocket when that is there.
      const rx = rocket ? rocket[0] : 9, side = Math.abs(rx) < 3.4 ? (rx > 0 ? -3 : 3) : 0;
      v.set(rx * 0.125 * (rocket ? 1 : 0) + side, 1.5, 8).sub(body.position).applyQuaternion(turn.copy(body.quaternion).invert()).divide(body.scale);
      const hop = Math.sin(near * Math.PI) * 1.6, bob = 0.07 * Math.sin(c * 5) * near;
      chick.position.set(0.05, 0.2 + 1.55 * up, 0.1).lerp(v, near); chick.position.y += hop + bob; chick.position.z -= 0.9 * puff;
      chick.position.x += 9 * go * go * go * 6 + 0.5 * Math.sin(go * 11) * Math.min(1, go * 4); chick.position.y += -0.35 * Math.sin(Math.min(1, go * 3) * Math.PI) + 34 * go * go; chick.position.z -= 14 * go;
      const watch = smooth((t - peek - 0.12) / 0.08) * 0.5 - smooth((t - peek - 0.3) / 0.08) + smooth((t - apart + 0.05) / 0.1) * 0.5;
      chead.rotation.set(-0.5 * in_ + 0.8 * puff - 0.05 * look, watch, 0.28 * look * (1 - smooth((t - sneeze + 0.5) / 0.1)) * Math.sin(c * 3) + 0.22 * hello * Math.sin(c * 6));
      chick.rotation.set(-0.3 * in_ + 0.35 * puff - 0.3 * Math.min(1, go * 3), 0.7 * Math.min(1, go * 3) + 0.05 * Math.sin(c * 2) * near, 0.12 * hello - 0.4 * Math.min(1, go * 3));
      squash = 1 + 0.14 * in_ - 0.3 * puff + 0.12 * Math.sin(Math.min(1, near * 1.2) * Math.PI) - 0.1 * bump(t, apart + 0.5); open = 0.3 * in_ + 1.1 * puff + 0.7 * smooth((t - apart - 0.02) / 0.1) * (1 - smooth((t - apart - 0.45) / 0.15)) + 0.55 * hello * Math.abs(Math.sin(c * 9));
      flap = 0.1 + (free * (1 - near) + Math.min(1, go * 6)) * (0.3 + 0.7 * Math.abs(Math.sin(c * 26))) + 0.25 * in_ + 0.5 * puff; greet = hello;
      blinkC = Math.max(in_ * 0.9, puff > 0.25 ? 1 : 0, bump(t, apart + 0.62), bump(t, apart + 0.8), bump(t, wave + 0.05));
      if (!sneezed && t >= sneeze) {
        sneezed = true; chick.updateWorldMatrix(true, false); w.set(0, 0.2, 0.7).applyMatrix4(chick.matrixWorld);
        for (let i = 0; i < 9; i++) bits.puff(w.x, w.y, w.z, (hash(i) - 0.5) * 5, (hash(i + 5) - 0.7) * 3, 2 + 2 * hash(i + 8), 0.8 + 0.8 * hash(i), 0.7, 1);
      }
    }
    chick.scale.set(size / Math.sqrt(squash), size * squash, size / Math.sqrt(squash)); beak.rotation.x = 0.7 * open; for (const b of ceyes) b.scale.set(1 + 0.06 * blinkC, 1 - 0.9 * blinkC, 1);
    wings[0].rotation.z = -2.2 * flap; wings[1].rotation.z = 2.2 * flap * (1 - greet) + greet * (2.35 + 0.45 * Math.sin(c * 17));
  };

  /** Steam from the nose, and the sweat of shell dust while it pulls. */
  const breathe = (s: BossState, dt: number, angry: boolean, hot: number, over: boolean) => {
    if (over || dt <= 0) { if (over && s.t > HATCH.apart && s.t < HATCH.apart + 0.3) { dust += dt * 40; while (dust > 1) { dust--; const a = hash(clock * 91 + dust) * 6.28; bits.crumb(s.pos[0] + Math.cos(a) * 1.4, s.pos[1] + 2 * hash(clock * 7) - 1, s.pos[2] + Math.sin(a) * 1.4, Math.cos(a) * 3, 2, Math.sin(a) * 3 + 1, 0.05 + 0.12 * hash(clock * 13)); } } return; }
    const snort = s.act === "sign" ? 5 + 5 * hot : angry ? 5 : s.act === "idle" && s.t > 0.2 && s.t < 0.6 && cue.turn % 3 === 2 ? 12 : 0;
    steam += dt * snort; while (steam > 1) { steam--; const d = hash(clock * 31) > 0.5 ? 1 : -1; place(NOSTRIL.x + d * 0.09, NOSTRIL.y, NOSTRIL.z, v); w.set(d * 1.6, -0.9, 2.4).applyQuaternion(body.quaternion); bits.puff(v.x, v.y, v.z, w.x, w.y, w.z, 0.55, 0.7, 1); }
    if ((s.v.hard ?? 0) > 0.05) { steam += dt * 4; if (steam > 1) { steam--; const a = hash(clock * 17) * 6.28; place(Math.cos(a) * 1.5, 1 + hash(clock), Math.sin(a) * 1.5, v); bits.puff(v.x, v.y, v.z, 0, 1.2, 0, 0.9, 0.9, 1); } }
    if (s.act === "open" && s.t > 0.62) {
      const n = Math.floor((s.t - 0.62) / 0.28);
      if (n > tugs) { tugs = n; const k = (s.t - 0.62) % 1.5 < 1.12 || s.len - s.t < 0.5 ? 1 : 0; for (let i = 0; i < 4 * k; i++) { const a = hash(n * 7 + i) * 6.28; place(Math.cos(a) * 1.35, 0.4 + 1.2 * hash(i + n), Math.sin(a) * 1.35, v); bits.crumb(v.x, v.y, v.z, Math.cos(a) * 1.8, 1.5 + hash(i + n * 3), 1 + hash(i), 0.035 + 0.06 * hash(n + i * 5)); if (i < 2) bits.puff(v.x, v.y, v.z, Math.cos(a) * 1.2, 0.8, 0.6, 0.8, 0.6, 0); } }
    }
  };

  return { root, pose, setCalm(on) { calm = on; }, dispose() { parts.dispose(); bits.dispose(); root.removeFromParent(); } };
}
const bump = (t: number, at: number) => (t > at && t < at + 0.11 ? 1 : 0);
