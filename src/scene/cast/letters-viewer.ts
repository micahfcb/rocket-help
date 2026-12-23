/**
 * The viewer behind letters.html. Only for development: it draws the letters boss with the game's own light, sky and tone curve.
 *   await strip({ act: "sign", times: [0, 0.3, 0.6] })      in the console, gives a JPEG as text
 *   await film({ act: "stuck", stage: 1, times: [0, 0.5] }) the same, but the real rules of the ice planet run behind it
 *   ?tier=low|mid|high   ?files=<folder of the model files>   ?live plays one whole fight in a loop
 */
import { CircleGeometry, Color, ConeGeometry, Mesh, MeshBasicMaterial, MeshLambertMaterial, PerspectiveCamera, Scene, Vector3 } from "three";
import type { BossState, Found, Tier, V3 } from "../../contract.ts";
import { STEP } from "../../contract.ts";
import { levelOf } from "../../sim/level.ts"; // before the boss, because the rules import each other in a circle
import { letterX, ORDERS } from "../../sim/bosses/letters.ts";
import { placeRules } from "../../sim/places.ts";
import { createPlayer, type PlayerName } from "../../sim/players/players.ts";
import { setupOf } from "../../sim/players/run.ts";
import { createWorld } from "../../sim/world.ts";
import { MOODS, applyMood } from "../moods.ts";
import { createPicture } from "../picture.ts";
import { finish, look, setEnv, setShadeDetail } from "../shade.ts";
import { createSpace } from "../space.ts";
import { lettersLook } from "./letters-model.ts";
import { ROWS } from "./letters-pose.ts";
import { createLetters, loadLetters, type LettersActor } from "./letters.ts";

type View = "game" | "buttons" | { turn?: number; tilt?: number; span?: number; at?: V3; lens?: number };
type Cell = { act: string; t: number; len?: number; stage?: number; v?: Record<string, number>; view?: View; rocket?: V3; before?: string; /** How many pauses came before this one. */ turns?: number; /** The values of `v` run through the act: a function of the time. */ live?: (t: number, v: Record<string, number>) => void };
type Look = { size?: [number, number]; cols?: number; look?: "paint" | "shadow"; crop?: [number, number, number, number]; calm?: boolean };

const query = new URLSearchParams(location.search), tier = (query.get("tier") ?? "high") as Tier, label = document.getElementById("t")!;
setShadeDetail(tier === "low");
const picture = createPicture(document.querySelector("canvas")!, tier), space = createSpace(tier), scene = new Scene(), camera = new PerspectiveCamera(26, 1.6, 0.1, 400);
space.bake(picture.renderer); scene.add(space.group); space.turn(0.2, 2.2, 0);
const ship = new Mesh(new ConeGeometry(0.55, 1.9, 12), finish(new MeshLambertMaterial({ color: "#e8ecf4" }))); scene.add(ship);
const white = new Mesh(new CircleGeometry(300, 24), new MeshBasicMaterial({ color: "#cfd4dd", depthWrite: false })); white.renderOrder = -9;
const FACE = lettersLook.uFace.value.clone();
function light(on: boolean) {
  const m = MOODS.boss; picture.glow = applyMood(m, m, 0, space.uniforms, null); lettersLook.uFace.value.copy(FACE); setEnv(space.makeEnv(picture.renderer, new Color("#3a1a3a"), new Color("#ff7a5a")).texture);
  if (!on) { for (const c of [look.uSky, look.uSunColor, look.uBounce, look.uRimColor, lettersLook.uFace]) c.value.setScalar(0); setEnv(null); }
}
const LEN: Record<string, number> = { intro: 1.2, idle: 1.6, sign: 2.1, slash: 0.55, stuck: 4, hurt: 1.3, shuffle: 1.1, out: 6 }, STAND: V3 = [0, 0.4, -9];
const calls = { n: 0, tris: 0 }, clampNum = (x: number) => Math.min(1, Math.max(0, x)), soft = (x: number) => { const k = clampNum(x); return k * k * (3 - 2 * k); };

