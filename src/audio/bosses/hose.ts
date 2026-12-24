import { hose as bank } from "../banks/hose.ts";
import type { BossSound, MakeLive } from "../kinds.ts";
import { drum, figure, ground, hold, sing, swing, tune, type Score } from "../music/score.ts";

const riff = (text: string) => swing(tune(text));
/** The march of a dragon that is a garden hose: somebody plays it on the hose itself, and there is still water in it. */
const music: Score = {
  id: "hose", bpm: (m) => 112 + 6 * Math.max(0, m.stage), key: (m) => 1 + Math.max(0, m.stage), minor: true, opening: [0, 1, 0, 2],
  phrases: [
    { bars: 4, chords: ["Cm", "Cm", "Fm", "Cm"], tunes: { hose: riff("C3 1! Eb3 .5 F3 .5 Gb3 1! F3 .5 Eb3 .5 C3 .5 - .5 Bb2 .5 C3 1.5! - 1 F3 1! Ab3 .5 Bb3 .5 B3 1! Bb3 .5 Ab3 .5 G3 .5 Gb3 .5 F3 .5 Eb3 .5 C3 1! - 1"), horn: riff("- 6 G4 .5 Gb4 .5 F4 1 - 6 C5 .5 Bb4 .5 G4 1") } },
    { bars: 4, chords: ["Ab", "Eb", "Db", "G"], tunes: { hose: riff("- 2.5 Ab2 .5 C3 .5 Eb3 .5 - 2.5 Eb3 .5 G3 .5 Bb3 .5 - 2.5 Db3 .5 F3 .5 Ab3 .5 G3 .5 - .5 G3 .5 - .5 B3 .5 G3 .5 F3 .5 D3 .5"), horn: riff("C5 1.5 Bb4 .5 Ab4 2 Bb4 1.5 Ab4 .5 G4 2 Ab4 1.5 G4 .5 F4 2 B4 1 D5 1 G4 2") } },
    { bars: 4, chords: ["Cm", "Cm", "Cm", "G"], tunes: { hose: riff("C3 .5 C3 .5 - 3 Eb3 .5 Eb3 .5 - 3 Gb3 .5 F3 .5 Eb3 .5 C3 .5 - 2 G3 1! B2 1 D3 1 G2 1") } },
  ],
  layers: [
    { inst: "hosehorn", gain: 1, lead: true, play: sing("hose") },
    { inst: "bass", gain: 0.85, play: ground("0.....5.....", 0.4) },
    { inst: "pluck", gain: 0.75, play: figure("...1.....2.1", 62, 0.25) },
    { inst: "tom", gain: 0.9, drum: true, play: drum("7..5.47..5..", "7..5.47..567") },
    { inst: "shaker", gain: 0.9, drum: true, play: drum("6.36.46.36.4") },
    { inst: "taiko", gain: 0.95, drum: true, on: (m) => (m.stage >= 0 ? 1 : 0), play: drum("9.....7.....", "9.....7....6", "9.....7..678") },
    { inst: "horn", gain: 0.85, lead: true, on: (m) => (m.stage >= 0 ? 1 : 0), play: sing("horn") },
    { inst: "bow", gain: 0.9, on: (m) => (m.stage >= 1 ? 1 : 0), play: figure("0.00.10.00.2", 60, 0.22) },
    { inst: "snare", gain: 0.6, drum: true, on: (m) => (m.stage >= 2 ? 1 : 0), play: drum("...7.3...7.3", "...7.3...7.3", "3.45.56.67.8") },
    { inst: "padMin", gain: 0.45, on: (m) => (m.stage >= 2 ? 1 : 0), play: hold(true) }, { inst: "padMaj", gain: 0.45, on: (m) => (m.stage >= 2 ? 1 : 0), play: hold(false) },
  ],
};

/** One little show of the picture, in seconds (SHOW in scene/cast/hose-pose.ts), and what is heard in it. A test compares the numbers. */
export const SHOW = 2.1, SHOWS: [number, string][][] = [[[0.03, "hoseRoar"]], [[0.35, "hoseHmpf"]], [[0.45, "hoseScratch"]], [[0.8, "hoseHic"], [1.65, "hoseHic"]]];
/** Seconds that the line stands still, when the rules do not say it, and the head shake at the end of the opening. */
const LOCK = 1.2, SHAKE = 0.7;
/** The part of "gunk" and "sting" at which they strike. */
const STRIKE = 0.62;
/** The spear missed and sticks in the ground: two pulls, and the plop, as parts of the whole act. The picture can use the same numbers. */
export const PULLS = [0.73, 0.82], PLOP = 0.92;
/** The picture counts its shows through the whole fight, and the sound counts with it. */
let shows = -1;

