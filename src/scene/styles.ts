/** What is different from planet to planet: models, light, sky, sun. One table, so that no other file asks for the name of a place. */
import type { Dir, PlaceDef, V3 } from "../contract.ts";
import { AUTUMN_MOODS, FARM_MOODS, GREEN_MOODS, HONEY_MOODS, ICE_MOODS, MOODS, ORANGE_MOODS, RACE_MOODS, RED_MOODS, SEA_MOODS, TREE_MOODS, type Mood, type MoodName } from "./moods.ts";
import type { SkyPalette } from "./space.ts";

export type Style = {
  /** Snow and ice instead of meadow and water. */
  cold: boolean;
  /** Desert and layered stone. */
  dry?: boolean;
  /** Moss, puddles and a pearl sky after rain. */
  wet?: boolean;
  /** A city at the blue hour: wet stone, lamps, roofs. */
  town?: boolean;
  /** Wax and honey in the evening sun. */
  honey?: boolean;
  /** Open water under the moon. */
  sea?: boolean;
  /** A wood in the wind: tall thin trees, leaves in the air, a windmill. */
  fall?: boolean;
  /** A vegetable garden at noon: black earth in rows, giant carrots, a greenhouse. */
  farm?: boolean;
  /** A race track in the desert: yellow sand, a road around the ball, garages. */
  race?: boolean;
  /** The last planet: the ball is the crown of one gigantic pink fir at night. */
  tree?: boolean;
  /** Colour of the dark smoke over a flame. */
  soot?: V3;
  models: string[];
  /** Its room inside has its own pack, and that one takes turns with the pack of the globe: only one of them lies on the graphics card. */
  room?: { inside: string[]; outside: string[] };
  /** Kinds of trees. The third is a pointed one. `far` is added for the rough shape. */
  trees: string[]; house(skin: number): string; /** Looks of the houses in their order, where the place itself does not say it well. */ skins?: number[];
  moods: Record<MoodName, Mood>;
  /** The sun runs around this axis, so that no village lies in the night. Its height over the horizon as a tangent. */
  sun: { axis: Dir; rise: number };
  sky?: SkyPalette;
  /** Colours below and beside, for the reflections of each space. */
  ground: Record<"climb" | "globe" | "inside" | "boss", string>; light: Record<"climb" | "globe" | "inside" | "boss", string>;
  /** The planet behind the boss: where it stands, its size, the light behind its edge. */
  horizon: { middle: V3; scale: number; rim: number; color: string; light: V3; dim: number; /** It only sways, so that the frozen lake stays behind the boss. */ still?: boolean };
  /** The last picture: metres over the ground and behind the middle of the village, height of the point it looks at, lens, and from which side, in radians. */
  win: { high: number; back: number; at: number; fov: number; turn: number; /** From the village (0) to the head of the sleeping animal (1): the middle of the picture. */ lean?: number };
  turn: Record<"climb" | "globe" | "inside" | "boss", V3>;
  /** The fight takes place before cream and gold: cool light on the edge of the rocket (0 to 1), a thin dark line around it, and cool shade in the air behind it (0 to 1). */
  apart?: { edge: string; edgePower: number; line: string; shade: string; shadePower: number };
};
const FLOATS = ["land0", "land1", "land2", "wheel", "star", "ornament0", "ornament1", "ornament2", "present0", "present1", "present2", "racecar", "icechunk", "shell0", "shell1", "shell2", "monster", "kid0", "kid1"];
const VILLAGE = ["house0", "house1", "house2", "house0burned", "house1burned", "house2burned", "lamp", "fence", "bridge", "well", "tree0", "tree1", "tree2", "tree0far", "tree1far", "tree2far", "bush0", "bush1", "rock0", "rock1", "rock2", "rim0", "rim1", "rim2", "flower0", "flower1"];
const ICE = ["cabin0", "cabin1", "cabin2", "cabin0burned", "cabin1burned", "cabin2burned", "icehouse0", "icelamp", "sledge", "fir0", "fir1", "fir0far", "fir1far", "crystal0", "crystal1", "crystal2", "slab0", "slab1", "slab2", "slab0far", "slab1far", "slab2far", "drift0", "geyser", "waterfall", "icepillar0", "icepillar1", "block0", "block1", "block2", "block3", "spaceplant"];
const RED = ["clay0", "clay1", "clay2", "clay0burned", "clay1burned", "clay2burned", "cactus0", "cactus1", "cactus0far", "cactus1far", "arch0", "mesa0", "mesa1", "mesa2", "spring", "jar", "chime", "feather", "rib", "streetlamp", "clock", "comet", "drop"], SLEEPER = ["sleeper"];
const GREEN = ["giftribbon", "giftknot", "giftpaper", "giftbox", "giftgate", "giftmoss", "teapot0", "gourd0", "gourd1", "teapot0burned", "gourd0burned", "gourd1burned", "clover0", "clover1", "clover0far", "clover1far", "fern0", "fern0far", "fernroll0",
  "toadstool0", "toadstool0far", "lantern0", "lantern0far", "mossrock0", "mossrock1", "mossrock2", "ribbonpath", "ribbonpathburned", "leafhat"];
