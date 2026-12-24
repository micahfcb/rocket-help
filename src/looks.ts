/**
 * The looks that the children give once every power is there: three kinds of water and three trails.
 * One place for their colours and shapes. The game (src/scene/fx), the gift films and the rocket page all draw from here.
 */
import type { Look, TrailLook, WaterLook } from "./contract.ts";

/** The small bits of a look. star: five points. bubble: a thin ring with a white glint. stick: a short bar with round ends. */
export type BitShape = "drop" | "glint" | "star" | "bubble" | "stick";

export type LookStyle = {
  kind: "water" | "trail";
  name: string;
  /** In the order in which they show. CSS colours. */
  colors: readonly string[];
  /** What flies: the drops of a water, the bits of a trail. */
  bits: BitShape;
  /** How the colours lie in the water. bands: side by side along the jet, first colour on top. glitter: they sparkle in clear blue water. swirl: slanted stripes that turn around the jet. */
  paint?: "bands" | "glitter" | "swirl";
};

/** Plain water: the body, the light on it, the dark edge. */
export const CLEAR_WATER = { body: "#38a8f0", light: "#e8f8ff", edge: "#1450a8" } as const;

export const WATER_LOOKS: Record<WaterLook, LookStyle> = {
  rainbow: { kind: "water", name: "Rainbow water", colors: ["#ff3b4e", "#ff9620", "#ffe03a", "#3ed45c", "#2ea2ff", "#a052f0"], bits: "drop", paint: "bands" },
  gold: { kind: "water", name: "Gold water", colors: ["#ffb900", "#fff0a8", "#ff9f1a"], bits: "glint", paint: "glitter" },
  candy: { kind: "water", name: "Candy water", colors: ["#ff4f9a", "#fff4f8", "#ff9ccb"], bits: "drop", paint: "swirl" },
};

export const TRAIL_LOOKS: Record<TrailLook, LookStyle> = {
  stars: { kind: "trail", name: "Star trail", colors: ["#ffd23c", "#fff8e0", "#6cc4ff", "#ffd23c", "#ff8cc8"], bits: "star" },
  bubbles: { kind: "trail", name: "Bubble trail", colors: ["#8adcff", "#ffa0e2", "#98f5cc", "#c4aaff"], bits: "bubble" },
  sprinkles: { kind: "trail", name: "Sprinkle trail", colors: ["#ff4f8b", "#ffd23a", "#35c8f5", "#5ad85a", "#ffffff", "#a86af0"], bits: "stick" },
};

export const LOOK_STYLES: Record<Look, LookStyle> = { ...WATER_LOOKS, ...TRAIL_LOOKS };
