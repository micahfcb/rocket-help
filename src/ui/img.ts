import { hurry, wait } from "../asset.ts";

/** Every picture of the interface by its file name. The build gives each a name with a hash, so no old copy stays on a device. */
const files = import.meta.glob<string>("./img/*.webp", { eager: true, query: "?url&no-inline", import: "default" });

/** The same pictures twice as large, for those that are seen large. */
const larger = import.meta.glob<string>("./img/sharp/*.webp", { eager: true, query: "?url&no-inline", import: "default" });

/** The small ones fit a screen of 800 real pixels in height, such as the 8 inch tablet. */
const sharp = Math.min(innerWidth, innerHeight) * devicePixelRatio > 960;

/** One clear pixel, for a picture that is not made yet. */
const NOTHING = "data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw==";

/** All pictures whose names start like this. */
export const named = (start: string): string[] => Object.keys(files).map((f) => f.slice(6, -5)).filter((n) => n.startsWith(start));
export const has = (name: string): boolean => `./img/${name}.webp` in files;
export const img = (name: string): string => (sharp && larger[`./img/sharp/${name}.webp`]) || files[`./img/${name}.webp`] || NOTHING;

/** Milliseconds until a lost picture is asked for again. The last one stays. */
const AGAIN = [400, 1200, 3000, 6000, 10000], MOST = 40;
const tries = new WeakMap<HTMLImageElement, number>();

/** A picture did not come. It is hidden, so that nobody sees the mark of a broken picture, and asked for again until it is there. */
function lost(el: HTMLImageElement): void {
  const url = el.src, n = tries.get(el) ?? 0;
  if (!url || url.startsWith("data:") || n >= MOST) return;
  el.dataset.lost = ""; tries.set(el, n + 1);
  void wait(AGAIN[Math.min(n, AGAIN.length - 1)]!).then(() => {
    if (el.src !== url) return; // it shows something else now
    el.removeAttribute("src"); el.src = url;
  });
}
function here(el: HTMLImageElement): void { if (el.src) { tries.delete(el); delete el.dataset.lost; } }

/** One rule for every picture of the page, also for those that get another picture while playing. Call it once, before the first screen. */
export function watchPictures(): void {
  const on = (f: (el: HTMLImageElement) => void) => (e: Event) => { if (e.target instanceof HTMLImageElement) f(e.target); };
  document.addEventListener("error", on(lost), true); document.addEventListener("load", on(here), true);
  addEventListener("online", hurry);
}

/** A picture that is drawn on a canvas, or that comes into the page later. The same rule holds for it. */
export function picture(url: string): HTMLImageElement {
  const el = new Image();
  // In the page it is watched like all others.
  el.onerror = () => { if (!el.isConnected) lost(el); }; el.onload = () => { if (!el.isConnected) here(el); };
  el.src = url;
  return el;
}

const kept = new Map<string, HTMLImageElement>();
/** Loads and unpacks pictures before they are needed, so that nothing is decoded while playing. */
export function preload(names: string[]): void {
  for (const url of new Set(names.filter(has).map(img))) if (!kept.has(url)) { const el = picture(url); kept.set(url, el); el.addEventListener("load", () => { el.decode().catch(() => undefined); }); }
}

/** The pictures that the style sheets draw, each as a variable of the page. A browser never asks again for one of those, so after a loss it gets a new address. */
const DRAWN = ["plate", "strip", "stars", "button-done", "rocket5", "caustic"];
export function watchBackgrounds(): void {
  for (const name of DRAWN) {
    const url = img(name), el = picture(url), use = (address: string) => document.documentElement.style.setProperty(`--${name}`, `url("${address}")`); let failed = false;
    if (url !== files[`./img/${name}.webp`]) use(url);
    el.addEventListener("error", () => { failed = true; });
    el.addEventListener("load", () => { if (failed) use(`${el.src}#again`); });
    kept.set(`drawn ${name}`, el);
  }
}

/** The loading page needs these when the server is gone. */
export const LOADING_PICTURES = ["launch", "button-play", "cap-again", "button-map"];
export const PLAY_PICTURES = ["water", "water-glass", "water-fire", "fire", "slot", "small-glass", "slot-fire", "pipe3", "launch", "launch-cap",
  "button-pause", "heart-on", "heart-off", "gauge", "gauge-fire", "strip", "flame-strip", "flame", "flame-off", "glove", "pointer", "heart-big", "heart-boss", "gold", "caustic", "wheel", "star", "ornament", "land", "tool-wheel", "tool-star", "tool-ornament", "tool-land", "port", "button-done", "gift", "kid"];
