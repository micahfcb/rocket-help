import { race as place } from "../../places/race.ts";
import { hides } from "../../sim/drive.ts";
import { lightOf } from "../../sim/track.ts";
import type { V3 } from "../../contract.ts";
import { race as bank } from "../banks/race.ts";
import type { MakeLive, PlaceSound } from "../kinds.ts";
import { LOOK, LOOK_CHORDS, UP, UP_CHORDS, later } from "../music/motif.ts";
import { celebration } from "../music/pieces.ts";
import { drum, figure, ground, hold, sing, tune, type Score } from "../music/score.ts";
import { clamp01, far, mix, sideOf } from "../scale.ts";

/** Race day at noon. A guitar with a long spring in it drives straight ahead, hands clap at the side of the road, and somebody whistles far away in the heat. */
const planet: Score = {
  id: "planet", bpm: (m) => 136 + 12 * Math.max(0, m.heat - 0.35), key: -1, minor: false, opening: [0, 1, 0, 2],
  phrases: [
    { bars: 4, chords: ["C", "Bb", "F", "C"], tunes: { lead: tune("C4 .5 E4 .5 G4 1! G4 .5 A4 .5 G4 1 Bb4 .75 A4 .75 F4 .5 D4 1! - 1 A4 .5 G4 .5 F4 .5 A4 1.5! C5 1 G4 1.5 E4 .5 C4 1 - 1") } },
    { bars: 4, chords: ["Am", "F", "C", "G"], tunes: { lead: tune("E4 .5 A4 1! C5 .5 B4 .5 A4 1.5 F4 .5 A4 1! C5 .5 A4 .5 F4 1.5 E4 .5 G4 1! C5 .5 E5 1! C5 1 D5 .5 B4 .5 G4 1 A4 .5 B4 .5 - 1") } },
    { bars: 4, chords: ["C", "Eb", "Bb", "F"], tunes: { far: tune("G5 1.5 E5 .5 C5 2 Bb5 1.5 G5 .5 Eb5 2 F5 1.5 D5 .5 Bb4 2 A4 1 C5 1 F5 2") } }, // only the whistle, and the road
  ],
  layers: [
    { inst: "twang", gain: 0.62, play: figure("X0a00a0aX0a00a01", 52, 0.22) }, { inst: "twang", gain: 1.05, lead: true, on: (m) => (m.fires ? 1 : 0), play: sing("lead") },
    { inst: "clap", gain: 1, drum: true, play: drum("....7.......7...", "....7.......7.5.", "....7.......7.67") },
    { inst: "whistle", gain: 0.6, play: sing("far") }, { inst: "bass", gain: 0.9, play: ground("0.0.5.0.0.0.5.0.", 0.3) },
    { inst: "shaker", gain: 0.5, drum: true, play: drum("5.3.6.3.5.3.6.33") }, { inst: "tom", gain: 0.7, drum: true, on: (m) => (m.fires ? 0.8 : 0), play: drum("8.....6.8.......", "8.....6.8...5.67") },
    { inst: "taiko", gain: 0.85, drum: true, on: (m) => (m.fires ? clamp01((m.heat - 0.2) * 3) : 0), play: drum("8..8..8.8..8..6.", "8..8..8.8.8.6.78") }, { inst: "horn", gain: 0.5, on: (m) => (m.fires ? clamp01((m.heat - 0.45) * 3) : 0), play: figure("0.....0.....1...", 60, 0.4) },
  ],
};

