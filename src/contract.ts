/**
 * The one interface between the rules (src/sim), the picture (src/scene), the sound (src/audio)
 * and the screens (src/ui, src/game). Only types and tiny constants live here.
 *
 * Units: metres and seconds. The rocket is ROCKET_H tall. The rules run in fixed steps of STEP,
 * and the picture may run at any rate. The picture never changes the rules.
 *
 * Every phase has its own space, right-handed, y up:
 *  - launch, climb: the path goes along +y, so the rocket really flies up. x is right. z is toward the camera.
 *    The camera sits below and behind the rocket and looks up along the path.
 *  - planet, presents, gift: the globe's centre is the origin.
 *  - inside: a tunnel along -z from the origin, which opens into a cave.
 *  - boss: the rocket moves in the plane z = 0. The boss is in front of it, at negative z. The planet hangs behind and below.
 */
export const STEP = 1 / 60;
export const ROCKET_H = 2;
/** Radius of a planet's ground, before hills and lakes. */
export const GLOBE_R = 16;
/** Normal flying height over the ground. */
export const HOVER = 4.5;
export const HEARTS = 4;
/** Reach of the rocket from the middle of the path (climb) and of the view (boss). */
export const CLIMB_X = 7;
export const CLIMB_Z = 4;
export const ARENA_X = 9;
export const ARENA_Y = 5;

export type V3 = [number, number, number];

export type PlaceId = "pink" | "ice" | "red" | "green" | "orange"
  | "honey" | "sea" | "autumn" | "farm" | "race" | "tree"; // not all of them have rules yet
export type BossId = "egg" | "letters" | "unicorn" | "hose" | "teeth"
  | "clock" | "umbrella" | "boot" | "pot" | "light" | "glove";
export type RocketId = 1 | 2 | 3 | 4 | 5;

/** What the rocket can shoot. Water and fire are always there. The others are found and carried in two slots. */
export type Found = "wheel" | "star" | "ornament" | "land";
export type Tool = "water" | "fire" | Found;

/** What the children of saved planets gave. Kept after a loss. */
export type Power = "tank" | "reach" | "heart" | "slot" | "split" | "magnet";
/** Once every power is there, the children give looks: another water, or another trail behind the rocket. They only change the picture. */
export type WaterLook = "rainbow" | "gold" | "candy";
export type TrailLook = "stars" | "bubbles" | "sprinkles";
export type Look = WaterLook | TrailLook;
export type Gift = Power | Look;

export type LevelSetup = {
  place: PlaceId;
  rocket: RocketId;
  powers: Power[];
  /** What the player owns of the looks, and which water and trail the rocket has now. */
  looks?: Look[];
  wear?: { water?: WaterLook; trail?: TrailLook };
  seed: number;
  /** Losses in a row in this place. The rules help quietly, and the way back gets shorter. */
  losses: number;
  /** -1 gentler, 0 normal, 1 harder. Chosen quietly from recent results. */
  help: number;
};

/** One control frame. Movement is relative: how far the finger moved, in screen heights. Buttons are "held now". */
export type Input = {
  dx: number;
  dy: number;
  water: boolean;
  fire: boolean;
  /** The two weapon slots, three with the power "slot". */
  slots: [boolean, boolean, boolean];
  /** The launch button, held while the ring fills. Also skips the short films. */
  launch: boolean;
  /** A finger rests on the steering area, also when it does not move. Letting go makes the rocket hover. */
  touch?: boolean;
  /** Pointing: where the finger is, as a point of the current space (SceneApi.pick). The rocket flies there while `touch` is on. */
  at?: V3;
  /**
   * The player touched a thing (src/sim/targets.ts lists them, the loop finds the nearest one on the screen within 90 px and gives its place),
   * or tapped the ground. The rocket flies there by itself, also after letting go. `LevelState.goal` says where.
   */
  tap?: V3;
  /** This tap was on the sign at the edge of the picture, and not on the thing itself. */
  sign?: boolean;
  /** Keyboard: the direction that is held, -1 to 1, right and up. Instead of dx and dy. */
  hold?: [number, number];
};

export type Phase =
  | "launch" | "climb"
  | "arrive" // the planet comes close, no danger
  | "planet" // fires outside, and the search for the hidden one
  | "enter" | "inside" | "exit"
  | "bossIntro" // the boss shows its trick, no harm
  | "boss"
  | "bossOut" // it leaves in a funny way
  | "presents" // collect them and hand them over
  | "gift" // the children offer two powers
  | "won" | "lost";

export type RocketState = {
  pos: V3;
  /** Unit vectors: where the nose points, and where its window side points. */
  nose: V3;
  up: V3;
  /** Speed in metres per second, for the engine flame and the sound. */
  speed: number;
  /** -1 to 1: leaning into a turn. */
  bank: number;
  /** Seconds of safety left after a hit. The picture blinks. */
  safe: number;
  /** Gunk on the window side, 0 to 1. Water washes it off. */
  gunk: number;
  /**
   * On the globe and in the cave: the direction "up on the screen", along the ground. The controls are relative to it,
   * so the camera must sit behind the rocket along it, without a delay of its own. The nose may point elsewhere.
   */
  view?: V3;
};

export type Fire = {
  id: number;
  pos: V3;
  /** Points away from the ground. */
  normal: V3;
  /** 0 is out. 1 to 5 while burning, and it changes smoothly. */
  size: number;
  /** 0 to 1: how well water hits the root right now. Drives steam. */
  wet: number;
  /** 0 to 1: water hits only the tips. A little steam, no effect. */
  miss: number;
  /** Hidden fires only: 0 to 1 while it draws in air. At 1 it blows out a ring of flame that reaches BLOW_R (src/sim/tuning.ts). */
  breath?: number;
  /** A small burning thing on the climb: it moves with a floating thing, and water puts it out. No ground, no burnt patch. `normal` points toward the camera. */
  adrift?: boolean;
  /** Outside fires: which entry of `PlaceDef.fires` it came from. The flames of a group share it, and so does the spark that shows where a fire will land. In the cave: 0, also for the two small flames that the hidden fire throws. */
  source?: number;
  /** Orange planet: it burns in the chimney of this house, by index in PlaceDef.houses. `pos` is the chimney top. No burnt patch on the ground. While it jumps along a washing line, it is the house that it comes from. */
  roof?: number;
  /** Sea planet: 0 to 1, how much fog hides it. 1: only a wide warm glow. 0, or no value: it shows clearly, because the beam lies on it. */
  fog?: number;
  /** Vegetable planet: 0 to 1, how deep it is in the earth. From 0.5 on no flame shows, and `pos` is the smoking hump that runs. */
  under?: number;
  /** On the climb of the red planet: it burns in all colours. Water on it leaves a dark feather that turns white. */
  rainbow?: boolean;
};

