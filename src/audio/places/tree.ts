import { tree as place } from "../../places/tree.ts";
import { lidOf } from "../../sim/lids.ts";
import { surfacePoint } from "../../sim/ground.ts";
import type { V3 } from "../../contract.ts";
import { tree as bank } from "../banks/tree.ts";
import type { MakeLive, PlaceSound } from "../kinds.ts";
import { LOOK, LOOK_CHORDS, UP, UP_CHORDS, later } from "../music/motif.ts";
import { celebration } from "../music/pieces.ts";
import { drops, drum, figure, ground, hold, sing, tune, type Layer, type Mood, type Note, type Score } from "../music/score.ts";
import { clamp01, far, mix, sideOf } from "../scale.ts";
import { JOKES, playJoke, type Friend } from "../jokes.ts";

/** The way home. A music box as large as a tree plays the tune of the whole journey, in the key of the first screen, with sleigh bells and a choir. But it burns, so below it everybody runs. */
const planet: Score = {
  id: "planet", bpm: (m) => 130 + 14 * Math.max(0, m.heat - 0.35), key: 2, minor: false, opening: [0, 1, 0, 2],
  phrases: [
    { bars: 4, chords: ["Am", "F", "C", "G"], tunes: { lead: tune("C5 .5 E5 1! D5 .5 G5 1! E5 .5 C6 .5! A5 .5 C6 1 A5 .5 F5 1 G5 .5 E5 1 D5 .5 C5 1! E5 1 G5 .5 A5 .5 B5 1.5! D6 .5 G5 2") } },
    { bars: 4, chords: ["F", "G", "Em", "Am"], tunes: { lead: tune("A5 1! F5 .5 A5 .5 C6 1! A5 1 B5 1! G5 .5 B5 .5 D6 1! B5 1 G5 1 E5 .5 G5 .5 B5 1! G5 .5 E5 .5 A5 2! E5 1 - 1") } },
    { bars: 4, chords: UP_CHORDS, tunes: { far: later(UP, 0, 0, 16, 0) } }, // the box alone, and the sleigh
  ],
  layers: [
    { inst: "carol", gain: 0.62, play: figure("0121.1210121.121", 67, 0.5) }, { inst: "carol", gain: 1.05, lead: true, on: (m) => (m.fires ? 1 : 0), play: sing("lead") }, { inst: "carol", gain: 0.8, play: sing("far") },
    { inst: "sleigh", gain: 1.1, drum: true, play: drum("7.4.6.4.7.4.6.45") },
    { inst: "bow", gain: 0.75, on: (m) => (m.fires ? 0.55 + 0.45 * m.heat : 0), play: figure("0.X.X.0X0.X.X.01", 57, 0.22) }, { inst: "bass", gain: 0.85, play: ground("0.....0.5...0...", 0.5) },
    { inst: "choirMaj", gain: 0.6, on: (m) => (m.fires ? 0.8 : 0.5), play: hold(false) }, { inst: "choirMin", gain: 0.6, on: (m) => (m.fires ? 0.8 : 0.5), play: hold(true) },
    { inst: "tom", gain: 0.65, drum: true, on: (m) => (m.fires ? 0.8 : 0), play: drum("8.....5.7...5...") }, { inst: "taiko", gain: 0.9, drum: true, on: (m) => (m.fires ? clamp01((m.heat - 0.2) * 3) : 0), play: drum("9..6..8.9..6..6.", "9..6..8.9..6.678") },
    { inst: "horn", gain: 0.5, on: (m) => (m.fires ? clamp01((m.heat - 0.45) * 3) : 0), play: figure("0.......1.......", 60, 1.4) },
  ],
};

