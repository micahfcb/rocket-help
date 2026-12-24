import { CAVE_FLOOR } from "../../sim/cave.ts";
import { lidOf } from "../../sim/lids.ts";
import { honey as place } from "../../places/honey.ts";
import { honey as bank } from "../banks/honey.ts";
import type { MakeLive, PlaceSound } from "../kinds.ts";
import { LOOK, LOOK_CHORDS, UP, UP_CHORDS, later } from "../music/motif.ts";
import { celebration } from "../music/pieces.ts";
import { drops, drum, figure, ground, hold, sing, swing, tune, type Score } from "../music/score.ts";
import { clamp01, far, mix } from "../scale.ts";

/** Late sun on a village of straw: a lullaby for bees. Three of them hum it, drops of amber fall between their notes, and the bass sways like a hammock. Slower than any other planet. */
const planet: Score = {
  id: "planet", bpm: (m) => 84 + 16 * Math.max(0, m.heat - 0.35), key: 0, minor: false, opening: [0, 1, 0, 2],
  phrases: [
    // The third chord looks back over its shoulder: gold that turns into violet.
    { bars: 4, chords: ["C", "Am", "Fm", "G"], tunes: { lead: swing(tune("E4 1.5! G4 .5 C5 2 - .5 B4 .5 A4 1 E4 2 F4 1.5! Ab4 .5 C5 1.5 Ab4 .5 G4 2.5 - 1.5")), low: tune("C4 4 C4 4 C4 4 B3 4") } },
    { bars: 4, chords: ["F", "C", "Dm", "G"], tunes: { lead: swing(tune("A4 1.5! C5 .5 D5 1 C5 1 G4 1.5 E4 .5 G4 2 F4 1.5! A4 .5 C5 1 A4 1 B4 1 A4 .5 G4 1.5 - 1")), low: tune("A3 4 G3 4 A3 4 G3 4") } },
    { bars: 4, chords: ["C", "Fm", "C", "Fm"], tunes: { low: tune("- 2 E4 2 - 2 C4 2 - 2 G4 2 - 2 Ab4 2") } }, // only the bees in the hives
  ],
  layers: [
    { inst: "amber", gain: 0.9, play: figure("0..2..1...3...1.", 67, 1) },
    { inst: "amber", gain: 0.5, play: drops(0.1, 79, 6) },
    { inst: "bass", gain: 0.8, play: ground("0.....5.0.......", 1.2) },
    { inst: "hum", gain: 1, lead: true, on: (m) => (m.fires ? 1 : 0), play: sing("lead") },
    { inst: "hum", gain: 0.6, play: sing("low") },
    { inst: "shaker", gain: 0.7, drum: true, on: (m) => (m.fires ? 1 : 0), play: drum("4..3..5...3.4...") },
    { inst: "mallet", gain: 0.5, on: (m) => (m.fires ? 1 : 0), play: figure("......1.......2.", 60, 0.4) },
    { inst: "bow", gain: 0.8, on: (m) => (m.fires ? Math.max(0, m.heat - 0.2) * 1.8 : 0), play: figure("X..0..X..0..X.0.", 57, 0.3) },
    { inst: "taiko", gain: 0.9, drum: true, on: (m) => (m.fires ? Math.max(0, Math.min(1, (m.heat - 0.2) * 3)) : 0), play: drum("8.....6...5.....", "8.....6...5.6.7.") },
  ],
};

/** The dark dome: the bees hold their breath, and honey falls from very high. */
const inside: Score = {
  id: "inside", bpm: 66, key: 0, minor: true, opening: [0, 1],
  phrases: [
    { bars: 4, chords: ["Cm", "Fm", "Cm", "G"], tunes: { low: tune("G4 3 - 1 Ab4 3 - 1 G4 3 - 1 F4 2 D4 1 - 1") } },
    { bars: 4, chords: ["Ab", "Fm", "Cm", "G"], tunes: { low: tune("C5 3 - 1 Ab4 2 F4 1 - 1 Eb4 3 - 1 D4 3 - 1") } },
    { bars: 4, chords: ["Cm", "Cm", "Fm", "G"] },
  ],
  layers: [
    { inst: "drone", gain: 0.7, play: (b) => (b.n % 2 ? [] : [{ beat: 0, midi: 60, len: 8, vel: 1 }]) },
    { inst: "amber", gain: 0.9, lead: true, play: drops(0.28, 76, 8) }, { inst: "hum", gain: 0.75, play: sing("low", -12) },
    { inst: "bow", gain: 0.55, on: (m) => (m.fires ? 1 : 0), play: figure("X.......0.......", 50, 0.6) }, { inst: "bass", gain: 0.45, on: (m) => (m.fires ? 1 : 0), play: ground("0.......", 2) },
  ],
};

