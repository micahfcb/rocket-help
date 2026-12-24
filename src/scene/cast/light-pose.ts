/**
 * How the old traffic light acts. Pure numbers: an act and its clock go in, one pose comes out. No drawing here.
 *
 * Who it is: it believes that it is the most important person of the race track. It wants that somebody stops when it says stop, only once in its life.
 * But nobody ever drove slowly here. So it became much too strict, and when it is afraid to lose, it cheats.
 *
 * The body says the same as the lamps, so that nobody has to know the colors:
 *   yellow  both hands up, stretched and trembling. Attention, something comes!
 *   red     leans forward, one large flat hand against you. Stop, do not move!
 *   green   sinks down to the side, both arms sweep past it. Go, go, go! Its mouth lamp is low and open.
 *
 * In stage 3 it cheats (`lie`): the lamp says the other thing. But the hands never lie. The wrong lamp flickers, and the moustache cannot hide its grin.
 *
 * Bend X leans it to the right (+), bend Z forward (+). A hand hangs on its own shoulder: x outward, y up, z to the front.
 */
import { channels, clamp, hold, hump, over, ramp, ring, snap } from "./boss-kit.ts";

const START = {
  x: 0, y: 0, z: 0, face: 0.6, yaw: 0, /** The leg: leaning, and how much it folds like a spring. */ bendX: 0, bendZ: 0, fold: 0.16, tall: 1, squash: 0,
  /** The case on the leg, and how it bends itself. */ tiltX: 0, tiltZ: 0, curlX: 0, curlZ: 0, shake: 0,
  /** The lamps: 1 is on. The flash of the red one. The red light that watches the rocket. */ red: 0, amber: 0, green: 0, flash: 0, watch: 0,
  lid: 0.22, low: 0.10, lookX: 0, lookY: 0, gaze: 1, eye: 1, /** The hood over the eye is its brow: + up. */ hood: 0, hoodRoll: 0,
  /** The moustache: + up at the ends. */ tash: 0, puff: 0, hatUp: 0, hatRoll: 0, hatTip: 0, hatOff: 0,
  /** Hands: place, r turns the fingers (0 up, 1.6 outward, 3.1 down), p tips them to the front, w shows the back, c closes them, s is the size. */
  Lx: 0.62, Ly: -2.35, Lz: 0.35, Lr: 2.95, Lp: 0, Lw: 0.6, Lc: 0.35, Ls: 1, Rx: 0.62, Ry: -2.35, Rz: 0.35, Rr: 2.95, Rp: 0, Rw: 0.6, Rc: 0.35, Rs: 1,
  /** The mirror ball in the red lamp, stars around the head, dust. */ ball: 0, dizzy: 0, dust: 0,
  /** The farewell: children who arrive, how far they have crossed, the car that comes, and its nose that dips. */ kids: 0, walk: 0, car: 0, dip: 0, honk: 0, zebra: 0,
};
export const POSE = channels(START);
export type Pose = typeof START;
const SHOWN = POSE.fresh();
export type Cue = { t: number; len: number; clock: number; stage: number; show: number; /** The rocket is left (-1) or right (1) of it. */ side: number; /** Falls from 1 to 0 after somebody moved in red. */ caught: number; /** 1: the lamp lies. The act tells the truth. */ lie: number; react: number; wrong: number; free: number };
type Hand = { x?: number; y?: number; z?: number; r?: number; p?: number; w?: number; c?: number; s?: number };
/** Moves the hand on the left (-1) or right (1) side. */
function hand(p: Pose, side: number, to: Hand, k = 1): void { const h = side < 0 ? "L" : "R"; for (const n in to) { const key = (h + n) as keyof Pose; p[key] += ((to as Record<string, number>)[n] - p[key]) * k; } }

function rest(p: Pose, c: Cue): void {
  const w = c.clock * 1.9, b = Math.sin(w); p.fold = 0.16 + 0.03 * b; p.bendX = 0.04 * Math.sin(w * 0.5); p.curlX = -0.03 * Math.sin(w * 0.5 - 0.5); p.tash = 0.06 * b; p.Ly += 0.05 * b; p.Ry += 0.05 * Math.sin(w - 0.5); p.hatTip = 0.05 * Math.sin(w * 0.5 - 1);
}

