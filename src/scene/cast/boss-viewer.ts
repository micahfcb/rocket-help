/** The workshop light for the bosses of the later planets. Only for development. Each boss has its own small viewer file that says what to play. */
import { CircleGeometry, Color, ConeGeometry, Mesh, type Object3D, MeshBasicMaterial, MeshLambertMaterial, PerspectiveCamera, Scene, Vector3 } from "three";
import type { BossId, BossState, Tier, V3 } from "../../contract.ts";
import { STEP } from "../../contract.ts";
import { MOODS, applyMood, type Mood } from "../moods.ts";
import { createPicture } from "../picture.ts";
import { finish, look, setEnv, setShadeDetail } from "../shade.ts";
import { createSpace } from "../space.ts";
import { smooth, type BossActor } from "./boss-kit.ts";

export type Fields = Record<string, number>;
type View = "game" | "buttons" | { turn?: number; tilt?: number; span?: number; at?: V3; lens?: number; /** Shows the rocket too. */ ship?: boolean };
export type Cell = { act: string; t: number; len?: number; stage?: number; v?: Fields; view?: View; rocket?: V3; before?: string; turns?: number; /** Runs through the act: a function of the time. */ live?: (t: number, v: Fields, s: BossState) => void };
type Look = { size?: [number, number]; cols?: number; look?: "paint" | "shadow"; calm?: boolean };
export type Beat = { act: string; len: number; stage: number; v?: Fields; /** The rules end it earlier than its length. */ cut?: number };
export type Setup = {
  id: string; load(tier: Tier, from?: string): Promise<void>; create(): BossActor; uniforms: { uFace: { value: Color } }; stand: V3; fields: Fields; len: Record<string, number>; before: Record<string, string>; play: Beat[]; middle?: V3;
  /** What the rules would do: moves the boss and its numbers. `live` is false for the act before the one in the picture. */
  rules(s: BossState, rocket: V3, time: number): void; /** Hidden in black pictures. */ magic: string;
  /** Another light than the usual one for a fight, the two colors that metal mirrors (ground, light), and things that stand there instead of the open sky. */ mood?: Mood; env?: [string, string]; stage?(): Object3D[];
};

