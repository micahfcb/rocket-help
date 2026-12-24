import { red as place } from "../../places/red.ts";
import { red as bank } from "../banks/red.ts";
import type { MakeLive, PlaceSound } from "../kinds.ts";
import { LOOK, LOOK_CHORDS, UP, UP_CHORDS, later } from "../music/motif.ts";
import { celebration } from "../music/pieces.ts";
import { drops, drum, figure, ground, hold, sing, tune, type Score } from "../music/score.ts";
import { clamp01, far, mix } from "../scale.ts";

/** Golden dusk over clay roofs: a lute walks, clay drums answer, and the tune leans on the half step of the desert. There is room in it for the snore. */
const planet: Score = {
  id: "planet", bpm: (m) => 104 + 14 * Math.max(0, m.heat - 0.35), key: 1, minor: true, opening: [0, 1, 0, 2],
  phrases: [
    { bars: 4, chords: ["Cm", "Db", "Bbm", "Cm"], tunes: { lead: tune("C5 .5 Eb5 1! Db5 .5 G5 2! F5 .5 Eb5 .5 Db5 1 Ab4 1 Db5 1 F5 1 Eb5 .5 Db5 .5 Bb4 1 Db5 1 C5 3 - 1") } },
    { bars: 4, chords: ["Fm", "Cm", "Db", "Cm"], tunes: { lead: tune("Ab5 1.5 G5 .5 F5 1 C5 1 G5 1.5 F5 .5 Eb5 1 C5 1 F5 1 Eb5 .5 Db5 .5 Ab5 1 F5 1 Eb5 .5 Db5 .5 C5 2 - 1"), low: tune("- 14 G4 .5 Ab4 .5 G4 1") } },
    { bars: 4, chords: ["Cm", "Cm", "Db", "Cm"], tunes: { low: tune("- 2 C4 .5 Db4 .5 Eb4 1 - 2 G4 .5 F4 .5 Eb4 1 - 2 F4 .5 Eb4 .5 Db4 1 - 2 Db4 .5 Bb3 .5 C4 1") } }, // only lute, drums and the animal
  ],
  layers: [
    { inst: "drone", gain: 0.5, play: (b) => (b.n % 2 ? [] : [{ beat: 0, midi: 60, len: 8, vel: 1 }]) },
    { inst: "pluck", gain: 1, play: figure("X..0.1..0.1.0...", 58, 0.6) },
    { inst: "pluck", gain: 0.9, play: sing("low") },
    { inst: "mallet", gain: 0.5, play: figure("......2.......3.", 67, 0.5) },
    { inst: "doum", gain: 0.95, drum: true, on: (m) => (m.fires ? 1 : 0.4), play: drum("9.....9.........", "9.....9...6.....", "9.....9...6.7...") },
    { inst: "tek", gain: 0.9, drum: true, on: (m) => (m.fires ? 1 : 0.3), play: drum("...5....7..5..3.", "...5....7..5.35.", "...5.3..7.5.6789") },
    { inst: "whistle", gain: 0.95, lead: true, on: (m) => (m.fires ? 1 : 0), play: sing("lead") },
    { inst: "whistle", gain: 0.6, lead: true, on: (m) => (m.fires ? 0 : 1), play: (b) => (b.n === 1 ? [{ beat: 0, midi: 72, len: 0.5, vel: 0.8 }, { beat: 0.5, midi: 73, len: 0.5, vel: 0.8 }, { beat: 1, midi: 75, len: 2.5, vel: 0.9 }] : []) },
    { inst: "bow", gain: 0.8, on: (m) => (m.fires ? Math.max(0, m.heat - 0.2) * 1.8 : 0), play: figure("X..0X.0.X..0X.1.", 57, 0.3) },
    { inst: "taiko", gain: 0.9, drum: true, on: (m) => (m.fires ? Math.max(0, Math.min(1, (m.heat - 0.2) * 3)) : 0), play: drum("8.......7.......", "8.......7...6.79") },
  ],
};

