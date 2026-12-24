/**
 * How the old boot acts. Pure numbers: an act and its clock go in, one pose comes out. No drawing here.
 *
 * Who it is: a walking boot that stood in the wood for many years. It has only its nose, and it is very proud of it: it must smell everything.
 * But everything goes up its nose. A sneeze is a storm for all others, and it is very sorry for a second. Then it smells something new.
 *
 * Yaw turns the toe to the right (+). Pitch + leans it on its toe, pitch - tips it over its heel.
 */
import { channels, clamp, hold, hump, ramp, ring } from "./boss-kit.ts";

const START = {
  x: 0, y: 0, z: 0, /** 1: turned to its place, 0: turned to the side, so that one sees that it is a boot. */ face: 0, yaw: 0, pitch: 0, roll: 0, tall: 1, shake: 0,
  /** The soft shaft: forward and to the right. The toe with the whole face goes up. The front of the sole hangs down. */
  bendZ: 0, bendX: 0, toe: 0.03, jaw: 0,
  /** Nose: size, how long, how wide its wings are, up or down, one thick side. */ nose: 1, long: 1, flare: 0, tipUp: 0, plug: 0, red: 0,
  lid: 0.30, low: 0.12, tilt: 0, lookX: 0, lookY: 0, gaze: 1, cross: 0, eye: 1, eyeUp: 0, browY: 0, browA: 0,
  /** Hair: 1 stands up, 0 hangs. Curls, how far it is blown back. The two long laces: how high the hands are, and 1 = they hold the handkerchief. */
  hair: 0.62, curl: 0, blown: 0, wild: 0, handL: 0.1, handR: 0.1, grab: 0, flap: 0, sock: 0,
  /** Air: into the nose, out of the nose, and steam from it. */ suck: 0, gust: 0, steam: 0, dust: 0, dizzy: 0, leaves: 0.4,
  /** Lying on its back: the nose is folded away from the opening, and the laces are limp. */ away: 0, limp: 0,
  /** The handkerchief: 1 is there, how full of wind, 1 = it is a sail behind the shaft. The mice: 1 = all three look over the rim. */ cloth: 0, billow: 0, sail: 0, mice: 0, duck: 0,
  /** Thing in the nose. */ held: 0,
};
export const POSE = channels(START);
export type Pose = typeof START;
const SHOWN = POSE.fresh();
/** The wind of the sneeze, from the nostrils: radius at the nose and at the far end, and its length, in metres. The picture draws exactly this. */
export const CONE = { near: 0.5, far: 3.6, length: 13 } as const;
export type Cue = { t: number; len: number; clock: number; stage: number; show: number; /** The place is left (-1) or right (1) of it. */ side: number; react: number; wrong: number; free: number };

function rest(p: Pose, c: Cue): void {
  const w = c.clock * 1.8, b = Math.sin(w); p.tall = 1 + 0.014 * b; p.nose = 1 + 0.025 * Math.sin(w - 0.5); p.flare = 0.08 + 0.08 * Math.sin(w - 0.5); p.bendZ = 0.03 * Math.sin(w * 0.5); p.bendX = 0.04 * Math.sin(w * 0.5 + 1); p.handL = 0.1 + 0.03 * b; p.handR = 0.1 - 0.03 * b; p.flap = 0.05 * b;
  // Every hit wears it out a little: the sole hangs, and the hair too.
  const worn = clamp(c.stage / 3); p.jaw = worn * (0.16 + 0.05 * b); p.hair -= 0.22 * worn;
}

