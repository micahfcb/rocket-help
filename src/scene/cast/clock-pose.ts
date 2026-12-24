/**
 * How the alarm clock acts. Pure numbers: an act and its clock go in, one pose comes out. No drawing here.
 *
 * Who he is: an old gentleman, vain and polite, and always a little late. He stomps to be on time. Then his foot sticks, he spins around
 * on his spring, and everybody can see his gears. That embarrasses him most of all.
 *
 * Every field may be missing.
 */
import { channels, clamp, hold, hump, over, ramp, ring, snap } from "./boss-kit.ts";

const START = {
  /** Steps from his place, in metres of the model. `go` 1: he stands where he stomps. `lift`: the sole over the ground. */
  x: 0, z: 0, go: 0, lift: 0,
  /** The spring: 1 at rest. `bendX`, `bendZ`: how far the drum hangs beside the ankle. */ long: 1, bendX: 0, bendZ: 0,
  /** The drum: + yaw is to the right, + pitch is down, + roll is to the left. `spin` counts half turns. */ yaw: 0, pitch: 0, roll: 0, spin: 0, look: 0.6,
  /** The foot: its turn, + tip is toes up, `ball` bends the front up, `curl` rolls the toes in, `splay` spreads them, `wig` plays with them, `flat` squashes. */ footYaw: 0.50, tip: 0, ball: 0, curl: 0, splay: 0, wig: 0, flat: 0, big: 0,
  /** Lids: 0 wide open, 1 closed. */ lidL: 0.30, lidR: 0.36, low: 0, eyeX: 0, eyeY: 0, cross: 0, small: 0,
  /** Eyebrows: angle (+ angry, - worried) and height. Moustache: + the tips go up. */ browL: 0, browR: 0, browY: 0, handL: 0, handR: 0, mouthW: 0.55, mouthH: 0.28,
  bells: 0, hammer: 0, hat: 0, hatUp: 0, hatTip: -0.12, door: 0, gears: 0, light: 0, call: 0, wax: 0, pull: 0, shade: 0, rings: 0, shut: 0, thud: 0, glint: 0, snore: 0, shake: 0, blush: 0, dizzy: 0,
  /** Water in the bells, anger in the face, a hot sole, how much the big toe swells, steam out of the bells, notes, bubbles. */ wet: 0, anger: 0, hot: 0, swell: 0, steam: 0, notes: 0, bubbles: 0,
  /** The bee: is it there, its place beside the drum, where it looks, and 1 when it sits on the hat. */ bee: 0, beeX: 5, beeY: 3, beeZ: 1, beeTurn: 0, sit: 0,
  /** 1: the glass, the bell and the side are whole again. */ mend: 0,
};
export const POSE = channels(START);
export type Pose = typeof START;
export type Cue = { t: number; len: number; clock: number; stage: number; show: number; /** The target is left (-1) or right (1). */ side: number; react: number; wrong: number; /** 1: time for a show. */ free: number; /** The pose at the moment when the act began. */ was: Pose };

/** One tick per second, tock included: he swings like a pendulum and stops for a moment at each side. */
const beat = (c: number): number => { const s = Math.sin(c * Math.PI); return Math.sign(s) * Math.pow(Math.abs(s), 0.6); };

function rest(p: Pose, c: Cue): void {
  const b = beat(c.clock); p.roll = 0.075 * b; p.bendX = -0.16 * b; p.long = 1 + 0.03 * Math.cos(c.clock * Math.PI * 2); p.handR = 0.05 * b; p.handL = -0.05 * b; p.gears = c.clock * 1.4; p.hammer = 0.10 * b; p.wig = 0.25; p.splay = 0.55; p.browL = p.browR = -0.05;
  const blink = c.clock % 3.7; if (blink < 0.16) { const k = Math.sin((blink / 0.16) * Math.PI); p.lidL += (1 - p.lidL) * k; p.lidR += (1 - p.lidR) * k; }
}

