/** One light story per moment. ART.md in numbers. Colours are linear after three.js reads them. */
import { Color, Vector3 } from "three";
import { look } from "./shade.ts";

export type Mood = {
  sun: string; sunPower: number; sky: string; skyPower: number; bounce: string; bouncePower: number; sunFrom: [number, number, number];
  rim: string; rimPower: number; haze: string; hazePower: number; hazeSun: string; hazeSunPower: number; fog: [number, number, number];
  shade: string; light: string; grade: [number, number, number, number]; nebula: string; nebulaPower: number; dust: number; dustColor: string; glow: number;
};
export type MoodName = "climb" | "climb2" | "climb3" | "globe" | "inside" | "boss" | "party";

export const MOODS: Record<MoodName, Mood> = {
  // The eye is below the rocket and looks up, so the key light comes from behind the eye, from the left. The three parts of
  // the climb: cool blue near home, violet among the ornaments, ember light from above near the burning planet.
  climb: {
    sun: "#fff0d8", sunPower: 5.2, sunFrom: [-0.68, -0.2, 0.7], sky: "#6fb0ff", skyPower: 1.1, bounce: "#4a5ce0", bouncePower: 0.6,
    rim: "#8fc4ff", rimPower: 2.4, haze: "#2a4ab8", hazePower: 0.42, hazeSun: "#2a4ab8", hazeSunPower: 0.42, fog: [0.011, 24, 0.72],
    shade: "#eef2ff", light: "#fff8ee", grade: [1.08, 1.06, 0.34, 1.04], nebula: "#9cc4ff", nebulaPower: 0.95, dust: 1, dustColor: "#9db8ff", glow: 0.13,
  },
  climb2: {
    sun: "#ffe6c4", sunPower: 5.2, sunFrom: [-0.66, -0.16, 0.73], sky: "#c08aff", skyPower: 1.1, bounce: "#6a50d8", bouncePower: 0.62,
    rim: "#c0a8ff", rimPower: 2.4, haze: "#5a3cb4", hazePower: 0.42, hazeSun: "#5a3cb4", hazeSunPower: 0.42, fog: [0.011, 24, 0.72],
    shade: "#f2eeff", light: "#fff6e8", grade: [1.08, 1.06, 0.34, 1.04], nebula: "#f0d8ff", nebulaPower: 1, dust: 1, dustColor: "#d8b8ff", glow: 0.13,
  },
  climb3: {
    sun: "#ffd0a0", sunPower: 4.6, sunFrom: [-0.62, -0.05, 0.78], sky: "#ff8a4a", skyPower: 2.2, bounce: "#5a4cc8", bouncePower: 0.62,
    rim: "#ffb27a", rimPower: 2.6, haze: "#8a3a5a", hazePower: 0.42, hazeSun: "#a84a3a", hazeSunPower: 0.45, fog: [0.011, 24, 0.72],
    shade: "#f6eeff", light: "#fff2e2", grade: [1.08, 1.07, 0.36, 1.04], nebula: "#ffb0b8", nebulaPower: 0.95, dust: 1.2, dustColor: "#ffb070", glow: 0.14,
  },
  globe: {
    sun: "#ffd3a0", sunPower: 5.6, sunFrom: [-0.6, 0.42, 0.68], sky: "#6d86d8", skyPower: 0.85, bounce: "#a85c94", bouncePower: 0.4,
    rim: "#86b4ff", rimPower: 1.4, haze: "#2a3a86", hazePower: 0.5, hazeSun: "#c0705a", hazeSunPower: 0.6, fog: [0.02, 11, 0.6],
    shade: "#e9f0ff", light: "#fff4e4", grade: [0.98, 1.08, 0.36, 1.04], nebula: "#ffffff", nebulaPower: 0.8, dust: 0.5, dustColor: "#ffd9a8", glow: 0.13,
  },
  inside: {
    sun: "#6fd8ff", sunPower: 0, sunFrom: [0, 1, 0.2], sky: "#3a8fb0", skyPower: 0.8, bounce: "#4a3478", bouncePower: 0.8,
    rim: "#5fe0d8", rimPower: 0.7, haze: "#15505e", hazePower: 0.8, hazeSun: "#15505e", hazeSunPower: 0.8, fog: [0.03, 8, 0.8],
    shade: "#e6fbff", light: "#fff2e2", grade: [1.08, 1.02, 0.4, 1.3], nebula: "#000000", nebulaPower: 0, dust: 0.7, dustColor: "#ffb070", glow: 0.18,
  },
  boss: {
    sun: "#ff6a4a", sunPower: 3.2, sunFrom: [0.35, 0.35, -0.87], sky: "#7a6cc0", skyPower: 0.62, bounce: "#ff7a5a", bouncePower: 0.42,
    rim: "#ff8a62", rimPower: 1.8, haze: "#2a1444", hazePower: 0.6, hazeSun: "#a03a34", hazeSunPower: 0.8, fog: [0.012, 22, 0.75],
    shade: "#f0ecff", light: "#fff2ea", grade: [1.1, 1.1, 0.45, 1], nebula: "#c878b8", nebulaPower: 0.75, dust: 0.9, dustColor: "#ff9a70", glow: 0.16,
  },
  party: {
    sun: "#ffe9c4", sunPower: 4.6, sunFrom: [-0.6, 0.5, 0.62], sky: "#a8c8f0", skyPower: 0.95, bounce: "#f0a8c0", bouncePower: 0.5,
    rim: "#bcd8ff", rimPower: 1.2, haze: "#8fb3d9", hazePower: 0.42, hazeSun: "#ffe0b8", hazeSunPower: 0.7, fog: [0.018, 12, 0.6],
    shade: "#f0f6ff", light: "#fffaf0", grade: [1.1, 1.05, 0.28, 1.06], nebula: "#a8c4ff", nebulaPower: 1.5, dust: 0.9, dustColor: "#ffffff", glow: 0.12,
  },
};

