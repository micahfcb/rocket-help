import { useEffect, useRef, useState } from "react";
import type { MapStop } from "../api.ts";
import type { RocketId } from "../../contract.ts";
import { createStore } from "../../store.js";
import { planet, rocketPicture, smallPlanet } from "../pictures.ts";
import { uiSound } from "../sound.ts";
import { speak } from "../voice.ts";
import { useFrames } from "../useFrames.ts";

/** It is shown once on a device. An old save knows nothing of it, and does not need to. */
const store = createStore({ seen: false }, { key: "rocket-help:end" });
export const endSeen = (): boolean => (store.load() as { seen: boolean }).seen;

/** Seconds: the first light, from one planet to the next, the way to the one in the middle, and how long the whole picture stays before it opens on the map. Together about 14. */
const FIRST = .6, EACH = .68, LAST = 1.5, STAYS = 5.4, LEAVES = .45;
/** From here on a tap skips it. Before that, a tap was meant for the button before. */
const GUARD = 3;
/** While the whole picture stays, stars fly out of the middle again and again. */
const BURST = 1.7;

/** In percent of the stage: ten planets in a ring, in the order of the game, and the last one in the middle. */
function places(n: number): [x: number, y: number][] {
  const ring = n - 1;
  return Array.from({ length: n }, (_, i) => { if (i === ring) return [50, 41]; const a = ((118 + (i * 360) / ring) * Math.PI) / 180; return [50 + Math.cos(a) * 40, 50 + Math.sin(a) * 38]; });
}

/** The end of the game: once by itself, and again with the star on the map. The rocket flies once more from planet to planet, a line of light follows it, and in the middle everything shines. Then the map is there again. */
export function Finale({ stops, rocket, onEnd }: { stops: MapStop[]; rocket: RocketId; onEnd(): void }) {
  const root = useRef<HTMLDivElement>(null), [spots] = useState(() => places(stops.length)), last = stops.length - 1, arrives = FIRST + EACH * (last - 1) + LAST;
  const film = useRef({ t: 0, last: 0, lit: -1, burst: 0, out: false }).current;
  const end = () => { if (film.out || film.t < GUARD) return; film.out = true; store.save({ seen: true }); root.current?.classList.add("leaves"); setTimeout(onEnd, LEAVES * 1000); };
  useFrames((_, time) => {
    const el = root.current;
    if (!el || film.out) return;
    // The real time: on a slow tablet the film has fewer pictures, but it is not longer. After a break (another app) it goes on where it was.
    film.t += film.last ? Math.min(.25, time - film.last) : 0; film.last = time;
    const t = film.t - FIRST, on = t < 0 ? 0 : t < EACH * (last - 1) ? t / EACH : Math.min(last, last - 1 + (t - EACH * (last - 1)) / LAST), i = Math.min(last - 1, Math.floor(on)), k = on - i;
    const lit = t < 0 ? -1 : Math.floor(on + .001);
    if (lit !== film.lit) {
      el.querySelectorAll(".world-of").forEach((p, n) => p.classList.toggle("lit", n <= lit));
      if (!lit) speak("Look! Every planet shines!", 1500);
      if (lit >= 0 && lit < last) uiSound("tap");
      if (lit === last) { el.classList.add("all"); uiSound("choose"); speak("You saved them all! Hooray!", 1500); }
      film.lit = lit;
    }
    el.querySelectorAll<SVGPathElement>("path").forEach((p, n) => { const part = Math.max(0, Math.min(1, on - n)), [x, y] = spots[n]!, [u, v] = spots[n + 1]!; p.setAttribute("d", part ? `M${x} ${y}L${(x + (u - x) * part).toFixed(2)} ${(y + (v - y) * part).toFixed(2)}` : ""); });
    const ship = el.querySelector<HTMLElement>(".ship")!, [ax, ay] = spots[i]!, [bx, by] = spots[i + 1]!;
    ship.style.left = `${(ax + (bx - ax) * k).toFixed(2)}%`; ship.style.top = `${(ay + (by - ay) * k).toFixed(2)}%`;
    const burst = lit === last ? Math.floor((film.t - arrives) / BURST) : 0;
    if (burst > film.burst && burst < 3) { film.burst = burst; const all = el.querySelector<HTMLElement>(".sparks")!; all.dataset.turn = String(burst); all.getAnimations({ subtree: true }).forEach((a) => { a.cancel(); a.play(); }); uiSound(burst % 2 ? "stars" : "gold"); }
    if (film.t > arrives + STAYS) end();
  });
  return (
    <div ref={root} className="finale" role="button" aria-label="You saved every planet. Go to the map" onClick={end}>
      <i className="rays" />
      <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">{spots.slice(1).map((_, i) => <path key={i} />)}</svg>
      {stops.map((s, i) => <span key={s.id} className={`world-of ${i === last ? "last" : ""}`} style={{ left: `${spots[i]![0]}%`, top: `${spots[i]![1]}%` }}><i className="aura" /><img src={smallPlanet(s.id, "saved")} alt="" /><i className="gleam" /></span>)}
      <img src={rocketPicture(rocket)} alt="" className="ship" />
      <span className="sparks" aria-hidden="true">{Array.from({ length: 18 }, (_, i) => <i key={i} style={{ rotate: `${i * 20}deg` }} />)}</span>
      <h2><span className="name-plate">You saved them all!</span></h2>
    </div>
  );
}

