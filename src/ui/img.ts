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

const kept: HTMLImageElement[] = [];

/** Loads and unpacks pictures before they are needed, so that nothing is decoded while playing. */
export function preload(names: string[]): Promise<unknown> {
  return Promise.all(names.filter(has).map((name) => {
    const el = new Image(), url = img(name);
    el.src = url;
    kept.push(el);
    // A lost picture is asked for twice more. After that the game goes on without it.
    const again = (left: number): Promise<unknown> => el.decode().catch(() => left ? new Promise((r) => setTimeout(r, 1500)).then(() => { el.src = ""; el.src = url; return again(left - 1); }) : undefined);
    return again(2);
  }));
}

export const PLAY_PICTURES = ["water", "water-glass", "water-fire", "fire", "slot", "small-glass", "slot-fire", "pipe3", "launch", "launch-cap",
  "button-pause", "heart-on", "heart-off", "gauge", "gauge-fire", "strip", "flame-strip", "flame", "flame-off", "glove", "pointer", "heart-big", "heart-boss", "gold", "caustic", "wheel", "star", "ornament", "land", "tool-wheel", "tool-star", "tool-ornament", "tool-land", "port", "button-done", "gift", "kid"];
