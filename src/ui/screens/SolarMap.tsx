import { useEffect, useRef, useState } from "react";
import type { MapStop, SolarMapProps } from "../api.ts";
import { Knob, LampButton, Press, Screen } from "../parts.tsx";
import { img, picture } from "../img.ts";
import { planet, rocketPicture, smallPlanet } from "../pictures.ts";
import { toStage } from "../size.ts";
import { uiSound } from "../sound.ts";
import { speak } from "../voice.ts";
import { useFrames } from "../useFrames.ts";
import { Finale, Journey, endSeen } from "./Finale.tsx";
import { GoalMarks } from "./Result.tsx";

/** All lengths in --u, from the middle of the picture. The planets hang on an arc: the one before at the left, the coming one higher at the right. So three whole planets fit on a low phone too. */
const STEP = 54, RISE = 24, BACK = 43, LEFT = 9;
const spot = (d: number): [x: number, y: number] => (d > 0 ? [d * STEP, -d * RISE] : [d * BACK, d * LEFT]);
/** Only the neighbours show. Nothing is cut off by the edge. */
const seen = (d: number) => Math.max(0, Math.min(1, (1.6 - Math.abs(d)) / .45));

/** Who comes back from the rockets or the settings has seen the journey just now. */
let aside = false;

export function SolarMap({ stops, at, journey, rocket, onGo, onRockets, onSettings }: SolarMapProps) {
  const first = Math.max(0, stops.findIndex((s) => s.id === at)), last = stops.length - 1, open = stops.filter((s) => s.state !== "dark").length - 1;
  const [near, setNear] = useState(first), [leaving, setLeaving] = useState(false);
  /** Every planet is saved. The first time, the end of the game comes before the map. */
  const won = stops.every((s) => s.state === "saved"), [film, setFilm] = useState(won && !endSeen());
  /** After a win the whole way comes first, and once everything is saved always: the map never begins again at the first planet. The film at the end of the game shows it already. */
  const [whole, setWhole] = useState(() => { const back = aside; aside = false; return (!!journey || won) && !film && !back; });
  const root = useRef<HTMLDivElement>(null), world = useRef<HTMLDivElement>(null), deep = useRef<HTMLDivElement>(null), dust = useRef<HTMLDivElement>(null);
  /** `at` is the planet in the middle, also between two planets. */
  const pan = useRef({ at: first, goal: first, v: 0, finger: -1, x: 0, y: 0, moved: 0, drawn: -1 }).current;
  /** Only the planets that show are loaded: the first play stays small. Once somebody looks around, one more on each side. */
  const loaded = useRef(new Set<number>()).current, far = loaded.size && near !== first ? 2 : 1;
  for (let i = near - far; i <= near + far; i++) loaded.add(i);
  const here = stops[near]!, clampTo = (i: number) => Math.max(0, Math.min(last, i));
  const pick = (i: number) => { pan.goal = clampTo(i); pan.v = 0; setNear(pan.goal); };
  const coming = (i: number) => stops[i]?.state === "dark" && !stops[i]!.locked;

  useFrames((dt) => {
    if (!world.current || !deep.current || !dust.current) return;
    if (pan.finger < 0) {
      if (Math.abs(pan.v) > .5) { // glide on after a flick, then settle on the nearest planet
        pan.at += pan.v * dt; pan.v *= Math.exp(-3.2 * dt); pan.goal = clampTo(Math.round(pan.at));
      } else pan.at += (pan.goal - pan.at) * Math.min(1, dt * 7);
    }
    pan.at = Math.max(-.25, Math.min(last + .25, pan.at));
    const i = clampTo(Math.round(pan.at));
    if (i !== near && (pan.finger >= 0 || Math.abs(pan.v) > .5)) setNear(i);
    if (Math.abs(pan.at - pan.drawn) < .0005) return;
    pan.drawn = pan.at;
    world.current.querySelectorAll<HTMLElement>(".stop").forEach((el, k) => {
      const d = k - pan.at, [x, y] = spot(d), show = seen(d);
      el.style.visibility = show ? "" : "hidden"; el.style.opacity = show.toFixed(3);
      if (show) el.style.transform = `translate(calc(var(--u) * ${x.toFixed(2)}), calc(var(--u) * ${y.toFixed(2)}))`;
    });
    world.current.querySelectorAll<SVGPathElement>(".way path").forEach((el, k) => {
      const d = k - pan.at, show = Math.min(seen(d), seen(d + 1)), [ax, ay] = spot(d), [bx, by] = spot(d + 1);
      el.style.opacity = show.toFixed(3);
      if (show) el.setAttribute("d", `M${ax.toFixed(2)} ${ay.toFixed(2)}Q${((ax + bx) / 2 + 5).toFixed(2)} ${(Math.max(ay, by) + 2).toFixed(2)} ${bx.toFixed(2)} ${by.toFixed(2)}`);
    });
    deep.current.style.transform = `translate3d(0, calc(var(--u) * ${(7 + pan.at * 10).toFixed(3)}), 0)`;
    dust.current.style.transform = `translate3d(0, calc(var(--u) * ${((18 + pan.at * 26) % 68).toFixed(3)}), 0)`;
  });

  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (film || whole) return;
      if (e.key === "ArrowUp" || e.key === "ArrowRight") pick(near + 1); else if (e.key === "ArrowDown" || e.key === "ArrowLeft") pick(near - 1);
    };
    addEventListener("keydown", key);
    return () => removeEventListener("keydown", key);
  });

  const unit = () => parseFloat(getComputedStyle(root.current!).getPropertyValue("--u")) || 7;
  const drag = {
    onPointerDown(e: React.PointerEvent) { pan.finger = e.pointerId; [pan.x, pan.y] = toStage(e.clientX, e.clientY); pan.moved = 0; pan.v = 0; },
    onPointerMove(e: React.PointerEvent) {
      if (e.pointerId !== pan.finger) return;
      // To the left brings the coming planet. Down does too, because it hangs higher.
      const [x, y] = toStage(e.clientX, e.clientY), dx = (x - pan.x) / unit(), dy = (y - pan.y) / unit(), d = (dy * .5 - dx) / STEP;
      pan.x = x; pan.y = y; pan.at += d; pan.moved += Math.hypot(dx, dy); pan.v = Math.max(-5, Math.min(5, pan.v * .6 + d * 60 * .4));
    },
    onPointerUp() { if (pan.moved < 2) pan.v = 0; pan.finger = -1; if (Math.abs(pan.v) <= .5) pan.goal = near; },
    onPointerCancel() { pan.finger = -1; pan.goal = near; },
  };

  const go = () => {
    if (here.state === "dark" || leaving) return;
    setLeaving(true);
    setTimeout(() => onGo(here.id), 620);
  };

  return (
    <Screen name="solar-map" className={`${leaving ? "leaving" : ""} ${won ? "won" : ""}`}>
      <div ref={root} className="sky" {...drag}>
        <div ref={deep} className="deep"><img src={img("nebula")} alt="" /></div><i className="sun"><img src={img("sun")} alt="" /></i><div ref={dust} className="dust" />
        <div ref={world} className="world">
          <svg className="way" viewBox="0 0 100 100" aria-hidden="true">
            {stops.slice(1).map((s, i) => <path key={s.id} className={s.state === "dark" ? "" : "flown"} />)}
          </svg>
          {stops.map((s, i) => <Planet key={s.id} stop={s} index={i} near={i === near} next={i === near + 1 && s.state === "burning"} loaded={loaded.has(i)} coming={coming(i) && (i === near || i === open + 1)} onPick={() => { if (coming(i)) speak("Coming soon!", 1500); if (i === near) go(); else pick(i); }} moved={() => pan.moved > 3} />)}
          <img src={rocketPicture(rocket)} alt="" className={`parked ${here.state === "dark" ? "beside" : ""}`} />
        </div>
      </div>
      {here.state !== "dark" && <GoalMarks key={here.id} place={here.id} goals={here.goals} className="corner-goals" plain />}
      {here.state !== "dark" ? <LampButton key="fly" sign="play" size={33} label="Fly there" sound="choose" className="main" onPress={go} />
        : open >= 0 && <Press key="back" label="Back to the last planet" sound="back" className="way-back" onPress={() => pick(open)}>
          <img src={img("port")} alt="" /><img src={smallPlanet(stops[open]!.id, stops[open]!.state)} alt="" className="globe" /></Press>}
      <Knob sign="rocket" size={15} label="Rockets" sound="open" className="corner-tl" onPress={() => { aside = true; onRockets(); }} />
      <Knob sign="settings" size={12} label="Settings" sound="open" className="corner-tr" onPress={() => { aside = true; onSettings(); }} />
      {/* Only who has seen the end finds it here. */}
      {won && !film && !whole && <Press label="See the end again" sound="open" className="end-again corner-tr" onPress={() => setFilm(true)}>
        <img src={img("slot")} alt="" className="rim" /><i className="star" /><img src={img("small-glass")} alt="" className="rim" /></Press>}
      {film && <Finale stops={stops} rocket={rocket} onEnd={() => setFilm(false)} />}
      {whole && <Journey stops={stops} to={first} rocket={rocket} onEnd={() => setWhole(false)} />}
    </Screen>
  );
}

