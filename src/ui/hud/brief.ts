import type { BossId, Found, LevelState, Phase, PlaceId } from "../../contract.ts";
import { turnFor } from "../hand.ts";
import { has, img } from "../img.ts";
import { bossPictureOr, hidePicture, rescueLine, stepPicture } from "../pictures.ts";
import type { Rescue } from "../steps.tsx";
import { ARENA_X } from "../../contract.ts";
import { HALF } from "../../sim/bosses/glove.ts";
import { onlyThis, speak, speakToTheEnd } from "../voice.ts";
import { centerIn } from "./motion.ts";

type Part = NonNullable<LevelState["part"]>;
/** One step, one picture, one line. */
type Card = {
  /** Its name, and the name of its picture. The picture of the place comes first: `ice-try-spray` before `try-spray`. */ show: string;
  /** Said. */ line: string;
  /** Written under the picture: very short. */ words: string;
  /** Where the hand taps in the picture, from 0 to 1. */ tap?: [number, number];
  /** The button to tap, shown in front of the picture with the same face as the real one. "right" is the one that the rules name now, "held" the one that is pressed. */ key?: Found | "water" | "fire" | "right" | "held";
  seconds: number;
  /** The second picture of the film. Without it: the picture with "-low" at the end, where there is one. */ then?: string;
  /** Not every place has this picture. The other places show this one. */ or?: string;
  /** It comes each time, not only once in a level. */ always?: boolean;
  /** Not shown by itself, only when the player is stuck. */ later?: boolean;
};

