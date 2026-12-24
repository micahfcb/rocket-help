/**
 * How the pot on hen's legs acts. Pure numbers: an act and its clock go in, one pose comes out. No drawing here.
 *
 * Who it is: a pot that cooks as other hens lay eggs, with much noise and very proud. It is hot-headed, and everything boils over.
 * All its courage comes from the little fire under its bottom. Without it, it is a poor cold thing that shivers until its hat falls off.
 *
 * Yaw turns it to the right (+). Pitch + tips it forward, so that one looks into the soup.
 */
import { channels, clamp, hold, hump, over, ramp, ring, snap } from "./boss-kit.ts";

const START = {
  x: 0, /** The height of the belly. 0 stands, - squats. */ y: 0, z: 0, face: 0.6, yaw: 0, pitch: 0, roll: 0, tall: 1, shake: 0,
  /** The feet: how far apart, up, and forward. Toes bend up. Knees: 1 = they knock together. */ wide: 0, upL: 0, upR: 0, onL: 0, onR: 0, toeL: 0, toeR: 0, knock: 0,
  /** The lid: up from the rim, open in front, sideways, away on the ground, turned. */ lidUp: 0, lidOpen: 0, lidRoll: 0, off: 0, wobble: 0, /** The lid slips over the rim, down to the eyes. */ cap: 0,
  /** The fire: 1 burns. How red the belly is, ice on the iron, steam from the lid, steam from below, the soup boils over. */ fire: 1, hot: 0.35, frost: 0, steam: 0.15, hiss: 0, boil: 0, /** Iron without fire is gray. */ gray: 0, /** Soup flies out of the opening. */ splash: 0,
  /** The last party: the wooden spoon is in the soup, how fast it turns, the children come one after the other, and they have a bowl. */ spoon: 0, stir: 0, kids: 0, dish: 0,
  lid: 0.24, low: 0.12, tilt: 0, lookX: 0, lookY: 0, gaze: 1, cross: 0, eye: 1, browY: 0, browA: 0.15, /** Half beak open. */ beak: 0,
  /** Handles as wings: 0 rest, 1 up, - pressed on the belly. */ wingL: 0, wingR: 0,
  /** Marks on the ground, their countdown, and the flight of the three dumplings in seconds (below 0: still in the pot). */ mark: 0, near: 0, fly: -1, dust: 0,
};
export const POSE = channels(START);
export type Pose = typeof START;
const SHOWN = POSE.fresh();
export type Cue = { t: number; len: number; clock: number; stage: number; show: number; side: number; /** Water on the fire, 0 to 1. */ wet: number; react: number; wrong: number; free: number };

/** The water boils: the lid never sits still. */
const rattle = (c: Cue, fast: number): number => Math.abs(Math.sin(c.clock * fast)) * (0.55 + 0.45 * Math.sin(c.clock * fast * 0.37));
function rest(p: Pose, c: Cue): void {
  const w = c.clock * 2.1, b = Math.sin(w), r = rattle(c, 13); p.y = 0.05 * b; p.tall = 1 + 0.012 * b; p.lidUp = 0.05 * r; p.lidRoll = 0.02 * Math.sin(c.clock * 13); p.roll = 0.025 * Math.sin(w * 0.5); p.wingL = 0.08 * b; p.wingR = 0.08 * Math.sin(w - 0.4); p.fire = 1 - 0.75 * c.wet; p.hot = 0.35 * p.fire; p.hiss = c.wet;
}