/** Three little shows. */
export const SHOW = 2.4;
function idle(p: Pose, c: Cue): void {
  const t = c.t % SHOW;
  switch ((c.show + Math.floor(c.t / SHOW)) % 3) {
    case 0: { // He waits, and taps with his toes: tap, tap, tap.
      const k = hold(t, 0.1, 0.3, 1.9, 2.2), tap = Math.abs(Math.sin(t * 7.5)); p.ball = 0.34 * tap * k; p.big = 0.45 * tap * k; p.splay = 0.4 * k; p.eyeY = 0.25 * k; p.browR -= 0.30 * k; p.browY = 0.05 * k; p.lidL += 0.12 * k; p.lidR += 0.12 * k; p.look = 0.6 - 0.3 * k; break;
    }
    case 1: { // He squints at his own hands. What, so late? The hat jumps.
      const see = hold(t, 0.1, 0.35, 0.95, 1.05), oh = hold(t, 1.0, 1.08, 1.8, 2.2); p.cross = see; p.eyeY = -0.45 * see; p.lidL -= 0.1 * see; p.small = 0.2 * oh; p.lidL -= 0.3 * oh; p.lidR -= 0.36 * oh; p.browY = 0.16 * oh; p.browL -= 0.35 * oh; p.browR -= 0.35 * oh; p.hatUp = 0.55 * hump(t, 1.0, 1.4); p.mouthW = 0.55 + 0.25 * oh; p.mouthH = 0.28 + 0.75 * oh; p.long += 0.35 * hump(t, 1.0, 1.45); p.handL += 0.35 * oh; p.handR += 0.35 * oh; p.splay = oh; break;
    }
    default: { // He turns to the side, plays with his moustache, and finds himself very handsome.
      const k = hold(t, 0.1, 0.4, 1.9, 2.25); p.yaw = -0.32 * k; p.look = 0.6 - 0.5 * k; p.pitch = -0.12 * k; p.handL += (0.24 + 0.10 * Math.sin(t * 13)) * k; p.handR += (0.24 - 0.10 * Math.sin(t * 13)) * k; p.lidL += 0.22 * k; p.lidR += 0.10 * k; p.browR -= 0.35 * k; p.browY = 0.08 * k; p.glint = hump(t, 1.2, 1.8); p.big = 0.5 * k; p.long += 0.10 * k; p.mouthW = 0.75;
    }
  }
}

/** Tick. Tick. Tick. With every tick the spring pulls him higher, and one of the three rings on the ground goes out. The places are parts of the length. */
export const TICKS = [0.10, 0.38, 0.66] as const;
function sign(p: Pose, c: Cue): void {
  const k = clamp(c.t / c.len), s = c.len; let up = 0, jerk = 0, gone = 0;
  for (const a of TICKS) { up += over(k, a, a + 0.16 / s, 2.2); const q = (k - a) * s; if (q > 0) jerk = Math.exp(-q * 7) * Math.cos(q * 26); gone += ramp(k, a + 0.18, a + 0.27); }
  const bell = ramp(k, 0.90, 0.94), n = up / 3; p.go = 0.80 * ramp(k, 0.06, 0.80) + 0.12 * bell; p.lift = 1.25 * up + 0.10 * Math.sin(c.clock * 9) * n; p.long = 1 - 0.16 * n + 0.22 * jerk; p.look = 1; p.pitch = 0.17 * n; p.yaw = -0.13 * up; p.roll = 0.07 * jerk; p.bendX = 0; p.bendZ = -0.25 * n;
  p.footYaw = 0.50 - 0.12 * n; p.tip = 0.30 * n + 0.10 * jerk; p.ball = 0.30 * n; p.splay = 0.5 * n + 0.5 * bell; p.wig = 0.5 + n; p.lidL = 0.30 - 0.15 * n; p.lidR = 0.36 - 0.2 * n; p.browL = p.browR = 0.42 * n; p.browY = 0.03 * up * 0.5; p.eyeY = -0.25 * n; p.handL = p.handR = -0.12 * n + 0.30 * jerk; p.mouthW = 0.45 + 0.2 * jerk; p.mouthH = 0.2 + 0.5 * Math.max(0, jerk) + 0.5 * bell;
  p.hammer = 0.35 * (Math.floor(up + 0.5) % 2 ? 1 : -1) * n; p.bells = bell; if (bell > 0) p.hammer = 0.42 * Math.sin(c.clock * 60); p.hatUp = 0.16 * Math.max(0, jerk) + 0.2 * bell; p.gears = c.clock * 1.4 + up * 1.5; p.shade = ramp(k, 0.02, 0.12); p.rings = 3 - gone; p.shut = k; p.shake = 0.4 * bell;
}

/** RING. The sole meets the ground at this part of `stomp`. */
export const THUD = 0.36;
function stomp(p: Pose, c: Cue): void {
  const { t, len } = c, k = clamp(t / len), wind = ramp(k, 0, 0.16), fall = Math.pow(clamp((k - 0.17) / (THUD - 0.17)), 2), hit = (k - THUD) * len, on = hit > 0 ? 1 : 0, r = ring(hit, 20, 4.5), soft = on * Math.exp(-hit * 6);
  p.go = 0.92 + 0.08 * ramp(k, 0, 0.2); p.lift = (3.75 + 0.55 * wind) * (1 - fall) * (1 - on); p.look = 1 - 0.7 * on; p.long = (0.84 - 0.10 * wind) * (1 - on) + 0.9 * fall * (1 - on) + on * (1 - 0.62 * soft + 0.25 * r); p.pitch = 0.17 + 0.10 * fall - 0.05 * on; p.yaw = -0.39 * (1 - fall); p.footYaw = 0.38; p.tip = (0.30 + 0.12 * wind) * (1 - fall); p.ball = 0.35 * (1 - fall); p.splay = 1; p.wig = 0.2; p.flat = 0.9 * soft; p.curl = -0.25 * soft; p.bendZ = -0.25 * (1 - fall);
  p.browL = p.browR = 0.5; p.lidL = p.lidR = 0.12 + 0.55 * soft; p.low = 0.6 * soft; p.eyeY = -0.4; p.handL = p.handR = -0.15 + 0.7 * fall * (1 - on) - 0.45 * r; p.mouthW = 0.9; p.mouthH = 1.0 - 0.6 * ramp(hit, 0.2, 0.45); p.bells = 1 - ramp(k, THUD + 0.1, THUD + 0.4); p.hammer = 0.42 * Math.sin(c.clock * 60) * p.bells; p.hatUp = 0.35 * fall * (1 - on) + 0.75 * hump(hit, 0.02, 0.45); p.gears = c.clock * 1.4 + t * 5; p.shade = 1 - ramp(k, THUD, THUD + 0.15); p.rings = 0; p.shut = 1; p.thud = on * clamp(hit / 0.55); p.big = 0.3 * ramp(hit, 0.1, 0.3); p.wax = on * over(hit, 0, 0.22, 2.4); p.shake = 1.6 * soft + 0.4 * wind * (1 - on);
  // It does not come out again. Oh.
  const oh = ramp(k, 0.80, 0.95); p.browL -= 0.8 * oh; p.browR -= 0.8 * oh; p.browY = 0.10 * oh; p.lidL = p.lidR = Math.max(0.05, p.lidL - 0.1 * oh); p.eyeY -= 0.3 * oh; p.mouthW -= 0.4 * oh;
}

