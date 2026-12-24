/** sound.html: every sound and every state of the music, one tap each. It is a tool for the desk and is not part of the game. */
import { STEP } from "../../contract.ts";
import type { Score } from "../music/score.ts";
import { egg } from "../bosses/egg.ts";
import { egg as eggBank } from "../banks/egg.ts";
import { game } from "../banks/game.ts";
import { music } from "../banks/music.ts";
import { Director } from "../director.ts";
import { celebration, climb, loss, title, win } from "../music/pieces.ts";
import { pink } from "../places/pink.ts";
import type { Group } from "../mixer.ts";
import * as checks from "./checks.ts";
import { allBanks } from "./record.ts";
import { SCENES, type Scene } from "./scenes.ts";

const main = document.querySelector<HTMLElement>("#main")!, status = document.querySelector<HTMLElement>("#now")!;
let ctx: AudioContext | null = null, d: Director | null = null, scene: { s: Scene; t: number } | null = null, eye: AnalyserNode | null = null;

async function open(): Promise<Director> {
  if (d) { await ctx!.resume(); return d; }
  ctx = new AudioContext(); eye = ctx.createAnalyser(); eye.fftSize = 4096; eye.connect(ctx.destination);
  d = new Director(ctx, eye);
  for (const b of (await Promise.all((["pink", "ice", "red", "green", "orange", "honey", "sea", "autumn", "farm", "race", "tree"] as const).map((id) => allBanks(id)))).flat()) if (!d.voices.has(b.bank.file)) d.voices.add(b);
  d.place = pink; d.boss = egg;
  d.update(null, 0); d.player.change(null, "now");
  let last = ctx.currentTime;
  setInterval(() => {
    const t = ctx!.currentTime;
    if (scene) {
      for (let n = Math.min(20, Math.floor((t - last) / STEP)); n > 0; n--) { last += STEP; if (scene.t > scene.s.seconds) { scene = null; stop(); break; } const s = scene.s.state; for (const e of scene.s.step(scene.t)) d!.event(e, s); d!.update(s, STEP); scene.t += STEP; }
    } else last = t;
    if (scene || d!.player.wanted) d!.tick(); else d!.mixer.update();
    status.textContent = `${d!.player.playing ?? "no music"}, ${d!.voices.count()} voices${scene ? `, ${scene.s.state.phase} ${scene.t.toFixed(0)} s` : ""}`;
  }, 25);
  requestAnimationFrame(draw);
  return d;
}
function stop() { scene = null; d?.player.change(null, "now"); d?.voices.hush(); setTimeout(() => { if (!scene) d?.voices.hush(); }, 500); press(null); }

function section(name: string, text: string): HTMLElement {
  const h = document.createElement("h2"), p = document.createElement("p"), row = document.createElement("div");
  h.textContent = name; p.textContent = text; row.className = "row"; main.append(h, p, row);
  return row;
}
let pressed: HTMLElement | null = null;
function press(b: HTMLElement | null) { pressed?.setAttribute("aria-pressed", "false"); pressed = b; b?.setAttribute("aria-pressed", "true"); }
function button(row: HTMLElement, text: string, run: (b: HTMLButtonElement) => void) {
  const b = document.createElement("button"); b.textContent = text; b.addEventListener("click", () => run(b)); row.append(b);
}

// ------------------------------------------------------------ what can be played

const view = document.createElement("canvas"); view.width = 1100; view.height = 190; main.append(view);

const scenes = section("Moments", "The real game code, driven by small scripts. Start with water on the root, and compare it with the tips. Eyes closed.");
for (const [name, make] of Object.entries(SCENES)) button(scenes, name, async (b) => {
  const x = await open(), s = make(); stop(); press(b); x.mixer.setMusic(!s.quiet || name.includes("level"));
  scene = { s, t: 0 }; x.event({ e: "phase", phase: s.state.phase }, s.state);
});

