import type { BossId, Found, Gift, PlaceId, RocketId } from "../contract.ts";
import { has, img, named } from "./img.ts";

export const planet = (id: PlaceId, state: "dark" | "burning" | "saved"): string =>
  img(has(`${id}-${state}`) ? `${id}-${state}` : `${id}-dark`);

/** The same for a small window. */
export const smallPlanet = (id: PlaceId, state: "dark" | "burning" | "saved"): string => (has(`${id}-${state}-small`) ? img(`${id}-${state}-small`) : planet(id, state));

/** The place of the level that is played now. The Hud keeps it, so that a screen over the level can match it. */
export const level: { place: PlaceId; /** On the deck of the boat, or anywhere else inside. */ inside: boolean; rocket: RocketId } = { place: "pink", inside: false, rocket: 5 };

export const rocketPicture = (n: RocketId): string => img(has(`rocket${n}`) ? `rocket${n}` : "rocket5");
export const bossPicture = (id: BossId): string => img(`boss-${id}`);
export const hasBoss = (id: BossId): boolean => has(`boss-${id}`);

export const bossPictureOr = (id: string, other: string): string => (has(`boss-${id}`) ? `boss-${id}` : other);

/** Who hit the rocket, for the page after a loss. The clock shows its foot there. */
export const culpritPicture = (id: BossId): string => img(has(`loss-${id}`) ? `loss-${id}` : `boss-${id}`);

/** The name of the picture for one step: the one of this place, or the general one, or the one of the only place that has it. */
export const stepPicture = (name: string, place: PlaceId): string => [`${place}-${name}`, name, `ice-${name}`].find(has) ?? name;
/** Where the last fire hides, for the row at the top and the sign: the closed present on the green planet, elsewhere the way in. */
export const hidePicture = (place: PlaceId): string => (has(`${place}-hide`) ? `${place}-hide` : stepPicture("do-cave", place));
/** A house of this place. */
export const housePicture = (place: PlaceId): string => img(has(`${place}-house`) ? `${place}-house` : "house");

/** What to try after a loss, in order. An action is a picture of the rocket doing it, made with the game's own scene. */
const ACTIONS = ["spray", "lake", "bonk", "throw", "give", "eyes", "cut", "breath", "meet", "horn", "bend", "nozzle", "jam", "tooth", "line", "aside", "door", "light", "stick", "belly", "wash", "back", "pile", "gap", "nose", "sole", "carrot", "rings", "under", "signal", "off", "go", "real", "free", "palm"] as const;
export type Action = (typeof ACTIONS)[number];
export type Try = Found | "water" | Action;
export const isAction = (t: Try): t is Action => (ACTIONS as readonly string[]).includes(t);
export const TRY: Partial<Record<BossId, Try[]>> & { heat: Try[]; dry: Try[] } = {
  egg: ["bonk", "throw"],
  letters: ["eyes", "cut"],
  unicorn: ["meet", "horn"],
  hose: ["bend", "nozzle"],
  teeth: ["jam", "tooth"],
  clock: ["aside", "door"],
  umbrella: ["stick", "belly"],
  boot: ["nose", "sole"],
  pot: ["rings", "under"],
  // Until its picture is there, the water button says what to do at green.
  light: ["off", has("race-try-go") ? "go" : "water"],
  // The picture is the drawing with the three signs. The palm shows the thing to throw until its own picture is there.
  glove: ["free", has("tree-try-palm") ? "palm" : "land"],
  heat: ["spray"],
  dry: ["lake", "spray"],
};