/** The way in to a hidden fire. Smoke leaves it as long as the hidden fire burns. */
export type Opening = {
  pos: V3; normal: V3; smoke: number; open: number;
  /** Kind "ice": where the light of the hidden fire is now, on the ice. It wanders, and rests at the thin place. */
  glow?: V3;
  /** Kind "ice": 0 to 1, bubbles under the ice at `pos`. */
  bubbles?: number;
  /** Kind "present": how far the ribbon, the paper and the wooden box are open, each 0 to 1. Without it all are closed. */
  layers?: [number, number, number];
};

export type ThingKind = Found
  | "heart" // drifts by in a boss fight when few are left
  | "sprinkle" | "present" | "racecar" | "monster" | "icechunk"
  | "block" | "plant" // letter blocks (skin 0 to 3: B, O, S, S), and a space plant with stalks that a star cuts. `alert` 1: cut
  | "feather" // dark, and with `alert` 0 to 1 it turns white and fluffy: the clue of the red planet
  | "drop" // a ball of lake water that floats: it puts out what it touches, or washes the rocket
  | "lamp" // green planet, climb: a small lamp with a red beam. The beam ends at `aim`. A glass ball (an ornament with skin 1) sends it back, and the lamp bursts
  | "apple" // orange planet, climb: a big apple with a bite out of it, only a clue
  | "landbite" // orange planet, climb: a piece of a street with tooth marks, only a clue
  | "waxlump" // honey planet, climb: a lump of wax with one lid. `skin` 0: a quiet lid, 1: the hot one (dark, bulging, fast drips), and a small flame is behind it. `alert` 0 to 1: how soft the lid is. At 1 it is open: event "lid", and the lump is gone
  | "honeydrop" // honey planet, inside: `alert` 0 to 1 it grows on the ceiling, then it falls slowly to `aim`. Whoever it hits is sticky (`rocket.gunk`) and slow until water washes it off
  | "snapper" // orange planet, climb: a hungry shell. `alert` 0 to 1 is how far it is open, and it snaps. A piece of land jams it: event "jam", and it stays open
  | "buoy" // sea planet, climb: a buoy with a lamp in a small bank of fog. `lit` 0 to 1: the lamp shines and the fog is gone
  | "parasol" // sea planet, climb: a small shy umbrella. `alert` 0 shut, 1 open. It does nothing
  | "puffball" // autumn planet, climb: a small round mushroom with a nose. `alert` 0 to 1 it breathes in, then it sneezes a few leaves: event "puff". It does nothing else
  | "sprout" // vegetable planet, climb: a ball of earth with a carrot. `alert` 0 to 1: the carrot wiggles, and at 1 it pops out (event "pop"). After that `lit` is 1: the carrot is gone. The two others of the three stay shut
  | "signal" // race track, climb: a floating traffic light beside a row of race cars (`skin` 1) that crosses the way. `lit` 0 to 1: it is red, and the cars brake
  | "mirrorball" // pink tree, climb: two or three balls of silver glass fly ahead side by side. All show a flame, and one is real: there `alert` goes to 1, it smokes and trembles. `lit` 1: it is open, or dark. Event "ball"
  | "shell"; // eggshell with tyre tracks and other clues. `skin` says which

/** Anything that floats. Everything drifts and turns: the picture derives the turning from `id` and time. */
export type Thing = {
  id: number;
  kind: ThingKind;
  skin: number;
  pos: V3;
  /** Rough radius that touches. */
  r: number;
  /** 0 to 1: monsters open their eyes, cars start, before they do something. */
  alert: number;
  /** Big rocks in a boss fight: 0 to 1 in the second before the push of a charge can hurt who hides behind. Shake and glow with it. */
  warn?: number;
  /** Big rocks in stage 1 of a boss fight, 0 to 1: "come behind me". Only while the player has not found out by itself. `LevelState.tip` is "hide" at the same time. */
  glow?: number;
  /** Found things while all slots are full: 0 to 1, how long the rocket has been beside it. At 1 it is swapped in. Draw it as a filling bubble. */
  hold?: number;
  /** Kind "lamp": where its beam ends. Without it the lamp is dark. Kind "honeydrop": the place on the floor where it lands. Mark it. */
  aim?: V3;
  /** Kind "waxlump" with the hot lid: 0 to 1, water on it steams. */
  steam?: number;
  /** Kind "buoy": 0 to 1, how bright its lamp is. At 1 the fog around it is gone. */
  lit?: number;
};

export type Shot = { id: number; kind: Tool | "gunk" | "laser" | "rainbow"; pos: V3; vel: V3; mine: boolean;
  /** Kind "rainbow", a slow wheel of fire: its radius in metres, how much of it is left (water makes it 0), and true when it is only sparkles. */
  r?: number; left?: number; fake?: boolean };

export type Jet = {
  on: boolean;
  /** 0 to 1. Falls when the tank runs dry: then it only drips. */
  pressure: number;
  from: V3;
  /** Where the water lands. The picture draws the arc between them. */
  to: V3;
  /** Normal of the surface that is hit, or null in empty space. */
  hit: V3 | null;
  /** The mark for the landing point, also while nothing sprays. `aimOn` is true when it lies on something that counts. */
  aim?: V3;
  aimOn?: boolean;
  /** "fire" for the flame thrower on the same line. */
  kind: "water" | "fire";
};

export type BossState = {
  id: BossId;
  pos: V3;
  nose: V3;
  /** Name of the pose or action. Each boss file lists its own. Shared ones: "idle" "sign" "attack" "open" "hurt" "wrong" "out". */
  act: string;
  /** Seconds since the act began, and how long it lasts. */
  t: number;
  len: number;
  /** 0, 1, 2: how much of it is beaten. Visible on its body. */
  stage: number;
  /** Free numbers of this boss, listed in its file. For example the egg's "hard" 0 to 1. */
  v: Record<string, number>;
};

export type Slot = { kind: Found; left: number } | null;

