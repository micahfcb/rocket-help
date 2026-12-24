import { autumn as place } from "../../places/autumn.ts";
import { pilePos } from "../../sim/wind.ts";
import { autumn as bank } from "../banks/autumn.ts";
import type { MakeLive, PlaceSound } from "../kinds.ts";
import { LOOK, LOOK_CHORDS, UP, UP_CHORDS, later } from "../music/motif.ts";
import { celebration } from "../music/pieces.ts";
import { drops, drum, figure, ground, hold, sing, tune, type Score } from "../music/score.ts";
import { clamp01, far, mix } from "../scale.ts";

/** Last sun in the wood: a clarinet walks home and hums, gut strings go beside it, and a broom sweeps the leaves. Wistful, and warm. */
const planet: Score = {
  id: "planet", bpm: (m) => 94 + 14 * Math.max(0, m.heat - 0.35), key: -3, minor: false, opening: [0, 1, 0, 2],
  phrases: [
    { bars: 4, chords: ["Am", "F", "C", "G"], tunes: { lead: tune("E4 .5 A4 1! B4 .5 C5 1.5 B4 .5 A4 1 F4 1.5 G4 .5 A4 1 G4 1! E4 .5 G4 .5 C5 1 E5 1 D5 2.5 - 1.5") } },
    { bars: 4, chords: ["Dm", "Am", "F", "E"], tunes: { lead: tune("F4 .5 A4 .5 D5 1.5! C5 .5 A4 1 C5 1 B4 .5 A4 .5 E4 2 A4 .5 C5 .5 F5 1.5! E5 .5 C5 1 B4 1.5 Ab4 .5 E4 1 - 1") } },
    { bars: 4, chords: ["Am", "Em", "F", "G"], tunes: { far: tune("- 1 E5 1 C5 2 - 4 - 1 C5 1 A4 2 - 4") } }, // only the leaves
  ],
  layers: [
    { inst: "nylon", gain: 1, play: figure("0..2..1.0.2..1..", 57, 0.8) }, { inst: "nylon", gain: 0.6, play: figure("....3.......3...", 64, 0.6) },
    { inst: "broom", gain: 1, drum: true, play: drum("3...8..43...8...", "3...8..43...8.5.") },
    { inst: "clarinet", gain: 1, lead: true, on: (m) => (m.fires ? 1 : 0), play: sing("lead") }, { inst: "clarinet", gain: 0.6, play: sing("far") },
    { inst: "bass", gain: 0.85, play: ground("0.....0.5...0...", 0.8) },
    { inst: "bow", gain: 0.8, on: (m) => (m.fires ? Math.max(0, m.heat - 0.2) * 1.8 : 0), play: figure("0.0.1.0.0.0.1.2.", 57, 0.25) },
    { inst: "tom", gain: 0.85, drum: true, on: (m) => (m.fires ? Math.max(0, Math.min(1, (m.heat - 0.2) * 3)) : 0), play: drum("8.....6.4...6...", "8.....6.4.6.6.7.") },
  ],
};

/** High on the mill, over the mist. The strings keep still, so that the sails can be counted. */
const inside: Score = {
  id: "inside", bpm: 75, key: -3, minor: true, opening: [0, 1],
  phrases: [
    { bars: 4, chords: ["Cm", "Ab", "Fm", "G"] },
    { bars: 4, chords: ["Cm", "Eb", "Fm", "G"], tunes: { far: tune("- 2 G4 1 C5 1 Bb4 3 - 1 - 1 Ab4 1 C5 1 F5 1 D5 3 - 1") } },
    { bars: 4, chords: ["Ab", "Eb", "Fm", "Cm"] },
  ],
  layers: [
    { inst: "drone", gain: 0.7, play: (b) => (b.n % 2 ? [] : [{ beat: 0, midi: 60, len: 8, vel: 1 }]) },
    { inst: "nylon", gain: 0.8, lead: true, play: drops(0.2, 67, 9) }, { inst: "clarinet", gain: 0.6, play: sing("far", -12) },
    { inst: "bow", gain: 0.6, on: (m) => (m.fires ? 1 : 0), play: figure("X.......0.......", 50, 0.6) }, { inst: "bass", gain: 0.5, on: (m) => (m.fires ? 1 : 0), play: ground("0.......", 2) },
  ],
};

