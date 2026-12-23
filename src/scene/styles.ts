/** What is different from planet to planet: models, light, sky, sun. One table, so that no other file asks for the name of a place. */
import type { Dir, PlaceDef, V3 } from "../contract.ts";
import { ICE_MOODS, MOODS, type Mood, type MoodName } from "./moods.ts";
import type { SkyPalette } from "./space.ts";

export type Style = {
  /** Snow and ice instead of meadow and water. */
  cold: boolean;
  models: string[];
  /** Kinds of trees. The third is a pointed one. `far` is added for the rough shape. */
  trees: string[]; house(skin: number): string;
  moods: Record<MoodName, Mood>;
  /** The sun runs around this axis, so that no village lies in the night. Its height over the horizon as a tangent. */
  sun: { axis: Dir; rise: number };
  sky?: SkyPalette;
  /** Colours below and beside, for the reflections of each space. */
  ground: Record<"climb" | "globe" | "inside" | "boss", string>; light: Record<"climb" | "globe" | "inside" | "boss", string>;
  /** The planet behind the boss: where it stands, its size, the light behind its edge. */
  horizon: { middle: V3; scale: number; rim: number; color: string; light: V3; dim: number; /** It only sways, so that the frozen lake stays behind the boss. */ still?: boolean };
  /** The last picture: metres over the ground and behind the middle of the village, height of the point it looks at, lens, and from which side, in radians. */
  win: { high: number; back: number; at: number; fov: number; turn: number };
  turn: Record<"climb" | "globe" | "inside" | "boss", V3>;
};
const FLOATS = ["land0", "land1", "land2", "wheel", "star", "ornament0", "ornament1", "ornament2", "present0", "present1", "present2", "racecar", "icechunk", "shell0", "shell1", "shell2", "monster", "kid0", "kid1"];
const VILLAGE = ["house0", "house1", "house2", "house0burned", "house1burned", "house2burned", "lamp", "fence", "bridge", "well", "tree0", "tree1", "tree2", "tree0far", "tree1far", "tree2far", "bush0", "bush1", "rock0", "rock1", "rock2", "rim0", "rim1", "rim2", "flower0", "flower1"];
const ICE = ["cabin0", "cabin1", "cabin2", "cabin0burned", "cabin1burned", "cabin2burned", "icehouse0", "icelamp", "sledge", "fir0", "fir1", "fir0far", "fir1far", "crystal0", "crystal1", "crystal2", "slab0", "slab1", "slab2", "drift0", "geyser", "waterfall", "icepillar0", "icepillar1", "block0", "block1", "block2", "block3", "spaceplant"];
/** Packs that only one planet needs. */
export const LOCAL = [VILLAGE, ICE];

/** Low at the left of the village, for the arriving rocket too: one side of each house is warm, the other cool. */
export const SUN_AXIS: Dir = [0.548, -0.813, 0.194], SUN_RISE = 0.5;
const PINK: Style = {
  cold: false, models: [...VILLAGE, ...FLOATS], trees: ["tree0", "tree1", "tree2"], house: (skin) => `house${skin}`, moods: MOODS, sun: { axis: SUN_AXIS, rise: SUN_RISE },
  ground: { climb: "#2a3a9a", globe: "#a8427c", inside: "#10151c", boss: "#3a1a3a" }, light: { climb: "#ff9a55", globe: "#ffd09a", inside: "#ff8a3c", boss: "#ff7a5a" },
  horizon: { middle: [5, -47, -72], scale: 2.7, rim: 4, color: "#ff7a4a", light: [0.12, 0.5, -0.86], dim: 0.35 },
  win: { high: 9.5, back: 13, at: 0.5, fov: 40, turn: 0 },
  turn: { climb: [1.2, 0.3, 0], globe: [0, 0, 0], inside: [0, 0, 0], boss: [0.2, 2.2, 0] },
};
/** The sun stands lower, and a little in front: long shadows come toward the player, and the ice is lit from behind. */
const COLD: Style = {
  cold: true, models: [...ICE, ...FLOATS], trees: ["fir0", "fir1"], house: (skin) => (skin === 3 ? "icehouse0" : `cabin${skin}`), moods: ICE_MOODS, sun: { axis: [-0.36, -0.86, 0.2], rise: 0.36 },
  sky: { deep: "#04101f", cool: "#0f5f7c", ice: "#8ff0d8", violet: "#2f3f9a", rose: "#7a5ab8" },
  ground: { climb: "#1a4a7a", globe: "#9cc4d2", inside: "#0c2a3a", boss: "#1c4a5c" }, light: { climb: "#ffd0a0", globe: "#ffdcb0", inside: "#8fe8ff", boss: "#b0fff0" },
  horizon: { middle: [-6, -48, -72], scale: 2.7, rim: 1.5, color: "#a8f0e4", light: [-0.42, 0.45, -0.78], dim: 0.75, still: true },
  win: { high: 5.6, back: 15, at: 0.9, fov: 38, turn: 0.95 },
  turn: { climb: [1.2, 0.3, 0], globe: [0, 0, 0], inside: [0, 0, 0], boss: [0.2, 2.2, 0] },
};
const STYLES: Partial<Record<PlaceDef["id"], Style>> = { pink: PINK, ice: COLD };
export const styleOf = (place: PlaceDef): Style => STYLES[place.id] ?? PINK;