export type LevelState = {
  setup: LevelSetup;
  phase: Phase;
  /** Seconds in this phase, and in the level. */
  t: number;
  time: number;
  rocket: RocketState;
  hearts: number;
  maxHearts: number;
  /** 0 to 1. */
  tank: number;
  slots: Slot[];
  /** The launch ring, 0 to 1, with the best release at `launchBest`. */
  launchRing: number;
  launchBest: number;
  /** 0 to 1 along the climb. */
  climb: number;
  /** Sprinkles collected in this level, and seconds of boost left. Every tenth sprinkle gives a boost. */
  sprinkles?: number;
  boost?: number;
  fires: Fire[];
  opening: Opening | null;
  /** 0 to 1: how close the planet is to being too hot. */
  heat: number;
  /** The last seconds before the planet gets too hot, 0 to 1. Above 0 the screen must warn clearly: a player with full hearts can lose here. */
  tooHot?: number;
  /** Boss fight: a long time without a hit on the boss. The two pictures of the loss page help now, not only after a loss. */
  stuck?: boolean;
  /** The player presses everything all the time and does not look. Nothing counts against the boss, and the planet gets hot. It ends 2 s after the last unasked press. In a fight a shot then does not leave its slot, and for the first 15 s of it no attack takes a heart. */
  wild?: boolean;
  things: Thing[];
  shots: Shot[];
  jet: Jet;
  boss: BossState | null;
  presents: { held: number; given: number; total: number };
  /** 0 to 1: how much of the planet celebrates already. The picture sweeps the change over the globe from `partyFrom`. */
  party: number;
  partyFrom: V3;
  offer: [Gift, Gift] | null;
  goals: { saved: boolean; noHouseLost: boolean; allPresents: boolean };
  /** Houses that burned, by index in PlaceDef.houses. */
  housesLost: number[];
  /** 0 to 1 per house: how scorched it is by a fire beside it. At 1 it is lost. Water on the fire stops it. */
  houseHeat?: number[];
  /** Children that hold a present, by index in PlaceDef.kids. */
  kidsGiven?: number[];
  /** While the rocket carries a present: the child that gets it. Mark it. The rocket flies there by itself, unless the player steers. */
  give?: { kid: number; pos: V3 } | null;
  /**
   * Sea planet: the light of the lighthouse. `on`: the player has switched it to a target. Before that the lamp only turns slowly and melts no fog. `to`: the entry of `fires` it lies on, or null for the ferry.
   * `dir`: where the middle of its light lies now, a direction on the ball. The picture swings it there by itself in 0.5 s. `wide`: radius of the bright place in metres, 4.2 when it is missing.
   */
  beam?: { on: boolean; to: number | null; dir: Dir; wide?: number };
  /**
   * Sea planet, inside: the deck of the ferry. `wave` of `waves`, counted from 0: which group of fires burns now. `breath` 0 to 1 and back: the deck rises and sinks between two waves, because the ferry is alive.
   * `wake` 0 to 1: its eye opens, at the start of the phase "exit".
   */
  deck?: { wave: number; waves: number; breath: number; wake: number };
  /**
   * Autumn planet: the wind. It blows everywhere, at a place `p` along `cross(axis, p)`. `axis`: now, a unit vector that swings to the new direction in 1.2 s. `to`: its number in PlaceDef.wind.axes, `next`: the number after it.
   * `cap` 0 to 1: how far the cap of the mill has swung from `to` to `next`. `left`: seconds until the wind turns. `ask` 0 to 1: the rocket stands at the mill: show the marks of `piles`.
   */
  wind?: { axis: Dir; to: number; next: number; cap: number; left: number; ask: number };
  /**
   * Autumn planet: the piles of leaves, one for each entry of PlaceDef.piles. `smoke` 0 to 1: burning leaves land on it, and at 1 it burns. `wet` 0 to 1: at 1 it is safe for good. `burnt`: it has burnt, or burns now.
   * `next` 0 to 1: the mark after a visit to the mill: the wind blows here next.
   */
  piles?: { smoke: number; wet: number; burnt: boolean; next: number }[];
  /**
   * Autumn planet, inside: the mill on whose cap the last fire burns. `turn`: the angle of the first of four sails, 0 is up, in radians. `speed` 0 calm, 1 pushed by water. `face`: to which side the cap looks with its sails, radians around y,
   * 0 is +z. `gap` 0 to 1: how open the way between the sails is now. `free` 0 to 1: the sails run free, at the start of the phase "exit".
   */
  mill?: { turn: number; speed: number; face: number; gap: number; free: number };
  /** Autumn planet, climb: streams of leaves in the wind. The middle of a stream runs from `from` to `to` (streamAt in src/sim/streams.ts), `wide` metres to all sides. `in` 0 to 1: the rocket is in it. */
  streams?: { id: number; from: V3; to: V3; wide: number; in: number }[];
  /**
   * Vegetable planet: the holes with a giant carrot in each, one entry for each of PlaceDef.holes. In the phase "inside" they are the holes of the compost heap (PlaceDef.inside.heap).
   * `wiggle` 0 to 1: the carrot shakes, because the fire comes to it, and at 1 it pops out. `wet` 0 to 1: water stands in the hole. Over 0.3 the fire drowns in it. It sinks into the earth in about 6 s. `open` 0 or 1: the carrot is gone.
   */
  holes?: { wiggle: number; wet: number; open: number }[];
  /** Vegetable planet: the humps of smoking earth that run now. `id`: the fire in it. It runs from `from` over `by` to the hole `to`, all directions on the ball. `p` 0 to 1: how far it is. The place is `digAt` in src/sim/dig.ts, and the line of loose earth behind it goes from 0 to `p`. */
  digs?: { id: number; from: Dir; by: Dir; to: number; p: number }[];
  /** Vegetable planet, inside: the compost heap. `at`: the hole where the fire looks out, or to which it runs. `left` 0 to 3: how many thirds of it are left. `roof` 0 to 1: the glass roof opens like a flower, at the start of the phase "exit". */
  heap?: { at: number; left: number; roof: number };
  /**
   * Race track: the cars, one entry for each fire with the way "drive". `id`: its fire, which sits on its back. `m`: metres on the road (`roadAt` in src/sim/track.ts). `speed`: metres per second, `brake` 0 to 1: 1 stands still.
   * The entry stays when the fire is out: the car drives on.
   */
  cars?: { id: number; m: number; speed: number; brake: number }[];
  /** Race track: the traffic lights, one entry for each of PlaceDef.track.lights. `red` 0: green, else the ring of time that is left, 1 to 0. `ask`: this light is the next one to tap. Point at it while `tip` is "signal". */
  signals?: { red: number; ask: boolean }[];
  /** Race track: the tanker with the hidden fire, after it has rolled out of the pit garage. `slow` 0 to 1: the first red has made it slow, and the next one stops it. The rest as in `cars`. */
  tanker?: { id: number; m: number; speed: number; brake: number; slow: number } | null;
  /** Race track, phase "exit", in the space of the globe: 0 to 1, how far the rocket is in the looping (`loopAt` in src/sim/track.ts). */
  looping?: number;
  /** Places where the player melted thick ice: `size` 0 to 1. They freeze again by themselves. At most 4. */
  puddles?: { pos: V3; size: number }[];
  /** 0 to 1 for each of PlaceDef.geysers: how high it stands now. Over 0.5 it fills the tank of a rocket that flies through. */
  geysers?: number[];
  /**
   * Fires that run along a ribbon (`way.kind` "fuse"), one entry each. `fire` is the entry of PlaceDef.fires, `burnt` how many metres of the ribbon are black, counted from its start along the ground,
   * and `front` says that it burns on right now. `cut`: water has made the ribbon wet this many metres from its start, and the fire stops there. Null: nowhere yet.
   */
  ribbons?: { fire: number; burnt: number; front: boolean; cut: number | null }[];
  /**
   * Orange planet: the washing lines between the houses of a fire with the way "roofs". `from` and `to` are houses. `smoke` 0 to 1: the line begins to burn, and at 1 the fire jumps to the next chimney.
   * `wet`: water stopped it, and no fire goes along it any more. `burnt`: the fire has gone along it, and it is gone.
   */
  lines?: { fire: number; from: number; to: number; smoke: number; wet: boolean; burnt: boolean }[];
  /**
   * Orange planet: the hidden fire is in one of the houses. `house`: where it is now. Its curtain moves and flickers, all the time. `at`: the house whose window the rocket stands before, or null,
   * and `look` 0 to 1: how long already. At 1 the window opens. `windows`, one for each house: `open` 0 to 1, and `who` lives there: 0 cat, 1 somebody in the bath, 2 baker, or -1 where the window has opened on the fire.
   * After a wrong guess `at` stays until the fire moves on, so that everybody sees who looks out.
   * On a wrong guess the fire moves to another house, at most twice.
   */
  search?: { house: number; at: number | null; look: number; windows: { who: number; open: number }[] };
  /**
   * Honey planet: the wax lids of the hill, in the order of PlaceDef.comb.lids. The hidden fire is behind `hot`, all the time: it never moves. `tell` 0 to 1: how clearly the hot lid differs from the others
   * (darker, bulging, faster drips, no bees). It grows with time and with every wrong guess. `at`: the lid before which the rocket stands, or null. For each lid: `open` 0 to 1 (0.6 s), `soft` 0 to 1: flame makes it soft,
   * and at 1 it opens. `steam` 0 to 1: water on the hot lid steams. `wet` 0 to 1: water has run over it. A cold lid with 1 stays shiny: it is not this one. `who` sleeps behind it: 0 to 2, three different bees.
   */
  lids?: { hot: number; at: number | null; tell: number; /** Pink tree, where the lids are mirror balls: how many signs the real one shows. 0 while something burns outside, 1 dark smoke from its cap, 2 its picture trembles too, 3 the snow under it melts too. */ signs?: number; all: { open: number; soft: number; steam: number; wet: number; who: number }[] };
  /**
   * Pink tree: the balls of silver glass, outside one entry for each of PlaceDef.mirrors, inside two. `pos`: the middle of the ball, inside the foot of the picture in the wall. `on` 0 to 1: how strong its false flame is, 0 when the real fire is out.
   * `wash` 0 to 1: water runs down it, and at 1 the glass is empty. `rest`: seconds until the picture is back.
   */
  mirrors?: { pos: V3; wash: number; rest: number; on: number }[];
  /** Pink tree, inside the mirror ball: `turn` 0 to 1 while the three flames change places, else 0. `open` 0 to 1: it opens like a flower, in the phase "exit". */
  hall?: { turn: number; open: number };
  /** Pink tree: the star on its top shines. From the high five on. */
  star?: boolean;
  /** Pink tree, the last party: `shown` 0 to 11: how many friends stand there. `joke`: the one that was tapped last, or -1. `ready`: the button to the map is there. The press on it is `input.launch`. */
  friends?: { shown: number; joke: number; ready: boolean };
  /** The frozen waterfall of PlaceDef.inside.falls: 0 frozen, 1 melted. Then its flood is a pool. */
  falls?: number;
  /**
   * Red planet, -1 to 1: the breath of the sleeping animal. Over 0 it breathes out, under 0 in. Under -0.3 all fires duck, and one splash puts them out. It comes soon when the rocket hovers near a fire without water.
   * Everything on the planet moves with this one number. The event "breath" comes at each turn.
   */
  breath?: number;
  /** The button that is right now: light it up. It is set with `tip`, and while a boss is open for water. */
  wants?: "water" | "fire" | null;
  lostTo: "boss" | "heat" | null;
  /** One hint at a time. Pictures and a voice show it, beside the control. */
  hint: Hint | null;
  /** Where the rocket flies by itself after a tap. Draw a ring on it. `t`: seconds since the tap. "spot" is plain ground. */
  goal?: { kind: GoalKind; pos: V3; id?: number; t: number } | null;
  /**
   * Why nothing happens, while it is so: "empty" the tank is empty and water is held, "fires" the cave was tapped and something still burns outside,
   * "closed" a weapon hit the boss and it was not open.
   */
  why?: "empty" | "fires" | "closed" | null;
  /** The nearest lake or pool, for the arrow while the tank is empty. */
  source?: V3 | null;
  /** The part of the level, for the row of pictures and the spoken line at its start. */
  part?: "launch" | "climb" | "fires" | "cave" | "boss" | "presents" | "gift";
  /** Seconds without anything useful from the player. From 6 on, the line and the hand of this part come again. */
  idle?: number;
  /** Which part of the time on the planet the tank was empty, 0 to 1. For the advice after a loss. */
  dry?: number;
  /** In a boss fight: the boss is open now, and the slot whose thing works, or -1 when no slot has it. */
  open?: boolean;
  right?: number;
  /** True for some seconds after two missed openings: show the clue of the loss screen once. */
  clue?: boolean;
  /** The rules turn the view to this place for a moment (the cave, when nothing burns outside). No steering is needed or lost. */
  show?: V3 | null;
  /** What to do now, when the player has not found it out: "hide" behind the rock that glows, "melt" the thin ice, "flood" (melt the waterfall), "eyes" (water into the eyes during the sign). On the climb, "melt" means the chunk of ice that flies ahead. */
  tip?: "hide" | "melt" | "flood" | "eyes"
    | "wake" // climb: the sleeping space monster wakes up, fly around it
    | "breath" // red planet: spray while the animal breathes in
    | "gate" // red planet: the rocket waits before the mouth, and slips in at the next breath
    | "meet" // winged unicorn: spray the wave of rainbow fire
    | "horn" // winged unicorn on its perch: spray the horn
    | "ribbon" // green planet: flame on the ribbon of the present, or a star
    | "paper" // water on the paper
    | "box" // a wheel into the wooden box
    | "bend" // hose: a glass ball into the thin line, shot or by standing behind the one that floats there
    | "nozzle" // dizzy hose: water into the open nozzle
    | "window" // orange planet: fly to the window that flickers
    | "jam" // teeth: a piece of land into the open mouth
    | "lid" // honey planet: one lid differs from the others. Fly to it
    | "test" // honey planet, after a wrong guess: water on this lid, and see whether it steams
    | "wax" // flame on this lid. On the climb: on the lid of the lump
    | "aside" // clock: away from the shadow of the foot
    | "door" // clock: throw anything into the open back door, or water
    | "beam" // sea planet: tap the lighthouse. On the climb: tap the buoy, or water on it
    | "stick" // umbrella: land or a glass ball now, and the tongue sticks to it
    | "belly" // umbrella: water into its inside while the tongue is stuck
    | "pile" // autumn planet: water on the pile of leaves that smokes
    | "mill" // autumn planet: the cap of the mill shows the next wind. Tap the mill
    | "gap" // on the mill: spray between two sails
    | "stream" // on the climb: fly into the stream of leaves
    | "nose" // boot: a star or a glass ball now, into the nose that breathes in
    | "sole" // boot: throw anything into the open sole, or water
    | "hole" // vegetable planet: water into the hole of the carrot that wiggles (`holes[i].wiggle` over 0)
    | "sprout" // on the climb: fly under the carrot that wiggles
    | "under" // pot: water on the fire under its belly
    | "soup" // pot: throw anything into the open pot, or water. Its tip "aside": to a place between the rings
    | "signal" // race track: tap the traffic light with `signals[i].ask`, or water on it. On the climb: the floating one
    | "off" // traffic light: hands off, nothing may move while the big hand is up
    | "go" // traffic light: anything into its low star lamp, or water. While it is dazed, from everywhere
    | "ball" // traffic light: a glass ball into its red lamp now
    | "mirror" // pink tree: this flame is only a picture in a mirror, and the one with smoke and light is real. Outside, inside, and on the climb
    | "palm" // glove: throw anything into its open palm, or water. Its tip "aside": away from the place on the snow, "jam": land between the scissors
    | "tooth" // jammed teeth: throw anything at the grey tooth, or water
    | null;
};