const tunes = section("Music", "Each piece with its layers. The sliders below are what the game would tell it.");
const moods: [string, Score, Partial<Director["player"]["mood"]>][] = [
  ["Title", title, {}], ["Climb, start", climb, { climb: 0 }], ["Climb, full", climb, { climb: 0.8 }],
  ["Planet, three fires", pink.planet, { fires: 3, heat: 0.2 }], ["Planet, very hot", pink.planet, { fires: 3, heat: 1 }], ["Planet, fire is hiding", pink.planet, { fires: 0 }],
  ["Inside, fire burns", pink.inside, { fires: 1 }], ["Inside, tunnel", pink.inside, { fires: 0 }],
  ["Egg, shows itself", egg.music, { stage: -1 }], ["Egg, stage 1", egg.music, { stage: 0 }], ["Egg, stage 2", egg.music, { stage: 1 }], ["Egg, stage 3", egg.music, { stage: 2 }],
  ["Win", win, {}], ["Loss", loss, {}], ["Presents", celebration, { party: 0 }], ["Celebration", celebration, { party: 1 }], ["Gift choice", celebration, { party: 1, rest: true }],
];
for (const [name, score, mood] of moods) button(tunes, name, async (b) => {
  const x = await open(); scene = null; press(b); x.mixer.setMusic(true);
  Object.assign(x.player.mood, { heat: 0, fires: 0, climb: 0, stage: 0, party: 0, rest: false }, mood);
  for (const k of ["heat", "climb", "party"] as const) sliders[k].value = String(x.player.mood[k]);
  if (x.player.wanted !== score.id) x.player.change(score, x.player.wanted ? "bar" : "now");
});
const bar = document.createElement("div"); main.append(bar);
const sliders = Object.fromEntries((["heat", "climb", "party"] as const).map((k) => {
  const l = document.createElement("label"), i = document.createElement("input"); i.type = "range"; i.min = "0"; i.max = "1"; i.step = "0.01"; i.value = "0";
  l.append(k, i); bar.append(l); i.addEventListener("input", () => { if (d) d.player.mood[k] = Number(i.value); });
  return [k, i];
})) as Record<"heat" | "climb" | "party", HTMLInputElement>;

const GROUPS: [string, string, Record<string, unknown>, Group, RegExp][] = [
  ["Water", "The jet, where it lands, steam, the tank.", game.sounds, "action", /^(jet|root|kettle|tips|on[A-Z]|gurgle|drip|glug|full|puff|fireOut|lastOut)/],
  ["Fire", "Beds, snaps, flares, the flame thrower, and the breath of the hidden fire.", game.sounds, "world", /^(fire(Small|Big|Breath)|snap|flare|flame|house)/],
  ["Rocket and climb", "Count, launch, engine, wind, pickups, the race car, the monster.", game.sounds, "action", /^(count|launch|engine|wind|whoosh|thruster|bump|hurt|carPush|snore|wake|tooHot|get|sprinkle)/],
  ["Weapons", "Shots, hits, and the funny wrong ones.", game.sounds, "action", /^(wheel|star|ornament|land|wrong|swap|wash)/],
  ["Celebration", "Presents, children, the sweep, a new power.", game.sounds, "reward", /^(present|give|cheer|sweep|power)/],
  ["Interface", "Enamel and glass.", game.sounds, "screen", /^(tap|back|choose|blocked|open)/],
  ["Egg boss", "Steps, the sign, the charge, stuck horns, three cracks, the chick.", eggBank.sounds, "boss", /^(egg|chick)/],
  ["Instruments", "One recorded note each.", { ...music.sounds, ...eggBank.sounds }, "music", /\.\d+$|^(taiko|tom|snare|shaker|sleigh|crash|rise|spoon)$/],
];
for (const [name, text, sounds, group, like] of GROUPS) {
  const row = section(name, text);
  for (const k of Object.keys(sounds)) if (like.test(k)) button(row, k, async () => { const x = await open(); x.mixer.setMusic(true); x.voices.play(k, { group, length: x.voices.find(k)?.sound.loop ? 3 : undefined, fadeIn: x.voices.find(k)?.sound.loop ? 0.05 : 0, fadeOut: 0.2 }); });
}

document.querySelector("#stop")!.addEventListener("click", stop);
for (const [id, set] of [["#music", "setMusic"], ["#effects", "setEffects"]] as const) {
  const b = document.querySelector<HTMLElement>(id)!;
  b.addEventListener("click", async () => { const on = b.getAttribute("aria-pressed") !== "true"; b.setAttribute("aria-pressed", String(on)); (await open()).mixer[set](on); });
}

/** A running picture of the sound: low at the bottom, high at the top. */
function draw() {
  const g = view.getContext("2d")!, bins = new Uint8Array(eye!.frequencyBinCount), { width: w, height: h } = view;
  eye!.getByteFrequencyData(bins);
  g.drawImage(view, -2, 0); g.clearRect(w - 2, 0, 2, h);
  for (let y = 0; y < h; y++) { const f = 80 * (16000 / 80) ** (1 - y / h), v = bins[Math.round((f / ctx!.sampleRate) * eye!.fftSize)] / 255; g.fillStyle = `hsl(${30 - 25 * (1 - v)} 100% ${v * v * 85}%)`; g.fillRect(w - 2, y, 2, 1); }
  requestAnimationFrame(draw);
}

// The automatic checks run from here too: see README.md.
Object.assign(window, { lab: checks });