const WORKSHOP = ["dollhouse", "jackbox", "boxstack", "toyspring", "papertree", "clockwheel"];
const ORANGE = ["town0", "town1", "town2", "town3", "town0burned", "town1burned", "town2burned", "town3burned", "town0far", "town1far", "town2far", "town3far", "clocktower", "stairs", "skybridge", "skybridgefar",
  "bay", "curtainL", "curtainR", "burnedL", "burnedR", "cat", "bather", "baker", "stall", "stallfar", "lamppost", "lamppostfar", "washline", "washlinefar", "apple", "landbite"];
const ATTIC = ["storey0", "storey1", "atticbay", "atticfloor", "atticwall", "horse", "bear", "blocks", "toydrum", "spintop", "chest", "hanglamp"];
const HONEY = ["hive0", "hive1", "hive2", "hive0burned", "hive1burned", "hive2burned", "hive0far", "hive1far", "hive2far", "combhill", "comb0", "comb1", "lid", "lidhot", "lidopen", "drip", "driphot",
  "bee", "beefly", "beeyawn", "beefar", "lampflower0", "lampflower1", "lampflower0far", "cellfloor0", "cellfloor1", "cellfloor2", "cellfloor0far", "cellfloor1far", "cellfloor2far", "dewdrop", "landwax"];
const DOME = ["domewall0", "domewall1", "domecrown", "domefloor0", "domefloor1", "waxcone", "waxicicle", "hangcomb0", "hangcomb1", "honeydrop", "splash", "cradle", "honeypot", "domegate"];
/** The sea and the deck of its ferry. A name that is not baked yet has a stand-in. */
const SEA = ["lighthouse", "lighthousefar", "sealamp", "isle0", "isle1", "isle2", "stilt0", "stilt1", "stilt2", "stilt0burned", "stilt1burned", "stilt2burned", "stilt0far", "stilt1far", "stilt2far", "ferry", "ferryfar", "barge", "boat0", "boat1", "boat0far", "boat1far",
  "pier", "buoy", "buoylit", "sealantern0", "sealantern1", "sealantern2", "cord", "post", "net", "searock0", "searock1", "gull", "gullfly", "fish", "paperboat", "parasol", "parasolhat0", "parasolhat1"], SEADECK = ["deckship", "decklantern0", "decklantern1", "decklantern2"];