/** In the ball. The box is very near and very slow, and the room of glass answers. */
const inside: Score = {
  id: "inside", bpm: 84, key: 2, minor: false, opening: [0, 1],
  phrases: [
    { bars: 4, chords: ["C", "Am", "F", "G"], tunes: { lead: tune("G5 1 E5 1 C5 1 E5 1 A5 1 E5 1 C5 2 A5 1 F5 1 C5 1 F5 1 G5 1.5 F5 .5 D5 2"), back: tune("- 3.5 G5 .5 - 3.5 A5 .5 - 3.5 C6 .5 - 3.5 B5 .5") } },
    { bars: 4, chords: ["Am", "Em", "F", "C"], tunes: { lead: tune("C6 1.5 B5 .5 A5 2 B5 1.5 A5 .5 G5 2 A5 1 G5 1 F5 1 A5 1 G5 3 - 1"), back: tune("- 3 E5 .5 A5 .5 - 3 E5 .5 G5 .5 - 3 F5 .5 A5 .5 - 3 E5 .5 G5 .5") } },
    { bars: 4, chords: ["Dm", "G", "C", "Am"], tunes: { lead: tune("F5 1 A5 1 D6 2 B5 1 G5 1 D5 2 E5 1 G5 1 C6 2 A5 2 E5 1 - 1"), back: tune("- 3.5 D6 .5 - 3.5 D6 .5 - 3.5 G5 .5 - 4") } },
  ],
  layers: [
    { inst: "carol", gain: 1, lead: true, play: sing("lead") }, { inst: "carol", gain: 0.5, play: sing("back") }, { inst: "bell", gain: 0.35, play: drops(0.12, 86, 5) },
    { inst: "padMaj", gain: 0.55, play: hold(false) }, { inst: "padMin", gain: 0.55, play: hold(true) },
    { inst: "bass", gain: 0.5, play: ground("0.......5.......", 1.6) }, { inst: "bow", gain: 0.55, on: (m) => (m.fires ? 1 : 0), play: figure("X...0...0...0...", 57, 0.4) }, { inst: "sleigh", gain: 0.5, drum: true, on: (m) => (m.fires ? 1 : 0), play: drum("5.......4.......") },
  ],
};

const FRIENDS = 11, BLOCK = 8;
/** The bar in which the last friend was missing. */
let missing = 0;
/**
 * A friend plays from its arrival on. All of them play together until two blocks later, and in each fourth block. Between them five of eleven play, and one of these leaves with each block of eight bars.
 * So nobody hears the same band twice in ten minutes, and there is always air in it.
 */
export function turnOf(i: number, count: number, m: Mood): boolean {
  if ((m.friends ?? 0) < FRIENDS) { missing = count; return true; }
  const block = Math.floor(count / BLOCK);
  return count - missing < 2 * BLOCK || block % 4 === 0 || (i * 3 + block * 5) % FRIENDS < 5;
}
const band = (i: number, inst: string, gain: number, play: Layer["play"], drums = false): Layer => ({ inst, gain, drum: drums, on: (m) => (!m.rest && (m.friends ?? 0) > i ? 1 : 0), play: (b) => (turnOf(i, b.count, b.mood) ? play(b) : []) });
/** Who sings the tune? Another friend each time, as soon as all are here. */
const solo = (n: number, shift: number): Layer["play"] => (b) => ((b.mood.friends ?? 0) >= FRIENDS && Math.floor(b.count / 4) % 5 === n ? sing("lead", shift)(b) : []);
const alone = (inst: string, n: number, shift: number, gain: number): Layer => ({ inst, gain, lead: true, on: (m) => (!m.rest && (m.friends ?? 0) >= FRIENDS ? 1 : 0), play: solo(n, shift) });
const boxes: Layer["play"] = (b) => { const list: Note[] = sing("lead")(b); return (b.mood.friends ?? 0) >= FRIENDS && Math.floor(b.count / 4) % 5 !== 4 ? list.map((x) => ({ ...x, vel: x.vel * 0.55 })) : list; };
const joins = (from: number) => (m: Mood) => (m.rest ? 0 : clamp01((m.party - from) * 4));

