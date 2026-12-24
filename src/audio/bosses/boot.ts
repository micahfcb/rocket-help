import { boot as bank } from "../banks/boot.ts";
import type { BossSound, MakeLive } from "../kinds.ts";
import { drum, figure, ground, hold, sing, tune, type Score } from "../music/score.ts";
import { clamp01 } from "../scale.ts";

/** A hike that has gone wrong: a kazoo leads, the boot stamps the beat, and nobody has a map. */
const music: Score = {
  id: "boot", bpm: (m) => 108 + 7 * Math.max(0, m.stage), key: (m) => -1 + Math.max(0, m.stage), minor: false, opening: [0, 1, 0, 2],
  phrases: [
    { bars: 4, chords: ["C", "F", "G", "C"], tunes: { walk: tune("G4 .75! E4 .25 G4 .5 C5 .5 E5 1 C5 1 A4 .75! F4 .25 A4 .5 C5 .5 F5 1 - 1 D5 .75! B4 .25 G4 .5 B4 .5 D5 .5 F5 .5 D5 1 E5 .5 D5 .5 C5 1! - 2"), high: tune("- 2 G5 1 E5 1 - 2 A5 1 F5 1 - 2 B5 1 G5 1 - 2 E5 1 C5 1") } },
    { bars: 4, chords: ["Am", "D", "G", "E"], tunes: { walk: tune("C5 1 A4 .5 C5 .5 E5 1! - 1 D5 1 Gb4 .5 A4 .5 D5 1! - 1 B4 .75 D5 .25 G5 1 F5 .5 D5 .5 B4 1 Ab4 .75 B4 .25 E5 1.5! - 1.5"), high: tune("E5 2 C5 2 Gb5 2 D5 2 G5 2 D5 2 E5 2 - 2") } },
    { bars: 4, chords: ["C", "Bb", "F", "G"], tunes: { walk: tune("C5 .5 - .5 C5 .5 - .5 G4 .5 C5 .5 E5 1 D5 .5 - .5 D5 .5 - .5 Bb4 .5 D5 .5 F5 1 C5 .5 - .5 A4 .5 - .5 F4 .5 A4 .5 C5 1 B4 .5 C5 .5 D5 1! G4 1 - 1") } },
  ],
  layers: [
    { inst: "kazoo", gain: 1.1, lead: true, play: sing("walk") },
    { inst: "pluck", gain: 0.8, play: figure("..1...1...1...1.", 62, 0.25) }, { inst: "pluck", gain: 0.7, play: figure("..2...2...2...2.", 62, 0.25) },
    { inst: "bass", gain: 0.85, play: ground("0...5...0...5...", 0.45) },
    { inst: "tom", gain: 0.9, drum: true, on: (m) => (m.stage >= 0 ? 1 : 0), play: drum("9.......7.7.....", "9.......7.7.....", "9...7...7.7.6789") },
    { inst: "snare", gain: 0.5, drum: true, on: (m) => (m.stage >= 1 ? 1 : 0), play: drum("....6..3....6...", "....6..3....6...", "....6..3..5.5678") }, { inst: "whistle", gain: 0.65, on: (m) => (m.stage >= 1 ? 1 : 0), play: sing("high") },
    { inst: "taiko", gain: 0.8, drum: true, on: (m) => (m.stage >= 2 ? 1 : 0), play: drum("8.....5.8...5...") }, { inst: "padMaj", gain: 0.45, on: (m) => (m.stage >= 2 ? 1 : 0), play: hold(false) }, { inst: "padMin", gain: 0.45, on: (m) => (m.stage >= 2 ? 1 : 0), play: hold(true) },
  ],
};

/**
 * Copies of the picture (scene/cast/boot-pose.ts) and of the rules. A test compares them.
 * The danger is a sneeze that everybody knows: "haa... haaa... HAAA... iiii... TSCHI!" Each breath is higher and louder. A child with closed eyes flies away at the third one.
 */
