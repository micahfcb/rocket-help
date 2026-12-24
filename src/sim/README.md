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
| `phases/inside.ts`, `deck.ts`, `mill.ts`, `heap.ts` | Tunnel and cave with the hidden fire, the deck of the ferry, the gallery of the windmill, and the heap in the greenhouse |
| `phases/boss.ts` | The frame of every fight: rocket, shots, water, things that drift by |
| `phases/presents.ts` | Presents, party, the choice of a power, and the lost level |
| `bosses/` | `boss.ts` says what a boss provides. One file for each boss |
| `places/` | One file for each place: climb, boss, hiding way, offers |
| `places.ts` | The register. A place that is not in it cannot be reached |
| `fires.ts` | How each outside fire behaves: creep, leap, group, sway |
| `beam.ts` | The lighthouse and the fog on the sea planet |
| `wind.ts`, `streams.ts` | The wind and the piles of leaves on the autumn planet, and the streams on its climb |
| `dig.ts` | The fires that dive on the vegetable planet, the humps, and the holes with the giant carrots |
| `track.ts`, `drive.ts` | The road of the race planet (one owner of its shape), and the cars, traffic lights and the tanker on it |
| `mirrors.ts`, `phases/ball.ts` | The pictures in glass on the pink tree, and the round room that turns |
| `patience.ts` | The steps by which a thing waits longer for whoever has missed it |
| `wild.ts` | Blind tapping: how it is measured, and the heat for whoever taps blindly or sprays in vain |
| `breath.ts` | The breath of the animal on the red planet: `state.breath`, and how strong water is |
| `fly.ts`, `spray.ts` | Steering over round ground, and water against fire |
| `ground.ts`, `cave.ts` | The shape of the ground. The scene uses the same functions |
| `goal.ts`, `targets.ts` | Pointing: what a tap means, and how the rocket flies there by itself |
| `tell.ts` | What the screen may say: the part, how long nothing happened, the clue |
| `hints.ts` | When the hand shows a control |
| `players/` | Scripted players for the balance |

## Rules for all code here

- **Replace vectors, never change them in place.** `r.pos = [x, y, z]`, not `r.pos[0] = x`. The loop keeps a shallow copy of the last step.
- **Dice:** only `w.rnd`.
- **Heat:** a fire that goes out cools the planet, and only `HEAT_KEPT` of the heat stays. Water keeps the heat below the end, but not for blind tapping, and not after `VAIN` (100 s) without any step forward while something burns.
- **Hearts:** only through `hurt(w, by, "boss" | "heat")`. It keeps the 1.5 s of safety.
- **Next phase:** only through `go(w, phase)`. It starts after the step.
- **Data that the picture does not need** goes into `w.own.<name>`, and only the file that made it uses it.
- **Lists must shrink again.** What leaves the view is dropped. `tests/sim-levels.test.ts` watches this.

## Pointing

One finger or one mouse is enough. `src/game/pointer.ts` turns a press into the input:

- `at` is the held point. The rocket flies to it, brakes in time, and stays there.
- `tap` is a thing or a place. It becomes `state.goal`, and the rocket flies there by itself. A new tap, a held point or a key ends it.
- A tap 56 px beside a thing still counts. The smoke of a fire and of the cave counts too.
- `state.why` says why nothing happens: `empty` tank, `fires` still burn, or the boss is `closed`.

- **Nobody steers and nothing is near:** after 1.2 s the rocket and the view turn to the next fire, and sprinkles lead there. On the sea with a dark lamp they turn to the lighthouse. When nothing burns outside, they turn to the place of the hidden fire. This holds on every planet (`farAway` and `leadOn` in `phases/globe.ts`). A hand on the screen, water or flame always wins.
- `melt` is a goal too: thin ice, a frozen waterfall, a chunk of ice on the climb. The rocket stops before it, and when the ice is open it flies in.
- `state.tip` asks for a picture of the trick: `hide`, `melt`, `flood`, `eyes`, `breath`, `gate`, `meet`, `horn`, `ribbon`, `paper`, `box`, `bend`, `nozzle`, `window`, `jam`, `tooth`, `lid`, `test`, `wax`, `aside` or `door`. A rule sets it only until the trick has worked. In a boss fight the picture comes back at the next sign after a lost heart, after two attacks without an opening, or after two openings without a hit (`remind` in `phases/boss.ts`, `forget` in the boss file). A picture never begins while a place is locked (`warns`). Who holds water that spoils the opening also gets the hint `refill` (let go).
- `state.wants` is the button that is right in this moment, `water` or `fire`. The screen lets it glow. Flame on a fire makes the water button glow.