/** The last party. The same tune, and all who once fought against it play along. It goes on as long as a child wants to stay. */
const party: Score = {
  ...celebration, bpm: 112, key: 2, opening: [0, 1, 0, 2],
  phrases: [
    { bars: 4, chords: UP_CHORDS, tunes: { lead: UP, answer: later(UP, 1, 3, 4, -12) } },
    { bars: 4, chords: LOOK_CHORDS, tunes: { lead: LOOK, answer: tune("- 2 C5 1 A4 1 - 2 B4 1 G4 1 - 2 A4 1 F4 1 - 2 B4 1 D5 1") } },
    { bars: 4, chords: ["C", "Bb", "F", "C"], tunes: { lead: tune("G5 .5 E5 .5 C5 .5 E5 .5 G5 2 F5 .5 D5 .5 Bb4 .5 D5 .5 F5 2 A5 .5 F5 .5 C5 .5 F5 .5 A5 1.5 F5 .5 G5 3 - 1"), answer: tune("- 3 C5 .5 E5 .5 - 3 D5 .5 F5 .5 - 3 C5 .5 A4 .5 - 4") } },
    { bars: 4, chords: ["Am", "Em", "F", "G"], tunes: { lead: tune("E5 1.5 D5 .5 C5 1 E5 1 G5 1.5 E5 .5 B4 2 A4 .5 C5 .5 F5 1 E5 1 C5 1 D5 2 G5 1 - 1"), answer: tune("- 2 A4 .5 C5 .5 E5 1 - 2 G4 .5 B4 .5 E5 1 - 4 - 2 B4 1 D5 1") } },
    { bars: 4, chords: ["F", "G", "Em Am", "F G"], tunes: { lead: tune("A5 1 A5 .5 G5 .5 F5 2 B5 1 B5 .5 A5 .5 G5 2 G5 1 E5 1 A5 1 E5 1 F5 1 A5 1 G5 2") } },
    { bars: 4, chords: ["C", "C", "F", "G"], tunes: { answer: tune("- 1 G4 1 C5 1 E5 1 - 1 G4 1 C5 1 G5 1 - 1 A4 1 C5 1 F5 1 - 1 B4 1 D5 1 G5 1") } }, // nobody sings, everybody dances
    { bars: 4, chords: ["Dm", "G", "C", "Am"], tunes: { lead: tune("F5 .5 E5 .5 D5 1 A5 2 G5 .5 F5 .5 D5 1 B5 2 C6 1.5 B5 .5 G5 1 E5 1 A5 2 E5 1 - 1"), answer: tune("- 2 D5 1 F5 1 - 4 - 2 C5 1 G4 1 - 4") } },
  ],
  layers: [
    { inst: "sleigh", gain: 1, drum: true, on: (m) => (m.rest ? 0.45 : 1), play: drum("7.4.7.45") }, { inst: "carol", gain: 0.6, play: figure("01212121", 67, 0.7) }, { inst: "carol", gain: 1.05, lead: true, play: boxes },
    { inst: "bass", gain: 0.75, on: (m) => (m.rest ? 0 : 1), play: ground("0...5...", 0.8) }, { inst: "taiko", gain: 0.5, drum: true, on: joins(0.3), play: drum("8.......5.......", "8.......5...4...") },
    { inst: "choirMaj", gain: 0.65, on: joins(0.25), play: hold(false) }, { inst: "choirMin", gain: 0.65, on: joins(0.25), play: hold(true) },
    // In the order of the planets, each with the instrument of its own fight.
    band(0, "reed", 0.8, figure("..0.....0.......", 55, 0.25)), band(1, "honk", 0.75, figure("......0.......1.", 62, 0.25)), band(2, "diva", 0.7, figure("0...............", 76, 1.1)), band(3, "hosehorn", 0.8, figure("0.....0.........", 57, 0.35)),
    band(4, "ivory", 0.75, figure("..1.2...1.2.3...", 81, 0.2)), band(5, "bassoon", 0.9, figure("0.......a.....a.", 48, 0.4)), band(6, "organ", 0.6, figure("....0.......0...", 72, 0.3)), band(7, "kazoo", 0.7, sing("answer")),
    band(8, "wah", 0.75, figure("..........1.0...", 69, 0.35)), band(9, "beep", 0.6, figure("............0.0.", 79, 0.2)), band(10, "strum", 0.85, figure("0..0..1.....0...", 57, 0.3)),
    alone("kazoo", 0, -12, 0.95), alone("wah", 1, -12, 0.95), alone("beep", 2, 0, 0.75), alone("diva", 3, -12, 0.85),
  ],
};

/** 1 beside the rocket, still clear at a fire that one can see, and little behind the planet. */
const near = (d: number) => 1 / (1 + (d / 16) ** 3);
/** Metres of the garland, as in places/green.ts. */
const LONG = place.fires.map((f) => (f.way?.kind === "fuse" ? f.way.path.slice(1).reduce((n, p, i) => { const a = (f.way as { path: number[][] }).path[i]; return n + 16 * Math.acos(Math.min(1, a[0] * p[0] + a[1] * p[1] + a[2] * p[2])); }, 0) : 1));
/** The instrument with which each friend says that it is here, and its note. */
const HELLO: [string, number][] = [["reed.55", 55], ["honk.60", 60], ["diva.70", 72], ["hosehorn.58", 57], ["ivory.82", 84], ["bassoon.48", 48], ["organ.72", 72], ["kazoo.70", 69], ["wah.70", 69], ["beep.76", 76], ["strum.52", 57]];

