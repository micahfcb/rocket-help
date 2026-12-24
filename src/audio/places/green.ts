import { green as place } from "../../places/green.ts";
import { green as bank } from "../banks/green.ts";
import type { MakeLive, PlaceSound } from "../kinds.ts";
import { LOOK, LOOK_CHORDS, UP, UP_CHORDS, later } from "../music/motif.ts";
import { celebration } from "../music/pieces.ts";
import { drops, drum, figure, ground, hold, sing, swing, tune, type Score } from "../music/score.ts";
import { clamp01, far, mix } from "../scale.ts";

const jig = (text: string) => swing(tune(text));
/** A garden after rain: drops fall on the leaves in threes and make a jig, a small squeeze box dances to it, and frogs keep the time. The only planet that dances in threes. */
const planet: Score = {
  id: "planet", bpm: (m) => 112 + 14 * Math.max(0, m.heat - 0.35), key: 5, minor: false, opening: [0, 1, 0, 2],
  phrases: [
    // The second chord is too bright for its key: wet light on moss.
    { bars: 4, chords: ["C", "D", "F", "G"], tunes: { lead: jig("G4 1 E4 .5 G4 .5 C5 1.5! B4 .5 A4 1 Gb4 .5 A4 .5 D5 2! C5 .5 A4 .5 F4 1 A4 1 C5 1 B4 .5 A4 .5 G4 .5 D4 .5 G4 2"), low: jig("E4 4 Gb4 4 F4 4 D4 4") } },
    { bars: 4, chords: ["Am", "F", "C", "G"], tunes: { lead: jig("C5 1.5 B4 .5 A4 1 E4 1 A4 1.5 G4 .5 F4 1 C5 1 G4 .5 E4 .5 G4 .5 C5 .5 E5 1.5! C5 .5 D5 .5 C5 .5 B4 .5 A4 .5 G4 1 - 1"), low: jig("E4 4 C4 4 E4 4 D4 4") } },
    { bars: 4, chords: ["C", "D", "C", "D"], tunes: { low: jig("- 2 G4 .5 E4 .5 C4 1 - 2 A4 .5 Gb4 .5 D4 1 - 2 G4 .5 C5 .5 E5 1 - 2 D5 .5 A4 .5 Gb4 1") } },
  ],
  layers: [
    { inst: "drop", gain: 1, play: figure("X12312X12321", 67, 0.6) },
    { inst: "drop", gain: 0.55, play: drops(0.16, 79, 5) },
    { inst: "frog", gain: 0.9, drum: true, on: (m) => (m.fires ? 1 : 0.5), play: drum("...7.....7.5", "...7.....7.5", "...7.....7.5", "...7..5..7.7") },
    { inst: "bass", gain: 0.75, on: (m) => (m.fires ? 1 : 0), play: ground("0..5..0..5..", 0.45) },
    { inst: "shaker", gain: 0.9, drum: true, on: (m) => (m.fires ? 1 : 0), play: drum("6.36.36.36.3") },
    { inst: "squeeze", gain: 0.95, lead: true, on: (m) => (m.fires ? 1 : 0), play: sing("lead") },
    { inst: "squeeze", gain: 0.5, on: (m) => (m.fires ? 0 : 1), play: sing("low") },
    { inst: "bow", gain: 0.8, on: (m) => (m.fires ? Math.max(0, m.heat - 0.2) * 1.8 : 0), play: figure("X.00.0X.00.0", 57, 0.25) },
    { inst: "taiko", gain: 0.9, drum: true, on: (m) => (m.fires ? Math.max(0, Math.min(1, (m.heat - 0.2) * 3)) : 0), play: drum("8.....7..5..", "8.....7..678") },
  ],
};

/** The workshop in the present. A clock drives everything, 60 swings a minute: the wheels, the springs, and the cuckoo that comes when nobody expects it. */
const inside: Score = {
  id: "inside", bpm: 120, key: 5, minor: true, opening: [0, 1],
  phrases: [
    { bars: 4, chords: ["Cm", "Cm", "Ab", "G"], tunes: { cuckoo: tune("- 14 Eb5 .5 C5 .5 - 1") } },
    { bars: 4, chords: ["Cm", "Fm", "Db", "G"], tunes: { box: tune("G5 .5 Eb5 .5 C5 1 - 2 C5 .5 Ab4 .5 F5 1 - 2 F5 .5 Db5 .5 Ab4 1 - 2 B4 .5 D5 .5 G5 1 - 2") } },
    { bars: 4, chords: ["Cm", "Cm", "Ab", "G"], tunes: { box: tune("C5 1 Eb5 1 G5 2 - 4 C5 1 Eb5 1 Ab5 2 - 4"), cuckoo: tune("- 6 Eb5 .5 C5 .5 - 7 Eb5 .5 C5 .5 - 1") } },
  ],
  layers: [
    { inst: "tick", gain: 1, drum: true, play: drum("9.....5.........") }, { inst: "tock", gain: 1, drum: true, play: drum("........8.....5.") },
    { inst: "mallet", gain: 0.6, play: figure("0.1.2.1.", 62, 0.25) },
    { inst: "drone", gain: 0.6, play: (b) => (b.n % 2 ? [] : [{ beat: 0, midi: 58, len: 8, vel: 1 }]) },
    { inst: "bell", gain: 0.7, lead: true, play: sing("box") }, { inst: "cuckoo", gain: 0.7, lead: true, play: sing("cuckoo") },
    { inst: "pluck", gain: 0.6, on: (m) => (m.fires ? 1 : 0), play: figure("X...0...X...0.1.", 55, 0.3) },
    { inst: "bass", gain: 0.45, on: (m) => (m.fires ? 1 : 0), play: ground("0.......", 1.5) },
  ],
};

