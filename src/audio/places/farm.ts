import { farm as place } from "../../places/farm.ts";
import type { LevelState, V3 } from "../../contract.ts";
import { holesOf } from "../../sim/dig.ts";
import { farm as bank } from "../banks/farm.ts";
import type { MakeLive, PlaceSound } from "../kinds.ts";
import { LOOK, LOOK_CHORDS, UP, UP_CHORDS, later } from "../music/motif.ts";
import { celebration } from "../music/pieces.ts";
import { drops, drum, figure, ground, hold, sing, tune, type Score } from "../music/score.ts";
import { far, mix } from "../scale.ts";

/** Noon on a tidy farm. A banjo runs along the beds, row after row and never beside them, and a fiddle dances to it. Wide awake, square, and in a good mood. */
const planet: Score = {
  id: "planet", bpm: (m) => 118 + 14 * Math.max(0, m.heat - 0.35), key: -2, minor: false, opening: [0, 1, 0, 2],
  phrases: [
    { bars: 4, chords: ["C", "C", "F", "G"], tunes: { lead: tune("G5 .5 E5 .25 G5 .25 C6 .5! G5 .5 A5 .5 G5 .5 E5 1 D5 .25 E5 .25 D5 .5 C5 .5 E5 .5 G5 2 A5 .5 F5 .25 A5 .25 C6 .5! A5 .5 G5 .5 F5 .5 D5 1 B5 .5 A5 .25 G5 .25 D5 .5 F5 .5 E5 .5 D5 .5 - 1") } },
    { bars: 4, chords: ["C", "Am", "D", "G"], tunes: { lead: tune("E5 .25 G5 .25 E5 .5 C5 .5 E5 .5 G5 1! C6 1 A5 .25 C6 .25 A5 .5 E5 .5 A5 .5 C6 1! - 1 Gb5 .25 A5 .25 Gb5 .5 D5 .5 Gb5 .5 A5 1! D6 1 B5 .5 D6 .5 B5 .5 A5 .5 G5 1 - 1") } },
    { bars: 4, chords: ["F", "C", "F", "G"], tunes: { far: tune("- 2 C5 1 A4 1 - 2 E5 1 C5 1 - 2 F5 1 C5 1 - 2 D5 2") } }, // only the hoes
  ],
  layers: [
    { inst: "banjo", gain: 1, play: figure("X.12012.0.12012.", 60, 0.35) }, { inst: "banjo", gain: 0.6, on: (m) => (m.fires ? 1 : 0), play: figure("..3...3...3...3.", 67, 0.3) },
    { inst: "hoe", gain: 1, drum: true, play: drum("..6...7...6...7.", "..6...7...6..47.") },
    { inst: "fiddle", gain: 1, lead: true, on: (m) => (m.fires ? 1 : 0), play: sing("lead") }, { inst: "fiddle", gain: 0.6, play: sing("far") },
    { inst: "bass", gain: 0.9, play: ground("0.......5.......", 0.6) },
    { inst: "snare", gain: 0.4, drum: true, on: (m) => (m.fires ? 0.8 : 0), play: drum("....5.......5.2.") },
    { inst: "bow", gain: 0.8, on: (m) => (m.fires ? Math.max(0, m.heat - 0.2) * 1.8 : 0), play: figure("0.00..0.0.00..1.", 57, 0.25) },
    { inst: "taiko", gain: 0.85, drum: true, on: (m) => (m.fires ? Math.max(0, Math.min(1, (m.heat - 0.2) * 3)) : 0), play: drum("8.......6..6....", "8.......6..6.678") },
  ],
};

/** A bright hall of glass. Everybody holds the breath and listens for the carrot: so there is much room between the notes, and nothing here is made of wood. */
const inside: Score = {
  id: "inside", bpm: 90, key: -2, minor: false, opening: [0, 1],
  phrases: [
    { bars: 4, chords: ["Am", "F", "C", "G"], tunes: { far: tune("- 8 E5 3 - 1 D5 3 - 1") } },
    { bars: 4, chords: ["Am", "F", "Dm", "E"], tunes: { far: tune("- 8 F5 3 - 1 E5 3 - 1") } },
    { bars: 4, chords: ["F", "G", "Am", "Am"] },
  ],
  layers: [
    { inst: "drone", gain: 0.6, play: (b) => (b.n % 2 ? [] : [{ beat: 0, midi: 57, len: 8, vel: 1 }]) },
    { inst: "banjo", gain: 0.8, lead: true, play: figure("X...1...2.......", 62, 0.5) }, { inst: "bell", gain: 0.4, play: drops(0.14, 84, 6) }, { inst: "fiddle", gain: 0.5, play: sing("far") },
    { inst: "bow", gain: 0.6, on: (m) => (m.fires ? 1 : 0), play: figure("X.....0.........", 50, 0.5) }, { inst: "bass", gain: 0.55, on: (m) => (m.fires ? 1 : 0), play: ground("0.......", 1.6) },
  ],
};

