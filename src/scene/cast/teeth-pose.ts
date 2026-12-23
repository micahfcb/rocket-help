/**
 * How the wind-up teeth act. Pure numbers: an act and its clock go in, one pose comes out. No drawing here.
 *
 * Who they are: a toy that loves to bite. Everything is food, and all food is wonderful. After a bite they must breathe.
 * They have no eyes: the two brass levers are the eyebrows, the whole body looks, and the key on top shows how much power is left.
 *
 * The names of the acts and fields come from the plan of the orange planet. Every field may be missing.
 */
import { channels, clamp, hold, hump, over, ramp, ring, snap } from "./boss-kit.ts";

/** The box is a little higher on the right, as in the drawing. Radians. */
export const REST = { roll: 0.13 };
const START = {
  /** A step from `boss.pos`, and turns: + yaw is to the right, + pitch is down. `look` 1: it turns to the rocket. `lunge` 1: it is at the place where it bites. */
  x: 0, y: 0, z: 0, yaw: 0, pitch: 0, roll: REST.roll, look: 0.6, lunge: 0, tall: 1,
  /** 0 closed, 1 wide. `slide` moves the lower half to the side, `chat` rattles, `wave` runs through the teeth like over piano keys. */
  open: 0, slide: 0, chat: 0, wave: 0,
  /** Eyebrows: angle (+ angry, - worried) and height. */ browL: 0, browR: 0, browY: 0,
  key: 0, gears: 0, /** Tail: 1 curled like a 5, 0 it hangs down. */ curl: 1, wag: 0.3, light: 0, hot: 0, shake: 0, wobble: 0.15, call: 0,
  stone: 0, mark: 0, shut: 0, wind: 0, foam: 0, clean: 0, brush: 0, brushX: 0, brushY: 0, shine0: 0, shine1: 0, shine2: 0, pick: 0, pickX: 0, breath: 0, rinse: 0, gold: 0,
};
export const POSE = channels(START);
export type Pose = typeof START;
const SHOWN = POSE.fresh();

export type Cue = {
  t: number; len: number; clock: number; stage: number; /** The place of the bite stands still. */ locked: boolean; react: number; wrong: number; show: number; /** 1: time for a show. */ free: number; /** The target is left (-1) or right (1). */ side: number;
};

function rest(p: Pose, c: Cue): void {
  const w = c.clock * 2; p.y = 0.10 * Math.sin(w); p.roll += 0.025 * Math.sin(w * 0.5); p.browL = p.browR = -0.05 + 0.05 * Math.sin(w); p.key = c.clock * 1.6; p.gears = c.clock * 1.5; p.wag = 0.3; p.open = 0.02;
}

