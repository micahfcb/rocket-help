/** A whole level: pure, seeded, in fixed steps. The phases live in src/sim/phases. See README.md. */
import type { Ev, Input, Level, LevelSetup, Phase } from "../contract.ts";
import { STEP } from "../contract.ts";
import { stepBreath } from "./breath.ts";
import { keepGoal } from "./goal.ts";
import { giveHint } from "./hints.ts";
import { isLook, putOn } from "./looks.ts";
import { tellPart } from "./tell.ts";
import { arrive, planet, enter } from "./phases/globe.ts";
import { inside, exit } from "./phases/inside.ts";
import { launch, climb } from "./phases/climb.ts";
import { boss, bossIntro, bossOut } from "./phases/boss.ts";
import { gift, lost, presents, won } from "./phases/presents.ts";
import { placeRules } from "./places.ts";
import { count, watch } from "./wild.ts";
import { createWorld, type PhaseRules, type World } from "./world.ts";

const PHASES: Record<Phase, PhaseRules> =
  { launch, climb, arrive, planet, enter, inside, exit, bossIntro, boss, bossOut, presents, gift, won, lost };

const NONE: Ev[] = [];

/** `from` starts at a later phase, for tests and for trying one boss alone. */
export function createLevel(setup: LevelSetup, from: Phase = "launch"): Level {
  return levelOf(createWorld(setup, placeRules(setup.place)), from);
}

export function levelOf(w: World, from: Phase = "launch"): Level {
  start(w, from);
  w.events = [];
  return {
    state: w.s,
    step(input) {
      const s = w.s;
      s.t += STEP; s.time += STEP;
      s.rocket.safe = Math.max(0, s.rocket.safe - STEP);
      watch(w, input);
      keepGoal(w, input);
      stepBreath(w);
      PHASES[s.phase].step(w, input);
      if (w.next) { const p = w.next; w.next = null; start(w, p); }
      count(w);
      giveHint(w, input);
      tellPart(w, input);
      if (!w.events.length) return NONE;
      const out = w.events; w.events = [];
      return out;
    },
    choose(gift) {
      const s = w.s;
      if (s.phase !== "gift" || !s.offer?.includes(gift)) return;
      // A look is worn at once.
      if (isLook(gift)) s.setup = { ...s.setup, looks: [...new Set([...(s.setup.looks ?? []), gift])], wear: putOn(s.setup.wear ?? {}, gift) };
      w.events.push({ e: "power", power: gift }, { e: "won" });
      w.next = "won";
    },
  };
}

function start(w: World, phase: Phase) {
  const s = w.s;
  s.phase = phase; s.t = 0; s.goal = null; s.show = null; s.tip = null; s.give = null; s.tooHot = 0; s.stuck = false;
  s.jet.on = false; s.jet.aimOn = false; s.shots = [];
  w.events.push({ e: "phase", phase });
  PHASES[phase].enter?.(w);
}
