/**
 * Boss 3, the winged unicorn: a vain star with a horn in three colors, grand dark wings, and its own brass rail to stand on.
 *
 *   await loadUnicorn(tier);              while the place loads
 *   const star = createUnicorn();         scene.add(star.root) once, and leave root where it is: pose() moves the body itself
 *   star.pose(state.boss, dt, rocket)     every frame. The rocket's place is optional: the eyes follow it
 *   star.mouth, star.horn                 places in the world after pose(): there the wave of fire starts, and there the water aims
 *
 * Every field in `boss.v` may be missing. The rules are never changed. unicorn-pose.ts says what each act looks like, this file puts it on the bones.
 */
import { Euler, Group, Object3D, Quaternion, Vector3 } from "three";
import type { BossState, V3 } from "../../contract.ts";
import { createBits } from "./egg-bits.ts";
import { createDrops } from "./letters-bits.ts";
import { createMagic, Magic } from "./unicorn-bits.ts";
import { buildUnicorn, unicornFiles, unicornLook, type Joint } from "./unicorn-model.ts";
import { blendPose, BRIDGE, copyPose, FAREWELL, intoTime, newPose, poseAct, ramp, type Cue } from "./unicorn-pose.ts";

export { loadUnicorn, freeUnicorn } from "./unicorn-model.ts";
export type UnicornActor = { root: Object3D; pose(state: BossState, dt: number, rocket?: V3): void; mouth: Vector3; horn: Vector3; setCalm(on: boolean): void; dispose(): void };

/** The long feathers of a wing as in art/unicorn.py: length, place on the arm (0 elbow, 1 wrist, under 0 on the upper arm), and the angle in the folded cloak in degrees. */
const LONG: readonly (readonly [number, number, number])[] = [[4.25, 1.02, 15], [4.28, 1, 12.6], [4.18, 0.96, 10.4], [4.02, 0.9, 8.4], [3.8, 0.82, 6.6], [3.52, 0.73, 5], [3.24, 0.63, 3.6], [2.96, 0.52, 2.4], [2.7, 0.4, 1.4], [2.46, 0.27, 0.6], [2.24, 0.13, 0], [2.02, -0.02, 0], [1.8, -0.25, 1]];
const UPPER = 1.3, LOWER = 2.08, SHOULDER = { x: 0.55, y: -1.02, z: -0.34 }, HOOF = -2.24, RAIL = -2.32, HORN = 1.72;
/** This feather is cut by a star. It grows again before the next breath. */
const CUT = { side: 1, k: 2 };

const clamp = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x)), smooth = (x: number) => { const k = clamp(x, 0, 1); return k * k * (3 - 2 * k); };
const hash = (n: number) => { const s = Math.sin(n * 127.1) * 43758.5453; return s - Math.floor(s); };

/** Arrives late and without a bounce. `half` is the time for half of the way. */
class Lag {
  x = 0; v = 0;
  to(goal: number, half: number, dt: number) { const y = 1.386 / half, gap = this.x - goal, push = this.v + gap * y, e = Math.exp(-y * dt); this.x = goal + e * (gap + push * dt); this.v = e * (this.v - push * y * dt); return this.x; }
  set(x: number) { this.x = x; this.v = 0; }
}
/** Goes past its goal and swings back: feathers, hair, ears. */
class Spring {
  x = 0; v = 0;
  to(goal: number, stiff: number, brake: number, dt: number) { const n = Math.max(1, Math.ceil(dt * 90)), h = dt / n; for (let i = 0; i < n; i++) { this.v += ((goal - this.x) * stiff - this.v * brake) * h; this.x += this.v * h; } return this.x; }
  set(x: number) { this.x = x; this.v = 0; }
}

