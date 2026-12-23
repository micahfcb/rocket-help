/**
 * How the letters boss acts. Pure numbers: an act and its clock go in, one pose comes out. No drawing here.
 *
 * Who they are: B is the boss and shouts. O is kind and cannot stand still. The first S is sly and nervous. The last s is
 * little and always late. They want to be one terrible monster, and they never agree. The eyes on their stalks carry the
 * acting, together and apart, and the letters lean, crouch and hop like bodies.
 *
 * The rules own the acts, the times and the places of the eyes (src/sim/bosses/letters.ts).
 */
export const LETTERS = ["B", "O", "S", "s"] as const;
export type Letter = (typeof LETTERS)[number];
/** Metres. The floor under the letters, seen from the middle of the boss. */
export const FLOOR = -1.85;
export const TALL: Record<Letter, number> = { B: 3.68, O: 2.78, S: 2.97, s: 2.53 };
/** Which letter stands in each slot, the same table as ORDERS in the rules. An import would load the rules in a circle, so letters-viewer.ts compares the two instead. */
export const ROWS = [[0, 1, 2, 3], [2, 1, 0, 3], [0, 3, 2, 1], [1, 0, 2, 3], [3, 1, 2, 0], [2, 3, 0, 1]];
export const rowX = (row: number, letter: number): number => ROWS[row].indexOf(letter) * 2 - 3;

/** Each letter: place, three turns, tall, two bends, and a spin around its own middle. Radians and metres. */
const BODY = ["x", "y", "z", "roll", "yaw", "pitch", "tall", "bend", "nod", "spin"] as const;
/** Each eye: a step away from its place, lids (0 open, 1 shut), `ang` more is angrier, a look of its own, and its size. */
const EYE = ["x", "y", "z", "lid", "low", "ang", "lookX", "lookY", "gaze", "big"] as const;
/** Each sword: place of the hand, `a` leans the blade (under 0 outward, over 0 to the middle), `t` tips it to the player. */
const SWORD = ["x", "y", "z", "a", "t"] as const;
const REST = ["noseX", "noseY", "noseZ", "noseBig", "cut", "loop", "shake", "alarm", "lamps", "all", "umbrella", "sweep", "swoosh", "tears", "arms", "floe"] as const;
type Name = `${Letter}_${(typeof BODY)[number]}` | `${"L" | "R"}_${(typeof EYE)[number]}` | `w${"L" | "R"}_${(typeof SWORD)[number]}` | (typeof REST)[number];
const NAMES: Name[] = [
  ...LETTERS.flatMap((l) => BODY.map((b): Name => `${l}_${b}`)), ...(["L", "R"] as const).flatMap((e) => EYE.map((b): Name => `${e}_${b}`)),
  ...(["L", "R"] as const).flatMap((e) => SWORD.map((b): Name => `w${e}_${b}`)), ...REST,
];
export type Pose = Record<Name, number>;
export const newPose = (): Pose => { const p = {} as Pose; for (const n of NAMES) p[n] = 0; for (const l of LETTERS) p[`${l}_tall`] = 1; p.L_big = p.R_big = p.noseBig = 1; return p; };
const ZERO = newPose();
export function copyPose(to: Pose, from: Pose): void { for (let i = 0; i < NAMES.length; i++) to[NAMES[i]] = from[NAMES[i]]; }
export function blendPose(out: Pose, a: Pose, b: Pose, k: number): void { for (let i = 0; i < NAMES.length; i++) { const n = NAMES[i]; out[n] = a[n] + (b[n] - a[n]) * k; } }

const clamp = (x: number, a = 0, b = 1) => (x < a ? a : x > b ? b : x);
/** 0 before a, 1 after b, soft at both ends. */
const ramp = (t: number, a: number, b: number) => { const k = clamp((t - a) / (b - a)); return k * k * (3 - 2 * k); };
/** Like ramp, but fast at the start. */
const snap = (t: number, a: number, b: number) => { const k = 1 - clamp((t - a) / (b - a)); return 1 - k * k * k; };
/** Goes too far and comes back. */
const over = (t: number, a: number, b: number, much = 1.7) => { const k = clamp((t - a) / (b - a)) - 1; return 1 + (much + 1) * k * k * k + much * k * k; };
const hump = (t: number, a: number, b: number) => Math.sin(clamp((t - a) / (b - a)) * Math.PI);
/** A bell that dies out. */
const ring = (t: number, speed: number, die: number) => (t < 0 ? 0 : Math.sin(t * speed) * Math.exp(-t * die));

