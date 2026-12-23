import type { Ev, Fire, LevelState } from "../../contract.ts";
import { STEP } from "../../contract.ts";
import { pink } from "../../places/pink.ts";
import { createLevel } from "../../sim/level.ts";
import { createPlayer, type PlayerName } from "../../sim/players/players.ts";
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

/** A fire that announces itself: a leap to its spark, or a flame that its neighbour lights again. Times as in src/sim/tuning.ts. */
function announce(way: "leap" | "group", water = false): Scene {
  const s = still(), source = pink.fires.findIndex((f) => f.way?.kind === way), f: Fire = { ...fireAt(way === "leap" ? 1.5 : 1.6), source, breath: 0 }, other: Fire = { ...fireAt(way === "leap" ? 1 : 0, 1), id: 2, source };
  s.fires = [f, other]; s.jet.to = [0, -4, 15.5]; s.jet.hit = [0, 0, 1];
  let done = false;
  return { seconds: 5.5, state: s, quiet: !water, step(t) {
    s.jet.on = water; s.jet.pressure = water ? 1 : 0;
    const k = clamp01((t - 1) / 1.9); f.breath = k < 1 ? k * k * (3 - 2 * k) : 0;
    if (way === "leap" && k === 1) f.pos = [0, 5 - 4 * clamp01((t - 2.9) / 0.75), 16];
    if (done || t < (way === "leap" ? 3.65 : 2.9)) return [];
    done = true;
    if (way === "leap") s.fires = [f]; else other.size = 0.6;
    return [{ e: "fireFed", id: way === "leap" ? 1 : 2, pos: f.pos }];
  } };
}

/** A real level by the real rules, with a scripted player. */
export function level(name: PlayerName = "average", seed = 3, seconds = 200): Scene {
  const l = createLevel({ place: "pink", rocket: 5, powers: [], seed, losses: 0, help: 0 }), play = createPlayer(name, seed);
  return { seconds, state: l.state, step() {
    if (l.state.phase === "gift" && l.state.t > 3) l.choose(l.state.offer![0]);
    return l.step(play(l.state));
  } };
}

export const SCENES: Record<string, () => Scene> = {
  "water on the root": () => spray("root", 7.5), "water on the tips": () => spray("tips", 5), "water on ground": () => spray("ground", 4.5), "water on a lake": () => spray("lake", 4.5),
  "a big fire": () => spray("none", 5), "tank runs dry, then fills": tank, "busiest moment": busy,
  "a fire leaps": () => announce("leap"), "a fire leaps, with water and music": () => announce("leap", true), "a flame is lit again": () => announce("group"),
  "a level that is lost": () => level("masher", 2, 150),
  "whole level, by a scripted player": () => level(),
};
