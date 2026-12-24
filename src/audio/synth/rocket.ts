import { band, between, bubble, fade, gain, geo, high, hit, level, lift, lin, loop, low, mix, modes, noise, patter, put, room, sat, saw, sine, swell, voice, wander, type Rng } from "./dsp.ts";
import type { Recipe } from "./recipe.ts";

/** Enamelled sheet metal: short, a little out of tune, never a bell. */
const enamel = (r: Rng, f: number, ring = 0.12) => modes(ring * 2, f, [[1, 1, ring * 1.6], [1.59, 0.7, ring], [2.31, 0.5, ring * 0.8], [3.17, 0.35, ring * 0.5], [4.6, 0.2, ring * 0.3]], r);

export const rocket: Recipe[] = [
  {
    // 3, 2, 1: a relay falls in, a lamp glows up. Tuned, so the count is the start of the tune.
    name: "count", lufs: -18, note: 60,
    make(r) {
      const s = 0.7;
      return fade(room(mix(s,
        [gain(high(noise(s, r), 2200), hit(0.0004, 0.018)), 0.6], [enamel(r, 610, 0.09), 0.35],
        [sat(sine(s, geo([0, 430], [0.07, 261.6]), hit(0.002, 0.45)), 2), 0.5], [modes(s, 523.25, [[1, 0.6, 0.5], [2, 0.3, 0.3], [3.98, 0.12, 0.12]], r), 0.5]), 0.15, 0.7, 0.7, 4000, 0.15), 0, 0.12);
    },
  },
  {
    name: "launch", lufs: -13.5,
    make(r) {
      const s = 3.5, p = noise(s, r, "pink"), w = noise(s, r), a = wander(r, 21, s);
      const env = lin([0, 0], [0.05, 0.9], [0.25, 0.55], [0.9, 1], [2, 0.7], [s, 0]);
      const x = mix(s,
        [gain(high(w, 2500), hit(0.0006, 0.05)), 0.9], [sat(sine(s, geo([0, 560], [0.2, 180]), hit(0.003, 0.5)), 3.5), 0.7],
        [gain(band(p, geo([0, 230], [0.9, 420], [s, 900]), 0.8), (t) => env(t) * (1 + 0.45 * a(t))), 2.6],
        [gain(band(p, geo([0, 700], [0.9, 1700], [s, 3000]), 0.8), (t) => env(t) * (1 + 0.6 * a(t + 0.02))), 1.3]);
      // Rockets crackle: steep little shock waves in the roar.
      for (let t = 0.1; t < 2.7; t += -Math.log(1 - r()) / 45) put(x, gain(low(saw(0.012, between(r, 90, 260)), 3800), hit(0.0003, 0.012)), t, between(r, 0.2, 1.1) * env(t));
      put(x, patter(s, r, lin([0, 0.5], [0.3, 90], [1.2, 10], [s, 0.5]), 500, 2200, 0.02), 0, 0.6); // gravel from the pad
      return fade(room(sat(level(x), 2.2), 0.2, 1.4, 1.6, 3000, 0.3), 0, 0.8);
    },
  },
  {
    name: "engine", loop: true, lufs: -29,
    make(r) {
      const s = 1.95, p = noise(s, r, "pink"), a = wander(r, 26, s), b = wander(r, 5, s);
      const flutter = (t: number) => 1 + 0.35 * a(t) + 0.2 * b(t);
      return loop(sat(level(mix(s, [level(gain(band(p, 270, 1.4), flutter)), 1], [level(gain(band(p, 620, 1.8), flutter)), 0.6], [level(band(p, 1500, 1)), 0.16])), 1.8), 1.6);
    },
  },
  {
    // Air and dust along the hull. Also the lean into a turn, with another filter.
    name: "wind", loop: true, lufs: -30,
    make(r) {
      const s = 2.85, n = noise(s, r, "pink"), a = wander(r, 2.2, s), b = wander(r, 3.1, s);
      return loop(level(mix(s, [gain(band(n, (t) => 620 * 2 ** (0.5 * a(t)), 1.6), (t) => 0.8 + 0.35 * b(t)), 1], [band(n, (t) => 1500 * 2 ** (0.4 * b(t)), 1.8), 0.5])), 2.5);
    },
  },
  {
    // Something floats past.
    name: "whoosh", takes: 2, lufs: -25,
    make(r) {
      const s = 0.75, top = between(r, 1000, 1500), n = noise(s, r, "pink");
      const g = lin([0, 0], [0.3, 1], [s, 0]);
      return fade(mix(s, [gain(band(n, geo([0, 420], [0.3, top], [s, 330]), 1.5), (t) => g(t) ** 2), 1], [gain(band(n, geo([0, 1500], [0.3, top * 2.6], [s, 1300]), 2), (t) => g(t) ** 3), 0.6]), 0.01, 0.1);
    },
  },
  {
    name: "thruster", takes: 2, lufs: -28,
    make(r) {
      const s = 0.36, n = noise(s, r);
      return fade(mix(s, [gain(high(n, 2600), hit(0.0005, 0.012)), 0.4], [gain(band(n, geo([0, 2400], [s, between(r, 1100, 1500)]), 1.2), hit(0.012, 0.32)), 1]), 0, 0.05);
    },
  },
  {
    name: "bump", takes: 2, lufs: -18,
    make(r) {
      const s = 0.5, f = between(r, 470, 540);
      return fade(room(mix(s, [gain(high(noise(s, r), 2500), hit(0.0004, 0.02)), 0.4], [sat(sine(s, geo([0, f], [0.09, f * 0.42]), hit(0.002, 0.22)), 3), 0.55], [enamel(r, 390, 0.16), 0.4], [gain(band(noise(s, r), 900, 1), hit(0.001, 0.2)), 0.8]), 0.1, 0.6, 0.4, 3500, 0.1), 0, 0.08);
    },
  },
  {
    // "Ouch": a dull dent in the hull, and a whistle that falls away. Nothing else in the game falls like this, and nothing in it is bright.
    name: "hurt", lufs: -12.5,
    make(r) {
      const s = 1.05, wob = (t: number) => 1 + 0.02 * Math.sin(2 * Math.PI * 9 * t), fall = geo([0, 1500], [0.12, 1420], [0.95, 390]);
      const g = lin([0.1, 0], [0.16, 1], [0.5, 0.8], [0.95, 0]);
      const x = mix(s,
        [sat(sine(s, geo([0, 420], [0.07, 215], [0.3, 190]), hit(0.002, 0.42)), 3.5), 0.95], [low(gain(noise(s, r), hit(0.0006, 0.07)), 1100), 1.2],
        [low(enamel(r, 285, 0.3), 1500), 0.8],
        [sine(s, (t) => fall(t) * wob(t), g), 0.34], [sine(s, (t) => 2 * fall(t) * wob(t), g), 0.06], [gain(band(noise(s, r), fall, 9), g), 0.5]);
      return fade(room(x, 0.1, 0.6, 0.4, 2800, 0.1), 0, 0.12);
    },
  },
  {
    // The last heart: two soft warm knocks, like a heart that is calm. It reminds, and never hurries.
    name: "lastHeart", lufs: -21, note: 64,
    make: (r) => {
      const s = 0.95, knock = (n: number) => mix(0.5, [sine(0.5, n, hit(0.018, 0.42)), 1], [sine(0.5, 2 * n, hit(0.014, 0.3)), 0.95], [sine(0.5, 3 * n, hit(0.01, 0.18)), 0.35], [low(gain(noise(0.5, r), hit(0.006, 0.03)), 900), 0.25]);
      return fade(room(mix(s, [knock(329.6), 1], [knock(277.2), 0.75, 0.32]), 0.18, 0.8, 0.6, 2200, 0.1), 0.004, 0.2);
    },
  },
  {
    // A race car gives a push: a little motor that shifts up, and then air.
    name: "carPush", lufs: -16,
    make(r) {
      const s = 1.7, p = geo([0, 95], [0.42, 210], [0.46, 140], [0.95, 300], [1.0, 205], [s, 330]), buzz = saw(s, p), odd = saw(s, (t) => p(t) / 2), n = noise(s, r, "pink");
      const g = lin([0, 0.2], [0.1, 1], [0.42, 1], [0.45, 0.35], [0.5, 1], [0.95, 1], [0.99, 0.4], [1.05, 0.8], [s, 0]);
      const m = mix(s, [buzz, 0.5], [odd, 0.6], [n, 0.35]);
      const car = mix(s, [band(m, (t) => 420 + p(t), 1.6), 1], [band(m, (t) => 950 + p(t) * 2, 2), 1.2], [band(m, 2300, 2), 0.7]);
      return fade(mix(s, [gain(sat(level(car), 3), g), 0.7], [gain(band(n, geo([0, 400], [0.8, 2300], [s, 700]), 1), swell(0.7, 0.1, 0.9)), 2.2]), 0.004, 0.3);
    },
  },
  {
    name: "snore", lufs: -23,
    make(r) {
      const s = 2.1, f = 92;
      const inn = voice(0.95, geo([0, f], [0.9, f * 1.35]), swell(0.3, 0.2, 0.45), [[0, "u"], [0.9, "o"]], r, { size: 0.62, rough: 0.9, breath: 0.35, tilt: 1100 });
      const out = voice(0.9, geo([0, f * 1.8], [0.8, f * 1.1]), swell(0.12, 0.1, 0.6), [[0, "i"], [0.3, "u"], [0.8, "m"]], r, { size: 0.7, breath: 0.6, tilt: 1200 });
      const x = mix(s, [lift(inn, 3, 0.3), 1], [lift(out, 2, 0.3), 0.6, 1.08]);
      put(x, bubble(620, 0.09, 1), 1.95, 0.25);
      return fade(room(x, 0.15, 1, 0.8, 2500, 0.1), 0.005, 0.1);
    },
  },
  {
    // It wakes up: a wet snort, a sleepy "huh?", and then one short clear call that means "around it!". The call goes up, so it is no "ouch".
    name: "wake", lufs: -15,
    make(r) {
      const s = 1.34, n = noise(0.36, r, "pink"), flap = (t: number) => 0.4 + 0.6 * Math.max(0, Math.sin(2 * Math.PI * (27 * t + 16 * t * t))), g = swell(0.03, 0.08, 0.22);
      const nose = mix(0.36, [gain(band(n, geo([0, 620], [0.36, 380]), 2), (t) => g(t) * flap(t)), 1.6], [gain(band(n, geo([0, 1500], [0.36, 900]), 2.2), (t) => g(t) * flap(t)), 1.1]);
      const huh = voice(0.46, geo([0, 150], [0.16, 165], [0.44, 292]), swell(0.07, 0.14, 0.22), [[0, "u"], [0.2, "a"], [0.44, "u"]], r, { size: 0.72, breath: 0.35, tilt: 1900 });
      const call = mix(0.32, [sat(sine(0.32, geo([0, 440], [0.09, 660]), swell(0.012, 0.09, 0.2)), 2), 1], [sine(0.32, geo([0, 880], [0.09, 1320]), swell(0.012, 0.06, 0.18)), 0.4]);
      return fade(room(mix(s, [sat(level(nose), 2), 0.75], [level(huh), 1, 0.42], [level(call), 0.75, 0.98]), 0.14, 0.9, 0.5, 3000, 0.1), 0.003, 0.08);
    },
  },
  {
    // The planet gets too hot. One round, warm "bong" that lifts a little. It repeats faster and never gets sharper. The tone is narrow, so it comes through the noise of the water.
    name: "tooHot", lufs: -15, note: 79,
    make(r) {
      const s = 0.34, up = geo([0, 715], [0.05, 784]);
      return fade(mix(s, [sine(s, up, hit(0.014, 0.3)), 1], [sine(s, (t) => 2 * up(t), hit(0.012, 0.17)), 0.38], [sine(s, (t) => 3 * up(t), hit(0.01, 0.08)), 0.12], [low(gain(noise(s, r), hit(0.008, 0.02)), 1500), 0.12]), 0.002, 0.07);
    },
  },
  {
    // Things in the hand. The note comes from the music, and this is the material.
    name: "getWheel", lufs: -22,
    make(r) {
      const s = 0.5;
      return fade(mix(s, [gain(low(noise(s, r), 1800), hit(0.001, 0.05)), 0.7], [sine(s, (t) => 390 * (1 + 0.35 * Math.exp(-t * 9) * Math.sin(t * 70)), hit(0.004, 0.4)), 0.8], [sine(s, (t) => 800 * (1 + 0.3 * Math.exp(-t * 9) * Math.sin(t * 70)), hit(0.003, 0.25)), 0.55]), 0, 0.06);
    },
  },
  {
    name: "getStar", lufs: -22,
    make: (r) => fade(mix(0.8, [gain(high(noise(0.8, r), 5000), hit(0.02, 0.12)), 0.25], [modes(0.8, 1760, [[1, 0.6, 0.6], [1.51, 0.5, 0.5], [2.27, 0.5, 0.35], [3.4, 0.3, 0.2]], r, lin([0, 0.97], [0.06, 1])), 0.6]), 0.0005, 0.15),
  },
  {
    name: "getOrnament", lufs: -22,
    make: (r) => fade(mix(0.7, [modes(0.7, 1480, [[1, 0.7, 0.5], [2.6, 0.5, 0.3], [4.3, 0.25, 0.15]], r), 0.6], [modes(0.6, 1870, [[1, 0.6, 0.4], [2.7, 0.4, 0.2]], r), 0.4, 0.07], [gain(high(noise(0.7, r), 6000), hit(0.0003, 0.008)), 0.3]), 0, 0.12),
  },
  {
    name: "getLand", lufs: -22,
    make: (r) => fade(mix(0.6, [sat(sine(0.6, geo([0, 420], [0.08, 210]), hit(0.002, 0.16)), 2.5), 0.5], [patter(0.6, r, lin([0, 260], [0.5, 10]), 600, 2600, 0.018, lin([0, 1], [0.6, 0.2])), 1.4]), 0, 0.1),
  },
  {
    name: "sprinkle", takes: 2, lufs: -27, note: 84,
    make: (r) => fade(mix(0.28, [modes(0.28, 1046.5, [[1, 1, 0.24], [2.76, 0.4, 0.1], [5.4, 0.15, 0.04]], r), 0.6], [gain(high(noise(0.28, r), 5000), hit(0.0003, 0.006)), 0.35]), 0, 0.05),
  },
];
