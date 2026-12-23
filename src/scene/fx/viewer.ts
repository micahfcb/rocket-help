/**
 * The viewer of the effects, for fx.html. Not a part of the game.
 *   fx.html?show=busy|sizes|root|tips|out|dry|turn|thrower|smoke|engine|launch|bursts|shots&tier=low|mid|high&size=1..5&pressure=0..1&stop
 * window.__fx.run(seconds) steps the clock, .strip(...) makes a film strip, .cover() counts see-through layers.
 */
import { Color, Mesh, MeshLambertMaterial, PerspectiveCamera, Scene, ShaderMaterial, SphereGeometry, BackSide, Vector3 } from "three";
import { GLOBE_R, HOVER, type Fire, type Jet, type Opening, type Shot, type Tier, type V3 } from "../../contract.ts";
import { GLOBE_VIEW } from "../camera.ts";
import { loadKit, thing } from "../kit.ts";
import { applyMood, MOODS } from "../moods.ts";
import { createPicture } from "../picture.ts";
import { finish, look, SHADE, setEnv, setShadeDetail, SPOTS } from "../shade.ts";
import { createFx } from "./index.ts";
import { measureCover } from "./measure.ts";

const q = new URLSearchParams(location.search), tier = (q.get("tier") ?? "high") as Tier;
const setup = { show: q.get("show") ?? "busy", size: Number(q.get("size") ?? 4), pressure: Number(q.get("pressure") ?? 1), gray: q.has("gray"), night: q.has("night") };
setShadeDetail(tier === "low"); setEnv(null);
const canvas = document.querySelector("canvas")!, picture = createPicture(canvas, tier), scene = new Scene(), camera = new PerspectiveCamera(46, 1.6, 0.3, 400);

const flat = { uTint: { value: new Color() }, uDust: { value: 0 }, uDustColor: { value: new Color() } };
const boss = ["shots", "bursts", "launch"].includes(setup.show);
look.uGlobe.value = boss ? 0 : 1;
picture.glow = applyMood(setup.night ? MOODS.inside : boss ? MOODS.boss : MOODS.globe, setup.night ? MOODS.inside : boss ? MOODS.boss : MOODS.globe, 0, flat, null);

// A plain pink globe with the shared light, and a plain sky.
const shape = new SphereGeometry(GLOBE_R, 96, 64), ground = new Mesh(shape, finish(new MeshLambertMaterial({ color: setup.night ? "#3a3f4a" : "#9a4a78" }), { extra: { name: "fx-viewer", change: (s) => { s.fragmentShader = s.fragmentShader.replace("#include <color_fragment>", `#include <color_fragment>
  vec3 q = vW * .11; float g = texture2D(uNoise, q.xz).r * .6 + texture2D(uNoise, q.xz * 3.7).g * .5; diffuseColor.rgb *= .5 + g * .8;`); } } }));
ground.visible = !boss; scene.add(ground);
const sky = new Mesh(new SphereGeometry(200, 32, 16), new ShaderMaterial({ side: BackSide, depthWrite: false, uniforms: look, vertexShader: "varying vec3 vD; void main() { vD = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }",
  fragmentShader: `#define SHADE_FRAGMENT\n${SHADE}\nvarying vec3 vD; void main() { vec3 d = normalize(vD); float n = shFbm(d * 2.6); vec3 c = mix(vec3(.006, .010, .045), vec3(.03, .05, .20), smoothstep(.3, .75, n)) + vec3(.09, .02, .10) * smoothstep(.55, .8, shFbm(d * 3.1 + 4.)); gl_FragColor = vec4(shadeGrade(c * ${setup.night ? ".12" : "1."}), 1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}` }));
sky.renderOrder = -5; scene.add(sky);

const fx = createFx({ scene, camera, tier });
await loadKit(["rocket5"], tier); const rocket = thing("rocket5"); scene.add(rocket);
fx.prewarm(picture.renderer);

/** A direction on the globe: metres to the right and ahead of the rocket, which is at the top. */
const spot = (right: number, ahead: number): V3 => { const a = ahead / GLOBE_R, b = right / GLOBE_R; const v = new Vector3(Math.sin(b), Math.cos(b) * Math.cos(a), -Math.cos(b) * Math.sin(a)); return [v.x, v.y, v.z]; };
const on = (d: V3, h = 0): V3 => [d[0] * (GLOBE_R + h), d[1] * (GLOBE_R + h), d[2] * (GLOBE_R + h)];
const fire = (id: number, right: number, ahead: number, size: number): Fire => { const d = spot(right, ahead); return { id, pos: on(d), normal: d, size, wet: 0, miss: 0 }; };

let t = 0; let turn = 0; const fires: Fire[] = []; let shots: Shot[] = [], opening: Opening | null = null;
const jet: Jet = { on: false, pressure: 1, from: [0, 0, 0], to: [0, 0, 0], hit: null, kind: "water" };
const rocketAt = new Vector3(0, GLOBE_R + HOVER, 0), nose = new Vector3(0, 0, -1), up = new Vector3(0, 1, 0), v = new Vector3(), w = new Vector3();
let done = { burst: -1 };

