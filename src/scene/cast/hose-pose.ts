/**
 * How the orange hose acts. Pure numbers: an act and its clock go in, one pose comes out. No drawing here.
 *
 * Who it is: a garden hose that wants to be a dragon. It puffs itself up, and something small and wet comes out. Then it sulks.
 * It is far too heavy to go anywhere: only the neck, the eye and the tail with the spear act. The lever over the eye is its eyebrow.
 *
 * The names of the acts and fields come from the plan of the green planet. Every field may be missing.
 */
import { channels, clamp, hold, hump, over, ramp, ring, snap } from "./boss-kit.ts";

/** At rest it looks to the left, as in the drawing. Radians. */
export const REST = { yaw: -0.95, pitch: 0.26 };
const START = {
  /** The end of the neck: a step from its place. Turns of the head: + yaw is to the right, + pitch is down. `aim` 1: it looks along the line to the target instead. */
  hx: 0, hy: 0, hz: 0, yaw: REST.yaw, pitch: REST.pitch, roll: 0, aim: 0, /** 1: the eye faces the player, wherever the nozzle points. */ front: 0,
  /** Body: squashed flat, leaning, how thick everything is, a bulge that travels from 0 (base) to 1 (head), and how big. */
  tall: 1, lean: 0, fat: 1, bulge: 0, lump: 0, cheeks: 0, whip: 0, knot: 0, bow: 0, shake: 0,
  /** Jaw 0 closed, 1 wide. */ jaw: 0.12, jawL: 0,
  /** Lids 0 open, 1 shut. `gaze` 1 looks at the player, `spin` rolls the eye. */
  lid: 0.3, low: 0.12, eye: 1, lookX: 0, lookY: 0, gaze: 1, spin: 0, browY: 0, browA: 0,
  tap: 0, /** The spear: a step of its foot, lean to the side, tip to the player, and 1 when it jabs at its target. */ sx: 0, sy: 0, sz: 0, sa: 0, st: 0, jab: 0, /** 1: its tip sticks in the moss. `pull` 1: the hose pulls at it, `hop`: it jumps free. */ stick: 0, pull: 0, hop: 0,
  line: 0, beam: 0, dot: 0, glow: 0, stars: 0, gunk: 0, gunkGo: 0, water: 0, steam: 0, sprinkle: 0, wet: 0, red: 0, bow7: 0, patchA: 0, patchB: 0,
};
export const POSE = channels(START);
export type Pose = typeof START;
const SHOWN = POSE.fresh();

export type Cue = {
  t: number; len: number; clock: number; stage: number; /** Seconds since the line stands still, or under 0. */ lock: number; /** The beam came back. */ back: boolean; /** The spear missed. */ missed: boolean;
  react: number; wrong: number; show: number; /** 1: time for a show. 0: something bothers it. */ free: number; /** The target is left (-1) or right (1) of it. */ side: number;
};

function rest(p: Pose, c: Cue): void {
  const w = c.clock * 1.7; p.hy = 0.06 * Math.sin(w); p.hx = 0.05 * Math.sin(w * 0.5); p.pitch += 0.04 * Math.sin(w - 0.8); p.lean = 0.015 * Math.sin(w * 0.5 + 1); p.tall = 1 + 0.012 * Math.sin(w); p.sa = 0.03 * Math.sin(w * 0.7); p.browA = 0.10; p.tap = 0.1 * Math.sin(w * 0.5);
  p.patchA = c.stage >= 1 ? 1 : 0; p.patchB = c.stage >= 2 ? 1 : 0;
}