/** The same view as the boss fight in src/scene/camera.ts. `shift` makes room for the buttons. */
function gameEye(r: V3, aspect: number, shift = 0): void {
  const t = Math.tan((13 * Math.PI) / 180), back = Math.min(48, Math.max(12.5 / (t * aspect), 7.2 / t)); camera.fov = 26; camera.aspect = aspect; camera.position.set(r[0] * 0.125, r[1] * 0.2 + 3.4, back); camera.lookAt(r[0] * 0.125, r[1] * 0.16 + 0.5, -7);
  if (shift) camera.setViewOffset(1000 * aspect, 1000, shift * 500 * aspect, 0, 1000 * aspect, 1000); else if (camera.view?.enabled) camera.clearViewOffset(); camera.updateProjectionMatrix();
}
function eyeOf(view: View, r: V3, aspect: number, word: LettersActor): void {
  if (view === "game" || view === "buttons") return gameEye(r, aspect, view === "buttons" ? 0.3 : 0);
  if (camera.view?.enabled) camera.clearViewOffset();
  const a = ((view.turn ?? 0) * Math.PI) / 180, b = ((view.tilt ?? 0) * Math.PI) / 180, lens = view.lens ?? 26, at = new Vector3(...(view.at ?? [0, 1, 0])).add(word.root.children[0].position), d = (view.span ?? 12) / 2 / Math.tan((lens * Math.PI) / 360);
  camera.fov = lens; camera.aspect = aspect; camera.updateProjectionMatrix(); camera.position.set(Math.sin(a) * Math.cos(b), Math.sin(b), Math.cos(a) * Math.cos(b)).multiplyScalar(d).add(at); camera.lookAt(at);
}
/** Where the rules would have it, and the places of the eyes and of the stalk. */
function rules(s: BossState): void {
  const { act, t, len, v } = s, moves = act === "shuffle" || act === "out", k = act === "shuffle" ? soft(t / len) : soft(t / 1.5), x = (i: number) => { const a = letterX(v.was, i), b = letterX(v.order, i); return moves ? a + (b - a) * k : b; };
  s.pos = [act === "out" && t > 4 ? s.pos[0] + STEP * 5.5 * soft(t - 4) : 0, act === "intro" ? -9 + 9.4 * soft(t / 1.2) : STAND[1], STAND[2]];
  v.lx = x(0); v.rx = x(2); v.ly = v.ry = 3.4; v.cx = x(s.stage === 0 ? 1 : s.stage === 1 ? 3 : 0); v.cy = 2.7;
}
const BEFORE: Record<string, string> = { slash: "sign", stuck: "slash", hurt: "stuck", out: "hurt" };
const fresh = (): BossState => ({ id: "letters", pos: [...STAND], nose: [0, 0, 1], act: "", t: 0, len: 1, stage: 0, v: { side: 0, locked: 0, eyeL: 0, eyeR: 0, shutL: 0, shutR: 0, lx: -3, ly: 3.4, rx: 1, ry: 3.4, cx: -1, cy: 2.7, fake: 0, loose: 0, order: 0, was: 0, umbrella: 0, react: 0, wrong: 0, angry: 0 } });

/** Plays the act from its start, with the act before it, and stops at `t`. */
function run(word: LettersActor, c: Cell): void {
  const s = fresh(), stage = c.stage ?? 0, rocket = c.rocket ?? [2.5, -1, 0];
  const go = (act: string, to: number, len: number, st: number, live: boolean) => {
    s.act = act; s.len = len; s.stage = st; s.v.loose = st; Object.assign(s.v, live || c.v?.order !== undefined ? c.v : {});
    if (act === "out") { s.v.loose = 3; s.v.order = 1; } if (live || act === "sign" || act === "slash") s.v.side = c.v?.side ?? (act === "sign" || act === "slash" || act === "stuck" ? 1 : 0);
    if (act === "hurt" || act === "idle") s.v.side = 0;
    for (let t = 0; t <= to + 1e-6; t += STEP) { s.t = Math.min(t, to); if (act === "sign") s.v.locked = len - s.t < 1.2 && !s.v.fake ? 1 : 0; if (live) c.live?.(s.t, s.v); rules(s); look.uTime.value += STEP; word.pose(s, STEP, rocket); }
  };
  const before = c.before ?? BEFORE[c.act] ?? (c.act === "intro" ? "" : "idle"); for (let i = 0; i < (c.turns ?? 0); i++) go("idle", 0.4, 1, stage, false); if (before && c.turns === undefined) go(before, LEN[before] * (before === "stuck" ? 0.5 : 0.98), LEN[before], c.act === "hurt" ? stage - 1 : stage, before !== "idle" && c.act !== "hurt" && c.act !== "out"); go(c.act, c.t, c.len ?? LEN[c.act] ?? 1, stage, true);
  ship.position.set(...rocket);
}

