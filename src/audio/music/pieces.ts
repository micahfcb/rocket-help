import { later, LOOK, LOOK_CHORDS, UP, UP_CHORDS } from "./motif.ts";
import { drops, drum, figure, ground, hold, sing, tune, type Layer, type Score } from "./score.ts";

/** The pieces that belong to the whole game. Places and bosses bring their own. */

export const title: Score = {
  id: "title", bpm: 92, key: 2, minor: false, opening: [2, 0, 1, 0],
  phrases: [
    { bars: 4, chords: UP_CHORDS, tunes: { lead: UP, echo: later(UP, 1, 3, 4, 12) } },
    { bars: 4, chords: LOOK_CHORDS, tunes: { lead: LOOK, echo: tune("- 14 G5 .5 B5 .5 D6 1") } },
    { bars: 4, chords: ["C", "F", "Am", "G"], tunes: { echo: tune("- 2 E6 .5 G6 .5 C6 5 - 2 E6 .5 D6 .5 G5 5") } }, // room to breathe
    { bars: 4, chords: ["Am", "F", "C", "G"], tunes: { lead: tune("E5 1.5 D5 .5 C5 2 A5 1.5 G5 .5 F5 2 G5 1 E5 1 C6 2 B5 1 A5 1 G5 2") } },
  ],
  layers: ([
    { inst: "padMaj", gain: 0.8, play: hold(false) }, { inst: "padMin", gain: 0.8, play: hold(true) },
    { inst: "pluck", gain: 0.75, play: figure("0121.121", 62, 1) },
    { inst: "bass", gain: 0.45, play: ground("0.....5.", 1.4) },
    { inst: "whistle", gain: 1, lead: true, on: (m) => (m.rest ? 0 : 1), play: sing("lead") },
    { inst: "bell", gain: 0.55, play: sing("echo") },
    { inst: "shaker", gain: 0.6, drum: true, on: (m) => (m.rest ? 0 : 1), play: drum("..3...4.") },
  ] as Layer[]).map((l) => ({ ...l, gain: 2.13 * l.gain })), // nothing else plays here, so the piece alone is as loud as a planet with all its fires
};

export const climb: Score = {
  id: "climb", bpm: 124, key: 2, minor: false, opening: [0, 1, 2, 0],
  phrases: [
    { bars: 4, chords: UP_CHORDS, tunes: { lead: UP, answer: tune("- 6 G4 .5 A4 .5 B4 1 C5 2 G4 2 E4 1 G4 1 C5 2") } },
    { bars: 4, chords: LOOK_CHORDS, tunes: { lead: LOOK, answer: tune("C4 4 B3 4 A3 4 G3 2 B3 2") } },
    { bars: 4, chords: ["C", "Bb", "F", "C"], tunes: { sky: tune("G5 .5 C6 .5 E6 1 - 2 F6 .5 D6 .5 Bb5 1 - 2 A5 .5 C6 .5 F6 1 - 2 E6 .5 G6 .5 C7 1 - 2") } }, // only wind, drums and stars
    { bars: 4, chords: ["Am", "F", "C", "G"], tunes: { lead: tune("A4 .5 C5 1 B4 .5 E5 2 F5 .5 E5 .5 D5 .5 C5 .5 A4 2 G4 .5 C5 1 E5 .5 G5 2! F5 .5 E5 .5 D5 1 B4 2"), answer: tune("- 2 C5 1 E5 1 - 2 F5 1 C5 1 - 2 E5 1 C5 1 - 2 D5 1 G4 1") } },
    { bars: 4, chords: ["F", "G", "Em", "Am G"], tunes: { lead: tune("F5 .5 G5 .5 A5 2 F5 1 G5 .5 A5 .5 B5 2 G5 1 E5 .5 G5 .5 B5 2 E5 1 C6 2! B5 2"), sky: tune("- 3 C6 .5 A5 .5 - 3 D6 .5 B5 .5 - 3 E6 .5 B5 .5 - 4") } },
  ],
  layers: [
    { inst: "padMaj", gain: 0.6, play: hold(false) }, { inst: "padMin", gain: 0.6, play: hold(true) },
    { inst: "bow", gain: 0.8, play: figure("X0101010", 57, 0.45) },
    { inst: "bass", gain: 0.8, play: ground("0..00.5.", 0.6) },
    { inst: "horn", gain: 0.95, lead: true, play: sing("lead") },
    { inst: "mallet", gain: 0.6, on: (m) => (m.climb > 0.3 ? 1 : 0), play: sing("answer") },
    { inst: "bell", gain: 0.6, play: sing("sky") },
    { inst: "taiko", gain: 0.85, drum: true, play: drum("9.....6.", "9...7.6.", "9.6.7.89") },
    { inst: "snare", gain: 0.55, drum: true, on: (m) => 0.6 + 0.4 * m.climb, play: drum("..3.7..3..3.7.33", "..3.7..3..3.7.33", "3.3.7.3345678899") },
    { inst: "shaker", gain: 0.8, drum: true, on: (m) => (m.climb > 0.15 ? 1 : 0), play: drum("5363536353635363") },
  ],
};

