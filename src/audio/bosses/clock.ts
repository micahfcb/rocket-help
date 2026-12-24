import { clamp01 } from "../scale.ts";
import { clock as bank } from "../banks/clock.ts";
import type { BossSound, MakeLive } from "../kinds.ts";
import { drum, figure, ground, hold, sing, tune, type Score } from "../music/score.ts";

/** A gavotte for an old gentleman who is late: a bassoon with its nose in the air, and a hurry behind it that grows. No instrument here ticks. Ticks belong to the danger. */
const music: Score = {
  id: "clock", bpm: (m) => 116 + 7 * Math.max(0, m.stage), key: (m) => Math.max(0, m.stage), minor: false, opening: [0, 1, 0, 2],
  phrases: [
    { bars: 4, chords: ["C", "G", "Am", "D G"], tunes: { walk: tune("C4 1! E4 .5 G4 .5 E4 1 C4 1 B3 1! D4 .5 G4 .5 D4 1 B3 1 A3 1! C4 .5 E4 .5 A4 1 G4 .5 E4 .5 Gb4 1 D4 1 G4 1 - 1"), high: tune("- 2 G5 .5 E5 .5 G5 1 - 2 G5 .5 D5 .5 G5 1 - 2 E5 .5 C5 .5 E5 1 - 2 D5 .5 B4 .5 D5 1") } },
    { bars: 4, chords: ["F", "C", "Fm", "G"], tunes: { walk: tune("F4 1.5! E4 .5 D4 .5 C4 .5 A3 1 G3 1.5! C4 .5 E4 1 - 1 Ab3 1.5! C4 .5 F4 .5 Eb4 .5 Db4 .5 C4 .5 B3 1 D4 1 G3 1 - 1"), high: tune("C5 2 A4 2 G4 2 C5 2 C5 2 Ab4 2 B4 1 D5 1 G5 1 - 1") } },
    { bars: 4, chords: ["C", "Ab", "C", "G"], tunes: { walk: tune("C4 .5 - .5 C4 .5 - .5 C4 .5 D4 .5 E4 .5 C4 .5 Ab3 .5 - .5 Ab3 .5 - .5 Ab3 .5 Bb3 .5 C4 .5 Ab3 .5 C4 .5 - .5 E4 .5 - .5 G4 1! - 1 G3 .5 A3 .5 B3 .5 D4 .5 G4 1 - 1") } },
  ],
  layers: [
    { inst: "bassoon", gain: 1.1, lead: true, play: sing("walk") },
    { inst: "bass", gain: 0.8, play: ground("0.......5.......", 0.6) },
    { inst: "pluck", gain: 0.8, play: figure("....1.......1...", 62, 0.3) }, { inst: "pluck", gain: 0.8, play: figure("....2.......2...", 62, 0.3) },
    { inst: "bow", gain: 0.85, on: (m) => (m.stage >= 0 ? 1 : 0), play: figure("0...0.0.1...1.0.", 60, 0.22) },
    { inst: "taiko", gain: 0.9, drum: true, on: (m) => (m.stage >= 0 ? 1 : 0), play: drum("9.......6.......", "9.......6.....5.", "9.......6...5.67") },
    { inst: "horn", gain: 0.75, on: (m) => (m.stage >= 1 ? 1 : 0), play: sing("high", -12) }, { inst: "snare", gain: 0.5, drum: true, on: (m) => (m.stage >= 1 ? 1 : 0), play: drum("....6.......6.3.", "....6.......6.3.", "....6...3.4.5678") },
    { inst: "padMaj", gain: 0.45, on: (m) => (m.stage >= 2 ? 1 : 0), play: hold(false) }, { inst: "padMin", gain: 0.45, on: (m) => (m.stage >= 2 ? 1 : 0), play: hold(true) }, { inst: "tom", gain: 0.7, drum: true, on: (m) => (m.stage >= 2 ? 1 : 0), play: drum("......5...4...5.") },
  ],
};

/**
 * Copies of the picture (scene/cast/clock-pose.ts) and of the rules. A test compares them.
 * The danger is a count: tick, tick, tick, RING, and the foot. The ticks have equal distances, and the ring comes on the fourth beat, a little early. So a child with closed eyes knows the moment.
 */
export const SHOW = 2.4, TICKS = [0.1, 0.38, 0.66], RING = 0.9, THUD = 0.36, READY = 1.6, SHUTS = 0.95, STAMPS = [0.22, 0.4, 0.58];
export const FAREWELL = { bee: 1.1, land: 3.05, click: 3.1, yawn: 3.6, snore: 5 };
let shows = -1;