export type Hint = "steer" | "launch" | "water" | "root" | "refill" | "smoke" | "goIn" | "pickup" | "slot" | "dodge" | "give";

export type GoalKind = "fire" | "cave" | "lake" | "kid" | "present" | "thing" | "rock" | "spot"
  | "house" // orange planet: the rocket flies before the window of this house (`id` is its index) and looks in
  | "lid" // honey planet: the rocket flies before this lid (`id` is its number)
  | "signal" // race track: a traffic light (`id` is its number). Only in the event "goal": the rocket keeps its way, and the light is red at once
  | "light" // sea planet: the lighthouse, or a buoy on the climb. Only in the event "goal": the rocket stays where it is, and the lamp answers at once
  | "mirror" // pink tree: a mirror (`id` is its number). The rocket stops at spraying distance, and held water washes the picture away. On the climb only in the event "goal": the ball opens at once
  | "friend" // pink tree, the party: only in the event "goal", with the event "friend"
  | "pile" // autumn planet: a pile of leaves (`id` is its number). The rocket stops at spraying distance, and held water goes to the pile
  | "hole" // vegetable planet: a giant carrot in its hole (`id` is its number). The rocket stops at spraying distance, and held water goes into the hole
  | "mill" // autumn planet, while something burns: the rocket flies to the windmill, and it shows where the wind blows next
  | "geyser" // it jumps as soon as the rocket is over it
  | "melt"; // thin ice, the frozen waterfall, a chunk of ice on the climb: the rocket stops before it, and flame opens it. Light up the fire button

