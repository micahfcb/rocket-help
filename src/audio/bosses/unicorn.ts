import { unicorn as bank } from "../banks/unicorn.ts";
import { drum, figure, ground, hold, sing, tune, type Score } from "../music/score.ts";
import type { BossSound, MakeLive } from "../kinds.ts";
import { clamp01 } from "../scale.ts";

/** A tango for a star: she sings her own praise over sharp strings, and the orchestra follows her every step. */
const music: Score = {
  id: "unicorn", bpm: (m) => 118 + 6 * Math.max(0, m.stage), key: (m) => 1 + Math.max(0, m.stage), minor: true, opening: [0, 1, 0, 2],
  phrases: [
    { bars: 4, chords: ["Cm", "G", "G", "Cm"], tunes: { diva: tune("G4 1.5 Ab4 .5 G4 .5 Eb5 1.5! D5 1.5 C5 .5 B4 2 F5 1.5 Eb5 .5 D5 .5 Ab4 1.5 G4 .5 B4 .5 C5 2 - 1") } },
    { bars: 4, chords: ["Fm", "Cm", "G", "Cm"], tunes: { diva: tune("C5 1 Db5 .5 C5 .5 F5 2! Eb5 1 D5 .5 Eb5 .5 G5 2! F5 .5 Eb5 .5 D5 .5 C5 .5 B4 1 D5 1 C5 2 - 2"), horn: tune("- 12 G4 .5 Ab4 .5 A4 .5 B4 .5 C5 2") } },
    { bars: 4, chords: ["Ab", "Eb", "Fm", "G"], tunes: { horn: tune("Eb5 1.5 C5 .5 Ab4 2 G5 1.5 Eb5 .5 Bb4 2 Ab5 1 G5 .5 F5 .5 Eb5 1 D5 1 D5 .5 Eb5 .5 D5 .5 C5 .5 B4 2") } },
  ],
  layers: [
    { inst: "bow", gain: 1.05, play: figure("X...0...0...0.01", 57, 0.3) },
    { inst: "bass", gain: 0.9, play: ground("0..0.05.", 0.5) },
    { inst: "pluck", gain: 0.7, play: figure("..1...2...1...2.", 66, 0.4) },
    { inst: "diva", gain: 0.85, lead: true, play: sing("diva") },
    { inst: "horn", gain: 0.85, lead: true, on: (m) => (m.stage >= 0 ? 1 : 0), play: sing("horn") },
    { inst: "taiko", gain: 0.95, drum: true, on: (m) => (m.stage >= 0 ? 1 : 0), play: drum("9...6...7...6...", "9...6...7...6.67") },
    { inst: "snare", gain: 0.6, drum: true, on: (m) => (m.stage >= 0 ? 1 : 0), play: drum("..............56", "..............56", "5.5.5.5.5.556789") },
    { inst: "bow", gain: 0.8, on: (m) => (m.stage >= 1 ? 1 : 0), play: figure("2.1.2.1.2.1.2.3.", 60, 0.22) },
    { inst: "padMin", gain: 0.45, on: (m) => (m.stage >= 1 ? 1 : 0), play: hold(true) },
    { inst: "shaker", gain: 0.8, drum: true, on: (m) => (m.stage >= 2 ? 1 : 0), play: drum("6353635363536353") },
  ],
};

/** The wheels in the air, the wet wings, the curtain, and the lamp that water puts out. */
const live: MakeLive = (v, player) => {
  let act = "", t = 0, hide = 0, dim = 0, left = new Map<number, number>();
  return {
    step(s, dt) {
      const b = s.boss;
      if (!b) return;
      const n = b.v, fresh = b.act !== act || b.t < t, before = fresh ? -1 : t, passed = (at: number) => before < at && b.t >= at;
      let fire = 0, glitter = 0, hiss = 0, side = 0;
      const now = new Map<number, number>();
      for (const w of s.shots) if (w.kind === "rainbow") {
        // It comes: louder and higher, until it is here or out.
        const near = clamp01(1 + w.pos[2] / 11), still = w.left ?? 1;
        if (w.fake) glitter = Math.max(glitter, 0.4 + 0.6 * near); else if (near * still > fire) { fire = (0.25 + 0.95 * near) * (0.3 + 0.7 * still); side = near; }
        if ((left.get(w.id) ?? still) > still) hiss = 1;
        now.set(w.id, still);
      }
      left = now;
      v.bed("rainbowFire", "action", fire * 1.2, 0.8 + 0.45 * side);
      v.bed("sparkle", "boss", glitter * 1.3);
      v.bed("rootHiss", "action", hiss, 1.05, 11000, "wheelHiss");
      // Water on the horn: the note of the lamp climbs until it goes out.
      const works = b.act === "perch" && n.dim > dim;
      v.bed("kettle", "action", works ? 0.5 + 0.7 * n.dim : 0, 2 ** ((player.key - 12 * (1 - n.dim)) / 12), 16000, "hornSteam");
      if (works) v.bed("rootBody", "action", 0.8, 0.9 + 0.4 * n.dim, 16000, "hornHiss"); else v.bed("rootBody", "action", 0, 1, 16000, "hornHiss");

      if (b.act === "perch") {
        for (let at = 0.65; at < b.len - 1.3; at += 1.7) if (passed(at)) v.play("wingFlop", { group: "boss" });
        if (b.len - b.t <= 0.95 && b.len - (b.t - dt) > 0.95) v.play("wingShake", { group: "boss" });
      }
      if (n.hide > 0.1 && hide <= 0.1) v.play("wingsClose", { group: "boss" }); else if (n.hide < 0.6 && hide >= 0.6) v.play("wingsClose", { group: "boss", rate: 1.3, gain: 0.7 });
      hide = n.hide; dim = n.dim; act = b.act; t = b.t;
    },
    event(e) {
      if (e.e !== "meet") return false;
      v.play("rainbowPuff", { group: "reward", rank: 5, rate: 2 ** (player.key / 12) });
      v.play("wingFlop", { group: "boss", at: v.now + 0.35 }); // the spray lands on the wings
      return true;
    },
  };
};

export const unicorn: BossSound = {
  bank, music, live,
  intro: { sound: "uniIntro", after: 0 },
  signLength: (what) => (what === "fake" ? 2.4 : 3),
  sign: (what) => (what === "fake" ? "hornFake" : "hornSign"),
  attack: (what) => (what === "fake" ? "wheelFake" : "wheelBlow"),
  open: { sound: "perchLand" },
  hit: (stage) => ["bandOut", `uniOw${Math.min(3, Math.max(1, stage))}`],
  wrong: (tool) => (tool === "water" ? null : tool === "ornament" ? "uniOoh" : tool === "star" ? "uniScream" : tool === "fire" ? "wingFlop" : "wrong"),
  out: "uniOut",
};