**Water always works.** Whoever holds the button near a fire puts it out:

- A held finger on a fire, or a tap on it, chooses this fire for the nose and for the water.
- Without a finger the nearest fire before the nose is chosen, and the water stays on it until it is out.
- When no fire is near, and one is in the picture up to 20 m away, the rocket glides there.
- No fire waits out the water. Before a leap it only shrinks a little slower.
- `tests/hold-water.test.ts` holds the button near every fire of every planet, from all sides.

**Flame always works on the ice that has to open.** While `state.tip` is `melt` or `flood`, a held flame button takes the rocket there and melts it. The ribbon (`ribbon`, flame) and the paper (`paper`, water) of the giant present work in the same way:

- It works from every place, also when the thin place is over the horizon. Flame never means a fire in that time.
- `tip` and `wants` name flame then, and `hint` names no other tool. In the cave the picture rests while water runs, and 3 s after it.
- `tests/hold-flame.test.ts` holds only the flame button, from many places.

**An open boss can always be hit.** Who has no thing that works finds one beside the rocket, and takes it with a short stay (`serve` in `phases/boss.ts`). In pink this begins with the second time.

`PlaceRules.gentle` makes a place easier: hearts, tank, longer signs and openings, slower heat. The first two planets have it.

## The game waits for a slow player

Some things are there only for a moment and have to be hit. From the second miss in a row on, each miss makes the next moment half as long again (`patience.ts`). It never gets faster again in that round. The heap and the cars at a red light begin with the first miss.

| Place | At first | After misses |
|---|---|---|
| Greenhouse, the fire looks out | 3.2 s | 4.8, 7.2, 8 s |
| Greenhouse, its run | 2.6 s | 3.9, 4.5 s |
| Farm outside, the run of a hump | 3.6 s | 5.4, 8.1 s |
| Autumn, a pile smokes | 4.5 s (first one 7 s) | 6.75, 10 s |
| Autumn, a sail passes | 2.4 s | 3.6, 5.4 s, and water does not push the mill any more |
| Orange, a washing line smokes | 5 s (first one 7 s) | 7.5, 11.25 s. Fixed when the smoke begins |
| Race, a car stands at red | 4 s, tanker 6 s | 6 and 9 s, tanker 9 and 13.5 s |
| Sea, a buoy on the climb | 8 s | 12 s |
| Sea, a dark lighthouse | until a tap | after 12 s the lamp turns to the nearest fire by itself |

- **Greenhouse:** water holds the fire until its third is gone, and so do single taps with less than 2 s between them. The fire does not grow there. After a lost round it begins one step slower.
- **Bosses** (`wait` and `tire` in `phases/boss.ts`): after two attacks without an opening, every sign is half as long again, once. After two openings without a hit, every opening is half as long again, up to two steps.
- **A worn out boss:** after 20 s without a hit, or 60 s of fight, every opening stays 12 s longer. A hit ends an opening at once, so this makes a fight shorter and not longer.
- **`steady`:** the signs of the pot and of the glove stay as they are, because longer signs gave no better chance there. The fire of the pot is free for longer instead. When the pot is worn out, its fire burns down by itself after three tosses, and the second mouthful of the last stage needs no new cold fire.
- **Not for mashing:** whoever presses buttons for 70 % of the time while the boss is closed gets none of this in a fight.
- `node tests/pace.ts all 200` gives the seconds of the player `slow` for each fire, wave and boss hit. No middle value may be over 40 s.
- **Targets for a fight:** none over 150 s, and 90 % of the beginner's fights under 120 s.

## Warnings and gifts

