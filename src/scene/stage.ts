/**
 * Hand-made moments for exact pictures, without the rules. Only stage.html loads this file.
 *   stage.html?stage=hero|launch|climb|globe|inside|boss|party&tier=low|mid|high&t=3&place=pink|ice|red
 * window.__stage.frame(dt) steps the clock and draws. window.__stage.state is the moment, free to change.
 */
import { HalfFloatType, Vector3, type BufferGeometry, type Material, type Mesh, type Object3D, type Texture } from "three";
import type { Fire, Input, Level, LevelState, Phase, PlaceDef, Thing, ThingKind, Tier, V3 } from "../contract.ts";
import { GLOBE_R, HOVER } from "../contract.ts";
import { autumn } from "../places/autumn.ts";
import { farm } from "../places/farm.ts";
import { green } from "../places/green.ts";
import { honey } from "../places/honey.ts";
import { ice } from "../places/ice.ts";
import { orange } from "../places/orange.ts";
import { pink } from "../places/pink.ts";
import { race } from "../places/race.ts";
import { tree } from "../places/tree.ts";
import { red } from "../places/red.ts";
import { sea } from "../places/sea.ts";
import { CAVE_FLOOR, caveZ, CAVE_HOVER, shaftOf } from "../sim/cave.ts";
import { digAt } from "../sim/dig.ts";
import { chimneyOf, groundNormal, LOOK_AWAY, surfacePoint, surfaceRadius, windowOf } from "../sim/ground.ts";
import { add, cross, norm, rotate, scale, tangent } from "../sim/math.ts";
import { roadAt } from "../sim/track.ts";
import { GLOBE_VIEW } from "./camera.ts";
import { step } from "./globe/layout.ts";
import { styleOf } from "./styles.ts";
import { createLevel } from "../sim/level.ts";
import { createPlayer, type Player, type PlayerName } from "../sim/players/players.ts";
import { createScene } from "./index.ts";

const query = new URLSearchParams(location.search), stage = query.get("stage") ?? "hero", tier = (query.get("tier") ?? "high") as Tier;
const place: PlaceDef = ({ ice, red, green, orange, honey, sea, autumn, farm, race, tree } as Record<string, PlaceDef>)[query.get("place") ?? ""] ?? pink;
/** The fire beside the houses. */
const VILLAGE = 1;
// ?house=2,-30,-46 tries another place for one house.
{ const h = (query.get("house") ?? "").split(",").map(Number); if (h.length === 3) { const [lon, lat] = [(h[1] * Math.PI) / 180, (h[2] * Math.PI) / 180]; place.houses[h[0]].dir = [Math.sin(lon) * Math.cos(lat), Math.sin(lat), Math.cos(lon) * Math.cos(lat)]; } }
/** Where the smoke of the hero picture stands, in radians to the right of the view. */
const SMOKE = Number(query.get("smoke") ?? 0.75);

function blank(phase: Phase): LevelState {
  return {
    setup: { place: place.id, rocket: 5, powers: [], seed: 1, losses: Number(query.get("losses") ?? 0), help: 0 }, phase, t: 3, time: 30,
    rocket: { pos: [0, 0, 0], nose: [0, 1, 0], up: [0, 0, 1], speed: 8, bank: 0, safe: 0, gunk: 0 }, hearts: 4, maxHearts: 4, tank: 0.6, slots: [null, null], launchRing: 0, launchBest: 0.92, climb: 0,
    fires: [], opening: null, heat: 0.2, things: [], shots: [], jet: { on: false, pressure: 1, from: [0, 0, 0], to: [0, 0, 0], hit: null, kind: "water" },
    boss: null, presents: { held: 0, given: 0, total: 10 }, party: 0, partyFrom: [0, 0, 1], offer: null, goals: { saved: false, noHouseLost: true, allPresents: false }, housesLost: [], lostTo: null, hint: null,
  };
}
/** Kind, place on the screen, metres from the camera, size, look. */
const HUNG: [ThingKind, number, number, number, number, number][] = [
  ["land", 0.86, 0.2, 44, 2.3, 2], ["land", 0.63, 0.1, 66, 2.6, 0], ["land", 0.05, 0.17, 52, 3, 2], ["ornament", 0.93, 0.42, 19, 0.75, 2], ["present", 0.36, 0.2, 21, 0.7, 1], ["racecar", 0.2, 0.17, 26, 1.25, 0],
];
let id = 1;
const float = (kind: ThingKind, pos: V3, r: number, skin = 0): Thing => ({ id: id++, kind, skin, pos, r, alert: 0 });
const fireAt = (i: number, size: number, wet = 0): Fire => ({ id: i, pos: surfacePoint(place, place.fires[i].dir), normal: place.fires[i].dir, size, wet, miss: 0 });

/** The rocket over the globe: `back` metres before a target, looking at it from the side `turn`. */
function over(s: LevelState, target: V3, back: number, turn: number, high = HOVER) {
  const dir = step(target, back, turn), nose = tangent(add(target, dir, -1), dir);
  s.rocket.pos = scale(dir, surfaceRadius(place, dir) + high); s.rocket.nose = nose; s.rocket.view = nose; s.rocket.up = dir;
}
const beside = (s: LevelState, right: number, up: number, ahead: number): V3 => {
  const r = s.rocket, side = cross(r.view!, r.up); return add(add(add(r.pos, side, right), r.up, up), r.view!, ahead);
};