const joins = (from: number) => (m: { party: number; rest: boolean }) => (m.rest ? 0 : Math.max(0, Math.min(1, (m.party - from) * 4)));
/** The harvest dance: everybody who has a rake dances with it. */
const party: Score = {
  ...celebration, bpm: 118, key: -3, opening: [0, 1, 0, 2],
  phrases: [
    { bars: 4, chords: UP_CHORDS, tunes: { lead: UP, answer: later(UP, 1, 3, 4, -12), low: tune("G4 2 E4 2 A4 2 C5 2 A4 2 G4 2 E4 4") } },
    { bars: 4, chords: LOOK_CHORDS, tunes: { lead: LOOK, low: tune("A4 4 G4 4 F4 4 E4 2 D4 2") } },
    { bars: 4, chords: ["Am", "F", "C", "G"], tunes: { lead: tune("E5 .5 A5 1! B5 .5 C6 1.5 B5 .5 A5 1 F5 1.5 G5 .5 A5 1 G5 1! E5 .5 G5 .5 C6 1 E5 1 D5 2.5 - 1.5"), low: tune("C5 4 A4 4 G4 4 B4 4") } },
  ],
  layers: [
    { inst: "nylon", gain: 0.95, play: figure("0.212.210.212.21", 60, 0.5) }, { inst: "bass", gain: 0.9, on: (m) => (m.rest ? 0 : 1), play: ground("0...5...0...5.0.", 0.5) },
    { inst: "broom", gain: 1, drum: true, play: drum("4.2.8.424.2.8.42") }, { inst: "clarinet", gain: 0.9, lead: true, play: sing("lead", -12) }, { inst: "whistle", gain: 0.9, lead: true, on: (m) => (m.rest ? 0 : 1), play: sing("lead") }, { inst: "mallet", gain: 0.6, play: sing("answer") },
    { inst: "choirMaj", gain: 0.9, on: joins(0.25), play: hold(false) }, { inst: "choirMin", gain: 0.9, on: joins(0.25), play: hold(true) },
    { inst: "horn", gain: 0.75, on: joins(0.5), play: sing("low") }, { inst: "taiko", gain: 0.65, drum: true, on: joins(0.3), play: drum("8...4...6...4...", "8...4...6...5.67") },
  ],
};

/** Each wind has its own note. In semitones from the middle one. */
const NOTES = [0, 5, -4];
/** A pile that is farther away than this only waits (SEES in sim/wind.ts). Its sound stays far away too. */
export const SEES = 17;
/** 1 beside the rocket, a half at 13 m, and almost nothing on the other side of the planet. */
export const heard = (d: number) => 1 / (1 + (d / 13) ** 4);
/** The middle of `sailPass`, in seconds. */
export const PASS = 0.35;
const QUARTER = Math.PI / 2;

