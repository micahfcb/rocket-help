/** What is kept between visits: saved planets, goals, powers, the rocket, the switches, and how it went lately. */
import type { LevelSetup, PlaceId, Power, RocketId } from "../contract.ts";
import { ORDER, finished } from "../sim/places.ts";
import { createStore } from "../store.js";
import { prefersReducedMotion } from "../shell.js";
import type { Goals, Learned, MapStop, Settings } from "../ui/api.ts";

export type Progress = {
  rocket: RocketId;
  /** Best goals per saved place. A place in here is saved. */
  saved: Partial<Record<PlaceId, Goals>>;
  powers: Power[];
  /** Losses in a row, per place. */
  losses: Partial<Record<PlaceId, number>>;
  /** Wins in a row (positive) or losses in a row (negative), over all places. */
  streak: number;
  settings: Settings;
  learned: Learned;
  /** Films that were seen once can be skipped. */
  seen: PlaceId[];
};

const fresh = (): Progress => ({
  rocket: 5, saved: {}, powers: [], losses: {}, streak: 0, learned: {}, seen: [],
  settings: { music: true, effects: true, side: "right", calm: typeof matchMedia === "function" && prefersReducedMotion() },
});
/** The later planets had numbers before they had names. An old save may still hold them. */
const NAMES: Record<string, PlaceId> = { p6: "honey", p7: "sea", p8: "autumn", p9: "farm", p10: "race", p11: "tree" };
const renamed = <T>(all: Partial<Record<PlaceId, T>>) => Object.fromEntries(Object.entries(all).map(([id, x]) => [NAMES[id] ?? id, x])) as Partial<Record<PlaceId, T>>;
const store = createStore(fresh(), {
  validate(s: Progress) {
    const ok = [1, 2, 3, 4, 5].includes(s.rocket) && typeof s.saved === "object" && Array.isArray(s.powers) && typeof s.losses === "object" && Array.isArray(s.seen);
    if (!ok) throw new Error("not a save");
    return { ...s, saved: renamed(s.saved), losses: renamed(s.losses), seen: s.seen.map((id) => NAMES[id] ?? id), settings: { ...fresh().settings, ...s.settings } };
  },
});
export const loadProgress = (): Progress => store.load() as Progress;
export const saveProgress = (p: Progress) => { store.save(p); };

/** Quiet help from recent results: gentler after two losses in a row, harder after three wins in a row. */
export const helpFor = (p: Progress) => (p.streak <= -2 ? -1 : p.streak >= 3 ? 1 : 0);

export const setupFor = (p: Progress, place: PlaceId, seed: number): LevelSetup =>
  ({ place, rocket: p.rocket, powers: p.powers, seed, losses: p.losses[place] ?? 0, help: helpFor(p) });

export function afterLoss(p: Progress, place: PlaceId): Progress {
  return { ...p, losses: { ...p.losses, [place]: (p.losses[place] ?? 0) + 1 }, streak: Math.min(-1, p.streak - 1), seen: seen(p, place) };
}
export function afterWin(p: Progress, place: PlaceId, goals: Goals, power: Power): Progress {
  const best = p.saved[place];
  return {
    ...p, losses: { ...p.losses, [place]: 0 }, streak: Math.max(1, p.streak + 1), seen: seen(p, place),
    powers: p.powers.includes(power) ? p.powers : [...p.powers, power],
    saved: { ...p.saved, [place]: { saved: true, noHouseLost: goals.noHouseLost || !!best?.noHouseLost, allPresents: goals.allPresents || !!best?.allPresents } },
  };
}
const seen = (p: Progress, place: PlaceId) => (p.seen.includes(place) ? p.seen : [...p.seen, place]);

/** The first win always opens the next place. A place that is not finished stays dark. */
export function stops(p: Progress): MapStop[] {
  const ready = finished();
  return ORDER.map((id, i) => {
    const done = ready.includes(id), open = done && (i === 0 || !!p.saved[ORDER[i - 1]]);
    return { id, locked: done && !open, state: !open ? "dark" : p.saved[id] ? "saved" : "burning", goals: p.saved[id] ?? { saved: false, noHouseLost: false, allPresents: false } };
  });
}
/** Where the big button leads: the first burning place, or null when everything that is finished is saved. */
export const nextPlace = (p: Progress): PlaceId | null => stops(p).find((s) => s.state === "burning")?.id ?? null;