/** Seconds in `open`. He pulls twice, the spring twists, he spins half around, and the door swings open. From `ready` on, the gears are free. */
export const STUCK = { pull: 0.10, again: 0.50, twist: 0.92, turned: 1.35, door: 1.22, ready: 1.60, back: 0.95 } as const;
function open(p: Pose, c: Cue): void {
  const { t, len } = c, S = STUCK, tug = hump(t, S.pull, S.pull + 0.36) + 1.25 * hump(t, S.again, S.again + 0.40), end = t - (len - S.back), free = ramp(end, 0.30, 0.42), home = ramp(end, 0.42, 0.95), wind = ramp(t, S.again + 0.2, S.twist), spun = over(t, S.twist, S.turned, 2.1), bob = Math.sin(c.clock * 2.6), held = ramp(t, S.turned, S.ready), wob = ring(t - S.turned, 9, 2.2);
  p.go = 1 - home; p.wax = 1 - ramp(end, 0.36, 0.6); p.pull = clamp(tug); p.footYaw = 0.38 + 0.12 * home; p.long = 1 + 0.75 * tug + 0.10 * bob * held; p.shake = 0.5 * clamp(tug); p.curl = 0.55 * clamp(tug); p.ball = 0.34 * held; p.wig = 0.4 + held; p.splay = 0.3 + 0.7 * held; p.big = 0.3 + 0.25 * held;
  // The spin: a little to the wrong side first, then around with a swing.
  p.spin = spun * (1 - ramp(end, 0, 0.32)); p.yaw = -0.45 * wind * (1 - clamp(spun)) + 0.20 * wob; p.look = 0.15 * (1 - held); p.roll = 0.10 * Math.sin(t * 24) * clamp(tug) + 0.10 * wob + 0.05 * bob * held; p.bendX = 0.18 * bob * held - 0.3 * wob; p.pitch = -0.10 * tug - 0.10 * held; p.bendZ = 0.15 * held;
  // `door` in quarter turns. It swings on when he stops.
  const shut = ramp(end, 0.02, 0.2); p.door = (snap(t, S.door, S.door + 0.35) * 1.45 + 0.35 * ring(t - S.door - 0.25, 11, 2.6) * (t > S.door + 0.25 ? 1 : 0) + 0.04 * Math.sin(c.clock * 5) * held) * (1 - shut); p.gears = c.clock * 1.4 + Math.max(0, t - S.door) * 4.2; p.light = ramp(t, S.door + 0.05, S.ready) * (1 - shut); p.call = held * (1 - shut);
  p.lidL = p.lidR = 0.1 + 0.8 * clamp(tug); p.low = clamp(tug); p.browL = p.browR = -0.45 + 0.8 * clamp(tug); p.browY = 0.1; p.handL = p.handR = -0.25; p.mouthW = 0.8; p.mouthH = 0.3 + 0.2 * clamp(tug); p.hatUp = 0.4 * hump(t, S.twist, S.turned) + 0.12 * Math.abs(wob); p.hammer = 0.25 * wob; p.bells = 0.35 * hump(t, S.twist, S.turned + 0.4); p.hatTip = -0.12 + 0.12 * wob;
  // Plop: out, and home with one hop.
  p.lift = 1.1 * hump(end, 0.36, 0.95); p.long += 0.6 * hump(end, 0.2, 0.44); p.flat = 0.5 * hump(end, 0.88, 1.1); p.blush = held;
}

