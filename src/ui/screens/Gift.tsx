import { useEffect, useMemo, useRef, useState } from "react";
import type { Power } from "../../contract.ts";
import type { GiftProps } from "../api.ts";
import { createDemo } from "../demo.ts";
import { img } from "../img.ts";
import { Press, Screen } from "../parts.tsx";
import { POWER_WORDS } from "../pictures.ts";
import { fitCanvas, useFrames } from "../useFrames.ts";

/** Two windows, each with a film of what the power does. The chosen one comes closer, the other one drifts away. */
export function Gift({ offer, rocket, onChoose }: GiftProps) {
  const [chosen, setChosen] = useState<Power | null>(null);
  const done = useRef(onChoose);
  done.current = onChoose;
  useEffect(() => {
    if (!chosen) return;
    const id = setTimeout(() => done.current(chosen), 650);
    return () => clearTimeout(id);
  }, [chosen]);
  return (
    <Screen name="gift" className="veil-low">
      {offer.map((power) => (
        <Press key={power} label={POWER_WORDS[power]} sound="choose" className={`offer ${chosen ? (chosen === power ? "taken" : "left") : ""}`} onPress={() => setChosen((c) => c ?? power)}>
          <Film power={power} rocket={rocket} />
          <span className="word">{POWER_WORDS[power]}</span>
        </Press>
      ))}
    </Screen>
  );
}

export function Film({ power, rocket }: { power: Power; rocket: GiftProps["rocket"] }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const film = useMemo(() => ({ current: null as ReturnType<typeof createDemo> | null }), []);
  useEffect(() => { film.current = createDemo(canvas.current!, power, rocket); }, [film, power, rocket]);
  useFrames((dt) => { if (!canvas.current) return; fitCanvas(canvas.current, 1.5); film.current?.step(dt); });
  return <span className="film"><img src={img("port")} alt="" /><canvas ref={canvas} /><img src={img("water-glass")} alt="" className="glass" /></span>;
}
