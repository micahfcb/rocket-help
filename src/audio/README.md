# Sound and music

All sound is original and made by code. Nothing is sampled from anywhere.

```mermaid
flowchart LR
  recipes["synth/*.ts: recipes"] -- "node src/audio/synth/build.ts" --> files["public/audio/*.webm, *.m4a + banks/*.ts"]
  files --> voices["voices.ts: at most 24 voices"]
  state["LevelState"] --> beds["beds.ts: water, fire, engine, air"] --> voices
  picture["SceneApi.levels()"] --> beds
  beds --> breaths["breaths.ts: fires that announce something"] --> voices
  events["Ev"] --> director["director.ts: one sound per event, phases to music"] --> voices
  scores["music/, places/, bosses/: scores"] --> player["music/player.ts: plays on the beat"] --> voices
  voices --> mixer["mixer.ts: groups, ducking, ceiling"]
```

- **The files are finished sounds.** The tablet only decodes them. No synthesis runs in the game.
- **The music is played note by note** from a few recorded notes per instrument. So layers enter on a beat, leave at a bar, and phrases come in changing order.
- **Danger wins.** A sign lowers all other groups, skips the compressor, and may take any voice.
- **Tuned sounds follow the music.** `player.step(n)` gives a note of the present key, `player.tone(midi)` a note of the present chord.

## Water and flame follow the picture

`update(state, dt, levels)` gets the strength of the drawn effects. When `levels` is null or missing, the state gives the same things a little less exactly.

| Sound | With `levels` | Without |
|---|---|---|
| jet | `jet` | `state.jet.pressure` |
| steam at the root | `hiss` | `wet` of the fire |
| spits on the tips | `tips` | `miss` of the fire |
| water on the ground | `splash`, so it starts when the water lands | the pressure |
| flame thrower | `flame` | on or off |
| drops of an empty tank | one sound each time `drips` counts up | a timer |

Two things always come from the state: which fire is wet, and what the water lands on. The start and the stop of the jet do too, because they answer the button.

## Fires that announce something

`breaths.ts` follows `Fire.breath`. The breath gets its top exactly when the danger comes, and it stops when water stops the danger.

| What happens | Sound |
|---|---|
| a hidden fire blows | breath, then `flare` |
| a fire leaps | breath, `whoosh` for the flight, then `flare` and `landHit` |
| the spark is put out | the breath breaks off, and nothing flies |
| a neighbour lights a flame again | a quieter breath, then a small, higher `flare` |

Outside, these sounds get quieter with the distance: about a fifth is left behind the planet.

## What only one planet or boss does

`PlaceSound.live` and `BossSound.live` make a small object for each phase. Its `step` reads the numbers of the state, and its `event` gets every event. A boss one runs only during the fight and the films around it.