/** Fires in chimneys, a smoking line, and the hidden fire behind a curtain. */
function townMoment(s: LevelState) {
  s.fires = place.fires.map((f, i) => { const house = (f.way as { houses: number[] }).houses[0]; return { id: i, source: i, roof: house, pos: chimneyOf(place, house), normal: place.houses[house].dir, size: [3, 2.4, 3][i], wet: 0, miss: 0 }; });
  s.lines = place.fires.flatMap((f, i) => { const { houses } = f.way as { houses: number[] }; return houses.slice(1).map((to, k) => ({ fire: i, from: houses[k], to, smoke: i === 0 && k === 0 ? 0.7 : 0, wet: false, burnt: false })); });
  s.search = { house: Number(query.get("house") ?? 5), at: null, look: 0, windows: place.houses.map((_, i) => ({ who: i % 3, open: 0 })) }; const w = windowOf(place, s.search.house); s.opening = { pos: w.pos, normal: w.out, smoke: 0.6, open: 0 };
}

/** The hill of cells with one hot lid. */
function combMoment(s: LevelState) {
  s.fires = place.fires.map((_, i) => fireAt(i, [3, 2.4, 3][i] ?? 2)); const all = Array.from({ length: 8 }, () => ({ open: 0, soft: 0, steam: 0, wet: 0, who: -1 }));
  s.lids = { hot: Number(query.get("hot") ?? 1), at: null, tell: Number(query.get("tell") ?? 0.4), all }; s.opening = { pos: surfacePoint(place, place.opening.dir), normal: place.opening.dir, smoke: 0, open: 0 };
}

/** Three fires and nine piles in the wind. `to` and `next`: the winds, `cap`: how far the cap has swung. `wet`, `smoke` and `burnt` name one pile each. */
function windMoment(s: LevelState) {
  const n = (k: string, d: number) => Number(query.get(k) ?? d); s.fires = place.fires.map((f, i) => ({ ...fireAt(i, i ? f.size : n("size", 4.4)), source: i })); s.opening = { pos: scale(place.opening.dir, GLOBE_R + place.wind!.mill.high), normal: place.opening.dir, smoke: 0, open: 0 };
  s.piles = place.piles!.map((_, i) => ({ smoke: i === n("smoke", -1) ? 0.8 : 0, wet: i === n("wet", -1) ? 1 : 0, burnt: i === n("burnt", -1), next: 0 })); windTo(s, n("to", 0), n("next", 1), n("cap", 0));
}
/** Turns the wind, as the rules will do it. */
const windTo = (s: LevelState, to: number, next = (to + 1) % 3, cap = 0) => { s.wind = { axis: place.wind!.axes[to], to, next, cap, left: 9, ask: 0 }; };

/** Three fires and nine holes. `run` 0 to 1: the first fire runs to the hole `to`. `wet`: water in that hole. `quiet`: all is out, and the doors are open. */
function digMoment(s: LevelState) {
  const n = (k: string, d: number) => Number(query.get(k) ?? d), quiet = query.get("quiet") !== null; s.fires = place.fires.map((f, i) => ({ ...fireAt(i, quiet ? 0 : f.size), source: i })); s.holes = place.holes!.map(() => ({ wiggle: 0, wet: 0, open: 0 })); s.digs = []; s.opening = { pos: surfacePoint(place, place.opening.dir), normal: place.opening.dir, smoke: quiet ? 0.6 : 0, open: quiet ? 1 : 0 };
  if (query.get("run") !== null) digTo(s, n("to", 1), n("run", 0.5), n("wet", 0));
}
/** Sends the fire of a hole on its way, as the rules will do it. */
const digTo = (s: LevelState, to: number, p: number, wet = 0) => { const fire = place.holes![to].fire, from = place.fires[fire].dir, hole = place.holes![to].dir, by = norm(add(from, hole, 1)), d = { id: fire, from, by, to, p }, f = s.fires[fire], at = digAt(place, d, p); s.digs = [d]; f.pos = surfacePoint(place, at); f.normal = groundNormal(place, at); f.under = 1; f.size = 2.4; s.holes = s.holes!.map((h, i) => ({ ...h, wiggle: i === to && p > 0.08 ? Math.max(0.05, (p - 0.08) / 0.92) : 0, wet: i === to ? wet : 0 })); };

/** Three burning cars. `cars=60,20,90`: where they are, in metres on the road. `red` and `ask`: a light. `quiet`: all is safe, and the garage smokes. */
function raceMoment(s: LevelState) {
  const k = place.track!, quiet = query.get("quiet") !== null, at = (query.get("cars") ?? "").split(",").filter(Boolean).map(Number), red = Number(query.get("red") ?? -1), ask = Number(query.get("ask") ?? -1);
  s.cars = place.fires.map((f, i) => { const w = f.way as { from: number; speed: number }; return { id: i, m: at[i] ?? w.from + (i ? 0 : 14), speed: w.speed, brake: 0 }; }); s.fires = place.fires.map((f, i) => { const r = roadAt(place, s.cars![i].m); return { id: i, source: i, pos: add(r.pos, r.dir, 0.9), normal: r.dir, size: quiet ? 0 : f.size, wet: 0, miss: 0 }; });
  s.signals = k.lights.map((_, i) => ({ red: i === red ? 0.8 : 0, ask: i === ask })); s.tanker = null; s.opening = { pos: surfacePoint(place, place.opening.dir), normal: place.opening.dir, smoke: quiet ? 1 : 0.35, open: 0 };
}

