/** Small tools for the layouts of the places. */
import type { Dir } from "../contract.ts";

/** Longitude and latitude in degrees. 0, 0 faces the arriving rocket (+z), 90 latitude is the top. */
export const at = (lon: number, lat: number): Dir => {
  const a = (lon * Math.PI) / 180, b = (lat * Math.PI) / 180;
  return [Math.sin(a) * Math.cos(b), Math.sin(b), Math.cos(a) * Math.cos(b)];
};

/**
 * Trees stand in groves with calm meadow between them. Each grove: middle, size in degrees, number, largest scale.
 * The spots follow a sunflower pattern, so a grove is dense in the middle and loose at its edge.
 */
export const grove = (lon: number, lat: number, spread: number, count: number, big: number) =>
  Array.from({ length: count }, (_, i) => {
    const r = spread * Math.sqrt((i + 0.4) / count), a = i * 2.4 + lon;
    return { dir: at(lon + (r * Math.cos(a)) / Math.cos((lat * Math.PI) / 180), lat + r * Math.sin(a)), scale: big * (1 - 0.42 * Math.sqrt(i / count) - 0.1 * (i % 2)) };
  });