/** Three little shows. They never use a lamp, a flat hand, two raised hands or a sweep: those are the signs. */
export const SHOW = 2.4;
function idle(p: Pose, c: Cue): void {
  const t = c.t % SHOW;
  switch ((c.show + Math.floor(c.t / SHOW)) % 3) {
    case 0: { // Still nobody? It looks at the watch that it does not have, and taps its tyre.
      const k = hold(t, 0.05, 0.3, 1.9, 2.25), tap = Math.max(0, Math.sin(t * 13)) * hold(t, 0.4, 0.5, 1.5, 1.6), up = hold(t, 1.35, 1.5, 1.8, 2.0); hand(p, c.side, { x: -0.15, y: -0.95 + 0.05 * tap, z: 1.75, r: -1.35, w: 1, c: 0.9 }, k); p.lookX = -0.1 * c.side * k; p.lookY = -0.95 * k * (1 - up) + 0.5 * up; p.gaze = 1 - k; p.lid += 0.28 * k * (1 - up); p.low += 0.1 * up; p.tiltZ += 0.10 * k * (1 - up); p.y += 0.10 * tap; p.squash += 0.25 * tap; p.hatTip += 0.10 * tap; p.puff += 0.6 * up; p.tash += (-0.35 + 0.75 * up) * k; p.hood += (-0.15 + 0.35 * up) * k; break;
    }
    case 1: { // A spot on its red lamp? It rubs it, and looks up to see if it is clean. The lamp stays off: a lamp that is on always counts.
      const k = hold(t, 0.1, 0.35, 1.45, 1.7), w = Math.sin(t * 23), see = hold(t, 1.5, 1.7, 2.1, 2.35); hand(p, c.side, { x: -0.55, y: 1.45 + 0.10 * w, z: 1.75, r: -0.5 + 0.2 * w, w: 1, c: 0.4 }, k); p.lookY = 0.9 * k; p.gaze = 1 - Math.max(k, see); p.lid += 0.25 * k; p.curlX += 0.10 * c.side * k; p.shake = 0.15 * k; p.lookY = Math.max(p.lookY, 0.9 * see); p.hood += 0.25 * see; p.eye += 0.06 * see; p.tash += 0.5 * see; break;
    }
    default: { // It salutes, as it should be, and lifts its hat.
      const k = hold(t, 0.1, 0.3, 1.9, 2.2), lift = hold(t, 0.75, 1.0, 1.35, 1.55); hand(p, c.side, { x: 0.05, y: 1.75 + 0.75 * lift, z: 0.75, r: -1.1 + 0.9 * lift, w: 0.9, c: 0.15 + 0.5 * lift }, k); p.hatUp += 0.75 * lift; p.hatRoll += 0.25 * c.side * lift; p.tiltZ += 0.26 * lift; p.fold -= 0.10 * k; p.tall += 0.03 * k; p.lid += 0.5 * lift; p.tash += 0.35 * k;
    }
  }
}

/** Attention! Both hands fly up, it stretches and trembles. It never says what comes next. Never shorter than 1.2 s. */
export const YELLOW_MIN = 1.2;
function yellow(p: Pose, c: Cue): void {
  const { t, len } = c, up = clamp(over(t, 0, 0.24, 2)), late = ramp(t, len - 0.45, len - 0.05), w = Math.sin(t * 52), hop = hump(t, 0.02, 0.28), pulse = 0.5 + 0.5 * Math.cos(t * 13);
  p.face = 0.9; p.amber = up * (0.80 + 0.35 * pulse); p.y = 0.55 * hop; p.fold = 0.16 - 0.15 * up; p.tall = 1 + 0.05 * up + 0.03 * late; p.shake = (0.5 + 0.7 * late) * up; p.squash = 0.5 * ring(t - 0.28, 24, 7); p.dust = 0.6 * hump(t, 0.24, 0.4); p.curlZ = -0.10 * up;
  for (const s of [-1, 1]) hand(p, s, { x: 1.10 + 0.04 * w * s, y: 2.15 + 0.10 * Math.sin(t * 44 + s) + 0.15 * late, z: 0.55, r: 0.12 + 0.12 * Math.sin(t * 47 + s), p: 0, w: 0, c: -0.10, s: 1.28 }, up);
  POSE.go(p, { lid: 0, low: 0, eye: 1.16, hood: 0.42, tash: 0.5, hatTip: 0.08 * w }, up); p.hatUp = 0.75 * hump(t, 0.04, 0.42) + 0.05 * Math.abs(w) * up; p.lookX = 0.35 * Math.sin(t * 6) * up; p.gaze = 1 - 0.5 * up;
}

/** The wrong lamp flickers twice in a second, slowly enough for the eyes, and the moustache grins. It looks away, because it knows. */
function cheat(p: Pose, c: Cue, on: number): void {
  const t = c.t, bad = 0.30 + 0.70 * smooth01(0.5 + 0.9 * Math.sin(t * 13.2)), peek = Math.sin(t * 2.1), r = p.red, g = p.green; p.red = g * bad; p.green = r * bad; p.watch = 0;
  p.tash = 1.25 * on + 0.10 * Math.sin(t * 23) * on; p.puff = 0; p.hoodRoll += 0.24 * on; p.hood += 0.12 * on; POSE.go(p, { gaze: 0.25, lookX: -0.95 * c.side + 0.35 * Math.max(0, peek) * c.side, lookY: 0.15, lid: 0.34, low: 0.40 }, on); p.hatTip += 0.10 * Math.sin(t * 23) * on;
}
const smooth01 = (x: number) => { const k = clamp(x); return k * k * (3 - 2 * k); };

