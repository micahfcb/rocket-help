import { sea as place } from "../../places/sea.ts";
import { sea as bank } from "../banks/sea.ts";
import type { MakeLive, PlaceSound } from "../kinds.ts";
import { LOOK, LOOK_CHORDS, UP, UP_CHORDS, later } from "../music/motif.ts";
import { celebration } from "../music/pieces.ts";
import { drops, drum, figure, ground, hold, sing, swing, tune, type Score } from "../music/score.ts";
import { far } from "../scale.ts";

/** A moon night on calm water: a singing saw draws one long line, and a harp rocks under it like a boat. Its first three notes belong to somebody else. */
const planet: Score = {
  id: "planet", bpm: (m) => 72 + 16 * Math.max(0, m.heat - 0.35), key: 3, minor: false, opening: [0, 1, 0, 2],
  phrases: [
    { bars: 4, chords: ["C", "Em", "F", "G"], tunes: { lead: tune("G4 1 C5 1 E5 2 D5 1 B4 1 G4 2 A4 1 C5 1 F5 2 E5 1 D5 2 - 1") } },
    { bars: 4, chords: ["Am", "F", "C", "G"], tunes: { lead: tune("C5 1 E5 1 A5 2 G5 1 F5 1 C5 2 E5 1.5 D5 .5 C5 1 G4 1 D5 2 - 2") } },
    { bars: 4, chords: ["F", "C", "Bb", "F"], tunes: { far: tune("- 2 C5 2 - 4 - 2 D5 2 - 4") } }, // only the water
  ],
  layers: [
    { inst: "harp", gain: 1, play: figure("0.12.32.12.1", 58, 1) },
    { inst: "padMaj", gain: 0.45, play: hold(false) }, { inst: "padMin", gain: 0.45, play: hold(true) },
    { inst: "moon", gain: 1, lead: true, on: (m) => (m.fires ? 1 : 0), play: sing("lead") }, { inst: "moon", gain: 0.6, play: sing("far") },
    { inst: "bass", gain: 0.75, play: ground("0.......5...", 1.6) },
    { inst: "shaker", gain: 0.55, drum: true, play: drum("2.45.2......") },
    { inst: "bow", gain: 0.8, on: (m) => (m.fires ? Math.max(0, m.heat - 0.2) * 1.8 : 0), play: figure("X.00.0X.00.0", 57, 0.3) },
    { inst: "taiko", gain: 0.85, drum: true, on: (m) => (m.fires ? Math.max(0, Math.min(1, (m.heat - 0.2) * 3)) : 0), play: drum("8.....6..5..", "8.....6..567") },
  ],
};

/** The deck in the fog. Almost nothing, so that somebody can be heard. */
const inside: Score = {
  id: "inside", bpm: 60, key: 3, minor: true, opening: [0, 1],
  phrases: [
    { bars: 4, chords: ["Cm", "Ab", "Fm", "G"] },
    { bars: 4, chords: ["Cm", "Eb", "Ab", "G"], tunes: { far: tune("- 4 - 1 G4 1 Bb4 2 - 1 C5 1.5 Bb4 1.5 G4 3 - 1") } },
    { bars: 4, chords: ["Fm", "Cm", "Fm", "Cm"] },
  ],
  layers: [
    { inst: "drone", gain: 0.6, play: (b) => (b.n % 2 ? [] : [{ beat: 0, midi: 60, len: 8, vel: 1 }]) },
    { inst: "harp", gain: 0.8, lead: true, play: drops(0.24, 70, 9) }, { inst: "moon", gain: 0.6, play: sing("far") },
    { inst: "bow", gain: 0.5, on: (m) => (m.fires ? 1 : 0), play: figure("X.....0.....", 50, 0.7) }, { inst: "bass", gain: 0.45, on: (m) => (m.fires ? 1 : 0), play: ground("0.....0.....", 1.5) },
  ],
};

