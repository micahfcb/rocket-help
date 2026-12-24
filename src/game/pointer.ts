/**
 * Pointing: turns the finger on the picture into a place in the world. The rocket flies where the player points.
 *
 * A touch on a thing (a fire, the cave, a child, a weapon) means the thing: the rocket flies there by itself, also after letting go.
 * A touch on plain ground is held: the rocket follows the finger. A short tap on plain ground sends it there.
 */
import type { Input, LevelState, SceneApi, V3 } from "../contract.ts";
import { GLOBE_R } from "../contract.ts";
import { add, angle, norm } from "../sim/math.ts";
import { stageSize } from "../ui/size.ts";
import type { Finger } from "./input.ts";
import { targetsOf } from "../sim/targets.ts";
import { lampOf } from "../sim/beam.ts";
import { millTop } from "../sim/wind.ts";
import { groundHeight } from "../sim/ground.ts";
import { lidOf } from "../sim/lids.ts";
import { defOf } from "../places/index.ts";

/** Touch areas: this many pixels around a thing, and never more than this part of the height. */
const TOUCH_PX = 56, TOUCH_MOST = 0.12;
/** Smoke columns stand this high, in metres. A tap on one means the fire or the way in below it, also when that is behind a house or over the horizon. */
const SMOKE = [0, 1, 2, 4, 6, 8, 10, 12], SMOKE_PX = 60, GEYSER = [0, 1, 2, 3.5], PILE = [0.3, 0.9], PILE_SMOKE = [0.3, 0.9, 2, 3.5, 5], FALLS = [0, 1.5, 3, 4.5, 6, 7.5];
/** A finger that rests on a flame means the fire, and not the ground far behind it. */
const FLAME = [0.4, 0.9, 1.4], FLAME_PX = 44;
/** A lid of the honey planet: its radius in metres, and the least that a finger gets, in pixels. */
const LID_R = 0.9, LID_PX = 40;
/** The lighthouse, or the windmill: a tap this near to its tower, in pixels, between its foot and its lamp. */
const TOWER_PX = 46, TOWER_STEPS = 9;
/** A pile of leaves is this wide, in metres, and a finger on it gets at least so many pixels. */
const PILE_R = 1.2, PILE_PX = 26;
/** The middle of a giant carrot with its leaves stands this high over its hole. */
const CARROT = 0.9;
/** A fire that runs under the earth has no flame to point at. */
const burns = (f: LevelState["fires"][number]) => f.size > 0 && (f.under ?? 0) <= 0.5;
/** Who slides this far away from the thing steers by hand again. */
const LEAVE_PX = 48;
/** In the climb and in the fight the rocket flies this part of the height above the finger, so that the finger does not hide it. */
const ABOVE = 0.09;

/** False for what the planet hides. The eye flies behind and above the rocket. */
function overHorizon(s: LevelState, spot: V3) {
  const up = norm(s.rocket.pos), eye = add(add(s.rocket.pos, s.rocket.view ?? s.rocket.nose, -7.4), up, 6.7), reach = (p: V3) => Math.acos(Math.min(1, GLOBE_R / Math.hypot(...p)));
  return angle(norm(eye), norm(spot)) < reach(eye) + reach(spot);
}

