/**
 * How the egg boss acts. Pure numbers: an act and its clock go in, one pose comes out. No drawing here.
 *
 * Who it is: proud, short-tempered, and very embarrassed when it is stuck. It has no arms and no legs, so the whole
 * shell, the horns, the brows and the square mouth do the talking. The rules own place and time (src/sim/bosses/egg.ts).
 * A pose only moves the body a little around the place of the rules.
 */

/** Metres and radians. `lid` 0 wide open, 1 closed. `ang` more is angrier. `jaw` metres open, under 0 clenched. */
const NAMES = [
  "x", "y", "z", "pitch", "roll", "spin", "face", "tall", "fat", "bendX", "bendZ", "twist",
  "hornFwd", "hornIn", "hornL", "hornR", "heat", "bandDown", "bandTilt",
  "jaw", "jawX", "cornerL", "cornerR", "wide", "lip", "cheek", "browL", "browR", "angL", "angR", "lidL", "lidR", "low",
  "eyeX", "eyeY", "gaze", "blush", "shake", "gap1", "gap2",
] as const;
type Name = (typeof NAMES)[number];
export type Pose = Record<Name, number>;
export const newPose = (): Pose => { const p = {} as Pose; for (const n of NAMES) p[n] = 0; p.tall = 1; p.face = 1; p.gaze = 1; return p; };
const ZERO = newPose();
export function copyPose(to: Pose, from: Pose): void { for (let i = 0; i < NAMES.length; i++) to[NAMES[i]] = from[NAMES[i]]; }
export function blendPose(out: Pose, a: Pose, b: Pose, k: number): void { for (let i = 0; i < NAMES.length; i++) { const n = NAMES[i]; out[n] = a[n] + (b[n] - a[n]) * k; } }

/** A face or a body shape as a list, so that using it makes no garbage. */
type Shape = { names: Name[]; values: number[] };
const shape = (o: Partial<Pose>): Shape => ({ names: Object.keys(o) as Name[], values: Object.values(o) as number[] });
function use(p: Pose, s: Shape, k = 1): void { for (let i = 0; i < s.names.length; i++) { const n = s.names[i]; p[n] += (s.values[i] - p[n]) * k; } }

const clamp = (x: number, a = 0, b = 1) => (x < a ? a : x > b ? b : x);
/** 0 before a, 1 after b, soft at both ends. */
const ramp = (t: number, a: number, b: number) => { const k = clamp((t - a) / (b - a)); return k * k * (3 - 2 * k); };
/** Fast start, soft end. */
const snap = (t: number, a: number, b: number) => 1 - (1 - clamp((t - a) / (b - a))) ** 3;
/** Goes past the goal once and comes back. */
const over = (t: number, a: number, b: number, more = 1.9) => { const k = clamp((t - a) / (b - a)) - 1; return 1 + (more + 1) * k * k * k + more * k * k; };
const hump = (t: number, a: number, b: number) => (t <= a || t >= b ? 0 : Math.sin(((t - a) / (b - a)) * Math.PI));
/** A shake that dies away. */
const ring = (t: number, speed: number, fade: number) => (t < 0 ? 0 : Math.sin(t * speed) * Math.exp(-t * fade));

