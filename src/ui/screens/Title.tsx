import type { TitleProps } from "../api.ts";
import { img } from "../img.ts";
import { Knob, LampButton, Screen } from "../parts.tsx";

/** The name hangs in the live scene as a sign of the rocket's own metal, and the fires of the scene flicker on it.
    Until the scene runs behind it (`live`), the title shows its own picture of the game. */
export const Title = ({ onPlay, onSettings, onRockets, live }: TitleProps) => (
  <Screen name="title">
    {!live && (
      <div className="cover" aria-hidden="true">
        <div className="cover-set">
          <img src={img("cover")} alt="" className="cover-land" />
          <i className="cover-glow" />
          <img src={img("cover-star")} alt="" className="cover-star" />
          <img src={img("cover-ornament")} alt="" className="cover-ornament" />
          <img src={img("cover-rocket")} alt="" className="cover-rocket" />
          <img src={img("cover-present")} alt="" className="cover-present" />
        </div>
      </div>
    )}
    <h1 className="sign-title" aria-label="Rocket Help">
      <img src={img("title")} alt="" /><img src={img("title-fire")} alt="" className="flicker" />
    </h1>
    <LampButton sign="play" size={36} label="Play" sound="choose" className="main" onPress={onPlay} />
    <Knob sign="settings" size={12} label="Settings" sound="open" className="corner-tr" onPress={onSettings} />
    {onRockets && <Knob sign="rocket" size={17} label="Rockets" sound="open" className="corner-bl" onPress={onRockets} />}
  </Screen>
);
