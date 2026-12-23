import { orange as bank } from "../banks/orange.ts";
import type { PlaceSound } from "../kinds.ts";
import { LOOK, LOOK_CHORDS, UP, UP_CHORDS, later } from "../music/motif.ts";
import { celebration } from "../music/pieces.ts";
import { drops, drum, figure, ground, hold, sing, swing, tune, type Score } from "../music/score.ts";

const night = (text: string) => swing(tune(text));
/** Fingers snap on two and four. */
const SNAP = "...9.....9..", RIDE = "6..6.46..6.4";
/** The city at the blue hour: a detective on soft shoes. Snaps, a walking bass, a brush, and glowing bars that ask a question. */
const planet: Score = {
  id: "planet", bpm: (m) => 100 + 14 * Math.max(0, m.heat - 0.35), key: 2, minor: true, opening: [0, 1, 0, 2],
  phrases: [
    { bars: 4, chords: ["Cm", "F", "Ab", "G"], tunes: { lead: night("- .5 G4 .5 C5 .5 Eb5 .5 D5 1.5! Bb4 .5 C5 .5 A4 .5 F4 .5 A4 .5 G4 2 Ab4 .5 C5 .5 Eb5 .5 G5 .5 F5 1.5! Eb5 .5 D5 .5 B4 .5 Ab4 .5 F4 .5 G4 1 - 1") } },
    { bars: 4, chords: ["Fm", "Bb", "Eb", "Ab G"], tunes: { lead: night("Ab4 .5 C5 .5 Eb5 1 - .5 C5 .5 Ab4 1 Bb4 .5 D5 .5 F5 1! - .5 D5 .5 Bb4 1 G4 .5 Bb4 .5 D5 1 C5 .5 Bb4 .5 G4 1 C5 1 Ab4 1 B4 1.5 G4 .5"), low: tune("Eb4 4 D4 4 D4 4 C4 2 F4 2") } },
    { bars: 4, chords: ["Cm", "Cm", "F", "F"], tunes: { low: night("- 2.5 Bb4 .5 G4 1 - 4 - 2.5 A4 .5 Eb5 1 - 4") } }, // only the street
  ],
  layers: [
    { inst: "fingers", gain: 1, drum: true, play: drum(SNAP) },
    { inst: "bass", gain: 1, play: figure("X..1..2..1.0", 43, 0.7) },
    { inst: "brush", gain: 1, drum: true, on: (m) => (m.fires ? 1 : 0.6), play: drum(RIDE, RIDE, RIDE, "6..6.46.6656") },
    { inst: "vibe", gain: 1, lead: true, on: (m) => (m.fires ? 1 : 0), play: sing("lead") },
    { inst: "vibe", gain: 0.6, play: sing("low") },
    { inst: "pluck", gain: 0.6, on: (m) => (m.fires ? 1 : 0), play: figure(".....1.....2", 62, 0.25) },
    { inst: "pluck", gain: 0.6, on: (m) => (m.fires ? 1 : 0), play: figure(".....2.....3", 62, 0.25) },
    { inst: "bow", gain: 0.8, on: (m) => (m.fires ? Math.max(0, m.heat - 0.2) * 1.8 : 0), play: figure("X..0.0X..0.1", 57, 0.25) },
    { inst: "taiko", gain: 0.9, drum: true, on: (m) => (m.fires ? Math.max(0, Math.min(1, (m.heat - 0.2) * 3)) : 0), play: drum("8....56.....", "8....56..678") },
  ],
};

