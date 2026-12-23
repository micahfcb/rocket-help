import { useEffect, useRef, type CSSProperties, type ReactNode } from "react";
import type { UiSound } from "./api.ts";
import { img } from "./img.ts";
import { Sign, type SignName } from "./signs.tsx";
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

/** The one main action of a screen: the rocket's round window with the light on. */
export const LampButton = ({ sign, size = 30, ...rest }: Omit<PressProps, "children"> & { sign: "play" | "next" | "check" | "again"; size?: number }) => (
  <Press {...rest} className={`lamp-button ${rest.className ?? ""}`} style={{ "--size": size, ...rest.style } as CSSProperties}>
    <i className="halo" /><img src={img("lamp")} alt="" /><img src={img(`sign-${sign}`)} alt="" className="cut" />
  </Press>
);

/** Every other round button. */
export const Knob = ({ sign, size = 13, ...rest }: Omit<PressProps, "children"> & { sign: SignName; size?: number }) => (
  <Press {...rest} className={`knob ${rest.className ?? ""}`} style={{ "--size": size, ...rest.style } as CSSProperties}>
    <img src={img("knob")} alt="" /><Sign name={sign} />
  </Press>
);