/** Three little shows. */
export const SHOW = 2.4;
function idle(p: Pose, c: Cue): void {
  const t = c.t % SHOW;
  switch ((c.show + Math.floor(c.t / SHOW)) % 3) {
    case 0: { // It smells along the ground like a dog. Hm? Hm! There was a snail here.
      const k = hold(t, 0.05, 0.45, 1.6, 2.0), s = Math.max(0, Math.sin(t * 19)) * k, a = Math.sin((t - 0.4) * 4.6) * k; p.pitch += 0.20 * k; p.bendZ -= 0.22 * k; p.tipUp = -0.35 * k; p.yaw = 0.30 * a; p.x += 0.35 * a; p.nose += 0.10 * s; p.flare += 0.7 * s; p.y += 0.05 * s; POSE.go(p, { lid: 0.55, low: 0.2, gaze: 0, lookY: -0.9, browY: 0.05 }, k); p.suck = 0.25 * k; const found = hold(t, 1.75, 1.85, 2.2, 2.35); POSE.go(p, { lid: 0.02, eye: 1.1, browY: 0.22, gaze: 1 }, found); break;
    }
    case 1: { // What is that red thing in front of my eyes? Oh. It is me.
      const k = hold(t, 0.1, 0.3, 1.5, 1.7), poke = hump(t, 0.85, 1.15); POSE.go(p, { cross: 1, gaze: 0, lookY: -0.55, lid: 0.12, browA: 0.45, browY: 0.08 }, k); p.toe += 0.12 * k; p.handR += 0.75 * hold(t, 0.4, 0.8, 1.2, 1.6); p.nose -= 0.10 * poke; p.long -= 0.12 * poke; p.nose += 0.07 * ring(t - 1.15, 26, 6); const oh = hold(t, 1.3, 1.45, 2.1, 2.3); POSE.go(p, { browA: -0.4, browY: 0.18, lid: 0.35, low: 0.4 }, oh); p.flare += 0.6 * oh; break;
    }
    default: { // It shakes off the mud: two stamps.
      const a = hump(t, 0.2, 0.55), b = hump(t, 0.85, 1.2), q = t > 1.2 ? t - 1.2 : t > 0.55 ? t - 0.55 : -1, land = q >= 0 ? Math.exp(-q * 9) : 0; p.y += 0.55 * (a + b); p.pitch -= 0.14 * a - 0.12 * b; p.tall += 0.05 * (a + b) - 0.12 * land; p.dust = land; p.bendX += 0.25 * ring(q, 20, 4); p.nose += 0.08 * ring(q, 24, 5); p.wild = 0.5 * land; POSE.go(p, { lid: 0.7, low: 0.4, browA: -0.35 }, Math.max(a, b, land * 0.8)); p.hair += 0.3 * (a + b);
    }
  }
}

/** Haa... haaa... HAAA! Three breaths, and each one makes the nose bigger. Leaves fly in: so one sees the wind. Then it holds the air. */
export const BREATHS = [0.06, 0.30, 0.54] as const, HELD = 0.80;
function sniff(p: Pose, c: Cue): void {
  const { t, len } = c, k = clamp(t / len); let fill = 0, now = 0; BREATHS.forEach((a, i) => { fill += ramp(k, a, a + 0.17) * (i + 1) / 6; now = Math.max(now, hold(k, a, a + 0.03, a + 0.15, a + 0.20)); }); const hold_ = ramp(k, HELD - 0.02, HELD + 0.04), w = Math.sin(t * 55);
  p.face = ramp(k, 0, 0.25); p.nose = 1 + 0.72 * fill + 0.05 * now + 0.02 * w * hold_; p.long = 1 - 0.12 * fill; p.flare = 0.15 + 0.95 * now + 0.3 * fill; p.tipUp = 0.30 * fill; p.toe = 0.05 + 0.10 * fill; p.pitch = -0.15 * fill - 0.05 * now; p.bendZ = -0.46 * fill; p.tall = 1 + 0.13 * fill; p.suck = now * (0.6 + 0.4 * fill); p.shake = 0.8 * hold_ + 0.2 * now; p.red = fill;
  POSE.go(p, { lid: 0.46, low: 0.42, browA: -0.7, browY: 0.14, gaze: 1, cross: 0.25, eye: 1.12 }, fill); p.lid -= 0.3 * now; p.hair = 0.62 + 0.45 * fill; p.blown = -0.7 * now; p.handL = p.handR = 0.15 + 0.55 * fill; p.flap = -0.5 * now; p.z -= 0.5 * fill; p.leaves = 0.4 + 0.6 * now;
}