/** Three little shows. */
export const SHOW = 2.4;
function idle(p: Pose, c: Cue): void {
  const t = c.t % SHOW;
  switch ((c.show + Math.floor(c.t / SHOW)) % 3) {
    case 0: { // It scratches in the earth like a hen, and looks what is there. One time for each foot is enough for a cook.
      const k = hold(t, 0.05, 0.3, 1.2, 1.4), s = Math.max(0, Math.sin((t - 0.25) * 12)) * k, f = Math.cos((t - 0.25) * 12); p.upR = 0.35 * k + 0.35 * s; p.onR = 0.45 * f * k; p.toeR = 0.5 * k; p.roll -= 0.12 * k; p.x -= 0.25 * k; p.dust = s; p.wingL += 0.5 * k; p.wingR += 0.4 * k; p.y += 0.10 * k; const look = hold(t, 1.35, 1.5, 2.05, 2.3); p.pitch += 0.32 * look; p.y -= 0.4 * look; POSE.go(p, { gaze: 0, lookY: -0.8, cross: 0.5, lid: 0.05, browY: 0.12, browA: -0.2 }, look); p.beak = 0.5 * look; break;
    }
    case 1: { // It opens its hat a little and smells its soup. Mmmh. Nobody cooks like that.
      const k = hold(t, 0.1, 0.4, 1.0, 1.15), clap = ring(t - 1.15, 24, 6), mm = hold(t, 1.2, 1.4, 2.0, 2.3); p.lidOpen = 0.42 * k + 0.08 * Math.max(0, clap); p.steam += 0.8 * k; POSE.go(p, { gaze: 0, lookY: 0.95, lid: 0.02, browY: 0.10, browA: -0.3 }, k); p.pitch -= 0.10 * k; p.tall -= 0.05 * clap; POSE.go(p, { lid: 0.92, low: 0.5, browA: -0.45, browY: 0.12 }, mm); p.beak = 0.35 * Math.abs(Math.sin(t * 13)) * mm; p.roll += 0.07 * Math.sin(t * 6) * mm; p.wingL += 0.35 * mm; p.wingR += 0.35 * mm; break;
    }
    default: { // Cluck, cluck, cluck. It walks on the spot, and its head stays behind at each step.
      const k = hold(t, 0.1, 0.3, 2.0, 2.25), a = t * 7.2, s = Math.sin(a); p.upL = 0.55 * Math.max(0, s) * k; p.upR = 0.55 * Math.max(0, -s) * k; p.toeL = 0.6 * Math.max(0, s) * k; p.toeR = 0.6 * Math.max(0, -s) * k; p.roll += 0.09 * s * k; p.x += 0.14 * s * k; p.z += 0.30 * Math.sin(a * 2) * k; p.pitch += 0.09 * Math.sin(a * 2 + 1) * k; p.beak = 0.75 * Math.max(0, Math.sin(a * 2)) * k; p.lidUp += 0.10 * Math.max(0, Math.sin(a * 2 - 0.6)) * k; p.lookX = 0.7 * Math.sin(t * 3) * k; p.gaze = 1 - k;
    }
  }
}

/** Like a hen that lays an egg: it goes down, presses, and gets red. The lid dances, and three marks show where it will rain. */
export const LOCK = 0.62;
function sign(p: Pose, c: Cue): void {
  const { t, len } = c, k = clamp(t / len), down = ramp(k, 0.0, 0.25), press = ramp(k, 0.15, 0.95), pulse = Math.sin(t * 9) * 0.5 + 0.5, w = Math.sin(t * 47), r = rattle(c, 19 + 9 * press);
  p.face = 1; p.y = -0.95 * down - 0.12 * pulse * press; p.wide = 0.35 * down; p.tall = 1 - 0.05 * down - 0.05 * press; p.shake = 0.25 + 1.1 * press * press; p.lidUp = (0.10 + 0.42 * press) * r; p.lidRoll = 0.14 * press * Math.sin(t * 31); p.lidOpen = 0.12 * press * r; p.fire = (1 + 0.55 * press) * (1 - 0.75 * c.wet); p.hot = 0.35 + 0.65 * press; p.steam = 0.3 + 1.2 * press; p.boil = press; p.pitch = -0.06 * press; p.mark = ramp(k, 0.10, 0.25); p.near = k;
  p.wingL = p.wingR = 0.25 * down + 0.75 * press + 0.10 * w * press; POSE.go(p, { lid: 0.42, low: 0.46, browA: 0.95, browY: -0.08, eye: 1.06 }, down); p.lid += 0.12 * pulse * press; p.beak = 0.12 + 0.12 * Math.abs(w) * press;
}

