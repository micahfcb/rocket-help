import { useEffect, useRef, type CSSProperties, type ReactNode } from "react";
import type { UiSound } from "./api.ts";
import { has, img } from "./img.ts";
import { actionPicture, level, rocketPicture, type Action } from "./pictures.ts";
import type { PlaceId } from "../contract.ts";
import { uiSound } from "./sound.ts";

/** A finger that still rests where the last screen had a button must not press the new one. */
const GUARD_MS = 250;
let openedAt = 0;

export function Screen({ name, children, className = "" }: { name: string; children: ReactNode; className?: string }) {
  useEffect(() => { openedAt = performance.now(); }, []);
  return <section className={`screen ${name} ${className}`} data-screen={name}>{children}</section>;
}

type PressProps = {
  label: string;
  onPress(): void;
  /** null: the page plays its own sound. */ sound?: UiSound | null;
  className?: string;
  style?: CSSProperties;
  children: ReactNode;
  disabled?: boolean;
  on?: boolean;
};

/** Shows the press on touch and acts on release, so that a slip can be taken back. The pressed look always ends with the finger. */
export function Press({ label, onPress, sound = "tap", className = "", style, children, disabled, on }: PressProps) {
  const el = useRef<HTMLButtonElement>(null);
  const down = (yes: boolean) => el.current?.classList.toggle("down", yes && !disabled);
  return (
    <button
      ref={el} type="button" aria-label={label} aria-pressed={on} aria-disabled={disabled} className={`press ${className}`} style={style}
      onPointerDown={() => { down(true); if (disabled) uiSound("blocked"); else if (sound) uiSound(sound); }}
      onPointerUp={() => down(false)} onPointerCancel={() => down(false)} onPointerLeave={() => down(false)}
      onClick={() => { if (!disabled && performance.now() - openedAt > GUARD_MS) onPress(); }}
    >{children}</button>
  );
}

/** A modeled button. The cap lies over the picture once more, cut out: it sinks into its ring when it is pressed, and it breathes light. */
const Cap = ({ name, sign }: { name: string; /** Only its middle is another picture. */ sign?: string }) => <><img src={img(name)} alt="" /><i className="pit" /><span className="cap"><img src={img(sign ?? name)} alt="" className={sign && "middle"} /><i className="shine" /></span></>;

/** The one main action of a screen: a launch button that glows. */
export const LampButton = ({ sign, size = 30, ...rest }: Omit<PressProps, "children"> & { sign: "play" | "next" | "check" | "again"; size?: number }) => (
  <Press {...rest} className={`lamp-button ${rest.className ?? ""}`} style={{ "--size": size, ...rest.style } as CSSProperties}>
    <i className="halo" /><Cap name="button-play" sign={sign === "play" ? undefined : `cap-${sign}`} />
  </Press>
);

/** Every other round button. */
export type KnobName = "pause" | "settings" | "rocket" | "map" | "back" | "left" | "right" | "redo";
export const Knob = ({ sign, size = 13, ...rest }: Omit<PressProps, "children"> & { sign: KnobName; size?: number }) => (
  <Press {...rest} className={`knob ${sign === "rocket" || sign === "map" ? "domed" : ""} ${rest.className ?? ""}`} style={{ "--size": size, ...rest.style } as CSSProperties}>
    <Cap name={`button-${sign}`} />
  </Press>
);

/** The count of the alarm clock: three beats, then the foot. */
export const Beats = () => <span className="beats"><i /><i /><i /><svg viewBox="0 0 44 52" aria-hidden="true"><path d="M12 49c-7-2-8-10-5-17 2-6-1-10 1-15 3-6 13-7 20-3 6 4 5 10 1 16-3 5-1 9-4 14-3 5-8 6-13 5Z" /><ellipse cx="9" cy="8" rx="5.6" ry="7" /><ellipse cx="19.5" cy="6" rx="3.9" ry="5" /><ellipse cx="27.5" cy="7.5" rx="3.5" ry="4.4" /><ellipse cx="34" cy="11.5" rx="3.2" ry="4" /><ellipse cx="38.5" cy="17.5" rx="2.9" ry="3.7" /></svg></span>;

/** Pink tree: the flame with smoke and light is real, and the one in the glass is only a picture. `data-balls`: both are in a ball, and dark smoke comes from the cap of the real one. */
export const Twin = () => <i className="twin"><span className="real"><i className="shine-on" /><span className="fumes"><i /><i /><i /></span><i className="ball" /><img src={img("flame")} alt="" /></span><span className="fake"><i className="ball" /><img src={img("flame")} alt="" /><svg viewBox="0 0 40 40" aria-hidden="true"><path d="M8 8 32 32M32 8 8 32" /></svg></span></i>;

/** Slow down: both hands are up in the air, and two eyes look at the boss or at the fire. */
export const Look = () => <i className="slow-down"><img className="who" alt="" /><span className="eyes"><i /><i /></span><img className="up" src={img("glove-flat")} alt="" /><img className="up other" src={img("glove-flat")} alt="" /></i>;

/** The knitted hand in its three signs: fist, flat, scissors. */
const FINGERS: Record<number, [x: number, y: number, long: number, turn: number][]> = {
  1: [[15, 21, 14, 0], [24, 19, 16, 0], [33, 19, 16, 0], [42, 21, 14, 0]],
  2: [[15, 7, 28, 0], [24, 3, 32, 0], [33, 3, 32, 0], [42, 7, 28, 0]],
  3: [[17, 3, 32, -14], [32, 2, 33, 12], [35, 21, 14, 0], [43, 23, 12, 0]],
};
export const HandSign = ({ of }: { of: 1 | 2 | 3 }) => <svg className={`hand-sign s${of}`} viewBox="0 0 64 64" aria-hidden="true">
  <g>{FINGERS[of]!.map(([x, y, long, turn], i) => <rect key={i} x={x} y={y} width="8.4" height={long} rx="4.2" transform={`rotate(${turn} ${x + 4} ${y + long})`} />)}
    <rect x="14" y="29" width="37" height="24" rx="10" /><rect x={of === 2 ? 3 : 14} y={of === 2 ? 27 : 36} width={of === 2 ? 20 : 24} height="8.6" rx="4.3" transform={of === 2 ? "rotate(38 13 31)" : "rotate(-8 26 40)"} /></g>
  <rect className="cuff" x="16" y="50" width="33" height="10" rx="4" />
</svg>;

/** One picture for all three signs of the glove: red is where the hand comes down, and the rocket goes where it is free. The places are parts of the width of the arena, as they are on the snow. */
export const FreePlace = () => <i className="free-place">{([1, 2, 3] as const).map((n) => <HandSign key={n} of={n} />)}<span className="floor"><i className="bad" /></span><i className="gold" /><span className="to"><i /><i /><i /></span><span className="craft"><img src={rocketPicture(level.rocket)} alt="" /></span></i>;

/** The rocket does it. Spraying is a film of two pictures: the fire burns, and then it is out. `still` shows and loads only the first. */
export const ActionPicture = ({ of, place, still = false }: { of: Action; place: PlaceId; still?: boolean }) => {
  const name = actionPicture(of, place), low = `${name}-low`;
  return <span className={`socket action ${of}`}>
    <img src={img("port")} alt="" className="rim" />
    <span className="cinema"><img src={img(name)} alt="" />{!still && has(low) && <img src={img(low)} alt="" className="after" />}</span>
    {of === "aside" && <Beats />}{of === "signal" && !has(name) && <i className="lights"><i /><i /></i>}{of === "real" && !has(name) && <Twin />}{of === "free" && !has(name) && <FreePlace />}
  </span>;
};
