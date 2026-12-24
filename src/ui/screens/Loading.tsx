import { useEffect, useRef } from "react";
import type { LoadingProps } from "../api.ts";
import { drawTube } from "../hud/rings.ts";
import { img } from "../img.ts";
import { Knob, LampButton, Screen } from "../parts.tsx";
import { rocketPicture } from "../pictures.ts";
import { useFrames } from "../useFrames.ts";
import { speak } from "../voice.ts";
import { Labeled } from "./Pause.tsx";

/** The rocket warms up inside the launch ring. The ring shows what is really loaded. When nothing comes any more, the rocket sits smaller on one side, and there are two ways on: try again, or back to the map. */
export function Loading({ progress, rocket, stuck, onAgain, onMap }: LoadingProps) {
  const canvas = useRef<HTMLCanvasElement>(null), shown = useRef(0);
  useFrames((dt) => {
    const c = canvas.current;
    if (!c) return;
    const px = Math.round(c.offsetWidth * Math.min(2, devicePixelRatio));
    shown.current += (progress - shown.current) * Math.min(1, dt * 6);
    drawTube(c, px, shown.current);
  });
  useEffect(() => { if (stuck) speak("Try again!", 0); }, [stuck]);
  return (
    <Screen name="loading" className={stuck ? "stuck" : ""}>
      <div className="warm-up"><img src={img("launch")} alt="" className="rim" /><canvas ref={canvas} /><i className="glow" /><img src={rocketPicture(rocket)} alt="" className="craft" /></div>
      {stuck && <div className="ways-on">
        <Labeled word="Try again"><LampButton sign="again" size={38} label="Try again" sound="choose" onPress={onAgain} /></Labeled>
        <Labeled word="Map"><Knob sign="map" size={26} label="Map" sound="back" onPress={onMap} /></Labeled>
      </div>}
    </Screen>
  );
}