/** Tock! The hat flies, and three dumplings fly in a high bow. The rules hit when a dumpling lands: `LANDS`, in seconds. */
export const LAUNCH = 0.14, LANDS = [1.06, 1.20, 1.34] as const;
function toss(p: Pose, c: Cue): void {
  const { t, len } = c, before = 1 - ramp(t, LAUNCH - 0.06, LAUNCH), up = snap(t, LAUNCH - 0.05, LAUNCH + 0.16), back_ = 0.98, high = t < LAUNCH ? 0 : t < back_ ? Math.sin(Math.PI * clamp((t - LAUNCH) / (back_ - LAUNCH))) : 0, clap = ring(t - back_, 22, 5) * (t > back_ ? 1 : 0), end = ramp(t, len - 0.4, len), proud = hold(t, 1.05, 1.2, len - 0.3, len);
  POSE.go(p, { y: -1.1, tall: 0.88, wide: 0.35, shake: 1.2, lid: 0.95, low: 0.8, browA: 0.95, wingL: 1, wingR: 1, hot: 1 }, before); const jump = hump(t, LAUNCH - 0.02, LAUNCH + 0.5); p.y += 1.35 * jump * (1 - before) - 0.25 * Math.max(0, clap); p.tall += 0.14 * up * (1 - ramp(t, 0.2, 0.6)) - 0.09 * Math.max(0, clap); p.upL = p.upR = 0.55 * jump; p.toeL = p.toeR = -0.5 * jump; p.dust = hold(t, LAUNCH - 0.04, LAUNCH, LAUNCH + 0.08, LAUNCH + 0.2) + 0.8 * hump(t, 0.6, 0.75);
  p.lidUp = 2.5 * high + 0.1 * Math.abs(clap); p.lidRoll = 0.5 * Math.sin((t - LAUNCH) * 9) * high; p.lidOpen = 0.35 * high; p.steam = 1.6 * hold(t, LAUNCH, LAUNCH + 0.04, 0.5, 0.9); p.boil = 1 - ramp(t, 0.1, 0.7); p.hot = Math.max(p.hot, 1 - ramp(t, 0.2, 1.2)); p.fire = (1.5 - 0.5 * ramp(t, 0.2, 1)) * (1 - 0.75 * c.wet); p.fly = t - LAUNCH; p.mark = 1 - end; p.near = 1 + clamp((t - LAUNCH) / (LANDS[0] - LAUNCH)); p.face = 1 - end * 0.4;
  p.wingL = p.wingR = Math.max(p.wingL, (0.9 + 0.4 * Math.sin(t * 24)) * (up - ramp(t, 0.6, 0.9))); POSE.go(p, { lid: 0, low: 0, eye: 1.18, browY: 0.22, browA: -0.1, gaze: 0, lookY: 0.95, beak: 1 }, up * (1 - ramp(t, back_ - 0.1, back_))); POSE.go(p, { lid: 0.62, low: 0.5, browA: -0.3, browY: 0.12, beak: 0.3 }, proud);
}

/** Psshh. The fire is out. First it does not believe it. Then the cold comes up from its feet. */
export const SHOCK = 0.55;
function cold(p: Pose, c: Cue): void {
  const { t, len } = c, oh = hold(t, 0, 0.08, SHOCK, SHOCK + 0.2), brr = ramp(t, SHOCK, SHOCK + 0.35), slip = ramp(t, len - 0.7, len), w = Math.sin(t * 58), w2 = Math.sin(t * 41);
  p.fire = 1 - ramp(t, 0, 0.12); p.hot = 0.35 * (1 - ramp(t, 0, 0.2)); p.gray = ramp(t, 0.02, 0.26); p.hiss = 2 * hold(t, 0, 0.03, 0.4, 0.8); p.y += 0.55 * hump(t, 0, 0.30) + 0.30 * oh; const leg = hold(t, 0.05, 0.20, SHOCK + 0.05, SHOCK + 0.25); p.upR = 1.25 * leg; p.onR = 0.55 * leg; p.toeR = 0.9 * leg; p.roll += 0.20 * leg; p.x -= 0.45 * leg; p.pitch += 0.20 * oh; p.wingL += 1.1 * oh; p.wingR += 1.1 * oh; p.steam = 0.15 * (1 - brr); POSE.go(p, { gaze: 0, lookY: -1.3, lookX: 0.25, lid: 0.10, low: 0, eye: 1.2, browY: 0.28, browA: -0.8, beak: 0.9 }, oh);
  chill(p, c, brr); p.lidUp = 0.04 + 0.55 * oh + (0.34 + 0.05 * Math.abs(w2)) * brr; p.lidRoll = 0.07 * w2 * brr + (0.24 * brr + 0.10 * slip) * c.side; p.lidOpen = 0; p.shake += 0.3 * slip; p.beak = Math.max(p.beak, 0.45 * Math.abs(w) * brr);
}
/** Knees together, handles around the belly, small and pale. */
function chill(p: Pose, c: Cue, k: number): void {
  p.gray = Math.max(p.gray, k); const w = Math.sin(c.clock * 58); POSE.go(p, { knock: 1, wide: -0.42, wingL: -1, wingR: -1, frost: 1, y: -0.95, tall: 0.92, face: 0.9 }, k); p.shake = 1.1 * k; p.roll += 0.03 * w * k; POSE.go(p, { lid: 0.40, low: 0.30, browA: -0.95, browY: 0.12, gaze: 0.6, lookY: 0, eye: 1.02 }, k);
}