/** TSCHII! Everything that was in the nose comes out, straight to its place. */
export const BURST = 0.12, BLOWS = 0.55;
function sneeze(p: Pose, c: Cue): void {
  const { t, len } = c, k = clamp(t / len), wait = 1 - ramp(k, BURST - 0.05, BURST + 0.06), go = ramp(k, BURST - 0.05, BURST + 0.06), out_ = go * (1 - ramp(k, BLOWS - 0.08, BLOWS + 0.08)), end = ramp(k, BLOWS + 0.05, 0.98), w = Math.sin(t * 62), dazed = hold(k, BLOWS + 0.02, BLOWS + 0.12, 0.88, 1);
  p.face = 1 - ramp(k, 0.8, 1); POSE.go(p, { nose: 1.72, long: 0.88, tipUp: 0.5, toe: 0.28, pitch: -0.24, bendZ: -0.45, tall: 1.12, z: -0.6, lid: 0.95, low: 0.8, browA: -0.9, shake: 1, hair: 1.1, handL: 0.75, handR: 0.75, red: 1 }, wait);
  POSE.go(p, { nose: 1.02, long: 1.42, tipUp: 0.10, toe: 0.42, pitch: 0.30, bendZ: 0.62, tall: 0.80, z: 1.1, lid: 1, low: 1, browA: 0.7, browY: -0.18, hair: 0.75, handL: 0.9, handR: 0.9, red: 0.8, flare: 1.5, flap: 1.0 }, out_); p.long += 0.12 * w * out_; p.gust = out_; p.shake = Math.max(p.shake, 1.2 * out_); p.blown = 1.3 * out_; p.wild = out_; p.z -= 1.2 * ramp(k, BURST + 0.05, BLOWS) * (1 - end); p.sock = 0.5 * out_; p.leaves = 1;
  POSE.go(p, { lid: 0.4, low: 0.3, browA: -0.5, browY: 0.1, gaze: 0, lookX: 0.6 * Math.sin(t * 9) }, dazed); p.nose -= 0.12 * dazed; p.roll += 0.05 * Math.sin(t * 9) * dazed; p.bendX += 0.15 * Math.sin(t * 9 - 1) * dazed; p.red = Math.max(p.red, 0.7 * dazed);
}

/** Oh. Something sits in its nose. It looks at it. It cannot get it out. It must... it must... */
function plug(p: Pose, c: Cue): void {
  const { t, len } = c, k = clamp(t / len), pop = ring(t, 26, 5), try_ = hold(k, 0.30, 0.38, 0.55, 0.62), must = ramp(k, 0.60, 0.95), w = Math.sin(t * 48);
  p.held = 1; p.plug = 0.55 + 0.25 * must + 0.2 * Math.max(0, pop); p.face = 0.75; p.red = 0.5 + 0.5 * must; p.nose = 1.12 + 0.10 * pop + 0.55 * must; p.toe = 0.08 + 0.2 * must; p.tipUp = 0.10 + 0.25 * must; POSE.go(p, { cross: 1, gaze: 0, lookY: -0.4, lid: 0.02, low: 0, eye: 1.15, browY: 0.25, browA: -0.5 }, 1 - must * 0.8); p.handL = p.handR = 0.12 + 0.7 * try_ + 0.5 * must; p.shake = 0.5 * try_ + 1.3 * must; p.roll += 0.07 * Math.sin(t * 22) * try_; p.long += 0.15 * try_ * Math.sin(t * 22);
  POSE.go(p, { lid: 0.8, low: 0.7, browA: -0.9, pitch: -0.22, bendZ: -0.4, tall: 1.14, hair: 1.15 }, must); p.nose += 0.02 * w * must;
}

/** How it lies: like an open mouth on its back. The striped sock is the brightest thing. Its nose, hair and hands stay away from the opening. */
function lying(p: Pose, c: Cue, k: number, open: number): void {
  const w = Math.sin(c.clock * 6.4), sway = Math.sin(c.clock * 3.2); p.pitch += (-1.42 + 0.03 * w) * k; p.y -= 0.40 * k; p.z += 1.6 * k; p.roll += 0.05 * sway * k; p.bendZ += (-0.10 + 0.05 * w) * k; p.bendX += 0.10 * sway * k; p.jaw += 1.78 * open; p.toe += 0.50 * open; p.sock = open; p.away = k; p.limp = k; p.hair -= p.hair * k; p.eyeUp = 0.35 * k; p.handL *= 1 - k; p.handR *= 1 - k; p.face = 1;
}