/** What a pose needs to know besides the act. */
export type Cue = {
  t: number; len: number; clock: number; stage: number; loose: number;
  /** The side of the slash, -1 or 1 (it keeps the last one), and the same number moving softly. */ side: number; raise: number;
  /** Seconds since the eyes locked on, or under 0. */ lock: number;
  wetL: number; wetR: number; shutL: number; shutR: number;
  /** Enough eyes are shut: this slash misses. */ blind: boolean;
  fake: boolean; angry: boolean; umbrella: number; react: number; wrong: number;
  /** Counts the pauses, so that each has its own little act. */ turn: number;
  /** How far each letter goes in a shuffle, in metres. */ go: number[];
};

const ORDER = [0, 1, 2, 3];
/** One body channel of all letters. `f` gets the number of the letter. */
function each(p: Pose, b: (typeof BODY)[number], f: (i: number) => number): void { for (const i of ORDER) p[`${LETTERS[i]}_${b}`] += f(i); }
/** Moves a sword toward a place. x and the lean are given for the right one, and mirrored for the left one. */
function sword(p: Pose, side: number, x: number, y: number, z: number, a: number, t: number, k = 1): void {
  if (side < 0) { p.wL_x += (-x - p.wL_x) * k; p.wL_y += (y - p.wL_y) * k; p.wL_z += (z - p.wL_z) * k; p.wL_a += (a - p.wL_a) * k; p.wL_t += (t - p.wL_t) * k; }
  else { p.wR_x += (x - p.wR_x) * k; p.wR_y += (y - p.wR_y) * k; p.wR_z += (z - p.wR_z) * k; p.wR_a += (a - p.wR_a) * k; p.wR_t += (t - p.wR_t) * k; }
}
/** The lids and the size of one eye. */
function look(p: Pose, e: "L" | "R", lid: number, low: number, ang: number, big = 1, k = 1): void {
  p[`${e}_lid`] += (lid - p[`${e}_lid`]) * k; p[`${e}_low`] += (low - p[`${e}_low`]) * k; p[`${e}_ang`] += (ang - p[`${e}_ang`]) * k; p[`${e}_big`] += (big - p[`${e}_big`]) * k;
}
function both(p: Pose, lid: number, low: number, ang: number, big = 1, k = 1): void { look(p, "L", lid, low, ang, big, k); look(p, "R", lid, low, ang, big, k); }
/** An own look of both eyes instead of the player. */
function stare(p: Pose, lx: number, ly: number, rx: number, ry: number, k = 1): void {
  p.L_lookX += (lx - p.L_lookX) * k; p.L_lookY += (ly - p.L_lookY) * k; p.R_lookX += (rx - p.R_lookX) * k; p.R_lookY += (ry - p.R_lookY) * k; p.L_gaze *= 1 - k; p.R_gaze *= 1 - k;
}

const LEAN = [0.035, -0.09, -0.07, -0.15];
const NOSE_UP = FLOOR + TALL.O + 1.05;

/** How they stand when nothing happens: a wave of breath runs along the word. */
function rest(p: Pose, c: Cue): void {
  const w = c.clock * 2.1;
  each(p, "roll", (i) => LEAN[i] + 0.025 * Math.sin(w * 0.5 + i * 1.3)); each(p, "tall", (i) => 0.018 * Math.sin(w + i * 0.9)); each(p, "bend", (i) => 0.035 * Math.sin(w * 0.5 + i));
  both(p, 0.24, 0.3, 0.3); p.L_gaze = p.R_gaze = 1; p.lamps = 0.8; p.arms = 1;
  p.L_y = 0.06 * Math.sin(w); p.R_y = 0.06 * Math.sin(w + 1.7); p.noseX = 0.06 * Math.sin(w * 0.8); p.noseY = NOSE_UP + 0.05 * Math.sin(w + 0.8); p.noseZ = 0.55;
  sword(p, -1, 4.45, FLOOR + 1.0 + 0.04 * Math.sin(w), 1.2, 1.02, 0.12); sword(p, 1, 4.95, FLOOR + 1.15 + 0.04 * Math.sin(w + 2), 0.9, -0.2 + 0.03 * Math.sin(w), 0);
  // What was cut stays loose: the letter hangs crooked and is always a little late.
  if (c.loose >= 1) { p.O_roll += -0.24 + 0.06 * Math.sin(w * 0.7); p.O_y += 0.03; p.O_z += 0.15; }
  if (c.loose >= 2) { p.s_roll += -0.30 + 0.07 * Math.sin(w * 0.6 + 1); p.s_yaw += 0.2; p.s_z += 0.25; }
}

