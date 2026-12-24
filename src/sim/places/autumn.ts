import { autumn } from "../../places/autumn.ts";
import { boot } from "../bosses/boot.ts";
import { mill } from "../hiding.ts";
import type { PlaceRules } from "../places.ts";

/** Planet 8: stop a fire before it comes. */
export const autumnRules: PlaceRules = {
  def: autumn,
  boss: boot,
  needs: "star",
  growEvery: 24,
  hiding: mill,
  gentle: { hearts: 5, tank: 5, sign: 0.2, open: 0.3, heat: 2.6, sparks: true, lookBack: true },
  offers: ["tank", "reach", "slot", "heart", "split", "magnet"],
  climb: [
    { at: -0.7, trail: 5, x: 0, to: 0 },
    { at: 1, trail: 8, x: 0, to: -2.8 }, { at: 2.4, put: "puffball", x: 4 }, { at: 2.9, rock: true, x: 4.8 },
    // The clue: the wind carries things. Whoever lets it, gets something good.
    { at: 4, stream: true, x: -2.8, to: 3.4, brings: "star" },
    { at: 9.6, trail: 6, x: 3, to: 0 }, { at: 10.4, put: "puffball", x: -4 }, { at: 11.6, put: "wheel", x: -3 }, { at: 12, rock: true, x: 4.4 },
    // Fork 1: a glass ball between rocks, or a race car.
    { at: 14.6, rock: true, x: 0 }, { at: 16, rock: true, x: 0, z: 1.4 },
    { at: 14.4, trail: 6, x: -3.4, to: -5 }, { at: 16.2, put: "ornament", x: -4.8 }, { at: 15, put: "racecar", x: 4.6 },
    { at: 19, stream: true, x: 2.6, to: -3.2, brings: "land" }, { at: 20.4, put: "puffball", x: -5 }, { at: 21.6, rock: true, x: -5 },
    { at: 25, trail: 5, x: 2, to: 0 }, { at: 26, put: "puffball", x: 3.4 },
    // Fork 2: left or right of the rocks. The sleepy monster in front of a wheel waits at another height on each planet.
    { at: 28, rock: true, x: 0.3 }, { at: 29.6, rock: true, x: -0.2, z: -1 },
    { at: 27.8, trail: 8, x: -3, to: -5 }, { at: 30, trail: 5, x: -5, to: -3 }, { at: 26.7, put: "monster", x: -4.6 }, { at: 27.5, put: "wheel", x: -4.6 },
    { at: 31.6, stream: true, x: 0, to: 2.6, brings: "star" }, { at: 33, rock: true, x: -4.6 },
    { at: 37.4, trail: 8, x: 2.4, to: 0 }, { at: 38.4, rock: true, x: 4.6 },
  ],
  side: -1, moves: [19.6, 21.2],
  again: [
    { at: -0.7, trail: 5, x: 0, to: 0 },
    { at: 0.8, trail: 6, x: 0, to: 2.4 }, { at: 2.6, put: "star", x: 2.4 }, { at: 3, put: "puffball", x: -4 },
    { at: 3.8, stream: true, x: 1.8, to: -2.6, brings: "ornament" }, { at: 9.4, put: "land", x: 2.4 },
    { at: 10, rock: true, x: 0 }, { at: 11.2, rock: true, x: 0, z: 1.2 },
    { at: 10, put: "racecar", x: 4.4 }, { at: 10.4, put: "wheel", x: -4.8 }, { at: 11.9, trail: 6, x: -4.8, to: -2.5 },
    { at: 14.2, stream: true, x: -1.6, to: 3, brings: "star" }, { at: 15.4, put: "puffball", x: -5 },
    { at: 19.6, put: "monster", x: -4.6 }, { at: 20.4, put: "wheel", x: -4.6 }, { at: 19.6, rock: true, x: 0 },
    { at: 21.4, trail: 8, x: 2.4, to: -1 }, { at: 23.2, trail: 7, x: -1, to: 0 }, { at: 23.6, rock: true, x: 4 },
  ],
};
