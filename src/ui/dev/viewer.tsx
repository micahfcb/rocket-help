/**
 * Shows any screen and state on top of a colourful picture: ui.html?screen=hud&phase=planet&hint=water&side=left&calm&dark&freeze
 * &lost=120 shows the sign at the edge toward a fire 120 degrees to the right, &smoke toward the cave.
 * `window.ui` steps the clock for pictures: ui.step(seconds), ui.set({ tank: .1 }), ui.event({ e: "hurt", … }).
 */
import { useEffect, useMemo, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import type { BossId, Ev, Hint, LevelState, Look, Phase, PlaceId, Gift as Present, TrailLook, WaterLook } from "../../contract.ts";
import { noButtons, type HudHandle, type MapStop, type Settings as Values } from "../api.ts";
import { Gift, Hud, Loading, Loss, Pause, Result, Rockets, Settings, SolarMap, Stage, Title } from "../index.ts";
import { img } from "../img.ts";
import { sample } from "./state.ts";
import { toggled } from "../../sim/looks.ts";
import "../../styles.css";
import "./viewer.css";

const q = new URLSearchParams(location.search);
const screen = q.get("screen") ?? "hud", place = (q.get("place") ?? "pink") as PlaceId;
const start: Values = { music: true, effects: true, side: q.get("side") === "left" ? "left" : "right", calm: q.has("calm") };

const Backdrop = () => <div className={`backdrop ${q.get("bg") ?? ""}`}><img src={img(q.get("bg") === "bright" ? "pink-saved" : "pink-burning")} alt="" /></div>;

/** No fire in view: the nearest one is `degrees` to the right of the way ahead, or the cave with `smoke`. */
function lost(degrees: number, smoke: boolean): Partial<LevelState> {
  const a = (degrees * Math.PI) / 180, base = sample("planet"), pos: [number, number, number] = [Math.sin(a) * 14, 7.7, -Math.cos(a) * 14], normal: [number, number, number] = [0, 1, 0];
  return { rocket: { ...base.rocket, pos: [0, 20.5, 0], up: [0, 1, 0], nose: [0, 0, -1], view: [0, 0, -1] }, fires: base.fires.map((f, i) => ({ ...f, pos: i ? [0, -16, 0] : pos, normal, size: smoke ? 0 : f.size })), opening: { ...base.opening!, pos, normal } };
}

function Play({ settings }: { settings: Values }) {
  const hud = useRef<HudHandle>(null);
  const buttons = useMemo(noButtons, []);
  useEffect(() => {
    let state: LevelState = sample((q.get("phase") as Phase) ?? "planet", { hint: (q.get("hint") as Hint) ?? null, ...(q.has("lost") ? lost(Number(q.get("lost") || 90), q.has("smoke")) : {}), ...JSON.parse(q.get("state") ?? "{}") });
    const step = (dt: number) => {
      const on = buttons.water && state.tank > 0;
      if (!q.has("freeze") && !frozen) {
        state = { ...state, tank: Math.max(0, Math.min(1, state.tank + (on ? -dt / 4 : buttons.water ? 0 : dt / 3))), jet: { ...state.jet, on: on || buttons.fire, kind: buttons.fire ? "fire" : "water", pressure: 1 },
          launchRing: buttons.launch ? (state.launchRing + dt / 1.6) % 1 : state.launchRing };
      }
      hud.current?.frame(state, dt);
    };
    let frozen = false, last = performance.now(), id = 0;
    const loop = (t: number) => { step(Math.min(.05, (t - last) / 1000)); last = t; id = requestAnimationFrame(loop); };
    id = requestAnimationFrame(loop);
    Object.assign(window, { ui: {
      step(s: number) { for (let i = 0; i < s * 60; i++) step(1 / 60); },
      set(over: Partial<LevelState>) { state = { ...state, ...over }; },
      freeze(yes: boolean) { frozen = yes; },
      event(ev: Ev) { hud.current?.event(ev, state); },
      buttons,
    } });
    return () => cancelAnimationFrame(id);
  }, [buttons]);
  return <Hud ref={hud} buttons={buttons} onPause={() => console.info("pause")} settings={settings} learned={{}} rocket={5} project={() => (q.has("lost") ? null : [.42, .46])} />;
}

function App() {
  const [settings, setSettings] = useState(start), [progress, setProgress] = useState(Number(q.get("progress") ?? .1));
  useEffect(() => { if (screen !== "loading" || q.has("freeze")) return; const id = setInterval(() => setProgress((p) => Math.min(1, p + .07)), 300); return () => clearInterval(id); }, []);
  const [wear, setWear] = useState<{ water?: WaterLook; trail?: TrailLook }>({ water: (q.get("water") as WaterLook) ?? undefined, trail: (q.get("trail") as TrailLook) ?? undefined });
  const say = (what: string) => (...x: unknown[]) => console.info(what, ...x);
  const goals = { saved: true, noHouseLost: q.get("goals") !== "1", allPresents: q.get("goals") === "3" || !q.has("goals") };
  const saved = Number(q.get("saved") ?? 1), all: PlaceId[] = ["pink", "ice", "red", "green", "orange", "honey", "sea", "autumn", "farm", "race", "tree"];
  const stops: MapStop[] = all.map((id, i) => ({ id, locked: i > saved && i < Number(q.get("ready") ?? 1), state: i < saved ? "saved" : i === saved && i < Number(q.get("ready") ?? 1) ? "burning" : "dark", goals: i < saved ? goals : { saved: false, noHouseLost: false, allPresents: false } }));
  const at = all[Number(q.get("at") ?? saved)] ?? "tree";
  const offer = (q.get("offer") ?? "tank,reach").split(",") as [Present, Present];
  const screens: Record<string, () => React.ReactNode> = {
    hud: () => <Play settings={settings} />,
    title: () => <Title onPlay={say("play")} onSettings={say("settings")} onRockets={say("rockets")} live={q.has("live")} />,
    rockets: () => <Rockets rocket={5} onPick={say("rocket")} onBack={say("back")} looks={(q.get("looks")?.split(",").filter(Boolean) ?? []) as Look[]} wear={wear} onWear={(l) => { say("wear")(l); setWear((w) => toggled(w, l)); }} />,
    map: () => <SolarMap stops={stops} at={at} journey={q.has("journey")} rocket={5} onGo={say("go")} onRockets={say("rockets")} onSettings={say("settings")} />,
    gift: () => <Gift offer={offer} rocket={5} onChoose={say("power")} />,
    result: () => <Result place={place} rocket={5} goals={goals} onNext={say("next")} onAgain={say("again")} />,
    loss: () => <Loss to={q.get("to") === "heat" ? "heat" : "boss"} boss={(q.get("boss") as BossId) ?? "egg"} place={place} rocket={5} dry={q.has("dry")} onAgain={say("again")} onMap={say("map")} />,
    pause: () => <Pause waiting={q.has("waiting")} onContinue={say("continue")} onAgain={say("again")} onMap={say("map")} onSettings={say("settings")} />,
    settings: () => <Settings settings={settings} onChange={setSettings} onBack={say("back")} />,
    loading: () => <Loading progress={progress} rocket={5} stuck={q.has("stuck")} onAgain={say("again")} onMap={say("map")} />,
  };
  return <Stage settings={settings}><Backdrop />{screens[screen]?.()}</Stage>;
}

createRoot(document.getElementById("root")!).render(<App />);
