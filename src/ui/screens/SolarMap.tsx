import { useEffect, useMemo, useRef, useState } from "react";
import type { MapStop, SolarMapProps } from "../api.ts";
import { Knob, LampButton, Press, Screen } from "../parts.tsx";
import { img } from "../img.ts";
import { planet, rocketPicture } from "../pictures.ts";
import { toStage } from "../size.ts";
import { uiSound } from "../sound.ts";
import { speak } from "../voice.ts";
import { useFrames } from "../useFrames.ts";
import { GoalMarks } from "./Result.tsx";

/** All lengths in --u. The way starts at the bottom, swings from side to side, and climbs towards the sun. */
const STEP_UP = 62, SWING = 27, FIRST = 44;
/** How far the view looks past a saved planet, so that the coming one is already in sight. And back again. */
const AHEAD = 24;
const spot = (i: number) => ({ x: Math.sin(i * 1.85 + .5) * SWING * (i ? 1 : .55), y: FIRST + i * STEP_UP });

function way(count: number): string[] {
  return Array.from({ length: count - 1 }, (_, i) => {
    const a = spot(i), b = spot(i + 1), m = (a.y + b.y) / 2;
    return `M${a.x} ${-a.y}C${a.x} ${-m} ${b.x} ${-m} ${b.x} ${-b.y}`;
  });
}