/** They pass the time. Four little acts, and each one has its own outline. */
function idle(p: Pose, c: Cue): void {
  const { t } = c;
  switch (c.turn % 4) {
    case 0: { // B leans over and scolds O. O makes itself small, and its nose hides.
      const k = hump(t, 0, 1.55) ** 0.6, nag = Math.abs(Math.sin(t * 10)); p.B_roll -= 0.30 * k; p.B_bend -= 0.35 * k; p.B_y += 0.30 * k * nag; p.B_z += 0.5 * k; p.O_tall -= 0.34 * k; p.O_x += 0.25 * k; p.S_roll -= 0.14 * k; p.s_roll -= 0.14 * k; p.noseY -= 1.15 * k; p.noseX += 0.6 * k;
      look(p, "L", 0.36, 0.3, 1, 1.1, k); p.L_x += 1.0 * k; p.L_y += -0.75 * k + 0.25 * k * nag; look(p, "R", 0.1, 0.1, -0.5, 1, k); p.R_y += 0.3 * k; stare(p, 0.3, -0.9, -0.9, -0.5, k); break;
    }
    case 1: { // O rolls in front of its neighbours, to one side and to the other. They lean away.
      const w = Math.sin(clamp(t / 1.55) * Math.PI * 2), k = hump(t, 0, 1.55), x = w * 1.25; p.O_x += x; p.O_spin -= x / 1.25; p.O_z += 1.5 * Math.min(1, k * 2); p.noseX += 0.9 * x; p.noseZ += k; p.B_roll += 0.24 * Math.max(0, -w); p.B_bend += 0.2 * Math.max(0, -w); p.S_roll -= 0.26 * Math.max(0, w); p.s_roll -= 0.2 * Math.max(0, w); p.S_bend -= 0.25 * Math.max(0, w); both(p, 0.08, 0.1, -0.3, 1.05, k); stare(p, 0.35 + x * 0.5, -0.7, -0.35 + x * 0.5, -0.7, k); break;
    }
    case 2: { // The little one falls asleep and tips over. An eye comes down to look, and it jumps up in shock.
      const k = ramp(t, 0, 0.6) * (1 - snap(t, 0.95, 1.05)), up = hump(t, 0.95, 1.35); p.s_roll += 0.62 * k; p.s_bend += 0.45 * k; p.s_tall += 0.2 * up - 0.12 * k + 0.05 * k * Math.sin(t * 14); p.s_y += 1.15 * up; p.S_roll += 0.12 * k - 0.24 * up; p.O_y += 0.35 * hump(t, 1.02, 1.35); p.B_y += 0.35 * hump(t, 1.08, 1.4); p.R_x += 1.15 * k; p.R_y -= 1.0 * k; p.L_y += 0.35 * up;
      stare(p, 0.5, -0.4, 0.5, -0.8, k); look(p, "R", 0.4, 0.3, 0.8, 1.05, k); both(p, 0, 0, -0.4, 1.2, up); break;
    }
    default: { // They hop like boxers, one after the other, and swing the swords.
      each(p, "y", (i) => 0.65 * Math.abs(Math.sin(clamp((t - 0.09 * i) / 1.2) * Math.PI * 2))); each(p, "tall", (i) => 0.10 * Math.sin(clamp((t - 0.09 * i) / 1.2) * Math.PI * 4)); const k = hump(t, 0, 1.5) ** 0.6, w = Math.sin(t * 9);
      sword(p, 1, 4.7, FLOOR + 2.5, 1.4, -0.55 + 0.6 * w, 0.1, k); sword(p, -1, 4.7, FLOOR + 2.5, 1.4, -0.55 - 0.6 * w, 0.1, k); both(p, 0.25, 0.3, 0.8, 1.08, k); p.L_y += 0.35 * k * Math.abs(w); p.R_y += 0.35 * k * (1 - Math.abs(w)); p.noseY += 0.25 * k * w;
    }
  }
}