const PROUD = shape({ browL: 0.01, browR: 0.09, angL: 0.16, angR: 0.06, lidL: 0.33, lidR: 0.25, low: 0.25, jaw: -0.05, cornerL: 0, cornerR: 0.07, lip: 0, wide: 0, cheek: 0.02 });
const CROSS = shape({ browL: -0.1, browR: -0.09, angL: 0.42, angR: 0.42, lidL: 0.28, lidR: 0.28, low: 0.5, jaw: -0.05, cornerL: -0.09, cornerR: -0.09, lip: 0.07, wide: 0.05, cheek: 0.05 });
const ROAR = shape({ browL: -0.09, browR: -0.09, angL: 0.5, angR: 0.5, lidL: 0.14, lidR: 0.14, low: 0.35, jaw: 0.34, cornerL: 0, cornerR: 0, lip: 0.12, wide: 0.02, cheek: 0.08 });
const SHOCK = shape({ browL: 0.17, browR: 0.2, angL: -0.3, angR: -0.3, lidL: 0, lidR: 0, low: 0, jaw: 0.26, cornerL: -0.06, cornerR: -0.06, lip: 0.02, wide: -0.14, cheek: 0 });
const SHAME = shape({ browL: 0.1, browR: 0.12, angL: -0.5, angR: -0.5, lidL: 0.2, lidR: 0.2, low: 0.5, jaw: -0.05, cornerL: -0.13, cornerR: -0.13, lip: -0.03, wide: -0.14, cheek: 0.05, blush: 1 });
const STRAIN = shape({ browL: -0.08, browR: -0.08, angL: 0.15, angR: 0.15, lidL: 0.92, lidR: 0.92, low: 1, jaw: -0.05, cornerL: 0.02, cornerR: 0.02, lip: 0.1, wide: 0.13, cheek: 0.1, blush: 0.75 });
const GRIN = shape({ browL: -0.03, browR: 0.17, angL: 0.4, angR: 0.12, lidL: 0.39, lidR: 0.23, low: 0.6, jaw: -0.04, cornerL: 0.2, cornerR: 0.24, lip: 0.08, wide: 0.13, cheek: 0.12 });
const OUCH = shape({ browL: 0.06, browR: 0.06, angL: -0.4, angR: -0.4, lidL: 1, lidR: 1, low: 1, jaw: 0.3, cornerL: -0.04, cornerR: -0.04, lip: 0.1, wide: 0.1, cheek: 0.12 });
const SAD = shape({ browL: 0.08, browR: 0.1, angL: -0.45, angR: -0.45, lidL: 0.23, lidR: 0.23, low: 0.1, jaw: -0.04, cornerL: -0.12, cornerR: -0.12, lip: -0.02, wide: -0.08 });
const SQUEEZE = shape({ lidL: 1, lidR: 1, low: 1, browL: -0.09, browR: -0.09, angL: 0.1, angR: 0.1, cheek: 0.12, lip: 0.05, wide: 0.06 });
const SMUG = shape({ browL: 0.1, browR: 0.16, angL: 0.05, angR: -0.05, lidL: 0.47, lidR: 0.43, low: 0.3, jaw: -0.05, cornerL: 0.13, cornerR: 0.16, lip: 0.03, wide: 0.08, cheek: 0.1 });

const LOW = 0.66; // how far it lowers its head to charge
export const STUCK = 2.45, ROUND_ABOUT = 2.8; // upside down, horns in the grass, face to the player

/** What a pose needs to know besides the act. */
export type Cue = { t: number; len: number; clock: number; stage: number; fake: boolean; angry: boolean; /** Counts the pauses, so that each has its own little act. */ turn: number; /** The first pause after a hit. */ worry: boolean; /** The side to which it moves: -1 or 1. */ way: number; };

function idle(p: Pose, c: Cue): void {
  const { t, clock } = c;
  use(p, PROUD);
  p.y = 0.16 * Math.sin(clock * 1.9); p.pitch = -0.1 + 0.025 * Math.sin(clock * 1.9 + 0.8); p.roll = 0.035 * Math.sin(clock * 1.05); p.tall = 1 + 0.012 * Math.sin(clock * 1.9 + 0.5); p.bendZ = -0.1; p.fat = 0.02 * Math.sin(clock * 1.9);
  if (c.worry) {
    // It looks up at its crack, is worried, looks at the player, and slowly burns.
    const look = ramp(t, 0.05, 0.2) * (1 - ramp(t, 0.75, 0.85)), burn = ramp(t, 0.8, 1.35);
    use(p, SAD, look); p.gaze = 1 - look; p.eyeY += 0.5 * look; p.eyeX += (c.stage > 1 ? 0.3 : -0.3) * look; p.roll += (c.stage > 1 ? -0.12 : 0.12) * look; p.bendZ += 0.1 * look;
    use(p, CROSS, burn); p.shake += 0.25 * burn; p.tall += 0.03 * burn;
  } else if (c.turn % 3 === 0) {
    // It shows its horns: a turn of the head to each side, chest out.
    const k = hump(t, 0.1, 1.1), side = Math.sin(clamp((t - 0.1) / 1) * Math.PI * 2);
    p.roll += -0.13 * side; p.hornL += 0.14 * k * Math.max(0, side); p.hornR += 0.14 * k * Math.max(0, -side); p.gaze = 1 - 0.7 * k; p.eyeY += 0.3 * k; p.eyeX += -0.4 * side; p.tall += 0.03 * k;
  } else if (c.turn % 3 === 1) {
    // It grinds its teeth.
    const k = hump(t, 0.1, 1.2); p.jawX += 0.07 * k * Math.sin(t * 14); use(p, CROSS, 0.6 * k); p.jaw -= 0.01 * k;
  } else {
    // It snorts and flicks a horn.
    const k = hump(t, 0.2, 0.6); p.pitch -= 0.1 * hump(t, 0.05, 0.4); p.pitch += 0.14 * k; p.lip += 0.08 * k; p.hornR += 0.2 * ring(t - 0.4, 24, 6); use(p, CROSS, 0.4 * k);
  }
}

