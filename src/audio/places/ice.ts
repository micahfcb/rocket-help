import { GLOBE_R } from "../../contract.ts";
import { ice as place } from "../../places/ice.ts";
import { ice as bank } from "../banks/ice.ts";
import type { MakeLive, PlaceSound } from "../kinds.ts";
import { celebration } from "../music/pieces.ts";
import { LOOK, LOOK_CHORDS, UP, UP_CHORDS, later } from "../music/motif.ts";
import { drops, drum, figure, ground, hold, sing, tune, type Score } from "../music/score.ts";
import { clamp01, far, surface } from "../scale.ts";

/** Polar dawn: glass and plucked strings glitter, sleigh bells keep the time, and the tune looks up in a scale that is dark and bright at once. */
const planet: Score = {
  id: "planet", bpm: (m) => 114 + 14 * Math.max(0, m.heat - 0.35), key: 4, minor: true, opening: [0, 1, 0, 2],
  phrases: [
    { bars: 4, chords: ["Cm", "Eb", "Bb", "F"], tunes: { lead: tune("C5 .5 Eb5 1! D5 .5 G5 2! Bb5 1.5 G5 .5 Eb5 1 F5 1 D5 1.5 F5 .5 Bb5 1 A5 1 G5 .5 A5 .5 F5 1 C5 1 - 1"), sky: tune("- 15 C6 .5 F6 .5") } },
    { bars: 4, chords: ["Ab", "Eb", "Fm", "G"], tunes: { lead: tune("Eb5 1 C5 .5 Ab4 .5 C5 2 Bb5 1 G5 .5 Eb5 .5 G5 2 F5 1 Ab5 .5 C6 .5 Bb5 1 Ab5 1 B5 2 G5 1 - 1"), sky: tune("- 3 Eb6 .5 C6 .5 - 3 Bb5 .5 Eb6 .5 - 3 C6 .5 F6 .5 - 3 D6 .5 F6 .5") } },
    { bars: 4, chords: ["Cm", "F", "Cm", "Bb"], tunes: { sky: tune("- 1 G5 .5 Eb5 .5 C5 2 - 1 A5 .5 C6 .5 F6 2 - 1 G5 .5 F5 .5 Eb5 2 - 1 D6 .5 Bb5 .5 F5 2") } }, // only the light on the ice
  ],
  layers: [
    { inst: "padMin", gain: 0.6, play: hold(true) }, { inst: "padMaj", gain: 0.6, play: hold(false) },
    { inst: "pluck", gain: 0.85, on: (m) => (m.fires ? 1 : 0.5), play: figure("0.21.2010.21.231", 64, 0.7) },
    { inst: "glass", gain: 0.75, play: sing("sky") },
    { inst: "bell", gain: 0.45, play: figure("2.......3.....1.", 79, 1) },
    { inst: "bass", gain: 0.8, on: (m) => (m.fires ? 1 : 0), play: ground("0.....0.5...0...", 0.8) },
    { inst: "whistle", gain: 0.95, lead: true, on: (m) => (m.fires ? 1 : 0), play: sing("lead") },
    // Nothing burns any more, and still it is warm under the ice: glass asks the question.
    { inst: "glass", gain: 0.9, lead: true, on: (m) => (m.fires ? 0 : 1), play: (b) => (b.n === 1 ? [{ beat: 0, midi: 72, len: 1, vel: 0.8 }, { beat: 1, midi: 75, len: 1, vel: 0.85 }, { beat: 2, midi: 79, len: 2, vel: 0.9 }] : []) },
    { inst: "sleigh", gain: 0.8, drum: true, on: (m) => (m.fires ? 1 : 0), play: drum("6...4...", "6...4.3.") },
    { inst: "bow", gain: 0.8, on: (m) => (m.fires ? Math.max(0, m.heat - 0.2) * 1.8 : 0), play: figure("0.0.1.0.0.0.2.1.", 60, 0.3) },
    { inst: "tom", gain: 0.7, drum: true, on: (m) => (m.fires ? 1 : 0), play: drum("5.....4.", "5...3.45") },
    { inst: "taiko", gain: 0.9, drum: true, on: (m) => (m.fires ? Math.max(0, Math.min(1, (m.heat - 0.2) * 3)) : 0), play: drum("9.....7.8.......", "9.....7.8...6.89") },
    { inst: "shaker", gain: 0.6, drum: true, on: (m) => (m.fires ? Math.max(0, m.heat - 0.4) * 2 : 0), play: drum("5353635353536353") },
  ],
};

