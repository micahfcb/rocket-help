import { pot as bank } from "../banks/pot.ts";
import type { BossSound, MakeLive } from "../kinds.ts";
import { drum, figure, ground, hold, sing, tune, type Score } from "../music/score.ts";
import { clamp01 } from "../scale.ts";
import type { BossState } from "../../contract.ts";

/** A kitchen that marches: a trumpet with a hat before it struts and says "wah-wah", ladles hang the harmony on the wall, and the lid keeps the time. */
const music: Score = {
  id: "pot", bpm: (m) => 104 + 7 * Math.max(0, m.stage), key: (m) => -2 + Math.max(0, m.stage), minor: false, opening: [0, 1, 0, 2],
  phrases: [
    // It pecks: short, short, long. And it looks around after each line.
    { bars: 4, chords: ["C", "G", "C", "F"], tunes: { walk: tune("E5 .25 - .25 E5 .25 - .25 G5 1! - .5 E5 .5 C5 .5 - .5 D5 .25 - .25 D5 .25 - .25 F5 1! - .5 D5 .5 B4 .5 - .5 E5 .25 - .25 E5 .25 - .25 G5 .5 C6 1! B5 .5 A5 .5 G5 .5 A5 1 F5 .5 A5 .5 C6 1! - 1"), high: tune("- 3 C6 1 - 3 D6 1 - 3 E6 1 - 3 F6 1") } },
    { bars: 4, chords: ["Dm", "G", "Em", "A"], tunes: { walk: tune("F5 .5 - .5 A5 .5 F5 .5 D5 1! - 1 G5 .5 - .5 B5 .5 G5 .5 F5 1! - 1 E5 .5 - .5 G5 .5 E5 .5 B4 1! - 1 Db5 .5 E5 .5 A5 .5 G5 .5 E5 1! - 1"), high: tune("- 2 D6 1 A5 1 - 2 D6 1 B5 1 - 2 B5 1 G5 1 - 2 A5 1 Db6 1") } },
    { bars: 4, chords: ["C", "Eb", "F", "G"], tunes: { walk: tune("- 1 C5 .25 - .25 C5 .25 - .25 E5 .5 - 1.5 - 1 Eb5 .25 - .25 Eb5 .25 - .25 G5 .5 - 1.5 - 1 F5 .25 - .25 F5 .25 - .25 A5 .5 - 1.5 G5 .5 A5 .5 B5 .5 D6 1! - 1.5") } },
  ],
  layers: [
    { inst: "wah", gain: 1.1, lead: true, play: sing("walk", -12) }, { inst: "pan", gain: 0.9, play: figure("...1..2....1..3.", 67, 0.3) },
    { inst: "bass", gain: 0.9, play: ground("0.....0.5.......", 0.35) },
    { inst: "lidTap", gain: 0.9, drum: true, play: drum("..5.5...7...5.5.", "..5.5...7...5.5.", "..5.5...7.5.6789") },
    { inst: "tom", gain: 0.85, drum: true, on: (m) => (m.stage >= 0 ? 1 : 0), play: drum("9..7....9.......") },
    { inst: "snare", gain: 0.45, drum: true, on: (m) => (m.stage >= 1 ? 1 : 0), play: drum("....7.......7.33") }, { inst: "whistle", gain: 0.6, on: (m) => (m.stage >= 1 ? 1 : 0), play: sing("high", -12) },
    { inst: "taiko", gain: 0.8, drum: true, on: (m) => (m.stage >= 2 ? 1 : 0), play: drum("8..6....8..6..5.") }, { inst: "padMaj", gain: 0.45, on: (m) => (m.stage >= 2 ? 1 : 0), play: hold(false) }, { inst: "padMin", gain: 0.45, on: (m) => (m.stage >= 2 ? 1 : 0), play: hold(true) },
  ],
};

