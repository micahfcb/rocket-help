import { honey } from "../../places/honey.ts";
import { clock } from "../bosses/clock.ts";
import { lids } from "../lids.ts";
import type { PlaceRules } from "../places.ts";

/** Planet 6: notice what differs. */
export const honeyRules: PlaceRules = {
  def: honey,
  boss: clock,
  needs: "wheel",
  growEvery: 24,
  hiding: lids,
  gentle: { hearts: 5, tank: 5, sign: 0.25, open: 0.6, heat: 2, sparks: true, lookBack: true },
  offers: ["slot", "tank", "heart", "magnet", "reach", "split"],
  climb: [
    { at: -0.7, trail: 5, x: 0, to: 0 },
    { at: 1, trail: 9, x: 0, to: 3.2 }, { at: 2.9, rock: true, x: -4.6 },
    { at: 4.2, put: "wheel", x: 3.2 }, { at: 5.2, trail: 6, x: 3, to: 0 },
    // The clue: two lids side by side. One is dark and drips fast.
    { at: 6.4, lumps: true, x: 2.6 },
    { at: 14.4, put: "ornament", x: -3.6 }, { at: 13.8, trail: 6, x: 0, to: -3.6 },
    // Fork 1: a star between rocks, or a race car.
    { at: 16.8, rock: true, x: 0 }, { at: 18.2, rock: true, x: 0, z: 1.4 },
    { at: 16.6, trail: 6, x: 3.4, to: 5 }, { at: 18.4, put: "star", x: 4.8 }, { at: 17.2, put: "racecar", x: -4.6 },
    { at: 21.4, trail: 6, x: 2, to: 0 }, { at: 22.8, put: "wheel", x: 0 },
    // Once more, and now he knows what to look for.
    { at: 24.4, lumps: true, x: -2.6 },
    { at: 31, rock: true, x: 0.3 }, { at: 32.6, rock: true, x: -0.2, z: -1 },
    // Fork 2: left or right of the rocks. The sleepy monster in front of a star waits at another height on each planet.
    { at: 30.8, trail: 8, x: 3, to: 5 }, { at: 33, trail: 5, x: 5, to: 3 },
    { at: 35, put: "monster", x: -4.6 }, { at: 35.8, put: "star", x: -4.6 },
    { at: 35.4, put: "wheel", x: 1.6 }, { at: 36, trail: 8, x: 2, to: -1 }, { at: 37.6, rock: true, x: 4.2 }, { at: 38.4, trail: 5, x: -1, to: 0 },
  ],
  side: -1, moves: [17.8, 20.2],
  again: [
    { at: -0.7, trail: 5, x: 0, to: 0 },
    { at: 0.8, trail: 7, x: 0, to: -2.6 }, { at: 2.6, put: "wheel", x: -2.6 },
    { at: 4.4, trail: 5, x: -2.4, to: 0 }, { at: 5, lumps: true, x: 2.6 },
    { at: 12, rock: true, x: 0 }, { at: 13.2, rock: true, x: 0, z: 1.2 },
    { at: 12, put: "racecar", x: 4.4 }, { at: 12.4, put: "star", x: -4.8 }, { at: 13.9, trail: 6, x: -4.8, to: -2.5 },
    { at: 16.2, put: "wheel", x: -1.4 }, { at: 17.8, rock: true, x: 0.2 }, { at: 17.8, put: "monster", x: 4.6 }, { at: 18.6, put: "ornament", x: 4.6 },
    { at: 17.6, trail: 8, x: -3, to: -4.6 }, { at: 21, trail: 8, x: -2, to: 2 }, { at: 22.2, rock: true, x: -3 }, { at: 23.2, trail: 7, x: 2, to: 0 },
  ],
};