function sign(p: Pose, c: Cue): void {
  // Written for 1.9 s. Shorter signs run the same poses faster, and the last pull back is always 0.3 s.
  const u = (c.t / Math.max(0.4, c.len)) * 1.9, end = c.len - c.t, coil = ramp(0.32 - end, 0, 0.26), down = over(u, 0.32, 0.78, 1.4), hold = ramp(u, 0.75, 0.95);
  use(p, CROSS, snap(u, 0, 0.12));
  // First beat: "you!" The head jerks up and back.
  const you = hump(u, 0, 0.42); p.pitch = -0.1 - 0.4 * you; p.y = 0.75 * you; p.tall = 1 + 0.15 * you; p.hornIn = -0.22 * you;
  // Second beat: head down, horns at the player, back up high.
  p.pitch += (LOW + 0.1) * down; p.hornFwd = 0.5 * down; p.hornIn -= 0.12 * down; p.y -= 0.5 * down; p.z = -0.5 * down; p.bendZ = 0.16 * down; p.eyeY = 0.22 * down;
  // Third beat: it scrapes like a bull, and the horns get hot.
  const paw = hold * (1 - coil), beat = Math.sin((u - 0.8) * 13); p.roll = 0.15 * beat * paw; p.x = 0.16 * beat * paw; p.y -= 0.12 * Math.abs(beat) * paw; p.shake = 0.35 * hold + 0.7 * coil;
  p.heat = c.fake ? 0 : ramp(u, 0.4, 1.5); p.lip = 0.07 + 0.05 * hold; p.jaw = -0.05 + 0.03 * paw * Math.abs(beat);
  if (c.fake) {
    // Only a trick: it cannot hide its grin, and it peeks.
    use(p, GRIN, ramp(u, 0.7, 1)); p.gaze = 1 - 0.8 * hump(u, 1.0, 1.5); p.eyeX += 0.45 * hump(u, 1.0, 1.5); p.shake = 0;
    p.pitch -= 0.22 * hold;
  }
  if (c.angry) { use(p, ROAR, 0.6 * hold); p.shake += 0.4 * hold; }
  // Last beat: back like a spring.
  p.z -= 1.5 * coil; p.tall -= 0.17 * coil; p.fat += 0.14 * coil; p.pitch += 0.12 * coil;
}

function attack(p: Pose, c: Cue): void {
  const go = snap(c.t, 0, 0.07); use(p, ROAR); p.gaze = 1;
  p.pitch = LOW + 0.22 + 0.4 * ramp(c.t, 0, c.len * 0.7); p.hornFwd = 0.55; p.hornIn = 0.18; p.heat = 1; p.tall = 0.84 + 0.42 * go - 0.06 * ramp(c.t, 0.2, c.len); p.fat = -0.1 * go; p.bendZ = 0.1 - 0.16 * go;
  p.z = -2 * (1 - snap(c.t, 0, 0.16)); p.roll = 0.05 * Math.sin(c.t * 45); p.shake = 0.5; p.eyeY = 0.25;
}