/** The hit throws him home. Something breaks at `BREAK`, then he sees stars. */
export const BREAK = 0.62;
function hurt(p: Pose, c: Cue): void {
  const { t, len } = c, zap = 1 - ramp(t, 0.12, 0.3), turn = 1 - over(t, 0.16, 0.58, 1.2), fly = ramp(t, 0.18, 0.60), land = t - 0.60, r = ring(land, 13, 2.6), late = ramp(t, len - 0.4, len - 0.05), daze = ramp(t, 0.62, 0.8) * (1 - late), w = Math.sin(t * 6.5);
  const w0 = c.was; p.go = w0.go * (1 - fly); p.lift = 1.5 * hump(t, 0.16, 0.62); p.spin = w0.spin * turn; p.door = w0.door * (1 - ramp(t, 0.1, 0.4)); p.light = 1.6 * zap; p.gears = c.clock * 1.4 + t * 9 * zap; p.wax = w0.wax * (1 - ramp(t, 0.12, 0.3)); p.shake = 1.5 * zap; p.footYaw = 0.38 + 0.12 * fly;
  p.long = 1 - 0.35 * Math.max(0, r) + 0.20 * r; p.roll = 0.16 * r + 0.17 * w * daze; p.bendX = -0.50 * w * daze; p.pitch = 0.05 * daze; p.look = 0.15; p.flat = 0.6 * Math.max(0, 1 - Math.abs(land) * 8); p.tip = 0.15 * daze * Math.abs(w); p.splay = daze; p.wig = 1.4;
  p.dizzy = daze; p.lidL = 0.02 + 0.30 * daze; p.lidR = 0; p.small = 0.5 * daze; p.browL = -0.5 * daze - 0.2; p.browR = 0.15 * daze - 0.2; p.browY = 0.12 * daze; p.handL = -0.55 * daze - 0.1; p.handR = 0.22 * daze + 0.08 * w; p.mouthW = 0.6 + 0.12 * w; p.mouthH = 0.55; p.hatUp = 0.8 * hump(t, 0.5, 1.0); p.hatTip = -0.12 + 0.35 * daze; p.hammer = 0.3 * w * daze; p.bells = 0.5 * hump(t, 0.55, 1.1);
}

/** How often he breathes when he sleeps: a snore every 2.4 seconds. `out` is 0 to 1 while the air goes out, and 0 while it comes in. */
export const SNORE = 2.6;
const breathOut = (clock: number): number => Math.max(0, ((clock * SNORE) / Math.PI) % 2 - 1);

/** Down on his foot, eyes shut. With every snore the hat jumps, and the bee on it. */
function slumber(p: Pose, c: Cue, down: number, snore: number): void {
  const b = Math.sin(c.clock * SNORE), in_ = Math.max(0, b), o = breathOut(c.clock), out = Math.sin(o * Math.PI);
  POSE.go(p, { long: 0.34, roll: 0.30, pitch: 0.16, bendX: -0.42, bendZ: 0.30, look: 0, lidL: 1, lidR: 1, low: 0.35, browL: -0.12, browR: -0.12, browY: -0.03, yaw: 0.10, hammer: -0.4, footYaw: 0.55, hatTip: 0.16, eyeX: 0, eyeY: 0, cross: 0, small: 0, wig: 0.1, dizzy: 0 }, down);
  const s = down * snore; p.long += (0.07 * in_ - 0.03 * out) * down; p.roll += 0.03 * b * down; p.browY += 0.05 * in_ * s; p.mouthW += (0.42 + 0.25 * out - p.mouthW) * down; p.mouthH += (0.18 + 0.55 * out - p.mouthH) * down;
  p.handL += (-0.18 + 0.55 * out - 0.08 * in_ - p.handL) * down; p.handR += (-0.18 + 0.55 * out - 0.08 * in_ - p.handR) * down; const f = 0.05 * Math.sin(c.clock * 38) * out * s; p.handL += f; p.handR -= f;
  p.hat = Math.max(p.hat, 0.30 * in_ * s); p.hatUp += 0.85 * hump(o, 0.04, 0.52) * s; p.hatTip += 0.16 * hump(o, 0.04, 0.52) * s; p.snore = snore; p.splay = 0.5 * in_ * s; p.big = 0.35 * in_ * s; p.gears = c.clock * 0.3; p.blush = 0.6 * down;
}
function sleep(p: Pose, c: Cue): void { p.bee = 1; p.sit = 1; p.hat = hump(c.t, 0, 0.35); slumber(p, c, ramp(c.t, 0.05, 1.1), ramp(c.t, 0.9, 1.6)); }