export const SHOW = 2.4, BREATHS = [0.06, 0.3, 0.54], HELD = 0.8, FALL = 0.55, OPENS = 0.67, GULP = 0.12, POP = 0.62, STAND = 1.15, TOOT = 0.56, BLOW = 1.25;
export const FAREWELL = { blow: 1.25, free: 2.75, fly: 3.8, land: 5.4, mice: 5.6 };
/** Parts of the act at which its foot comes down: when it arrives, and when it is angry. */
export const HOPS = [0.24, 0.48, 0.72], STAMPS = [0, 1, 2].map((i) => 0.04 + 0.14 * (i + 0.74));
const GLUGS = 7;
let shows = -1;

const live: MakeLive = (v, player) => {
  let act = "", t = 0, wrong = 0, fill = 0, first = true;
  return {
    step(s, dt) {
      const b = s.boss;
      if (!b) return;
      if (first) { first = false; if (s.phase === "bossIntro") shows = -1; }
      const n = b.v, fresh = b.act !== act || b.t < t - 0.05, was = fresh ? act : "", before = fresh ? -1 : t, passed = (at: number) => before < at && b.t >= at;
      const pan = b.act === "sniff" || b.act === "sneeze" ? clamp01(0.5 + (n.tx ?? 0) / 28) - 0.5 : 0, say = (name: string, gain = 1, rate = 1, at = 0) => v.play(name, { group: "boss", gain, rate, pan, ...(at && { at: v.now + at }) });
      if (fresh) {
        if (b.act === "idle") shows++;
        if (was === "sniff" && b.act !== "sneeze") for (const x of ["bootBreath", "bootHeld"]) v.quiet(x, 0.05); // the danger is over
      }

      if (b.act === "intro") { for (const at of HOPS) if (passed(at * b.len)) say("bootStep", 1 + 0.3 * at); if (passed(0.82 * b.len)) say("bootHm"); }

      if (b.act === "sniff") {
        const sign = (name: string, rate: number, gain: number) => v.play(name, { group: "danger", rate, gain, pan });
        for (const [i, at] of BREATHS.entries()) if (passed(at * b.len)) sign("bootBreath", (0.45 / Math.max(0.36, 0.2 * b.len)) * [0.86, 1, 1.18][i], [0.8, 0.95, 1.15][i]);
        if (passed(HELD * b.len)) sign("bootHeld", 0.5 / ((1 - HELD) * b.len), 1);
      }

      // It must... it must...
      if (b.act === "plug" && passed(0.6 * b.len)) say("bootHeld", 0.75, 0.86);

      if (b.act === "back") {
        // The sneeze went up through the shaft, or it lost its balance.
        if (fresh) { if (n.what > 0) { say("bootBack", 1.2); say("bootSneeze", 0.4, 1.45); } else say("bootOh", 1.1, 0.85); }
        if (passed(FALL)) say("bootThud", 1.25); if (passed(OPENS)) say("bootClap", 1.2);
        // Now! The sole hangs open like a mouth, and it flaps.
        if (s.phase === "boss" && passed(OPENS)) for (const [i, k] of [4, 7].entries()) v.play("bell.86", { group: "reward", note: player.step(k) + 12, at: v.now + 0.08 + i * 0.09, gain: 1.2 });
        if (passed(1.15)) say("bootDizzy", 0.9);
        for (let x = OPENS + 1.4; x < b.len - 1.2; x += 0.98) if (passed(x)) say("bootClap", 0.55, 0.85);
        if (passed(b.len - 0.9)) say("bootHm", 1, 1.2); if (passed(b.len - 0.15)) say("bootStep");
        // Water fills it like a bottle.
        const now = Math.floor((n.fill ?? 0) * GLUGS); if (now > fill) v.play("glug", { group: "action", gain: 1.6, rate: 0.75 + 0.1 * now });
        fill = now;
      } else fill = 0;

      if (b.act === "hurt") {
        if (passed(GULP)) { say("bootClap", 1.8, 0.9); say("bootGulp", 1.2, 1, 0.1); }
        if (passed(POP)) say("bootCork", 1.25); if (passed(STAND)) say("bootThud", 1, 1.25); if (passed(STAND + 0.2)) say("bootDizzy", 1, 1.15);
      }
      if (b.act === "angry") { for (const at of STAMPS) if (passed(at * b.len)) say("bootStep", 1.4, 0.88); if (passed(TOOT * b.len)) say("bootToot", 1, 1.12); }

      if (b.act === "hanky" || (b.act === "out" && s.phase === "bossOut")) {
        if (b.act === "hanky" && fresh) say("bootCloth");
        if (passed(BLOW - 0.4)) say("bootBreath", 0.4, 0.8);
        if (passed(BLOW)) say("bootToot"); if (b.act === "hanky" && passed(BLOW + 0.78)) say("bootToot", 0.8, 0.84);
      }
      if (b.act === "out" && s.phase === "bossOut") {
        const F = FAREWELL;
        if (passed(F.free)) say("bootFree", 1.1);
        if (passed(F.fly)) { v.play("windTurn", { group: "boss", gain: 1 }); say("bootOh", 0.8, 1.2, 0.25); } if (passed(F.land)) say("bootThud");
        // Three new neighbours.
        for (const [i, r] of [1, 1.12, 0.92].entries()) if (passed(F.mice + 0.5 * i)) say("mouse", 1, r);
      }

      if (b.act === "idle" && !(n.wrong > 0)) {
        const round = Math.floor(b.t / SHOW), at = (x: number) => passed(round * SHOW + x);
        switch ((shows + round) % 3) {
          case 0: if (at(0.3)) say("bootSniffs"); if (at(1)) say("bootSniffs", 0.9, 1.08); if (at(1.78)) say("bootHm"); break;
          case 1: if (at(0.15)) say("bootHm", 0.9, 0.85); if (at(1)) say("bootClap", 0.6, 1.5); if (at(1.32)) say("bootOh"); break;
          default: for (const x of [0.55, 1.2]) if (at(x)) say("bootStep");
        }
      }
      // A wheel is there to be kicked. A star tickles. A hot sole hops. Land on the nose makes it flat, and then it is not.
      if ((n.wrong ?? 0) > wrong + 0.5) {
        if (n.react === 1) say("bootStep", 1.4, 1.15, 0.7); if (n.react === 3) for (let i = 1; i < 5; i++) say("bootStep", 0.7, 1.25, 0.35 * i); if (n.react === 4) say("bootCork", 0.9, 1.1, 0.6); if (n.react === 5) say("bootCork", 0.5, 1.5, 1.15); if (n.react === 6) say("bootOh", 1, 1.15, 0.4);
      }
      wrong = n.wrong ?? 0; act = b.act; t = b.t;
    },
    event(e) {
      switch (e.e) {
        case "plug":
          v.play("bootPlug", { group: "boss", rank: 5, gain: 2 }); v.duck("music", 9, 1.3);
          for (const [i, k] of [0, 4, 7].entries()) v.play(e.what === 1 ? "bell.86" : "bell.74", { group: "reward", note: player.step(k) + 12, at: v.now + 0.05 + i * 0.07, gain: 1.2 });
          return true;
        case "wipe": v.play("bootHm", { group: "boss", rank: 5, rate: 0.8 }); return true; // oh, wet
        default: return false;
      }
    },
  };
};

export const boot: BossSound = {
  bank, music, live,
  intro: { sound: "bootSniffs", after: 0.1 },
  sign: () => null, // three breaths and a held one, see `live`
  attack: () => "bootSneeze", attackLength: 1.3,
  open: {},
  hit: () => [], // first the sole claps, and then the cork comes
  wrong: (tool, v) => (v.wrong > 0.5 ? { wheel: "bootHm", ornament: "bootOh", fire: "bootOh", land: "bootClap", star: "bootSniffs", water: null }[tool] : null),
  out: "bootCloth", after: "mouse",
};