/** Stop! One flat hand as large as a door. It leans forward and looks for the smallest wiggle. */
export const CLICK = 0.10;
function red(p: Pose, c: Cue): void {
  const { t, len } = c, s = c.side, on = clamp(over(t, 0, 0.18, 1.6)), end = ramp(t, len - 0.2, len), look = Math.sin(t * 2.6), hit = c.caught > 0 ? 1 - c.caught : 2, shot = hold(hit, 0, 0.26, 0.34, 0.74), back = hold(hit, 0.08, 0.26, 0.45, 0.8);
  p.face = 1; p.red = on * 1.1; p.watch = on * (1 - end) * (1 - shot); p.bendZ = 0.36 * on; p.tiltZ = 0.16 * on; p.bendX = -0.30 * s * on; p.tiltX = 0.16 * s * on; p.fold = 0.10; p.y = 0.25 * hump(t, 0, 0.2); p.squash = 0.4 * ring(t - 0.18, 22, 7); p.dust = 0.5 * hump(t, 0.12, 0.26);
  hand(p, s, { x: 2.15, y: 0.55 + 0.04 * look, z: 1.55, r: 0.02, p: -0.05, w: 0, c: -0.06, s: 2.0 }, on); hand(p, -s, { x: 0.75, y: -1.75, z: 0.45, r: 2.3, w: 1, c: 1, s: 1.05 }, on);
  POSE.go(p, { lid: 0.46, low: 0.36, hood: -0.26, hoodRoll: 0.10 * s, tash: -0.42, hatTip: -0.12 * s, hatRoll: 0 }, on); p.hoodRoll += 0.03 * look; p.curlX = 0.05 * look * on;
  if (c.lie) cheat(p, c, on);
  // Click! Somebody moved.
  p.flash = shot; p.bendZ -= 0.34 * back; p.y += 0.35 * back; p.hatUp += 0.8 * back; POSE.go(p, { lid: 0.05, hood: 0.35, tash: 0.6 }, back); p.shake = 0.8 * shot; hand(p, s, { z: 0.9, y: 0.9 }, back);
}

/** Go, go, go! It sinks to the side, and both arms sweep everybody past. The green lamp is low, bright, and open: now one can hit it. */
function green(p: Pose, c: Cue): void {
  const { t, len } = c, s = c.side, on = clamp(over(t, 0, 0.26, 1.8)), end = ramp(t, len - 0.25, len), a = t * 7.4, sw = Math.sin(a), late = Math.sin(a - 0.7), k = on * (1 - end);
  p.face = 0.75; p.green = on * (1.02 + 0.12 * Math.sin(t * 11)); p.fold = 0.16 + 0.80 * on + 0.06 * sw * k; p.bendX = (-0.36 - 0.05 * sw) * s * on; p.tiltX = 0.52 * s * on + 0.06 * sw * s * k; p.curlX = 0.14 * s * on + 0.07 * late * s * k; p.tiltZ = 0.06 * on; p.squash = 0.25 * Math.max(0, -sw) * k;
  hand(p, s, { x: 2.05 + 0.40 * sw, y: 0.05 - 0.25 * Math.cos(a), z: 0.8, r: 1.45 + 0.35 * late, w: 0.15, c: 0.28 - 0.28 * sw, s: 1.35 }, on); hand(p, -s, { x: -3.05 - 0.40 * late, y: 2.05 - 0.25 * Math.cos(a - 0.7), z: 1.0, r: -1.35 - 0.35 * Math.sin(a - 1.4), w: 0.15, c: 0.28 - 0.28 * late, s: 1.35 }, on);
  POSE.go(p, { lid: 0.10, low: 0.42, hood: 0.22, tash: 0.75, gaze: 0.4, lookX: 0.7 * s }, on); p.puff = 0.5 * on; p.hatTip = 0.22 * late * k; p.hatRoll = -0.12 * s * on; p.eye = 1 + 0.05 * on; if (c.lie) cheat(p, c, on);
}

