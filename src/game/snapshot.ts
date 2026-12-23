import type { LevelState } from "../contract.ts";

/**
 * A copy of the state for blending between two steps. The rules replace vectors and never change them in place,
 * so one level of copying is enough. `into` is used again, so that playing makes little garbage.
 */
export function snapshot(s: LevelState, into?: LevelState): LevelState {
  const old = into;
  const list = <T extends object>(from: T[], to: T[] | undefined): T[] => {
    const out = to ?? [];
    out.length = from.length;
    for (let i = 0; i < from.length; i++) out[i] = Object.assign(out[i] ?? {}, from[i]) as T;
    return out;
  };
  const fires = list(s.fires, old?.fires), things = list(s.things, old?.things), shots = list(s.shots, old?.shots);
  const rocket = Object.assign(old?.rocket ?? {}, s.rocket), boss = s.boss ? { ...s.boss, v: { ...s.boss.v } } : null;
  const jet = Object.assign(old?.jet ?? {}, s.jet), opening = s.opening ? { ...s.opening } : null, goals = Object.assign(old?.goals ?? {}, s.goals);
  return Object.assign(old ?? ({} as LevelState), s, { fires, things, shots, rocket, boss, jet, opening, goals, slots: [...s.slots], houseHeat: s.houseHeat });
}
