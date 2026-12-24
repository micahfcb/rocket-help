import type { Hint } from "../../contract.ts";
import { boxesIn, turnFor } from "../hand.ts";

type Move = "hold" | "tap" | "lift" | "point";
/** "sign" is the sign at the edge of the picture, "flame" a fire on the ground, "present" one to fetch, "melt" the fire button, "calm" to let go of the water.
 * Green planet: "ribbon", "paper" and "box" are the buttons for the three layers, "take" the wheel that floats there. Its boss: "bend" the button of the ball, "behind" the ball that floats, "nozzle" and "rinse" the water button.
 * Orange planet: "line" is the water button while a washing line smokes, "window" the window of the last fire. Its boss: "jam" and "tooth" the button that the rules name, "scrub" the water button, "rock" a piece of land to catch, "away" a safe place.
 * Honey planet: "lid" is the hot lid, "test" the water button before a lid, "wax" the fire button. Its boss: "hatch" the button that the rules name, "gears" the water button, and "away" again.
 * Sea planet: "light" is the lighthouse, "buoy" the dark lamp on the climb. Its boss: "stick" the button that the rules name, "belly" the water button, and "away" again.
 * Autumn planet: "pile" is the pile of leaves that is in danger, "leaves" the water button for it, "mill" the windmill, "gap" the water button before the sails, "stream" the leaves on the climb. Its boss: "nose" and "sole" the button that the rules name, "fill" the water button, and "away" again.
 * Race track: "signal" is the traffic light that comes next, "row" the one on the climb, "car" the car that stands at red. Its boss: "lamp" the button of the ball, "star" the low lamp, "toss" the button that the rules name, "drink" the water button.
 * Pink tree: "real" is the fire that is not in a mirror, "twin" the ball on the climb that smokes. Its boss: "free" a place on the snow where the hand does not come down, "palm" the button that the rules name, "tickle" the water button. The last party: "friend" one of the friends, "map" the button to the map.
 * Vegetable planet: "carrot" is the carrot that wiggles, "soak" the water button for it, "sprout" the one on the climb. Its boss: "between" the ground between two rings, "douse" and "stew" the water button for its fire and for the soup, "soup" the button that the rules name. */
export type Pointing = Hint | "sign" | "flame" | "present" | "melt" | "eyes" | "calm" | "ribbon" | "paper" | "box" | "take" | "bend" | "behind" | "nozzle" | "rinse" | "line" | "window" | "jam" | "tooth" | "scrub" | "rock" | "away" | "lid" | "test" | "wax" | "hatch" | "gears" | "light" | "buoy" | "stick" | "belly"
  | "pile" | "leaves" | "mill" | "gap" | "stream" | "nose" | "sole" | "fill"
  | "carrot" | "soak" | "sprout" | "between" | "douse" | "soup" | "stew"
  | "signal" | "row" | "car" | "lamp" | "star" | "toss" | "drink"
  | "real" | "twin" | "free" | "palm" | "tickle" | "friend" | "map";
const MOVES: Record<Pointing, Move> = {
  steer: "hold", dodge: "tap", flame: "tap", present: "tap", melt: "hold", eyes: "hold", calm: "lift", launch: "hold", water: "hold", refill: "lift", slot: "tap",
  root: "point", smoke: "tap", goIn: "tap", pickup: "tap", give: "tap", sign: "tap",
  ribbon: "hold", paper: "hold", box: "tap", take: "tap", bend: "tap", behind: "tap", nozzle: "hold", rinse: "hold",
  line: "hold", window: "tap", jam: "tap", tooth: "tap", scrub: "hold", rock: "tap", away: "tap",
  lid: "tap", test: "hold", wax: "hold", hatch: "tap", gears: "hold",
  light: "tap", buoy: "tap", stick: "tap", belly: "hold",
  pile: "tap", leaves: "hold", mill: "tap", gap: "hold", stream: "tap", nose: "tap", sole: "tap", fill: "hold",
  carrot: "tap", soak: "hold", sprout: "tap", between: "tap", douse: "hold", soup: "tap", stew: "hold",
  signal: "tap", row: "tap", car: "tap", lamp: "tap", star: "tap", toss: "tap", drink: "hold",
  real: "tap", twin: "tap", free: "tap", palm: "tap", tickle: "hold", friend: "tap", map: "tap",
};

/** The words that can stand near the hand, and how often it looks for them, in milliseconds. */
const WORDS = ".to-map.on b, .brief.on b", LOOK = 300;

/** One hand at a time. It shows the movement on the real control, or points at the real thing. */
export class HintHand {
  private shown: Pointing | null = null;
  private at: [number, number] = [0, 0];
  private turn = 0;
  private looked = 0;
  private glove: HTMLElement;
  constructor(private layer: HTMLElement, private root: HTMLElement) { this.glove = layer.querySelector<HTMLElement>(".glove")!; }

  /** It lies beside the words, never on them. */
  private clear(hint: Pointing, fresh: boolean) {
    const t = performance.now();
    if (!fresh && t - this.looked < LOOK) return;
    this.looked = t;
    const turn = turnFor(this.at, this.glove.offsetWidth, MOVES[hint], boxesIn(this.root, this.root.querySelectorAll(WORDS)), [this.root.offsetWidth, this.root.offsetHeight], fresh ? 0 : this.turn);
    if (turn !== this.turn) { this.turn = turn; this.glove.style.rotate = `${turn}deg`; }
  }

  /** True when the hand has just appeared. */
  show(hint: Pointing, [x, y]: [number, number], calm: boolean): boolean {
    const fresh = this.shown !== hint;
    if (fresh || Math.hypot(x - this.at[0], y - this.at[1]) > 1) {
      this.at = [x, y];
      this.layer.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
    }
    this.clear(hint, fresh);
    if (!fresh) return false;
    this.shown = hint;
    this.layer.dataset.move = MOVES[hint];
    this.layer.classList.toggle("calm-hand", calm);
    this.layer.classList.add("on");
    return true;
  }

  hide(): void {
    if (!this.shown) return;
    this.shown = null;
    this.layer.classList.remove("on");
  }
}
