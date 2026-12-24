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
  /** The foot: its turn, + tip is toes up, `ball` bends the front up, `curl` rolls the toes in, `splay` spreads them, `wig` plays with them, `flat` squashes. */ footYaw: 0.73, tip: 0, ball: 0, curl: 0, splay: 0, wig: 0, flat: 0, big: 0,
  /** Lids: 0 wide open, 1 closed. */ lidL: 0.30, lidR: 0.36, low: 0, eyeX: 0, eyeY: 0, cross: 0, small: 0,
  /** Eyebrows: angle (+ angry, - worried) and height. Moustache: + the tips go up. */ browL: 0, browR: 0, browY: 0, handL: 0, handR: 0, mouthW: 0.55, mouthH: 0.28,
  bells: 0, hammer: 0, hat: 0, hatUp: 0, hatTip: -0.12, door: 0, gears: 0, light: 0, call: 0, wax: 0, pull: 0, shade: 0, rings: 0, shut: 0, thud: 0, glint: 0, snore: 0, shake: 0, blush: 0, dizzy: 0,
};
export const POSE = channels(START);
export type Pose = typeof START;
export type Cue = { t: number; len: number; clock: number; stage: number; show: number; /** The target is left (-1) or right (1). */ side: number };

/** One tick per second, tock included: he swings like a pendulum and stops for a moment at each side. */
const beat = (c: number): number => { const s = Math.sin(c * Math.PI); return Math.sign(s) * Math.pow(Math.abs(s), 0.6); };

function rest(p: Pose, c: Cue): void {
  const b = beat(c.clock); p.roll = 0.075 * b; p.bendX = -0.16 * b; p.long = 1 + 0.03 * Math.cos(c.clock * Math.PI * 2); p.handR = 0.05 * b; p.handL = -0.05 * b; p.gears = c.clock * 1.4; p.hammer = 0.10 * b; p.wig = 0.25; p.browL = p.browR = -0.05;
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
  p.footYaw = 0.73 - 0.35 * n; p.tip = 0.30 * n + 0.10 * jerk; p.ball = 0.30 * n; p.splay = 0.5 * n + 0.5 * bell; p.wig = 0.5 + n; p.lidL = 0.30 - 0.15 * n; p.lidR = 0.36 - 0.2 * n; p.browL = p.browR = 0.42 * n; p.browY = 0.03 * up * 0.5; p.eyeY = -0.25 * n; p.handL = p.handR = -0.12 * n + 0.30 * jerk; p.mouthW = 0.45 + 0.2 * jerk; p.mouthH = 0.2 + 0.5 * Math.max(0, jerk) + 0.5 * bell;
  p.hammer = 0.35 * (Math.floor(up + 0.5) % 2 ? 1 : -1) * n; p.bells = bell; if (bell > 0) p.hammer = 0.42 * Math.sin(c.clock * 60); p.hatUp = 0.16 * Math.max(0, jerk) + 0.2 * bell; p.gears = c.clock * 1.4 + up * 1.5; p.shade = ramp(k, 0.02, 0.12); p.rings = 3 - gone; p.shut = k; p.shake = 0.4 * bell;
}