/** Three fires with their mirrors. `quiet`: nothing burns outside, and the real ball `hot` shows `signs`. `run`: metres that the garland has burnt. `star`: it is lit again. */
function treeMoment(s: LevelState) {
  const n = (k: string, d: number) => Number(query.get(k) ?? d), quiet = query.get("quiet") !== null; s.fires = place.fires.map((f, i) => ({ ...fireAt(i, quiet ? 0 : f.size), source: i })); s.opening = { pos: scale(place.opening.dir, GLOBE_R + 5.4), normal: place.opening.dir, smoke: query.get("star") !== null ? 0 : 0.25, open: 0 };
  s.mirrors = place.mirrors!.map((m) => ({ pos: scale(m.dir, GLOBE_R + 1.2), wash: 0, rest: 0, on: quiet ? 0 : 1 })); s.lids = { hot: n("hot", 1), at: null, tell: quiet ? 0.55 : 0.4, signs: quiet ? n("signs", 1) : 0, all: place.comb!.lids.map(() => ({ open: 0, soft: 0, steam: 0, wet: 0, who: 0 })) }; s.star = query.get("star") !== null; s.ribbons = place.fires.flatMap((f, i) => (f.way?.kind === "fuse" ? [{ fire: i, burnt: n("run", 1.4), front: !quiet, cut: null }] : []));
}

/** Fires in the fog. `beam=0`: the light lies on this fire already. Without it the lamp only turns. */
function seaMoment(s: LevelState) {
  s.fires = place.fires.map((f, i) => ({ ...fireAt(i, f.size), source: i, fog: 1 })); s.opening = { pos: surfacePoint(place, place.opening.dir), normal: place.opening.dir, smoke: 0, open: 0 }; const b = query.get("beam"); if (b !== null) seaBeam(s, Number(b));
}
/** Turns the light of the lighthouse, as the rules will do it. Null: off. */
const seaBeam = (s: LevelState, to: number | null) => { s.beam = to === null ? { on: false, to: null, dir: [0, 0, 1] } : { on: true, to, dir: norm(s.fires[to].pos) }; s.fires.forEach((f, i) => { f.fog = i === to ? 0 : 1; }); };