| Planet | Sound that follows the rules |
|---|---|
| ice | A geyser rumbles for a second before it jumps. Ice hisses under flame, cracks at each fifth, then breaks. |
| letters | They call "B, O, S, S" from left to right, and the tune is mixed up when they change places. The sign rises, a **glint** says that the side is chosen (1.5 s or more before a blade that can hurt), then the slash. Wet eyes squeak higher until they shut. The letter that can be cut calls its own note. |
| red | The planet snores with `state.breath`, and that is its clock. While something burns, two notes climb 0.4 s before each breath in, and the third note and a snort are the turn itself. The flames are low 0.3 s later. Music, wind and water step back for this count. The mouth opens with a yawn, and the animal stops snoring when the party wakes it up. |
| unicorn | A deep breath and three rising lamps before each wheel of fire. The fake only giggles. The lamp whistles higher while water hits it. The wings shake for 0.95 s before she leaves. |
| green | A fuse hisses while fire runs along a ribbon, louder and higher near its end, and water makes it fizzle. The three layers of the present sound different: a ribbon rolls up, paper tears, a box falls open. The lamp on the climb uses the tone and the ring of the hose, so the ear knows them before the fight. |
| hose | Ticks look for the rocket, then **one clear tone climbs for 1.2 s** while the line stands still, then the beam. When the beam comes back, it ends early and a bright **ring** (`bent`) takes its place, then "oh-oh". Gunk is a gulp that travels up, the spear is rubber that bends. Both end at 62 % of the act, when they strike. A spear that missed is pulled twice (rubber) and comes out with a plop, at the parts `PULLS` and `PLOP` of the act. |
| orange | A washing line that begins to smoke is a **warning**: plucked rope as soon as it smokes, and twice more at 40 % and 72 % of the warning, higher each time, while a kettle sings under it. Wet cloth answers. The house with the fire crackles and its curtain flaps, only from near by: a window does not breathe like a cave. A cat, a child in the bath and a baker look out, without words. In the stairwell each floor is one step up the scale. The hungry shell snaps like the boss. |
| teeth | A breath in while the spring winds up, three hard clicks when the place is sure, then the bite: the biggest hit of the game, with a spring that wobbles after it. Land in the mouth stops the sign at once and clonks (`teethJam`). Then the grey tooth squeaks. Happy panting only while they hang open. |
| honey | The hot lid boils and drips fast, only from near by. Other lids drip slowly, so the ear can compare. No lid breathes: `HIDES` in `beds.ts`. A wrong lid: a yawn. The right one: a sticky plop, steam, and notes that climb. A falling drop slides down for 1.2 s before it is as low as the rocket: a warning when it is closer than 3 m. Bees pass and never stay. |
| clock | The danger is a count: three ticks at equal distances, each higher, the **ring** on the fourth beat, then the foot. His own soft tocks stop while he counts. His `sign` is `null`, because `live` plays the ticks from the length of the act. Water makes the bells gurgle and ends the count. Gears and a heart run while the back door is open. The farewell: a bee, a click, a yawn, two snores. A tap skips it. |
| sea | The lamp of the lighthouse (`lampTurn`) is the signature: a switch, a heavy roll, a warm hum, and then the fog pulls away like a breath. A fire behind fog is dull (`fire.fog` closes a filter in `beds.ts`). When the light swings to the ferry, a ship's horn answers. The deck breathes after each wave, and the ship sounds get fewer. At the end the whale sings the first three notes of the planet, breathes in, and the fountain comes. Each lit buoy rings one step higher. |
| umbrella | The danger has four parts in one order: zip, a long lick around the lips, **ting** when the place is chosen, a tremble. Then the tongue slaps. `sign` is `null`, because `live` plays the parts from the length of the act. It pulls and snaps back while the tongue sticks. It laughs only while it is tickled, higher and higher, and small notes count the quarters. |
| autumn | Two sounds carry the planet. **`capCreak`**: the cap of the mill swings 5 s before the wind turns. It is heard everywhere, in the group "danger". **`pileSmoke`**: a pile begins to smoke. Within 17 m it is a danger call, with a higher one at 60 % of the smoke. Farther away it is almost silent. Piles that start in one moment make one call. The wind is one long note, and each of the three winds has its own. A wet pile always gets the same happy notes. In the gallery each sail is loudest when it covers the fire (`PASS`). |
| boot | "Haa, haaa, HAAA, iiii, TSCHI": three breaths, each higher and louder, and a held one. The third breath comes before the place is chosen. `sign` is `null`, because `live` plays them from the length of the act. A plug or a handkerchief stops the danger at once. The puffballs of the climb use the same sounds, small and high. |
| farm | **`carrotShake`** is the sound that carries the planet: hollow, quick, and the only wood here. It comes from the side where the carrot is (`sideOf` asks the camera), without a pause until the carrot pops, faster and higher. Everything is quiet before the first shake, from the moment on in which the fire is under the ground. `digRun` rumbles while a fire runs, moves with the hump, and gets slow and heavy under water. A hole fills with glugs, and two bells say that it can drown the fire (`READY`). `drownJet` with a banjo run is only for the trap. `yoohoo` means "over here!" and is never sad. |
| pot | The hat rattles faster and faster, and **ting** at 62 % says that the rings stand still. The ting is in the recording, so it moves with the length of the act. Three plops come from the side where they land. While the fire under it is free, one hears it burn, and water makes a kettle sing higher until it is out. The soup boils only while the pot is open. |
| race | **`signalRed`** is high, hard and stands still, three strikes. **`signalGreen`** is low, round and slides up. So a child hears the state of a light without its color. When another light turns red, only the red one is said. The ring ticks while a car stands, and quicker at its end. Each car is a bed (`car<id>`): from its side, higher when it comes and lower when it goes (`DOPPLER`). `carBy` is a friendly miss, and two guitar notes come from the side of the next light. The garage puffs (`pitSmoke`) only while the hidden fire waits in it. After 6 quiet seconds (`honk`) the nearest car honks once, or twice for joy when it is safe. The tanker says "moop-MOOP": two short notes that go up. Its long horn is only for the moment when it leaves the garage. The tanker brings the music `inside`, because this planet has no inside. |
| light | The same red and green as on the planet, only bigger. **In red there is silence**: after the stamp and the whistle `still` holds the music and the world down until the act ends. In yellow two notes tremble and climb, without an answer. `lightPhoto` is a camera and a giggle, and the director makes the "ouch" of a flash smaller and later. The flash of `lightMirror` lies at `SHOT` in the recording. |
| tree | **Only what is real makes a sound.** A picture in a mirror is silent, and the real fire crackles from its own side. The real ball trembles (`glassFire`, from its side), louder with each of the three signs, and drops fall at the third. A wrong ball rings, and a child inside laughs. The music is the tune of the first screen in its home key, played by a music box. |
| glove | A tone for each sign: **fist** is a low, round knock, **flat hand** is long and opens, **scissors** are two quick high ones. `live` repeats the call until the attack, faster when the place stands still. Of two signs only the true one has the bell (`gloveDing`), and the false one is quiet and thin. **`highFive` is the loudest sound of the game**, 4 LU above everything else. Everything is ducked for a second before it. Then bells climb to the star. |
| the last party | One song, one layer for each friend, with the instrument of its own fight (`places/tree.ts`, small versions in the bank `tree`). Two blocks after the last friend the band changes with each block of 8 bars: five of eleven play, and all of them in each fourth block. `jokes.ts` has the script of each joke. Its times are copies of `scene/cast/friends-pose.ts`, and a test compares them. While the lamp is red, the song is silent. |

