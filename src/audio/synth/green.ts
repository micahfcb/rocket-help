import { band, between, bubble, crackle, fade, gain, geo, high, hit, hz, level, lin, loop, low, mix, modes, noise, patter, put, room, sat, saw, silence, sine, swell, voice, wander } from "./dsp.ts";
import type { Recipe } from "./recipe.ts";

/** Planet 4. Its palette: drops that fall on tuned metal, a small squeeze box, frogs of wood, and the clock of a toy workshop. */
const drop = (m: number): Recipe["make"] => (r) => {
  const s = 0.95, f = hz(m);
  // A thumb piano, and in its start the "plip" of a drop: the pitch falls up into the note.
  return fade(room(mix(s, [modes(s, f, [[1, 1, 0.9], [2.01, 0.16, 0.4], [5.4, 0.2, 0.12], [8.9, 0.07, 0.05]], r), 0.8], [sine(0.09, (t) => f * (1 + 1.1 * (t / 0.09) ** 2), hit(0.001, 0.09)), 0.55], [gain(band(noise(s, r), 3200, 1.5), hit(0.0004, 0.012)), 0.5]), 0.24, 1.1, 1.2, 5200, 0.2), 0, 0.25);
};
const squeeze = (m: number): Recipe["make"] => (r) => {
  const s = 1.05, f = hz(m), g = swell(0.045, 0.6, 0.38), w = wander(r, 5, s);
  const reed = (d: number, p: number) => saw(s, (t) => f * d * (1 + 0.001 * w(t)), 1, p), x = mix(s, [reed(1, 0), 1], [reed(1.0065, 0.4), 0.9], [reed(0.5, 0.2), 0.25]);
  const y = mix(s, [low(x, 2600, 0.7), 0.7], [level(band(x, 900, 1.2)), 0.5], [level(band(x, 2300, 1.8)), 0.25], [gain(band(noise(s, r), 2600, 1), hit(0.001, 0.025)), 0.4]);
  return fade(room(gain(level(y), g), 0.16, 1, 0.8, 3600, 0.12), 0.001, 0.15);
};
const click = (f: number): Recipe["make"] => (r) => fade(room(mix(0.13, [modes(0.13, f * between(r, 0.98, 1.02), [[1, 1, 0.045], [2.63, 0.6, 0.03], [4.8, 0.3, 0.02]], r), 0.8], [gain(high(noise(0.13, r), 3000), hit(0.0003, 0.006)), 0.8]), 0.2, 0.7, 0.4, 4500, 0.05), 0, 0.03);

