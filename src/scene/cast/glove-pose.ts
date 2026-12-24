/**
 * How the knitted glove acts. Pure numbers: an act and its clock go in, one pose comes out. No drawing here.
 *
 * Who it is: a glove without its other half. It wants a hand to hold, or only once a high five. But it is far too strong, and everybody runs away.
 * So it plays alone. All five fingers have an own opinion, and the thumb is the reasonable one.
 *
 * It shows what it will do, and then it does it:
 *   1 fist       a round block. It goes straight, so move aside
 *   2 flat hand  a tall board without a gap. It claps down, so go to its edge
 *   3 scissors   two long blades. They cut the half where the rocket is, and a piece of land blocks them
 * After each one the palm is open, all fingers spread.
 *
 * Stage 3: it shows two signs, and one is real. The eye cannot lie. Before the real one it stares at the place that it will hit, and shines.
 * Before the false one it looks up into the air, and the little finger wiggles.
 *
 * Fingers 0 to 3 are index, middle, ring, little finger. c: how far it is folded, 0 to 1. s: to the side, + is to the right.
 */
import { channels, clamp, hold, hump, over, ramp, ring } from "./boss-kit.ts";

const START = {
  x: 0, y: 0, z: 0, /** To the place that it hits: 0 stays, 1 is there. */ go: 0, face: 0.7, yaw: 0, bendX: 0, bendZ: 0, curlX: 0, curlZ: 0, tall: 1, squash: 0, shake: 0,
  c0: 0.16, c1: 0.10, c2: 0.14, c3: 0.22, s0: -0.20, s1: -0.06, s2: 0.09, s3: 0.26,
  /** Thumb: folded, to the side (+ away from the hand), over the palm. */ tc: 0.15, ts: 0.72, tf: 0.05,
  /** Upside down: 1. Turned around, in radians. */ flip: 0, spin: 0,
  /** The eye in the palm: + up, + out to the front. */ eyeY: 0, eyeZ: 0, lid: 0.16, low: 0.10, lookX: 0, lookY: 0, gaze: 1, eye: 1, shine: 0, browY: 0, /** + angry. */ browA: 0, browR: 0, /** The brow sits on the folded fingers. */ browF: 0,
  dust: 0, /** The high five. */ burst: 0, /** The ring of light: 0 below, 1 at the top of the tree. */ ring: 0, /** The mark on the ground, and how full it is. */ mark: 0, full: 0, thread: 1,
};
export const POSE = channels(START);
export type Pose = typeof START;
const SHOWN = POSE.fresh();
export type Cue = { t: number; len: number; clock: number; stage: number; show: number; /** Where the rocket is: left -1, right 1. */ side: number; /** The same, but it changes softly. */ soft: number; /** 1 fist, 2 flat, 3 scissors. */ sign: number; /** The two signs of stage 3, and which one is real: 0 or 1. */ a: number; b: number; real: number; react: number; wrong: number; free: number };

type Finger = 0 | 1 | 2 | 3;
const f = (p: Pose, i: number, c: number | null, s: number | null, k: number): void => { const n = i as Finger; if (c !== null) p[`c${n}`] += (c - p[`c${n}`]) * k; if (s !== null) p[`s${n}`] += (s - p[`s${n}`]) * k; };

/** The three shapes, clear as a black outline. */
export function shape(p: Pose, sign: number, k: number): void {
  if (sign === 1) { for (let i = 0; i < 4; i++) f(p, i, 0.84, 0, k); POSE.go(p, { tc: -0.50, ts: -1.50, tf: 0.9, browF: 1, eyeY: -0.34, eyeZ: 0.42 }, k); } // The eye pushes itself out between the fingers and the thumb: nothing may cover it.
  else if (sign === 2) { for (let i = 0; i < 4; i++) f(p, i, 0, [0.05, 0.01, -0.01, -0.06][i], k); POSE.go(p, { tc: 0, ts: 0.10, tf: 0.10 }, k); }
  else { f(p, 0, -0.03, -0.34, k); f(p, 1, -0.03, 0.22, k); f(p, 2, 1, 0, k); f(p, 3, 1, 0, k); POSE.go(p, { tc: -0.50, ts: -1.42, tf: 0.9, eyeY: -0.10, eyeZ: 0.30 }, k); }
}
/** The palm, wide open like a star. */
export function spread(p: Pose, k: number, much = 1): void { for (let i = 0; i < 4; i++) f(p, i, -0.10 * much, [-0.50, -0.16, 0.17, 0.56][i] * much, k); POSE.go(p, { tc: -0.10, ts: 1.12, tf: 0 }, k); }