/** RING. The sole meets the ground at this part of `stomp`. */
export const THUD = 0.36;
function stomp(p: Pose, c: Cue): void {
  const { t, len } = c, k = clamp(t / len), wind = ramp(k, 0, 0.16), fall = Math.pow(clamp((k - 0.17) / (THUD - 0.17)), 2), hit = (k - THUD) * len, on = hit > 0 ? 1 : 0, r = ring(hit, 20, 4.5), soft = on * Math.exp(-hit * 6);
  p.go = 0.92 + 0.08 * ramp(k, 0, 0.2); p.lift = (3.75 + 0.55 * wind) * (1 - fall) * (1 - on); p.look = 1 - 0.7 * on; p.long = (0.84 - 0.10 * wind) * (1 - on) + 0.9 * fall * (1 - on) + on * (1 - 0.62 * soft + 0.25 * r); p.pitch = 0.17 + 0.10 * fall - 0.05 * on; p.yaw = -0.39 * (1 - fall); p.footYaw = 0.38; p.tip = (0.30 + 0.12 * wind) * (1 - fall); p.ball = 0.35 * (1 - fall); p.splay = 1; p.wig = 0.2; p.flat = 0.9 * soft; p.curl = -0.25 * soft; p.bendZ = -0.25 * (1 - fall);
  p.browL = p.browR = 0.5; p.lidL = p.lidR = 0.12 + 0.55 * soft; p.low = 0.6 * soft; p.eyeY = -0.4; p.handL = p.handR = -0.15 + 0.7 * fall * (1 - on) - 0.45 * r; p.mouthW = 0.9; p.mouthH = 1.0 - 0.6 * ramp(hit, 0.2, 0.45); p.bells = 1 - ramp(k, THUD + 0.1, THUD + 0.4); p.hammer = 0.42 * Math.sin(c.clock * 60) * p.bells; p.hatUp = 0.35 * fall * (1 - on) + 0.75 * hump(hit, 0.02, 0.45); p.gears = c.clock * 1.4 + t * 5; p.shade = 1 - ramp(k, THUD, THUD + 0.15); p.rings = 0; p.shut = 1; p.thud = on * clamp(hit / 0.55); p.wax = on * over(hit, 0, 0.22, 2.4); p.shake = 1.6 * soft + 0.4 * wind * (1 - on);
  // It does not come out again. Oh.
  const oh = ramp(k, 0.80, 0.95); p.browL -= 0.8 * oh; p.browR -= 0.8 * oh; p.browY = 0.10 * oh; p.lidL = p.lidR = Math.max(0.05, p.lidL - 0.1 * oh); p.eyeY -= 0.3 * oh; p.mouthW -= 0.4 * oh;
}

/** Seconds in `open`. He pulls twice, the spring twists, he spins half around, and the door swings open. From `ready` on, the gears are free. */
export const STUCK = { pull: 0.10, again: 0.50, twist: 0.92, turned: 1.35, door: 1.22, ready: 1.60, back: 0.95 } as const;
function open(p: Pose, c: Cue): void {
  const { t, len } = c, S = STUCK, tug = hump(t, S.pull, S.pull + 0.36) + 1.25 * hump(t, S.again, S.again + 0.40), end = t - (len - S.back), free = ramp(end, 0.30, 0.42), home = ramp(end, 0.42, 0.95), wind = ramp(t, S.again + 0.2, S.twist), spun = over(t, S.twist, S.turned, 2.1), bob = Math.sin(c.clock * 2.6), held = ramp(t, S.turned, S.ready), wob = ring(t - S.turned, 9, 2.2);
  p.go = 1 - home; p.wax = 1 - ramp(end, 0.36, 0.6); p.pull = clamp(tug); p.footYaw = 0.38 + 0.35 * home; p.long = 1 + 0.75 * tug + 0.10 * bob * held; p.shake = 0.5 * clamp(tug); p.curl = 0.55 * clamp(tug); p.ball = 0; p.wig = 0.4 + held; p.splay = 0.3;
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
  p.go = 1 - fly; p.lift = 1.5 * hump(t, 0.16, 0.62); p.spin = turn; p.door = 1.45 * (1 - ramp(t, 0.1, 0.4)); p.light = 1.6 * zap; p.gears = c.clock * 1.4 + t * 9 * zap; p.wax = 1 - ramp(t, 0.12, 0.3); p.shake = 1.5 * zap; p.footYaw = 0.38 + 0.35 * fly;
  p.long = 1 - 0.35 * Math.max(0, r) + 0.20 * r; p.roll = 0.16 * r + 0.17 * w * daze; p.bendX = -0.50 * w * daze; p.pitch = 0.05 * daze; p.look = 0.15; p.flat = 0.6 * Math.max(0, 1 - Math.abs(land) * 8); p.tip = 0.15 * daze * Math.abs(w); p.splay = daze; p.wig = 1.4;
  p.dizzy = daze; p.lidL = 0.02 + 0.30 * daze; p.lidR = 0; p.small = 0.5 * daze; p.browL = -0.5 * daze - 0.2; p.browR = 0.15 * daze - 0.2; p.browY = 0.12 * daze; p.handL = -0.55 * daze - 0.1; p.handR = 0.22 * daze + 0.08 * w; p.mouthW = 0.6 + 0.12 * w; p.mouthH = 0.55; p.hatUp = 0.8 * hump(t, 0.5, 1.0); p.hatTip = -0.12 + 0.35 * daze; p.hammer = 0.3 * w * daze; p.bells = 0.5 * hump(t, 0.55, 1.1);
}

