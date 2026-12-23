import { tune, type Note } from "./score.ts";

/**
 * The tune of the game: "up, up, up!" Three small jumps, each higher than the last, and a happy way home.
 * Every place plays it in its own clothes.
 */
export const UP = tune("C5 .5 E5 1! D5 .5 G5 1! E5 .5 C6 2.5! B5 .5 A5 .5 G5 1 A5 .5 F5 1 G5 .5 E5 1 D5 .5 G5 .5 C5 3 - 1");
export const UP_CHORDS = ["C", "Am", "F C", "C"];
/** The same jumps in danger. */
export const UP_MINOR = tune("C5 .5 Eb5 1! D5 .5 G5 1! Eb5 .5 C6 2.5! Bb5 .5 Ab5 .5 G5 1 Ab5 .5 F5 1 G5 .5 Eb5 1 D5 .5 B4 .5 C5 3 - 1");
export const UP_MINOR_CHORDS = ["Cm", "Ab", "Fm Cm", "Cm"];
/** The middle part: looking around, asking. */
export const LOOK = tune("A5 1.5 G5 .5 F5 1 A5 1 G5 1.5 F5 .5 E5 1 G5 1 F5 1.5 E5 .5 D5 1 F5 1 E5 1 D5 1 G5 2");
export const LOOK_CHORDS = ["F", "Em", "Dm", "C G"];
/** The same notes, a few beats later: an echo by another player. */
export const later = (notes: Note[], beats: number, from: number, to: number, shift = 0): Note[] =>
  notes.filter((n) => n.beat >= from && n.beat < to).map((n) => ({ ...n, beat: n.beat + beats, midi: n.midi + shift, vel: n.vel * 0.7 }));