/** Water in the bells: only "blub". He has one foot, so he hops on it with his head to the side until the water is out. First left, then right. */
export const HOPS = [0.16, 0.27, 0.38, 0.54, 0.65] as const;
function gurgle(p: Pose, c: Cue): void {
  const k = clamp(c.t / c.len), left = hold(k, 0.08, 0.16, 0.44, 0.52), right = hold(k, 0.46, 0.54, 0.72, 0.80), oh = hold(k, 0, 0.03, 0.08, 0.14); let up = 0, land = 0;
  for (const a of HOPS) { up += hump(k, a, a + 0.085); const q = k - a - 0.085; if (q > 0) land = Math.exp(-q * 45); }
  p.wet = 1 - ramp(k, 0.60, 0.78); p.bubbles = hold(k, 0.02, 0.10, 0.55, 0.70); p.lift = 0.75 * up; p.roll += 0.52 * left - 0.52 * right; p.bendX += -0.25 * left + 0.25 * right; p.long += 0.22 * up - 0.24 * land; p.flat = 0.6 * land; p.splay = 0.9 * up; p.tip = 0.15 * up; p.look = 0.25; p.x = 0.25 * left - 0.25 * right;
  p.lidL = 0.10 + 0.75 * left; p.lidR = 0.10 + 0.75 * right; p.low = 0.4 * (left + right); p.browL = -0.4 + 0.5 * left; p.browR = -0.4 + 0.5 * right; p.browY = 0.14 * oh; p.mouthW = 0.45 + 0.3 * right; p.mouthH = 0.35 + 0.4 * land; p.handL += 0.4 * land - 0.2; p.handR += 0.4 * land - 0.2; p.hatUp = 0.25 * land; p.hammer = 0.3 * Math.sin(c.clock * 8) * p.wet;
  // Like a dog. Then he looks at his hands: far too late again.
  const dog = hold(k, 0.77, 0.80, 0.87, 0.91), late = ramp(k, 0.90, 0.95); p.yaw = 0.22 * dog * Math.sin(c.clock * 34); p.shake = 0.8 * dog; p.lidL += 0.7 * dog; p.lidR += 0.7 * dog; p.cross = late; p.eyeY = -0.45 * late; p.browL -= 0.2 * late; p.browR -= 0.2 * late; p.browY += 0.1 * late;
}

/** He is a gentleman, but now he stamps like a child: three times. Steam comes out of the bells. */
export const STAMPS = [0.22, 0.40, 0.58] as const;
function angry(p: Pose, c: Cue): void {
  const k = clamp(c.t / c.len), on = hold(k, 0, 0.12, 0.82, 1), full = ramp(k, 0.05, 0.22); let up = 0, land = 0; for (const a of STAMPS) { up += hump(k, a - 0.11, a); const q = (k - a) * c.len; if (q > 0) land = Math.exp(-q * 9); }
  p.anger = on; p.steam = hold(k, 0.15, 0.24, 0.72, 0.86); p.lift = 0.65 * up; p.tip = 0.35 * up; p.ball = 0.3 * up; p.splay = on; p.flat = 0.8 * land; p.long += 0.12 * on - 0.32 * land + 0.10 * up; p.look = 1; p.pitch = 0.16 * on; p.shake = 0.5 * on + 0.9 * land; p.roll = 0.10 * on * Math.sin(c.clock * 13);
  p.browL = p.browR = 0.55 * full * on; p.browY = -0.03 * on; p.lidL = 0.30 - 0.05 * on; p.lidR = 0.36 - 0.1 * on; p.low = 0.45 * on; p.handL = p.handR = (0.30 + 0.12 * Math.sin(c.clock * 31)) * on; p.mouthW = 0.55 + 0.45 * on; p.mouthH = 0.28 + (0.35 + 0.35 * land) * on; p.bells = on; p.hammer = 0.42 * Math.sin(c.clock * 60) * on; p.hatUp = 0.45 * Math.max(0, up * 0.4 + land * 0.8); p.gears = c.clock * 1.4 + c.t * 4;
  const huff = ramp(k, 0.84, 0.94); p.long -= 0.12 * huff * (1 - ramp(k, 0.94, 1)); p.lidL += 0.3 * huff; p.lidR += 0.3 * huff;
}