/** Seconds: the view stands, the rocket flies to the next planet, all of it, and how long the way into that planet takes. */
const SEES = .55, FLIES = .95, WHOLE = 2, INTO = .45;
const COUNT = ["", "One planet", "Two planets", "Three planets", "Four planets", "Five planets", "Six planets", "Seven planets", "Eight planets", "Nine planets", "Ten planets", "All planets"];

/** After a win: the whole way so far, with the same ring of planets as at the end of the game. What is saved shines, the next one burns and calls, the others wait in the dark. The rocket flies on to the next one, and the view goes there. A tap skips it. */
export function Journey({ stops, to, rocket, onEnd }: { stops: MapStop[]; /** The next planet, by its number. */ to: number; rocket: RocketId; onEnd(): void }) {
  const root = useRef<HTMLDivElement>(null), [spots] = useState(() => places(stops.length)), film = useRef({ t: 0, last: 0, out: false }).current;
  const saved = stops.filter((s) => s.state === "saved").length, all = saved === stops.length, from = all ? to : Math.max(0, to - 1);
  const end = () => { if (film.out) return; film.out = true; root.current?.classList.add("goes-in"); setTimeout(onEnd, INTO * 1000); };
  useEffect(() => speak(`${COUNT[saved] ?? "Many planets"} saved!`, 1500), []);
  useFrames((_, time) => {
    const el = root.current;
    if (!el || film.out) return;
    film.t += film.last ? Math.min(.25, time - film.last) : 0; film.last = time;
    const x = Math.max(0, Math.min(1, (film.t - SEES) / FLIES)), k = x * x * (3 - 2 * x), [ax, ay] = spots[from]!, [bx, by] = spots[to]!, ship = el.querySelector<HTMLElement>(".ship")!;
    ship.style.left = `${(ax + (bx - ax) * k).toFixed(2)}%`; ship.style.top = `${(ay + (by - ay) * k).toFixed(2)}%`;
    el.querySelector(".next-way")?.setAttribute("d", k > 0 ? `M${ax} ${ay}L${(ax + (bx - ax) * k).toFixed(2)} ${(ay + (by - ay) * k).toFixed(2)}` : "");
    if (film.t > WHOLE) end();
  });
  return (
    <div ref={root} className="finale journey" role="button" aria-label="All planets. Go on" onClick={() => { if (film.t > .25) end(); }} style={{ transformOrigin: `${spots[to]![0]}% ${spots[to]![1]}%` }}>
      <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
        {spots.slice(1).map(([x, y], i) => <path key={i} className={stops[i + 1]!.state === "saved" ? "" : "ahead"} d={`M${spots[i]![0]} ${spots[i]![1]}L${x} ${y}`} />)}
        <path className="next-way" />
      </svg>
      {stops.map((s, i) => (
        <span key={s.id} className={`world-of ${s.state === "saved" ? "lit" : s.state === "burning" ? "calls" : "waits"} ${i === stops.length - 1 ? "last" : ""}`} style={{ left: `${spots[i]![0]}%`, top: `${spots[i]![1]}%`, animationDelay: `${i * 45}ms` }}>
          <i className="aura" />
          {/* After the very first planet the others are only dark balls: the first play loads little. */}
          {s.state === "dark" && saved < 2 ? <i className="ball" /> : <img src={s.state === "dark" ? planet(s.id, "dark") : smallPlanet(s.id, s.state)} alt="" />}
          <i className="gleam" />
        </span>
      ))}
      <img src={rocketPicture(rocket)} alt="" className="ship" />
    </div>
  );
}
