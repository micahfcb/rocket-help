import type { Ev, Fire, LevelState, PlaceId } from "../../contract.ts";
import { STEP } from "../../contract.ts";
import { pink } from "../../places/pink.ts";
import { createLevel } from "../../sim/level.ts";
import { createPlayer, type PlayerName } from "../../sim/players/players.ts";
import { LEAP_SIGN, LEAP_TIME } from "../../sim/tuning.ts";
import { clamp01 } from "../scale.ts";
import { fireAt, lake, still } from "./state.ts";

/** A small film for the ears: it moves the state by one step, and returns the events. */
export type Scene = { seconds: number; state: LevelState; step(t: number): Ev[]; quiet?: boolean };
type Spray = "root" | "tips" | "ground" | "lake" | "none";

/** The heart of the game on its own: one fire, one jet. */
function spray(where: Spray, seconds: number, size = 5, quiet = true): Scene {
  const s = still(), f = fireAt(size);
  if (where !== "ground" && where !== "lake") s.fires = [f];
  s.jet.to = where === "lake" ? lake : [0, 5, 15];
  let out = false;
  return { seconds, state: s, quiet, step(t) {
    const on = where !== "none" && t > 0.4 && t < seconds - 1.4 && !out, was = Math.ceil(f.size), ev: Ev[] = [];
    s.jet.on = on; s.jet.pressure += ((on ? 1 : 0) - s.jet.pressure) * 0.12; s.jet.hit = [0, 0, 1];
    f.wet += ((on && where === "root" ? 1 : 0) - f.wet) * 0.11; f.miss += ((on && where === "tips" ? 1 : 0) - f.miss) * 0.08;
    if (where === "root" && f.size > 0) {
      f.size = Math.max(0, f.size - (f.wet * STEP) / 0.8);
      if (f.size === 0) { out = true; ev.push({ e: "fireOut", id: 1, pos: f.pos, last: false }); } else if (Math.ceil(f.size) < was) ev.push({ e: "fireSmaller", id: 1, pos: f.pos });
    }
    return ev;
  } };
}

function tank(): Scene {
  const s = still();
  return { seconds: 11, state: s, quiet: true, step(t) {
    const on = t > 0.3 && t < 6.2, was = s.tank, ev: Ev[] = [];
    s.jet.on = on; s.jet.hit = [0, 0, 1]; s.jet.to = [0, 5, 15];
    if (on) { s.tank = Math.max(0, s.tank - STEP / 3); if (was > 0 && s.tank === 0) ev.push({ e: "empty" }); s.jet.pressure += ((s.tank ? Math.min(1, 0.35 + s.tank * 6.5) : 0.12) - s.jet.pressure) * 0.13; }
    else { s.jet.pressure *= 0.88; if (t > 6.6) s.tank = clamp01(s.tank + STEP / 3); }
    return ev;
  } };
}

/** The busiest moment: three big fires, water on a root, a growing heat, falling wood, a pickup, and then the danger sign. */
function busy(): Scene {
  const s = still(); s.fires = [fireAt(5, 4), { ...fireAt(5, -6), id: 2 }, { ...fireAt(4.5, 9), id: 3 }]; s.heat = 0.8;
  const at: [number, Ev][] = [[2, { e: "houseLost", house: 1 }], [3, { e: "fireFed", id: 2, pos: [0, 0, 0] }], [3.4, { e: "bump", pos: [0, 0, 0] }], [3.8, { e: "shoot", tool: "wheel", pos: [0, 0, 0] }],
    [4.5, { e: "bossSign", what: "charge" }], [6.4, { e: "bossAttack", what: "charge" }], [6.7, { e: "hurt", by: "horns", pos: [0, 0, 0] }], [7.4, { e: "pickup", kind: "wheel", pos: [0, 0, 0] }], [8.2, { e: "bossSign", what: "charge" }], [8.3, { e: "fireFed", id: 2, pos: [0, 0, 0] }], [8.6, { e: "shoot", tool: "star", pos: [0, 0, 0] }], [8.9, { e: "shoot", tool: "land", pos: [0, 0, 0] }]];
  return { seconds: 11, state: s, step(t) {
    s.jet.on = true; s.jet.pressure = 1; s.jet.hit = [0, 0, 1]; s.rocket.speed = 12; s.rocket.bank = Math.sin(t * 3) * 0.8;
    s.fires[0].wet = 1; s.fires[0].size = 5 - (t % 4);
    const now = at.filter(([x]) => x <= t && x > t - STEP).map(([, e]) => e);
    return now;
  } };
}

