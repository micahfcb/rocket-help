import { useEffect } from "react";
import type { Goals, ResultProps } from "../api.ts";
import { img } from "../img.ts";
import { ActionPicture, Knob, LampButton, Screen } from "../parts.tsx";
import { housePicture, smallPlanet, type Action } from "../pictures.ts";
import { speak } from "../voice.ts";
import type { PlaceId } from "../../contract.ts";

type Mark = { on: boolean; label: string; src: string; big?: boolean; /** What earns it next time. */ todo: Action };

/** Three round pictures: the planet is saved, no house burned, every child got a present.
    What is done shines and has a green check. What is not done shows the rocket doing it, as at the start of that part of the level, and beside it what it is for. */
export function GoalMarks({ place, goals, className = "", plain }: { place: PlaceId; goals: Goals; className?: string; /** On the map: each goal is its own large thing, done or not: the planet, a house, a present. What is open has an empty place for the check. */ plain?: boolean }) {
  const marks: Mark[] = [
    { on: goals.saved, label: "Planet saved", src: smallPlanet(place, plain && !goals.saved ? "burning" : "saved"), big: true, todo: "spray" },
    { on: goals.noHouseLost, label: "No house burned", src: housePicture(place), todo: "spray" },
    { on: goals.allPresents, label: "All presents given", src: img("gift"), todo: "give" },
  ];
  return (
    <ul className={`goals ${className}`}>{marks.map((m) => (
      <li key={m.label} className={m.on ? "won" : plain ? "wanted" : "open"} aria-label={`${m.label}: ${m.on ? "yes" : "not yet"}`}>
        {m.on || plain
          ? <><i className="halo" /><img src={img("slot")} alt="" className="rim" /><img src={m.src} alt="" className={`goal-picture ${m.big ? "globe" : ""}`} /><img src={img("small-glass")} alt="" className="rim" />{m.on ? <img src={img("button-done")} alt="" className="check" /> : <i className="check" />}</>
          : <><ActionPicture of={m.todo} place={place} /><img src={m.src} alt="" className="prize" /></>}
      </li>
    ))}</ul>
  );
}

/** Said after the title. Only one thing for the next time. */
const praise = (g: Goals) => (!g.noHouseLost ? "Planet saved! Next time, save the houses too!" : !g.allPresents ? "Planet saved! Next time, bring all the presents!" : "Planet saved! You did it all!");

export const Result = ({ place, goals, onNext, onAgain }: ResultProps) => {
  useEffect(() => { speak(praise(goals)); }, []);
  return (
    <Screen name="result" className="veil-low">
      <h2 className="words"><span className="name-plate">Planet saved!</span></h2>
      <GoalMarks place={place} goals={{ ...goals, saved: true }} className="one-by-one" />
      <LampButton sign="next" size={34} label="Next" sound="choose" className="main" onPress={onNext} />
      <Knob sign="redo" size={17} label="Again" className="corner-bl" onPress={onAgain} />
    </Screen>
  );
};