/** Where the hand of the lifted sword is, and how it leans. */
const UP = { x: 5.05, y: 1.9, z: 0.6, a: -0.05, t: 0 };
function sign(p: Pose, c: Cue): void {
  const { t, len, raise } = c, up = over(t, 0.05, 0.45, 1.3), high = ramp(c.lock, 0, 0.18), end = len - t, coil = ramp(0.3 - end, 0, 0.22), force = c.fake ? 0.55 : 1, lost = c.blind && !c.fake ? 1 : 0;
  // The sword of that side goes up. While they still choose, both hands are ready.
  for (const s of [-1, 1]) {
    const k = clamp(raise * s) * up * force, wave = lost * 0.42 * Math.sin(t * 17);
    sword(p, s, UP.x - 0.45 * coil, UP.y + 0.8 * high + 0.3 * coil, UP.z, UP.a + 0.22 * high + 0.45 * coil + 0.05 * Math.sin(t * 40) * high + wave, UP.t - 0.1 * high - 0.15 * coil, k);
  }
  // The whole word crouches away from that side, like a spring.
  const low = up * force * (0.6 + 0.4 * high); each(p, "roll", (i) => raise * (0.11 + 0.16 * high + 0.07 * coil) * force * (1 + 0.1 * i)); each(p, "tall", () => -0.06 * low - 0.11 * high * force - 0.08 * coil); each(p, "bend", () => -raise * 0.24 * high * force); each(p, "x", () => -raise * 0.3 * high * force);
  if (c.fake) {
    // Only a trick: they giggle with shut eyes, and one eye peeks.
    const ha = Math.abs(Math.sin(t * 15)); both(p, 1, 0.9, 0.1); const peek = ramp(t, 0.3, 0.42) * (1 - ramp(t, 0.95, 1.05)); look(p, "R", 0.5, 0.35, -0.2, 1.1, peek); p.R_y += 0.3 * peek; each(p, "y", (i) => 0.26 * (i % 2 ? ha : 1 - ha)); each(p, "tall", (i) => 0.06 * (i % 2 ? ha : -ha)); p.lamps = 0.35; return;
  }
  // First the eyes search. Then they lock on: wide, angry, and stretched toward the player.
  both(p, 0.34, 0.45, 0.5); both(p, 0.27, 0.22, 1.05, 1.18, high); p.L_z += 0.45 * high; p.R_z += 0.45 * high; p.L_x += 0.12 * c.side * high; p.R_x += 0.12 * c.side * high;
  p.alarm = high; p.lamps = 0.8 + 0.7 * high; p.all = high; p.shake = 0.25 * high + 0.7 * coil; p.noseY += 0.18 * high; p.noseBig += 0.1 * high;
  if (c.angry) { p.shake += 0.4; p.alarm = Math.max(p.alarm, 0.5); }
  wetEyes(p, c);
  if (lost) { // Nobody sees anything: the letters bump into each other, and the nose sniffs for the way.
    each(p, "roll", (i) => 0.2 * Math.sin(t * 13 + i * 2.1)); each(p, "y", (i) => 0.22 * Math.abs(Math.sin(t * 13 + i))); p.noseX += 0.5 * Math.sin(t * 9); p.noseZ += 0.4; p.alarm *= 0.2; p.all = 0;
  }
}

/** Water: first they squint and shake, then they are shut tight. */
function wetEyes(p: Pose, c: Cue): void {
  for (const e of ["L", "R"] as const) {
    const wet = e === "L" ? c.wetL : c.wetR, shut = e === "L" ? c.shutL : c.shutR, k = clamp(shut + wet * 0.75), j = Math.sin(c.clock * 31 + (e === "L" ? 0 : 2));
    if (k <= 0.02) continue;
    look(p, e, 1, 1, -0.25, 0.94, shut > 0 ? 1 : k * 0.8); p[`${e}_x`] += 0.10 * k * j; p[`${e}_y`] -= 0.18 * k; p[`${e}_ang`] += 0.15 * j * k;
  }
}

