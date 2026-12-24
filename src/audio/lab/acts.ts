import type { BossId, Ev, LevelState, Tool } from "../../contract.ts";
import { STEP } from "../../contract.ts";
import type { Scene } from "./scenes.ts";
import { still } from "./state.ts";

/** One act of a boss whose rules are not written yet: its name and length, its numbers, and events at a part of it. */
export type Act = { act: string; len: number; stage?: number; v?: (t: number, len: number) => Record<string, number>; at?: [number, Ev][]; water?: boolean };
const sign = (what: string): [number, Ev] => [0, { e: "bossSign", what }], attack = (what: string, at = 0): [number, Ev] => [at, { e: "bossAttack", what }];
const wrong = (tool: Tool): Act => ({ act: "idle", len: 1.9, v: (t) => ({ wrong: Math.max(0, 1 - t / 1.8), react: ["", "wheel", "ornament", "fire", "land", "star", "water"].indexOf(tool) }), at: [[0, { e: "bossWrong", tool, pos: [0, 0, -9] }]] });
const hit = (stage: number): [number, Ev] => [0, { e: "bossHit", tool: "star", stage, pos: [0, 0, -9] }];
const last = (seconds: number) => (t: number, len: number) => ({ locked: len - t <= seconds ? 1 : 0 });

const aim = (len: number, water = false): Act => ({ act: "aim", len, v: last(1.2), at: [sign("laser")], water });
/** Times from the notes of the cast. */
export const HOSE: Act[] = [
  { act: "idle", len: 8.5 }, aim(2.4), { act: "laser", len: 0.9, at: [attack("laser")] }, { act: "idle", len: 1 }, aim(2.4, true), { act: "laser", len: 0.9, v: (t) => ({ back: t > 0.05 ? 1 : 0 }), at: [attack("laser")] }, { act: "dizzy", len: 3 }, { act: "hurt", len: 1.9, stage: 1, at: [hit(1)] },
  { act: "gunk", len: 1.6, stage: 1, at: [sign("gunk"), attack("gunk", 0.62)] }, aim(2.4, true), { act: "laser", len: 0.9, at: [attack("laser")] }, { act: "sting", len: 1.7, stage: 1, at: [sign("sting"), attack("sting", 0.62)] },
  ...(["wheel", "ornament", "fire", "land", "star"] as const).map(wrong), { ...aim(1.6, true), stage: 2 }, { act: "laser", len: 0.9, stage: 2, v: (t) => ({ back: t > 0.05 ? 1 : 0 }), at: [attack("laser")] }, { act: "dizzy", len: 3, stage: 2 }, { act: "hurt", len: 1.9, stage: 2, at: [hit(3)] },
];
const bite = (len: number, stage = 0, water = false): Act[] => [{ act: "sign", len, stage, v: last(0.8), at: [sign("bite")], water }, { act: "bite", len: stage > 1 ? 0.8 : 1, stage, v: () => ({ locked: 1 }), at: [attack("bite")] }];
export const TEETH: Act[] = [
  { act: "idle", len: 8.9 }, ...bite(2.4), { act: "gape", len: 1.8 }, { act: "idle", len: 1 }, ...bite(2.4, 0, true), { act: "jam", len: 4 }, { act: "hurt", len: 2, stage: 1, at: [hit(1)] }, { act: "chew", len: 3, stage: 1 },
  ...(["wheel", "ornament", "fire", "land", "star", "water"] as const).map(wrong), ...bite(1.6, 2, true), ...bite(1.6, 2), { act: "jam", len: 4, stage: 2 }, { act: "hurt", len: 2, stage: 2, at: [hit(3)] },
];

/** Plays the acts in order, with the music of the fight, and the exit at the end. */
export function acts(id: BossId, list: Act[], place: LevelState["setup"]["place"] = id === "hose" ? "green" : "orange"): Scene {
  const s = still(), whole = [{ act: "intro", len: 2.4 } as Act, ...list, { act: "out", len: 8 } as Act]; let k = 0, t = 0, begun = false;
  s.setup = { ...s.setup, place }; s.opening = null; s.phase = "bossIntro"; s.jet.hit = [0, 0, 1]; s.jet.to = [0, 0, -9];
  s.boss = { id, pos: [0, 0, -9], nose: [0, 0, 1], act: "intro", t: 0, len: 2.4, stage: 0, v: {} };
  return { seconds: whole.reduce((n, a) => n + a.len, 0) + 0.5, state: s, step() {
    const ev: Ev[] = [];
    if (begun) t += STEP;
    if (t >= whole[k].len && k < whole.length - 1) {
      t = 0; k++; begun = false;
      if (k === 1) { s.phase = "boss"; ev.push({ e: "phase", phase: "boss" }); }
      if (k === whole.length - 1) { s.phase = "bossOut"; ev.push({ e: "phase", phase: "bossOut" }, { e: "bossDone" }); }
    }
    const a = whole[k], b = s.boss!, before = begun ? t - STEP : -1;
    begun = true;
    b.act = a.act; b.t = t; b.len = a.len; b.stage = a.stage ?? 0; b.v = a.v?.(t, a.len) ?? {};
    s.jet.on = !!a.water; s.jet.pressure = a.water ? 1 : 0;
    for (const [at, e] of a.at ?? []) if (before < at * a.len && t >= at * a.len) ev.push(e);
    return ev;
  } };
}