/** Under the lake: light from above through the ice. Glass rings alone, and a choir that is almost not there. */
const inside: Score = {
  id: "inside", bpm: 60, key: 4, minor: true, opening: [0, 1],
  phrases: [
    { bars: 4, chords: ["Cm", "F", "Cm", "Bb"] },
    { bars: 4, chords: ["Ab", "Eb", "F", "Cm"], tunes: { far: tune("- 2 C5 .5 Eb5 1 D5 .5 G5 3 - 1 A5 1.5 G5 .5 F5 2 Eb5 4") } },
    { bars: 4, chords: ["Cm", "Eb", "Bb", "F"] },
  ],
  layers: [
    { inst: "drone", gain: 0.8, play: (b) => (b.n % 2 ? [] : [{ beat: 0, midi: 60, len: 8, vel: 1 }]) },
    { inst: "choirMin", gain: 0.35, play: hold(true) }, { inst: "choirMaj", gain: 0.35, play: hold(false) },
    { inst: "glass", gain: 0.7, play: drops(0.2, 76, 9) }, { inst: "bell", gain: 0.45, play: drops(0.12, 86, 6) },
    { inst: "glass", gain: 0.95, lead: true, play: sing("far") },
    { inst: "taiko", gain: 0.5, drum: true, on: (m) => (m.fires ? 1 : 0), play: drum("7.4.....") },
    { inst: "bass", gain: 0.45, on: (m) => (m.fires ? 1 : 0), play: ground("0.......", 3) },
  ],
};

const joins = (from: number) => (m: { party: number; rest: boolean }) => (m.rest ? 0 : Math.max(0, Math.min(1, (m.party - from) * 4)));
/** The party on the ice: a music box of glass, skates, and then the horns of the whole village. */
const party: Score = {
  ...celebration, bpm: 106, key: 4,
  phrases: [
    { bars: 4, chords: UP_CHORDS, tunes: { lead: UP, answer: later(UP, 1, 3, 4, -12), low: tune("G4 2 E4 2 A4 2 C5 2 A4 2 G4 2 E4 4") } },
    { bars: 4, chords: LOOK_CHORDS, tunes: { lead: LOOK, low: tune("A4 4 G4 4 F4 4 E4 2 D4 2") } },
    { bars: 4, chords: ["Am", "F", "C", "G"], tunes: { lead: tune("E5 .5 A5 1 G5 .5 E5 2 F5 .5 A5 1 G5 .5 C6 2 E5 .5 G5 1 C6 .5 E6 2 D6 1 B5 1 G5 2"), low: tune("C4 4 A3 4 G4 4 B3 2 D4 2") } },
  ],
  opening: [0, 1, 0, 2],
  layers: [
    { inst: "sleigh", gain: 1, drum: true, on: (m) => (m.rest ? 0.45 : 1), play: drum("7..5..6.", "7..5.46.") },
    { inst: "pluck", gain: 0.75, play: figure("0.21.12.", 64, 0.9) },
    { inst: "bass", gain: 0.75, on: (m) => (m.rest ? 0 : 1), play: ground("0..0..5.", 0.8) },
    { inst: "glass", gain: 1.1, lead: true, play: sing("lead") }, { inst: "bell", gain: 0.5, on: joins(0.4), play: sing("lead") }, { inst: "mallet", gain: 0.6, play: sing("answer") },
    { inst: "padMaj", gain: 0.6, on: (m) => (m.party < 0.5 || m.rest ? 1 : 0), play: hold(false) }, { inst: "padMin", gain: 0.6, on: (m) => (m.party < 0.5 || m.rest ? 1 : 0), play: hold(true) },
    { inst: "choirMaj", gain: 0.9, on: joins(0.25), play: hold(false) }, { inst: "choirMin", gain: 0.9, on: joins(0.25), play: hold(true) },
    { inst: "horn", gain: 0.75, on: joins(0.5), play: sing("low") },
    { inst: "taiko", gain: 0.6, drum: true, on: joins(0.3), play: drum("8.....5.", "8...5.5.") }, { inst: "snare", gain: 0.4, drum: true, on: joins(0.4), play: drum("....6.......6.44") },
  ],
};

const near = (d: number, half: number) => 1 / (1 + (d / half) ** 2);