/** The farewell, in seconds. He wants to stomp once more. A tired bee needs a place to sleep, and finds a soft red one: the snooze button. */
export const FAREWELL = { try: 0.35, limp: 1.30, bee: 1.10, land: 3.05, click: 3.10, sink: 3.75, down: 5.10, snore: 5.0 } as const;
function out(p: Pose, c: Cue): void {
  const { t } = c, F = FAREWELL, up = hold(t, F.try, F.try + 0.45, F.limp - 0.15, F.limp), drop = ring(t - F.limp, 15, 4), see = hold(t, F.bee + 0.35, F.bee + 0.6, F.land - 0.1, F.land + 0.05), awake = 1 - ramp(t, F.click, F.click + 0.15);
  p.dizzy = 0.55 * (1 - ramp(t, 0.1, 0.5)); p.lift = 0.85 * up * (0.8 + 0.2 * Math.sin(t * 27)); p.tip = 0.25 * up; p.shake = 0.5 * up; p.splay = 0.8 * up; p.long += -0.14 * up - 0.22 * Math.max(0, drop); p.browL = p.browR = 0.45 * up - 0.45 * ramp(t, F.limp, F.limp + 0.2) * awake; p.browY = 0.06 * see; p.lidL = 0.25 + 0.12 * up; p.lidR = 0.30 + 0.12 * up; p.look = 0.3 * (1 - see); p.mouthW = 0.6; p.mouthH = 0.3 + 0.2 * up; p.handL = -0.35 * awake; p.handR = -0.1 * awake; p.hammer = 0.2 * up * Math.sin(t * 20);
  // It comes from the right, flies around his nose, and lands.
  const fly = ramp(t, F.bee, F.land), a = 5.6 * fly - 0.5, near = hump(fly, 0.02, 1); p.bee = ramp(t, F.bee - 0.05, F.bee + 0.02); p.sit = ramp(t, F.land - 0.35, F.land); p.beeX = 6.5 * (1 - ramp(fly, 0, 0.42)) + 1.9 * Math.cos(a) * near; p.beeY = 1.0 + 2.2 * fly - 0.9 * near + 0.22 * Math.sin(t * 9) + 0.5 * Math.sin(a) * near; p.beeZ = 2.5 * near + 0.3; p.beeTurn = (-1.5 * (1 - fly) + 1.1 * Math.sin(a * 1.2) * near) * (1 - p.sit);
  p.eyeX = clamp(p.beeX * 0.20, -0.45, 0.45) * see; p.eyeY = clamp((p.beeY - 0.4) * 0.28, -0.3, 0.42) * see; p.cross = 0.7 * see * hump(fly, 0.35, 0.65); p.yaw = 0.05 * p.beeX * see * (1 - 0.5 * fly);
  // Click.
  const q = t - F.click, click = hump(t, F.click - 0.04, F.click + 0.42), wide = hold(t, F.click, F.click + 0.05, F.sink - 0.2, F.sink + 0.1); p.hat = Math.max(1.1 * click, 0.3 * ramp(t, F.click, F.sink)); p.long += 0.16 * ring(q, 22, 5); p.lidL += (-0.02 - p.lidL) * wide; p.lidR += (-0.02 - p.lidR) * wide; p.small = 0.8 * wide; p.browY += 0.18 * wide; p.browL -= 0.25 * wide; p.browR -= 0.25 * wide; p.handL += 0.45 * wide; p.handR += 0.25 * wide; p.mouthW -= 0.3 * wide; p.mouthH += 0.5 * wide; p.gears = c.clock * 1.4 * awake; p.eyeY += 0.35 * wide; p.roll *= awake; p.bendX *= awake;
  // One eye goes, then the other one. A yawn, and down.
  const yawn = hump(t, F.sink - 0.15, F.sink + 0.85); p.lidL += (1 - p.lidL) * ramp(t, F.sink - 0.1, F.sink + 0.25); p.lidR += (1 - p.lidR) * ramp(t, F.sink + 0.3, F.sink + 0.7); p.mouthH += 1.1 * yawn; p.mouthW += 0.25 * yawn; p.pitch -= 0.14 * yawn; p.handL += 0.35 * yawn; p.handR += 0.35 * yawn; p.long += 0.12 * yawn; slumber(p, c, ramp(t, F.sink + 0.5, F.down), ramp(t, F.snore, F.snore + 0.6));
}

/** He wakes, everything is whole again, and he is on time for the first time in his life. Then three shows, again and again. */
export const WAKE = 1.5;
function friend(p: Pose, c: Cue): void {
  const up = ramp(c.t, 0.25, 0.75), s = 1 - up; if (c.t < 0.8) slumber(p, c, s, s); const stretch = hump(c.t, 0.45, WAKE - 0.1); p.bee = 1; p.sit = 1; p.mend = ramp(c.t, 0.45, 0.85); p.long += 0.42 * stretch; p.hatUp += 0.5 * hump(c.t, 0.4, 0.95); p.splay = stretch; p.mouthH += 0.7 * stretch; p.lidL += 0.4 * stretch; p.lidR += 0.4 * stretch; p.pitch -= 0.15 * stretch;
  const w = ramp(c.t, 0.8, 1.2), t = Math.max(0, c.t - WAKE), n = Math.floor(t / SHOW) % 3, u = t % SHOW; p.browL -= 0.22 * w; p.browR -= 0.22 * w; p.browY += 0.05 * w; p.handL += 0.32 * w; p.handR += 0.32 * w; p.blush = 0.7; p.mouthW += (0.8 - p.mouthW) * w; p.mouthH += 0.12 * w; p.wig = 0.25 + 0.5 * w; p.lidL -= 0.12 * w; p.lidR -= 0.12 * w; if (c.t < WAKE) return;
  if (n === 0) { // He lifts his hat, with the bee on it, and bows.
    const k = hold(u, 0.15, 0.45, 1.5, 1.8), bow = hold(u, 0.5, 0.75, 1.3, 1.6); p.hatUp += 1.15 * k; p.hatTip += 0.22 * k; p.pitch = 0.40 * bow; p.bendZ = 0.45 * bow; p.lidL += 0.65 * bow; p.lidR += 0.55 * bow; p.big = 0.5 * k; p.long -= 0.12 * bow; p.look = 0.6;
  } else if (n === 1) { // A little dance on one foot, and he plays his own bells.
    const k = hold(u, 0.05, 0.25, 2.05, 2.35), beat2 = u * 5.24, up2 = Math.abs(Math.sin(beat2)); p.lift = 0.5 * up2 * k; p.flat = 0.45 * Math.pow(1 - up2, 4) * k; p.roll = 0.26 * Math.sin(beat2) * k; p.bendX = -0.30 * Math.sin(beat2) * k; p.long += (0.16 * up2 - 0.10) * k; p.footYaw += 0.35 * Math.cos(beat2) * k; p.notes = k; p.hammer = 0.42 * Math.sin(beat2 * 2) * k; p.bells = 0.4 * Math.pow(Math.abs(Math.sin(beat2 * 2)), 6) * k; p.lidL += 0.5 * k; p.lidR += 0.4 * k; p.hatUp += 0.22 * up2 * k; p.splay = up2 * k; p.look = 0.3;
  } else { // What do the hands say? On time! A wink through the monocle.
    const see = hold(u, 0.05, 0.25, 0.65, 0.75), yes = hold(u, 0.7, 0.8, 1.9, 2.25); p.cross = see; p.eyeY = -0.45 * see; p.long += 0.30 * hump(u, 0.7, 1.05) + 0.08 * yes; p.hatUp += 0.4 * hump(u, 0.72, 1.1); p.pitch = -0.14 * yes; p.lidL += 0.9 * hold(u, 1.1, 1.18, 1.45, 1.55); p.glint = hump(u, 1.05, 1.7); p.handL += 0.2 * yes; p.handR += 0.2 * yes; p.mouthW = 0.8 + 0.2 * yes; p.mouthH += 0.3 * yes; p.look = 0.6 + 0.4 * yes; p.big = 0.6 * yes;
  }
}

