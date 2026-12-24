/**
 * How music is written here. All tunes are written in C and moved to the key of the piece.
 * A piece has phrases (what the harmony and the tunes do) and layers (who plays, and when they may join).
 */

/** What the game feels like now. The director writes it, and the layers read it. */
export type Mood = {
  /** How close the planet is to being too hot, 0 to 1. */
  heat: number;
  /** Fires that burn in view of the game. */
  fires: number;
  /** Progress of the climb, 0 to 1. */
  climb: number;
  /** Boss: -1 while it shows itself, then 0, 1, 2. */
  stage: number;
  /** How much of the planet celebrates, 0 to 1. */
  party: number;
  /** The last party: how many of the eleven friends are there. */
  friends?: number;
  /** Quiet moments: choosing a gift, looking at a result. */
  rest: boolean;
};
export const calm = (): Mood => ({ heat: 0, fires: 0, climb: 0, stage: 0, party: 0, rest: false });

/** beat within the bar, MIDI note, length in beats, strength */
export type Note = { beat: number; midi: number; len: number; vel: number };
export type Chord = { root: number; minor: boolean; tones: number[] };
export type Bar = {
  /** Chords of this bar, each with its first beat and its length. */
  chords: { beat: number; len: number; chord: Chord }[];
  phrase: Phrase;
  /** Bar within the phrase, and how many bars this piece has played. */
  n: number;
  count: number;
  mood: Mood;
  random: () => number;
};
export type Phrase = {
  bars: number;
  /** One entry per bar. "F G" is half a bar each. */
  chords: string[];
  /** Named tunes over the whole phrase. */
  tunes?: Record<string, Note[]>;
};
export type Layer = {
  /** Instrument in the bank. Instruments with several recorded notes are found by the nearest one. */
  inst: string;
  gain: number;
  /** 0 to 1. A layer enters on a beat and leaves at a bar line. */
  on?: (m: Mood) => number;
  play: (bar: Bar) => Note[];
  /** Melodies keep their voice longer than accompaniment. */
  lead?: boolean;
  drum?: boolean;
};
export type Score = {
  id: string;
  bpm: number | ((m: Mood) => number);
  /** Semitones above C. It may change with the mood, and then waits for the next phrase. */
  key: number | ((m: Mood) => number);
  minor: boolean;
  phrases: Phrase[];
  /** Indexes of phrases in fixed order at the start. After that, any order without repeats. */
  opening?: number[];
  /** Plays once and stops. */
  once?: boolean;
  layers: Layer[];
};

const NAMES: Record<string, number> = { C: 0, Db: 1, D: 2, Eb: 3, E: 4, F: 5, Gb: 6, G: 7, Ab: 8, A: 9, Bb: 10, B: 11 };

/** "C4 1 E4 .5 - 2": notes with their length in beats. "-" is a rest. A "!" after the length makes the note strong. */
export function tune(text: string): Note[] {
  const words = text.trim().split(/\s+/), out: Note[] = [];
  let beat = 0;
  for (let i = 0; i < words.length; i += 2) {
    const strong = words[i + 1]?.endsWith("!"), len = parseFloat(words[i + 1]), m = /^([A-G]b?)(\d)$/.exec(words[i]);
    if (!(len > 0)) throw new Error(`Not a length: ${words[i + 1]}`);
    if (m) out.push({ beat, midi: 12 * (Number(m[2]) + 1) + NAMES[m[1]], len, vel: strong ? 1 : 0.85 });
    else if (words[i] !== "-") throw new Error(`Not a note: ${words[i]}`);
    beat += len;
  }
  return out;
}
/** Even halves become long and short, like a jig or a night in a jazz bar. Patterns of 12 steps fit to it. */
export const swing = (notes: Note[]): Note[] => {
  const at = (b: number) => { const f = b % 1; return b - f + (f < 0.5 ? (f * 4) / 3 : 2 / 3 + ((f - 0.5) * 2) / 3); };
  return notes.map((n) => ({ ...n, beat: at(n.beat), len: at(n.beat + n.len) - at(n.beat) }));
};
export function chord(name: string): Chord {
  const m = /^([A-G]b?)(m?)$/.exec(name);
  if (!m) throw new Error(`Not a chord: ${name}`);
  const root = NAMES[m[1]], minor = m[2] === "m";
  return { root, minor, tones: [root, root + (minor ? 3 : 4), root + 7] };
}
/** The chord that sounds at a beat of the bar. */
export const at = (bar: Bar, beat: number): Chord => bar.chords.filter((c) => c.beat <= beat + 1e-6).pop()!.chord;
/** The chord tone nearest to a height. */
export function near(c: Chord, midi: number, skip = 0): number {
  const all: number[] = [];
  for (const t of c.tones) for (let o = 0; o < 10; o++) all.push(t + 12 * o);
  all.sort((a, b) => a - b);
  let i = 0;
  while (i < all.length - 1 && Math.abs(all[i + 1] - midi) <= Math.abs(all[i] - midi)) i++;
  return all[Math.min(all.length - 1, Math.max(0, i + skip))];
}