const joins = (from: number) => (m: { party: number; rest: boolean }) => (m.rest ? 0 : Math.max(0, Math.min(1, (m.party - from) * 4)));
/** A dance on the pier. */
const party: Score = {
  ...celebration, bpm: 108, key: 3, opening: [0, 1, 0, 2],
  phrases: [
    { bars: 4, chords: UP_CHORDS, tunes: { lead: swing(UP), answer: swing(later(UP, 1, 3, 4, -12)), low: tune("G4 2 E4 2 A4 2 C5 2 A4 2 G4 2 E4 4") } },
    { bars: 4, chords: LOOK_CHORDS, tunes: { lead: swing(LOOK), low: tune("A4 4 G4 4 F4 4 E4 2 D4 2") } },
    { bars: 4, chords: ["C", "Em", "F", "G"], tunes: { lead: swing(tune("G4 1 C5 1 E5 1.5! G5 .5 D5 1 B4 1 G4 2 A4 1 C5 1 F5 1.5! A5 .5 G5 1.5 E5 .5 D5 2")), low: tune("E4 4 G4 4 A4 4 B4 4") } },
  ],
  layers: [
    { inst: "harp", gain: 0.95, play: figure("0.12.30.12.3", 60, 0.7) }, { inst: "bass", gain: 0.9, on: (m) => (m.rest ? 0 : 1), play: ground("0..5..0..5..", 0.6) },
    { inst: "moon", gain: 0.8, lead: true, play: sing("lead", -12) }, { inst: "whistle", gain: 0.95, lead: true, on: (m) => (m.rest ? 0 : 1), play: sing("lead") }, { inst: "mallet", gain: 0.6, play: sing("answer") },
    { inst: "shaker", gain: 0.8, drum: true, play: drum("5.34.35.34.3") }, { inst: "snare", gain: 0.4, drum: true, on: joins(0.4), play: drum("...6.....6.4") },
    { inst: "choirMaj", gain: 0.9, on: joins(0.25), play: hold(false) }, { inst: "choirMin", gain: 0.9, on: joins(0.25), play: hold(true) },
    { inst: "horn", gain: 0.75, on: joins(0.5), play: sing("low") }, { inst: "taiko", gain: 0.65, drum: true, on: joins(0.3), play: drum("8.....6.....", "8.....6..567") },
  ],
};

/** Seconds of the breath of the deck (BREATH in sim/phases/deck.ts), and from the open eye to the fountain. A test compares them. */
export const BREATH = 1.7, INHALE = 1.5;

