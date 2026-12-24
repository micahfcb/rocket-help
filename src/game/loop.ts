/** Runs one level: fixed steps for the rules, any rate for the picture, and short stops of the clock for strong hits. */
import type { AudioApi, Ev, Level, SceneApi } from "../contract.ts";
import { STEP } from "../contract.ts";
import type { HudHandle } from "../ui/api.ts";
import type { Controls } from "./input.ts";
import { createPointer } from "./pointer.ts";
import { snapshot } from "./snapshot.ts";

const MOST_STEPS = 5; // a slower device gets a slower game, never a jump
/** How long the clock almost stops, in seconds. Only for things that the player did or felt. */
const STOPS: Partial<Record<Ev["e"], number>> = { fireOut: 0.06, bossHit: 0.13, hurt: 0.14, bossOpen: 0.07 };
const STOP_SPEED = 0.06;
/** Phases that are films. They may be skipped by somebody who has seen them. */
const FILMS = new Set(["arrive", "enter", "exit", "bossIntro", "bossOut"]);

export type LoopParts = {
  level: Level; scene: SceneApi; audio: AudioApi; controls: Controls;
  hud(): HudHandle | null;
  onEvent(ev: Ev): void;
  /** Whether films of this level may be skipped. */
  seen: boolean;
  /** Average milliseconds per frame, about every two seconds of play. */
  onPace?(ms: number): void;
};
export type Loop = { run(on: boolean): void; readonly running: boolean; frame(dt: number): void; dispose(): void };

export function createLoop(p: LoopParts): Loop {
  const { state } = p.level;
  let prev = snapshot(state), handle = 0, last = 0, rest = 0, stop = 0, running = false, sum = 0, count = 0;
  const pointer = createPointer(p.scene, state);

  const step = (steps: number, first: boolean) => {
    prev = snapshot(state, prev);
    p.controls.skips = p.seen && FILMS.has(state.phase);
    const phase = state.phase, events = p.level.step(pointer(p.controls.read(steps), p.controls.finger(), first));
    // A new phase may have another space: nothing may be blended across the cut.
    if (state.phase !== phase) prev = snapshot(state, prev);
    for (const ev of events) {
      stop = Math.max(stop, STOPS[ev.e] ?? 0);
      p.scene.event(ev, state); p.audio.event(ev, state); p.hud()?.event(ev, state);
      p.onEvent(ev);
    }
  };
  const loop: Loop = {
    get running() { return running; },
    run(on) {
      if (on === running) return;
      running = on;
      cancelAnimationFrame(handle);
      if (on) { last = performance.now(); handle = requestAnimationFrame(tick); } else p.controls.release();
    },
    frame(dt) {
      const slow = stop > 0 ? STOP_SPEED : 1;
      stop = Math.max(0, stop - dt);
      // The cut to the next room waits for its pictures: the clock waits with it, so nothing happens unseen.
      rest = p.scene.waits?.() ? 0 : rest + dt * slow;
      const steps = Math.min(MOST_STEPS, Math.floor(rest / STEP));
      for (let i = 0; i < steps; i++) step(steps, i === 0);
      if (steps) p.controls.used();
      rest = steps === MOST_STEPS ? 0 : rest - steps * STEP;
      p.scene.render(prev, state, rest / STEP, dt);
      p.hud()?.frame(state, dt);
      p.audio.update(state, dt, p.scene.levels?.() ?? null);
    },
    dispose() { loop.run(false); },
  };
  const tick = (now: number) => {
    if (!running) return;
    handle = requestAnimationFrame(tick);
    const ms = now - last; last = now;
    loop.frame(Math.min(0.25, Math.max(0, ms / 1000)));
    if (ms < 250) { sum += ms; count++; }
    if (count === 120) { p.onPace?.(sum / count); sum = count = 0; }
  };
  return loop;
}