const joins = (from: number) => (m: { party: number; rest: boolean }) => (m.rest ? 0 : Math.max(0, Math.min(1, (m.party - from) * 4)));
/** The barn dance. The soup is ready. */
const party: Score = {
  ...celebration, bpm: 128, key: -2, opening: [0, 1, 0, 2],
  phrases: [
    { bars: 4, chords: UP_CHORDS, tunes: { lead: UP, answer: later(UP, 1, 3, 4, -12), low: tune("G4 2 E4 2 A4 2 C5 2 A4 2 G4 2 E4 4") } },
    { bars: 4, chords: LOOK_CHORDS, tunes: { lead: LOOK, low: tune("A4 4 G4 4 F4 4 E4 2 D4 2") } },
    { bars: 4, chords: ["C", "C", "F", "G"], tunes: { lead: tune("G5 .5 E5 .25 G5 .25 C6 .5 G5 .5 A5 .5 G5 .5 E5 1 D5 .25 E5 .25 D5 .5 C5 .5 E5 .5 G5 2 A5 .5 F5 .25 A5 .25 C6 .5 A5 .5 G5 .5 F5 .5 D5 1 B5 .5 A5 .25 G5 .25 D5 .5 F5 .5 E5 .5 D5 .5 - 1"), low: tune("E4 4 G4 4 A4 4 D4 4") } },
  ],
  layers: [
    { inst: "banjo", gain: 0.95, play: figure("X.12012.0.12012.", 60, 0.35) }, { inst: "bass", gain: 0.9, on: (m) => (m.rest ? 0 : 1), play: ground("0...5...0...5...", 0.4) },
    { inst: "hoe", gain: 1, drum: true, play: drum("..6...7...6...7.") }, { inst: "fiddle", gain: 1, lead: true, play: sing("lead") }, { inst: "mallet", gain: 0.6, play: sing("answer") },
    { inst: "choirMaj", gain: 0.9, on: joins(0.25), play: hold(false) }, { inst: "choirMin", gain: 0.9, on: joins(0.25), play: hold(true) },
    { inst: "horn", gain: 0.75, on: joins(0.5), play: sing("low") }, { inst: "taiko", gain: 0.65, drum: true, on: joins(0.3), play: drum("8.......7.......", "8.......7...5.67") },
  ],
};

/** 1 beside the rocket, still clear at a hole of the same fire, and little behind the planet. */
export const heard = (d: number) => 1 / (1 + (d / 20) ** 4);
/** So much water in a hole drowns the fire. The same number as DROWNS in sim/dig.ts. */
export const READY = 0.3;

/** Where a place lies for the eyes, -1 far left to 1 far right. On the ball the camera turns, so it asks the camera. */
export function sideOf(s: LevelState, to: V3): number {
  const r = s.rocket, d = [to[0] - r.pos[0], to[1] - r.pos[1], to[2] - r.pos[2]];
  if (s.phase === "climb") return Math.max(-1, Math.min(1, d[0] / 8));
  const f = r.view ?? r.nose, l = Math.hypot(...r.pos) || 1, u = s.phase === "planet" ? r.pos.map((x) => x / l) : [0, 1, 0];
  const right = [f[1] * u[2] - f[2] * u[1], f[2] * u[0] - f[0] * u[2], f[0] * u[1] - f[1] * u[0]];
  return Math.max(-1, Math.min(1, (1.6 * (d[0] * right[0] + d[1] * right[1] + d[2] * right[2])) / (Math.hypot(...d) || 1)));
}

