import type { LevelState, Phase, PlaceId } from "../../contract.ts";
import { has, img } from "../img.ts";
import { bossPictureOr, stepPicture } from "../pictures.ts";
import { speak } from "../voice.ts";
import { centerIn } from "./motion.ts";

type Part = NonNullable<LevelState["part"]>;
/** One step, one picture, one line. */
type Card = {
  /** Its name, and the name of its picture. The picture of the place comes first: `ice-try-spray` before `try-spray`. */ show: string;
  /** Said. */ line: string;
  /** Written under the picture: very short. */ words: string;
  /** Where the hand taps in the picture, from 0 to 1. */ tap?: [number, number];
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
} satisfies Record<string, Card>;

/** A boss: what opens it, and what to do while it is open. `more` comes in the second round, when it asks for more than before. */
type Fight = { first: Card; open: Card; more?: Card; /** Water alone wins: there is nothing to throw. While water runs for nothing, it hides, and this card says so. */ calm?: Card };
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
    calm: { show: "do-calm", line: "It hides from the water. Let go!", words: "Let go!", seconds: 3, always: true },
  },
};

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
export const hides = (s: LevelState): boolean => s.boss?.act === "idle" && (s.boss.v.hide ?? 0) > .9 && s.boss.t > .8;

/** Which step it is now. */
function cardFor(s: LevelState, boss: string): Card | null {
  const fight = FIGHTS[boss];
  switch (s.part) {
    case "boss":
      if (!fight) return null;
      // Nothing to throw: the hand shows what to catch.
      if (s.open) return fight.calm ? (s.tip === "horn" ? fight.open : null) : (s.right ?? -1) >= 0 ? fight.open : null;
      // It hides behind its wings, as long as water runs.
      if (fight.calm && s.boss) return hides(s) ? fight.calm : s.tip === "meet" || (s.boss.stage === 0 && !s.boss.v.wet) ? fight.first : null;
      return (s.boss?.stage ?? 0) > 0 && fight.more ? (s.tip === "eyes" ? fight.more : null) : fight.first;
    case "climb": return s.tip === "melt" ? CARDS.chunk : rainbowNear(s) ? CARDS.puff : CARDS.climb;
    case "cave":
      if (s.phase === "inside") return s.tip === "flood" ? CARDS.flood : s.falls === 1 ? CARDS.wash : CARDS.inside;
      return s.tip === "melt" ? CARDS.melt : s.tip === "gate" ? CARDS.gate : s.opening?.glow ? CARDS.hole : s.breath !== undefined ? CARDS.mouth : CARDS.cave;
    case "fires": return s.tip === "breath" && s.jet.on ? CARDS.breath : CARDS.fires; // only who sprays can let go
    case "launch": case "presents": return CARDS[s.part];
    default: return null;
  }
}

export function createBrief(root: HTMLElement, el: HTMLElement, row: HTMLElement) {
  const box = el.querySelector<HTMLElement>(".do")!, stops = [...row.querySelectorAll<HTMLElement>(".leg")];
  let part: Part | "" = "", left = 0, again = AGAIN, spoke = false, clue = false, boss = "", place: PlaceId | "" = "", now: Card | null = null, run: Animation | null = null;

  /** Steps that were explained since the start of the level. */
  const told = new Set<Card>();
  /** Seconds since a card that comes each time was closed. */ let rest = 9, signs = 0, act = "";

  function open(b: Card, calm: boolean, voice: boolean) {
    run?.cancel(); run = null; now = b;
    box.dataset.show = b.show;
    const name = b.or && !has(`${place}-${b.show}`) ? stepPicture(b.or, place as PlaceId) : stepPicture(b.show, place as PlaceId), next = b.then ? stepPicture(b.then, place as PlaceId) : `${name}-low`;
    box.dataset.film = has(next) ? "two" : "";
    box.querySelector<HTMLImageElement>(".scene")!.src = img(name);
    box.querySelector<HTMLImageElement>(".after")!.src = img(has(next) ? next : b.show === "launch" ? "launch-cap" : name);
    box.querySelector("b")!.textContent = b.words;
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
    /** `side`: where it has room, when that is not the free side of the hand. "low" is the middle of a low phone, beside the buttons. */
    step(s: LevelState, dt: number, bossId: string, calm: boolean, voice: boolean, side: "left" | "right" | "low" | null = null) {
      if (bossId !== boss || s.setup.place !== place) {
        boss = bossId; place = s.setup.place;
        stops[1]!.querySelector<HTMLImageElement>(".what")!.src = img(stepPicture("do-cave", place));
        stops[2]!.querySelector<HTMLImageElement>(".what")!.src = img(bossPictureOr(boss, "heart-boss"));
      }
      const at = s.part ?? "";
      if (at !== part) {
        part = at;
        if (at === "launch") told.clear();
        const k = ORDER.indexOf(at as Part);
        row.classList.toggle("on", k >= 0 && at !== "gift");
        stops.forEach((el, i) => { const n = ORDER.indexOf(STOPS[i]!); el.classList.toggle("done", k > n); el.classList.toggle("now", k === n); });
        if (left > 0) close(calm);
      }
      rest = left > 0 ? 0 : rest + dt;
      // Nobody has met the fire yet: the picture comes with every second sign.
      if (s.boss && s.boss.act !== act) { act = s.boss.act; const fight = FIGHTS[boss]; if (act === "intro") signs = 0; else if (act === "sign" && fight?.calm && s.tip !== "horn" && ++signs % 2 === 0) told.delete(fight.first); }
      const idle = s.idle ?? 0, b = cardFor(s, boss), playing = PLAYED.has(s.phase);
      if (idle < STUCK) { spoke = false; again = AGAIN; }
      const aside = () => { for (const q of ["left", "right", "low"]) el.classList.toggle(`at-${q}`, side === q); };
      if (left <= 0 && !run) aside();
      if (b && playing) {
        // A new step waits until the picture before it has been read. A boss does not wait.
        if (b.always ? left <= 0 && (b !== now || rest > 4) : !told.has(b) && !b.later && (left <= 0 || s.boss)) { told.add(b); run?.cancel(); aside(); open(b, calm, voice); }
        // Two chances went by: explain the fight once more, from the start.
        else if (s.clue && !clue) { const fight = FIGHTS[boss]; if (fight) told.delete(fight.open); if (b !== fight?.open) open(b, calm, voice); }
        else if (left <= 0 && idle >= STUCK && !spoke) { spoke = true; if (voice) speak(b.line, 4000, () => part === at); }
        else if (left <= 0 && idle >= again && !s.boss) { again += EVERY; run?.cancel(); aside(); open(b, calm, voice); }
      }
      clue = !!s.clue;
      if (left > 0 && ((left -= dt) <= 0 || !playing || (s.boss && b !== now))) close(calm);
    },
  };
}