/** The sneeze goes the wrong way: up through the shaft. Over it goes. Now it lies there, and its sole hangs open. */
export const FALL = 0.55, RISE = 0.9;
function back(p: Pose, c: Cue): void {
  const { t, len } = c, bang = hold(t, 0, 0.05, 0.22, 0.5), fall = ramp(t, 0.06, FALL), thud = ring(t - FALL, 17, 4.5) * ramp(t, FALL - 0.01, FALL), up = ramp(t, len - RISE, len - 0.12), lie = ramp(t, FALL, FALL + 0.35) * (1 - ramp(t, len - RISE - 0.1, len - RISE + 0.1)), open = ramp(t, FALL - 0.1, FALL + 0.12) * (1 - ramp(t, len - RISE - 0.15, len - RISE + 0.25)), w = Math.sin(t * 6.4);
  p.jaw *= 1 - fall; lying(p, c, fall * (1 - up), open); p.held = 1; p.plug = 0.7; p.red = 0.9; p.nose = 0.95 + 0.04 * w * lie; p.dust = Math.max(0, thud) + 0.6 * bang; p.leaves = 1;
  p.jaw += (0.10 * Math.sin(t * 6.4 - 0.6) * lie + 0.30 * thud) * open; p.pitch -= 0.08 * thud; p.y += 0.7 * hump(t, 0.05, FALL); p.bendZ -= 0.55 * bang; p.tall += 0.2 * bang - 0.06 * Math.abs(thud); p.wild = bang; p.hair += 0.6 * bang; p.flap = 1.2 * bang; p.dizzy = lie;
  POSE.go(p, { lid: 0.05, low: 0.0, eye: 1.12, browY: 0.22, browA: -0.7, gaze: 0, lookX: 0.15 + 0.45 * Math.cos(t * 7), lookY: -0.45 + 0.4 * Math.sin(t * 7) }, 1 - up); if (t > len - 0.3) p.held = 1 - ramp(t, len - 0.3, len - 0.1);
}

/** Something flies into its open sole. Clap! It has to swallow, the thing shoots out of its nose, and that throws it back on its foot. */
export const GULP = 0.12, POP = 0.62, STAND = 1.15;
function hurt(p: Pose, c: Cue): void {
  const { t, len } = c, clap = ramp(t, 0, GULP), pop = ramp(t, POP - 0.03, POP + 0.05), up = ramp(t, POP, STAND), full = hold(t, GULP, GULP + 0.15, POP - 0.05, POP + 0.05), land = ring(t - STAND, 18, 5) * ramp(t, STAND - 0.01, STAND), dazed = hold(t, STAND, STAND + 0.1, len - 0.5, len - 0.1), w = Math.sin(t * 52);
  const worn = p.jaw; p.jaw = worn * up; lying(p, c, 1 - up, 1 - clap); p.face = 1 - ramp(t, STAND, len); p.held = 1 - pop; p.plug = 0.9 * (1 - pop); p.red = 1 - ramp(t, STAND, len - 0.2);
  p.nose = 1 + 0.55 * full + 0.03 * w * full - 0.12 * dazed; p.long += 0.6 * hump(t, POP - 0.02, POP + 0.35); p.gust = 0.7 * hump(t, POP - 0.02, POP + 0.25); p.tall += 0.10 * full + 0.22 * hump(t, POP, STAND) - 0.14 * Math.max(0, land); p.y += 2.6 * hump(t, POP, STAND); p.shake = 1.1 * full; p.wild = full + hump(t, POP, STAND + 0.2); p.hair += 0.7 * hump(t, POP - 0.05, STAND + 0.2); p.dust = Math.max(0, land) + 0.5 * hump(t, 0, 0.2); p.toe += 0.12 * w * full; p.flap = 1.1 * hump(t, POP, STAND);
  POSE.go(p, { lid: 0, low: 0, eye: 1.25, browY: 0.3, browA: -0.6, gaze: 0, lookX: 0, lookY: 0.1, cross: 0.8 }, 1 - ramp(t, STAND - 0.1, STAND)); p.dizzy = dazed; p.roll += 0.12 * Math.sin(t * 8) * dazed + 0.10 * land; p.bendX += 0.35 * Math.sin(t * 8 - 1) * dazed + 0.3 * land; POSE.go(p, { lid: 0.42, low: 0.25, browA: -0.6, gaze: 0, lookX: 0.6 * Math.cos(t * 8), lookY: 0.4 * Math.sin(t * 8) }, dazed);
}