/** Four little shows. */
export const SHOW = 2.1;
function idle(p: Pose, c: Cue): void {
  const t = c.t % SHOW;
  switch ((c.show + Math.floor(c.t / SHOW)) % 4) {
    case 0: { // The dragon! It rears up, opens wide... and one drop falls out.
      const up = hold(t, 0.05, 0.5, 1.0, 1.25), roar = hold(t, 0.5, 0.62, 0.95, 1.08), oh = hold(t, 1.1, 1.25, 1.8, 2.05); POSE.go(p, { yaw: -0.75, pitch: -0.25, hy: 0.55, hx: -0.25, browA: 0.55, lid: 0.15, sa: -0.25, st: 0.2 }, up); p.fat += 0.06 * up; p.jaw += 1.0 * roar; p.shake = roar; p.eye += 0.08 * roar; p.red = 0.5 * roar;
      p.water = t > 1.02 && t < 1.1 ? 0.12 : 0; POSE.go(p, { pitch: 0.75, hy: -0.25, lookY: -0.8, gaze: 0, lid: 0.12, browA: -0.5, browY: 0.12, jaw: 0.02 }, oh); break;
    }
    case 1: { // It sulks: turns away, and peeks whether you are sorry.
      const k = hold(t, 0.05, 0.35, 1.7, 2.0), peek = hold(t, 0.9, 1.0, 1.45, 1.55); POSE.go(p, { yaw: -1.75, pitch: -0.12, hx: -0.15, hy: 0.12, lid: 0.62, low: 0.2, browA: 0.35, gaze: 0, lookX: -0.9, jaw: 0 }, k); POSE.go(p, { lid: 0.2, gaze: 1, lookX: 0, browY: 0.14, browA: -0.2 }, peek); p.lean -= 0.05 * k; p.hy += 0.05 * k * Math.abs(Math.sin(t * 9)) * (1 - peek); break;
    }
    case 2: { // An itch on the head. The spear is good for that.
      const k = hold(t, 0.05, 0.45, 1.55, 1.9), s = Math.sin(t * 26) * k; p.sx += (-0.55 + 0.05 * s) * k; p.sy += 2.0 * k; p.sz += 0.1 * k; p.sa += (1.95 + 0.06 * s) * k; p.st += 0.1 * k; POSE.go(p, { lid: 0.72, low: 0.55, roll: -0.18, jaw: 0.3, yaw: -0.6, gaze: 0, lookX: 0.4, lookY: 0.4, browA: -0.3 }, k); p.roll += 0.05 * s; p.hx += 0.05 * s; break;
    }
    default: { // Hic. Something travels up the hose.
      const one = clamp((t - 0.15) / 0.55), two = clamp((t - 1.05) / 0.5), k = one < 1 ? one : two, hic = hump(t, 0.68, 0.95) + hump(t, 1.52, 1.8); p.bulge = k; p.lump = 0.55 * (k > 0 && k < 1 ? Math.sin(Math.min(1, k * 3) * Math.PI * 0.5) : 0); p.hy += 0.38 * hic; p.eye += 0.16 * hic; p.jaw += 0.55 * hic; p.lid -= 0.25 * hic; p.browY = 0.22 * hic; p.water = hic > 0.7 ? 0.08 : 0; POSE.go(p, { lookY: -0.7, gaze: 0, browA: -0.25, lid: 0.05 }, k > 0 && k < 1 ? 0.8 : 0); p.tall += 0.05 * hic; p.sa += 0.1 * hic;
    }
  }
}

/** It searches with the dot, then stands as still as a statue. The line is the warning, so nothing else moves. */
function aim(p: Pose, c: Cue): void {
  const { t, len } = c, k = clamp(t / len), up = over(t, 0.05, 0.45, 1.4), high = ramp(c.lock, 0, 0.15), end = len - t, coil = ramp(0.35 - end, 0, 0.28);
  POSE.go(p, { aim: 1, lid: 0.42, low: 0.42, browA: 0.35, jaw: 0.25 }, up); p.hy += 0.30 * up; p.hz += 0.30 * up - 0.45 * coil; p.hx += -0.10 * c.side * up; p.bow = 0.35 * up; p.sa += -0.12 * up; p.dot = up * (1 - 0.4 * coil);
  if (c.lock < 0) { p.roll += 0.10 * Math.sin(t * 5); p.browA += 0.15 * Math.sin(t * 7); p.tap += t * 1.5; p.glow = 0.15; return; }
  POSE.go(p, { lid: 0.5, low: 0.5, browA: 0.75, browY: -0.05, eye: 1.08 }, high); p.line = high; p.glow = 0.25 + 0.75 * ramp(k, 0.4, 1); p.tap += t * 7; p.bulge = (c.lock * 1.1) % 1; p.lump = 0.22 * high; p.cheeks = 0.35 * ramp(c.lock, 0.2, 1.1) + 0.25 * coil; p.shake = 0.15 * high + 0.6 * coil; p.red = 0.6 * ramp(c.lock, 0.3, 1.1); p.jaw = 0.25 + 0.15 * high - 0.2 * coil; p.tall -= 0.05 * coil;
}