const CARDS = {
  launch: { show: "launch", line: "Hold the button, then let go!", words: "Hold, then let go!", tap: [.52, .56], seconds: 2.5 },
  climb: { show: "do-climb", line: "Fly to the shiny things!", words: "Catch them!", tap: [.66, .34], seconds: 2.5 },
  fires: { show: "try-spray", line: "Put out the fires! Tap a fire.", words: "Put out the fires!", tap: [.72, .62], seconds: 2.8 },
  cave: { show: "do-cave", line: "The fire is hiding in the cave. Tap it!", words: "Into the cave!", tap: [.58, .72], seconds: 2.8 },
  inside: { show: "do-wash", or: "try-spray", line: "Spray the big fire!", words: "Spray it!", tap: [.7, .62], seconds: 2.8, later: true },
  wash: { show: "do-wash", or: "try-spray", line: "Water! Now spray the fire!", words: "Spray it!", tap: [.72, .62], seconds: 2.2 },
  presents: { show: "do-give", line: "Bring presents to the kids!", words: "Bring presents!", tap: [.76, .62], seconds: 2.6 },
  // Where flame opens the way.
  chunk: { show: "do-chunk", line: "Melt the ice with fire!", words: "Melt it!", seconds: 2.2 },
  melt: { show: "do-melt", line: "The fire is under the ice. Melt the ice!", words: "Melt the ice!", tap: [.45, .74], seconds: 2.8 },
  hole: { show: "do-cave", line: "Tap the hole. Fly in!", words: "Fly in!", tap: [.47, .82], seconds: 2.2 },
  flood: { show: "do-flood", line: "Melt the ice! Water comes out!", words: "Melt the ice!", tap: [.68, .5], seconds: 2.6 },
  // Where a sleeping animal breathes.
  puff: { show: "do-puff", line: "Spray the rainbow fire!", words: "Spray it!", seconds: 2.4 },
  breath: { show: "do-breath", line: "Let go! When the button glows, splash!", words: "Let go… splash!", seconds: 3.4 },
  mouth: { show: "do-cave", line: "The last fire is in its tummy. Tap the mouth!", words: "Into the mouth!", tap: [.42, .44], seconds: 2.8 },
  gate: { show: "do-gate", then: "do-cave", line: "Wait for the big yawn!", words: "Wait…", seconds: 2.8 },
  // Where fire runs along ribbons, and a giant present hides the last one. Each layer: the tool, the place, and what comes next.
  bounce: { show: "do-lamp", line: "Wow! The ball sends the beam back!", words: "It bounces back!", seconds: 3 },
  fuse: { show: "try-spray", line: "The fire runs along the ribbon! Spray it!", words: "Put out the fires!", tap: [.3, .62], seconds: 3 },
  ribbon: { show: "do-ribbon", line: "The last fire is in the big present! Burn the ribbon!", words: "Burn the ribbon!", seconds: 3.2 },
  paper: { show: "do-paper", line: "Now wet the paper!", words: "Wet the paper!", seconds: 2.6 },
  take: { show: "do-take", then: "do-box", line: "Get the wheel! Then throw it at the box!", words: "Get the wheel!", seconds: 2.8 },
  box: { show: "do-box", line: "Throw the wheel at the box!", words: "Throw the wheel!", key: "wheel", seconds: 3 },
  // Where fire jumps over the washing lines, and the last one hides behind one of many windows.
  roofs: { show: "try-spray", line: "Put out the fires! Tap a fire.", words: "Put out the fires!", tap: [.6, .54], seconds: 2.8 },
  line: { show: "do-line", line: "The fire will jump! Spray the clothes!", words: "Spray the clothes!", key: "water", seconds: 3.6 },
  window: { show: "do-window", line: "The last fire hides in a house! Find the red window!", words: "Find this window!", tap: [.55, .6], seconds: 3.4 },
  snap: { show: "do-snap", line: "Wow! The rock holds it open!", words: "It stays open!", seconds: 3 },
  // Where the last fire hides behind one of eight lids of wax: look, test with water, open with fire. The first two lids come on the way.
  lump: { show: "do-lump", line: "One is hot! Melt it with fire!", words: "Melt the hot one!", key: "fire", seconds: 3 },
  lid: { show: "do-lid", line: "The fire hides behind a lid! Find the hot one!", words: "Find the hot one!", tap: [.72, .6], seconds: 3.6 },
  test: { show: "do-test", line: "Spray it! A hot lid makes steam!", words: "Does it steam?", key: "water", seconds: 3 },
  wax: { show: "do-wax", line: "Melt the lid with fire!", words: "Melt the lid!", key: "fire", seconds: 3 },
  // Where fog hides the fires, and the light of a lamp shows them. The hand taps the real lamp at the same time. The last fire burns on a big boat.
  buoy: { show: "do-buoy", line: "The lamp is dark! Tap it!", words: "Tap the lamp!", seconds: 3 },
  light: { show: "do-light", line: "So much fog! Tap the lighthouse!", words: "Turn on the light!", seconds: 3.6 },
  lit: { show: "try-spray", line: "There is the fire! Tap it!", words: "Put it out!", tap: [.72, .62], seconds: 2.8 },
  boat: { show: "do-cave", line: "The last fire is on the big boat! Tap the boat!", words: "Tap the boat!", tap: [.5, .56], seconds: 3 },
  deck: { show: "do-wash", line: "Fires come out! Spray them all!", words: "Spray them all!", tap: [.7, .62], seconds: 3 },
  // Where the wind carries burning leaves to one pile, and a windmill shows the next wind. The last fire burns on top of the windmill, behind its sails.
  stream: { show: "do-stream", or: "do-climb", line: "Fly into the leaves! They carry you!", words: "Into the leaves!", seconds: 3 },
  pile: { show: "do-pile", or: "try-spray", line: "The wind blows fire to the leaves! Wet them!", words: "Wet the leaves!", key: "water", seconds: 3.6 },
  mill: { show: "do-mill", or: "do-cave", line: "The wind turns! Tap the windmill!", words: "The wind turns!", seconds: 3.4 },
  next: { show: "do-next", or: "try-spray", line: "The wind goes there next! Wet these leaves!", words: "Wet these leaves!", key: "water", seconds: 3.2 },
  top: { show: "do-cave", line: "The last fire is on the windmill! Tap it!", words: "To the windmill!", tap: [.5, .3], seconds: 3 },
  gap: { show: "do-gap", or: "try-spray", line: "Spray between the sails!", words: "Between the sails!", key: "water", seconds: 3.4 },
  // Where the fire dives into the earth, and the carrot at the end of its way wiggles. The last fire sits in a heap in the greenhouse, with the same game close up.
  sprout: { show: "do-sprout", or: "do-climb", line: "One wiggles! Fly under it!", words: "Fly under it!", seconds: 3 },
  carrot: { show: "do-carrot", or: "try-spray", line: "Water that carrot! The fire comes out there!", words: "Water that carrot!", key: "water", seconds: 3.4 },
  glass: { show: "do-cave", line: "The last fire is in the glass house! Tap it!", words: "The glass house!", tap: [.5, .5], seconds: 3 },
  peek: { show: "do-peek", or: "try-spray", line: "It hides again! Which carrot wiggles?", words: "Which carrot?", seconds: 3 },
  // Where the fires ride on race cars, and a red light stops them. The last one is on a tanker in the pit garage, and it needs two reds.
  row: { show: "do-row", line: "Tap the light! The cars stop!", words: "Tap the light!", tap: [.5, .3], seconds: 3 },
  signal: { show: "do-signal", line: "The cars are too fast! Tap the light!", words: "Tap the light!", tap: [.5, .3], seconds: 3.6 },
  /** The car went through: the next light has its turn at once. */ missed: { show: "do-signal", line: "It got away! Tap the next light!", words: "The next light!", tap: [.5, .3], seconds: 3 },
  stopped: { show: "do-stopped", or: "try-spray", line: "It stops! Spray it!", words: "Now spray it!", key: "water", seconds: 3 },
  garage: { show: "do-cave", line: "Smoke comes out of the garage! Tap it!", words: "Tap the garage!", tap: [.5, .56], seconds: 3 },
  tanker: { show: "do-signal", line: "Wow, a big truck! Tap the light two times!", words: "Two times!", tap: [.5, .3], seconds: 3.6 },
  twice: { show: "do-signal", line: "It is slow now! Once more!", words: "Once more!", tap: [.5, .3], seconds: 4 },
  gift: { show: "do-cave", line: "It is open! Tap the light. Fly in!", words: "Fly in!", tap: [.5, .5], seconds: 2.4 },
  // Where mirrors show a fire too. Only the real one has smoke. The last fire is in one of five glass balls, and in there the same once more.
  twins: { show: "do-twins", line: "Only one is real! Tap the one with smoke!", words: "Find the smoke!", tap: [.3, .5], seconds: 3.4 },
  mirror: { show: "do-real", line: "One is only a mirror! The real fire has smoke!", words: "Find the smoke!", tap: [.35, .7], seconds: 4 },
  garland: { show: "try-spray", line: "The fire runs along the lights! Spray it!", words: "Put out the fires!", tap: [.3, .62], seconds: 3 },
  ball: { show: "do-ball", line: "The fire is in one ball! Which one has smoke?", words: "Find the smoke!", tap: [.34, .72], seconds: 3.6 },
  ballTest: { show: "do-ball-test", line: "Spray it! The real one makes steam!", words: "Does it steam?", key: "water", seconds: 3 },
  ballWax: { show: "do-ball-wax", line: "Open the ball with fire!", words: "Open it!", key: "fire", seconds: 3 },
  hall: { show: "do-hall", or: "do-real", line: "Three fires! Only one has smoke. Spray it!", words: "Find the smoke!", tap: [.26, .6], seconds: 3.6 },
  turned: { show: "do-hall", or: "do-real", line: "They moved! Look again! Where is the smoke?", words: "Look again!", tap: [.26, .6], seconds: 3.4 },
  // Two dangers that belong to no step. Each is stronger than the picture of the step.
  /** On the climb: the space monster opens its eyes. */ wake: { show: "do-wake", line: "It wakes up! Fly around it!", words: "Fly around it!", seconds: 3.2 },
  /** On the planet: the last seconds before it is too hot. */ heat: { show: "try-spray", line: "It gets too hot! Spray the fire!", words: "Spray the fire!", tap: [.64, .5], seconds: 4 },
  // Blind tapping (`wild`): hands up, eyes open. Each stands until the hands are calm.
  /** In a fight nothing counts now. */ slow: { show: "slow", line: "Slow down! Watch the boss first!", words: "Slow\u00a0down! Look!", seconds: 1e3 },
  /** On the planet and in the cave it gets hot. */ slowHere: { show: "slow", line: "Slow down! Look for the fire!", words: "Slow\u00a0down! Look!", seconds: 1e3 },
} satisfies Record<string, Card>;
/** A long time without a hit on the boss: the two pictures of the page after a loss. The rules say how long. */
const RESCUE: Card = { show: "rescue", line: "", words: "Try this!", seconds: 9 };
/** The climb explains the monster on the first two planets, and everywhere to who has flown into it. */
const NEW_HERE = new Set<PlaceId>(["pink", "ice"]);
let bitten = false;