/** Four little shows. */
export const SHOW = 2.2;
function idle(p: Pose, c: Cue): void {
  const t = c.t % SHOW;
  switch ((c.show + Math.floor(c.t / SHOW)) % 4) {
    case 0: { // It rattles and hops along, like the toy that it is.
      const k = hold(t, 0.05, 0.2, 1.75, 2.0), hop = Math.abs(Math.sin(t * 9.4)); p.chat = k; p.y += 0.42 * hop * k; p.x = 0.7 * Math.sin((t / SHOW) * Math.PI * 2) * k; p.roll += 0.16 * Math.sin(t * 9.4) * k; p.tall -= 0.07 * (1 - hop) * k; p.browL = -0.35 * k * hop; p.browR = -0.35 * k * (1 - hop); p.browY = 0.14 * k * hop; p.key += t * 6 * k; p.wag += 0.7 * k; break;
    }
    case 1: { // It plays its teeth like a piano, and is proud of it.
      const k = hold(t, 0.1, 0.3, 1.6, 1.85), end = hold(t, 1.6, 1.72, 1.95, 2.15); p.wave = k; p.open += 0.20 * k; p.browL += 0.4 * k * Math.sin(t * 11); p.browR -= 0.4 * k * Math.sin(t * 11); p.roll += 0.10 * k * Math.sin(t * 5.5); p.light = 0.5 * k; p.shine1 = hump(t, 1.62, 2.05); p.pitch -= 0.12 * end; p.browY = 0.15 * end; p.open -= 0.02 * end; break;
    }
    case 2: { // The key runs down. It droops... click, click, click, and it is back.
      const low = ramp(t, 0.1, 0.8), up = over(t, 1.45, 1.7, 3), k = low * (1 - up); p.key = c.clock * 1.6 - low * 0.9 - Math.floor(clamp((t - 1.0) / 0.45) * 5.999) * 1.05; p.y -= 0.45 * k; p.pitch += 0.20 * k; p.roll -= 0.22 * k; p.open += 0.28 * k; p.browL = p.browR = -0.45 * k; p.browY = -0.05 * k; p.curl = 1 - 0.75 * k; p.wag *= 1 - k; p.tall += 0.10 * Math.sin(clamp((t - 1.45) / 0.4) * Math.PI); p.shake = 0.3 * hold(t, 1.0, 1.02, 1.42, 1.46); p.chat = hold(t, 1.6, 1.68, 1.95, 2.1); break;
    }
    default: { // There was a fly. Snap. Snap. Snap! Hm, tasty.
      const snaps = [0.35, 0.8, 1.2]; let bite = 0; for (const s of snaps) bite += hold(t, s - 0.25, s - 0.08, s - 0.05, s); const a = t * 5.2; p.look = 0.1; p.yaw = 0.45 * Math.sin(a) * hold(t, 0, 0.2, 1.2, 1.4); p.pitch = -0.25 * Math.cos(a) * hold(t, 0, 0.2, 1.2, 1.4); p.open += 0.55 * bite; p.x = 0.35 * Math.sin(a) * hold(t, 0, 0.2, 1.2, 1.4); p.browL = 0.35 * bite; p.browR = 0.35 * bite;
      const yum = hold(t, 1.35, 1.45, 1.95, 2.15); p.slide = 0.22 * yum * Math.sin(t * 15); p.open += 0.08 * yum * (1 + Math.sin(t * 30)); p.browY = 0.12 * yum; p.browL -= 0.3 * yum; p.browR -= 0.3 * yum;
    }
  }
}

/** It opens wide and breathes in, and everything loose flies toward it. The mark shows where it will bite. */
function sign(p: Pose, c: Cue): void {
  const { t, len } = c, up = over(t, 0.05, 0.4, 1.3), k = clamp(t / len), end = ramp(t, len - 0.35, len - 0.02), w = Math.sin(t * 34);
  p.look = 1; p.open = 0.02 + 0.92 * up + 0.06 * end; p.z = -0.5 * up - 0.7 * end; p.pitch = -0.10 * up; p.roll = REST.roll * (1 - 0.6 * up); p.browL = p.browR = 0.45 * up + 0.2 * end; p.browY = 0.10 * up; p.wind = up * (0.6 + 0.4 * k); p.light = 0.7 * up; p.mark = ramp(t, 0.15, 0.45); p.shut = 0.25 * k; p.key = c.clock * 1.6 + t * t * 4; p.gears = c.clock * 1.5 + t * t * 5; p.shake = 0.15 * up + 0.5 * end; p.curl = 1 - 0.35 * end; p.wag = 0.3 + 0.6 * up; p.wave = 0.25 * up; p.tall += 0.05 * up; p.open += 0.012 * w * end;
}