export function SolarMap({ stops, at, rocket, onGo, onRockets, onSettings }: SolarMapProps) {
  const first = Math.max(0, stops.findIndex((s) => s.id === at)), open = stops.filter((s) => s.state !== "dark").length - 1;
  /** Where the view rests at a stop. At the border of what is finished, both sides of it are in the picture. */
  const rest = (i: number) => spot(i).y + (i === open && i < stops.length - 1 && stops[i]!.state === "saved" ? AHEAD : i === open + 1 ? -AHEAD : 0);
  const [near, setNear] = useState(first), [leaving, setLeaving] = useState(false);
  const root = useRef<HTMLDivElement>(null), world = useRef<HTMLDivElement>(null), deep = useRef<HTMLDivElement>(null), dust = useRef<HTMLDivElement>(null);
  const pan = useRef({ y: spot(first).y, goal: spot(first).y, v: 0, finger: -1, last: 0, moved: 0 }).current;
  const lines = useMemo(() => way(stops.length), [stops.length]);
  const here = stops[near]!, top = spot(stops.length - 1).y;
  const pick = (i: number) => { const k = Math.max(0, Math.min(stops.length - 1, i)); pan.goal = rest(k); pan.v = 0; setNear(k); };
  // A calm look at the saved planet first, then the view goes on to the next one.
  useEffect(() => { const t = setTimeout(() => { if (pan.finger < 0 && pan.goal === spot(first).y) pan.goal = rest(first); }, 700); return () => clearTimeout(t); }, []);
  const coming = (i: number) => stops[i]?.state === "dark" && !stops[i]!.locked;

  useFrames((dt) => {
    if (!world.current || !deep.current || !dust.current) return;
    if (pan.finger < 0) {
      if (Math.abs(pan.v) > 24) { // glide on after a flick, then settle on the nearest stop
        pan.y += pan.v * dt; pan.v *= Math.exp(-3.2 * dt);
        pan.goal = rest(Math.max(0, Math.min(stops.length - 1, Math.round((pan.y - FIRST) / STEP_UP))));
      } else pan.y += (pan.goal - pan.y) * Math.min(1, dt * 7);
    }
    pan.y = Math.max(FIRST - 14, Math.min(top + 14, pan.y));
    const i = Math.max(0, Math.min(stops.length - 1, Math.round((pan.y - FIRST) / STEP_UP)));
    if (i !== near && (pan.finger >= 0 || Math.abs(pan.v) > 24)) setNear(i);
    world.current.style.transform = `translate3d(0, calc(var(--u) * ${pan.y.toFixed(3)}), 0)`;
    deep.current.style.transform = `translate3d(0, calc(var(--u) * ${(pan.y * .16).toFixed(3)}), 0)`;
    dust.current.style.transform = `translate3d(0, calc(var(--u) * ${((pan.y * .42) % 68).toFixed(3)}), 0)`;
  });

  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key === "ArrowUp") pick(near + 1); else if (e.key === "ArrowDown") pick(near - 1);
    };
    addEventListener("keydown", key);
    return () => removeEventListener("keydown", key);
  });

  const unit = () => parseFloat(getComputedStyle(root.current!).getPropertyValue("--u")) || 7;
  const drag = {
    onPointerDown(e: React.PointerEvent) { pan.finger = e.pointerId; pan.last = toStage(e.clientX, e.clientY)[1]; pan.moved = 0; pan.v = 0; },
    onPointerMove(e: React.PointerEvent) {
      if (e.pointerId !== pan.finger) return;
      const y = toStage(e.clientX, e.clientY)[1], d = (y - pan.last) / unit();
      pan.last = y; pan.y += d; pan.moved += Math.abs(d); pan.v = Math.max(-300, Math.min(300, pan.v * .6 + (d * 60) * .4));
    },
    onPointerUp() { if (pan.moved < 2) pan.v = 0; pan.finger = -1; if (Math.abs(pan.v) <= 24) pan.goal = rest(near); },
    onPointerCancel() { pan.finger = -1; pan.goal = rest(near); },
  };

  const go = () => {
    if (here.state === "dark" || leaving) return;
    setLeaving(true);
    setTimeout(() => onGo(here.id), 620);
  };

  return (
    <Screen name="solar-map" className={leaving ? "leaving" : ""}>
      <div ref={root} className="sky" {...drag}>
        <div ref={deep} className="deep" /><i className="sun" /><div ref={dust} className="dust" />
        <div ref={world} className="world">
          <svg className="way" viewBox={`-60 ${-top - 40} 120 ${top + 40}`} style={{ height: `calc(var(--u) * ${top + 40})` }} aria-hidden="true">
            {lines.map((d, i) => <path key={i} d={d} className={stops[i]!.state === "saved" ? "flown" : ""} />)}
          </svg>
          {stops.map((s, i) => <Planet key={s.id} stop={s} index={i} near={i === near} coming={coming(i) && (i === near || (i === open + 1 && s.state === "dark" && stops[open]?.state === "saved"))} onPick={() => { if (coming(i)) speak("Coming soon!", 1500); if (i === near) go(); else pick(i); }} moved={() => pan.moved > 3} />)}
          <img src={rocketPicture(rocket)} alt="" className="parked" style={{ transform: `translate(calc(var(--u) * ${spot(near).x + (spot(near).x > 0 ? -30 : 30)}), calc(var(--u) * ${-spot(near).y + 9}))` }} />
        </div>
      </div>
      {here.state !== "dark" && <GoalMarks key={here.id} place={here.id} goals={here.goals} className="corner-goals" />}
      {here.state !== "dark" ? <LampButton key="fly" sign="play" size={33} label="Fly there" sound="choose" className="main" onPress={go} />
        : open >= 0 && <Press key="back" label="Back to the last planet" sound="back" className="way-back" onPress={() => pick(open)}>
          <img src={img("port")} alt="" /><img src={planet(stops[open]!.id, stops[open]!.state)} alt="" className="globe" /></Press>}
      <Knob sign="rocket" size={15} label="Rockets" sound="open" className="corner-tl" onPress={onRockets} />
      <Knob sign="settings" size={12} label="Settings" sound="open" className="corner-tr" onPress={onSettings} />
    </Screen>
  );
}

function Planet({ stop, index, near, coming, onPick, moved }: { stop: MapStop; index: number; near: boolean; coming: boolean; onPick(): void; moved(): boolean }) {
  const { x, y } = spot(index), el = useRef<HTMLDivElement>(null);
  return (
    <div ref={el} className={`stop ${stop.state} ${near ? "near" : ""}`} style={{ transform: `translate(calc(var(--u) * ${x}), calc(var(--u) * ${-y}))` }}>
      <Press label={`Planet ${index + 1}${coming ? ", coming soon" : ""}`} sound="tap" onPress={() => {
        if (moved()) return;
        if (stop.state === "dark") uiSound("blocked");
        onPick();
      }}>
        <i className="air" /><img src={planet(stop.id, stop.state)} alt="" />
      </Press>
      {coming && <span className="soon" aria-hidden="true"><span className="name-plate">Coming soon</span></span>}
    </div>
  );
}