function laser(p: Pose, c: Cue): void {
  const { t, len } = c, go = snap(t, 0, 0.05), last = ramp(t, len * 0.72, len * 0.92), full = go * (1 - last), w = Math.sin(t * 58), k = c.back ? ramp(t, len * 0.3, len * 0.5) : 0;
  POSE.go(p, { aim: 1, jaw: 0.75, lid: 0.55, low: 0.6, browA: 0.7 }, 1); p.hz += -0.35 * full + 0.03 * w * full; p.hy += 0.2 + 0.10 * full; p.bow = 0.5 * full; p.beam = full; p.glow = full; p.cheeks = 0.3 * full; p.lump = 0.30 * full; p.bulge = (t * 3.2) % 1; p.shake = 0.8 * full; p.tap += t * 16; p.red = 0.6 * full; p.sa -= 0.15 * full - 0.04 * w * full; p.fat += 0.03 * w * full;
  if (k > 0) { POSE.go(p, { lid: 0, low: 0, browA: -0.7, browY: 0.25, eye: 1.3, jaw: 1 }, k); p.shake = 1.4 * k; p.hz -= 0.4 * k; } // Oh. It comes back.
  POSE.go(p, { jaw: 0.3, lid: 0.35, browA: 0.1 }, last * (1 - k)); p.hy -= 0.15 * last;
}

/** Something disgusting comes up. It does not like it either. */
export const SPIT = 0.62;
function gunk(p: Pose, c: Cue): void {
  const { t, len } = c, k = clamp(t / len), out_ = SPIT, up = clamp(k / (out_ - 0.08)), gulp = ramp(k, 0, 0.12) * (1 - ramp(k, out_ - 0.02, out_ + 0.04)), go = snap(k, out_ - 0.02, out_ + 0.05) * (1 - ramp(k, out_ + 0.12, out_ + 0.25)), yuck = ramp(k, out_ + 0.18, out_ + 0.28) * (1 - ramp(k, 0.96, 1));
  POSE.go(p, { aim: 1 }, ramp(k, 0, 0.25)); p.bulge = up; p.lump = 0.85 * gulp; p.cheeks = 1.0 * ramp(k, out_ - 0.2, out_ - 0.03) * (1 - go); p.hy += 0.35 * gulp * up - 0.1 * go; p.hz += -0.35 * gulp * up + 0.75 * go; p.jaw = 0.05 + 1.0 * go; POSE.go(p, { lid: 0.1, low: 0, browA: -0.55, browY: 0.15, eye: 1.18, gaze: 0, lookY: -0.6 }, gulp); POSE.go(p, { lid: 0.8, low: 0.7, browA: 0.5 }, go);
  p.gunk = k > out_ ? 1 - ramp(k, 0.93, 1) : 0; p.gunkGo = clamp((k - out_) / (0.98 - out_)); p.yaw += 0; const w = Math.sin(t * 24); p.roll += 0.22 * yuck * w; POSE.go(p, { lid: 0.65, low: 0.6, browA: -0.35, jaw: 0.35 + 0.2 * w, aim: 0.6 }, yuck);
}