const joins = (from: number) => (m: { party: number; rest: boolean }) => (m.rest ? 0 : Math.max(0, Math.min(1, (m.party - from) * 4)));
/** The garden party, and the sprinkler dances with them. */
const party: Score = {
  ...celebration, bpm: 120, key: 4, opening: [0, 1, 0, 2],
  phrases: [
    { bars: 4, chords: UP_CHORDS, tunes: { lead: swing(UP), answer: swing(later(UP, 1, 3, 4, -12)), low: tune("E4 2 G4 2 E4 2 A4 2 F4 2 E4 2 G4 4") } },
    { bars: 4, chords: LOOK_CHORDS, tunes: { lead: swing(LOOK), low: tune("C5 4 B4 4 A4 4 G4 2 F4 2") } },
    { bars: 4, chords: ["C", "D", "F", "G"], tunes: { lead: jig("G5 1 E5 .5 G5 .5 C6 1.5 B5 .5 A5 1 Gb5 .5 A5 .5 D6 2 C6 .5 A5 .5 F5 1 A5 1 C6 1 B5 .5 A5 .5 G5 .5 D5 .5 G5 2"), low: tune("E4 4 Gb4 4 A4 4 D4 4") } },
  ],
  layers: [
    { inst: "drop", gain: 1, play: figure("X12312X12321", 67, 0.6) },
    { inst: "bass", gain: 0.8, on: (m) => (m.rest ? 0 : 1), play: ground("0..5..0..5..", 0.45) },
    { inst: "squeeze", gain: 0.55, on: (m) => (m.rest ? 0 : 1), play: figure(".00.00.00.00", 67, 0.2) }, { inst: "squeeze", gain: 0.5, on: (m) => (m.rest ? 0 : 1), play: figure(".11.11.11.11", 67, 0.2) },
    { inst: "frog", gain: 1, drum: true, play: drum("...7.....7.5", "...7..5..7.7") }, { inst: "sleigh", gain: 0.6, drum: true, on: joins(0.3), play: drum("5.35.35.35.3") },
    { inst: "whistle", gain: 1, lead: true, on: (m) => (m.rest ? 0 : 1), play: sing("lead") }, { inst: "bell", gain: 0.55, lead: true, play: sing("lead") }, { inst: "mallet", gain: 0.6, play: sing("answer") },
    { inst: "choirMaj", gain: 0.9, on: joins(0.25), play: hold(false) }, { inst: "choirMin", gain: 0.9, on: joins(0.25), play: hold(true) },
    { inst: "horn", gain: 0.75, on: joins(0.5), play: sing("low") }, { inst: "taiko", gain: 0.7, drum: true, on: joins(0.3), play: drum("8.....6..5..", "8.....6..567") },
  ],
};

/** Metres of each ribbon. */
const LONG = place.fires.map((f) => (f.way?.kind === "fuse" ? f.way.path.slice(1).reduce((n, p, i) => { const a = (f.way as { path: number[][] }).path[i]; return n + 16 * Math.acos(Math.min(1, a[0] * p[0] + a[1] * p[1] + a[2] * p[2])); }, 0) : 0));
const LAYERS = ["layerRibbon", "layerPaper", "layerBox"];
/** Seconds that the beam of the lamp wanders on the climb, and the last part in which it finds the ball. */
const WANDER = 4.2, FINDS = 1.2;

