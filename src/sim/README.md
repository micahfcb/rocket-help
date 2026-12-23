# The rules of a level

`createLevel(setup)` in `level.ts` gives a level: a state, and `step(input)` that moves it by 1/60 s and returns what happened.
It is pure: no DOM, no clock, no `Math.random`. The same setup and the same inputs give the same run.
The picture, the sound and the screens only read the state (`src/contract.ts`).

## Where things are

| File | What it owns |
|---|---|
| `tuning.ts` | Every number, and what powers and quiet help change (`tune`) |
| `world.ts` | What all phases share: hearts, tank, slots, events |
| `phases/climb.ts`, `climb-plan.ts` | Launch and climb, and the format of the beats |
| `phases/globe.ts`, `orbit.ts` | The burning planet: fires, houses, heat, the way in |
| `phases/inside.ts` | Tunnel and cave with the hidden fire |
| `phases/boss.ts` | The frame of every fight: rocket, shots, water, things that drift by |
| `phases/presents.ts` | Presents, party, the choice of a power, and the lost level |
| `bosses/` | `boss.ts` says what a boss provides. One file for each boss |
| `places/` | One file for each place: climb, boss, hiding way, offers |
| `places.ts` | The register. A place that is not in it cannot be reached |
| `fires.ts` | How each outside fire behaves: creep, leap, group |
| `fly.ts`, `spray.ts` | Steering over round ground, and water against fire |
| `ground.ts`, `cave.ts` | The shape of the ground. The scene uses the same functions |
| `hints.ts` | When the hand shows a control |
| `players/` | Scripted players for the balance |

## Rules for all code here

- **Replace vectors, never change them in place.** `r.pos = [x, y, z]`, not `r.pos[0] = x`. The loop keeps a shallow copy of the last step.
- **Dice:** only `w.rnd`.
- **Hearts:** only through `hurt(w, by, "boss" | "heat")`. It keeps the 1.5 s of safety.
- **Next phase:** only through `go(w, phase)`. It starts after the step.
- **Data that the picture does not need** goes into `w.own.<name>`, and only the file that made it uses it.
- **Lists must shrink again.** What leaves the view is dropped. `tests/sim-levels.test.ts` watches this.

## Add a place

1. **Description:** `src/places/<id>.ts`, a `PlaceDef`: ground, lakes, houses, kids, fires, the way in, the cave.
2. **Boss:** `bosses/<boss>.ts`, see below.
3. **Hiding way:** a `HideRules` in `hiding.ts`. It returns 0 to 1, and at 1 the rocket can fly in. `touch` says where water or fire lands, for ice that melts or a layer that opens.
4. **Rules:** `places/<id>.ts`, a `PlaceRules`:
   - `needs`: the found thing that beats the boss.
   - `climb` for 40 s and `again` for 25 s after a loss. Both need `needs` twice on the easy path, `again` within the first 5 s.
   - `growEvery`: seconds for one more size of a fire. 25 on the first planet, down to 15 later.
   - `offers`: at least two powers.
5. **Register:** one line in `places.ts`. Now the map shows it.
6. **Prove it:** `node --test tests/*.test.*`, then `node tests/balance.ts <id> 300`.

### Ways of a fire

An outside fire may have a `way` in `PlaceDef.fires`. Mix them, so that no two fires of a place ask for the same plan.

| `way` | What it does | What the player learns |
|---|---|---|
| none | Stands still and grows. Size 5 takes a whole tank | Hold the jet, refill at the lake |
| `creep` with `to`, `speed` | Moves to a place, for example a house. Water holds it back | Go there first |
| `leap` with `to` | At half size it draws breath for 1.9 s and leaps once. A spark burns at the landing place first | Follow it, wait there, or put out the spark: then it stays |
| `group` with `count`, `spread`, `again` | Small flames in a ring, never over size 2. A neighbour lights one again after `again` seconds | Come with a full tank and sweep |

- Every number of the ways that is not in the place is in `tuning.ts`. The code is `fires.ts`.
- **Limits of the picture:** 12 entries in `state.fires`, and the spark is one of them. 4 entries in `PlaceDef.fires` leave a burnt patch.
- `Fire.source` is the index in `PlaceDef.fires`. The flames of a group and a spark share it.
- `Fire.breath` goes from 0 to 1 before a leap and before a neighbour lights a flame.
- Keep a landing place 4 to 7 m away from the fire, on free ground, and never on a child.
- A `creep` should reach the house after about 2 s, and the house is lost after about 8 s. Who goes there first saves it.

### Beats of a climb

`at` is the time in seconds at normal speed. A little below 0 is over the launch pad. `x` runs from -7 to 7 and `z` from -4 to 4. The seed mirrors the climb and moves things a little.

```ts
{ at: 1.6, trail: 8, x: 0, to: 3.5 }   // sprinkles from x 0 to 3.5: they show the way
{ at: 4.2, put: "wheel", x: 3.5 }      // one thing
{ at: 7.4, rock: true, x: 1.5 }        // a big piece of land in the way
```

A fork is two or three rocks in the middle, with something different on each side. Leave a gap of at least 5 m on one side of every rock. Something must be in the picture at every moment: the tests measure it with the camera of the scene.

## Add a boss

The frame moves the rocket in the plane z = 0, flies the shots, and lets the needed thing drift by every 12 s when the player has none. The boss file fills `BossRules`:

- `start` gives its state. List the acts and the numbers in `v` in the comment at the top of the file: picture and sound read them there.
- `intro` shows the trick once. Nothing hurts.
- `step` is one step of the fight. Start each act with `act(b, name, seconds)`. At the end call `beaten(w)`.
- `hit` judges a shot, `spray` judges water and flame. Answer `"wrong"` for a funny reaction: a wrong weapon must never do nothing.
- `placed` gets a shot piece of land, when the boss has a use for it.
- `out` is the funny exit.
- `openAct` and `signActs` name the acts for the hints and the scripted players.

What a fight must keep:

- Every attack has a sign of 1.7 s or more, `bossSign` tells it. Add `w.tune.signMore` to signs and `w.tune.openMore` to openings.
- A shot outside the opening never counts. So pressing all buttons loses.
- The rocket must never need a weapon that is not there: the drift brings it.
- Three stages. Each one adds one idea.
- Whoever only runs away meets a harder pattern after a while, so a fight always ends.

A scripted player for a new trick goes into `boss()` in `players/players.ts`.

## Balance

`node tests/balance.ts pink 300` plays 300 levels with every player, in at most three processes.

| Player | Goal |
|---|---|
| none, masher, tapper, collector | under 5%, also with help |
| beginner | wins about 55% at the first try, 70% at the second, 75% at the third. Keeps all houses in 15 to 40% |
| weak | 65 to 80% |
| average | over 90% |
| planner | earns clearly more than shooter, who takes the first fire in sight |

`node tests/lab/steer-lab.ts` compares ways to steer.
