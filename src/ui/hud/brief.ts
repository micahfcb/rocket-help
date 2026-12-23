import type { LevelState, Phase } from "../../contract.ts";
import { has, img } from "../img.ts";
import { isAction, TRY, type Try } from "../pictures.ts";
import { speak } from "../voice.ts";
import { centerIn } from "./motion.ts";

type Part = NonNullable<LevelState["part"]>;
type Brief = {
  /** Said. */ line: string;
  /** Written under the pictures: very short, one for each picture. */ words: string[];
  /** Pictures, in the order in which they happen. */ show: string[];
  /** Where the hand taps in the first picture, from 0 to 1. */ tap?: [number, number];
  seconds: number;
};

/** What to do now, at the start of each part. The gift has its own screen with large pictures. */
const BRIEFS: Partial<Record<Part, Brief>> = {
  launch: { line: "Hold the button, then let go!", words: ["Hold, then let go!"], show: ["launch"], tap: [.52, .56], seconds: 2.5 },
  climb: { line: "Fly to the shiny things!", words: ["Catch them!"], show: ["do-climb"], tap: [.66, .34], seconds: 2.5 },
  fires: { line: "Put out the fires! Tap a fire.", words: ["Put out the fires!"], show: ["try-spray"], tap: [.72, .62], seconds: 2.8 },
  cave: { line: "The fire is hiding in the cave. Tap it!", words: ["Into the cave!"], show: ["do-cave"], tap: [.58, .72], seconds: 2.8 },
  presents: { line: "Bring presents to the kids!", words: ["Bring presents!"], show: ["do-give"], tap: [.76, .62], seconds: 2.6 },
};
const BOSS_LINES: Record<string, string> = { egg: "Hide behind a rock, then throw the wheel!", letters: "Spray its eyes, then throw the stars!" };
const BOSS_WORDS: Partial<Record<Try, string>> = { bonk: "Hide!", throw: "Throw!", water: "Spray!", star: "Throw!", ornament: "Throw!", land: "Throw!" };

/** The films before and after a part have no controls. The picture waits until the player can do it. */
const PLAYED = new Set<Phase>(["launch", "climb", "planet", "inside", "boss", "presents"]);
/** The way of the level, as it stands in the row at the top. */
export const STOPS = ["fires", "cave", "boss", "presents"] as const;
const ORDER: Part[] = ["launch", "climb", ...STOPS, "gift"];

/** Seconds without anything useful before the line comes again, and before the large picture comes again too. */
export const STUCK = 6;
const AGAIN = 14, EVERY = 12;

function bossBrief(id: string): Brief | null {
  const tries = TRY[id as keyof typeof TRY];
  if (!tries) return null;
  return { line: BOSS_LINES[id] ?? "Now throw it!", words: tries.map((t) => BOSS_WORDS[t] ?? "Try this!"), show: tries.map((t) => (isAction(t) ? `try-${t}` : t === "water" ? "water" : `tool-${t}`)), seconds: tries.length > 1 ? 4.4 : 3 };
}

export function createBrief(root: HTMLElement, el: HTMLElement, row: HTMLElement) {
  const windows = [...el.querySelectorAll<HTMLElement>(".do")], stops = [...row.querySelectorAll<HTMLElement>(".leg")];
  let part: Part | "" = "", left = 0, again = AGAIN, spoke = false, clue = false, boss = "", place = "", run: Animation | null = null;

  /** Parts that were explained since the start of the level. */
  const told = new Set<Part>();

  const lineOf = (p: Part): Brief | null => (p === "boss" ? bossBrief(boss) : BRIEFS[p] ?? null);

  function open(b: Brief, calm: boolean) {
    run?.cancel(); run = null;
    windows.forEach((w, i) => {
      const name = b.show[i];
      w.hidden = !name;
      if (!name) return;
      w.dataset.show = name;
      w.querySelector<HTMLImageElement>(".film")!.src = img(name);
      w.querySelector<HTMLImageElement>(".after")!.src = img(name === "try-spray" ? "try-spray-low" : name === "launch" ? "launch-cap" : name.startsWith("tool-") ? name.slice(5) : name);
      w.querySelector("b")!.textContent = b.words[i] ?? "";
    });
    const hand = el.querySelector<HTMLElement>(".glove")!;
    hand.hidden = !b.tap;
    if (b.tap) { hand.style.left = `${11.6 + b.tap[0] * 76.8}%`; hand.style.top = `${11.6 + b.tap[1] * 76.8}%`; }
    el.classList.toggle("two", b.show.length > 1);
    el.classList.toggle("on", true);
    left = b.seconds;
    if (!calm) el.animate([{ transform: "scale(.4)", opacity: 0 }, { transform: "scale(1.06)", opacity: 1, offset: .6 }, { transform: "none", opacity: 1 }], { duration: 420, easing: "ease-out" });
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
    step(s: LevelState, dt: number, bossId: string, calm: boolean, voice: boolean, taken: "left" | "right" | null = null) {
      if (bossId !== boss || s.setup.place !== place) {
        boss = bossId; place = s.setup.place;
        stops[2]!.querySelector<HTMLImageElement>(".what")!.src = img(has(`boss-${boss}`) ? `boss-${boss}` : "heart-boss");
      }
      const now = s.part ?? "";
      if (now !== part) {
        part = now;
        if (now === "launch") told.clear();
        const at = ORDER.indexOf(now as Part);
        row.classList.toggle("on", at >= 0 && now !== "gift");
        stops.forEach((el, i) => { const k = ORDER.indexOf(STOPS[i]!); el.classList.toggle("done", at > k); el.classList.toggle("now", at === k); });
        if (left > 0) close(calm);
      }
      const idle = s.idle ?? 0, b = now ? lineOf(now) : null, playing = PLAYED.has(s.phase);
      if (idle < STUCK) { spoke = false; again = AGAIN; }
      if (left <= 0 && !run) { el.classList.toggle("at-right", taken === "left"); el.classList.toggle("at-left", taken === "right"); }
      if (b && playing) {
        if (!told.has(now as Part)) { told.add(now as Part); open(b, calm); if (voice) speak(b.line, 0); }
        else if (s.clue && !clue) { open(b, calm); if (voice) speak(b.line, 0); }
        else if (left <= 0 && idle >= STUCK && !spoke) { spoke = true; if (voice) speak(b.line, 4000); }
        else if (left <= 0 && idle >= again && !s.boss) { again += EVERY; open(b, calm); if (voice) speak(b.line, 4000); }
      }
      clue = !!s.clue;
      if (left > 0 && ((left -= dt) <= 0 || !playing)) close(calm);
    },
  };
}
