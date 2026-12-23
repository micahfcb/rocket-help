/** The sleepy space monster: heavy breath, closed lids. With `alert` the lids rise, the eyes glow and it leans forward. Front +z, about 2.6 m wide. */
import type { Object3D } from "three";
import { model } from "../models.ts";

export type Monster = {
  root: Object3D;
  /** alert 0 to 1 from the rules. `time` in seconds, with an offset per copy. `look`: where the rocket is, -1 to 1 sideways and up. */
  pose(alert: number, time: number, look?: [number, number]): void;
};

export function createMonster(): Monster {
  const root = model("monster"), body = root.children[0];
  const lids = [root.getObjectByName("lidL")!, root.getObjectByName("lidR")!], eyes = [root.getObjectByName("eyeL")!, root.getObjectByName("eyeR")!];
  return {
    root,
    pose(alert, time, [x, y] = [0, 0]) {
      // Asleep: in for 1.4 s, a hold, out for 2.6 s. Awake: short and quick.
      const slow = Math.sin(time * 1.5 + 0.6 * Math.sin(time * 1.5)), quick = Math.sin(time * 5);
      const breath = 0.035 * slow * (1 - alert) + 0.014 * quick * alert, wide = 1 / Math.sqrt(1 + breath);
      body.scale.set(wide, 1 + breath, wide);
      body.rotation.set(0.10 * alert - 0.05 * (1 - alert), 0, 0.05 * Math.sin(time * 0.7) * (1 - alert));
      // The first quarter of `alert` only makes the lids twitch: a sign before it wakes.
      const twitch = alert > 0 && alert < 0.3 ? 0.10 * Math.max(0, Math.sin(time * 17)) : 0, open = Math.max(0, (alert - 0.25) / 0.75);
      const blink = alert > 0.9 && time % 3.7 < 0.12 ? 0.8 : 0;
      lids.forEach((lid, i) => { lid.rotation.x = -(1.85 * open * (i ? 0.94 : 1) * (1 - blink) + twitch); });
      for (const eye of eyes) eye.rotation.set(-0.3 * y * open, 0.4 * x * open, 0);
    },
  };
}