export async function bossViewer(o: Setup): Promise<void> {
  const query = new URLSearchParams(location.search), tier = (query.get("tier") ?? "high") as Tier, label = document.getElementById("t")!; setShadeDetail(tier === "low");
  const pic = createPicture(document.querySelector("canvas")!, tier), space = createSpace(tier), scene = new Scene(), camera = new PerspectiveCamera(26, 1.6, 0.1, 400), calls = { n: 0, tris: 0 }, FACE = o.uniforms.uFace.value.clone();
  space.bake(pic.renderer); scene.add(space.group); const stage = o.stage?.() ?? []; if (stage.length) scene.add(...stage); space.turn(0.2, 2.2, 0); const ship = new Mesh(new ConeGeometry(0.55, 1.9, 12), finish(new MeshLambertMaterial({ color: "#e8ecf4" }))); scene.add(ship);
  const white = new Mesh(new CircleGeometry(300, 24), new MeshBasicMaterial({ color: "#cfd4dd", depthWrite: false })); white.renderOrder = -9;
  const light = (on: boolean) => { const m = o.mood ?? MOODS.boss, sky = o.env ?? ["#3a1a3a", "#ff7a5a"]; pic.glow = applyMood(m, m, 0, space.uniforms, null); o.uniforms.uFace.value.copy(FACE); setEnv(space.makeEnv(pic.renderer, new Color(sky[0]), new Color(sky[1])).texture); if (!on) { for (const c of [look.uSky, look.uSunColor, look.uBounce, look.uRimColor, o.uniforms.uFace]) c.value.setScalar(0); setEnv(null); } };
  /** The same view as the boss fight in src/scene/camera.ts. `shift` makes room for the buttons. */
  const gameEye = (r: V3, aspect: number, shift = 0) => {
    const t = Math.tan((13 * Math.PI) / 180), back = Math.min(48, Math.max(12.5 / (t * aspect), 7.2 / t)); camera.fov = 26; camera.aspect = aspect; camera.position.set(r[0] * 0.125, r[1] * 0.2 + 3.4, back); camera.lookAt(r[0] * 0.125, r[1] * 0.16 + 0.5, -7);
    if (shift) camera.setViewOffset(1000 * aspect, 1000, shift * 500 * aspect, 0, 1000 * aspect, 1000); else if (camera.view?.enabled) camera.clearViewOffset(); camera.updateProjectionMatrix();
  };
  const eyeOf = (view: View, r: V3, aspect: number, s: BossState) => {
    if (view === "game" || view === "buttons") return gameEye(r, aspect, view === "buttons" ? 0.3 : 0); if (camera.view?.enabled) camera.clearViewOffset();
    const a = ((view.turn ?? 0) * Math.PI) / 180, b = ((view.tilt ?? 0) * Math.PI) / 180, lens = view.lens ?? 26, at = new Vector3(...(view.at ?? o.middle ?? [0, 0, 0])).add(new Vector3(...s.pos)), d = (view.span ?? 9) / 2 / Math.tan((lens * Math.PI) / 360);
    camera.fov = lens; camera.aspect = aspect; camera.updateProjectionMatrix(); camera.position.set(Math.sin(a) * Math.cos(b), Math.sin(b), Math.cos(a) * Math.cos(b)).multiplyScalar(d).add(at); camera.lookAt(at);
  };
  const fresh = (): BossState => ({ id: o.id as BossId, pos: [...o.stand], nose: [0, 0, 1], act: "", t: 0, len: 1, stage: 0, v: { ...o.fields } });
  const run = (star: BossActor, c: Cell): BossState => {
    const s = fresh(), stage = c.stage ?? 0, rocket = c.rocket ?? [2.5, -1, 0]; let time = 0;
    const go = (act: string, to: number, len: number, st: number, live: boolean) => { s.act = act; s.len = len; s.stage = st; Object.assign(s.v, o.fields, c.v && (live || act === o.before[c.act]) ? { ...c.v, ...(live ? {} : { react: 0, wrong: 0 }) } : {}); for (let t = 0; t <= to + 1e-6; t += STEP) { s.t = Math.min(t, to); time += STEP; o.rules(s, rocket, time); if (live) c.live?.(s.t, s.v, s); look.uTime.value += STEP; star.pose(s, STEP, rocket); } };
    const before = c.before ?? o.before[c.act] ?? (c.act === "intro" ? "" : "idle"); for (let i = 0; i < (c.turns ?? 0); i++) go("idle", 0.4, 1, stage, false); if (before && c.turns === undefined) go(before, (o.len[before] ?? 1) * 0.98, o.len[before] ?? 1, c.act === "hurt" ? stage - 1 : stage, false); go(c.act, c.t, c.len ?? o.len[c.act] ?? 1, stage, true); ship.position.set(...rocket); return s;
  };
  const wait = (blob: Blob): Promise<string> => new Promise((done) => { const r = new FileReader(); r.onload = () => done((r.result as string).split(",")[1]); r.readAsDataURL(blob); });
  const paper = (n: number, l: Look) => {
    const [w, h] = l.size ?? [640, 400], cols = l.cols ?? Math.min(4, n), out = new OffscreenCanvas(w * cols, h * Math.ceil(n / cols)), g = out.getContext("2d")!, dark = l.look === "shadow"; pic.resize(w, h, 1); light(!dark); look.uGlobe.value = 0; look.uParty.value.w = 0; if (dark) scene.add(white); space.group.visible = !dark; for (const x of stage) x.visible = !dark;
    return {
      draw(i: number, star: BossActor, view: View, r: V3, s: BossState) {
        eyeOf(view, r, w / h, s); ship.visible = !dark && (typeof view === "string" ? true : !!view.ship); if (dark) { white.position.copy(camera.position).add(new Vector3(0, 0, -120).applyQuaternion(camera.quaternion)); white.quaternion.copy(camera.quaternion); star.root.traverse((x) => { if (x.name === o.magic) x.visible = false; }); }
        pic.draw(scene, camera); pic.draw(scene, camera); calls.n = pic.renderer.info.render.calls; calls.tris = pic.renderer.info.render.triangles; const x = (i % cols) * w, y = Math.floor(i / cols) * h; g.drawImage(pic.renderer.domElement, x, y, w, h);
        if (dark) { const d = g.getImageData(x, y, w, h); for (let k = 0; k < d.data.length; k += 4) { const on = d.data[k] + d.data[k + 1] + d.data[k + 2] < 420; d.data[k] = d.data[k + 1] = d.data[k + 2] = on ? 12 : 214; } g.putImageData(d, x, y); }
      },
      done() { scene.remove(white); space.group.visible = true; for (const x of stage) x.visible = true; label.textContent = `${calls.n} calls, ${calls.tris} triangles`; return out.convertToBlob({ type: "image/jpeg", quality: 0.92 }).then(wait); },
    };
  };
  const sheet = async (l: Look & { cells: Cell[] }) => { const p = paper(l.cells.length, l); for (const [i, c] of l.cells.entries()) { const star = o.create(); star.setCalm(!!l.calm); scene.add(star.root); const s = run(star, c); p.draw(i, star, c.view ?? "game", c.rocket ?? [2.5, -1, 0], s); star.dispose(); } return p.done(); };
  const strip = (l: Omit<Cell, "t"> & Look & { times: number[] }) => sheet({ ...l, cells: l.times.map((t) => ({ ...l, t })) });
  /** A whole fight without rules: only the names of the plan, with believable times. */
  const fight = (seed = 1) => {
    const s = fresh(), rocket: V3 = [2.5, -1, 0]; let i = 0, t = 0, time = 0;
    return { s, rocket, get over() { return i >= o.play.length; }, get time() { return time; }, step() {
      const b = o.play[i]; if (!b) return; s.act = b.act; s.len = b.len; s.stage = b.stage; s.t = t; if (t === 0) Object.assign(s.v, o.fields, b.v); s.v.wrong = s.v.react ? Math.max(0, 1 - t / 1.8) : 0; if (time > 0.01) { rocket[0] = 4 * Math.sin(time * 0.5 + seed * 2); rocket[1] = -1 + 1.5 * Math.sin(time * 0.37 + seed); } o.rules(s, rocket, time); t += STEP; time += STEP; if (t >= (b.cut ?? b.len)) { t = 0; i++; }
    } };
  };
  const film = async (l: Look & { times: number[]; view?: View; seed?: number }) => { const p = paper(l.times.length, l), f = fight(l.seed), star = o.create(); star.setCalm(!!l.calm); scene.add(star.root); let i = 0; while (!f.over && i < l.times.length) { f.step(); look.uTime.value += STEP; star.pose(f.s, STEP, f.rocket); if (f.time >= l.times[i] - 1e-3) { ship.position.set(...f.rocket); p.draw(i++, star, l.view ?? "game", f.rocket, f.s); } } star.dispose(); return p.done(); };
  await o.load(tier, query.get("files") ?? undefined);
  Object.assign(window, { sheet, strip, film, fight, create: o.create, calls, scene, STEP, fresh, smooth, PLAY_LEN: o.play.reduce((n, b) => n + b.len, 0), ready: true }); label.textContent = "ready";
  if (!query.has("live")) return;
  let f = fight(1), rest = 0, old = performance.now(); const star = o.create(); scene.add(star.root); light(true); pic.resize(innerWidth, innerHeight, devicePixelRatio);
  const loop = (time: number) => { const dt = Math.min(0.05, (time - old) / 1000); old = time; rest += dt; while (rest > STEP) { rest -= STEP; f.step(); } if (f.over) f = fight(Math.floor(time) % 9); look.uTime.value += dt; star.pose(f.s, dt, f.rocket); ship.position.set(...f.rocket); gameEye(f.rocket, innerWidth / innerHeight, 0.3); pic.draw(scene, camera); requestAnimationFrame(loop); };
  requestAnimationFrame(loop);
}