/** The blade in the ice: the hand is high beside the word, and the blade points down into the block at the edge. */
const ICE = { x: 4.6, y: FLOOR + 3.75, z: 0.95, a: -3.33 };
function slash(p: Pose, c: Cue): void {
  const { t, len, side } = c, k = clamp(t / len);
  wetEyes(p, c); both(p, 0.1, 0.1, 0.8, 1.12, c.blind ? 0 : 1); p.alarm = c.blind ? 0 : 1 - ramp(k, 0.5, 0.9); p.lamps = 1.4;
  if (c.blind) {
    // It cannot see: the blade goes past everything, and into the ice.
    const go = ramp(k, 0.05, 0.5), hit = Math.max(0, k - 0.5) * len; sword(p, side, UP.x + 0.6 * hump(k, 0.05, 0.5) + (ICE.x + 0.2 * side - UP.x) * go, UP.y + 1 + (ICE.y - UP.y - 1) * go, UP.z + (ICE.z - UP.z) * go, 0.7 + (ICE.a - 0.7) * go, 0.5 * hump(k, 0.05, 0.5));
    each(p, "roll", (i) => side * (0.2 - 0.42 * go) + 0.10 * ring(hit, 30, 6) * (1 + i * 0.2)); each(p, "tall", () => -0.12 * (1 - go) + 0.05 * go); p.shake = 1.3 * Math.exp(-hit * 9) * (k > 0.5 ? 1 : 0); return;
  }
  // One big cut from the top, out and down through the half of the sky where the player is. Everybody throws their weight behind it.
  const go = clamp((k - 0.08) / 0.62), s = go * go * (3 - 2 * go), after = ramp(k, 0.75, 1), pull = 1 - ramp(k, 0, 0.1);
  sword(p, side, UP.x - 0.4 + 0.9 * s, UP.y + 1.1 - 2.2 * s, 0.6 + 2.6 * Math.sin(s * Math.PI * 0.6), 0.8 - 3.0 * s, 0.55 * Math.sin(s * Math.PI)); sword(p, side, 4.5, FLOOR + 1.15, 1.2, -0.5, 0.1, after * 0.6);
  each(p, "roll", (i) => side * (0.3 * pull - 0.3 * hump(k, 0.1, 1.1)) * (1 + 0.1 * i)); each(p, "pitch", () => 0.24 * hump(k, 0.1, 0.95)); each(p, "tall", () => 0.12 * hump(k, 0.1, 0.8) - 0.18 * pull); each(p, "y", (i) => 0.25 * hump(k, 0.08 + 0.03 * i, 0.7)); each(p, "bend", () => -side * 0.3 * hump(k, 0.1, 0.8));
  p.L_x += side * 0.5 * hump(k, 0.1, 0.9); p.R_x += side * 0.5 * hump(k, 0.1, 0.9); p.L_z += 0.6; p.R_z += 0.6; p.sweep = s; p.swoosh = (k > 0.08 ? 1 : 0) * (1 - ramp(k, 0.7, 1)); p.shake = 0.5 * hump(k, 0.1, 0.9);
}

/** One round of pulling: two tugs, and a breath in which they notice that somebody watches. */
const ROUND = 1.35;
function stuck(p: Pose, c: Cue): void {
  const { t, len, side } = c, q = t % ROUND, tug = q < 0.9 ? Math.abs(Math.sin((q / 0.45) * Math.PI)) : 0, breath = hump(q, 0.92, ROUND), last = ramp(t, len - 0.35, len - 0.05), into = snap(t, 0, 0.12), hit = Math.exp(-t * 7), wob = ring(t, 27, 4);
  // The blade does not move. The hand does.
  sword(p, side, ICE.x + 0.2 * side - 0.08 * tug - 0.3 * last, ICE.y + 0.10 * tug + 0.9 * last, ICE.z, ICE.a + 0.05 * wob + 0.03 * tug * Math.sin(t * 46) + 0.7 * last, 0);
  // A tug-of-war: everybody leans away from the sword, and falls back.
  const far = into * (0.10 + 0.20 * tug - 0.06 * breath); each(p, "roll", (i) => side * far * (1.15 - 0.08 * i) + 0.08 * wob); each(p, "tall", () => 0.11 * tug - 0.05 * breath - 0.10 * hit); each(p, "bend", () => -side * 0.24 * tug); each(p, "x", () => -side * 0.24 * tug); each(p, "y", (i) => 0.09 * tug * (i % 2)); p.shake = 0.8 * hit + 0.25 * tug;
  // Who can see looks at the sword, then at the player: "Do not look at us!"
  both(p, 0.05, 0.05, -0.55, 1.12); stare(p, side * 0.8 + 0.3, -0.75, side * 0.8 - 0.3, -0.75, 1 - breath); p.L_gaze = p.R_gaze = breath; wetEyes(p, c);
  p.lamps = 0.35; p.cut = into; const thrill = 0.05 * Math.sin(t * 38), pull = into * (0.75 + 0.25 * tug);
  // The stalk that a star can cut stands far out, stretched thin.
  if (c.stage === 0) { p.noseY += (2.15 + thrill) * pull; p.noseZ += 0.55 * into; p.noseX = side * -0.25 * tug + thrill; p.noseBig = 1.12; p.O_tall += 0.06 * into; }
  else if (c.stage === 1) { p.loop = into * (0.95 + 0.1 * tug) + thrill * 0.5; p.S_roll *= 0.5; p.s_roll *= 0.4; p.s_x *= 0.3; }
  else { p.B_roll *= 0.45; p.B_bend *= 0.3; p.B_x *= 0.3; p.L_y += (1.25 + thrill) * pull; p.L_x += -0.1 - side * 0.15 * tug; p.L_z += 0.1; p.L_big = 1.25; p.B_tall -= 0.05 * into; }
}

