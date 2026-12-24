/**
 * How the old seaside umbrella acts. Pure numbers: an act and its clock go in, one pose comes out. No drawing here.
 *
 * Who it is: once the pride of the beach, now a little salty. It wants to lick everything in the world once, and it means no harm.
 * Its long tongue is its pride, but the tongue holds on to everything. Under its cloth it is terribly ticklish, and it cannot hide that.
 *
 * Three outlines tell the whole fight: open (water runs off), thin (now it will shoot), and a long line (the tongue is out).
 */
import { channels, clamp, hold, hump, over, ramp, ring, snap } from "./boss-kit.ts";

const START = {
  /** The hook: a step from its place. Crown to the viewer (pitch), to the right (roll), turned (yaw). `bendX`, `bendZ`: how far the crown lags behind. */
  x: 0, y: 0, z: 0, pitch: 0, roll: 0, yaw: 0, bendX: 0, bendZ: 0, tall: 1, shake: 0,
  /** 0 thin, 1 open, 2 turned inside out. `spin` is in turns per second. */
  open: 0.5, /** How large the cloth is: for the shield it stretches. */ grow: 1, spin: 0, flutter: 0.3, twist: 0,
  /** The head slides on the stick: a step from its place, which is always just under the edge of the cloth. */
  headY: 0, hyaw: 0, hpitch: 0, hroll: 0,
  lid: 0.34, low: 0.12, tilt: 0, lookX: 0, lookY: 0, gaze: 1, eye: 1, roll2: 0,
  /** Mouth: how wide and how high. */ mw: 0.82, mh: 0.35,
  /** Tongue: metres that hang out, 1 = its tip is at the place, the part that is rolled up, how high it flies, how far it hangs through, a wave along it, 1 = it goes around the lips. */
  out: 0, reach: 0, coil: 0, arch: 0, sag: 0, wave: 0, lips: 0, round: 0, wag: 0, taut: 0,
  /** The thing on its tongue. */ held: 0,
  mark: 0, near: 0, /** Children on the hook. */ kids: 0, slap: 0, drops: 0, throw_: 0, red: 0, blush: 0, foam: 1,
  /** A rib that sticks out, a hole. */ pop: 0, hole: 0, /** 1: wind pulls at its tongue. */ stream: 0,
};
export const POSE = channels(START);
export type Pose = typeof START;
const SHOWN = POSE.fresh();
export type Cue = { t: number; len: number; clock: number; stage: number; show: number; /** The place is left (-1) or right (1) of it. */ side: number; react: number; wrong: number; free: number };

function rest(p: Pose, c: Cue): void {
  const w = c.clock * 1.9; p.y = 0.10 * Math.sin(w); p.roll = 0.05 * Math.sin(w * 0.5); p.pitch = 0.03 * Math.sin(w * 0.5 + 1); p.open = 0.52 + 0.025 * Math.sin(w - 0.6); p.hroll = -0.05 * Math.sin(w * 0.5); p.pop = c.stage >= 1 ? 1 : 0; p.hole = c.stage >= 2 ? 1 : 0;
}