/** The ice planet: polar dawn. Ivory sun, turquoise shade, and the way there gets colder and brighter instead of hot. */
export const ICE_MOODS: Record<MoodName, Mood> = {
  climb: { ...MOODS.climb, sky: "#6fc0f0", nebula: "#9ce0ee", rim: "#9cdcff" },
  climb2: { ...MOODS.climb2, sky: "#7ab8ff", bounce: "#3a62c8", rim: "#a8dcff", haze: "#2a5cae", hazeSun: "#2a5cae", nebula: "#b8f0f4", dustColor: "#c8f0ff" },
  climb3: { ...MOODS.climb3, sun: "#ffdcb4", sunPower: 5, sky: "#7ad0e8", skyPower: 1.3, bounce: "#2f6a9c", rim: "#b8f4ff", rimPower: 2.6, haze: "#2a7c96", hazeSun: "#3a8c9c", shade: "#ecfaff", nebula: "#b8fff0", nebulaPower: 1.05, dust: 1.4, dustColor: "#e8ffff" },
  globe: {
    sun: "#ffcf98", sunPower: 4.6, sunFrom: [-0.8, 0.34, 0.5], sky: "#6fb4d8", skyPower: 0.72, bounce: "#3f8fa8", bouncePower: 0.45,
    rim: "#a8ecff", rimPower: 1.3, haze: "#2a7490", hazePower: 0.55, hazeSun: "#e8a880", hazeSunPower: 0.7, fog: [0.018, 12, 0.55],
    shade: "#e8f8ff", light: "#fff4e4", grade: [1.06, 1.12, 0.34, 1.0], nebula: "#7fb0d8", nebulaPower: 0.42, dust: 0.5, dustColor: "#f4ffff", glow: 0.13,
  },
  inside: {
    sun: "#a8f0ff", sunPower: 2.6, sunFrom: [0.1, 1, 0.16], sky: "#5fd0e8", skyPower: 0.42, bounce: "#1f5a86", bouncePower: 0.5,
    rim: "#a8f4ff", rimPower: 1, haze: "#145a78", hazePower: 0.5, hazeSun: "#145a78", hazeSunPower: 0.5, fog: [0.018, 11, 0.6],
    shade: "#e6fbff", light: "#fff4e6", grade: [1.1, 1.16, 0.4, 1.06], nebula: "#000000", nebulaPower: 0, dust: 0.8, dustColor: "#d8ffff", glow: 0.18,
  },
  boss: {
    sun: "#ffe0bc", sunPower: 3.6, sunFrom: [-0.55, 0.42, 0.72], sky: "#7ac8dc", skyPower: 0.8, bounce: "#2f6a9c", bouncePower: 0.6,
    rim: "#8ff4dc", rimPower: 2.6, haze: "#12445c", hazePower: 0.7, hazeSun: "#1f6a74", hazeSunPower: 0.7, fog: [0.010, 26, 0.7],
    shade: "#e8f8ff", light: "#fff6ea", grade: [1.08, 1.1, 0.4, 1.04], nebula: "#6f9fd0", nebulaPower: 0.5, dust: 0.9, dustColor: "#e0ffff", glow: 0.15,
  },
  // Late blue dusk, so that windows, lamps and ice houses glow.
  party: {
    sun: "#ff9c86", sunPower: 1.6, sunFrom: [-0.7, 0.45, 0.55], sky: "#4f7cdc", skyPower: 0.85, bounce: "#28488f", bouncePower: 0.4,
    rim: "#8fc8ff", rimPower: 1.2, haze: "#1f3f86", hazePower: 0.5, hazeSun: "#a86a90", hazeSunPower: 0.5, fog: [0.014, 14, 0.45],
    shade: "#e6eeff", light: "#fff6ea", grade: [1.14, 1.1, 0.34, 1.04], nebula: "#7f98e0", nebulaPower: 0.55, dust: 1, dustColor: "#ffffff", glow: 0.2,
  },
};

