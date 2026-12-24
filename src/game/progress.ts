/** What is kept between visits: saved planets, goals, powers, the rocket, the switches, and how it went lately. */
import type { Gift, LevelSetup, Look, PlaceId, Power, RocketId } from "../contract.ts";
import { WATERS, TRAILS, isLook, putOn, toggled, type Wear } from "../sim/looks.ts";
import { ORDER, finished } from "../sim/places.ts";
import { createStore } from "../store.js";
import { prefersReducedMotion } from "../shell.js";
import type { Goals, Learned, MapStop, Settings } from "../ui/api.ts";

export type Progress = {
  rocket: RocketId;
  /** Best goals per saved place. A place in here is saved. */
  saved: Partial<Record<PlaceId, Goals>>;
  powers: Power[];
  /** Looks that the children gave, and what the rocket wears. They only change the picture. */
  looks: Look[];
  wear: Wear;
  /** A planet was won, and its gift was not chosen yet: the two that were offered. */
  gift?: [Gift, Gift];
  /** The planet of the last level. When everything is saved, the map opens there. */
  last?: PlaceId;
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
  rocket: 5, saved: {}, powers: [], looks: [], wear: {}, losses: {}, streak: 0, learned: {}, seen: [],
  settings: { music: true, effects: true, side: "right", calm: typeof matchMedia === "function" && prefersReducedMotion() },
});
/** The later planets had numbers before they had names. An old save may still hold them. */
const NAMES: Record<string, PlaceId> = { p6: "honey", p7: "sea", p8: "autumn", p9: "farm", p10: "race", p11: "tree" };
type Raw = Record<string, unknown>;
const things = (x: unknown): Raw => (x && typeof x === "object" && !Array.isArray(x) ? (x as Raw) : {}), list = (x: unknown): unknown[] => (Array.isArray(x) ? x : []);
/** What is known per place, each value put right by `clean`. What cannot be read is left out. */
function perPlace<T>(all: unknown, clean: (x: unknown) => T | undefined): Partial<Record<PlaceId, T>> {
  const out: Partial<Record<PlaceId, T>> = {};
  for (const [id, x] of Object.entries(things(all))) { const place = NAMES[id] ?? (id as PlaceId), good = clean(x); if (ORDER.includes(place) && good !== undefined) out[place] = good; }
  return out;
}
const goalsOf = (x: unknown): Goals | undefined => { if (!x) return undefined; const g = things(x); return { saved: true, noHouseLost: g.noHouseLost === true, allPresents: g.allPresents === true }; };
const count = (x: unknown): number | undefined => (Number.isFinite(x) ? (x as number) : undefined);
const POWERS: Power[] = ["tank", "reach", "heart", "slot", "split", "magnet"];
const isPower = (x: unknown): x is Power => POWERS.includes(x as Power), isGift = (x: unknown): x is Gift => isPower(x) || isLook(x);
const flags = <T extends object>(from: T, x: unknown): T => ({ ...from, ...Object.fromEntries(Object.entries(things(x)).filter(([k, v]) => typeof v === typeof from[k as keyof T])) });
/** Old saves have no looks. A look that is not known, or not owned, is left out. */
function dressed(s: Raw): Pick<Progress, "looks" | "wear"> {
  const looks = [...new Set(list(s.looks).filter(isLook))], w: Wear = things(s.wear);
  const water = WATERS.find((l) => l === w.water && looks.includes(l)), trail = TRAILS.find((l) => l === w.trail && looks.includes(l));
  return { looks, wear: { ...(water && { water }), ...(trail && { trail }) } };
}
/** Every value is put right by itself: a save with one broken value loses only that one. */
export function repaired(s: Raw): Progress {
  const base = fresh(), offer = list(s.gift).filter(isGift), settings = flags(base.settings, s.settings);
  if (settings.side !== "left") settings.side = "right";
  return {
    rocket: ([1, 2, 3, 4, 5] as const).find((r) => r === s.rocket) ?? base.rocket,
    saved: perPlace(s.saved, goalsOf), powers: [...new Set(list(s.powers).filter(isPower))], ...dressed(s),
    losses: perPlace(s.losses, count), streak: count(s.streak) ?? 0, settings,
    learned: Object.fromEntries(Object.entries(things(s.learned)).filter(([, v]) => v === true)),
    seen: [...new Set(list(s.seen).map((id) => NAMES[id as string] ?? id))].filter((id): id is PlaceId => ORDER.includes(id as PlaceId)),
    ...(offer.length === 2 && { gift: [offer[0]!, offer[1]!] as [Gift, Gift] }), ...(ORDER.includes(s.last as PlaceId) && { last: s.last as PlaceId }),
  };
}
const store = createStore(fresh(), { validate: repaired });
export const loadProgress = (): Progress => settled(store.load() as Progress);
export const saveProgress = (p: Progress) => { store.save(p); };

/** Quiet help from recent results: gentler after two losses in a row, harder after three wins in a row. */
export const helpFor = (p: Progress) => (p.streak <= -2 ? -1 : p.streak >= 3 ? 1 : 0);

export const setupFor = (p: Progress, place: PlaceId, seed: number): LevelSetup =>
  ({ place, rocket: p.rocket, powers: p.powers, looks: p.looks, wear: p.wear, seed, losses: p.losses[place] ?? 0, help: helpFor(p) });

/** A tap on a look on the rocket page. */
export const afterWear = (p: Progress, look: Look): Progress => (p.looks.includes(look) ? { ...p, wear: toggled(p.wear, look) } : p);

export function afterLoss(p: Progress, place: PlaceId): Progress {
  return { ...p, losses: { ...p.losses, [place]: (p.losses[place] ?? 0) + 1 }, streak: Math.min(-1, p.streak - 1), seen: seen(p, place) };
}
/** The planet is won, as soon as the gift page opens. `offer` stays in the save until one of the two is chosen. */
export function afterSaved(old: Progress, place: PlaceId, goals: Goals, offer: [Gift, Gift]): Progress {
  const p = settled(old), best = p.saved[place];
  return {
    ...p, gift: offer, losses: { ...p.losses, [place]: 0 }, streak: Math.max(1, p.streak + 1), seen: seen(p, place),
    saved: { ...p.saved, [place]: { saved: true, noHouseLost: goals.noHouseLost || !!best?.noHouseLost, allPresents: goals.allPresents || !!best?.allPresents } },
  };
}
export function afterGift({ gift: _open, ...p }: Progress, gift: Gift): Progress {
  if (isLook(gift)) return { ...p, looks: p.looks.includes(gift) ? p.looks : [...p.looks, gift], wear: putOn(p.wear, gift) };
  return { ...p, powers: p.powers.includes(gift) ? p.powers : [...p.powers, gift] };
}
/** The page was closed before the choice: the first of the two is given, so no gift is ever lost. */
const settled = (p: Progress): Progress => (p.gift ? afterGift(p, p.gift[0]) : p);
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
/** The planet in the middle of the map: the next one, or the last one that was played. Never the first again after all are saved. */
export function mapAt(p: Progress): PlaceId {
  const saved = ORDER.filter((id) => p.saved[id]);
  return nextPlace(p) ?? p.last ?? saved[saved.length - 1] ?? "pink";
}