/** Three little shows. */
export const SHOW = 2.4;
function idle(p: Pose, c: Cue): void {
  const t = c.t % SHOW;
  switch ((c.show + Math.floor(c.t / SHOW)) % 3) {
    case 0: { // A hop with a twirl, as in the old days at the beach promenade. Drops fly from its hem.
      const dip = hump(t, 0.15, 0.55) + 0.8 * hump(t, 1.22, 1.55), up = hump(t, 0.45, 1.28), whirl = hold(t, 0.45, 0.6, 1.3, 1.8); p.tall -= 0.13 * dip; p.y += 1.5 * up; p.open += 0.42 * whirl - 0.16 * dip; p.spin = 1.5 * whirl; p.drops = whirl; p.tall += 0.05 * up; p.foam = 1 - ramp(up, 0.05, 0.25);
      POSE.go(p, { lid: 0.62, low: 0.3, hpitch: -0.12, mw: 0.95, mh: 0.16, gaze: 0.2, lookY: 0.2 }, whirl); p.hroll += 0.18 * Math.sin(t * 7) * whirl; break;
    }
    case 1: { // It tastes the air. The tongue rolls out like a paper horn, and rolls in again. Hm. A little fog, a little salt.
      const go = hold(t, 0.12, 0.45, 1.05, 1.45), away = c.side > 0 ? -1 : 1; p.out = 3.7 * ramp(t, 0.02, 0.15) * (1 - ramp(t, 1.45, 1.6)); p.coil = 1 - go; p.round = 1; p.wag = 0.25 * Math.sin(t * 15) * go; POSE.go(p, { mw: 0.7, mh: 0.62, lid: 0.12, hyaw: 0.45 * away, hpitch: -0.1, gaze: 0, lookX: 0.4 * away, lookY: -0.3 }, hold(t, 0, 0.2, 1.4, 1.6)); p.roll += 0.08 * away * go;
      const yum = hold(t, 1.62, 1.75, 2.15, 2.35); POSE.go(p, { lid: 0.8, low: 0.35, mw: 0.62 + 0.12 * Math.sin(t * 22), mh: 0.12, gaze: 0, lookY: 0.5 }, yum); p.hroll += 0.12 * yum; break;
    }
    default: { // It greets: the hat comes down over the eyes, and one eye looks out.
      const bow = hold(t, 0.1, 0.5, 1.5, 1.95), peek = hold(t, 0.8, 0.95, 1.4, 1.55); p.pitch += 0.38 * bow; p.roll += 0.12 * c.side * bow; p.open -= 0.24 * bow; p.headY += 0.12 * bow; POSE.go(p, { lid: 0.9, mw: 0.92, mh: 0.14 }, bow); POSE.go(p, { lid: 0.25, tilt: 0.3 }, peek); p.hpitch -= 0.25 * bow; p.bendZ -= 0.2 * hump(t, 0.1, 0.5);
    }
  }
}

/** Open and turned toward the water. It spins, and what hits it flies back. Only its eyes look over the edge. */
function shield(p: Pose, c: Cue): void {
  const { t, len } = c, k = over(t, 0, 0.32, 1.9) * (1 - ramp(t, len - 0.3, len)), w = Math.sin(t * 5);
  POSE.go(p, { open: 1.04, grow: 1.2, pitch: 0.70, z: -3.0, y: 0.9, x: -0.55 * c.side, roll: 0.10 * c.side, headY: -2.65, hpitch: -0.50, hyaw: 0, lid: 0.46, low: 0.42, tilt: -0.35, mw: 0.95, mh: 0.42, flutter: 0.15 }, k); p.spin = 1.7 * k; p.throw_ = k; p.drops = 0.3 * k; p.foam = 1 - k; p.y += 0.12 * w * k; p.roll += 0.05 * w * k; p.shake = 0.15 * k;
}

/** It folds up until it is thin like a needle, licks its lips once around, and then it holds its breath. */
export const AIM = 0.62;
function sign(p: Pose, c: Cue): void {
  const { t, len } = c, k = clamp(t / len), shut = over(k, 0, 0.16, 1.5), lick = hold(k, 0.16, 0.22, 0.50, 0.56), still = ramp(k, AIM - 0.04, AIM + 0.04), end = ramp(k, 0.84, 1), hum = ramp(k, 0.5, 1);
  POSE.go(p, { open: 0, twist: 0.45, headY: 0, roll: -0.05 * c.side, pitch: 0.02, y: 0, hroll: 0, spin: 0, flutter: 0, lid: 0.18, low: 0.05, eye: 1.08 }, shut); p.tall += 0.05 * shut + 0.05 * still - 0.10 * end; p.lips = lick; p.round = clamp((k - 0.19) / 0.33); p.out = 0.85 * lick; POSE.go(p, { mw: 0.86, mh: 0.4, lookY: -0.35, gaze: 0.5 }, lick);
  POSE.go(p, { lid: 0.42, low: 0.46, tilt: -0.25, mw: 0.42, mh: 0.46, eye: 1.12, hpitch: 0.05 }, still); p.pitch -= 0.20 * end; p.bendZ -= 0.35 * end; p.shake = 0.35 * hum + 0.9 * end; p.mark = ramp(k, 0.10, 0.25); p.near = k; p.blush = 0.5 * hum;
}

