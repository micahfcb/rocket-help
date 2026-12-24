import { tree } from "../../places/tree.ts";
import { glove } from "../bosses/glove.ts";
import { lids } from "../lids.ts";
import type { PlaceRules } from "../places.ts";

/** Planet 11, the last one: tell the real one from its picture in a mirror. */
export const treeRules: PlaceRules = {
  def: tree,
  boss: glove,
  needs: "land",
  growEvery: 24,
  hiding: lids,
  gentle: { hearts: 5, tank: 5, sign: 0.5, open: 0.5, heat: 2.6, lookBack: true },
  offers: ["heart", "tank", "slot", "reach", "magnet", "split"],
  climb: [
    { at: -0.7, trail: 5, x: 0, to: 0 },
    { at: 1, trail: 8, x: 0, to: 2.8 }, { at: 2.4, put: "land", x: 3 }, { at: 2.9, rock: true, x: -4.8 },
    // The lesson: two mirror balls, and only one flame smokes.
    { at: 5, balls: 2, x: 1, hides: "star" },
    { at: 14, trail: 6, x: -3, to: 0 }, { at: 14.6, put: "puffball", x: 4.4 }, { at: 15.4, rock: true, x: -4.6 },
    // Fork 1: a glass ball between lumps of snow, or a quiet way.
    { at: 18, rock: true, x: 0 }, { at: 19.2, rock: true, x: 0, z: 1.4 },
    { at: 17.8, trail: 6, x: -3.4, to: -5 }, { at: 19.4, put: "ornament", x: -4.8 }, { at: 17.6, put: "monster", x: 4.6 }, { at: 18.4, put: "land", x: 4.6 },
    // Once more, with three.
    { at: 22.6, balls: 3, x: 0, hides: "land" },
    { at: 28, trail: 7, x: -2.6, to: 1.6 },
    { at: 31.6, buoy: true, x: 3.4, hides: "wheel" }, { at: 32.4, rock: true, x: -3.6 }, { at: 34, put: "racecar", x: -1.4 },
    { at: 35.8, put: "land", x: 2.4 }, { at: 37, trail: 8, x: 2.4, to: 0 },
  ],
  side: 1, moves: [19.4, 17.6, 21],
  again: [
    { at: -0.7, trail: 5, x: 0, to: 0 },
    { at: 0.8, trail: 6, x: 0, to: 2.4 }, { at: 2.6, put: "land", x: 2.4 },
    { at: 4, balls: 2, x: 0, hides: "star" },
    { at: 13, rock: true, x: 0 }, { at: 14.2, rock: true, x: 0, z: 1.2 },
    { at: 13, put: "racecar", x: 4.4 }, { at: 13.4, put: "ornament", x: -4.8 }, { at: 14.8, trail: 6, x: -4.8, to: -2.5 },
    { at: 19.4, put: "monster", x: -4.6 }, { at: 20.2, put: "land", x: -4.6 }, { at: 17.2, rock: true, x: 0 },
    { at: 20, put: "land", x: 2 }, { at: 21.8, trail: 8, x: 2.4, to: -1 }, { at: 23.6, trail: 6, x: -1, to: 0 },
  ],
};
