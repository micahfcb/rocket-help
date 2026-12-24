import type { LossProps } from "../api.ts";
import { useEffect, useMemo, useRef, useState } from "react";
import { createTank } from "../hud/tank.ts";
import { img } from "../img.ts";
import { ActionPicture, Knob, LampButton, Screen } from "../parts.tsx";
import { fitCanvas, useFrames } from "../useFrames.ts";
import { level, culpritPicture, hasBoss, planet, isAction, rocketPicture, TRY, heatTries, lossLine, type Action, type Try } from "../pictures.ts";
import { hush, speak } from "../voice.ts";

/** How it sounds when this boss hits. */
const BANG: Partial<Record<LossProps["boss"], string>> = { teeth: "Chomp", clock: "Stomp", umbrella: "Slurp", boot: "Achoo", pot: "Plop", light: "Flash" };

/** What hit you, in the big window. What to try, in the small ones. One large "again". */
export function Loss({ to, boss, place, rocket, dry, onAgain, onMap }: LossProps) {
  const byBoss = to === "boss", [inside] = useState(level.inside), tries = (byBoss ? TRY[boss] : dry ? TRY.dry : heatTries(place, inside)) ?? [];
  // After the bang of the last hit.
  useEffect(() => { const id = setTimeout(() => speak(lossLine(to, boss, place, dry, inside), 1500), 900); return () => { clearTimeout(id); hush(); }; }, []);
  return (
    <Screen name="loss" className="veil">
      <div className={`cause ${byBoss ? `by-boss of-${boss}` : "by-heat"}`} aria-label={byBoss ? "The boss hit you" : "The planet got too hot"}>
        <img src={img("port")} alt="" className="rim" />
        <span className="window">
          <img src={byBoss && hasBoss(boss) ? culpritPicture(boss) : planet(place, "burning")} alt="" className="culprit" />
          <img src={rocketPicture(rocket)} alt="" className="tumble" />
          {!byBoss && <i className="heat" />}
        </span>
        <img src={img("water-glass")} alt="" className="glass" />
      </div>
      {tries.length > 0 && <div className={`try n${tries.length}`} aria-label="Try this">
        {tries.map((t, i) => <span key={t} className="step">{i > 0 && <img src={img("sign-next")} alt="" className="sign" />}{isAction(t) ? <ActionPicture of={t} place={place} /> : <TryPicture of={t} />}</span>)}
      </div>}
      <h2 className="words">{byBoss ? `${BANG[boss] ?? "Bonk"}! Try this:` : "Too hot! Try this:"}</h2>
      <LampButton sign="again" size={38} label="Again" sound="choose" className="main" onPress={onAgain} />
      <Knob sign="map" size={14} label="Map" sound="back" className="corner-bl" onPress={onMap} />
    </Screen>
  );
}

const TryPicture = ({ of }: { of: Exclude<Try, Action> }) => (
  <span className={`socket ${of}`}><img src={img(of === "water" ? "water" : "slot")} alt="" className="rim" />
    {of === "water" ? <Tank /> : <img src={img(of)} alt="" className="thing" />}
    <img src={img("small-glass")} alt="" className="rim" /></span>
);

/** The water button itself, full and moving, so that the picture is the control. */
function Tank() {
  const canvas = useRef<HTMLCanvasElement>(null), tank = useMemo(() => ({ current: null as ReturnType<typeof createTank> | null }), []);
  useFrames((dt, t) => {
    const c = canvas.current;
    if (!c) return;
    if (!tank.current) { tank.current = createTank(c); tank.current.jump(.8); }
    if (fitCanvas(c, 1.5)) tank.current.resize(c.width);
    tank.current.step(dt, { level: .8, bank: Math.sin(t * 1.3) * .3, spraying: false, filling: false, awake: true });
  });
  return <canvas ref={canvas} />;
}