/** One round of pulling: three tugs, then a pause in which it notices that somebody watches. */
const ROUND = 1.5;
function open(p: Pose, c: Cue): void {
  const { t, len } = c, q = (t - 0.62) % ROUND, early = t < 0.62, last = ramp(t, len - 0.45, len - 0.05);
  // The hard stop: deep squash, too far forward, then it rings like a bell.
  const hit = Math.exp(-t * 9), wob = ring(t, 26, 4.5);
  p.face = 0; p.pitch = STUCK + 0.32 * hit + 0.13 * wob; p.tall = 1 - 0.3 * hit + 0.09 * wob; p.fat = 0.26 * hit - 0.05 * wob; p.y = 0.8; p.z = -0.6; p.hornFwd = 0; p.hornIn = 0.45; p.roll = -0.16 + 0.1 * wob; p.spin = ROUND_ABOUT * over(t, 0.03, 0.34, 1); p.bandDown = 0.05;
  use(p, SHOCK, 1); p.gaze = 0; p.eyeX = 0; p.eyeY = 0.4 * (1 - ramp(t, 0.35, 0.5));
  if (early) { p.shake = 0.25 * (1 - ramp(t, 0.2, 0.5)); if (t > 0.38) p.lidL = p.lidR = hump(t, 0.4, 0.5); return; }
  const tug = q < 0.84 ? Math.abs(Math.sin((q / 0.28) * Math.PI)) : 0, side = q < 0.28 ? 1 : q < 0.56 ? -1 : 1, rest = ramp(q, 0.84, 0.98) * (1 - ramp(q, 1.42, 1.5)) * (1 - last);
  use(p, STRAIN, Math.min(1, tug * 2) * (1 - rest)); use(p, SHAME, rest);
  // Pull: long and thin along its axis, away from the rock, and twisting.
  const pull = Math.max(tug, last); p.tall += 0.15 * pull; p.fat -= 0.07 * pull; p.y += 0.34 * pull; p.z -= 0.3 * pull; p.roll += side * 0.15 * tug; p.twist = side * 0.3 * tug; p.spin += side * 0.22 * tug; p.bendX = side * 0.12 * tug; p.shake = 0.55 * tug + 0.7 * last;
  // Caught: it stops, turns red, and looks at the player out of the corner of its eye.
  p.tall -= 0.05 * rest; p.fat += 0.05 * rest; p.spin += 0.25 * rest; p.gaze = rest; p.y -= 0.1 * rest; if (rest > 0.5) { const b = hump(q, 1.12, 1.24); p.lidL = Math.max(p.lidL, b); p.lidR = Math.max(p.lidR, b); p.cornerL += 0.02 * Math.sin(t * 22); p.cornerR -= 0.02 * Math.sin(t * 22 + 1); }
  p.blush = Math.max(p.blush, 0.55); if (last > 0) use(p, STRAIN, last);
}

function hurt(p: Pose, c: Cue): void {
  const { t } = c, up = over(t, 0.16, 0.62, 1.2), hit = Math.exp(-t * 11), last = c.stage >= 3;
  p.face = up; p.pitch = STUCK * (1 - up) - 0.18 * up; p.y = 0.8 * (1 - up); p.z = -0.6 * (1 - up); p.spin = ROUND_ABOUT * (1 - up) - 0.25 * hit; p.roll = -0.16 * (1 - up) + 0.3 * ring(t - 0.1, 17, 3); p.bendX = 0.35 * ring(t - 0.2, 17, 3); p.hornFwd = -0.35 * hump(t, 0.1, 0.7); p.hornIn = 0.45 * (1 - up) - 0.5 * ramp(t, 0.5, 0.9); p.hornL = 0.3 * ring(t, 24, 4); p.hornR = -0.3 * ring(t, 21, 4);
  p.tall = 1 - 0.24 * hit + 0.12 * hump(t, 0.12, 0.45); p.fat = 0.2 * hit; p.bandDown = 0.12 * up; p.bandTilt = 0.1 * up; p.shake = hit + (last ? 0.8 * ramp(t, 0.5, 1) : 0);
  use(p, OUCH); use(p, SHOCK, ramp(t, 0.42, 0.54)); p.gaze = 0;
  // Then the slow look at the new crack.
  const look = ramp(t, 0.6, 0.75); p.eyeY = 0.5 * look; p.eyeX = (c.stage === 2 ? 0.35 : -0.35) * look; use(p, SAD, last ? 0 : ramp(t, 0.85, 1.05)); p.gap1 = (c.stage === 1 ? 0.3 : 0.1) * Math.exp(-t * 5) * (0.6 + 0.4 * Math.cos(t * 24)); p.gap2 = (c.stage >= 2 ? 0.3 : 0) * Math.exp(-t * 5) * (0.6 + 0.4 * Math.cos(t * 24));
}