// ------------------------------------------------------------ ways to play

/** A melody from the phrase. `shift` in semitones, `part` picks the tune. */
export const sing = (part: string, shift = 0, vel = 1): Layer["play"] => (bar) =>
  (bar.phrase.tunes?.[part] ?? []).filter((n) => n.beat >= bar.n * 4 && n.beat < bar.n * 4 + 4).map((n) => ({ ...n, beat: n.beat - bar.n * 4, midi: n.midi + shift, vel: n.vel * vel }));

/** Whole chords on instruments that contain a chord. Major and minor are two recordings. */
export const hold = (minor: boolean): Layer["play"] => (bar) =>
  bar.chords.filter((c) => c.chord.minor === minor).map((c) => ({ beat: c.beat, midi: 60 + ((c.chord.root + 5) % 12) - 5, len: c.len, vel: 1 }));

/**
 * A pattern on chord tones, one letter per step: "0" is the tone nearest to `height`, "1" the next higher one, "a" one lower,
 * "." a rest, and a capital X the loud base tone. The bar is divided by the number of steps.
 */
export const figure = (pattern: string, height: number, len = 0.5): Layer["play"] => (bar) => {
  const steps = pattern.length, out: Note[] = [];
  for (let i = 0; i < steps; i++) {
    const s = pattern[i];
    if (s === ".") continue;
    const beat = (i * 4) / steps, k = s === "X" ? 0 : s >= "a" ? 96 - s.charCodeAt(0) : Number(s);
    out.push({ beat, midi: near(at(bar, beat), height, k), len, vel: s === "X" ? 1 : i % 2 ? 0.62 : 0.8 });
  }
  return out;
};
/** The base: roots, with a fifth where the pattern says 5 and an octave for 8. */
export const ground = (pattern: string, len = 0.5, base = 36): Layer["play"] => (bar) => {
  const out: Note[] = [];
  for (let i = 0; i < pattern.length; i++) {
    const s = pattern[i];
    if (s === ".") continue;
    const beat = (i * 4) / pattern.length, root = base + ((at(bar, beat).root + 8) % 12) - 8 + 12;
    out.push({ beat, midi: root + (s === "5" ? -5 : s === "8" ? 12 : 0), len, vel: i % 4 === 0 ? 1 : 0.75 });
  }
  return out;
};
/** Drums: "9" is loudest, "1" a whisper. Several patterns take turns, the last one is the fill before a new phrase. */
export const drum = (...patterns: string[]): Layer["play"] => (bar) => {
  const last = bar.n === bar.phrase.bars - 1 && patterns.length > 1;
  const p = last ? patterns[patterns.length - 1] : patterns[bar.n % Math.max(1, patterns.length - 1)];
  const out: Note[] = [];
  for (let i = 0; i < p.length; i++) if (p[i] !== ".") out.push({ beat: (i * 4) / p.length, midi: 60, len: 1, vel: Number(p[i]) / 9 });
  return out;
};
/** Few notes, far apart, never the same way: for places that should feel large and empty. */
export const drops = (chance: number, height: number, spread: number): Layer["play"] => (bar) => {
  const out: Note[] = [];
  for (let i = 0; i < 8; i++) if (bar.random() < chance) out.push({ beat: i / 2, midi: near(at(bar, i / 2), height + (bar.random() * 2 - 1) * spread), len: 2, vel: 0.35 + 0.5 * bar.random() });
  return out;
};