/** A mirror ball sits in its red lamp. The flash comes, cannot get out, and looks for the next way: straight through its own head. */
export const SHOT = 0.85;
function mirror(p: Pose, c: Cue): void {
  const { t, len } = c, grab = ramp(t, 0.12, 0.34) * (1 - ramp(t, SHOT, SHOT + 0.12)), grow = ramp(t, 0.2, SHOT), bang = hold(t, SHOT - 0.20, SHOT + 0.06, SHOT + 0.12, SHOT + 0.50), back = ramp(t, SHOT, SHOT + 0.12), w = Math.sin(t * 57);
  p.ball = 1 - ramp(t, SHOT + 0.02, SHOT + 0.10); p.face = 0.9; p.red = (0.7 + 0.9 * grow) * (1 - back); p.flash = bang; p.shake = 0.3 + 1.0 * grow * (1 - back); p.fold = 0.16 + 0.25 * grow - 0.3 * bang; p.tall = 1 - 0.05 * grow + 0.10 * bang; p.bendZ = -0.30 * back; p.y = 0.8 * hump(t, SHOT, len);
  for (const s of [-1, 1]) hand(p, s, { x: 0.35, y: 1.25 + 0.06 * w, z: 1.25, r: -0.35, w: 0.8, c: 0.15, s: 1.1 }, grab); for (const s of [-1, 1]) hand(p, s, { x: 1.9, y: 1.1, z: 0.2, r: 0.9, w: 0, c: -0.1, s: 1.1 }, back);
  POSE.go(p, { lid: 0, low: 0, eye: 1.15, hood: 0.30, gaze: 0, lookY: 1, tash: -0.2 }, 1 - back); POSE.go(p, { lid: 0, eye: 1.25, hood: 0.5, tash: 0.9, gaze: 0, lookY: 0 }, back); p.hatUp = 1.6 * hump(t, SHOT, len + 0.15); p.hatRoll = 0.5 * back * w * 0.3;
}

/** Red, yellow, green, red, green? All of them at once. It does not know any more what is what. The eye has no lid now. */
function dazed(p: Pose, c: Cue): void {
  const { t, len } = c, s = c.side, k = ramp(t, 0, 0.3), up = ramp(t, len - 0.7, len - 0.1), on = k * (1 - up), a = t * 2.7, glow = (i: number) => (0.55 + 0.45 * Math.sin(t * 6 + i * 2.1)) * 0.75 * on; // about once in a second, never faster than three times: safe for the eyes
  p.face = 0.9; p.fold = 0.16 + 0.42 * on + 0.06 * Math.sin(a * 2) * on; p.bendX = (0.26 * Math.sin(a) - 0.10 * s) * on; p.bendZ = 0.16 * on + 0.10 * Math.cos(a) * on; p.tiltX = 0.34 * Math.sin(a - 0.8) * on; p.curlX = 0.22 * Math.sin(a - 1.5) * on; p.tiltZ = 0.20 * on; p.dizzy = on; p.squash = 0.15 * Math.sin(a * 2) * on;
  p.red = glow(0); p.amber = glow(1); p.green = glow(2);
  for (const h of [-1, 1]) hand(p, h, { x: 0.75 + 0.30 * Math.sin(a - 1.2) * h, y: -2.75, z: 0.75, r: 3.05 - 0.35 * Math.sin(a - 1.8) * h, w: 0.4, c: 0.2, s: 1.1 }, on);
  POSE.go(p, { lid: 0.30, low: 0.05, eye: 1.12, gaze: 0, lookX: 0.85 * Math.cos(t * 8), lookY: 0.75 * Math.sin(t * 8), hood: 0.10, hoodRoll: 0.30, tash: -0.85 }, on); p.hatRoll = (0.42 * s + 0.14 * Math.sin(a - 1)) * on; p.hatUp = 0.05 * on; p.hatTip = 0.45 * Math.sin(a - 2) * on; p.shake = 1.2 * hump(t, len - 0.75, len - 0.3);
}

function intro(p: Pose, c: Cue): void { // It comes hopping on its tyre, very important.
  const { t, len } = c, k = clamp(t / len), go = 1 - ramp(k, 0, 0.72), u = k / 0.72 * 3, hop = k < 0.72 ? Math.abs(Math.sin(u * Math.PI)) : 0, land = k > 0.72 ? ring((k - 0.72) * len, 20, 5) : 0; p.x = 10 * go; p.z = -5 * go; p.y = 1.5 * hop; p.fold = 0.55 - 0.50 * hop + 0.3 * land; p.squash = 0.6 * Math.max(0, 0.3 - hop) + 0.3 * land; p.bendX = -0.25 * go; p.yaw = -0.5 * go; p.dust = (hop < 0.2 && k < 0.7 ? 0.6 : 0) + Math.max(0, land); p.hatUp = 0.5 * Math.max(0, Math.sin(u * Math.PI * 2 - 1)) * (k < 0.72 ? 1 : 0); hand(p, 1, { x: 1.2, y: -0.6 - 0.8 * hop, r: 2 }, go); hand(p, -1, { x: 1.2, y: -0.6 - 0.8 * hop, r: 2 }, go);
  hand(p, c.side, { x: 0.05, y: 1.75, z: 0.75, r: -1.1, w: 0.9, c: 0.15 }, hold(k, 0.78, 0.86, 0.95, 1));
}

