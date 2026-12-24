/** The viewer behind umbrella.html: the old umbrella with a scripted fight, on a foggy sea at night with one warm lighthouse. See boss-viewer.ts. Only for development. */
import { BackSide, Matrix4, Mesh, PlaneGeometry, ShaderMaterial, SphereGeometry } from "three";
import type { Tier } from "../../contract.ts";
import { loadModels } from "../models.ts";
import type { BossActor } from "./boss-kit.ts";
import { createKids, SCARVES } from "./kids.ts";
import { MOODS, type Mood } from "../moods.ts";
import { look, SHADE } from "../shade.ts";
import { bossViewer } from "./boss-viewer.ts";
import { umbrellaLook } from "./umbrella-bits.ts";
import { createUmbrella, loadUmbrella } from "./umbrella.ts";

/** A high moon behind it on the right, blue fog, and the beam of the lighthouse from the left in front. */
const SEA: Mood = {
  ...MOODS.boss, sun: "#ffc890", sunPower: 3.6, sunFrom: [-0.80, 0.26, 0.54], sky: "#b4d8f4", skyPower: 1.0, bounce: "#6a9cc0", bouncePower: 0.75, rim: "#c4e4ff", rimPower: 2.6, haze: "#86aec8", hazePower: 0.7, hazeSun: "#a8a89a", hazeSunPower: 0.6, fog: [0.009, 28, 0.35],
  shade: "#e2f0ff", light: "#fff2de", grade: [1.05, 1.04, 0.36, 1.02], nebula: "#a8d0ec", nebulaPower: 0.1, dust: 0.35, dustColor: "#cfe6f6", glow: 0.15,
};
const FOOT = -4.7, vertex = "varying vec3 vP; void main() { vec4 w = modelMatrix * vec4(position, 1.); vP = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }";
const end = `gl_FragColor = vec4(shadeGrade(c), 1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>`;
const shader = (body: string, more = {}) => new ShaderMaterial({ uniforms: look as never, vertexShader: vertex, fragmentShader: `#define SHADE_FRAGMENT
    ${SHADE}
    varying vec3 vP; vec3 fogAt(vec3 d) { float low = exp(-max(d.y + .03, 0.) * 7.); vec3 c = mix(vec3(.070, .150, .270), vec3(.300, .450, .560), low); float moon = max(dot(d, normalize(vec3(.255, .105, -.95))), 0.); c += vec3(.80, .92, 1.0) * (smoothstep(.99935, .99955, moon) * 1.1 + pow(moon, 260.) * .22 + pow(moon, 24.) * .09); float drift = shFbm(vec3(d.x * 4. + uTime * .02, d.y * 14., d.z * 2.)); return c * (.78 + .44 * drift); }
    void main() { ${body} }`, ...more });
