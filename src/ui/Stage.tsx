import { useLayoutEffect, useRef } from "react";
import type { StageProps } from "./api.ts";
import { measureStage } from "./size.ts";
import { TurnDevice } from "./TurnDevice.tsx";
import { allowVoice } from "./voice.ts";

/** The landscape stage. It also keeps the browser's own gestures away: zoom, selection, long-press menu, pull to refresh. */
export function Stage({ onSize, settings, children }: StageProps) {
  const el = useRef<HTMLDivElement>(null);
  const tell = useRef(onSize);
  tell.current = onSize;

  useLayoutEffect(() => {
    const fit = () => {
      const s = measureStage(), node = el.current!;
      node.style.setProperty("--u", `${s.unit}px`);
      node.style.setProperty("--screen-u", `${s.screenUnit}px`);
      node.style.width = `${s.w}px`;
      node.style.height = `${s.h}px`;
      node.classList.toggle("turned", s.turned);
      node.classList.toggle("wide", s.h / s.screenUnit < 96);
      node.classList.toggle("snug", s.w / s.h < 1.55);
      tell.current?.(s);
    };
    fit();
    const stop = (e: Event) => e.preventDefault();
    const blocked = ["contextmenu", "selectstart", "dragstart", "gesturestart", "dblclick"];
    addEventListener("resize", fit);
    for (const type of blocked) document.addEventListener(type, stop);
    document.addEventListener("touchmove", stop, { passive: false });
    return () => {
      removeEventListener("resize", fit);
      for (const type of blocked) document.removeEventListener(type, stop);
      document.removeEventListener("touchmove", stop);
    };
  }, []);

  useLayoutEffect(() => allowVoice(settings.effects), [settings.effects]);

  return (
    <div ref={el} className={`stage ${settings.side === "left" ? "left-hand" : ""} ${settings.calm ? "calm" : ""}`}>
      {children}
      <TurnDevice />
    </div>
  );
}
