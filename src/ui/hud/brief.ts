import type { Found, LevelState, Phase, PlaceId } from "../../contract.ts";
import { has, img } from "../img.ts";
import { bossPictureOr, hidePicture, stepPicture } from "../pictures.ts";
import { speak } from "../voice.ts";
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
  gift: { show: "do-cave", line: "It is open! Tap the light. Fly in!", words: "Fly in!", tap: [.5, .5], seconds: 2.4 },
} satisfies Record<string, Card>;

/** The layers of the giant present, a line that smokes, and the two searches: as soon as it is done, the picture is wrong and makes room for the next. */
const LAYERS = new Set<Card>([CARDS.ribbon, CARDS.paper, CARDS.take, CARDS.box, CARDS.line, CARDS.window, CARDS.lump, CARDS.lid, CARDS.test, CARDS.wax, CARDS.buoy, CARDS.light, CARDS.stream, CARDS.pile, CARDS.mill, CARDS.next, CARDS.gap, CARDS.sprout, CARDS.carrot, CARDS.peek]);
/** While the player searches, the picture says what to look for. It comes again when nothing happens. */
const SEARCH = new Set<Card>([CARDS.window, CARDS.lid]);

/** A boss: what opens it, and what to do while it is open. `more` comes in the second round, when it asks for more than before. */
type Fight = { first: Card; /** The same without the thing that is thrown. */ bare?: Card; open: Card; /** This act shows that the trick has not worked. With every second one the first picture comes again. */ again?: string; more?: Card; /** It is open, and there is nothing to throw. */ rinse?: Card; /** Water alone wins: there is nothing to throw. While water runs for nothing, it hides, and this card says so. */ calm?: Card; /** The button that is held is the reason why it does not open. It stands there until the button is up. */ letGo?: Card };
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
};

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

/** The teeth: the mouth stands wide open, before the bite and after it. A rock jams it now. */
export const gapes = (s: LevelState): boolean => s.boss?.id === "teeth" && ((s.boss.act === "sign" && s.boss.t > .4) || (s.boss.act === "gape" && s.boss.t < s.boss.len - .35));
/** A carrot wiggles: the fire is on its way there. */
export const runs = (s: LevelState): boolean => !!s.holes?.some((h) => h.wiggle > 0);
const holds = (s: LevelState, kind: Found) => s.slots.some((x) => x?.kind === kind && x.left > 0);

/** The hose spits or stabs: no picture then, only the way out. */
const DODGE = new Set(["gunk", "sting", "laser", "hurt"]);