/** Only what is real makes a sound. A picture in a mirror is silent. */
const live: MakeLive = (v, player) => {
  const jokes = new Map<number, number>(), sniffs = new Map<number, number>();
  let nextDrop = 0, calm = 0, shown = -1, turned = false;
  const notes = (steps: number[], from: number, gap: number, gain = 1, pan = 0) => steps.forEach((n, i) => v.play("carol.76", { group: "reward", note: player.step(n), at: v.now + from + i * gap, gain, ...(pan && { pan }) }));
  const laugh = (at: number, pan = 0) => v.play("glassLaugh", { group: "reward", rank: 5, at: v.now + at, pan });
  const friendAt = (i: number): V3 => surfacePoint(place, place.friends![i]);
  return {
    step(s, dt, time) {
      const r = s.rocket.pos, here = s.phase === "planet" || s.phase === "inside";
      // The real one crackles from its own side, as long as a mirror shows it too.
      let real: V3 | null = null, g = 0;
      if (here) for (const f of s.fires) if (f.size > 0 && (s.phase === "inside" || place.mirrors!.some((m) => m.fire === f.source))) { const n = near(far(f.pos, r)); if (n > g) { g = n; real = f.pos; } }
      v.bed("fireSmall", "action", real ? 1.1 * g : 0, 1.12, 14000, "realFire", real ? sideOf(s, real) : 0);

      // Five balls, and one trembles. With each sign more clearly.
      let ball: V3 | null = null, how = 0;
      const q = s.phase === "planet" ? s.lids : undefined;
      if (q?.signs && q.all[q.hot].open === 0) { ball = lidOf(place, q.hot).pos; how = near(0.8 * far(ball, r)) * [0, 1.1, 1.7, 1.6][q.signs]; if (time > calm) { calm = time + 0.25; v.duck("music", 3 + q.signs, 0.4); } }
      if (s.phase === "climb") for (const t of s.things) if (t.kind === "mirrorball" && t.alert > 0 && !((t.lit ?? 0) >= 1) && Math.abs(t.pos[1] - r[1]) < 20) { ball = t.pos; how = 1.1 * t.alert; }
      v.bed("glassFire", "action", ball ? how : 0, 1 + 0.12 * (q ? q.all[q.hot].soft : 0), 14000, "glassFire", ball ? sideOf(s, ball) : 0);
      if (ball && q?.signs === 3 && time > nextDrop) { v.play("snowDrop", { group: "action", gain: 1.3 * how, rate: 0.92 + 0.16 * Math.random(), pan: sideOf(s, ball) }); nextDrop = time + 0.42 + 0.2 * Math.random(); }

      // Two guests from other planets float by on the climb. The puffball breathes in, and the kazoo of the boot says it.
      if (s.phase === "climb") for (const t of s.things) if (t.kind === "puffball") {
        const was = sniffs.get(t.id) ?? 0; for (const [i, at] of [0.1, 0.5].entries()) if (was < at && t.alert >= at) v.play("kazoo.70", { group: "world", note: player.step(i), length: 0.3, fadeOut: 0.1, gain: 0.6 * near(0.8 * far(t.pos, r)), pan: sideOf(s, t.pos) });
        sniffs.set(t.id, Math.max(was, t.alert));
      }

      // Fire runs along the garland, higher and higher.
      let run: V3 | null = null, k = 0;
      if (s.phase === "planet") for (const x of s.ribbons ?? []) { const f = x.front && s.fires.find((y) => y.source === x.fire && y.size > 0); if (f && f.wet <= 0.1) { run = f.pos; k = clamp01(x.burnt / (x.cut ?? LONG[x.fire])); } }
      v.bed("ribbonFire", "world", run ? mix(0.25, 0.65, k) + 0.5 * near(far(run, r)) : 0, 0.9 + 0.4 * k, 9000, "garland", run ? sideOf(s, run) : 0);
      if (s.phase === "exit" && !turned) { turned = true; v.duck("world", 5, 1.5); }

      const f = s.friends;
      if (shown < 0) shown = f?.shown ?? 0; // the party goes on in the next phase, and nobody arrives twice
      if (f && f.shown > shown) for (let i = shown; i < f.shown; i++) { const [name, m] = HELLO[i]; for (const j of [0, 1]) v.play(name, { group: "reward", note: player.tone(m), at: v.now + 0.02 + 0.13 * j, gain: 1.1 + 0.3 * j, length: 0.3, fadeOut: 0.08, pan: sideOf(s, friendAt(i)) }); }
      shown = f?.shown ?? 0;
      for (const [i, t] of jokes) {
        const pan = sideOf(s, friendAt(i));
        playJoke(i as Friend, t, t + dt, v, player, pan);
        if (t + dt > JOKES[i].len) jokes.delete(i); else jokes.set(i, t + dt);
      }
    },
    event(e, s) {
      switch (e.e) {
        case "mirrorRing": v.play("glassRing", { group: "action", pan: sideOf(s, e.pos) }); return true;
        case "mirrorWet": v.play("glassWet", { group: "action", rank: 5, pan: sideOf(s, e.pos) }); v.play("glassRing", { group: "action", at: v.now + 0.35, gain: 0.55, rate: 0.84, pan: sideOf(s, e.pos) }); return true;
        case "mirrorBack": v.play("glassRing", { group: "world", gain: 0.45 * near(far(e.pos, s.rocket.pos)), rate: 1.25, pan: sideOf(s, e.pos) }); return true;
        case "knot": v.play("lampPop", { group: "action", gain: 0.5 + 0.7 * near(far(e.pos, s.rocket.pos)), pan: sideOf(s, e.pos) }); return true;
        case "ribbonWet": v.play("glassHiss", { group: "action", rank: 5, rate: 1.2, pan: sideOf(s, e.pos) }); notes([2, 4], 0.25, 0.1); return true;
        case "balls": for (const [i, n] of [0, 2, 4, 5, 7].entries()) v.play("carol.76", { group: "reward", rank: 5, note: player.step(n), at: v.now + 0.9 + 0.17 * i, gain: 1.7, pan: (i - 2) * 0.3 }); v.duck("music", 7, 1.9); return true;
        case "sign": v.play("carol.64", { group: "action", rank: 5, note: player.step(5 - 2 * e.n) - 12, at: v.now + (e.n === 1 ? 2 : 0), gain: 1.8, pan: sideOf(s, e.pos) }); return true;
        case "steam":
          if (e.hot) { v.play("glassHiss", { group: "action", rank: 5, gain: 1.2, pan: sideOf(s, e.pos) }); v.duck("music", 8, 1); notes([4, 7], 0.3, 0.1, 1.4, sideOf(s, e.pos)); }
          else { v.play("glassRing", { group: "action", pan: sideOf(s, e.pos) }); laugh(0.3, sideOf(s, e.pos)); }
          return true;
        case "lid": case "ball": {
          const right = e.e === "ball" ? e.right : e.who < 0, pan = sideOf(s, e.pos);
          v.duck("music", 8, 1.1);
          if (!right) { v.play("glassRing", { group: "reward", rank: 5, pan }); laugh(0.28, pan); notes([2, 4], 0.95, 0.1, 1, pan); return true; }
          v.play("glassHiss", { group: "action", rank: 5, pan }); v.play("glassRing", { group: "reward", rate: 1.19, gain: 0.8, pan }); notes([0, 2, 4, 5, 7], 0.15, 0.09, 1.5, pan);
          return true;
        }
        case "puff": v.play("bootSneeze", { group: "world", gain: 0.9 * near(0.8 * far(e.pos, s.rocket.pos)), rate: 1.7, pan: sideOf(s, e.pos) }); return true;
        case "beam": v.play("glassRing", { group: "reward", rank: 5, gain: 0.8, rate: 1.19, pan: sideOf(s, e.pos) }); notes([0, 2, 4, 7], 0.12, 0.09, 1.5, sideOf(s, e.pos)); v.duck("music", 6, 0.8); return true; // the buoy is lit
        case "turn": v.play("ballTurn", { group: "action", rank: 5, gain: 1.1 }); v.duck("music", 5, 2.3); return true;
        case "flower":
          v.quiet("lastOut", 0.7); v.play("flower", { group: "reward", rank: 6, gain: 1.15 }); for (const i of [0, 1, 2, 3, 4, 5, 6]) v.play("carol.76", { group: "reward", rank: 5, note: player.step(i), at: v.now + 0.9 + 0.17 * i, gain: 1.3 });
          return true;
        case "friend": {
          const i = e.friend;
          // The same as in the picture: nobody begins again in the middle of a joke, and at red everybody stands still.
          if (jokes.has(i) || ([...jokes].some(([n, t]) => n === 9 && t > 0.5 && t < 2.5) && i !== 9)) return true;
          jokes.set(i, 0); return true;
        }
        default: return false;
      }
    },
  };
};

export const tree: PlaceSound = {
  place, live, planet, inside, party, bank,
  air: { planet: { sound: "treeAir", gain: 1.1, rate: 1, cut: 8000 }, inside: { sound: "treeAir", gain: 0.5, rate: 1.15, cut: 6000 } },
};