function rest(p: Pose, c: Cue): void {
  const w = c.clock * 1.8, b = Math.sin(w); p.tall = 1 + 0.012 * b; p.bendX = 0.035 * Math.sin(w * 0.5); p.curlX = -0.03 * Math.sin(w * 0.5 - 0.6);
  for (let i = 0; i < 4; i++) { const n = i as Finger; p[`c${n}`] += 0.05 * Math.sin(w - i * 0.8); p[`s${n}`] += 0.025 * Math.sin(w * 0.7 + i * 1.3); } p.ts += 0.05 * Math.sin(w * 0.6 + 1);
}

/** Three little shows. None of them looks like a sign. */
export const SHOW = 3;
function idle(p: Pose, c: Cue): void {
  const t = c.t % SHOW, on = hold(t, 0.1, 0.45, 2.55, 2.95);
  switch ((c.show + Math.floor(c.t / SHOW)) % 3) {
    case 0: { // It thinks. The thumb is the hand under the chin, and the fingers drum.
      p.ts += (-0.62 - p.ts) * on; p.tf += (0.92 - p.tf) * on; p.tc += (0.30 - p.tc) * on; p.curlX += 0.12 * on; p.curlZ += 0.06 * on; for (let i = 0; i < 4; i++) { const d = Math.max(0, Math.sin(t * 9 - i * 0.75)); f(p, i, 0.26 + 0.42 * d * d, [-0.46, -0.13, 0.16, 0.52][i], on); }
      POSE.go(p, { lid: 0.36, low: 0.25, gaze: 0, lookX: 0.35 + 0.35 * Math.sin(t * 1.7), lookY: 0.75, browY: 0.12, browR: 0.20 }, on); break;
    }
    case 1: { // It counts its fingers: one, two, three, four. And the thumb jumps up: "And me!"
      const n = (t - 0.35) / 0.36, hey = hold(t, 1.80, 1.98, 2.5, 2.8); for (let i = 0; i < 4; i++) { const now = hump(n, i - 0.15, i + 1.15); f(p, i, 0.20 - 0.10 * now + 0.20 * now * Math.max(0, Math.sin(t * 17)), [-0.36, -0.12, 0.13, 0.42][i], on * (1 - hey)); }
      POSE.go(p, { gaze: 0, lookY: 0.85, lookX: clamp(-0.6 + 0.4 * Math.max(0, n), -0.6, 0.7), lid: 0.12, browY: 0.12 + 0.08 * Math.abs(Math.sin(n * Math.PI)), browR: -0.12 }, on * (1 - hey)); p.ts += 0.15 * on * (1 - hey);
      spread(p, hey, 0.85); p.ts += (0.75 + 0.30 * Math.sin(t * 19) - p.ts) * hey; p.y += 0.7 * hump(t, 1.80, 2.15); p.squash += 0.5 * ring(t - 2.15, 20, 6); POSE.go(p, { gaze: 0, lookX: -1, lookY: 0, lid: 0.25, low: 0.62, eye: 1.10, browY: 0.24, browA: -0.4 }, hey); break;
    }
    default: { // Index and middle finger quarrel who is longer. The thumb says: stop it.
      const push = Math.sin(t * 11), q = hold(t, 0.15, 0.4, 1.55, 1.7), stop = hold(t, 1.6, 1.8, 2.5, 2.8); f(p, 0, 0.02, 0.10 + 0.13 * push, q); f(p, 1, 0.02, 0.16 + 0.13 * push, q); f(p, 2, 0.12, 0.36, q); f(p, 3, 0.16, 0.66, q); POSE.go(p, { gaze: 0, lookY: 0.95, lookX: 0.45 * Math.sin(t * 5.5) - 0.3, lid: 0.05, browY: 0.2, browR: 0.12 * push }, q); p.shake += 0.25 * q;
      f(p, 0, 0.45, -0.25, stop); f(p, 1, 0.45, 0.1, stop); POSE.go(p, { ts: 0.30, tf: 0.75, tc: 0.12 + 0.25 * Math.abs(Math.sin(t * 10)), gaze: 0, lookX: -0.7, lookY: 0.2, lid: 0.55, low: 0.2, browA: 0.45 }, stop);
    }
  }
}

function grim(p: Pose, sign: number, k: number): void { POSE.go(p, { lid: 0.36, low: 0.12, browA: 1.10, browY: 0.0, eye: 1.02 }, k); if (sign === 2) POSE.go(p, { lid: 0.12, low: 0.1, browA: 1.0, browY: 0.12 }, k); if (sign === 3) POSE.go(p, { lid: 0.34, low: 0.45, browA: 1.0, browR: 0.22 }, k); }