/** Buoys, a lamp that turns, fog that gives way, and a ferry that is no ferry. */
const live: MakeLive = (v, player) => {
  const lit = new Set<number>(), seen = new Set<number>(), opened = new Set<number>();
  let buoys = 0, beam = false, tapped = false, glow = 0, up = 0, breaths = 0, first = true, nextBell = 2.5, nextCreak = 1.2, nextGull = 6, nextSong = 5;
  const notes = (inst: string, steps: number[], from: number, gap: number, gain = 1) => steps.forEach((n, i) => v.play(inst, { group: "reward", note: player.step(n), at: v.now + from + i * gap, gain }));
  const side = () => Math.random() - 0.5;
  return {
    step(s, dt, time) {
      // Whoever taps through the end of the ferry is in the fight at once.
      if (first && s.phase === "bossIntro" && s.setup.losses) for (const n of ["whaleSong", "fountain", "choirMaj.60"]) v.quiet(n, 0.5);
      first = false;

      if (s.phase === "climb") for (const t of s.things) {
        const d = far(t.pos, s.rocket.pos), pan = (t.pos[0] - s.rocket.pos[0]) / 14;
        // A buoy in the fog says where it is, very dull.
        if (t.kind === "buoy" && !seen.has(t.id) && d < 17) { seen.add(t.id); v.play("buoyBell", { group: "world", gain: 0.9, cut: 700, rate: 0.75, pan }); }
        if (t.kind === "parasol" && t.alert > 0.05 && !opened.has(t.id)) { opened.add(t.id); v.play("parasol", { group: "world", gain: 1.2 / (1 + (d / 14) ** 2), rate: 0.95 + 0.2 * Math.random(), pan }); }
      }

      // The signature sound: the lamp turns over, and the fog pulls away. By itself it does the same, only softer.
      if (beam) {
        const f = s.fires.find((x) => s.beam?.to !== null && x.source === s.beam?.to), ferry = s.beam?.to === null, gain = tapped || ferry ? 1 : 0.6;
        v.play("lampTurn", { group: "action", rank: 5, gain }); v.duck("music", 7, 1.1); v.duck("world", 5, 0.9); glow = 1;
        if (f && (f.fog ?? 0) > 0.4) v.play("fogBreath", { group: "action", rank: 5, at: v.now + 0.14, gain: 0.7 + 0.3 * gain });
        if (ferry) { v.play("fogBreath", { group: "world", at: v.now + 0.4, gain: 0.8 }); v.play("shipHorn", { group: "reward", at: v.now + 0.95, note: player.step(0) - 24 }); } // the ferry answers
      }
      beam = tapped = false;
      glow = Math.max(0, glow - dt / 4);
      v.bed("lampHum", "world", s.phase === "planet" && s.beam?.on ? 0.3 + 0.9 * glow : 0, 1, 5000);

      if (s.phase === "planet" || s.phase === "presents") {
        if (time > nextBell) { v.play("buoyBell", { group: "world", gain: 0.3 + 0.2 * Math.random(), rate: 0.84, cut: 1900, pan: side() }); nextBell = time + 8 + 7 * Math.random(); }
        if (time > nextCreak) { v.play("ropeCreak", { group: "world", gain: 0.4 + 0.4 * Math.random(), rate: 0.75 + 0.35 * Math.random(), pan: side() }); nextCreak = time + 5 + 6 * Math.random(); }
        if (time > nextGull) { v.play("gull", { group: "world", gain: 0.5 + 0.4 * Math.random(), rate: 0.88 + 0.2 * Math.random(), pan: side() }); nextGull = time + 15 + 12 * Math.random(); }
        // It is awake now, and it likes the party.
        if (s.phase === "presents" && time > nextSong) { v.play("whaleSong", { group: "world", gain: 0.3, cut: 1500, note: 63 }); nextSong = time + 11 + 6 * Math.random(); }
      }

      if (s.phase === "inside" && s.deck) {
        // A ship: ropes, wood, and its bell. With each breath there is less of the ship.
        const ship = 1 - 0.3 * breaths;
        if (time > nextCreak) { v.play("ropeCreak", { group: "world", gain: ship * (0.8 + 0.4 * Math.random()), rate: 0.6 + 0.25 * Math.random(), pan: side() }); nextCreak = time + 2.2 + 2.5 * Math.random(); }
        if (time > nextBell && breaths === 0) { v.play("buoyBell", { group: "world", gain: 0.6, rate: 0.62, cut: 2600 }); nextBell = time + 6; }
        // The deck breathes. Everything else steps back, because this is the question of the place.
        if (s.deck.breath > 0 && up === 0) {
          v.play("deckBreath", { group: "action", rank: 5, gain: 0.9 + 0.15 * breaths, rate: 1.75 / BREATH - 0.06 * breaths });
          v.duck("music", 9, 1.5); v.duck("world", 5, 1.4);
          if (breaths > 0) v.play("whaleSong", { group: "world", at: v.now + 0.85, gain: 0.4, note: 58, cut: 520, length: 1.3, fadeOut: 0.5 }); // somebody hums in a dream
          breaths++;
        }
        up = s.deck.breath;
      }
    },
    event(e, s) {
      switch (e.e) {
        case "goal": if (e.kind === "light") tapped = true; return false;
        case "beam": {
          if (s.phase !== "climb") { beam = true; return true; }
          // Buoys: each one is a step higher.
          const b = s.things.find((t) => t.kind === "buoy" && !lit.has(t.id) && far(t.pos, e.pos) < 0.5); if (b) lit.add(b.id);
          const n = [0, 2, 4, 7, 9][Math.min(4, buoys++)];
          v.play("buoyBell", { group: "reward", rank: 5, note: player.step(n), gain: 1.7 }); v.play("fogBreath", { group: "action", at: v.now + 0.08, gain: 0.7, rate: 1.15 }); notes("harp.72", [n, n + 2, n + 4], 0.2, 0.09); v.duck("music", 6, 0.9);
          return true;
        }
        // Now it is clear: the fire crackles openly, and two notes say "there".
        case "fogGone": v.play("flare", { group: "action", gain: 0.45 / (1 + (far(e.pos, s.rocket.pos) / 24) ** 2) + 0.15, rate: 1.15 }); notes("harp.72", [4, 7, 9], 0.02, 0.1, 1.2); return true;
        case "whale":
          // The best moment: all is quiet, and it sings.
          v.quiet("lastOut", 0.5); for (const g of ["world", "action"] as const) v.duck(g, 7, 1.3);
          v.play("whaleSong", { group: "reward", rank: 6, note: 63 });
          v.play("deckBreath", { group: "reward", rank: 5, at: v.now + INHALE - 0.86 / 0.8, rate: 0.8, length: 0.86 / 0.8, fadeOut: 0.08, gain: 0.9 });
          return true;
        case "fountain":
          v.play("fountain", { group: "reward", rank: 6 }); v.play("choirMaj.60", { group: "reward", rank: 5, note: 63, at: v.now + 0.1, length: 2.5, fadeIn: 0.35, fadeOut: 0.9, gain: 1.5 });
          notes("harp.72", [0, 2, 4, 7, 9, 11], 0.12, 0.12, 1.5); v.play("whaleSong", { group: "reward", rank: 5, note: 63, at: v.now + 1.15, gain: 0.75 });
          return true;
        default: return false;
      }
    },
  };
};

export const sea: PlaceSound = {
  place, live, planet, inside, party, bank,
  air: { planet: { sound: "seaAir", gain: 1, rate: 1, cut: 4500 }, inside: { sound: "seaAir", gain: 0.8, rate: 0.75, cut: 1100 } },
};
