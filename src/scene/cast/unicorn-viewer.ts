/**
 * The viewer behind unicorn.html. Only for development: it draws the winged unicorn with the game's own light, sky and tone curve.
 *   await strip({ act: "sign", times: [0, 0.3, 0.6] })     in the console, gives a JPEG as text
 *   await film({ times: [3, 6, 9] })                       the same, from a scripted fight that uses the names of the plan
 *   ?tier=low|mid|high   ?files=<folder of the model files>   ?live plays the scripted fight in a loop
 */
import { CircleGeometry, Color, ConeGeometry, Mesh, MeshBasicMaterial, MeshLambertMaterial, PerspectiveCamera, Scene, Vector3 } from "three";
import type { BossId, BossState, Tier, V3 } from "../../contract.ts";
import { STEP } from "../../contract.ts";
import { MOODS, applyMood } from "../moods.ts";
import { createPicture } from "../picture.ts";
import { finish, look, setEnv, setShadeDetail } from "../shade.ts";
import { createSpace } from "../space.ts";
import { unicornLook } from "./unicorn-model.ts";
import { createUnicorn, loadUnicorn, type UnicornActor } from "./unicorn.ts";

type View = "game" | "buttons" | { turn?: number; tilt?: number; span?: number; at?: V3; lens?: number };
type Fields = Record<string, number>;
type Cell = { act: string; t: number; len?: number; stage?: number; v?: Fields; view?: View; rocket?: V3; before?: string; /** How many pauses came before this one. */ turns?: number; /** Runs through the act: a function of the time. */ live?: (t: number, v: Fields, s: BossState) => void; pos?: V3 };
type Look = { size?: [number, number]; cols?: number; look?: "paint" | "shadow"; crop?: [number, number, number, number]; calm?: boolean };

const query = new URLSearchParams(location.search), tier = (query.get("tier") ?? "high") as Tier, label = document.getElementById("t")!;
setShadeDetail(tier === "low");
const picture = createPicture(document.querySelector("canvas")!, tier), space = createSpace(tier), scene = new Scene(), camera = new PerspectiveCamera(26, 1.6, 0.1, 400);
space.bake(picture.renderer); scene.add(space.group); space.turn(0.2, 2.2, 0);
const ship = new Mesh(new ConeGeometry(0.55, 1.9, 12), finish(new MeshLambertMaterial({ color: "#e8ecf4" }))); scene.add(ship);
const white = new Mesh(new CircleGeometry(300, 24), new MeshBasicMaterial({ color: "#cfd4dd", depthWrite: false })); white.renderOrder = -9;
const FACE = unicornLook.uFace.value.clone();
function light(on: boolean) {
  const m = MOODS.boss; picture.glow = applyMood(m, m, 0, space.uniforms, null); unicornLook.uFace.value.copy(FACE); setEnv(space.makeEnv(picture.renderer, new Color("#3a1a3a"), new Color("#ff7a5a")).texture);
  if (!on) { for (const c of [look.uSky, look.uSunColor, look.uBounce, look.uRimColor, unicornLook.uFace]) c.value.setScalar(0); setEnv(null); }
}
const LEN: Record<string, number> = { intro: 1.8, idle: 1.9, sign: 2.6, blow: 1.7, perch: 5, hurt: 1.4, out: 7.6 }, STAND: V3 = [0, 1.1, -9], SIT = 0.82;
const calls = { n: 0, tris: 0 }, clampNum = (x: number) => Math.min(1, Math.max(0, x)), soft = (x: number) => { const k = clampNum(x); return k * k * (3 - 2 * k); };

