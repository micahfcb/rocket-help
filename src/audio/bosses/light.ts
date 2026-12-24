import { light as bank } from "../banks/light.ts";
import type { BossSound, MakeLive } from "../kinds.ts";
import { drum, figure, ground, sing, tune, type Score } from "../music/score.ts";
import { win } from "../music/pieces.ts";
import { clamp01 } from "../scale.ts";

/** An officer who marches alone. Everything is straight, exactly on the beat, and a machine beeps the orders. Now and then the moustache gets the better of it. */
const music: Score = {
  id: "light", bpm: (m) => 116 + 7 * Math.max(0, m.stage), key: (m) => Math.max(0, m.stage), minor: false, opening: [0, 1, 0, 2],
  phrases: [
    { bars: 4, chords: ["C", "G", "Am", "G"], tunes: { order: tune("G4 .5 - .5 G4 .25 - .25 G4 .5 C5 1! - 1 G4 .5 - .5 G4 .25 - .25 G4 .5 D5 1! - 1 E5 .5 - .5 C5 .25 - .25 C5 .5 A4 1! - 1 B4 .5 A4 .5 B4 .5 C5 .5 D5 1! - 1") } },
    { bars: 4, chords: ["F", "C", "D", "G"], tunes: { order: tune("A4 .5 - .5 A4 .25 - .25 A4 .5 F5 1! - 1 G4 .5 - .5 G4 .25 - .25 G4 .5 E5 1! - 1 Gb4 .5 A4 .5 D5 .5 - .5 Gb5 1! - 1 G5 .5 - .5 D5 .5 - .5 B4 1! - 1") } },
    { bars: 4, chords: ["C", "E", "Am", "D G"], tunes: { tash: tune("E5 1.5 F5 .25 E5 .25 D5 .5 E5 1.5 Ab4 1.5 A4 .25 Ab4 .25 B4 2 C5 1.5 D5 .25 C5 .25 B4 .5 A4 1.5 D5 1 C5 1 B4 1 - 1") } }, // the moustache
  ],
  layers: [
    { inst: "beep", gain: 1.25, lead: true, play: sing("order") }, { inst: "whistle", gain: 0.6, lead: true, play: sing("tash") },
    { inst: "horn", gain: 0.75, play: figure("....0.......0...", 60, 0.25) }, { inst: "bass", gain: 1, play: ground("0.......5.......", 0.35) },
    { inst: "ratchet", gain: 0.9, drum: true, play: drum("5.5.5.5.5.5.5.5.") },
    { inst: "snare", gain: 0.7, drum: true, on: (m) => (m.stage >= 0 ? 1 : 0), play: drum("....7..5....7...", "....7..5....7.55") }, { inst: "tom", gain: 0.8, drum: true, on: (m) => (m.stage >= 0 ? 1 : 0), play: drum("8.......7.......") },
    { inst: "pluck", gain: 0.6, on: (m) => (m.stage >= 1 ? 1 : 0), play: figure("0.1.2.1.0.1.2.1.", 67, 0.3) }, { inst: "taiko", gain: 0.9, drum: true, on: (m) => (m.stage >= 2 ? 1 : 0), play: drum("8..5..8.8..5..6.") }, { inst: "bow", gain: 0.7, on: (m) => (m.stage >= 2 ? 1 : 0), play: figure("0.0.0.0.0.0.0.0.", 57, 0.25) },
  ],
};

/** Copies of the picture (scene/cast/light-pose.ts). A test compares them. */
export const SHOW = 2.4, SHOT = 0.85, HICS = [0.62, 1.12, 1.62];
export const CROSS = { kids: 0.7, see: 1.3, yellow: 1.9, car: 2.4, stop: 3.45, green: 4.35, there: 6.4, proud: 6.6 };
/** It lands after each of its three hops, in parts of the intro. */
const LANDS = [0.24, 0.48, 0.72];
/** The red stamp and the whistle are over. From here on there is nothing at all. */
export const HOLDS = 0.6;
const GLUGS = 4;
let shows = -1;