/** The layers of the giant present, a line that smokes, and the two searches: as soon as it is done, the picture is wrong and makes room for the next. */
const LAYERS = new Set<Card>([CARDS.ribbon, CARDS.paper, CARDS.take, CARDS.box, CARDS.line, CARDS.window, CARDS.lump, CARDS.lid, CARDS.test, CARDS.wax, CARDS.buoy, CARDS.light, CARDS.stream, CARDS.pile, CARDS.mill, CARDS.next, CARDS.gap, CARDS.sprout, CARDS.carrot, CARDS.peek, CARDS.row, CARDS.signal, CARDS.missed, CARDS.stopped, CARDS.garage, CARDS.tanker, CARDS.twice, CARDS.twins, CARDS.mirror, CARDS.ball, CARDS.ballTest, CARDS.ballWax, CARDS.hall, CARDS.turned]);
/** While the player searches, the picture says what to look for. It comes again when nothing happens. */
const SEARCH = new Set<Card>([CARDS.window, CARDS.lid, CARDS.ball, CARDS.mirror, CARDS.hall]);

/** A boss: what opens it, and what to do while it is open. `more` comes in the second round, when it asks for more than before. */
type Fight = { first: Card; /** The same without the thing that is thrown. */ bare?: Card; open: Card; /** This act shows that the trick has not worked. With every second one the first picture comes again. */ again?: string; more?: Card; /** It is open, and there is nothing to throw. */ rinse?: Card; /** It warns, and then nothing may move. */ ready?: Card; still?: Card; /** It is open for a long time, and from everywhere: with something to throw, and without. */ dizzy?: [Card, Card]; /** It shows two signs, and one is a trick. */ two?: Card; /** Water alone wins: there is nothing to throw. While water runs for nothing, it hides, and this card says so. */ calm?: Card; /** The button that is held is the reason why it does not open. It stands there until the button is up. */ letGo?: Card };
/** The picture is the button itself and a hand that lifts off. */
const letGo = (line: string): Card => ({ show: "let-go", line, words: "Let go!", tap: [.5, .5], key: "held", seconds: 20, always: true });
const FIGHTS: Record<string, Fight> = {
  egg: {
    first: { show: "try-bonk", line: "Hide behind a rock!", words: "Hide!", seconds: 2.4 },
    open: { show: "try-throw", line: "Throw the wheel!", words: "Throw!", seconds: 1.8 },
  },
  letters: {
    first: { show: "try-eyes", line: "Spray its eyes!", words: "Spray its eyes!", seconds: 2.4 },
    open: { show: "try-cut", line: "Throw the stars!", words: "Throw!", seconds: 1.8 },
    more: { show: "try-eyes", line: "Spray both eyes!", words: "Both eyes!", seconds: 2 },
  },
  unicorn: {
    first: { show: "try-meet", line: "When the rainbow fire comes, spray it!", words: "Spray the fire!", seconds: 2.8 },
    open: { show: "try-horn", line: "Spray the horn!", words: "Spray the horn!", seconds: 1.8 },
    again: "sign",
    calm: { show: "do-calm", line: "It hides from the water. Let go!", words: "Let go!", seconds: 3, always: true },
  },
  hose: {
    first: { show: "try-bend", line: "Throw the ball into the red light!", words: "Throw the ball!", key: "ornament", seconds: 3.4 },
    bare: { show: "try-behind", line: "Hide behind the ball!", words: "Hide behind it!", seconds: 3.4 },
    open: { show: "try-nozzle", line: "It is dizzy! Spray its mouth!", words: "Spray its mouth!", seconds: 2 },
    again: "laser",
    letGo: letGo("Let go! The water moves the ball!"),
  },
  teeth: {
    first: { show: "try-jam", line: "Throw the rock in its mouth!", words: "Throw the rock!", key: "land", seconds: 3 },
    bare: { show: "do-aside", line: "It bites! Fly away!", words: "Fly away!", seconds: 2.6 },
    open: { show: "try-tooth", line: "Now hit the gray tooth!", words: "Hit the gray one!", key: "right", seconds: 2.6 },
    rinse: { show: "do-rinse", then: "try-tooth-low", line: "Now spray the gray tooth!", words: "Spray the gray one!", key: "water", seconds: 2.6 },
    again: "idle",
    letGo: letGo("Let go! The rock slips off!"),
  },
  clock: {
    // The picture counts with the real clock: three beats, then the foot. It stays until the foot is down.
    first: { show: "try-aside", line: "Tick, tick, tick, stomp! Fly away!", words: "Fly away!", seconds: 7 },
    open: { show: "try-door", line: "The door is open! Throw!", words: "Throw it in!", key: "right", seconds: 2.8 },
    rinse: { show: "do-rinse", then: "try-door-low", line: "The door is open! Spray inside!", words: "Spray inside!", key: "water", seconds: 2.8 },
    letGo: letGo("Let go! Water makes it slip!"),
  },
  umbrella: {
    first: { show: "try-stick", line: "Throw it at the tongue! It sticks!", words: "Throw it!", key: "right", seconds: 3 },
    bare: { show: "do-aside", line: "It licks! Fly away!", words: "Fly away!", seconds: 3 },
    open: { show: "try-belly", line: "It is stuck! Spray its tummy!", words: "Spray its tummy!", key: "water", seconds: 2.6 },
    letGo: letGo("Let go! The wet tongue does not stick!"),
  },
  boot: {
    first: { show: "try-nose", line: "It sniffs! Throw it in its nose!", words: "Into its nose!", key: "right", seconds: 3 },
    bare: { show: "do-aside", line: "It will sneeze! Fly away!", words: "Fly away!", seconds: 3 },
    open: { show: "try-sole", line: "The boot is open! Throw it in!", words: "Throw it in!", key: "right", seconds: 2.8 },
    rinse: { show: "do-rinse", then: "try-sole-low", line: "The boot is open! Fill it with water!", words: "Fill the boot!", key: "water", seconds: 2.8 },
    letGo: letGo("Let go! It only wipes its nose!"),
  },
  pot: {
    first: { show: "try-under", line: "Quick! Spray its fire!", words: "Spray its fire!", key: "water", seconds: 3 },
    bare: { show: "try-rings", or: "do-aside", line: "Fly between the rings! Then spray its fire!", words: "Between the rings!", seconds: 3 },
    open: { show: "try-soup", line: "The soup is open! Throw it in!", words: "Throw it in!", key: "right", seconds: 2.8 },
    rinse: { show: "do-rinse", then: "try-soup-low", line: "The soup is open! Fill the pot with water!", words: "Fill the pot!", key: "water", seconds: 2.8 },
    letGo: letGo("Let go! It sits on its fire!"),
  },
  // Yellow, red, green. The pictures change with the real lamp, and the short lines fit into its times. "Hands off!" stands in yellow already: in red it would be too late to read it.
  light: {
    ready: { show: "get-ready", line: "Hands off!", words: "Hands off!", key: "water", tap: [.5, .5], seconds: 20, always: true },
    still: { show: "hands-off", or: "glove-flat", line: "Hands off!", words: "Hands off!", key: "water", seconds: 20, always: true },
    first: { show: "try-ball", line: "Throw the ball at the red lamp!", words: "Throw the ball!", key: "ornament", seconds: 20, always: true },
    open: { show: "try-go", line: "Go! Throw it at the star!", words: "Go!", key: "right", seconds: 20, always: true },
    rinse: { show: "try-go", line: "Go! Spray the star!", words: "Go!", key: "water", seconds: 20, always: true },
    dizzy: [{ show: "try-go", line: "It is dizzy! Throw it now!", words: "Throw!", key: "right", seconds: 20, always: true }, { show: "try-go", line: "It is dizzy! Spray it!", words: "Spray it!", key: "water", seconds: 20, always: true }],
    letGo: letGo("Let go!"),
  },
  // Fist, flat hand, scissors: one picture for all three, because one answer fits all three. It draws the place as it lies on the snow now.
  glove: {
    bare: { show: "try-free", line: "Watch its hand! Fly to the gold!", words: "Fly to the gold!", seconds: 5 },
    two: { show: "do-two", line: "It tricks you! Watch the snow!", words: "Watch the snow!", seconds: 2.6 },
    first: { show: "try-scissors", line: "Scissors! Throw the rock in between!", words: "Throw the rock!", key: "land", seconds: 3 },
    open: { show: "try-palm", line: "Its hand is open! Throw it in!", words: "Throw it in!", key: "right", seconds: 2.8 },
    rinse: { show: "do-rinse", line: "Its hand is open! Spray its hand!", words: "Spray its hand!", key: "water", seconds: 2.8 },
    letGo: letGo("Let go! The wet hand stays shut!"),
  },
};

