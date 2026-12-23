/**
 * The viewer behind green.html: the pack `green` on a plain mossy ball of the right size, seen by the play camera. Only for development.
 * In the console: `await sheet({ size: [1280, 800], cells: [{ lon: 0, lat: -10, way: 0 }] })`
 */
import { AdditiveBlending, BackSide, BufferAttribute, BufferGeometry, Color, IcosahedronGeometry, LineBasicMaterial, LineSegments, Matrix4, Mesh, MeshLambertMaterial, PerspectiveCamera, Scene, ShaderMaterial, SphereGeometry, Vector3, type Object3D } from "three";
import { GLOBE_R, type Tier } from "../../contract.ts";
import { GLOBE_VIEW } from "../camera.ts";
import { noise3 } from "../globe/shape.ts";
import * as models from "../models.ts";
import { applyMood, type Mood } from "../moods.ts";
import { createPicture } from "../picture.ts";
import { finish, look, setEnv, SHADE } from "../shade.ts";
import { createSpace } from "../space.ts";

/** Rainy morning, a proposal for the green planet: a bright pearl sky, a weak silver sun, cool green shade. */
const RAIN: Mood = {
  sun: "#fff0dc", sunPower: 2.9, sunFrom: [-0.55, 0.62, 0.56], sky: "#c4dce0", skyPower: 1.5, bounce: "#7e9486", bouncePower: 0.7,
  rim: "#dcf6f4", rimPower: 1.1, haze: "#7fa8a8", hazePower: 0.62, hazeSun: "#d8dccb", hazeSunPower: 0.7, fog: [0.022, 9, 0.62],
  shade: "#eefaf4", light: "#fffaf0", grade: [1.02, 1.08, 0.32, 1.0], nebula: "#9cc0bc", nebulaPower: 0.22, dust: 0.3, dustColor: "#eaffff", glow: 0.13,
};

/** What stands where: name, longitude, latitude, turn, size. Degrees. */
type Thing = [string, number, number, number?, number?];
const GIFT = { lon: 0, lat: 24 };
const GARDEN: Thing[] = [
  ["giftmoss", GIFT.lon, GIFT.lat, 0], ["giftpaper", GIFT.lon, GIFT.lat, 0], ["giftribbon", GIFT.lon, GIFT.lat, 0],
  ["teapot0", 15, -11, -24], ["lantern0", 6.5, -8, 170], ["lantern0", -30, 6, 20], ["lantern0", 30, 6, 160],
  ["clover0", -12, -15, 20], ["clover0", -27, -7, 130, 0.85], ["clover0", 26, -3, 250, 0.9], ["clover0", -20, 2, 70, 0.6], ["clover0", 23, -20, 200, 0.6],
  ["fern0", 25, -13, 40, 0.95], ["fern0", -20, -13, 10, 0.9], ["fern0", -25, 5, 10, 1.15], ["fern0", 34, 3, 100], ["fern0", -36, -10, 220, 1.2], ["fern0", 28, 20, 0, 1.4], ["fern0", -33, 20, 0, 1.4],
  ["fernroll0", 21, -4, 30, 0.9], ["fernroll0", 35, 9, 200, 1.1], ["fernroll0", -26, 13, 90, 1.2], ["fernroll0", -5, -21, 60, 0.6],
];
type Cell = { lon?: number; lat?: number; way?: number; hover?: number; rocket?: boolean; things?: Thing[]; party?: number;
  /** One model alone, seen from (turn, tilt), `span` metres high. */
  name?: string; also?: string[]; turn?: number; tilt?: number; span?: number; at?: [number, number, number] };

const canvas = document.querySelector("canvas")!, label = document.getElementById("t")!, tier = (new URLSearchParams(location.search).get("tier") ?? "mid") as Tier;
const picture = createPicture(canvas, tier), space = createSpace(tier), scene = new Scene(), camera = new PerspectiveCamera(30, 1, 0.05, 200);
space.bake(picture.renderer); scene.add(space.group);
picture.glow = applyMood(RAIN, RAIN, 0, space.uniforms, null);
setEnv(space.makeEnv(picture.renderer, new Color(RAIN.bounce).multiplyScalar(RAIN.bouncePower), new Color(RAIN.sky).multiplyScalar(1.4)).texture);
const names = models.PACKS.green.names;
await models.loadModels([...names, "rocket5"], tier);