/** Out! It flies in a high soft bow and lands flat on the place. Then it rolls in like a tape measure. The rules hit at `SLAP`. */
export const SLAP = 0.30;
function lick(p: Pose, c: Cue): void {
  const { t, len } = c, k = clamp(t / len), go = clamp(k / SLAP), flat = ramp(k, SLAP, SLAP + 0.05), back = ramp(k, 0.52, 0.94), home = ramp(k, 0.90, 1), kick = snap(k, 0, 0.12) * (1 - ramp(k, 0.35, 0.8));
  POSE.go(p, { open: 0.04, twist: 0.45, headY: 0, hyaw: 0.0, y: 0, roll: 0.10 * c.side, pitch: 0.10, flutter: 0 }, 1); p.pitch += 0.24 * kick; p.bendZ -= 0.5 * kick - 0.7 * ring((k - SLAP) * len, 22, 5); p.tall += 0.07 * kick; p.open += 0.20 * back;
  p.reach = 1 - (1 - go) ** 2.2; p.out = 6; p.arch = 2.0 * Math.sin(Math.PI * Math.min(1, go * 0.92)) + 0.9 * flat * (1 - back); p.wave = 0.9 * flat * Math.exp(-(k - SLAP) * len * 4); p.sag = 0.0; p.coil = back; p.slap = clamp((k - SLAP) / 0.16); p.mark = 1 - ramp(k, SLAP - 0.05, SLAP + 0.01); p.near = 1; p.out *= 1 - home;
  POSE.go(p, { mw: 0.86, mh: 0.95, lid: 0.02, low: 0, eye: 1.16, gaze: 1, tilt: 0.1 }, 1 - home); POSE.go(p, { lid: 0.55, low: 0.4, tilt: 0.2 }, back); POSE.go(p, { mw: 0.95, mh: 0.12, lid: 0.8 }, home);
}

/** The tongue holds on, and it cannot let go. It pulls, it falls back, and everybody sees its soft inside. */
const TUG = 1.3;
function stuck(p: Pose, c: Cue): void {
  const { t, len } = c, down = over(t, 0.05, 0.6, 1.5), u = (t - 0.7) / TUG, n = u - Math.floor(u), pull = t < 0.7 ? 0 : hold(n, 0.05, 0.40, 0.62, 0.74), let_ = t < 0.7 ? 0 : ring((n - 0.66) * TUG, 26, 6), oh = hold(t, 0, 0.1, 0.5, 0.8), free = ramp(t, len - 0.25, len), foot = Math.sin(t * 13) * pull;
  p.reach = 1 - free; p.out = 6; p.held = 1 - ramp(t, len - 0.25, len - 0.13); p.arch = 0.25 * (1 - pull); p.sag = 0.85 * (1 - pull) * down; p.wave = 0.35 * Math.abs(let_) + 0.5 * oh; p.taut = pull;
  POSE.go(p, { pitch: -0.86, z: 1.5, y: 1.2, open: 0.90, headY: -0.55, hpitch: 0.62, roll: -0.16 * c.side, x: -0.5 * c.side, flutter: 0.5, twist: 0 }, down); p.pitch -= 0.16 * pull - 0.10 * let_; p.z -= 0.5 * pull; p.y += 0.2 * pull + 0.12 * foot; p.open += 0.10 * pull - 0.12 * let_; p.roll += 0.05 * foot + 0.10 * let_; p.bendX = 0.4 * let_; p.tall += 0.06 * pull; p.shake = 0.7 * pull; p.foam = 1 - 0.6 * down;
  POSE.go(p, { mw: 0.95, mh: 0.85, lid: 0.02, low: 0, tilt: 0.55, eye: 1.18, gaze: 0, lookX: 0.45 * c.side, lookY: -0.35 }, 1); POSE.go(p, { lid: 0.62, low: 0.55, tilt: -0.2, mw: 1.12, mh: 0.55 }, pull); p.red = 0.7 * pull; p.blush = 0.5;
}

