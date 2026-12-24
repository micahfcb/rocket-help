/**
 * Sound and music of the game. See README.md for the parts, and for adding a place or a boss.
 * Nothing sounds before unlock().
 */
import type { AudioApi, BossId, Look, PlaceId } from "../contract.ts";
import { load, type Bank, type Loaded } from "./bank.ts";
import { game } from "./banks/game.ts";
import { music } from "./banks/music.ts";
import { boot } from "./bosses/boot.ts";
import { glove } from "./bosses/glove.ts";
import { light } from "./bosses/light.ts";
import { pot } from "./bosses/pot.ts";
import { clock } from "./bosses/clock.ts";
import { egg } from "./bosses/egg.ts";
import { Director } from "./director.ts";
import type { BossSound, PlaceSound } from "./kinds.ts";
import { hose } from "./bosses/hose.ts";
import { letters } from "./bosses/letters.ts";
import { teeth } from "./bosses/teeth.ts";
import { umbrella } from "./bosses/umbrella.ts";
import { unicorn } from "./bosses/unicorn.ts";
import { autumn } from "./places/autumn.ts";
import { farm } from "./places/farm.ts";
import { green } from "./places/green.ts";
import { honey } from "./places/honey.ts";
import { ice } from "./places/ice.ts";
import { orange } from "./places/orange.ts";
import { pink } from "./places/pink.ts";
import { race } from "./places/race.ts";
import { red } from "./places/red.ts";
import { sea } from "./places/sea.ts";
import { tree } from "./places/tree.ts";

/** A finished place or boss is one line here. */
const PLACES: Partial<Record<PlaceId, PlaceSound>> = { pink, ice, red, green, orange, honey, sea, autumn, farm, race, tree };
const BOSSES: Partial<Record<BossId, BossSound>> = { egg, letters, unicorn, hose, teeth, clock, umbrella, boot, pot, light, glove };

export function createAudio(): AudioApi & { ui(sound: Parameters<AudioApi["ui"]>[0] | Look): void; readonly director: Director | null } {
  let ctx: AudioContext | null = null, director: Director | null = null, timer = 0, turn = 0, spoken = 0;
  let musicOn = true, effectsOn = true, wanted: [PlaceId, BossId] | null = null;
  const banks = new Map<string, Promise<Loaded | null>>();

  /** A missing file makes the game silent, and never stops it. */
  const get = (bank: Bank) => {
    let b = banks.get(bank.file);
    if (!b) {
      b = load(bank).catch((e) => { console.warn("Sound file is missing", bank.file, e); banks.delete(bank.file); return null; });
      banks.set(bank.file, b);
    }
    return b.then((l) => { if (l && director && !director.voices.has(bank.file)) director.voices.add(l); });
  };
  const ready = () => Promise.all([get(game), get(music)]);

  const special = (): Bank[] => {
    if (!wanted) return [];
    return [PLACES[wanted[0]]?.bank, BOSSES[wanted[1]]?.bank].filter((b) => b !== undefined);
  };
  /** Only the sounds of this place and this boss stay in memory. */
  const prepare = async (place: PlaceId, boss: BossId) => {
    wanted = [place, boss];
    const keep = new Set(["game", "music", ...special().map((b) => b.file)]);
    for (const file of banks.keys()) if (!keep.has(file)) { banks.delete(file); director?.voices.drop(file); }
    if (director) { director.place = PLACES[place] ?? null; director.boss = BOSSES[boss] ?? null; }
    await Promise.all([ready(), ...special().map(get)]);
  };

  const wake = () => { if (ctx && ctx.state !== "running" && !document.hidden) void ctx.resume().catch(() => {}); };

  return {
    get director() { return director; },
    unlock() {
      if (ctx) { wake(); return; }
      // The silent switch of an iPhone mutes web sound, unless the page says that it plays media.
      const session = (navigator as Navigator & { audioSession?: { type: string } }).audioSession;
      if (session) session.type = "playback";
      ctx = new AudioContext({ latencyHint: "interactive" });
      director = new Director(ctx);
      director.mixer.setMusic(musicOn); director.mixer.setEffects(effectsOn);
      void (wanted ? prepare(...wanted) : ready());
      wake();
      timer = window.setInterval(() => {
        if (ctx?.state !== "running" || !director) return;
        // The screens speak with the voice of the browser. It is outside of the mixer, so the music steps back for it here.
        if (++turn % 4 === 0) { spoken = "speechSynthesis" in window && speechSynthesis.speaking ? spoken + 1 : 0; if (spoken && spoken < 80) director.talk(); } // some browsers forget to say that a line is over
        director.tick();
      }, 25);
      // After a call or another app the output may sleep. It wakes with the page, or with the next touch.
      document.addEventListener("visibilitychange", () => { if (document.hidden) void ctx?.suspend(); else wake(); });
      window.addEventListener("pointerdown", wake, { passive: true });
      if (import.meta.hot) import.meta.hot.dispose(() => { clearInterval(timer); void ctx?.close(); });
    },
    prepare,
    update(state, dt, levels) { if (ctx?.state === "running") director?.update(state, dt, levels); },
    event(ev, state) { if (ctx?.state === "running") director?.event(ev, state); },
    ui(sound: Parameters<AudioApi["ui"]>[0] | Look) { if (ctx) { wake(); director?.ui(sound); } },
    setMusic(on) { musicOn = on; director?.mixer.setMusic(on); },
    setEffects(on) { effectsOn = on; director?.mixer.setEffects(on); },
  };
}
