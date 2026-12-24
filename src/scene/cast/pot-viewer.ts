/** The viewer behind pot.html: the pot on hen's legs with a scripted fight, in a vegetable garden at clear noon. See boss-viewer.ts. Only for development. */
import { BackSide, Matrix4, Mesh, PlaneGeometry, ShaderMaterial, SphereGeometry } from "three";
import type { Tier } from "../../contract.ts";
import { loadModels } from "../models.ts";
import { MOODS, type Mood } from "../moods.ts";
import { look, SHADE } from "../shade.ts";
import { bossViewer } from "./boss-viewer.ts";
import type { BossActor } from "./boss-kit.ts";
import { createKids } from "./kids.ts";
import { potLook } from "./pot-bits.ts";
import { createPot, loadPot } from "./pot.ts";

/** Noon: a white sun high on the left, a blue sky, and green light from the leaves below. */
const GARDEN: Mood = {
  ...MOODS.boss, sun: "#fff2d6", sunPower: 4.3, sunFrom: [-0.46, 0.74, 0.50], sky: "#a8d2ff", skyPower: 0.85, bounce: "#9ab860", bouncePower: 0.45, rim: "#eaf6ff", rimPower: 1.6, haze: "#7fb4d8", hazePower: 0.35, hazeSun: "#e8e0b0", hazeSunPower: 0.3, fog: [0.005, 34, 0.25],
  shade: "#eef6ff", light: "#fffaf0", grade: [1.10, 1.12, 0.36, 0.98], nebula: "#d8ecff", nebulaPower: 0.1, dust: 0.25, dustColor: "#fff8e0", glow: 0.10,
};
const FOOT = -4.9, vertex = "varying vec3 vP; void main() { vec4 w = modelMatrix * vec4(position, 1.); vP = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }";
const end = `gl_FragColor = vec4(shadeGrade(c), 1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>`;
const shader = (body: string, more = {}) => new ShaderMaterial({ uniforms: look as never, vertexShader: vertex, fragmentShader: `#define SHADE_FRAGMENT
    ${SHADE}
    varying vec3 vP; float rnd(float n) { return fract(sin(n * 127.1) * 43758.5453); }
    vec3 sky(vec2 q) { vec3 c = mix(vec3(.42, .68, .90), vec3(.07, .26, .66), smoothstep(-.02, .42, q.y)); float n = shFbm(vec3(q * vec2(4., 11.) + vec2(uTime * .006, 0.), 3.)); return mix(c, vec3(1.0, 1.0, .97), smoothstep(.52, .70, n) * smoothstep(.04, .12, q.y) * .85); }
    /** One cabbage as large as a house: a ball of leaves with pale veins. xy from -1 to 1. */
    vec4 cabbage(vec2 p, float r) { float d = length(p * vec2(.94, 1.12)), an = atan(p.x, p.y + .95), wave = .05 * sin(an * 11. + r * 20.) + .025 * sin(an * 29. + r * 7.), a = smoothstep(1.01, .99, d + wave), leaf = smoothstep(.55, 1., d + wave);
      vec3 c = mix(vec3(.02, .09, .035), vec3(.12, .30, .10), leaf); c = mix(c, vec3(.42, .58, .26), smoothstep(.07, .0, abs(fract(an * 2.4 + r) - .5)) * .5 + smoothstep(.95, 1., d + wave) * .4);
      vec2 h = (p - vec2(0., .10)) * vec2(1., 1.06) / .70; float q = length(h); if (q < 1.) { float z = sqrt(1. - q * q), lit = .30 + .85 * max(dot(vec3(h, z), vec3(-.42, .70, .57)), 0.), s = r > .4 ? 1. : -1., e1 = length(h - vec2(.62 * s, -.25)) - .95 + .03 * sin(an * 17.), e2 = length(h - vec2(-.75 * s, -.35)) - 1.02 + .03 * sin(an * 19.); float over_ = e1 < 0. ? 1. : 0., side = over_ > .5 ? s : -s, v = abs(fract(atan(h.x - .25 * side, h.y + 1.15) * 3.2 + .5) - .5);
        vec3 g = mix(vec3(.17, .36, .10), vec3(.34, .54, .18), .5 + .5 * over_); g = mix(g, vec3(.62, .74, .40), smoothstep(.10, .0, v) * .55); g = mix(g, vec3(.60, .74, .38), smoothstep(.06, .0, abs(e1 + .03)) * .7); g *= 1. - .55 * smoothstep(.16, .0, e1) * (1. - over_); g = over_ < .5 ? mix(g, vec3(.55, .70, .34), smoothstep(.05, .0, abs(e2 + .03)) * .6) * (e2 > 0. ? 1. - .45 * smoothstep(.16, .0, e2) : 1.) : g; c = mix(c, g * lit * 1.15, smoothstep(1., .96, q)); }
      else c *= .55 + .45 * smoothstep(1., 1.22, q);
      return vec4(c, a); }
    void main() { ${body} }`, ...more });