/** It misses: it brakes with its whole belly and slides past sideways, eyes wide, while its horns want to go on. `way` is -1 or 1. */
function miss(p: Pose, c: Cue): void {
  const { t, way } = c, k = clamp(t / Math.max(0.3, c.len)), lean = over(t, 0, 0.22, 1.6) * (1 - ramp(k, 0.8, 1)), wob = ring(t, 15, 2.4);
  p.face = 0.3; p.spin = -0.62 * way * lean; p.roll = 0.42 * way * lean + 0.12 * wob; p.pitch = 0.3 * (1 - lean) - 0.12 * lean; p.bendX = -0.5 * way * lean + 0.2 * wob; p.bendZ = -0.1;
  p.tall = 1 - 0.1 * lean + 0.04 * wob; p.fat = 0.06 * lean; p.hornFwd = 0.35 * Math.exp(-t * 5) - 0.5 * lean; p.hornIn = -0.1 * lean; p.hornL = 0.2 * wob - (way < 0 ? 0.95 * lean : 0); p.hornR = 0.2 * wob - (way > 0 ? 0.95 * lean : 0); // the upper horn flops down p.heat = 1 - ramp(t, 0, 0.25);
  use(p, SHOCK); p.browL = p.browR = 0.2; p.jaw = 0.24 + 0.05 * Math.sin(t * 34); p.gaze = 0.8; p.eyeX = 0.3 * way; p.shake = 0.4 * lean;
}

function back(p: Pose, c: Cue): void {
  // On the way home it shakes itself and pretends that nothing happened.
  const k = clamp(c.t / Math.max(0.2, c.len)), shakeOff = hump(k, 0.12, 0.72);
  p.face = ramp(k, 0, 0.4); p.pitch = -0.22 * hump(k, 0, 0.9) - 0.08; p.tall = 1 + 0.1 * hump(k, 0, 0.4) - 0.1 * hump(k, 0.8, 1); p.fat = 0.08 * hump(k, 0.8, 1); p.twist = 0.42 * shakeOff * Math.sin(c.t * 24); p.roll = 0.2 * shakeOff * Math.sin(c.t * 24 + 0.6); p.bendX = 0.34 * shakeOff * Math.sin(c.t * 24 - 0.5); p.hornL = 0.22 * shakeOff * Math.sin(c.t * 24 + 1.4); p.hornR = 0.22 * shakeOff * Math.sin(c.t * 24 + 1.4);
  use(p, SQUEEZE, shakeOff); use(p, SMUG, ramp(k, 0.7, 0.85)); p.blush = 0.5 * (1 - ramp(k, 0.3, 0.9)); p.gaze = ramp(k, 0.7, 0.9); p.cornerR = 0.1;
}

function fake(p: Pose, c: Cue): void {
  // A hop, and it laughs with its whole belly.
  const k = clamp(c.t / c.len), ha = Math.abs(Math.sin(c.t * 15)); use(p, GRIN); p.pitch = 0.5 * (1 - ramp(k, 0.05, 0.3)) - 0.16 * ramp(k, 0.2, 0.4); p.hornFwd = 0.5 * (1 - ramp(k, 0, 0.3)); p.roll = 0.3 * Math.sin(k * Math.PI * 2 + 0.5); p.bendX = 0.35 * Math.sin(k * Math.PI * 2); p.hornL = 0.35 * ha; p.hornR = 0.35 * (1 - ha);
  p.tall = 1 + 0.06 * ha - 0.03; p.fat = 0.05 * (1 - ha); p.jaw = 0.2 * ha; p.browL = 0.1 * ha; p.y = 0.15 * ha; p.gaze = 1;
}

