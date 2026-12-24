/**
 * What the screens need, and what they give back. The loop (src/game, App.tsx) mounts them, all inside <Stage>.
 *
 *   <Stage onSize={(s) => scene.resize(s.w, s.h, s.ratio)}>
 *     <canvas className="scene" />
 *     <Hud ref={hud} buttons={buttons} … />      during a level
 *     <Title … /> or <Pause … /> …               at most one screen on top
 *   </Stage>
 *
 * Playing costs no React work: call `hud.frame(state, dt)` once per drawn frame, and `hud.event(ev, state)` for each event.
 * The HUD writes the held controls into `buttons`, and the loop copies them into its Input. Steering belongs to the loop.
 */
import type { BossId, Ev, Gift, Hint, LevelSetup, LevelState, Look, PlaceId, RocketId, V3 } from "../contract.ts";

// ------------------------------------------------------------ stage

/** The size of the landscape stage in CSS pixels. On an upright screen the whole stage is turned by a quarter. */
export type StageSize = { w: number; h: number; ratio: number; turned: boolean };

/** `toStage` in size.ts turns a pointer position into stage pixels, also when the stage is turned. Use it for steering. */
export type StageProps = {
  onSize?(size: StageSize): void;
  settings: Settings;
  children?: React.ReactNode;
};

// ------------------------------------------------------------ settings and progress

export type Settings = {
  music: boolean;
  effects: boolean;
  /** Which hand holds the buttons. */
  side: "right" | "left";
  /** Reduced motion. Start it from the system setting. */
  calm: boolean;
};

export type Goals = LevelState["goals"];

/** One stop on the solar map, in order from the bottom to the top. */
export type MapStop = {
  id: PlaceId;
  /** "dark" cannot be opened yet: it is not won free, or not finished. */
  state: "dark" | "burning" | "saved";
  /** The best so far. */
  goals: Goals;
  /** Dark, but finished: it opens when the one before it is saved. Every other dark planet says "Coming soon". */
  locked?: boolean;
};

/** Things that the player has done once. The hand never comes back for them, unless `hint` stays for a long time. */
export type Learned = Partial<Record<Hint, boolean>>;

// ------------------------------------------------------------ play

/** Held controls. The HUD changes this object in place. The loop only reads it. */
export type Buttons = {
  water: boolean; fire: boolean; slots: [boolean, boolean, boolean]; launch: boolean;
  /** The sign at the edge was tapped: the thing that it shows. The controls send it once as `Input.tap` and set it back to null. */
  tap?: V3 | null;
};
export const noButtons = (): Buttons => ({ water: false, fire: false, slots: [false, false, false], launch: false });

export type HudHandle = {
  frame(state: LevelState, dt: number): void;
  event(ev: Ev, state: LevelState): void;
  /** Lets go of every button. Call it on pause and when the page loses focus. */
  release(): void;
};

export type HudProps = {
  ref?: React.Ref<HudHandle>;
  buttons: Buttons;
  onPause(): void;
  settings: Settings;
  learned: Learned;
  onLearned?(hint: Hint): void;
  /** SceneApi.project. Hints that belong to a place in the world point at it. */
  project?(p: V3): [number, number] | null;
  /** Rocket in the small pictures. */
  rocket: RocketId;
};

// ------------------------------------------------------------ screens

export type TitleProps = {
  onPlay(): void; onSettings(): void; onRockets?(): void;
  /** True when the 3D scene is drawn behind the title. Without it the title brings its own picture. */
  live?: boolean;
};
export type RocketsProps = {
  rocket: RocketId; onPick(rocket: RocketId): void; onBack?(): void;
  /** The looks that the player owns, in the order in which they came. Empty: no row. */
  looks: Look[];
  /** What the rocket wears now: one water and one trail at most. */
  wear: NonNullable<LevelSetup["wear"]>;
  /** A tap on a look: it goes on, or off when the rocket wears it. The page stays open, and `wear` changes. */
  onWear(look: Look): void;
};
export type SolarMapProps = {
  stops: MapStop[];
  /** The stop in the middle of the view at the start. */
  at: PlaceId;
  /** A planet was just saved: first show all eleven planets for about 2 s, then go to `at`. A tap skips it. */
  journey?: boolean;
  rocket: RocketId;
  onGo(place: PlaceId): void;
  onRockets(): void;
  onSettings(): void;
};
/** Phase "gift". The scene stays visible behind it. */
export type GiftProps = { offer: [Gift, Gift]; rocket: RocketId; onChoose(gift: Gift): void };
export type ResultProps = {
  place: PlaceId;
  rocket: RocketId;
  goals: Goals;
  /** The power or the look that was just taken. */
  power?: Gift;
  onNext(): void;
  onAgain(): void;
};
export type LossProps = {
  to: "boss" | "heat";
  boss: BossId;
  place: PlaceId;
  rocket: RocketId;
  /** The planet got too hot while the tank was empty: then the first picture shows how to fill it at the lake. */
  dry?: boolean;
  onAgain(): void;
  onMap(): void;
};
export type PauseProps = {
  /** The graphics card has lost the picture, and it is built again: the big button waits. */
  waiting?: boolean; onContinue(): void; onAgain(): void; onMap(): void; onSettings(): void;
};
export type SettingsProps = { settings: Settings; onChange(settings: Settings): void; onBack(): void };
export type LoadingProps = {
  progress: number; rocket: RocketId;
  /** Nothing has come for a while, or it has failed: two big buttons come. What is still on its way goes on behind them. */
  stuck?: boolean;
  onAgain(): void; onMap(): void;
};

// ------------------------------------------------------------ sound

/** Give the screens AudioApi.ui once: `connectSound((s) => audio.ui(s))`. Every control then plays by itself. */
export type UiSound = "tap" | "back" | "choose" | "blocked" | "open" | Look;
