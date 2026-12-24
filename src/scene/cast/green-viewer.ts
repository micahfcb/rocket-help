/**
 * The viewer behind green.html: the pack `green` on a plain mossy ball of the right size, seen by the play camera. Only for development.
 * In the console: `await sheet({ size: [1280, 800], cells: [{ lon: 0, lat: -10, way: 0 }] })`
 */
import { BackSide, BufferAttribute, Color, IcosahedronGeometry, Matrix4, Mesh, MeshLambertMaterial, PerspectiveCamera, Scene, ShaderMaterial, SphereGeometry, Vector3, type Object3D } from "three";
import { GLOBE_R, type Tier } from "../../contract.ts";
import { GLOBE_VIEW } from "../camera.ts";
import { noise3 } from "../globe/shape.ts";
import * as models from "../models.ts";
import { createGift } from "./gift.ts";
import { createKids, type KidAct } from "./kids.ts";
import { applyMood, type Mood } from "../moods.ts";
import { createPicture } from "../picture.ts";
import { finish, look, setEnv, SHADE } from "../shade.ts";
import { createSpace } from "../space.ts";

/** A bright pearl morning after rain, a proposal for the green planet: the sun breaks through on the left, the shade is soft and cool. */
const PEARL: Mood = {
  sun: "#ffe6bc", sunPower: 3.5, sunFrom: [-0.72, 0.52, 0.46], sky: "#d6e8e4", skyPower: 1.55, bounce: "#8fa48a", bouncePower: 0.75,
  rim: "#fff2d6", rimPower: 0.9, haze: "#a8ccc4", hazePower: 0.5, hazeSun: "#ffe9c0", hazeSunPower: 0.9, fog: [0.014, 12, 0.5],
  shade: "#eefaf4", light: "#fffaf0", grade: [1.03, 1.1, 0.32, 1.02], nebula: "#cfe4dc", nebulaPower: 0.3, dust: 0.35, dustColor: "#fff6dc", glow: 0.15,
};

/** What stands where: name, longitude, latitude, turn, size. Degrees. */
type Thing = [string, number, number, number?, number?];
const GIFT = { lon: 0, lat: 26 };
const GARDEN: Thing[] = [
  ["teapot0", 15, -20, -24], ["gourd0", -14, -24, 22], ["gourd1", 38, -17, -40], ["lantern0", 5.5, -21, 170], ["lantern0", -26, -13, 20], ["lantern0", 38, 0, 160],
  ["clover0", -25, -27, 20], ["clover0", -34, -12, 130, 0.9], ["clover1", 24, -25, 250, 1.1], ["clover1", -20, -14, 70, 0.8], ["clover0", 43, -10, 200], ["clover1", 7, -36, 20, 0.7],
  ["fern0", 26, -16, 40, 0.8], ["fern0", -40, -20, 220, 1.1], ["fern0", 46, 6, 100], ["fern0", -45, 2, 10, 1.15], ["fern0far", 46, 24, 0, 1.4], ["fern0far", -47, 20, 0, 1.4], ["clover0far", -48, 32, 0, 1.3], ["clover1far", 50, 34, 0, 1.6],
  ["fernroll0", -8, -17, 30, 0.8], ["fernroll0", 30, -20, 200, 1.0], ["toadstool0", -31, -20, 30], ["toadstool0", 31, -27, 200, 0.7], ["toadstool0", 40, 10, 100, 1.2], ["toadstool0", -40, 10, 100, 1.2],
  ["mossrock0", -4, -34, 40], ["mossrock1", -20, -33, 10, 0.8], ["mossrock2", 20, -15, 100], ["mossrock2", -10, -30, 0, 0.7],
];
type Cell = { lon?: number; lat?: number; way?: number; hover?: number; rocket?: boolean; things?: Thing[]; party?: number;
  /** How far the present is open: ribbon, paper, box, each 0 to 1. */
  open?: [number, number, number];
  /** Children with leaf hats in front of the teapot. */
  kids?: boolean;
  /** One model alone, seen from (turn, tilt), `span` metres high. */
  name?: string; also?: string[]; turn?: number; tilt?: number; span?: number; at?: [number, number, number] };

