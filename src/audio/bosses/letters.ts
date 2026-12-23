import { letters as bank } from "../banks/letters.ts";
import { drum, figure, ground, hold, sing, tune, type Score } from "../music/score.ts";
import type { BossSound, MakeLive } from "../kinds.ts";

/** Every letter has its own note: B, O, S, s. Together they are the tune of this boss, and the ear knows who stands where. */
const NOTES = [48, 55, 60, 63];

/** The same as `ORDERS` and `SLASH_HIT` in src/sim/bosses/letters.ts. An import from there would load the rules in a wrong order. A test compares them. */
export const ROWS = [[0, 1, 2, 3], [2, 1, 0, 3], [0, 3, 2, 1], [1, 0, 2, 3], [3, 1, 2, 0], [2, 3, 0, 1]], HIT_AT = 0.275;

/** Four letters with swords: they sing their own name, "B! O! S-S!", and a ninja sneaks around them on plucked strings. */
const music: Score = {
  id: "letters", bpm: (m) => 126 + 6 * Math.max(0, m.stage), key: (m) => 2 + Math.max(0, m.stage), minor: true, opening: [0, 1, 0, 2],
  phrases: [
    { bars: 4, chords: ["Cm", "Cm", "Ab", "G"], tunes: { name: tune("C3 .5 G3 .5 C4 .5 Eb4 1! - 1.5 C3 .5 G3 .5 Eb4 .5 C4 1! - 1.5 Ab3 .5 C4 .5 Eb4 .5 C4 1! - 1.5 G3 .5 B3 .5 D4 .5 F4 .5 D4 .5 B3 .5 G3 1"), horn: tune("- 2.5 G4 .5 C5 .5 Eb5 .5 - 2.5 G4 .5 Eb5 .5 C5 .5 - 2.5 Ab4 .5 C5 .5 Eb5 .5 - 4") } },
    { bars: 4, chords: ["Fm", "Cm", "Db", "G"], tunes: { name: tune("- 3 F3 .5 Ab3 .5 - 3 C3 .5 G3 .5 - 3 Db3 .5 Ab3 .5 G3 .5 - .5 G3 .5 - .5 G3 .5 B3 .5 D4 .5 F4 .5"), horn: tune("C5 1 Ab4 .5 C5 .5 F5 2 Eb5 1 C5 .5 Eb5 .5 G5 2 F5 1 Db5 .5 F5 .5 Ab5 2 G5 1 F5 .5 D5 .5 B4 2") } },
    { bars: 4, chords: ["Cm", "Bb", "Ab", "G"], tunes: { name: tune("C3 .5 - .5 C3 .5 - 2.5 Bb3 .5 - .5 Bb3 .5 - 2.5 Ab3 .5 - .5 Ab3 .5 - 2.5 G3 .5 - .5 G3 .5 - .5 G3 .5 B3 .5 D4 .5 F4 .5") } },
  ],
  layers: [
    { inst: "honk", gain: 0.95, lead: true, play: sing("name") },
    { inst: "pluck", gain: 1, play: figure("0..1.0.20..1.032", 62, 0.35) },
    { inst: "bass", gain: 0.85, play: ground("0..0..0.0..0.5..", 0.35) },
    { inst: "shaker", gain: 0.9, drum: true, play: drum("6343634363436343") },
    { inst: "taiko", gain: 1, drum: true, on: (m) => (m.stage >= 0 ? 1 : 0), play: drum("9.....6.........", "9.....6...6.....", "9.....6...6.6789") },
    { inst: "tom", gain: 0.8, drum: true, on: (m) => (m.stage >= 0 ? 1 : 0), play: drum("....6.......6.4.", "....6..4....6.54") },
    { inst: "horn", gain: 0.9, lead: true, on: (m) => (m.stage >= 0 ? 1 : 0), play: sing("horn") },
    { inst: "bow", gain: 0.9, on: (m) => (m.stage >= 1 ? 1 : 0), play: figure("0.0.1.0.0.0.2.1.", 60, 0.25) },
    { inst: "snare", gain: 0.6, drum: true, on: (m) => (m.stage >= 2 ? 1 : 0), play: drum("..3.7.33..3.7.35", "..3.7.33..3.7.35", "3456345645675678") },
    { inst: "padMin", gain: 0.45, on: (m) => (m.stage >= 2 ? 1 : 0), play: hold(true) },
  ],
};