function build(stage: string): LevelState {
  if (stage === "hero" || stage === "globe" || stage === "party") {
    const s = blank(stage === "party" ? "presents" : "planet");
    over(s, place.fires[VILLAGE].dir, 6.2, Number(query.get("turn") ?? 4.7), HOVER);
    if (stage === "hero") s.rocket.view = rotate(s.rocket.view!, s.rocket.up, Number(query.get("look") ?? 0.75));
    s.opening = { pos: surfacePoint(place, place.opening.dir), normal: groundNormal(place, place.opening.dir), smoke: place === ice ? 0 : 1, open: 0, ...(place === ice ? { glow: surfacePoint(place, place.thin![3]), bubbles: 0.8 } : {}) };
    if (place === ice) { s.opening.pos = surfacePoint(place, place.thin![3]); s.opening.normal = place.thin![3]; s.geysers = [1, 0.1]; s.puddles = []; }
    if (stage === "party") { s.party = Number(query.get("party") ?? 0.6); s.partyFrom = place.houses[1].dir; }
    else { s.fires = [fireAt(0, 3), fireAt(1, 3.6, 0.8), fireAt(2, 3)]; }
    if (stage === "hero") {
      s.jet = { on: true, pressure: 1, from: add(s.rocket.pos, s.rocket.nose, 1), to: s.fires[VILLAGE].pos, hit: s.fires[VILLAGE].normal, kind: "water", aim: s.fires[VILLAGE].pos, aimOn: true };
    }
    if (stage === "hero" && place === ice) {
      // Arrival: the village in front, the lake behind it, the ridges at the edge.
      over(s, place.houses[0].dir, Number(query.get("back") ?? 7), Number(query.get("turn") ?? 4.5), HOVER); s.rocket.view = rotate(s.rocket.view!, s.rocket.up, Number(query.get("look") ?? 0)); s.jet.on = false;
      s.fires = [fireAt(0, 2.2), fireAt(1, 3.2), fireAt(2, 3)];
    } else if (stage === "hero" && place.sleeper) {
      // The first view: before the gap in the south, the village inside the curled animal, its head on the right.
      const lon = (Number(query.get("lon") ?? -6) * Math.PI) / 180, lat = (Number(query.get("lat") ?? -27) * Math.PI) / 180, dir: V3 = [Math.sin(lon) * Math.cos(lat), Math.sin(lat), Math.cos(lon) * Math.cos(lat)], north = tangent([0, 1, 0], dir);
      s.rocket.pos = scale(dir, surfaceRadius(place, dir) + HOVER); s.rocket.up = dir; s.rocket.nose = s.rocket.view = rotate(north, dir, Number(query.get("look") ?? -0.6)); s.jet.on = false; s.breath = Number(query.get("breath") ?? 0.6); s.fires = [fireAt(0, 3), fireAt(1, 2.4)]; s.opening = { pos: [0, 0, 0], normal: [0, 0, 1], smoke: 0, open: 0 };
    } else if (stage === "hero" && place.opening.kind === "present") {
      // The first view: the village, and the giant present behind it.
      const dir = place.arrive.dir; s.rocket.pos = scale(dir, surfaceRadius(place, dir) + HOVER); s.rocket.up = dir; s.rocket.nose = s.rocket.view = rotate(tangent(place.arrive.heading, dir), dir, Number(query.get("look") ?? 0)); s.jet.on = false; s.fires = [fireAt(0, 2.6)];
    } else if (stage === "hero" && (place === orange || place === honey || place === sea || place === autumn || place === farm || place === race || place === tree)) {
      // The first view: the market, and the town on its hill.
      const dir = place.arrive.dir; s.rocket.pos = scale(dir, surfaceRadius(place, dir) + HOVER); s.rocket.up = dir; s.rocket.nose = s.rocket.view = rotate(tangent(place.arrive.heading, dir), dir, Number(query.get("look") ?? 0)); s.jet.on = false; if (place === orange) townMoment(s); else if (place === honey) combMoment(s); else if (place === autumn) windMoment(s); else if (place === farm) digMoment(s); else if (place === race) raceMoment(s); else if (place === tree) treeMoment(s); else seaMoment(s);
    } else if (stage === "hero") {
      // Smoke behind the horizon, to the right of the fire. In the real place the hill stands farther around the planet.
      const r = s.rocket, side = cross(r.view!, r.up), way = norm(add(scale(r.view!, Math.cos(SMOKE)), side, Math.sin(SMOKE))), dir = norm(add(scale(r.up, Math.cos(1.42)), way, Math.sin(1.42)));
      s.opening = { pos: surfacePoint(place, dir), normal: dir, smoke: 1, open: 0 };
    }
    s.things = Array.from({ length: 14 }, (_, i) => float("sprinkle", beside(s, Math.sin(i * 2.4) * 11, 3 + (i % 5) * 1.4, 4 + (i * 1.7) % 14), 0.3, i % 6));
    return s;
  }
  if (stage === "launch") { const s = blank("launch"); s.launchRing = 0.7; s.rocket.speed = 2; return s; }
  if (stage === "climb") {
    const s = blank("climb"); s.climb = Number(query.get("climb") ?? 0.5); s.rocket.pos = [-0.8, s.climb * 560, 0.4]; const y = s.rocket.pos[1];
    s.rocket.nose = norm([0.12, 1, 0]); s.rocket.bank = 0.3; s.rocket.speed = 14;
    s.things = [float("wheel", [2.2, y + 9, 0], 0.9), float("land", [-6.5, y + 26, -2], 2.1, 1), float("racecar", [4.6, y + 17, 0], 1.3), float("ornament", [-4.6, y + 11, 1], 0.9), float("shell", [6, y + 34, 1], 1.2), float("star", [-2, y + 36, 0], 0.8),
      ...Array.from({ length: 12 }, (_, i) => float("sprinkle", [Math.sin(i * 0.4) * 3, y + 4 + i * 2.6, 0.6], 0.3, i % 6))];
    if (place.opening.kind === "lid") s.things.push({ ...float("waxlump", [-2.6, y + 6, 1.5], 1.3), alert: Number(query.get("soft") ?? 0) }, float("waxlump", [3.0, y + 5.4, 1], 1.3, 1));
    if (place === sea) { const lit = Number(query.get("lit") ?? 1); s.things.push(Object.assign(float("buoy", [-3.2, y + 9, 0.5], 1.2), { lit: 0 }), float("wheel", [-3.4, y + 9.6, -0.4], 0.9), Object.assign(float("buoy", [4.4, y + 13, 0], 1.2), { lit }), { ...float("parasol", [1.2, y + 14, 0.5], 1), alert: 1 }, { ...float("parasol", [-6.4, y + 17, 0], 1), alert: 0 }, { ...float("parasol", [7.6, y + 9, 0], 1), alert: 0.5 }); }
    if (place === autumn) { s.streams = [{ id: 900, from: [-2.4, y - 14, 0], to: [4.6, y + 44, 0], wide: 2.4, in: Number(query.get("in") ?? 0) }, { id: 901, from: [7, y + 24, 0], to: [-4, y + 82, 0], wide: 2.4, in: 0 }]; s.things.push({ ...float("puffball", [-4.6, y + 7, 0.6], 1.2), alert: Number(query.get("alert") ?? 0.2) }, { ...float("puffball", [6.4, y + 8, 0], 1.2), alert: 0.9 }); }
    if (place === tree) for (const i of [0, 1, 2]) s.things.push({ ...float("mirrorball", [(i - 1) * 4.6, y + 9, 0], 1.2), alert: i === Number(query.get("real") ?? 2) ? 1 : 0, lit: 0 });
    if (place === orange) s.things.push(float("apple", [-3.2, y + 3.5, 1.5], 0.8), float("landbite", [3.4, y + 5, 1], 1.3), { ...float("snapper", [0.2, y + 8, 0], 1.3), alert: Number(query.get("open") ?? 0.9) });
    return s;
  }
  if (stage === "inside" && place === sea) {
    // The deck of the ferry. at=exit: the whale is awake, and `up` says how high the fountain has lifted the rocket.
    const s = blank("inside"), Z = caveZ(place), out = query.get("at") === "exit", up = Number(query.get("up") ?? 6), deck = { wave: 1, waves: 3, breath: Number(query.get("breath") ?? 0), wake: out ? Number(query.get("wake") ?? 1) : 0 };
    s.rocket.pos = out ? [0, CAVE_FLOOR + CAVE_HOVER + up, Z - 4.4] : [Number(query.get("x") ?? 0.6), CAVE_FLOOR + CAVE_HOVER, Z + Number(query.get("z") ?? 5.5)]; s.rocket.nose = s.rocket.view = [0, 0, -1]; s.rocket.up = [0, 1, 0]; Object.assign(s, { deck }); if (out) { s.phase = "exit"; s.rocket.nose = [0, 1, 0]; s.rocket.up = [0, 0, 1]; return s; }
    s.fires = ([[-2.2, 1.5, 3.6], [2.0, -0.4, 4.4], [-0.6, 4.0, 2.4]] as const).map(([x, z, size], i) => ({ id: 10 + i, pos: [x, CAVE_FLOOR, Z + z], normal: [0, 1, 0], size, wet: i === 1 ? 0.5 : 0, miss: 0 })); if (query.get("quiet") !== null) s.fires = [];
    else if (query.get("jet") !== null) s.jet = { on: true, pressure: 1, from: add(s.rocket.pos, s.rocket.nose, 1), to: s.fires[1].pos, hit: [0, 1, 0], kind: "water" };
    return s;
  }
  if (stage === "inside" && place === autumn) {
    // The gallery on the mill. `side`: where the rocket stands, radians around the mill. `turn`: the sails. `free`: the great gust, and `up` how high it has lifted the rocket.
    const n = (k: string, d: number) => Number(query.get(k) ?? d), s = blank("inside"), Z = caveZ(place), a = n("side", 0), far = n("far", 7.5), free = n("free", 0); s.rocket.pos = [Math.sin(a) * far, CAVE_FLOOR + CAVE_HOVER + n("up", 0), Z + Math.cos(a) * far]; s.rocket.nose = s.rocket.view = [-Math.sin(a), 0, -Math.cos(a)]; s.rocket.up = [0, 1, 0];
    s.mill = { turn: n("turn", 0.4), speed: n("speed", 0), face: n("face", a), gap: 1, free }; if (free) { s.phase = "exit"; return s; }
    s.fires = place.inside.fires.map((f, i) => ({ id: 10 + i, pos: f.pos, normal: [0, 1, 0], size: f.size, wet: 0.4, miss: 0 })); if (query.get("jet") !== null) s.jet = { on: true, pressure: 1, from: add(s.rocket.pos, s.rocket.nose, 1), to: s.fires[0].pos, hit: [0, 1, 0], kind: "water" };
    return s;
  }
  if (stage === "inside" && place === tree) {
    // Inside the mirror ball. turn=0..1: the wall turns. wash, rest: water on the left mirror. at=exit&open=0..1: the flower.
    const n = (k: string, d: number) => Number(query.get(k) ?? d), s = blank("inside"), Z = caveZ(place), real = n("real", 1), spots = place.inside.hall!.places, at = (i: number, y: number): V3 => { const a = Math.atan2(spots[i][0], Z - spots[i][2]) + n("turn", 0) * 0.663, far = Math.hypot(spots[i][0], spots[i][2] - Z); return [Math.sin(a) * far, y, Z - Math.cos(a) * far]; };
    s.rocket.pos = [n("x", 0), CAVE_FLOOR + CAVE_HOVER + n("up", 0), Z + n("z", 5)]; s.rocket.nose = s.rocket.view = norm([n("side", 0), 0, -1]); s.rocket.up = [0, 1, 0]; s.hall = { turn: n("turn", 0), open: n("open", 0) };
    s.mirrors = [0, 1, 2].filter((i) => i !== real).map((i, k) => ({ pos: at(i, CAVE_FLOOR + 1.2), wash: k ? 0 : n("wash", 0), rest: k ? 0 : n("rest", 0), on: 1 }));
    if (query.get("at") === "exit") { s.phase = "exit"; s.t = n("open", 0) * 1.2 + 0.5; s.rocket.nose = [0, 1, 0]; s.rocket.up = [0, 0, 1]; for (const m of s.mirrors) m.on = 0; return s; }
    s.fires = [{ id: 10, pos: at(real, CAVE_FLOOR), normal: [0, 1, 0], size: n("size", place.inside.fires[0].size), wet: 0, miss: 0 }]; if (query.get("jet") !== null) s.jet = { on: true, pressure: 1, from: add(s.rocket.pos, s.rocket.nose, 1), to: s.fires[0].pos, hit: [0, 1, 0], kind: "water" };
    return s;
  }
  if (stage === "inside") {
    const s = blank("inside"), cave = query.get("at") !== "tunnel"; s.rocket.pos = place.inside.shaft ? (cave ? [1.4, CAVE_FLOOR + CAVE_HOVER, -7] : [0.6, shaftOf(place).low + 27.5 * Number(query.get("up") ?? 0.35), shaftOf(place).z]) : cave ? [1.6, -1.7, -49] : [0, 0, -18]; s.rocket.nose = norm(cave ? [-0.15, 0, -1] : [0, 0, -1]); s.rocket.view = s.rocket.nose; s.rocket.up = [0, 1, 0]; if (place.inside.shaft && !cave) { s.rocket.nose = [0, 1, 0]; s.rocket.up = [0, 0, 1]; }
    s.fires = place.inside.fires.map((f, i) => ({ id: 10 + i, pos: f.pos, normal: [0, 1, 0], size: f.size, wet: 0.6, miss: 0 }));
    // Honey rain: one that swells on the ceiling, one that falls, one that has nearly landed.
    if (place.opening.kind === "lid" && cave) s.things = ([[-3.6, 5.2, -43.4, 0.7], [3.4, 0.4, -44.6, 1], [-4.6, -3.2, -48.4, 1], [5.6, 3.0, -51, 1]] as const).map(([x, y, z, alert], i) => ({ id: 60 + i, kind: "honeydrop", skin: 0, pos: [x, y, z], r: 0.8, alert, aim: [x, CAVE_FLOOR, z] }));
    if (cave) s.jet = { on: true, pressure: 1, from: add(s.rocket.pos, s.rocket.nose, 1), to: s.fires[0].pos, hit: [0, 1, 0], kind: "water" };
    return s;
  }
  const s = blank("boss"); s.rocket.pos = [-3, -1, 0]; s.rocket.nose = norm([0.1, 0.1, -1]); s.rocket.up = [0, 1, 0];
  s.boss = { id: "egg", pos: [1, 0.5, -13], nose: [0, 0, 1], act: "sign", t: 0.8, len: 1.9, stage: 0, v: {} };
  if (place === ice) s.boss = { id: "letters", pos: [0, 0.4, -9], nose: [0, 0, 1], act: "sign", t: 1, len: 1.9, stage: 0, v: { side: 1, locked: 1, lx: -2.9, ly: 3.4, rx: 1.1, ry: 3.4 } };
  if (place.sleeper) s.boss = { id: "unicorn", pos: [0, 1.1, -9], nose: [0, 0, 1], act: "sign", t: 1, len: 2.6, stage: 0, v: { side: 0, locked: 0, tx: -3, ty: -1, wet: 0, hx: 0, hy: 2.35, bands: 3, dim: 0, fake: 0, hide: 0, react: 0, wrong: 0 } };
  if (place === green) s.boss = { id: "hose", pos: [0, -1.7, -9], nose: [0, 0, 1], act: "aim", t: 1.1, len: 1.9, stage: 0, v: { ax: -3, ay: 0.7, tx: 0, ty: 0, mx: 0, my: 3, locked: 1, back: 0, gunk: 0, swell: 0, react: 0, wrong: 0 } };
  if (place === orange) s.boss = { id: "teeth", pos: [0, 0.6, -7], nose: [0, 0, 1], act: "sign", t: 1, len: 2.4, stage: 0, v: { tx: -3, ty: -1.2, locked: 1, gone: 0 } };
  if (place.boss === "clock") s.boss = { id: "clock", pos: [0, 1.1, -7], nose: [0, 0, 1], act: query.get("act") ?? "sign", t: Number(query.get("bt") ?? 1.6), len: 2.6, stage: 0, v: { tx: -3, locked: 0, react: 0, wrong: 0 } };
  if (place.boss === "boot") s.boss = { id: "boot", pos: [0, -4.9, -12], nose: [0, 0, 1], act: query.get("act") ?? "idle", t: Number(query.get("bt") ?? 1), len: Number(query.get("len") ?? 2.4), stage: 0, v: { locked: 0, tx: -3, ty: 3.9, tz: 12, what: 1, react: 0, wrong: 0 } };
  if (place.boss === "umbrella") s.boss = { id: "umbrella", pos: [0, -4.7, -7], nose: [0, 0, 1], act: query.get("act") ?? "idle", t: Number(query.get("bt") ?? 1), len: Number(query.get("len") ?? 2.4), stage: 0, v: { locked: 0, tx: -3, ty: 3.7, tz: 7, what: 1, react: 0, wrong: 0 } };
  if (place.boss === "glove") { const n = (k: string, d: number) => Number(query.get(k) ?? d); s.boss = { id: "glove", pos: [0, -4.9, -7], nose: [0, 0, 1], act: query.get("act") ?? "sign", t: n("bt", 1), len: n("len", 1.9), stage: n("part", 0), v: { sign: n("sign", 1), a: 1, b: 2, real: 1, side: n("side", 0), ax: n("ax", -3), wrong: 0, react: 0, locked: 0, fill: n("fill", 0), part: 0, wet: 0, stuck: n("stuck", 0) } }; }
  if (place.boss === "light") { const n = (k: string, d: number) => Number(query.get(k) ?? d); s.phase = "boss"; s.boss = { id: "light", pos: [0, -4.9, -7], nose: [0, 0, 1], act: query.get("act") ?? "yellow", t: n("bt", 1), len: n("len", 2.6), stage: n("part", 0), v: { caught: n("caught", 0), lie: n("lie", 0), wrong: 0, react: 0, fill: n("fill", 0), part: 0 } }; }
  s.things = [float("land", [-8, 1, -8], 2.1, 1), float("land", [9, 3, -16], 2.6, 1), float("wheel", [5, -2, -4], 0.9)];
  if (place === green) s.things.push(float("ornament", [-2.1, 0.4, -3], 0.75, 1));
  return s;
}