/** The red planet: golden dusk. Gold and rust in the light, plum in the shade. */
export const RED_MOODS: Record<MoodName, Mood> = {
  climb: { ...MOODS.climb, nebula: "#ffd8c0", rim: "#b0a4ff" },
  climb2: { ...MOODS.climb2, sky: "#d88ab0", bounce: "#8a3a6a", nebula: "#ffc8a8", haze: "#6a2c5a", hazeSun: "#6a2c5a" },
  climb3: { ...MOODS.climb3, sky: "#ff9a5a", haze: "#8a3a34", hazeSun: "#c0603a", nebula: "#ffb890" },
  globe: {
    sun: "#ffbd7c", sunPower: 5.4, sunFrom: [-0.85, 0.3, 0.45], sky: "#9486a8", skyPower: 0.7, bounce: "#a8584a", bouncePower: 0.45,
    rim: "#ffb27a", rimPower: 1.2, haze: "#7a3048", hazePower: 0.55, hazeSun: "#ff9448", hazeSunPower: 0.8, fog: [0.02, 12, 0.55],
    shade: "#f4eaff", light: "#fff2e0", grade: [0.98, 1.12, 0.38, 1.0], nebula: "#d8b0e0", nebulaPower: 0.05, dust: 1, dustColor: "#ffc27a", glow: 0.15,
  },
  inside: { ...MOODS.inside, sky: "#e0b080", skyPower: 0.75, bounce: "#8a4a38", bouncePower: 0.6, rim: "#ffb060", haze: "#5a240c", hazeSun: "#5a240c", dustColor: "#ffb060" },
  boss: { ...MOODS.boss, sun: "#ffb070", sky: "#8a5ab0", rim: "#ffb070", haze: "#3a1430", hazeSun: "#b04a34" },
  // The lamps are lit: violet evening with a last red line.
  party: {
    sun: "#ff8a60", sunPower: 2, sunFrom: [-0.85, 0.3, 0.45], sky: "#6a5ad0", skyPower: 0.85, bounce: "#7a2c4a", bouncePower: 0.45,
    rim: "#ffb890", rimPower: 1.2, haze: "#3a2468", hazePower: 0.5, hazeSun: "#b8503a", hazeSunPower: 0.6, fog: [0.016, 14, 0.5],
    shade: "#efe8ff", light: "#fff4e4", grade: [1.12, 1.1, 0.34, 1.04], nebula: "#c8a0e0", nebulaPower: 0.7, dust: 1.2, dustColor: "#ffd090", glow: 0.2,
  },
};

/** The green planet: a pearl morning after rain. Warm light through clean air, and a cool green shade. */
export const GREEN_MOODS: Record<MoodName, Mood> = {
  climb: { ...MOODS.climb, sky: "#8fd8d0", nebula: "#b8f0dc", rim: "#b8f0e0" },
  climb2: { ...MOODS.climb2, sky: "#8fd0b8", bounce: "#2f7a70", rim: "#c8f4dc", haze: "#2a6a6c", hazeSun: "#2a6a6c", nebula: "#d0f8e0", dustColor: "#e0ffe8" },
  climb3: { ...MOODS.climb3, sun: "#fff0d0", sky: "#b8e0a8", skyPower: 1.4, bounce: "#2f6a4a", rim: "#e8ffd8", haze: "#4a8a70", hazeSun: "#8aa870", nebula: "#e8ffe0", dustColor: "#fff8d8" },
  globe: {
    sun: "#ffe4b8", sunPower: 4.7, sunFrom: [-0.80, 0.46, 0.38], sky: "#c4e2e0", skyPower: 0.98, bounce: "#7f9a5a", bouncePower: 0.5,
    rim: "#fff2d6", rimPower: 0.9, haze: "#b4d2c8", hazePower: 0.62, hazeSun: "#ffe0a8", hazeSunPower: 0.7, fog: [0.012, 13, 0.4],
    shade: "#ecfaf6", light: "#fffaf0", grade: [1.06, 1.1, 0.26, 1.04], nebula: "#cfe4dc", nebulaPower: 0.3, dust: 0.5, dustColor: "#fff6dc", glow: 0.13,
  },
  inside: { ...MOODS.inside, sky: "#d8c08a", bounce: "#5a7a4a", rim: "#ffd890", haze: "#3a3a1c", hazeSun: "#3a3a1c", dustColor: "#ffe0a0" },
  // The sun has come through: high over the garden it is a clear pearl morning.
  boss: {
    sun: "#ffe8c4", sunPower: 4.4, sunFrom: [-0.62, 0.50, 0.60], sky: "#bfe0d8", skyPower: 1.0, bounce: "#7fa860", bouncePower: 0.55,
    rim: "#fff4d8", rimPower: 1.5, haze: "#7fb4a8", hazePower: 0.62, hazeSun: "#e8dcb0", hazeSunPower: 0.7, fog: [0.010, 24, 0.55],
    shade: "#ecfaf6", light: "#fffaf0", grade: [1.08, 1.1, 0.32, 1.04], nebula: "#c4e8dc", nebulaPower: 2.6, dust: 0.35, dustColor: "#fff6dc", glow: 0.13,
  },
  // The lanterns are lit: a clear blue green evening.
  party: {
    sun: "#ffb080", sunPower: 2.3, sunFrom: [-0.80, 0.46, 0.38], sky: "#6a94c8", skyPower: 0.85, bounce: "#3f6a4a", bouncePower: 0.45,
    rim: "#ffe0b0", rimPower: 1.1, haze: "#3a5a80", hazePower: 0.5, hazeSun: "#e09060", hazeSunPower: 0.6, fog: [0.014, 14, 0.45],
    shade: "#e8f4ff", light: "#fff6e6", grade: [1.12, 1.08, 0.3, 1.04], nebula: "#90c0d8", nebulaPower: 0.6, dust: 1, dustColor: "#ffe0a0", glow: 0.18,
  },
};