/** One sign: it hops, the shape snaps, and it holds it still. */
export const READY = 0.30;
function one(p: Pose, c: Cue, sign: number, t: number, len: number, real: number): void {
  const k = clamp(over(t, 0.04, READY, 1.4)), in_ = ramp(t, 0, 0.15), hop = hump(t, 0.02, READY), late = ramp(t, len * 0.6, len), w = Math.sin(t * 50); p.face = 0.9; shape(p, sign, k); grim(p, sign, in_);
  p.y += 0.55 * hop; p.squash += 0.5 * ring(t - READY, 22, 7); p.dust += 0.4 * hump(t, READY - 0.04, READY + 0.12); p.tall += (sign === 2 ? 0.07 : sign === 1 ? -0.05 : 0.02) * k;
  if (sign === 1) { p.curlZ += 0.10 * k; p.shake += (0.3 + 0.5 * late) * k; p.bendZ -= 0.12 * late; } else if (sign === 2) { p.bendZ -= 0.16 * late + 0.04 * k; } else { const snip = 0.13 * Math.max(0, Math.sin(t * 13)) * ramp(t, READY, READY + 0.2); p.s0 += snip * k; p.s1 -= snip * k; p.bendX += 0.10 * c.side * k; }
  if (real > 0) { p.gaze = 1; p.shine = ramp(t, 0, 0.12) * (0.85 + 0.15 * Math.sin(t * 7)); p.lid = Math.min(p.lid, 0.22); p.low = Math.min(p.low, 0.16); p.eye += 0.07 * k; } // It looks where it will hit.
  else if (real < 0) { POSE.go(p, { gaze: 0, lookX: -0.75 * c.side, lookY: 0.95, lid: 0.10, low: 0.40, browA: -0.55, browY: 0.24, browR: 0.25 }, k); if (sign === 1) POSE.go(p, { lookX: -1.05 * c.side, lookY: 0.5 }, k); p.bendX -= 0.10 * c.side * k; const wig = 0.22 * Math.sin(t * 15) * k; if (sign === 2) p.s3 += 0.18 * k + wig * 0.7; else p.c3 -= 0.30 * k + wig; p.shake *= 0.2; } // Who, me? The little finger gives it away.
}

/** Two signs need at least so many seconds. Then the real one stands for 1.4 s and the false one for 1.2 s. */
export const SIGNS_MIN = 2.65;
/** When the second sign starts, as a part of the act. The real one always gets more time. */
export const secondAt = (real: number): number => (real < 0.5 ? 0.54 : 0.46);
function two(p: Pose, c: Cue): void { const mid = c.len * secondAt(c.real); if (c.t < mid) one(p, c, c.a || 1, c.t, mid, c.real < 0.5 ? 1 : -1); else one(p, c, c.b || 2, c.t - mid, c.len - mid, c.real < 0.5 ? -1 : 1); }

/** The place on the ground that a sign marks, in metres: how wide, how deep, and how far its middle may go to the side of the boss. NEAR is its front edge, before the boss. For the scissors the middle is fixed: they mark one whole half. */
export const MARK = { 1: { wide: 4.4, deep: 7.5, most: 6.8 }, 2: { wide: 6, deep: 7.5, most: 6 }, 3: { wide: 9, deep: 6.4, most: 0 } } as const, NEAR = 8.5;
/** When it arrives, in seconds after the start of `hit`. */
export const STRIKE = [0, 0.52, 0.56, 0.60] as const;
function hit(p: Pose, c: Cue): void {
  const { t, len, sign: n } = c, at = STRIKE[n as 1 | 2 | 3] ?? 0.5, wind = hold(t, 0, at - 0.24, at - 0.16, at - 0.04), go = ramp(t, at - 0.18, at), back = ramp(t, len - 0.50, len - 0.05), on = go * (1 - back), slam = t - at; shape(p, n, 1 - ramp(t, len - 0.35, len)); grim(p, n, 1 - back); p.face = 1 - on; p.go = ramp(t, 0.05, at - 0.12) * (1 - back); p.squash += 0.8 * ring(slam, 24, 6); p.shake += 0.8 * hold(t, at, at + 0.02, at + 0.1, at + 0.3); p.dust = 1.4 * hump(t, at - 0.02, at + 0.22); p.shine = 1 - go;
  if (n === 1) { p.bendZ = -0.40 * wind + 1.22 * on; p.z = -1.0 * wind + 4.6 * on; p.y = 1.7 * on; p.tall += -0.10 * wind + 0.10 * hump(t, at - 0.18, at + 0.1); p.curlZ = 0.12 * on; }
  else if (n === 2) { p.y = 1.6 * wind + 0.25 * on; p.bendZ = -0.45 * wind + 1.42 * on + 0.12 * ring(slam, 18, 6); p.z = 2.4 * on; p.tall += 0.08 * wind; p.curlZ = -0.15 * wind + 0.05 * on; p.s0 -= 0.10 * hump(slam, 0, 0.2); p.s3 += 0.10 * hump(slam, 0, 0.2); }
  else { const cut = hold(t, at - 0.06, at, at + 0.10, at + 0.24) + hold(t, at + 0.28, at + 0.34, at + 0.42, at + 0.6); p.go = 0; p.bendX = (-0.30 * wind + 1.12 * on) * c.side; p.curlX = 0.22 * on * c.side; p.z = 5.4 * on; p.y = 0.5 * wind + 0.8 * on; p.yaw = 0.35 * on; const o = 0.12 * on; f(p, 0, -0.03, -0.34 - o + (0.34 + o - 0.02) * cut, 1 - back); f(p, 1, -0.03, 0.22 + o - (0.22 + o - 0.02) * cut, 1 - back); }
  POSE.go(p, { eye: 1.1, lid: 0.55, low: 0.55 }, hump(slam, 0, 0.3));
}

