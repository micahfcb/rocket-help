/**
 * How the eleven friends dance, and the one joke that each of them has. Pure numbers: no pictures, no loading.
 *
 * Every joint has nine numbers: a step, a turn and a size. A loop writes one set, a joke writes a second set, and the
 * actor blends them. All friends hear the same beat, so the party looks like one party.
 */
import { clamp, hold, hump, over, ramp, ring, snap } from "./boss-kit.ts";

export const FRIENDS = ["egg", "letters", "unicorn", "hose", "teeth", "clock", "umbrella", "boot", "pot", "light", "glove"] as const;
export type FriendId = (typeof FRIENDS)[number];
/** Length of each joke in seconds, and the moment that a sound belongs to. */
export const JOKES: Record<FriendId, { len: number; hit: number; what: string }> = {
  egg: { len: 3.4, hit: 1.5, what: "It lowers its horns and charges like a bull, trips, rolls over, and sits there dizzy." },
  letters: { len: 5.0, hit: 1.5, what: "S and B jump over each other and back. It still says BOSS. They look proud, then they laugh, and jump with a whole turn." },
  unicorn: { len: 3.6, hit: 1.9, what: "A slow and very elegant turn with open wings, a bow, and a wink with glitter." },
  hose: { len: 3.6, hit: 1.5, what: "It spits a fountain straight up, looks after it, and gets it on its own head." },
  teeth: { len: 3.4, hit: 1.1, what: "The key winds up, the teeth chatter off in a circle, and then the jaw falls open and stays there. Snap." },
  clock: { len: 3.4, hit: 0.7, what: "It rings so hard that the hat flies up. The hat lands again, and the toes wiggle." },
  umbrella: { len: 3.8, hit: 1.2, what: "It closes because it is shy, pops open, flies up on its own wind, and sticks its tongue out." },
  boot: { len: 3.6, hit: 1.7, what: "The big nose itches, swells, and sneezes the boot backward." },
  pot: { len: 4.2, hit: 1.9, what: "It squats like a hen and lays a dumpling. Nobody is more surprised than the pot." },
  light: { len: 4.0, hit: 0.5, what: "Red light! All friends freeze in the middle of their dance. Green light: everyone goes on." },
  glove: { len: 3.6, hit: 0.6, what: "The hand turns to the side and talks like a hand puppet. Bla bla bla. Then it opens and winks." },
};
/** Between these moments of the traffic light's joke, nobody else moves. */
export const RED = { from: 0.5, to: 2.5 };

export const N = 9;
/** Eyes: upper lid left and right, lower lid left and right, look to the side, look up. Lamps: two lights. */
export type Face = { uL: number; uR: number; dL: number; dR: number; x: number; y: number; a: number; b: number };
export const face = (): Face => ({ uL: 0, uR: 0, dL: 0, dR: 0, x: 0, y: 0, a: 0, b: 0 });
/** What a pose may throw into the air. */
export type Throw = (kind: "drop" | "star" | "puff", bone: string, n: number, x: number, y: number, z: number, speed: number, up: number) => void;

/** Writes to the joints of one friend. */
export class Joints {
  p: Float32Array = new Float32Array(0); f = face(); private at: Map<string, number>;
  constructor(at: Map<string, number>) { this.at = at; }
  reset(p: Float32Array, f: Face): void { this.p = p; this.f = f; for (let i = 0; i < p.length; i += N) { p.fill(0, i, i + 6); p[i + 6] = p[i + 7] = p[i + 8] = 1; } f.uL = f.uR = 0.16; f.dL = f.dR = 0; f.x = f.y = 0; f.a = f.b = 0.35; }
  private i(n: string): number { const i = this.at.get(n); if (i === undefined) throw new Error(`no joint ${n}`); return i; }
  /** Step, in metres. */
  m(n: string, x: number, y = 0, z = 0): this { const i = this.i(n); this.p[i] += x; this.p[i + 1] += y; this.p[i + 2] += z; return this; }
  /** Turn. */
  r(n: string, x: number, y = 0, z = 0): this { const i = this.i(n) + 3; this.p[i] += x; this.p[i + 1] += y; this.p[i + 2] += z; return this; }
  s(n: string, x: number, y = x, z = x): this { const i = this.i(n) + 6; this.p[i] *= x; this.p[i + 1] *= y; this.p[i + 2] *= z; return this; }
  /** Taller and thinner, or flatter and wider. */
  tall(n: string, k: number): this { const w = 1 / Math.sqrt(k); return this.s(n, w, k, w); }
  lids(up: number, low = 0): this { const f = this.f; f.uL = f.uR = up; f.dL = f.dR = low; return this; }
  /** Laughing eyes. */
  glad(k: number): this { const f = this.f; f.uL += (0.70 - f.uL) * k; f.uR += (0.70 - f.uR) * k; f.dL += (1 - f.dL) * k; f.dR += (1 - f.dR) * k; return this; }
  look(x: number, y: number): this { this.f.x += x; this.f.y += y; return this; }
}

