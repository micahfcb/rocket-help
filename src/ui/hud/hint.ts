import type { Hint } from "../../contract.ts";

type Move = "hold" | "tap" | "lift" | "point";
/** "sign" is the sign at the edge of the picture, "flame" a fire on the ground, "present" one to fetch, "melt" the fire button, "ice" the place that flame opens, "calm" to let go of the water. */
export type Pointing = Hint | "sign" | "flame" | "present" | "melt" | "eyes" | "ice" | "calm";
const MOVES: Record<Pointing, Move> = {
  steer: "hold", dodge: "tap", flame: "tap", present: "tap", melt: "hold", eyes: "hold", calm: "lift", ice: "tap", launch: "hold", water: "hold", refill: "lift", slot: "tap",
  root: "point", smoke: "tap", goIn: "tap", pickup: "tap", give: "tap", sign: "tap",
};

/** One hand at a time. It shows the movement on the real control, or points at the real thing. */
export class HintHand {
  private shown: Pointing | null = null;
  private at: [number, number] = [0, 0];
  constructor(private layer: HTMLElement) {}

  /** True when the hand has just appeared. */
  show(hint: Pointing, [x, y]: [number, number], calm: boolean): boolean {
    const fresh = this.shown !== hint;
    if (fresh || Math.hypot(x - this.at[0], y - this.at[1]) > 1) {
      this.at = [x, y];
      this.layer.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
    }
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