`bosses/letters.ts` keeps a copy of two rules, because an import of the rules would run in a circle. A test compares them.

## Good and bad must never sound alike

| Moment | Sound |
|---|---|
| the rocket is hurt | a dull dent and a whistle that falls. Everything else steps back for half a second |
| the egg pushes its rock into the rocket (`bump`) | `eggNudge`: rubber, "b-wip", and it goes up. No metal, no falling whistle |
| the planet is almost too hot (`state.tooHot`) | one round tone that repeats faster, from every 1.5 s to every 0.45 s. It stops in the same frame as the value |
| the space monster wakes (tip `wake`, or its eyes open) | a snort, a sleepy "huh?", and a short call that goes up. The snoring stops |
| a look is put on | `looks.ts`: six figures made of sounds that are there already. Water begins with a drop, a trail with air. `ui("gold")` plays one, and the event `power` with a look does too |
| the last heart | two soft knocks every 3 s, silent while the boss gives a sign |
| the boss is hurt | a crack, a chime that climbs with each stage, a silly groan |
| water on a fire | the hiss follows how fast the fire shrinks |
| a fire goes out on a planet that is hot | `fireOut`, then a short breath of cool air |
| fire on a fire | `whoomp`, at most once in 0.7 s |
| the button of an empty tank | `gurgle`, then drips |
| a weapon is caught | its own material and its own little tune |
| nothing burns outside | the cave breathes, louder near it and when the nose points there |

`director.talk()` lowers the music by 6 dB. `index.ts` calls it while `speechSynthesis` speaks, so the screens need no code for it.

## Listen and measure

- `sound.html` plays every sound, every state of the music, and small scenes with the real game code.
- `node --test tests/audio-sounds.test.ts` checks the recipes. `TABLE=1` in front prints the numbers.
- `node --test tests/audio-music.test.ts` checks the scores and the player.
- `node --test tests/audio-game.test.ts` checks leaps, flames lit again, and water, with the real rules.
- `node --test tests/audio-places.test.ts` plays whole levels of ice, red, green, orange, honey, sea, autumn, farm, race and tree, also after losses, and checks that warnings come early enough.
- `node --test tests/audio-later.test.ts` checks that bosses name only sounds they have, and that every planet and boss sounds different in its first three seconds.
- `lab.breath()` measures how far the count and the breath in stand over everything else on red.
- `lab.files("ice")`, `lab.tunes("ice")` and `lab.session("ice: whole level")` measure another planet. `lab/sets.ts` lists them.
- In the console of `sound.html`: `await lab.files()`, `lab.moments()`, `lab.tunes()`, `lab.session()`, `lab.cues()`, `lab.feels()`, `lab.cost()`.
- `lab.cost()` gives the worst frame of several runs. One run alone says more about the computer than about the game. `lab/drawn.ts` stands in for the picture there.
- Whole levels lie between -17 and -19 LUFS, and the first screen and the map at -19. Keep a new planet there.
- Numbers do not find ugly. Ask a person to listen on the real tablet.

## Add a place

1. Copy `places/pink.ts`. Write the scores for the outside and the inside, and choose the air.
2. Add one line to `PLACES` in `index.ts`.
3. Only when the place needs new sounds: add recipes and a bank as below, and name it in `bank`.

## Add a boss

1. Write its recipes in `synth/<boss>.ts`: a palette of two or three materials, a step, **one** sign per attack, the attack, the opening, three hits, the exit. Give it an instrument of its own.
2. Add the bank to `synth/all.ts`, and run `node src/audio/synth/build.ts <boss>`.
3. Copy `bosses/egg.ts`, write its music, and map the events.
4. Add one line to `BOSSES` in `index.ts`.

A boss whose `sign` returns `null` plays its own sign in `live`, in the group "danger". The director still lowers the rest.

A sign ends exactly when the attack starts: the director stretches it to the length of the act. Only the banks of the current place and boss stay in memory.

## Sizes

| Part | Opus / AAC in kB | Loaded |
|---|---|---|
| game, music, egg | 497 / 499 | first play of pink |
| ice, letters | 131 / 139 | when ice starts |
| red, unicorn | 150 / 160 | when red starts |
| green, hose | 145 / 154 | when green starts |
| orange, teeth | 135 / 142 | when orange starts |
| honey, clock | 117 / 123 | when honey starts |
| sea, umbrella | 138 / 146 | when sea starts |
| autumn, boot | 103 / 110 | when autumn starts |
| farm, pot | 110 / 118 | when farm starts |
| race, light | 107 / 113 | when race starts |
| tree, glove, and the friends of the party | 110 / 117 | when tree starts |

In memory: 21 MB on pink, 24 on ice, 25 on red, 25 on green, 24 on orange, 23 on honey, 24 on sea, 23 on autumn, farm, race and tree. The limit is 25, so a new sound for red or green must replace another one. One megabyte is about 5 seconds of sound.