/** The stairs of the doll's house: a toy piano that climbs, one step, one step, one step, and looks down for a moment. */
const inside: Score = {
  id: "inside", bpm: 84, key: 2, minor: false, opening: [0, 1],
  phrases: [
    { bars: 4, chords: ["C", "Dm", "Em", "F"], tunes: { steps: tune("C5 1 E5 .5 G5 .5 - 2 D5 1 F5 .5 A5 .5 - 2 E5 1 G5 .5 B5 .5 - 2 F5 1 A5 .5 C6 .5 - 2") } },
    { bars: 4, chords: ["G", "Am", "F", "G"], tunes: { steps: tune("D6 1.5 B5 .5 G5 1 - 1 C6 1.5 A5 .5 E5 1 - 1 A5 .5 G5 .5 F5 .5 E5 .5 D5 1 - 1 G5 .5 A5 .5 B5 1 - 2") } },
    { bars: 4, chords: ["C", "Dm", "Em", "F"], tunes: { steps: tune("- 2 G5 .5 E5 .5 C5 1 - 2 A5 .5 F5 .5 D5 1 - 2 B5 .5 G5 .5 E5 1 - 4") } },
  ],
  layers: [
    { inst: "toy", gain: 1, lead: true, play: sing("steps") }, { inst: "toy", gain: 0.45, play: drops(0.12, 79, 6) },
    { inst: "vibe", gain: 0.45, play: figure("0.......1.......", 60, 2) },
    { inst: "drone", gain: 0.6, play: (b) => (b.n % 2 ? [] : [{ beat: 0, midi: 60, len: 8, vel: 1 }]) },
    { inst: "mallet", gain: 0.45, on: (m) => (m.fires ? 1 : 0), play: figure("X...1...2...1...", 60, 0.3) },
    { inst: "bass", gain: 0.45, on: (m) => (m.fires ? 1 : 0), play: ground("0.......", 2) },
  ],
};

const joins = (from: number) => (m: { party: number; rest: boolean }) => (m.rest ? 0 : Math.max(0, Math.min(1, (m.party - from) * 4)));
/** The party on the roofs: everybody snaps, and the tune of the game swings. */
const party: Score = {
  ...celebration, bpm: 126, key: 2, opening: [0, 1, 0, 2],
  phrases: [
    { bars: 4, chords: UP_CHORDS, tunes: { lead: swing(UP), answer: swing(later(UP, 1, 3, 4, -12)), low: tune("E4 2 G4 2 E4 2 A4 2 F4 2 E4 2 G4 4") } },
    { bars: 4, chords: LOOK_CHORDS, tunes: { lead: swing(LOOK), low: tune("C5 4 B4 4 A4 4 G4 2 F4 2") } },
    { bars: 4, chords: ["C", "A", "D", "G"], tunes: { lead: night("G5 .5 A5 .5 G5 .5 E5 .5 C5 1 E5 1 A5 .5 B5 .5 A5 .5 G5 .5 E5 1 Db5 1 A5 .5 Gb5 .5 D5 .5 Gb5 .5 A5 1 C6 1 B5 .5 A5 .5 G5 .5 F5 .5 D5 1 - 1"), low: tune("E4 4 Db4 4 Gb4 4 F4 4") } },
  ],
  layers: [
    { inst: "fingers", gain: 1.1, drum: true, play: drum(SNAP) }, { inst: "brush", gain: 1.1, drum: true, on: (m) => (m.rest ? 0.4 : 1), play: drum(RIDE, "6..6.46.6656") },
    { inst: "bass", gain: 1, on: (m) => (m.rest ? 0 : 1), play: figure("X..1..2..1.0", 43, 0.6) },
    { inst: "vibe", gain: 0.95, lead: true, play: sing("lead", -12) }, { inst: "whistle", gain: 1, lead: true, on: (m) => (m.rest ? 0 : 1), play: sing("lead") }, { inst: "mallet", gain: 0.6, play: sing("answer") },
    { inst: "pluck", gain: 0.7, play: figure(".....1.....2", 64, 0.25) }, { inst: "sleigh", gain: 0.55, drum: true, on: joins(0.3), play: drum("5..5..5..5..") },
    { inst: "choirMaj", gain: 0.9, on: joins(0.25), play: hold(false) }, { inst: "choirMin", gain: 0.9, on: joins(0.25), play: hold(true) },
    { inst: "horn", gain: 0.75, on: joins(0.5), play: sing("low") }, { inst: "taiko", gain: 0.65, drum: true, on: joins(0.3), play: drum("8.....6....5", "8.....6..567") },
  ],
};

/** Prepared. The layout and `live` (washing lines, windows, doors) are missing until the rules are written. */
export const orange: Omit<PlaceSound, "place"> = {
  planet, inside, party, bank,
  air: { planet: { sound: "cityAir", gain: 1, rate: 1, cut: 4000 }, inside: { sound: "cityAir", gain: 0.6, rate: 0.8, cut: 900 } },
};
