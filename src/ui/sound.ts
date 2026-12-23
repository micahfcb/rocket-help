import type { UiSound } from "./api.ts";

let play: (sound: UiSound) => void = () => {};
export const connectSound = (fn: (sound: UiSound) => void): void => { play = fn; };
export const uiSound = (sound: UiSound): void => play(sound);