/** The palm is open. That was exhausting. All fingers stretch, and it breathes. */
function open(p: Pose, c: Cue): void {
  const { t, len } = c, k = clamp(over(t, 0, 0.30, 1.8)), end = ramp(t, len - 0.35, len), b = Math.sin(t * 5.2), w = Math.sin(t * 34); spread(p, k * (1 - end)); p.face = 1; for (let i = 0; i < 4; i++) p[`c${i as Finger}`] += (0.05 * Math.sin(t * 5.2 - i * 0.7) + 0.012 * w) * k; p.s0 -= 0.03 * b; p.s3 += 0.03 * b; p.ts += 0.05 * b;
  p.curlZ = -0.12 * k * (1 - end); p.tall += 0.022 * b; p.squash += 0.12 * b; POSE.go(p, { lid: 0.10 + 0.12 * Math.max(0, -b), low: 0.02, eye: 1.14, browY: 0.26, browA: -0.65, gaze: 0.8, lookX: 0.2 * Math.sin(t * 2.1) }, k * (1 - end));
}

/**
 * The end of the whole game, in seconds. It opens its hand, very shyly. It looks at its own palm: "With this one?" It looks at the rocket. It almost dares, and pulls back.
 * And then it does it. `slap` is the one moment where sound, light and rocket meet. The ring of light runs up the tree from there until `top`.
 */
export const FIVE = { ask: 0.45, palm: 0.75, see: 1.95, dare: 2.45, jump: 3.10, slap: 3.60, top: 5.20, joy: 4.40, end: 9 } as const;
function five(p: Pose, c: Cue): void {
  const { t } = c, F = FIVE, s = c.side, shy = 1 - ramp(t, F.ask, F.palm + 0.1), look = hold(t, F.palm - 0.1, F.palm + 0.2, F.see - 0.2, F.see + 0.05), see = hold(t, F.see - 0.1, F.see + 0.15, F.jump - 0.05, F.jump + 0.05), dare = hump(t, F.dare, F.dare + 0.42), wind = hold(t, F.jump, F.jump + 0.22, F.slap - 0.18, F.slap - 0.08), stay = ramp(t, F.slap - 0.20, F.slap) * (1 - ramp(t, F.slap + 0.55, F.joy)), after = t - F.slap, joy = ramp(t, F.joy - 0.1, F.joy + 0.25), w = Math.sin(t * 40);
  p.face = 0.9; for (let i = 0; i < 4; i++) f(p, i, 0.62, null, shy); POSE.go(p, { ts: 0.1, tf: 0.55, tc: 0.3 }, shy); POSE.go(p, { lid: 0.42, low: 0.05, gaze: 0.2, lookY: -0.55, lookX: 0.5 * s, browA: -0.8, browY: 0.14 }, shy);
  spread(p, (1 - shy) * (1 - 0.35 * joy), 0.8 + 0.2 * stay);
  // It turns the palm up, and reads in it: down, left, right.
  const u = clamp((t - F.palm) / (F.see - F.palm)); p.curlZ += 0.30 * look; p.bendZ += 0.10 * look; for (let i = 0; i < 4; i++) p[`c${i as Finger}`] += (0.42 + 0.10 * Math.max(0, Math.sin(t * 8 - i * 0.9))) * look; p.tc += 0.35 * look; POSE.go(p, { gaze: 0, lookY: -1.0, lookX: 0.85 * Math.sin(u * 7.5), lid: 0.34, low: 0.12, browA: -0.5, browY: 0.10, browR: 0.18 * Math.sin(u * 7.5) }, look);
  p.bendX += 0.12 * s * see + 0.24 * s * dare; p.y += 0.30 * dare; p.shake += 0.35 * see; for (let i = 0; i < 4; i++) p[`c${i as Finger}`] += 0.03 * w * see + 0.16 * hump(t, F.dare + 0.38, F.dare + 0.66); POSE.go(p, { lid: 0, low: 0, eye: 1.20, browY: 0.34, browA: -0.85, gaze: 1 }, see); p.lid += 0.35 * hump(t, F.dare + 0.30, F.dare + 0.55);
  p.squash += 0.9 * wind; p.bendX -= 0.34 * s * wind; p.bendZ -= 0.22 * wind; POSE.go(p, { lid: 0.1, low: 0.45, browA: -0.3 }, wind);
  p.go = stay; p.z += 5.3 * stay; p.y += 1.5 * stay + 0.9 * hump(t, F.slap - 0.16, F.slap + 0.9); p.bendX += 0.36 * s * stay; p.curlX += 0.10 * s * stay; p.curlZ += 0.10 * hump(after, -0.05, 0.25); p.tall += 0.07 * hump(after, -0.15, 0.02); p.squash += 0.7 * ring(after, 21, 5); for (let i = 0; i < 4; i++) p[`c${i as Finger}`] -= 0.16 * Math.max(0, ring(after, 26, 6));
  p.burst = hold(t, F.slap - 0.08, F.slap + 0.17, F.slap + 0.35, F.slap + 0.95); p.ring = clamp(after / (F.top - F.slap));
  POSE.go(p, { lid: 0.62, low: 0.92, eye: 1.10, browY: 0.36, browA: -0.45, gaze: 0, lookY: 0.2 }, stay); // It laughs with the whole eye.
  dance(p, c, joy);
}

