/** The two pictures "first this, then that": on the page after a loss, and in a fight that goes nowhere. */
import { useEffect, useMemo, useRef, useState } from "react";
import type { BossId, PlaceId } from "../contract.ts";
import { createTank } from "./hud/tank.ts";
import { img } from "./img.ts";
import { ActionPicture } from "./parts.tsx";
import { isAction, TRY, type Action, type Try } from "./pictures.ts";
import { fitCanvas, useFrames } from "./useFrames.ts";

export const StepPicture = ({ of, place }: { of: Try; place: PlaceId }) => (isAction(of) ? <ActionPicture of={of} place={place} /> : <TryPicture of={of} />);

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

export type Rescue = { boss: BossId; place: PlaceId } | null;
/** In a fight: empty until somebody needs it. The Hud works without React, so it gets the switch. */
export function RescueSteps({ onReady }: { onReady(set: (what: Rescue) => void): void }) {
  const [what, set] = useState<Rescue>(null);
  useEffect(() => onReady(set), [onReady]);
  return <span className="two">{what && (TRY[what.boss] ?? []).map((t) => <StepPicture key={t} of={t} place={what.place} />)}</span>;
}
