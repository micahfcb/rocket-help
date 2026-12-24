import { umbrella as bank } from "../banks/umbrella.ts";
import type { BossSound, MakeLive } from "../kinds.ts";
import { drum, figure, ground, hold, sing, swing, tune, type Score } from "../music/score.ts";
import { clamp01, mix } from "../scale.ts";

/** The organ of an old pier plays a proud little gallop. With every stage somebody turns its handle faster. */
const music: Score = {
  id: "umbrella", bpm: (m) => 121 + 7 * Math.max(0, m.stage), key: (m) => 5 + Math.max(0, m.stage), minor: false, opening: [0, 1, 0, 2],
  phrases: [
    { bars: 4, chords: ["C", "Am", "Dm", "G"], tunes: { walk: swing(tune("G4 .5 Gb4 .5 G4 1! E4 1 C5 1 B4 .5 A4 .5 E4 1 A4 1! - 1 F4 .5 E4 .5 F4 1! D4 1 A4 1 G4 .5 F4 .5 D4 1 B3 1 - 1")), high: tune("- 2 E5 1 G5 1 - 2 C5 1 E5 1 - 2 D5 1 F5 1 - 2 B4 1 D5 1") } },
    { bars: 4, chords: ["F", "C", "D", "G"], tunes: { walk: swing(tune("A4 1! C5 .5 A4 .5 F4 1 A4 1 G4 1! C5 .5 G4 .5 E4 1 - 1 Gb4 1! A4 .5 Gb4 .5 D4 1 Gb4 1 G4 .5 A4 .5 B4 .5 C5 .5 D5 1! - 1")), high: tune("C5 2 F5 2 E5 2 G5 2 D5 2 A5 2 G5 2 - 2") } },
    { bars: 4, chords: ["C", "Db", "C", "G"], tunes: { walk: swing(tune("C5 .5 - .5 G4 .5 - .5 E4 .5 G4 .5 C5 1 Db5 .5 - .5 Ab4 .5 - .5 F4 .5 Ab4 .5 Db5 1 C5 .5 - .5 G4 .5 - .5 E4 .5 G4 .5 C5 1 B4 1 G4 1 D4 1 - 1")) } },
  ],
  layers: [
    { inst: "organ", gain: 1.1, lead: true, play: sing("walk") },
    { inst: "organ", gain: 0.5, play: figure("...0.....0..", 60, 0.35) }, { inst: "organ", gain: 0.5, play: figure("...1.....1..", 60, 0.35) },
    { inst: "bass", gain: 0.85, play: ground("0..5..0..5..", 0.4) },
    { inst: "shaker", gain: 0.7, drum: true, play: drum("..34....35..") },
    { inst: "taiko", gain: 0.85, drum: true, on: (m) => (m.stage >= 0 ? 1 : 0), play: drum("9....46.....", "9....46..5..", "9..5.46..567") },
    { inst: "whistle", gain: 0.7, on: (m) => (m.stage >= 1 ? 1 : 0), play: sing("high") }, { inst: "snare", gain: 0.5, drum: true, on: (m) => (m.stage >= 1 ? 1 : 0), play: drum("...6..3..6.3", "...6..3..6.3", "...6.3456678") },
    { inst: "padMaj", gain: 0.45, on: (m) => (m.stage >= 2 ? 1 : 0), play: hold(false) }, { inst: "padMin", gain: 0.45, on: (m) => (m.stage >= 2 ? 1 : 0), play: hold(true) }, { inst: "tom", gain: 0.7, drum: true, on: (m) => (m.stage >= 2 ? 1 : 0), play: drum("...4.5...5.4") },
  ],
};

/**
 * Copies of the picture (scene/cast/umbrella-pose.ts) and of the rules. A test compares them.
 * The danger has four parts with one order: "zip", a long lick around the lips, "ting" when the place is chosen, a tremble. And then the tongue. A child with closed eyes flies at "ting".
 */
export const SHOW = 2.4, ZIP = 0.1, LICKS = [0.16, 0.56], AIM = 0.62, TREMBLE = 0.84, SLAP = 0.3, REEL = 0.52, TUG = 1.3, POP = 0.55, RASPBERRY = 0.52;
export const FAREWELL = { slip: 1.15, peek: 3.1, love: 4.3 };
/** Each pull starts here in the act "stuck", and then every TUG seconds. It snaps back 0.81 s later. */
export const PULL = 0.75;
let shows = -1;

