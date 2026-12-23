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

/** Touch areas: this many pixels around a thing, and never more than this part of the height. */
const TOUCH_PX = 56, TOUCH_MOST = 0.12;
/** Smoke columns stand this high, in metres. A tap on one means the fire or the way in below it, also when that is behind a house or over the horizon. */
const SMOKE = [0, 1, 2, 4, 6, 8, 10, 12], SMOKE_PX = 60, GEYSER = [0, 1, 2, 3.5], FALLS = [0, 1.5, 3, 4.5, 6, 7.5];
/** A finger that rests on a flame means the fire, and not the ground far behind it. */
const FLAME = [0.4, 0.9, 1.4], FLAME_PX = 44;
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
    if (state.opening?.glow && state.opening.open < 1) for (const p of [state.opening.pos, state.opening.glow]) near(p, 0, state.opening.pos);
    return found;
  };

  /** The fire whose flame is under a held finger. */
  const flame = (x: number, y: number, w: number, h: number): V3 | null => {
    if (state.phase !== "planet" && state.phase !== "inside") return null;
    let found: V3 | null = null, least = Math.min(FLAME_PX, h * TOUCH_MOST);
    for (const f of state.fires) if (f.size > 0) for (const m of FLAME) {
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
      const p = thing(scene.pick(x, y, Math.min(TOUCH_MOST, TOUCH_PX / h))) ?? smoke(finger.x, finger.y, w, h);
      locked = !!p;
      if (locked) input.tap = p!;
    }
    if (locked && finger.moved > LEAVE_PX) locked = false;
    if (locked) return input;
    const p = scene.pick(x, across ? y - ABOVE : y);
    if (finger.tapped) { if (first && p) input.tap = p; } else if (finger.down && p) input.at = flame(finger.x, finger.y, w, h) ?? p;
    return input;
  };
}