/** The blue hour. Cool light from the whole sky, warm light only from lamps, windows and fire. */
export const ORANGE_MOODS: Record<MoodName, Mood> = {
  climb: { ...MOODS.climb, sky: "#7f9aff", nebula: "#a0b0ff" },
  climb2: { ...MOODS.climb2, sky: "#8a8cf0", bounce: "#5a4ab0", rim: "#c8c0ff", haze: "#3a3f9a", hazeSun: "#3a3f9a", nebula: "#c8c0ff", dustColor: "#ffd8a8" },
  climb3: { ...MOODS.climb3, sun: "#ffd8b0", sky: "#8a90e0", skyPower: 1.3, bounce: "#6a4a80", rim: "#ffd0a0", haze: "#4a4a90", hazeSun: "#c07a60", nebula: "#ffd8b8", dustColor: "#ffd090" },
  globe: {
    sun: "#a8c0ff", sunPower: 2.3, sunFrom: [-0.80, 0.46, 0.38], sky: "#6f92ee", skyPower: 1.15, bounce: "#3f5a9c", bouncePower: 0.55,
    rim: "#a8c8ff", rimPower: 1.7, haze: "#3a5cb8", hazePower: 0.62, hazeSun: "#c07a70", hazeSunPower: 0.6, fog: [0.016, 14, 0.5],
    shade: "#e4eaff", light: "#fff2dc", grade: [1.08, 1.08, 0.3, 1.08], nebula: "#8a9cff", nebulaPower: 0.8, dust: 0.5, dustColor: "#ffcc80", glow: 0.2,
  },
  inside: { ...MOODS.inside, sky: "#b89a90", bounce: "#8a5a40", rim: "#ffd090", haze: "#33283c", hazeSun: "#33283c", dustColor: "#ffd8a0" },
  boss: {
    sun: "#c8d4ff", sunPower: 3.3, sunFrom: [-0.62, 0.50, 0.60], sky: "#7f98ee", skyPower: 1.05, bounce: "#d08a60", bouncePower: 0.5,
    rim: "#ffc890", rimPower: 1.6, haze: "#3a56b0", hazePower: 0.6, hazeSun: "#c07a60", hazeSunPower: 0.6, fog: [0.010, 24, 0.55],
    shade: "#e8ecff", light: "#fff4e4", grade: [1.08, 1.1, 0.32, 1.06], nebula: "#a0b0ff", nebulaPower: 1.4, dust: 0.4, dustColor: "#ffd090", glow: 0.18,
  },
  party: {
    sun: "#ffc890", sunPower: 2.4, sunFrom: [-0.80, 0.46, 0.38], sky: "#8a9cf0", skyPower: 1.25, bounce: "#b07a60", bouncePower: 0.6,
    rim: "#ffe0b0", rimPower: 1.4, haze: "#4a5cb8", hazePower: 0.6, hazeSun: "#e09070", hazeSunPower: 0.6, fog: [0.014, 14, 0.45],
    shade: "#ecf0ff", light: "#fff4e0", grade: [1.12, 1.08, 0.28, 1.08], nebula: "#b0b8ff", nebulaPower: 1, dust: 1, dustColor: "#ffe0a0", glow: 0.22,
  },
};

/** The honey planet: very late gold. The sun shines through wax and honey, and the shade is plum. */
export const HONEY_MOODS: Record<MoodName, Mood> = {
  climb: { ...MOODS.climb, sky: "#a090ff", nebula: "#ffd0a0" },
  climb2: { ...MOODS.climb2, sky: "#c890e0", bounce: "#8a4a70", rim: "#ffd8a8", haze: "#5a2f80", hazeSun: "#8a4a60", nebula: "#ffd8a0", dustColor: "#ffd890" },
  climb3: { ...MOODS.climb3, sun: "#ffd890", sky: "#ffb060", skyPower: 1.7, bounce: "#7a3f70", rim: "#ffe0a0", haze: "#8a4a40", hazeSun: "#d08a40", nebula: "#ffd890", dustColor: "#ffd070" },
  globe: {
    sun: "#ffc060", sunPower: 5.0, sunFrom: [-0.62, 0.36, -0.5], sky: "#8a7cc4", skyPower: 0.85, bounce: "#b06a34", bouncePower: 0.5,
    rim: "#ffe0a0", rimPower: 1.4, haze: "#a05c48", hazePower: 0.6, hazeSun: "#f08a58", hazeSunPower: 0.8, fog: [0.014, 15, 0.45],
    shade: "#f0e2ff", light: "#fff0d0", grade: [1.0, 1.12, 0.32, 1.02], nebula: "#d89878", nebulaPower: 0.3, dust: 1.1, dustColor: "#ffd878", glow: 0.18,
  },
  // Dark enough for the fire to be the brightest thing. When it is out, dome.ts lets the evening in.
  inside: {
    sun: "#ffb850", sunPower: 1.15, sunFrom: [-0.34, 0.74, -0.58], sky: "#5f4a92", skyPower: 0.62, bounce: "#4a2848", bouncePower: 0.45,
    rim: "#d0a0ff", rimPower: 1.0, haze: "#2c1444", hazePower: 0.62, hazeSun: "#3a1a4a", hazeSunPower: 0.7, fog: [0.050, 9, 0.62],
    shade: "#eee4ff", light: "#fff0d0", grade: [1.0, 1.12, 0.36, 1.06], nebula: "#000000", nebulaPower: 0, dust: 0.9, dustColor: "#ffd890", glow: 0.17,
  },
  boss: {
    sun: "#ffc060", sunPower: 4.6, sunFrom: [-0.62, 0.42, 0.40], sky: "#9a8ad0", skyPower: 0.95, bounce: "#c07838", bouncePower: 0.55,
    rim: "#ffe0a0", rimPower: 1.9, haze: "#9a5a50", hazePower: 0.6, hazeSun: "#ffb050", hazeSunPower: 0.8, fog: [0.010, 26, 0.55],
    shade: "#f0e4ff", light: "#fff2d8", grade: [1.04, 1.1, 0.34, 1.04], nebula: "#ffc890", nebulaPower: 1, dust: 0.9, dustColor: "#ffd878", glow: 0.17,
  },
  // The flowers are lamps now, and the sun lies on the horizon.
  party: {
    sun: "#ffb050", sunPower: 4.2, sunFrom: [-0.62, 0.36, -0.5], sky: "#9a80cc", skyPower: 1.0, bounce: "#a86048", bouncePower: 0.55,
    rim: "#ffd8a0", rimPower: 1.3, haze: "#6a4a90", hazePower: 0.55, hazeSun: "#f09860", hazeSunPower: 0.7, fog: [0.014, 14, 0.45],
    shade: "#eee4ff", light: "#fff2dc", grade: [1.08, 1.08, 0.3, 1.08], nebula: "#d0a0e0", nebulaPower: 0.7, dust: 1.2, dustColor: "#ffe090", glow: 0.22,
  },
};