/** Seconds after the cut at which the loose thing lands. */
const LAND_AT = 0.62;
function hurt(p: Pose, c: Cue): void {
  const { t } = c, hit = Math.exp(-t * 8), air = clamp(t / LAND_AT), down = ring(t - LAND_AT, 21, 6), who = [1, 3, 0][clamp(c.stage - 1, 0, 2)], name = LETTERS[who], shock = 1 - ramp(t, 0.85, 1.2);
  // The tug-of-war is over at once: everybody tumbles back.
  each(p, "roll", (i) => -0.32 * ring(t, 13, 3.2) * (1 + 0.2 * i)); each(p, "y", (i) => 0.45 * hump(t, 0.02 + 0.04 * i, 0.4 + 0.04 * i)); each(p, "tall", () => 0.14 * hump(t, 0, 0.35) - 0.16 * hump(t, 0.36, 0.56)); p.shake = hit;
  // The loose letter flies up, turns over once, and lands crooked.
  p[`${name}_y`] += 2.1 * Math.sin(air * Math.PI); p[`${name}_spin`] += (who === 0 ? 1 : -1) * Math.PI * 2 * air; p[`${name}_z`] += 1.1 * Math.sin(air * Math.PI); p[`${name}_tall`] += -0.22 * down - 0.2 * hump(t, LAND_AT, LAND_AT + 0.16); p[`${name}_roll`] += 0.2 * down;
  both(p, 0, 0, -0.5, 1.28, shock); const x = [-0.4, 0.9, -0.9][clamp(c.stage - 1, 0, 2)]; stare(p, x + 0.5 * ring(t, 25, 3), 0.7 - 1.4 * ramp(t, 0.35, 0.7), x + 0.5 * ring(t, 23, 3) - 0.3, 0.7 - 1.4 * ramp(t, 0.35, 0.7), shock); p.L_y += 0.3 * hump(t, 0, 0.5); p.R_y += 0.3 * hump(t, 0.05, 0.55);
  p.lamps = t < 0.5 ? (Math.sin(t * 60) > 0 ? 1.6 : 0) : 0.6;
}

function shuffle(p: Pose, c: Cue): void {
  // Like the game with the three cups. Who goes to the right runs in front, who goes to the left jumps over.
  const k = clamp(c.t / c.len), h = Math.sin(k * Math.PI);
  each(p, "z", (i) => (c.go[i] > 0 ? 1.7 : c.go[i] < 0 ? -1.2 : 0) * h); each(p, "y", (i) => (c.go[i] < 0 ? 2.0 * h : c.go[i] > 0 ? 0.22 * Math.abs(Math.sin(k * 16)) : 0.4 * Math.abs(Math.sin(k * 9)))); each(p, "roll", (i) => -0.10 * c.go[i] * h * 0.6); p.O_spin -= c.go[1] * k / 1.25;
  if (c.go[1] === 0) p.O_spin = 0; else p.O_spin += Math.round(c.go[1] / 1.25 / (Math.PI * 2)) * Math.PI * 2 * k + (c.go[1] / 1.25 - Math.round(c.go[1] / 1.25 / (Math.PI * 2)) * Math.PI * 2) * ramp(k, 0.6, 1);
  each(p, "tall", () => 0.08 * h - 0.14 * hump(k, 0.88, 1)); both(p, 0.02, 0, -0.1, 1.15, h); p.arms = 1 - ramp(k, 0, 0.15) + ramp(k, 0.85, 1); sword(p, -1, 5.0, 0.9, 0.4, -0.35, 0, h); sword(p, 1, 5.0, 0.9, 0.4, -0.35, 0, h); p.lamps = 1.2; p.all = 1;
}

function intro(p: Pose, c: Cue): void {
  // Up it comes: first the swords and the crouching word, then each eye pops up on its own.
  const k = clamp(c.t / c.len), a = over(c.t, 0.5, 0.85, 3), b = over(c.t, 0.68, 1.03, 3), n = over(c.t, 0.8, 1.1, 3);
  each(p, "tall", (i) => -0.28 * (1 - over(k, 0.45 + 0.08 * i, 0.8 + 0.06 * i, 2.5))); p.L_y -= 1.7 * (1 - a); p.R_y -= 1.7 * (1 - b); p.noseY -= 0.9 * (1 - n); both(p, 0.1, 0.1, 0.4, 1.1); look(p, "L", 1, 1, 0, 1, 1 - ramp(c.t, 0.6, 0.8)); look(p, "R", 1, 1, 0, 1, 1 - ramp(c.t, 0.8, 1));
  sword(p, -1, 4.0, 1.2, 1.0, 0.35, 0, 1 - ramp(k, 0.8, 1)); sword(p, 1, 4.0, 1.2, 1.0, 0.35, 0, 1 - ramp(k, 0.8, 1)); p.lamps = 1.5; p.all = 1;
}