/** Things that happen once. The picture, the sound and the screens react. */
export type Ev =
  | { e: "phase"; phase: Phase }
  | { e: "launch"; good: number }
  | { e: "pickup"; kind: ThingKind; pos: V3 }
  | { e: "swap"; lost: Found }
  | { e: "shoot"; tool: Tool; pos: V3 }
  | { e: "empty" } | { e: "refill"; full: boolean }
  | { e: "fireSmaller"; id: number; pos: V3 }
  | { e: "fireOut"; id: number; pos: V3; last: boolean }
  | { e: "fireFed"; id: number; pos: V3 }
  | { e: "houseLost"; house: number }
  | { e: "bossSign"; what: string } | { e: "bossAttack"; what: string } | { e: "bossOpen" }
  | { e: "bossHit"; tool: Tool; stage: number; pos: V3 }
  | { e: "bossWrong"; tool: Tool; pos: V3 }
  | { e: "bossDone" }
  | { e: "bump"; pos: V3 }
  | { e: "hurt"; by: string; pos: V3 }
  | { e: "wash" }
  /** A tap was understood: ring and sound at once. A drifting heart was caught. */
  | { e: "goal"; kind: GoalKind; pos: V3 } | { e: "heal"; pos: V3 }
  /** The ice over the hidden fire breaks, the frozen waterfall comes down, a stalk of a space plant or a chunk of ice opens. */
  | { e: "thaw"; pos: V3 } | { e: "flood"; pos: V3 } | { e: "cut"; pos: V3 }
  /** The sleeping animal begins to breathe in (`into`) or out. A wave of rainbow fire was put out by water: steam, a rainbow, and spray on the wings. */
  | { e: "breath"; into: boolean } | { e: "meet"; pos: V3 }
  /** Green planet: a layer of the present gives way (0 ribbon, 1 paper, 2 box) and falls by itself. The fire on a ribbon reaches a bow and leaves a flame. Water has cut a ribbon. */
  | { e: "layer"; layer: number; tool: Tool; pos: V3 } | { e: "knot"; source: number; pos: V3 } | { e: "ribbonWet"; source: number; pos: V3 }
  /** A glass ball sends a red beam back: a flash on the ball. On the climb the lamp bursts, in the fight the hose is dizzy next. */
  | { e: "bent"; pos: V3 }
  /** Orange planet: a washing line begins to smoke. The fire jumps along it (1.1 s). Water has stopped it. `line` is the entry of `LevelState.lines`. */
  | { e: "lineSmoke"; line: number; pos: V3 } | { e: "lineJump"; line: number; pos: V3 } | { e: "lineWet"; line: number; pos: V3 }
  /** The rocket looks in at a window, and somebody opens (`who` as in `LevelState.search`), or the fire is there: -1. The fire has moved to another house. */
  | { e: "who"; house: number; who: number; pos: V3 } | { e: "wander"; from: number; to: number; pos: V3 }
  /** Honey planet: a lid opens. `who` 0 to 2: a bee, and sprinkles fall out. -1: the fire is there. On the climb `lid` is -1. Water on the hot lid begins to steam, or it has run over a cold one and nothing happens. */
  | { e: "lid"; lid: number; who: number; pos: V3 } | { e: "steam"; lid: number; hot: boolean; pos: V3 }
  /** A drop of honey hits the rocket. The clock: water in the bells, they only gurgle. Water under the foot: it slips and is not stuck. */
  | { e: "sticky"; pos: V3 } | { e: "gurgle"; pos: V3 } | { e: "slip"; pos: V3 }
  /** Sea planet: the light goes to `pos` (the lighthouse was tapped, or a buoy is lit). The fog over a fire is gone; `fire` is its entry in PlaceDef.fires. */
  | { e: "beam"; pos: V3 } | { e: "fogGone"; fire: number; pos: V3 }
  /** The ferry opens its eye, and its fountain lifts the rocket. The tongue of the umbrella sticks: `what` 1 land, 2 glass ball, 0 only the water. */
  | { e: "whale"; pos: V3 } | { e: "fountain"; pos: V3 } | { e: "stick"; what: number; pos: V3 }
  /**
   * Autumn planet: the cap of the mill begins to swing to the next wind. The wind turns. Leaves begin to fly from a fire to a pile, and it smokes. The pile burns. Water has made it safe.
   * The rocket stands at the mill, and the marks appear. The great gust at the end lifts the rocket. On the climb: a stream catches the rocket, a puffball sneezes.
   */
  | { e: "windSign"; to: number; pos: V3 } | { e: "windTurn"; to: number } | { e: "pileSmoke"; pile: number; pos: V3 } | { e: "pileBurn"; pile: number; pos: V3 } | { e: "pileWet"; pile: number; pos: V3 }
  | { e: "ask"; pos: V3 } | { e: "gust"; pos: V3 } | { e: "stream"; pos: V3 } | { e: "puff"; pos: V3 }
  /** The boot: a star (1) or a glass ball (2) sits in its nose. It wipes its nose with the handkerchief: somebody held a button. */
  | { e: "plug"; what: number; pos: V3 } | { e: "wipe"; pos: V3 }
  /**
   * Vegetable planet: a fire dives into the earth. A carrot begins to wiggle, and it pops out of its hole. The fire runs into water: a fountain, and it is out, or inside a third of it. It comes out of a hole and burns on.
   * The great fountain at the end that lifts the rocket. On the climb `hole` is -1.
   */
  | { e: "dive"; id: number; pos: V3 } | { e: "wiggle"; hole: number; pos: V3 } | { e: "pop"; hole: number; pos: V3 } | { e: "drown"; hole: number; pos: V3 } | { e: "surface"; id: number; pos: V3 } | { e: "harvest"; pos: V3 }
  /** The pot: a dumpling lands. It sits down on its fire, because somebody holds water. Its fire is out, and it is cold. */
  | { e: "land3"; pos: V3 } | { e: "cover"; pos: V3 } | { e: "cold"; pos: V3 }
  /**
   * Race track: a light turns red, or green again (on the climb `signal` is -1). A car or the tanker stops at a red light. It races off. A burning car went through a green light. The first red has made the tanker slow.
   * Nothing happened for 6 s: the nearest driver honks and waves.
   * The gate of the pit garage opens. The tanker is on the road. Its lid pops: a fountain of lemonade. The rocket goes into the looping.
   */
  | { e: "signalRed"; signal: number; pos: V3 } | { e: "signalGreen"; signal: number; pos: V3 } | { e: "brake"; id: number; pos: V3 } | { e: "drive"; id: number; pos: V3 } | { e: "honk"; id: number; /** Its fire is out: confetti. */ safe: boolean; pos: V3 } | { e: "through"; id: number; signal: number; pos: V3 }
  | { e: "slowed"; pos: V3 } | { e: "gate"; pos: V3 } | { e: "tanker"; pos: V3 } | { e: "lemon"; pos: V3 } | { e: "looping"; pos: V3 }
  /** The traffic light: somebody moved in red, and it flashes. A glass ball sits in its red lamp. */
  | { e: "caught"; pos: V3 } | { e: "mirror"; pos: V3 }
  /** Pink tree: water has washed the picture out of a mirror. It is back. A thing hit the glass, and it rings. */
  | { e: "mirrorWet"; mirror: number; pos: V3 } | { e: "mirrorBack"; mirror: number; pos: V3 } | { e: "mirrorRing"; mirror: number; pos: V3 }
  /** The five balls at the top light up. A new sign at the real one: `n` 1 to 3, as `LevelState.lids.signs`. Inside: the ball begins to turn. It opens like a flower. On the climb: a ball opens, the real one or a wrong one. */
  | { e: "balls"; pos: V3 } | { e: "sign"; n: number; pos: V3 } | { e: "turn"; pos: V3 } | { e: "flower"; pos: V3 } | { e: "ball"; right: boolean; pos: V3 }
  /** The glove: land is between its fingers. The high five. The star on the top of the tree goes on. The party: a friend was tapped, call `f.tap(friend)`. */
  | { e: "stuck"; pos: V3 } | { e: "slap"; pos: V3 } | { e: "starOn"; pos: V3 } | { e: "friend"; friend: number; pos: V3 }
  /** A piece of land jams the snapping shell on the climb, or the teeth in the fight. */
  | { e: "jam"; pos: V3 }
  | { e: "give"; pos: V3; left: number }
  | { e: "party" }
  | { e: "power"; power: Gift }
  | { e: "won" } | { e: "lost"; by: string };