/** The spear bends back like a fishing rod until 28 % of the act, stands still, trembles at the very end, and jabs. The rules fix the target at 30 %. */
export const JAB = 0.62;
/** Parts of the act when the spear missed: in the moss, two pulls, and out. The sound uses the same numbers. */
export const STUCK = { hit: 0.64, in: 0.675, pulls: [0.73, 0.82], plop: 0.92 } as const;
function sting(p: Pose, c: Cue): void {
  const { t, len } = c, k = clamp(t / len), back = over(k, 0.02, 0.28, 1.2) * (1 - ramp(k, JAB - 0.04, JAB)), go = snap(k, JAB - 0.05, JAB + 0.02) * (c.missed ? 1 - ramp(k, STUCK.in, STUCK.pulls[0]) : 1 - ramp(k, JAB + 0.14, JAB + 0.34)), late = c.missed ? 0 : ramp(k, JAB + 0.3, JAB + 0.36), wob = ring((k - JAB - 0.33) * len, 24, 5) * late;
  p.sx += 0.35 * back; p.sy += 0.35 * back; p.sz -= 0.5 * back; p.sa += 0.62 * c.side * back; p.st += -0.45 * back + 0.02 * ramp(k, 0.46, JAB - 0.05) * back * Math.sin(t * 50); p.jab = go; p.sa += 0.4 * wob;
  POSE.go(p, { yaw: 0.25 * c.side, pitch: 0.35, lid: 0.35, low: 0.35, browA: 0.65, roll: 0.14 }, back); POSE.go(p, { yaw: 0.35 * c.side, pitch: 0.5, lid: 0.12, browA: 0.4, jaw: 0.5, eye: 1.1 }, go); p.lean += 0.06 * back - 0.08 * go; p.shake = 0.25 * ramp(k, 0.46, JAB - 0.05) * (1 - go); p.dot = back * ramp(k, 0.1, 0.25) * 0.9;
  if (c.missed) stuck(p, c, k);
}

/** Missed. The spear falls into its own moss and holds. It pulls once, twice, all of the S grows long, then plop. Nobody saw that, right? */
function stuck(p: Pose, c: Cue, k: number): void {
  const S = STUCK, free = ramp(k, S.plop, S.plop + 0.045), held = ramp(k, S.hit, S.in) * (1 - free), thud = ring((k - S.in) * c.len, 34, 9) * ramp(k, S.hit, S.in), one = hold(k, S.pulls[0], S.pulls[0] + 0.035, S.pulls[0] + 0.045, S.pulls[1] - 0.015), two = ramp(k, S.pulls[1], S.pulls[1] + 0.05) * (1 - snap(k, S.plop, S.plop + 0.02)), pull = Math.max(0.65 * one, two), oh = hold(k, S.hit + 0.01, S.in + 0.01, S.pulls[0] - 0.01, S.pulls[0] + 0.02), shy = hold(k, S.plop, S.plop + 0.02, 0.97, 1), wob = ring((k - S.plop) * c.len, 30, 7) * ramp(k, S.plop, S.plop + 0.01) * (1 - ramp(k, 0.975, 1)), w = Math.sin(c.t * 46);
  p.stick = held; p.pull = pull + 0.12 * thud * (1 - pull); p.hop = hump(k, S.plop, 0.985);
  POSE.go(p, { yaw: 0.45, pitch: 0.62, lid: 0.02, low: 0, browA: -0.6, browY: 0.22, eye: 1.16, jaw: 0.3, gaze: 0, lookX: 0.35, lookY: -0.7 }, oh);
  POSE.go(p, { yaw: -0.5, pitch: -0.35, hx: -0.75, hy: 1.0, hz: -0.55, lid: 0.72, low: 0.7, browA: 0.75, browY: -0.04, jaw: 0.05, gaze: 0 }, pull); p.tall += 0.17 * pull; p.lean -= 0.10 * pull; p.fat -= 0.07 * pull; p.cheeks += 0.5 * pull; p.red = Math.max(p.red, 0.8 * pull); p.shake += 1.1 * pull; p.roll += 0.05 * w * pull; p.tap += 0.5 * pull;
  POSE.go(p, { yaw: -1.35, pitch: 0.12, lid: 0.45, low: 0.35, browA: -0.5, browY: 0.16, jaw: 0.02, gaze: 0, lookX: 0.8 }, shy); p.red = Math.max(p.red, 0.7 * shy); p.tall -= 0.13 * wob; p.lean += 0.10 * wob; p.roll += 0.28 * wob; p.hy -= 0.35 * wob; p.sa += 0.35 * wob;
}