/** Its hat slides off and rolls away. It tips forward, and everybody sees the soup. */
export const DROP = 0.55, LIGHT = 1.15;
function open(p: Pose, c: Cue): void {
  const { t, len } = c, tip = over(t, 0.12, DROP + 0.1, 1.2), back_ = ramp(t, len - LIGHT, len - LIGHT + 0.45), k = tip * (1 - back_), spark = t - (len - LIGHT), hop = hump(t, len - LIGHT + 0.05, len - 0.55), sway = Math.sin(t * 3.1), still = 1 - ramp(t, 0, 0.3), shut = ramp(t, len - 0.75, len - 0.22), clap = ring(t - len + 0.2, 24, 7);
  p.fire = ramp(spark, 0, 0.3) + 0.6 * hump(spark, 0, 0.5); p.hot = 0.5 * ramp(spark, 0, 0.6); chill(p, c, 1 - back_); p.shake *= 0.45; p.face = 1; p.pitch = 0.92 * k + 0.05 * sway * k; p.roll = 0.10 * Math.sin(t * 2.3) * k; p.y = -0.85 * k + 0.9 * hop - 0.95 * still; p.z = -0.5 * k; p.wide = 0.15 * k - 0.42 * still; p.knock = 0.35 * k + 0.65 * still; p.wingL = p.wingR = -0.55 * k + 1.0 * hop - 0.6 * still; p.upL = p.upR = 0.5 * hop;
  p.off = ramp(t, 0.0, DROP) * (1 - shut); p.wobble = ring(Math.max(0, t - DROP), 15, 1.6) * (t > DROP ? 1 : 0); p.lidUp = 0.9 * hump(t, len - 0.75, len - 0.18) + 0.08 * Math.abs(clap) + 0.40 * still; p.lidRoll = 0.34 * c.side * still; p.dust = 0.6 * hump(t, DROP - 0.05, DROP + 0.12); p.steam = 0.35 * k;
  POSE.go(p, { lid: 0.34, low: 0.2, eye: 1.08, gaze: 0, lookX: 0.5 * sway, lookY: 0.75, browA: -0.95, browY: 0.16 }, k); p.beak = 0.25 * Math.abs(Math.sin(t * 47)) * k; POSE.go(p, { lid: 0, eye: 1.2, browY: 0.25, gaze: 0, lookY: -0.8, beak: 0.9 }, hop);
}

/** The way it stands when it is open: tipped forward, without its hat. */
const TIPPED: Partial<Pose> = { pitch: 0.92, y: -0.85, z: -0.5, wide: 0.15, knock: 0.35, wingL: -0.55, wingR: -0.55, off: 1, frost: 1, gray: 1, fire: 0, hot: 0, face: 1, lid: 0.34, low: 0.2, eye: 1.08, browA: -0.95, browY: 0.16, gaze: 0, lookY: 0.75, lidUp: 0, tall: 0.92 };