/** One level as the rules run it. Pure and seeded: no drawing, no browser code. */
export type Level = {
  state: LevelState;
  /** Runs one STEP and returns what happened. */
  step(input: Input): Ev[];
  /** The player chose a power in the phase "gift". */
  choose(power: Gift): void;
};

// ---------------------------------------------------------------- places

export type Dir = V3; // a unit vector from the globe's centre
/** A hill (height > 0) or a hollow (height < 0). `angle` is its radius on the globe in radians. */
export type Bump = { dir: Dir; angle: number; height: number; flat?: number };

/** How an outside fire behaves. Without one it stands still and grows. See src/sim/README.md. */
export type FireWay =
  /** It creeps over the ground to a place, in metres per second, and stands still while water hits it. */
  | { kind: "creep"; to: Dir; speed: number }
  /** At half size it leaps once. A spark burns at the landing place first: who puts it out stops the leap. */
  | { kind: "leap"; to: Dir }
  /** It wanders between its place and `to` with the breath of the planet: out to `to`, in and back. It stands still while water hits it. */
  | { kind: "sway"; to: Dir }
  /** Small flames in a ring, `spread` metres from the middle. One that is out is lit again by a neighbour after `again` seconds, or never when it is 0. */
  | { kind: "group"; count: number; spread: number; again: number }
  /**
   * It runs along a ribbon like along a fuse, in metres per second, from the first place of `path` to the last. At every place between them a bow
   * lies, and there it leaves a small flame. Water on the fire, or on the ribbon before it, stops it. `LevelState.ribbons` says how far it is.
   */
  | { kind: "fuse"; path: Dir[]; speed: number }
  /**
   * It burns in a chimney and jumps from house to house along washing lines, in this order. After `wait` seconds in a chimney the line to the next one smokes, and then the fire jumps.
   * Water on the fire holds it, and water on a smoking line stops that line for good. `LevelState.lines` says how far it is. `dir` is the first house.
   */
  | { kind: "roofs"; houses: number[]; wait: number }
  /** At half size it dives into the earth and runs to one of its three holes (`PlaceDef.holes`), `times` times. The first time of a fire that dives once it runs straight, and else it turns on the way. Water in that hole ends it at once. */
  | { kind: "dive"; times: number }
  /** It sits on a race car that drives around on the road of `PlaceDef.track`, `speed` metres per second, and starts at `from` metres. A red light stops it, water does not. */
  | { kind: "drive"; from: number; speed: number }
  /** It burns on a boat that drives to `to` and back, `time` seconds each way, also when the fire is out. Water on it holds the boat. */
  | { kind: "boat"; to: Dir; time: number };