/** All fingers dance, and each one has its own dance. The index finger bows, the middle one jumps, the ring finger swings, the little one waves, the thumb beats the time. */
function dance(p: Pose, c: Cue, k: number): void {
  const a = c.clock * 6, d = Math.sin(a), b = Math.abs(Math.cos(a)); p.bendX += 0.17 * d * k; p.curlX -= 0.10 * Math.sin(a - 0.5) * k; p.y += 0.50 * b * k; p.squash += 0.35 * Math.max(0, 0.35 - b) * k; p.dust += 0.4 * Math.max(0, 0.3 - b) * k; p.yaw += 0.16 * Math.sin(a * 0.5) * k;
  p.c0 += 0.62 * Math.max(0, Math.sin(a)) * k; p.c1 += (0.50 * Math.max(0, Math.sin(a * 2)) - 0.10) * k; p.s2 += 0.20 * Math.sin(a * 1.5) * k; p.c2 += 0.30 * Math.max(0, Math.sin(a + 2)) * k; p.s3 += (0.12 + 0.26 * Math.sin(a * 2.5)) * k; p.ts += (0.15 + 0.32 * Math.sin(a * 2)) * k; POSE.go(p, { lid: 0.42, low: 0.80, eye: 1.05, browY: 0.28 + 0.06 * d, browA: -0.5, browR: 0.14 * d, gaze: 0.4 }, k);
}

/** It stays at the tree. Three things in turn: it dances, it waves, and it holds up its palm for one more. */
function friend(p: Pose, c: Cue): void {
  const { t } = c, u = t % SHOW, n = Math.floor(t / SHOW) % 3, k = hold(u, 0.05, 0.35, SHOW - 0.35, SHOW - 0.02); p.face = 0.7; POSE.go(p, { lid: 0.24, low: 0.55, browY: 0.16, browA: -0.35 }, 1);
  if (n === 0) dance(p, c, k);
  else if (n === 1) { const w = Math.sin(u * 7.5); spread(p, k, 0.7); p.bendX += 0.20 * w * k; p.curlX += 0.24 * Math.sin(u * 7.5 - 0.7) * k; for (let i = 0; i < 4; i++) p[`s${i as Finger}`] += 0.10 * Math.sin(u * 7.5 - 1.2) * k; POSE.go(p, { low: 0.72, browY: 0.26, gaze: 1 }, k); }
  else { spread(p, k, 0.95); const nod = hump(u, 0.6, 1.0) + hump(u, 1.2, 1.6); p.bendX += 0.22 * c.soft * k; p.z += 0.8 * k + 0.5 * nod; p.curlZ += 0.16 * nod; POSE.go(p, { lid: 0.05, low: 0.45, eye: 1.10, browY: 0.32 + 0.08 * nod, browA: -0.7, gaze: 1 }, k); }
}