/** b: beats since the start. two: 0 to 1, how much of the second loop. e: energy, less in calm mode. */
export type Tune = { b: number; two: number; e: number; dt: number; throw: Throw };
const { sin, cos, abs, max, min, PI } = Math;
const hop = (b: number): number => abs(sin(b * PI)), sway = (b: number): number => sin(b * PI);
/** Up on the beat, and a short squeeze when it lands. */
const jump = (j: Joints, n: string, b: number, high: number, e: number): void => { const h = hop(b); j.m(n, 0, high * h * e).tall(n, 1 + 0.10 * e * (h - 0.45)); };
const SIDES = [["L", -1], ["R", 1]] as const;


export const LOOPS: Record<FriendId, (j: Joints, t: Tune) => void> = {
  // Flaps on every beat. Second: laughs, with the head back and the wings on its belly.
  egg(j, { b, two, e }) {
    const one = 1 - two; jump(j, "root", b, 0.16 * one, e); j.r("body", 0, 0, 0.13 * sway(b) * e * one).r("head", -0.30 * two + 0.05 * sin(b * PI * 4) * two * e, 0, -0.10 * sway(b) * e).r("body", -0.10 * two);
    for (const [n, s] of SIDES) { j.r("wing" + n, 0, 0, s * ((0.35 + 0.75 * hop(b + 0.5)) * one * e + 0.18 * two)).r("wing" + n, -0.5 * two); j.r("foot" + n, 0.5 * max(0, s * sway(b)) * one * e); }
    j.r("jaw", (0.35 + 0.2 * sin(b * PI * 4)) * two + 0.15 * hop(b) * one).glad(two);
  },
  // A wave runs through the word. Second: they laugh until the tears fly.
  letters(j, t) {
    const { b, two, e } = t, one = 1 - two; ["S", "O", "B", "Z"].forEach((n, i) => { const k = b - i * 0.25; jump(j, n, k, 0.26 * one + 0.06 * two, e); j.r(n, 0, 0, (0.09 * sway(k) + 0.05 * sin(b * PI * 4 + i) * two) * e).r(n + "1", -0.12 * two, 0, -0.10 * sway(k - 0.3) * e); });
    j.r("eyeR", 0, 0, 0.16 * sway(b - 0.3) * e).r("nose", 0, 0, 0.22 * sway(b - 0.6) * e).r("eyeL", 0, 0, 0.16 * sway(b - 0.9) * e).glad(two); j.f.b = 0.25 + 0.5 * hop(b); j.f.a = 0.25 + 0.6 * hop(b + 0.5);
    if (two > 0.6) { t.throw("drop", "eyeR1", 5 * t.dt, -0.15, 0.05, 0.25, 1.1, 1.6); t.throw("drop", "eyeL1", 5 * t.dt, 0.15, 0.05, 0.25, 1.1, 1.6); }
  },
  // Steps from side to side like in a ballroom. Second: waves with one wing.
  unicorn(j, { b, two, e }) {
    const s = sway(b * 0.5); j.m("root", 0.14 * s * e, 0.07 * hop(b) * e).r("body", 0, 0.22 * s * e, -0.05 * s * e).r("head", 0.04 * hop(b) * e, 0.10 * s * e, 0.11 * s * e).r("tail", 0.15, 0, -0.35 * s * e);
    j.r("wingL", 0, 0.12 * hop(b), -((-0.15 + 0.1 * e) + 0.25 * hop(b) * e)).r("wingR", 0, -0.12 * hop(b), ((-0.15 + 0.1 * e) + 0.25 * hop(b) * e) * (1 - two) + (0.35 + 0.28 * sin(b * PI * 2)) * two).glad(two);
  },
  // The long neck swings like a snake to a flute. Second: nods fast, with clapping jaws.
  hose(j, { b, two, e }) {
    const one = 1 - two; j.tall("root", 1 + 0.05 * (hop(b) - 0.5) * e).r("neck", 0.10 * two + 0.05 * hop(b) * e, 0.10 * sway(b * 0.5) * e, 0.16 * sway(b * 0.5) * e * one).r("head", 0.16 * hop(b * 2) * two * e, 0.18 * sway(b * 0.5) * e, -0.20 * sway(b * 0.5 - 0.2) * e * one).r("tail", 0, 0, 0.16 * sway(b) * e).r("jaw", 0.10 + 0.32 * hop(b * 2) * two * e + 0.12 * hop(b) * one).glad(two);
  },
  // Chatters the rhythm. Second: a huge laugh, and the brows go up.
  teeth(j, { b, two, e }) {
    const open = 0.16 * hop(b * 2) * (1 - two) + (0.38 + 0.10 * sin(b * PI * 4)) * two; jump(j, "root", b, 0.13, e); j.r("low", 0.12 * two, 0.14 * sway(b * 0.5) * e, 0.05 * sway(b) * e).r("up", -open * (0.5 + 0.5 * e)).r("key", 0, b * PI * 0.5).r("tail", 0, 0, 0.22 * sway(b * 2) * e).m("browL", 0, 0.07 * hop(b) + 0.12 * two).m("browR", 0, 0.07 * hop(b + 0.5) + 0.12 * two);
  },
  // The case bobs on its spring. Second: taps with the toes and twirls the moustache.
  clock(j, { b, two, e }) {
    const s = sway(b * 0.5); j.m("case", 0.10 * s * e, 0.09 * (hop(b) - 0.5) * e).r("case", 0.05 * hop(b) * e, 0.14 * s * e, -0.10 * s * e).r("spring", 0, 0, -0.10 * s * e).m("hat", 0, 0.05 * hop(b) * e).r("hat", 0, 0, 0.10 * sway(b) * e).r("bells", 0, 0, 0.02 * sin(b * PI * 6) * two);
    j.r("toes", -0.10 * hop(b) * e - 0.30 * hop(b * 2) * two * e).r("handR", 0, 0, 0.10 * sway(b) * e + 0.30 * hop(b) * two).r("handL", 0, 0, -0.10 * sway(b) * e - 0.30 * hop(b) * two).glad(two).look(0.25 * s, 0);
  },
  // The roof turns and pumps. Second: tips the roof like a hat, to the left and to the right.
  umbrella(j, { b, two, e }) {
    const one = 1 - two, h = hop(b), s = sway(b * 0.5); jump(j, "root", b, 0.10 * one, e); j.r("root", 0, 0, 0.07 * s * e).r("head", 0, 0.16 * s * e, -0.05 * s * e).s("crown", 1 - 0.10 * h * e, 1 + 0.10 * h * e, 1 - 0.10 * h * e).r("crown", 0.12 * two, b * PI * 0.25 * one, 0.36 * s * two * e).s("tongue", 0.6, 0.02, 0.02).glad(two);
  },
  // Stamps. Second: laughs with its loose sole.
  boot(j, { b, two, e }) {
    const one = 1 - two, h = hop(b); j.r("root", 0, 0.10 * sway(b * 0.5) * e, 0.07 * sway(b) * e * one).r("base", -(0.10 * h * one + (0.16 + 0.09 * sin(b * PI * 4)) * two) * e).r("shaft", 0.05 * h * e, 0, -0.08 * sway(b) * e).r("nose", 0, 0, 0.10 * sway(b * 2) * e * 0.6).tall("nose", 1 + 0.06 * sway(b * 2) * e).r("laces", 0.10 * h * e, 0, 0.18 * sway(b - 0.2) * e).r("flap", -0.18 * h * e).m("browL", 0, 0.05 * h + 0.05 * two - 0.08).m("browR", 0, 0.05 * hop(b + 0.5) + 0.05 * two - 0.08).glad(two);
  },
  // Flaps its handles and lets the lid clap. Second: scratches with one foot like a hen.
  pot(j, { b, two, e }) {
    const one = 1 - two, h = hop(b), s = sway(b); j.s("dumpling", 0.001).m("body", 0, -0.07 * (1 - h) * e).r("body", 0.10 * two, 0.10 * sway(b * 0.5) * e, 0.09 * s * e * one).r("lid", -(0.05 + 0.16 * h) * e).r("jaw", 0.25 * h * e);
    for (const [n, k] of SIDES) j.r("wing" + n, 0, 0, k * (0.15 + 0.50 * h) * e * one).m("brow" + n, 0, 0.03 * h).r("leg" + n, -0.45 * max(0, k * s) * one * e).m("leg" + n, 0, 0.10 * max(0, k * s) * one * e);
    j.r("legR", (0.35 * sin(b * PI * 2) - 0.10) * two * e).m("legR", 0, 0.08 * two * e).glad(two).look(0, -0.4 * two);
  },
  // Red and green on the beat, and both gloves point up in turns. Second: waves with both hands.
  light(j, { b, two, e }) {
    const s = sway(b * 0.5), one = 1 - two; j.r("root", 0, 0, 0.05 * s * e).r("board", 0, 0.22 * s * e, 0.06 * sway(b) * e).m("board", 0, 0.06 * hop(b) * e).r("hat", 0, 0, -0.10 * sway(b) * e).m("hat", 0, 0.04 * hop(b) * e);
    for (const [n, k] of SIDES) { const up = (0.9 + 0.75 * max(0, k * sway(b * 0.5) * 1.4)) * one * e + (2.1 + 0.22 * sin(b * PI * 2 + (k > 0 ? 0 : 0.6))) * two + 0.4 * (1 - e); j.r("arm" + n, 0, 0, k * up).r("hand" + n, 0, 0, k * 0.25 * sin(b * PI * 2) * two).r("tash" + n, 0, 0, k * 0.10 * hop(b) * e); }
    j.f.a = 0.2 + 1.1 * clamp(sway(b) * 2); j.f.b = 0.2 + 1.1 * clamp(-sway(b) * 2); j.glad(two);
  },
  // All fingers dance, one after the other. Second: waves.
  glove(j, { b, two, e }) {
    const one = 1 - two; jump(j, "root", b, 0.08 * one, e); j.r("palm", 0, 0.14 * sway(b * 0.5) * e * one, 0.07 * sway(b * 0.5) * e * one + 0.32 * sway(b) * two * e).r("root", 0, 0, -0.03 * sway(b) * e);
    for (let i = 0; i < 4; i++) j.r(`f${i}`, 0.55 * hop(b * 0.5 - i * 0.12) * one * e - 0.06, 0, (0.18 - i * 0.12) * (0.6 + 0.9 * two)); j.r("thumb", 0, 0, 0.10 + 0.30 * hop(b) * e).m("brow", 0, 0.08 * hop(b)).glad(two);
  },
};