const joins = (from: number) => (m: { party: number; rest: boolean }) => (m.rest ? 0 : Math.max(0, Math.min(1, (m.party - from) * 4)));
/** The village is awake, just for tonight. */
const party: Score = {
  ...celebration, bpm: 104, key: 0, opening: [0, 1, 0, 2],
  phrases: [
    { bars: 4, chords: UP_CHORDS, tunes: { lead: swing(UP), answer: swing(later(UP, 1, 3, 4, -12)), low: tune("E4 2 G4 2 E4 2 A4 2 F4 2 E4 2 G4 4") } },
    { bars: 4, chords: LOOK_CHORDS, tunes: { lead: swing(LOOK), low: tune("C5 4 B4 4 A4 4 G4 2 F4 2") } },
    { bars: 4, chords: ["C", "Am", "Fm", "G"], tunes: { lead: swing(tune("E5 1.5 G5 .5 C6 2 - .5 B5 .5 A5 1 E5 2 F5 1.5 Ab5 .5 C6 1.5 Ab5 .5 G5 2.5 - 1.5")), low: tune("C5 4 C5 4 C5 4 B4 4") } },
  ],
  layers: [
    { inst: "amber", gain: 0.9, play: figure("012.12.012.12.1.", 67, 0.7) }, { inst: "bass", gain: 0.9, on: (m) => (m.rest ? 0 : 1), play: ground("0...5...0...5.0.", 0.7) },
    { inst: "hum", gain: 0.9, lead: true, play: sing("lead", -12) }, { inst: "whistle", gain: 0.95, lead: true, on: (m) => (m.rest ? 0 : 1), play: sing("lead") }, { inst: "mallet", gain: 0.6, play: sing("answer") },
    { inst: "sleigh", gain: 0.6, drum: true, on: joins(0.3), play: drum("5..4..5...4.5...") }, { inst: "shaker", gain: 0.8, drum: true, play: drum("4.324.324.324.32") },
    { inst: "choirMaj", gain: 0.9, on: joins(0.25), play: hold(false) }, { inst: "choirMin", gain: 0.9, on: joins(0.25), play: hold(true) },
    { inst: "horn", gain: 0.75, on: joins(0.5), play: sing("low") }, { inst: "taiko", gain: 0.65, drum: true, on: joins(0.3), play: drum("8.....6...5.....", "8.....6...5.6.7.") },
  ],
};

/** Seconds that the note of a falling drop slides, its speed, and how long it hangs before (HANGS and FALLS in sim/phases/inside.ts). */
export const DROP = { sign: 1.2, hangs: 1.6, falls: 4.5 };
/** Seconds between two drips of a quiet lid, and of the hot one. */
const COLD = 1.7, HOT = 0.42;