/** One fact, one owner: rules, picture, map and tests all read the same description. */
export type PlaceDef = {
  id: PlaceId;
  boss: BossId;
  /** The main hue and the one contrast colour. */
  hue: string;
  accent: string;
  bumps: Bump[];
  /** `frozen`: flat ice, and no refill. Lakes after it in the list, without `frozen`, are open holes in it. */
  lakes: { dir: Dir; angle: number; frozen?: boolean }[];
  /** Honey planet: lakes of honey, with a bed like a lake, but nobody can refill there. The `lakes` are its large drops of dew. */
  honey?: { dir: Dir; angle: number }[];
  /**
   * Honey planet: the hill of cells stands at `opening.dir`, its front (+z of the model) toward `opening.gate`. In its space: the middle and the radius of the ball on which the lids sit,
   * and for each lid its turn to the right and its height, in degrees, as in art/honey.py. `wall`: metres from its middle where the rocket stops.
   */
  comb?: { mid: V3; r: number; wall: number; lids: [number, number][] };
  /**
   * Sea planet: the whole ball is water, and the first entry of `bumps` is its bed. Water is where `groundHeight` is under LAKE_LEVEL. `light`: where the lighthouse stands, `high`: metres
   * from the plain (GLOBE_R) to its lamp. `ferry`: where the whale lies, `turn` as for a house.
   */
  sea?: { light: Dir; high: number; ferry: { dir: Dir; turn: number } };
  /**
   * Autumn planet: the winds, each an axis (see LevelState.wind). The first one lasts `first` seconds, the others `every`, and `sign` seconds before the turn the cap of the mill swings. `mill`: where it stands, `turn` as for a house,
   * and `high`: metres from the plain (GLOBE_R) to the middle of the fire on its cap.
   */
  wind?: { axes: Dir[]; first: number; every: number; sign: number; mill: { dir: Dir; turn: number; high: number } };
  /** Autumn planet: piles of leaves. The wind number `way` carries burning leaves from the entry `fire` of `fires` to this pile. */
  piles?: { dir: Dir; fire: number; way: number }[];
  /** Vegetable planet: the holes with the giant carrots, three for each entry `fire` of `fires`. */
  holes?: { dir: Dir; fire: number }[];
  /**
   * Race track: a closed road around the planet with three bends to the north and three to the south. `swing`: how far they go, in degrees. `round`: how round they are. `turn`: degrees to the east. `width`: metres.
   * `lights`, `bridge`, `loop`: where they stand, in metres on the road. `high`: metres from the road to the middle of a light. The one owner of its shape is `roadAt` in src/sim/track.ts.
   */
  track?: { swing: number; round: number; turn: number; width: number; high: number; lights: number[]; bridge: number; loop: number };
  /** Pink tree: balls of silver glass on the snow. Each shows the fire with the number `fire` in `fires`, as long as it burns. */
  mirrors?: { dir: Dir; fire: number }[];
  /** Pink tree: where the eleven friends stand at the last party, in the order of the planets. They look at `party.dir`. */
  friends?: Dir[];
  /** Geysers, for refilling. */
  geysers?: { dir: Dir }[];
  houses: { dir: Dir; turn: number; skin: number }[];
  /** Orange planet, by the skin of the house: its chimney top and the foot of its bay window, in the space of the house (x right, y up, z to the front). `high`: metres that the rocket flies higher over them. */
  homes?: { high: number; skins: { chimney: V3; bay: V3 }[] };
  /** Orange planet: what children drew on the street with chalk. A sun, a field for hopping, a rocket. `size` in metres. Only a picture. */
  chalk?: { dir: Dir; size: number }[];
  kids: { dir: Dir }[];
  trees: { dir: Dir; scale: number }[];
  fires: { dir: Dir; size: number; way?: FireWay }[];
  /** Kind "window": a window of one of the `houses`. The seed picks it. Kind "lid": one of the lids of `comb`, and kind "balls": one of the mirror balls of `comb`. Until it opens, `state.opening.pos` is the top of the hill. Kind "mouth": `high` metres over the ground, open when the animal breathes in, and `gate` is where the rocket waits before it. */
  opening: { dir: Dir; kind: string; high?: number; gate?: Dir; houses?: number[] };
  /** The animal that sleeps around the planet, the same numbers as in src/scene/cast/sleeper.ts. The rocket flies over its back. */
  sleeper?: { middle: Dir; ring: number; nose: number };
  /** Kind "ice": the places where the ice is thin. The seed picks one, and `state.opening.pos` is there. */
  thin?: Dir[];
  /** The hidden fire, in the space of "inside". */
  inside: { /** The way in goes up through a stairwell of this many metres, and the cave is the attic above it. See `shaftOf` in src/sim/cave.ts. */ shaft?: number; length: number; caveR: number; fires: { pos: V3; size: number }[]; pools: V3[]; /** A frozen waterfall. `pos` is its foot, where flame melts it. */ falls?: { pos: V3 }; /** Drops of honey fall from this height over the floor, one after so many seconds. */ rain?: { high: number; every: number }; /** Sea planet: the deck of the ferry instead of a tunnel and a cave. An ellipse with the half sizes `half` (x, z) around the middle of the cave. Outside of it is water, and there the tank fills. The fires come out of `hole`, one wave after the other, and run to their places. */ deck?: { half: [number, number]; hole: V3; waves: { pos: V3; size: number }[][] }; /** Autumn planet: the round gallery high on the windmill, `caveR` wide around the middle of the cave. The fire burns on the cap. `hub`: the axle, metres over the floor, `front`: the sails before the middle, `long`: the length of a sail. */ mill?: { hub: number; front: number; long: number }; /** Vegetable planet: a big hall of glass instead of a tunnel, `caveR` wide around the middle of the cave. At its end lies a compost heap, and the fire looks out of one of its three `holes`. */ heap?: { holes: V3[] }; /** Pink tree: a round room of silver tiles instead of a tunnel, `caveR` wide. The three places along its wall where flames can be: one real, two pictures. */ hall?: { places: V3[] } };
  /** Where the rocket arrives, and its first heading. */
  arrive: { dir: Dir; heading: Dir };
  /** Where the rocket hovers during the party, the gift and the win: over the village. `heading`: up on the screen. Without it: `arrive`. */
  party?: { dir: Dir; heading: Dir };
};