/** Copies of the picture (scene/cast/pot-pose.ts). A test compares them. */
export const SHOW = 2.4, LAUNCH = 0.14, DROP = 0.55, LIGHT = 1.15, SPLASH = 0.04, GULP = 0.55, BURP = 1, CAP = 1.3, WHISTLE = 0.52;
export const FAREWELL = { hat: 0.25, come: 0.9, stir: 2.3, pour: 3.5, taste: 4, proud: 4.5, dance: 5.4 };
/** The hat is back on its head, in seconds of the toss. */
export const BACK = 0.98;
/** The part of the sign at which "ting" says that the rings stand still. It is in the recording. */
export const LOCK = 0.62;
/** Water gets to its fire now: the same rule as in sim/bosses/pot.ts. An import of it would run in a circle. */
export const fireFree = (b: BossState) => !b.v.cover && ((b.act === "toss" && b.t > LAUNCH) || (b.act === "idle" && b.v.after > 0));
/** From here a thing falls into the soup. */
const OPENS = 0.5, GLUGS = 7;
let shows = -1;

const live: MakeLive = (v, player) => {
  let act = "", t = 0, wrong = 0, fill = 0, plops = 0, first = true;
  return {
    step(s, dt) {
      const b = s.boss;
      if (!b) return;
      if (first) { first = false; if (s.phase === "bossIntro") shows = -1; }
      const n = b.v, fresh = b.act !== act || b.t < t - 0.05, before = fresh ? -1 : t, passed = (at: number) => before < at && b.t >= at;
      const say = (name: string, gain = 1, rate = 1, at = 0) => v.play(name, { group: "boss", gain, rate, ...(at && { at: v.now + at }) });
      if (fresh && b.act === "idle") shows++;
      if (fresh && b.act === "toss") plops = 0;

      // A hen that is late: "tk-tk-tk-tk", and it scolds.
      if (b.act === "intro") { for (let i = 0; i < 8; i++) if (passed(0.12 + 0.25 * i)) say("potStep", 0.6 + 0.07 * i, 1 + 0.03 * (i % 2)); for (const at of [0.7, 1.45]) if (passed(at)) say("potCluck", 0.9, at < 1 ? 1.1 : 1); if (passed(2.15)) say("potClap", 0.8); }

      if (b.act === "toss" && passed(BACK)) say("potClap", 0.9);
      // While its fire is free one hears it burn. Water makes it hiss, and the kettle sings higher until it is out.
      const free = s.phase === "boss" && fireFree(b), wet = clamp01(n.wet ?? 0), on = free && s.jet.on && s.jet.kind === "water";
      v.bed("fireSmall", "boss", free ? 1.3 * (1 - 0.7 * wet) : 0, 1.15, 16000, "potFire");
      v.bed("rootHiss", "action", on && wet < 1 ? 1.3 : 0, 0.9 + 0.35 * wet, 5000 + 8000 * wet, "potHiss");
      v.bed("kettle", "action", on && wet > 0.05 && wet < 1 ? 1 : 0, 2 ** ((player.tone(84) - 84 - 12 * (1 - wet) + 6) / 12), 16000, "potKettle");

      if (b.act === "cold") { if (passed(0.9)) say("potChatter", 1.1); }

      const isOpen = b.act === "open" && b.t > OPENS && b.t < b.len - LIGHT;
      v.bed("soup", "boss", isOpen ? 1.1 : 0, 1 + 0.35 * clamp01(n.fill ?? 0), 9000);
      if (b.act === "open") {
        if (passed(DROP)) say("potRoll", 1.1);
        // Now! The pot is open, and it smells of soup.
        if (passed(OPENS)) for (const [i, k] of [4, 7].entries()) v.play("bell.86", { group: "reward", note: player.step(k) + 12, at: v.now + 0.08 + i * 0.09, gain: 1.2 });
        const now = Math.floor((n.fill ?? 0) * GLUGS); if (now > fill) v.play("glug", { group: "action", gain: 1.6, rate: 0.75 + 0.1 * now });
        fill = now;
        if (passed(b.len - LIGHT)) say("whoomp", 0.8, 1.25); if (passed(b.len - 0.2)) say("potClap");
      } else fill = 0;

      if (b.act === "hurt") {
        if (passed(SPLASH)) say("potSplash", 1.3); if (passed(GULP)) say("potGulp", 1.3); if (passed(BURP)) { say("potBurp", 1.2); say("whoomp", 0.6, 1.3, 0.1); } if (passed(CAP)) say("potClap", 1);
      }
      if (b.act === "angry") { for (let i = 0; i < 4; i++) if (passed((0.05 + 0.1 * i) * b.len)) say("potStep", 1.4, 0.85); if (passed(WHISTLE * b.len)) say("potWhistle", 1.1); }

      if (b.act === "out" && s.phase === "bossOut") {
        const F = FAREWELL;
        if (passed(F.hat)) say("potRoll", 0.6, 1.2); if (passed(F.come)) { say("potCluck", 0.7, 1.2); v.play("cheer", { group: "world", gain: 0.5, at: v.now + 0.35 }); }
        if (passed(F.stir)) { say("potStir"); say("potGiggle", 1, 1, 0.25); } if (passed(F.pour)) for (const i of [0, 1]) v.play("glug", { group: "boss", gain: 1.3, rate: 0.9 + 0.15 * i, at: v.now + 0.18 * i });
        if (passed(F.taste)) say("potTaste", 1.2); if (passed(F.proud + 0.1)) say("potProud", 1.1);
        // It dances from one foot to the other, 5.2 radians in a second.
        for (let i = 0; i < 3; i++) if (passed(F.dance + 0.3 + (i * Math.PI) / 5.2)) say("potStep", 0.8);
      }

      if (b.act === "idle" && !(n.wrong > 0)) {
        const round = Math.floor(b.t / SHOW), at = (x: number) => passed(round * SHOW + x);
        switch ((shows + round) % 3) {
          case 0: if (at(0.25)) say("potScratch"); if (at(0.8)) say("potScratch", 0.9, 1.1); if (at(1.5)) say("potCluck", 0.8, 1.1); break;
          case 1: if (at(0.12)) say("lidTap", 1.2, 0.8); if (at(1.15)) say("potClap", 0.7, 1.15); if (at(1.35)) say("potMm"); break;
          default: for (let i = 0; i < 4; i++) if (at(0.22 + (i * Math.PI) / 7.2)) { say("potStep", 0.7); if (i % 2 === 0) say("potCluck", 0.7, 1 + 0.06 * i, 0.1); }
        }
      }
      // A wheel is a nest. A glass ball is another hen. A star rings on its iron.
      if ((n.wrong ?? 0) > wrong + 0.5) {
        if (n.react === 1) say("potMm", 1, 0.85, 0.35); if (n.react === 2) say("potClap", 0.7, 1.2, 0.4); if (n.react === 4) say("potCluck", 1, 0.8, 0.5); if (n.react === 5) v.play("pan.72", { group: "boss", note: player.step(4), gain: 2 });
      }
      wrong = n.wrong ?? 0; act = b.act; t = b.t;
    },
    event(e, s) {
      switch (e.e) {
        // Plopp, plopp, plopp: from the side where it falls.
        case "land3": v.play("dumpling", { group: "boss", rank: 5, take: plops % 3, rate: 1 - 0.05 * plops, gain: 1.15, pan: (e.pos[0] - s.rocket.pos[0]) / 10 }); plops++; return true;
        // It sits on its fire. Not this time.
        case "cover": v.play("potSit", { group: "danger", gain: 0.9 }); return true;
        case "cold":
          v.play("potCold", { group: "boss", rank: 5, gain: 1.2 }); v.duck("music", 9, 1.2);
          for (const [i, k] of [0, 4, 7].entries()) v.play("bell.86", { group: "reward", note: player.step(k) + 12, at: v.now + 0.06 + i * 0.07, gain: 1.2 });
          return true;
        default: return false;
      }
    },
  };
};

export const pot: BossSound = {
  bank, music, live,
  intro: { sound: "potCluck", after: 0.25 },
  sign: () => "potPress", signLength: () => 1.9, attack: () => "potToss",
  open: {},
  hit: () => [], // first the splash, then the gulp, and then the burp
  wrong: (tool, v) => (v.wrong > 0.5 ? { wheel: "potCluck", ornament: "potCluck", fire: "potMm", land: "potClap", star: "potCluck", water: "potCluck" }[tool] : null),
  out: "potGiggle", after: "potCluck",
};
