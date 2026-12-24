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
const USEFUL = new Set<Ev["e"]>(["launch", "pickup", "fireSmaller", "fireOut", "bossHit", "bossOpen", "give", "refill", "goal", "phase", "thaw", "flood", "heal", "layer", "ribbonWet", "lineWet", "bent", "jam", "who", "lid", "steam", "beam", "fogGone", "signalRed", "brake", "gate", "mirror", "stick", "pileWet", "ask", "stream", "plug", "drown", "pop", "cold", "mirrorWet", "ball", "stuck", "slap", "friend"]);
const CLUE_AFTER = 2, CLUE_TIME = 5, WASH_FIRST = 0.8;

/** What the nose of the boot takes. */
const forNose = (s: World["s"]) => Math.max(s.slots.findIndex((x) => x?.kind === "ornament"), s.slots.findIndex((x) => x?.kind === "star"));
/** Into the sole goes first what the nose does not take. */
const forSole = (s: World["s"]) => { const other = s.slots.findIndex((x) => x && x.kind !== "star" && x.kind !== "ornament"); return other >= 0 ? other : s.slots.findIndex((x) => x); };
/** Anything pops the tooth: the thing that the main trick does not need goes first. */
const spare = (s: World["s"], needs: string) => { const other = s.slots.findIndex((x) => x && x.kind !== needs); return other >= 0 ? other : s.slots.findIndex((x) => x); };
/** Into the pot goes first what does not help otherwise: a piece of land catches a dumpling. */
const forSoup = (s: World["s"]) => { const other = s.slots.findIndex((x) => x && x.kind !== "land"); return other >= 0 ? other : s.slots.findIndex((x) => x); };
type Told = { missed: number; hit: boolean; open: boolean; clue: number; shown: boolean };

export function tellPart(w: World, input: Input) {
  const s = w.s, o = (w.own.told ??= { missed: 0, hit: false, open: false, clue: 0, shown: false }) as Told;
  const part = s.phase === "planet" && (s.tanker || s.fires.every((f) => f.size === 0)) ? "cave" : PART[s.phase] ?? s.part;
  const useful = part !== s.part || w.events.some((e) => USEFUL.has(e.e)) || (s.jet.on && s.jet.aimOn && s.phase !== "boss" && !w.dry) || (s.phase === "launch" && input.launch);
  s.part = part;
  s.idle = useful ? 0 : (s.idle ?? 0) + STEP;

  const boss = w.rules.boss, open = s.phase === "boss" && (s.boss?.act === boss.openAct || (!!boss.jamAct && s.boss?.act === boss.jamAct)), any = s.tip === "tooth" || s.tip === "door" || s.tip === "sole" || s.tip === "soup" || s.tip === "palm" || (open && (boss.id === "light" || boss.id === "glove"));
  s.open = open;
  // Gunk on the rocket while the hose aims: water glows first, but soon the ball is what helps.
  const wash = s.rocket.gunk > 0 && !(s.tip === "bend" && s.boss!.t > WASH_FIRST && s.slots.some((x) => x?.kind === "ornament"));
  const shot = open ? (boss.water ? null : w.rules.needs) : s.tip === "bend" ? (wash ? null : "ornament") : s.tip === "box" ? "wheel" : null;
  s.right = s.tip === "ball" ? s.slots.findIndex((x) => x?.kind === "ornament") : s.tip === "nose" ? forNose(s) : s.tip === "sole" ? forSole(s) : s.tip === "soup" ? forSoup(s) : s.tip === "door" ? (s.slots.some((x) => x?.kind === w.rules.needs) ? s.slots.findIndex((x) => x?.kind === w.rules.needs) : s.slots.findIndex((x) => x)) : any ? spare(s, w.rules.needs) : s.tip === "jam" ? s.slots.findIndex((x) => x?.kind === "land") : s.tip === "stick" ? Math.max(s.slots.findIndex((x) => x?.kind === "ornament"), s.slots.findIndex((x) => x?.kind === "land")) : shot ? s.slots.findIndex((x) => x?.kind === shot) : -1;
  if (w.events.some((e) => e.e === "bossHit")) { o.hit = true; o.missed = 0; }
  if (open && !o.open) o.hit = false;
  if (!open && o.open && !o.hit && s.phase === "boss" && ++o.missed >= CLUE_AFTER && !o.shown) { o.shown = true; o.clue = CLUE_TIME; }
  o.open = open;
  o.clue = Math.max(0, o.clue - STEP);
  s.clue = o.clue > 0;
  s.wants = any ? (s.right < 0 ? "water" : null) : open ? (boss.water ? "water" : null) : s.tip === "melt" || s.tip === "flood" || s.tip === "ribbon" || s.tip === "wax" ? "fire" : ((s.tip === "beam" || s.tip === "signal" || s.tip === "mirror") && s.phase === "climb") || s.tip === "pile" && (w.aimSpot || s.goal?.kind === "pile") || s.tip === "under" || ((s.tip === "hole" || s.goal?.kind === "hole") && w.aimSpot) || (s.tip === "gap" && s.mill!.gap > 0.5) || s.tip === "eyes" || s.tip === "paper" || s.tip === "test" || s.shots.some((b) => b.kind === "rainbow" && !b.fake && b.pos[2] < 0) || (s.tip === "breath" && deep(w)) || wash ? "water" : feeds(w, input) ? "water" : null;
}

/** Flame runs on a fire, and it grows: the water button is the right one. */
export const feeds = (w: World, input: Input) => (w.s.phase === "planet" || w.s.phase === "inside") && !toOpen(w, input) && input.fire && !input.water && !!w.s.jet.aimOn && !w.aimSpot && w.s.fires.some((f) => f.size > 0);
