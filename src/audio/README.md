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

About 490 kB for the first planet, and 21 MB in memory. A boss costs about 70 kB. Later bosses are loaded with their planet.