export const green: Recipe[] = [
  ...[67, 79].map((n): Recipe => ({ name: `drop.${n}`, note: n, lufs: -21.5, make: drop(n) })),
  ...[65, 75].map((n): Recipe => ({ name: `squeeze.${n}`, note: n, lufs: -22, make: squeeze(n) })),
  {
    // A wooden frog: a stick over its ribs, "crrrek".
    name: "frog", takes: 2, lufs: -25,
    make(r, take) {
      const s = 0.26, x = silence(s), n = take ? 9 : 7;
      for (let k = 0; k < n; k++) put(x, modes(0.05, (take ? 760 : 640) * (1 + 0.05 * k), [[1, 1, 0.03], [2.4, 0.5, 0.018], [4.1, 0.3, 0.01]], r), 0.005 + 0.17 * (k / n) ** 0.85, 0.35 + (0.65 * k) / n);
      return fade(room(x, 0.12, 0.8, 0.5, 4000, 0.06), 0.0005, 0.04);
    },
  },
  { name: "tick", takes: 2, lufs: -26, make: click(1900) }, { name: "tock", takes: 2, lufs: -26, make: click(1250) },
  {
    name: "cuckoo.76", note: 76, lufs: -23,
    make(r) {
      const s = 0.5, f = hz(76), g = swell(0.02, 0.16, 0.26);
      return fade(room(mix(s, [sine(s, (t) => f * (1 - 0.03 * Math.exp(-t * 60)), g), 1], [sine(s, 2 * f, g), 0.2], [sine(s, 3 * f, g), 0.12], [gain(band(noise(s, r), f * 1.02, 5), g), 0.8]), 0.25, 0.9, 0.8, 4000, 0.15), 0.001, 0.15);
    },
  },
  {
    // Fire runs along a ribbon like along a fuse: thin, sharp and busy, and no other fire sounds like it.
    name: "fuse", loop: true, lufs: -19,
    make(r) {
      const s = 1.35, w = wander(r, 30, s), n = noise(s, r);
      return loop(mix(s, [level(gain(band(n, 5200, 1.2), (t) => 0.6 + 0.4 * w(t))), 0.5], [level(gain(band(n, 2600, 3), (t) => 0.5 + 0.5 * Math.max(0, w(t + 0.02)))), 0.5], [level(crackle(s, r, 38, 0.12)), 0.75]), 1, 0.3);
    },
  },
  { name: "fuseWet", lufs: -15, make: (r) => fade(mix(0.75, [gain(band(noise(0.75, r), geo([0, 6500], [0.6, 1500]), 0.8), hit(0.002, 0.65)), 1.6], [bubble(520, 0.12, 0.9), 0.8, 0.04], [bubble(900, 0.08, 0.9), 0.5, 0.16]), 0.0005, 0.1) },
  {
    // Layer 1. Snip, and a wide silk ribbon rolls itself up: the curl gets smaller and faster.
    name: "layerRibbon", lufs: -12.5,
    make(r) {
      const s = 1.5, f = geo([0.1, 700], [s, 3600]), curl = (t: number) => 0.35 + 0.65 * Math.max(0, Math.sin(2 * Math.PI * (4 * t + 6 * t * t))), g = (t: number) => swell(0.12, 0.85, 0.4)(t - 0.08);
      return fade(mix(s, [modes(0.4, 2300, [[1, 1, 0.12], [1.51, 0.7, 0.1], [2.9, 0.4, 0.05]], r), 0.4], [gain(high(noise(s, r), 3000), (t) => hit(0.0004, 0.05)(t) + 0.8 * hit(0.0004, 0.05)(t - 0.09)), 0.8], [gain(band(noise(s, r), f, 2.2), (t) => g(t) * curl(t)), 2.6], [sine(s, (t) => f(t) / 2, (t) => g(t) * curl(t)), 0.22]), 0, 0.12);
    },
  },
  {
    // Layer 2. Wet paper as large as a sail: one long tear, then it folds down and rustles.
    name: "layerPaper", lufs: -12.5,
    make(r) {
      const s = 1.55, tear = (t: number) => swell(0.05, 0.5, 0.15)(t), w = wander(r, 60, s);
      return fade(mix(s, [gain(band(noise(s, r), geo([0, 900], [0.65, 2700]), 1.1), (t) => tear(t) * (0.35 + 0.65 * Math.abs(w(t)))), 2.4], [patter(s, r, (t) => (t < 0.65 ? 260 : 170 * Math.exp(-(t - 0.65) * 2.4)), 1300, 5200, 0.012), 1.5], [gain(band(noise(s, r, "pink"), geo([0.6, 800], [1.1, 380]), 0.9), (t) => swell(0.12, 0.05, 0.6)(t - 0.62)), 2.2]), 0.002, 0.15);
    },
  },
  {
    // Layer 3. A crack, the wood groans, and the walls fall open one after the other: clap, clap, clap. A spring says hello.
    name: "layerBox", lufs: -12,
    make(r) {
      const s = 1.6, x = silence(s), board = (f: number) => mix(0.45, [modes(0.45, f, [[1, 1, 0.16], [2.3, 0.6, 0.09], [3.9, 0.4, 0.05]], r), 0.8], [sat(sine(0.45, geo([0, f], [0.05, f / 2.2]), hit(0.001, 0.16)), 3), 0.42], [gain(noise(0.45, r), hit(0.0004, 0.05)), 0.5]);
      put(x, gain(high(noise(0.12, r), 1200), hit(0.0003, 0.05)), 0, 1); put(x, level(band(saw(0.4, (t) => 95 + 60 * t + 12 * Math.sin(2 * Math.PI * 9 * t)), 900, 2.5)), 0.08, 0.35);
      for (const [t, f] of [[0.42, 430], [0.68, 380], [0.9, 340], [1.06, 300]]) put(x, board(f), t, 0.85);
      put(x, sine(0.45, (t) => 620 * (1 + 0.25 * Math.exp(-t * 5) * Math.sin(2 * Math.PI * 14 * t)), hit(0.002, 0.45)), 1.12, 0.22);
      return fade(x, 0, 0.15);
    },
  },
  {
    // A glass ball sends a beam home. The sound of this planet: a bright "ziiing" that turns round and climbs.
    name: "bent", lufs: -11.5,
    make(r) {
      const s = 0.85, x = silence(s), f = geo([0, 1500], [0.06, 1050], [0.4, 3100]);
      put(x, gain(high(noise(s, r), 4500), hit(0.0003, 0.02)), 0, 0.6); put(x, sine(s, f, swell(0.004, 0.2, 0.35)), 0, 0.35); put(x, sine(s, (t) => f(t) * 1.5, swell(0.004, 0.2, 0.3)), 0, 0.18);
      for (const [k, m] of [79, 86, 91, 98].entries()) put(x, modes(0.75, hz(m), [[1, 1, 0.7], [2.76, 0.3, 0.3]], r), k * 0.035, 0.38);
      return fade(x, 0, 0.2);
    },
  },
  {
    // The rain is over, and the leaves still drip.
    name: "rainAir", loop: true, lufs: -31,
    make(r) {
      const s = 2.6, x = silence(s), a = wander(r, 3, s + 0.4), y = mix(s + 0.4, [level(band(noise(s + 0.4, r, "pink"), (t) => 1500 + 500 * a(t), 0.6)), 0.3], [level(patter(s + 0.4, r, 26, 1200, 4800, 0.01)), 0.5]);
      put(x, loop(y, s, 0.35));
      for (let k = 0; k < 9; k++) { const t = r() * s, b = bubble(between(r, 650, 1700), between(r, 0.04, 0.08), 0.7), g = between(r, 0.12, 0.4); put(x, b, t, g); put(x, b, t - s, g); }
      return x;
    },
  },
];