/** Somebody pressed his hat. He sinks onto his foot and snores. This is how he stays until he wakes as a friend. */
function sleep(p: Pose, c: Cue): void {
  const down = ramp(c.t, 0.05, 1.1), b = Math.sin(c.clock * 2.1), in_ = Math.max(0, b), out = Math.max(0, -b); POSE.go(p, { long: 0.34, roll: 0.30, pitch: 0.16, bendX: -0.42, bendZ: 0.30, look: 0, lidL: 1, lidR: 1, low: 0.35, browL: -0.12, browR: -0.12, browY: -0.03, yaw: 0.10, hammer: -0.4, footYaw: 0.80 }, down);
  p.long += 0.05 * b * down; p.roll += 0.02 * b * down; p.hat = hump(c.t, 0, 0.35) + 0.35 * down; p.hatTip = -0.12 + 0.34 * down; p.mouthW = 0.42 + 0.25 * out * down; p.mouthH = 0.18 + 0.55 * out * down; p.handL = (-0.18 + 0.55 * out - 0.08 * in_) * down; p.handR = (-0.18 + 0.55 * out - 0.08 * in_) * down; if (out > 0) { const f = 0.05 * Math.sin(c.clock * 38) * out * down; p.handL += f; p.handR -= f; } p.snore = ramp(c.t, 0.9, 1.6); p.wig = 0.1; p.splay = 0.35 * in_ * down; p.big = 0.25 * in_ * down; p.gears = c.clock * 0.3; p.blush = 0.6 * down;
}

function intro(p: Pose, c: Cue): void {
  // From above, foot first. Splat, a bow of the whole spring, and the hat comes last.
  const k = clamp(c.t / c.len), fall = Math.pow(clamp(k / 0.34), 2), hit = (k - 0.34) * c.len, on = hit > 0 ? 1 : 0, r = ring(hit, 13, 2.6), soft = on * Math.exp(-hit * 6); p.lift = 11 * (1 - fall) * (1 - on); p.long = on ? 1 - 0.55 * soft + 0.30 * r : 1.5; p.flat = 0.8 * soft; p.splay = 1 - on * ramp(hit, 0.2, 0.6); p.hatUp = on ? 1.6 * hump(hit, -0.1, 0.8) : 0.8; p.roll = 0.10 * r; p.thud = on * clamp(hit / 0.6); p.shake = 1.2 * soft; p.lidL = p.lidR = 0.1 + 0.6 * soft; p.handL = p.handR = on ? 0.5 * r : 0.6; const bow = hold(k, 0.66, 0.76, 0.88, 0.97); p.pitch = 0.42 * bow; p.bendZ = 0.45 * bow; p.lidL += 0.7 * bow; p.lidR += 0.6 * bow; p.shade = 1 - fall;
}

/** Seconds that the change into an act takes. */
const INTO: Record<string, number> = { idle: 0.35, sign: 0.12, stomp: 0.06, open: 0.05, hurt: 0.04, sleep: 0.3, intro: 0.01 };
export const intoTime = (act: string): number => INTO[act] ?? 0.25;

export function poseAct(p: Pose, act: string, c: Cue): void {
  POSE.reset(p); rest(p, c);
  switch (act) {
    case "intro": intro(p, c); break; case "sign": sign(p, c); break; case "stomp": case "attack": stomp(p, c); break; case "open": open(p, c); break;
    case "hurt": hurt(p, c); break; case "sleep": case "out": sleep(p, c); break; default: idle(p, c);
  }
}