const canvas = document.querySelector("canvas")!, label = document.getElementById("t")!, tier = (new URLSearchParams(location.search).get("tier") ?? "mid") as Tier;
const picture = createPicture(canvas, tier), space = createSpace(tier), scene = new Scene(), camera = new PerspectiveCamera(30, 1, 0.05, 200);
space.bake(picture.renderer); scene.add(space.group);
picture.glow = applyMood(PEARL, PEARL, 0, space.uniforms, null);
setEnv(space.makeEnv(picture.renderer, new Color(PEARL.bounce).multiplyScalar(PEARL.bouncePower), new Color(PEARL.sky).multiplyScalar(1.4)).texture);
const names = models.PACKS.green.names;
await models.loadModels([...names, "rocket5", "kid0", ...(new URLSearchParams(location.search).has("room") ? models.PACKS.workshop.names : [])], tier);
if (new URLSearchParams(location.search).has("room")) { await models.stirModels(["dollhouse"]); models.wakeModels(["dollhouse"], (t) => picture.renderer.initTexture(t)); }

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
const ball = mossBall(), gift = createGift();
/** Six children with leaf hats, in front of the teapot. */
function children(): Object3D {
  const acts: KidAct[] = ["wave", "cheer", "idle", "point", "hug", "wave"];
  const kids = createKids(acts.map((_, i) => {
    const up = dirOf(8 + i * 2.6, -26 + (i % 2) * 2.4), south = new Vector3(0, -1, 0).addScaledVector(up, up.y).normalize();
    return { matrix: new Matrix4().makeBasis(new Vector3().crossVectors(up, south), up, south).setPosition(up.clone().multiplyScalar(GLOBE_R + 0.02)), body: (i % 2) as 0 | 1, color: i % 3, hat: true };
  }));
  acts.forEach((a, i) => kids.act(i, a)); for (let i = 0; i < 40; i++) kids.update(0.05);
  return kids.root;
}
/** A proposal for the sky of this planet. It covers the dark of space. */
const mist = new Mesh(new SphereGeometry(GLOBE_R * 5, 32, 20), new ShaderMaterial({
  uniforms: look, side: BackSide, transparent: true, depthWrite: false,
  vertexShader: "varying vec3 vW; void main() { vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }",
  fragmentShader: `#define SHADE_FRAGMENT
    ${SHADE} varying vec3 vW;
    void main() {
      vec3 rd = normalize(vW - cameraPosition), up = normalize(cameraPosition), near = cameraPosition - rd * dot(cameraPosition, rd); float h = max(length(near) - ${GLOBE_R}., 0.); if (dot(rd, up) > 0.) h = max(h, length(cameraPosition) - ${GLOBE_R}.);
      vec3 flat_ = normalize(rd - up * dot(rd, up)), sunSide = normalize(vec3(-.78, .62, .05)); float s = .5 + .5 * dot(flat_, sunSide), low = exp(-h * .16);
      float cloud = shFbm(vec3(rd.xz * 2.2, rd.y * 5.) + vec3(uTime * .008, 0., 0.)), thinC = smoothstep(.35, .75, cloud);
      // Pearl near the ground, sea green above, and warm light where the sun breaks through.
      vec3 c = mix(mix(vec3(.26, .42, .43), vec3(.46, .60, .58), thinC), vec3(.84, .84, .74), low * (.55 + .45 * thinC));
      float open = pow(s, 4.), ray = .5 + .5 * sin(atan(rd.y - .30, dot(rd, sunSide) + .2) * 26. + cloud * 4.);
      c = mix(c, vec3(1.05, .90, .62), open * (.55 + .35 * thinC)); c += pow(s, 26.) * vec3(1., .8, .45) * (.6 + .5 * ray * (1. - low)) + vec3(.05, .10, .12) * (1. - s) * (1. - low);
      gl_FragColor = vec4(shadeGrade(c * 1.12), .96);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
}));
mist.renderOrder = -50;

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
      for (const [plain, lon, lat, turn = 0, size = 1] of c.things ?? GARDEN) {
        put(add(models.model(plain)), lon, lat, turn, size);
      }
      const [ribbon, paper, box] = c.open ?? [0, 0, 0]; gift.pose({ ribbon, paper, box }); put(add(gift.root), GIFT.lon, GIFT.lat);
      if (c.kids) add(children());
      function put(m: Object3D, lon: number, lat: number, turn = 0, size = 1) {
        const up = dirOf(lon, lat), south = new Vector3(0, -1, 0).addScaledVector(up, up.y).normalize(); // +z looks south, toward the first view
        m.position.copy(up).multiplyScalar(GLOBE_R); m.quaternion.setFromRotationMatrix(new Matrix4().makeBasis(new Vector3().crossVectors(up, south), up, south)); m.rotateY((turn * Math.PI) / 180); m.scale.setScalar(size);
      }
      const way = ((c.way ?? 0) * Math.PI) / 180, north = new Vector3(0, 1, 0).addScaledVector(u, -u.y).normalize(), east = new Vector3().crossVectors(north, u);
      const v = north.multiplyScalar(Math.cos(way)).addScaledVector(east, Math.sin(way)), side = new Vector3().crossVectors(v, u), p = u.clone().multiplyScalar(GLOBE_R + (c.hover ?? 3.4)), V = GLOBE_VIEW;
      if (c.rocket ?? true) { const r = add(models.model("rocket5")); models.foldLegs(r, 1); r.position.copy(p); r.quaternion.setFromRotationMatrix(new Matrix4().makeBasis(side, v, u.clone())); }
      camera.fov = V.fov; camera.up.copy(u); camera.position.copy(p).addScaledVector(v, -V.back).addScaledVector(u, V.high).addScaledVector(side, V.side * 0.5);
      camera.lookAt(p.clone().addScaledVector(v, V.ahead).addScaledVector(u, -V.drop).addScaledVector(side, V.side));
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

Object.assign(window, { sheet, models, gift, ready: true });
label.textContent = "ready";