/** The chick is near and large from `apart` + 0.35 to `off`: it looks at the player, sneezes, waves, and is gone. */
export const HATCH = { hush: 0.8, top: 1.12, peek: 1.28, apart: 1.75, sneeze: 2.85, wave: 3.25, off: 4.3 };
function out(p: Pose, c: Cue): void {
  // Everything stands still. Its eyes go to one side and to the other. Then it knows.
  const { t } = c, quake = ramp(t, 0.42, HATCH.top); p.face = 1; p.pitch = -0.05; p.gaze = 0; use(p, SHOCK, 0.7); p.jaw = -0.03; p.wide = -0.12; p.eyeX = 0.4 * ramp(t, 0.12, 0.2) - 0.8 * ramp(t, 0.34, 0.42) + 0.4 * ramp(t, 0.55, 0.61); p.eyeY = 0.4 * ramp(t, 0.55, 0.62);
  p.shake = 1.1 * quake; p.tall = 1 - 0.05 * quake; p.fat = 0.07 * quake; p.gap1 = 0.12 * quake; p.gap2 = 0.12 * quake; use(p, SQUEEZE, ramp(t, HATCH.top - 0.06, HATCH.top));
}

/** Seconds that the change into an act takes. Short where the act itself is a shock. */
const INTO: Record<string, number> = { idle: 0.3, sign: 0.1, fake: 0.08, attack: 0.05, open: 0.03, miss: 0.08, back: 0.2, hurt: 0.03, out: 0.2 };
export const intoTime = (act: string): number => INTO[act] ?? 0.2;

export function poseAct(p: Pose, act: string, c: Cue): void {
  copyPose(p, ZERO);
  switch (act) {
    case "sign": sign(p, c); break;
    case "attack": attack(p, c); break;
    case "open": open(p, c); break;
    case "hurt": hurt(p, c); break;
    case "miss": miss(p, c); break;
    case "back": back(p, c); break;
    case "fake": fake(p, c); break;
    case "out": out(p, c); break;
    default: idle(p, c);
  }
  // The cracks stay. Each hit opens the last one a little more.
  if (act !== "out") { p.gap1 += c.stage > 0 ? 0.11 + 0.04 * Math.min(2, c.stage - 1) : 0; p.gap2 += c.stage > 1 ? 0.12 : 0; } else { p.gap1 += 0.19; p.gap2 += 0.17; }
}

/** What the player's shots do to the face, on top of any act: `wrong` and `blink` fall from 1 to 0 in the rules. */
export function react(p: Pose, act: string, wrong: number, blink: number, hard: number, clock: number): void {
  if (act === "out" || act === "hurt") return;
  const free = act === "attack" ? 0.3 : 1;
  if (hard > 0) { p.shake *= 0.5; p.tall += 0.03 * hard; p.fat += 0.05 * hard; }
  if (blink > 0.01) {
    // Water in the eyes: squeeze, blink fast, shake the head like a wet dog.
    const k = Math.min(1, blink * 2) * free; use(p, SQUEEZE, k * (0.72 + 0.28 * Math.sin(clock * 26))); p.twist += 0.2 * k * Math.sin(clock * 21); p.roll += 0.05 * k * Math.sin(clock * 21 + 1); p.jaw = Math.max(p.jaw, 0.05 * k);
  } else if (wrong > 0.01) {
    // "Pfft." One brow goes up, the head goes back.
    const k = Math.min(1, wrong * 2.2) * free * (act === "open" ? 0.4 : 1); use(p, SMUG, k); if (act === "idle" || hard > 0) p.pitch -= 0.08 * k; p.jaw += 0.05 * k * Math.abs(Math.sin(clock * 17)); p.y += 0.06 * k * Math.abs(Math.sin(clock * 17));
  }
}