/** Hit by its own beam: the neck hangs, the eye rolls, and the nozzle stands open toward you. It moves slowly, because water aims at it. */
function dizzy(p: Pose, c: Cue): void {
  const { t, len } = c, down = over(t, 0, 0.45, 1.5), w = c.clock * 2.1, wake = ramp(t, len - 0.7, len - 0.1), k = down * (1 - wake), hit = Math.exp(-t * 6);
  POSE.go(p, { yaw: 0.0 + 0.10 * Math.sin(w), pitch: 0.10 + 0.05 * Math.sin(w * 2), hx: -0.05 + 0.16 * Math.sin(w), hy: -0.75 + 0.05 * Math.sin(w * 2), hz: 0.95, roll: 0.16 * Math.sin(w + 0.7), jaw: 0.95, lid: 0.34, low: 0.05, gaze: 0, browA: -0.6, browY: 0.02, bow: 0.25, eye: 1.05, sa: 0.55, st: 0.35 }, k);
  p.spin = k; p.stars = k * ramp(t, 0.2, 0.5); p.tall -= 0.05 * k; p.shake = 1.2 * hit; p.steam = hit > 0.2 ? 0.8 : 0.12 * k; p.sa += 0.05 * Math.sin(w); p.roll += 0.3 * hit * Math.sin(t * 30); p.lean += 0.03 * Math.sin(w) * k;
  // Before the end it shakes its head, and is angry again.
  const s = hump(t, len - 0.7, len - 0.05); p.roll += 0.3 * s * Math.sin(t * 32); p.lid += 0.5 * s; p.low += 0.4 * s;
}

/** It swells like a balloon, all the way from the nozzle to the base. Then everything squirts. */
export const POP = 0.75;
function hurt(p: Pose, c: Cue): void {
  const { t, len } = c, fill = ramp(t, 0, POP - 0.1) * (1 - snap(t, POP, POP + 0.12)), squirt = ramp(t, POP - 0.02, POP + 0.05) * (1 - ramp(t, POP + 0.55, POP + 0.8)), w = t - POP, end = ramp(t, len - 0.35, len - 0.05);
  p.fat += 0.62 * fill + 0.02 * fill * Math.sin(t * 40); p.cheeks = 1.3 * fill; p.tall += 0.05 * fill; p.wet = Math.max(fill, squirt); p.eye += 0.38 * fill + 0.12 * squirt; POSE.go(p, { yaw: -0.25, pitch: 0.0, hy: 0.1, hz: 0.3, lid: 0, low: 0, browA: -0.8, browY: 0.3, jaw: 0.02, gaze: 1 }, fill); p.shake = 0.6 * fill + 0.4 * squirt;
  // Loose, like a hose without a hand.
  p.whip = squirt; p.hx += squirt * 1.0 * Math.sin(w * 15); p.hy += squirt * (0.35 + 0.35 * Math.sin(w * 23)); p.hz += 0.5 * squirt; p.yaw += squirt * (0.95 + 0.9 * Math.sin(w * 15 + 1)); p.pitch += squirt * 0.6 * Math.sin(w * 19) - 0.3 * squirt; p.roll += 0.5 * squirt * Math.sin(w * 17); POSE.go(p, { jaw: 0.9, lid: 0.1, browA: -0.6, gaze: 0 }, squirt); p.spin = squirt * 0.8; p.water = squirt; p.tap += t * 20 * Math.max(fill, squirt); p.sa += 0.3 * squirt * Math.sin(w * 13);
  // A new plaster. Ow.
  const which = c.stage <= 1 ? "patchA" : "patchB"; if (c.stage < 3) p[which] = over(t, len - 0.5, len - 0.28, 3.5) * (t > len - 0.5 ? 1 : 0); POSE.go(p, { pitch: 0.55, lookY: -0.8, gaze: 0, browA: -0.4, lid: 0.2 }, end * 0.8);
}

function intro(p: Pose, c: Cue): void {
  // It lies there like any garden hose. Then the pressure comes.
  const k = clamp(c.t / c.len), up = over(k, 0.42, 0.72, 2), flat = 1 - up, roar = hold(k, 0.66, 0.74, 0.9, 1); POSE.go(p, { hy: -2.05, hx: -0.75, hz: 0.55, pitch: 0.42, yaw: -0.7, lid: 1, low: 0.6, browA: -0.1, jaw: 0, sa: 1.25, sx: 0.3, sy: -0.7 }, flat); p.tall -= 0.18 * flat; p.bulge = clamp((k - 0.22) / 0.4); p.lump = 0.6 * hump(k, 0.22, 0.64); p.tap += 9 * ramp(k, 0.1, 0.6); POSE.go(p, { yaw: -0.35, pitch: -0.12, jaw: 1, lid: 0.05, browA: 0.6 }, roar); p.hy += 0.35 * roar; p.shake = roar; p.red = 0.5 * roar; p.lid = k < 0.42 ? (k > 0.3 ? 0.4 : 1) : p.lid;
}