/** The same view as the boss fight in src/scene/camera.ts. `shift` makes room for the buttons. */
function gameEye(r: V3, aspect: number, shift = 0): void {
  const t = Math.tan((13 * Math.PI) / 180), back = Math.min(48, Math.max(12.5 / (t * aspect), 7.2 / t)); camera.fov = 26; camera.aspect = aspect; camera.position.set(r[0] * 0.125, r[1] * 0.2 + 3.4, back); camera.lookAt(r[0] * 0.125, r[1] * 0.16 + 0.5, -7);
  if (shift) camera.setViewOffset(1000 * aspect, 1000, shift * 500 * aspect, 0, 1000 * aspect, 1000); else if (camera.view?.enabled) camera.clearViewOffset(); camera.updateProjectionMatrix();
}
function eyeOf(view: View, r: V3, aspect: number, star: UnicornActor): void {
  if (view === "game" || view === "buttons") return gameEye(r, aspect, view === "buttons" ? 0.3 : 0);
  if (camera.view?.enabled) camera.clearViewOffset();
  const a = ((view.turn ?? 0) * Math.PI) / 180, b = ((view.tilt ?? 0) * Math.PI) / 180, lens = view.lens ?? 26, at = new Vector3(...(view.at ?? [0, 0.3, 0])).add(star.root.children[0].position), d = (view.span ?? 9) / 2 / Math.tan((lens * Math.PI) / 360);
  camera.fov = lens; camera.aspect = aspect; camera.updateProjectionMatrix(); camera.position.set(Math.sin(a) * Math.cos(b), Math.sin(b), Math.cos(a) * Math.cos(b)).multiplyScalar(d).add(at); camera.lookAt(at);
}
const fresh = (): BossState => ({ id: "unicorn" as BossId, pos: [...STAND], nose: [0, 0, 1], act: "", t: 0, len: 1, stage: 0, v: { side: 0, locked: 0, wet: 0, hx: 0, hy: 0, bands: 3, fake: 0, react: 0, wrong: 0 } });
const BEFORE: Record<string, string> = { blow: "sign", perch: "blow", hurt: "perch", out: "hurt" };

/** Plays the act from its start, with the act before it, and stops at `t`. */
function run(star: UnicornActor, c: Cell): void {
  const s = fresh(), stage = c.stage ?? 0, rocket = c.rocket ?? [2.5, -1, 0];
  const go = (act: string, to: number, len: number, st: number, live: boolean) => {
    const y0 = s.pos[1]; s.act = act; s.len = len; s.stage = st; s.v.bands = 3 - st; if (live) Object.assign(s.v, c.v); if (act === "sign" || act === "blow") s.v.side = c.v?.side ?? 1; else s.v.side = 0; if (c.v?.fake && (act === "sign" || act === "blow")) s.v.fake = 1;
    for (let t = 0; t <= to + 1e-6; t += STEP) {
      s.t = Math.min(t, to); if (act === "sign") s.v.locked = len - s.t < 1.1 ? 1 : 0; if (act === "perch") { s.v.wet = 1 - 0.95 * soft((s.t - len + 0.95) / 0.85); s.pos[1] = y0 + (SIT - y0) * Math.min(1, s.t / 0.14); } else if (act === "hurt" || act === "out") { s.v.wet = Math.max(0, s.v.wet - STEP * 2); s.pos[1] = SIT; }
      if (c.pos) s.pos = [...c.pos]; if (live) c.live?.(s.t, s.v, s); look.uTime.value += STEP; star.pose(s, STEP, rocket);
    }
  };
  const before = c.before ?? BEFORE[c.act] ?? (c.act === "intro" ? "" : "idle"); for (let i = 0; i < (c.turns ?? 0); i++) go("idle", 0.4, 1, stage, false); if (before && c.turns === undefined) go(before, LEN[before] * (before === "perch" ? 0.5 : 0.98), LEN[before], c.act === "hurt" ? stage - 1 : stage, false); go(c.act, c.t, c.len ?? LEN[c.act] ?? 1, stage, true);
  ship.position.set(...rocket);
}

