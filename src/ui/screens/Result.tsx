import type { Goals, ResultProps } from "../api.ts";
import { img } from "../img.ts";
import { Knob, LampButton, Screen } from "../parts.tsx";
import { planet } from "../pictures.ts";
import type { PlaceId } from "../../contract.ts";

/** Three round pictures: the planet is saved, no house burned, every child got a present. */
export function GoalMarks({ place, goals, className = "" }: { place: PlaceId; goals: Goals; className?: string }) {
  const marks = [
    { on: goals.saved, label: "Planet saved", src: planet(place, goals.saved ? "saved" : "dark"), big: true },
    { on: goals.noHouseLost, label: "No house burned", src: img(goals.noHouseLost ? "house" : "house-off") },
    { on: goals.allPresents, label: "All presents given", src: img(goals.allPresents ? "gift" : "gift-off") },
  ];
  return (
    <ul className={`goals ${className}`}>{marks.map((m) => (
      <li key={m.label} className={m.on ? "won" : "open"} aria-label={`${m.label}: ${m.on ? "yes" : "not yet"}`}>
        <i className="halo" /><img src={img("slot")} alt="" className="rim" /><img src={m.src} alt="" className={`goal-picture ${m.big ? "globe" : ""}`} /><img src={img("small-glass")} alt="" className="rim" />
      </li>
    ))}</ul>
  );
}

export const Result = ({ place, goals, onNext, onAgain }: ResultProps) => (
  <Screen name="result" className="veil-low">
    <h2 className="words"><span className="name-plate">Planet saved!</span></h2>
    <GoalMarks place={place} goals={goals} className="one-by-one" />
    <LampButton sign="next" size={34} label="Next" sound="choose" className="main" onPress={onNext} />
    <Knob sign="again" size={17} label="Again" className="corner-bl" onPress={onAgain} />
  </Screen>
);