/** Seconds of the exit. `boss.pos` stands still. */
export const FAREWELL = { knot: 1.1, tied: 2.0, whistle: 2.3, flat: 3.7, wake: 4.3, rain: 4.9 };
function out(p: Pose, c: Cue): void {
  const { t } = c, F = FAREWELL, dance = 1 - ramp(t, F.knot - 0.2, F.knot + 0.2), tie = ramp(t, F.knot - 0.15, F.tied - 0.15) * (1 - ramp(t, F.whistle + 0.7, F.flat - 0.1)), tight = hold(t, F.tied, F.tied + 0.2, F.whistle, F.whistle + 0.9), hiss = hold(t, F.whistle, F.whistle + 0.12, F.flat - 0.3, F.flat), down = ramp(t, F.whistle + 0.2, F.flat), wake = ramp(t, F.wake, F.wake + 0.35), rain = ramp(t, F.rain - 0.1, F.rain + 0.3), w = t * 14;
  p.patchA = p.patchB = 1; p.gaze = 0;
  // First it is a loose hose that hits everything, and then it is a knot.
  p.whip = dance; p.hx += dance * 1.1 * Math.sin(w); p.hy += dance * (0.3 + 0.35 * Math.sin(w * 1.6)); p.hz += 0.5 * dance; p.yaw += dance * (0.95 + 0.9 * Math.sin(w + 1)); p.roll += dance * 0.5 * Math.sin(w * 1.2); p.water = 0.5 * dance; p.spin = 0.8 * dance; p.jaw += 0.7 * dance;
  p.knot = tie; POSE.go(p, { yaw: 0.0, pitch: 0.12, roll: 0, lid: 0.02, low: 0, browA: -0.7, browY: 0.2, eye: 1.12, jaw: 0.02, lookX: 0.7 * Math.sin(t * 7), lookY: -0.5 }, tie); p.cheeks = 0.7 * tight; p.fat += 0.10 * tight; p.shake = 0.8 * tight; p.red = 0.9 * tight;
  // The pressure goes out through the tap, with a long whistle.
  p.steam = hiss; p.tap += 14 * ramp(t, F.whistle - 0.1, F.flat); p.fat -= 0.10 * down * (1 - wake); POSE.go(p, { hy: -1.75, hx: -0.45, hz: 0.75, pitch: 0.35, yaw: -0.25, lid: 0.9, low: 0.3, browA: -0.4, browY: 0, eye: 1, jaw: 0.05, sa: 0.9, sx: 0.2, sy: -0.6 }, down * (1 - wake)); p.tall -= 0.16 * down;
  // Small hands need a sprinkler. Oh! That is nice.
  const sway = Math.sin((t - F.rain) * 2.6) * rain; POSE.go(p, { hy: -0.55, hx: -0.1, hz: 0.55, yaw: -Math.PI, pitch: -1.2, front: 1, lid: 0.05, low: 0.1, browY: 0.15, browA: -0.25, eye: 1.12, jaw: 0.4, sa: 0.25, lookX: 0, lookY: 0.1 }, wake); p.sprinkle = rain; p.roll += 0.30 * sway; p.hx += 0.30 * sway; p.jaw += 0.25 * rain; p.low += 0.38 * rain; p.lid += 0.22 * rain; p.sa -= 0.35 * sway; p.bulge = (t * 1.6) % 1; p.lump = 0.25 * rain; p.bow7 = ramp(t, F.rain + 0.5, F.rain + 1.4); p.hy += 0.06 * rain * Math.sin(t * 9); p.wet = rain;
}

/** Seconds that the change into an act takes. */
const INTO: Record<string, number> = { idle: 0.4, aim: 0.15, laser: 0.05, gunk: 0.15, sting: 0.15, dizzy: 0.1, hurt: 0.1, out: 0.15, intro: 0.01 };
export const intoTime = (act: string): number => INTO[act] ?? 0.25;