/** The planet got too hot. Where an animal breathes, the picture shows when water works best. Where fire jumps along washing lines, how to stop it. In the fog, the light comes first. On the deck and on the windmill the fire blows, and whoever is near gets burned. In the wind the leaves come first. Where the fire dives, the carrot tells where it goes. On the race track a red light stops the cars. On the pink tree the flame with smoke is the real one. */
export const heatTries = (place: PlaceId, inside = false): Try[] => (place === "sea" ? (inside ? ["back", "wash"] : ["light", "spray"]) : place === "autumn" ? (inside ? ["back", "gap"] : ["pile", "spray"]) : place === "farm" ? ["spray", "carrot"] : place === "race" ? ["signal", "spray"] : place === "tree" ? ["real", "spray"] : place === "red" ? ["breath"] : place === "orange" ? ["spray", "line"] : TRY.heat);
/** The same as the pictures, spoken: first this, then that. */
const LOSS_LINES: Partial<Record<BossId, string>> = {
  egg: "Hide behind a rock. Then throw the wheel!", letters: "Spray its eyes. Then throw the stars!", unicorn: "Spray the rainbow fire. Then spray the horn!",
  hose: "Throw the ball into the red light. Then spray its mouth!", teeth: "It bit you! Throw a rock in its mouth. Then hit the gray tooth!",
  clock: "It stomped on you! Fly away from the shadow. Then throw something in the open door!",
  umbrella: "It licked you! Throw a rock at its tongue. Then spray its tummy!",
  boot: "It sneezed on you! Throw a star in its nose. Then throw something in the boot!",
  light: "It flashed you! Hands off when the big hand is up. Then spray the star!",
  glove: "The big hand got you! Fly to the gold. Then throw something in its open hand!",
  pot: "A dumpling hit you! Fly between the rings. Then spray its fire!",
};
export const lossLine = (to: "boss" | "heat", boss: BossId, place: PlaceId, dry?: boolean, inside = false): string =>
  to === "boss" ? LOSS_LINES[boss] ?? "Try again!" : place === "autumn" && (inside || !dry) ? (inside ? "Ouch! The fire blows. Stay back! Then spray between the sails!" : "Too hot! Wet the leaves. Then spray the fire!") : place === "sea" ? (inside ? "Ouch! The fire blows. Stay back! Then spray it!" : dry ? "Let go of the button. The sea fills your tank. Then spray!" : "Too hot! Tap the lighthouse. Then spray the fire!") : dry ? "Get water at the lake. Then spray the fires!" : place === "tree" ? "Too hot! Find the fire with smoke. Then spray it!" : place === "race" ? "Too hot! Tap the light. The car stops. Then spray it!" : place === "farm" ? "Too hot! Spray the fire. Then water the carrot that wiggles!" : place === "red" ? "Too hot! Let go. Then splash!" : place === "orange" ? "Too hot! Spray the fires. And spray the clothes!" : "Too hot! Spray the fires!";
/** The same in a fight that goes nowhere: nobody was hit, so it begins with what to do. */
export const rescueLine = (boss: BossId): string => (LOSS_LINES[boss] ?? "").replace(/^[^.!]*\byou!\s*/, "");
const DOES = new Set<Action>(["give", "breath", "line", "light", "wash", "back", "pile", "gap", "carrot", "signal", "real"]);
/** The name of the picture of an action. A second one with "-low" at the end makes it a film. */
export const actionPicture = (of: Action, place: PlaceId): string => of === "off" ? "glove-flat" : stepPicture(DOES.has(of) ? `do-${of}` : `try-${of}`, place);

export const GIFT_WORDS: Record<Gift, string> = {
  tank: "More water", reach: "Longer spray", heart: "One more heart", slot: "Carry three", split: "Wide spray", magnet: "Pull things in",
  rainbow: "Rainbow water", gold: "Gold water", candy: "Candy water", stars: "Star trail", bubbles: "Bubble trail", sprinkles: "Sprinkle trail",
};

/** The pictures that only this level shows. */
export const placePictures = (place: PlaceId, boss: BossId): string[] => [
  ...["try-spray", "try-spray-low", "do-climb", ...(place === "orange" || place === "honey" ? [] : ["do-cave"]), "do-give"].map((n) => stepPicture(n, place)),
  // What only one planet asks for.
  ...["do-", "try-", "hide"].flatMap((n) => named(`${place}-${n}`)),
  ...(TRY[boss] ?? []).map((t) => (isAction(t) ? actionPicture(t, place) : t)), `boss-${boss}`, ...named(`loss-${boss}`), ...(boss === "light" ? ["glove-flat"] : []),
];