/** Seconds of the exit: the word stands as S-O-B-S, the tears start, and they walk. */
export const SOBS = { stand: 1.5, cry: 2.0, umbrella: 2.7, walk: 4 };
function out(p: Pose, c: Cue): void {
  const { t } = c, k = clamp(t / SOBS.stand), air = Math.sin(k * Math.PI), land = t - SOBS.stand, sad = ramp(t, 1.65, 2.05), walk = ramp(t, SOBS.walk - 0.1, SOBS.walk + 0.4), step = t * 8.5;
  // They fall over each other, and for once they stand in a row all by themselves.
  copyPose(p, ZERO); each(p, "roll", (i) => LEAN[i] * 0.6); p.arms = 1 - ramp(t, 0, 0.12) + ramp(t, 1.7, 2.0); p.L_gaze = p.R_gaze = 0; p.noseX = 0; p.noseY = NOSE_UP; p.noseZ = 0.5; p.lamps = 0.7 * (1 - sad) + 0.25 * sad;
  each(p, "y", (i) => (1.5 + 0.7 * ((i * 3) % 4)) * air); each(p, "z", (i) => [1.6, 2.4, -1.4, -0.4][i] * air); each(p, "spin", (i) => [-1, 1, 1, -1][i] * Math.PI * 2 * ramp(k, 0, 1)); each(p, "tall", (i) => -0.2 * hump(land, 0, 0.2) + 0.08 * ring(land - 0.1, 20, 7) + (i ? 0 : 0));
  sword(p, -1, 4.6, FLOOR + 0.02, 1.8, 1.57, 0); sword(p, 1, 4.6, FLOOR + 0.02, 1.8, 1.57, 0); // dropped on the ice
  both(p, 0, 0, -0.4, 1.2); stare(p, 0.7 * Math.sin(t * 13), 0.4, -0.7 * Math.sin(t * 13), 0.4); p.L_y -= 0.5; p.R_y -= 0.5;
  // They read what they spell. One look at each other.
  const read_ = ramp(land, 0.0, 0.1) * (1 - sad); both(p, 0.05, 0.05, -0.3, 1.2, read_); stare(p, -0.8, -0.7, 0.8, -0.7, read_);
  // And then they cry like fountains, each with an own rhythm.
  const sob = (i: number) => Math.abs(Math.sin(t * 6.2 + i * 0.7)); both(p, 0.62, 0.75, -1, 1.12, sad); stare(p, 0.1, 0.5, -0.1, 0.5, sad); each(p, "tall", (i) => sad * (-0.10 + 0.09 * sob(i))); each(p, "nod", () => 0.18 * sad); each(p, "roll", (i) => sad * [0.12, 0.05, -0.12, 0.14][i]); p.L_y -= 0.35 * sad - 0.12 * sad * sob(0); p.R_y -= 0.35 * sad - 0.12 * sad * sob(2); p.noseY -= 0.35 * sad - 0.1 * sad * sob(1);
  p.tears = ramp(t, SOBS.cry, SOBS.cry + 0.25) * (1 - 0.45 * walk); p.umbrella = ramp(t, SOBS.umbrella, SOBS.umbrella + 0.25);
  // Off they go, arm in arm, left foot and right foot.
  each(p, "roll", (i) => walk * 0.13 * Math.sin(step + i * Math.PI)); each(p, "y", (i) => walk * 0.16 * Math.abs(Math.cos(step + i * Math.PI))); each(p, "yaw", () => 0.35 * walk); p.L_lookX += 0.5 * walk; p.R_lookX += 0.5 * walk; p.floe = 0.03 * walk * Math.sin(step);
}

/** Seconds that the change into an act takes. */
const INTO: Record<string, number> = { idle: 0.32, sign: 0.12, slash: 0.06, stuck: 0.06, hurt: 0.08, shuffle: 0.1, out: 0.1, intro: 0.01 };
export const intoTime = (act: string): number => INTO[act] ?? 0.2;

export function poseAct(p: Pose, act: string, c: Cue): void {
  copyPose(p, ZERO); rest(p, c);
  switch (act) {
    case "intro": intro(p, c); break;
    case "sign": sign(p, c); break;
    case "slash": slash(p, c); break;
    case "stuck": stuck(p, c); break;
    case "hurt": hurt(p, c); break;
    case "shuffle": shuffle(p, c); break;
    case "out": out(p, c); break;
    default: idle(p, c); wetEyes(p, c);
  }
  if (act !== "out" && act !== "hurt") react(p, act, c);
}