/** It stamps three times, and then it trumpets as loud as it can. It hurts nobody. */
export const TOOT = 0.56;
function angry(p: Pose, c: Cue): void {
  const { t, len } = c, k = clamp(t / len), on = hold(k, 0, 0.07, 0.9, 1), u = clamp((k - 0.04) / 0.42) * 3, n = u % 1, stamping = k > 0.04 && k < 0.46 ? 1 : 0, hop = Math.sin(Math.PI * Math.min(1, n * 1.35)) * stamping, hit = stamping * (n > 0.74 ? 1 - (n - 0.74) / 0.26 : 0), breath = hump(k, 0.44, TOOT + 0.03), toot = hold(k, TOOT, TOOT + 0.04, 0.84, 0.92), w = Math.sin(t * 60);
  p.y += 1.15 * hop; p.pitch += -0.20 * hop + 0.05 * hit - 0.20 * breath - 0.10 * toot; p.tall += 0.08 * hop - 0.15 * hit + 0.10 * breath; p.dust = hit; p.bendX += 0.25 * Math.sin(u * Math.PI) * stamping; p.toe += 0.25 * hop + 0.30 * toot; p.jaw += 0.4 * hit; p.red = on; p.hair += 0.55 * on; p.wild = 0.45 * on + 0.5 * toot; p.handL += 0.75 * on - 0.5 * hit; p.handR += 0.75 * on - 0.5 * hit; p.face = 0.7 * on; p.steam = 0.6 * stamping + 0.4 * breath;
  p.nose += 0.40 * breath + 0.06 * w * toot; p.long += 0.75 * toot + 0.10 * w * toot; p.tipUp = 0.35 * breath + 0.42 * toot; p.flare += 0.7 * stamping + 1.3 * toot; p.shake = 0.7 * toot + 0.4 * hit; p.bendZ -= 0.35 * breath + 0.2 * toot; p.flap = 0.8 * toot; p.steam += 0.8 * toot;
  POSE.go(p, { lid: 0.40, low: 0.38, browA: 0.95, browY: -0.12 }, on); POSE.go(p, { lid: 0.95, low: 0.8, browA: 0.6 }, toot);
}

/** A handkerchief as large as a sail comes with the wind. At last! And now with all its strength. */
export const BLOW = 1.25;
function hanky(p: Pose, c: Cue): void {
  const { t, len } = c, come = ramp(t, 0.05, 0.8), breath = hold(t, 0.8, 1.15, BLOW, BLOW + 0.08), blow = hold(t, BLOW, BLOW + 0.08, len - 0.45, len - 0.25), w = Math.sin(t * 44), n = Math.max(0, Math.sin((t - BLOW) * 9)) * blow;
  p.face = 0.35; p.cloth = come; p.grab = ramp(t, 0.35, 0.8); p.handL = p.handR = 0.9; p.nose = 1.05 + 0.45 * breath - 0.08 * blow + 0.10 * n; p.flare = 0.6 * breath; p.pitch = -0.14 * breath + 0.12 * blow + 0.05 * n; p.bendZ = -0.3 * breath + 0.38 * blow + 0.12 * n; p.tall = 1 + 0.09 * breath - 0.09 * blow; p.shake = 0.9 * blow; p.billow = 0.25 * come + 1.0 * blow + 0.22 * n; p.toe = 0.10 + 0.08 * n; p.red = 0.4; p.blown = 0.7 * blow; p.wild = 0.6 * blow; p.hair = 0.7 + 0.3 * breath; p.flap = 0.8 * n; p.dust = 0.25 * n;
  POSE.go(p, { lid: 0.05, eye: 1.12, browY: 0.22, browA: -0.4, gaze: 0, lookY: 0.1, lookX: 0.2 }, come * (1 - breath)); POSE.go(p, { lid: 1, low: 0.9, browA: 0.45 + 0.1 * w, browY: -0.05 }, Math.max(breath * 0.8, blow));
}

