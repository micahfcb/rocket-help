import { picture } from "../img.ts";

/** Plays a named CSS motion once, also when it is already running. */
export function once(el: HTMLElement, name: string): void {
  el.classList.remove(name);
  void el.offsetWidth;
  el.classList.add(name);
  el.addEventListener("animationend", () => el.classList.remove(name), { once: true });
}

/** Where an element's middle is inside the stage, whatever way the stage is turned. */
export function centerIn(el: HTMLElement, root: HTMLElement): [number, number] {
  let x = el.offsetWidth / 2, y = el.offsetHeight / 2, n: HTMLElement | null = el;
  while (n && n !== root) { x += n.offsetLeft; y += n.offsetTop; n = n.offsetParent as HTMLElement | null; }
  return [x, y];
}

/** A found thing grows large in the middle, so that everybody sees what it is, and flies into its button. A lost one drifts away. */
export function fly(layer: HTMLElement, src: string, from: [number, number] | null | "away", socket: HTMLElement, root: HTMLElement): void {
  const [x, y] = centerIn(socket, root), el = picture(src);
  el.style.width = `${socket.offsetWidth * .72}px`;
  layer.append(el);
  const at = (px: number, py: number, scale: number, turn: number) => `translate(${px}px, ${py}px) translate(-50%, -50%) scale(${scale}) rotate(${turn}deg)`;
  const frames = from === "away"
    ? [{ transform: at(x, y, 1, 0), opacity: 1 }, { transform: at(x - root.offsetWidth * .08, y - root.offsetHeight * .22, 1.25, -40), opacity: 1, offset: .6 }, { transform: at(x - root.offsetWidth * .13, y - root.offsetHeight * .36, .8, -80), opacity: 0 }]
    : [{ transform: at(...(from ?? [root.offsetWidth * .5, root.offsetHeight * .5]), 2, -30), opacity: 1 }, { transform: at(root.offsetWidth * .5 + (x - root.offsetWidth * .5) * .25, root.offsetHeight * .36, 3, 0), opacity: 1, offset: .45 }, { transform: at(x, y, 1, 0), opacity: 1 }];
  const run = el.animate(frames, { duration: from === "away" ? 900 : 760, easing: from === "away" ? "ease-out" : "ease-in-out" });
  run.onfinish = () => el.remove();
}
