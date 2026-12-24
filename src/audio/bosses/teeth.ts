import { teeth as bank } from "../banks/teeth.ts";
import type { BossSound, MakeLive } from "../kinds.ts";
import { drum, figure, ground, hold, sing, tune, type Score } from "../music/score.ts";
import { clamp01 } from "../scale.ts";

/** A rag for a hungry mouth: it plays its own teeth like a piano, much too happy, and somebody winds it up a little more in each stage. */
const music: Score = {
  id: "teeth", bpm: (m) => 146 + 8 * Math.max(0, m.stage), key: (m) => 1 + Math.max(0, m.stage), minor: false, opening: [0, 1, 0, 2],
  phrases: [
    { bars: 4, chords: ["C", "A", "D", "G"], tunes: { teeth: tune("E5 .5 C5 .5 E5 1 G5 .5 E5 .5 C5 1! Db5 .5 E5 .5 A5 1! G5 .5 E5 .5 Db5 1 D5 .5 Gb5 .5 A5 .5 C6 1! A5 .5 Gb5 1 G5 .5 B5 .5 D6 .5 B5 .5 G5 1 - 1") } },
    { bars: 4, chords: ["F", "C", "D", "G"], tunes: { teeth: tune("A5 1! F5 .5 A5 .5 C6 1 A5 1 G5 1! E5 .5 G5 .5 C6 1 G5 1 Gb5 .5 A5 .5 D5 .5 Gb5 1! A5 .5 C6 1 B5 .5 A5 .5 G5 .5 F5 .5 D5 .5 B4 .5 G4 1") } },
    { bars: 4, chords: ["C", "Ab", "C", "G"], tunes: { teeth: tune("C5 .25 C5 .25 C5 .25 C5 .25 G5 .5 - 2.5 C5 .25 C5 .25 C5 .25 C5 .25 Ab5 .5 - 2.5 C5 .25 D5 .25 E5 .25 F5 .25 G5 .25 A5 .25 B5 .25 C6 .25 - 2 B5 .5 G5 .5 D5 .5 B4 .5 G4 1 - 1") } }, // it snaps, and waits
  ],
  layers: [
    { inst: "ivory", gain: 1.05, lead: true, play: sing("teeth") },
    { inst: "bass", gain: 0.95, play: ground("0...5...", 0.4) },
    { inst: "pluck", gain: 0.8, play: figure("..1...1.", 62, 0.25) }, { inst: "pluck", gain: 0.8, play: figure("..2...2.", 62, 0.25) },
    { inst: "keyTick", gain: 1, drum: true, play: drum("7.4.5.4.7.4.5.4.") },
    { inst: "taiko", gain: 0.95, drum: true, on: (m) => (m.stage >= 0 ? 1 : 0), play: drum("9.......7.......", "9.......7.....6.", "9.......7...6.78") },
    { inst: "snare", gain: 0.6, drum: true, on: (m) => (m.stage >= 0 ? 1 : 0), play: drum("....7.......7.3.", "....7.......7.3.", "....7...3.4.5678") },
    { inst: "horn", gain: 0.7, on: (m) => (m.stage >= 1 ? 1 : 0), play: sing("teeth", -12) },
    { inst: "bow", gain: 0.9, on: (m) => (m.stage >= 1 ? 1 : 0), play: figure("0.0.1.0.0.0.2.1.", 60, 0.22) },
    { inst: "padMaj", gain: 0.45, on: (m) => (m.stage >= 2 ? 1 : 0), play: hold(false) }, { inst: "tom", gain: 0.7, drum: true, on: (m) => (m.stage >= 2 ? 1 : 0), play: drum("..5...5...5.5.4.") },
  ],
};

/** One little show of the picture, in seconds (SHOW in scene/cast/teeth-pose.ts). A test compares the number. */
export const SHOW = 2.2;
/** Seconds that the place of the bite stands still, when the rules do not say it. */
const LOCK = 0.8;
/** It closes its mouth in this last part of "gape". */
const SHUTS = 0.35;
/** Seconds between two ticks of the key in each act. */
const TICK: Record<string, number> = { sign: 0.16, bite: 0.16, intro: 0.2, jam: 0.3, out: 0.9 };
let shows = -1;