/** The vegetable planet: clear white noon light, blue sky light, a little green from below. Climb, hall and arena are first guesses. */
export const FARM_MOODS: Record<MoodName, Mood> = {
  climb: { ...MOODS.climb, sky: "#78b8f0", nebula: "#c0e0ff" },
  climb2: { ...MOODS.climb2, sky: "#70a8e8", bounce: "#3a6a5a", rim: "#d0e8ff", haze: "#2a5a90", hazeSun: "#4a80a8", nebula: "#c8e8ff", dustColor: "#d8f0c0" },
  climb3: { ...MOODS.climb3, sun: "#ffe8c0", sky: "#80c0f0", skyPower: 1.5, bounce: "#4a7a40", rim: "#e0f0ff", haze: "#4a80b0", hazeSun: "#a0c0c0", nebula: "#d8f0ff", dustColor: "#e8f0a0" },
  globe: {
    sun: "#fff2d8", sunPower: 4.3, sunFrom: [-0.42, 0.80, 0.44], sky: "#6cb0f4", skyPower: 0.92, bounce: "#7c9a4c", bouncePower: 0.42,
    rim: "#e8f4ff", rimPower: 1.2, haze: "#7ab4e4", hazePower: 0.62, hazeSun: "#b8dcf4", hazeSunPower: 0.7, fog: [0.010, 16, 0.34],
    shade: "#e6eeff", light: "#fffaf0", grade: [1.12, 1.08, 0.18, 1.04], nebula: "#d0e8ff", nebulaPower: 0.3, dust: 0.4, dustColor: "#fff4c8", glow: 0.10,
  },
  inside: {
    sun: "#fff0d0", sunPower: 3.8, sunFrom: [-0.42, 0.80, 0.44], sky: "#80b8f0", skyPower: 0.92, bounce: "#7c9a4c", bouncePower: 0.5,
    rim: "#e8f4ff", rimPower: 1.0, haze: "#3a7a98", hazePower: 0.4, hazeSun: "#a0c8b0", hazeSunPower: 0.4, fog: [0.009, 18, 0.26],
    shade: "#e6f0f4", light: "#fffaf0", grade: [1.14, 1.10, 0.26, 1.02], nebula: "#000000", nebulaPower: 0, dust: 0.6, dustColor: "#fff4c8", glow: 0.12,
  },
  boss: {
    sun: "#fff0d0", sunPower: 4.5, sunFrom: [-0.46, 0.74, 0.50], sky: "#7cb4f4", skyPower: 0.82, bounce: "#9a9a5c", bouncePower: 0.5,
    rim: "#eaf6ff", rimPower: 1.5, haze: "#6aa8dc", hazePower: 0.45, hazeSun: "#c8dcd8", hazeSunPower: 0.4, fog: [0.005, 42, 0.30],
    shade: "#e6eeff", light: "#fffaf0", grade: [1.14, 1.12, 0.26, 1.0], nebula: "#d0e8ff", nebulaPower: 0.2, dust: 0.4, dustColor: "#fff4c8", glow: 0.10,
  },
  party: {
    sun: "#ffdc98", sunPower: 4.9, sunFrom: [-0.42, 0.80, 0.44], sky: "#80b4f0", skyPower: 0.86, bounce: "#a89a58", bouncePower: 0.5,
    rim: "#fff0d0", rimPower: 1.3, haze: "#78b0e0", hazePower: 0.45, hazeSun: "#f0dca8", hazeSunPower: 0.5, fog: [0.008, 20, 0.26],
    shade: "#e8eeff", light: "#fff6e0", grade: [1.16, 1.12, 0.22, 1.02], nebula: "#ffe8c0", nebulaPower: 0.4, dust: 1, dustColor: "#ffe8a0", glow: 0.13,
  },
};