/** In the belly: an old ship of ribs. A clock that it swallowed still plays its music box, a little too slowly. */
const inside: Score = {
  id: "inside", bpm: 63, key: 1, minor: true, opening: [0, 1],
  phrases: [
    { bars: 4, chords: ["Cm", "Cm", "Db", "Cm"] },
    { bars: 4, chords: ["Ab", "Eb", "Fm", "Cm"], tunes: { box: tune("C5 .5 Eb5 1 D5 .5 G5 1 - 1 Eb5 .5 Bb5 1.5 - 2 Ab5 .5 F5 1 G5 .5 C5 1 - 1 Eb5 .5 D5 .5 C5 2 - 1") } },
    { bars: 4, chords: ["Cm", "Fm", "Db", "Cm"] },
  ],
  layers: [
    { inst: "drone", gain: 0.9, play: (b) => (b.n % 2 ? [] : [{ beat: 0, midi: 60, len: 8, vel: 1 }]) },
    { inst: "padMin", gain: 0.3, play: hold(true) },
    { inst: "bell", gain: 0.75, lead: true, play: sing("box") }, { inst: "mallet", gain: 0.55, play: drops(0.16, 60, 6) }, { inst: "pluck", gain: 0.45, play: drops(0.1, 55, 6) },
    { inst: "bass", gain: 0.45, on: (m) => (m.fires ? 1 : 0), play: ground("0.......", 3) },
  ],
};

const joins = (from: number) => (m: { party: number; rest: boolean }) => (m.rest ? 0 : Math.max(0, Math.min(1, (m.party - from) * 4)));
/** The party on the terraces: clapping drums, lutes, and the tune in the evening sun. */
const party: Score = {
  ...celebration, bpm: 116, key: 1, opening: [0, 1, 0, 2],
  phrases: [
    { bars: 4, chords: UP_CHORDS, tunes: { lead: UP, answer: later(UP, 1, 3, 4, -12), low: tune("E4 2 G4 2 E4 2 A4 2 F4 2 E4 2 G4 4") } },
    { bars: 4, chords: LOOK_CHORDS, tunes: { lead: LOOK, low: tune("C5 4 B4 4 A4 4 G4 2 F4 2") } },
    { bars: 4, chords: ["C", "Bb", "F", "C"], tunes: { lead: tune("G5 .5 E5 .5 G5 .5 C6 1 G5 .5 E5 1 F5 .5 D5 .5 F5 .5 Bb5 1 F5 .5 D5 1 A5 .5 F5 .5 A5 .5 C6 1 A5 .5 F5 1 G5 1 E5 .5 D5 .5 C5 2"), low: tune("E4 4 D4 4 C4 4 E4 4") } },
  ],
  layers: [
    { inst: "doum", gain: 1, drum: true, on: (m) => (m.rest ? 0.4 : 1), play: drum("9..6..9...6.....", "9..6..9...6.6...") },
    { inst: "tek", gain: 1, drum: true, on: (m) => (m.rest ? 0.4 : 1), play: drum("...4..5...4.7.3.", "...4..5...4.7.55") },
    { inst: "sleigh", gain: 0.6, drum: true, on: joins(0.3), play: drum("5.5.5.5.") },
    { inst: "pluck", gain: 1, play: figure("X.12.21.X.12.212", 62, 0.6) },
    { inst: "bass", gain: 0.75, on: (m) => (m.rest ? 0 : 1), play: ground("0..0..5.", 0.7) },
    { inst: "whistle", gain: 1, lead: true, on: (m) => (m.rest ? 0 : 1), play: sing("lead") }, { inst: "bell", gain: 0.6, lead: true, play: sing("lead") }, { inst: "mallet", gain: 0.6, play: sing("answer") },
    { inst: "choirMaj", gain: 0.9, on: joins(0.25), play: hold(false) }, { inst: "choirMin", gain: 0.9, on: joins(0.25), play: hold(true) },
    { inst: "horn", gain: 0.75, on: joins(0.5), play: sing("low") }, { inst: "taiko", gain: 0.6, drum: true, on: joins(0.3), play: drum("8.....5.", "8...5.5.") },
  ],
};