/** The farewell, in seconds. It blows its nose, and for the first time in years the nose is free. The handkerchief becomes a sail, and then somebody knocks. */
export const FAREWELL = { blow: 1.25, hoist: 2.3, free: 2.75, fly: 3.8, land: 5.4, mice: 5.6 } as const;
function out(p: Pose, c: Cue): void {
  const { t } = c, F = FAREWELL, sail = ramp(t, F.hoist, F.hoist + 0.6), ah = hold(t, F.free, F.free + 0.35, F.fly - 0.3, F.fly + 0.1), air = hold(t, F.fly, F.fly + 0.5, F.land - 0.45, F.land), thud = ring(t - F.land, 16, 5) * ramp(t, F.land - 0.01, F.land), w = Math.sin(t * 2.6), who = ramp(t, F.mice, F.mice + 0.3);
  if (t < F.hoist + 0.3) hanky(p, { ...c, len: F.hoist + 0.2 }); p.cloth = ramp(t, 0.05, 0.8); p.grab = ramp(t, 0.35, 0.8); p.sail = sail; p.jaw *= 1 - ramp(t, F.free, F.free + 0.5); p.face = 0.35;
  // Aaah. Leaves, wet earth, and mushrooms!
  p.nose += 0.18 * ah; p.flare += 0.8 * ah; p.tipUp += 0.3 * ah; p.suck = 0.45 * ah; p.tall += 0.10 * ah; p.bendZ -= 0.3 * ah; POSE.go(p, { lid: 0.92, low: 0.5, browY: 0.22, browA: -0.4 }, ah); p.handL = p.handR = 0.9; p.billow = Math.max(p.billow * (1 - sail), sail * (0.55 + 0.35 * air));
  p.y += 1.7 * air + 0.25 * Math.sin(t * 4) * air; p.x += -2.6 * Math.sin(clamp((t - F.fly) / (F.land - F.fly)) * Math.PI * 2) * air; p.roll += 0.12 * w * air; p.bendX += 0.25 * w * air; p.toe += 0.25 * air; p.tall -= 0.10 * Math.max(0, thud); p.dust = Math.max(0, thud); p.blown = 0.5 * air; POSE.go(p, { lid: 0.02, eye: 1.2, browY: 0.28, browA: -0.3, gaze: 0, lookY: -0.4 }, air);
  p.mice = ramp(t, F.mice, F.mice + 1.2); p.flap = -1.2 * who; p.hair -= 0.5 * who; POSE.go(p, { gaze: 0, lookY: 0.95, cross: 0.2, lid: 0.02, eye: 1.15, browY: 0.25, browA: -0.5 }, who); happy(p, ramp(t, F.mice + 1.0, F.mice + 1.4)); p.bendX += 0.12 * Math.sin(t * 5) * who;
}
function happy(p: Pose, much: number): void { POSE.go(p, { lid: 0.16, low: 0.55, eye: 1.08, browA: -0.35, browY: 0.16, gaze: 0.7, lookY: 0.2, red: 0.15 }, much); }