const dirOf = (lon: number, lat: number) => { const a = (lon * Math.PI) / 180, b = (lat * Math.PI) / 180; return new Vector3(Math.sin(a) * Math.cos(b), Math.sin(b), Math.cos(a) * Math.cos(b)); };
/** Plain moss, only for judging things that stand on it. The real ground belongs to src/scene/globe. */
function mossBall(): Mesh {
  const g = new IcosahedronGeometry(GLOBE_R, 120), p = g.attributes.position, colors = new Float32Array(p.count * 3), deep = new Color("#1d3f2a"), mid = new Color("#386638"), pale = new Color("#74934e"), c = new Color();
  const at = (x: number, y: number, z: number, k: number) => noise3(x * k + 30, y * k + 30, z * k + 30);
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i) / GLOBE_R, y = p.getY(i) / GLOBE_R, z = p.getZ(i) / GLOBE_R, big = at(x, y, z, 5), small = at(x, y, z, 26), fine = at(x, y, z, 70);
    c.copy(deep).lerp(mid, Math.min(1, Math.max(0, (big * 0.6 + small * 0.4 - 0.25) * 2.4))).lerp(pale, Math.max(0, small * 0.5 + fine * 0.5 - 0.52) * 2.2); c.toArray(colors, i * 3);
    const r = GLOBE_R + (big - 0.5) * 0.35 + (small - 0.5) * 0.22 + (fine - 0.5) * 0.09; p.setXYZ(i, x * r, y * r, z * r);
  }
  g.setAttribute("color", new BufferAttribute(colors, 3)); g.computeVertexNormals();
  return new Mesh(g, finish(new MeshLambertMaterial({ vertexColors: true })));
}
const ball = mossBall();
/** Morning mist around the ball, a proposal for the sky of this planet: pearl at the ground, sea green higher up, and slow veils in it. */
const mist = new Mesh(new SphereGeometry(GLOBE_R * 5, 32, 20), new ShaderMaterial({
  uniforms: look, side: BackSide, transparent: true, depthWrite: false, blending: AdditiveBlending,
  vertexShader: "varying vec3 vW; void main() { vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }",
  fragmentShader: `#define SHADE_FRAGMENT
    ${SHADE} varying vec3 vW;
    void main() {
      vec3 rd = normalize(vW - cameraPosition), up = normalize(cameraPosition), near = cameraPosition - rd * dot(cameraPosition, rd); float h = max(length(near) - ${GLOBE_R}., 0.); if (dot(rd, up) > 0.) h = max(h, length(cameraPosition) - ${GLOBE_R}.);
      vec3 side = normalize(near); float veil = shFbm(vec3(rd.xz * 3., rd.y * 7.) + vec3(uTime * .01, 0., 0.)), sun = .5 + .5 * dot(normalize(rd - up * dot(rd, up)), normalize(vec3(-.6, .5, .4)));
      vec3 c = mix(vec3(.42, .56, .54), vec3(.92, .90, .80), sun * sun) * exp(-h * .50) * .70 + vec3(.19, .30, .30) * exp(-h * .11) * (.35 + 1.1 * smoothstep(.35, .75, veil));
      gl_FragColor = vec4(shadeGrade(c), 1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
}));
mist.renderOrder = -50;
/** Thin rain around a place on the ball. */
function rain(up: Vector3): LineSegments {
  const at: number[] = [], side = new Vector3(0.3, 1, 0.2).cross(up).normalize(), way = new Vector3().crossVectors(up, side), p = new Vector3(), d = up.clone().multiplyScalar(-0.42).addScaledVector(side, 0.05);
  for (let i = 0; i < 420; i++) { const r = (k: number) => { const n = Math.sin(i * 127.1 + k * 311.7) * 43758.5; return n - Math.floor(n); }; p.copy(up).multiplyScalar(GLOBE_R + r(1) * 11).addScaledVector(side, (r(2) - 0.5) * 24).addScaledVector(way, (r(3) - 0.5) * 24); at.push(p.x, p.y, p.z, p.x + d.x, p.y + d.y, p.z + d.z); }
  const g = new BufferGeometry(); g.setAttribute("position", new BufferAttribute(new Float32Array(at), 3));
  return new LineSegments(g, new LineBasicMaterial({ color: "#dff2f0", transparent: true, opacity: 0.17, depthWrite: false }));
}

async function sheet(o: { cells: Cell[]; size?: [number, number]; cols?: number; time?: number }): Promise<string> {
  const [w, h] = o.size ?? [1280, 800], cols = o.cols ?? Math.min(3, o.cells.length), rows = Math.ceil(o.cells.length / cols);
  picture.resize(w, h, 1); look.uTime.value = o.time ?? 1;
  const out = new OffscreenCanvas(w * cols, h * rows), g = out.getContext("2d")!, notes: string[] = [];
  for (const [i, c] of o.cells.entries()) {
    const stage: Object3D[] = [], add = (m: Object3D) => { stage.push(m); scene.add(m); return m; };
    look.uParty.value.w = c.party ?? 0; look.uGlobe.value = c.name ? 0 : 1; look.uAxis.value.set(0.42, -0.86, 0.28); look.uRise.value = 0.75; camera.aspect = w / h;
    if (c.name) {
      for (const n of [c.name, ...(c.also ?? [])]) add(models.model(n));
      const a = ((c.turn ?? 25) * Math.PI) / 180, b = ((c.tilt ?? 18) * Math.PI) / 180, at = new Vector3(...(c.at ?? [0, 1, 0]));
      camera.fov = 26; camera.up.set(0, 1, 0); camera.position.set(Math.sin(a) * Math.cos(b), Math.sin(b), Math.cos(a) * Math.cos(b)).multiplyScalar((c.span ?? 3.5) / 2 / Math.tan((13 * Math.PI) / 180)).add(at); camera.lookAt(at);
    } else {
      add(ball); add(mist); const u = dirOf(c.lon ?? 0, c.lat ?? 0);
      for (const [name, lon, lat, turn = 0, size = 1] of c.things ?? GARDEN) {
        const m = add(models.model(name)), up = dirOf(lon, lat), south = new Vector3(0, -1, 0).addScaledVector(up, up.y).normalize(); // +z looks south, toward the first view
        m.position.copy(up).multiplyScalar(GLOBE_R); m.quaternion.setFromRotationMatrix(new Matrix4().makeBasis(new Vector3().crossVectors(up, south), up, south)); m.rotateY((turn * Math.PI) / 180); m.scale.setScalar(size);
      }
      const way = ((c.way ?? 0) * Math.PI) / 180, north = new Vector3(0, 1, 0).addScaledVector(u, -u.y).normalize(), east = new Vector3().crossVectors(north, u);
      const v = north.multiplyScalar(Math.cos(way)).addScaledVector(east, Math.sin(way)), side = new Vector3().crossVectors(v, u), p = u.clone().multiplyScalar(GLOBE_R + (c.hover ?? 3.4)), V = GLOBE_VIEW;
      if (c.rocket ?? true) { const r = add(models.model("rocket5")); models.foldLegs(r, 1); r.position.copy(p); r.quaternion.setFromRotationMatrix(new Matrix4().makeBasis(side, v, u.clone())); }
      camera.fov = V.fov; camera.up.copy(u); camera.position.copy(p).addScaledVector(v, -V.back).addScaledVector(u, V.high).addScaledVector(side, V.side * 0.5);
      camera.lookAt(p.clone().addScaledVector(v, V.ahead).addScaledVector(u, -V.drop).addScaledVector(side, V.side)); add(rain(dirOf(c.lon ?? 0, (c.lat ?? 0) + 8)));
    }
    camera.updateProjectionMatrix(); picture.draw(scene, camera); picture.draw(scene, camera);
    g.drawImage(canvas, (i % cols) * w, Math.floor(i / cols) * h, w, h);
    notes.push(`${c.name ?? "garden"}: ${picture.renderer.info.render.calls} calls, ${picture.renderer.info.render.triangles} triangles`);
    for (const s of stage) scene.remove(s);
  }
  label.textContent = notes.join("\n");
  const blob = await out.convertToBlob({ type: "image/jpeg", quality: 0.93 });
  return new Promise((done) => { const r = new FileReader(); r.onload = () => done((r.result as string).split(",")[1]); r.readAsDataURL(blob); });
}

Object.assign(window, { sheet, models, ready: true });
label.textContent = "ready";