/** The tanker. The same guitar, very low and slow: something heavy is on the road, and it does not want to stop. This planet has no cave, so this is its hidden place. */
const inside: Score = {
  id: "inside", bpm: 112, key: -1, minor: true, opening: [0, 1],
  phrases: [
    { bars: 4, chords: ["Am", "Am", "F", "G"], tunes: { low: tune("A3 1.5! C4 .5 D4 1 E4 1 A3 1.5! C4 .5 G4 2 F4 1.5! E4 .5 C4 1 A3 1 B3 1.5! D4 .5 G4 2") } },
    { bars: 4, chords: ["Dm", "Am", "F", "E"], tunes: { low: tune("D4 1.5! F4 .5 A4 1 F4 1 E4 1.5! C4 .5 A3 2 F4 1.5! A4 .5 C5 1 A4 1 Ab4 2! E4 2") } },
    { bars: 4, chords: ["Am", "G", "F", "E"], tunes: { low: tune("A4 1! - 1 A4 .5 G4 .5 E4 1 G4 1! - 1 G4 .5 E4 .5 D4 1 F4 1! - 1 F4 .5 E4 .5 C4 1 E4 1 Ab4 1 B4 2!") } },
  ],
  layers: [
    { inst: "twang", gain: 1.1, lead: true, play: sing("low") }, { inst: "bass", gain: 1, play: ground("0..0..0.0..0..0.", 0.35) }, { inst: "taiko", gain: 0.9, drum: true, play: drum("9.....7.8.......", "9.....7.8...6.68") },
    { inst: "clap", gain: 0.9, drum: true, play: drum("....7.......7...") }, { inst: "horn", gain: 0.65, on: (m) => (m.fires ? 1 : 0), play: figure("0.....0.........", 57, 0.6) }, { inst: "bow", gain: 0.6, on: (m) => (m.fires ? 1 : 0), play: figure("0.0.0.0.0.0.0.1.", 57, 0.25) },
  ],
};

const joins = (from: number) => (m: { party: number; rest: boolean }) => (m.rest ? 0 : clamp01((m.party - from) * 4));
/** Lemonade for everybody, on the finish line. */
const party: Score = {
  ...celebration, bpm: 140, key: -1, opening: [0, 1, 0, 2],
  phrases: [
    { bars: 4, chords: UP_CHORDS, tunes: { lead: UP, answer: later(UP, 1, 3, 4, -12), low: tune("G4 2 E4 2 A4 2 C5 2 A4 2 G4 2 E4 4") } },
    { bars: 4, chords: LOOK_CHORDS, tunes: { lead: LOOK, low: tune("A4 4 G4 4 F4 4 E4 2 D4 2") } },
    { bars: 4, chords: ["C", "Bb", "F", "C"], tunes: { lead: tune("C5 .5 E5 .5 G5 1 G5 .5 A5 .5 G5 1 Bb5 .75 A5 .75 F5 .5 D5 1 - 1 A5 .5 G5 .5 F5 .5 A5 1.5 C6 1 G5 1.5 E5 .5 C5 1 - 1"), low: tune("E4 4 F4 4 A4 4 G4 4") } },
  ],
  layers: [
    { inst: "twang", gain: 0.6, play: figure("X0a00a0aX0a00a01", 52, 0.22) }, { inst: "twang", gain: 1, lead: true, play: sing("lead", -12) }, { inst: "whistle", gain: 0.55, play: sing("lead") }, { inst: "mallet", gain: 0.55, play: sing("answer") },
    { inst: "clap", gain: 1, drum: true, play: drum("....7.......7...", "....7.......7.5.") }, { inst: "bass", gain: 0.9, on: (m) => (m.rest ? 0 : 1), play: ground("0.0.5.0.0.0.5.0.", 0.3) },
    { inst: "choirMaj", gain: 0.9, on: joins(0.25), play: hold(false) }, { inst: "choirMin", gain: 0.9, on: joins(0.25), play: hold(true) },
    { inst: "horn", gain: 0.75, on: joins(0.5), play: sing("low") }, { inst: "tom", gain: 0.7, drum: true, on: joins(0.3), play: drum("8.....6.8.......", "8.....6.8...5.67") },
  ],
};

/** 1 beside the rocket, half at 13 metres, and nothing behind the planet. So a car comes, passes, and goes. */
export const nearCar = (d: number) => 1 / (1 + (d / 13) ** 3);
/** A traffic light is still clear where one can just see it. */
export const nearLight = (d: number) => 1 / (1 + (d / 24) ** 4);
/** How much higher an engine sounds for each metre in a second that it comes nearer. More than in nature: the ear shall know that a car comes. */
export const DOPPLER = 0.028;