function start() {
  t = 0; turn = 0; fires.length = 0; shots = []; opening = null; jet.on = false; jet.kind = "water"; jet.pressure = setup.pressure; done = { burst: -1 }; fx.clear();
  const s = setup.show, z = setup.size;
  if (s === "sizes") for (let i = 0; i < 5; i++) fires.push(fire(i + 1, -7.4 + i * 3.6, 7.5, i + 1));
  if (s === "root" || s === "out" || s === "dry" || s === "tips" || s === "turn") fires.push(fire(1, 0, 6.4, z));
  if (s === "thrower") fires.push(fire(1, 0, 6.6, Math.min(z, 3)));
  if (s === "busy") { fires.push(fire(1, 0, 6.6, 5), fire(2, -7, 9, 5), fire(3, 6.6, 9.5, 5), fire(4, -3.4, 14, 5), fire(5, 4.2, 15, 5), fire(6, 11, 14, 5)); const d = spot(-10, 15); opening = { pos: on(d), normal: d, smoke: 1, open: 0 }; }
  if (s === "smoke") { const d = spot(1, 13); opening = { pos: on(d), normal: d, smoke: 1, open: 0 }; }
}

/** The moment `t`: what the rules would say. */
function play(dt: number) {
  t += dt; const s = setup.show, f = fires[0];
  nose.set(0, 0, -1); jet.on = false;
  if (s === "root" || s === "busy" || s === "dry") { jet.on = t > 0.5; f.wet = t > 0.72 ? Math.min(1, (t - 0.72) * 7) * jet.pressure : 0; }
  if (s === "root") f.size = Math.max(0.6, setup.size - Math.max(0, t - 0.72) * 0.35);
  if (s === "dry") { jet.pressure = Math.max(0, setup.pressure * (1 - Math.max(0, t - 1.2) / 1.6)); f.wet *= jet.pressure; }
  if (s === "out") { jet.on = t > 0.5 && t < 2.4; f.wet = jet.on && t > 0.72 && f.size > 0 ? 1 : 0; f.size = Math.max(0, setup.size - Math.max(0, t - 0.72) / 0.8 * (setup.size / 2)); if (f.size < 0.12) f.size = 0; }
  if (s === "tips") { jet.on = t > 0.5; f.miss = t > 0.7 ? 1 : 0; }
  if (s === "turn") { jet.on = t > 0.3; turn = Math.sin(t * 2.6) * 0.75; }
  if (s === "thrower") { jet.on = t > 0.5; jet.kind = "fire"; f.size = Math.min(5, f.size + (t > 0.9 ? dt * 1.1 : 0)); turn = Math.sin(t * 1.4) * 0.12; }
  if (f && s !== "turn" && s !== "thrower") { v.set(...f.pos).sub(rocketAt).setY(0); if (s === "tips") v.multiplyScalar(1); turn = Math.atan2(-v.x, -v.z); }
  nose.applyAxisAngle(up, turn);
  if (!boss) {
    const far = s === "tips" ? 9.4 : 6.4, d = f && s !== "tips" && s !== "turn" && s !== "thrower" ? f.normal : spot(-Math.sin(turn) * far, Math.cos(turn) * far);
    jet.from = [rocketAt.x + nose.x * 1.1, rocketAt.y + nose.y * 1.1, rocketAt.z + nose.z * 1.1]; jet.to = on(d); jet.hit = d;
    rocket.position.copy(rocketAt);
    camera.up.copy(up); const g = GLOBE_VIEW; const l = Number(q.get('look') ?? (['sizes', 'busy', 'smoke', 'turn'].includes(s) ? 0 : 0.42)); camera.position.copy(rocketAt).add(v.set(g.side * 0.5, g.high, g.back).applyAxisAngle(up, l)); w.copy(rocketAt).add(v.set(g.side, -g.drop, -g.ahead).applyAxisAngle(up, l)); camera.fov = g.fov;
    if (q.has("side")) { camera.position.set(11, GLOBE_R + 4.5, -1); w.set(0, GLOBE_R + 2, -4); }
    if (q.has("near")) { camera.position.set(4.5, GLOBE_R + 4.2, 1.2); w.set(0, GLOBE_R + 0.8, -6.2); }
  } else {
    camera.position.set(0, 2.1, 10.6); w.set(0, 0.9, -9); camera.fov = 47; rocket.position.set(s === "launch" ? 0 : -3.4, s === "launch" ? 0.5 : -2.2, 0); nose.set(0, s === "launch" ? 1 : 0.1, s === "launch" ? 0 : -1).normalize();
    if (s === "shots") { const u = (k: number) => ((t * 0.6 + k) % 1) * 11 - 5.5; shots = [{ id: 1, kind: "laser", pos: [u(0), 2.7, -3], vel: [18, -1.5, 0], mine: false }, { id: 2, kind: "gunk", pos: [u(0.35), 0.9, -2], vel: [8, 1, 1.5], mine: false }, { id: 3, kind: "rainbow", pos: [u(0.6), -1.2, -2], vel: [9, 0.6, 0], mine: false }]; }
    if (s === "bursts") { const kinds = ["steam", "splash", "sparks", "shell", "confetti", "snow", "poof", "stars", "shock"] as const, n = Math.floor(t / 1.6); if (n !== done.burst && t % 1.6 > 0.1) { done.burst = n; kinds.forEach((k, i) => fx.burst(k, [(i % 5) * 3.1 - 6.2 + (i > 4 ? 1.5 : 0), i > 4 ? -1.6 : 2.6, -2], [0, 1, 0], 1)); } }
    if (s === "launch") { fx.launchCloud([0, -1.4, 0], [0, 1, 0], Math.min(1, t)); fx.streaks([0, 1, 0], 1); }
  }
  v.copy(rocket.position).add(nose); rocket.up.set(0, 0, 1); rocket.quaternion.setFromUnitVectors(new Vector3(0, 1, 0), nose);
  camera.lookAt(w); camera.updateMatrixWorld(); camera.updateProjectionMatrix();
  fx.fires(fires); fx.jet(jet); fx.smoke(opening); fx.shots(shots);
  if (s !== "bursts" && s !== "shots") fx.engine([rocket.position.x - nose.x, rocket.position.y - nose.y, rocket.position.z - nose.z], [-nose.x, -nose.y, -nose.z], s === "engine" || s === "launch" ? 1.3 : 0.55);
  fx.update(dt);
  look.uTime.value += dt; const S = look.uSpot.value, C = look.uSpotColor.value; let n = 0;
  for (const o of fires) if (o.size > 0.02 && n < SPOTS - 1) { S[n].set(o.pos[0] + o.normal[0] * o.size * 0.42, o.pos[1] + o.normal[1] * o.size * 0.42, o.pos[2] + o.normal[2] * o.size * 0.42, o.size * 2.6 * (0.9 + 0.1 * Math.sin(t * 11 + o.id))); C[n++].set("#ff7a26"); }
  for (; n < SPOTS; n++) S[n].w = 0;
}
const draw = () => picture.draw(scene, camera);
const fit = () => { camera.aspect = innerWidth / innerHeight; picture.resize(innerWidth, innerHeight, Number(q.get("ratio") ?? devicePixelRatio)); }; addEventListener("resize", fit); fit();

