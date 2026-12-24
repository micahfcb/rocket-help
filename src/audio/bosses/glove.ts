import { glove as bank } from "../banks/glove.ts";
import type { BossSound, MakeLive } from "../kinds.ts";
import { win } from "../music/pieces.ts";
import { drum, figure, ground, hold, sing, tune, type Score } from "../music/score.ts";
import { mix } from "../scale.ts";

/** Five fingers that cannot agree. They drum on the table, snap, and strum fat strings, and the thumb keeps the time. Behind them is the sleigh, and at the end the whole orchestra: it is the last fight. */
const music: Score = {
  id: "glove", bpm: (m) => 120 + 8 * Math.max(0, m.stage), key: (m) => 2 + Math.max(0, m.stage), minor: true, opening: [0, 1, 0, 2],
  phrases: [
    // Five notes, and the little finger always says one more.
    { bars: 4, chords: ["Am", "Am", "F", "E"], tunes: { hand: tune("A4 .5 C5 .5 E5 .5 D5 .5 C5 .5! - 1 E5 .5 A4 .5 C5 .5 E5 .5 G5 .5 E5 .5! - 1 A5 .5 F4 .5 A4 .5 C5 .5 F5 .5 E5 .5! - 1 C5 .5 E5 .5 D5 .5 B4 .5 Ab4 .5 E4 1! - 1"), low: tune("A4 4 C5 4 A4 4 Ab4 4") } },
    { bars: 4, chords: ["Dm", "Am", "Bb", "E"], tunes: { hand: tune("D5 1! A4 .5 D5 .5 F5 1! - .5 D5 .5 E5 1! C5 .5 A4 .5 E5 1! - .5 C5 .5 D5 1! Bb4 .5 D5 .5 F5 1! D5 .5 F5 .5 E5 1.5! D5 .5 B4 1 - 1"), low: tune("F4 4 E4 4 F4 4 E4 2 Ab4 2") } },
    { bars: 4, chords: ["F", "G", "C", "E"], tunes: { hand: tune("C5 .5 E5 1! D5 .5 F5 1! - 1 D5 .5 F5 1! E5 .5 G5 1! - 1 E5 .5 G5 1! E5 .5 C6 1.5! B5 .5 B5 1 Ab5 1 E5 1 - 1"), low: tune("A4 4 B4 4 C5 4 B4 2 D5 2") } }, // for a moment it remembers the tune of the journey
  ],
  layers: [
    { inst: "strum", gain: 0.95, lead: true, play: sing("hand", -12) }, { inst: "strum", gain: 0.6, play: figure("X..a..X...a.X...", 50, 0.22) }, { inst: "fingers", gain: 1, drum: true, play: drum("....8...3...8.34", "....8...3...8...", "....8...3..56789") },
    { inst: "bass", gain: 0.95, play: ground("0..0..0...5.0...", 0.35) }, { inst: "sleigh", gain: 0.8, drum: true, play: drum("6...4...6...4.4.") },
    { inst: "tom", gain: 0.9, drum: true, on: (m) => (m.stage >= 0 ? 1 : 0), play: drum("9.....7.8.......", "9.....7.8...6.67") }, { inst: "horn", gain: 0.65, on: (m) => (m.stage >= 1 ? 1 : 0), play: sing("low") },
    { inst: "taiko", gain: 0.95, drum: true, on: (m) => (m.stage >= 1 ? 1 : 0), play: drum("9..7....9..7..6.") }, { inst: "bow", gain: 0.8, on: (m) => (m.stage >= 2 ? 1 : 0), play: figure("0.00..0.0.00..1.", 57, 0.22) },
    { inst: "choirMaj", gain: 0.7, on: (m) => (m.stage >= 2 ? 1 : 0), play: hold(false) }, { inst: "choirMin", gain: 0.7, on: (m) => (m.stage >= 2 ? 1 : 0), play: hold(true) },
  ],
};

/** Copies of the picture and of the rules (scene/cast/glove-pose.ts, sim/bosses/glove.ts). A test compares them. */
export const SHOW = 3, STRIKE = [0, 0.52, 0.56, 0.6];
export const secondAt = (real: number) => (real < 0.5 ? 0.54 : 0.46);
export const WALK = { stops: 2.3, sees: 2.45, jumps: 3, lands: 3.55 };
export const FIVE = { ask: 0.45, palm: 0.75, see: 1.95, dare: 2.45, slap: 3.6, joy: 4.4, top: 5.2 };
/** The three shapes, and what they do. */
export const SIGNS = ["", "signFist", "signFlat", "signSnip"];
const HITS = ["", "gloveFist", "gloveFlat", "gloveSnip"];
/** Seconds from one call to the next: at the start of a sign, and when the place stands still. */
const CALLS = [[0, 0], [0.5, 0.34], [0.86, 0.6], [0.5, 0.34]];
const GLUGS = 5;
let shows = -1;