- **The sleepy monster:** `state.tip` is `wake` while the rocket flies straight at it. It comes at least 2.5 s before the contact, also with a boost. Whoever flies aside hears nothing more.
- **Heat:** `state.tooHot` rises from 0 to 1 in the last 15 s before the end. It is exactly 0 when no fire is big, and at once when one goes out and cools the planet. `untilHot` in `phases/globe.ts` also counts the fires that are still growing.
- **A fight that does not move on:** after 45 s without a hit on the boss, `state.stuck` is true for 6 s, and again 45 s later. It waits while a place is locked.
- **One order at a time:** the picture of the leaves (`pile`) rests while a fire burns in the picture.
- **The rock of the egg** never takes a heart. From the second stage on the push moves the rocket aside (event `bump`).
- **The presents** lie on the half of the globe where the village is. With empty hands and without steering, the rocket flies to the next present after 2.5 s.
- **Gifts** (`looks.ts`): first the powers that are missing, then the looks, then looks that the rocket owns and does not wear. A look changes only the picture.

## The green planet

- **Ribbons:** a fire with the way `fuse` runs along its ribbon and leaves a small flame at every bow. Water on it, or before it, stops it. `state.ribbons` says how far it is. A house is safe until the ribbon is burnt.
- **The present** (`present.ts`): three layers, and the right tool opens each at once. Most other tools work slowly. The first tap or button press from anywhere brings the rocket to the working place. Who has no star or wheel finds one there.
- **The hose** (`bosses/hose.ts`): a glass ball in the thin line sends the beam back, and then water into the nozzle counts. Water while it aims washes the ball away: so holding the button never wins. The last stage always begins with the spear (`sting`, 2.8 s; its place stands still from 30 % on, it hits at 64 %). If it misses, `v.stuck` is 1 until the act ends.

## The orange planet

- **Roofs:** a fire with the way `roofs` burns in a chimney (`fire.roof` is the house). After `wait` seconds the washing line to the next house smokes, 7 s for the first line of each fire and 5 s for the later ones, and then the fire jumps along it. Water on the fire holds it. Water on the smoking line stops the line for ever. `state.lines` says how each line is.
- **The window** (`search.ts`): when nothing burns outside, a tap or a finger on a house brings the rocket before its window (goal `house`). It looks in for 0.7 s, and the window opens: somebody looks out, or the fire is there. A wrong guess costs no heart. The rocket stays and looks for 1.1 s (`search.at` stays too), and then the fire moves on to a house near by, twice at most. A tap on the sign at the edge (`input.sign`) is no guess: it brings the rocket to the town, and the view turns to the houses.
- **Height:** a place with `homes` has roofs everywhere, so the rocket flies `homes.high` higher. It comes down only over water, over the market and before a window.
- **The stairwell:** `inside.shaft` turns the tunnel upright. The rocket rises by itself, and the finger moves it to the sides.
- **The teeth** (`bosses/teeth.ts`): fly aside when the mark stands still, then the mouth hangs open. Land in it jams it, and then anything pops the grey tooth. A bite that lands is food, and no opening follows. After two of them (after a loss: one) the next bite goes past. The water button makes the mouth slippery, also with an empty tank: so holding everything never wins.

## The honey planet

- **The lids** (`lids.ts`): eight lids in a hill, and the fire is behind the hot one. It never moves. `state.lids.tell` says how clearly it differs: more after a wrong guess and with time. When nothing burns outside, the rocket goes once to the front of the hill by itself, and all lids are in the picture.
- **The tools there:** flame makes a lid soft, and a thing opens it too. Behind a wrong lid is a bee with sprinkles, and nothing is lost. Water is the test: the hot lid steams. A held button finds its lid by itself.
- **Honey lakes** (`PlaceDef.honey`) do not fill the tank. Only the drops of dew do.
- **Honey rain** (`inside.rain`): a drop grows on the ceiling above the rocket and falls slowly. Who stays gets sticky and slow, and water washes it off. It costs no heart.
- **The clock** (`bosses/clock.ts`): fly aside when the shadow stands still, then he is stuck and turns his open back door to the rocket. Anything counts there. After two stomps that land, the last one of the next turn goes past. Water while the foot lands makes it slip, so he is not stuck: so holding everything never wins. Water in the bells makes him miss one ring, once in a turn.

