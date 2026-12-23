import type { Hint } from "../../contract.ts";

type Move = "drag" | "hold" | "tap" | "lift" | "point" | "sweep";
const MOVES: Record<Hint, Move> = {
  steer: "drag", dodge: "sweep", launch: "hold", water: "hold", refill: "lift", slot: "tap",
  root: "point", smoke: "point", goIn: "point", pickup: "point", give: "drag",
};

/** One hand at a time. It shows the movement on the real control, or points at the real thing. */
export class HintHand {
  private shown: Hint | null = null;
  private at: [number, number] = [0, 0];
  constructor(private layer: HTMLElement) {}

  /** True when the hand has just appeared. */
  show(hint: Hint, [x, y]: [number, number], calm: boolean): boolean {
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