export const ACTS: Record<FriendId, (j: Joints, t: number, k: Tune) => void> = {
  egg(j, t, { e, dt, throw: out }) {
    const low = hold(t, 0, 0.3, 1.3, 1.5), go = ramp(t, 1.15, 1.5), roll = snap(t, 1.45, 2.15), back = ramp(t, 2.6, 3.3), sit = hold(t, 2.05, 2.2, 2.7, 3.1), scrape = max(0, sin(t * 16)) * hold(t, 0.35, 0.45, 1.0, 1.1);
    j.m("root", 0, 0.45 * hump(t, 1.45, 2.1) * e + 0.75 * (1 - cos(roll * PI * 2)), (-0.12 * low + 0.75 * go) * (1 - back) - 0.75 * sin(roll * PI * 2)).r("root", 0.35 * low + roll * PI * 2, 0, 0).r("head", 0.45 * low, 0, 0.25 * sin(t * 9) * sit * e).r("footR", 0.8 * scrape * e); for (const [n, s] of SIDES) j.r("wing" + n, 0.7 * low, 0, s * (0.2 * low + 1.5 * hump(t, 1.4, 2.2) + 0.15 * sit)); j.tall("body", 1 - 0.14 * hump(t, 2.05, 2.35));
    j.lids(0.30 * low + 0.10, 0).look(0.55 * sin(t * 9) * sit, 0.4 * cos(t * 9) * sit - 0.2 * low).glad(hold(t, 2.75, 2.9, 3.3, 3.4)); if (scrape > 0.5) out("puff", "footR", 26 * dt, 0, 0, -0.05, 0.9, 0.5); if (t > 2.06 && t - dt <= 2.06) out("star", "head", 5, 0, 0.5, 0, 1.3, 1.6);
  },
  letters(j, t, { e, b, dt, throw: out }) {
    // The B stands at the far left, the S is third. The width of the way is known from the model. In the air they cross, and they always land as BOSS.
    const at = hump(t, 0.45, 1.3), turn = ramp(t, 3.55, 4.3) * PI * 2, high = hump(t, 0.55, 1.3) + hump(t, 3.55, 4.3), wind = hump(t, 0.2, 0.62) + hump(t, 3.2, 3.62), land = hump(t, 1.28, 1.6) + hump(t, 4.28, 4.6), proud = hold(t, 1.6, 1.9, 2.7, 2.9), laugh = hold(t, 2.7, 2.9, 3.3, 3.5) + ramp(t, 4.5, 4.7) * (1 - ramp(t, 4.8, 5));
    j.m("S", -WORD * at, 1.05 * high * (0.6 + 0.4 * e), 0.55 * high).m("B", WORD * at, 0.35 * high, -0.45 * high).r("S", 0, 0, 0.35 * at - turn).r("B", 0, 0, -0.30 * at + turn); for (const n of ["S", "B"]) j.tall(n, 1 - 0.18 * wind - 0.16 * land + 0.10 * high);
    for (const n of ["S", "O", "B", "Z"]) j.tall(n, 1 + 0.10 * proud).r(n + "1", -0.16 * proud - 0.2 * laugh, 0, 0.08 * sin(b * PI * 4) * laugh * e); j.m("O", 0, 0.12 * hump(t, 1.0, 1.3), 0).tall("O", 1 - 0.12 * high); j.look(0.4 * high, 0.2 * proud).lids(0.16 + 0.26 * proud, 0).glad(laugh); j.f.a = 0.3 + 1.2 * proud; j.f.b = 0.3 + 1.2 * proud;
    if (laugh > 0.6) for (const n of ["eyeR1", "eyeL1"]) out("drop", n, 9 * dt, 0, 0, 0.25, 1.4, 1.8); if (t > 1.3 && t - dt <= 1.3) { out("puff", "S", 5, 0, 0, 0.2, 1.2, 0.4); out("puff", "B", 5, 0, 0, 0.2, 1.2, 0.4); }
  },
  unicorn(j, t, { e, dt, throw: out }) {
    const wide = hold(t, 0.1, 0.5, 2.7, 3.2), spin = ramp(t, 0.35, 1.75), bow = hold(t, 1.75, 2.05, 2.35, 2.7), wink = hold(t, 2.45, 2.6, 3.1, 3.3);
    j.m("root", 0, 0.30 * hump(t, 0.35, 1.75) * e).r("root", 0, spin * PI * 2).r("body", 0.38 * bow).r("head", 0.30 * bow - 0.12 * hump(t, 0.35, 1.75), 0, 0.22 * wink).r("tail", 0.4 * wide); j.r("wingL", 0, 0.25 * wide, -(-0.05 * (1 - wide) + 0.35 * wide + 0.12 * sin(t * 12) * hump(t, 0.35, 1.75))).r("wingR", 0, -0.25 * wide, -0.05 * (1 - wide) + 0.35 * wide + 0.12 * sin(t * 12) * hump(t, 0.35, 1.75) - 0.5 * bow);
    j.lids(0.16 + 0.55 * hump(t, 0.35, 1.75) + 0.5 * bow, 0); j.f.uR += (1.1 - j.f.uR) * wink; j.f.dR += 0.35 * wink; if (t > 0.4 && t < 1.8) out("star", "head", 16 * dt, 0, 0.9, 0.1, 0.7, 0.4); if (t > 2.6 && t - dt <= 2.6) out("star", "head", 7, 0.35, 0.3, 0.5, 1.2, 1.3);
  },
  hose(j, t, { e, dt, throw: out }) {
    const gulp = hump(t, 0, 0.7), up = hold(t, 0.55, 0.85, 1.55, 1.8), after = hold(t, 1.5, 1.7, 2.0, 2.1), wet = hold(t, 2.1, 2.15, 2.9, 3.3), shake = hold(t, 2.55, 2.65, 3.2, 3.4);
    j.tall("root", 1 - 0.12 * gulp + 0.08 * up).r("neck", -0.25 * up - 0.18 * after + 0.12 * wet, 0, 0.05 * sin(t * 30) * shake * e).r("head", -0.75 * up - 0.45 * after + 0.18 * wet, 0.30 * sin(t * 32) * shake * e, 0).r("jaw", 0.15 + 0.45 * up).r("tail", 0, 0, 0.3 * sin(t * 14) * up * e).tall("head", 1 - 0.15 * hump(t, 2.1, 2.35)); j.look(0, 0.7 * (up + after)).lids(0.10 + 0.55 * wet, 0.5 * wet).glad(ramp(t, 3.1, 3.3));
    if (t > 0.8 && t < 1.5) out("drop", "jaw", 46 * dt, -0.1, 0.15, 0.2, 0.55, 5.2); if (t > 2.1 && t - dt <= 2.1) out("drop", "head", 14, 0, 0.75, 0.1, 2.2, 1.4); if (shake > 0.5) out("drop", "head", 30 * dt, 0, 0.4, 0.1, 2.4, 1.0);
  },
  teeth(j, t, { e, dt, throw: out }) {
    const wind = ramp(t, 0, 0.7), run = hold(t, 0.8, 0.95, 2.0, 2.15), way = ramp(t, 0.8, 2.1), a = way * PI * 2, stuck = hold(t, 2.1, 2.25, 2.85, 2.93);
    j.r("key", 0, -wind * PI * 3 + ramp(t, 0.8, 2.1) * PI * 7).tall("root", 1 - 0.14 * hump(t, 0.1, 0.85)).m("root", 0.55 * sin(a), 0.16 * abs(sin(t * 26)) * run * e, 0.55 * (cos(a) - 1) + 0.3 * hump(t, 0.8, 2.1)).r("root", 0, 0.9 * sin(a) * run); j.r("up", -0.34 * abs(sin(t * 26)) * run - 0.95 * over(t, 2.05, 2.3) * stuck).r("low", 0.10 * stuck, 0, 0.05 * sin(t * 40) * run * e);
    j.m("browL", 0, 0.20 * stuck).m("browR", 0, 0.20 * stuck).r("browL", 0, 0, 0.35 * stuck).r("browR", 0, 0, -0.35 * stuck).r("tail", 0, 0, 0.5 * sin(t * 24) * run).tall("root", 1 + 0.12 * ring(t - 2.93, 26, 7)); if (run > 0.5) out("puff", "root", 12 * dt, 0, 0.05, -0.2, 0.7, 0.3); if (t > 2.95 && t - dt <= 2.95) out("star", "up", 5, 0, 0.1, 1.1, 1.3, 0.9);
  },
  clock(j, t, { e }) {
    const bell = hold(t, 0.1, 0.25, 1.5, 1.7), z = sin(t * 70) * bell * e, fly = hump(t, 0.7, 1.95), land = hump(t, 1.93, 2.2), toes = hold(t, 2.05, 2.2, 3.1, 3.3), twirl = ramp(t, 0.2, 1.7);
    j.r("case", 0, 0, 0.06 * z).m("case", 0.03 * z, 0.10 * bell - 0.16 * land).r("bells", 0, 0, 0.16 * z).m("bells", 0, 0.05 * bell).m("hat", 0, 1.15 * fly * (0.55 + 0.45 * e)).r("hat", 0, ramp(t, 0.7, 1.95) * PI * 2, 0.25 * hump(t, 0.7, 1.95)).r("handR", 0, 0, twirl * PI * 4).r("handL", 0, 0, -twirl * PI * 4).r("toes", -(0.25 + 0.28 * sin(t * 18)) * toes * e).r("spring", 0, 0, 0.05 * sin(t * 9) * toes);
    j.look(0, 0.75 * hold(t, 0.7, 0.85, 1.8, 2.0) - 0.7 * toes).lids(0.04 + 0.1 * toes, 0).glad(hold(t, 2.5, 2.7, 3.2, 3.4));
  },
  umbrella(j, t, { e, dt, throw: out }) {
    const shy = hold(t, 0.1, 0.45, 1.12, 1.24), pop = ring(t - 1.2, 18, 5), fly = hold(t, 1.3, 1.9, 2.35, 3.0), spin = ramp(t, 1.25, 3.0), blep = hold(t, 2.95, 3.1, 3.5, 3.7);
    j.s("crown", 1 - 0.72 * shy + 0.14 * pop, 1 + 0.55 * shy, 1 - 0.72 * shy + 0.14 * pop).m("crown", 0, -0.42 * shy).r("crown", 0, spin * PI * 4).r("head", 0.18 * shy, 0.6 * shy, 0).m("root", 0, 0.85 * fly * (0.4 + 0.6 * e)).r("root", 0.05 * sin(t * 5) * fly, 0, 0.13 * sin(t * 6) * fly * e).tall("root", 1 - 0.10 * hump(t, 2.95, 3.2)); j.s("tongue", 0.6 + 0.3 * blep, 0.02 + 0.26 * blep, 0.02 + 0.18 * blep);
    j.lids(0.16 + 0.45 * shy - 0.12 * fly, 0).look(0.35 * shy, 0.4 * hold(t, 1.2, 1.3, 1.7, 1.9) - 0.6 * hold(t, 1.9, 2.1, 2.8, 3.0)).glad(blep); if (t > 1.22 && t - dt <= 1.22) out("star", "crown", 8, 0, 0.1, 0.2, 2.2, 0.8);
  },
  boot(j, t, { e, dt, throw: out }) {
    const itch = hold(t, 0, 0.2, 1.4, 1.6), draw = ramp(t, 0.6, 1.62) * (1 - ramp(t, 1.66, 1.74)), bang = snap(t, 1.66, 1.9), back = ramp(t, 2.6, 3.4), daze = hold(t, 1.95, 2.1, 2.6, 2.9), out1 = hump(t, 1.64, 2.0);
    j.r("nose", 0, 0.12 * sin(t * 24) * itch * (1 - draw), 0.10 * sin(t * 19) * itch * (1 - draw)).s("nose", 1 + 0.42 * draw - 0.16 * out1).r("base", -0.20 * draw + 0.10 * out1).r("shaft", -0.20 * draw + 0.40 * out1).r("laces", -0.35 * draw + 0.9 * out1 + 0.3 * ring(t - 1.9, 20, 4)).r("flap", -0.5 * draw + 0.9 * out1).m("root", 0, 0.28 * out1 * e, (-0.62 * bang) * (1 - back)); j.r("root", 0, 0.10 * sin(t * 7) * daze, 0.05 * sin(t * 9) * daze);
    j.m("browL", 0, 0.14 * draw - 0.08).m("browR", 0, 0.14 * draw - 0.08).lids(0.12 + 0.35 * draw + 0.8 * out1, 0.4 * out1).look(0.30 * sin(t * 24) * itch * 0.4 + 0.5 * sin(t * 9) * daze, -0.7 * itch).glad(hold(t, 2.8, 3.0, 3.4, 3.6)); if (t > 1.68 && t - dt <= 1.68) { out("puff", "nose", 9, 0, -0.1, 0.35, 2.6, 0.5); out("star", "nose", 6, 0, 0, 0.4, 2.6, 1.0); }
  },
  pot(j, t, { e, dt, throw: out }) {
    const squat = hold(t, 0.1, 0.5, 1.95, 2.15), press = hold(t, 0.8, 1.0, 1.8, 1.9), up = hump(t, 1.9, 2.3), look = hold(t, 2.35, 2.6, 3.3, 3.5), glad = hold(t, 3.3, 3.45, 4.0, 4.2), egg = ramp(t, 1.78, 1.95) * (1 - ramp(t, 3.95, 4.15)), z = sin(t * 50) * press * e;
    j.m("body", 0.012 * z, -0.42 * squat + 0.16 * up).r("body", 0.40 * look, 0, 0.02 * z).r("lid", -0.10 * abs(sin(t * 26)) * press - 0.75 * up * e).r("jaw", 0.45 * look + 0.3 * up); for (const [n, s] of SIDES) j.r("wing" + n, 0, 0, s * (0.35 * squat + 1.1 * up + 0.6 * glad * hop(t * 5))).s("leg" + n, 1, 1 - 0.36 * squat, 1).r("leg" + n, 0, s * 0.35 * squat).m("brow" + n, 0, 0.10 * (up + look) - 0.04 * press);
    j.s("dumpling", max(0.001, egg * (1 + 0.25 * ring(t - 1.92, 22, 5)))).m("dumpling", 0, 0, 0.95 * ramp(t, 2.0, 2.45)).r("dumpling", 0, 0.9 * ramp(t, 2.0, 2.45), 0).m("root", 0, 0.12 * hop(t * 2.5) * glad * e, -0.35 * hold(t, 1.95, 2.3, 3.7, 4.1)); j.lids(0.16 + 0.62 * press - 0.16 * (up + look), 0.35 * press).look(0, -0.85 * look).glad(glad); if (t > 1.92 && t - dt <= 1.92) out("puff", "dumpling", 7, 0, 0.1, 0, 1.4, 0.4);
  },
  light(j, t, { e, b }) {
    const red = hold(t, 0.25, 0.5, 2.4, 2.55), go = hold(t, 2.5, 2.85, 3.6, 4.0), peek = hold(t, 0.9, 1.1, 2.2, 2.4), side = sin((t - 1.1) * 3.4);
    j.r("armR", 0, 0, 2.55 * over(t, 0.1, 0.52, 1.2) * (1 - ramp(t, 2.45, 2.85)) + (1.7 + 0.8 * sin(b * PI * 2)) * go).r("armL", 0, 0, -0.55 * red - (1.7 + 0.8 * sin(b * PI * 2 + 1)) * go).r("board", 0, 0.42 * side * peek, 0).s("handR", 1 + 0.30 * red).tall("board", 1 + 0.05 * red).m("root", 0, 0.16 * hop(b) * go * e).m("hat", 0, 0.45 * hump(t, 2.5, 3.0) * e).r("tashR", 0, 0, -0.14 * red + 0.2 * go).r("tashL", 0, 0, 0.14 * red - 0.2 * go);
    j.f.a = 0.05 + 2.6 * red; j.f.b = 0.05 + 2.6 * go; j.lids(0.16 + 0.20 * red, 0.15 * red).look(0.7 * side * peek, 0).glad(go);
  },
  glove(j, t, { e }) {
    const on = hold(t, 0.1, 0.45, 2.1, 2.4), talk = on * abs(sin(t * 10.5)) * (sin(t * 3.1) > -0.75 ? 1 : 0.15), wink = hold(t, 2.45, 2.65, 3.2, 3.5);
    // A puppet: the four fingers are its upper jaw, the thumb is the lower one.
    j.r("palm", 0.05 * on, -1.15 * on, 0.05 * sin(t * 6) * on * e - 0.14 * wink).m("palm", 0, 0.10 * talk * e); for (let i = 0; i < 4; i++) j.r(`f${i}`, (1.45 - 0.75 * talk) * on - 0.10 * wink, 0, (0.10 - i * 0.07) * on + (0.30 - i * 0.20) * wink); j.r("thumb", (1.15 + 0.30 * talk) * on, 0.6 * on, 0.35 * wink).m("root", 0, 0.14 * hump(t, 2.4, 2.8) * e);
    j.m("brow", 0, 0.10 * talk + 0.10 * wink).look(0.55 * on, 0.1); j.f.uL += (1.1 - j.f.uL) * wink; j.f.dL += 0.4 * wink;
  },
};
/** How far S and B stand apart, in metres. The file says it. */
export let WORD = 0;
export const setWord = (x: number): void => { WORD = x; };
/** When a friend does its second loop: four beats out of sixteen, and never all at once. */
export const second = (b: number, i: number): number => { const k = (b + i * 5.5) % 16; return min(ramp(k, 10, 10.6), 1 - ramp(k, 14.8, 15.4)); };