const live: MakeLive = (v, player) => {
  let act = "", t = 0, wrong = 0, fill = 0, next = 0, sign = 0, hush = 0, ended = false, first = true;
  return {
    step(s, _dt, time) {
      const b = s.boss;
      if (!b) return;
      if (first) {
        first = false;
        if (s.phase === "bossIntro") { shows = -1; if (s.setup.losses) for (const n of ["flower", "carol.76"]) v.quiet(n, 0.5); }
        if (s.phase === "bossOut") player.change(null, "now"); // the win tune waits until the star is on
      }
      const n = b.v, fresh = b.act !== act || b.t < t - 0.05, before = fresh ? -1 : t, passed = (at: number) => before < at && b.t >= at;
      const say = (name: string, gain = 1, rate = 1, at = 0, pan = 0) => v.play(name, { group: "boss", gain, rate, ...(at && { at: v.now + at }), ...(pan && { pan }) });
      const note = (inst: string, step: number, gain = 1, at = 0) => v.play(inst, { group: "reward", rank: 5, note: player.step(step), gain, at: v.now + at });
      if (fresh && b.act === "idle") shows++;

      if (b.act === "intro") { // tip, tap, on two fingers
        for (let i = 0; i < 5; i++) if (passed(0.1 + 0.5 * i)) say("gloveStep", 0.9 + 0.08 * i, 1 + 0.12 * (i % 2));
        if (passed(WALK.sees)) say("gloveOoh", 1, 1.15); if (passed(WALK.jumps)) say("gloveWool", 1.2, 1.2); if (passed(WALK.lands)) say("gloveFist", 0.45, 1.25);
      }

      // The sign is a word that it says again and again, and faster when the place stands still. The false one of two is quiet and thin, and the true one comes with a "ding".
      const two = b.act === "signs", second = two && b.t >= b.len * secondAt(n.real), now = two ? (second ? n.b : n.a) : b.act === "sign" ? n.sign : 0, real = !two || n.real > 0.5 === second;
      if (fresh || now !== sign) { next = b.t; if (now && fresh) say("gloveWool", 0.9); if (now && two && real) { v.play("gloveDing", { group: "danger" }); next += 0.3; } }
      sign = now;
      if (now && b.t >= next && b.t < b.len - 0.12) {
        const pan = now === 3 ? 0.6 * n.side : (b.pos[0] + n.ax - s.rocket.pos[0]) / 14;
        v.play(SIGNS[now], { group: "danger", gain: real ? mix(0.85, 1, b.t / b.len) : 0.42, rate: real ? 1 + (n.locked ? 0.06 : 0) : 1.26, pan });
        next = b.t + CALLS[now][n.locked ? 1 : 0] + (two && real && now !== 2 ? -0.05 : 0);
      }
      if ((b.act === "sign" || two) && time > hush) { hush = time + 0.12; v.duck("screen", 8, 0.2); }

      if (b.act === "hit" && passed(STRIKE[n.sign] ?? 0.52) && !n.stuck) v.play(HITS[n.sign] ?? HITS[1], { group: "danger", pan: n.sign === 3 ? 0.5 * n.side : (b.pos[0] + n.ax - s.rocket.pos[0]) / 16 });

      const open = b.act === "open" && b.t < b.len - 0.35;
      v.bed("glovePant", "boss", open ? 1.1 : 0, 1, 9000);
      if (b.act === "open") {
        if (passed(0.05)) { say("gloveWool", 1.2, 1.2); for (const [i, k] of [4, 7].entries()) v.play("bell.86", { group: "reward", note: player.step(k) + 12, at: v.now + 0.12 + 0.09 * i, gain: 1.2 }); } // now!
        const g = Math.floor((n.fill ?? 0) * GLUGS); if (g > fill) v.play("glug", { group: "action", gain: 1.6, rate: 0.8 + 0.12 * g }); fill = g;
      } else fill = 0;

      if (b.act === "hurt") { if (passed(0.12)) say("gloveTickle", 1.3); for (let i = 0; i < 4; i++) if (passed(0.27 + 0.262 * i)) say("gloveWool", 1.1, 1.4, 0, i % 2 ? 0.3 : -0.3); if (passed(1.5)) say("gloveHm", 1.1, 1.25); }
      if (b.act === "angry") {
        for (let i = 0; i < 4; i++) if (passed((0.06 + 0.075 * i) * b.len)) v.play("fingers", { group: "boss", gain: 2.2, rate: 1 + 0.12 * i, pan: 0.2 * i - 0.3 });
        for (const k of [0.46, 0.565, 0.67]) if (passed(k * b.len)) say("gloveFist", 0.55, 1.2); if (passed(0.77 * b.len)) say("gloveHm", 1.3, 0.85);
      }

      if (b.act === "out" && s.phase === "bossOut") {
        const F = FIVE;
        // It asks, very shyly: the first two notes of the tune. And then nobody breathes.
        if (passed(F.ask)) say("gloveOoh", 0.7, 1.2); if (passed(F.palm + 0.1)) note("strum.64", 0, 1.1); if (passed(F.palm + 0.65)) note("strum.64", 2, 1.2);
        if (passed(F.see)) say("gloveOoh", 0.8, 1.35);
        if (b.t > F.dare && b.t < F.slap - 0.02 && time > hush) { hush = time + 0.12; for (const g of ["music", "world", "action", "reward", "boss"] as const) v.duck(g, 40, 0.17); }
        // The light climbs up the tree, from bell to bell.
        if (b.t > F.slap + 0.45) for (let i = 0; i < 11; i++) if (passed(F.slap + 0.5 + (i * (F.top - F.slap - 0.5)) / 11)) { v.play(i < 5 ? "bell.74" : "bell.86", { group: "reward", rank: 5, note: player.step(i), gain: 1 + 0.07 * i }); v.play("strum.64", { group: "reward", note: player.step(i) - 12, gain: 0.7 }); }
        if (passed(F.joy)) say("gloveTickle", 0.9, 1.1);
      }

      if (b.act === "idle" && !(n.wrong > 0)) {
        const round = Math.floor(b.t / SHOW), at = (x: number) => passed(round * SHOW + x), tap = (gain: number, rate: number) => v.play("fingers", { group: "boss", gain, rate });
        switch ((shows + round) % 3) {
          case 0: for (let i = 0; i < 12; i++) if (at(0.4 + 0.175 * i)) tap(1.4 + 0.3 * (i % 4 === 0 ? 1 : 0), 1.2 - 0.08 * (i % 4)); break; // it thinks, and the fingers drum
          case 1: for (let i = 0; i < 4; i++) if (at(0.4 + 0.36 * i)) { note("strum.64", i, 0.9); } if (at(1.85)) say("gloveOoh", 1, 1.4); break; // one, two, three, four, and me!
          default: for (let i = 0; i < 4; i++) if (at(0.3 + 0.29 * i)) say("gloveHm", 0.8, i % 2 ? 1.55 : 1.25, 0, i % 2 ? 0.2 : -0.2); if (at(1.75)) say("gloveHm", 1.2, 0.8); // two quarrel, and the thumb says: enough
        }
      }
      if ((n.wrong ?? 0) > wrong + 0.5) { if (n.react === 3) say("gloveWool", 1.2, 1.3, 0.3); if (n.react === 5) say("gloveTickle", 0.8, 1.15, 0.15); if (n.react === 4) say("gloveFist", 0.4, 1.4, 0.7); if (n.react === 6 && b.act !== "hit") say("gloveShake", 1, 1, 0.35); }
      wrong = n.wrong ?? 0; act = b.act; t = b.t;
    },
    event(e) {
      switch (e.e) {
        case "stuck": v.play("gloveStuck", { group: "danger" }); v.duck("music", 9, 0.9); for (const [i, k] of [0, 2, 4, 7].entries()) v.play("bell.74", { group: "reward", note: player.step(k) + 12, at: v.now + 0.15 + 0.08 * i, gain: 1.4 }); return true;
        case "slip": v.play("gloveShake", { group: "action", rank: 5, gain: 1.2 }); v.play("gloveHm", { group: "boss", at: v.now + 0.6, rate: 0.9 }); return true;
        case "slap": // The best sound of the game. Nothing else may be there.
          v.play("highFive", { group: "danger", rate: 2 ** ((player.key - 2) / 12) }); v.play("cheer", { group: "reward", rank: 5, at: v.now + 0.35, gain: 0.9 }); v.play("cheer", { group: "reward", at: v.now + 0.8, gain: 0.7, rate: 1.1, pan: 0.4 });
          return true;
        case "starOn":
          if (ended) return true;
          ended = true; v.play("power", { group: "reward", rank: 5, skip: 0.92, gain: 1.2, rate: 2 ** (player.key / 12) }); v.play("choirMaj.60", { group: "reward", rank: 5, note: 60 + player.key, length: 1.3, fadeIn: 0.1, fadeOut: 0.6, gain: 1.4 });
          player.change(win, "now", 0.35); return true;
        default: return false;
      }
    },
  };
};

export const glove: BossSound = {
  bank, music, live,
  intro: { sound: "gloveStep", after: 0 },
  sign: () => null, attack: () => "gloveSwing",
  open: {},
  hit: () => [], // it laughs, and `live` knows when
  wrong: (tool, v) => (v.wrong > 0.5 ? { wheel: "gloveOoh", ornament: "gloveHm", fire: "gloveOoh", land: "gloveHm", star: "gloveOoh", water: "gloveHm" }[tool] : null),
  out: "gloveHm", after: "gloveOoh",
};