const canvas = document.querySelector("canvas")!, scene = createScene(canvas, { tier });
const fit = () => scene.resize(innerWidth, innerHeight, Number(query.get("ratio") ?? devicePixelRatio)); addEventListener("resize", fit); fit();
let state = build(stage), game: { level: Level; player: Player; log: string[]; at: number } | null = null;
const peak = { calls: 0, triangles: 0 };
const hold = Number(query.get("t") ?? 6);
scene.patient = false; await scene.prepare(state.setup);
const tool = {
  ready: false, get state() { return state; }, scene,
  /** Goes to another moment without loading again. */
  moment(name: string) { state = build(name); this.run(1.3); this.hang(name); this.run(hold); },
  /** Hangs the floating things of the hero picture at places of the frame. */
  hang(name: string) {
    if (name !== "hero" && name !== "party" && name !== "globe") return;
    for (const [kind, x, y, far, r, skin] of HUNG) if (place !== green && place !== autumn && place !== tree || kind === "ornament" || (place === autumn && kind === "land" && x > 0.8)) state.things.push(float(kind, this.point(x, y, far), r, skin));
  },
  view: GLOBE_VIEW, win: styleOf(place).win, globe: GLOBE_R,
  frame(dt = 1 / 60) { state.time += dt; state.t += dt; scene.render(state, state, 1, dt); return scene.stats(); },
  run(seconds: number) { for (let i = 0; i < seconds * 30; i++) this.frame(1 / 30); return scene.stats(); },
  /** Flies the rocket to another place: metres before the fire `i`, from the side `turn`. */
  fly(i: number, back: number, turn: number, look = 0, high = HOVER) {
    over(state, place.fires[i].dir, back, turn, high); state.rocket.view = rotate(state.rocket.view!, state.rocket.up, look); state.jet.from = add(state.rocket.pos, state.rocket.nose, 1); state.jet.to = state.jet.aim = surfacePoint(place, place.fires[i].dir); state.jet.hit = place.fires[i].dir;
  },
  /** Vegetable planet: a fire runs to the hole `to`. */
  dig(to: number, p: number, wet = 0) { digTo(state, to, p, wet); },
  wind(to: number, next?: number, cap?: number) { windTo(state, to, next, cap); },
  /** Before the window of a house, as the rules put the rocket there. */
  peek(house: number, who = -1, open = 1) {
    const w = windowOf(place, house), s = state.search!, u = norm(w.pos); state.rocket.pos = add(add(w.pos, w.out, LOOK_AWAY), u, 0.3); state.rocket.nose = state.rocket.view = scale(w.out, -1); state.rocket.up = u; state.jet.on = false; s.at = house; s.look = 1; s.windows.forEach((x, i) => { x.open = i === house && who >= 0 ? open : 0; if (i === house && who >= 0) x.who = who; });
  },
  /** Flies the rocket near a child. */
  kid(i: number, back = 3, turn = 0) { over(state, place.kids[i].dir, back, turn); },
  /** A place in the world: 0 to 1 over the screen, `far` metres from the camera. */
  point(x: number, y: number, far: number): V3 {
    const c = scene.frame.camera, p = new Vector3(x * 2 - 1, 1 - y * 2, 0.5).unproject(c).sub(c.position).normalize().multiplyScalar(far).add(c.position); return [p.x, p.y, p.z];
  },
  sky: scene.skyTurn,
  /** Plays the real rules with a scripted player, `seconds` long or until a phase begins. Returns what happened. */
  play(seconds: number, until: string | ((s: LevelState) => boolean) = "", name: PlayerName = "strong") {
    game ??= { level: createLevel(state.setup), player: createPlayer(name, 1), log: [], at: 0 };
    const g = game; let old = structuredClone(g.level.state);
    for (let i = 0; i < seconds * 60; i++) {
      if (i % 2 === 0) old = structuredClone(g.level.state);
      const s = g.level.state; if (s.offer) g.level.choose(s.offer[0]);
      for (const ev of g.level.step(g.player(s))) { scene.event(ev, g.level.state); if (ev.e === "phase") g.log.push(`${g.at.toFixed(1)} ${ev.phase}`); }
      g.at += 1 / 60; state = g.level.state;
      if (i % 2) { scene.render(old, state, 0.5, 1 / 30); const x = scene.stats(); peak.calls = Math.max(peak.calls, x.calls); peak.triangles = Math.max(peak.triangles, x.triangles); }
      if (state.phase === until || (typeof until === "function" && until(state)) || state.phase === "won" || state.phase === "lost") break;
    }
    const x = scene.stats(), out = `${g.log.join(", ")} | now ${state.phase} at ${g.at.toFixed(1)} | peak ${peak.calls} calls ${peak.triangles} triangles | ${x.programs} programs ${x.textures} textures`;
    peak.calls = peak.triangles = 0; return out;
  },
  /** Goes on with the game of `play` at real speed, like `src/game/loop.ts`, for some seconds or until `until`. `skip`: somebody who knows the films taps them away. `each` runs after every picture. */
  live(seconds: number, until: (s: LevelState) => boolean, each: (s: LevelState, ms: number, work: number) => void, skip = false) {
    const g = game!; scene.patient = true; let prev = structuredClone(g.level.state), last = performance.now(), rest = 0, gone = 0;
    return new Promise<string>((done) => {
      const tick = () => {
        const now = performance.now(), ms = now - last, dt = Math.min(0.25, Math.max(0, ms / 1000)), from = performance.now(); last = now; gone += ms / 1000; rest += dt;
        const steps = scene.waits?.() ? 0 : Math.min(5, Math.floor(rest * 60)); rest = scene.waits?.() || steps === 5 ? 0 : rest - steps / 60;
        for (let i = 0; i < steps; i++) {
          const s = g.level.state, phase = s.phase; prev = structuredClone(s); if (s.offer) g.level.choose(s.offer[0]);
          const events = g.level.step({ ...g.player(s), ...(skip && ["arrive", "enter", "exit", "bossIntro", "bossOut"].includes(phase) ? { launch: true } : {}) }); if (s.phase !== phase) prev = structuredClone(s);
          for (const ev of events) scene.event(ev, s);
        }
        state = g.level.state; scene.render(prev, state, rest * 60, dt); each(state, ms, performance.now() - from);
        if (gone > seconds || until(state)) { scene.patient = false; done(state.phase); } else setTimeout(tick, Math.max(0, 15 - (performance.now() - from))); // a tab in the back gets no animation frames
      };
      setTimeout(tick);
    });
  },
  /** Taps a place in the running game of `play`, or holds a button, and lets the rules go on for some seconds. */
  tap(at: V3 | null, seconds: number, more: Partial<Input> = {}) {
    const g = game!; let old = g.level.state;
    for (let i = 0; i < seconds * 60; i++) {
      if (i % 2 === 0) old = structuredClone(g.level.state);
      for (const ev of g.level.step({ dx: 0, dy: 0, water: false, fire: false, slots: [false, false, false], launch: false, ...more, ...(at && i === 0 ? { tap: at } : {}) })) scene.event(ev, g.level.state);
      g.at += 1 / 60; state = g.level.state; if (i % 2) scene.render(old, state, 0.5, 1 / 30);
    }
  },
  /** Megabytes of pictures that the scene reads, and milliseconds for one frame with the chip waited for. */
  weigh() {
    const seen = new Set<Texture>(); let bytes = 0;
    const take = (t: unknown) => {
      const x = t as Texture; if (!x?.isTexture || seen.has(x)) return; seen.add(x);
      const cube = (x as unknown as { isCubeTexture?: boolean }).isCubeTexture, i = (Array.isArray(x.image) ? x.image[0] : x.image) as { width: number; height: number } | undefined;
      bytes += (i?.width ?? 0) * (i?.height ?? 0) * (cube ? 6 : 1) * (x.type === HalfFloatType ? 8 : 4) * (x.generateMipmaps || x.minFilter > 1007 ? 1.333 : 1);
    };
    scene.frame.scene.traverse((o) => { const m = (o as Mesh).material as Material & Record<string, unknown>; if (!m) return; for (const v of Object.values(m)) take(v); for (const u of Object.values((m.uniforms ?? {}) as Record<string, { value: unknown }>)) take(u.value); });
    for (const t of scene.pictures()) take(t);
    const gl = canvas.getContext("webgl2")!, one = new Uint8Array(4), wait = () => gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, one); wait();
    const from = performance.now(); for (let i = 0; i < 90; i++) { this.frame(1 / 60); wait(); }
    return { mb: Math.round(bytes / 1048576), pictures: seen.size, ms: Math.round(((performance.now() - from) / 90) * 100) / 100, size: `${canvas.width}x${canvas.height}` };
  },
  /** Triangles of every visible mesh, largest first. Meshes outside the view count too. */
  cost() {
    const out = new Map<string, number>();
    const walk = (o: Object3D, path: string) => {
      if (!o.visible) return; const m = o as Mesh & { count?: number }, name = o.name || path;
      if (m.isMesh) { const g = m.geometry as BufferGeometry & { instanceCount?: number }, n = ((Math.min(g.drawRange.count, (g.index ?? g.getAttribute("position")).count)) / 3) * ((m as { isInstancedMesh?: boolean }).isInstancedMesh ? m.count! : Number.isFinite(g.instanceCount ?? 1) ? (g.instanceCount ?? 1) : 1), key = `${name}/${(m.material as Material).name || (m.material as Material).type}`; out.set(key, (out.get(key) ?? 0) + n); }
      for (const c of o.children) walk(c, name);
    };
    walk(scene.frame.scene, "scene"); return [...out].sort((a, b) => b[1] - a[1]).map(([k, n]) => `${k} ${Math.round(n)}`).join("\n");
  },
  /** The picture as it is on the canvas, small enough to read in one go. */
  shot(kind = "image/jpeg", quality = 0.92) { this.frame(0); return canvas.toDataURL(kind, quality); },
};
(window as unknown as { __stage: typeof tool }).__stage = tool;
tool.run(0.1); tool.hang(stage); tool.run(hold); tool.ready = true;
if (query.has("live")) { let old = performance.now(); const loop = (now: number) => { tool.frame(Math.min(0.05, (now - old) / 1000)); old = now; requestAnimationFrame(loop); }; requestAnimationFrame(loop); }
export {};