## The sea

- **The light** (`beam.ts`): all fires burn in the fog (`fire.fog`), and water does 40% of its work there. One tap on the lighthouse turns the beam to the nearest fire, and the fog over it is gone in 0.45 s. The rocket keeps its goal. Whoever flies to another fire takes the light along. Another tap within 6 s takes the next fire. When the lit fire is out, the light goes out too, and the next one wants a new tap. When the lamp is dark for 2 s, the picture (`tip` "beam") comes again, and after 12 s the lamp turns to the nearest fire by itself. After the last fire the beam swings to the ferry by itself.
- **The way:** when the place in the light is far away, sprinkles lead there.
- **Water everywhere:** `overSea` is true where the ground lies under `LAKE_LEVEL`. There the tank is full as soon as the button is up, and a held button empties it at 45% of the speed.
- **The ferry** (`phases/deck.ts`): the phase `inside` without a tunnel. Three waves of fires come out of the chimney (`inside.deck`). After each wave the deck breathes, and the rocket turns to the chimney. At the end the eye opens, and the fountain lifts the rocket.
- **The umbrella** (`bosses/umbrella.ts`): land or a glass ball in front of the rocket catches the tongue for a long time. Who only flies aside gets a short opening. Water on its inside counts, and what is done stays done. From the third opening of a stage on it is ticklish: a part is done at once. Water or flame that is held while the mark stands still makes the tongue slippery, so holding everything never wins.

## Autumn

- **The wind** (`wind.ts`): it blows along `cross(axis, place)` on the whole planet. Every big fire has three piles of leaves, and the wind reaches one of them. That pile smokes for 7 s (the first one) or 4.5 s, and then it burns as a smaller fire. It does not go on from there. Water on the big fire does not stop its leaves, only its end does.
- **Water on a pile** for 0.5 s makes it safe for good, also before it smokes. Water that begins while the nose points at a smoking pile, in front of every fire, is for the pile.
- **What nobody can see waits:** a pile farther than 17 m from the rocket only smokes a little.
- **The mill:** 5 s before the wind turns its cap swings to the next side. A tap on it at any time flies there, and a mark stands on the next pile of each fire that burns.
- **Who reads the wind is fastest,** who ignores it is slower, and who sprays all piles is slowest. A change of the numbers must keep that order for the slow and the average player.
- **At the mill** the view turns to the marked pile while nobody steers.
- **The gallery** (`phases/mill.ts`): the phase `inside` without a tunnel. Four sails turn before the fire on the cap, always on the side of the rocket. Water passes between them. Water on the first sail makes the mill faster, and the gaps shorter. From the second one on it only gets slower. A held button works, but slower.
- **Streams** (`streams.ts`): a rocket that lets go is carried to something good. A push to the side frees it at once.
- **The boot** (`bosses/boot.ts`): a star or a glass ball in the breath makes the sneeze go backward, and the sole is open for a long time. Who only leaves the wind, or hides behind land, gets a short opening. One mouthful for stage 1, two for the others. Water or flame that is held while it breathes in makes it wipe its nose, so holding everything never wins.

## The vegetable planet

- **The dive** (`dig.ts`): at half size a fire draws in its flames for 0.8 s and dives. A hump runs 9 m to one of its three giant carrots in 3.6 s. The carrot at its end wiggles, early for the fire that dives once, and after 30 % of the way for the others, because their hump turns only at 42 %.
- **Water in that hole** ends the fire at once. 0.5 s fills a hole, and the water sinks away in 6 s. Without water the fire comes out there, a little bigger.
- **Held water finds the hump, never the right carrot.** It makes the hump slow and the fire small. So a held button wins too, but later. A change of the numbers must keep that order.
- **What nobody can see waits:** a hump farther than 17 m from the rocket stops before the last part of its way.
- **The way into the greenhouse:** the rocket flies around the house (`GLASS_R`) to `opening.gate`, and goes in through the doors from there, whatever the side it came from.
- **The greenhouse** (`phases/heap.ts`): the phase `inside` without a tunnel, and nothing hurts there. The fire looks out of one of three holes for 3.2 s, and runs to the next one for 2.6 s. Water in the right hole takes a third. Water on the fire works at 35 %.
- **The pot** (`bosses/pot.ts`): the fire under its belly is free while its hat flies, and 1.4 s after that. 0.65 s of water make it cold, and its hat falls off. Then anything in the soup is a mouthful. Water that is held 0.55 s in the sign makes it cover its fire in that toss, so holding everything never wins.

