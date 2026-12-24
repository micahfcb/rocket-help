/** The flow: title, level, result or loss, map. One screen on top of the picture at most. */
import { useCallback, useEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import type { AudioApi, Level, LevelSetup, Phase, PlaceId, SceneApi, Tier } from "./contract.ts";
import { hurry, lastArrival } from "./asset.ts";
import { createBack } from "./game/back.ts";
import { createBuilder, type Builder } from "./game/builder.ts";
import { freshStart, freshStartDone, isCodeLost, isFreshStart } from "./game/code.ts";
import { createFlight, type Flight, type View } from "./game/flight.ts";
import { createControls, type Controls } from "./game/input.ts";
import { createLoop, type Loop } from "./game/loop.ts";
import { afterWear, loadProgress, mapAt, saveProgress, setupFor, stops, type Progress } from "./game/progress.ts";
import { firstTier, lowerTier } from "./game/tier.ts";
import { Gift, Hud, Loading, Loss, Pause, Result, Rockets, SettingsScreen, SolarMap, Stage, Title } from "./game/screens.ts";
import { createLevel } from "./sim/level.ts";
import { openForTests, placeRules } from "./sim/places.ts";
import { connectSound } from "./ui/index.ts";
import { noButtons, type HudHandle, type StageSize } from "./ui/api.ts";

export type AppProps = {
  makeScene(canvas: HTMLCanvasElement, options: { tier: Tier }): Promise<SceneApi> | SceneApi;
  makeAudio(): AudioApi;
};

/** Only on the development server: ?place=ice opens a place that is written and not published yet, and the title leads there. */
const TRY = import.meta.env.DEV ? (new URLSearchParams(location.search).get("place") as PlaceId | null) : null;
if (TRY) openForTests(TRY);

/** Milliseconds without any sign of the server or the builder. Then the loading page offers a way on. */
const QUIET = 12000;

export function App({ makeScene, makeAudio }: AppProps) {
  const canvas = useRef<HTMLCanvasElement>(null), hud = useRef<HudHandle>(null), size = useRef<StageSize>(null);
  const buttons = useRef(noButtons()).current;
  const [progress, setProgress] = useState(loadProgress), now = useRef(progress);
  const [view, setView] = useState<View>({ at: "title" });
  const [sheet, setSheet] = useState<"rockets" | "settings" | null>(null);
  const audio = useRef<AudioApi>(null);
  if (!audio.current) { const a = (audio.current = makeAudio()); connectSound((s) => a.ui(s)); }
  const game = useRef<{ tier: Tier; controls: Controls | null; loop: Loop | null; level: Level | null; flight: Flight | null; place: PlaceId; wait: number; /** When the builder last came on. */ sign: number; /** The last thing that needed a picture, to ask for it once more. */ again(): void }>(
    { tier: firstTier(), controls: null, loop: null, level: null, flight: null, place: "pink", wait: 0, sign: 0, again() {} }).current;
  const building = useRef<Builder>(null);
  const builder = (building.current ??= createBuilder(async () => makeScene(canvas.current!, { tier: game.tier }), (scene) => {
    const s = size.current!, { settings } = now.current;
    scene.resize(s.w, s.h, s.ratio); scene.setCalm(settings.calm); scene.setSide?.(settings.side); scene.setTier(game.tier);
  }));
  /** The graphics card has lost the picture, and it does not stand again yet. */
  const [dark, setDark] = useState(false);
  const slow = useRef(false);

  const keep = useCallback((next: Progress) => { now.current = next; setProgress(next); saveProgress(next); }, []);

  const keyOf = useCallback((s: LevelSetup) => `${s.place} ${s.rocket} ${game.tier}`, [game]);
  /** Until the picture of a level stands, the loading page shows. False: it cannot be built now, or somebody went another way meanwhile. `again` is the big button of that page. */
  const ready = useCallback(async (setup: LevelSetup, again: () => void): Promise<boolean> => {
    if (builder.stands(keyOf(setup))) return true;
    game.again = again; game.sign = performance.now();
    setView({ at: "loading", progress: 0 });
    try {
      const stands = await builder.build(keyOf(setup), setup, (progress) => { game.sign = performance.now(); setView((v) => (v.at === "loading" ? { at: "loading", progress } : v)); });
      if (stands) freshStartDone();
      return stands;
    } catch (e) {
      if (isCodeLost(e) && (await freshStart(() => game.again === again).catch(() => false))) return false;
      console.warn("This level could not be built", e);
      setView((v) => (v.at === "loading" ? { ...v, stuck: true, failed: true } : v));
      return false;
    }
  }, [builder, game, keyOf]);

  const start = useCallback(async (place: PlaceId) => {
    clearTimeout(game.wait);
    game.loop?.dispose(); game.loop = null;
    audio.current!.update(null, 0); // the sound leaves the last level
    game.place = place; keep({ ...now.current, last: place });
    const setup = setupFor(now.current, place, (Date.now() % 1e7) | 0), sound = audio.current!;
    // Sound never holds the picture back.
    sound.prepare(place, placeRules(place).def.boss).catch(() => undefined);
    if (!(await ready(setup, () => void start(place)))) return;
    // On the development server, ?from=arrive (or inside, bossIntro, presents) starts there.
    const from = import.meta.env.DEV ? (new URLSearchParams(location.search).get("from") as Phase | null) : null;
    const level = (game.level = createLevel(setup, from ?? "launch"));
    const flight = (game.flight = createFlight({
      level, place, loop: () => game.loop, read: () => now.current, keep, show: setView, later: (f, ms) => { game.wait = window.setTimeout(f, ms); },
    }));
    game.loop = createLoop({
      level, scene: builder.scene!, audio: sound, controls: game.controls!, hud: () => hud.current,
      onEvent(ev) {
        flight.event(ev);
        // A slower picture steps down between phases, where a hitch does not hurt.
        if (ev.e === "phase" && slow.current && ev.phase !== "boss") { slow.current = false; const t = lowerTier(game.tier); if (t !== game.tier) { game.tier = t; builder.rename(keyOf(setup)); builder.scene!.setTier(t); } }
      },
      seen: now.current.seen.includes(place), onPace: (ms) => { if (ms > 26) slow.current = true; },
    });
    flushSync(() => setView({ at: "play" }));
    game.loop.frame(0); // the first picture stands, also when somebody pauses at once
    game.loop.run(!document.hidden);
    if (document.hidden) setView({ at: "pause" });
  }, [builder, game, keep, keyOf, ready]);

  /** Pause, a window without the focus, a hidden page, or a lost picture. */
  const rest = useCallback(() => { if (game.flight?.rest(document.hidden)) hud.current?.release(); /* the sound fades by itself */ }, [game]);
  const resume = useCallback(async () => {
    if (!(await ready(game.level!.state.setup, () => void resume()))) return;
    setView({ at: "play" }); game.loop?.run(true);
  }, [game, ready]);
  /** `journey`: a planet was just saved, and the map shows all of them first. */
  const leave = useCallback((journey: boolean) => { clearTimeout(game.wait); builder.cancel(); game.again = () => {}; freshStartDone(); game.loop?.dispose(); game.loop = null; setView({ at: "map", journey }); }, [builder, game]);
  const toMap = useCallback(() => leave(false), [leave]);
  /** The big button of the loading page. What is still on its way is asked for at once. What has failed begins again. */
  const tryAgain = () => {
    if (view.at !== "loading") return;
    game.sign = performance.now(); hurry();
    if (builder.lost) { const asked = game.again; void freshStart(() => game.again === asked); } // the card did not come back by itself
    if (view.failed) game.again(); else setView({ at: "loading", progress: view.progress });
  };

  /** The back button of the browser: pause in a level, and one page back everywhere else. False on the title: there the browser may leave. */
  const back = useRef<() => boolean>(() => false);
  back.current = () => {
    if (sheet) { setSheet(null); return true; }
    if (view.at === "title") return false;
    if (view.at === "play") rest();
    else if (view.at === "pause") { if (!dark) void resume(); }
    else if (view.at === "map") setView({ at: "title" });
    else if (view.at !== "gift") leave(view.at === "result"); // the gift page stays: the gift waits there
    return true;
  };

  useEffect(() => {
    game.controls = createControls(canvas.current!.parentElement!, buttons);
    const c = canvas.current!, wake = () => audio.current!.unlock();
    const awake = () => { if (document.hidden) rest(); else game.flight?.wake(); };
    const esc = (e: KeyboardEvent) => { if (e.code === "Escape" || e.code === "KeyP") rest(); };
    // The graphics card may lose everything, for example after another app. The level waits, and its picture is built again as soon as the card is back.
    const lost = (e: Event) => { e.preventDefault(); builder.cardLost(); setDark(true); rest(); };
    const restored = async () => {
      builder.cardBack();
      const { loop, level } = game;
      // When it fails, the big button of the pause page builds it, and shows the loading page.
      if (loop && level && (await builder.build(keyOf(level.state.setup), level.state.setup).catch(() => false)) && !loop.running) loop.frame(0);
      setDark(builder.lost);
    };
    const steps = createBack(() => back.current());
    // For a finger, only the end of a tap allows sound. For a mouse and a key, the start does.
    const taps = ["pointerdown", "pointerup", "click", "keydown"] as const;
    for (const t of taps) addEventListener(t, wake);
    addEventListener("blur", rest); addEventListener("focus", awake); document.addEventListener("visibilitychange", awake); addEventListener("keydown", esc);
    c.addEventListener("webglcontextlost", lost); c.addEventListener("webglcontextrestored", restored);
    return () => {
      game.controls?.dispose(); game.loop?.dispose(); steps.dispose();
      for (const t of taps) removeEventListener(t, wake);
      removeEventListener("blur", rest); removeEventListener("focus", awake); document.removeEventListener("visibilitychange", awake); removeEventListener("keydown", esc);
      c.removeEventListener("webglcontextlost", lost); c.removeEventListener("webglcontextrestored", restored);
    };
  }, [builder, buttons, game, keyOf, rest]);

  // The page had to load itself anew while a level was on its way: it goes on with that level.
  useEffect(() => { if (isFreshStart()) void start(now.current.last ?? "pink"); }, [start]);

  // Nothing comes any more: two big buttons on the loading page.
  const waits = view.at === "loading" && !view.stuck;
  useEffect(() => {
    if (!waits) return;
    const t = setInterval(() => { if (performance.now() - Math.max(game.sign, lastArrival()) > QUIET) setView((v) => (v.at === "loading" ? { ...v, stuck: true } : v)); }, 1000);
    return () => clearInterval(t);
  }, [game, waits]);

  const { settings, learned, rocket } = progress;
  useEffect(() => { audio.current!.setMusic(settings.music); audio.current!.setEffects(settings.effects); builder.scene?.setCalm(settings.calm); builder.scene?.setSide?.(settings.side); }, [builder, settings]);

  // The loop drives the sound during a level. Here: the music of the title and the map, and the end of a level goes on.
  const quiet = view.at === "title" || view.at === "map", over = view.at === "result" || view.at === "loss";
  useEffect(() => {
    if (!quiet && !over) return;
    const t = setInterval(() => { if (!document.hidden) audio.current!.update(quiet ? null : game.level?.state ?? null, 0.1); }, 100);
    return () => clearInterval(t);
  }, [game, quiet, over]);

  // For the scripted checks in the browser: only on the development server.
  useEffect(() => { if (import.meta.env.DEV) Object.assign(window, { __game: { game, start, now, builder } }); }, [builder, game, start]);

  /** The map comes back after the page. It does not show the whole journey a second time. */
  const overMap = (page: "rockets" | "settings") => { setView({ at: "map" }); setSheet(page); };
  const place = game.place, inLevel = view.at === "play" || view.at === "pause" || view.at === "gift";
  return (
    <Stage settings={settings} onSize={(s) => { size.current = s; builder.scene?.resize(s.w, s.h, s.ratio); }}>
      <canvas ref={canvas} className={`scene ${dark ? "dark" : ""}`} />
      {inLevel && (
        <Hud ref={hud} buttons={buttons} onPause={rest} settings={settings} learned={learned} rocket={rocket}
          onLearned={(h) => keep({ ...now.current, learned: { ...now.current.learned, [h]: true } })} project={(p) => builder.scene?.project(p) ?? null} />
      )}
      {sheet === "rockets" ? <Rockets rocket={rocket} onPick={(r) => { keep({ ...now.current, rocket: r }); setSheet(null); }} onBack={() => setSheet(null)}
          looks={progress.looks} wear={progress.wear} onWear={(l) => keep(afterWear(now.current, l))} />
        : sheet === "settings" ? <SettingsScreen settings={settings} onChange={(s) => keep({ ...now.current, settings: s })} onBack={() => setSheet(null)} />
        : view.at === "title" ? <Title onPlay={() => (TRY ? void start(TRY) : Object.keys(progress.saved).length ? toMap() : void start("pink"))} onSettings={() => setSheet("settings")} onRockets={() => setSheet("rockets")} />
        : view.at === "map" ? <SolarMap stops={stops(progress)} at={mapAt(progress)} journey={view.journey} rocket={rocket} onGo={(p) => void start(p)} onRockets={() => overMap("rockets")} onSettings={() => overMap("settings")} />
        : view.at === "loading" ? <Loading progress={view.progress} rocket={rocket} stuck={view.stuck} onAgain={tryAgain} onMap={toMap} />
        : view.at === "pause" ? <Pause waiting={dark} onContinue={() => void resume()} onAgain={() => void start(place)} onMap={toMap} onSettings={() => setSheet("settings")} />
        : view.at === "gift" ? <Gift offer={view.offer} rocket={rocket} onChoose={(p) => game.flight?.choose(p)} />
        : view.at === "result" ? <Result place={place} rocket={rocket} goals={view.over.goals} power={view.over.power} onNext={() => leave(true)} onAgain={() => void start(place)} />
        : view.at === "loss" ? <Loss to={view.over.to} dry={view.over.dry} boss={placeRules(place).def.boss} place={place} rocket={rocket} onAgain={() => void start(place)} onMap={toMap} />
        : null}
    </Stage>
  );
}