/** The hump that runs, and the carrot that shakes. Both come from the side where the eye finds them. */
const live: MakeLive = (v, player) => {
  const under = new Map<number, number>(), wets: number[] = [], next = new Map<string, number>();
  let was: V3 | null = null, speed = 0, doors = -1, nextRake = 4, nextCall = 2, nextHen = 16, nextVeg = 0, nextHush = 0, rain = 0, first = true;
  const notes = (inst: string, steps: number[], from: number, gap: number, gain = 1, pan = 0) => steps.forEach((n, i) => v.play(inst, { group: "reward", note: player.step(n), at: v.now + from + i * gap, gain, ...(pan && { pan }) }));
  /** `k` 0 to 1: how near the fire is to it. It shakes faster and higher until it pops. */
  const shake = (key: string, k: number, g: number, pan: number, time: number, loud = 1) => {
    const begins = !next.has(key);
    if (time < (next.get(key) ?? 0)) return;
    next.set(key, time + mix(0.62, 0.32, k));
    v.play("carrotShake", { group: g > 0.4 ? "danger" : "world", gain: (g > 0.4 ? Math.max(0.8, g) : g) * (1.4 + 0.25 * k) * loud, rate: 1 + 0.3 * k, pan });
    // Everything steps back until the next shake, so it stays low and does not pump.
    if (g > 0.4) { v.duck("music", 8, 0.7); v.duck("world", 9, 0.7); v.duck("action", begins ? 11 : 7, begins ? 0.45 : 0.7); if (begins) { v.duck("action", 7, 0.7); v.duck("reward", 9, 0.4); v.duck("screen", 7, 0.35); } }
  };
  return {
    step(s, dt, time) {
      // Whoever taps through the great fountain is in the fight at once.
      if (first && s.phase === "bossIntro" && s.setup.losses) for (const n of ["harvest", "choirMaj.60"]) v.quiet(n, 0.5);
      first = false;

      const here = s.phase === "planet" || s.phase === "inside";
      let run: V3 | null = null, best = 99;
      if (here) for (const f of s.fires) {
        const u = f.size > 0 ? f.under ?? 0 : 0, d = far(f.pos, s.rocket.pos);
        if (u > 0.5 && (under.get(f.id) ?? 0) <= 0.5) v.play("diveDown", { group: "action", rank: 5, gain: 1.7 * heard(d), pan: sideOf(s, f.pos), ...(s.phase === "inside" && { at: v.now + 0.12 }) });
        under.set(f.id, u);
        if (u > 0.5 && d < best) { best = d; run = f.pos; }
      }
      // Its feet: faster when it runs, and slow and heavy while water holds it back.
      if (run && was && far(run, was) < 1) speed += (far(run, was) / Math.max(dt, 1e-3) - speed) * (1 - Math.exp(-8 * dt)); else if (run) speed = 2.5;
      was = run ? [...run] : null;
      v.bed("digRun", "action", run ? heard(best) * mix(0.5, 1.6, speed / 2.2) : 0, mix(0.72, 1.18, speed / 3.4), 9000, "digRun", run ? sideOf(s, run) : 0);

      // The first shake teaches where to go. So the world is quiet already when it comes: from the moment on in which the fire is under the ground.
      if (run && best < 24 && time > nextHush && !s.holes?.some((h) => h.wiggle > 0)) { for (const [g, db] of [["music", 8], ["world", 11], ["reward", 9], ["action", 9]] as const) v.duck(g, db, 0.35); nextHush = time + 0.15; }

      const holes = here ? s.holes ?? [] : [], all = holes.length ? holesOf({ s, def: place }) : [];
      for (const [i, h] of holes.entries()) {
        const g = heard(far(all[i], s.rocket.pos)), pan = sideOf(s, all[i]), old = wets[i] ?? h.wet; wets[i] = h.wet;
        if (h.wiggle > 0 && !h.open) shake(`h${i}`, h.wiggle, g, pan, time, s.phase === "inside" ? 0.68 : 1); else next.delete(`h${i}`);
        // The hole fills like a bottle, and two bright notes say: it is enough, let it come.
        if (h.wet > old && Math.floor(h.wet * 5) > Math.floor(old * 5)) v.play("glug", { group: "action", gain: 1.3, rate: 0.8 + 0.6 * h.wet, pan });
        if (h.wet >= READY && old < READY) for (const [k, n] of [4, 7].entries()) v.play("bell.86", { group: "reward", note: player.step(n) + 12, at: v.now + 0.06 + 0.09 * k, gain: 1.2, pan });
      }
      if (s.phase === "climb") for (const t of s.things) if (t.kind === "sprout" && !t.lit && t.alert > 0 && t.alert < 1) shake(`t${t.id}`, t.alert, 1, sideOf(s, t.pos), time, 0.6);

      if (s.phase === "planet" || s.phase === "presents") {
        if (time > nextRake) { v.play("rake", { group: "world", gain: 0.5 + 0.4 * Math.random(), rate: 0.9 + 0.2 * Math.random(), pan: Math.random() - 0.5 }); nextRake = time + 7 + 8 * Math.random(); }
        // Somebody far away is very proud of an egg. Or of a soup?
        if (time > nextHen && s.phase === "planet") { v.play("potCluck", { group: "world", gain: 0.22, cut: 1600, pan: Math.random() - 0.5 }); nextHen = time + 20 + 12 * Math.random(); }
      }
      // The doors of the greenhouse, and then its panes call now and then: here is the last one.
      if (s.phase === "planet" && s.opening) {
        const o = s.opening.open ?? 0, pan = sideOf(s, s.opening.pos), g = heard(far(s.opening.pos, s.rocket.pos));
        if (doors >= 0 && doors === 0 && o > 0) { v.play("glassDoors", { group: "action", rank: 5, gain: 0.5 + 0.7 * g, pan }); v.duck("music", 6, 1.1); nextCall = time + 3; }
        else if (o >= 1 && time > nextCall) { for (const [k, n] of [2, 4].entries()) v.play("bell.86", { group: "world", note: player.step(n) + 12, at: v.now + 0.14 * k, gain: 0.4 + 0.6 * g, pan }); nextCall = time + 4; }
        doors = o;
      }
      // Vegetables fall around the rocket.
      if (rain > 0 && time > nextVeg) { v.play("veg", { group: "world", gain: 0.6 + 0.5 * Math.random(), rate: 0.75 + 0.6 * Math.random(), pan: 1.4 * Math.random() - 0.7 }); nextVeg = time + 0.12 + 0.2 * Math.random(); }
      rain = Math.max(0, rain - dt);
    },
    event(e, s) {
      switch (e.e) {
        case "dive": { const g = heard(far(e.pos, s.rocket.pos)); v.play("diveGasp", { group: "action", rank: 5, gain: g * (s.phase === "inside" ? 0.8 : 1.2), rate: s.phase === "inside" ? 1.2 : 1, pan: sideOf(s, e.pos) }); v.duck("music", 7 * g, 0.9); return true; }
        case "wiggle": return true; // `step` shakes it, from the first moment on
        case "pop": {
          const pan = sideOf(s, e.pos), g = heard(far(e.pos, s.rocket.pos));
          v.play("carrotPop", { group: "action", rank: 5, gain: 0.3 + 0.8 * g, pan });
          if (e.hole < 0) notes("banjo.69", [2, 4, 7], 0.1, 0.09, 1.5, pan);
          return true;
        }
        case "drown":
          // The great reward: it ran into the trap. The water shoots up, and the banjo with it.
          v.play("drownJet", { group: "reward", rank: 6, gain: s.phase === "inside" ? 0.85 : 1.05, pan: 0.6 * sideOf(s, e.pos) }); v.duck("music", 10, 1.4); v.duck("world", 7, 1.2);
          notes("banjo.69", [0, 2, 4, 5, 7, 9, 11], 0.16, 0.075, 1.7); v.play("choirMaj.60", { group: "reward", rank: 5, note: 60 + player.key, at: v.now + 0.3, length: 1, fadeIn: 0.2, fadeOut: 0.7, gain: 1.3 });
          for (const k of [0, 1]) v.play("mole", { group: "world", at: v.now + 1.25 + 0.3 * k, rate: 1 + 0.12 * k, gain: 1, pan: k ? 0.4 : -0.4 });
          return true;
        case "surface": // Not bad at all: it only is somewhere else. So nothing here falls or sounds dark.
          v.play("yoohoo", { group: "action", rank: 5, gain: 0.35 + 0.85 * heard(far(e.pos, s.rocket.pos)), at: v.now + 0.16, pan: sideOf(s, e.pos) }); v.duck("music", 6, 0.8); return true;
        case "harvest":
          v.quiet("lastOut", 0.6); v.duck("world", 6, 1.5); rain = 3; nextVeg = 0;
          v.play("harvest", { group: "reward", rank: 6, gain: 1.35 }); v.play("choirMaj.60", { group: "reward", rank: 5, note: 60 + player.key, at: v.now + 0.25, length: 2.2, fadeIn: 0.4, fadeOut: 1, gain: 1.6 });
          notes("banjo.69", [0, 2, 4, 5, 7, 9, 11], 0.15, 0.09, 1.8);
          // The fiddle plays "up, up, up", and this time it flies.
          for (const [n, at, len] of [[0, 0.85, 0.28], [4, 1.05, 0.4], [7, 1.4, 0.4], [9, 1.75, 1.1]] as const) v.play("fiddle.76", { group: "reward", rank: 5, note: player.step(n) + 12, at: v.now + at, length: len, fadeOut: 0.15, gain: 1.8 });
          return true;
        default: return false;
      }
    },
  };
};

export const farm: PlaceSound = {
  place, live, planet, inside, party, bank,
  air: { planet: { sound: "farmAir", gain: 1.1, rate: 1, cut: 9000 }, inside: { sound: "farmAir", gain: 0.55, rate: 0.85, cut: 1500 } }, drips: 2.6,
};
