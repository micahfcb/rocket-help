import type { LevelState, V3 } from "../../contract.ts";
import { img } from "../img.ts";
import { centerIn, once } from "./motion.ts";

const at = (x: number, y: number, scale: number, turn = 0) => `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) translate(-50%, -50%) rotate(${turn}deg) scale(${scale})`;

/** The two halves of the big heart, cut along the same jagged line. */
const CRACK = "50% 0, 44% 20%, 57% 34%, 43% 50%, 56% 64%, 46% 78%, 50% 100%";
const BACK = CRACK.split(", ").reverse().join(", ");
const HALVES = [`polygon(0 0, ${CRACK}, 0 100%)`, `polygon(100% 0, 100% 100%, ${BACK})`];

/** The rocket is hit: red from all four edges, and a big heart breaks in the middle and flies to its place in the row. */
export function takeHit(root: HTMLElement, layer: HTMLElement, edge: HTMLElement, place: HTMLElement | undefined, u: number, calm: boolean): void {
  once(edge, "flash");
  if (navigator.userActivation?.hasBeenActive) navigator.vibrate?.(140);
  if (!place) return;
  const w = root.offsetWidth, h = root.offsetHeight, x = w / 2, y = h * .42, [px, py] = centerIn(place, root), size = 40 * u, small = place.offsetWidth / size;
  HALVES.forEach((clip, i) => {
    const el = new Image(), side = i ? 1 : -1;
    el.src = img("heart-big");
    el.style.width = `${size}px`; el.style.clipPath = clip;
    layer.append(el);
    const run = calm
      ? el.animate([{ transform: at(x, y, 1), opacity: 1 }, { transform: at(x, y, 1), opacity: 1, offset: .8 }, { transform: at(x, y, 1), opacity: 0 }], { duration: 900 })
      : el.animate([
        { transform: at(x, y, .5), opacity: 0, easing: "cubic-bezier(.2,1.6,.5,1)" },
        { transform: at(x, y, 1.12), opacity: 1, offset: .10 },
        { transform: at(x, y, 1), opacity: 1, offset: .22, easing: "cubic-bezier(.2,1.4,.5,1)" },
        { transform: at(x + side * 5.5 * u, y + 1.5 * u, 1, side * 15), opacity: 1, offset: .40 },
        { transform: at(x + side * 6.5 * u, y + 3 * u, 1, side * 19), opacity: 1, offset: .58, easing: "cubic-bezier(.6,0,.8,.6)" },
        { transform: at(px, py, small, side * 6), opacity: .9 },
      ], { duration: 1150 });
    run.onfinish = () => { el.remove(); if (i && !calm) once(place, "land"); };
  });
}

/** A hit on the boss must look like the opposite: gold stars burst from it. */
export function landHit(layer: HTMLElement, x: number, y: number, u: number, count: number, calm: boolean): void {
  if (calm) return;
  for (let i = 0; i < count; i++) {
    const el = new Image(), a = (i / count) * Math.PI * 2 + .4, far = (i % 2 ? 17 : 27) * u, big = i % 2 ? .75 : 1.15;
    el.src = img("gold");
    el.style.width = `${10 * u}px`;
    layer.append(el);
    const dx = Math.cos(a) * far, dy = Math.sin(a) * far * .8;
    el.animate([
      { transform: at(x, y, .2), opacity: 1, easing: "cubic-bezier(.1,.8,.4,1)" },
      { transform: at(x + dx, y + dy, big, 150), opacity: 1, offset: .5, easing: "ease-in" },
      { transform: at(x + dx * 1.15, y + dy + 16 * u, big * .5, 300), opacity: 0 },
    ], { duration: 850 + (i % 3) * 120 }).onfinish = () => el.remove();
  }
}

/** The three violet hearts of the boss. They float over its head, and one breaks with each hit. */
export function createBossRow(el: HTMLElement, root: HTMLElement, layer: HTMLElement) {
  const marks = [...el.querySelectorAll<HTMLElement>(".heart")];
  let on = false, lost = 0, x = 0, y = 0;
  return {
    /** `clear` keeps the row away from the corner signs: left, right, and from which height on they count. */
    step(s: LevelState, dt: number, project: ((p: V3) => [number, number] | null) | undefined, high: number, u: number, calm: boolean) {
      const b = s.boss, show = !!b && (s.phase === "boss" || (s.phase === "bossOut" && s.t < 1.3));
      if (show !== on) { on = show; el.classList.toggle("on", on); if (!on) lost = 0; }
      if (!show || !b) { if (!b) marks.forEach((m) => m.classList.remove("lost")); return; }
      const fresh = x === 0, w = root.offsetWidth, h = root.offsetHeight, head = project?.([b.pos[0], b.pos[1] + high, b.pos[2]]) ?? project?.(b.pos);
      if (head) {
        const goal = [Math.max(18 * u, Math.min(w - 32 * u, head[0] * w)), Math.max(8 * u, Math.min(h * .6, head[1] * h - 7 * u))];
        // Under the corner signs when it is beside the middle.
        if (goal[0]! < 82 * u || goal[0]! > w - 32 * u) goal[1] = Math.max(goal[1]!, 29 * u);
        const k = fresh ? 1 : 1 - Math.exp(-9 * dt);
        x += (goal[0]! - x) * k; y += (goal[1]! - y) * k;
        el.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
      }
      while (lost < b.stage && lost < marks.length) {
        const m = marks[marks.length - 1 - lost++]!;
        m.classList.add("lost"); once(m, "crack");
        once(el, "blow");
        landHit(layer, x, y, u * .6, 6, calm);
      }
      if (b.stage < lost) { lost = b.stage; marks.forEach((m, i) => m.classList.toggle("lost", i >= marks.length - lost)); }
    },
  };
}