/** A fire that leaps to its spark. */
function announce(water = false): Scene {
  const s = still(), source = pink.fires.findIndex((f) => f.way?.kind === "leap"), f: Fire = { ...fireAt(1.5), source, breath: 0 }, spark: Fire = { ...fireAt(1, 1), id: 2, source };
  s.fires = [f, spark]; s.jet.to = [0, -4, 15.5]; s.jet.hit = [0, 0, 1];
  return { seconds: 3.6 + LEAP_SIGN, state: s, quiet: !water, step(t) {
    s.jet.on = water; s.jet.pressure = water ? 1 : 0;
    const k = clamp01((t - 1) / LEAP_SIGN), fly = clamp01((t - 1 - LEAP_SIGN) / LEAP_TIME);
    f.breath = k < 1 ? k * k * (3 - 2 * k) : 0; f.pos = [0, 5 - 4 * fly, 16];
    if (fly < 1 || s.fires.length === 1) return [];
    s.fires = [f];
    return [{ e: "fireFed", id: 1, pos: f.pos }];
  } };
}

/** One event at 1 s, in the fight or at the fires, with the music and the engine around it. */
function once(e: Ev, change: (s: LevelState) => void = () => {}, seconds = 4): Scene {
  const s = still(); s.opening = null; change(s);
  return { seconds, state: s, step: (t) => (t >= 1 && t < 1 + STEP ? [e] : []) };
}
const fight = (s: LevelState) => { s.phase = "boss"; s.boss = { id: "egg", pos: [0, 0, -9], nose: [0, 0, 1], act: "open", t: 0, len: 5, stage: 0, v: {} }; };

/** A real level by the real rules, with a scripted player. */
export function level(name: PlayerName = "average", seed = 3, seconds = 200, place: PlaceId = "pink", losses = 0, help = 0): Scene {
  const l = createLevel({ place, rocket: 5, powers: [], seed, losses, help }), play = createPlayer(name, seed);
  return { seconds, state: l.state, step() {
    if (l.state.phase === "gift" && l.state.t > 3) l.choose(l.state.offer![0]);
    return l.step(play(l.state));
  } };
}

export const SCENES: Record<string, () => Scene> = {
  "water on the root": () => spray("root", 7.5), "water on the tips": () => spray("tips", 5), "water on ground": () => spray("ground", 4.5), "water on a lake": () => spray("lake", 4.5),
  "a big fire": () => spray("none", 5), "tank runs dry, then fills": tank, "busiest moment": busy,
  "a fire leaps": () => announce(), "a fire leaps, with water and music": () => announce(true), 
  "the rocket is hurt": () => once({ e: "hurt", by: "horns", pos: [0, 0, 0] }, fight), "the boss is hurt": () => once({ e: "bossHit", tool: "wheel", stage: 1, pos: [0, 0, 0] }, fight), "the fight alone": () => once({ e: "refill", full: false }, fight),
  "the last heart": () => once({ e: "refill", full: false }, (s) => { fight(s); s.hearts = 1; }, 8),
  "catch a wheel": () => once({ e: "pickup", kind: "wheel", pos: [0, 0, 0] }), "catch a star": () => once({ e: "pickup", kind: "star", pos: [0, 0, 0] }), "catch an ornament": () => once({ e: "pickup", kind: "ornament", pos: [0, 0, 0] }), "catch land": () => once({ e: "pickup", kind: "land", pos: [0, 0, 0] }),
  "tap a fire": () => once({ e: "goal", kind: "fire", pos: [0, 0, 0] }), "catch a heart": () => once({ e: "heal", pos: [0, 0, 0] }), "fire on fire": () => once({ e: "fireFed", id: 1, pos: [0, 0, 0] }, (s) => { s.fires = [fireAt(3)]; s.jet.on = true; s.jet.kind = "fire"; s.jet.pressure = 1; }),
  "the cave calls": () => once({ e: "refill", full: false }, (s) => { s.opening = { pos: [0, 12, 11], normal: [0, 0.7, 0.7], smoke: 1, open: 1 }; }, 9),
  "no cave": () => once({ e: "refill", full: false }, () => {}, 9),
  "a level that is lost": () => level("masher", 2, 150),
  "whole level, by a scripted player": () => level(),
  "ice: whole level": () => level("strong", 1, 200, "ice"), "red: whole level": () => level("strong", 1, 200, "red"), "green: whole level": () => level("strong", 1, 220, "green"), "orange: whole level": () => level("strong", 1, 240, "orange"), "honey: whole level": () => level("strong", 1, 240, "honey"), "sea: whole level": () => level("strong", 1, 240, "sea"), "autumn: whole level": () => level("strong", 1, 240, "autumn"), "farm: whole level": () => level("strong", 1, 240, "farm"), "tree: whole level": () => level("strong", 1, 240, "tree"), "race: whole level": () => level("strong", 1, 240, "race"),
};