function Planet({ stop, index, near, next, loaded, coming, onPick, moved }: { stop: MapStop; index: number; near: boolean; /** It waits, and can be played. */ next: boolean; loaded: boolean; coming: boolean; onPick(): void; moved(): boolean }) {
  // The large picture is loaded only for the planet in the middle, and stays. Until it is there, and for the neighbours, the small one of the result shows.
  const [large, setLarge] = useState<string>();
  useEffect(() => {
    if (!near || large) return;
    const el = picture(planet(stop.id, stop.state)); let gone = false;
    // A lost picture is asked for again, and then it loads after all.
    el.addEventListener("load", () => { const show = () => { if (!gone) setLarge(el.src); }; el.decode().then(show, show); });
    return () => { gone = true; };
  }, [near]);
  return (
    <div className={`stop ${stop.state} ${near ? "near" : ""} ${next ? "next" : ""}`}>
      <Press label={`Planet ${index + 1}${coming ? ", coming soon" : ""}`} sound="tap" onPress={() => {
        if (moved()) return;
        if (stop.state === "dark") uiSound("blocked");
        onPick();
      }}>
        <i className="air" />{stop.state === "saved" && <i className="gleam" />}{loaded && <img src={large ?? smallPlanet(stop.id, stop.state)} alt="" />}
      </Press>
      {coming && <span className="soon" aria-hidden="true"><span className="name-plate">Coming soon</span></span>}
    </div>
  );
}