/** Plop! Something falls into the soup. It has to swallow it: gulp. That is so hot that the fire lights again, and its hat comes back, but over its eyes. */
export const SPLASH = 0.04, GULP = 0.55, BURP = 1.0, CAP = 1.30;
function hurt(p: Pose, c: Cue): void {
  const { t, len } = c, up = over(t, 0.16, 0.55, 1.4), full = hold(t, GULP - 0.1, GULP + 0.1, BURP - 0.06, BURP), burp = hold(t, BURP - 0.02, BURP + 0.05, BURP + 0.25, BURP + 0.45), cap = ramp(t, BURP + 0.02, CAP), bonk = ring(t - CAP, 21, 5) * (t > CAP ? 1 : 0), blind = hold(t, CAP - 0.05, CAP, len - 0.55, len - 0.40), free_ = ramp(t, len - 0.5, len - 0.3), w = Math.sin(t * 55);
  p.face = 0.8; POSE.go(p, TIPPED, 1 - clamp(up)); p.pitch -= 0.18 * (clamp(up) - up) + 0.24 * hump(t, 0, 0.2); p.splash = hold(t, SPLASH, SPLASH + 0.04, SPLASH + 0.14, SPLASH + 0.22); p.off = 1 - cap; p.frost = 1 - ramp(t, GULP, BURP); p.gray = 1 - ramp(t, GULP + 0.1, BURP); p.hot = ramp(t, GULP + 0.1, BURP) * (1 - 0.65 * ramp(t, BURP, len)); p.fire = ramp(t, BURP - 0.1, BURP + 0.05) * (1 + 0.8 * burp);
  p.tall += 0.10 * hump(t, 0.3, GULP) - 0.16 * full + 0.20 * burp - 0.10 * bonk; p.y += -0.55 * full + 0.9 * burp - 0.35 * blind; p.shake = 0.9 * full + 0.5 * burp; p.wingL = p.wingR = (p.wingL + 0.9 * burp) * 1 - 0.5 * full + 0.35 * blind; p.upL = p.upR = 0.4 * burp; p.steam = 2.4 * burp + 0.15; p.boil = burp; p.pitch -= 0.26 * burp; p.dust = 0.7 * Math.max(0, bonk);
  POSE.go(p, { lid: 0, low: 0, eye: 1.25, browY: 0.3, browA: -0.6, gaze: 0, lookX: 0, lookY: 0.9, beak: 0.9 }, hold(t, 0, 0.05, 0.4, 0.5)); POSE.go(p, { lid: 0.7, low: 0.8, browA: 0.4, gaze: 0, lookY: -0.4, beak: 0.02, cross: 0.8, eye: 1.05 }, full); POSE.go(p, { lid: 0.95, low: 0.7, beak: 1.2, browA: -0.3 }, burp);
  // The hat sits too low. It feels around with its handles, and then it pushes the hat up.
  p.lidUp += 1.7 * hump(t, BURP + 0.12, CAP + 0.04) - 0.27 * blind + 0.55 * hump(t, len - 0.5, len - 0.15); p.cap = blind; p.lidOpen -= 0.07 * blind; p.lidRoll += 0.06 * Math.sin(t * 9) * blind; p.roll += 0.12 * Math.sin(t * 8) * blind; p.x += 0.35 * Math.sin(t * 8 - 0.6) * blind; p.wingL += 0.5 * Math.sin(t * 11) * blind + 0.7 * hump(t, len - 0.55, len - 0.2); p.wingR += 0.5 * Math.sin(t * 11 + 2) * blind + 0.7 * hump(t, len - 0.55, len - 0.2); p.beak += 0.3 * Math.abs(Math.sin(t * 9)) * blind; POSE.go(p, { lid: 0.62, low: 0.3, browA: -0.2, browY: -0.22 }, blind); POSE.go(p, { lid: 0.1, eye: 1.08, browY: 0.12 }, free_ * (1 - ramp(t, len - 0.15, len))); p.shake += 0 * w;
}

/** It boils over. It stamps, beats its wings, and whistles like a kettle. It hurts nobody. */
export const WHISTLE = 0.52;
function angry(p: Pose, c: Cue): void {
  const { t, len } = c, k = clamp(t / len), on = hold(k, 0, 0.08, 0.90, 1), stamp = hold(k, 0.04, 0.08, 0.44, 0.48), a = t * 15, s = Math.sin(a), breath = hump(k, 0.42, WHISTLE + 0.03), blow = hold(k, WHISTLE, WHISTLE + 0.04, 0.84, 0.92), w = Math.sin(t * 60), hit = Math.abs(Math.cos(a)) ** 6 * stamp;
  p.face = 0.8 * on; p.upL = 0.95 * Math.max(0, s) * stamp; p.upR = 0.95 * Math.max(0, -s) * stamp; p.toeL = 0.7 * Math.max(0, s) * stamp; p.toeR = 0.7 * Math.max(0, -s) * stamp; p.roll += 0.15 * s * stamp; p.y += 0.28 * Math.abs(s) * stamp - 0.75 * breath + 0.35 * blow; p.wide = 0.25 * on; p.dust = hit + 0.3 * hump(k, WHISTLE - 0.02, WHISTLE + 0.1); p.tall += -0.10 * breath + 0.12 * blow - 0.06 * hit;
  p.hot = 0.35 + 0.65 * on; p.fire = 1 + 0.55 * on + 0.35 * blow; p.boil = on; p.shake = 0.5 * stamp + 1.0 * blow; p.lidUp = (0.10 + 0.30 * on) * rattle(c, 23) + (0.62 + 0.10 * w) * blow; p.lidRoll += 0.12 * Math.sin(t * 29) * on; p.steam = 0.8 * on + 2.4 * blow; p.pitch += 0.10 * stamp - 0.16 * blow; p.wingL = (0.55 + 0.55 * Math.sin(t * 19)) * on + 0.3 * blow; p.wingR = (0.55 + 0.55 * Math.sin(t * 19 + 1.5)) * on + 0.3 * blow;
  POSE.go(p, { lid: 0.40, low: 0.42, browA: 1, browY: -0.10, eye: 1.05 }, on); p.beak = 0.9 * Math.max(0, Math.sin(t * 15)) * stamp; POSE.go(p, { lid: 0.90, low: 0.75, browA: 0.7, beak: 1.25 }, blow);
}