/** The autumn planet: a low pale gold sun behind the trees, and cool blue-green in every shade, so that fire has no rival. */
export const AUTUMN_MOODS: Record<MoodName, Mood> = {
  climb: { ...MOODS.climb, sky: "#78b8d8", nebula: "#ffc890" },
  climb2: { ...MOODS.climb2, sky: "#7ab0b8", bounce: "#6a4a3a", rim: "#ffe0b0", haze: "#2f6a70", hazeSun: "#8a6a48", nebula: "#ffd0a0", dustColor: "#ffc878" },
  climb3: { ...MOODS.climb3, sun: "#ffd098", sky: "#8ac0b8", skyPower: 1.5, bounce: "#7a4a30", rim: "#ffe0a8", haze: "#4a7a78", hazeSun: "#d8a060", nebula: "#ffd8a0", dustColor: "#ffb860" },
  globe: {
    sun: "#ffb860", sunPower: 7.0, sunFrom: [0.55, 0.36, -0.55], sky: "#78b4b4", skyPower: 0.60, bounce: "#6a5a38", bouncePower: 0.42,
    rim: "#ffd890", rimPower: 2.6, haze: "#5a9894", hazePower: 0.30, hazeSun: "#f0a050", hazeSunPower: 0.42, fog: [0.016, 14, 0.42],
    shade: "#e4f6f0", light: "#fff0d4", grade: [1.12, 1.10, 0.24, 1.06], nebula: "#d8b890", nebulaPower: 0.3, dust: 0.6, dustColor: "#ffe0a0", glow: 0.15,
  },
  inside: {
    sun: "#ffc07a", sunPower: 3.0, sunFrom: [-0.5, 0.36, -0.7], sky: "#6aa6b0", skyPower: 0.66, bounce: "#5a5a48", bouncePower: 0.45,
    rim: "#ffe2b0", rimPower: 1.2, haze: "#4f8a8c", hazePower: 0.5, hazeSun: "#e8b070", hazeSunPower: 0.7, fog: [0.030, 12, 0.7],
    shade: "#e0f4f4", light: "#fff2dc", grade: [1.04, 1.1, 0.34, 1.04], nebula: "#000000", nebulaPower: 0, dust: 0.6, dustColor: "#ffe0a0", glow: 0.16,
  },
  boss: {
    sun: "#ffc07a", sunPower: 5.0, sunFrom: [-0.76, 0.38, 0.30], sky: "#8ab4b4", skyPower: 0.8, bounce: "#8a6038", bouncePower: 0.5,
    rim: "#ffdca0", rimPower: 2.4, haze: "#d8a068", hazePower: 0.62, hazeSun: "#ffc078", hazeSunPower: 0.8, fog: [0.030, 46, 0.80],
    shade: "#e2f2f4", light: "#fff2dc", grade: [1.04, 1.1, 0.34, 1.04], nebula: "#ffd0a0", nebulaPower: 0.8, dust: 0.7, dustColor: "#ffd890", glow: 0.15,
  },
  party: {
    sun: "#ffc88c", sunPower: 4.4, sunFrom: [0.42, 0.40, -0.62], sky: "#88b4c4", skyPower: 0.85, bounce: "#6a6450", bouncePower: 0.5,
    rim: "#ffe2b0", rimPower: 1.4, haze: "#6a94a0", hazePower: 0.45, hazeSun: "#f0c080", hazeSunPower: 0.65, fog: [0.014, 14, 0.42],
    shade: "#e8f2f8", light: "#fff4e0", grade: [1.08, 1.08, 0.3, 1.06], nebula: "#e8c8a0", nebulaPower: 0.6, dust: 1, dustColor: "#ffe0a0", glow: 0.2,
  },
};

/** The race planet: a dry afternoon. The sun stands half high on the left behind the eye, gold, with long soft shadows. Dust makes everything far away pale. */
export const RACE_MOODS: Record<MoodName, Mood> = {
  climb: { ...MOODS.climb, sky: "#80b8e0", nebula: "#ffd8a0" },
  climb2: { ...MOODS.climb2, sky: "#90b4d0", bounce: "#6a4a3a", rim: "#ffe0b0", haze: "#4a5a80", hazeSun: "#8a6a50", nebula: "#ffdca8", dustColor: "#ffd890" },
  climb3: { ...MOODS.climb3, sun: "#ffd8a0", sky: "#a0c0d0", skyPower: 1.4, bounce: "#8a5a34", rim: "#ffe4b0", haze: "#8a7058", hazeSun: "#d89a58", nebula: "#ffe0b0", dustColor: "#ffc878" },
  globe: {
    sun: "#ffd9a8", sunPower: 6.2, sunFrom: [-0.72, 0.05, 0.60], sky: "#5f8fe6", skyPower: 0.98, bounce: "#9a7a60", bouncePower: 0.42,
    rim: "#ffeccc", rimPower: 1.9, haze: "#b8b4b0", hazePower: 0.62, hazeSun: "#ffe0b4", hazeSunPower: 0.86, fog: [0.024, 16, 0.56],
    shade: "#dfe8ff", light: "#fff6e8", grade: [1.04, 1.16, 0.24, 1.04], nebula: "#e8d0a8", nebulaPower: 0.3, dust: 0.8, dustColor: "#ffe0a0", glow: 0.14,
  },
  inside: { ...MOODS.inside },
  boss: {
    sun: "#ffd9a8", sunPower: 6.0, sunFrom: [-0.62, 0.50, 0.52], sky: "#5f8fe6", skyPower: 0.98, bounce: "#9a7a60", bouncePower: 0.45,
    rim: "#ffeccc", rimPower: 2.0, haze: "#b8b4b0", hazePower: 0.5, hazeSun: "#ffe0b4", hazeSunPower: 0.7, fog: [0.006, 60, 0.50],
    shade: "#dfe8ff", light: "#fff6e8", grade: [1.04, 1.16, 0.26, 1.04], nebula: "#ffe0b0", nebulaPower: 0.7, dust: 0.8, dustColor: "#ffe0a0", glow: 0.14,
  },
  party: {
    sun: "#ffd0a0", sunPower: 5.6, sunFrom: [-0.42, 0.42, 0.62], sky: "#6a88e0", skyPower: 0.95, bounce: "#9a7468", bouncePower: 0.45,
    rim: "#ffe8d0", rimPower: 1.7, haze: "#b8a8b4", hazePower: 0.55, hazeSun: "#ffd4a8", hazeSunPower: 0.75, fog: [0.020, 15, 0.48],
    shade: "#e4e6ff", light: "#fff4e8", grade: [1.06, 1.12, 0.26, 1.05], nebula: "#f0d0b0", nebulaPower: 0.6, dust: 1, dustColor: "#ffe0a0", glow: 0.19,
  },
};

