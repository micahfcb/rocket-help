import { band, between, bubble, bubbles, fade, gain, geo, high, hit, lin, loop, mix, modes, noise, patter, put, room, sat, silence, sine, swell, wander, level, type Rng } from "./dsp.ts";
import type { Recipe } from "./recipe.ts";

const D = 2.5, L = D + 0.35; // length of the water loops, and with the seam

/** Air that is torn by the flow: the difference between a jet and a radio without a station. */
const turbulence = (r: Rng, s: number, depth: number) => {
  const a = wander(r, 31, s), b = wander(r, 9, s), c = wander(r, 2.3, s);
  return (t: number) => 1 + depth * (0.55 * a(t) + 0.35 * b(t) + 0.3 * c(t));
};

export const water: Recipe[] = [
  {
    name: "jet", loop: true, lufs: -23.5,
    make(r) {
      const n = noise(L, r, "pink"), w = noise(L, r);
      const throat = band(n, (t) => 430 + 50 * Math.sin(t * 9), 2.4), core = band(n, 1050, 0.8), edge = band(w, 2700, 0.7), air = high(w, 6500);
      const x = mix(L, [gain(throat, turbulence(r, L, 0.5)), 1.5], [gain(core, turbulence(r, L, 0.45)), 1.5], [gain(edge, turbulence(r, L, 0.6)), 0.2], [air, 0.03]);
      put(x, level(bubbles(L, r, 70, 520, 2300)), 0, 0.32);
      put(x, level(patter(L, r, 130, 1200, 4200, 0.007)), 0, 0.22);
      return loop(sat(level(x), 1.5), D);
    },
  },
  {
    name: "jetStart", takes: 2, lufs: -20,
    make(r) {
      const s = 0.6, n = noise(s, r);
      return fade(mix(s,
        [gain(high(n, 2500), hit(0.0008, 0.03)), 0.5], // valve
        [sat(sine(s, geo([0, 520], [0.09, 210]), hit(0.003, 0.2)), 2.5), 0.5], // weight
        [gain(band(n, geo([0, 500], [0.09, between(r, 1700, 2100)], [0.6, 1100]), 0.9), swell(0.05, 0.05, 0.45)), 2.2],
        [bubbles(s, r, 60, 600, 2400, lin([0, 0.2], [0.15, 1], [0.6, 0])), 0.35]), 0.0005, 0.08);
    },
  },
  {
    name: "jetStop", takes: 2, lufs: -25,
    make(r) {
      const s = 0.95, n = noise(s, r);
      const x = mix(s,
        [gain(band(n, geo([0, 1700], [0.28, 420]), 1.1), swell(0.004, 0.02, 0.3)), 1.6],
        [bubbles(s, r, lin([0, 60], [0.3, 12], [0.6, 0.6]), 420, 1500, lin([0, 1], [0.5, 0.5], [0.8, 0])), 0.55]);
      for (const t of [0.42, 0.6, 0.78]) put(x, bubble(between(r, 800, 1500), 0.06, 1), t + r() * 0.05, 0.3);
      return fade(x, 0.001, 0.08);
    },
  },
  {
    // The root: steam that spits. Full and wide, never a plain "shhh".
    name: "rootHiss", loop: true, lufs: -21,
    make(r) {
      const w = noise(L, r), spit = turbulence(r, L, 1.1), swirl = wander(r, 3, L);
      const x = mix(L,
        [gain(band(w, (t) => 4300 + 900 * swirl(t), 0.7), (t) => Math.max(0.25, spit(t))), 1],
        [gain(band(w, (t) => 1900 + 350 * swirl(t + 0.4), 1), turbulence(r, L, 0.7)), 0.7],
        [high(w, 8500), 0.18]);
      put(x, level(patter(L, r, 190, 2400, 7500, 0.009)), 0, 1.1);
      put(x, level(patter(L, r, 26, 900, 2600, 0.03)), 0, 0.8); // big drops that burst on hot ground
      return loop(sat(level(x), 1.4), D);
    },
  },
  {
    // Under the steam: water that boils on embers.
    name: "rootBody", loop: true, lufs: -21,
    make(r) {
      const n = noise(L, r, "brown"), p = noise(L, r, "pink");
      const x = mix(L,
        [level(bubbles(L, r, 85, 210, 950)), 1],
        [level(gain(band(p, 520, 1.1), turbulence(r, L, 1))), 0.75],
        [level(gain(band(n, 280, 1), turbulence(r, L, 0.9))), 0.35]);
      return loop(sat(level(x), 2.6), D);
    },
  },
  {
    // Steam that begins to sing like a kettle. It climbs to the note that the fire goes out on.
    name: "kettle", loop: true, lufs: -26, note: 72,
    make(r) {
      const f = 523.25, x = silence(L), n = noise(L, r), m = noise(L, r);
      for (const [k, q, g] of [[1, 60, 1], [2, 80, 0.55], [3, 90, 0.3], [4, 100, 0.12]] as const) {
        put(x, band(n, f * k * 1.0015, q), 0, g); put(x, band(m, f * k * 0.9985, q), 0, g);
      }
      return loop(level(x), D);
    },
  },
  {
    // Only the tips: thin spits with holes between them. It must feel like a miss.
    name: "tips", loop: true, lufs: -33,
    make(r) {
      const w = noise(L, r), gate = wander(r, 6, L);
      const x = mix(L, [gain(high(w, 6800), (t) => Math.max(0, gate(t)) ** 2), 0.16]);
      put(x, level(patter(L, r, 20, 5200, 11000, 0.004)), 0, 1);
      return loop(high(high(level(x), 3600), 3600), 2);
    },
  },
  {
    name: "onGround", loop: true, lufs: -28,
    make(r) {
      const x = mix(L,
        [level(patter(L, r, 210, 380, 1700, 0.016)), 1],
        [level(gain(band(noise(L, r, "pink"), 720, 0.8), turbulence(r, L, 0.8))), 0.4],
        [level(bubbles(L, r, 22, 260, 800)), 0.45]); // mud
      return loop(level(x), 2);
    },
  },
  {
    name: "onWater", loop: true, lufs: -26,
    make(r) {
      const x = mix(L,
        [level(bubbles(L, r, 95, 330, 1900)), 1],
        [level(gain(band(noise(L, r), geo([0, 1500], [L, 1500]), 0.7), turbulence(r, L, 0.8))), 0.3],
        [level(bubbles(L, r, 7, 170, 330)), 0.7]);
      return loop(level(x), 2);
    },
  },
  {
    // On eggshell, horns and iron: every drop rings a little.
    name: "onHard", loop: true, lufs: -26,
    make(r) {
      const x = mix(L, [level(patter(L, r, 170, 1300, 4200, 0.007)), 0.8], [level(band(noise(L, r), 1700, 0.8)), 0.16]);
      for (let t = 0; t < L; t += between(r, 0.012, 0.05)) {
        put(x, modes(0.14, between(r, 0.97, 1.03) * 740, [[1, 1, 0.12], [2.32, 0.7, 0.09], [3.85, 0.5, 0.06], [5.9, 0.3, 0.04]], r), t, between(r, 0.02, 0.13));
      }
      return loop(level(x), 2);
    },
  },
  {
    // Empty: the pipe gulps air, coughs three times, and gives one last drop.
    name: "gurgle", lufs: -19,
    make(r) {
      const s = 1.75, n = noise(s, r, "pink"), x = silence(s);
      let t = 0;
      for (let k = 0; k < 7; k++) { // gulps that slow down
        const f = between(r, 300, 420) * (1 - k * 0.045);
        put(x, sat(sine(0.12, geo([0, f], [0.07, f * 1.75]), hit(0.006, 0.12)), 2), t, 0.62 - k * 0.04);
        put(x, bubble(f * 3.1, 0.05), t + 0.02, 0.25);
        t += 0.055 + k * 0.021;
      }
      for (const [k, at] of [0.1, 0.62, 0.98].entries()) { // coughs
        const c = gain(band(n, geo([0, 1500 - k * 250], [0.2, 520]), 1.3), hit(0.006, 0.24 - k * 0.05));
        put(x, c, at, 1.5 - k * 0.4);
        put(x, bubbles(0.2, r, 50, 350, 1200), at, 0.4);
      }
      put(x, bubble(980, 0.09, 1.3), 1.45, 0.5);
      return fade(room(x, 0.12, 0.35, 0.35, 3000, 0.2), 0.001, 0.08);
    },
  },
  {
    name: "drip", takes: 3, lufs: -25,
    make(r, take) {
      const f = [880, 1175, 988][take] * between(r, 0.98, 1.02), s = 0.3;
      return fade(room(mix(s, [bubble(f, 0.075, 1.1)], [bubble(f * 1.9, 0.03, 0.5), 0.3, 0.012], [gain(high(noise(s, r), 4000), hit(0.0003, 0.008)), 0.25]), 0.16, 0.5, 0.5, 4000, 0.15), 0.0005, 0.08);
    },
  },
  {
    // One swallow of the tank. The game plays it higher as the tank fills, like a bottle under a tap.
    name: "glug", takes: 2, lufs: -21,
    make(r) {
      const f = 385 * between(r, 0.97, 1.03), s = 0.24;
      const swallow = geo([0, f * 0.82], [0.035, f], [0.12, f * 1.42]);
      return fade(mix(s,
        [sine(s, swallow, hit(0.008, 0.2)), 0.9], [sine(s, (t) => swallow(t) * 2.02, hit(0.006, 0.14)), 0.7], [sine(s, (t) => swallow(t) * 3.1, hit(0.004, 0.07)), 0.22],
        [gain(band(noise(s, r), geo([0, 900], [0.12, 1900]), 2), hit(0.004, 0.13)), 0.8],
        [bubble(f * 4.2, 0.04), 0.3, 0.05]), 0.001, 0.05);
    },
  },
  {
    name: "full", lufs: -20, note: 79,
    make(r) {
      const s = 1.1, f = 784;
      return fade(room(mix(s,
        [gain(high(noise(s, r), 3000), hit(0.0004, 0.014)), 0.35],
        [modes(s, 392, [[1, 0.5, 0.18], [2.4, 0.3, 0.08]], r), 0.7],
        [modes(s, f, [[1, 1, 0.9], [2.01, 0.35, 0.6], [2.76, 0.3, 0.45], [5.4, 0.14, 0.2]], r), 0.55, 0.045],
        [bubbles(0.3, r, 24, 900, 2400), 0.2, 0.03]), 0.2, 0.7, 0.9, 5000, 0.3), 0.0005, 0.15);
    },
  },
  {
    // A fire loses one size: a push of steam.
    name: "puff", takes: 3, lufs: -19,
    make(r) {
      const s = 0.8, n = noise(s, r);
      return fade(mix(s,
        [gain(band(n, geo([0, 1500], [0.12, 4600], [s, 2900]), 0.7), swell(0.02, 0.1, 0.62)), 2.2],
        [gain(band(noise(s, r, "pink"), geo([0, 760], [0.5, 330]), 1.1), hit(0.01, 0.5)), 2],
        [sat(sine(s, geo([0, 430], [0.12, 210]), hit(0.004, 0.2)), 2.4), 0.35],
        [patter(s, r, lin([0, 160], [s, 15]), 1800, 6500, 0.012, lin([0, 1], [s, 0.1])), 1]), 0.001, 0.15);
    },
  },
  {
    // A fire goes out: a long, satisfied "pshhh" that sinks, and the last embers tick.
    name: "fireOut", takes: 2, lufs: -15,
    make(r) {
      const s = 1.9, n = noise(s, r), p = noise(s, r, "pink");
      const x = mix(s,
        [sat(sine(s, geo([0, 500], [0.16, 200]), hit(0.004, 0.3)), 3), 0.45],
        [gain(band(n, geo([0, 1800], [0.07, 5600], [0.5, 4300], [s, 1700]), 0.6), (t) => swell(0.03, 0.16, 1.45)(t) ** 1.5), 2.6],
        // the sigh: breath through a mouth that closes from "ha" to "oo"
        [gain(band(p, geo([0.1, 1150], [0.5, 900], [1.5, 380]), 4), swell(0.32, 0.12, 0.95)), 5],
        [gain(band(p, geo([0.1, 2500], [1.5, 1500]), 5), swell(0.32, 0.1, 0.8)), 1.8],
        [patter(s, r, lin([0, 220], [0.6, 60], [s, 4]), 1500, 6500, 0.012, lin([0, 1], [s, 0.35])), 1.1]);
      return fade(room(x, 0.16, 0.8, 0.9, 3500, 0.2), 0.001, 0.25);
    },
  },
  {
    // The very last fire of a planet. A great breath, then clear air and glass.
    name: "lastOut", lufs: -14,
    make(r) {
      const s = 4.2, n = noise(s, r), p = noise(s, r, "pink");
      const x = mix(s,
        [sat(sine(s, geo([0, 560], [0.22, 170]), hit(0.004, 0.55)), 3), 0.6],
        [gain(band(n, geo([0, 1400], [0.14, 5600], [2.6, 1900]), 0.55), hit(0.015, 3.4)), 2],
        [gain(band(p, geo([0.2, 1250], [0.8, 950], [2.5, 300]), 4), swell(0.5, 0.25, 1.6)), 6],
        [gain(band(p, geo([0.2, 2650], [2.5, 1300]), 5), swell(0.5, 0.2, 1.4)), 2],
        [patter(s, r, lin([0, 260], [0.8, 70], [2.6, 3], [s, 0.5]), 1500, 7000, 0.012, lin([0, 1], [s, 0.3])), 1.2]);
      for (const [k, m] of [72, 76, 79, 84, 88, 91].entries()) {
        put(x, modes(1.9, 440 * 2 ** ((m - 69) / 12), [[1, 1, 1.7], [2.0, 0.3, 1], [2.76, 0.2, 0.5], [5.4, 0.08, 0.2]], r), 1.35 + k * 0.105, 0.15 + k * 0.012);
      }
      return fade(room(x, 0.3, 1.3, 2, 4200, 0.6), 0.001, 0.6);
    },
  },
];
