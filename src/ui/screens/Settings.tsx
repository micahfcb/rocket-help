import type { Settings as Values, SettingsProps } from "../api.ts";
import { img } from "../img.ts";
import { Knob, Press, Screen } from "../parts.tsx";

const buildId = () => document.querySelector<HTMLMetaElement>('meta[name="build"]')?.content ?? "dev";

/** Four real switches on one plate. A change is heard or seen at once. */
export function Settings({ settings, onChange, onBack }: SettingsProps) {
  const flip = (patch: Partial<Values>) => onChange({ ...settings, ...patch });
  const left = settings.side === "left";
  return (
    <Screen name="settings" className="veil">
      <div className="panel">
        <Toggle sign="music" word="Music" on={settings.music} onFlip={(music) => flip({ music })} />
        <Toggle sign="sound" word="Sounds" on={settings.effects} onFlip={(effects) => flip({ effects })} />
        <Toggle sign="calm" word="Less motion" on={settings.calm} onFlip={(calm) => flip({ calm })} />
        <div className="toggle">
          <img src={img("sign-side")} alt="" className={`sign ${left ? "mirrored" : ""}`} />
          <Press label={left ? "Buttons are on the left" : "Buttons are on the right"} className={`side-switch ${left ? "to-left" : ""}`} onPress={() => flip({ side: left ? "right" : "left" })}>
            <img src={img("switch-off")} alt="" />
          </Press>
          <span>{left ? "Left hand" : "Right hand"}</span>
        </div>
      </div>
      <Knob sign="back" size={15} label="Back" sound="back" className="corner-tl" onPress={onBack} />
      <p className="build" data-build-label>Build {buildId()}</p>
    </Screen>
  );
}

const Toggle = ({ sign, word, on, onFlip }: { sign: "music" | "sound" | "calm"; word: string; on: boolean; onFlip(on: boolean): void }) => (
  <div className={`toggle ${on ? "is-on" : ""}`}>
    <img src={img(`sign-${sign}`)} alt="" className="sign" />
    <Press label={word} on={on} onPress={() => onFlip(!on)}><img src={img(on ? "switch-on" : "switch-off")} alt="" /></Press>
    <span>{word}</span>
  </div>
);
