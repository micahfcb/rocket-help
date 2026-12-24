import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import type { Gift as Present } from "../../contract.ts";
import type { GiftProps } from "../api.ts";
import { createDemo } from "../demo.ts";
import { boxesIn, turnFor } from "../hand.ts";
import { img } from "../img.ts";
import { Press, Screen } from "../parts.tsx";
import { level, GIFT_WORDS } from "../pictures.ts";
import { speak } from "../voice.ts";
import { fitCanvas, useFrames } from "../useFrames.ts";

/** Seconds without a choice before the hand shows that both can be tapped, and how long it stays at each. */
const PATIENCE = 4, STAY = 2.4;

/** Two windows, each with a film of what the power does. The chosen one comes closer, the other one drifts away. */
export function Gift({ offer, rocket, onChoose }: GiftProps) {
  const [chosen, setChosen] = useState<Present | null>(null);
  /** Which window the hand taps. */
  const [hand, setHand] = useState<0 | 1 | null>(null);
  const pointer = useRef<HTMLDivElement>(null);
  // The hand goes from one window to the other: its turn is good for both words and for the way between them.
  useLayoutEffect(() => {
    const el = pointer.current, page = el?.closest<HTMLElement>(".screen");
    if (!el || !page) return;
    const words = boxesIn(page, page.querySelectorAll(".offer .word")), w = el.offsetWidth;
    const all: [number, number, number, number] = [0, Math.min(...words.map((b) => b[1])), page.offsetWidth, Math.max(...words.map((b) => b[3]))];
    el.style.setProperty("--turn", `${turnFor([el.offsetLeft + w * .42, el.offsetTop], w, "tap", [all], [page.offsetWidth, page.offsetHeight])}deg`);
  }, [hand === null]);
  const done = useRef(onChoose);
  done.current = onChoose;
  useEffect(() => {
    if (chosen) { setHand(null); return; }
    speak("Pick one!");
    // The hand and the voice go from the one to the other: nobody has to read.
    const tapAt = (at: 0 | 1) => { setHand(at); speak(`${GIFT_WORDS[offer[at]]}!`, 4000); id = window.setTimeout(tapAt, STAY * 1000, at ? 0 : 1); };
    let id = window.setTimeout(tapAt, PATIENCE * 1000, 0);
    return () => clearTimeout(id);
  }, [chosen]);
  useEffect(() => {
    if (!chosen) return;
    speak(`${GIFT_WORDS[chosen]}!`, 0);
    const id = setTimeout(() => done.current(chosen), 650);
    return () => clearTimeout(id);
  }, [chosen]);
  return (
    <Screen name="gift" className="veil-low">
      <h2 className="pick-one"><span className="name-plate">Pick one!</span></h2>
      {offer.map((power) => (
        <Press key={power} label={GIFT_WORDS[power]} sound="choose" className={`offer ${chosen ? (chosen === power ? "taken" : "left") : ""}`} onPress={() => setChosen((c) => c ?? power)}>
          <Film power={power} rocket={rocket} />
          <span className="word">{GIFT_WORDS[power]}</span>
        </Press>
      ))}
      {hand !== null && <div ref={pointer} className={`pick-hand ${hand ? "" : "first"}`} aria-hidden="true"><img src={img("glove")} alt="" /></div>}
    </Screen>
  );
}

export function Film({ power, rocket }: { power: Present; rocket: GiftProps["rocket"] }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const film = useMemo(() => ({ current: null as ReturnType<typeof createDemo> | null }), []);
  useEffect(() => { film.current = createDemo(canvas.current!, power, rocket, level.place); }, [film, power, rocket]);
  useFrames((dt) => { if (!canvas.current) return; fitCanvas(canvas.current, 1.5); film.current?.step(dt); });
  return <span className="film"><img src={img("port")} alt="" /><canvas ref={canvas} /><img src={img("water-glass")} alt="" className="glass" /></span>;
}