/** Water on the inside. Hihihi. It cannot do anything about it. */
export function tickled(p: Pose, c: Cue, much = 1): void {
  const t = c.clock, a = Math.sin(t * 24), b = Math.sin(t * 17); p.roll += 0.10 * a * much; p.pitch += 0.06 * b * much; p.bendX += 0.5 * Math.sin(t * 24 - 1) * much; p.open += 0.13 * b * much; p.flutter += 1.2 * much; p.y += 0.25 * Math.abs(a) * much; POSE.go(p, { lid: 0.86, low: 0.8, tilt: 0.45, mw: 1.12, mh: 0.62 + 0.25 * a, eye: 1.04 }, much); p.hroll += 0.2 * b * much; p.wave += 0.4 * much; p.blush = 1; p.shake += 0.4 * much;
}

/** It bursts out laughing, and something gives way: a rib, the cloth, and at last the whole umbrella turns inside out. */
export const POP = 0.55;
function hurt(p: Pose, c: Cue): void {
  const { t, len } = c, before = 1 - ramp(t, POP - 0.06, POP + 0.02), after = t - POP, hit = snap(t, POP - 0.04, POP + 0.05), end = ramp(t, len - 0.7, len - 0.15), last = c.stage >= 3, w = ring(after, 17, 2.6);
  p.headY = -0.4 * before; p.pitch = -0.45 * before; p.y += 0.6 * before; p.open = 0.52 + 0.45 * before; if (c.stage === 1) p.pop = hit; if (c.stage === 2) p.hole = hit; tickled(p, c, before);
  POSE.go(p, { open: last ? 2.0 : 1.05, pitch: last ? -0.34 : -0.12, headY: 0, y: last ? 0.1 : 0.6, lid: 0, low: 0, eye: 1.28, tilt: 0.6, mw: 0.55, mh: 1.0, gaze: 0, lookY: 0.75, blush: 0 }, hit * (1 - end)); p.open += (last ? 0.16 : 0.25) * w * (1 - end); p.y += (last ? 0.7 : 1.2) * hump(after, 0, 0.55); p.roll += 0.24 * w; p.bendX += 0.9 * w; p.flutter = 0.3 + 1.4 * hit * (1 - end); p.shake = 0.8 * hit * Math.exp(-after * 3); p.drops = hump(t, POP - 0.02, POP + 0.35) * 2; p.foam = 1 - hump(after, 0, 0.55);
  p.out = 1.7 * hit * (1 - end); p.wag = 0.5 * w; const plop = ring(t - len + 0.62, 20, 5) * ramp(t, len - 0.63, len - 0.6); p.open += 0.25 * plop; p.tall -= 0.1 * plop;
}

/** It hangs in the fog like a parasol from a dandelion, and lands on its hook. */
function intro(p: Pose, c: Cue): void {
  const { t, len } = c, k = clamp(t / len), land = 0.70, fall = 1 - ramp(k, 0, land), sway = Math.sin(k * 11) * (0.25 + 0.75 * fall) * (1 - ramp(k, land - 0.08, land)), thud = ring((k - land) * len, 16, 5) * ramp(k, land - 0.01, land), up = 1 - ramp(k, land, land + 0.12);
  p.y += 8.5 * fall; p.x = 1.5 * sway * fall; p.roll += -0.22 * sway; p.open += 0.48 * up; p.tall -= 0.20 * thud; p.bendX = 0.5 * sway; p.foam = ramp(k, land - 0.02, land); p.spin = 0.25 * up; p.flutter = 0.8 * up; p.drops = hump(k, land, land + 0.1); POSE.go(p, { lid: 0.7, low: 0.2, mw: 0.9, mh: 0.14, gaze: 0, lookY: -0.6 }, up); const yum = ramp(k, land + 0.14, land + 0.2) * (1 - ramp(k, 0.97, 1)); p.lips = yum; p.round = clamp((k - land - 0.15) / 0.13); p.out = 0.85 * yum;
}

