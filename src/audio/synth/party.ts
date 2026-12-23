import { band, between, fade, gain, geo, high, hit, hz, level, lin, mix, modes, noise, patter, put, room, silence, sine, swell, voice, type Rng, type Sig } from "./dsp.ts";
import type { Recipe } from "./recipe.ts";

const paper = (s: number, r: Rng, amp: (t: number) => number) => mix(s, [patter(s, r, 420, 2200, 7500, 0.006, amp), 1.5], [gain(band(noise(s, r), 3400, 0.8), (t) => amp(t) * 0.12), 1]);
const chime = (m: number, r: Rng, s = 1.2) => modes(s, hz(m), [[1, 1, s * 0.9], [2.0, 0.25, s * 0.6], [2.76, 0.28, s * 0.35], [5.4, 0.1, s * 0.15]], r);

/** Children shout without words. Each has an own size, start and tune, so it is a crowd and not a choir. */
function kids(r: Rng, s: number, count: number, kind: "yay" | "whee" | "ooh"): Sig {
  const o = silence(s);
  for (let k = 0; k < count; k++) {
    const f = between(r, 290, 470), start = r() * 0.22, d = between(r, 0.65, 1) * (s - 0.35), size = between(r, 1.2, 1.42);
    const v = kind === "yay"
      ? voice(d, geo([0, f * 0.85], [0.16, f * 1.3], [d * 0.6, f * 1.22], [d, f * 0.85]), swell(0.07, d * 0.35, d * 0.5), [[0, "i"], [0.13, "a"], [d * 0.55, "e"], [d, "i"]], r, { size, tilt: 3000, vibrato: 0.02, breath: 0.12 })
      : kind === "whee"
        ? voice(d, geo([0, f], [d * 0.4, f * 1.75], [d, f * 1.1]), swell(0.08, d * 0.45, d * 0.4), [[0, "u"], [0.12, "i"]], r, { size, tilt: 3200, vibrato: 0.03, breath: 0.12 })
        : voice(d, geo([0, f * 0.8], [d * 0.45, f * 1.25], [d, f * 0.9]), swell(0.12, d * 0.3, d * 0.5), [[0, "u"], [d * 0.6, "o"]], r, { size, tilt: 2200, breath: 0.15 });
    put(o, level(v), start, between(r, 0.3, 1));
  }
  return level(o);
}

export const party: Recipe[] = [
  {
    name: "present", takes: 2, lufs: -20, note: 72,
    make(r) {
      const s = 0.8;
      return fade(mix(s, [paper(s, r, lin([0, 0.3], [0.05, 1], [0.32, 0.05], [0.4, 0])), 0.55], [chime(72, r, 0.75), 0.4, 0.03], [chime(79, r, 0.6), 0.3, 0.1]), 0.0005, 0.12);
    },
  },
  {
    // A child tears the paper, and a small voice is happy.
    name: "give", takes: 3, lufs: -17.5,
    make(r, take) {
      const s = 1.35, x = mix(s, [paper(s, r, lin([0, 0.2], [0.04, 1], [0.12, 0.5], [0.17, 1], [0.33, 0])), 0.6]);
      const f = between(r, 380, 450);
      const hee = take === 1
        ? voice(0.8, geo([0, f], [0.3, f * 1.8], [0.8, f * 1.2]), swell(0.06, 0.3, 0.4), [[0, "u"], [0.1, "i"]], r, { size: 1.35, tilt: 3000, vibrato: 0.03 })
        : voice(0.7, geo([0, f * 0.9], [0.14, f * 1.45], [0.7, f * 1.05]), swell(0.05, 0.22, 0.38), [[0, take ? "o" : "i"], [0.12, "a"], [0.7, take ? "u" : "e"]], r, { size: 1.32, tilt: 3000, vibrato: 0.025 });
      put(x, level(hee), 0.3, 0.6);
      put(x, chime(84, r, 0.7), 0.3, 0.12); put(x, chime(88, r, 0.7), 0.38, 0.12);
      return fade(room(x, 0.12, 0.8, 0.7, 4500, 0.1), 0.0005, 0.15);
    },
  },
  {
    name: "cheer", takes: 2, lufs: -16.5,
    make(r, take) {
      const s = 2, x = mix(s, [kids(r, s, 13, (["yay", "whee", "yay"] as const)[take]), 1], [kids(r, s, 5, take === 1 ? "yay" : "whee"), 0.35, 0.15]);
      for (let k = 0; k < 34; k++) put(x, gain(band(noise(0.05, r), between(r, 1100, 1900), 1.3), hit(0.0005, 0.03)), 0.35 + r() * 1.35, between(r, 0.15, 0.5)); // small hands clap
      return fade(room(x, 0.24, 1.2, 1.1, 4000, 0.3), 0.004, 0.4);
    },
  },
  {
    // The change sweeps over the planet: wind, bells that run up, lamps that click on, one open chord.
    name: "sweep", lufs: -14.5,
    make(r) {
      const s = 4.4, n = noise(s, r), x = mix(s, [gain(band(n, geo([0, 420], [2, 3400], [s, 5200]), 1.2), swell(1.8, 0.2, 2)), 1.1], [gain(band(n, geo([0, 210], [2, 1300], [s, 700]), 1.6), swell(1.7, 0.2, 1.2)), 1]);
      const scale = [60, 62, 64, 67, 69, 72, 74, 76, 79, 81, 84, 86, 88, 91, 93, 96];
      scale.forEach((m, k) => put(x, chime(m, r, 1.3), 0.15 + 1.85 * (k / 16) ** 0.8, 0.1 + k * 0.009));
      for (let t = 0.3; t < 2.2; t += between(r, 0.05, 0.14)) put(x, gain(band(noise(0.03, r), between(r, 1800, 3000), 2), hit(0.0003, 0.012)), t, 0.35);
      for (const m of [60, 67, 72, 76, 79, 84]) put(x, chime(m, r, 2.2), 2.05, 0.2);
      put(x, sine(1.2, geo([0, 523], [0.12, 262]), hit(0.003, 0.9)), 2.05, 0.35);
      put(x, gain(high(noise(2, r), 5200), hit(0.006, 1.6)), 2.05, 0.18);
      return fade(room(x, 0.3, 1.4, 2.2, 5500, 0.4), 0.01, 0.6);
    },
  },
  {
    // A power flows into the rocket: a rising glow that locks in with a clunk.
    name: "power", lufs: -15.5,
    make(r) {
      const s = 2.1, x = mix(s, [gain(band(noise(s, r), geo([0, 500], [0.9, 4200]), 2), swell(0.85, 0.02, 0.25)), 1]);
      for (const [k, m] of [48, 55, 60, 64].entries()) put(x, sine(1.05, geo([0, hz(m)], [0.92, hz(m + 12)]), swell(0.8, 0.05, 0.18)), 0, 0.2 - k * 0.02);
      put(x, gain(high(noise(0.1, r), 2200), hit(0.0004, 0.025)), 0.95, 0.6);
      put(x, modes(0.4, 340, [[1, 1, 0.2], [1.6, 0.6, 0.13], [2.4, 0.4, 0.1]], r), 0.95, 0.5);
      for (const [k, m] of [72, 76, 79, 84].entries()) put(x, chime(m, r, 1.1), 0.98 + k * 0.045, 0.22);
      return fade(room(x, 0.22, 1, 1.2, 5000, 0.3), 0.004, 0.35);
    },
  },
];
