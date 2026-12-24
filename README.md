# Rocket Help

Fly a little rocket to a burning planet, spray out the fires, outsmart the boss, and bring presents to the kids.

Play it at https://micahfcb.github.io/rocket-help/. It is made for a tablet or a phone held sideways, and it also works with a mouse and a keyboard.

All eleven planets are finished, from the first pink one to the giant Christmas tree.

## Files

| Place | What it holds |
| --- | --- |
| `DESIGN.md`, `ART.md` | What the game is, and how it should look |
| `src/contract.ts` | The types that all parts share |
| `src/sim/` | The rules, without any drawing. Its README says how to add a planet, a fire or a boss |
| `src/places/` | One data file per planet |
| `src/game/`, `src/App.tsx` | Input, the loop, saving, the way through the screens |
| `src/scene/` | The picture: world, light, water, fire, characters |
| `src/ui/` | Buttons, gauges and screens |
| `src/audio/` | Sound and music. See its README |
| `art/` | The scripts that make the models and pictures, with Blender |
| `*.html` beside `index.html` | Test pages for one part each. They are not published |

## Run locally

```sh
npm install
npm run dev      # the address is printed. Local pages are silent; add ?sound=1 to hear them
npm test
npm run build    # writes docs/, which GitHub Pages serves
node tests/balance.ts pink 60    # how scripted players do on a planet
```

## Pictures of the interface

The title, the planets of the map, the boss portrait, the hints after a loss, the home screen icons and the social picture are photographs of the game's own scene and models. After a model changes, make them again. `<work>` is any folder outside the project.

1. Start the picture server:

   ```sh
   PICTURES=<work> npx vite --config src/ui/dev/vite.config.ts --host 127.0.0.1 --port 5205
   ```

2. Open `http://127.0.0.1:5205/src/ui/dev/pictures.html?make=all` and wait for "Finished" (about half a minute). For a few pictures only, name them: `?make=boss-egg,icon`.
3. Pack them (needs Python with Pillow and numpy). `icon.py` also reads `title.png`, the letters that `art/ui/title.py` makes with Blender:

   ```sh
   python art/ui/pack.py <work> scene    # planets, boss portrait, hints
   python art/ui/icon.py <work>          # title, home screen icons, social picture
   ```

The recipes stand in `src/ui/dev/pictures.ts`.

## Saved data

Everything lives under one `localStorage` key, `rocket-help:v1`. All apps on the same `github.io` account share one storage area, so the key starts with the repo name. If storage is blocked, the app still works for the session. Safari can delete storage for sites you have not visited in 7 days, unless the app is on the Home Screen.