## The race track

- **The lights** (`drive.ts`): a tap on a light, or water on it, makes it red at once, and the rocket keeps its way. Only one is red at a time. **A red waits for the car:** the ring stays full while a burning car comes, and runs down in 4 s when it stands (longer after a miss). Nobody can tap too early.
- **Too late:** the car goes through, and `signals[i].ask` goes to its next light in the same step. The view rests on the light with the mark, or on the car that stands there. It never runs after a car.
- **Driving cars burn nobody.** They drive under the rocket and do not push it. Only who flies into the flames of a car that stands is burnt.
- **The looping stands 3.5 m beside the road** (`laneAt`, `LOOP_BESIDE`), and the rocket comes along there. Near a light the rocket rises by 0.45 m (`overLight`), so that it does not touch the hat.
- **Quiet for 6 s:** the nearest driver honks (event `honk`). Only the picture and the sound use it.
- **The tanker** hides in the garage (`hiding.ts`, `pit`). The rocket flies around the garage and waits 8.5 m before it, on the side of the road (`pitGate`). The gate opens there, once the eye sees it. The rocket never flies in: the phases go from `planet` straight to `exit` (`phases/looping.ts`), in the space of the globe. The first red makes the tanker slow, and the next one stops it. From its first red on, the mark (`ask`) is already at the light after it, and a red there waits up to 18 s (`COMES_SLOW`). So one tap is enough.
- **The traffic light** (`bosses/light.ts`): after 0.8 s of red, whoever steers, sprays or throws loses one heart, once, and gets no green. A finger that rests, trembles (`RESTS`, 1.6 m) or drifts slowly (up to about 2.4 m in a second) is still. So holding everything never wins. A glass ball in yellow makes it dazed: no red, and everything counts from everywhere. Water in the last 0.5 s washes the ball off. The lamp lies only in green of stage 3, and that costs nothing.

## The pink tree

- **The mirrors** (`mirrors.ts`): a ball of glass shows a fire of the place, without smoke. Water washes the picture away (0.5 s), and after 10 s it is back. A held button takes the nearest flame, real or not, and stays on the real one as soon as it has it. A finger on the real fire always means the real fire. So a wrong guess costs time, never a heart.
- **The five balls** are the lids of the honey planet (`lids.ts`, `balls(w)`). `lids.signs` counts the signs of the real one: smoke at once, trembling after 5 s, melting snow after 10 s. These seconds count from the moment at which the rocket comes within 14 m of the top, and they go on when it leaves again. A wrong guess brings the next one at once.
- **Inside** (`phases/ball.ts`): the phase `inside` without a tunnel. At half size the three flames change places once, for 2.5 s. The real one never goes the long way around the back.
- **The climb:** the beat `balls` puts two or three mirror balls side by side. One smokes and hides something.
- **The glove** (`bosses/glove.ts`): the place on the snow goes along for the first 40 % of a sign, then it stands still. In stage 3 it stands still from the first moment, and it comes only after the two signs: a lie never costs a heart. Water in the sign makes the wool wet, and a wet fist never opens. So holding everything never wins.
- **The last party** (`phases/presents.ts`, `PlaceDef.friends`): it ends only by `input.launch`, once `friends.ready` is true. Every test or player that waits for `gift` has to press it.

## Add a place