/** Boss 4. Its palette: water in a long pipe, wet rubber, a brass nozzle, and a dragon that is smaller than it thinks. */
const hosehorn = (m: number): Recipe["make"] => (r) => {
  // Somebody blows a tune through a garden hose. There is still water in it.
  const s = 0.7, f = hz(m), w = wander(r, 24, s), pitch = (t: number) => f * (1 - 0.12 * Math.exp(-t * 28)) * (1 + 0.006 * w(t)), x = saw(s, pitch);
  const y = mix(s, [level(low(x, geo([0, 700], [0.06, 2300], [s, 900]), 1)), 0.8], [level(band(x, 720, 3)), 0.9], [level(band(x, 1450, 3)), 0.55], [level(band(x, 2500, 3)), 0.15]);
  const wet = (t: number) => 1 - 0.22 * Math.max(0, Math.sin(2 * Math.PI * (17 * t) + 2 * w(t)));
  return fade(room(gain(sat(level(y), 2), (t) => swell(0.02, 0.28, 0.36)(t) * wet(t)), 0.16, 1, 0.8, 3000, 0.12), 0.001, 0.1);
};
type R = () => number;
/** Water runs through a pipe: "gulugulu". */
const gurgle = (r: R, s: number, from: number, to: number, rate: number) => {
  const x = silence(s);
  for (let t = 0.01; t < s - 0.12; t += (1 / rate) * between(r, 0.7, 1.3)) { const f = from * (to / from) ** (t / s) * between(r, 0.85, 1.2); put(x, bubble(f, 0.11, 0.8), t, between(r, 0.5, 1)); put(x, bubble(f * 2.3, 0.05, 0.6), t + 0.015, 0.35); }
  return level(x);
};
const rubber = (r: R, s: number, f: (t: number) => number, g: (t: number) => number) => { const w = wander(r, 40, s), p = (t: number) => f(t) * (1 + 0.05 * w(t)); return level(gain(mix(s, [band(saw(s, p), (t) => p(t) * 2.2, 4), 1], [saw(s, p), 0.25]), (t) => g(t) * (0.6 + 0.4 * Math.sin(2 * Math.PI * 31 * t + 3 * w(t))))); };
type Path = Parameters<typeof voice>[3];
/** Its own voice: a throat of brass, small and wide. */
const say = (r: R, s: number, f: (t: number) => number, g: (t: number) => number, path: Path, rough = 0.2, breath = 0.1) => { const v = level(voice(s, f, g, path, r, { size: 0.92, rough, breath, tilt: 2600 })); return level(mix(s, [v, 1], [level(band(v, 1250, 5)), 0.5])); };
const spray = (r: R, s: number, g: (t: number) => number) => level(gain(mix(s, [high(noise(s, r), 1700), 0.6], [band(noise(s, r, "pink"), 1100, 0.7), 1]), g));
const clonk = (r: R, f = 520) => mix(0.9, [modes(0.9, f, [[1, 1, 0.5], [2.71, 0.6, 0.35], [5.1, 0.35, 0.2], [1.6, 0.4, 0.1]], r), 0.7], [gain(high(noise(0.9, r), 1500), hit(0.0003, 0.02)), 0.6]);
const boing = (s: number, f: number, rate = 13) => mix(s, [sine(s, (t) => f * (1 + 0.35 * Math.exp(-t * 4) * Math.sin(2 * Math.PI * rate * t)), hit(0.002, s)), 0.8], [sine(s, (t) => 2.02 * f * (1 + 0.35 * Math.exp(-t * 4) * Math.sin(2 * Math.PI * rate * t)), hit(0.002, s * 0.7)), 0.5]);
const plip = (f: number) => mix(0.16, [bubble(f, 0.12, 1.1), 1]);