const wait = (blob: Blob): Promise<string> => new Promise((done) => { const r = new FileReader(); r.onload = () => done((r.result as string).split(",")[1]); r.readAsDataURL(blob); });
/** Draws several pictures into one sheet. */
function paper(n: number, o: Look) {
  const [w, h] = o.size ?? [640, 400], cols = o.cols ?? Math.min(4, n), out = new OffscreenCanvas(w * cols, h * Math.ceil(n / cols)), g = out.getContext("2d")!, [cx, cy, cw, ch] = o.crop ?? [0, 0, 1, 1], W = Math.round(w / cw), H = Math.round(h / ch), dark = o.look === "shadow";
  picture.resize(W, H, 1); light(!dark); look.uGlobe.value = 0; look.uParty.value.w = 0; if (dark) scene.add(white); space.group.visible = !dark;
  return {
    draw(i: number, star: UnicornActor, view: View, r: V3) {
      eyeOf(view, r, W / H, star); ship.visible = !dark && typeof view === "string"; const hidden = dark ? star.root.children.filter((x) => x.name === "unicorn magic") : [];
      if (dark) { white.position.copy(camera.position).add(new Vector3(0, 0, -120).applyQuaternion(camera.quaternion)); white.quaternion.copy(camera.quaternion); unicornLook.uBands.value.set(0, 0, 0, 0); unicornLook.uState.value.set(0, 1, 0, 0); for (const x of hidden) x.visible = false; }
      picture.draw(scene, camera); picture.draw(scene, camera); calls.n = picture.renderer.info.render.calls; calls.tris = picture.renderer.info.render.triangles; const c = picture.renderer.domElement, x = (i % cols) * w, y = Math.floor(i / cols) * h;
      g.drawImage(c, cx * c.width, cy * c.height, cw * c.width, ch * c.height, x, y, w, h);
      if (dark) { const d = g.getImageData(x, y, w, h); for (let k = 0; k < d.data.length; k += 4) { const on = d.data[k] + d.data[k + 1] + d.data[k + 2] < 420; d.data[k] = d.data[k + 1] = d.data[k + 2] = on ? 12 : 214; } g.putImageData(d, x, y); }
    },
    async done() { scene.remove(white); space.group.visible = true; label.textContent = `${calls.n} calls, ${calls.tris} triangles`; return wait(await out.convertToBlob({ type: "image/jpeg", quality: 0.92 })); },
  };
}
async function sheet(o: Look & { cells: Cell[] }): Promise<string> {
  const p = paper(o.cells.length, o);
  for (const [i, c] of o.cells.entries()) { const star = createUnicorn(); star.setCalm(!!o.calm); scene.add(star.root); run(star, c); p.draw(i, star, c.view ?? "game", c.rocket ?? [2.5, -1, 0]); star.dispose(); }
  return p.done();
}
const strip = (o: Omit<Cell, "t"> & Look & { times: number[] }) => sheet({ ...o, cells: o.times.map((t) => ({ ...o, t })) });