1. **Description:** `src/places/<id>.ts`, with one line in `src/places/index.ts`. A `PlaceDef`: ground, lakes, houses, kids, fires, the way in, the cave.
2. **Boss:** `bosses/<boss>.ts`, see below.
3. **Hiding way:** a `HideRules` in `hiding.ts`. With `opening.gate`, the rocket waits there and flies in from there. It returns 0 to 1, and at 1 the rocket can fly in. `touch` says where water or fire lands, for ice that melts or a layer that opens.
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
| `leap` with `to` | At half size it draws breath for 2.8 s and leaps once. A spark burns at the landing place first | Stay on it: then it goes out before the leap. Or put out the spark: then it stays |
| `boat` with `to`, `time` | The fire drives to `to` and back, `time` seconds each way. Water on it holds the boat | Follow it |
| `group` with `count`, `spread`, `again` | Small flames in a ring, never over size 2. A neighbour lights one again after `again` seconds, and never with 0 | Come with a full tank and sweep |
| `dive` with `times` | At half size it dives and runs under the earth to one of its three holes (`PlaceDef.holes`). The carrot there wiggles | Be there first with water |
| `drive` with `from`, `speed` | The fire sits on a car that drives around the track (`PlaceDef.track`). Water does 40 % of its work until the car stands | Stop it with a red light |
| `sway` with `to` | The breath of the sleeping animal pushes it to and fro. Water holds it | Watch the breath |

- Every number of the ways that is not in the place is in `tuning.ts`. The code is `fires.ts`.
- **Limits of the picture:** 12 entries in `state.fires`, and the spark is one of them. 4 entries in `PlaceDef.fires` leave a burnt patch.
- `Fire.source` is the index in `PlaceDef.fires`. The flames of a group and a spark share it.
- `Fire.breath` goes from 0 to 1 before a leap and before a neighbour lights a flame.
- Keep a landing place 4 to 7 m away from the fire, on free ground, and never on a child.
- A `creep` should reach the house after about 2 s, and the house is lost after about 8 s. Who goes there first saves it.

### Beats of a climb

`at` is the time in seconds at normal speed. A little below 0 is over the launch pad. `x` runs from -7 to 7 and `z` from -4 to 4. The seed moves things a little.

`side` in the `PlaceRules` is the side of the sleepy monster on the first try, and it changes from planet to planet. With each try the climb is mirrored, and the monster takes the next height of `moves`. `layout` in `phases/climb-plan.ts` does it, and adds sprinkles that show the quiet way past the monster. When you change a beat, keep every place of `moves` free of rocks, sprinkles and pictures on that side.

```ts
{ at: 1.6, trail: 8, x: 0, to: 3.5 }   // sprinkles from x 0 to 3.5: they show the way
{ at: 4.2, put: "wheel", x: 3.5 }      // one thing
{ at: 7.4, rock: true, x: 1.5 }        // a big piece of land in the way
```

`{ at: 6.4, buoy: true, x: -2.4, hides: "ornament" }` is a dark buoy in the fog that flies ahead for 8 s. A tap, water or flame lights it, and what it hides floats to the rocket.

`{ at: 5, sprouts: true, x: 1, brings: "star" }` is three balls of earth with a carrot each. The one at `x` (-1, 0, 1) wiggles and pops, and `brings` comes out.

`{ at: 5, row: [{ x: 1.6, hides: "star" }] }` is a row of race cars that crosses the way, with one traffic light for each entry. A tap on a light, or water, makes it red: the cars brake, and what it hides comes through the gap.

`{ at: 5, balls: 2, x: 1, hides: "star" }` is two or three balls of silver glass. All show a flame, and the one at place `x` (counted from the left, from 0) smokes and hides something. A tap, water or flame opens a ball.

A fork is two or three rocks in the middle, with something different on each side. Leave a gap of at least 5 m on one side of every rock. `{ at: 9.4, ember: true, x: -2.6 }` is a burning lump: an entry in `state.fires` with `adrift`. It flies ahead for 6 s, and 0.8 s of water put it out. `stay: true` on an `icechunk` lets it fly ahead for 7 s: the lesson for flame. `rainbow: true` on an ember leaves a feather: the clue for the unicorn.

With full slots, a found thing floats beside the rocket and is swapped in after 0.6 s (`Thing.hold`). The needed thing is never swapped out. Place at most five found things. Something must be in the picture at every moment: the tests measure it with the camera of the scene.

## Add a boss

From the camera, no rock may cover the face in any act. `tests/point.test.ts` shows how to test it.