/** Pfrrrt! It hops up and down, flaps like an angry bird, and shows its tongue. It hurts nobody. */
export const RASPBERRY = 0.52;
function angry(p: Pose, c: Cue): void {
  const { t, len } = c, k = clamp(t / len), on = hold(k, 0, 0.08, 0.88, 1), hops = hold(k, 0.02, 0.08, 0.44, 0.50), beat = Math.abs(Math.sin(t * 9.4)), blow = hold(k, RASPBERRY, RASPBERRY + 0.05, 0.84, 0.92), breath = hump(k, 0.42, RASPBERRY + 0.02);
  p.y += 0.95 * beat * hops; p.open += (0.42 * beat - 0.12) * hops + 0.22 * breath - 0.2 * blow; p.tall -= 0.12 * (1 - beat) * hops - 0.10 * breath + 0.05 * blow; p.roll += 0.16 * Math.sin(t * 9.4) * hops; p.red = on; p.shake = 0.5 * hops + 0.9 * blow; p.foam = 1 - 0.8 * beat * hops; p.pitch += -0.22 * breath + 0.34 * blow; p.drops = 0.5 * hops;
  POSE.go(p, { lid: 0.44, low: 0.42, tilt: -0.95, mw: 0.98, mh: 0.2 }, on); POSE.go(p, { lid: 0.72, low: 0.62, mw: 0.9, mh: 0.42 }, blow); p.out = 1.9 * blow; p.round = 0.62; p.wag = 0.05 * Math.sin(t * 70) * blow; p.wave = 0.16 * blow; p.hroll += 0.1 * Math.sin(t * 31) * blow; p.blush = 0.8 * on;
}

/** Its way through the air: a slow eight, always in front of the moon. */
export function soar(p: Pose, time: number, much = 1): void {
  const a = time * 0.95, vx = Math.cos(a), vy = Math.cos(a * 2); POSE.go(p, { x: 5.4 * Math.sin(a), y: 2.5 + 1.15 * Math.sin(a * 2), roll: 0.30 * vx, pitch: 0.06 - 0.10 * vy, open: 1.0 + 0.05 * Math.sin(time * 5), headY: -0.25, bendX: -0.25 * vx, foam: 0, flutter: 0.7, tall: 1, twist: 0 }, much);
}

/** The farewell, in seconds. The wind takes it. It holds its eyes shut, looks with one eye, and finds that flying is lovely. */
export const FAREWELL = { gust: 0.45, slip: 1.15, up: 1.3, peek: 3.1, look: 3.6, love: 4.3 } as const;
function out(p: Pose, c: Cue): void {
  const { t } = c, F = FAREWELL, pull = hold(t, F.gust, F.gust + 0.15, F.slip, F.slip + 0.1), fly = ramp(t, F.slip, F.slip + 0.9), fear = ramp(t, F.gust, F.gust + 0.2) * (1 - ramp(t, F.look, F.look + 0.35)), love = ramp(t, F.look + 0.2, F.love), tumble = hold(t, F.slip, F.slip + 0.4, F.peek - 0.6, F.love), w = Math.sin(t * 19);
  p.pop = p.hole = 1; p.open += 0.5 * ramp(t, F.gust, F.gust + 0.12); p.flutter = 0.4 + 2.0 * Math.max(pull, tumble * 0.6);
  // The hook holds on to the water as long as it can.
  p.roll += 0.52 * pull; p.tall += 0.15 * pull; p.bendX = 0.9 * pull; p.shake = 0.9 * pull + 0.35 * tumble; p.foam = 1 - fly; p.x += 0.35 * pull + 0.1 * w * pull; p.drops = pull;
  soar(p, c.clock, fly); p.y += 1.0 * hump(t, F.slip, F.slip + 0.8); p.x *= 1 - 0.45 * tumble; p.roll += 0.42 * Math.sin((t - F.slip) * 4.2) * tumble; p.bendX += 0.7 * Math.sin((t - F.slip) * 4.2 - 1) * tumble; p.hyaw = 0.2 * w * fear;
  POSE.go(p, { lid: 0.02, low: 0, eye: 1.25, tilt: 0.8, mw: 0.7, mh: 1, gaze: 0, lookY: -0.8 }, Math.max(pull, fear * (1 - ramp(t, F.slip + 0.2, F.slip + 0.5)))); POSE.go(p, { lid: 1, low: 0.9, eye: 1.05, tilt: 0.7, mw: 1.15, mh: 0.22 + 0.08 * w }, fear * ramp(t, F.slip + 0.3, F.slip + 0.6)); const peek = hold(t, F.peek, F.peek + 0.12, F.look, F.look + 0.3); p.lid -= 0.55 * peek; p.low -= 0.6 * peek; p.lookY = -0.9 * peek;
  happy(p, c, love); p.spin = 0.9 * hump(t, F.love, F.love + 1.5); p.y += 0.7 * hump(t, F.love, F.love + 1.2);
}
/** A wide smile, and the tongue flies behind it like a scarf. */
function happy(p: Pose, c: Cue, much: number): void { POSE.go(p, { lid: 0.12, low: 0.52, tilt: 0.45, eye: 1.08, mw: 1.18, mh: 0.62, gaze: 0.6, lookY: 0.1, blush: 0.7, red: 0, shake: 0 }, much); p.stream = much; p.out = 2.5 * much; p.wave = 0.10 * much; p.hroll -= 0.16 * Math.sin(c.clock * 1.9) * much; }

