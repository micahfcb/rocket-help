import type { PauseProps } from "../api.ts";
import { Knob, LampButton, Screen } from "../parts.tsx";

/** The world stays visible. One large way back, three small ones out. */
export const Pause = ({ waiting, onContinue, onAgain, onMap, onSettings }: PauseProps) => (
  <Screen name="pause-screen" className="veil">
    <LampButton sign="play" size={42} label={waiting ? "Wait" : "Go on"} sound="choose" className={`center ${waiting ? "waits" : ""}`} disabled={waiting} onPress={onContinue} />
    <div className="row-bottom">
      <Labeled word="Again"><Knob sign="redo" size={18} label="Start this planet again" onPress={onAgain} /></Labeled>
      <Labeled word="Map"><Knob sign="map" size={18} label="Map" sound="back" onPress={onMap} /></Labeled>
      <Labeled word="Settings"><Knob sign="settings" size={18} label="Settings" sound="open" onPress={onSettings} /></Labeled>
    </div>
  </Screen>
);

export const Labeled = ({ word, children }: { word: string; children: React.ReactNode }) => (
  <div className="labeled">{children}<span>{word}</span></div>
);
