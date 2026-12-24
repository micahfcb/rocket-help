/** The flow: title, level, result or loss, map. One screen on top of the picture at most. */
import { useCallback, useEffect, useRef, useState } from "react";
import type { AudioApi, Ev, Gift as Present, Level, Phase, PlaceId, SceneApi, Tier } from "./contract.ts";
import { createControls, type Controls } from "./game/input.ts";
import { createLoop, type Loop } from "./game/loop.ts";
import { afterLoss, afterWear, afterWin, loadProgress, mapAt, saveProgress, setupFor, stops, type Progress } from "./game/progress.ts";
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
type Over = { goals: { saved: boolean; noHouseLost: boolean; allPresents: boolean }; power?: Present; to: "boss" | "heat"; dry?: boolean };
type View =
  | { at: "title" } | { at: "map"; journey?: boolean } | { at: "loading"; progress: number }
  | { at: "play" } | { at: "pause" } | { at: "gift"; offer: [Present, Present] } | { at: "result"; over: Over } | { at: "loss"; over: Over };

/** Only on the development server: ?place=ice opens a place that is written and not published yet, and the title leads there. */
const TRY = import.meta.env.DEV ? (new URLSearchParams(location.search).get("place") as PlaceId | null) : null;
if (TRY) openForTests(TRY);

/** After the level is decided, the last picture stays for this long before the screen comes. */
const LOSS_WAIT = 1900, WIN_WAIT = 500;