/** The new life: three children hang on its hook, and it carries them over the sea. */
function friend(p: Pose, c: Cue): void {
  const { t } = c, u = t % SHOW, n = Math.floor(t / SHOW) % 3; soar(p, c.clock); happy(p, c, 1); p.pop = 1 - ramp(t, 0.2, 0.7); p.hole = 1 - ramp(t, 0.2, 0.7); p.kids = over(t, 0.3, 0.8, 2);
  if (n === 0) { const k = hold(u, 0.7, 0.9, 1.5, 1.8); p.spin = 0.8 * k; p.y += 0.6 * hump(u, 0.6, 1.8); p.lid += 0.3 * k; p.mh += 0.2 * k; } // Whee.
  else if (n === 1) { const k = hold(u, 0.3, 0.5, 1.6, 1.9); POSE.go(p, { hpitch: 0.42, gaze: 0, lookY: -0.8, lookX: 0.2, lid: 0.3, low: 0.25 }, k); p.hroll += 0.22 * k; } // Is everybody there?
  else { const k = hold(u, 0.3, 0.45, 1.3, 1.5); p.lid += 0.7 * k; p.out = 2.5 + 1.1 * k; p.wag = 0.3 * Math.sin(c.clock * 9) * k; p.mh += 0.2 * k; } // The fog of tonight tastes of moon.
}

const INTO: Record<string, number> = { angry: 0.12, out: 0.12, friend: 0.5, idle: 0.35, shield: 0.14, sign: 0.10, lick: 0.02, stuck: 0.12, hurt: 0.10, tickled: 0.12, intro: 0.01 };
export const intoTime = (act: string): number => INTO[act] ?? 0.25;
export function poseAct(p: Pose, act: string, c: Cue): void {
  POSE.reset(p); rest(p, c);
  switch (act) {
    case "intro": intro(p, c); break; case "shield": shield(p, c); break; case "sign": sign(p, c); break; case "lick": lick(p, c); break; case "stuck": stuck(p, c); break;
    case "tickled": stuck(p, c); tickled(p, c, hold(c.t, 0, 0.12, c.len - 0.2, c.len)); break; case "hurt": hurt(p, c); return; case "angry": angry(p, c); break; case "out": out(p, c); return; case "friend": friend(p, c); return;
    default: if (c.free > 0.99) idle(p, c); else if (c.free > 0.01) { POSE.copy(SHOWN, p); idle(SHOWN, c); POSE.blend(p, p, SHOWN, c.free); }
  }
  react(p, act, c);
}

