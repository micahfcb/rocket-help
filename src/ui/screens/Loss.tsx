import type { LossProps } from "../api.ts";
import { useEffect, useState } from "react";
import { img } from "../img.ts";
import { Knob, LampButton, Screen } from "../parts.tsx";
import { StepPicture } from "../steps.tsx";
import { level, culpritPicture, hasBoss, planet, rocketPicture, TRY, heatTries, lossLine } from "../pictures.ts";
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
        {tries.map((t, i) => <span key={t} className="step">{i > 0 && <img src={img("sign-next")} alt="" className="sign" />}<StepPicture of={t} place={place} /></span>)}
      </div>}
      <h2 className="words">{byBoss ? `${BANG[boss] ?? "Bonk"}! Try this:` : "Too hot! Try this:"}</h2>
      <LampButton sign="again" size={38} label="Again" sound="choose" className="main" onPress={onAgain} />
      <Knob sign="map" size={14} label="Map" sound="back" className="corner-bl" onPress={onMap} />
    </Screen>
  );
}
