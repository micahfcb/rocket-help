import { race } from "../../places/race.ts";
import { light } from "../bosses/light.ts";
import { pit } from "../hiding.ts";
import type { PlaceRules } from "../places.ts";

/** Planet 10: stop a car with a red light, and be at the next light before it. */
export const raceRules: PlaceRules = {
  def: race,
  boss: light,
  needs: "ornament",
  growEvery: 24,
  hiding: pit,
  gentle: { hearts: 5, tank: 5, sign: 0.3, open: 0.4, heat: 2.6 },
  offers: ["heart", "tank", "reach", "slot", "split", "magnet"],
  climb: [
    { at: -0.7, trail: 5, x: 0, to: 0 },
    { at: 1, trail: 8, x: 0, to: 2.8 }, { at: 2.4, put: "ornament", x: 3 }, { at: 2.9, rock: true, x: -4.8 },
    // The clue: at red the cars brake, and there is a way through.
    { at: 5, row: [{ x: 1.6, hides: "star" }] },
    { at: 9, trail: 5, x: 1.6, to: -3 },
    { at: 14, trail: 6, x: -3, to: 0 }, { at: 15, put: "racecar", x: 4.2 }, { at: 15.4, rock: true, x: -4.6 },
    // Fork 1: a glass ball between rocks, or a quiet way.
    { at: 18, rock: true, x: 0 }, { at: 19.2, rock: true, x: 0, z: 1.4 },
    { at: 17.8, trail: 6, x: -3.4, to: -5 }, { at: 19.4, put: "ornament", x: -4.8 }, { at: 31, put: "monster", x: -4.6 }, { at: 31.8, put: "land", x: -4.6 },
    // Two lights: both are right, and something else is behind each.
    { at: 22.6, row: [{ x: -3.6, hides: "land" }, { x: 3.6, hides: "ornament" }] },
    { at: 27, trail: 5, x: 3, to: 0 },
    { at: 32, trail: 7, x: 0, to: 3 }, { at: 33.4, rock: true, x: -2.5 }, { at: 34.4, put: "wheel", x: 3.4 },
    { at: 37, trail: 8, x: 2.4, to: 0 },
  ],
  side: -1, moves: [17.6, 20.8, 19.2],
  again: [
    { at: -0.7, trail: 5, x: 0, to: 0 },
    { at: 0.8, trail: 6, x: 0, to: 2.4 }, { at: 2.6, put: "ornament", x: 2.4 },
    { at: 4, row: [{ x: -1.6, hides: "star" }] },
    { at: 13, rock: true, x: 0 }, { at: 14.2, rock: true, x: 0, z: 1.2 },
    { at: 13, put: "racecar", x: 4.4 }, { at: 13.4, put: "ornament", x: -4.8 }, { at: 14.8, trail: 6, x: -4.8, to: -2.5 },
    { at: 17.6, put: "monster", x: -4.6 }, { at: 18.4, put: "land", x: -4.6 }, { at: 17.2, rock: true, x: 0 },
    { at: 20, put: "ornament", x: 2 }, { at: 21.8, trail: 8, x: 2.4, to: -1 }, { at: 23.6, trail: 6, x: -1, to: 0 },
  ],
};