const AUTUMN = ["mill", "millfar", "mill-cap", "mill-sail", "pile0", "pile1", "pile2", "mush0", "mush1", "mush2", "mush0burned", "mush1burned", "mush2burned", "mush0far", "mush1far", "mush2far", "tall0", "tall1", "tall2", "tall0far", "tall1far", "tall2far", "rake", "lantern", "basket", "kite", "hedgehog", "snail", "puffball", "gallery", "barrel", "plank"];
const FARM = ["greenhouse", "greenhousefar", "pumpkin0", "pumpkin1", "pumpkin2", "pumpkin0far", "pumpkin1far", "pumpkin2far", "cabbage0", "cabbage0far", "cabbage1", "corn", "cornfar", "beans", "beansfar", "hole", "carrot", "mole", "hump", "heap", "rainbarrel", "sprout", "bed", "scarecrow", "can", "wheelbarrow", "gardenfence"];
/** Inside the greenhouse. The pack `farm` stays awake beside it: heap, carrots, mole and barrel come from there. */
const GLASSHALL = ["hallwall0", "hallwall1", "hallcolumn", "hallpetal", "hangpot0", "hangpot1", "potstack", "tomatorack", "pottingtable", "waterrun", "waterstream", "barrelwater", "tapdrop", "leafscatter"];
/** Packs that only one planet needs. */
/** Cars, tanker, lights and the gate are put together with racers.ts. */
const RACE = ["looping", "pit", "pit-gate", "garage0", "bow", "signal", "signal-red", "signal-green", "signal-hand", "car", "racewheel", "carno0", "carno1", "carno2", "racer", "racer-arm", "tanker", "tanker-lid", "garage1", "stand", "racerfar", "racerock0", "racerock1", "racerock2", "flags", "cactus", "pump", "mechanic", "cone", "tyres", "racebridge", "loopingfar", "pitfar", "garage0far", "garage1far", "standfar", "carfar", "tankerfar"];
/** The pink fir. Names that are not baked yet have a stand-in. */
const TREE = ["branch0", "branch1", "branch2", "branch0far", "branch1far", "branch2far", "top", "topstar", "home0", "home1", "home2", "mirror", "ball", "cap", "garlandlamp", "trunk", "meltbowl", "candle", "snow0", "snow1"];
/** Inside the mirror ball. */
const TREEIN = ["tile", "petal", "glassbowl"];
export const LOCAL = [VILLAGE, ICE, RED, SLEEPER, GREEN, WORKSHOP, ORANGE, ATTIC, HONEY, DOME, SEA, SEADECK, AUTUMN, FARM, GLASSHALL, RACE, TREE, TREEIN];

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
  turn: { climb: [1.2, -0.5, 0.5], globe: [0, 0, 0], inside: [0, 0, 0], boss: [0.2, 2.2, 0] },
};
/** Golden dusk. The sun stands low in the west, over the tail of the sleeping animal: its flank and the houses glow, and long shadows run over the sand. */
const DRY: Style = {
  cold: false, dry: true, soot: [0.115, 0.076, 0.056], models: [...RED, ...SLEEPER, ...FLOATS], trees: ["cactus0", "cactus1"], house: (skin) => `clay${skin}`, moods: RED_MOODS, sun: { axis: [0.44, -0.86, 0.26], rise: 0.4 },
  sky: { deep: "#12061c", cool: "#4a2a8a", ice: "#ffc890", violet: "#7a2a6a", rose: "#e0603a" },
  ground: { climb: "#5a2a4a", globe: "#a8543a", inside: "#4a2a20", boss: "#4a1a24" }, light: { climb: "#ffb070", globe: "#ffc080", inside: "#ffcc98", boss: "#ff9a6a" },
  horizon: { middle: [5, -47, -72], scale: 2.7, rim: 1.5, color: "#ff9a4a", light: [0.12, 0.5, -0.86], dim: 0.4 },
  win: { high: 7, back: 18.5, at: 1.6, fov: 40, turn: -1.2, lean: 0.42 },
  turn: { climb: [1.0, 0.9, -0.3], globe: [0.3, 1.2, 0], inside: [0, 0, 0], boss: [0.2, 2.2, 0] },
};
/** A bright pearl morning after rain. The sun comes from the left and lights the front of the giant present. */
const WET: Style = {
  cold: false, wet: true, soot: [0.13, 0.13, 0.135], models: [...GREEN, ...WORKSHOP, ...FLOATS], room: { inside: WORKSHOP, outside: GREEN }, trees: ["clover0", "fern0", "clover1"], house: (skin) => ["teapot0", "gourd0", "gourd1"][skin], moods: GREEN_MOODS, sun: { axis: [0.40, -0.87, 0.28], rise: 0.72 },
  sky: { deep: "#0a2a30", cool: "#2f8a80", ice: "#d8f4e4", violet: "#4a7ab0", rose: "#f0c890" },
  ground: { climb: "#2a5a5a", globe: "#6f9a5a", inside: "#2a3420", boss: "#24402a" }, light: { climb: "#fff0d0", globe: "#fff0d0", inside: "#ffd9a0", boss: "#fff0d0" },
  horizon: { middle: [5, -47, -72], scale: 2.7, rim: 0.5, color: "#f4ffe4", light: [-0.55, 0.62, 0.3], dim: 1 },
  win: { high: 8, back: 19, at: 1.8, fov: 40, turn: -0.5, lean: 0.38 },
  turn: { climb: [1.3, -0.35, -0.25], globe: [0, 0, 0], inside: [0, 0, 0], boss: [0.2, 2.2, 0] },
};
/** The blue hour: the sun is gone, the moon stands high at the left, and the city lights itself. */
const DUSKY: Style = {
  cold: false, town: true, soot: [0.075, 0.070, 0.090], models: [...ORANGE, ...ATTIC, ...FLOATS], room: { inside: ATTIC, outside: ORANGE }, trees: [], house: (skin) => `town${skin}`, moods: ORANGE_MOODS, sun: { axis: [0.40, -0.87, 0.28], rise: 0.8 },
  sky: { deep: "#050a24", cool: "#1f3f9a", ice: "#ffd0a0", violet: "#4a3fa8", rose: "#e07a5a" },
  ground: { climb: "#2a3470", globe: "#3a4a80", inside: "#4a2f22", boss: "#1c2450" }, light: { climb: "#ffc080", globe: "#ffb870", inside: "#ffb870", boss: "#ffb870" },
  horizon: { middle: [5, -55, -74], scale: 2.7, rim: 0.8, color: "#ffa060", light: [-0.5, 0.6, 0.35], dim: 0.4 },
  win: { high: 8, back: 18, at: 1.8, fov: 40, turn: 0.1 },
  turn: { climb: [1.5, 0.2, 0.9], globe: [0, 0, 0], inside: [0, 0, 0], boss: [0.2, 2.2, 0] },
};
/** Very late gold: the sun stands low behind the hill of cells and shines through everything that is made of wax. */
const AMBER: Style = {
  cold: false, honey: true, soot: [0.090, 0.062, 0.062], models: [...HONEY, ...DOME, ...FLOATS], room: { inside: DOME, outside: HONEY }, trees: ["lampflower0", "lampflower1"], house: (skin) => `hive${skin}`, moods: HONEY_MOODS, sun: { axis: [-0.86, -0.42, 0.28], rise: 0.5 },
  sky: { deep: "#160a24", cool: "#5a3a9a", ice: "#ffd890", violet: "#6a3a90", rose: "#f0a040" },
  ground: { climb: "#4a2f5a", globe: "#a8683a", inside: "#6a3410", boss: "#7a4a34" }, light: { climb: "#ffc880", globe: "#ffc870", inside: "#ffc060", boss: "#ffc870" },
  horizon: { middle: [5, -55, -74], scale: 2.7, rim: 1.2, color: "#ffc060", light: [-0.5, 0.6, -0.1], dim: 0.7 },
  win: { high: 8, back: 18, at: 1.8, fov: 40, turn: 0.15 },
  turn: { climb: [1.2, 0.3, -0.6], globe: [0, 0, 0], inside: [0, 0, 0], boss: [0.2, 2.2, 0] },
  apart: { edge: "#6cc8ff", edgePower: 0.95, line: "#1c1450", shade: "#3a1c4c", shadePower: 0.28 },
};
/** Milky moonlight over the sea. The full moon stands in front of the arriving rocket, so rocks and boats are dark shapes before bright water. */
const MOONY: Style = {
  cold: false, sea: true, soot: [0.095, 0.115, 0.135], models: [...SEA, ...SEADECK, ...FLOATS], room: { inside: SEADECK, outside: SEA }, trees: [], house: (skin) => `stilt${skin}`, moods: SEA_MOODS, sun: { axis: [-0.94, 0.16, 0.30], rise: 0.46 },
  sky: { deep: "#0a2440", cool: "#3f8fc8", ice: "#e4f6ff", violet: "#5a86c8", rose: "#a8d8f0" },
  ground: { climb: "#2a5a8a", globe: "#5aa0c8", inside: "#3a7088", boss: "#4a8cb0" }, light: { climb: "#e8f6ff", globe: "#e8f6ff", inside: "#ffd9a0", boss: "#e8f6ff" },
  horizon: { middle: [5, -55, -74], scale: 2.7, rim: 1, color: "#d0ecff", light: [-0.5, 0.6, -0.1], dim: 0.8 },
  win: { high: 9, back: 20, at: 2.7, fov: 42, turn: 0.12 },
  turn: { climb: [0.9, 0.5, 0.7], globe: [0, 0, 0], inside: [0, 0, 0], boss: [0.2, 2.2, 0] },
};
/** The low sun stands behind the wood, on the right of the mill in the first view: the sails glow, and long shadows come toward the player. */
const WINDY: Style = {
  cold: false, fall: true, soot: [0.080, 0.078, 0.082], models: [...AUTUMN, ...FLOATS], trees: ["tall0", "tall1", "tall2"], house: (skin) => `mush${skin}`, moods: AUTUMN_MOODS, sun: { axis: [-0.64, 0.70, 0.30], rise: 0.40 },
  sky: { deep: "#08202a", cool: "#2f6a78", ice: "#ffe0b0", violet: "#4a6a80", rose: "#e09a5a" },
  ground: { climb: "#3a4a50", globe: "#6a6a48", inside: "#5a5a44", boss: "#6a5a44" }, light: { climb: "#ffd8a0", globe: "#ffd098", inside: "#ffd098", boss: "#ffd098" },
  horizon: { middle: [5, -55, -74], scale: 2.7, rim: 1, color: "#ffd090", light: [-0.5, 0.6, -0.1], dim: 0.7 },
  win: { high: 9.5, back: 18.5, at: 2.7, fov: 42, turn: -0.25, lean: 0.42 },
  turn: { climb: [1.15, 0.6, 0.35], globe: [0, 0, 0], inside: [0, 0, 0], boss: [0.2, 2.2, 0] },
  apart: { edge: "#6cc8ff", edgePower: 0.9, line: "#08202e", shade: "#2a4046", shadePower: 0.28 },
};
/** Noon. The sun stands high on the left behind the arriving rocket: the panes of the greenhouse flash, and all shadows are short. */
const SUNNY: Style = {
  cold: false, farm: true, soot: [0.070, 0.066, 0.070], models: [...FARM, ...GLASSHALL, ...FLOATS], room: { inside: GLASSHALL, outside: [] }, trees: ["corn", "beans"], house: (skin) => `pumpkin${skin}`, moods: FARM_MOODS, sun: { axis: [0.37, -0.72, -0.59], rise: 1.35 },
  sky: { deep: "#0a2350", cool: "#2f7fd0", ice: "#e8f6ff", violet: "#4a7ac0", rose: "#9ad0f0" },
  ground: { climb: "#3a5a5a", globe: "#6a7a44", inside: "#7a9a5a", boss: "#6a7a44" }, light: { climb: "#fff0d0", globe: "#fff4dc", inside: "#fff4dc", boss: "#fff4dc" },
  horizon: { middle: [5, -55, -74], scale: 2.7, rim: 1, color: "#d8f0ff", light: [-0.5, 0.6, -0.1], dim: 0.8 },
  win: { high: 9.0, back: 18.6, at: 2.4, fov: 42, turn: 3.1, lean: 0.35 },
  turn: { climb: [1.2, -0.9, 0.1], globe: [0, 0, 0], inside: [0, 0, 0], boss: [0.2, 2.2, 0] },
};
/** A dry afternoon. The sun comes from the left, a little from behind, half high: every ripple has a side in the shade, and the shadows run to the right over the road. */
const DUSTY: Style = {
  cold: false, race: true, soot: [0.055, 0.050, 0.050], models: [...RACE, ...FLOATS], trees: [], house: (skin) => `garage${skin}`, moods: RACE_MOODS, sun: { axis: [0.22, -0.93, -0.30], rise: 0.75 },
  sky: { deep: "#10243e", cool: "#3f7a9a", ice: "#ffe8c0", violet: "#6a7a90", rose: "#e8b070" },
  ground: { climb: "#5a5a50", globe: "#a87c44", inside: "#7a6a50", boss: "#a87c44" }, light: { climb: "#ffe6b8", globe: "#ffe2b0", inside: "#ffe2b0", boss: "#ffe2b0" },
  horizon: { middle: [5, -55, -74], scale: 2.7, rim: 1, color: "#ffe0a8", light: [-0.5, 0.6, -0.1], dim: 0.8 },
  win: { high: 8.8, back: 19.6, at: 1.5, fov: 42, turn: 3.2 },
  turn: { climb: [1.0, 1.1, 0.8], globe: [0, 0, 0], inside: [0, 0, 0], boss: [0.2, 2.2, 0] },
  apart: { edge: "#6cc8ff", edgePower: 0.85, line: "#0c1834", shade: "#33405c", shadePower: 0.25 },
};
/** Deep night. A pale moon stands low at the left, in front of the arriving rocket: the backs of the branches have a silver edge, their other side is deep blue, and all warm light comes from lamps and fires. */
const STARRY: Style = {
  /** Only on the rocket. The arena itself is calm enough, so there is no shade. */
  apart: { edge: "#7cccff", edgePower: 0.75, line: "#0e0c34", shade: "#000000", shadePower: 0 },
  cold: false, tree: true, soot: [0.090, 0.078, 0.110], models: [...TREE, ...TREEIN, ...FLOATS], room: { inside: TREEIN, outside: [] }, trees: [], house: (skin) => `home${skin}`, /* the gold ones stand far from every fire */ skins: [2, 1, 0, 2, 0, 1], moods: TREE_MOODS, sun: { axis: [-0.50, -0.64, -0.58], rise: 0.62 },
  sky: { deep: "#050822", cool: "#2a3a9a", ice: "#ffe0b0", violet: "#5a4ab8", rose: "#e080a8" },
  ground: { climb: "#4a2a5a", globe: "#6a2a5a", inside: "#4a4a6a", boss: "#5a2a50" }, light: { climb: "#ffd0a0", globe: "#ffd0a0", inside: "#ffd0a0", boss: "#ffd0a0" },
  horizon: { middle: [5, -55, -74], scale: 2.7, rim: 1.2, color: "#ff9ac8", light: [-0.5, 0.6, -0.1], dim: 0.6 },
  win: { high: 9, back: 19, at: 2.4, fov: 42, turn: 0.1, lean: 0.38 },
  turn: { climb: [1.3, 0.1, -0.8], globe: [0, 0, 0], inside: [0, 0, 0], boss: [0.2, 2.2, 0] },
};
const STYLES: Partial<Record<PlaceDef["id"], Style>> = { pink: PINK, ice: COLD, red: DRY, green: WET, orange: DUSKY, honey: AMBER, sea: MOONY, autumn: WINDY, farm: SUNNY, race: DUSTY, tree: STARRY };
export const styleOf = (place: PlaceDef): Style => STYLES[place.id] ?? PINK;