export function createUnicorn(): UnicornActor {
  const files = unicornFiles(); if (!files) throw new Error("Call loadUnicorn(tier) before createUnicorn()");
  const parts = buildUnicorn(files), J = (n: string): Joint => parts.joints.get(n)!, bits = createBits("#f7c343"), drops = createDrops(), magic = createMagic();
  const root = new Group(), place = new Group(); root.name = "unicorn boss"; place.add(parts.mesh); root.add(place, bits.group, drops.mesh, magic.mesh);

  const now = newPose(), from = newPose(), goal = newPose(), cue: Cue = { t: 0, len: 1, clock: 0, stage: 0, side: 0, turn: 0, lock: -1, wet: 0, hide: 0, fake: false, react: 0, wrong: 0, show: 0, speed: 0, free: 1 };
  let act = "", last = 0, clock = 0, calm = false, first = true, blinkAt = 2, blinks = 0, drip = 0, sparkle = 0, oldX = 0, cutAt = -99, grown = 1, hadWrong = 0, done = 0;
  const turn = new Lag(), wet = new Lag(), hide = new Lag(), free = new Lag(), speed = new Lag(), gaze = [new Lag(), new Lag()], railX = new Lag(), railY = new Lag(), hair = [new Spring(), new Spring()], ears = [new Spring(), new Spring()], tail = new Spring(), bands = [new Lag(), new Lag(), new Lag()], headTurn = [new Lag(), new Lag(), new Lag()];
  const mouthAt = new Vector3(), hornAt = new Vector3();

  // Scratch. Nothing is made while the game runs.
  const e = new Euler(), q = new Quaternion(), q2 = new Quaternion(), v = new Vector3(), w = new Vector3(), Z = new Vector3(0, 0, 1), one = new Vector3(1, 1, 1), aim = new Vector3();
  const body = J("body"), head = J("head"), trunk = J("trunk"), horn = J("horn"), rail = J("rail"), hair0 = J("hair0"), hair1 = J("hair1"), hair2 = J("hair2"), star = J("star"), tails = [J("tail0"), J("tail1"), J("tail2")];
  const lips = { l: J("mcL"), r: J("mcR"), u: J("mU"), d: J("mD") };
  const legs = [["legAL", 0], ["legAR", Math.PI], ["legBL", Math.PI], ["legBR", 0]].map(([n, phase]) => ({ bone: J(n as string), phase: phase as number }));
  const sides = (["L", "R"] as const).map((n, i) => ({
    n, s: i ? 1 : -1, eye: J(`eye${n}`), up: J(`lidU${n}`), down: J(`lidD${n}`), ear0: J(`ear${n}0`), ear1: J(`ear${n}1`), cheek: J(`cheek${n}`), puff: J(`puff${n}`), arm0: J(`arm${n}0`), arm1: J(`arm${n}1`),
    a: new Lag(), b: new Lag(), fan: new Lag(), out: new Lag(), inn: new Lag(), sweep: new Lag(), front: new Lag(), turn: new Quaternion(), at: new Vector3(),
    long: LONG.map(([l, on, ang], k) => ({ a: J(`f${n}${k}a`), b: J(`f${n}${k}b`), l, on, rest: (ang * Math.PI) / 180, u: k / 12, bend: new Spring(), k })),
  }));

  const begin = (s: BossState) => {
    copyPose(from, now); if (s.act === "idle") cue.show++; act = s.act; done = 0; if (act !== "sign" && act !== "blow") cue.lock = -1; if (act === "sign") cue.lock = -1;
    if (act === "hurt") { // The light of a band bursts into sparks and one cloud of steam.
      const { x, y, z } = hornAt; for (let i = 0; i < 14; i++) { const k = i * 0.45; bits.crumb(x, y, z + 0.3, Math.cos(k) * 4.5, Math.sin(k) * 4 + 2.5, 2 + 3 * hash(i), 0.05 + 0.09 * hash(i + 5)); }
      for (let i = 0; i < 6; i++) bits.puff(x, y, z + 0.3, (i - 2.5) * 1.3, 1.6 + hash(i), 1, 1.5, 0.8, 1);
    }
  };
  const blink = () => { const t = clock - blinkAt; return t < 0 ? 0 : t < 0.05 ? t / 0.05 : Math.max(0, 1 - (t - 0.05) / 0.11); };

  const pose = (s: BossState, dt: number, rocket?: V3): void => {
    const f = s.v ?? {}, still = calm ? 0.25 : 1; clock += dt; const T = s.t;
    // Between two phases the rules may show one frame with an old act and a strange clock. The pose waits for the next frame.
    if (!first && T > 1e6) { bits.update(dt); drops.update(dt); return; }
    if (s.act !== act || T < last - 0.05) begin(s); last = T;
    if (clock > blinkAt + 0.4) blinkAt = clock + 1.6 + 2.8 * hash(++blinks);
    const X = s.pos[0], Y = s.pos[1], side = clamp(f.side ?? 0, -1, 1), quick = first ? 9 : dt;
    cue.t = T; cue.len = Math.max(0.05, s.len || 1); cue.clock = clock; cue.stage = s.stage ?? 0; cue.side = side; cue.turn = turn.to(act === "sign" || act === "blow" ? side : 0, 0.09, quick); cue.wet = wet.to(act === "out" ? 0 : clamp(f.wet ?? (act === "perch" ? 1 : 0), 0, 1), 0.12, quick);
    if (act === "sign") cue.lock = (f.locked ?? (cue.len - T < 1.1 ? 1 : 0)) ? Math.max(0, cue.lock) + dt : -1;
    { const want = act === "intro" ? 1 : 0.1 + 0.4 * clamp(f.hide ?? 0, 0, 1), e = unicornLook.uEdge; e.value += (want - e.value) * (quick > 1 ? 1 : 1 - Math.exp(-3 * dt)); } // the closed curtain stands dark before the sun
    cue.hide = hide.to(clamp(f.hide ?? 0, 0, 1), 0.07, quick); cue.fake = (f.fake ?? 0) > 0; cue.react = f.react ?? 0; cue.wrong = clamp(f.wrong ?? 0, 0, 1);
    cue.free = clamp(free.to(cue.wrong > 0 && cue.react ? 0 : 1 - smooth(cue.wet * 4), 0.06, quick), 0, 1); cue.speed = speed.to(first || dt <= 0 ? 0 : clamp((X - oldX) / dt, -14, 14), 0.10, quick); oldX = X;
    if (cue.react === 5 && cue.wrong > hadWrong + 0.3) { cutAt = clock; grown = 0; } hadWrong = cue.wrong; if (clock - cutAt > 2 && (act === "sign" || act === "idle")) grown = Math.min(1, grown + dt * 2.5);
    poseAct(goal, act, cue); blendPose(now, from, goal, first ? 1 : smooth(T / intoTime(act))); const p = now; if (calm && p.spray > 0) { p.roll *= 0.4; p.hroll *= 0.4; p.hyaw *= 0.4; p.L_mess *= 0.3; p.R_mess *= 0.3; }
    place.position.set(X, Y, s.pos[2]);

    // The body turns around its hooves, the head around its neck.
    const sh = p.shake * 0.035 * still, thin = 1 / Math.sqrt(p.tall), leaving = act === "out" ? 1 - ramp(T, FAREWELL.gone - 0.22, FAREWELL.gone) : 1, bend = act === "out" ? 0.55 : 0; body.quaternion.setFromEuler(e.set(p.pitch, p.yaw, p.roll, "YXZ")); body.scale.set(thin * leaving, p.tall * leaving, thin * leaving);
    v.set(0, HOOF * p.tall * leaving, 0).applyQuaternion(body.quaternion); body.position.set(p.x * (bend ? Math.cos(bend) : 1) - v.x + sh * Math.sin(clock * 61), p.y - p.rail + HOOF - v.y + sh * Math.sin(clock * 73), p.z - v.z - (bend ? Math.sin(bend) * p.x : 0));
    const swell = 1 + p.chest; trunk.scale.set(swell, 1 + p.chest * 0.4, swell); trunk.rotation.set(-0.1 * p.chest, 0, 0); star.rotation.set(0, 0, 0.25 * Math.sin(clock * 2.3) - p.roll * 2);
    const quickHead = act === "perch" && p.spray > 0.1 ? 0.008 : 0.022; head.position.set(p.hx, p.hy, p.hz).add(head.rest); head.quaternion.setFromEuler(e.set(headTurn[0].to(p.hpitch, quickHead, quick), headTurn[1].to(p.hyaw, quickHead, quick), headTurn[2].to(p.hroll, quickHead, quick), "YXZ"));
    for (const l of legs) { const k = p.step + l.phase; l.bone.position.copy(l.bone.rest); l.bone.position.y += 0.16 * p.legs * Math.max(0, Math.sin(k)) + 0.10 * p.tuck; l.bone.rotation.set(0.75 * p.legs * Math.cos(k) - 0.5 * p.tuck * (l.phase ? 0.7 : 1), 0, 0); }
    const wag = tail.to(p.wag * 0.35 - p.roll * 1.5 - cue.speed * 0.04, 70, 8, quick > 1 ? 0 : dt); tails[0].rotation.set(0.15 * Math.sin(clock * 1.7), wag * 0.5, 0); tails[1].rotation.set(0.12 * Math.sin(clock * 1.7 - 0.7), wag * 0.8, 0); tails[2].rotation.set(0.12 * Math.sin(clock * 1.7 - 1.4), wag, 0);

    // Hair and ears arrive late and swing on.
    const nod = headTurn[0].v, swing = headTurn[2].v, look_ = headTurn[1].v, curl = hair[0].to(clamp(p.toss * 0.5 - swing * 0.06 - look_ * 0.04, -0.9, 0.9), 130, 9, quick > 1 ? 0 : dt), hop = hair[1].to(clamp(-nod * 0.06 - p.toss * 0.35, -0.8, 0.8), 150, 9, quick > 1 ? 0 : dt);
    hair0.rotation.set(hop * 0.35, 0, curl * 0.30); hair1.rotation.set(hop * 0.8, 0, curl * 0.9); hair2.rotation.set(hop * 0.3, 0, curl * 0.35);

    // Eyes. The look is measured from the head, so a turned head still finds the rocket.
    if (rocket) aim.set(rocket[0], rocket[1], rocket[2]).sub(place.position); else aim.set(0, 0, 40); aim.y -= 0.45 + p.y; aim.x -= p.x;
    const lx = clamp(clamp(Math.atan2(aim.x, Math.abs(aim.z) + 0.1), -0.8, 0.8) - headTurn[1].x - p.yaw, -0.62, 0.62) * p.gaze + p.lookX * 0.62, ly = clamp(Math.atan2(aim.y, Math.hypot(aim.x, aim.z)) + headTurn[0].x, -0.45, 0.45) * p.gaze + p.lookY * 0.62;
    const gx = gaze[0].to(clamp(lx, -0.62, 0.62), 0.03, quick), gy = gaze[1].to(clamp(ly, -0.5, 0.5), 0.03, quick), shut = act === "out" && T < FAREWELL.like ? 0 : blink();
    for (const o of sides) {
      const L = o.s < 0, lid = clamp(Math.max(L ? p.lidL : p.lidR, shut), 0, 1), low = clamp(Math.max(L ? p.lowL : p.lowR, shut * 0.8), 0, 1), slant = o.s * p.ang * 0.42 * (1 - 0.6 * lid);
      o.eye.scale.setScalar(p.eyes); o.up.scale.setScalar(p.eyes); o.down.scale.setScalar(p.eyes); for (const b of [o.eye, o.up, o.down]) { b.position.copy(b.rest); b.position.z += 0.10 * (p.eyes - 1); }
      o.eye.quaternion.setFromEuler(e.set(-gy, gx - o.s * p.cross * 0.62, 0, "YXZ")); o.up.quaternion.setFromEuler(e.set(-0.66 + 1.52 * lid - gy * 0.25 * (1 - lid), 0, slant, "ZXY")); o.down.quaternion.setFromEuler(e.set(0.52 - 1.08 * low, 0, -slant * 0.3, "ZXY"));
      const ear = ears[L ? 0 : 1].to((L ? p.earL : p.earR) + clamp(-o.s * swing * 0.05 + nod * 0.03, -0.5, 0.5), 260, 15, quick > 1 ? 0 : dt); o.ear0.quaternion.setFromEuler(e.set(-0.7 * p.earBack, 0, -o.s * (0.244 + ear * 0.9), "ZXY")); o.ear1.rotation.set(-0.35 * p.earBack, 0, -o.s * (ear * 0.7 + ears[L ? 0 : 1].v * 0.03));
      o.cheek.scale.setScalar(1 + 1.15 * p.cheek); o.cheek.position.copy(o.cheek.rest); o.cheek.position.x += o.s * 0.20 * p.cheek; o.cheek.position.y -= 0.04 * p.cheek;
    }
    { // The mouth: at rest in the model it is an O. Four joints pull it into every shape.
      const half = 0.26 * p.wide * (1 - 0.42 * p.pucker), up = 0.15 * p.open - 0.055 * p.smile, dn = 0.15 * p.open + 0.075 * p.smile, z = 0.14 * p.pucker, corner = 0.095 * p.smile;
      lips.l.position.copy(lips.l.rest); lips.l.position.x += -(half - 0.26) + p.mouthX; lips.l.position.y += corner; lips.l.position.z += z - 0.35 * Math.max(0, half - 0.26); lips.r.position.copy(lips.r.rest); lips.r.position.x += half - 0.26 + p.mouthX; lips.r.position.y += corner; lips.r.position.z += z - 0.35 * Math.max(0, half - 0.26);
      { const shut_ = clamp(0.30 + 0.75 * p.open, 0.30, 1); lips.l.scale.set(shut_, shut_, 1); lips.r.scale.set(shut_, shut_, 1); }
      lips.u.position.copy(lips.u.rest); lips.u.position.x += p.mouthX; lips.u.position.y += up - 0.15; lips.u.position.z += z; lips.d.position.copy(lips.d.rest); lips.d.position.x += p.mouthX; lips.d.position.y -= dn - 0.15; lips.d.position.z += z;
    }

    // Wings. The arm goes first, and each long feather follows with its own weight. Water makes everything slower and narrow.
    const W = cue.wet, half = p.spray > 0.1 ? 0.014 : (0.045 + 0.06 * W) * (act === "blow" ? 0.6 : 1), hd = quick > 1 ? 0 : dt;
    for (const o of sides) {
      const n = o.n, a = o.a.to(p[`${n}_a`], half, quick), b = o.b.to(p[`${n}_b`], half * 1.25, quick), fan = o.fan.to(p[`${n}_fan`], half * 1.3, quick), outer = o.out.to(p[`${n}_out`], half * 1.6, quick), inner = o.inn.to(p[`${n}_in`], half * 1.3, quick), sweep = o.sweep.to(p[`${n}_sweep`], half * 1.2, quick), front = o.front.to(p[`${n}_front`], 0.03, quick), mess = p[`${n}_mess`], long = p.long;
      o.turn.setFromEuler(e.set(0, -o.s * sweep, 0)); o.at.set(o.s * (SHOULDER.x + 0.35 * front), SHOULDER.y + p[`${n}_lift`] + 0.12 * p.chest, SHOULDER.z + 1.95 * front);
      o.arm0.position.copy(o.at); o.arm0.quaternion.copy(o.turn).multiply(q.setFromAxisAngle(Z, -o.s * a)); o.arm0.scale.setScalar(Math.max(long, 0.0001)); o.arm1.quaternion.setFromAxisAngle(Z, -o.s * (b - a));
      const ex = UPPER * Math.sin(a), ey = UPPER * Math.cos(a), loose = first ? 0 : 1;
      for (const g of o.long) {
        const gone = o.s === CUT.side && g.k === CUT.k ? grown : 1, on = g.on, mate = o.long[Math.min(Math.floor(g.k / 3) * 3 + 1, 12)], clump = 0.85 * W * (1 - p.spray), u = g.u + (mate.u - g.u) * clump, base = g.rest + (mate.rest - g.rest) * clump, wide = 1 - 0.38 * W;
        let ang = base + (outer + (inner - outer) * Math.pow(u, 0.85) - base) * fan + mess * 0.30 * Math.sin(g.k * 7.3 + clock * 29 * (calm ? 0.2 : 1)); ang += 0.02 * Math.sin(clock * 1.9 - g.k * 0.35) * (1 - W);
        const late = g.bend.to(ang, 330 - 190 * g.u - 150 * W * (p.spray > 0.1 ? 0 : 1), (22 - 6 * g.u) * (p.spray > 0.1 ? 0.8 : 1), hd * loose) , at = first ? (g.bend.set(ang), ang) : late, whip = clamp(g.bend.v * 0.045, -0.5, 0.5);
        const r = on >= 0 ? LOWER * on : UPPER * on, dir = on >= 0 ? b : a; v.set(o.s * (ex + r * Math.sin(dir)), ey + r * Math.cos(dir), 0.1 - 0.022 * g.k + 0.02 * (g.k % 2) + 0.03 * mess * Math.sin(g.k * 5)).multiplyScalar(Math.max(long, 0.0001));
        g.a.position.copy(v.applyQuaternion(o.turn)).add(o.at); g.a.quaternion.copy(o.turn).multiply(q.setFromAxisAngle(Z, o.s * (Math.PI + at))).multiply(q2.setFromEuler(e.set(-0.05 - 0.10 * fan + 0.16 * W, 0, 0)));
        g.a.scale.set(wide * long * gone, long * gone, long * gone); g.b.position.set(0, g.l * 0.5, 0); g.b.rotation.set(0.10 * fan + 0.20 * sweep + 0.12 * W * Math.sin(clock * 2 + g.k), 0, -o.s * whip);
        if (gone < 1 && clock - cutAt < 2) { // The cut feather sails down like a leaf.
          const t = clock - cutAt; g.a.position.x += 1.5 * t + 0.6 * Math.sin(t * 4.2); g.a.position.y -= 1.0 * t * t * 0.9 + 0.5 * t; g.a.position.z += 1.6 * Math.min(1, t * 3); g.a.quaternion.multiply(q.setFromAxisAngle(Z, 0.9 * Math.sin(t * 4.2) + t)); const k = Math.max(0.0001, 1 - ramp(t, 1.5, 2)); g.a.scale.setScalar(k * 0.8);
        }
        if (g.a.scale.y <= 0) g.a.scale.setScalar(0.0001);
      }
      // The two very small ones.
      const beat = p.flap * Math.sin(clock * 38) * (calm ? 0.4 : 1); o.puff.position.set(o.s * 0.84, -1.22, -0.12); o.puff.quaternion.setFromEuler(e.set(0, -o.s * 0.2, -o.s * (0.32 + 0.42 * beat))); o.puff.scale.setScalar(Math.max(0.0001, p.puffs * 1.25));
    }

    // The rail follows the boss a little late, and sinks under a heavy landing.
    const rx = railX.to(X, 0.05, quick) - X, ry = railY.to(Y, 0.04, quick) - Y; rail.position.set(clamp(rx, -1.4, 1.4), RAIL - p.rail + clamp(ry, -0.8, 0.8) + 0.04 * Math.sin(clock * 1.9), 0.02); rail.rotation.set(0, 0, clamp(-rx * 0.10, -0.2, 0.2) + 0.05 * p.rail * Math.sin(clock * 9) + (act === "idle" ? 0.35 * p.x * 0.2 : 0)); rail.scale.setScalar(act === "out" ? Math.max(0.0001, 1 - ramp(T, FAREWELL.trot + 0.6, FAREWELL.trot + 1.1)) : 1);

    // Light in the horn.
    const n = clamp(f.bands ?? 3 - (s.stage ?? 0), 0, 3), U = unicornLook; for (let i = 0; i < 3; i++) bands[i].to(i < n ? 1 : 0, 0.05, quick); U.uBands.value.set(bands[0].x, bands[1].x, bands[2].x, clamp(p.charge, 0, 1)); U.uState.value.set(p.flash * (calm ? 0.3 : 1), W, clamp(p.paint, 0, 1), clamp(p.blush, 0, 1));

    horn.updateWorldMatrix(true, false); const top = [0.10, 0.40, 0.72, 1][Math.ceil(n)] * HORN; hornAt.set(0, 0.62 * HORN, 0).applyMatrix4(horn.matrixWorld); mouthAt.set(0, 0.43, 1.42).applyMatrix4(head.matrixWorld);
    const M = magic, sizeOf = (k: number, x: number, y: number, z: number, size: number) => { M.place[k].makeScale(size, size, size).setPosition(x, y, z); };
    M.on.set(p.breath, clamp(p.halo, 0, 2) * 0.62 * (n > 0 ? 1 : 0), p.bubble, p.bow > 0 ? 1 - (act === "out" ? ramp(T, FAREWELL.gone, FAREWELL.gone + 0.6) : 0) : 0); M.how.set(cue.fake ? 1 : 0, p.bow * 1.05, p.pop, clock % 600);
    if (p.breath > 0.004) M.place[Magic.fire].compose(mouthAt, head.getWorldQuaternion(q), one);
    v.set(0, top, 0).applyMatrix4(horn.matrixWorld); sizeOf(Magic.halo, v.x, v.y, v.z, 1.1 + 0.9 * clamp(p.halo, 0, 2));
    if (p.bubble > 0) { const u = p.bubbleUp; sizeOf(Magic.bubble, X + 0.3 * u * (p.bubbleUp > 0 ? 1 : 0) + 0.25 * Math.sin(u * 2.2), Y - 0.35 + 1.05 * u, s.pos[2] + 1.9, 1.35 * Math.max(0.001, p.bubble) * (1 + 0.05 * Math.sin(clock * 9)) * (1 + 0.35 * p.pop)); }
    if (p.bow > 0) { const k = BRIDGE.r / 2.6; M.place[Magic.rainbow].makeRotationY(0.55).scale(v.set(k, k * BRIDGE.high, k)).setPosition(X + BRIDGE.x * Math.cos(0.55), Y + HOOF, s.pos[2] - BRIDGE.x * Math.sin(0.55) - 0.1); }
    M.mesh.visible = M.on.x + M.on.y + M.on.z + M.on.w > 0.004;

    loosen(s, dt); first = false; bits.update(dt); drops.update(dt);
  };

  /** A point near the end of a feather, from the last picture. */
  const tipOf = (i: number, k: number, u: number, out: Vector3) => { const g = sides[i].long[k]; g.b.updateWorldMatrix(true, false); return out.set(0, g.l * 0.5 * u, 0).applyMatrix4(g.b.matrixWorld); };
  /** Water, steam, sparks and paint. */
  const loosen = (s: BossState, dt: number) => {
    if (dt <= 0) return; const p = now, X = s.pos[0], Y = s.pos[1], Zs = s.pos[2], T = s.t, less = calm ? 0.5 : 1;
    // Wet wings drip, shaken ones throw it around, and the paint of the exit runs down in dark drops.
    const run = act === "out" ? 60 * p.paint * (1 - p.paint) * 4 * (p.long > 0.5 ? 1 : 0) * 0.5 : 0; drip += dt * less * (cue.wet * (act === "perch" ? 24 : 12) + p.spray * 95 + run);
    while (drip > 1) {
      drip--; const r = hash(clock * 41 + drip), r2 = hash(clock * 17 + drip * 3), i = r > 0.5 ? 1 : 0, k = Math.floor(r2 * 11); tipOf(i, k, p.spray > 0.1 ? r2 : 0.85, w);
      if (p.spray > 0.1) drops.drop(w.x, w.y, w.z + 0.2, (hash(r * 9) - 0.5) * 13, 2 + 6 * r2, 2 + 5 * r, 0.08 + 0.07 * r, 0.9); else drops.drop(w.x, w.y, w.z + 0.1, 0, -0.4, 0.1, 0.09 + 0.07 * r, 0.9);
    }
    if (act === "perch" && !done && T > 0.10) { done = 1; const y = Y + RAIL; for (let i = 0; i < 12; i++) drops.drop(X + (hash(i) - 0.5) * 3.4, y + 0.1, Zs + 0.3, (hash(i + 3) - 0.5) * 7, 3 + 3 * hash(i + 9), 2, 0.12, 0.9); for (let i = 0; i < 4; i++) bits.puff(X + (i - 1.5) * 0.9, y, Zs + 0.3, (i - 1.5) * 1.5, 0.6, 1, 1.4, 0.7, 1); }
    if (act === "blow" && !done && T > s.len * 0.86 && !cue.fake) { done = 1; for (let i = 0; i < 2; i++) bits.puff(mouthAt.x, mouthAt.y, mouthAt.z, 0.4 * (i - 0.5), 1, 1.4, 0.9, 0.8, 1); }
    if (act === "out") {
      if (done < 1 && T > FAREWELL.small - 0.12) { done = 1; for (const x of [-1, 1]) { for (let i = 0; i < 4; i++) bits.puff(X + x * (1.2 + 0.5 * hash(i)), Y - 1 + i * 0.5, Zs + 0.3, x * (1 + 2 * hash(i + 4)), 1, 1, 1.9, 0.75, 1); } }
      if (done < 2 && T > FAREWELL.gone - 0.2) { done = 2; body.updateWorldMatrix(true, false); w.set(0, -1, 0).applyMatrix4(body.matrixWorld); for (let i = 0; i < 12; i++) bits.crumb(w.x, w.y, w.z, Math.cos(i) * 4, 2 + 3 * hash(i), Math.sin(i) * 3, 0.07 + 0.08 * hash(i + 2)); for (let i = 0; i < 3; i++) bits.puff(w.x, w.y, w.z, (i - 1) * 1.5, 1, 1, 1.7, 0.7, 1); }
    }
    if (cue.react === 3 && cue.wrong > 0.2) { sparkle += dt * 9 * less; if (sparkle > 1) { sparkle = 0; tipOf(hash(clock) > 0.5 ? 1 : 0, Math.floor(hash(clock * 3) * 10), 0.2, w); bits.puff(w.x, w.y, w.z + 0.3, 0, 2.2, 0.4, 1.2, 0.7, 1); } }
    if (cue.react === 4 && cue.wrong > 0.75 && done < 1 && act !== "perch") { done = 1; for (let i = 0; i < 4; i++) bits.puff(mouthAt.x, mouthAt.y, mouthAt.z, (i - 1.5) * 1.6, 0.6, 1.2, 1.3, 0.8, 0); }
  };


  return { root, pose, mouth: mouthAt, horn: hornAt, setCalm(o) { calm = o; }, dispose() { parts.dispose(); bits.dispose(); drops.dispose(); magic.dispose(); root.removeFromParent(); } };
}