export function createPointer(scene: Pick<SceneApi, "pick" | "project">, state: LevelState) {
  let locked = false;
  const same = (a: V3, b: V3) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) < 0.05;

  /** The frozen waterfall. */
  const falls = (x: number, y: number, w: number, h: number): V3 | null => {
    const foot = state.phase === "inside" ? targetsOf(state).find((t) => t.kind === "melt")?.pos : undefined;
    return foot && FALLS.some((m) => { const at = scene.project([foot[0], foot[1] + m, foot[2]]); return !!at && Math.hypot(at[0] * w - x, at[1] * h - y) < Math.min(SMOKE_PX, h * TOUCH_MOST); }) ? foot : null;
  };
  const smoke = (x: number, y: number, w: number, h: number): V3 | null => {
    if (state.phase !== "planet") return falls(x, y, w, h);
    const burning = state.fires.filter((f) => f.size > 0), feet = burning.length ? burning.map((f) => f.pos) : state.opening ? [state.opening.pos] : [];
    let found: V3 | null = null, least = Math.min(SMOKE_PX, h * TOUCH_MOST);
    for (const foot of feet) for (const m of SMOKE) {
      const k = 1 + m / Math.hypot(...foot), spot: V3 = [foot[0] * k, foot[1] * k, foot[2] * k], at = overHorizon(state, spot) ? scene.project(spot) : null, d = at ? Math.hypot(at[0] * w - x, at[1] * h - y) : 1e9;
      if (d < least) { least = d; found = foot; }
    }
    // A geyser is a column too, also while it rests. Who taps the light under the ice means the way in.
    const near = (p: V3, m: number, foot: V3) => { const k = 1 + m / Math.hypot(...p), spot: V3 = [p[0] * k, p[1] * k, p[2] * k], at = overHorizon(state, spot) ? scene.project(spot) : null, d = at ? Math.hypot(at[0] * w - x, at[1] * h - y) : 1e9; if (d < least) { least = d; found = foot; } };
    for (const t of targetsOf(state)) if (t.kind === "geyser") for (const m of GEYSER) near(t.pos, m, t.pos);
    // A pile of leaves, and its smoke.
    if (state.piles) for (const t of targetsOf(state)) if (t.kind === "pile") for (const m of state.piles[t.id!].smoke > 0.15 ? PILE_SMOKE : PILE) near(t.pos, m, t.pos);
    if (state.opening?.glow && state.opening.open < 1) for (const p of [state.opening.pos, state.opening.glow]) near(p, 0, state.opening.pos);
    return found;
  };

  /** Honey planet: the lid under the finger, of those that look toward the eye. The ground behind the hill is never meant. */
  const lid = (x: number, y: number, w: number, h: number): V3 | null => {
    if (state.phase !== "planet" || !state.lids) return null;
    const def = defOf(state.setup.place), up = norm(state.rocket.pos), eye = add(add(state.rocket.pos, state.rocket.view ?? state.rocket.nose, -7.4), up, 6.7);
    let found: V3 | null = null, least = 1.25;
    for (const t of targetsOf(state)) if (t.kind === "lid") {
      const { pos, out } = lidOf(def, t.id!), to = add(eye, pos, -1); if (out[0] * to[0] + out[1] * to[1] + out[2] * to[2] < 0 || !overHorizon(state, pos)) continue;
      // Its picture is about 1 m around its middle, and a finger is never exact.
      const at = scene.project(pos), rim = scene.project(add(pos, norm(pos), LID_R)); if (!at || !rim) continue;
      const d = Math.hypot(at[0] * w - x, at[1] * h - y) / Math.max(LID_PX, Math.hypot((at[0] - rim[0]) * w, (at[1] - rim[1]) * h)); if (d < least) { least = d; found = t.pos; }
    }
    return found;
  };

  /** Sea planet: the lighthouse, any part of it. Autumn planet: the windmill. A flame that burns nearer to the finger comes first. */
  const light = (x: number, y: number, w: number, h: number): V3 | null => {
    const def = defOf(state.setup.place); if (!(def.sea || def.wind) || state.phase !== "planet") return null;
    const lamp = def.sea ? lampOf(def) : millTop(def), foot = GLOBE_R + groundHeight(def, norm(lamp)), top = Math.hypot(...lamp) + 0.8; let least = Math.min(TOWER_PX, h * TOUCH_MOST), found = false;
    for (let i = 0; i <= TOWER_STEPS; i++) {
      const k = (foot + ((top - foot) * i) / TOWER_STEPS) / Math.hypot(...lamp), spot: V3 = [lamp[0] * k, lamp[1] * k, lamp[2] * k], at = overHorizon(state, spot) ? scene.project(spot) : null, d = at ? Math.hypot(at[0] * w - x, at[1] * h - y) : 1e9;
      if (d < least) { least = d; found = true; }
    }
    if (found) for (const f of state.fires) if (f.size > 0 && overHorizon(state, f.pos)) { const at = scene.project(add(f.pos, f.normal, 0.8)); if (at && Math.hypot(at[0] * w - x, at[1] * h - y) < least) return null; }
    return found ? lamp : null;
  };

  /** Autumn planet: a finger on a pile means the pile, also close beside a high fire. Vegetable planet: the same for a giant carrot, outside and in the greenhouse. A flame that is nearer to the finger comes first. */
  const pile = (x: number, y: number, w: number, h: number): V3 | null => {
    if (!(state.piles && state.phase === "planet") && !(state.holes && (state.phase === "planet" || state.phase === "inside"))) return null;
    let found: V3 | null = null, least = 1e9;
    for (const t of targetsOf(state)) if ((t.kind === "pile" || t.kind === "hole") && (state.phase === "inside" || overHorizon(state, t.kind === "hole" ? add(t.pos, norm(t.pos), 2 * CARROT) : t.pos))) {
      const up: V3 = state.phase === "inside" ? [0, 1, 0] : norm(t.pos), low = t.kind === "hole" ? CARROT : 0.5, at = scene.project(add(t.pos, up, low)), top = scene.project(add(t.pos, up, low + PILE_R)); if (!at || !top) continue;
      const d = Math.hypot(at[0] * w - x, at[1] * h - y); if (d < Math.max(PILE_PX, Math.hypot((at[0] - top[0]) * w, (at[1] - top[1]) * h)) && d < least) { least = d; found = t.pos; }
    }
    if (found) for (const f of state.fires) if (burns(f)) for (const m of FLAME) { const at = scene.project(add(f.pos, f.normal, m * (0.5 + f.size * 0.3))); if (at && Math.hypot(at[0] * w - x, at[1] * h - y) < least) return null; }
    return found;
  };

  /** For a moment the picture shows the way in alone, without the rocket. Then a tap anywhere means the way in. */
  const film = (): V3 | null => (state.phase === "planet" && state.opening && !scene.project(state.rocket.pos) && scene.project(state.opening.pos) ? targetsOf(state).find((t) => (t.kind === "cave" || t.kind === "melt") && same(t.pos, state.opening!.pos))?.pos ?? null : null);

  /** The fire whose flame is under a held finger. */
  const flame = (x: number, y: number, w: number, h: number): V3 | null => {
    if (state.phase !== "planet" && state.phase !== "inside") return null;
    let found: V3 | null = null, least = Math.min(FLAME_PX, h * TOUCH_MOST);
    for (const f of state.fires) if (burns(f)) for (const m of FLAME) {
      const up = m * (0.5 + f.size * 0.3), spot = add(f.pos, f.normal, up), at = state.phase === "inside" || overHorizon(state, spot) ? scene.project(spot) : null, d = at ? Math.hypot(at[0] * w - x, at[1] * h - y) : 1e9;
      if (d < least) { least = d; found = f.pos; }
    }
    return found;
  };

  return (input: Input, finger: Finger | null, first: boolean): Input => {
    if (!finger) { locked = false; return input; }
    // The whole picture is the launch button too.
    if (state.phase === "launch") { input.launch ||= finger.down; return input; }
    if (!scene.pick) return input;
    const { w, h } = stageSize(), x = finger.x / w, y = finger.y / h, across = state.phase === "climb" || state.phase === "boss" || state.phase === "bossIntro";
    input.dx = input.dy = 0;
    if (finger.pressed && first) {
      const thing = (p: V3 | null) => (p && targetsOf(state).some((t) => t.kind !== "lake" && same(t.pos, p)) ? p : null);
      const p = film() ?? light(finger.x, finger.y, w, h) ?? lid(finger.x, finger.y, w, h) ?? pile(finger.x, finger.y, w, h) ?? thing(scene.pick(x, y, Math.min(TOUCH_MOST, TOUCH_PX / h))) ?? smoke(finger.x, finger.y, w, h);
      locked = !!p;
      if (locked) input.tap = p!;
    }
    if (locked && finger.moved > LEAVE_PX) locked = false;
    if (locked) return input;
    const p = scene.pick(x, across ? y - ABOVE : y);
    // A high flame may have only the sky behind it.
    if (finger.tapped) { if (first && p) input.tap = p; } else if (finger.down) input.at = flame(finger.x, finger.y, w, h) ?? (p ? lid(finger.x, finger.y, w, h) ?? p : undefined);
    return input;
  };
}