/** The star is in its mouth lamp. It swallows it. Then it has the hiccups, and every hiccup lights another lamp. */
export const HICS = [0.62, 1.12, 1.62] as const;
function hurt(p: Pose, c: Cue): void {
  const { t, len } = c, s = c.side, back = hold(t, 0, 0.06, 0.25, 0.45), gulp = hold(t, 0.28, 0.40, HICS[0] - 0.12, HICS[0]), end = hold(t, 1.95, 2.1, len - 0.25, len), w = Math.sin(t * 50); let hic = 0, pop = 0; p.face = 0.85;
  p.bendZ = -0.32 * back; p.y = 0.5 * back; p.fold = 0.16 + 0.45 * gulp; p.puff = 1.1 * gulp; p.shake = 0.8 * back + 0.4 * gulp; for (const h of [-1, 1]) hand(p, h, { x: 1.7, y: 0.6, z: 0.4, r: 1.2, c: -0.1, w: 0.2 }, back); for (const h of [-1, 1]) hand(p, h, { x: -0.35, y: -1.45, z: 1.75, r: -0.3, c: 0.3, w: 1, s: 1.05 }, Math.max(gulp, hold(t, 0.4, 0.6, 1.8, 2.0) * 0.85));
  POSE.go(p, { lid: 0, low: 0, eye: 1.22, hood: 0.5, tash: 0.9, gaze: 0, lookY: -0.7 }, back); POSE.go(p, { lid: 0.72, low: 0.6, tash: -0.6, gaze: 0, lookY: -0.4 }, gulp);
  for (let i = 0; i < 3; i++) { const u = t - HICS[i], up = hump(u, 0, 0.30), glow = hold(u, 0, 0.12, 0.18, 0.42); hic += up; pop += hump(u, 0.02, 0.42); if (i === 0) p.amber = glow; else if (i === 1) p.red = glow; else p.green = glow; p.squash += 0.5 * (u > 0.3 ? ring(u - 0.3, 24, 8) : 0); p.dust += 0.4 * hump(u, 0.26, 0.4); p.bendX += 0.10 * (i - 1) * up; }
  p.y += 0.75 * hic; p.fold -= 0.14 * hic; p.hatUp = 0.95 * pop; POSE.go(p, { lid: 0, low: 0, eye: 1.18, hood: 0.4, tash: 0.6, gaze: 0, lookX: 0, lookY: 0.2 }, clamp(hic * 1.3)); p.hatRoll = 0.34 * s * ramp(t, HICS[2] + 0.1, HICS[2] + 0.4) * (1 - ramp(t, len - 0.2, len)); // The hat is crooked now.
  POSE.go(p, { lid: 0.55, low: 0.35, tash: -0.3, gaze: 0.5 }, end); hand(p, s, { x: -0.10, y: 1.75, z: 0.75, r: -1.1, w: 0.9, c: 0.3 }, hold(t, len - 0.55, len - 0.3, len - 0.08, len + 0.2)); p.shake += 0 * w;
}

/** It jumps up and down like on a spring, all its signs get mixed up, and then it turns away, deeply offended. No lamp is on. It hurts nobody. */
function angry(p: Pose, c: Cue): void {
  const { t, len } = c, k = clamp(t / len), s = c.side, go = hold(k, 0, 0.07, 0.58, 0.64), hm = hold(k, 0.62, 0.72, 0.94, 1), a = t * 14.5, up = Math.abs(Math.sin(a * 0.5)), w = a * 0.9; p.face = 0.9 - 0.5 * hm;
  p.y = 0.9 * up * go; p.fold = 0.16 + (0.55 * (1 - up) - 0.10) * go; p.squash = 0.6 * Math.max(0, 0.35 - up) * go; p.dust = (up < 0.25 ? 0.8 : 0) * go; p.hatUp = 0.45 * Math.max(0, Math.sin(a - 0.9)) * go; p.shake = 0.6 * go; p.tiltX = 0.12 * Math.sin(w) * go; p.hatTip = 0.3 * Math.sin(a * 0.5 - 1) * go;
  hand(p, -1, { x: 1.25 + 0.75 * Math.cos(w), y: 0.55 + 1.25 * Math.sin(w), z: 0.8, r: 0.6 + 0.6 * Math.cos(w), c: 0.9, w: 0.3, s: 1.25 }, go); hand(p, 1, { x: 1.25 + 0.75 * Math.cos(w + 2), y: 0.55 + 1.25 * Math.sin(w + 2), z: 0.8, r: 0.6 + 0.6 * Math.cos(w + 2), c: 0.9, w: 0.3, s: 1.25 }, go); POSE.go(p, { lid: 0.42, low: 0.42, hood: -0.35, tash: -0.55, eye: 1.08 }, go); p.tash += 0.35 * Math.sin(a) * go;
  for (const h of [-1, 1]) hand(p, h, { x: 0.35, y: -1.75, z: 0.45, r: 1.9, c: 0.9, w: 1, s: 1.05 }, hm); p.yaw += -0.55 * hm; p.tiltZ = -0.14 * hm; p.tall += 0.05 * hm; POSE.go(p, { lid: 0.88, low: 0.25, tash: -0.35, hood: 0.1, gaze: 0, lookX: -0.4 * s, lookY: 0.5 }, hm); p.puff += 0.8 * hump(k, 0.70, 0.86); // Hmph!
}