/** The new life: a house with three mice and a sail. */
function friend(p: Pose, c: Cue): void {
  const { t } = c, u = t % SHOW, n = Math.floor(t / SHOW) % 3, s = Math.sin(c.clock * 2.2); p.jaw = 0; p.cloth = 1; p.sail = 1; p.grab = 1; p.billow = 0.55 + 0.15 * Math.sin(c.clock * 1.3); p.handL = p.handR = 0.9; p.mice = 1; p.flap = -1.2; p.hair = 0.12; p.face = 0.35; happy(p, 1); p.bendX += 0.12 * s; p.roll += 0.03 * s;
  if (n === 0) { const k = hold(u, 0.3, 0.5, 1.5, 1.8); p.y += 0.45 * Math.abs(Math.sin(u * 7)) * k; p.toe += 0.18 * Math.abs(Math.sin(u * 7)) * k; p.lid += 0.4 * k; } // It dances with its toe.
  else if (n === 1) { const k = hold(u, 0.3, 0.5, 1.6, 1.9); POSE.go(p, { gaze: 0, lookY: 0.95, lid: 0.02 }, k); p.bendX += 0.16 * Math.sin(u * 5) * k; } // Is everybody at home?
  else { const h = hold(u, 0.3, 0.9, 1.15, 1.2), a = hold(u, 1.2, 1.24, 1.42, 1.6); p.nose += 0.28 * h - 0.05 * a; p.flare += 0.7 * h; p.long += 0.35 * a; p.pitch += -0.08 * h + 0.10 * a; p.duck = hold(u, 0.8, 1.0, 1.6, 1.9); POSE.go(p, { lid: 0.95, low: 0.7, browA: -0.7 }, Math.max(h, a)); p.gust = 0.25 * a; } // Ha... ha... tschi. The mice know that already.
}

function intro(p: Pose, c: Cue): void { // It comes hopping out of the wood, nose first.
  const { t, len } = c, k = clamp(t / len), go = 1 - ramp(k, 0, 0.72), hop = Math.abs(Math.sin(k / 0.72 * Math.PI * 3)) * (k < 0.72 ? 1 : 0), land = k > 0.72 ? Math.exp(-(k - 0.72) * len * 8) : 0; p.x = 9 * go; p.z = -5 * go; p.y = 1.3 * hop; p.pitch = 0.16 * hop; p.tall += 0.06 * hop - 0.14 * land; p.dust = land + (hop < 0.2 && k < 0.7 ? 0.5 : 0); p.hair = 0.62 + 0.3 * hop; p.yaw = -0.4 * go; p.nose += 0.12 * ring((k - 0.72) * len, 22, 4);
}

const INTO: Record<string, number> = { idle: 0.35, sniff: 0.14, sneeze: 0.03, plug: 0.1, back: 0.09, hanky: 0.2, intro: 0.01, hurt: 0.03, angry: 0.12, out: 0.2, friend: 0.4 };
export const intoTime = (act: string): number => INTO[act] ?? 0.25;
export function poseAct(p: Pose, act: string, c: Cue): void {
  POSE.reset(p); rest(p, c);
  switch (act) {
    case "intro": intro(p, c); break; case "sniff": case "sign": sniff(p, c); break; case "sneeze": case "attack": sneeze(p, c); break; case "plug": plug(p, c); break; case "back": case "open": back(p, c); break; case "hanky": hanky(p, c); break; case "hurt": hurt(p, c); return; case "angry": angry(p, c); break; case "out": out(p, c); return; case "friend": friend(p, c); return;
    default: if (c.free > 0.99) idle(p, c); else if (c.free > 0.01) { POSE.copy(SHOWN, p); idle(SHOWN, c); POSE.blend(p, p, SHOWN, c.free); }
  }
  react(p, act, c);
}

