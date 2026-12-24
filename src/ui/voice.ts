import type { Found } from "../contract.ts";
import type { Pointing } from "./hud/hint.ts";

/** Short. The hand shows the same thing, so nothing is lost without a voice. */
export const HINT_LINES: Record<Exclude<Pointing, "sign">, string> = {
  steer: "Point where to fly!", launch: "Hold, then let go!", water: "Hold to spray!", root: "Aim down low!", refill: "Let go. It fills!",
  smoke: "The fire is hiding in the cave!", goIn: "Tap the cave!", pickup: "Tap it to catch it!", slot: "Throw it now!", dodge: "Hide behind a rock!", give: "Tap a kid!",
  flame: "Tap a fire!", present: "Tap a present!", melt: "Melt the ice with fire!", eyes: "Spray its eyes!", calm: "Let go!",
  ribbon: "Burn the ribbon!", paper: "Wet the paper!", box: "Throw the wheel at the box!", take: "Get the wheel!", bend: "Throw the ball!", behind: "Hide behind the ball!", nozzle: "Spray its mouth!", rinse: "Wash it off!",
  line: "Spray the clothes!", window: "Tap the red window!", jam: "Throw the rock!", tooth: "Hit the gray tooth!", scrub: "Spray the gray tooth!", rock: "Catch a rock!", away: "Fly away!",
  lid: "Tap the hot one!", test: "Spray it!", wax: "Melt it with fire!", hatch: "Throw it in!", gears: "Spray inside!",
  light: "Tap the lighthouse!", buoy: "Tap the lamp!", stick: "Throw it now!", belly: "Spray its tummy!",
  pile: "Tap the leaves!", leaves: "Spray the leaves!", mill: "Tap the windmill!", gap: "Spray between the sails!", stream: "Fly into the leaves!", nose: "Throw it now!", sole: "Throw it in!", fill: "Fill the boot!",
  carrot: "Tap that carrot!", soak: "Water that carrot!", sprout: "Fly under that carrot!", between: "Fly between the rings!", douse: "Spray its fire!", soup: "Throw it in!", stew: "Fill the pot!",
  signal: "Tap the light!", row: "Tap the light!", car: "Tap the car!", lamp: "Throw the ball!", star: "Tap the star!", toss: "Throw it now!", drink: "Spray the star!",
  real: "Tap the one with smoke!", twin: "Tap the one with smoke!", free: "Fly to the gold!", palm: "Throw it in its hand!", tickle: "Spray its hand!", friend: "Tap a friend!", map: "Tap the map when you are done!",
};
/** The way in is the mouth of a sleeping animal. */
export const MOUTH_LINES: Partial<Record<Pointing, string>> = { smoke: "The fire is in its tummy!", goIn: "Tap the mouth!" };
/** The way in is the giant present. */
export const PRESENT_LINES: Partial<Record<Pointing, string>> = { smoke: "The fire is in the big present!", goIn: "Tap the light. Fly in!" };
/** The last fire is on the big boat. That it is more than a boat, nobody says. */
export const BOAT_LINES: Partial<Record<Pointing, string>> = { smoke: "The fire is on the big boat!", goIn: "Tap the boat!" };
/** The last fire is on top of the windmill. */
export const MILL_LINES: Partial<Record<Pointing, string>> = { smoke: "The fire is on the windmill!", goIn: "Tap the windmill!" };
/** The last fire is in the greenhouse. */
export const GLASS_LINES: Partial<Record<Pointing, string>> = { smoke: "The fire is in the glass house!", goIn: "Tap the glass house!" };
/** The last fire is in the pit garage. */
export const PIT_LINES: Partial<Record<Pointing, string>> = { smoke: "Smoke comes out of the garage!", goIn: "Tap the garage!" };
/** The last fire is in one of five balls of glass, at the top of the tree. */
export const BALL_LINES: Partial<Record<Pointing, string>> = { smoke: "The fire is in a glass ball!", goIn: "Tap the ball!", lid: "Tap the one with smoke!", wax: "Open it with fire!" };
/** Who looks out of the wrong window: a cat, somebody in the bath, a baker. And -1: the fire is there. */
export const WHO_LINES: Record<number, string> = { [-1]: "There it is!", 0: "Meow! No fire here!", 1: "Hey! I am in the bath!", 2: "Hello! No fire here!" };
/** Behind a wrong lid lives a bee. And -1: the fire is there. */
export const BEE_LINES: Record<number, string> = { [-1]: "There it is!", 0: "Yawn! No fire here!", 1: "Hey! I was asleep!", 2: "Good morning! No fire here!" };
/** In a wrong mirror ball a child has hidden. */
export const CHILD_LINES: Record<number, string> = { [-1]: "There it is!", 0: "Hee hee! No fire here!", 1: "Peekaboo! Not here!", 2: "Boo! Try another one!" };
/** Said when it flies into its button. */
export const NAMES: Record<Found, string> = { wheel: "Wheel!", star: "Star!", ornament: "Ball!", land: "Rock!" };

/** The voice belongs to the sound effects. The stage passes the switch on. */
let allowed = true;
export function allowVoice(on: boolean): void { allowed = on; if (!on) hush(); }

let lastAt = -1e9, lastLine = "";

/** While a boss warns before it strikes, no line begins: the warning must be heard. A line that runs may finish. */
let still = false, waiting: { line: string; again: number; true: () => boolean } | null = null;
export function keepStill(yes: boolean): void {
  if (yes === still) return;
  still = yes;
  const next = waiting;
  waiting = null;
  if (!yes && next?.true()) { const was = alone; alone = false; speak(next.line, next.again); alone = was; }
}

/** While the picture of a danger stands (the monster wakes, the planet gets too hot, a fight that goes nowhere), only its own line is said. */
let alone = false;
export function onlyThis(yes: boolean): void { alone = yes; }
/** A danger that has no picture: its line is said to the end, and nothing cuts it off. */
let until = 0;
export function speakToTheEnd(line: string, again: number, ms = 2400): void { until = 0; speak(line, again); until = performance.now() + ms; }

/** Only voices that are installed on the device. Text never goes to a server. */
export function speak(line: string, again = 8000, /** Asked after a warning: is the line still right? Without it the line is dropped. */ isTrue?: () => boolean): void {
  if (alone || performance.now() < until) return;
  if (still) { if (isTrue) waiting = { line, again, true: isTrue }; return; }
  if (!allowed || !("speechSynthesis" in window)) return;
  const voice = speechSynthesis.getVoices().filter((v) => v.localService && v.lang.startsWith("en"))
    .sort((a, b) => Number(b.default) - Number(a.default))[0];
  const now = performance.now();
  if (!voice || (line === lastLine && now - lastAt < again)) return;
  lastAt = now; lastLine = line;
  speechSynthesis.cancel();
  const say = new SpeechSynthesisUtterance(line);
  say.voice = voice; say.lang = voice.lang; say.rate = .98; say.pitch = 1.08;
  speechSynthesis.speak(say);
}

/** A line runs now. The line of a hand does not cut it off. */
export const talking = (): boolean => "speechSynthesis" in window && speechSynthesis.speaking;

export function hush(): void { waiting = null; if ("speechSynthesis" in window) speechSynthesis.cancel(); }
