import type { Found, Hint } from "../contract.ts";

/** Short. The hand shows the same thing, so nothing is lost without a voice. */
export const HINT_LINES: Record<Hint, string> = {
  steer: "Point where to fly!", launch: "Hold, then let go!", water: "Hold to spray!", root: "Aim down low!", refill: "Let go. It fills!",
  smoke: "The fire is hiding in the cave!", goIn: "Tap the cave!", pickup: "Tap it to catch it!", slot: "Throw it now!", dodge: "Hide behind a rock!", give: "Tap a kid!",
};
/** Said when it flies into its button. */
export const NAMES: Record<Found, string> = { wheel: "Wheel!", star: "Star!", ornament: "Ball!", land: "Rock!" };

/** The voice belongs to the sound effects. The stage passes the switch on. */
let allowed = true;
export function allowVoice(on: boolean): void { allowed = on; if (!on) hush(); }

let lastAt = -1e9, lastLine = "";

/** Only voices that are installed on the device. Text never goes to a server. */
export function speak(line: string, again = 8000): void {
  if (!allowed || !("speechSynthesis" in window)) return;
  const voice = speechSynthesis.getVoices().filter((v) => v.localService && v.lang.startsWith("en"))
    .sort((a, b) => Number(b.default) - Number(a.default))[0];
  const now = performance.now();
  if (!voice || (line === lastLine && now - lastAt < again)) return;
  lastAt = now; lastLine = line;
  speechSynthesis.cancel();
  const say = new SpeechSynthesisUtterance(line);
  say.voice = voice; say.lang = voice.lang; say.rate = .98; say.pitch = 1.08;
  speechSynthesis.speak(say);
}

export function hush(): void { if ("speechSynthesis" in window) speechSynthesis.cancel(); }
