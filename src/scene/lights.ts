/**
 * Chooses which fires and lamps light their surroundings. There is room for six. The strongest and nearest to the eye win,
 * the promised ones always get a place, and a light that loses its place fades out before another takes it.
 */
import type { Camera, Color, Vector3 } from "three";
import { look, SPOTS } from "./shade.ts";

type Wish = { key: number; x: number; y: number; z: number; power: number; color: Color; worth: number };
export type Lights = {
  begin(camera: Camera): void;
  /** `key` names the light from frame to frame. `must`: it gets a place before all others. */
  want(key: number, x: number, y: number, z: number, power: number, color: Color, must?: boolean): void;
  end(dt: number): void;
  cut(): void;
  /** Lamps (keys below 0) each keep a place. Off on the pink planet: there one lamp at a time shines, and its approved look depends on it. */
  lamps: boolean;
};

/** The key of an empty place. */
const FREE = -1;
export function createLights(): Lights {
  const wishes: Wish[] = [], slots = Array.from({ length: SPOTS }, () => ({ key: FREE, on: 0, power: 0 }));
  let n = 0, eye: Vector3 | null = null, hard = true;
  const held = (key: number) => slots.some((s) => s.key === key);
  const self: Lights = {
    lamps: false,
    begin(camera) { n = 0; eye = camera.position; },
    want(key, x, y, z, power, color, must = false) {
      if (power <= 0.01) return;
      const w = (wishes[n] ??= { key: 0, x: 0, y: 0, z: 0, power: 0, color, worth: 0 }); n++;
      const d2 = (x - eye!.x) ** 2 + (y - eye!.y) ** 2 + (z - eye!.z) ** 2;
      w.key = key; w.x = x; w.y = y; w.z = z; w.power = power; w.color = color;
      // A light that has a place keeps it unless another is clearly better. This stops flicker between two.
      w.worth = (must ? 1e6 : 0) + (power / (1 + d2 * 0.012)) * (held(key) ? 1.3 : 1);
    },
    end(dt) {
      const spots = look.uSpot.value, colors = look.uSpotColor.value, list = wishes.slice(0, n).sort((a, b) => b.worth - a.worth).slice(0, SPOTS), step = hard ? 1 : 1 - Math.exp(-7 * dt);
      for (const w of list) {
        if (held(w.key)) continue;
        // A place is free when its light has faded, or when nobody in the list asks for it and the place is dark.
        const free = slots.find((s) => (self.lamps ? s.key === FREE : s.key < 0) || (s.on < 0.04 && !list.some((x) => x.key === s.key)));
        if (free) { free.key = w.key; free.on = hard ? 1 : 0; }
      }
      slots.forEach((s, i) => {
        const w = list.find((x) => x.key === s.key);
        if (w) { s.on += (1 - s.on) * step; s.power = w.power; spots[i].set(w.x, w.y, w.z, w.power * s.on); colors[i].copy(w.color); }
        else { s.on -= s.on * step; spots[i].w = s.power * s.on; if (s.on < 0.02) { s.key = FREE; spots[i].w = 0; } }
      });
      hard = false;
    },
    cut() { hard = true; for (const s of slots) { s.key = FREE; s.on = 0; } },
  };
  return self;
}