/** The jaws meet at this part of `bite`. */
export const CLACK = 0.36;
function bite(p: Pose, c: Cue): void {
  const { t, len } = c, k = clamp(t / len), back = ramp(k, 0, 0.14) * (1 - ramp(k, 0.16, 0.24)), go = ramp(k, 0.16, CLACK - 0.02), home = ramp(k, 0.62, 0.98), snap_ = ramp(k, CLACK - 0.09, CLACK), after = (k - CLACK) * len, r = ring(after, 34, 7);
  p.look = 1 - go * 0.6 * (1 - home); p.lunge = go * (1 - home); p.open = Math.max(0, 1.0 + 0.10 * back - 1.1 * snap_) + (after > 0 ? 0.07 * Math.abs(r) : 0); p.z = -0.6 * back; p.roll = REST.roll * home + 0.10 * r; p.pitch = -0.12 * (1 - snap_) + 0.08 * r; p.tall = 1 + 0.10 * go * (1 - snap_) - 0.14 * Math.max(0, r); p.browL = p.browR = 0.6 * (1 - home); p.wind = 1 - go; p.light = 0.7 * (1 - snap_); p.mark = 1 - ramp(k, CLACK - 0.02, CLACK + 0.08); p.shut = 0.25 + 0.75 * ramp(k, 0.10, CLACK); p.shake = after > 0 ? 1.4 * Math.exp(-after * 9) : 0.2; p.key = c.clock * 1.6 + t * 12; p.gears = p.key; p.wave = after > 0 ? 0.8 * Math.exp(-after * 5) : 0; p.wag = 0.8; p.curl = 1 - 0.7 * go * (1 - snap_); p.shine0 = hump(after, 0, 0.22); p.open += 0.25 * home;
}

/** Out of breath. The mouth hangs open, and the gears inside glow. It keeps its place, because everybody aims at it now. */
function gape(p: Pose, c: Cue): void {
  const { t, len } = c, down = over(t, 0, 0.3, 1.6), wake = ramp(t, len - 0.35, len), k = down * (1 - wake), pant = Math.sin(c.clock * 11);
  POSE.go(p, { open: 0.80, roll: 0.03, pitch: -0.06, look: 0.25, browL: -0.45, browR: -0.45, browY: -0.02, light: 1, curl: 0.35, wag: 0.1, y: -0.12, x: 0 }, k); p.open += 0.07 * pant * k; p.y += 0.04 * pant * k; p.tall += 0.02 * pant * k; p.breath = k * (pant > 0.2 ? 1 : 0); p.key = c.clock * 0.6; p.gears = c.clock * 5; p.call = 0.5 * k; p.wobble = 0.5; p.open = p.open * (1 - wake) + 0.1 * wake; p.chat = 0.6 * wake;
}

/** A stone keeps it open. It pulls and pulls. */
function jam(p: Pose, c: Cue): void {
  const { t, len } = c, in_ = snap(t, 0, 0.12), hit = Math.exp(-t * 7), out_ = ramp(t, len - 0.30, len - 0.08), k = 1 - out_, pull = Math.max(0, Math.sin(t * 5.2)) * k, w = Math.sin(t * 47);
  p.stone = in_ * k; POSE.go(p, { open: 0.92, roll: 0.02, pitch: -0.05, look: 0.2, browL: -0.55, browR: -0.55, browY: 0.12, light: 1, curl: 0.6, wag: 0.5, x: 0 }, k); p.open += (-0.035 * pull * (1 + 0.5 * w)) * k; p.shake = 1.0 * hit + 0.35 * pull; p.browL += 0.5 * pull; p.browR += 0.5 * pull; p.tall -= 0.05 * pull; p.key = c.clock * 0.2 + 0.25 * Math.floor(t * 3) + 0.05 * w * pull; p.gears = 0.10 * w * pull; p.wobble = 1; p.call = k; p.z = -0.5 * hit; p.slide = 0.05 * w * pull; p.chat = 0;
  // Crack: the stone breaks, and it chews on the rest.
  const chew = hump(t, len - 0.26, len); p.open = p.open * (1 - out_) + 0.15 * chew; p.wave = 0.7 * chew;
}