/** Seconds of the count before a breath in. The flames are low 0.3 s after it, so a child that follows the ear has 0.7 s. */
const PICKUP = 0.4;
/** The animal that sleeps around the planet, the rainbow fires, the springs, and the sneeze. */
const live: MakeLive = (v, player) => {
  let heart = 0, sneezed = false, next = 0, was = 0, called = false, wide = 0, slept = true;
  /** How loud the animal is here: it is everywhere, most at its nose, and all around in its belly. */
  const loud = (s: { phase: string; party: number; opening: { pos: [number, number, number] } | null; rocket: { pos: [number, number, number] } }) =>
    s.phase === "inside" || s.phase === "enter" ? 1 : s.phase === "presents" ? (s.party > 0.55 ? 0 : 0.35) : s.phase === "planet" || s.phase === "arrive" ? mix(0.55, 1, 1 / (1 + ((s.opening ? far(s.opening.pos, s.rocket.pos) : 30) / 9) ** 2)) : 0;
  return {
    step(s, dt, time) {
      const b = s.breath ?? 0, l = loud(s), belly = s.phase === "inside", into = clamp01(-b), out = clamp01(b);
      // The breath in is the time for water, so it is the louder and brighter one. In the belly both come through skin.
      v.bed("snoreIn", "boss", l * into ** 0.6 * 2.3, 0.82 + 0.3 * into, belly ? 1300 : 2200 + 6000 * into);
      v.bed("snoreOut", "boss", l * out ** 0.8, 0.88 + 0.2 * out, belly ? 900 : 1500 + 2500 * out);

      // The count before the turn: two notes that climb, and the third one is the breath in. A moment later the flames duck.
      // The turn is seen coming, because water and waiting change how fast the animal breathes.
      const left = b > 0 && b < was ? (b * dt) / (was - b) : 9;
      if (left > 1) called = false;
      if (!called && left < PICKUP && (s.phase === "planet" || belly) && s.fires.some((f) => f.size > 0)) {
        called = true;
        // Music, wind and water step back for the count: this is the clock of the planet.
        v.duck("music", 8, 1.6); v.duck("world", 5, 1.2); v.duck("action", 4, 1); v.duck("reward", 6, 1);
        for (const [i, n] of [0, 2].entries()) v.play("mallet.72", { group: "boss", rank: 5, note: player.step(n), gain: belly ? 2 : 2.8, at: v.now + (i * left) / 2 });
      }
      was = b;
      // The mouth opens wide only when nothing burns outside. When the party reaches the animal, it wakes up with a yawn.
      const open = s.phase === "planet" ? s.opening?.open ?? 0 : 0;
      if (open > 0.5 && wide <= 0.5) v.play("yawn", { group: "action", gain: mix(0.45, 1, 1 / (1 + (far(s.opening!.pos, s.rocket.pos) / 9) ** 2)) });
      wide = open;
      if (slept && s.phase === "presents" && s.party > 0.55) { slept = false; v.play("yawn", { group: "reward", rate: 0.8, rank: 5 }); }

      let rainbow = 0;
      if (s.phase === "climb") for (const f of s.fires) if (f.rainbow && f.size > 0) rainbow = Math.max(rainbow, clamp01(1.3 / (1 + (far(f.pos, s.rocket.pos) / 9) ** 2)));
      v.bed("rainbowFire", "world", rainbow);
      let spring = 0;
      if (s.phase === "planet" || s.phase === "presents") for (const k of place.lakes) spring = Math.max(spring, 1 / (1 + (far(k.dir.map((x) => x * 16) as [number, number, number], s.rocket.pos) / 7) ** 2));
      v.bed("springs", "world", spring < 0.12 ? 0 : spring);

      if (belly && time > heart) { v.play("bigHeart", { group: "world", gain: 0.8 }); heart = time + 1.9; }
      if (s.phase === "exit" && s.t >= 0.18 && !sneezed) { sneezed = true; /* it blows at 0.9 s, with the picture */ v.play("sneeze", { group: "action", rank: 5 }); }
    },
    event(e, s) {
      if (e.e === "breath") {
        const l = loud(s);
        if (!l || v.now < next) return true;
        next = v.now + 0.4;
        if (e.into && s.fires.some((f) => f.size > 0)) v.play("mallet.72", { group: "boss", rank: 5, note: player.step(4), gain: s.phase === "inside" ? 2.2 : 3 });
        if (e.into) v.play("snort", { group: "boss", rank: 5, gain: l * 2.2, rate: s.phase === "inside" ? 0.75 : 0.95 + 0.1 * Math.random() });
        if (s.phase !== "inside") v.play("chimes", { group: "boss", gain: e.into ? 1 : 0.6, rate: 2 ** (player.key / 12), pan: Math.random() * 0.8 - 0.4 });
        return true;
      }
      // The puff of all colours comes on top of the usual end of a fire.
      if (e.e === "fireOut" && s.fires.find((f) => f.id === e.id)?.rainbow) v.play("rainbowPuff", { group: "reward" });
      return false;
    },
  };
};

export const red: PlaceSound = {
  place, planet, inside, party, live, bank,
  // Warm dust low in the air.
  air: { planet: { sound: "wind", gain: 0.4, rate: 0.7, cut: 1100 }, inside: { sound: "wind", gain: 0.3, rate: 0.42, cut: 500 } },
};