/** The farewell, in seconds. All its life it wanted that one car stops. Children want to cross. It lifts its hand, and the car stops. */
export const CROSS = { kids: 0.7, see: 1.3, yellow: 1.9, car: 2.4, stop: 3.45, green: 4.35, there: 6.4, proud: 6.6, end: 8.4 } as const;
function out(p: Pose, c: Cue): void {
  const { t } = c, C = CROSS, sad = 1 - ramp(t, C.see - 0.1, C.see + 0.2), see = hold(t, C.see - 0.05, C.see + 0.15, C.yellow - 0.15, C.yellow), y = hold(t, C.yellow, C.yellow + 0.2, C.car + 0.15, C.car + 0.3), r = hold(t, C.car + 0.15, C.car + 0.35, C.there, C.there + 0.3), stare = hold(t, C.stop + 0.1, C.stop + 0.2, C.green - 0.2, C.green), g = hold(t, C.green, C.green + 0.25, C.there - 0.2, C.there + 0.1), yes = ramp(t, C.proud, C.proud + 0.3), w = Math.sin(t * 52), sw = Math.sin(t * 5.6);
  p.kids = clamp((t - C.kids) / 0.9); p.walk = clamp((t - C.green - 0.25) / (C.there - C.green - 0.25)); p.car = ramp(t, C.car, C.stop) * 0.35 + 0.65 * snap(t, C.car, C.stop); p.dip = 0.9 * hump(t, C.stop - 0.35, C.stop + 0.1) + 0.5 * ring(t - C.stop, 13, 5); p.zebra = ramp(t, C.kids, C.kids + 0.6); p.honk = hump(t, C.proud + 0.35, C.proud + 0.6) + hump(t, C.proud + 0.65, C.proud + 0.9);
  // Nobody needs it.
  p.face = 0.3; p.fold = 0.16 + 0.36 * sad; p.tiltZ = 0.22 * sad; p.hatTip = 0.30 * sad; p.hatRoll = 0.20 * sad; POSE.go(p, { lid: 0.62, low: 0.05, tash: -0.8, hood: 0.1, gaze: 0, lookX: 0.2, lookY: -0.8 }, sad);
  // Somebody small stands there.
  POSE.go(p, { lid: 0, low: 0, eye: 1.18, hood: 0.45, tash: 0.3, gaze: 0, lookX: -1.0, lookY: -0.75 }, see); p.bendX -= 0.10 * see; p.hatUp += 0.4 * hump(t, C.see, C.see + 0.35);
  p.amber = y * 0.95; for (const h of [-1, 1]) hand(p, h, { x: 1.1, y: 2.15 + 0.08 * w, z: 0.55, r: 0.12, w: 0, c: -0.1, s: 1.28 }, y); POSE.go(p, { lid: 0, low: 0, eye: 1.14, hood: 0.4, tash: 0.4, gaze: 0, lookX: 0.8, lookY: 0 }, y); p.tall += 0.04 * y;
  p.red = 1.05 * r * (1 - g); hand(p, 1, { x: 2.15, y: 0.55, z: 1.55, r: 0.02, w: 0, c: -0.06, s: 1.9 }, r); hand(p, -1, { x: 0.75, y: -1.75, z: 0.45, r: 2.3, c: 0.6, w: 1 }, r); p.bendZ += 0.24 * r * (1 - g); p.bendX += 0.16 * r * (1 - g); POSE.go(p, { lid: 0.40, low: 0.3, hood: -0.2, tash: -0.3, gaze: 0, lookX: 0.9, lookY: -0.3 }, r * (1 - stare) * (1 - g));
  // It stopped. It really stopped!
  POSE.go(p, { lid: 0, low: 0.12, eye: 1.32, hood: 0.6, tash: 0.35 + 0.18 * Math.sin(t * 26), gaze: 0, lookX: 0.85, lookY: -0.55 }, stare); p.shake += 0.7 * stare; p.hatUp += 0.85 * hump(t, C.stop + 0.1, C.stop + 0.55); p.tall += 0.05 * stare;
  p.green = g * 1.05; hand(p, -1, { x: 0.55 - 1.35 * sw, y: -0.45 - 0.25 * Math.cos(t * 5.6), z: 1.55, r: -0.9 + 0.5 * sw, w: 0.2, c: 0.2, s: 1.3 }, g); p.fold += 0.22 * g; p.tiltX += 0.05 * sw * g; POSE.go(p, { lid: 0.28, low: 0.55, hood: 0.25, tash: 0.95, gaze: 0, lookX: -1.0 + 1.9 * p.walk, lookY: -0.75 }, g);
  proud(p, c, yes); p.hatUp += 0.75 * hump(t, C.proud, C.proud + 0.7) * 1; dance(p, c, ramp(t, C.proud + 0.7, C.proud + 1.0));
}
function proud(p: Pose, c: Cue, k: number): void { POSE.go(p, { lid: 0.46, low: 0.66, tash: 1.05, hood: 0.3, eye: 1.06, gaze: 0.3, lookY: -0.2 }, k); p.tall += 0.05 * k; p.puff += 0.35 * k; hand(p, 1, { x: 0.05, y: 1.75, z: 0.75, r: -1.1, w: 0.9, c: 0.15 }, k); hand(p, -1, { x: 0.35, y: -1.75, z: 0.45, r: 1.9, c: 0.9, w: 1 }, k); p.tash += 0.08 * Math.sin(c.clock * 7) * k; }
/** On a spring, from one side to the other. The hat comes late. */
function dance(p: Pose, c: Cue, k: number): void { const a = c.clock * 5.6, s = Math.sin(a), b = Math.abs(Math.cos(a)); p.bendX += 0.20 * s * k; p.tiltX -= 0.10 * s * k; p.fold += 0.24 * (1 - b) * k; p.y += 0.22 * b * k; p.hatTip += 0.35 * Math.sin(a - 0.9) * k; hand(p, 1, { x: 1.3, y: -0.2 + 0.5 * s, z: 0.8, r: 1.0, c: 0.6 }, k); hand(p, -1, { x: 1.3, y: -0.2 - 0.5 * s, z: 0.8, r: 1.0, c: 0.6 }, k); }