function stage(): Mesh[] {
  const dome = new Mesh(new SphereGeometry(120, 32, 20), shader(`vec3 d = normalize(vP - cameraPosition); vec2 q = vec2(atan(d.x, -d.z), d.y); vec3 c = sky(q); float hill = .055 + .035 * sin(q.x * 3. + 1.) + .015 * sin(q.x * 8.); c = mix(c, mix(vec3(.20, .40, .16), vec3(.34, .56, .34), smoothstep(.0, .1, q.y)), smoothstep(hill + .002, hill - .002, q.y));
    for (int k = 0; k < 3; k++) { float l = float(k), many = 7.5 - l * 1.9, x = q.x * many + l * 1.7, id = floor(x), r = rnd(id + l * 17.), size = (.040 + .016 * r) * (1. + .42 * l); vec2 p = vec2((fract(x) - .5) / many + (r - .5) * .03, q.y - size * .62 + .022) / size; vec3 air = vec3(.30, .52, .42);
      if (r > .74) { p *= 1.18; vec2 h = p * vec2(.90, 1.28); float q = length(h), w = asin(clamp(h.x / sqrt(max(1. - h.y * h.y, .01)), -1., 1.)), ribs = abs(cos(w * 3.5)), stem = step(abs(p.x - .25 * (p.y - .7)), .09 + .05 * (.95 - p.y)) * step(.62, p.y) * step(p.y, 1.02), in_ = max(smoothstep(1.01, .99, q + .035 * (1. - ribs)), stem); vec3 nn = vec3(h, sqrt(max(1. - q * q, 0.))); nn.x += .5 * sign(sin(w * 7.)) * (1. - ribs); vec3 o = mix(vec3(.50, .11, .012), vec3(.86, .30, .035), sqrt(ribs)) * (.35 + .95 * max(dot(normalize(nn), vec3(-.42, .70, .57)), 0.)); o = mix(o, vec3(.17, .27, .07) * (1.2 - p.x * 3.), stem); c = mix(c, mix(air, o, .55 + .18 * l), in_); }
      else { vec4 g = cabbage(p, r); c = mix(c, mix(air, g.rgb, .50 + .20 * l), g.a); } } ${end}`, { side: BackSide, depthWrite: false }));
  const floor = new Mesh(new PlaneGeometry(400, 400, 1, 1).rotateX(-Math.PI / 2), shader(`vec3 way = normalize(vP - cameraPosition); vec2 p = vP.xz; float far = clamp(length(p - vec2(0., 12.)) / 80., 0., 1.), n = shFbm(vec3(p * .45, 2.)), m = shFbm(vec3(p * vec2(2.4, 3.2), 5.)); float row = sin(p.y * 1.15 + .4 * sin(p.x * .3)), ridge = smoothstep(-.4, .9, row);
    vec3 c = mix(vec3(.20, .100, .048), vec3(.42, .25, .125), ridge * .65 + n * .35); c *= .78 + .42 * m; c = mix(c, vec3(.66, .50, .34), smoothstep(.62, .72, m) * .35);
    vec2 g = vec2(p.x * .62, (p.y * 1.15 - 1.57) / 6.2832), id = floor(g); float r = rnd(id.x + id.y * 41.); vec2 l = vec2(fract(g.x) - .5 + (r - .5) * .3, (fract(g.y) - .5) * 2.2); float an = atan(l.x, l.y), tuft = smoothstep(.02, -.02, length(l) - .20 - .09 * sin(an * 5. + r * 9.)) * step(.35, r); float clear = smoothstep(5., 9., length((p - vec2(0., -4.)) * vec2(.8, 1.))); c = mix(c, mix(vec3(.13, .32, .08), vec3(.42, .62, .18), n) * (.7 + .8 * length(l)), tuft * clear);
    c = mix(c, vec3(.20, .40, .16), smoothstep(.40, 1., far) * .85); ${end}`)); floor.position.y = FOOT;
  dome.renderOrder = -8; for (const m of [dome, floor]) { m.name = "garden stage"; m.frustumCulled = false; } return [dome, floor];
}
await loadModels(["kid0", "kid1"], (new URLSearchParams(location.search).get("tier") ?? "high") as Tier);
/** The pot with three children, as the world would draw them. */
function withKids(): BossActor {
  const u = createPot(), kids = createKids([0, 1, 2].map((i) => ({ matrix: new Matrix4().makeScale(0, 0, 0), body: (i % 2) as 0 | 1, color: i }))); u.root.add(kids.root); kids.root.visible = false;
  return { ...u, pose(s, dt, r) { u.pose(s, dt, r); kids.root.visible = s.act === "out" || s.act === "friend"; if (kids.root.visible) for (let i = 0; i < 3; i++) { kids.place(i, u.seats[i]); kids.act(i, u.acts[i]); } kids.update(dt); }, dispose() { kids.dispose(); u.dispose(); } };
}
/** The three places. A new act of the script clears the numbers. */
const aim = { x: 3, after: "" }, turn = (stage: number) => [{ act: "sign", len: 2.2 - 0.15 * stage, stage }, { act: "toss", len: 2, stage }];
/** Somebody throws into the soup before the fire lights again. */
const caught = (stage: number) => [{ act: "cold", len: 2.2, stage }, { act: "open", len: 5, cut: 2.4, stage }];
await bossViewer({
  id: "b9", load: loadPot, create: withKids, uniforms: potLook, stand: [0, FOOT, -7], middle: [0, 4.0, 0], magic: "pot effects", fields: { locked: 0, wet: 0, react: 0, wrong: 0 }, mood: GARDEN, env: ["#5a6a34", "#d4e8ff"], stage,
  len: { intro: 2.6, idle: 2.4, sign: 2.2, toss: 2, cold: 2.2, open: 5, hurt: 2.6, angry: 2.4, out: 7.5, friend: 7.2 }, before: { hurt: "open", angry: "hurt", out: "hurt", friend: "out", toss: "sign", cold: "idle", open: "cold" },
  rules(s, rocket) { const v = s.v; v.locked = s.act === "toss" || (s.act === "sign" && s.t > s.len * 0.62) ? 1 : 0; if (!v.locked || (s.act === "toss" && aim.after !== "sign" && aim.after !== "toss")) aim.x = rocket[0] - s.pos[0]; aim.after = s.act; const x = Math.max(-4, Math.min(4, aim.x)); v.ax = x - 4.6; v.bx = x; v.cx = x + 4.6; },
  play: [{ act: "intro", len: 2.6, stage: 0 }, { act: "idle", len: 7.2, stage: 0 }, ...turn(0), { act: "idle", len: 1.4, stage: 0 }, { act: "cold", len: 2.2, stage: 0 }, { act: "open", len: 5, stage: 0 }, { act: "idle", len: 1.4, stage: 0 }, ...caught(0), { act: "hurt", len: 2.6, stage: 1 }, { act: "angry", len: 2.4, stage: 1 }, ...[1, 2, 3].map((react) => ({ act: "idle", len: 2.4, stage: 1, v: { react } })), ...turn(1), ...turn(1), ...caught(1), { act: "hurt", len: 2.6, stage: 2 }, { act: "angry", len: 2.4, stage: 2 }, ...[4, 5, 6].map((react) => ({ act: "idle", len: 2.4, stage: 2, v: { react } })), ...turn(2), ...caught(2), { act: "hurt", len: 2.6, stage: 3 }, { act: "out", len: 7.5, stage: 3 }, { act: "friend", len: 7.2, stage: 3 }],
});