/** The sea planet: pale full moon, milky light blue. Never navy. */
export const SEA_MOODS: Record<MoodName, Mood> = {
  climb: { ...MOODS.climb, sky: "#80c8f8", nebula: "#a8dcff" },
  climb2: { ...MOODS.climb2, sky: "#88c0f8", bounce: "#3f74c8", rim: "#c0e4ff", haze: "#3a78b8", hazeSun: "#3a78b8", nebula: "#c0e8ff", dustColor: "#d8f0ff" },
  climb3: { ...MOODS.climb3, sun: "#f4f8ff", sunPower: 4.6, sky: "#8cd0f8", skyPower: 1.4, bounce: "#3f7cb0", rim: "#d8f0ff", rimPower: 2.4, haze: "#5a9cc8", hazePower: 0.5, hazeSun: "#6aaccc", shade: "#eef8ff", nebula: "#c8ecff", dustColor: "#e8f8ff" },
  globe: {
    sun: "#dcebff", sunPower: 3.3, sunFrom: [-0.2, 0.40, -0.75], sky: "#6a9ae0", skyPower: 0.50, bounce: "#3a7ca4", bouncePower: 0.32,
    rim: "#d4f0ff", rimPower: 1.5, haze: "#5c94cc", hazePower: 0.30, hazeSun: "#98c8ec", hazeSunPower: 0.50, fog: [0.012, 16, 0.40],
    shade: "#eaf5ff", light: "#fffaf0", grade: [1.08, 1.18, 0.30, 1.0], nebula: "#a8d0ec", nebulaPower: 0.3, dust: 0.45, dustColor: "#e4f6ff", glow: 0.15,
  },
  inside: {
    sun: "#e6f2ff", sunPower: 2.2, sunFrom: [-0.34, 0.74, -0.58], sky: "#6aa4cc", skyPower: 0.8, bounce: "#4a7c98", bouncePower: 0.5,
    rim: "#d4f0ff", rimPower: 1.2, haze: "#6ca8cc", hazePower: 0.6, hazeSun: "#a0d0e6", hazeSunPower: 0.7, fog: [0.045, 9, 0.75],
    shade: "#eaf5ff", light: "#fff4e0", grade: [1.06, 1.1, 0.34, 1.04], nebula: "#000000", nebulaPower: 0, dust: 0.6, dustColor: "#ffe0b0", glow: 0.17,
  },
  boss: {
    sun: "#ffe2bc", sunPower: 3.9, sunFrom: [-0.72, 0.34, 0.54], sky: "#7aa8e8", skyPower: 0.66, bounce: "#3f84ac", bouncePower: 0.50,
    rim: "#d4f0ff", rimPower: 2.4, haze: "#5c94cc", hazePower: 0.16, hazeSun: "#8cc0e8", hazeSunPower: 0.20, fog: [0.022, 33, 0.62],
    shade: "#e6f3ff", light: "#fff4e2", grade: [1.06, 1.08, 0.34, 1.0], nebula: "#a8d0ec", nebulaPower: 0.1, dust: 0.4, dustColor: "#e4f6ff", glow: 0.15,
  },
  party: {
    sun: "#f4f6ff", sunPower: 4.6, sunFrom: [-0.2, 0.40, -0.75], sky: "#8cc4f0", skyPower: 0.95, bounce: "#7a98c0", bouncePower: 0.55,
    rim: "#ffe8d0", rimPower: 1.4, haze: "#88bce0", hazePower: 0.5, hazeSun: "#f0d8d0", hazeSunPower: 0.7, fog: [0.012, 16, 0.35],
    shade: "#f0f4ff", light: "#fff6ea", grade: [1.12, 1.08, 0.28, 1.04], nebula: "#c8e0ff", nebulaPower: 0.7, dust: 1.0, dustColor: "#fff0c8", glow: 0.18,
  },
};

type Live = { uTint: { value: Color }; uDust: { value: number }; uDustColor: { value: Color } };
const to = new Color(), from = new Color(), v = new Vector3();
const mix = (out: Color, a: string, ka: number, b: string, kb: number, t: number) => out.copy(from.set(a).multiplyScalar(ka)).lerp(to.set(b).multiplyScalar(kb), t);
const num = (a: number, b: number, t: number) => a + (b - a) * t;