/** Gum! It cannot stop. */
function chew(p: Pose, c: Cue, k = 1): void {
  const w = c.clock * 8.2, s = Math.sin(w), o = Math.max(0, Math.cos(w)); p.slide += 0.30 * s * k; p.open += (0.22 * o + 0.03) * k; p.roll += 0.07 * s * k; p.y += 0.06 * Math.sin(w * 2) * k; p.browL += (-0.20 - 0.30 * s) * k; p.browR += (-0.20 + 0.30 * s) * k; p.browY += 0.08 * k; p.look *= 1 - 0.6 * k; p.pitch -= 0.06 * k; p.wag += 0.4 * k; p.wave += 0.25 * k;
}

/** The bad tooth jumps out. */
export const POP = 0.22;
function hurt(p: Pose, c: Cue): void {
  const { t, len } = c, a = ramp(t, 0, POP - 0.04) * (1 - ramp(t, POP, POP + 0.05)), j = t - POP, hop = hump(t, POP, POP + 0.55), scared = hold(t, POP, POP + 0.08, POP + 0.75, POP + 0.95), feel = hold(t, POP + 0.9, POP + 1.05, len - 0.2, len);
  p.look = 0.3; p.tall = 1 - 0.18 * a + 0.12 * hop; p.open = 0.05 * a + 0.55 * hump(t, POP, POP + 0.35); p.y += 0.9 * hop - 0.15 * a; p.roll += 0.45 * ring(j, 13, 3.2); p.shake = 1.2 * a + 0.4 * scared; p.browL = p.browR = -0.7 * scared + 0.4 * a; p.browY = 0.28 * scared; p.key = c.clock * 1.6 + Math.max(0, j) * 14; p.chat = 0.9 * hold(t, POP + 0.35, POP + 0.42, POP + 0.8, POP + 0.95); p.curl = 1 - 0.8 * hop; p.wag = 0.3 + scared; p.wobble = 1.5 * a;
  // Air comes through the hole. Fweee. Oh, that is a nice sound.
  p.breath = feel; p.browL += -0.35 * feel; p.browR += 0.30 * feel; p.roll += -0.18 * feel; p.pitch -= 0.08 * feel; p.open += 0.03 * feel;
}