/** A whole fight without rules: only the names of the plan, with believable times. The rules worker settles the real ones. */
type Beat = { act: string; len: number; stage: number; v?: Fields; /** wet at the start and at the end */ wet?: [number, number]; x?: number; y?: number; circle?: boolean };
const PLAY: Beat[] = [
  { act: "intro", len: 1.8, stage: 0 }, { act: "idle", len: 1.9, stage: 0, x: -2 }, { act: "sign", len: 2.6, stage: 0, v: { side: 1 }, x: -2 }, { act: "blow", len: 1.7, stage: 0, v: { side: 1 }, wet: [0, 0.5] }, { act: "idle", len: 1.9, stage: 0, wet: [0.5, 0.45], x: 1 }, { act: "sign", len: 2.6, stage: 0, v: { side: -1 }, wet: [0.45, 0.4], x: 2 }, { act: "blow", len: 1.7, stage: 0, v: { side: -1 }, wet: [0.4, 1] }, { act: "perch", len: 5, stage: 0, wet: [1, 1], x: 0 }, { act: "hurt", len: 1.4, stage: 1, wet: [1, 0] },
  { act: "idle", len: 1.9, stage: 1, x: 3, v: { react: 2, wrong: 1 } }, { act: "sign", len: 2.2, stage: 1, v: { side: -1 } }, { act: "blow", len: 1.1, stage: 1, v: { side: -1 }, wet: [0, 0.5] }, { act: "sign", len: 1.4, stage: 1, v: { side: 1 }, wet: [0.5, 0.5] }, { act: "blow", len: 1.1, stage: 1, v: { side: 1 }, wet: [0.5, 1] }, { act: "perch", len: 5, stage: 1, wet: [1, 1], x: 0 }, { act: "hurt", len: 1.4, stage: 2, wet: [1, 0] },
  { act: "idle", len: 1.9, stage: 2, x: -4, v: { react: 5, wrong: 1 } }, { act: "sign", len: 2, stage: 2, v: { side: 0, fake: 1 }, circle: true }, { act: "blow", len: 1.6, stage: 2, v: { side: 0, fake: 1 }, circle: true }, { act: "idle", len: 1.9, stage: 2, v: { react: 1, wrong: 1 } }, { act: "sign", len: 2, stage: 2, v: { side: 1 }, circle: true }, { act: "blow", len: 1.6, stage: 2, v: { side: 1 }, wet: [0, 0.5], circle: true }, { act: "idle", len: 1.9, stage: 2, wet: [0.5, 0.5], v: { react: 4, wrong: 1 } }, { act: "sign", len: 2, stage: 2, v: { side: -1 }, wet: [0.5, 0.5], circle: true }, { act: "blow", len: 1.6, stage: 2, v: { side: -1 }, wet: [0.5, 1], circle: true }, { act: "perch", len: 5, stage: 2, wet: [1, 1], x: 0 }, { act: "hurt", len: 1.4, stage: 3, wet: [1, 0] }, { act: "out", len: 7.6, stage: 3 },
];
const PLAY_LEN = PLAY.reduce((n, b) => n + b.len, 0);
function fight(seed = 1) {
  const s = fresh(); let i = 0, t = 0, time = 0; const rocket: V3 = [2.5, -1, 0], from = { x: 0, y: STAND[1] };
  return { s, rocket, get over() { return i >= PLAY.length; }, get time() { return time; }, step() {
    const b = PLAY[i]; if (!b) return; if (t === 0) { from.x = s.pos[0]; from.y = s.pos[1]; } s.act = b.act; s.len = b.len; s.stage = b.stage; s.t = t; const v = s.v; v.bands = 3 - b.stage; v.side = b.v?.side ?? 0; v.fake = b.v?.fake ?? 0; v.react = b.v?.react ?? 0; v.wrong = v.react ? Math.max(0, 1 - t / 1.8) : 0; v.locked = b.act === "sign" && b.len - t < 1.1 ? 1 : 0;
    const k = b.act === "blow" ? soft((t / b.len - 0.4) / 0.2) : t / b.len; v.wet = b.act === "perch" ? 1 - 0.95 * soft((t - b.len + 0.95) / 0.85) : b.act === "hurt" ? soft(1 - t) * 0.3 : (b.wet?.[0] ?? 0) + ((b.wet?.[1] ?? 0) - (b.wet?.[0] ?? 0)) * k;
    const low = b.act === "perch" || b.act === "hurt" || b.act === "out", goY = low ? SIT : 1.1 + 0.5 * Math.sin(time * 0.7 + seed), goX = b.x ?? from.x; s.pos[0] = b.circle ? 4.5 * Math.sin(time * 1.1 + seed) * soft(t * 2) + from.x * (1 - soft(t * 2)) : from.x + (goX - from.x) * (b.act === "perch" ? Math.min(1, t / 0.14) : soft(t / Math.min(b.len, 1.3))); s.pos[1] = b.act === "perch" ? from.y + (goY - from.y) * Math.min(1, t / 0.14) : low ? SIT : from.y + (goY - from.y) * soft(t * 1.5) + (b.circle ? 0.9 * Math.sin(time * 2.2) * soft(t * 2) : 0);
    rocket[0] = 4 * Math.sin(time * 0.5 + seed * 2); rocket[1] = -1 + 1.5 * Math.sin(time * 0.37 + seed); t += STEP; time += STEP; if (t >= b.len) { t = 0; i++; }
  } };
}
async function film(o: Look & { times: number[]; view?: View; seed?: number }): Promise<string> {
  const p = paper(o.times.length, o), f = fight(o.seed), star = createUnicorn(); star.setCalm(!!o.calm); scene.add(star.root); let i = 0;
  while (!f.over && i < o.times.length) { f.step(); look.uTime.value += STEP; star.pose(f.s, STEP, f.rocket); if (f.time >= o.times[i] - 1e-3) { ship.position.set(...f.rocket); p.draw(i++, star, o.view ?? "game", f.rocket); } }
  star.dispose(); return p.done();
}

await loadUnicorn(tier, query.get("files") ?? undefined);
Object.assign(window, { sheet, strip, film, fight, createUnicorn, calls, scene, STEP, PLAY, PLAY_LEN, fresh, ready: true }); label.textContent = "ready";
if (query.has("live")) {
  let f = fight(1), rest = 0, old = performance.now(); const star = createUnicorn(); scene.add(star.root); light(true); picture.resize(innerWidth, innerHeight, devicePixelRatio);
  const loop = (time: number) => {
    const dt = Math.min(0.05, (time - old) / 1000); old = time; rest += dt; while (rest > STEP) { rest -= STEP; f.step(); } if (f.over) f = fight(Math.floor(time) % 9);
    look.uTime.value += dt; star.pose(f.s, dt, f.rocket); ship.position.set(...f.rocket); gameEye(f.rocket, innerWidth / innerHeight, 0.3); picture.draw(scene, camera); requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
}
