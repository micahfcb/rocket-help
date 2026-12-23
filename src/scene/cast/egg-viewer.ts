/**
 * The viewer behind egg.html. Only for development: it draws the egg boss with the game's own light, sky and tone curve.
 *   await strip({ act: "sign", times: [0, 0.3, 0.6], view: "game" })      in the console, gives a JPEG as text
 *   ?tier=low|mid|high   ?live plays one whole fight in a loop
 */
import { CircleGeometry, Color, Mesh, MeshBasicMaterial, MeshLambertMaterial, IcosahedronGeometry, PerspectiveCamera, Scene, Vector3, type Object3D } from "three";
import type { BossState, Tier, V3 } from "../../contract.ts";
import { MOODS, applyMood, type MoodName } from "../moods.ts";
import { createPicture } from "../picture.ts";
import { finish, look, setEnv, setShadeDetail } from "../shade.ts";
import { createSpace } from "../space.ts";
import { eggLook } from "./egg-model.ts";
import { createEgg, loadEgg, type EggActor } from "./egg.ts";

type View = "game" | { turn?: number; tilt?: number; span?: number; at?: V3; lens?: number };
type Cell = { act: string; t: number; len?: number; stage?: number; v?: Record<string, number>; view?: View; rocket?: V3; pos?: V3; before?: string };
type Sheet = { cells: Cell[]; mood?: MoodName; size?: [number, number]; cols?: number; look?: "paint" | "shadow"; crop?: [number, number, number, number] };

const query = new URLSearchParams(location.search), tier = (query.get("tier") ?? "high") as Tier, label = document.getElementById("t")!;
setShadeDetail(tier === "low");
const picture = createPicture(document.querySelector("canvas")!, tier), space = createSpace(tier), scene = new Scene(), camera = new PerspectiveCamera(47, 1.6, 0.1, 400);
space.bake(picture.renderer); scene.add(space.group); space.turn(0.2, 2.2, 0);
const rock: Object3D = new Mesh(new IcosahedronGeometry(1.8, 4).scale(1, 0.75, 1), finish(new MeshLambertMaterial({ color: "#a8557f" }))); scene.add(rock);
const white = new Mesh(new CircleGeometry(300, 24), new MeshBasicMaterial({ color: "#cfd4dd", depthWrite: false })); white.renderOrder = -9; white.position.z = -90;

const KEY = eggLook.uKey.value.clone();
function setMood(name: MoodName) {
  eggLook.uKey.value.copy(KEY);
  const m = MOODS[name]; picture.glow = applyMood(m, m, 0, space.uniforms, null);
  setEnv(space.makeEnv(picture.renderer, new Color("#3a1a3a"), new Color("#ff7a5a")).texture);
}
const LEN: Record<string, number> = { idle: 1.7, sign: 1.9, attack: 0.55, open: 4, miss: 0.8, back: 1.2, hurt: 1.2, fake: 0.9, out: 5 };
const HOME: V3 = [1, 0.6, -14], ROCK: V3 = [2.4, -1.4, -2.5], STUCK: V3 = [ROCK[0], ROCK[1] + 2, ROCK[2] - 1.6], mix = (a: V3, b: V3, k: number): V3 => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
/** Where the rules would have it. */
function placeOf(act: string, t: number, len: number): V3 {
  const k = Math.min(1, t / len);
  if (act === "attack") return mix(HOME, STUCK, k); if (act === "open") return STUCK; if (act === "hurt") return [STUCK[0], STUCK[1] + 1.5 * k, Math.max(-14, STUCK[2] - 14 * t)];
  if (act === "back") { const s = k * k * (3 - 2 * k), p = mix([STUCK[0], STUCK[1] + 1, -10], HOME, s); p[1] += Math.sin(s * Math.PI) * 4; return p; }
  if (act === "miss") { const s = 1 - (1 - k) * (1 - k); return [STUCK[0] + 6 * s, STUCK[1], -4 - 3 * s]; } if (act === "fake") return [HOME[0], HOME[1], HOME[2] + 4.5 * Math.sin(Math.PI * k)]; if (act === "out") return [0, 0.5, -9]; return HOME;
}
const calls = { n: 0, tris: 0 };
/** The same view as the boss fight in src/scene/camera.ts, without the shift for the buttons. */
function gameEye(r: V3, aspect: number): void { const t = Math.tan((13 * Math.PI) / 180), back = Math.min(48, Math.max(12.5 / (t * aspect), 7.2 / t)); camera.fov = 26; camera.aspect = aspect; camera.updateProjectionMatrix(); camera.position.set(r[0] * 0.125, r[1] * 0.2 + 3.4, back); camera.lookAt(r[0] * 0.125, r[1] * 0.16 + 0.5, -7); }

/** Plays the act from its start, with a little of the act before it, and stops at `t`. */
function run(egg: EggActor, c: Cell): void {
  const len = c.len ?? LEN[c.act] ?? 1, stage = c.stage ?? 0, s: BossState = { id: "egg", pos: [0, 0, 0], nose: [0, 0, 1], act: "", t: 0, len, stage, v: { hard: 0, blink: 0, wrong: 0, fake: 0, angry: 0, ...c.v } };
  const go = (act: string, to: number, l: number, st: number) => { s.act = act; s.len = l; s.stage = st; for (let t = 0; t <= to + 1e-6; t += 1 / 60) { s.t = Math.min(t, to); s.pos = c.pos ?? placeOf(act, s.t, l); s.nose = [0, 0, 1]; look.uTime.value += 1 / 60; egg.pose(s, 1 / 60, c.rocket ?? [-1.5, -1, 0]); } };
  const before = c.before ?? { attack: "sign", open: "attack", hurt: "open", miss: "attack", back: "hurt", out: "hurt", fake: "sign" }[c.act] ?? "idle";
  go(before, before === "idle" ? 1.6 : before === "open" ? 1.1 : (LEN[before] ?? 1), LEN[before], c.act === "hurt" ? stage - 1 : stage); go(c.act, c.t, len, stage);
  rock.visible = c.act === "open" || c.act === "attack"; rock.position.set(...ROCK);
}