The frame moves the rocket in the plane z = 0, flies the shots, and lets the needed thing drift by every 12 s when the player has none. The boss file fills `BossRules`:

- `start` gives its state. List the acts and the numbers in `v` in the comment at the top of the file: picture and sound read them there.
- `intro` shows the trick once. Nothing hurts.
- `begin` starts the first act when the reveal is over.
- `step` is one step of the fight. Start each act with `act(b, name, seconds)`. At the end call `beaten(w)`.
- `hit` judges a shot, `spray` judges water and flame. Answer `"wrong"` for a funny reaction: a wrong weapon must never do nothing.
- `placed` gets a shot piece of land, when the boss has a use for it.
- `out` is the funny exit.
- `water: true` when water counts in the opening, and not a found thing. Then `spray` answers `"hurt"`, and the water finds what `aims` names from anywhere.
- `openAct` and `signActs` name the acts for the hints and the scripted players.

What a fight must keep:

- Every attack has a sign, on the first planet 1.8 s or more, `bossSign` tells it. Add `w.tune.signMore` to signs and `w.tune.openMore` to openings.
- A shot outside the opening never counts. So pressing all buttons loses.
- The rocket must never need a weapon that is not there: the drift brings it.
- Three stages. Each one adds one idea.
- A fight always ends. The egg gets a harder pattern when somebody only runs away. The letters get tired after 60 s, and sooner after a loss: then one wet eye is enough. The unicorn does the same with its wheels of fire.
- **Blind tapping must never win** (`wild.ts`, `state.wild`). While it lasts nothing counts, the boss laughs, no shot is used up, and an opening ends after 4 s. For 15 s no attack takes a heart. After that the attacks find the rocket everywhere. **Calm hands are free after 2 s** (`CALM`), an opening gets its time back, and no attack harms the rocket for 2 s more. Three careless presses do not bring it back. Four within 3 s do, for the next 20 s. It is measured from the hands: weapon presses and water that nothing asks for, and taps that jump. If water is right in an act besides the opening, name the act in `wets`. `by` is the name of the attack for the loss page.
- After 3.5 s without an answer (`NO_ANSWER` in `phases/boss.ts`) the frame calls `forget`: the picture of the trick comes back, and what the player lacks drifts by.
- An answer is an answer to the sign. Water that ran before the wheel of the unicorn left makes the wheel harmless, and does not wet a wing.
- Holding the water button must never win. The letters open an umbrella, and the unicorn hides until somebody lets go.

A scripted player for a new trick goes into `boss()` in `players/players.ts`.

**The farewell:** a tap may skip it after 2 s, or from `skipAfter` on. The glove has 4.5 s, so nobody loses the high five.

## Balance

`node tests/balance.ts pink 300` plays 300 levels with every player, in at most three processes.

| Player | Goal |
|---|---|
| none, masher, tapper, collector, pulser, poker | no whole level, and at most 5% of the fights alone, also with help. Every level is over after 240 s |
| sloppy: misses by 60 px, reacts after 0.6 s | 70% or more |
| beginner | 80 to 85% at the first try |
| slow: reacts after 1.2 s, taps at most every 1.6 s, never steers | 80% or more on every planet |
| weak | 92% or more |
| average | over 95% |
| planner | earns clearly more than shooter, who takes the first fire in sight |

In a boss opening, a player who has not tried anything thinks again every 4 s (`THINKS`).

`node tests/blind.ts 40` plays the lazy players on every planet, whole levels and fights alone. The pulser is two thumbs that never look: one lets water run and stops it, the other taps any place and any weapon. The poker is one finger that taps anywhere.

The excited player is a beginner who presses everything for 6 to 10 s at the start of a fight, and once more in each stage. It stops 1 s after `state.wild` appears, keeps still for 2 to 3 s, and goes on. `excited long` does not stop before the end of its 6 to 10 s. Both are in the balance table and must win at least 93 % of the whole levels.

The table also gives the seconds for each real choice. A real choice has two good options that end differently. `createJudge` in `players/run.ts` lists what counts.

`node tests/lab/steer-lab.ts` compares ways to steer.