/** Hit in the palm, and there it is the most ticklish. It flaps like a hand that touched a hot pan. Then the thumb comforts the eye. */
function hurt(p: Pose, c: Cue): void {
  const { t, len } = c, s = c.side, back = hold(t, 0, 0.06, 0.22, 0.40), flap = hold(t, 0.25, 0.40, 1.15, 1.35), pat = hold(t, 1.30, 1.50, len - 0.35, len - 0.05), w = Math.sin(t * 24), v = Math.sin(t * 24 - 0.9); p.face = 0.8;
  p.bendZ = -0.42 * back; p.y = 0.8 * back + 0.35 * Math.abs(w) * flap; p.shake = 0.7 * back; spread(p, back, 1.15); POSE.go(p, { lid: 0, low: 0, eye: 1.24, browY: 0.42, browA: -0.6, gaze: 0, lookY: 0.3 }, back);
  for (let i = 0; i < 4; i++) f(p, i, 0.26 + 0.24 * Math.sin(t * 24 - 1.6 - i * 0.25), [-0.30, -0.10, 0.11, 0.36][i], flap); p.bendX += 0.20 * w * flap; p.curlX += 0.34 * v * flap; p.squash += 0.2 * w * flap; p.dust += 0.3 * flap * Math.max(0, w); POSE.go(p, { ts: 1.0 + 0.2 * v, tc: 0 }, flap); POSE.go(p, { lid: 0.86, low: 0.72, browA: 0.9, browY: 0.05 + 0.08 * w }, flap);
  const rub = Math.sin(t * 13); POSE.go(p, { ts: -1.05 + 0.16 * rub, tf: 0.85, tc: -0.42, lid: 0.50, low: 0.30, browA: -0.75, browY: 0.16, browR: 0.2 * s, gaze: 0.6 }, pat); for (let i = 0; i < 4; i++) f(p, i, 0.34, [-0.28, -0.08, 0.10, 0.34][i], pat); p.curlZ += 0.14 * pat; p.bendX += 0.05 * rub * pat;
}

/** It wants to point at the rocket. But every finger points somewhere else. It looks at them, stamps with its cuff, and turns away. It hurts nobody. */
function angry(p: Pose, c: Cue): void {
  const { t, len } = c, k = clamp(t / len), s = c.side, all = hold(k, 0, 0.08, 0.42, 0.48), look = hold(k, 0.18, 0.24, 0.40, 0.45), st = hold(k, 0.44, 0.50, 0.72, 0.76), hm = hold(k, 0.74, 0.81, 0.95, 1), j = Math.abs(Math.sin((k - 0.46) * 30)), w = Math.sin(t * 30); p.face = 0.9 - 0.5 * hm;
  f(p, 0, -0.05, -0.92, all); f(p, 1, 0.58 + 0.06 * w, -0.16, all); f(p, 2, -0.08, 0.30 + 0.10 * w, all); f(p, 3, 0.45, 1.05, all); POSE.go(p, { ts: 1.45, tc: -0.1 }, all); p.bendZ += 0.16 * all; p.shake += 0.5 * all; POSE.go(p, { lid: 0.34, low: 0.30, browA: 1.15, eye: 1.05 }, all); POSE.go(p, { lid: 0.02, low: 0.05, browA: -0.6, browY: 0.32, gaze: 0, lookY: 0.95, lookX: Math.sin((k - 0.18) * 34) }, look); // What are you doing up there?
  p.y += 0.75 * j * st; p.squash += (0.7 * Math.max(0, 0.4 - j) - 0.15) * st; p.dust += (j < 0.3 ? 1 : 0) * st; for (let i = 0; i < 4; i++) f(p, i, 0.30 + 0.35 * (1 - j), [-0.45, -0.14, 0.16, 0.50][i], st); POSE.go(p, { ts: 0.95, lid: 0.50, low: 0.45, browA: 1.25 }, st);
  p.yaw -= 0.75 * hm; p.bendZ -= 0.16 * hm; for (let i = 0; i < 4; i++) f(p, i, 0.10 + 0.10 * i, 0.12 * i, hm); POSE.go(p, { ts: 0.75, lid: 0.86, low: 0.10, browY: 0.22, browA: 0.2, gaze: 0, lookX: -0.5 * s, lookY: 0.6 }, hm); p.tall += 0.05 * hump(k, 0.78, 0.92); // Hmph!
}