export function App({ makeScene, makeAudio }: AppProps) {
  const canvas = useRef<HTMLCanvasElement>(null), hud = useRef<HudHandle>(null), size = useRef<StageSize>(null);
  const buttons = useRef(noButtons()).current;
  const [progress, setProgress] = useState(loadProgress), now = useRef(progress);
  const [view, setView] = useState<View>({ at: "title" });
  const [sheet, setSheet] = useState<"rockets" | "settings" | null>(null);
  const audio = useRef<AudioApi>(null);
  if (!audio.current) { const a = (audio.current = makeAudio()); connectSound((s) => a.ui(s)); }
  const game = useRef<{ scene: SceneApi | null; tier: Tier; controls: Controls | null; loop: Loop | null; level: Level | null; place: PlaceId; ready: string; wait: number }>(
    { scene: null, tier: firstTier(), controls: null, loop: null, level: null, place: "pink", ready: "", wait: 0 }).current;

  const keep = useCallback((next: Progress) => { now.current = next; setProgress(next); saveProgress(next); }, []);

  const start = useCallback(async (place: PlaceId) => {
    clearTimeout(game.wait);
    game.loop?.dispose(); game.loop = null;
    audio.current!.update(null, 0); // the sound leaves the last level
    game.place = place; keep({ ...now.current, last: place });
    const setup = setupFor(now.current, place, (Date.now() % 1e7) | 0), sound = audio.current!;
    const ready = `${place} ${setup.rocket} ${game.tier}`;
    if (game.ready !== ready) {
      setView({ at: "loading", progress: 0 });
      game.scene ??= await makeScene(canvas.current!, { tier: game.tier });
      const s = size.current!, { settings } = now.current;
      game.scene.resize(s.w, s.h, s.ratio); game.scene.setCalm(settings.calm); game.scene.setSide?.(settings.side); game.scene.setTier(game.tier);
      const def = placeRules(place).def;
      // Sound never holds the picture back.
      void sound.prepare(place, def.boss);
      await game.scene.prepare(setup, (progress) => setView((v) => (v.at === "loading" ? { at: "loading", progress } : v)));
      game.ready = ready;
      if (game.place !== place) return; // another place was chosen meanwhile
    }
    // On the development server, ?from=arrive (or inside, bossIntro, presents) starts there.
    const from = import.meta.env.DEV ? (new URLSearchParams(location.search).get("from") as Phase | null) : null;
    const level = (game.level = createLevel(setup, from ?? "launch")), s = level.state;
    const finish = (over: () => View, after: number) => { game.wait = window.setTimeout(() => { game.loop?.run(false); setView(over()); }, after); };
    const onEvent = (ev: Ev) => {
      if (ev.e === "phase" && ev.phase === "gift") setView({ at: "gift", offer: s.offer! });
      if (ev.e === "power") {
        keep(afterWin(now.current, place, s.goals, ev.power));
        setView({ at: "play" });
        finish(() => ({ at: "result", over: { goals: { ...s.goals }, power: ev.power, to: "boss" } }), WIN_WAIT);
      }
      if (ev.e === "lost") {
        keep(afterLoss(now.current, place));
        const over: Over = { goals: { ...s.goals }, to: s.lostTo ?? "heat", dry: s.lostTo === "heat" && (s.dry ?? 0) > 1 / 3 };
        finish(() => ({ at: "loss", over }), LOSS_WAIT);
      }
      // A slower picture steps down between phases, where a hitch does not hurt.
      if (ev.e === "phase" && slow.current && ev.phase !== "boss") { slow.current = false; const t = lowerTier(game.tier); if (t !== game.tier) { game.tier = t; game.ready = `${place} ${setup.rocket} ${t}`; game.scene!.setTier(t); } }
    };
    game.loop = createLoop({
      level, scene: game.scene!, audio: sound, controls: game.controls!, hud: () => hud.current, onEvent,
      seen: now.current.seen.includes(place), onPace: (ms) => { if (ms > 26) slow.current = true; },
    });
    setView({ at: "play" });
    game.loop.run(!document.hidden);
    if (document.hidden) setView({ at: "pause" });
  }, [game, keep, makeScene]);
  const slow = useRef(false);

  const pause = useCallback(() => {
    if (!game.loop?.running || !game.level) return;
    const phase = game.level.state.phase;
    if (phase === "won" || phase === "lost") return;
    game.loop.run(false); hud.current?.release(); // the sound fades by itself
    // The choice of a power waits by itself.
    setView((v) => (v.at === "play" ? { at: "pause" } : v));
  }, [game]);
  const resume = useCallback(() => { setView({ at: "play" }); game.loop?.run(true); }, [game]);
  /** `journey`: a planet was just saved, and the map shows all of them first. */
  const leave = useCallback((journey: boolean) => { clearTimeout(game.wait); game.loop?.dispose(); game.loop = null; setView({ at: "map", journey }); }, [game]);
  const toMap = useCallback(() => leave(false), [leave]);

  useEffect(() => {
    game.controls = createControls(canvas.current!.parentElement!, buttons);
    const c = canvas.current!, wake = () => audio.current!.unlock();
    const hidden = () => { if (document.hidden) pause(); else if (game.level?.state.phase === "gift") game.loop?.run(true); };
    const esc = (e: KeyboardEvent) => { if (e.code === "Escape" || e.code === "KeyP") { if (game.loop?.running) pause(); } };
    // A lost graphics context stops the rules too.
    const lostGl = (e: Event) => { e.preventDefault(); pause(); game.ready = ""; };
    // For a finger, only the end of a tap allows sound. For a mouse and a key, the start does.
    const taps = ["pointerdown", "pointerup", "click", "keydown"] as const;
    for (const t of taps) addEventListener(t, wake);
    addEventListener("blur", pause); document.addEventListener("visibilitychange", hidden); addEventListener("keydown", esc);
    c.addEventListener("webglcontextlost", lostGl);
    return () => {
      game.controls?.dispose(); game.loop?.dispose();
      for (const t of taps) removeEventListener(t, wake);
      removeEventListener("blur", pause); document.removeEventListener("visibilitychange", hidden); removeEventListener("keydown", esc);
      c.removeEventListener("webglcontextlost", lostGl);
    };
  }, [buttons, game, pause]);

  const { settings, learned, rocket } = progress;
  useEffect(() => { audio.current!.setMusic(settings.music); audio.current!.setEffects(settings.effects); game.scene?.setCalm(settings.calm); game.scene?.setSide?.(settings.side); }, [game, settings]);

  // The loop drives the sound during a level. Here: the music of the title and the map, and the end of a level goes on.
  const quiet = view.at === "title" || view.at === "map", over = view.at === "result" || view.at === "loss";
  useEffect(() => {
    if (!quiet && !over) return;
    const t = setInterval(() => { if (!document.hidden) audio.current!.update(quiet ? null : game.level?.state ?? null, 0.1); }, 100);
    return () => clearInterval(t);
  }, [game, quiet, over]);

  // For the scripted checks in the browser: only on the development server.
  useEffect(() => { if (import.meta.env.DEV) Object.assign(window, { __game: { game, start, now } }); }, [game, start]);

  /** The map comes back after the page. It does not show the whole journey a second time. */
  const overMap = (page: "rockets" | "settings") => { setView({ at: "map" }); setSheet(page); };
  const place = game.place, inLevel = view.at === "play" || view.at === "pause" || view.at === "gift";
  return (
    <Stage settings={settings} onSize={(s) => { size.current = s; game.scene?.resize(s.w, s.h, s.ratio); }}>
      <canvas ref={canvas} className="scene" />
      {inLevel && (
        <Hud ref={hud} buttons={buttons} onPause={pause} settings={settings} learned={learned} rocket={rocket}
          onLearned={(h) => keep({ ...now.current, learned: { ...now.current.learned, [h]: true } })} project={(p) => game.scene?.project(p) ?? null} />
      )}
      {sheet === "rockets" ? <Rockets rocket={rocket} onPick={(r) => { keep({ ...now.current, rocket: r }); setSheet(null); }} onBack={() => setSheet(null)}
          looks={progress.looks} wear={progress.wear} onWear={(l) => keep(afterWear(now.current, l))} />
        : sheet === "settings" ? <SettingsScreen settings={settings} onChange={(s) => keep({ ...now.current, settings: s })} onBack={() => setSheet(null)} />
        : view.at === "title" ? <Title onPlay={() => (TRY ? void start(TRY) : Object.keys(progress.saved).length ? toMap() : void start("pink"))} onSettings={() => setSheet("settings")} onRockets={() => setSheet("rockets")} />
        : view.at === "map" ? <SolarMap stops={stops(progress)} at={mapAt(progress)} journey={view.journey} rocket={rocket} onGo={(p) => void start(p)} onRockets={() => overMap("rockets")} onSettings={() => overMap("settings")} />
        : view.at === "loading" ? <Loading progress={view.progress} rocket={rocket} />
        : view.at === "pause" ? <Pause onContinue={resume} onAgain={() => void start(place)} onMap={toMap} onSettings={() => setSheet("settings")} />
        : view.at === "gift" ? <Gift offer={view.offer} rocket={rocket} onChoose={(p) => game.level?.choose(p)} />
        : view.at === "result" ? <Result place={place} rocket={rocket} goals={view.over.goals} power={view.over.power} onNext={() => leave(true)} onAgain={() => void start(place)} />
        : view.at === "loss" ? <Loss to={view.over.to} dry={view.over.dry} boss={placeRules(place).def.boss} place={place} rocket={rocket} onAgain={() => void start(place)} onMap={toMap} />
        : null}
    </Stage>
  );
}
