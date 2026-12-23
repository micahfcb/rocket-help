/**
 * The model viewer behind models.html. Only for development: it draws models with the game's own light, sky and tone curve.
 * In the console: `await sheet({ mood: "globe", tier: "mid", cells: [{ name: "rocket5", turn: 180, tilt: 12, span: 2.4 }] })`
 */
import { BufferAttribute, CircleGeometry, Color, IcosahedronGeometry, Matrix4, Mesh, MeshLambertMaterial, PerspectiveCamera, Scene, Vector3, type Object3D } from "three";
import type { Tier } from "../../contract.ts";
import { MOODS, applyMood, type Mood, type MoodName } from "../moods.ts";
import * as models from "../models.ts";
import { createPicture } from "../picture.ts";
import { finish, look, setEnv } from "../shade.ts";
import { createSpace } from "../space.ts";
import { createKids, type KidAct, type KidPlace } from "./kids.ts";
import { createMonster } from "./monster.ts";
import { createSleeper } from "./sleeper.ts";
import { GLOBE_R } from "../../contract.ts";
import { noise3 } from "../globe/shape.ts";
import { GLOBE_VIEW } from "../camera.ts";

/** Polar dawn, a proposal for the ice planet: low ivory sun, turquoise shade. The game's own mood wins as soon as moods.ts has one. */
const DAWN: Mood = {
  sun: "#ffd8a8", sunPower: 4.7, sunFrom: [-0.74, 0.3, 0.6], sky: "#86bcd6", skyPower: 0.95, bounce: "#58a4bc", bouncePower: 0.45,
  rim: "#a8ecff", rimPower: 1.3, haze: "#2f7494", hazePower: 0.5, hazeSun: "#e0a484", hazeSunPower: 0.7, fog: [0.02, 11, 0.6],
  shade: "#ecfaff", light: "#fff4e4", grade: [1.02, 1.08, 0.34, 1.02], nebula: "#8fe0e8", nebulaPower: 0.8, dust: 0.4, dustColor: "#e8ffff", glow: 0.13,
};
/** Golden dusk, a proposal for the red planet: amber sun, violet shade, dust in the air. */
const DUSK: Mood = {
  sun: "#ffc890", sunPower: 5.2, sunFrom: [-0.7, 0.34, 0.62], sky: "#8c84d8", skyPower: 1.05, bounce: "#b8583c", bouncePower: 0.55,
  rim: "#ffb890", rimPower: 1.3, haze: "#7a3a52", hazePower: 0.55, hazeSun: "#f0a060", hazeSunPower: 0.7, fog: [0.018, 12, 0.6],
  shade: "#f4ecff", light: "#fff0da", grade: [0.94, 1.08, 0.34, 1.06], nebula: "#ffc8a0", nebulaPower: 0.85, dust: 0.9, dustColor: "#ffd090", glow: 0.13,
};
type ViewMood = MoodName | "dawn" | "dusk";
const VIEW: Record<ViewMood, Mood> = { ...MOODS, dawn: DAWN, dusk: DUSK };

type Cell = {
  name: string; turn?: number; tilt?: number; span?: number; at?: [number, number, number]; lens?: number;
  mood?: ViewMood; fold?: number; tank?: number; ground?: string; party?: number; tint?: string;
  /** Any posing: gets the copy and the module of models. */
  pose?: (copy: Object3D, tools: typeof models) => void;
  /** Children instead of a model: one entry per child. */
  kids?: { act: KidAct; body: 0 | 1; color: number; x?: number; z?: number; turn?: number; scarf?: string }[];
  /** The monster, 0 asleep to 1 awake, and where it looks. */
  alert?: number; gaze?: [number, number];
  /** The animal around the red planet, on a plain globe of the right size. */
  sleeper?: { breath?: number; mouth?: number; awake?: number; bare?: boolean };
  /** The play camera: where the rocket is (longitude, latitude), which way it flies (0 north, 90 east), and more height. */
  play?: { lon: number; lat: number; way: number; hover?: number };
  /** Things on the globe: name, longitude, latitude, turn. */
  stand?: [string, number, number, number?, number?][];
  /** Extra models beside the first one. */
  more?: { name: string; at: [number, number, number]; turn?: number; size?: number }[];
};
type Sheet = { cells: Cell[]; mood?: ViewMood; tier?: Tier; size?: [number, number]; cols?: number; time?: number };

/** The low sun over the red globe: long shadows, but the village stays in the light. */
const SUN_AXIS: [number, number, number] = [0.548, -0.813, 0.194], SUN_RISE = 0.42;

const canvas = document.querySelector("canvas")!, label = document.getElementById("t")!;
const canvasTier = (new URLSearchParams(location.search).get("tier") ?? "mid") as Tier;
const picture = createPicture(canvas, canvasTier);
const space = createSpace(canvasTier);
const scene = new Scene(), camera = new PerspectiveCamera(30, 1, 0.05, 200);
space.bake(picture.renderer); scene.add(space.group);
const envs = new Map<ViewMood, ReturnType<typeof space.makeEnv>>();