/** What the player's carried things do, on top of any act. `wrong` falls from 1 to 0 in the rules. */
function react(p: Pose, act: string, c: Cue): void {
  if (c.wrong < 0.01) return; const k = 1 - c.wrong, busy = act === "idle" ? 1 : 0.35, full = hold(k, 0, 0.10, 0.85, 1) * busy, t = c.clock;
  if (c.react === 1) { // A wheel rolls over his toes. That tickles, and a gentleman must not giggle.
    const g = Math.sin(t * 25); p.ball += (0.30 + 0.12 * g) * full; p.splay += (0.8 + 0.4 * g) * full; p.wig = 1.6; p.curl += 0.25 * Math.sin(t * 19) * full; p.roll += 0.09 * g * full; p.long += 0.05 * g * full; p.look *= 1 - full; POSE.go(p, { lidL: 0.78, lidR: 0.70, low: 0.7, browL: -0.45, browR: -0.45, browY: 0.12, mouthW: 0.95, mouthH: 0.55 + 0.3 * g, handL: 0.35 + 0.1 * g, handR: 0.35 - 0.1 * g, eyeY: 0, blush: 1 }, full); p.hatUp += 0.12 * Math.abs(g) * full;
  } else if (c.react === 2) { // A mirror! He finds himself in the glass ball, and puts his moustache in order.
    const comb = hold(k, 0.18, 0.26, 0.62, 0.70) * busy; p.look *= 1 - 0.4 * full; POSE.go(p, { pitch: 0.18, bendZ: 0.35, lidL: 0.12, lidR: 0.05, browY: 0.12, browL: -0.15, browR: -0.35, mouthW: 0.4, mouthH: 0.3 }, full); p.handL += (0.25 + 0.22 * Math.sin(t * 15)) * comb; p.handR += (0.25 - 0.22 * Math.sin(t * 15)) * comb; const ah = hold(k, 0.66, 0.74, 0.88, 1) * busy; p.lidL += 0.55 * ah; p.pitch -= 0.30 * ah; p.glint = Math.max(p.glint, hump(k, 0.66, 0.98) * busy); p.mouthW += 0.45 * ah; p.blush = Math.max(p.blush, ah);
  } else if (c.react === 3) { // Warm toes, how nice. Warmer. Hot, hot, hot!
    const nice = hold(k, 0.02, 0.10, 0.26, 0.32) * busy, hot = hold(k, 0.28, 0.34, 0.82, 0.96) * busy, h = Math.abs(Math.sin(t * 13)); p.hot = Math.max(0.35 * nice, hot); p.ball += 0.25 * nice; p.lidL += 0.45 * nice; p.lidR += 0.45 * nice; p.mouthW += 0.2 * nice; p.lift += 0.7 * h * hot; p.flat = Math.max(p.flat, 0.4 * (1 - h) * hot); p.splay += 1.0 * hot; p.wig = 0.25 + 1.5 * hot; p.long += 0.12 * h * hot; p.roll += 0.13 * Math.sin(t * 6.5) * hot; POSE.go(p, { lidL: 0, lidR: 0, browL: -0.55, browR: -0.55, browY: 0.16, mouthW: 0.6, mouthH: 1.1, eyeY: -0.35, look: 0.2 }, hot); p.hatUp += 0.3 * h * hot;
  } else if (c.react === 4) { // A stone on the big toe. The plaster was there for a reason.
    const pain = Math.exp(-k * 3.2) * busy, th = 0.5 + 0.5 * Math.sin(k * 34); p.swell = (0.55 + 0.35 * th) * hold(k, 0.02, 0.10, 0.70, 0.98) * busy; p.big += 0.7 * full; p.lift += 0.9 * hump(k, 0.04, 0.24) * busy + 0.35 * hump(k, 0.26, 0.40) * busy; p.shake += 0.9 * pain; p.long += 0.35 * hump(k, 0.03, 0.22) * busy; p.hatUp += 1.1 * hump(k, 0.02, 0.30) * busy; p.look *= 1 - full; p.pitch += 0.20 * full; POSE.go(p, { lidL: 0.02, lidR: 0, small: 0.7, browL: -0.6, browR: -0.6, browY: 0.16, eyeY: -0.45, eyeX: 0.2, mouthW: 0.7, mouthH: 0.9 + 0.3 * th, handL: -0.4, handR: -0.4 }, full);
  } else if (c.react === 5) { // The star gets into the clockwork: both hands race around three times. So late already?
    const n = ramp(k, 0.04, 0.72) * Math.PI * 6 * (busy < 1 ? 0 : 1); p.handL += n; p.handR += n; p.gears += n * 2; const wild = hold(k, 0.05, 0.12, 0.66, 0.74) * busy, oh = hold(k, 0.72, 0.78, 0.90, 1) * busy; p.dizzy = Math.max(p.dizzy, 0.55 * wild); p.hammer += 0.3 * Math.sin(t * 30) * wild; p.shake += 0.35 * wild; p.mouthH += 0.6 * wild; p.lidL += 0.3 * oh; p.cross = Math.max(p.cross, oh); p.eyeY -= 0.4 * oh; p.browY += 0.16 * (wild + oh); p.browL -= 0.4 * oh; p.browR -= 0.4 * oh; p.long += 0.25 * hump(k, 0.72, 0.9) * busy; p.hatUp += 0.45 * hump(k, 0.72, 0.9) * busy;
  } else if (c.react === 6) { // Water in the face. The moustache hangs. He stays polite.
    const drip = hold(k, 0.10, 0.18, 0.60, 0.68) * busy, dog = hold(k, 0.60, 0.66, 0.82, 0.90) * busy; p.wet = Math.max(p.wet, (1 - ramp(k, 0.62, 0.85)) * busy); p.pitch -= 0.16 * hump(k, 0, 0.18) * busy; p.look *= 1 - full; POSE.go(p, { lidL: 0.80, lidR: 0.72, browL: -0.1, browR: -0.1, handL: -0.65, handR: -0.65, mouthW: 0.4, mouthH: 0.12 }, drip); p.yaw += 0.24 * dog * Math.sin(t * 34); p.shake += 0.8 * dog; p.lidL += 0.6 * dog; p.lidR += 0.6 * dog; p.handL += 0.3 * Math.sin(t * 40) * dog; p.handR -= 0.3 * Math.sin(t * 40) * dog;
  }
}

