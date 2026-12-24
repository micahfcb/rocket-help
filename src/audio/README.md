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
| hose (prepared) | Ticks look for the rocket, then **one clear tone climbs for 1.2 s** while the line stands still, then the beam. A golden ring and "oh-oh" when the beam comes back. |
| teeth (prepared) | A breath in while the spring winds up, three hard clicks when the place is sure, then the bite. Happy panting while they hang open. |

`bosses/letters.ts` keeps a copy of two rules, because an import of the rules would run in a circle. A test compares them.

**Green, orange, the hose and the teeth have music and act sounds only.** The files export everything but the layout and the sounds of the place (`live`). `lab/acts.ts` plays the acts with the times of the cast until the rules exist. The comments in `bosses/hose.ts` and `bosses/teeth.ts` say which events they expect.

## Good and bad must never sound alike

| Moment | Sound |
|---|---|
| the rocket is hurt | a dull dent and a whistle that falls. Everything else steps back for half a second |
| the last heart | two soft knocks every 3 s, silent while the boss gives a sign |
| the boss is hurt | a crack, a chime that climbs with each stage, a silly groan |
| water on a fire | the hiss follows how fast the fire shrinks |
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
- `node --test tests/audio-places.test.ts` plays whole levels of ice and red, and checks that warnings come early enough.
- `node --test tests/audio-later.test.ts` checks the hose and the teeth, and that every planet and boss sounds different in its first three seconds.
- `lab.breath()` measures how far the count and the breath in stand over everything else on red.
- `lab.files("ice")`, `lab.tunes("ice")` and `lab.session("ice: whole level")` measure another planet. `lab/sets.ts` lists them.
- In the console of `sound.html`: `await lab.files()`, `lab.moments()`, `lab.tunes()`, `lab.session()`, `lab.cues()`, `lab.feels()`, `lab.cost()`.
- `lab.cost()` gives the worst frame of several runs. One run alone says more about the computer than about the game. `lab/drawn.ts` stands in for the picture there.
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

A sign ends exactly when the attack starts: the director stretches it to the length of the act. Only the banks of the current place and boss stay in memory.

## Sizes

| Part | Opus / AAC in kB | Loaded |
|---|---|---|
| game, music, egg | 496 / 498 | first play of pink |
| ice, letters | 131 / 139 | when ice starts |
| red, unicorn | 150 / 160 | when red starts |
| green, hose | 127 / 136 | later |
| orange, teeth | 114 / 121 | later |

In memory: 21 MB on pink, 24 on ice, 25 on red, 24 on green, 23 on orange. The limit is 25, so a new sound for red must replace another one. One megabyte is about 5 seconds of sound.