function setMood(name: ViewMood) {
  const m = VIEW[name];
  picture.glow = applyMood(m, m, 0, space.uniforms, null);
  if (!envs.has(name)) envs.set(name, space.makeEnv(picture.renderer, new Color(m.bounce).multiplyScalar(m.bouncePower), new Color(m.sun).multiplyScalar(m.sunPower / 4)));
  setEnv(envs.get(name)!.texture);
}

const dirOf = (lon: number, lat: number) => { const a = (lon * Math.PI) / 180, b = (lat * Math.PI) / 180; return new Vector3(Math.sin(a) * Math.cos(b), Math.sin(b), Math.cos(a) * Math.cos(b)); };
/** Plain sand with layers, only for judging things that stand on it. The real ground is made in src/scene/globe. */
function redGlobe(): Mesh {
  const g = new IcosahedronGeometry(GLOBE_R, 48), p = g.attributes.position, colors = new Float32Array(p.count * 3), a = new Color("#a86a48"), b = new Color("#d9a878"), d = new Color("#70404c"), c = new Color();
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i) / GLOBE_R, y = p.getY(i) / GLOBE_R, z = p.getZ(i) / GLOBE_R, n = noise3(x * 5 + 9, y * 5 + 9, z * 5 + 9) * 0.65 + noise3(x * 15 + 9, y * 15 + 9, z * 15 + 9) * 0.35;
    c.copy(a).lerp(b, Math.min(1, Math.max(0, (n - 0.3) * 2.4))).lerp(d, Math.max(0, 0.36 - n) * 1.6); c.toArray(colors, i * 3);
    const r = GLOBE_R + (n - 0.5) * 0.3; p.setXYZ(i, x * r, y * r, z * r);
  }
  g.setAttribute("color", new BufferAttribute(colors, 3)); g.computeVertexNormals();
  return new Mesh(g, finish(new MeshLambertMaterial({ vertexColors: true })));
}

async function sheet(o: Sheet): Promise<string> {
  const [w, h] = o.size ?? [600, 600], cols = o.cols ?? Math.min(4, o.cells.length), rows = Math.ceil(o.cells.length / cols);
  const tier = o.tier ?? canvasTier;
  await models.loadModels(o.cells.flatMap((c) => [c.name, ...(c.stand ?? []).map((m) => m[0]), ...(c.play ? ["rocket5"] : []), ...(c.sleeper ? ["sleeper"] : []), ...(c.more ?? []).map((m) => m.name)]).filter((n) => n), tier);
  picture.resize(w, h, 1);
  const out = new OffscreenCanvas(w * cols, h * rows), g = out.getContext("2d")!;
  const notes: string[] = [];
  for (const [i, c] of o.cells.entries()) {
    setMood(c.mood ?? o.mood ?? "globe");
    look.uTime.value = o.time ?? 1; look.uGlobe.value = c.sleeper ? 1 : 0; look.uAxis.value.set(...SUN_AXIS); look.uRise.value = SUN_RISE; look.uParty.value.w = c.party ?? 0;
    const stage: Object3D[] = [];
    const add = (name: string) => { const m = models.model(name); stage.push(m); scene.add(m); return m; };
    let first: Object3D, done = () => {};
    if (c.sleeper) {
      first = redGlobe(); stage.push(first); scene.add(first);
      if (!c.sleeper.bare) { const s = createSleeper(); s.pose(c.sleeper.breath ?? 0, c.sleeper.mouth ?? 0, c.sleeper.awake ?? 0, o.time ?? 1); stage.push(s.root); scene.add(s.root); done = s.dispose; }
      for (const [name, lon, lat, turn = 0, size = 1] of c.stand ?? []) { const m = add(name), u = dirOf(lon, lat); m.position.copy(u).multiplyScalar(GLOBE_R); m.quaternion.setFromUnitVectors(new Vector3(0, 1, 0), u); m.rotateY((turn * Math.PI) / 180); m.scale.setScalar(size); }
    } else if (c.kids) {
      const kids = createKids(c.kids.map((k): KidPlace => ({ body: k.body, color: k.color, scarf: k.scarf, matrix: new Matrix4().makeRotationY(((k.turn ?? 0) * Math.PI) / 180).setPosition(k.x ?? 0, 0, k.z ?? 0) })));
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
    if (c.play) {
      const u = dirOf(c.play.lon, c.play.lat), w = (c.play.way * Math.PI) / 180, north = new Vector3(0, 1, 0).addScaledVector(u, -u.y).normalize(), east = new Vector3().crossVectors(north, u);
      const v = north.multiplyScalar(Math.cos(w)).addScaledVector(east, Math.sin(w)), side = new Vector3().crossVectors(v, u), p = u.clone().multiplyScalar(GLOBE_R + (c.play.hover ?? 4.5)), V = GLOBE_VIEW;
      const r = add("rocket5"); models.foldLegs(r, 1); r.position.copy(p); r.quaternion.setFromRotationMatrix(new Matrix4().makeBasis(side, v, u.clone())); r.scale.setScalar(1);
      camera.fov = V.fov; camera.up.copy(u); camera.updateProjectionMatrix(); camera.position.copy(p).addScaledVector(v, -V.back).addScaledVector(u, V.high).addScaledVector(side, V.side * 0.5);
      camera.lookAt(p.clone().addScaledVector(v, V.ahead).addScaledVector(u, -V.drop).addScaledVector(side, V.side));
    } else camera.up.set(0, 1, 0);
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