/** Which step it is now. */
function cardFor(s: LevelState, boss: string, bounced: boolean, burning: boolean): Card | null {
  const fight = FIGHTS[boss];
  switch (s.part) {
    case "boss":
      if (!fight) return null;
      // Before everything else: as long as the button is held, nothing opens.
      if (fight.letGo && s.phase === "boss" && s.hint === "refill") return fight.letGo;
      if (boss === "teeth" && s.boss) return s.boss.act === "hurt" ? null : s.tip === "tooth" ? ((s.right ?? -1) >= 0 ? fight.open : fight.rinse!) : s.tip === "jam" ? fight.first : s.boss.act === "sign" && !holds(s, "land") ? fight.bare! : null;
      // Only while it counts: between two stomps there is nothing to fly away from.
      if (boss === "clock" && s.boss) return s.boss.act === "hurt" ? null : s.tip === "door" ? ((s.right ?? -1) >= 0 ? fight.open : fight.rinse!) : s.tip === "aside" || s.boss.act === "stomp" || (s.boss.act === "sign" && s.boss.t < .05) ? fight.first : null;
      if (boss === "umbrella" && s.boss) return s.tip === "belly" ? fight.open : s.tip === "stick" ? fight.first : s.tip === "aside" ? fight.bare! : null;
      if (boss === "boot" && s.boss) return s.boss.act === "hurt" ? null : s.tip === "sole" ? (s.boss.act !== "back" ? null : (s.right ?? -1) >= 0 ? fight.open : fight.rinse!) : s.tip === "nose" ? fight.first : s.tip === "aside" ? fight.bare! : null;
      if (boss === "pot" && s.boss) return s.tip === "soup" ? (s.boss.act !== "open" ? null : (s.right ?? -1) >= 0 ? fight.open : fight.rinse!) : s.tip === "under" && s.boss.act !== "cold" ? fight.first : s.tip === "aside" ? fight.bare! : null;
      // Nothing to throw: the hand shows what to catch.
      if (fight.bare && s.boss) return s.open ? (s.tip === "nozzle" ? fight.open : null) : DODGE.has(s.boss.act) ? null : s.slots.some((x) => x?.kind === "ornament") ? fight.first : fight.bare;
      if (s.open) return fight.calm ? (s.tip === "horn" ? fight.open : null) : (s.right ?? -1) >= 0 ? fight.open : null;
      // It hides behind its wings, as long as water runs.
      if (fight.calm && s.boss) return hides(s) ? fight.calm : s.tip === "meet" || (s.boss.stage === 0 && !s.boss.v.wet) ? fight.first : null;
      return (s.boss?.stage ?? 0) > 0 && fight.more ? (s.tip === "eyes" ? fight.more : null) : fight.first;
    case "climb": return bounced ? (s.setup.place === "orange" ? CARDS.snap : CARDS.bounce) : s.tip === "melt" ? CARDS.chunk : s.tip === "wax" ? CARDS.lump : s.tip === "beam" ? CARDS.buoy : s.tip === "stream" ? CARDS.stream : s.tip === "sprout" ? CARDS.sprout : rainbowNear(s) ? CARDS.puff : CARDS.climb;
    case "cave":
      if (s.deck) return s.phase === "inside" ? CARDS.deck : null;
      if (s.phase === "inside" && s.mill) return s.tip === "gap" ? CARDS.gap : null;
      if (s.wind) return CARDS.top;
      if (s.phase === "inside" && s.heap) return runs(s) ? (s.tip === "hole" || s.heap.left > 2 ? CARDS.carrot : null) : CARDS.peek;
      if (s.holes) return CARDS.glass;
      if (s.phase === "inside") return s.tip === "flood" ? CARDS.flood : s.falls === 1 ? CARDS.wash : CARDS.inside;
      if (s.beam) return CARDS.boat;
      if (s.lids) return s.tip === "lid" || s.tip === "test" || s.tip === "wax" ? CARDS[s.tip] : null;
      if (s.search) return s.tip === "window" ? CARDS.window : null;
      if (s.opening?.layers) return s.opening.open === 1 ? CARDS.gift : s.tip === "ribbon" || s.tip === "paper" ? CARDS[s.tip] : s.tip === "box" ? ((s.right ?? -1) >= 0 ? CARDS.box : CARDS.take) : null;
      return s.tip === "melt" ? CARDS.melt : s.tip === "gate" ? CARDS.gate : s.opening?.glow ? CARDS.hole : s.breath !== undefined ? CARDS.mouth : CARDS.cave;
    case "fires":
      // The fog hides all fires but the one in the light.
      if (s.beam) return s.tip === "beam" ? CARDS.light : s.beam.on && s.beam.to !== null ? CARDS.lit : null;
      // The wind first: a fire that does not come needs no water. At the start nothing is said until the first leaves smoke.
      if (s.wind) return s.tip === "pile" ? CARDS.pile : s.tip === "mill" ? CARDS.mill : s.wind.ask > 0 && s.piles!.some((p) => p.next > 0) ? CARDS.next : s.piles!.some((p) => p.smoke > 0 || p.wet > 0 || p.burnt) ? CARDS.fires : null;
      if (s.tip === "hole") return CARDS.carrot;
      return burning ? CARDS.line : s.lines ? CARDS.roofs : s.tip === "breath" && s.jet.on ? CARDS.breath : s.ribbons?.length ? CARDS.fuse : CARDS.fires; // only who sprays can let go
    case "launch": case "presents": return CARDS[s.part];
    default: return null;
  }
}