/** Fuses, the three layers of the present, and glass that bends a beam. */
const live: MakeLive = (v, player) => {
  let layers = [0, 0, 0], woke = false, shone = 0, lamp: [number, number, number] | null = null, gone = 9;
  const notes = (steps: number[], from: number, gap: number, gain = 1) => steps.forEach((n, i) => v.play("drop.79", { group: "reward", note: player.step(n) + 12, at: v.now + from + i * gap, gain }));
  return {
    step(s, dt) {
      // The fuse is heard all over the planet, and the nearer it comes to its end, the louder and higher it gets. Water makes it stop.
      let fuse = 0, k = 0;
      if (s.phase === "planet") for (const r of s.ribbons ?? []) {
        const f = r.front && s.fires.find((x) => x.source === r.fire && x.size > 0);
        if (!f || f.wet > 0.1) continue;
        const done = clamp01(r.burnt / (r.cut ?? LONG[r.fire])), near = 1 / (1 + (far(f.pos, s.rocket.pos) / 11) ** 2), g = mix(0.3, 0.75, done) + 0.5 * near;
        if (g > fuse) { fuse = g; k = done; }
      }
      const now = s.opening?.layers ?? [0, 0, 0], j = s.jet, top = now.findIndex((x) => x < 0.5);
      // A tool works on the top layer: flame runs along the ribbon, and a shot knocks.
      const by = top < 0 ? 0 : now[top] - layers[top];
      if (by > 0 && by < 0.4 && top === 0 && j.on && j.kind === "fire") { fuse = 0.9; k = 1; }
      else if (by > 0.0004 && !j.on && now[top] <= [0.02, 0.38, 0.1][top] && by > dt * 0.4 * [0.02, 0.38, 0.1][top]) v.play(top === 2 ? "landHit" : "puff", { group: "action", gain: 0.7, rate: top === 2 ? 1.2 : 0.8 });
      layers = [...now];
      v.bed("fuse", "world", fuse, 0.85 + 0.45 * k, 9000);

      // The jack-in-the-box jumps out when the fire is out, and calls.
      if (s.phase === "exit" && !woke) { woke = true; v.play("hoseBonk", { group: "action", rate: 1.45, at: v.now + 0.15 }); for (const [i, n] of [4, 2].entries()) v.play("cuckoo.76", { group: "reward", note: player.step(n), at: v.now + 0.35 + i * 0.25 }); }

      if (s.phase !== "climb") return;
      // The lamp on the climb speaks the language of the hose: the same tone climbs while its beam finds the ball.
      const l = s.things.find((t) => t.kind === "lamp" && t.aim);
      gone += dt;
      if (l) { const was = shone; shone += dt; lamp = l.pos; gone = 0; if (was < WANDER - FINDS && shone >= WANDER - FINDS) v.play("hoseLock", { group: "boss", gain: 0.6 }); } else shone = 0;
    },
    event(e, s) {
      switch (e.e) {
        case "layer":
          v.play(LAYERS[e.layer] ?? LAYERS[0], { group: "reward", rank: 5 });
          v.duck("music", 8, 1.8); v.duck("world", 5, 1.2);
          notes([[0, 2, 4], [0, 2, 4, 5], [0, 2, 4, 5, 7, 9]][e.layer] ?? [0, 2, 4], 1.15, 0.1);
          return true;
        case "knot": { const g = mix(0.45, 1, 1 / (1 + (far(e.pos, s.rocket.pos) / 9) ** 2)); v.play("flare", { group: "world", rate: 1.3, gain: g }); v.play("tock", { group: "action", rate: 0.7, gain: 2 * g }); return true; }
        case "ribbonWet": v.play("fuseWet", { group: "action", rank: 5 }); notes([2, 4], 0.25, 0.1, 0.9); return true;
        case "bent": // the plan has worked. Everybody else is quiet for a moment
          // In the fight the beam itself would cover the ring, and the sign of the beam makes all rewards quiet. So the beam ends early, and the ring speaks with the voice of the signs.
          v.quiet("hoseLaser", 0.16);
          v.play("bent", { group: s.phase === "climb" ? "reward" : "danger", rank: 6, rate: 2 ** ((player.key - 3) / 12), gain: 1.2 });
          v.duck("music", 12, 1.1); v.duck("world", 8, 0.8); v.duck("action", 5, 0.8);
          notes([0, 2, 4, 7], 0.12, 0.075, 1.3);
          if (s.phase === "climb") v.play("hoseLaser", { group: "action", gain: 0.35, rate: 1.2, at: v.now + 0.08 });
          return true;
        case "cut":
          if (!lamp || gone > 0.1 || far(lamp, e.pos) > 2) return false;
          v.play("ornamentHit", { group: "action", rate: 1.2 }); v.play("getOrnament", { group: "reward", gain: 1.2 }); notes([7, 5, 7, 9], 0.08, 0.07);
          return true;
        default: return false;
      }
    },
  };
};

export const green: PlaceSound = {
  place, live, planet, inside, party, bank,
  air: { planet: { sound: "rainAir", gain: 0.9, rate: 1, cut: 7000 }, inside: { sound: "wind", gain: 0.2, rate: 0.4, cut: 450 } },
};