/** So happy that it does not know where to put it. */
function proud(p: Pose, c: Cue, k: number): void {
  POSE.go(p, { lid: 0.70, low: 0.62, eye: 1.05, browA: -0.45, browY: 0.20, gaze: 0, lookY: 0.2, wingL: 0.45, wingR: 0.45, hot: 0.45 }, k); p.tall += 0.09 * k; p.pitch -= 0.14 * k; p.beak = Math.max(p.beak, (0.25 + 0.20 * Math.sin(c.clock * 5)) * k);
}

/** The farewell, in seconds. It is hungry for one word all its life. It takes off its hat, three children come and cook, they taste, and they say it: Mmmh! */
export const FAREWELL = { hat: 0.25, come: 0.9, stir: 2.3, pour: 3.5, taste: 4.0, proud: 4.5, dance: 5.4 } as const;
function out(p: Pose, c: Cue): void {
  const { t } = c, F = FAREWELL, shy = 1 - ramp(t, F.come, F.come + 0.6), who = hold(t, F.come, F.come + 0.4, F.stir + 0.2, F.stir + 0.7), tickle = hold(t, F.stir, F.stir + 0.3, F.pour - 0.2, F.pour), wait = hold(t, F.pour, F.pour + 0.2, F.proud - 0.1, F.proud + 0.1), yes = ramp(t, F.proud, F.proud + 0.35), dance = ramp(t, F.dance, F.dance + 0.3);
  p.face = 0.55; p.off = ramp(t, F.hat, F.hat + 0.6); p.lidUp = 0.8 * hump(t, F.hat, F.hat + 0.6); p.lidRoll = 0; p.fire = 0.75; p.hot = 0.2; p.y -= 0.40 * shy; p.knock = 0.5 * shy; p.pitch += 0.12 * shy; p.wingL = -0.4 * shy; p.wingR = -0.4 * shy + 0.8 * hump(t, F.hat - 0.1, F.hat + 0.5);
  POSE.go(p, { lid: 0.45, low: 0.25, browA: -0.9, browY: 0.10, gaze: 0, lookY: -0.7 }, shy); POSE.go(p, { lid: 0.02, low: 0, eye: 1.15, browY: 0.24, browA: -0.4, gaze: 0, lookX: 0.7 * Math.sin(t * 4.2), lookY: -0.5 }, who);
  p.kids = clamp((t - F.come) / 1.3); p.spoon = ramp(t, F.stir - 0.35, F.stir); p.stir = tickle + 0.35 * yes; p.dish = ramp(t, F.pour, F.pour + 0.3); p.steam = 0.35 + 0.3 * tickle; giggle(p, c, tickle);
  POSE.go(p, { lid: 0, low: 0.1, eye: 1.18, browY: 0.28, browA: -0.7, gaze: 0, lookX: -0.8 * c.side, lookY: -0.3, wingL: -0.8, wingR: -0.8, beak: 0.1 }, wait); p.shake = 0.4 * wait; proud(p, c, yes); p.steam += 0.9 * hump(t, F.proud, F.proud + 0.6); cluck(p, c, dance);
}
function giggle(p: Pose, c: Cue, k: number): void { const w = Math.sin(c.clock * 24); p.roll += 0.04 * w * k; p.y += 0.06 * Math.abs(w) * k; POSE.go(p, { lid: 0.62, low: 0.7, browY: 0.16, browA: -0.3, beak: 0.35 + 0.25 * w }, k); }
/** It dances from one foot to the other, slowly, because somebody sits on its rim. */
function cluck(p: Pose, c: Cue, k: number): void { const a = c.clock * 5.2, s = Math.sin(a); p.upL += 0.40 * Math.max(0, s) * k; p.upR += 0.40 * Math.max(0, -s) * k; p.toeL += 0.5 * Math.max(0, s) * k; p.toeR += 0.5 * Math.max(0, -s) * k; p.roll += 0.06 * s * k; p.x += 0.12 * s * k; p.wingL += 0.18 * s * k; p.wingR -= 0.18 * s * k; }

