import { pink as place } from "../../places/pink.ts";
import { later, UP, UP_MINOR, UP_MINOR_CHORDS } from "../music/motif.ts";
import { drops, drum, figure, ground, hold, sing, tune, type Score } from "../music/score.ts";
import type { PlaceSound } from "../kinds.ts";

/** Fires burn and time runs. Low strings hurry, a wooden clock ticks, and the heat brings the drums. */
const planet: Score = {
  id: "planet", bpm: (m) => 126 + 14 * Math.max(0, m.heat - 0.35), key: 2, minor: true, opening: [0, 1, 0, 2],
  phrases: [
    { bars: 4, chords: UP_MINOR_CHORDS, tunes: { lead: UP_MINOR, clock: tune("- 14 G5 .5 Ab5 .5 G5 1") } },
    { bars: 4, chords: ["Cm", "Bb", "Ab", "G"], tunes: { lead: tune("- 2 G4 .5 C5 .5 Eb5 1 D5 3 - 1 - 2 Eb5 .5 D5 .5 C5 1 B4 3 - 1"), clock: tune("G5 .5 - 7.5 G5 .5 - 7.5") } },
    { bars: 4, chords: ["Fm", "Cm", "Fm", "G"], tunes: { lead: tune("Ab5 1 G5 .5 F5 1.5 C5 1 Eb5 2 C5 2 Ab5 1 G5 .5 F5 1.5 Ab5 1 B5 2 G5 2") } },
    { bars: 2, chords: ["Cm", "Db"], tunes: {} }, // only the engine of the piece
  ],
  layers: [
    { inst: "padMin", gain: 0.65, play: hold(true) }, { inst: "padMaj", gain: 0.65, play: hold(false) },
    { inst: "bow", gain: 0.95, on: (m) => (m.fires ? 1 : 0), play: figure("X.00X.0.X.00X.1.", 55, 0.3) },
    { inst: "bow", gain: 0.75, on: (m) => (m.fires ? Math.max(0, m.heat - 0.3) * 1.8 : 0), play: figure("2323232323232323", 62, 0.25) },
    { inst: "bass", gain: 0.9, on: (m) => (m.fires ? 1 : 0), play: ground("0..0..0.", 0.6) },
    { inst: "mallet", gain: 0.6, play: figure("0...1...0...2...", 67, 0.5) },
    { inst: "mallet", gain: 0.7, play: sing("clock") },
    { inst: "horn", gain: 0.9, lead: true, on: (m) => (m.fires ? 1 : 0), play: sing("lead") },
    // The fire hides: no hurry any more, only a question in the air.
    { inst: "whistle", gain: 0.6, lead: true, on: (m) => (m.fires ? 0 : 1), play: (b) => (b.n === 1 ? [{ beat: 0, midi: 72, len: 0.5, vel: 0.8 }, { beat: 0.5, midi: 75, len: 2, vel: 0.9 }] : []) },
    { inst: "tom", gain: 0.8, drum: true, on: (m) => (m.fires ? 1 : 0), play: drum("6..4..5.", "6..4..56") },
    { inst: "taiko", gain: 0.95, drum: true, on: (m) => (m.fires ? Math.max(0, Math.min(1, (m.heat - 0.2) * 3)) : 0), play: drum("9..7....8..7..6.", "9..7....8.7.8.99") },
    { inst: "snare", gain: 0.6, drum: true, on: (m) => (m.fires ? Math.max(0, m.heat - 0.5) * 2 : 0), play: drum("2323534323235356") },
  ],
};

/** Inside: stone, drops and darkness. A piece of the tune comes from far away now and then. */
const inside: Score = {
  id: "inside", bpm: 66, key: -1, minor: true, opening: [0, 1],
  phrases: [
    { bars: 4, chords: ["Cm", "Cm", "Ab", "Cm"] },
    { bars: 4, chords: ["Fm", "Cm", "Ab", "Bb"], tunes: { far: later(UP.map((n) => ({ ...n, midi: n.midi - ([4, 11, 9].includes(n.midi % 12) ? 1 : 0), beat: n.beat / 1.5 })), 2, 0, 3) } },
    { bars: 4, chords: ["Cm", "Eb", "Cm", "Ab"] },
  ],
  layers: [
    { inst: "drone", gain: 1.1, play: (b) => (b.n % 2 ? [] : [{ beat: 0, midi: 60, len: 8, vel: 1 }]) },
    { inst: "padMin", gain: 0.35, play: hold(true) },
    { inst: "bell", gain: 0.6, play: drops(0.16, 80, 9) },
    { inst: "mallet", gain: 0.6, play: drops(0.14, 62, 6) },
    { inst: "whistle", gain: 0.6, lead: true, play: sing("far") },
    // A slow heart while the big fire burns.
    { inst: "taiko", gain: 0.55, drum: true, on: (m) => (m.fires ? 1 : 0), play: drum("7.4.....") },
    { inst: "bass", gain: 0.5, on: (m) => (m.fires ? 1 : 0), play: ground("0.......", 3) },
  ],
};

export const pink: PlaceSound = {
  place, planet, inside,
  // A soft evening wind over meadows. Inside, wide and slow air in stone.
  air: { planet: { sound: "wind", gain: 0.5, rate: 0.8, cut: 1500 }, inside: { sound: "wind", gain: 0.45, rate: 0.5, cut: 700 } },
  /** Seconds between two drops in the dark. */
  drips: 2.6,
};