/** Seen from the eye: the lighthouse stands far away on the left, and its beam goes over the sea to the right. */
const LAMP = "vec2(-.285, .118)";
function stage(): Mesh[] {
  const dome = new Mesh(new SphereGeometry(120, 32, 20), shader(`vec3 d = normalize(vP - cameraPosition); vec3 c = fogAt(d); vec2 q = vec2(atan(d.x, -d.z), d.y) - ${LAMP}; float h = q.y + .16, tower = step(abs(q.x), .016 - h * .045) * step(q.y, -.012), rail = step(abs(q.x), .0135) * step(abs(q.y + .013), .0025), cap = step(abs(q.x), .0085 - max(q.y - .008, 0.) * .7) * step(-.012, q.y) * step(q.y, .019); c = mix(c, vec3(.120, .200, .290), max(tower * smoothstep(-.16, -.05, q.y), max(rail, cap)) * .92); float r = length(q);
      c += vec3(3.2, 1.9, .7) * exp(-r * r * 26000.) + vec3(1.2, .62, .20) * exp(-r * 42.) * .5; float x = q.x * .985 - q.y * .17, y = q.x * .17 + q.y * .985, w = .006 + .16 * x, k = smoothstep(1., .1, abs(y) / max(w, .001)) * step(0., x) * exp(-x * 2.6); c += vec3(1., .58, .24) * k * .42 * (.55 + .8 * shFbm(vec3(q * vec2(9., 22.) - vec2(uTime * .05, 0.), 3.))); ${end}`, { side: BackSide, depthWrite: false }));
  const sea = new Mesh(new PlaneGeometry(240, 160, 1, 1).rotateX(-Math.PI / 2), shader(`vec3 way = normalize(vP - cameraPosition); vec2 p = vP.xz; float far = clamp(length(p - vec2(0., 10.)) / 90., 0., 1.), a = shFbm(vec3(p * .32, uTime * .25)), b = shFbm(vec3(p * vec2(.9, 1.7) + 7., uTime * .4)); vec3 n = normalize(vec3((a - .5) * .5 + (b - .5) * .35, 1., (b - .5) * .7)); vec3 r = reflect(way, n); r.y = abs(r.y); float f = .12 + .7 * pow(1. - max(dot(-way, n), 0.), 3.); vec3 c = mix(vec3(.030, .110, .165), fogAt(r) * 1.0, f);
      float moonWay = exp(-pow((way.x / -way.z - .28) * 11., 2.)); c += vec3(.55, .72, .85) * moonWay * smoothstep(.52, .74, b) * .55; c += vec3(.6, .72, .8) * smoothstep(.72, .80, b + .3 * (a - .4)) * .10; float warm = exp(-pow((p.x + 3.) / 13., 2.) - pow((p.y + 5.) / 6., 2.)); c += vec3(1., .52, .18) * warm * smoothstep(.45, .75, b) * .42; float mist = smoothstep(.10, .62, far); c = mix(c, fogAt(normalize(vec3(way.x, .0, way.z))), mist); ${end}`)); sea.position.y = FOOT - 0.15;
  dome.renderOrder = -8; const all = [dome, sea]; for (const m of all) { m.name = "sea stage"; m.frustumCulled = false; } return all;
}
/** The place of the lick. A new act of the script clears the numbers. */
await loadModels(["kid0", "kid1"], (new URLSearchParams(location.search).get("tier") ?? "high") as Tier);
/** The umbrella with three children, as the world would draw them. */
function withKids(): BossActor {
  const u = createUmbrella(), kids = createKids([0, 1, 2].map((i) => ({ matrix: new Matrix4().makeScale(0, 0, 0), body: (i % 2) as 0 | 1, color: i, scarf: SCARVES[i] }))); for (let i = 0; i < 3; i++) kids.act(i, "cheer", i * 0.2); u.root.add(kids.root); kids.root.visible = false;
  return { ...u, pose(s, dt, r) { u.pose(s, dt, r); kids.root.visible = s.act === "friend"; if (kids.root.visible) for (let i = 0; i < 3; i++) kids.place(i, u.seats[i]); kids.update(dt); }, dispose() { kids.dispose(); u.dispose(); } };
}
const aim = { x: 3, y: 3 }, turn = (stage: number) => [{ act: "sign", len: 2.2 - 0.2 * stage, stage }, { act: "lick", len: 1.3, stage }];
await bossViewer({
  id: "umbrella", load: loadUmbrella, create: withKids, uniforms: umbrellaLook, stand: [0, FOOT, -7], middle: [0, 5.2, 0], magic: "umbrella effects", fields: { locked: 0, tx: 0, ty: 0, tz: 7, what: 1, react: 0, wrong: 0 }, mood: SEA, env: ["#143044", "#ffcf96"], stage,
  len: { intro: 3.2, idle: 2.4, shield: 2.4, sign: 2.2, lick: 1.3, stuck: 5.5, tickled: 1.2, hurt: 2.4, angry: 2.4, out: 7, friend: 9 }, before: { lick: "sign", stuck: "lick", tickled: "stuck", hurt: "tickled", angry: "hurt", out: "hurt", friend: "out" },
  rules(s, rocket) { const v = s.v; v.locked = s.act === "lick" || s.act === "stuck" || s.act === "tickled" || (s.act === "sign" && s.t > s.len * 0.62) ? 1 : 0; if (!v.locked || (s.act === "lick" && s.t < 0.02)) { aim.x = rocket[0] - s.pos[0]; aim.y = rocket[1] - s.pos[1]; } v.tx = aim.x; v.ty = aim.y; v.tz = -s.pos[2]; },
  play: [{ act: "intro", len: 3.2, stage: 0 }, { act: "idle", len: 7.2, stage: 0 }, { act: "shield", len: 2.4, stage: 0 }, ...turn(0), { act: "idle", len: 1.2, stage: 0 }, ...turn(0).map((b) => (b.act === "lick" ? { ...b, len: 0.45 } : b)), { act: "stuck", len: 5.5, stage: 0 }, { act: "tickled", len: 1.2, stage: 0 }, { act: "hurt", len: 2.4, stage: 1 }, { act: "angry", len: 2.4, stage: 1 }, ...[1, 2, 3].map((react) => ({ act: "idle", len: 2.4, stage: 1, v: { react } })), { act: "shield", len: 2, stage: 1 }, ...turn(1), { act: "stuck", len: 4, stage: 1 }, { act: "hurt", len: 2.4, stage: 2 }, { act: "angry", len: 2.4, stage: 2 }, ...[4, 5, 6].map((react) => ({ act: "idle", len: 2.4, stage: 2, v: { react } })), ...turn(2), { act: "stuck", len: 4, stage: 2, v: { what: 2 } }, { act: "hurt", len: 2.4, stage: 3 }, { act: "out", len: 7, stage: 3 }, { act: "friend", len: 9, stage: 3 }],
});