/** The new life: the kitchen of the garden. */
function friend(p: Pose, c: Cue): void {
  const { t } = c, u = t % SHOW, n = Math.floor(t / SHOW) % 3; p.face = 0.55; p.off = 1; p.lidUp = 0; p.kids = 1; p.spoon = 1; p.dish = 1; p.fire = 0.8; p.hot = 0.25; p.stir = 0.5; p.steam = 0.45; POSE.go(p, { lid: 0.18, low: 0.45, browA: -0.35, browY: 0.12 }, 1);
  if (n === 0) { const k = hold(u, 0.2, 0.5, 1.8, 2.2); p.stir = 0.5 + 0.7 * k; giggle(p, c, k); } // The spoon tickles.
  else if (n === 1) { const k = hold(u, 0.2, 0.5, 1.9, 2.3); proud(p, c, k); p.steam += 0.9 * hump(u, 0.4, 1.0); } // Mmmh. They said it again.
  else cluck(p, c, hold(u, 0.1, 0.4, 2.0, 2.35)); // A little dance.
}

function intro(p: Pose, c: Cue): void { // It runs in like a hen that is late, with its hat in the air.
  const { t, len } = c, k = clamp(t / len), go = 1 - ramp(k, 0, 0.72), run = k < 0.72 ? 1 : 0, a = t * 17, s = Math.sin(a), stop = ring((k - 0.72) * len, 15, 5) * (1 - run); p.x = 10 * go; p.z = -5 * go; p.upL = 0.8 * Math.max(0, s) * run; p.upR = 0.8 * Math.max(0, -s) * run; p.onL = 0.7 * Math.cos(a) * run; p.onR = -0.7 * Math.cos(a) * run; p.y += 0.22 * Math.abs(s) * run; p.pitch = 0.18 * run + 0.22 * stop; p.lidUp = 0.35 * Math.abs(Math.sin(a - 0.7)) * run + 0.15 * Math.max(0, stop); p.wingL = p.wingR = (0.6 + 0.5 * s) * run; p.dust = 0.6 * run + Math.max(0, stop); p.beak = 0.7 * Math.abs(Math.sin(a * 0.5)) * run; p.yaw = -0.9 * ramp(go, 0, 0.3); p.steam = 0.7;
}

const INTO: Record<string, number> = { idle: 0.35, sign: 0.14, toss: 0.02, cold: 0.06, open: 0.03, intro: 0.01, hurt: 0.03, angry: 0.12, out: 0.25, friend: 0.4 };
export const intoTime = (act: string): number => INTO[act] ?? 0.25;
export function poseAct(p: Pose, act: string, c: Cue): void {
  POSE.reset(p); rest(p, c);
  switch (act) {
    case "intro": intro(p, c); break; case "sign": sign(p, c); break; case "toss": case "attack": toss(p, c); break; case "cold": cold(p, c); break; case "open": open(p, c); break; case "hurt": hurt(p, c); return; case "angry": angry(p, c); break; case "out": out(p, c); return; case "friend": friend(p, c); return;
    default: if (c.free > 0.99) idle(p, c); else if (c.free > 0.01) { POSE.copy(SHOWN, p); idle(SHOWN, c); POSE.blend(p, p, SHOWN, c.free); }
  }
  react(p, act, c);
}

