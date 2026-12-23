/**
 * The model viewer behind models.html. Only for development: it draws models with the game's own light, sky and tone curve.
 * In the console: `await sheet({ mood: "globe", tier: "mid", cells: [{ name: "rocket5", turn: 180, tilt: 12, span: 2.4 }] })`
 */
import { CircleGeometry, Color, Matrix4, Mesh, MeshLambertMaterial, PerspectiveCamera, Scene, Vector3, type Object3D } from "three";
import type { Tier } from "../../contract.ts";
import { MOODS, applyMood, type MoodName } from "../moods.ts";
import * as models from "../models.ts";
import { createPicture } from "../picture.ts";
import { finish, look, setEnv } from "../shade.ts";
import { createSpace } from "../space.ts";
import { createKids, type KidAct, type KidPlace } from "./kids.ts";
import { createMonster } from "./monster.ts";

type Cell = {
  name: string; turn?: number; tilt?: number; span?: number; at?: [number, number, number]; lens?: number;
  mood?: MoodName; fold?: number; tank?: number; ground?: string; party?: number; tint?: string;
  /** Any posing: gets the copy and the module of models. */
  pose?: (copy: Object3D, tools: typeof models) => void;
  /** Children instead of a model: one entry per child. */
  kids?: { act: KidAct; body: 0 | 1; color: number; x?: number; turn?: number }[];
  /** The monster, 0 asleep to 1 awake, and where it looks. */
  alert?: number; gaze?: [number, number];
  /** Extra models beside the first one. */
  more?: { name: string; at: [number, number, number]; turn?: number; size?: number }[];
};
type Sheet = { cells: Cell[]; mood?: MoodName; tier?: Tier; size?: [number, number]; cols?: number; time?: number };

const canvas = document.querySelector("canvas")!, label = document.getElementById("t")!;
const canvasTier = (new URLSearchParams(location.search).get("tier") ?? "mid") as Tier;
const picture = createPicture(canvas, canvasTier);
const space = createSpace(canvasTier);
const scene = new Scene(), camera = new PerspectiveCamera(30, 1, 0.05, 200);
space.bake(picture.renderer); scene.add(space.group);
const envs = new Map<MoodName, ReturnType<typeof space.makeEnv>>();

function setMood(name: MoodName) {
  const m = MOODS[name];
  picture.glow = applyMood(m, m, 0, space.uniforms, null);
  if (!envs.has(name)) envs.set(name, space.makeEnv(picture.renderer, new Color(m.bounce).multiplyScalar(m.bouncePower), new Color(m.sun).multiplyScalar(m.sunPower / 4)));
  setEnv(envs.get(name)!.texture);
}

async function sheet(o: Sheet): Promise<string> {
  const [w, h] = o.size ?? [600, 600], cols = o.cols ?? Math.min(4, o.cells.length), rows = Math.ceil(o.cells.length / cols);
  const tier = o.tier ?? canvasTier;
  await models.loadModels(o.cells.flatMap((c) => [c.name, ...(c.more ?? []).map((m) => m.name)]).filter((n) => n), tier);
  picture.resize(w, h, 1);
  const out = new OffscreenCanvas(w * cols, h * rows), g = out.getContext("2d")!;
  const notes: string[] = [];
  for (const [i, c] of o.cells.entries()) {
    setMood(c.mood ?? o.mood ?? "globe");
    look.uTime.value = o.time ?? 1; look.uGlobe.value = 0; look.uParty.value.w = c.party ?? 0;
    const stage: Object3D[] = [];
    const add = (name: string) => { const m = models.model(name); stage.push(m); scene.add(m); return m; };
    let first: Object3D, done = () => {};
    if (c.kids) {
      const kids = createKids(c.kids.map((k): KidPlace => ({ body: k.body, color: k.color, matrix: new Matrix4().makeRotationY(((k.turn ?? 0) * Math.PI) / 180).setPosition(k.x ?? 0, 0, 0) })));
      c.kids.forEach((k, n) => kids.act(n, k.act)); for (let t = 0; t < 1; t += 0.1) kids.update(0.1);
      first = kids.root; stage.push(first); scene.add(first); done = kids.dispose;
    } else if (c.alert !== undefined) {
      const monster = createMonster(); monster.pose(c.alert, o.time ?? 1, c.gaze); first = monster.root; stage.push(first); scene.add(first);
    } else first = add(c.name);
    if (c.name.startsWith("rocket")) { models.foldLegs(first, c.fold ?? 0); models.setTank(first, c.tank ?? 1); }
    for (const m of c.more ?? []) { const e = add(m.name); e.position.set(...m.at); e.rotation.y = ((m.turn ?? 0) * Math.PI) / 180; e.scale.setScalar(m.size ?? 1); }
    if (c.ground) { const f = new Mesh(new CircleGeometry(30, 40).rotateX(-Math.PI / 2), finish(new MeshLambertMaterial({ color: c.ground }))); stage.push(f); scene.add(f); }
    c.pose?.(first, models);
    const a = ((c.turn ?? 0) * Math.PI) / 180, b = ((c.tilt ?? 0) * Math.PI) / 180, span = c.span ?? 2.4, lens = c.lens ?? 30;
    const at = new Vector3(...(c.at ?? [0, 0, 0])), d = span / 2 / Math.tan((lens * Math.PI) / 360);
    camera.fov = lens; camera.aspect = w / h; camera.updateProjectionMatrix();
    camera.position.set(Math.sin(a) * Math.cos(b), Math.sin(b), Math.cos(a) * Math.cos(b)).multiplyScalar(d).add(at); camera.lookAt(at);
    picture.draw(scene, camera); picture.draw(scene, camera);
    g.drawImage(canvas, (i % cols) * w, Math.floor(i / cols) * h, w, h);
    notes.push(`${c.name}: ${picture.renderer.info.render.calls} calls, ${picture.renderer.info.render.triangles} triangles`);
    for (const s of stage) scene.remove(s);
    done();
  }
  label.textContent = notes.join("\n");
  const blob = await out.convertToBlob({ type: "image/jpeg", quality: 0.93 });
  return new Promise((done) => { const r = new FileReader(); r.onload = () => done((r.result as string).split(",")[1]); r.readAsDataURL(blob); });
}

Object.assign(window, { sheet, models });
label.textContent = "ready";