/** Lights that one can hear without the color, and cars that come, pass and go. */
const live: MakeLive = (v, player) => {
  const was = new Map<number, number>(), pitch = new Map<number, number>();
  let first = true, tick = 0, row = false, nextHush = 0, nextCall = 1.5, nextBeep = 0, nextCheer = 5;
  const notes = (inst: string, steps: number[], from: number, gap: number, gain = 1, pan = 0) => steps.forEach((n, i) => v.play(inst, { group: "reward", note: player.step(n), at: v.now + from + i * gap, gain, ...(pan && { pan }) }));
  /** The two bells that mean "now!" on every planet. */
  const now = (pan: number, gain = 1.2) => { for (const [i, n] of [4, 7].entries()) v.play("bell.86", { group: "reward", note: player.step(n) + 12, at: v.now + 0.12 + 0.09 * i, gain, pan }); };
  return {
    step(s, dt, time) {
      // Whoever taps through the looping is in the fight at once.
      if (first && s.phase === "bossIntro" && s.setup.losses) for (const n of ["loopRise", "lemon", "choirMaj.60"]) v.quiet(n, 0.4);
      first = false;
      const here = s.phase === "planet", r = s.rocket.pos;

      for (const c of here ? [...(s.cars ?? []), ...(s.tanker ? [s.tanker] : [])] : []) {
        const f = s.fires.find((x) => x.id === c.id);
        if (!f) continue;
        const big = c === s.tanker, burns = f.size > 0, d = far(f.pos, r), comes = was.has(c.id) ? ((was.get(c.id)! - d) / Math.max(dt, 1e-3)) : 0, before = was.get(c.id) ?? d;
        const p = mix(pitch.get(c.id) ?? 0, Math.max(-9, Math.min(9, comes)), 1 - Math.exp(-7 * dt)); was.set(c.id, d); pitch.set(c.id, p);
        const go = clamp01(c.speed / (big ? 6 : 8)), g = nearCar(d), pan = sideOf(s, f.pos);
        v.bed(big ? "truckEngine" : "carEngine", "action", g * mix(0.4, big ? 1.25 : 1, go) * (burns ? 1 : 0.35), mix(0.55, big ? 1.05 : 1.12, go) * (1 + DOPPLER * p) * (big ? 1 : 1 + 0.05 * (c.id % 3)), 1200 + 9000 * g, `car${c.id}`, pan);
        // Nobody burns any more: it says hello when it drives past.
        if (!burns && !big && d < 9 && before >= 9 && time > nextBeep) { v.play("carHonk", { group: "world", gain: 0.55, rate: 1 + 0.08 * (c.id % 3), pan }); nextBeep = time + 6; }
      }

      // The ring runs down while a car stands. Quicker and quicker, so that the ear knows how much water still fits in.
      const i = here ? (s.signals ?? []).findIndex((x) => x.red > 0) : -1, red = i < 0 ? 1 : s.signals![i].red;
      if (red < 1) { if (time > tick) { v.play("signalTick", { group: "action", gain: (0.5 + 0.7 * nearLight(far(lightOf(place, i), r))) * (red < 0.35 ? 1.35 : 1), rate: red < 0.35 ? 1.33 : 1 }); tick = time + mix(0.16, 0.42, red); } } else tick = time + 0.3;

      // Dark smoke behind the closed gate. It puffs, and now and then something large in there says "moop".
      if (here && s.opening) {
        const shut = hides(s) && s.opening.open === 0, g = nearLight(far(s.opening.pos, r)), pan = sideOf(s, s.opening.pos);
        v.bed("pitSmoke", "action", shut ? 0.45 + 0.75 * g : 0, 1, 900 + 7000 * g, "pitSmoke", pan);
        if (shut && time > nextCall) { v.play("truckHorn", { group: "action", gain: 0.35 + 0.35 * g, cut: 750, length: 0.34, fadeOut: 0.12, rate: 0.94, pan }); nextCall = time + 4.5; } else if (!shut) nextCall = time + 1.5;
      }
      // Children at the fence.
      if (here && time > nextCheer) { if (s.cars?.some((c) => c.speed > 3 && far(s.fires.find((f) => f.id === c.id)?.pos ?? [99, 99, 99], r) < 12)) { v.play("cheer", { group: "world", gain: 0.3, rate: 1.05 + 0.1 * Math.random(), pan: Math.random() - 0.5 }); nextCheer = time + 14; } }

      // On the climb a whole row crosses the way.
      if (s.phase === "climb") {
        let best: V3 | null = null, stands = false;
        for (const t of s.things) if (t.kind === "racecar" && t.skin === 1 && Math.abs(t.pos[1] - r[1]) < 26) { if (!best || far(t.pos, r) < far(best, r)) best = t.pos; stands ||= t.alert >= 0.5; }
        v.bed("carEngine", "action", best ? nearCar(0.8 * far(best, r)) * (stands ? 0.45 : 0.9) : 0, stands ? 0.65 : 1.1, 9000, "row", best ? sideOf(s, best) : 0);
        if (best && stands && !row) v.play("carBrake", { group: "action", rank: 5, gain: 0.9, pan: sideOf(s, best) });
        row = !!best && stands;
      }
      if (s.phase === "exit" && s.looping && s.looping < 1 && time > nextHush) { v.duck("world", 5, 0.3); nextHush = time + 0.15; }
    },
    event(e, s) {
      const r = s.rocket.pos;
      switch (e.e) {
        case "signalRed": {
          const g = e.signal < 0 ? 1 : nearLight(far(e.pos, r));
          v.play("signalRed", { group: "danger", gain: mix(0.8, 1, g), pan: sideOf(s, e.pos) });
          for (const [q, db] of [["music", 11], ["world", 11], ["action", 12], ["reward", 10], ["screen", 10]] as const) v.duck(q, db, 0.62);
          return true;
        }
        case "signalGreen": // Another light is red now, and that is the news: one word at a time.
          if (s.signals?.some((x) => x.red > 0)) return true;
          v.play("signalGreen", { group: "danger", gain: mix(0.6, 1, nearLight(far(e.pos, r))), pan: sideOf(s, e.pos) });
          for (const [q, db] of [["music", 10], ["world", 10], ["action", 11], ["reward", 8]] as const) v.duck(q, db, 0.6);
          return true;
        case "brake": case "drive": {
          const big = e.id === s.tanker?.id, burns = s.fires.some((f) => f.id === e.id && f.size > 0), g = nearCar(0.7 * far(e.pos, r)) * (burns ? 1 : 0.35), pan = sideOf(s, e.pos);
          if (g < 0.04) return true;
          if (e.e === "drive") { v.play(big ? "truckHiss" : "carGo", { group: "action", gain: g * (big ? 0.6 : 1), rate: big ? 1.3 : 1, pan }); return true; }
          v.play(big ? "truckHiss" : "carBrake", { group: "action", rank: 5, gain: 1.15 * g, rate: big ? 0.85 : 1, pan });
          if (burns && s.signals?.some((x) => x.red > 0)) { now(pan, 1.2 * g); v.duck("music", 6, 0.7); }
          return true;
        }
        case "through": { // Too late, and it does not matter. Two notes say where the next light is.
          const g = nearCar(0.8 * far(e.pos, r)), next = s.signals?.findIndex((x) => x.ask) ?? -1;
          if (g < 0.12) return true;
          v.play("carBy", { group: "action", rank: 5, gain: 1.1 * g, pan: sideOf(s, e.pos) });
          if (g > 0.4 && next >= 0) notes("twang.64", [0, 4], 0.75, 0.16, 1.5, sideOf(s, lightOf(place, next)));
          return true;
        }
        case "fireOut": { // A car is saved: it lets off steam, and honks twice.
          if (s.phase !== "planet" || !s.cars?.some((c) => c.id === e.id)) return false;
          const pan = sideOf(s, e.pos);
          v.play("puff", { group: "action", gain: 1.2, rate: 0.75, at: v.now + 0.12, pan });
          for (const i of [0, 1]) v.play("carHonk", { group: "reward", at: v.now + 0.75 + 0.27 * i, rate: 1 + 0.12 * i, gain: 1.2, pan });
          return true;
        }
        case "honk": { // Nothing happened for a while. Somebody says: I am still here!
          const pan = sideOf(s, e.pos), g = nearCar(0.6 * far(e.pos, r));
          if (e.id === s.tanker?.id) { // "Moop-MOOP?" Two short friendly notes that go up, from its side, and heard everywhere. When it comes out of the garage it blows one long horn instead.
            for (const [i, rate] of [1, 1.26].entries()) v.play("truckHorn", { group: "action", rank: 5, at: v.now + 0.42 * i, rate, length: 0.36, fadeOut: 0.14, gain: mix(1.35, 1.65, g) * (1 + 0.1 * i), cut: 1800 + 7000 * g, pan });
            v.duck("music", 6, 0.9);
          } else if (e.safe) for (const i of [0, 1]) v.play("carHonk", { group: "world", at: v.now + 0.17 * i, rate: 1.15 + 0.1 * i, gain: 0.8 * g, pan }); // for joy
          else v.play("carHonk", { group: "action", rate: 0.92, gain: mix(0.5, 1, g), pan }); // "over here!"
          return true;
        }
        case "gate": v.play("pitGate", { group: "action", rank: 5, gain: 1.1, pan: sideOf(s, e.pos) }); v.duck("music", 8, 1.2); return true;
        case "tanker":
          v.play("truckHorn", { group: "danger", gain: 0.95, pan: 0.6 * sideOf(s, e.pos) }); for (const [q, db] of [["music", 10], ["world", 8], ["action", 6]] as const) v.duck(q, db, 1);
          player.change(inside, "now", 0.9); return true;
        case "slowed": { // It works, but it is not enough: two notes ask for one more.
          const pan = sideOf(s, e.pos);
          v.play("truckHiss", { group: "action", rank: 5, gain: 1.25, pan }); v.duck("music", 7, 1.5); notes("twang.64", [2, 4], 0.85, 0.2, 1.7, pan); notes("twang.64", [2, 5], 1.35, 0.2, 1.7, pan);
          return true;
        }
        case "lemon":
          player.change(null, "now"); v.duck("world", 6, 1.8);
          v.play("lemon", { group: "reward", rank: 6, gain: 1.25 }); v.play("choirMaj.60", { group: "reward", rank: 5, note: 60 + player.key, at: v.now + 0.3, length: 1.6, fadeIn: 0.35, fadeOut: 0.8, gain: 1.5 });
          notes("twang.64", [0, 2, 4, 5, 7], 0.2, 0.11, 1.8); for (const i of [0, 1]) v.play("cheer", { group: "world", at: v.now + 0.5 + 0.5 * i, gain: 0.9, rate: 1 + 0.08 * i, pan: i ? 0.4 : -0.4 });
          return true;
        case "looping": // "Up, up, up!", all the way around.
          v.play("loopRise", { group: "reward", rank: 6, gain: 1.2 });
          for (const [n, at] of [[0, 0.1], [2, 0.5], [4, 0.9], [5, 1.3], [7, 1.7], [9, 2.1]] as const) v.play("twang.64", { group: "reward", rank: 5, note: player.step(n), at: v.now + at, gain: 1.7 });
          v.play("cheer", { group: "world", at: v.now + 1.5, gain: 1 });
          return true;
        default: return false;
      }
    },
  };
};

export const race: PlaceSound = {
  place, live, planet, inside, party, bank,
  air: { planet: { sound: "raceAir", gain: 1.1, rate: 1, cut: 9000 }, inside: { sound: "raceAir", gain: 0.8, rate: 0.9, cut: 5000 } },
};