const live: MakeLive = (v, player) => {
  let act = "", t = 0, wrong = 0, fill = 0, hush = 0, first = true;
  return {
    step(s, _dt, time) {
      const b = s.boss;
      if (!b) return;
      if (first) { first = false; if (s.phase === "bossIntro") shows = -1; if (s.phase === "bossOut") player.change(win, "now", CROSS.green + 0.35); } // its great moment comes first
      const n = b.v, fresh = b.act !== act || b.t < t - 0.05, before = fresh ? -1 : t, passed = (at: number) => before < at && b.t >= at;
      const say = (name: string, gain = 1, rate = 1, at = 0, pan = 0) => v.play(name, { group: "boss", gain, rate, ...(at && { at: v.now + at }), ...(pan && { pan }) });
      /** Everybody holds the breath. It is asked for again and again, so that it ends with the act. */
      const still = (music: number, rest: number) => { if (time < hush) return; hush = time + 0.12; v.duck("music", music, 0.25); for (const g of ["world", "action", "reward"] as const) v.duck(g, rest, 0.25); };
      const now = () => { for (const [i, k] of [4, 7].entries()) v.play("bell.86", { group: "reward", note: player.step(k) + 12, at: v.now + 0.42 + i * 0.09, gain: 1.2 }); };
      if (fresh && b.act === "idle") shows++;

      if (b.act === "intro") { for (const [i, k] of LANDS.entries()) if (passed(k * b.len)) say("lightHop", 0.8 + 0.15 * i, 1 + 0.06 * i); if (passed(0.79 * b.len)) say("lightWhistle"); }

      if (b.act === "yellow" && passed(0)) v.duck("screen", 9, 0.5);
      // RED. One stamp, one whistle, and then the loudest silence of the game. Whoever hears it lets go.
      if (b.act === "red") still(40, 15);
      if (b.act === "green") {
        if (passed(0.05)) { v.play("lightGo", { group: "danger", gain: 1 }); now(); v.duck("music", 5, 0.6); }
        if (passed(0.75) && n.lie) say("lightGiggle", 1.1);
        // Both arms sweep past, 7.4 radians in a second.
        for (let i = 2; i < 7; i++) if (b.t < b.len - 0.3 && passed((i * Math.PI) / 7.4)) say("lightSwish", 0.9, 1 + 0.08 * (i % 2), 0, i % 2 ? 0.35 : -0.35);
      }
      if (b.act === "mirror") still(16, 8);
      if (b.act === "dazed") { if (passed(0.05)) now(); for (let i = 0; i < 4; i++) if (b.t < b.len - 0.8 && passed(0.15 + 1.25 * i)) say("lightDizzy", 0.95, 1 + 0.05 * (i % 2)); }
      if (b.act === "green" || b.act === "dazed") { const k = Math.floor((n.fill ?? 0) * GLUGS); if (k > fill) v.play("glug", { group: "action", gain: 1.6, rate: 0.8 + 0.13 * k }); fill = k; } else fill = 0;

      if (b.act === "hurt") { if (passed(0.28)) say("lightGulp", 1.3); for (const [i, at] of HICS.entries()) if (passed(at)) v.play("lightHic", { group: "boss", rank: 5, take: i, gain: 1.25 }); if (passed(2.05)) say("lightHm", 0.9, 0.95); }
      if (b.act === "angry") { for (let i = 0; i < 3; i++) if (passed(0.02 + (i * Math.PI) / 7.25)) say("lightBoing", 1.1, 1 + 0.08 * i); if (passed(0.66 * b.len)) say("lightPff", 1.25); }

      if (b.act === "out" && s.phase === "bossOut") {
        const C = CROSS;
        if (passed(C.kids)) v.play("cheer", { group: "world", gain: 0.35, rate: 1.12, pan: -0.4 });
        if (passed(C.see)) say("lightHm", 1, 1.25);
        if (passed(C.yellow)) say("lightReady", 0.7, 1.9 / (C.car + 0.15 - C.yellow));
        if (passed(C.car + 0.15)) say("lightStop", 0.75);
        // A car, very fast. "IIIIeek!" And nothing. It really stopped.
        const car = clamp01((b.t - C.car) / (C.stop - C.car));
        v.bed("carEngine", "action", b.t > C.car && b.t < C.stop ? 0.25 + 0.85 * car : 0, 1.2 - 0.3 * car, 9000, "crossing", 0.6 - 0.3 * car);
        if (passed(C.stop - 0.62)) v.play("carBrake", { group: "action", rank: 5, gain: 1.1, pan: 0.35 });
        if (b.t > C.stop + 0.4 && b.t < C.green - 0.25) still(20, 12);
        if (passed(C.green - 0.27)) say("lightOh", 1.2);
        if (passed(C.green + 0.35)) say("lightGo", 0.8);
        for (let i = 0; i < 4; i++) if (passed(C.green + 0.7 + 0.32 * i)) v.play("mallet.72", { group: "reward", note: player.step(i), gain: 0.8, pan: -0.4 + 0.25 * i }); // little feet
        if (passed(C.there)) v.play("cheer", { group: "reward", gain: 0.8 });
        if (passed(C.proud + 0.05)) say("lightWhistle", 0.8);
        for (const [i, at] of [0.4, 0.7].entries()) if (passed(C.proud + at)) v.play("carHonk", { group: "reward", gain: 1.2, rate: 1 + 0.12 * i, pan: 0.35 });
      }

      if (b.act === "idle" && !(n.wrong > 0)) {
        const round = Math.floor(b.t / SHOW), at = (x: number) => passed(round * SHOW + x);
        switch ((shows + round) % 3) {
          case 0: for (let i = 0; i < 3; i++) if (at(0.604 + 0.483 * i)) v.play("ratchet", { group: "boss", gain: 2.2, rate: 0.8 }); break; // it taps the watch that it does not have
          case 1: if (at(0.3)) say("lightRub"); if (at(0.85)) say("lightRub", 0.9, 1.1); if (at(1.55)) say("lightHm", 0.9, 1.3); break;
          default: if (at(0.2)) say("lightHm", 0.9); if (at(0.95)) say("lightHm", 0.8, 1.2);
        }
      }
      if ((n.wrong ?? 0) > wrong + 0.5) { if (n.react === 1) for (const i of [0, 1, 2]) say("lightHop", 0.8, 1.1, 0.85 + 0.35 * i); if (n.react === 3) say("lightPff", 0.8, 1.15, 0.6); if (n.react === 4) say("lightBoing", 1, 1.1, 1); if (n.react === 6) say("lightRub", 0.9, 1, 0.3); }
      wrong = n.wrong ?? 0; act = b.act; t = b.t;
    },
    event(e) {
      switch (e.e) {
        case "caught": v.play("lightPhoto", { group: "danger", gain: 1 }); return true; // the softer "ouch" comes with it, from the director
        case "mirror": v.play("lightMirror", { group: "danger", gain: 1 }); return true; // the flash at SHOT is in the recording
        default: return false;
      }
    },
  };
};

export const light: BossSound = {
  bank, music, live,
  intro: { sound: "lightHm", after: 0.12 },
  sign: () => "lightReady", attack: () => "lightStop",
  open: {},
  hit: () => [], // first the gulp, and then three hiccups
  wrong: (tool, v) => (v.wrong > 0.5 ? { wheel: "lightHm", ornament: "lightHm", fire: "lightPff", land: "lightBoing", star: "lightHm", water: "lightPff" }[tool] : null),
  out: "lightHm", after: "lightWhistle",
};