const live: MakeLive = (v) => {
  let act = "", t = 0, locked = false, back = false, stuck = false, gunk = 0, swell = 0;
  return {
    step(s) {
      const b = s.boss;
      if (!b) return;
      const n = b.v, fresh = b.act !== act || b.t < t - 0.05, before = fresh ? -1 : t, passed = (at: number) => before < at && b.t >= at;
      if (s.phase === "bossIntro" && !act) shows = -1;
      if (fresh) { locked = back = false; if (b.act === "idle") shows++; }
      if (b.act === "idle" && !(n.wrong > 0)) for (const [at, name] of SHOWS[(shows + Math.floor(b.t / SHOW)) % 4]) if (passed(Math.floor(b.t / SHOW) * SHOW + at)) v.play(name, { group: "boss" });
      // The line stands still. In its own voice, and never without the full time of the rules.
      if (b.act === "aim" && !locked && (n.locked ?? (b.len - b.t <= LOCK ? 1 : 0))) { locked = true; v.play("hoseLock", { group: "danger", rate: Math.max(0.5, Math.min(1.6, LOCK / Math.max(0.1, b.len - b.t))) }); }
      if (b.act === "laser" && n.back && !back) { back = true; v.play("hoseBack", { group: "boss", rank: 5, at: v.now + Math.max(0, 0.34 * b.len - b.t) }); }
      if (b.act === "sting" && n.stuck > 0) {
        const past = (part: number) => passed(part * b.len);
        // It goes into the ground. The spring of the whip would be a spear that is already free.
        if (!stuck) { stuck = true; v.quiet("hoseWhip", 0.2); v.play("landHit", { group: "boss", gain: 1.4, rate: 0.85 }); }
        // Rubber that stretches: the end of its own sign, the second time tighter.
        for (const [i, part] of PULLS.entries()) if (past(part)) v.play("hoseRod", { group: "boss", rank: 5, skip: 0.7 + 0.2 * i, length: 0.2, fadeOut: 0.05, rate: 1.1 + 0.25 * i, gain: 2.2 });
        // A cork leaves a bottle, and the rubber springs back.
        if (past(PLOP)) { v.play("glug", { group: "boss", rank: 5, rate: 0.75, gain: 3 }); v.play("hoseWhip", { group: "boss", rank: 5, skip: 0.55, gain: 0.9, rate: 1.15, at: v.now + 0.05 }); }
      } else stuck = false;
      if (b.act === "dizzy") {
        if (fresh) v.play("hoseDizzy", { group: "boss", rank: 5 });
        if (passed(b.len - SHAKE)) v.play("hoseShake", { group: "boss", rank: 5 });
      }
      // Water runs into its open nozzle: it fills up, higher and higher, until it bursts.
      const fills = b.act === "dizzy" && (n.swell ?? 0) > swell;
      v.bed("kettle", "action", fills ? 0.5 + 0.7 * n.swell : 0, 0.6 + 0.6 * (n.swell ?? 0), 16000, "hoseFills");
      swell = n.swell ?? 0;
      if ((n.gunk ?? 0) > gunk + 0.5) { v.play("landHit", { group: "action", rate: 0.6, gain: 0.9 }); v.play("glug", { group: "action", rate: 0.6, at: v.now + 0.06 }); }
      gunk = n.gunk ?? 0;
      act = b.act; t = b.t;
    },
  };
};

/**
 * Three signs that nobody can mix up: ticks and pressure (laser), a gulp that travels up (gunk), and rubber that bends (the spear).
 * Laser strikes at the end of its act. The other two strike at 62 % of it, so their sound ends there. The ring of the returned beam is in places/green.ts.
 */
export const hose: BossSound = {
  bank, music, live,
  intro: { sound: "hoseIntro", after: 0 },
  signLength: (what) => (what === "gunk" ? 1 / STRIKE : what === "sting" ? 1.5 / STRIKE : 2.4),
  sign: (what) => (what === "gunk" ? "hoseGulp" : what === "sting" ? "hoseRod" : "hoseAim"),
  attack: (what) => (what === "gunk" ? "hosePtui" : what === "sting" ? "hoseWhip" : "hoseLaser"),
  open: {},
  hit: () => ["hoseHurt"],
  wrong: (tool) => ({ wheel: "hoseGiggle", ornament: "hoseSneeze", fire: "hoseFan", land: "hoseBonk", star: "hoseSplinter", water: null })[tool],
  out: "hoseOut", after: "sprinkler",
};