/** What the player's shots do, on top of any act. `wrong` falls from 1 to 0 in the rules. */
function react(p: Pose, act: string, c: Cue): void {
  const free = act === "stuck" || act === "slash" ? 0.35 : act === "sign" ? 0.6 : 1, t = c.clock;
  if (c.umbrella > 0.01) {
    // Rain? The nose holds up a tiny umbrella, and everybody wants to be under it.
    const k = c.umbrella * free; p.umbrella = c.umbrella; each(p, "x", (i) => [0.32, 0, -0.3, -0.5][i] * k); each(p, "roll", (i) => [-0.12, 0, 0.12, 0.2][i] * k); each(p, "tall", () => -0.09 * k); p.L_x += 0.5 * k; p.R_x -= 0.5 * k; p.L_y -= 0.25 * k; p.R_y -= 0.25 * k; both(p, 0.35, 0.45, -0.35, 1.05, k * (1 - Math.max(c.shutL, c.shutR))); stare(p, 0.4, 0.75, -0.4, 0.75, k);
  }
  if (c.wrong < 0.01) return;
  const k = 1 - c.wrong, on = hump(k, 0, 1) * free, full = ramp(k, 0, 0.12) * (1 - ramp(k, 0.8, 1)) * free;
  if (c.react === 1) {
    // The wheel gives O an idea: it rolls away in front of the others, and hurries back.
    const x = 5.2 * Math.sin(ramp(k, 0, 1) * Math.PI) * free; p.O_x += x; p.O_spin -= x / 1.25; p.O_z += 1.7 * full; p.O_y += 0.12 * Math.abs(Math.sin(k * 20)) * full; p.noseX += x * 0.92; p.noseZ += 1.2 * full; stare(p, 0.3 + x * 0.16, -0.6, -0.4 + x * 0.25, -0.7, full); both(p, 0, 0, -0.3, 1.2, full); p.B_roll -= 0.14 * full; p.B_bend -= 0.15 * full;
  } else if (c.react === 2) {
    // How beautiful we are! The eyes lean together and flutter their lids.
    const flutter = Math.max(0, Math.sin(k * 46)) * 0.5; p.L_x += 0.95 * full; p.R_x -= 0.95 * full; p.L_y += 0.12 * full * Math.sin(k * 14); p.R_y += 0.12 * full * Math.sin(k * 14 + 2); both(p, 0.18 + flutter, 0.3, -0.45, 1.25, full); stare(p, 0.85, 0.05, -0.85, 0.05, full); each(p, "tall", () => 0.07 * full); p.lamps = 0.8 + 0.8 * full; p.all *= 1 - full; p.B_roll -= 0.06 * full; p.S_roll += 0.08 * full;
  } else if (c.react === 3) {
    // Hot! They fan themselves with the swords.
    const f = Math.sin(t * 19); for (const s of [-1, 1]) sword(p, s, 4.0, 0.2, 1.9, 0.35 + 0.55 * f * s, 0.55, full * (act === "idle" ? 1 : 0.5)); each(p, "roll", (i) => 0.07 * f * (i % 2 ? 1 : -1) * full); each(p, "tall", (i) => (-0.2 + 0.05 * Math.sin(t * 9 + i)) * full); both(p, 0.5, 0.55, -0.7, 1, full); p.alarm = Math.max(p.alarm, 0.7 * full); p.noseBig += 0.25 * full;
  } else if (c.react === 4) {
    // Clang: the blade hit a stone, and everybody rings like a bell.
    const r = Math.exp(-k * 3.4); each(p, "x", (i) => 0.26 * r * Math.sin(t * 58 + i)); each(p, "bend", (i) => 0.34 * r * Math.sin(t * 44 + i * 2)); const s = c.side < 0 ? -1 : 1; if (s < 0) { p.wL_a += 0.8 * r * Math.sin(t * 50); p.wL_y += 0.8 * r; } else { p.wR_a += 0.8 * r * Math.sin(t * 50); p.wR_y += 0.8 * r; } p.L_x += 0.3 * r * Math.sin(t * 55); p.R_x -= 0.3 * r * Math.sin(t * 55); p.noseX += 0.4 * r * Math.sin(t * 47); both(p, 0, 0, -0.2, 1.25, r); stare(p, 0.6 * Math.sin(t * 40), 0, -0.6 * Math.sin(t * 40), 0, r);
  }
  p.shake += 0.15 * on;
}
