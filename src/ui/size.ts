import type { StageSize } from "./api.ts";

/** Millimetres on the 8 inch tablet that the game is made for. Its glass is 107.7 mm high. */
const TABLET_MM = 107.7;

let now: StageSize = { w: 1280, h: 800, ratio: 1, turned: false };
export const stageSize = (): StageSize => now;

/** Pointer position to stage pixels. */
export function toStage(clientX: number, clientY: number): [number, number] {
  return now.turned ? [clientY, now.h - clientX] : [clientX, clientY];
}

export function measureStage(): StageSize & { unit: number; screenUnit: number } {
  const vw = window.innerWidth, vh = window.innerHeight;
  const touch = matchMedia("(pointer: coarse)").matches;
  // An upright touch screen shows the landscape game turned. An upright window on a computer only gets narrow.
  const turned = vh > vw && touch;
  const w = turned ? vh : vw, h = turned ? vw : vh;
  now = { w, h, ratio: window.devicePixelRatio || 1, turned };
  const unit = unitFor(w, h, touch && now.ratio >= 1.8);
  // The play buttons keep their size for the thumb. The full screens must fit: 165 x 80 of these units.
  return { ...now, unit, screenUnit: Math.min(unit, w / 165, h / 80) };
}

/**
 * CSS pixels per "tablet millimetre". Hands do not grow with the screen, and they do not shrink with it:
 * a phone gets larger shares of its height, a big tablet gets smaller ones.
 */
export function unitFor(w: number, h: number, fine: boolean): number {
  const share = h / TABLET_MM;
  const least = Math.min(5.2, h / 72, w / 130);
  const most = fine && h > 640 ? 6.4 : 9;
  return Math.min(most, Math.max(least, share));
}