/** What the player's things do, on top of any act. `wrong` falls from 1 to 0 in the rules. */
function react(p: Pose, act: string, c: Cue): void {
  if (c.wrong < 0.01) return; const k = 1 - c.wrong, t = c.clock, much = act === "idle" || act === "shield" ? 1 : 0.3, on = hold(k, 0, 0.1, 0.85, 1) * much;
  if (c.react === 1) { // A wheel! It runs on the turning cloth like in the circus.
    POSE.go(p, { open: 1.02, pitch: 0.30, lid: 0.15, low: 0.3, mw: 1.1, mh: 0.5, gaze: 0, lookY: 0.85, tilt: 0.3 }, on); p.spin += 1.9 * on; p.x += 0.4 * Math.sin(t * 6) * on; p.roll += 0.14 * Math.sin(t * 6 + 1) * on; p.y += 0.12 * Math.abs(Math.sin(t * 12)) * on;
  } else if (c.react === 2) { // Something that shines. It has to lick it. Brrr, cold glass.
    const go = hold(k, 0.06, 0.20, 0.36, 0.48) * much, brr = hold(k, 0.42, 0.50, 0.80, 0.95) * much; p.out = Math.max(p.out, 3.0 * go); p.round = Math.max(p.round, go); p.wag = 0.12 * Math.sin(t * 20) * go; POSE.go(p, { mw: 0.75, mh: 0.65, lid: 0.05, gaze: 1 }, go); POSE.go(p, { lid: 0.92, low: 0.85, tilt: -0.5, mw: 0.42, mh: 0.12 }, brr); p.shake += 1.3 * brr; p.open -= 0.22 * brr; p.flutter += 1.4 * brr; p.hroll += 0.2 * Math.sin(t * 40) * brr;
  } else if (c.react === 3) { // Warm feet. Then very warm feet. It fans itself with its own cloth, and pants.
    const f = Math.sin(t * 15); p.open += (0.18 + 0.30 * f) * on; p.y += (0.45 + 0.25 * f) * on; POSE.go(p, { lid: 0.5, low: 0.35, tilt: 0.7, mw: 0.95, mh: 0.7 + 0.15 * f, gaze: 0, lookY: -0.7 }, on); p.out = Math.max(p.out, (1.35 + 0.2 * f) * on); p.red = Math.max(p.red, 0.9 * on); p.blush = Math.max(p.blush, on);
  } else if (c.react === 4) { // Bonk. The umbrella claps shut over its eyes, and it looks out carefully.
    const clap = snap(k, 0, 0.07) * (1 - ramp(k, 0.62, 0.78)) * much, r = ring(k * 1.8, 22, 4) * much; p.tall -= 0.26 * Math.exp(-k * 9) * much - 0.10 * r; POSE.go(p, { open: 0.08, lid: 0.85, mw: 0.5, mh: 0.12 }, clap); p.headY += 0.55 * clap; p.bendX += 0.7 * r; p.roll += 0.12 * r; const peek = hold(k, 0.34, 0.42, 0.62, 0.8) * much; POSE.go(p, { lid: 0.05, eye: 1.15, tilt: 0.6, gaze: 0, lookX: Math.sin(k * 30) }, peek); p.headY -= 0.35 * peek;
  } else if (c.react === 5) { // A star on the tongue: sherbet! Everything tingles, up to the last rib.
    const fizz = hold(k, 0.10, 0.2, 0.72, 0.9) * much, yum = hump(k, 0.78, 1) * much; p.out = Math.max(p.out, 1.5 * hold(k, 0, 0.08, 0.70, 0.82) * much); p.round = Math.max(p.round, 0.5 * fizz); p.wave = Math.max(p.wave, 0.45 * fizz); POSE.go(p, { lid: 0.1 + 0.8 * Math.max(0, Math.sin(t * 21)), low: 0.4, tilt: 0.8 * Math.sin(t * 13), mw: 0.7, mh: 0.8, eye: 1.12 }, fizz); p.flutter += 3.2 * fizz; p.shake += 1.0 * fizz; p.y += 0.3 * Math.abs(Math.sin(t * 18)) * fizz; p.open += 0.25 * fizz; POSE.go(p, { lid: 0.8, mw: 1.1, mh: 0.14 }, yum);
  } else if (c.react === 6) { // Pfff, water in the face. It shakes itself like a wet dog.
    const wet = hold(k, 0, 0.05, 0.22, 0.32) * much, dry = hold(k, 0.28, 0.38, 0.78, 0.9) * much; POSE.go(p, { lid: 0.95, low: 0.9, mw: 0.6, mh: 0.1, tilt: 0.6 }, wet); p.hpitch -= 0.2 * wet; p.spin += 2.2 * dry * Math.sign(Math.sin(k * 24) + 0.4); p.hyaw += 0.55 * Math.sin(t * 26) * dry; p.bendX += 0.6 * Math.sin(t * 26 - 1) * dry; p.drops += 1.6 * dry; p.open += 0.15 * dry; POSE.go(p, { lid: 0.85, low: 0.7 }, dry);
  }
}