/** Geysers, ice that melts and cracks, the lake that talks, and the waterfall. */
const live: MakeLive = (v, player) => {
  const was: number[] = [];
  let open = -1, falls = -1, ticks = 0, melted = 0, nextTalk = 3, nextBubble = 0;
  /** A crack each time another part of the ice is gone. Freezing sounds the same, but lower. */
  const crack = (now: number, before: number, gain: number) => {
    if (before < 0 || Math.floor(now * 5) === Math.floor(before * 5) || now === 1 || now === 0) return;
    v.play("iceTick", { group: "action", gain, rate: now > before ? 0.85 + 0.45 * now : 0.6 });
  };
  return {
    step(s, dt, time) {
      const r = s.rocket.pos;
      // A geyser boils for a second before it jumps. Both follow its height, so ear and eye agree.
      let boil = 0, jet = 0;
      for (const [i, h] of (s.phase === "planet" || s.phase === "presents" ? s.geysers ?? [] : []).entries()) {
        const g = place.geysers![i], w = near(far(g.dir.map((x) => x * GLOBE_R) as [number, number, number], r), 7);
        boil = Math.max(boil, w * clamp01(h / 0.2) * (h < 0.25 ? 1 : 0.4)); jet = Math.max(jet, w * clamp01((h - 0.25) / 0.6));
        if (h > 0.25 && (was[i] ?? 1) <= 0.25 && w > 0.06) v.play("geyserJump", { group: "action", gain: Math.min(1, w * 1.3) });
        was[i] = h;
      }
      v.bed("geyserBoil", "action", boil * 1.3, 0.8 + 0.5 * boil, 6000);
      v.bed("onWater", "action", jet * 1.2, 1.15, 9000, "geyserJet");

      // Flame on ice, wherever it is: the thin place, the waterfall, a chunk on the climb.
      const j = s.jet, flame = j.on && j.kind === "fire", chunk = s.phase === "climb" ? s.things.find((t) => t.kind === "icechunk" && far(t.pos, j.to) < 1) : undefined;
      const now = s.opening?.open ?? -1, down = s.falls ?? -1, pools = s.puddles?.reduce((n, p) => n + p.size, 0) ?? 0;
      const works = flame && ((open >= 0 && now > open) || (falls >= 0 && down > falls) || chunk || pools > melted);
      melted = pools; ticks = works ? ticks + dt : 0;
      const k = Math.max(chunk?.alert ?? 0, s.phase === "inside" ? Math.max(0, down) : clamp01(now));
      v.bed("iceMelt", "action", works ? Math.min(1, 0.6 + ticks) : 0, 0.85 + 0.4 * k, 4000 + 9000 * k);
      if (s.phase === "planet") crack(now, open, near(far(s.opening!.pos, r), 14)); else if (s.phase === "inside") crack(down, falls, 1);
      if (chunk && works && time > nextTalk) { v.play("iceTick", { group: "action", gain: 0.8, rate: 0.9 + 0.5 * chunk.alert }); nextTalk = time + 0.35; }
      open = s.phase === "planet" ? now : -1; falls = s.phase === "inside" ? down : -1;

      if (s.phase !== "planet") return;
      // A frozen lake is never quiet: far away it cracks and sings. Bubbles gather where the ice is thin.
      if (time > nextTalk) { v.play("iceTick", { group: "world", gain: 0.18 + 0.25 * Math.random(), rate: 0.38 + 0.2 * Math.random(), pan: Math.random() * 1.2 - 0.6 }); nextTalk = time + 5 + 7 * Math.random(); }
      const b = (s.opening?.bubbles ?? 0) * near(far(s.opening!.pos, r), 8);
      if (now < 1 && b > 0.12 && time > nextBubble) { v.play("drip", { group: "world", gain: Math.min(1, b * 1.6), rate: 0.5 + 0.35 * Math.random() }); nextBubble = time + 0.12 + 0.5 * Math.random(); }
    },
    event(e, s) {
      if (e.e === "thaw") { v.play("iceBreak", { group: "action", rank: 5 }); for (const [i, n] of [0, 2, 4, 7].entries()) v.play("glass.81", { group: "reward", note: player.step(n), at: v.now + 0.5 + i * 0.1 }); return true; }
      if (e.e === "flood") { v.play("flood", { group: "action", rank: 5 }); for (const [i, n] of [7, 5, 4, 2, 4, 7].entries()) v.play("glass.81", { group: "reward", note: player.step(n), at: v.now + 0.7 + i * 0.11, gain: 0.9 }); return true; }
      if (e.e !== "cut") return false;
      // A chunk of ice opens under flame, a stalk under a star.
      const flame = s.jet.on && s.jet.kind === "fire" && far(s.jet.to, e.pos) < 1.5;
      if (flame) v.play("iceBreak", { group: "action", rate: 1.35, gain: 0.8 }); else v.play("snip", { group: "action" });
      for (const [i, n] of [2, 4, 7].entries()) v.play("glass.81", { group: "reward", note: player.step(n), at: v.now + 0.2 + i * 0.08, gain: 0.8 });
      return true;
    },
  };
};

export const ice: PlaceSound = {
  place, planet, inside, party, live, bank,
  air: { planet: { sound: "iceAir", gain: 0.6, rate: 1, cut: 5000 }, inside: { sound: "iceAir", gain: 0.45, rate: 0.6, cut: 2200 } },
  drips: 1.9,
};
