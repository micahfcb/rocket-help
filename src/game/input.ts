/** Steering by finger or keys, together with the held buttons of the HUD. Every finger is followed by its own id. */
import type { Input } from "../contract.ts";
import type { Buttons } from "../ui/api.ts";
import { stageSize, toStage } from "../ui/size.ts";

const KEYS: Record<string, [number, number]> = {
  ArrowLeft: [-1, 0], KeyA: [-1, 0], ArrowRight: [1, 0], KeyD: [1, 0], ArrowUp: [0, 1], KeyW: [0, 1], ArrowDown: [0, -1], KeyS: [0, -1],
};
const TAP_MS = 250;

export type Controls = {
  /** The input for one of `steps` steps in this frame. */
  read(steps: number): Input;
  /** After all steps of a frame: the moves are used up. */
  used(): void;
  release(): void;
  /** A quick tap skips a film, when this is on. */
  skips: boolean;
  dispose(): void;
};

export function createControls(area: HTMLElement, buttons: Buttons): Controls {
  let finger = -1, x = 0, y = 0, dx = 0, dy = 0, downAt = 0, moved = 0, skip = 0;
  const keys = new Set<string>();

  const down = (e: PointerEvent) => {
    if (e.button > 0 || finger !== -1 || (e.target as Element).closest?.("button, [role=button], [data-screen]")) return;
    finger = e.pointerId; [x, y] = toStage(e.clientX, e.clientY); downAt = e.timeStamp; moved = 0;
    try { area.setPointerCapture(finger); } catch { /* the finger is already gone */ }
  };
  const move = (e: PointerEvent) => {
    if (e.pointerId !== finger) return;
    const [nx, ny] = toStage(e.clientX, e.clientY), h = stageSize().h;
    dx += (nx - x) / h; dy -= (ny - y) / h; moved += Math.abs(nx - x) + Math.abs(ny - y);
    x = nx; y = ny;
  };
  const up = (e: PointerEvent) => {
    if (e.pointerId !== finger) return;
    finger = -1;
    if (e.type === "pointerup" && e.timeStamp - downAt < TAP_MS && moved < 12) skip = 4;
  };
  const key = (e: KeyboardEvent) => {
    if (e.type === "keyup") { keys.delete(e.code); return; }
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    if (KEYS[e.code] || e.code === "Space") e.preventDefault();
    if (!e.repeat && (e.code === "Enter" || e.code === "Space")) skip = 4;
    keys.add(e.code);
  };
  area.addEventListener("pointerdown", down);
  area.addEventListener("pointermove", move);
  for (const t of ["pointerup", "pointercancel", "lostpointercapture"] as const) area.addEventListener(t, up);
  addEventListener("keydown", key);
  addEventListener("keyup", key);

  const c: Controls = {
    skips: false,
    read(steps) {
      let hx = 0, hy = 0;
      for (const k of keys) { const v = KEYS[k]; if (v) { hx += v[0]; hy += v[1]; } }
      const on = (code: string) => keys.has(code);
      return {
        dx: dx / steps, dy: dy / steps, touch: finger !== -1, hold: [hx, hy],
        water: buttons.water || on("Space"), fire: buttons.fire || on("KeyJ"),
        slots: [buttons.slots[0] || on("KeyK"), buttons.slots[1] || on("KeyL"), buttons.slots[2] || on("Semicolon")],
        launch: buttons.launch || on("Space") || on("Enter") || (c.skips && skip > 0),
      };
    },
    used() { dx = dy = 0; if (skip > 0) skip--; },
    release() { finger = -1; dx = dy = 0; skip = 0; keys.clear(); },
    dispose() {
      area.removeEventListener("pointerdown", down);
      area.removeEventListener("pointermove", move);
      for (const t of ["pointerup", "pointercancel", "lostpointercapture"] as const) area.removeEventListener(t, up);
      removeEventListener("keydown", key);
      removeEventListener("keyup", key);
    },
  };
  return c;
}