// ---------------------------------------------------------------- picture, sound

export type Tier = "low" | "mid" | "high";

export type SceneApi = {
  /** Loads, builds, compiles and uploads everything for a place, in small steps. */
  prepare(setup: LevelSetup, progress?: (p: number) => void): Promise<void>;
  /** Draws. `alpha` blends between the last two rule steps. `dt` is real time. */
  render(prev: LevelState, now: LevelState, alpha: number, dt: number): void;
  event(ev: Ev, state: LevelState): void;
  /** Where a point of the current space is on the screen, 0 to 1, or null when hidden. For hints. */
  project(p: V3): [number, number] | null;
  resize(width: number, height: number, ratio: number): void;
  setTier(tier: Tier): void;
  /**
   * The point of the current space under a place on the screen (0 to 1, from the upper left): on the ground of the globe or the cave,
   * on the plane of the path in the climb (y of the rocket), on the plane z = 0 in the boss fight. Null when nothing is there. On the globe a place in the sky gives the nearest point of the visible edge.
   * For a tap, give `reach` (a part of the height of the screen, for example 0.08): when a fire, the way in, a child or a thing is drawn
   * within it, the answer is exactly its `pos`. Without it, a tap on a tall flame gives the ground far behind it.
   */
  pick?(x: number, y: number, reach?: number): V3 | null;
  setCalm(reducedMotion: boolean): void;
  /** True while the scene holds a cut, because the pictures of the next room are not unpacked yet. The clock of the rules should stand still then. */
  waits?(): boolean;
  /** On which side the buttons are, so that the view keeps the fight clear of them. */
  setSide?(side: "left" | "right"): void;
  stats(): { calls: number; triangles: number; textures: number; programs: number };
  /** For the sound: how strong the effects are in this frame, 0 to 1. `drips` counts up with each drop of an empty tank. Null before `prepare`. */
  levels?(): { jet: number; flame: number; hiss: number; tips: number; splash: number; drips: number } | null;
  dispose(): void;
};

export type AudioApi = {
  /** Call on the first tap. */
  unlock(): void;
  prepare(place: PlaceId, boss: BossId): Promise<void>;
  /** `levels` is SceneApi.levels(): how strong the drawn effects are. */
  update(state: LevelState | null, dt: number, levels?: ReturnType<NonNullable<SceneApi["levels"]>>): void;
  event(ev: Ev, state: LevelState): void;
  ui(sound: "tap" | "back" | "choose" | "blocked" | "open" | Look): void;
  setMusic(on: boolean): void;
  setEffects(on: boolean): void;
};

/** Effects, used by the scene. All pooled. No new objects while playing. */
export type FxApi = {
  /** Every frame: the fires that burn now. */
  fires(list: readonly Fire[]): void;
  jet(jet: Jet): void;
  smoke(opening: Opening | null): void;
  engine(pos: V3, back: V3, power: number): void;
  burst(kind: "steam" | "splash" | "sparks" | "shell" | "confetti" | "snow" | "seeds" | "poof" | "stars" | "shock" | "bump", pos: V3, normal: V3, power: number): void;
  update(dt: number): void;
};