const live: MakeLive = (v, player) => {
  let act = "", t = 0, wrong = 0, beat = 0, tock = 0, race = 0, racing = -1;
  return {
    step(s, dt) {
      const b = s.boss;
      if (!b) return;
      const n = b.v, fresh = b.act !== act || b.t < t - 0.05, before = fresh ? -1 : t, passed = (at: number) => before < at && b.t >= at, pan = clamp01(0.5 + (b.pos[0] + (b.act === "idle" ? 0 : n.tx ?? 0)) / 28) - 0.5;
      const say = (name: string, gain = 1, rate = 1) => v.play(name, { group: "boss", gain, rate, pan });
      if (s.phase === "bossIntro" && !act) shows = -1;
      if (fresh) {
        if (b.act === "idle") { shows++; beat = 0.5; }
        // Water in the bells: the count stops, and so does the danger.
        if (act === "sign" && b.act !== "stomp") v.quiet("clockRing", 0.05);
      }

      // He is only a clock. But while he counts, and while he sleeps, nothing else ticks.
      if (b.act === "idle" || b.act === "hurt") { beat += dt; if (beat >= 1) { beat -= 1; tock ^= 1; v.play("clockTock", { group: "boss", rate: tock ? 1 : 0.84, pan }); } }

      if (b.act === "sign") {
        for (const [i, at] of TICKS.entries()) if (passed(at * b.len)) v.play("clockTick", { group: "danger", rate: [1, 1.19, 1.41][i], gain: 0.9 + 0.1 * i, pan });
        if (passed(RING * b.len)) v.play("clockRing", { group: "danger", pan });
      }
      // The foot ends the ring.
      if (b.act === "stomp" && passed(THUD * b.len - 0.05)) v.quiet("clockRing", 0.08);

      // Stuck. Little wheels whirr and his heart beats as long as the door is open: now!
      const door = b.act === "open" && b.t >= READY - 0.25 && b.t < b.len - SHUTS;
      v.bed("clockGears", "boss", door ? 1 : 0, s.jet.on ? 1.25 : 1);
      if (b.act === "open") {
        if (passed(0)) say("clockStuck", 1.15);
        if (passed(READY)) for (const [i, k] of [4, 7].entries()) v.play("bell.86", { group: "reward", note: player.step(k) + 12, at: v.now + i * 0.09, gain: 1.2 });
        for (let x = READY; x < b.len - SHUTS - 0.3; x += 0.74) if (passed(x)) say("clockHeart", 1.2);
        if (passed(b.len - SHUTS)) { say("clockTock", 2.6, 0.6); say("clockOh", 0.8, 1.15); }
      }

      if (b.act === "angry") {
        if (passed(0.05)) say("clockGrumble"); if (passed(1.3)) say("clockGrumble", 0.9, 1.12);
        for (const at of STAMPS) if (passed(at * b.len)) v.play("landHit", { group: "boss", gain: 0.8, rate: 0.75, pan });
      }
      const u = b.t / Math.max(0.1, b.len);
      v.bed("kettle", "boss", b.act === "angry" && u > 0.15 && u < 0.86 ? 0.45 : 0, 0.75 + 0.3 * u, 9000, "clockSteam");

      if (b.act === "idle" && !(n.wrong > 0)) {
        const round = Math.floor(b.t / SHOW), at = (x: number) => passed(round * SHOW + x);
        switch ((shows + round) % 3) {
          case 0: for (const x of [0.42, 0.84, 1.26, 1.68]) if (at(x)) v.play("landHit", { group: "boss", gain: 0.22, rate: 1.5, pan }); break; // his toes tap
          case 1: if (at(1)) say("clockOh"); break;
          default: if (at(0.35)) say("clockHm"); if (at(1.4)) v.play("bell.86", { group: "boss", note: player.step(4) + 12, gain: 0.6, pan });
        }
      }

      // A star: both hands race around, for 72 % of the 1.8 seconds.
      if ((n.wrong ?? 0) > wrong + 0.5) { racing = n.react === 5 ? 0 : -1; race = 0; if (n.react === 6 && b.act !== "stomp") say("clockPfff"); }
      if (racing >= 0) { racing += dt; race += dt; if (race > 0.17 - 0.1 * (racing / 1.3)) { race = 0; tock ^= 1; say("clockTock", 1.1, (tock ? 1.2 : 1) + 0.5 * racing); } if (racing > 1.3) racing = -1; }

      if (s.phase === "bossOut" && b.act === "out") {
        const F = FAREWELL, fly = b.t > F.bee && b.t < F.land ? Math.sin((Math.PI * (b.t - F.bee)) / (F.land - F.bee)) ** 0.5 : 0;
        // A tired bee looks for a bed. Click. Silence. And then he is the first clock in the world that sleeps in.
        v.bed("beePlane", "boss", fly, 0.95 + 0.12 * Math.sin(b.t * 5) - 0.12 * clamp01((b.t - F.bee) / 2), 4000, "clockBee");
        if (passed(F.click)) say("clockClick", 1.2);
        if (passed(F.yawn)) say("clockYawn", 1.1);
        for (const x of [F.snore, F.snore + 2.1]) if (passed(x)) say("clockSnore", 1);
      } else v.bed("beePlane", "boss", 0, 1, 4000, "clockBee");
      wrong = n.wrong ?? 0; act = b.act; t = b.t;
    },
    event(e) {
      switch (e.e) {
        case "gurgle": v.quiet("clockTick", 0.05); v.play("clockGurgle", { group: "boss", rank: 5, gain: 1.7 }); v.duck("music", 8, 1.6); return true;
        case "slip": v.play("clockSlip", { group: "boss", rank: 5, gain: 1.2 }); return true;
        default: return false;
      }
    },
  };
};

export const clock: BossSound = {
  bank, music, live,
  intro: { sound: "clockIntro", after: 0 },
  sign: () => null, // three ticks and a ring: see `live`
  attack: () => "clockStomp", attackLength: 1.1,
  open: {},
  hit: () => ["clockHurt"],
  // Too early at the door: the thing waits there, and only clicks. Star and water: see `live`.
  wrong: (tool, v) => (v.wrong > 0.5 ? { wheel: "clockGiggle", ornament: "clockHm", fire: "clockHot", land: "clockOh", star: null, water: null }[tool] : tool === "water" || tool === "fire" ? null : "clockClick"),
  out: "clockHeave", after: "clockSnore",
};