/** Bees that pass, hives that creak, eight lids of wax, and honey that rains from the ceiling. */
const live: MakeLive = (v, player) => {
  const soft: number[] = [], falling = new Set<number>(), steamed = new Set<number>();
  let nextBee = 1.5, nextCreak = 4, nextDrip = 0, woke = false, lump = 0;
  const notes = (steps: number[], from: number, gap: number, gain = 1) => steps.forEach((n, i) => v.play("amber.79", { group: "reward", note: player.step(n) + 12, at: v.now + from + i * gap, gain }));
  /** One bee flies past. It never stays long. */
  const bee = (gain: number, seconds: number, at = v.now) => { const side = Math.random() < 0.5 ? -1 : 1; v.play("beePlane", { group: "world", at, gain, length: seconds, fadeIn: seconds * 0.45, fadeOut: seconds * 0.5, rate: 0.78 + 0.3 * Math.random(), pan: 0.5 * side, cut: 2600 }); };
  const drip = (time: number, hot: number, gain: number, pan = 0) => {
    if (time < nextDrip) return;
    v.play("plop", { group: "world", gain, pan, rate: mix(0.8, 1.15, hot) * (0.94 + 0.12 * Math.random()) }); nextDrip = time + mix(COLD, HOT, hot) * (0.85 + 0.3 * Math.random());
  };
  return {
    step(s, _, time) {
      const r = s.rocket.pos, flame = s.jet.on && s.jet.kind === "fire";
      if (s.phase === "planet" || s.phase === "presents") {
        if (time > nextBee) { bee(0.35 + 0.3 * Math.random(), 1.6 + 1.2 * Math.random()); nextBee = time + 5 + 6 * Math.random(); }
        if (time > nextCreak) { v.play("hiveCreak", { group: "world", gain: 0.4 + 0.5 * Math.random(), rate: 0.8 + 0.35 * Math.random(), pan: Math.random() - 0.5 }); nextCreak = time + 8 + 9 * Math.random(); }
      }

      // The lids. The hot one boils behind its wax, and only who is near hears it. A quiet one drips now and then, so the ear can compare.
      let boil = 0, melt = 0, k = 0;
      const q = s.phase === "planet" ? s.lids : undefined;
      if (q) {
        const calm = !s.fires.some((f) => f.size > 0), hot = q.all[q.hot], near = 1 / (1 + (far(lidOf(place, q.hot).pos, r) / 5.2) ** 6), here = hot.open === 0 && calm ? near * mix(0.75, 1, q.tell) : 0;
        boil = here > 0.06 ? here : 0;
        if (q.at !== null || here > 0.3) drip(time, q.at === null || q.at === q.hot ? 1 : 0, q.at === q.hot ? 1.1 : q.at === null ? here : 0.7);
        for (const [i, l] of q.all.entries()) {
          const by = l.soft - (soft[i] ?? 0);
          if (by > 0 && l.soft < 1) { if (by < 0.2) { melt = 1; k = l.soft; } else v.play("lidPlopp", { group: "action", gain: 0.6, rate: 1.35 }); } // flame, or a thing that hit it
          soft[i] = l.soft;
        }
      }
      // The lumps of wax on the climb speak the same language: the hot one drips fast, steams under water, and gets soft under flame.
      if (s.phase === "climb") {
        let most = 0;
        for (const t of s.things) if (t.kind === "waxlump") {
          const dy = t.pos[1] - r[1], w = dy > -2 && dy < 16 ? 1 / (1 + (far(t.pos, r) / 11) ** 2) : 0;
          if (t.skin === 1 && w > 0.2) { boil = Math.max(boil, w); drip(time, 1, 1.4 * w, (t.pos[0] - r[0]) / 16); }
          if ((t.steam ?? 0) > 0.25 && !steamed.has(t.id)) { steamed.add(t.id); v.play("lidSteam", { group: "action", rank: 5 }); notes([4, 7], 0.35, 0.1); }
          most = Math.max(most, t.alert);
        }
        if (flame && most > lump && most < 1) { melt = 1; k = most; }
        lump = most;
      }
      v.bed("honeyBoil", "world", boil * 1.3, 1.05, 7000);
      v.bed("honeyBoil", "action", melt * (0.7 + 0.5 * k), 0.75 + 0.7 * k, 3000 + 6000 * k, "waxMelt");

      // Honey rain. The note of a drop slides down until the drop is as low as the rocket. Close by it is a warning, further away only the room.
      if (s.phase === "inside") for (const t of s.things) if (t.kind === "honeydrop" && !falling.has(t.id)) {
        const left = (1 - t.alert) * DROP.hangs + (t.pos[1] - Math.max(r[1], CAVE_FLOOR)) / DROP.falls;
        if (left > DROP.sign) continue;
        falling.add(t.id);
        const flat = Math.hypot(t.pos[0] - r[0], t.pos[2] - r[2]), close = 1 / (1 + (flat / 4) ** 4);
        v.play("dropSign", { group: flat < 3 ? "danger" : "world", gain: mix(0.45, 1, close), pan: Math.max(-0.5, Math.min(0.5, (t.pos[0] - r[0]) / 12)) });
        if (flat < 3) v.duck("music", 7, 1.1);
      }

      // The light comes back into the dome, and the bees wake up one after the other.
      if (s.phase === "exit" && !woke) { woke = true; notes([0, 2, 4, 7, 9], 0.2, 0.14, 1.1); for (let i = 0; i < 3; i++) bee(0.7, 1.1, v.now + 0.2 + i * 0.4); }
    },
    event(e, s) {
      switch (e.e) {
        case "lid":
          v.play("lidPlopp", { group: "reward", rank: 5, gain: e.who < 0 ? 1.15 : 0.9 }); v.duck("music", 8, 1.4);
          if (e.who >= 0) { // nobody is cross: somebody has slept here
            if (s.phase !== "climb") v.play("beeYawn", { group: "reward", rank: 5, at: v.now + 0.38, rate: [1, 0.86, 1.18][e.who % 3] });
            notes([0, 2, 4], s.phase === "climb" ? 0.3 : 1.35, 0.09); return true;
          }
          // The right one: steam, and light that climbs.
          v.play("lidSteam", { group: "action", rank: 5, at: v.now + 0.22 }); v.duck("world", 6, 1); notes(s.phase === "climb" ? [0, 2, 4, 7] : [0, 2, 4, 7, 9, 11], 0.4, 0.1, 1.4);
          return true;
        case "steam":
          if (e.hot) { v.play("lidSteam", { group: "action", rank: 5, gain: 1.1 }); v.duck("music", 8, 1); notes([4, 7, 11], 0.3, 0.1, 1.4); }
          else { v.play("plop", { group: "action", gain: 1.2, rate: 0.8 }); notes([2, 0], 0.1, 0.16, 0.8); } // only clean wax: a small friendly "no"
          return true;
        case "sticky": v.play("sticky", { group: "action", rank: 5 }); v.duck("music", 6, 0.6); return true;
        case "bump": // a drop on the floor
          if (s.phase !== "inside") return false;
          v.play("plop", { group: "world", rate: 0.62, gain: 1.6 / (1 + (far(e.pos, s.rocket.pos) / 9) ** 2) }); return true;
        default: return false;
      }
    },
  };
};

export const honey: PlaceSound = {
  place, live, planet, inside, party, bank,
  air: { planet: { sound: "honeyAir", gain: 1, rate: 1, cut: 4500 }, inside: { sound: "honeyAir", gain: 0.6, rate: 0.7, cut: 800 } },
};
