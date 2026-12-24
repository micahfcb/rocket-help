/** One flight: what the events of a level mean for the saved progress, and which page comes. It knows no browser, so the tests can play it. */
import type { Ev, Gift, Level, PlaceId } from "../contract.ts";
import type { Loop } from "./loop.ts";
import { afterGift, afterLoss, afterSaved, type Progress } from "./progress.ts";
import type { Goals } from "../ui/api.ts";

export type Over = { goals: Goals; power?: Gift; to: "boss" | "heat"; dry?: boolean };
export type View =
  | { at: "title" } | { at: "map"; journey?: boolean }
  /** `stuck`: nothing has come for a while. `failed`: it will not come by itself any more. */
  | { at: "loading"; progress: number; stuck?: boolean; failed?: boolean }
  | { at: "play" } | { at: "pause" } | { at: "gift"; offer: [Gift, Gift] } | { at: "result"; over: Over } | { at: "loss"; over: Over };

/** After the level is decided, the last picture stays for this long before the screen comes. */
const LOSS_WAIT = 1900, WIN_WAIT = 500;

export type FlightParts = {
  level: Level; place: PlaceId;
  loop(): Pick<Loop, "running" | "run"> | null;
  read(): Progress; keep(p: Progress): void;
  show(v: View): void;
  later(f: () => void, ms: number): void;
};
export type Flight = ReturnType<typeof createFlight>;

export function createFlight({ level, place, loop, read, keep, show, later }: FlightParts) {
  const s = level.state;
  let taken = false;
  const finish = (over: () => View, after: number) => later(() => { loop()?.run(false); show(over()); }, after);
  return {
    event(ev: Ev): void {
      if (ev.e === "phase" && ev.phase === "gift") {
        // The planet is won now. Whatever happens to the page from here on, it stays saved.
        keep(afterSaved(read(), place, s.goals, s.offer!));
        show({ at: "gift", offer: s.offer! });
      }
      if (ev.e === "power") {
        show({ at: "play" });
        finish(() => ({ at: "result", over: { goals: { ...s.goals }, power: ev.power, to: "boss" } }), WIN_WAIT);
      }
      if (ev.e === "lost") {
        keep(afterLoss(read(), place));
        const over: Over = { goals: { ...s.goals }, to: s.lostTo ?? "heat", dry: s.lostTo === "heat" && (s.dry ?? 0) > 1 / 3 };
        finish(() => ({ at: "loss", over }), LOSS_WAIT);
      }
    },
    /** The game rests: pause was pressed, or the window lost the focus, or it is hidden. True when the page of the pause comes. */
    rest(hidden: boolean): boolean {
      if (!loop()?.running || s.phase === "won" || s.phase === "lost") return false;
      // The choice of a gift waits by itself. It needs the loop, and a window without the focus still draws.
      if (s.phase === "gift") { if (hidden) loop()!.run(false); return false; }
      loop()!.run(false); show({ at: "pause" });
      return true;
    },
    /** The window is back. A level waits for the big button, the gift page goes on by itself. */
    wake(): void { if (s.phase === "gift") loop()?.run(true); },
    /** The gift is kept at once. The level hears of it in its next step. */
    choose(gift: Gift): void {
      if (taken || !s.offer?.includes(gift)) return;
      taken = true;
      keep(afterGift(read(), gift));
      level.choose(gift); loop()?.run(true);
    },
  };
}
