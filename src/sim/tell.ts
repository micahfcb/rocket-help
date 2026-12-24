/** What the screens say about the level: which part it is, whether the player is stuck, and which button is right. The rules do not need it. */
import type { Ev, Input, LevelState, Phase } from "../contract.ts";
import { STEP } from "../contract.ts";
import { deep } from "./breath.ts";
import { toOpen } from "./goal.ts";
import type { World } from "./world.ts";

const PART: Partial<Record<Phase, LevelState["part"]>> = {
  launch: "launch", climb: "climb", arrive: "fires", planet: "fires", enter: "cave", inside: "cave", exit: "cave", bossIntro: "boss", boss: "boss", bossOut: "boss", presents: "presents", gift: "gift",
};
/** Something that the player did, and that brings the level on. */
const USEFUL = new Set<Ev["e"]>(["launch", "pickup", "fireSmaller", "fireOut", "bossHit", "bossOpen", "give", "refill", "goal", "phase", "thaw", "flood", "heal", "layer", "ribbonWet", "bent"]);
const CLUE_AFTER = 2, CLUE_TIME = 5;

type Told = { missed: number; hit: boolean; open: boolean; clue: number; shown: boolean };

export function tellPart(w: World, input: Input) {
  const s = w.s, o = (w.own.told ??= { missed: 0, hit: false, open: false, clue: 0, shown: false }) as Told;
  const part = s.phase === "planet" && s.fires.every((f) => f.size === 0) ? "cave" : PART[s.phase] ?? s.part;
  const useful = part !== s.part || w.events.some((e) => USEFUL.has(e.e)) || (s.jet.on && s.jet.aimOn && s.phase !== "boss" && !w.dry) || (s.phase === "launch" && input.launch);
  s.part = part;
  s.idle = useful ? 0 : (s.idle ?? 0) + STEP;

  const boss = w.rules.boss, open = s.phase === "boss" && s.boss?.act === boss.openAct;
  s.open = open;
  const shot = open ? (boss.water ? null : w.rules.needs) : s.tip === "bend" ? "ornament" : s.tip === "box" ? "wheel" : null;
  s.right = shot ? s.slots.findIndex((x) => x?.kind === shot) : -1;
  if (w.events.some((e) => e.e === "bossHit")) { o.hit = true; o.missed = 0; }
  if (open && !o.open) o.hit = false;
  if (!open && o.open && !o.hit && s.phase === "boss" && ++o.missed >= CLUE_AFTER && !o.shown) { o.shown = true; o.clue = CLUE_TIME; }
  o.open = open;
  o.clue = Math.max(0, o.clue - STEP);
  s.clue = o.clue > 0;
  s.wants = open ? (boss.water ? "water" : null) : s.tip === "melt" || s.tip === "flood" || s.tip === "ribbon" ? "fire" : s.tip === "eyes" || s.tip === "paper" || s.shots.some((b) => b.kind === "rainbow" && !b.fake && b.pos[2] < 0) || (s.tip === "breath" && deep(w)) || s.rocket.gunk > 0 ? "water" : feeds(w, input) ? "water" : null;
}

/** Flame runs on a fire, and it grows: the water button is the right one. */
export const feeds = (w: World, input: Input) => (w.s.phase === "planet" || w.s.phase === "inside") && !toOpen(w, input) && input.fire && !input.water && !!w.s.jet.aimOn && !w.aimSpot && w.s.fires.some((f) => f.size > 0);