/** What a wrong thing does to it: 1 wheel, 2 ornament, 3 fire, 4 land, 5 star, 6 water. None of them looks like a sign. */
function react(p: Pose, act: string, c: Cue): void {
  if (c.wrong < 0.01 || act === "five" || act === "out") return; const k = 1 - c.wrong, s = c.side, much = act === "idle" ? 1 : 0.25;
  if (c.react === 1) { // A wheel! The index finger wants to turn one too, and the eye gets dizzy.
    const on = hold(k, 0.04, 0.14, 0.72, 0.80) * much, diz = hold(k, 0.70, 0.78, 0.92, 1) * much, a = k * 34; f(p, 0, 0.30 + 0.20 * Math.cos(a), -0.24 + 0.34 * Math.sin(a), on); f(p, 1, 0.36, 0.05, on); f(p, 2, 0.34, 0.26, on); f(p, 3, 0.30, 0.55, on); POSE.go(p, { gaze: 0, lookX: 0.8 * Math.sin(a), lookY: 0.8 * Math.cos(a), lid: 0.08, browY: 0.2 }, on); p.bendX += 0.22 * Math.sin(k * 50) * diz; POSE.go(p, { lid: 0.6, low: 0.4, browR: 0.3, gaze: 0, lookX: 0.6 * Math.sin(k * 50 + 1), lookY: -0.4 }, diz);
  } else if (c.react === 2) { // A mirror ball. It strokes its brow, and the little finger stands off elegantly.
    const on = hold(k, 0.05, 0.18, 0.84, 1) * much, w = Math.sin(k * 26); f(p, 0, 0.12, -0.34, on); f(p, 1, 0.62 + 0.10 * w, -0.05 + 0.14 * w, on); f(p, 2, 0.20, 0.20, on); f(p, 3, -0.10, 0.80, on); p.bendX += 0.14 * s * on; p.yaw += 0.30 * Math.sin(k * 12) * on; POSE.go(p, { lid: 0.46, low: 0.42, browY: 0.14 + 0.05 * w, browR: 0.24 * w, browA: -0.5, ts: 0.95 }, on);
  } else if (c.react === 3) { // Hot! Wool and fire are no friends. All fingers fan.
    const hot = hold(k, 0, 0.06, 0.20, 0.28) * much, fan = hold(k, 0.22, 0.32, 0.88, 1) * much; p.y += 1.0 * hump(k, 0, 0.18) * much; p.shake += 0.8 * hot; spread(p, hot, 1.2); POSE.go(p, { lid: 0, low: 0, eye: 1.22, browY: 0.42 }, hot); for (let i = 0; i < 4; i++) f(p, i, 0.30 + 0.28 * Math.sin(k * 60 - i * 0.5), [-0.36, -0.12, 0.13, 0.44][i], fan); p.curlZ += 0.12 * Math.sin(k * 60 + 1) * fan; POSE.go(p, { lid: 0.42, low: 0.52, browA: -0.7, browY: 0.2, gaze: 0, lookY: 0.7 }, fan);
  } else if (c.react === 4) { // A piece of land on the fingertips. It goes down under it, and throws it up like a ball.
    const down = hold(k, 0, 0.05, 0.48, 0.55) * much, up = hump(k, 0.52, 0.80) * much, w = Math.sin(k * 90); p.squash += 0.85 * down; p.tall -= 0.10 * down; p.shake += 0.6 * down; for (let i = 0; i < 4; i++) f(p, i, 0.52 + 0.05 * w, [-0.42, -0.14, 0.15, 0.46][i], down); POSE.go(p, { lid: 0.55, low: 0.62, browA: 0.8, ts: 1.0 }, down); p.y += 1.5 * up; spread(p, up, 1.1); POSE.go(p, { lid: 0, eye: 1.18, browY: 0.36, gaze: 0, lookY: 0.9 }, up); p.dust += 0.8 * hold(k, 0, 0.03, 0.08, 0.14) + 0.8 * hump(k, 0.78, 0.86) * much;
  } else if (c.react === 5) { // A star has points, and the palm is ticklish. It giggles.
    const on = hold(k, 0.02, 0.08, 0.80, 1) * much, w = Math.sin(k * 70); p.bendX += 0.13 * w * on; p.curlX -= 0.18 * Math.sin(k * 70 - 0.8) * on; for (let i = 0; i < 4; i++) f(p, i, 0.32 + 0.26 * Math.sin(k * 55 + i * 1.9), [-0.36, -0.12, 0.14, 0.42][i], on); p.ts += 0.3 * w * on; POSE.go(p, { lid: 0.70, low: 0.90, browA: -0.6, browY: 0.22 + 0.06 * w }, on);
  } else if (c.react === 6) { // Water. Wool drinks it, gets heavy, and hangs. Then it shakes itself like a dog.
    const wet = hold(k, 0.02, 0.22, 0.50, 0.56) * much, dog = hold(k, 0.52, 0.58, 0.88, 0.98) * much, w = Math.sin(k * 78); p.squash += 0.45 * wet; p.bendZ += 0.16 * wet; p.curlZ += 0.22 * wet; for (let i = 0; i < 4; i++) f(p, i, 0.55, [-0.46, -0.16, 0.18, 0.54][i], wet); POSE.go(p, { lid: 0.60, low: 0.05, browA: -0.9, browY: -0.02, gaze: 0, lookY: -0.6, ts: 1.25 }, wet); p.yaw += 0.55 * w * dog; p.curlX += 0.16 * Math.sin(k * 78 - 0.9) * dog; spread(p, dog, 0.9); POSE.go(p, { lid: 0.92, low: 0.8, browY: 0.1 }, dog); p.dust += 0.8 * dog;
  }
}

