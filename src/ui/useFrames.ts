import { useLayoutEffect, useRef } from "react";

/** Calls back once per drawn frame while the screen is there, with seconds since the last one.
    A layout effect, because its end comes together with the end of the canvas. A plain effect ends later, after one more frame. */
export function useFrames(draw: (dt: number, time: number) => void): void {
  const now = useRef(draw);
  now.current = draw;
  useLayoutEffect(() => {
    let id = 0, last = performance.now();
    const loop = (t: number) => { now.current(Math.min(.05, Math.max(0, (t - last) / 1000)), t / 1000); last = t; id = requestAnimationFrame(loop); };
    id = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(id);
  }, []);
}

/** Matches a canvas to its size on the screen. True when it changed. */
export function fitCanvas(canvas: HTMLCanvasElement, most = 2): boolean {
  const k = Math.min(most, window.devicePixelRatio || 1), w = Math.round(canvas.offsetWidth * k), h = Math.round(canvas.offsetHeight * k);
  if (canvas.width === w && canvas.height === h) return false;
  canvas.width = w; canvas.height = h;
  return true;
}