function intro(p: Pose, c: Cue): void {
  // From above, foot first. Splat, a bow of the whole spring, and the hat comes last.
  const k = clamp(c.t / c.len), fall = Math.pow(clamp(k / 0.34), 2), hit = (k - 0.34) * c.len, on = hit > 0 ? 1 : 0, r = ring(hit, 13, 2.6), soft = on * Math.exp(-hit * 6); p.lift = 11 * (1 - fall) * (1 - on); p.long = on ? 1 - 0.55 * soft + 0.30 * r : 1.5; p.flat = 0.8 * soft; p.splay = 1 - on * ramp(hit, 0.2, 0.6); p.hatUp = on ? 1.6 * hump(hit, -0.1, 0.8) : 0.8; p.roll = 0.10 * r; p.thud = on * clamp(hit / 0.6); p.shake = 1.2 * soft; p.lidL = p.lidR = 0.1 + 0.6 * soft; p.handL = p.handR = on ? 0.5 * r : 0.6; const bow = hold(k, 0.66, 0.76, 0.88, 0.97); p.pitch = 0.42 * bow; p.bendZ = 0.45 * bow; p.lidL += 0.7 * bow; p.lidR += 0.6 * bow; p.shade = 1 - fall;
}

/** Seconds that the change into an act takes. */
const INTO: Record<string, number> = { idle: 0.35, sign: 0.12, stomp: 0.06, open: 0.05, hurt: 0.04, sleep: 0.3, intro: 0.01, gurgle: 0.12, angry: 0.12, out: 0.12, friend: 0.05 };
export const intoTime = (act: string): number => INTO[act] ?? 0.25;

const SHOWN = POSE.fresh();
export function poseAct(p: Pose, act: string, c: Cue): void {
  POSE.reset(p); rest(p, c);
  switch (act) {
    case "intro": intro(p, c); break; case "sign": sign(p, c); break; case "stomp": case "attack": stomp(p, c); break; case "open": open(p, c); break;
    case "gurgle": gurgle(p, c); break; case "angry": angry(p, c); break; case "hurt": hurt(p, c); return; case "sleep": sleep(p, c); return; case "out": out(p, c); return; case "friend": friend(p, c); return;
    default: if (c.free > 0.99) idle(p, c); else if (c.free > 0.01) { POSE.copy(SHOWN, p); idle(SHOWN, c); POSE.blend(p, p, SHOWN, c.free); }
  }
  react(p, act, c);
}