const tool = {
  setup, fx, camera, fires, jet, errors: (window as unknown as { __errors: string[] }).__errors,
  start, frame(dt = 1 / 60) { play(dt); draw(); },
  run(seconds: number) { for (let i = Math.round(seconds * 60); i > 0; i--) play(1 / 60); draw(); return picture.renderer.info.render; },
  /** Programs, geometries and textures on the graphics chip. They must not grow after `prewarm`. */
  held() { const i = picture.renderer.info; return [i.programs!.length, i.memory.geometries, i.memory.textures]; },
  programs() { return picture.renderer.info.programs!.map((p) => p.name); },
  cover() { return measureCover(picture.renderer, fx.group, camera); },
  /** Pictures at the given times, side by side, as JPEG. `cut` is the part of the view: x, y, width, height from 0 to 1. */
  strip(times: number[], columns = 4, wide = 480, cut = [0, 0, 1, 1], gray = false) {
    const high = Math.round((wide * innerHeight * cut[3]) / (innerWidth * cut[2])), out = document.createElement("canvas"); out.width = columns * wide; out.height = Math.ceil(times.length / columns) * high; const g = out.getContext("2d")!; if (gray) g.filter = "grayscale(1)";
    start(); let now = 0;
    times.forEach((at, i) => { while (now < at - 1e-6) { play(1 / 60); now += 1 / 60; } draw(); g.drawImage(canvas, cut[0] * canvas.width, cut[1] * canvas.height, cut[2] * canvas.width, cut[3] * canvas.height, (i % columns) * wide, Math.floor(i / columns) * high, wide, high); });
    return out.toDataURL("image/jpeg", 0.92).split(",")[1];
  },
  show(name: string, size = setup.size, pressure = setup.pressure) { setup.show = name; setup.size = size; setup.pressure = pressure; start(); },
};
(window as unknown as { __fx: typeof tool }).__fx = tool;
start();

// The panel, for a person.
const panel = document.querySelector("form")!; const link = () => { const d = new FormData(panel); location.search = `?show=${d.get("show")}&tier=${d.get("tier")}&size=${d.get("size")}&pressure=${d.get("pressure")}`; };
for (const [k, val] of Object.entries({ show: setup.show, tier, size: String(setup.size), pressure: String(setup.pressure) })) (panel.elements.namedItem(k) as HTMLInputElement).value = val;
panel.addEventListener("change", link); document.querySelector("#step")!.addEventListener("click", () => { live = false; tool.frame(); }); document.querySelector("#play")!.addEventListener("click", () => { live = !live; });
let live = !q.has("stop"), old = performance.now(); if (q.has("bare")) panel.style.display = "none";
const loop = (now: number) => { if (live) tool.frame(Math.min(0.05, (now - old) / 1000)); old = now; requestAnimationFrame(loop); }; requestAnimationFrame(loop);
export {};
