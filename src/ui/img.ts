/** Every picture of the interface by its file name. The build gives each a name with a hash, so no old copy stays on a device. */
const files = import.meta.glob<string>("./img/*.webp", { eager: true, query: "?url&no-inline", import: "default" });

/** One clear pixel, for a picture that is not made yet. */
const NOTHING = "data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw==";

export const has = (name: string): boolean => `./img/${name}.webp` in files;
export const img = (name: string): string => files[`./img/${name}.webp`] ?? NOTHING;

const kept: HTMLImageElement[] = [];

/** Loads and unpacks pictures before they are needed, so that nothing is decoded while playing. */
export function preload(names: string[]): Promise<unknown> {
  return Promise.all(names.filter(has).map((name) => {
    const el = new Image();
    el.src = img(name);
    kept.push(el);
    return el.decode().catch(() => undefined);
  }));
}

export const PLAY_PICTURES = ["water", "water-glass", "water-fire", "fire", "slot", "small-glass", "slot-fire", "pipe3", "launch", "launch-cap",
  "knob", "heart-on", "heart-off", "gauge", "gauge-fire", "strip", "flame-strip", "flame", "flame-off", "glove", "pointer", "heart-big", "heart-boss", "gold", "caustic", "wheel", "star", "ornament", "land"];