const wait = (blob: Blob): Promise<string> => new Promise((done) => { const r = new FileReader(); r.onload = () => done((r.result as string).split(",")[1]); r.readAsDataURL(blob); });
/** Draws several pictures into one sheet. */
function paper(n: number, o: Look) {
  const [w, h] = o.size ?? [640, 400], cols = o.cols ?? Math.min(4, n), out = new OffscreenCanvas(w * cols, h * Math.ceil(n / cols)), g = out.getContext("2d")!, [cx, cy, cw, ch] = o.crop ?? [0, 0, 1, 1], W = Math.round(w / cw), H = Math.round(h / ch), dark = o.look === "shadow";
  picture.resize(W, H, 1); light(!dark); look.uGlobe.value = 0; look.uParty.value.w = 0; if (dark) scene.add(white); space.group.visible = !dark;
  return {
    draw(i: number, word: LettersActor, view: View, r: V3) {
      eyeOf(view, r, W / H, word); ship.visible = !dark && typeof view === "string"; if (dark) { white.position.copy(camera.position).add(new Vector3(0, 0, -120).applyQuaternion(camera.quaternion)); white.quaternion.copy(camera.quaternion); lettersLook.uLamps.value.y = 0; lettersLook.uCut.value.z = 0; lettersLook.uGlint.value.set(-1, -1); }
      picture.draw(scene, camera); picture.draw(scene, camera); calls.n = picture.renderer.info.render.calls; calls.tris = picture.renderer.info.render.triangles; const c = picture.renderer.domElement, x = (i % cols) * w, y = Math.floor(i / cols) * h;
      g.drawImage(c, cx * c.width, cy * c.height, cw * c.width, ch * c.height, x, y, w, h);
      if (dark) { const d = g.getImageData(x, y, w, h); for (let k = 0; k < d.data.length; k += 4) { const on = d.data[k] + d.data[k + 1] + d.data[k + 2] < 420; d.data[k] = d.data[k + 1] = d.data[k + 2] = on ? 12 : 214; } g.putImageData(d, x, y); }
    },
    async done() { scene.remove(white); space.group.visible = true; label.textContent = `${calls.n} calls, ${calls.tris} triangles`; return wait(await out.convertToBlob({ type: "image/jpeg", quality: 0.92 })); },
  };
}
async function sheet(o: Look & { cells: Cell[] }): Promise<string> {
  const p = paper(o.cells.length, o);
  for (const [i, c] of o.cells.entries()) { const word = createLetters(); word.setCalm(!!o.calm); scene.add(word.root); run(word, c); p.draw(i, word, c.view ?? "game", c.rocket ?? [2.5, -1, 0]); word.dispose(); }
  return p.done();
}
const strip = (o: Omit<Cell, "t"> & Look & { times: number[] }) => sheet({ ...o, cells: o.times.map((t) => ({ ...o, t })) });

/** A fight by the real rules, with a scripted player. `check` holds how far the drawn eyes are from the places in the rules. */
const check = { eye: 0, log: [] as string[] };
function fight(name: PlayerName, seed: number) {
  const w = createWorld(setupOf(seed, { place: "ice" }), placeRules("ice")); (["star", "star", "star"] as Found[]).forEach((kind, i) => { w.s.slots[i] = { kind, left: 9 }; });
  const level = levelOf(w, "bossIntro"), player = createPlayer(name, seed); return { level, step: () => level.step(player(level.state)) };
}
async function film(o: Look & { act: string; stage?: number; times: number[]; who?: PlayerName; seed?: number; view?: View; nth?: number }): Promise<string> {
  const p = paper(o.times.length, o), f = fight(o.who ?? "strong", o.seed ?? 3), word = createLetters(); scene.add(word.root); let i = 0, seen = 0, before = ""; check.log.length = 0;
  for (let n = 0; n < 60 * 150 && i < o.times.length; n++) {
    const events = f.step(), s = f.level.state, b = s.boss; for (const e of events) if (e.e.startsWith("boss") || e.e === "hurt") check.log.push(`${s.time.toFixed(1)} ${e.e}`); if (!b) { if (s.phase === "lost" || s.phase === "won" || s.phase === "gift") break; continue; }
    if (b.act !== before) { before = b.act; if (b.act === o.act && b.stage === (o.stage ?? b.stage) && s.phase !== "bossIntro") seen++; } look.uTime.value += STEP; word.pose(b, STEP, s.rocket.pos);
    if (b.act === o.act && b.stage === (o.stage ?? b.stage) && seen === (o.nth ?? 1) && b.t >= o.times[i] - 1e-3) { ship.position.set(...s.rocket.pos); p.draw(i++, word, o.view ?? "game", s.rocket.pos); }
  }
  word.dispose(); return p.done();
}

if (JSON.stringify(ROWS) !== JSON.stringify(ORDERS)) throw new Error("ROWS in letters-pose.ts is not the same as ORDERS in the rules");
await loadLetters(tier, query.get("files") ?? undefined);
Object.assign(window, { sheet, strip, film, fight, createLetters, calls, check, scene, STEP, fresh, rules, ready: true }); label.textContent = "ready";
if (query.has("live")) {
  let f = fight("strong", 3), rest = 0, old = performance.now(); const word = createLetters(); scene.add(word.root); light(true); picture.resize(innerWidth, innerHeight, devicePixelRatio);
  const loop = (time: number) => {
    const dt = Math.min(0.05, (time - old) / 1000); old = time; rest += dt; while (rest > STEP) { rest -= STEP; f.step(); } const s = f.level.state; if (s.phase === "won" || s.phase === "lost" || s.phase === "gift" || !s.boss) f = fight("strong", Math.floor(time));
    if (s.boss) { look.uTime.value += dt; word.pose(s.boss, dt, s.rocket.pos); ship.position.set(...s.rocket.pos); gameEye(s.rocket.pos, innerWidth / innerHeight, 0.3); picture.draw(scene, camera); } requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
}
