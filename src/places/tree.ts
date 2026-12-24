import type { Dir, PlaceDef, V3 } from "../contract.ts";
import { GLOBE_R } from "../contract.ts";
import { cross, norm, rotate, tangent } from "../sim/math.ts";
import { at, grove } from "./spots.ts";

/** Metres from the middle of the round room to its flames, and degrees between two of them. */
const WALL = 9.5, FAN = 38;
const LONG = 36, CAVE = 13, MIDDLE = -(LONG + CAVE - 2);
const place = (i: number): V3 => { const a = (i * FAN * Math.PI) / 180; return [Math.sin(a) * WALL, -5.5, MIDDLE - Math.cos(a) * WALL]; };

/** Where the rocket hovers at the party, and to where it looks. */
const PARTY = { dir: at(0, -42), heading: at(0, 50) };
/** How wide the eleven friends are, in metres, in the order of the planets, and how large they are drawn. They stand in two rows: the first one behind, the second one in front, and so on. */
const SIZE = 0.85, WIDE = [1.5, 4.5, 4.2, 1.6, 2.9, 1.7, 2.5, 1.1, 2.2, 2.65, 1.95], GAP = 0.7, ROWS = [10.2, 6.4];
function friends(): Dir[] {
  const out: Dir[] = [], up = norm(PARTY.dir), ahead = tangent(PARTY.heading, up);
  ROWS.forEach((far, row) => {
    const who = WIDE.map((_, i) => i).filter((i) => i % 2 === row), long = who.reduce((a, i) => a + WIDE[i] * SIZE + GAP, -GAP), round = GLOBE_R * Math.sin(far / GLOBE_R);
    let x = -long / 2;
    for (const i of who) { const w = WIDE[i] * SIZE, way = rotate(ahead, up, -(x + w / 2) / round); out[i] = norm(rotate(up, norm(cross(up, way)), far / GLOBE_R)); x += w + GAP; }
  });
  return out;
}

/** Planet 11, the last one. The whole globe is the round crown of one gigantic pink tree at night. Balls of silver glass show a fire too, but only one flame has smoke and light. */
export const tree: PlaceDef = {
  id: "tree",
  boss: "glove",
  hue: "#e878ae",
  accent: "#1f7a4c",
  // Thick branches with snow. The top of the tree stands on flat ground: 10 m around it stay calm, and so does the place of the party.
  bumps: [
    { dir: at(88, 30), angle: 0.42, height: 2.6 }, { dir: at(-90, 26), angle: 0.42, height: 2.8 },
    { dir: at(110, -40), angle: 0.4, height: 2.2 }, { dir: at(-120, -34), angle: 0.42, height: 2.4 },
    { dir: at(176, 46), angle: 0.4, height: 2, flat: 0.3 }, { dir: at(30, -78), angle: 0.32, height: 1.4 },
  ],
  // Bowls of melted snow, with a candle under each.
  lakes: [{ dir: at(-26, 0), angle: 0.13 }, { dir: at(74, -14), angle: 0.13 }, { dir: at(152, -20), angle: 0.13 }],
  houses: [
    { dir: at(-37, -13), turn: 0.9, skin: 2 }, { dir: at(36, -17), turn: -0.9, skin: 0 }, // the first is at the end of the garland
    { dir: at(-42, -31), turn: 0.7, skin: 1 }, { dir: at(41, -34), turn: -0.7, skin: 2 }, { dir: at(-22, -62), turn: 0.3, skin: 0 }, { dir: at(-172, -8), turn: 0.4, skin: 1 }, // a lonely one on the far side
  ],
  kids: [
    { dir: at(-7, -30) }, { dir: at(7, -31) }, { dir: at(-15, -36) }, { dir: at(15, -36) }, { dir: at(-45, -17) },
    { dir: at(43, -23) }, { dir: at(31, -30) }, { dir: at(-33, -36) }, { dir: at(-165, -14) }, { dir: at(-31, -7) },
  ],
  // Candles, bows and small trees on the branches.
  trees: [
    ...grove(62, -40, 7, 5, 1.1), ...grove(-66, -44, 7, 5, 1.1), ...grove(66, 14, 6, 5, 1.2), ...grove(-74, 40, 6, 5, 1.2),
    ...grove(0, -74, 8, 6, 1.1), ...grove(104, 4, 7, 5, 1.2), ...grove(-104, -10, 6, 5, 1.2), ...grove(-140, 24, 7, 5, 1.15),
    ...grove(120, 44, 7, 5, 1.2), ...grove(-120, 56, 7, 5, 1.15), ...grove(178, -40, 8, 6, 1.1), ...grove(-94, -52, 7, 5, 1.1),
  ],
  fires: [
    { dir: at(20, -4), size: 4 }, // in the first view, with one mirror beside it
    { dir: at(-62, 20), size: 3, way: { kind: "fuse", path: [at(-62, 20), at(-56, 11), at(-48, 3), at(-40, -7)], speed: 0.2 } }, // along the garland to a house, lamp after lamp
    { dir: at(142, 8), size: 5, way: { kind: "leap", to: at(180, 8) } }, // far side: between two mirrors, and it leaps over one of them
  ],
  mirrors: [{ dir: at(38, -5), fire: 0 }, { dir: at(123, 7), fire: 2 }, { dir: at(161, 9), fire: 2 }],
  // The hill is the top of the tree. `gate`: from here all five balls are in the picture.
  opening: { dir: at(0, 26), kind: "balls", gate: at(0, -17) },
  comb: { mid: [0, -0.6, 0], r: 5.9, wall: 6.4, lids: [[-64, 19], [-32, 18], [0, 19], [32, 18], [64, 19]] },
  inside: { length: LONG, caveR: CAVE, fires: [{ pos: place(0), size: 5 }], pools: [[8, -5.4, MIDDLE + 4], [-8, -5.4, MIDDLE + 4]], hall: { places: [place(-1), place(0), place(1)] } },
  arrive: { dir: at(3, -42), heading: at(6, 50) },
  party: PARTY,
  friends: friends(),
};