/** After a boss: the tune at full speed, and one big chord. */
export const win: Score = {
  id: "win", bpm: 138, key: 2, minor: false, once: true,
  phrases: [{ bars: 3, chords: ["C G", "C", "C"], tunes: {
    lead: tune("C5 .333 C5 .333 C5 .334 E5 1! D5 .5 G5 1! E5 .5 C6 4!"), low: tune("C4 1 E4 1 B3 1 D4 1 E4 4"), high: tune("- 4 G5 .25 C6 .25 E6 .25 G6 .25 C7 3") } }],
  layers: [
    { inst: "horn", gain: 1.15, lead: true, play: sing("lead") }, { inst: "horn", gain: 0.7, play: sing("low") },
    { inst: "bell", gain: 0.9, lead: true, play: sing("high") },
    { inst: "choirMaj", gain: 0.8, play: (b) => (b.n === 1 ? [{ beat: 0, midi: 60, len: 4.5, vel: 1 }] : []) },
    { inst: "taiko", gain: 1, drum: true, play: (b) => (b.n === 0 ? [0, 1, 2.5].map((beat) => ({ beat, midi: 0, len: 1, vel: 0.8 })) : b.n === 1 ? [{ beat: 0, midi: 0, len: 1, vel: 1 }] : []) },
    { inst: "snare", gain: 0.7, drum: true, play: (b) => (b.n === 0 ? [2, 2.25, 2.5, 2.75, 3, 3.25, 3.5, 3.75].map((beat, i) => ({ beat, midi: 0, len: 1, vel: 0.3 + i * 0.09 })) : []) },
    { inst: "crash", gain: 0.9, drum: true, play: (b) => (b.n === 1 ? [{ beat: 0, midi: 0, len: 1, vel: 1 }] : []) },
  ],
};

/** The tune falls down the stairs: up, up, up becomes plop, plop, plop, and a last "bonk". Short and never mean. */
export const loss: Score = {
  id: "loss", bpm: 126, key: 2, minor: false, once: true,
  phrases: [{ bars: 2, chords: ["C", "G C"], tunes: { lead: tune("C6 .5 A5 .75 - .25 G5 .5 E5 .75 - .25 D5 .5 B4 1.2"), plop: tune("- .5 A3 .5 - 1 E4 .5 - 1 B3 .5 - 2.5 C4 .5"), last: tune("- 5.5 C5 .4 G5 .4") } }],
  layers: [
    { inst: "whistle", gain: 1.1, lead: true, play: sing("lead") },
    { inst: "pluck", gain: 1, play: sing("plop") }, { inst: "mallet", gain: 1.2, lead: true, play: sing("last") },
    { inst: "tom", gain: 0.9, drum: true, play: (b) => (b.n === 0 ? [0.5, 2, 3.5].map((beat) => ({ beat, midi: 0, len: 1, vel: 0.6 })) : [{ beat: 2.5, midi: 0, len: 1, vel: 1 }]) },
  ],
};

const grows = (from: number) => (m: { party: number; rest: boolean }) => (m.rest ? 0 : Math.max(0, Math.min(1, (m.party - from) * 4)));
/** Snow, lamps and presents. It starts with sleigh bells and one harp, and the whole village joins while the light spreads. */
export const celebration: Score = {
  id: "celebration", bpm: 112, key: 2, minor: false, opening: [0, 1, 0, 2],
  phrases: [
    { bars: 4, chords: UP_CHORDS, tunes: { lead: UP, low: tune("E5 2 D5 1 E5 1 E5 2 C5 2 C5 2 C5 2 G4 4") } },
    { bars: 4, chords: LOOK_CHORDS, tunes: { lead: LOOK, low: tune("C5 4 B4 4 A4 4 G4 2 B4 2") } },
    { bars: 4, chords: ["F", "G", "Em Am", "F G"], tunes: { lead: tune("C6 1.5 A5 .5 F5 2 D6 1.5 B5 .5 G5 2 B5 1 G5 1 C6 1 A5 1 A5 1 C6 1 B5 2"), low: tune("F4 4 G4 4 E4 2 A4 2 F4 2 G4 2") } },
    { bars: 4, chords: ["C", "F", "C", "G"], tunes: { sky: tune("- 2 G6 .5 E6 .5 C6 1 - 2 A6 .5 F6 .5 C6 1 - 2 G6 .5 E6 .5 C6 1 - 2 D6 .5 B5 .5 G5 1") } },
  ],
  layers: [
    { inst: "sleigh", gain: 1, drum: true, on: (m) => (m.rest ? 0.45 : 1), play: drum("7.4.7.45") },
    { inst: "pluck", gain: 0.8, play: figure("01212121", 62, 0.9) },
    { inst: "bass", gain: 0.75, on: (m) => (m.rest ? 0 : 1), play: ground("0...5...", 1) },
    { inst: "bell", gain: 0.9, lead: true, play: sing("lead") }, { inst: "bell", gain: 0.6, play: sing("sky") },
    { inst: "padMaj", gain: 0.6, on: (m) => (m.party < 0.5 || m.rest ? 1 : 0), play: hold(false) }, { inst: "padMin", gain: 0.6, on: (m) => (m.party < 0.5 || m.rest ? 1 : 0), play: hold(true) },
    { inst: "choirMaj", gain: 0.95, on: grows(0.25), play: hold(false) }, { inst: "choirMin", gain: 0.95, on: grows(0.25), play: hold(true) },
    { inst: "horn", gain: 0.7, on: grows(0.5), play: sing("low") },
    { inst: "taiko", gain: 0.6, drum: true, on: grows(0.3), play: drum("8...5...", "8...5.4.") },
    { inst: "snare", gain: 0.4, drum: true, on: grows(0.4), play: drum("....6.......6.33") },
    { inst: "mallet", gain: 0.5, on: (m) => (m.rest ? 1 : 0), play: drops(0.25, 74, 6) },
  ],
};
