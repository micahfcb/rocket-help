import { useEffect, useRef, type CSSProperties, type ReactNode } from "react";
import type { UiSound } from "./api.ts";
import { has, img } from "./img.ts";
import { actionPicture, type Action } from "./pictures.ts";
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
  sound?: UiSound;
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
      onPointerDown={() => { down(true); uiSound(disabled ? "blocked" : sound); }}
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

/** The rocket does it. Spraying is a film of two pictures: the fire burns, and then it is out. `still` shows and loads only the first. */
export const ActionPicture = ({ of, place, still = false }: { of: Action; place: PlaceId; still?: boolean }) => {
  const name = actionPicture(of, place), low = `${name}-low`;
  return <span className={`socket action ${of}`}>
    <img src={img("port")} alt="" className="rim" />
    <span className="cinema"><img src={img(name)} alt="" />{!still && has(low) && <img src={img(low)} alt="" className="after" />}</span>
    {of === "aside" && <Beats />}
  </span>;
};