/** The new life at the crossing. */
function friend(p: Pose, c: Cue): void {
  const { t } = c, u = t % SHOW, n = Math.floor(t / SHOW) % 3; p.face = 0.3; p.kids = 1; p.walk = 1; p.car = 1; p.zebra = 1; POSE.go(p, { lid: 0.2, low: 0.5, tash: 0.7, hood: 0.2 }, 1); p.dip = 0.10 * Math.abs(Math.sin(c.clock * 9));
  if (n === 0) proud(p, c, hold(u, 0.1, 0.4, 2, 2.35)); // At your service!
  else if (n === 1) { const k = hold(u, 0.1, 0.4, 2, 2.35), sw = Math.sin(u * 7); hand(p, -1, { x: 0.9, y: 1.0, z: 0.9, r: 0.1 + 0.45 * sw, w: 0, c: 0, s: 1.25 }, k); p.tiltX -= 0.10 * k; POSE.go(p, { lookX: 0.8, lookY: -0.6, gaze: 0, low: 0.7 }, k); p.honk = hump(u, 0.8, 1.05) + hump(u, 1.15, 1.4); } // It waves at the car, and the car honks.
  else dance(p, c, hold(u, 0.1, 0.4, 2, 2.35));
}

/** What a wrong thing does to it. No sign, no lamp: 1 wheel, 2 ornament, 3 fire, 4 land, 5 star, 6 water. */
function react(p: Pose, act: string, c: Cue): void {
  if (c.wrong < 0.01) return; const k = 1 - c.wrong, t = c.clock, s = c.side, much = act === "idle" ? 1 : 0.25;
  if (c.react === 1) { // A wheel! It also has one. It looks at its own, and shows proudly how it hops on it.
    const see = hold(k, 0.03, 0.12, 0.28, 0.36) * much, hop = hold(k, 0.36, 0.42, 0.90, 1) * much, a = Math.abs(Math.sin(k * 16)); POSE.go(p, { lid: 0, eye: 1.12, gaze: 0, lookY: -1.1, hood: 0.4 }, see); p.tiltZ += 0.26 * see; p.y += 0.85 * a * hop; p.fold += (0.45 * (1 - a) - 0.1) * hop; p.squash += 0.6 * Math.max(0, 0.4 - a) * hop; p.dust += (a < 0.2 ? 0.5 : 0) * hop; p.hatUp += 0.3 * a * hop; POSE.go(p, { lid: 0.3, low: 0.55, tash: 0.9 }, hop);
  } else if (c.react === 2) { // Who is that handsome officer? It twirls its moustache.
    const on = hold(k, 0.05, 0.18, 0.84, 1) * much, w = Math.sin(k * 40); p.tiltZ += 0.16 * on; p.yaw += 0.22 * Math.sin(k * 14) * on; hand(p, s, { x: 0.15, y: -0.65 + 0.12 * w, z: 1.8, r: -0.6 + 0.35 * w, w: 1, c: 0.85 }, on); POSE.go(p, { lid: 0.45, low: 0.5, hood: 0.35, tash: 1.05 }, on); p.tash += 0.20 * w * on; p.hoodRoll += 0.18 * s * on;
  } else if (c.react === 3) { // Hot! The wax of its moustache melts. It blows, and fans itself with its hat.
    const hot = hold(k, 0, 0.06, 0.26, 0.34) * much, fan = hold(k, 0.30, 0.42, 0.88, 1) * much, w = Math.sin(k * 52); p.y += 0.7 * hump(k, 0, 0.16) * much; p.shake += 0.8 * hot; POSE.go(p, { lid: 0, eye: 1.2, hood: 0.45, tash: -1.2 }, hot); hand(p, s, { x: 0.55, y: 1.70 + 0.15 * w, z: 0.7, r: -0.9 + 0.3 * w, w: 0.9, c: 0.6 }, fan); p.hatRoll += (0.45 * s + 0.35 * w * s) * fan; p.hatUp += 0.55 * fan; p.puff += (0.6 + 0.4 * w) * fan; POSE.go(p, { lid: 0.55, low: 0.4, tash: -0.6 }, fan);
  } else if (c.react === 4) { // A piece of land on the hat. The leg folds together like a spring. Then it shoots up again.
    const down = hold(k, 0, 0.05, 0.50, 0.58) * much, up = hump(k, 0.54, 0.80) * much; p.fold += 0.95 * down; p.tall -= 0.10 * down; p.squash += 0.5 * down; p.hatTip += 1.1 * down; p.hatUp -= 0.25 * down; POSE.go(p, { lid: 0.7, low: 0.7, tash: -0.9, hood: -0.3 }, down); p.y += 1.7 * up; p.fold -= 0.25 * up; p.hatUp += 0.9 * up; p.dust += 0.8 * hold(k, 0, 0.03, 0.08, 0.14) + 0.8 * hump(k, 0.78, 0.86); POSE.go(p, { lid: 0, eye: 1.2, hood: 0.5, tash: 1 }, up); for (const h of [-1, 1]) hand(p, h, { x: 1.7, y: -0.4, z: 0.4, r: 1.7 }, up);
  } else if (c.react === 5) { // A star on enamel: pling. It shivers from the hat to the tyre. Not on the nose, please.
    const g = Math.exp(-k * 3) * hold(k, 0, 0.02, 0.8, 1) * much, w = Math.sin(t * 44), on = hold(k, 0.40, 0.52, 0.86, 1) * much; p.curlX += 0.14 * w * g; p.shake += 2.4 * g; p.hatTip += 0.5 * w * g; p.tash += 0.6 * w * g; POSE.go(p, { gaze: 0, lookX: 0.7 * Math.cos(t * 13), lookY: 0.7 * Math.sin(t * 13), lid: 0.05 }, clamp(g * 2)); hand(p, s, { x: -0.55, y: 0.35 + 0.1 * Math.sin(t * 14), z: 1.7, r: -0.6, w: 1, c: 0.3 }, on); POSE.go(p, { lid: 0.62, low: 0.4, tash: -0.5 }, on);
  } else if (c.react === 6) { // Water in the eye. It has no wiper. But it has a glove.
    const on = hold(k, 0.04, 0.14, 0.84, 1) * much, w = Math.sin(k * 26); hand(p, s, { x: -1.0 + 0.75 * w, y: 0.25 - 0.10 * Math.abs(w), z: 1.85, r: -0.2 + 0.75 * w, w: 1, c: 0.05, s: 0.9 }, on); POSE.go(p, { lid: 0.30, low: 0.3, gaze: 0, lookX: 0.7 * w * -s, tash: -0.75, hood: 0.15 }, on); p.hatTip += 0.25 * w * on; p.shake += 0.3 * on;
  }
}

const INTO: Record<string, number> = { hurt: 0.08, angry: 0.12, out: 0.4, friend: 0.4,  idle: 0.3, yellow: 0.06, red: 0.05, green: 0.06, mirror: 0.06, dazed: 0.08, intro: 0.01 };
export const intoTime = (act: string): number => INTO[act] ?? 0.2;
export function poseAct(p: Pose, act: string, c: Cue): void {
  POSE.reset(p); rest(p, c);
  switch (act) {
    case "intro": intro(p, c); break; case "yellow": case "sign": yellow(p, c); break; case "red": case "attack": red(p, c); break; case "green": green(p, c); break; case "mirror": mirror(p, c); break; case "dazed": case "open": dazed(p, c); break; case "hurt": hurt(p, c); break; case "angry": angry(p, c); break; case "out": out(p, c); break; case "friend": friend(p, c); break;
    default: if (c.free > 0.99) idle(p, c); else if (c.free > 0.01) { POSE.copy(SHOWN, p); idle(SHOWN, c); POSE.blend(p, p, SHOWN, c.free); }
  }
  react(p, act, c);
}
