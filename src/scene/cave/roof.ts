/** The size of the attic on the orange planet. The picture and the eye both read it. No models here, so that tests can load it. */
import type { PlaceDef } from "../../contract.ts";
import { CAVE_FLOOR, caveZ } from "../../sim/cave.ts";

/** The models of the roof are 26 m wide. So much larger they stand here: the rocket flies 11 m to each side, and the eye behind it must stay under the roof. */
export const ROOF_SIZE = 1.4;
const HALF = 13 * ROOF_SIZE, KNEE = 2.2 * ROOF_SIZE, TOP = 13.2 * ROOF_SIZE;
/** The two end walls. */
export const roofEnds = (place: PlaceDef) => ({ back: caveZ(place) - place.inside.caveR - 0.4, front: 9 });
/** Metres from the middle to the slope, at a height in the world. */
export const roofHalf = (y: number) => Math.min(HALF, ((TOP - (y - CAVE_FLOOR)) * HALF) / (TOP - KNEE));