/** What the player's things do, on top of any act. `wrong` falls from 1 to 0 in the rules. */
function react(p: Pose, act: string, c: Cue): void {
  if (c.wrong < 0.01) return; const k = 1 - c.wrong, t = c.clock, much = act === "idle" ? 1 : 0.3, on = hold(k, 0, 0.1, 0.85, 1) * much;
  if (c.react === 1) { // A wheel. A boot can do only one thing with it: kick!
    const wind = hold(k, 0.05, 0.28, 0.34, 0.42) * much, kick = hold(k, 0.36, 0.42, 0.56, 0.74) * much, proud = hold(k, 0.66, 0.76, 0.9, 1) * much; p.pitch += 0.30 * wind - 0.42 * kick; p.z -= 0.6 * wind; p.y += 0.9 * kick; p.toe += 0.3 * kick; p.bendZ += 0.35 * wind - 0.4 * kick; POSE.go(p, { lid: 0.35, low: 0.4, browA: 0.6 }, wind); POSE.go(p, { lid: 0.02, eye: 1.15, browY: 0.2 }, kick); p.jaw += 0.4 * kick; p.tipUp += 0.4 * proud; POSE.go(p, { lid: 0.8, low: 0.4, browY: 0.15 }, proud);
  } else if (c.react === 2) { // Something that shines. Who is that with the enormous nose?
    const see = hold(k, 0.05, 0.16, 0.5, 0.6) * much, pose_ = hold(k, 0.52, 0.62, 0.86, 1) * much; p.z += 0.5 * see; p.pitch += 0.14 * see; POSE.go(p, { lid: 0.02, eye: 1.18, cross: 0.6, browY: 0.25, browA: -0.6 }, see); p.nose += 0.15 * see; p.yaw += 0.35 * Math.sin(k * 26) * pose_; p.handR += 0.8 * pose_; p.tipUp += 0.3 * pose_; POSE.go(p, { lid: 0.6, low: 0.45, browA: -0.3, browY: 0.15 }, pose_);
  } else if (c.react === 3) { // Hot sole! It hops, and it blows with its nose.
    const f = Math.abs(Math.sin(t * 9)); p.y += 0.85 * f * on; p.roll += 0.14 * Math.sin(t * 9) * on; p.toe += 0.25 * f * on; p.wild += 0.4 * on; p.steam += 0.8 * on; p.tipUp -= 0.45 * on; p.red = Math.max(p.red, 0.7 * on); p.handL += 0.6 * on; p.handR += 0.6 * on; POSE.go(p, { lid: 0.02, low: 0, eye: 1.15, browA: -0.8, browY: 0.2, gaze: 0, lookY: -0.8 }, on);
  } else if (c.react === 4) { // Bonk, on the nose. It is flat, and then it is not.
    const flat = hold(k, 0, 0.03, 0.30, 0.36) * much, boing = ring((k - 0.34) * 1.8, 20, 4) * ramp(k, 0.33, 0.35) * much; p.long -= 0.55 * flat; p.nose += 0.28 * flat + 0.18 * boing; p.long += 0.30 * boing; p.tall -= 0.12 * flat; p.red = Math.max(p.red, on); POSE.go(p, { cross: 1, gaze: 0, lookY: -0.4, lid: 0.05, browA: -0.6, browY: 0.2 }, on); p.dizzy = Math.max(p.dizzy, 0.8 * hold(k, 0.36, 0.45, 0.8, 0.95) * much);
  } else if (c.react === 5) { // A star tickles in the nose. Ti-ti-ti... pff.
    const tick = hold(k, 0.04, 0.14, 0.60, 0.66) * much, pff = hold(k, 0.64, 0.68, 0.78, 0.9) * much, w = Math.sin(t * 34); p.nose += 0.05 * w * tick + 0.25 * tick; p.flare += (0.6 + 0.5 * w) * tick; p.tipUp += 0.25 * Math.sin(t * 17) * tick; p.roll += 0.05 * Math.sin(t * 17) * tick; POSE.go(p, { cross: 0.8, lid: 0.5, low: 0.45, browA: -0.7, browY: 0.15 }, tick); p.long += 0.5 * pff; p.steam += 2.2 * pff; p.pitch += 0.14 * pff; POSE.go(p, { lid: 1, low: 0.8 }, pff);
  } else if (c.react === 6) { // Water. Its hair turns into curls! It is shocked, and then it likes them.
    const wet = hold(k, 0, 0.05, 0.16, 0.24) * much, shock = hold(k, 0.18, 0.26, 0.48, 0.56) * much, like = hold(k, 0.52, 0.62, 0.88, 1) * much; p.curl = Math.max(p.curl, ramp(k, 0.04, 0.22) * (1 - ramp(k, 0.9, 1)) * Math.max(much, 0.6)); POSE.go(p, { lid: 0.95, low: 0.9, browA: 0.4 }, wet); p.hair += 0.15 * shock - 0.2 * wet; POSE.go(p, { lid: 0, eye: 1.2, gaze: 0, lookY: 0.95, browY: 0.3, browA: -0.6 }, shock); p.bendX += 0.35 * Math.sin(k * 40) * like; p.roll += 0.05 * Math.sin(k * 40) * like; p.handR += 0.7 * like; POSE.go(p, { lid: 0.62, low: 0.45, browY: 0.18, browA: -0.3 }, like);
  }
}
