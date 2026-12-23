/** What the player can see on the climb: the things of the rules, through the camera of the scene. */
import { Vector3 } from "three";
import type { LevelSetup, LevelState, Thing } from "../../src/contract.ts";
import { STEP } from "../../src/contract.ts";
import { createEye } from "../../src/scene/camera.ts";
import { createLevel } from "../../src/sim/level.ts";
import { placeRules } from "../../src/sim/places.ts";
import { createPlayer, type PlayerName } from "../../src/sim/players/players.ts";

/** A thing counts when it is this many pixels wide on a picture 800 pixels high: 2.7 mm on the tablet. */
const LEAST = 20;

/** For each step from second `from` to the end of the climb: the things in view, with their width in pixels. */
export function watchClimb(player: PlayerName, setup: LevelSetup, each: (s: LevelState, seen: { t: Thing; px: number }[]) => void, from = 3) {
  const level = createLevel(setup), hand = createPlayer(player, setup.seed), s = level.state, eye = createEye(), def = placeRules(setup.place).def, v = new Vector3();
  while (s.phase === "launch" || s.phase === "climb") {
    level.step(hand(s)); eye.place(s, def, STEP, false);
    if (s.time < from || s.phase !== "climb" && s.phase !== "launch") continue;
    const seen: { t: Thing; px: number }[] = [];
    for (const t of s.things) {
      const far = v.set(...t.pos).applyMatrix4(eye.camera.matrixWorldInverse).z * -1;
      if (far < 0.5) continue;
      const px = (t.r * 2 * 800) / (2 * far * Math.tan((eye.camera.fov * Math.PI) / 360));
      v.set(...t.pos).project(eye.camera);
      if (Math.abs(v.x) < 1 && Math.abs(v.y) < 1 && px >= LEAST) seen.push({ t, px });
    }
    each(s, seen);
  }
}
/** The longest time, in seconds, in which `good` was false, and when it ended. */
export function longestGap(player: PlayerName, setup: LevelSetup, good: (seen: { t: Thing; px: number }[]) => boolean) {
  let gap = 0, most = 0, at = 0;
  watchClimb(player, setup, (s, seen) => { gap = good(seen) ? 0 : gap + STEP; if (gap > most) { most = gap; at = s.time; } });
  return { most, at };
}