/** These are drawn, until their pictures are there. */
const TWINS = new Set(["do-twins", "do-real", "do-ball"]);

/** The beats of the clock at which one more red ring goes out, as parts of its warning, and when the foot is down. */
const BEATS = [.1, .38, .66], FOOT = .36;
const beatOf = (b: LevelState["boss"]): number => (b?.act === "sign" ? BEATS.filter((k) => b.t > k * b.len).length : b?.act === "stomp" ? (b.t > FOOT * b.len ? 4 : 3) : 0);

/** The films before and after a part have no controls. The picture waits until the player can do it. */
const PLAYED = new Set<Phase>(["launch", "climb", "planet", "inside", "boss", "presents"]);
/** The way of the level, as it stands in the row at the top. */
export const STOPS = ["fires", "cave", "boss", "presents"] as const;
const ORDER: Part[] = ["launch", "climb", ...STOPS, "gift"];

/** Seconds without anything useful before the line comes again, and before the large picture comes again too. */
export const STUCK = 4.5;
const AGAIN = 14, EVERY = 12;

/** Metres to a burning lump on the climb: from here on water reaches it. */
const RAINBOW_NEAR = 13;
export const rainbowNear = (s: LevelState): boolean => s.phase === "climb" && s.fires.some((f) => f.rainbow && f.size > 0 && f.pos[1] > s.rocket.pos[1] && f.pos[1] < s.rocket.pos[1] + RAINBOW_NEAR);
/** The unicorn is behind its wings for a moment already. */
export const hides = (s: LevelState): boolean => s.boss?.id === "unicorn" && s.boss.act === "idle" && (s.boss.v.hide ?? 0) > .9 && s.boss.t > .8;

/** The teeth: the mouth stands wide open, before the bite and after it. A rock jams it now.
 * With two teeth out it bites through a rock that comes too early: then the button waits for the open mouth. */
export const gapes = (s: LevelState): boolean => s.boss?.id === "teeth" && ((s.boss.act === "sign" && s.boss.t > .4 && s.boss.stage < 2) || (s.boss.act === "gape" && s.boss.t < s.boss.len - .35));
/** Race track: what stands at a red light and still burns. Water works on it now. At green a car may stop behind another one for a moment: that does not count. */
export const stands = (s: LevelState) => { const c = s.cars && s.signals!.some((x) => x.red > 0) && [...s.cars, ...(s.tanker ? [s.tanker] : [])].find((x) => x.brake === 1 && burns(s, x)); return c ? s.fires.find((f) => f.id === c.id) : undefined; };
const burns = (s: LevelState, c: { id: number }) => s.fires.some((f) => f.id === c.id && f.size > .02);
/** The tanker is on the road and burns: it needs two reds. */
export const truck = (s: LevelState) => (s.tanker && burns(s, s.tanker) ? s.tanker : null);
/** The light to tap now, by its number. -1: nothing to tap. Between the two reds of the tanker the first one still runs down. */
export const lightNow = (s: LevelState): number => { if (!s.signals || s.phase !== "planet" || stands(s)) return -1; const n = s.signals.findIndex((x) => x.ask); return n >= 0 && s.signals[n]!.red === 0 && (s.tip === "signal" || (truck(s)?.slow ?? 0) > 0) ? n : -1; };
/** A carrot wiggles: the fire is on its way there. */
export const runs = (s: LevelState): boolean => !!s.holes?.some((h) => h.wiggle > 0);
/** The glove: the sign that lies on the snow now, 0 when nothing does. In stage 3 the first two signs lay nothing down. */
const signNow = (b: NonNullable<LevelState["boss"]>): number => (b.act === "sign" || b.act === "hit" ? b.v.sign! : 0);
/** The place of its hand, from and to, in metres of the arena. */
export const placeOf = (b: NonNullable<LevelState["boss"]>): [number, number] => { const mid = b.pos[0] + (b.v.sign === 3 ? 0 : b.v.ax!), half = HALF[b.v.sign!] ?? 0; return b.v.sign === 3 ? (b.v.side! < 0 ? [-ARENA_X, mid] : [mid, ARENA_X]) : [mid - half, mid + half]; };
/** Metres from the edge of the place to the golden round on the snow, and how far to the side that may lie. The same numbers as in src/scene/globe/tree-arena.ts: picture, arrow and hand must show the round that lies there. */
const BESIDE = 2.3, SIDE = 9.4;
let round: number | null = null, roundT = 0;
/** The golden round. It keeps its side while the place still moves with the rocket. */
function goldOf(b: NonNullable<LevelState["boss"]>, x: number): number {
  const from0 = b.pos[0], near = x - from0;
  if (b.v.sign === 3) return from0 - Math.sign(b.v.side || 1) * Math.max(2.6, Math.min(4.4, Math.abs(near)));
  if (b.act === "sign" && b.t < roundT) round = null;
  roundT = b.act === "sign" ? b.t : Infinity;
  const [from, to] = placeOf(b), left = from - BESIDE - from0, right = to + BESIDE - from0, old = round ?? near, wants = Math.abs(left - old) < Math.abs(right - old) ? left : right;
  round = wants < -SIDE ? right : wants > SIDE ? left : wants;
  return from0 + round;
}
/** The free place to go to: the golden round. Whoever is there, or farther away from the hand, stays. */
export function freeNear(b: NonNullable<LevelState["boss"]>, x: number): number {
  const gold = goldOf(b, x), [from, to] = placeOf(b), away = Math.sign(gold - (from + to) / 2);
  return (x - gold) * away > -1 ? x : gold;
}
const holds = (s: LevelState, kind: Found) => s.slots.some((x) => x?.kind === kind && x.left > 0);