const live: MakeLive = (v, player) => {
  let act = "", t = 0, wrong = 0, giggle = 0, done = 0, first = true;
  return {
    step(s, dt) {
      const b = s.boss;
      if (!b) return;
      if (first) { first = false; if (s.phase === "bossIntro") shows = -1; else v.quiet("umbIntro", 0.15); }
      const n = b.v, fresh = b.act !== act || b.t < t - 0.05, before = fresh ? -1 : t, passed = (at: number) => before < at && b.t >= at, was = act, tongue = b.act === "sign" || b.act === "lick" || b.act === "stuck";
      const pan = tongue ? clamp01(0.5 + (n.tx ?? 0) / 28) - 0.5 : 0, say = (name: string, gain = 1, rate = 1) => v.play(name, { group: "boss", gain, rate, pan });
      if (fresh) {
        if (b.act === "idle") shows++;
        if (was === "stuck") v.quiet("umbPull", 0.06);
        // Free again: the tongue rolls in, and the mouth is shut.
        if ((was === "stuck" || was === "tickled") && b.act === "idle") { say("umbToot", 1, 0.8); v.play("umbSmack", { group: "boss", at: v.now + 0.34 }); }
        if (b.act !== "sign" && b.act !== "lick") v.quiet("umbTremble", 0.03);
      }

      if (b.act === "sign") {
        const sign = (name: string, rate = 1, gain = 1) => v.play(name, { group: "danger", rate, gain, pan });
        if (passed(ZIP * b.len)) sign("umbZip");
        if (passed(LICKS[0] * b.len)) sign("umbLick", Math.min(1.5, 1 / ((LICKS[1] - LICKS[0]) * b.len)));
        if (passed(AIM * b.len)) sign("umbLock");
        if (passed(TREMBLE * b.len)) sign("umbTremble", 0.42 / ((1 - TREMBLE) * b.len));
      }
      if (b.act === "lick" && passed(REEL * b.len)) say("umbReel");

      const k = b.act === "shield" ? clamp01(b.t / 0.3) * clamp01((b.len - b.t) / 0.3) : 0;
      if (b.act === "shield") { if (passed(0.08)) say("umbOpen"); if (passed(b.len - 0.28)) say("umbFlap", 1.2, 0.85); }
      v.bed("umbWhirr", "boss", Math.max(k, s.phase === "bossOut" && b.t > FAREWELL.slip ? 0.5 : 0), 0.85 + 0.35 * k, 6000);

      if (b.act === "stuck") for (let at = PULL; at < b.len - 0.95; at += TUG) if (passed(at)) say("umbPull");
      // The better it works, the higher it laughs, and four notes count how much is done.
      if (b.act === "tickled") {
        giggle -= dt;
        if (fresh || giggle <= 0) { say("umbGiggle", 1.15, 0.94 + 0.2 * (n.tickle ?? 0) + 0.06 * Math.random()); giggle = 0.6; }
        const q = Math.floor((n.tickle ?? 0) * 4); if (q > done && q < 4) v.play("mallet.72", { group: "reward", note: player.step(q * 2), gain: 1.3 });
      }
      done = Math.floor((n.tickle ?? 0) * 4);

      if (b.act === "hurt") {
        if (fresh) say("umbGiggle", 1.2, 1.22);
        if (passed(POP)) { say(["umbPing", "umbRip", "umbWhoomp"][Math.min(2, Math.max(0, b.stage - 1))], 1.3); }
        if (passed(POP + 0.45)) say("umbOh", 1, 1.1);
        if (passed(1.8)) say(b.stage >= 3 ? "umbWhoomp" : "umbFlap", 0.8, 1.25);
      }
      if (b.act === "angry") {
        for (const at of [0.17, 0.5, 0.84]) if (passed(at)) say("umbFlap", 1.3, 0.9 + 0.2 * at);
        if (passed(RASPBERRY * b.len - 0.17)) say("umbRasp");
      }

      if (b.act === "idle" && !(n.wrong > 0)) {
        const round = Math.floor(b.t / SHOW), at = (x: number) => passed(round * SHOW + x);
        switch ((shows + round) % 3) {
          case 0: if (at(0.45)) say("umbTwirl"); break;
          case 1: if (at(0.1)) say("umbToot"); if (at(1.05)) say("umbToot", 0.8, 0.8); if (at(1.7)) say("umbSmack"); break;
          default: if (at(0.8)) say("umbOh", 0.7, 0.85);
        }
      }
      // Water in the face: it shakes itself like a wet dog. Warm feet: it fans itself.
      if ((n.wrong ?? 0) > wrong + 0.5) { if (n.react === 6 && act !== "lick") v.play("umbTwirl", { group: "boss", at: v.now + 0.5, rate: 1.3 }); if (n.react === 3) for (let i = 0; i < 4; i++) v.play("umbFlap", { group: "boss", at: v.now + 0.2 + i * 0.21, rate: mix(0.9, 1.2, i / 3) }); }
      wrong = n.wrong ?? 0;

      if (s.phase === "bossOut" && b.act === "out") {
        if (passed(FAREWELL.peek)) say("umbOh", 1, 1.15);
        if (passed(FAREWELL.love)) say("umbWhee", 1.1); if (passed(FAREWELL.love + 1.9)) say("umbWhee", 0.7, 1.12);
      }
      act = b.act; t = b.t;
    },
    event(e, s) {
      switch (e.e) {
        case "stick":
          v.play("umbStick", { group: "boss", rank: 5, gain: 1.1 }); v.duck("music", 7, 1);
          if (e.what === 1) v.play("landHit", { group: "boss", rate: 1.15 }); else if (e.what === 2) v.play("bell.74", { group: "boss", note: player.step(4), gain: 1 }); else v.play("glug", { group: "boss", gain: 1.2, rate: 0.7 });
          // Now! Its soft inside is open.
          if (s.phase === "boss") for (const [i, n] of [4, 7].entries()) v.play("bell.86", { group: "reward", note: player.step(n) + 12, at: v.now + 0.42 + i * 0.09, gain: 1.2 });
          return true;
        case "slip": v.play("umbSlip", { group: "boss", rank: 5, gain: 1.2 }); return true;
        default: return false;
      }
    },
  };
};

export const umbrella: BossSound = {
  bank, music, live,
  intro: { sound: "umbIntro", after: 0 },
  sign: () => null, // four parts, see `live`
  attack: () => "umbSlap", attackLength: 1.3,
  open: {},
  hit: () => [], // it laughs first, and at 0.55 s something gives way
  wrong: (tool, v) => (v.wrong > 0.5 ? { wheel: "umbTwirl", ornament: "umbBrr", fire: "umbOh", land: "umbOh", star: "umbGiggle", water: null }[tool] : null),
  out: "umbGust", after: "umbWhee",
};