/** Seconds of the exit. `boss.pos` stands still. */
export const FAREWELL = { brush: 0.7, scrub: 1.3, stop: 4.1, rinse: 4.3, gold: 4.9, grin: 6.0, sleep: 6.9 };
function out(p: Pose, c: Cue): void {
  const { t } = c, F = FAREWELL, shy = 1 - ramp(t, F.scrub - 0.2, F.scrub + 0.2), rub = hold(t, F.scrub - 0.1, F.scrub + 0.15, F.stop - 0.1, F.stop + 0.1), s = t * 11, half = Math.sin((t - F.scrub) * 2.3);
  p.look = 0; p.browL = p.browR = -0.6 * shy; p.pitch = 0.10 * shy; p.wag = 0.15 * shy;
  // What is that? It tickles. More!
  p.brush = hold(t, F.brush, F.scrub, F.stop, F.stop + 0.45); p.brushX = (0.95 * Math.sin((t - F.scrub) * 2.3) + 0.35 * Math.sin(s)) * rub; p.brushY = (0.42 * Math.sign(Math.sin((t - F.scrub) * 1.15 + 0.4)) * ramp(Math.abs(Math.sin((t - F.scrub) * 1.15 + 0.4)), 0, 0.35) + 0.10 * Math.cos(s * 2)) * rub; p.foam = ramp(t, F.scrub + 0.1, F.stop - 0.7) * (1 - ramp(t, F.rinse, F.rinse + 0.5)); const giggle = rub * ramp(t, F.scrub + 0.5, F.scrub + 1); p.roll += 0.07 * Math.sin(s) * rub; p.x = 0.10 * Math.sin(s) * rub + 0.12 * half * rub; p.chat = 0.35 * giggle; p.browL += (-0.25 + 0.3 * Math.sin(t * 9)) * giggle; p.browR += (-0.25 - 0.3 * Math.sin(t * 9)) * giggle; p.browY = 0.14 * giggle; p.wag += 0.9 * giggle;
  p.rinse = hold(t, F.rinse, F.rinse + 0.08, F.rinse + 0.45, F.rinse + 0.6); p.clean = ramp(t, F.stop - 1.5, F.rinse + 0.3); const shake = hold(t, F.rinse, F.rinse + 0.1, F.rinse + 0.4, F.rinse + 0.55); p.roll += 0.22 * shake * Math.sin(t * 38); p.shake = 0.3 * shake;
  // Three golden teeth: pling, pling, pling.
  p.gold = clamp((t - F.gold) / 0.9) * 3; for (let i = 0; i < 3; i++) { const h = hump(t, F.gold + i * 0.3, F.gold + i * 0.3 + 0.35); p.tall += 0.05 * h; p.browY += 0.12 * h; if (i === 0) p.shine0 = h; else if (i === 1) p.shine1 = h; else p.shine2 = h; }
  const grin = hold(t, F.grin - 0.1, F.grin + 0.1, F.sleep - 0.1, F.sleep + 0.3); p.roll += 0.10 * grin; p.pitch -= 0.14 * grin; p.browL += -0.35 * grin; p.browR += -0.35 * grin; p.browY += 0.14 * grin; p.shine1 = Math.max(p.shine1, hump(t, F.grin, F.grin + 0.7) * 1.4); p.z = 0.8 * grin; p.wave = 0.7 * hump(t, F.grin + 0.1, F.grin + 0.8);
  // The key runs down. Good night.
  const z = ramp(t, F.sleep, F.sleep + 0.9), slow = t < F.sleep ? t : F.sleep + 0.35 * (1 - Math.exp(-(t - F.sleep) * 2.5)); p.key = slow * 3; p.gears = slow * 2; const b = Math.sin((t - F.sleep) * 3.1); p.y = p.y * (1 - z) - 0.5 * z + 0.07 * b * z; p.roll += -0.24 * z; p.pitch += 0.20 * z; p.browL += 0.32 * z; p.browR += 0.32 * z; p.browY -= 0.13 * z; p.curl = 1 - 0.55 * z; p.wag *= 1 - z; p.open += 0.05 * z * (1 + b); p.chat += 0.30 * z * hump((t - F.sleep) % 1.0, 0.45, 0.85); p.tall += 0.02 * b * z; p.wobble = 0;
}

function intro(p: Pose, c: Cue): void {
  // A small key turns. Then everything rattles in from above, lands, and shows all its teeth.
  const k = clamp(c.t / c.len), fall = ramp(k, 0.05, 0.42), land = (k - 0.42) * c.len, r = ring(land, 17, 5), grin = hold(k, 0.62, 0.72, 0.9, 1); p.y += 6.5 * (1 - fall * fall); p.roll += 0.9 * (1 - fall) + 0.10 * r; p.chat = 1 - ramp(k, 0.42, 0.5); p.tall = 1 - (land > 0 ? 0.24 * Math.max(0, Math.cos(land * 17)) * Math.exp(-land * 5) : 0); p.key += c.t * 9; p.browL = p.browR = land > 0 ? -0.3 * Math.exp(-land * 4) + 0.35 * grin : 0; p.open = land > 0 ? 0.25 * Math.max(0, r) + 0.7 * grin : 0.05; p.wave = grin; p.light = grin; p.curl = 1 - 0.7 * (1 - fall); p.shine1 = hump(k, 0.62, 0.8); p.look = fall * 0.6; p.browY = 0.1 * grin;
}

/** Seconds that the change into an act takes. */
const INTO: Record<string, number> = { idle: 0.4, sign: 0.15, bite: 0.14, gape: 0.1, jam: 0.04, chew: 0.2, hurt: 0.05, out: 0.35, intro: 0.01 };
export const intoTime = (act: string): number => INTO[act] ?? 0.25;