/** The hose spits or stabs: no picture then, only the way out. */
const DODGE = new Set(["gunk", "sting", "laser", "hurt"]);

/** The last seconds before the planet is too hot. With an empty tank the way to the water comes first. */
const tooHot = (s: LevelState) => (s.tooHot ?? 0) > 0 && (s.phase === "planet" || s.phase === "inside") && s.tank > .04;

/** Which step it is now. */
function cardFor(s: LevelState, boss: string, bounced: boolean, burning: boolean, /** A car that stood at red got away. */ missed: boolean, wild: boolean): Card | null {
  const fight = FIGHTS[boss];
  // Before everything else: whoever taps blindly sees no other picture.
  if (wild) return s.phase === "boss" ? CARDS.slow : CARDS.slowHere;
  // Only one message at a time: these three win over every lesson. They never meet: one is on the climb, one on the planet, one in a fight.
  if (s.phase === "climb" && s.tip === "wake") return NEW_HERE.has(s.setup.place) || bitten ? CARDS.wake : null;
  if (tooHot(s)) return CARDS.heat;
  if (s.stuck && s.phase === "boss") return RESCUE;
  switch (s.part) {
    case "boss":
      if (!fight) return null;
      // Before everything else: as long as the button is held, nothing opens.
      if (boss === "light" && s.boss) {
        const { act } = s.boss;
        return act === "red" ? (s.tip === "off" ? fight.still! : null) : act === "yellow" ? (s.hint === "refill" ? fight.letGo! : s.tip === "ball" ? fight.first : s.tip === "off" ? fight.ready! : null) : s.tip !== "go" ? null : act === "dazed" ? fight.dizzy![(s.right ?? -1) >= 0 ? 0 : 1] : (s.right ?? -1) >= 0 ? fight.open : fight.rinse!;
      }
      if (fight.letGo && s.phase === "boss" && s.hint === "refill") return fight.letGo;
      if (boss === "teeth" && s.boss) return s.boss.act === "hurt" ? null : s.tip === "tooth" ? ((s.right ?? -1) >= 0 ? fight.open : fight.rinse!) : s.tip === "jam" ? fight.first : s.boss.act === "sign" && !holds(s, "land") ? fight.bare! : null;
      // Only while it counts: between two stomps there is nothing to fly away from.
      if (boss === "clock" && s.boss) return s.boss.act === "hurt" ? null : s.tip === "door" ? ((s.right ?? -1) >= 0 ? fight.open : fight.rinse!) : s.tip === "aside" || s.boss.act === "stomp" || (s.boss.act === "sign" && s.boss.t < .05) ? fight.first : null;
      if (boss === "umbrella" && s.boss) return s.tip === "belly" ? fight.open : s.tip === "stick" ? fight.first : s.tip === "aside" ? fight.bare! : null;
      if (boss === "boot" && s.boss) return s.boss.act === "hurt" ? null : s.tip === "sole" ? (s.boss.act !== "back" ? null : (s.right ?? -1) >= 0 ? fight.open : fight.rinse!) : s.tip === "nose" ? fight.first : s.tip === "aside" ? fight.bare! : null;
      if (boss === "pot" && s.boss) return s.tip === "soup" ? (s.boss.act !== "open" ? null : (s.right ?? -1) >= 0 ? fight.open : fight.rinse!) : s.tip === "under" && s.boss.act !== "cold" ? fight.first : s.tip === "aside" ? fight.bare! : null;
      if (boss === "glove" && s.boss) return s.boss.act === "hurt" ? null : s.open ? ((s.right ?? -1) >= 0 ? fight.open : fight.rinse!) : s.tip === "jam" ? fight.first : s.boss.act === "signs" ? fight.two! : s.tip === "aside" || (s.boss.act === "hit" && s.boss.t < .5) ? fight.bare! : null;
      // Nothing to throw: the hand shows what to catch.
      if (fight.bare && s.boss) return s.open ? (s.tip === "nozzle" ? fight.open : null) : DODGE.has(s.boss.act) ? null : s.slots.some((x) => x?.kind === "ornament") ? fight.first : fight.bare;
      if (s.open) return fight.calm ? (s.tip === "horn" ? fight.open : null) : (s.right ?? -1) >= 0 ? fight.open : null;
      // It hides behind its wings, as long as water runs.
      if (fight.calm && s.boss) return hides(s) ? fight.calm : s.tip === "meet" || (s.boss.stage === 0 && !s.boss.v.wet) ? fight.first : null;
      return (s.boss?.stage ?? 0) > 0 && fight.more ? (s.tip === "eyes" ? fight.more : null) : fight.first;
    case "climb": return bounced ? (s.setup.place === "orange" ? CARDS.snap : CARDS.bounce) : s.tip === "melt" ? CARDS.chunk : s.tip === "wax" ? CARDS.lump : s.tip === "beam" ? CARDS.buoy : s.tip === "stream" ? CARDS.stream : s.tip === "sprout" ? CARDS.sprout : s.tip === "signal" ? CARDS.row : s.tip === "mirror" ? CARDS.twins : rainbowNear(s) ? CARDS.puff : CARDS.climb;
    case "cave":
      if (s.cars) { const big = truck(s); return s.phase !== "planet" ? null : stands(s) ? CARDS.stopped : big ? (big.slow > 0 ? (s.signals!.some((x) => x.ask && x.red === 1) ? null : CARDS.twice) : CARDS.tanker) : s.tanker || s.opening!.open > 0 ? null : CARDS.garage; }
      if (s.deck) return s.phase === "inside" ? CARDS.deck : null;
      if (s.phase === "inside" && s.mill) return s.tip === "gap" ? CARDS.gap : null;
      if (s.wind) return CARDS.top;
      if (s.phase === "inside" && s.heap) return runs(s) ? (s.tip === "hole" || s.heap.left > 2 ? CARDS.carrot : null) : CARDS.peek;
      if (s.holes) return CARDS.glass;
      if (s.phase === "inside" && s.hall) return s.tip === "mirror" ? (missed ? CARDS.turned : CARDS.hall) : missed || s.jet.on ? null : CARDS.hall;
      if (s.phase === "inside") return s.tip === "flood" ? CARDS.flood : s.falls === 1 ? CARDS.wash : CARDS.inside;
      if (s.beam) return CARDS.boat;
      if (s.lids?.signs !== undefined) return s.tip === "lid" ? CARDS.ball : s.tip === "test" ? CARDS.ballTest : s.tip === "wax" ? CARDS.ballWax : null;
      if (s.lids) return s.tip === "lid" || s.tip === "test" || s.tip === "wax" ? CARDS[s.tip] : null;
      if (s.search) return s.tip === "window" ? CARDS.window : null;
      if (s.opening?.layers) return s.opening.open === 1 ? CARDS.gift : s.tip === "ribbon" || s.tip === "paper" ? CARDS[s.tip] : s.tip === "box" ? ((s.right ?? -1) >= 0 ? CARDS.box : CARDS.take) : null;
      return s.tip === "melt" ? CARDS.melt : s.tip === "gate" ? CARDS.gate : s.opening?.glow ? CARDS.hole : s.breath !== undefined ? CARDS.mouth : CARDS.cave;
    case "fires":
      if (s.cars) return stands(s) ? CARDS.stopped : s.tip === "signal" ? (missed ? CARDS.missed : CARDS.signal) : null;
      // The fog hides all fires but the one in the light.
      if (s.beam) return s.tip === "beam" ? CARDS.light : s.beam.on && s.beam.to !== null ? CARDS.lit : null;
      // The wind first: a fire that does not come needs no water. At the start nothing is said until the first leaves smoke.
      if (s.wind) return s.tip === "pile" ? CARDS.pile : s.tip === "mill" ? CARDS.mill : s.wind.ask > 0 && s.piles!.some((p) => p.next > 0) ? CARDS.next : s.piles!.some((p) => p.smoke > 0 || p.wet > 0 || p.burnt) ? CARDS.fires : null;
      if (s.tip === "hole") return CARDS.carrot;
      if (s.mirrors) return s.tip === "mirror" ? CARDS.mirror : !s.fires.some((f) => f.source === 0 && f.size > .02) && s.fires.some((f) => f.source === 1 && f.size > .02) ? CARDS.garland : CARDS.fires;
      return burning ? CARDS.line : s.lines ? CARDS.roofs : s.tip === "breath" && s.jet.on ? CARDS.breath : s.ribbons?.length ? CARDS.fuse : CARDS.fires; // only who sprays can let go
    case "launch": case "presents": return s.friends ? null : CARDS[s.part];
    default: return null;
  }
}