export function poseAct(p: Pose, act: string, c: Cue): void {
  POSE.reset(p); rest(p, c);
  switch (act) {
    case "intro": intro(p, c); break; case "aim": case "sign": aim(p, c); break; case "laser": case "attack": laser(p, c); break; case "gunk": gunk(p, c); break; case "sting": sting(p, c); break;
    case "dizzy": case "open": dizzy(p, c); break; case "hurt": hurt(p, c); return; case "out": out(p, c); return;
    default: if (c.free > 0.99) idle(p, c); else if (c.free > 0.01) { POSE.copy(SHOWN, p); idle(SHOWN, c); POSE.blend(p, p, SHOWN, c.free); }
  }
  react(p, act, c);
}

/** What the player's carried things do, on top of any act. `wrong` falls from 1 to 0 in the rules. */
function react(p: Pose, act: string, c: Cue): void {
  if (c.wrong < 0.01) return; const k = 1 - c.wrong, busy = act === "aim" || act === "laser" || act === "dizzy" ? 0.35 : 1, full = hold(k, 0, 0.12, 0.85, 1) * busy, t = c.clock;
  if (c.react === 1) { // A wheel rolls down its back like on a marble run. That tickles.
    p.bulge = 1 - clamp(k / 0.7); p.lump = 0.4 * hump(k, 0, 0.72) * busy; p.hx += 0.12 * full * Math.sin(t * 23); p.lean += 0.07 * full * Math.sin(t * 21); POSE.go(p, { lid: 0.75, low: 0.8, browA: -0.45, browY: 0.12, jaw: 0.5 + 0.25 * Math.sin(t * 23), gaze: 0, lookY: -0.7 }, full);
  } else if (c.react === 2) { // Crack: glitter on the nose, and a sneeze.
    const a = hump(k, 0.15, 0.55), s = hump(k, 0.52, 0.72); p.pitch -= 0.5 * a * busy; p.lid += 0.5 * a * busy; p.jaw += 0.5 * a * busy; p.pitch += 0.7 * s * busy; p.hz += 0.6 * s * busy; p.hy -= 0.3 * s * busy; p.water = s > 0.6 ? 0.3 * busy : 0; p.lid += s; p.browY = 0.2 * a * busy;
  } else if (c.react === 3) { // It smells of rubber. It fans itself with the spear.
    const f = Math.sin(t * 17); p.sx += -0.25 * full; p.sy += 0.5 * full; p.sz += 1.0 * full; p.sa += (0.55 + 0.45 * f) * full; p.st += 0.25 * full; POSE.go(p, { yaw: 0.15, pitch: -0.05, lid: 0.55, low: 0.5, browA: -0.5, jaw: 0.6 + 0.12 * f }, full); p.red = Math.max(p.red, full); p.steam = Math.max(p.steam, 0.15 * full); p.hx += 0.05 * f * full;
  } else if (c.react === 4) { // Bonk on the nozzle: it goes in and out like a spring.
    const r = ring(k, 26, 3.6) * busy; p.hz -= 0.7 * Math.exp(-k * 5) * busy; p.hy -= 0.55 * Math.exp(-k * 7) * busy; p.tall -= 0.14 * Math.exp(-k * 7) * busy; p.hy += 0.25 * r; p.roll += 0.35 * r; POSE.go(p, { lid: 0.05, eye: 1.2, browA: -0.5, browY: 0.2, gaze: 0, lookY: -0.6, jaw: 0 }, full); p.spin = Math.max(p.spin, 0.6 * full);
  } else if (c.react === 5) { // The star sticks in the rubber like a splinter. It pulls it out.
    const pull = hold(k, 0.15, 0.3, 0.6, 0.66), ah = hump(k, 0.62, 0.95); POSE.go(p, { yaw: -0.15, pitch: 1.05, hx: -0.35, hy: -0.75, hz: 0.75, lid: 0.45, low: 0.3, browA: 0.4, jaw: 0.2, gaze: 0, lookY: -0.8 }, pull * busy); p.shake += 0.7 * pull * busy; p.lean += 0.05 * pull * Math.sin(t * 30) * busy; POSE.go(p, { eye: 1.15, lid: 0.7, low: 0.6, browA: -0.4 }, ah * busy); p.hy += 0.3 * ah * busy;
  }
}