/** It comes like a small man, upside down on two fingers, with the cuff as a hat. It stops, it sees the rocket, it is ashamed, and it jumps around onto its cuff. Seconds at the full length. */
export const WALK = { stop: 2.30, see: 2.45, jump: 3.00, land: 3.55, end: 4.40 } as const;
function intro(p: Pose, c: Cue): void {
  const W = WALK, t = c.t / c.len * W.end, go = 1 - clamp(t / W.stop), a = Math.min(t, W.stop) * 10.5, air = ramp(t, W.jump, W.land), walk = 1 - ramp(t, W.stop - 0.15, W.stop + 0.1), stand = 1 - ramp(t, W.jump, W.jump + 0.12), see = hold(t, W.see - 0.05, W.see + 0.08, W.jump - 0.15, W.jump), crouch = hold(t, W.jump - 0.25, W.jump - 0.08, W.jump - 0.02, W.jump + 0.06), after = t - W.land, ta = hold(t, W.land + 0.05, W.land + 0.22, W.end - 0.35, W.end);
  p.flip = 1 - air; p.x = 11 * go; p.z = -1.5 * go; p.spin = -0.95 * walk - 0.15 * see; p.face = 0.7 * air; p.y = 2.6 * hump(t, W.jump, W.land) + 0.28 * Math.abs(Math.sin(a)) * walk - 0.75 * crouch;
  const leg = 0.30 * walk; f(p, 0, 0.10 + leg * Math.sin(a), -0.02, stand); f(p, 1, 0.10 - leg * Math.sin(a), 0.02, stand); p.c0 += 0.30 * crouch; p.c1 += 0.30 * crouch; f(p, 2, 1, 0.05, stand); f(p, 3, 1, 0.1, stand); POSE.go(p, { ts: 0.95 + 0.35 * Math.sin(a), tc: 0.15, tf: 0 }, stand); // The thumb is its arm, and swings.
  p.bendX = 0.05 * Math.sin(a) * walk; p.dust = 0.35 * walk * Math.max(0, -Math.cos(a * 2)) + 1.6 * hump(after, 0, 0.18); p.squash = 0.65 * ring(after, 19, 5); POSE.go(p, { gaze: 0, lookX: 0.2, lookY: 0.2, lid: 0.22, low: 0.35, browA: -0.3 }, walk); POSE.go(p, { gaze: 1, lid: 0, low: 0, eye: 1.2, browY: 0.36, browA: -0.5 }, see); POSE.go(p, { ts: 0.35, tf: 0.75 }, see); spread(p, Math.max(ta, 0.6 * hump(t, W.jump, W.land)), 0.95); POSE.go(p, { lid: 0.24, low: 0.62, browY: 0.26, browA: -0.5 }, ta);
}

const INTO: Record<string, number> = { hurt: 0.06, angry: 0.12, friend: 0.45, out: 0.35, idle: 0.35, sign: 0.10, signs: 0.10, hit: 0.03, open: 0.05, five: 0.35, intro: 0.01 };
export const intoTime = (act: string): number => INTO[act] ?? 0.2;
export function poseAct(p: Pose, act: string, c: Cue): void {
  POSE.reset(p); rest(p, c);
  switch (act) {
    case "intro": intro(p, c); break; case "sign": one(p, c, c.sign || 1, c.t, c.len, 0); p.mark = ramp(c.t, READY, READY + 0.2); p.full = c.t / c.len; break; case "signs": two(p, c); break; case "hit": case "attack": hit(p, c); p.mark = 1 - ramp(c.t, 0.5, 0.8); p.full = 1; break; case "open": open(p, c); break; case "five": case "out": five(p, c); break; case "hurt": hurt(p, c); break; case "angry": angry(p, c); break; case "friend": friend(p, c); break;
    default: if (c.free > 0.99) idle(p, c); else if (c.free > 0.01) { POSE.copy(SHOWN, p); idle(SHOWN, c); POSE.blend(p, p, SHOWN, c.free); }
  }
  react(p, act, c);
  // The middle finger never stands alone. In a hand that is a rude sign, and children see it.
  p.c1 = Math.max(p.c1, Math.min(p.c0, p.c2) - 0.08);
}
