/**
 * The code of the scene, the biggest part of the game. It comes after the title, in several pieces.
 * A browser remembers a piece that it did not get, and never asks for it again. Only a fresh start of the page does. The game then goes on by itself with the level that was asked for.
 */
import { get } from "../asset.ts";

export const sceneCode = () => import("../scene/index.ts");
/** Begins to load it behind the title. */
export const warmUp = (): void => { sceneCode().catch(() => undefined); };

/** A piece of code is missing, in the words of each browser. */
export const isCodeLost = (e: unknown): boolean => /dynamically imported module|importing a module script/i.test(String((e as Error)?.message));

const FRESH = "rocket-help:fresh";
/** This page is such a fresh start. */
export const isFreshStart = (): boolean => { try { return !!sessionStorage.getItem(FRESH); } catch { return false; } };
/** The level stands, or somebody went another way: the next loss may start afresh again. */
export function freshStartDone(): void { try { sessionStorage.removeItem(FRESH); } catch { /* nothing is kept */ } }

/** Loads the page anew, once, as soon as the server answers and if it is still `wanted`. False: that has not helped, so the player decides. */
export async function freshStart(wanted: () => boolean): Promise<boolean> {
  if (isFreshStart()) { freshStartDone(); return false; }
  // A new question in the address each time, so that no old copy answers instead of the server.
  await get(`${location.pathname}?alive=${Date.now()}`);
  if (!wanted()) return true;
  // Without a place to keep the mark it could go round for ever.
  try { sessionStorage.setItem(FRESH, "1"); } catch { return false; }
  location.reload();
  return true;
}
