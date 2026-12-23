import { useRef } from "react";
import type { LoadingProps } from "../api.ts";
import { drawTube } from "../hud/rings.ts";
import { img } from "../img.ts";
import { Screen } from "../parts.tsx";
import { rocketPicture } from "../pictures.ts";
import { useFrames } from "../useFrames.ts";

/** The rocket warms up inside the launch ring. The ring shows what is really loaded. */
export function Loading({ progress, rocket }: LoadingProps) {
  const canvas = useRef<HTMLCanvasElement>(null), shown = useRef(0);
  useFrames((dt) => {
    const c = canvas.current;
    if (!c) return;
    const px = Math.round(c.offsetWidth * Math.min(2, devicePixelRatio));
    shown.current += (progress - shown.current) * Math.min(1, dt * 6);
    drawTube(c, px, shown.current);
  });
  return (
    <Screen name="loading">
      <div className="warm-up"><img src={img("launch")} alt="" className="rim" /><canvas ref={canvas} /><i className="glow" /><img src={rocketPicture(rocket)} alt="" className="craft" /></div>
    </Screen>
  );
}