/** The wind that turns, the piles that smoke, and four sails. */
const live: MakeLive = (v, player) => {
  const smoke: number[] = [], sniffs = new Map<number, number>();
  let bend: number | null = null, turning = 0, cap = -1, signed = -9, phase = -1, nextSail = 0, nextCreak = 2, nextOwl = 9, called = -9, first = true;
  const notes = (inst: string, steps: number[], from: number, gap: number, gain = 1) => steps.forEach((n, i) => v.play(inst, { group: "reward", note: player.step(n), at: v.now + from + i * gap, gain }));
  const side = () => Math.random() - 0.5;
  const away = (s: Parameters<ReturnType<MakeLive>["step"]>[0], i: number) => far(pilePos(place, i), s.rocket.pos);
  return {
    step(s, dt, time) {
      // Whoever taps through the great gust is in the fight at once.
      if (first && s.phase === "bossIntro" && s.setup.losses) for (const n of ["gust", "choirMaj.60"]) v.quiet(n, 0.5);
      first = false;

      const out = s.phase === "planet", w = out ? s.wind : undefined;
      // The wind sings one long note. When it turns, the note slides to another place, and the leaves rush.
      if (w) { const to = NOTES[w.to % 3]; bend = bend === null ? to : bend + (to - bend) * (1 - Math.exp(-3.2 * dt)); }
      turning = Math.max(0, turning - dt / 1.6);
      v.bed("windTone", "world", w ? 0.7 + 1.2 * turning : 0, 2 ** ((bend ?? 0) / 12), 5000);

      // The cap swings also when somebody asks at the mill. Then no sign comes with it.
      if (w) { if (cap === 0 && w.cap > 0 && w.ask > 0 && time - signed > 1) v.play("capCreak", { group: "action", rank: 5, gain: 0.7, rate: 1.06 }); cap = w.cap; }

      // A pile that smokes: it fizzes, higher and higher, as in a pipe. Only the nearest one is heard.
      let most = 0, hot = 0;
      for (const [i, p] of (out ? s.piles ?? [] : []).entries()) {
        const now = p.burnt || p.wet === 1 ? 0 : p.smoke, was = smoke[i] ?? 0, near = now > 0 ? heard(away(s, i)) : 0;
        if (now > was && was < 0.6 && now >= 0.6 && near > 0.2) { v.play("pileSmoke", { group: "danger", rate: 1.2, gain: 0.8 * near }); v.duck("music", 7, 0.9); } // the last call
        if (near * now > most) { most = near * now; hot = now; } smoke[i] = now;
      }
      v.bed("smolder", "world", most > 0.01 ? Math.min(1, 0.35 * Math.sqrt(most) + 0.9 * most) : 0, 0.8 + 0.6 * hot, 3000 + 9000 * hot);

      if (out || s.phase === "presents") {
        if (time > nextCreak) { v.play("woodCreak", { group: "world", gain: 0.4 + 0.4 * Math.random(), rate: 0.7 + 0.4 * Math.random(), pan: side() }); nextCreak = time + 5 + 6 * Math.random(); }
        if (time > nextOwl) { v.play("owl", { group: "world", gain: 0.6 + 0.3 * Math.random(), rate: 0.94 + 0.12 * Math.random(), pan: side() }); nextOwl = time + 17 + 12 * Math.random(); }
      }

      // Four sails. One hears each of them go by, and between two of them it is quiet: now!
      const m = s.mill;
      if (m && (s.phase === "inside" || s.phase === "exit")) {
        const turns = (m.turn / QUARTER) % 1, by = phase < 0 ? 0 : (turns - phase + 1) % 1, speed = by / Math.max(dt, 1e-3); phase = turns;
        const left = (1 - turns) / Math.max(speed, 0.01), rate = mix(1, 1.7, (speed - 0.42) / 1.2);
        if (left <= PASS / rate && time > nextSail) { v.play("sailPass", { group: "world", gain: s.phase === "exit" ? 1 : 1.5, rate }); nextSail = time + Math.max(0.2, 0.55 / Math.max(speed, 0.01)); }
        if (s.phase === "inside" && time > nextCreak) { v.play("woodCreak", { group: "world", gain: 0.7, rate: 0.6 + 0.5 * m.speed + 0.2 * Math.random() }); nextCreak = time + 2.5 + 2.5 * Math.random(); }
      } else phase = -1;

      if (s.phase === "climb") {
        // In a stream of leaves everything rustles, and it carries.
        let ride = 0; for (const x of s.streams ?? []) ride = Math.max(ride, x.in);
        v.bed("woodAir", "action", ride * 5, 1.45, 9000, "leafRush"); v.bed("windTone", "action", ride * 2, 1.35 + 0.1 * Math.sin(time * 2.2), 7000, "rideTone");
        // A puffball breathes in three times. It is the boss in small, with the same sounds.
        for (const t of s.things) if (t.kind === "puffball") {
          const was = sniffs.get(t.id) ?? 0, d = far(t.pos, s.rocket.pos), pan = (t.pos[0] - s.rocket.pos[0]) / 14;
          for (const [i, at] of [0.08, 0.36, 0.64].entries()) if (was < at && t.alert >= at) v.play("bootBreath", { group: "world", gain: 0.7 / (1 + (d / 14) ** 2), rate: 1.7 + 0.15 * i, pan });
          sniffs.set(t.id, Math.max(was, t.alert));
        }
      } else { v.bed("woodAir", "action", 0, 1.45, 9000, "leafRush"); v.bed("windTone", "action", 0, 1.35, 7000, "rideTone"); }
    },
    event(e, s) {
      switch (e.e) {
        case "windSign": // the most important creak of the planet: heard everywhere, and everything makes room for it
          signed = Infinity; v.play("capCreak", { group: "danger", gain: 1.2 }); v.duck("music", 9, 1.6); v.duck("world", 9, 1.5); v.duck("action", 9, 1.3); v.duck("reward", 6, 1.2); return true;
        case "windTurn": signed = -9; turning = 1; for (const [i, pan] of [-0.5, 0.5].entries()) v.play("windTurn", { group: "world", rank: 4, gain: 1, pan, at: v.now + 0.18 * i, rate: 1 + 0.07 * i }); return true;
        case "pileSmoke": {
          // The wind lights leaves at several fires in one moment. One call is enough, and the nearest one makes it.
          if (v.now - called < 0.2) return true; called = v.now;
          let d = far(e.pos, s.rocket.pos); for (const [i, p] of (s.piles ?? []).entries()) if (!p.burnt && p.smoke > 0 && p.smoke < 0.02) d = Math.min(d, away(s, i));
          const g = heard(d), close = d < SEES;
          v.play("pileSmoke", { group: close ? "danger" : "world", gain: close ? 1 + 0.45 * g : 0.7 * g });
          if (close) { v.duck("music", 8, 1.1); v.duck("world", 8, 1); v.duck("action", 8, 0.9); v.duck("reward", 5, 0.8); }
          return true;
        }
        case "pileBurn": { const g = heard(far(e.pos, s.rocket.pos)); v.play("whoomp", { group: "action", gain: 0.15 + 0.75 * g, rate: 1.1 }); v.play("flare", { group: "action", gain: 0.1 + 0.8 * g }); return true; }
        // Safe for good. Always the same three notes, and nothing else on this planet has them.
        case "pileWet": v.play("pileWet", { group: "action", rank: 5 }); v.duck("music", 7, 1); notes("nylon.69", [2, 4, 7], 0.1, 0.1, 1.7); v.play("clarinet.70", { group: "reward", note: player.step(7), at: v.now + 0.3, gain: 1.2, length: 0.6, fadeOut: 0.3 }); return true;
        case "ask": notes("nylon.69", [4, 5, 7, 9], 0.45, 0.11, 1.5); v.duck("music", 5, 1.2); return true; // here is the answer
        case "stream": notes("nylon.69", [0, 2, 4, 5, 7], 0, 0.1, 1.4); v.play("windTurn", { group: "action", gain: 0.8, rate: 1.35 }); return true;
        case "puff": { const g = 1 / (1 + (far(e.pos, s.rocket.pos) / 14) ** 2); v.play("bootSneeze", { group: "world", gain: 0.55 * g, rate: 1.9, pan: (e.pos[0] - s.rocket.pos[0]) / 14 }); return true; }
        case "gust":
          // The best moment: it lifts, and the whole wood of gold flies with it.
          v.quiet("lastOut", 0.6); v.duck("world", 6, 1.5);
          v.play("gust", { group: "reward", rank: 6, gain: 1.4 }); v.play("choirMaj.60", { group: "reward", rank: 5, note: 60 + player.key, at: v.now + 0.25, length: 2.4, fadeIn: 0.5, fadeOut: 1, gain: 1.7 });
          notes("nylon.69", [0, 2, 4, 5, 7, 9, 11], 0.2, 0.11, 1.7);
          // The clarinet plays "up, up, up", and this time it flies.
          for (const [n, at, len] of [[0, 0.95, 0.3], [4, 1.15, 0.45], [7, 1.5, 0.45], [9, 1.85, 1.15]] as const) v.play("clarinet.70", { group: "reward", rank: 5, note: player.step(n), at: v.now + at, length: len, fadeOut: 0.15, gain: 1.9 });
          return true;
        default: return false;
      }
    },
  };
};

export const autumn: PlaceSound = {
  place, live, planet, inside, party, bank,
  air: { planet: { sound: "woodAir", gain: 1.1, rate: 1, cut: 6000 }, inside: { sound: "woodAir", gain: 0.6, rate: 0.7, cut: 1500 } },
};