/** What follows the numbers of the fight, and not its events: eyes, swords and the order of the letters. */
const live: MakeLive = (v, player) => {
  let act = "", locked = 0, t = 0, umbrella = 0, stuck = false;
  const wet = { L: 0, R: 0 }, shut = { L: 0, R: 0 };
  const honk = (letter: number, x: number, at: number, gain = 1) => v.play(NOTES[letter] < 54 ? "honk.48" : "honk.60", { group: "boss", note: NOTES[letter] + player.key, at, gain, pan: x / 7 });
  const row = (order: number) => ROWS[order] ?? ROWS[0];
  return {
    step(s) {
      const b = s.boss;
      if (!b) return;
      const n = b.v, fresh = b.act !== act || b.t < t, before = fresh ? -1 : t, passed = (at: number) => before < at && b.t >= at;
      // The roll call, from left to right as they stand: B, O, S, S. After each change of places the tune is mixed up in the same way.
      if (s.phase === "boss" && !act) row(n.order).forEach((l, i) => honk(l, i * 2 - 3, v.now + 0.1 + i * 0.16));
      if (b.act === "shuffle") {
        if (fresh) v.play("lettersHop", { group: "boss" });
        if (passed(b.len * 0.45)) row(n.order).forEach((l, i) => honk(l, i * 2 - 3, v.now + i * 0.11, 1.15));
      }
      // The side is chosen: a bright glint on that side. It comes a good second and a half before the blade.
      if (n.locked && !locked && b.act === "sign") v.play("swordGlint", { group: "danger", pan: n.side * 0.5 });
      // The blade goes into the ice, and not into the rocket. The rules say so a moment later, so the eyes tell it here.
      const blind = n.shutL + n.shutR;
      if (b.act === "slash" && passed(HIT_AT) && blind && (blind > 1 || b.stage === 0)) { stuck = true; v.play("swordStuck", { group: "boss", pan: n.side * 0.4 }); }
      if (b.act === "stuck" && fresh) { if (!stuck) v.play("swordStuck", { group: "boss", pan: n.side * 0.4 }); stuck = false; }
      if (b.act === "stuck") {
        // The letter whose stalk can be cut calls in its own note, again and again, while the sword is pulled.
        const round = Math.floor(b.t / 1.35) * 1.35;
        for (const at of [0.22, 0.67]) if (passed(round + at) && b.t < b.len - 0.3) v.play("swordTug", { group: "boss", pan: n.side * 0.4 });
        if (passed(round + 0.95) && b.t < b.len - 0.3) { const l = [1, 3, 0][Math.min(2, b.stage)]; honk(l, n.cx, v.now, 1.2); honk(l, n.cx, v.now + 0.13, 1.2); }
      }
      // An eye that gets wet squeaks higher and higher, and then it shuts.
      for (const e of ["L", "R"] as const) {
        const w = n[`eye${e}`], x = n[e === "L" ? "lx" : "rx"] / 7, dark = n[`shut${e}`];
        if (dark && !shut[e] && !n.fake) v.play("eyeShut", { group: "action", pan: x, rate: e === "L" ? 1 : 1.12, gain: 1.2 });
        else if (!dark && w > wet[e] && Math.floor(w * 5) > Math.floor(wet[e] * 5)) v.play("eyeRub", { group: "action", pan: x, rate: 0.85 + 0.65 * w });
        wet[e] = w; shut[e] = dark;
      }
      if (n.umbrella > 0.1 && umbrella <= 0.1) v.play("umbrella", { group: "boss" });
      umbrella = n.umbrella; locked = n.locked; act = b.act; t = b.t;
    },
  };
};

export const letters: BossSound = {
  bank, music, live,
  intro: { sound: "lettersIntro", after: 0 },
  signLength: (what) => (what === "fake" ? 1.35 : 2.6),
  // The fake cannot keep a straight face.
  sign: (what) => (what === "fake" ? "swordFake" : "swordSign"),
  attack: () => "swordSlash",
  open: {},
  hit: (stage) => ["letterCut", `letterOw${Math.min(3, Math.max(1, stage))}`],
  wrong: (tool) => (tool === "fire" ? "letterFan" : tool === "ornament" ? "letterOoh" : tool === "water" ? null : "wrong"),
  out: "lettersOut",
};