/** Writes the mood between a and b into the shared values. The globe's own light for the party goes in the second set. */
export function applyMood(a: Mood, b: Mood, t: number, space: Live, after: Mood | null): number {
  mix(look.uSunColor.value, a.sun, a.sunPower, b.sun, b.sunPower, after ? 0 : t); mix(look.uSky.value, a.sky, a.skyPower, b.sky, b.skyPower, after ? 0 : t); mix(look.uBounce.value, a.bounce, a.bouncePower, b.bounce, b.bouncePower, after ? 0 : t);
  const p = after ?? b;
  look.uSunColor2.value.set(p.sun).multiplyScalar(p.sunPower); look.uSky2.value.set(p.sky).multiplyScalar(p.skyPower); look.uBounce2.value.set(p.bounce).multiplyScalar(p.bouncePower);
  look.uSun.value.set(...a.sunFrom).lerp(v.set(...b.sunFrom), t).normalize();
  mix(look.uRimColor.value, a.rim, a.rimPower, b.rim, b.rimPower, t); mix(look.uHazeColor.value, a.haze, a.hazePower, b.haze, b.hazePower, t); mix(look.uHazeSun.value, a.hazeSun, a.hazeSunPower, b.hazeSun, b.hazeSunPower, t);
  look.uHaze.value.set(num(a.fog[0], b.fog[0], t), num(a.fog[1], b.fog[1], t), num(a.fog[2], b.fog[2], t));
  mix(look.uShadeTint.value, a.shade, 1, b.shade, 1, t); mix(look.uLightTint.value, a.light, 1, b.light, 1, t);
  look.uGrade.value.set(num(a.grade[0], b.grade[0], t), num(a.grade[1], b.grade[1], t), num(a.grade[2], b.grade[2], t), num(a.grade[3], b.grade[3], t));
  mix(space.uTint.value, a.nebula, a.nebulaPower, b.nebula, b.nebulaPower, t); mix(space.uDustColor.value, a.dustColor, 1, b.dustColor, 1, t); space.uDust.value = num(a.dust, b.dust, t);
  return num(a.glow, b.glow, t);
}

/** The last planet: night on a pink fir. Low light on purpose: the lamps and the fires make the picture. */
export const TREE_MOODS: Record<MoodName, Mood> = {
  climb: { ...MOODS.climb, nebula: "#ffc8e0" },
  climb2: { ...MOODS.climb2, nebula: "#ffc8e0", rim: "#ffc0dc" },
  climb3: { ...MOODS.climb3, sky: "#6070e0", bounce: "#a03a78", rim: "#ffb0d8", haze: "#3a2468", hazeSun: "#a05a9a", nebula: "#ffc8e0" },
  globe: {
    sun: "#c8ccff", sunPower: 1.35, sunFrom: [-0.62, 0.42, 0.52], sky: "#2c4cf0", skyPower: 0.36, bounce: "#c0408a", bouncePower: 0.12,
    rim: "#c8a8ff", rimPower: 1.0, haze: "#1c1a58", hazePower: 0.34, hazeSun: "#5a4aa0", hazeSunPower: 0.28, fog: [0.018, 14, 0.52],
    shade: "#e6e6ff", light: "#fff4ec", grade: [1.12, 1.12, 0.36, 1.08], nebula: "#b090ff", nebulaPower: 0.6, dust: 0.5, dustColor: "#ffe0c0", glow: 0.22,
  },
  // The ball: dusk under a dark ceiling, so that the one warm light on the floor is the real fire.
  inside: {
    sun: "#b8b0ff", sunPower: 0, sunFrom: [0, 1, 0.2], sky: "#4a50d0", skyPower: 0.60, bounce: "#8a3a7a", bouncePower: 0.55,
    rim: "#b8a0ff", rimPower: 1.0, haze: "#2a1c58", hazePower: 0.55, hazeSun: "#4a2a68", hazeSunPower: 0.5, fog: [0.018, 12, 0.45],
    shade: "#e6e6ff", light: "#fff2e2", grade: [1.14, 1.10, 0.40, 1.10], nebula: "#000000", nebulaPower: 0, dust: 0.7, dustColor: "#ffd0a0", glow: 0.22,
  },
  boss: {
    sun: "#ffe2cc", sunPower: 2.6, sunFrom: [-0.62, 0.46, 0.42], sky: "#4060f0", skyPower: 0.80, bounce: "#ff60a8", bouncePower: 0.30,
    rim: "#ff9ed0", rimPower: 2.0, haze: "#3a2468", hazePower: 0.5, hazeSun: "#a05a9a", hazeSunPower: 0.4, fog: [0.016, 34, 0.6],
    shade: "#e6e6ff", light: "#fff4ec", grade: [1.10, 1.12, 0.36, 1.06], nebula: "#b090ff", nebulaPower: 0.8, dust: 0.7, dustColor: "#ffe0c0", glow: 0.22,
  },
  party: {
    sun: "#ffe0c8", sunPower: 2.9, sunFrom: [-0.42, 0.42, 0.62], sky: "#5470f0", skyPower: 0.80, bounce: "#ff70a8", bouncePower: 0.32,
    rim: "#ffc0dc", rimPower: 1.6, haze: "#40306c", hazePower: 0.42, hazeSun: "#a870a0", hazeSunPower: 0.4, fog: [0.016, 15, 0.45],
    shade: "#ececff", light: "#fff2e4", grade: [1.12, 1.08, 0.30, 1.12], nebula: "#c8a8ff", nebulaPower: 0.8, dust: 0.9, dustColor: "#ffd890", glow: 0.26,
  },
};
