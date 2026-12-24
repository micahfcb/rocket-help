import { sea } from "../../places/sea.ts";
import { umbrella } from "../bosses/umbrella.ts";
import { ferry } from "../hiding.ts";
import type { PlaceRules } from "../places.ts";

/** Planet 7: use a light. */
export const seaRules: PlaceRules = {
  def: sea,
  boss: umbrella,
  needs: "land",
  growEvery: 24,
  hiding: ferry,
  gentle: { hearts: 5, tank: 5, sign: 0.2, open: 0.4, heat: 2, lookBack: true },
  offers: ["tank", "reach", "heart", "slot", "magnet", "split"],
  climb: [
    { at: -0.7, trail: 5, x: 0, to: 0 },
    { at: 1, trail: 9, x: 0, to: 3 }, { at: 2.2, put: "parasol", x: -4.4 }, { at: 2.9, rock: true, x: -4.6 },
    { at: 4.2, put: "land", x: 3 }, { at: 5.2, trail: 6, x: 2.8, to: 0 },
    // The clue: a dark lamp in the fog. Light shows what is there.
    { at: 6.4, buoy: true, x: -2.4, hides: "ornament" },
    { at: 14.4, trail: 6, x: 0, to: 3.4 }, { at: 15, put: "wheel", x: 3.4 }, { at: 15.6, put: "parasol", x: -5 },
    // Fork 1: a star between rocks, or a race car.
    { at: 17.6, rock: true, x: 0 }, { at: 19, rock: true, x: 0, z: 1.4 },
    { at: 17.4, trail: 6, x: -3.4, to: -5 }, { at: 19.2, put: "star", x: -4.8 }, { at: 18, put: "racecar", x: 4.6 },
    { at: 20.6, buoy: true, x: 2.4, hides: "land" },
    { at: 28, rock: true, x: 0.3 }, { at: 29.6, rock: true, x: -0.2, z: -1 },
    // Fork 2: left or right of the rocks. The sleepy monster in front of a wheel waits at another height on each planet.
    { at: 27.8, trail: 8, x: -3, to: -5 }, { at: 30, trail: 5, x: -5, to: -3 }, { at: 28.6, put: "parasol", x: -6 },
    { at: 29.4, put: "monster", x: 4.6 }, { at: 30.2, put: "wheel", x: 4.6 },
    { at: 31.4, buoy: true, x: 0, hides: "ornament" },
    { at: 32.6, trail: 6, x: -3, to: 2 }, { at: 37.4, put: "land", x: 2 }, { at: 37.6, rock: true, x: -4.2 }, { at: 38, trail: 7, x: 2, to: 0 },
  ],
  side: 1, moves: [19.8, 17.2],
  again: [
    { at: -0.7, trail: 5, x: 0, to: 0 },
    { at: 0.8, trail: 7, x: 0, to: -2.6 }, { at: 2.6, put: "land", x: -2.6 }, { at: 3.4, put: "parasol", x: 5 },
    { at: 4.4, trail: 5, x: -2.4, to: 0 }, { at: 5, buoy: true, x: 2.4, hides: "ornament" },
    { at: 12, rock: true, x: 0 }, { at: 13.2, rock: true, x: 0, z: 1.2 },
    { at: 12, put: "racecar", x: 4.4 }, { at: 12.4, put: "star", x: -4.8 }, { at: 13.9, trail: 6, x: -4.8, to: -2.5 },
    { at: 15.4, put: "wheel", x: 1.8 },
    { at: 17.8, rock: true, x: 0 }, { at: 19.8, put: "monster", x: -4.6 }, { at: 20.6, put: "wheel", x: -4.6 },
    { at: 21, trail: 8, x: 0.5, to: 2 }, { at: 22.6, put: "land", x: 2 }, { at: 22.2, rock: true, x: -3 }, { at: 23.2, trail: 7, x: 2, to: 0 },
  ],
};
