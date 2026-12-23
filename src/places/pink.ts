import type { Dir, PlaceDef } from "../contract.ts";

/** Longitude and latitude in degrees. 0, 0 faces the arriving rocket (+z), 90 latitude is the top. */
const at = (lon: number, lat: number): Dir => {
  const a = (lon * Math.PI) / 180, b = (lat * Math.PI) / 180;
  return [Math.sin(a) * Math.cos(b), Math.sin(b), Math.cos(a) * Math.cos(b)];
};

/**
 * Trees stand in groves with calm meadow between them. Each grove: middle, size in degrees, number, largest scale.
 * The spots follow a sunflower pattern, so a grove is dense in the middle and loose at its edge.
 */
const grove = (lon: number, lat: number, spread: number, count: number, big: number) =>
  Array.from({ length: count }, (_, i) => {
    const r = spread * Math.sqrt((i + 0.4) / count), a = i * 2.4 + lon;
    return { dir: at(lon + (r * Math.cos(a)) / Math.cos((lat * Math.PI) / 180), lat + r * Math.sin(a)), scale: big * (1 - 0.42 * Math.sqrt(i / count) - 0.1 * (i % 2)) };
  });

/** Planet 1. Pink meadows, a village in front, one tall hill with the cave on the far side. */
export const pink: PlaceDef = {
  id: "pink",
  boss: "egg",
  hue: "#e86aa8",
  accent: "#ffc21a",
  bumps: [
    { dir: at(165, 32), angle: 0.62, height: 6.2 }, // the hill with the cave
    { dir: at(128, 8), angle: 0.36, height: 2.4 },
    { dir: at(-70, 40), angle: 0.42, height: 1.9 },
    { dir: at(-120, -25), angle: 0.5, height: 2.6 },
    { dir: at(55, -38), angle: 0.4, height: 1.7 },
    { dir: at(8, 18), angle: 0.5, height: 0.5, flat: 0.7 }, // the village terrace
  ],
  lakes: [{ dir: at(-38, 2), angle: 0.27 }, { dir: at(92, -14), angle: 0.17 }],
  houses: [
    { dir: at(-4, 27), turn: 0.4, skin: 0 }, { dir: at(12, 30), turn: -0.5, skin: 1 },
    { dir: at(22, 18), turn: 1.2, skin: 2 }, { dir: at(-10, 13), turn: 2.4, skin: 1 },
    { dir: at(7, 8), turn: 3.0, skin: 0 }, { dir: at(66, 22), turn: 0.2, skin: 2 },
  ],
  kids: [
    { dir: at(2, 21) }, { dir: at(6, 20) }, { dir: at(-3, 18) }, { dir: at(14, 22) }, { dir: at(-22, 9) },
    { dir: at(-24, 6) }, { dir: at(60, 17) }, { dir: at(140, 30) }, { dir: at(-60, 30) }, { dir: at(18, 6) },
  ],
  trees: [
    ...grove(-2, 45, 9, 8, 1.2), // the wood behind the village
    ...grove(47, 36, 5, 4, 1.1), // behind the fire at the village
    ...grove(-47, 26, 4, 3, 0.95), // between the first meadow and the hill
    ...grove(46, 3, 6, 5, 1.2), // the wood below the village
    ...grove(6, -10, 4, 3, 0.95), ...grove(-14, -30, 8, 6, 1.2),
    ...grove(-62, 14, 6, 5, 1.3), ...grove(-98, 42, 7, 5, 1.15), ...grove(-140, 6, 9, 7, 1.3),
    ...grove(74, 38, 7, 5, 1.3), ...grove(112, 14, 5, 4, 1.1), ...grove(140, -16, 8, 6, 1.2),
    ...grove(-170, 58, 6, 4, 0.9), ...grove(-165, -4, 7, 5, 1.2), ...grove(60, -60, 9, 5, 1.1),
    { dir: at(17, 25), scale: 0.8 }, { dir: at(1, 14), scale: 0.72 }, { dir: at(59, 25), scale: 1 }, { dir: at(-48, -20), scale: 1.1 },
  ],
  // Each asks for another plan. The ways are explained in src/sim/README.md.
  fires: [
    { dir: at(-31, 23), size: 5 }, // on the meadow by the lake, ahead on arrival: big and calm. Hold the jet, refill at the lake
    { dir: at(40, 26), size: 3, way: { kind: "creep", to: at(26, 22), speed: 0.3 } }, // it creeps to the village: go there first
    { dir: at(112, 34), size: 3, way: { kind: "leap", to: at(130, 22) } }, // behind the eastern hill: it leaps toward the cave
    { dir: at(-120, -16), size: 1.6, way: { kind: "group", count: 3, spread: 2.3, again: 3.2 } }, // behind the western hill: sweep them
  ],
  opening: { dir: at(178, 14), kind: "cave" },
  inside: { length: 46, caveR: 13, fires: [{ pos: [0, -5.5, -60], size: 5 }], pools: [[-7.5, -5.4, -54]] },
  arrive: { dir: at(-5, 3), heading: at(-5, 93) },
};
