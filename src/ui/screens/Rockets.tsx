import { useEffect, useRef, useState } from "react";
import type { RocketId } from "../../contract.ts";
import type { RocketsProps } from "../api.ts";
import { Knob, LampButton, Screen } from "../parts.tsx";
import { rocketPicture } from "../pictures.ts";
import { createShowroom, type Showroom } from "../showroom.ts";
import { toStage } from "../size.ts";
import { uiSound } from "../sound.ts";
import { fitCanvas, useFrames } from "../useFrames.ts";

const ORDER: RocketId[] = [5, 1, 2, 3, 4];

/** One rocket at a time, the real model, turning on its stand. A finger turns it, a swipe or an arrow brings the next one. */
export function Rockets({ rocket, onPick, onBack }: RocketsProps) {
  const [at, setAt] = useState(Math.max(0, ORDER.indexOf(rocket))), [ready, setReady] = useState<RocketId | null>(null), [take, setTake] = useState(0);
  const canvas = useRef<HTMLCanvasElement>(null), room = useRef<Showroom | null>(null);
  const finger = useRef({ id: -1, x: 0, sum: 0 }).current;
  const id = ORDER[at]!;
  const turn = (by: number) => { setAt((k) => (k + by + ORDER.length) % ORDER.length); uiSound("choose"); };

  useEffect(() => {
    let again = 0;
    // Without a second 3D view the picture of the rocket stays. Two more tries, each on a new canvas.
    try { room.current = createShowroom(canvas.current!); } catch { if (take < 2) again = window.setTimeout(() => setTake(take + 1), 300); }
    return () => { clearTimeout(again); room.current?.dispose(); room.current = null; };
  }, [take]);
  useEffect(() => {
    let alive = true;
    setReady(null);
    room.current?.show(id).then(() => { if (alive) setReady(id); }, () => undefined);
    return () => { alive = false; };
  }, [id, take]);
  useEffect(() => {
    const key = (e: KeyboardEvent) => { if (e.key === "ArrowRight") turn(1); else if (e.key === "ArrowLeft") turn(-1); };
    addEventListener("keydown", key);
    return () => removeEventListener("keydown", key);
  }, []);
  useFrames((dt) => {
    if (!canvas.current || !room.current) return;
    if (fitCanvas(canvas.current, 1.5)) room.current.resize();
    room.current.render(dt);
  });

  return (
    <Screen name="rockets">
      <div className="hangar"
        onPointerDown={(e) => { finger.id = e.pointerId; finger.x = toStage(e.clientX, e.clientY)[0]; finger.sum = 0; }}
        onPointerMove={(e) => { if (e.pointerId !== finger.id) return; const x = toStage(e.clientX, e.clientY)[0]; room.current?.turn((x - finger.x) * .012); finger.sum += x - finger.x; finger.x = x; }}
        onPointerUp={() => { finger.id = -1; if (Math.abs(finger.sum) > innerWidth * .16) turn(finger.sum < 0 ? 1 : -1); }}
        onPointerCancel={() => { finger.id = -1; }}>
        <i className="beam" />
        <canvas key={`view${take}`} ref={canvas} className={ready === id ? "live" : ""} />
        <img key={id} src={rocketPicture(id)} alt="" className={`still ${ready === id ? "gone" : ""}`} />
      </div>
      <Knob sign="left" size={18} label="Rocket before" className="side-left" onPress={() => turn(-1)} />
      <Knob sign="right" size={18} label="Next rocket" className="side-right" onPress={() => turn(1)} />
      <div className="lamps" aria-hidden="true">{ORDER.map((r) => <i key={r} className={r === id ? "on" : ""} />)}</div>
      <LampButton sign="check" size={33} label="Take this one" sound="choose" className="main" onPress={() => onPick(id)} />
      {onBack && <Knob sign="back" size={13} label="Back" sound="back" className="corner-tl" onPress={onBack} />}
    </Screen>
  );
}