export const hose: Recipe[] = [
  ...[46, 58].map((n): Recipe => ({ name: `hosehorn.${n}`, note: n, lufs: -20, make: hosehorn(n) })),
  {
    // It lies flat. Water comes, a tap squeaks, it swells, and roars: a very small roar. The times fit an act of 2.2 s.
    name: "hoseIntro", lufs: -14,
    make(r) {
      const s = 2.3, x = silence(s);
      put(x, gurgle(r, 0.95, 240, 620, 13), 0.42, 0.8); put(x, rubber(r, 0.3, geo([0, 900], [0.15, 1300], [0.3, 1000]), swell(0.05, 0.15, 0.1)), 0.02, 0.5); put(x, rubber(r, 0.22, geo([0, 1100], [0.22, 1500]), swell(0.04, 0.1, 0.08)), 1.12, 0.4);
      put(x, say(r, 0.62, geo([0, 150], [0.15, 260], [0.62, 190]), swell(0.06, 0.34, 0.22), [[0, "u"], [0.15, "a"], [0.62, "o"]], 0.8), 1.45, 1);
      return fade(room(x, 0.16, 1, 0.9, 3800, 0.12), 0.004, 0.15);
    },
  },
  {
    // THE sign: pressure climbs in the pipe, and small ticks look for the rocket, faster and faster.
    name: "hoseAim", lufs: -12.5,
    make(r) {
      const s = 2.4, g = (t: number) => (0.6 + 0.4 * (t / s)) * Math.min(1, t / 0.04) * Math.min(1, (s - t) / 0.03), x = mix(s, [gain(band(noise(s, r), geo([0, 900], [s, 2600]), 5), g), 2.2], [gain(gurgle(r, s, 420, 1100, 12), g), 0.35]);
      for (let t = 0.01, k = 0; t < s - 0.05; t += Math.max(0.06, 0.17 * 0.93 ** k++)) put(x, modes(0.09, 1320, [[1, 1, 0.06], [2.7, 0.5, 0.03]], r), t, 0.75);
      return x;
    },
  },
  {
    // The line stands still: one clear tone that climbs for 1.2 s. Now move away, or hold a glass ball into it.
    name: "hoseLock", lufs: -13,
    make(r) {
      const s = 1.2, f = geo([0, 880], [0.25, 880], [s, 1760]), g = (t: number) => (0.7 + 0.3 * (t / s)) * Math.min(1, t / 0.004) * Math.min(1, (s - t) / 0.02), trem = (t: number) => 0.72 + 0.28 * Math.sin(2 * Math.PI * (8 * t + 5 * t * t));
      return mix(s, [sine(s, f, (t) => g(t) * trem(t)), 0.7], [sine(s, (t) => f(t) * 1.5, (t) => g(t) * trem(t)), 0.3], [sat(sine(s, (t) => f(t) / 2, g), 3), 0.3], [modes(0.6, 1760, [[1, 1, 0.5], [2.76, 0.4, 0.2]], r), 0.5]);
    },
  },
  {
    name: "hoseLaser", lufs: -12.5,
    make(r) {
      const s = 1.1, g = lin([0, 0], [0.015, 1], [0.6, 0.75], [0.72, 0.2], [s, 0]), f = geo([0, 2100], [0.1, 1250], [0.65, 1050], [s, 300]);
      return fade(mix(s, [gain(band(noise(s, r), geo([0, 4500], [0.12, 2300], [s, 700]), 0.9), g), 2], [sat(sine(s, f, g), 3), 0.45], [sine(s, (t) => f(t) * 1.503 * (1 + 0.02 * Math.sin(2 * Math.PI * 41 * t)), g), 0.35], [gain(band(noise(s, r, "pink"), 600, 1), g), 1.5]), 0.001, 0.2);
    },
  },
  {
    // It sees its own beam come back, and says, very small: "oh-oh".
    name: "hoseBack", lufs: -14.5,
    make(r) {
      const s = 0.54, x = silence(s);
      put(x, say(r, 0.16, geo([0, 420], [0.16, 400]), swell(0.02, 0.08, 0.06), [[0, "o"], [0.16, "o"]], 0), 0, 0.8); put(x, say(r, 0.3, geo([0, 330], [0.3, 290]), swell(0.02, 0.15, 0.13), [[0, "o"], [0.3, "u"]], 0), 0.22, 0.8);
      return fade(x, 0.0005, 0.03);
    },
  },
  {
    // Clonk on its own nose. The neck wobbles, and three little bells go round.
    name: "hoseDizzy", lufs: -14.5,
    make(r) {
      const s = 1.75, x = silence(s);
      put(x, clonk(r), 0, 1); put(x, sine(1.7, (t) => 330 * 2 ** (-0.35 * t) * (1 + 0.14 * Math.sin(2 * Math.PI * 3.1 * t)), swell(0.05, 0.8, 0.65)), 0.18, 0.32); put(x, sine(1.7, (t) => 660 * 2 ** (-0.35 * t) * (1 + 0.14 * Math.sin(2 * Math.PI * 3.1 * t)), swell(0.05, 0.8, 0.65)), 0.18, 0.16);
      for (const [k, m] of [88, 91, 86, 88, 91].entries()) put(x, modes(0.5, hz(m), [[1, 1, 0.4], [2.76, 0.3, 0.2]], r), 0.5 + k * 0.22, 0.28 - k * 0.02);
      return fade(room(x, 0.18, 1.1, 1, 4500, 0.12), 0, 0.2);
    },
  },
  // Awake again: it shakes its head, and drops fly. The opening is over.
  { name: "hoseShake", lufs: -16, make: (r) => fade(mix(0.72, [gain(spray(r, 0.72, swell(0.05, 0.4, 0.25)), (t) => 0.4 + 0.6 * Math.abs(Math.sin(2 * Math.PI * 7 * t))), 0.8], [say(r, 0.66, (t) => 300 * (1 + 0.14 * Math.sin(2 * Math.PI * 7 * t)), swell(0.05, 0.4, 0.2), [[0, "u"], [0.3, "a"], [0.66, "u"]], 0.4), 0.7]), 0.002, 0.08) },
  { name: "hoseGulp", lufs: -13, make: (r) => fade(mix(1, [gurgle(r, 1, 190, 720, 15), 1], [sine(1, geo([0, 260], [1, 900]), (t) => 0.4 * (t / 1) * Math.min(1, (1 - t) / 0.03)), 0.7], [rubber(r, 1, geo([0, 300], [1, 700]), (t) => t), 0.3]), 0.002, 0.03) },
  {
    name: "hosePtui", lufs: -15.5,
    make(r) {
      const s = 0.85, x = silence(s);
      put(x, gain(band(noise(0.25, r), geo([0, 2800], [0.2, 900]), 1), hit(0.004, 0.16)), 0, 2); put(x, level(sat(sine(0.2, geo([0, 700], [0.12, 180]), hit(0.002, 0.18)), 3)), 0, 0.7);
      put(x, say(r, 0.42, geo([0, 280], [0.42, 180]), swell(0.03, 0.2, 0.19), [[0, "e"], [0.2, "a"], [0.42, "e"]], 0.7, 0.4), 0.3, 0.6); put(x, bubble(420, 0.1), 0.62, 0.5);
      return fade(room(x, 0.12, 0.9, 0.6, 4000, 0.08), 0.0005, 0.1);
    },
  },
  // The spear bends back like a fishing rod.
  { name: "hoseRod", lufs: -13, make: (r) => fade(mix(1.5, [rubber(r, 1.5, geo([0, 240], [1.5, 820]), (t) => (0.45 + 0.35 * t) * (0.55 + 0.45 * Math.sin(2 * Math.PI * (5 * t + 5 * t * t)))), 1], [gain(band(noise(1.5, r), geo([0, 900], [1.5, 2300]), 5), (t) => t / 1.5), 1.2]), 0.004, 0.02) },
  { name: "hoseWhip", lufs: -13.5, make: (r) => fade(mix(1.15, [gain(band(noise(1.15, r), geo([0, 1100], [0.07, 5200], [0.2, 1500]), 1.3), swell(0.03, 0.03, 0.14)), 3], [gain(high(noise(1.15, r), 2500), (t) => hit(0.0003, 0.05)(t - 0.06)), 1.2], [boing(0.58, 260), 0.8, 0.55]), 0.001, 0.1) },
  {
    // Water in the open beak: it swells up like a balloon, bursts at 0.75 s, squirts, and gets a plaster at 1.55 s.
    name: "hoseHurt", lufs: -13,
    make(r) {
      const s = 1.95, x = silence(s);
      put(x, rubber(r, 0.74, geo([0, 260], [0.74, 1150]), (t) => 0.35 + 0.65 * (t / 0.74)), 0, 0.7); put(x, gurgle(r, 0.7, 300, 1000, 16), 0, 0.4);
      put(x, level(mix(0.3, [gain(noise(0.3, r), hit(0.0004, 0.05)), 1], [sat(sine(0.3, geo([0, 520], [0.08, 170]), hit(0.001, 0.2)), 3), 0.8])), 0.75, 1); put(x, spray(r, 0.75, lin([0, 1], [0.35, 0.55], [0.75, 0])), 0.77, 0.45);
      put(x, say(r, 0.55, geo([0, 620], [0.15, 760], [0.55, 380]), swell(0.02, 0.25, 0.28), [[0, "a"], [0.3, "a"], [0.55, "u"]], 0.3), 0.82, 0.55); put(x, gain(band(noise(0.1, r), 1100, 1), hit(0.001, 0.06)), 1.55, 1.8);
      return fade(room(x, 0.12, 1, 0.8, 4200, 0.1), 0.002, 0.1);
    },
  },
  // The shows while nothing happens.
  { name: "hoseRoar", lufs: -18, make: (r) => fade(mix(1.25, [say(r, 0.5, geo([0, 130], [0.2, 210], [0.5, 150]), swell(0.08, 0.3, 0.12), [[0, "o"], [0.2, "a"], [0.5, "a"]], 1), 0.9], [gurgle(r, 0.6, 700, 260, 15), 0.7, 0.42], [plip(900), 0.7, 1.02]), 0.003, 0.05) },
  { name: "hoseHmpf", lufs: -19, make: (r) => fade(say(r, 0.36, geo([0, 210], [0.12, 250], [0.36, 160]), swell(0.02, 0.12, 0.2), [[0, "m"], [0.15, "u"], [0.36, "m"]], 0.3, 0.7), 0.002, 0.06) },
  { name: "hoseScratch", lufs: -22, make: (r) => fade(gain(band(noise(0.7, r), (t) => 1500 + 700 * Math.sin(2 * Math.PI * 6 * t), 2), (t) => Math.abs(Math.sin(2 * Math.PI * 3 * t)) ** 1.5 * (0.7 + 0.3 * Math.sin(2 * Math.PI * 80 * t))), 0.003, 0.05) },
  { name: "hoseHic", lufs: -18, make: (r) => fade(mix(0.24, [say(r, 0.14, geo([0, 330], [0.14, 680]), swell(0.008, 0.05, 0.08), [[0, "i"], [0.14, "i"]], 0), 1], [bubble(800, 0.06), 0.6, 0.12]), 0.001, 0.03) },
  // Its things. The laugh of a pipe, a sneeze at 1.05 s, a sniff and a fan, a bonk, and a splinter that comes out at 1.15 s.
  { name: "hoseGiggle", lufs: -17, make: (r) => { const x = silence(0.95); for (let k = 0; k < 7; k++) put(x, say(r, 0.1, geo([0, 520 - 18 * k], [0.1, 420 - 18 * k]), swell(0.01, 0.04, 0.045), [[0, "i"], [0.1, "e"]], 0, 0.4), k * 0.128, 1 - k * 0.08); return fade(x, 0.001, 0.05); } },
  { name: "hoseSneeze", lufs: -15, make: (r) => fade(mix(1.5, [say(r, 0.4, geo([0, 240], [0.4, 400]), swell(0.15, 0.2, 0.05), [[0, "a"], [0.4, "a"]], 0, 1), 0.45], [say(r, 0.3, geo([0, 330], [0.3, 520]), swell(0.1, 0.15, 0.05), [[0, "a"], [0.3, "i"]], 0, 1), 0.55, 0.6], [spray(r, 0.4, hit(0.003, 0.38)), 1, 1.05], [sat(sine(0.25, geo([0, 800], [0.2, 260]), hit(0.002, 0.2)), 3), 0.6, 1.05]), 0.002, 0.05) },
  { name: "hoseFan", lufs: -19, make: (r) => fade(mix(1.1, [gain(band(noise(1.1, r), geo([0, 1500], [0.35, 2600]), 3), (t) => swell(0.03, 0.06, 0.05)(t) + swell(0.03, 0.06, 0.06)(t - 0.17)), 1.6], [gain(band(noise(1.1, r, "pink"), 650, 0.9), (t) => (t < 0.4 ? 0 : Math.abs(Math.sin(2 * Math.PI * 3 * (t - 0.4))) ** 2)), 2.2]), 0.002, 0.08) },
  { name: "hoseBonk", lufs: -15.5, make: (r) => fade(mix(0.75, [clonk(r, 430), 0.9], [boing(0.6, 210, 9), 0.6, 0.08]), 0, 0.12) },
  { name: "hoseSplinter", lufs: -17, make: (r) => fade(mix(1.75, [rubber(r, 0.35, geo([0, 420], [0.35, 700]), swell(0.05, 0.25, 0.05)), 0.6, 0.02], [rubber(r, 0.45, geo([0, 460], [0.45, 920]), swell(0.05, 0.35, 0.05)), 0.8, 0.62], [plip(620), 1, 1.1], [say(r, 0.55, geo([0, 340], [0.55, 230]), swell(0.06, 0.25, 0.24), [[0, "a"], [0.55, "a"]], 0, 0.6), 0.6, 1.17]), 0.002, 0.08) },
  {
    // The exit, 0.5 s after the last hit. It squirts, ties itself into a knot, whistles its steam away, wakes as a sprinkler, and likes it.
    name: "hoseOut", lufs: -15,
    make(r) {
      const s = 6.1, x = silence(s), t = (a: number) => a - 0.5;
      put(x, spray(r, 0.65, lin([0, 0.8], [0.65, 0])), 0, 0.5); for (const [a, f] of [[1.25, 420], [1.6, 560], [1.9, 760]]) put(x, rubber(r, 0.3, geo([0, f], [0.3, f * 1.5]), swell(0.04, 0.18, 0.08)), t(a), 0.6);
      const w = geo([0, 1700], [0.3, 2100], [1.3, 620]); put(x, mix(1.3, [sine(1.3, w, swell(0.1, 0.7, 0.5)), 0.35], [gain(band(noise(1.3, r), w, 8), swell(0.1, 0.7, 0.5)), 1.6]), t(2.3), 0.8);
      put(x, say(r, 0.3, geo([0, 260], [0.3, 430]), swell(0.03, 0.17, 0.1), [[0, "o"], [0.3, "i"]], 0), t(4.3), 0.6);
      for (let k = 0; k < 6; k++) put(x, spray(r, 0.16, hit(0.004, 0.15)), t(4.9 + k * 0.25), 0.5); put(x, say(r, 0.6, geo([0, 330], [0.2, 420], [0.6, 390]), swell(0.05, 0.3, 0.25), [[0, "a"], [0.6, "a"]], 0, 0.3), t(5.3), 0.5);
      for (const [k, m] of [79, 84, 86, 91, 96].entries()) put(x, modes(0.8, hz(m), [[1, 1, 0.8], [2.76, 0.25, 0.3]], r), t(5.6 + k * 0.07), 0.2);
      return fade(room(level(x), 0.16, 1.1, 1, 4500, 0.12), 0.001, 0.3);
    },
  },
  { name: "sprinkler", lufs: -24, make: (r) => { const x = silence(0.95); for (let k = 0; k < 4; k++) put(x, spray(r, 0.16, hit(0.004, 0.15)), k * 0.22, 1 - 0.18 * k); return fade(x, 0.001, 0.05); } },
];
