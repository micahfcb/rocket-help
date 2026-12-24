import type { Player } from "./music/player.ts";
import type { Play, Voices } from "./voices.ts";

/** The eleven jokes of the last party. Copies of the times in scene/cast/friends-pose.ts, in the order of the planets. A test compares them. */
export const JOKES = [
  { id: "egg", len: 3.4, hit: 1.5 }, { id: "letters", len: 5, hit: 1.5 }, { id: "unicorn", len: 3.6, hit: 1.9 }, { id: "hose", len: 3.6, hit: 1.5 }, { id: "teeth", len: 3.4, hit: 1.1 }, { id: "clock", len: 3.4, hit: 0.7 },
  { id: "umbrella", len: 3.8, hit: 1.2 }, { id: "boot", len: 3.6, hit: 1.7 }, { id: "pot", len: 4.2, hit: 1.9 }, { id: "light", len: 4, hit: 0.5 }, { id: "glove", len: 3.6, hit: 0.6 },
] as const;
/** All friends stand still while the lamp is red. */
export const RED = { from: 0.5, to: 2.5 };
export type Friend = 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10;

/** Second, sound, gain, speed. A number at the end is a step of the scale: then the sound is an instrument. */
type Cue = [at: number, name: string, gain: number, rate?: number, step?: number];
const every = (from: number, to: number, gap: number, f: (i: number) => [string, number, number?, number?]): Cue[] => Array.from({ length: Math.floor((to - from) / gap) + 1 }, (_, i) => [from + i * gap, ...f(i)]);
const run = (at: number, gap: number, name: string, gain: number, steps: number[]): Cue[] => steps.map((n, i) => [at + gap * i, name, gain, 1, n]);

const SCRIPT: Cue[][] = [
  // It scrapes with its foot, charges, trips, and rolls. And then it is dizzy.
  [...every(0.4, 1, 0.2, () => ["gloveStep", 1, 1.3]), ...run(1.1, 0.1, "reed.55", 1.3, [0, 0, 0]), [1.5, "eggOuch", 1.2], [2.1, "gloveStep", 1.4, 0.7], ...run(2.2, 0.2, "reed.55", 0.9, [4, 3, 4, 2])],
  // B-O-S-S! Very proud. Then all four laugh.
  [[0.55, "umbOpen", 0.7, 1.3], ...run(1.3, 0, "honk.60", 0.9, [0]), ...run(1.5, 0.24, "honk.60", 1.3, [0, 2, 3, 5]), ...run(2.75, 0.11, "honk.60", 0.9, [3, 2, 3, 2, 3, 1]), [3.55, "umbOpen", 0.7, 1.1], ...run(4.35, 0.12, "honk.60", 1, [2, 3])],
  // Up in the turn, down in the bow, and a wink with glitter.
  [...run(0.4, 0.2, "diva.70", 1, [0, 1, 2, 3, 4, 5]), ...run(1.9, 0, "diva.70", 1.5, [7]), ...run(2.6, 0.06, "bell.86", 1, [5, 7, 9])],
  // It looks after its fountain, and the fountain comes back.
  [...run(0.15, 0.2, "hosehorn.58", 1, [0, 2]), [0.8, "sprinkler", 1.3, 0.9], [1.5, "sprinkler", 1.7, 1.3], [2.1, "wash", 1], [2.15, "dumpling", 1, 0.8], ...run(2.6, 0.16, "hosehorn.58", 1.1, [2, 1])],
  // The key, a round of chatter, an open mouth. Snap.
  [...every(0.05, 0.65, 0.1, (i) => ["ivory.82", 0.5, 1, i % 2]), ...every(0.84, 2.0, 0.075, (i) => ["teethSnap", i === 3 ? 1.5 : 0.6 + 0.3 * (i % 2), 1 + 0.05 * (i % 3)]), [2.93, "teethSnap", 1.7, 0.8], ...run(3.0, 0.09, "ivory.82", 1, [5, 7])],
  // Rrring! The hat flies, and the toes laugh.
  [[0.12, "clockRing", 0.9], [0.7, "clockRing", 1.15, 1.06], [1.95, "gloveStep", 1.3], ...run(2.2, 0.14, "bassoon.48", 1.3, [0, 1, 0, 1, 2])],
  [...run(0.2, 0.22, "organ.72", 0.8, [1, 0]), [1.2, "umbOpen", 1.5], [1.32, "umbWhee", 1.1], [3, "umbOpen", 1, 1.5]],
  // "Ha... haaa... TSCHI!"
  [...run(0.25, 0.42, "kazoo.70", 0.9, [0, 1, 2]), [1.66, "bootSneeze", 1.25], ...run(2.7, 0.15, "kazoo.70", 1, [2, 0])],
  // It presses, and presses. "Plopp?" Nobody is more surprised than the pot.
  [...every(0.3, 1.5, 0.3, (i) => ["potCluck", 0.6 + 0.12 * i, 1 + 0.07 * i]), [1.9, "dumpling", 1.6], ...run(2.35, 0, "wah.70", 1.2, [2]), ...run(3.35, 0.13, "wah.70", 1.2, [0, 2, 4])],
  [[0.5, "lightStop", 1.2], [2.5, "lightGo", 1.2], [3.1, "cheer", 0.6]],
  // "Bla, bla, bla." And a wink.
  [...every(0.45, 2.05, 0.3, (i) => ["gloveHm", i === 1 ? 1.2 : 1, [1.3, 1.1, 1.45, 1.2, 1.35, 1.05][i % 6]]), ...run(2.5, 0.08, "strum.64", 1.3, [0, 2, 4])],
];

/** Plays what lies between two moments of a joke. */
export function playJoke(i: Friend, from: number, to: number, v: Voices, player: Player, pan: number) {
  // Red light: also the band stops in the middle of a note.
  if (i === 9) {
    if (to >= RED.from && to < RED.to - 0.1 && Math.floor(from * 8) !== Math.floor(to * 8)) { v.duck("music", 60, 0.26); v.duck("world", 14, 0.26); v.duck("reward", 40, 0.26); }
  } else if (from === 0) v.duck("music", 5, JOKES[i].len - 0.4); // everybody looks
  for (const [at, name, gain, rate = 1, step] of SCRIPT[i]) if (from <= at && at < to) {
    const p: Play = { group: "boss", rank: 5, gain: 1.35 * gain, rate, pan }; // clear above the song
    if (step !== undefined) p.note = fit(name, player.step(step));
    v.play(name, p);
  }
}
/** The octave that is nearest to the recorded note. */
const fit = (name: string, note: number) => { const n = Number(name.split(".")[1]); while (note - n > 6) note -= 12; while (n - note > 6) note += 12; return note; };