export function createBrief(root: HTMLElement, el: HTMLElement, row: HTMLElement, /** Fills or empties the two pictures. */ rescue: (what: Rescue) => void) {
  const box = el.querySelector<HTMLElement>(".do")!, stops = [...row.querySelectorAll<HTMLElement>(".leg")];
  let bounced = false, missed = false, woke = false, /** Where the picture stands, and whether it has made room already. */ put: string | null = null, moved = false, part: Part | "" = "", left = 0, again = AGAIN, spoke = false, clue = false, boss = "", place: PlaceId | "" = "", now: Card | null = null, /** The step of this moment, shown or not. */ step: Card | null = null, run: Animation | null = null;

  /** Seconds that the picture has been in the wrong place. */ let astray = 0;
  const slows = () => now === CARDS.slow || now === CARDS.slowHere;

  /** Steps that were explained since the start of the level. */
  const told = new Set<Card>();
  /** What lies in the button that the rules name. */ let right: Found | undefined;
  /** Seconds since a card that comes each time was closed. */ let rest = 9, signs = 0, stage = 0, act = "", /** The button that is down. */ held: "water" | "fire" = "water";

  /** The words and the hand of the picture. Long words are wider than the picture. Near the edge of the screen they move inward: they begin and end where the gauge at the top begins. */
  function fit() {
    const text = box.querySelector<HTMLElement>("b")!, gauge = root.querySelector<HTMLElement>(".gauge")!, edge = gauge.getBoundingClientRect().left - root.getBoundingClientRect().left + gauge.offsetWidth / 12, half = text.offsetWidth / 2, middle = el.offsetLeft + box.offsetLeft + box.offsetWidth / 2;
    const low = el.classList.contains("at-low"), shift = low ? 0 : Math.round(Math.max(0, edge + half - middle) - Math.max(0, middle + half + edge - root.offsetWidth));
    text.style.marginLeft = low ? "" : `${shift}px`;
    const hand = el.querySelector<HTMLElement>(".glove")!, move = box.dataset.show === "let-go" ? "lift" : box.dataset.show === "get-ready" ? "rise" : "tap";
    if (hand.hidden) return;
    // Measured without the movement of the picture, which has only begun.
    const x = low ? el.offsetLeft + box.offsetLeft + text.offsetLeft : middle + shift - half, y = el.offsetTop + box.offsetTop + text.offsetTop, tip: [number, number] = [el.offsetLeft + hand.offsetLeft + hand.offsetWidth * .42, el.offsetTop + hand.offsetTop + hand.offsetHeight * .02];
    hand.style.rotate = `${turnFor(tip, hand.offsetWidth, move, [[x, y, x + text.offsetWidth, y + text.offsetHeight]], [root.offsetWidth, root.offsetHeight])}deg`;
  }

  function open(b: Card, calm: boolean, voice: boolean) {
    run?.cancel(); run = null; now = b;
    box.dataset.show = b.show; box.dataset.hot = b === CARDS.heat ? "yes" : "";
    rescue(b === RESCUE ? { boss: boss as BossId, place: place as PlaceId } : null);
    const name = b.or && !has(`${place}-${b.show}`) ? stepPicture(b.or, place as PlaceId) : stepPicture(b.show, place as PlaceId), own = has(name), next = b.then ? stepPicture(b.then, place as PlaceId) : `${name}-low`;
    box.dataset.film = has(next) ? "two" : "";
    // Without a picture the button itself is the picture, or the traffic light.
    box.dataset.bare = own ? "" : b.key ? "key" : b.show === "do-signal" || b.show === "do-row" ? "light" : TWINS.has(b.show) ? "twin" : b.show === "slow" ? "look" : b.show === "try-free" || b.show === "do-two" ? "free" : "";
    box.dataset.balls = b.show === "do-real" ? "" : "yes";
    box.dataset.count = b === CARDS.tanker ? "0" : b === CARDS.twice ? "1" : "";
    box.querySelector<HTMLImageElement>(".scene")!.src = img(name);
    box.querySelector<HTMLImageElement>(".after")!.src = img(has(next) ? next : b.show === "launch" ? "launch-cap" : name);
    if (b.show === "slow") box.querySelector<HTMLImageElement>(".slow-down .who")!.src = img(b === CARDS.slow ? bossPictureOr(boss, "heart-boss") : "flame");
    box.querySelector("b")!.textContent = b.words;
    const key = box.querySelector<HTMLElement>(".key")!, [face, item] = key.querySelectorAll("img");
    const tool = b.key === "right" ? right : b.key === "held" ? held : b.key;
    key.hidden = !tool;
    if (tool) { key.dataset.kind = tool; face!.src = img(tool === "water" || tool === "fire" ? tool : `tool-${tool}`); item!.src = img(tool === "water" ? "water-glass" : tool === "fire" ? "flame" : tool); }
    const hand = el.querySelector<HTMLElement>(".glove")!;
    hand.hidden = !b.tap;
    if (b.tap) { hand.style.left = `${11.6 + b.tap[0] * 76.8}%`; hand.style.top = `${11.6 + b.tap[1] * 76.8}%`; }
    el.classList.toggle("on", true);
    left = b.seconds;
    fit();
    if (!calm) el.animate([{ transform: "scale(.4)", opacity: 0 }, { transform: "scale(1.06)", opacity: 1, offset: .6 }, { transform: "none", opacity: 1 }], { duration: 420, easing: "ease-out" });
    // The sign of the glove has said it already, at its first moment.
    onlyThis(false);
    if (voice && b !== FIGHTS.glove!.bare) speak(b === RESCUE ? rescueLine(boss as BossId) : b.line, 4000, () => left > 0 && now === b);
    onlyThis(b === CARDS.wake || b === CARDS.heat || b === RESCUE || slows());
  }

  /** It flies to its place in the row at the top, so that the row explains itself. */
  function close(calm: boolean) {
    left = 0; onlyThis(false);
    const stop = stops.find((s) => s.dataset.stop === part);
    let to = "scale(.7)";
    if (stop && !calm) {
      const [x, y] = centerIn(el, root), [a, b] = centerIn(stop, root), k = Number(row.dataset.k ?? 1), [mx] = centerIn(row, root);
      to = `translate(${(mx + (a - mx) * k - x).toFixed(1)}px, ${(row.offsetTop + (b - row.offsetTop) * k - y).toFixed(1)}px) scale(.12)`;
    }
    run = el.animate([{ transform: "none", opacity: 1 }, { transform: to, opacity: stop && !calm ? .85 : 0 }], { duration: calm ? 200 : 460, easing: "cubic-bezier(.5,0,.8,.5)" });
    run.onfinish = () => { el.classList.remove("on"); run = null; if (now === RESCUE) rescue(null); if (stop) { stop.classList.remove("ping"); void stop.offsetWidth; stop.classList.add("ping"); } };
  }

  /** The drawing of the glove shows what is on the snow: its sign, the width and the place of the red part, and to which side it is free. */
  let drawn = "";
  function drawPlace(b: NonNullable<LevelState["boss"]>, x: number) {
    const sign = signNow(b), [from, to] = placeOf(b), key = `${sign} ${from.toFixed(1)} ${to.toFixed(1)} ${x.toFixed(1)}`;
    if (!sign || key === drawn) return;
    drawn = key;
    const part = (v: number) => `${(50 + (Math.max(-ARENA_X, Math.min(ARENA_X, v)) / ARENA_X) * 50).toFixed(1)}%`, goal = goldOf(b, x);
    box.dataset.sign = String(sign); box.dataset.way = goal < x ? "left" : "right"; box.dataset.safe = freeNear(b, x) === x ? "yes" : "";
    for (const [name, v] of [["--from", from], ["--to", to], ["--at", x], ["--goal", goal]] as const) box.style.setProperty(name, part(v));
  }

  return {
    /** While the large picture stands, no other hand and voice. */
    get on() { return left > 0; },
    /** On the climb a ball has sent the beam back, or a rock has jammed the shell. Now the picture says what that was, and it covers nothing that matters. */
    bounce() { bounced = true; },
    /** The boss has hit the rocket: its first picture comes with the next warning. */
    hit() { const fight = FIGHTS[boss]; if (fight && !fight.again) { told.delete(fight.first); if (fight.bare) told.delete(fight.bare); } },
    /** A pile has caught fire, or the fire has come out of its hole: the picture comes again with the next leaves that smoke, or the next carrot that wiggles. Or a car went through at green: the next light has its turn. */
    again() { told.delete(CARDS.pile); told.delete(CARDS.carrot); told.delete(CARDS.missed); told.delete(CARDS.twice); missed = true; },
    /** It has flown into the space monster. */
    bite() { bitten = true; },
    /** The two pictures for a fight that goes nowhere are there: no hand then, they show enough. */
    get rescues() { return left > 0 && now === RESCUE; },
    /** "Slow down!" is there: no hand taps on anything then. */
    get slows() { return left > 0 && slows(); },
    /** `side`: where it has room, when that is not the free side of the hand. "low" is the middle of a low phone, beside the buttons. */
    step(s: LevelState, dt: number, bossId: string, calm: boolean, voice: boolean, side: "left" | "right" | "low" | null = null, /** A washing line smokes in view. */ burning = false, /** Blind tapping, without the flicker. */ wild = false) {
      right = s.slots[s.right ?? -1]?.kind;
      if (s.jet.on) held = s.jet.kind;
      if (bossId !== boss || s.setup.place !== place) {
        boss = bossId; place = s.setup.place; el.dataset.boss = boss;
        stops[1]!.querySelector<HTMLImageElement>(".what")!.src = img(hidePicture(place));
        stops[2]!.querySelector<HTMLImageElement>(".what")!.src = img(bossPictureOr(boss, "heart-boss"));
      }
      const at = s.part ?? "";
      if (at !== part) {
        part = at;
        if (at === "launch") told.clear();
        bounced = missed = false;
        const k = ORDER.indexOf(at as Part);
        row.classList.toggle("on", k >= 0 && at !== "gift");
        stops.forEach((el, i) => { const n = ORDER.indexOf(STOPS[i]!); el.classList.toggle("done", k > n); el.classList.toggle("now", k === n); });
        if (left > 0) close(calm);
      }
      rest = left > 0 ? 0 : rest + dt;
      // Each stage of the glove has a sign that is new, or new rules: the same picture explains it again.
      if (s.boss?.id === "glove" && s.boss.stage !== stage) { stage = s.boss.stage; told.delete(FIGHTS.glove!.bare!); }
      // Nobody has met the fire yet: the picture comes with every second sign.
      if (s.boss && s.boss.act !== act) { act = s.boss.act; const fight = FIGHTS[boss]; if (act === "intro") signs = 0; else if (act === fight?.again && s.tip !== "horn" && !s.boss.v.back && ++signs % 2 === 0) { told.delete(fight.first); if (fight.bare) told.delete(fight.bare); } }
      // Each time the monster wakes, the planet gets too hot or the fight stands still, it is told again.
      const wakes = s.phase === "climb" && s.tip === "wake", hot = tooHot(s), lost = !!s.stuck && s.phase === "boss", danger = wild || wakes || hot || lost;
      if (!wakes) told.delete(CARDS.wake); if (!hot) told.delete(CARDS.heat); if (!lost) told.delete(RESCUE); if (!wild) { told.delete(CARDS.slow); told.delete(CARDS.slowHere); }
      if (wakes && !woke && voice && !NEW_HERE.has(place as PlaceId) && !bitten) speakToTheEnd(CARDS.wake.line, 1500);
      woke = wakes;
      const old = !!now && (danger || now === CARDS.wake || now === CARDS.heat || slows() || LAYERS.has(now) || (!!s.wind && now === CARDS.fires) || ((s.tip === "stream" || s.tip === "sprout" || s.tip === "signal" || s.tip === "mirror") && now === CARDS.climb) || (s.tip === "hole" && now === CARDS.fires)), idle = s.idle ?? 0, card = cardFor(s, boss, bounced && !told.has(CARDS.bounce) && !told.has(CARDS.snap), burning, missed, wild), playing = PLAYED.has(s.phase);
      // The warning is over: its picture may stay, but it does not begin now.
      const b = left <= 0 && !wild && s.boss?.id === "clock" && s.boss.act === "stomp" ? null : card;
      step = b;
      if (idle < STUCK) { spoke = false; again = AGAIN; }
      const aside = () => { put = side; moved = false; for (const q of ["left", "right", "low"]) el.classList.toggle(`at-${q}`, side === q); };
      if (left <= 0 && !run) aside();
      // The view still turns while the picture stands, and the traffic light must not end up under it.
      else if (left > 0 && s.cars && s.phase === "planet" && side !== put && !moved) { aside(); fit(); moved = true; if (!calm) el.animate([{ opacity: 0, transform: "scale(.7)" }, { opacity: 1, transform: "none" }], { duration: 260, easing: "ease-out" }); }
      // "Slow down!" may stand for long, and the boss moves on meanwhile.
      else if (left > 0 && slows()) { astray = side === put ? 0 : astray + dt; if (astray > (s.boss ? .3 : 1)) { astray = 0; aside(); fit(); if (!calm) el.animate([{ opacity: 0, transform: "scale(.7)" }, { opacity: 1, transform: "none" }], { duration: 260, easing: "ease-out" }); } }
      // A picture that it pushes away was not read. It comes again afterwards.
      if (wild && playing && left > .8 && now && !slows()) told.delete(now);
      if (b && playing) {
        // A new step waits until the picture before it has been read. A boss does not wait.
        if (b.always ? left <= 0 && (b !== now || rest > (b === FIGHTS[boss]?.letGo ? .3 : 4)) : !told.has(b) && !b.later && (left <= 0 || s.boss || old)) { told.add(b); run?.cancel(); aside(); open(b, calm, voice); }
        // Two chances went by: explain the fight once more, from the start.
        else if (danger) { if (hot && left <= 0 && idle >= again) { again += EVERY; run?.cancel(); aside(); open(b, calm, voice); } }
        else if (s.clue && !clue) { const fight = FIGHTS[boss]; if (fight) { told.delete(fight.open); if (fight.rinse) told.delete(fight.rinse); } if (b !== fight?.open && b !== fight?.rinse) open(b, calm, voice); }
        else if (left <= 0 && idle >= STUCK && !spoke && SEARCH.has(b)) { spoke = true; run?.cancel(); aside(); open(b, calm, voice); }
        else if (left <= 0 && idle >= STUCK && !spoke) { spoke = true; if (voice && s.boss?.act !== "hit") speak(b.line, 4000, () => step === b && act !== "hit"); }
        else if (left <= 0 && idle >= again && !s.boss) { again += EVERY; run?.cancel(); aside(); open(b, calm, voice); }
      }
      // Between two bites there is nothing to do: the pictures come with the next chance.
      if (s.clue && !clue && !b) { const fight = FIGHTS[boss]; for (const c of [fight?.first, fight?.bare, fight?.open, fight?.rinse]) if (c) told.delete(c); }
      clue = !!s.clue;
      if (box.dataset.bare === "free" && s.boss) drawPlace(s.boss, s.rocket.pos[0]);
      if (now?.show === "try-aside") { const beat = String(beatOf(s.boss)); if (box.dataset.beat !== beat) box.dataset.beat = beat; }
      if (left > 0 && ((left -= dt) <= 0 || !playing || ((s.boss || old) && b !== now))) close(calm);
    },
  };
}
