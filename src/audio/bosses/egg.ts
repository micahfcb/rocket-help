import { drum, figure, ground, hold, sing, tune, type Score } from "../music/score.ts";
import { egg as bank } from "../banks/egg.ts";
import type { BossSound, MakeLive } from "../kinds.ts";

const MARCH = tune("C4 .75 C4 .25 Eb4 .5 C4 .5 G4 1 Gb4 1 F4 .75 F4 .25 Ab4 .5 F4 .5 C5 1 B4 1 C5 .5 Ab4 .5 F4 .5 D4 .5 Eb4 .5 C4 .5 Ab3 .5 G3 .5 C4 1 G3 1 C4 1 - 1");

/** A heavy egg that thinks it is a bull: a fat reed that struts, spoons on shell, and one half step more nerve with every crack. */
const music: Score = {
  id: "egg", bpm: (m) => 122 + 8 * Math.max(0, m.stage), key: (m) => Math.max(0, m.stage), minor: true, opening: [0, 1, 0, 2],
  phrases: [
    { bars: 4, chords: ["Cm", "Fm", "Ab Fm", "Cm G"], tunes: { reed: MARCH, horn: tune("- 7 G4 .5 B4 .5 C5 3 - 1 Eb5 1 D5 1 C5 2") } },
    { bars: 4, chords: ["Cm", "Db", "Cm", "Db G"], tunes: { reed: tune("C3 .5 - .5 C3 .5 - .5 G3 .5 Gb3 .5 F3 .5 Eb3 .5 Db3 .5 - .5 Db3 .5 - .5 Ab3 .5 G3 .5 F3 .5 Db3 .5 C3 .5 - .5 C3 .5 - .5 G3 .5 Gb3 .5 F3 .5 Eb3 .5 Db4 1 C4 .5 B3 .5 G3 2"), horn: tune("C5 .5 Eb5 1! D5 .5 G5 1! Eb5 .5 C6 .5 Ab5 3 - 1 C5 .5 Eb5 1! D5 .5 G5 1! Eb5 .5 C6 .5 B5 3 - 1") } }, // the hero's tune answers
    { bars: 4, chords: ["Fm", "Cm", "Db", "G"], tunes: { reed: tune("F3 .5 Ab3 .5 C4 1 Db4 .5 C4 .5 Ab3 1 Eb3 .5 G3 .5 C4 1 D4 .5 C4 .5 G3 1 Db3 .5 F3 .5 Ab3 1 C4 .5 Ab3 .5 F3 1 G3 1 F3 .5 D3 .5 B2 2"), horn: tune("F5 3 C5 1 Eb5 3 C5 1 F5 3 Ab5 1 G5 2 B5 2") } },
  ],
  layers: [
    { inst: "reed", gain: 1, lead: true, play: sing("reed") },
    { inst: "bass", gain: 0.85, play: ground("0.5.0.5.", 0.45) },
    { inst: "spoon", gain: 1, drum: true, play: drum("..6...6...6..565", "..6...6...6..565", "6.66..6.66656789") },
    { inst: "tom", gain: 0.8, drum: true, on: (m) => (m.stage >= 0 ? 1 : 0), play: drum("7...5...", "7...5.4.", "7.5.6789") },
    { inst: "taiko", gain: 1, drum: true, on: (m) => (m.stage >= 0 ? 1 : 0), play: drum("9.......", "9.....7.") },
    { inst: "bow", gain: 0.95, on: (m) => (m.stage >= 1 ? 1 : 0), play: figure(".0.1.0.1.0.1.0.2", 60, 0.25) },
    { inst: "horn", gain: 0.9, lead: true, on: (m) => (m.stage >= 1 ? 1 : 0), play: sing("horn") },
    { inst: "snare", gain: 0.65, drum: true, on: (m) => (m.stage >= 2 ? 1 : 0), play: drum("..3.7.33..3.7.35", "..3.7.33..3.7.35", "3456345645675678") },
    { inst: "bow", gain: 0.7, on: (m) => (m.stage >= 2 ? 1 : 0), play: figure("2121212121212121", 65, 0.22) },
    { inst: "padMin", gain: 0.5, on: (m) => (m.stage >= 2 ? 1 : 0), play: hold(true) },
  ],
};

/** The rock that the egg runs into goes on and nudges the rocket. All other bumps in this fight are rocks that break, and they keep the hard sound. */
const live: MakeLive = (v) => ({
  step() {},
  event(e, s) {
    const b = s.boss, r = s.rocket.pos;
    if (e.e !== "bump" || (b?.act !== "open" && b?.act !== "attack") || Math.abs(e.pos[0] - r[0]) > 4 || Math.abs(e.pos[1] - r[1]) > 4) return false;
    v.play("eggNudge", { group: "action", rank: 5, at: v.now + 0.05, pan: (e.pos[0] - r[0]) / 16 }); v.duck("boss", 6, 0.35); v.duck("music", 4, 0.35);
    return true;
  },
});

export const egg: BossSound = {
  bank, music, live,
  intro: { sound: "eggIntro", after: 0.05 },
  // A fake has its own sound, so that good ears can tell it apart.
  sign: (what) => (/fake|feint|trick/i.test(what) ? "eggFake" : "eggSnort"),
  attack: () => "eggCharge",
  open: { sound: "eggStuck", again: "eggPull", every: 1.15 },
  hit: (stage) => [`eggCrack${Math.min(3, Math.max(1, stage))}`, "eggOuch"],
  // Wheels on a hard-boiled egg say "donk". Everything else springs off.
  wrong: (tool, v) => (tool === "fire" ? "eggCook" : tool === "water" ? null : (v.hard ?? 0) > 0.5 ? "eggClunk" : "wrong"),
  step: { sound: "eggStep", stride: 2.4 },
  out: "eggHatch",
  after: "chick",
};