export function poseAct(p: Pose, act: string, c: Cue): void {
  POSE.reset(p); rest(p, c);
  switch (act) {
    case "intro": intro(p, c); break; case "sign": sign(p, c); break; case "bite": case "attack": bite(p, c); break; case "gape": case "open": gape(p, c); break; case "jam": jam(p, c); break; case "chew": chew(p, c, Math.min(1, c.t * 5)); return;
    case "hurt": hurt(p, c); return; case "out": out(p, c); return;
    default: if (c.free > 0.99) idle(p, c); else if (c.free > 0.01) { POSE.copy(SHOWN, p); idle(SHOWN, c); POSE.blend(p, p, SHOWN, c.free); }
  }
  react(p, act, c);
}

/** What the player's carried things do, on top of any act. `wrong` falls from 1 to 0 in the rules. */
function react(p: Pose, act: string, c: Cue): void {
  if (c.wrong < 0.01) return; const k = 1 - c.wrong, busy = act === "sign" || act === "bite" || act === "gape" || act === "jam" ? 0.35 : 1, full = hold(k, 0, 0.10, 0.85, 1) * busy, t = c.clock;
  if (c.react === 1) chew(p, c, full); // A wheel is chewing gum.
  else if (c.react === 2) { // Crunch. It stops. Then glitter comes out on all sides.
    const am = hump(k, 0, 0.16) * busy, stop = hold(k, 0.12, 0.18, 0.42, 0.46) * busy, spit = hump(k, 0.44, 0.75) * busy; p.open += 0.6 * am + 0.35 * spit; p.browL += -0.6 * stop + 0.3 * spit; p.browR += -0.6 * stop + 0.3 * spit; p.browY += 0.25 * stop; p.tall -= 0.06 * stop; p.shake += 0.5 * stop; p.z += 0.8 * spit; p.pitch += 0.25 * spit; p.wave += 0.5 * spit; p.light = Math.max(p.light, spit);
  } else if (c.react === 3) { // Hot, hot, hot!
    const f = Math.sin(t * 24); p.open += (0.42 + 0.14 * f) * full; p.hot = full; p.browL -= 0.55 * full; p.browR -= 0.55 * full; p.browY += 0.15 * full; p.y += 0.10 * Math.abs(f) * full; p.x += 0.16 * Math.sin(t * 13) * full; p.breath = Math.max(p.breath, full); p.light = Math.max(p.light, 0.8 * full); p.wag += full;
  } else if (c.react === 4) { // A stone on closed teeth. Brrrring, through every single one.
    const r = Math.exp(-k * 4) * busy; p.z -= 0.9 * r; p.shake += 1.4 * r; p.wave += 1.0 * r; p.roll += 0.25 * ring(k, 28, 4) * busy; p.browL += (0.5 - 1.0 * k) * full; p.browR -= 0.5 * full; p.browY += 0.1 * full; p.wobble += 1.2 * full;
  } else if (c.react === 5) { // A toothpick! Thank you very much.
    const rub = hold(k, 0.08, 0.16, 0.6, 0.68) * busy, bow = hump(k, 0.66, 0.98) * busy; p.pick = rub; p.pickX = Math.sin(k * 7) * 1.3; p.open += 0.10 * rub; p.roll += 0.14 * rub * Math.sin(k * 7); p.browL += (-0.2 + 0.25 * Math.sin(t * 16)) * rub; p.browR += (-0.2 - 0.25 * Math.sin(t * 16)) * rub; p.pitch += 0.45 * bow; p.y -= 0.25 * bow; p.browL -= 0.25 * bow; p.browR -= 0.25 * bow; p.shine1 = Math.max(p.shine1, hump(k, 0.86, 1)); p.look *= 1 - rub;
  } else if (c.react === 6) { // Water: it gargles, very politely.
    p.pitch -= 0.42 * full; p.open += (0.42 + 0.05 * Math.sin(t * 40)) * full; p.browL -= 0.3 * full; p.browR -= 0.3 * full; p.wave += 0.6 * full; p.rinse = Math.max(p.rinse, 0.35 * full); p.y += 0.05 * Math.sin(t * 20) * full; p.look *= 1 - full;
  }
}