/** What the player's things do, on top of any act. `wrong` falls from 1 to 0 in the rules. */
function react(p: Pose, act: string, c: Cue): void {
  if (c.wrong < 0.01) return; const k = 1 - c.wrong, t = c.clock, much = act === "idle" ? 1 : 0.3;
  if (c.react === 1) { // A wheel. It is round. So it is an egg! It sits down on it, wiggles, and looks what has come out.
    const sit = hold(k, 0.05, 0.18, 0.56, 0.66) * much, see = hold(k, 0.62, 0.72, 0.88, 1) * much; p.y -= 0.80 * sit; p.wide += 0.30 * sit; p.roll += 0.08 * Math.sin(t * 13) * sit; p.wingL += 0.35 * sit; p.wingR += 0.35 * sit; POSE.go(p, { lid: 0.80, low: 0.55, browY: 0.16, browA: -0.3, beak: 0.2 }, sit); p.y += 0.25 * see; p.pitch += 0.30 * see; p.wide += 0.25 * see; POSE.go(p, { lid: 0.02, low: 0, eye: 1.15, cross: 0.5, gaze: 0, lookY: -1.1, browA: -0.6, browY: 0.22 }, see);
  } else if (c.react === 2) { // Another hen, and such a beautiful one. It puts its hat straight.
    const see = hold(k, 0.04, 0.14, 0.40, 0.50) * much, hat = hold(k, 0.44, 0.56, 0.86, 1) * much; p.pitch += 0.18 * see; p.z += 0.4 * see; POSE.go(p, { lid: 0, eye: 1.18, cross: 0.3, browY: 0.25, browA: -0.4, beak: 0.5 }, see); p.wingL += 0.95 * hat; p.wingR += 0.95 * hat; p.lidRoll += 0.22 * Math.sin(k * 34) * hat; p.lidUp += 0.12 * hat; p.pitch -= 0.10 * hat; p.yaw += 0.30 * Math.sin(k * 17) * hat; POSE.go(p, { lid: 0.62, low: 0.5, browY: 0.18, browA: -0.35 }, hat);
  } else if (c.react === 3) { // More fire? Yes please! Everything dances in the pot.
    const on = hold(k, 0, 0.12, 0.84, 1) * much; p.fire += 0.75 * on; p.hot += 0.5 * on; p.boil = Math.max(p.boil, on); p.lidUp += (0.15 + 0.35 * rattle(c, 21)) * on; p.steam += 0.9 * on; p.y += 0.22 * Math.abs(Math.sin(t * 9)) * on; p.upL += 0.5 * Math.max(0, Math.sin(t * 9)) * on; p.upR += 0.5 * Math.max(0, -Math.sin(t * 9)) * on; p.roll += 0.10 * Math.sin(t * 9) * on; p.wingL += 0.5 * on; p.wingR += 0.5 * on; POSE.go(p, { lid: 0.55, low: 0.62, browY: 0.18, browA: -0.3, beak: 0.6 }, on);
  } else if (c.react === 4) { // A piece of land on the hat. It is dark in here. Hello?
    const down = hold(k, 0, 0.04, 0.60, 0.68) * much, pop = hump(k, 0.62, 0.84) * much, look = Math.sin(k * 24); p.cap = Math.max(p.cap, down); p.lidUp -= 0.27 * down; p.lidOpen -= 0.07 * down; p.tall -= 0.09 * hold(k, 0, 0.03, 0.10, 0.22) * much; p.y -= 0.35 * down; p.yaw += 0.40 * look * down; p.wingL += (0.3 + 0.3 * look) * down; p.wingR += (0.3 - 0.3 * look) * down; POSE.go(p, { lid: 0.55, low: 0.2, browA: -0.2, browY: -0.22, beak: 0.4 }, down); p.lidUp += 0.85 * pop; p.wingL += 0.8 * pop; p.wingR += 0.8 * pop; p.steam += 1.2 * pop; POSE.go(p, { lid: 0, eye: 1.15, browY: 0.2 }, pop);
  } else if (c.react === 5) { // A star on iron: gonnng. All of it is a bell now, even the eyes.
    const g = Math.exp(-k * 3.2) * hold(k, 0, 0.02, 0.8, 1) * much, w = Math.sin(t * 46); p.roll += 0.10 * w * g; p.tall += 0.07 * w * g; p.shake += 3 * g; p.lidUp += 0.22 * Math.abs(w) * g; p.wingL += 0.45 * w * g; p.wingR -= 0.45 * w * g; const on = hold(k, 0, 0.05, 0.75, 0.95) * much; POSE.go(p, { lid: 0.05, low: 0, eye: 1.12, gaze: 0, lookX: 0.8 * Math.cos(t * 13), lookY: 0.8 * Math.sin(t * 13), browA: -0.5, browY: 0.2, beak: 0.5 }, on);
  } else if (c.react === 6) { // Water! Not on the fire! It squats over its fire and holds its handles over it. So one sees what it is afraid of.
    const on = hold(k, 0, 0.10, 0.72, 0.90) * much, whew = hold(k, 0.78, 0.86, 0.94, 1) * much; p.y -= 0.65 * on; p.wide -= 0.30 * on; p.knock += 0.8 * on; p.pitch += 0.16 * on; p.wingL -= 1.0 * on; p.wingR -= 1.0 * on; p.shake += 0.8 * on; p.hiss = Math.max(p.hiss, 0.5 * hold(k, 0, 0.05, 0.3, 0.5) * much); p.fire *= 1 - 0.45 * on; POSE.go(p, { lid: 0.02, low: 0, eye: 1.18, gaze: 0, lookY: -1.2, browA: -0.95, browY: 0.22, beak: 0.7 }, on); POSE.go(p, { lid: 0.8, low: 0.3, beak: 0.4 }, whew);
  }
}