const live: MakeLive = (v, player) => {
  let act = "", t = 0, locked = false, wrong = 0, tick = 0, wiggle = 0;
  return {
    step(s, dt) {
      const b = s.boss;
      if (!b) return;
      const n = b.v, fresh = b.act !== act || b.t < t - 0.05, before = fresh ? -1 : t, passed = (at: number) => before < at && b.t >= at, pan = b.pos[0] / 14;
      const say = (name: string, gain = 1, rate = 1) => v.play(name, { group: "boss", gain, rate, pan });
      if (s.phase === "bossIntro" && !act) shows = -1;
      // Land in the open mouth, or gum: the spring stops at once, and so does its sign.
      if (fresh && act === "sign" && b.act !== "bite") { v.quiet("teethSign", 0.06); v.quiet("teethLock", 0.06); }
      if (fresh) { locked = false; if (b.act === "idle") shows++; }
      // Always: the key turns. Its pace says how much is going on.
      if (s.phase !== "bossOut" || b.t < 6.9) { tick += dt; if (tick >= (TICK[b.act] ?? 0.5)) { tick = 0; say("keyTick", 0.8); } }

      let rattle = 0;
      if (b.act === "idle" && !(n.wrong > 0)) {
        const round = Math.floor(b.t / SHOW), at = (x: number) => passed(round * SHOW + x), u = b.t - round * SHOW;
        switch ((shows + round) % 4) {
          case 0: rattle = u > 0.2 && u < 1.8 ? 1 : 0; break;
          case 1: // it plays the piano on itself, in the key of the music
            for (let k = 0; k < 8; k++) if (at(0.3 + k * 0.165)) v.play("ivory.82", { group: "boss", note: player.step(k), gain: 0.8, pan: -0.4 + k * 0.1 });
            if (at(1.62)) say("teethTing"); break;
          case 2: for (let k = 0; k < 6; k++) if (at(1 + k * 0.09)) say("keyTick", 1.8, 0.8 + k * 0.08); if (at(1.5)) say("teethBoing"); break;
          default: for (const x of [0.35, 0.8, 1.2]) if (at(x)) say("teethSnap"); if (at(1.45)) say("teethYum");
        }
      }
      v.bed("chatter", "boss", rattle, 1, 16000);
      // The wind that pulls. It is the breath of the sign, but it lasts as long as the rules say.
      v.bed("wind", "boss", clamp01(n.pull ?? (b.act === "sign" ? 1 : 0)) * 0.8, 1.25, 5000, "teethWind");
      if (b.act === "sign" && !locked && (n.locked ?? (b.len - b.t <= LOCK ? 1 : 0))) { locked = true; v.play("teethLock", { group: "danger", rate: Math.max(0.55, Math.min(1.6, LOCK / Math.max(0.1, b.len - b.t))) }); }
      v.bed("teethPant", "boss", b.act === "gape" && b.len - b.t > SHUTS ? 1 : 0);
      // Look here: the grey tooth is loose. It wobbles faster while water or flame works on it.
      if (b.act === "jam" && b.t > 0.9 && b.t < b.len - 0.4) { wiggle -= dt; if (wiggle <= 0) { say("teethWobble", 1, 0.92 + 0.16 * Math.random()); wiggle = s.jet.on ? 0.3 : 0.62; } } else wiggle = 0;
      if (b.act === "jam") {
        for (let x = 1.05; x < b.len - 0.9; x += 1.2) if (passed(x)) say("teethStrain");
        if (passed(b.len - 0.3)) say("teethCrack", 1.2);
      }
      if (b.act === "chew") for (let x = 0.1; x < b.len - 0.4; x += 1 / 1.3) if (passed(x)) say("teethChew");
      // Water in the mouth comes in every frame, but it gargles once.
      if ((n.wrong ?? 0) > wrong + 0.5) { if (n.react === 6) say("teethGargle"); else if (n.react === 1 && b.act !== "chew") say("teethChew"); else if (n.react === 4 && b.act === "bite") say("teethCrack", 1.3); } // bitten through
      if (b.act === "chew" && passed(b.len - 0.45)) say("teethYum");
      wrong = n.wrong ?? 0; act = b.act; t = b.t;
    },
    event(e) {
      if (e.e !== "jam") return false;
      // The plan has worked, and the sign still keeps the rewards quiet. So this speaks with the voice of the signs.
      v.play("teethJam", { group: "danger" }); v.duck("music", 12, 1.1); v.duck("world", 8, 0.8); v.duck("boss", 6, 0.6);
      for (const [i, n] of [0, 2, 4, 7].entries()) v.play("ivory.82", { group: "reward", note: player.step(n) + 12, at: v.now + 0.62 + i * 0.075, gain: 1.4 });
      return true;
    },
  };
};

export const teeth: BossSound = {
  bank, music, live,
  intro: { sound: "teethIntro", after: 0 },
  signLength: () => 2.4,
  sign: () => "teethSign",
  attack: () => "teethBite", attackLength: 1,
  open: {},
  hit: () => ["teethHurt"],
  // Wheel and water: see `live`.
  wrong: (tool) => ({ wheel: null, ornament: "teethCrunch", fire: "teethHot", land: "teethRing", star: "teethMmh", water: null })[tool],
  out: "teethOut", after: "teethSleep",
};