async function sheet(o: Sheet): Promise<string> {
  const [w, h] = o.size ?? [640, 400], cols = o.cols ?? Math.min(4, o.cells.length), rows = Math.ceil(o.cells.length / cols), out = new OffscreenCanvas(w * cols, h * rows), g = out.getContext("2d")!; const [cx, cy, cw, ch] = o.crop ?? [0, 0, 1, 1];
  const W = Math.round(w / cw), H = Math.round(h / ch); picture.resize(W, H, 1); setMood(o.mood ?? "boss"); look.uGlobe.value = 0; look.uParty.value.w = 0; const shadow = o.look === "shadow"; if (shadow) scene.add(white); space.group.visible = !shadow; 
  for (const [i, c] of o.cells.entries()) {
    const egg = createEgg(); scene.add(egg.root); run(egg, c); const view = c.view ?? "game";
    if (view === "game") { gameEye(c.rocket ?? [-1.5, -1, 0], W / H); }
    else { const a = ((view.turn ?? 0) * Math.PI) / 180, b = ((view.tilt ?? 0) * Math.PI) / 180, lens = view.lens ?? 30, body = egg.root.children[0].position, at = new Vector3(...(view.at ?? [0, 0.2, 0])).add(body), d = (view.span ?? 7.6) / 2 / Math.tan((lens * Math.PI) / 360); camera.fov = lens; camera.aspect = W / H; camera.updateProjectionMatrix(); camera.position.set(Math.sin(a) * Math.cos(b), Math.sin(b), Math.cos(a) * Math.cos(b)).multiplyScalar(d).add(at); camera.lookAt(at); }
    if (shadow) { white.position.copy(camera.position).add(new Vector3(0, 0, -120).applyQuaternion(camera.quaternion)); white.quaternion.copy(camera.quaternion); lightsOff(); rock.visible = false; }
    picture.draw(scene, camera); picture.draw(scene, camera); calls.n = picture.renderer.info.render.calls; calls.tris = picture.renderer.info.render.triangles;
    g.drawImage(picture.renderer.domElement, cx * picture.renderer.domElement.width, cy * picture.renderer.domElement.height, cw * picture.renderer.domElement.width, ch * picture.renderer.domElement.height, (i % cols) * w, Math.floor(i / cols) * h, w, h);
    if (shadow) { const data = g.getImageData((i % cols) * w, Math.floor(i / cols) * h, w, h); for (let k = 0; k < data.data.length; k += 4) { const on = data.data[k] + data.data[k + 1] + data.data[k + 2] < 380; data.data[k] = data.data[k + 1] = data.data[k + 2] = on ? 12 : 214; } g.putImageData(data, (i % cols) * w, Math.floor(i / cols) * h); }
    scene.remove(egg.root); egg.dispose();
  }
  scene.remove(white); space.group.visible = true; label.textContent = `${calls.n} calls, ${calls.tris} triangles`;
  const blob = await out.convertToBlob({ type: "image/jpeg", quality: 0.92 }); return new Promise((done) => { const r = new FileReader(); r.onload = () => done((r.result as string).split(",")[1]); r.readAsDataURL(blob); });
}
/** For a shadow picture. The next setMood() turns the light on again. */
function lightsOff(): void { for (const c of [look.uSky, look.uSunColor, look.uBounce, look.uRimColor, eggLook.uKey]) c.value.setScalar(0); eggLook.uHeat.value.set(0, 0); setEnv(null); }

const strip = (o: Omit<Cell, "t"> & { times: number[]; size?: [number, number]; cols?: number; look?: "paint" | "shadow"; crop?: [number, number, number, number] }) => sheet({ cells: o.times.map((t) => ({ ...o, t })), size: o.size, cols: o.cols ?? 4, look: o.look, crop: o.crop });
await loadEgg(tier);
Object.assign(window, { sheet, strip, calls, ready: true }); label.textContent = "ready";
if (query.has("live")) {
  const egg = createEgg(); scene.add(egg.root); setMood("boss"); picture.resize(innerWidth, innerHeight, devicePixelRatio);
  const acts: [string, number, number][] = [["idle", 1.7, 0], ["sign", 1.9, 0], ["attack", 0.55, 0], ["open", 4, 0], ["hurt", 1.2, 1], ["back", 0.7, 1], ["idle", 1.4, 1], ["sign", 1.8, 1], ["attack", 0.55, 1], ["open", 3.8, 1], ["hurt", 1.2, 2], ["back", 0.7, 2], ["idle", 1.4, 2], ["sign", 1.8, 2], ["attack", 0.55, 2], ["open", 2, 2], ["hurt", 1.2, 3], ["out", 5, 3]];
  let i = 0, t = 0, old = performance.now(); gameEye([0, 0, 0], innerWidth / innerHeight);
  const loop = (time: number) => { const dt = Math.min(0.05, (time - old) / 1000); old = time; t += dt; if (t > acts[i][1]) { t = 0; i = (i + 1) % acts.length; } const [act, len, stage] = acts[i]; rock.visible = act === "open" || act === "attack"; rock.position.set(...ROCK); look.uTime.value += dt; egg.pose({ id: "egg", pos: placeOf(act, t, len), nose: [0, 0, 1], act, t, len, stage, v: {} }, dt, [-1, -1, 0]); picture.draw(scene, camera); requestAnimationFrame(loop); };
  requestAnimationFrame(loop);
}