export function createBrief(root: HTMLElement, el: HTMLElement, row: HTMLElement) {
  const box = el.querySelector<HTMLElement>(".do")!, stops = [...row.querySelectorAll<HTMLElement>(".leg")];
  let bounced = false, part: Part | "" = "", left = 0, again = AGAIN, spoke = false, clue = false, boss = "", place: PlaceId | "" = "", now: Card | null = null, /** The step of this moment, shown or not. */ step: Card | null = null, run: Animation | null = null;

  /** Steps that were explained since the start of the level. */
  const told = new Set<Card>();
  /** What lies in the button that the rules name. */ let right: Found | undefined;
  /** Seconds since a card that comes each time was closed. */ let rest = 9, signs = 0, act = "", /** The button that is down. */ held: "water" | "fire" = "water";

  function open(b: Card, calm: boolean, voice: boolean) {
    run?.cancel(); run = null; now = b;
    box.dataset.show = b.show;
    const name = b.or && !has(`${place}-${b.show}`) ? stepPicture(b.or, place as PlaceId) : stepPicture(b.show, place as PlaceId), next = b.then ? stepPicture(b.then, place as PlaceId) : `${name}-low`;
    box.dataset.film = has(next) ? "two" : "";
    box.querySelector<HTMLImageElement>(".scene")!.src = img(name);
    box.querySelector<HTMLImageElement>(".after")!.src = img(has(next) ? next : b.show === "launch" ? "launch-cap" : name);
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
    if (!calm) el.animate([{ transform: "scale(.4)", opacity: 0 }, { transform: "scale(1.06)", opacity: 1, offset: .6 }, { transform: "none", opacity: 1 }], { duration: 420, easing: "ease-out" });
    if (voice) speak(b.line, 4000, () => left > 0 && now === b);
  }

  /** It flies to its place in the row at the top, so that the row explains itself. */
  function close(calm: boolean) {
    left = 0;
    const stop = stops.find((s) => s.dataset.stop === part);
    let to = "scale(.7)";
    if (stop && !calm) {
      const [x, y] = centerIn(el, root), [a, b] = centerIn(stop, root), k = Number(row.dataset.k ?? 1), [mx] = centerIn(row, root);
      to = `translate(${(mx + (a - mx) * k - x).toFixed(1)}px, ${(row.offsetTop + (b - row.offsetTop) * k - y).toFixed(1)}px) scale(.12)`;
    }
    run = el.animate([{ transform: "none", opacity: 1 }, { transform: to, opacity: stop && !calm ? .85 : 0 }], { duration: calm ? 200 : 460, easing: "cubic-bezier(.5,0,.8,.5)" });
    run.onfinish = () => { el.classList.remove("on"); run = null; if (stop) { stop.classList.remove("ping"); void stop.offsetWidth; stop.classList.add("ping"); } };
  }

  return {
    /** While the large picture stands, no other hand and voice. */
    get on() { return left > 0; },
    /** On the climb a ball has sent the beam back, or a rock has jammed the shell. Now the picture says what that was, and it covers nothing that matters. */
    bounce() { bounced = true; },
    /** The boss has hit the rocket: its first picture comes with the next warning. */
    hit() { const fight = FIGHTS[boss]; if (fight && !fight.again) { told.delete(fight.first); if (fight.bare) told.delete(fight.bare); } },
    /** A pile has caught fire, or the fire has come out of its hole: the picture comes again with the next leaves that smoke, or the next carrot that wiggles. */
    again() { told.delete(CARDS.pile); told.delete(CARDS.carrot); },
    /** `side`: where it has room, when that is not the free side of the hand. "low" is the middle of a low phone, beside the buttons. */
    step(s: LevelState, dt: number, bossId: string, calm: boolean, voice: boolean, side: "left" | "right" | "low" | null = null, /** A washing line smokes in view. */ burning = false) {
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
        bounced = false;
        const k = ORDER.indexOf(at as Part);
        row.classList.toggle("on", k >= 0 && at !== "gift");
        stops.forEach((el, i) => { const n = ORDER.indexOf(STOPS[i]!); el.classList.toggle("done", k > n); el.classList.toggle("now", k === n); });
        if (left > 0) close(calm);
      }
      rest = left > 0 ? 0 : rest + dt;
      // Nobody has met the fire yet: the picture comes with every second sign.
      if (s.boss && s.boss.act !== act) { act = s.boss.act; const fight = FIGHTS[boss]; if (act === "intro") signs = 0; else if (act === fight?.again && s.tip !== "horn" && !s.boss.v.back && ++signs % 2 === 0) { told.delete(fight.first); if (fight.bare) told.delete(fight.bare); } }
      const old = !!now && (LAYERS.has(now) || (!!s.wind && now === CARDS.fires) || ((s.tip === "stream" || s.tip === "sprout") && now === CARDS.climb) || (s.tip === "hole" && now === CARDS.fires)), idle = s.idle ?? 0, card = cardFor(s, boss, bounced && !told.has(CARDS.bounce) && !told.has(CARDS.snap), burning), playing = PLAYED.has(s.phase);
      // The warning is over: its picture may stay, but it does not begin now.
      const b = left <= 0 && s.boss?.id === "clock" && s.boss.act === "stomp" ? null : card;
      step = b;
      if (idle < STUCK) { spoke = false; again = AGAIN; }
      const aside = () => { for (const q of ["left", "right", "low"]) el.classList.toggle(`at-${q}`, side === q); };
      if (left <= 0 && !run) aside();
      if (b && playing) {
        // A new step waits until the picture before it has been read. A boss does not wait.
        if (b.always ? left <= 0 && (b !== now || rest > (b === FIGHTS[boss]?.letGo ? .3 : 4)) : !told.has(b) && !b.later && (left <= 0 || s.boss || old)) { told.add(b); run?.cancel(); aside(); open(b, calm, voice); }
        // Two chances went by: explain the fight once more, from the start.
        else if (s.clue && !clue) { const fight = FIGHTS[boss]; if (fight) { told.delete(fight.open); if (fight.rinse) told.delete(fight.rinse); } if (b !== fight?.open && b !== fight?.rinse) open(b, calm, voice); }
        else if (left <= 0 && idle >= STUCK && !spoke && SEARCH.has(b)) { spoke = true; run?.cancel(); aside(); open(b, calm, voice); }
        else if (left <= 0 && idle >= STUCK && !spoke) { spoke = true; if (voice) speak(b.line, 4000, () => step === b); }
        else if (left <= 0 && idle >= again && !s.boss) { again += EVERY; run?.cancel(); aside(); open(b, calm, voice); }
      }
      // Between two bites there is nothing to do: the pictures come with the next chance.
      if (s.clue && !clue && !b) { const fight = FIGHTS[boss]; for (const c of [fight?.first, fight?.bare, fight?.open, fight?.rinse]) if (c) told.delete(c); }
      clue = !!s.clue;
      if (now?.show === "try-aside") { const beat = String(beatOf(s.boss)); if (box.dataset.beat !== beat) box.dataset.beat = beat; }
      if (left > 0 && ((left -= dt) <= 0 || !playing || ((s.boss || old) && b !== now))) close(calm);
    },
  };
}
