/** The viewer behind light.html: the old traffic light with a scripted fight, beside a race track in the desert at noon. See boss-viewer.ts. Only for development. */
import { BackSide, Matrix4, Mesh, PlaneGeometry, ShaderMaterial, SphereGeometry } from "three";
import type { Tier } from "../../contract.ts";
import { loadModels } from "../models.ts";
import { MOODS, type Mood } from "../moods.ts";
import { look, SHADE } from "../shade.ts";
import { bossViewer } from "./boss-viewer.ts";
import type { BossActor } from "./boss-kit.ts";
import { createKids } from "./kids.ts";
import { lightLook } from "./light-bits.ts";
import { createLight, loadLight } from "./light.ts";

/** Noon in the desert: a hard white sun from the left above, a deep blue sky, and warm light from the sand. */
const DESERT: Mood = {
  ...MOODS.boss, sun: "#fff0d0", sunPower: 4.4, sunFrom: [-0.50, 0.72, 0.48], sky: "#9cc8ff", skyPower: 0.8, bounce: "#e0a058", bouncePower: 0.6, rim: "#fff0d8", rimPower: 1.6, haze: "#e0b888", hazePower: 0.35, hazeSun: "#ffe8b8", hazeSunPower: 0.3, fog: [0.005, 34, 0.25],
  shade: "#f4f0ff", light: "#fffaf0", grade: [1.10, 1.12, 0.36, 0.98], nebula: "#d8ecff", nebulaPower: 0.1, dust: 0.35, dustColor: "#ffe8c0", glow: 0.14,
};
const FOOT = -4.9, vertex = "varying vec3 vP; void main() { vec4 w = modelMatrix * vec4(position, 1.); vP = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }";
const end = `gl_FragColor = vec4(shadeGrade(c), 1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>`;
const shader = (body: string, more = {}) => new ShaderMaterial({ uniforms: look as never, vertexShader: vertex, fragmentShader: `#define SHADE_FRAGMENT
    ${SHADE}
    varying vec3 vP; float rnd(float n) { return fract(sin(n * 127.1) * 43758.5453); }
    float check(vec2 p) { vec2 q = step(.5, fract(p)); return abs(q.x - q.y); }
    void main() { ${body} }`, ...more });
function stage(): Mesh[] {
  const dome = new Mesh(new SphereGeometry(120, 32, 20), shader(`vec3 d = normalize(vP - cameraPosition); vec2 q = vec2(atan(d.x, -d.z), d.y); vec3 c = mix(vec3(.62, .72, .74), vec3(.045, .22, .62), smoothstep(-.02, .34, q.y)); float cl = shFbm(vec3(q * vec2(4., 13.) + vec2(uTime * .005, 0.), 3.)); c = mix(c, vec3(1., .98, .92), smoothstep(.56, .72, cl) * smoothstep(.10, .18, q.y) * .7);
    // Table mountains, far and near, with bands of old stone.
    for (int k = 0; k < 2; k++) { float l = float(k), x = q.x * (5. + 2. * l) + l * 2.3 + 1.2, id = floor(x), r = rnd(id + l * 9.), u = abs(fract(x) - .5) * 2., wide = .45 + .35 * r, high = (.055 + .075 * r) * (1. - .35 * l), cut = high * smoothstep(wide + .22, wide, u + .05 * shFbm(vec3(q.y * 60., id, 1.))) + .010 + .006 * sin(q.x * 9. + l * 3.); float in_ = smoothstep(.0015, -.0015, q.y - cut); vec3 rock = mix(vec3(.52, .17, .075), vec3(.78, .36, .16), .5 + .5 * sin(q.y * 330. + 2. * shFbm(vec3(q * 20., 2.)))); rock *= .72 + .5 * smoothstep(.3, -.3, fract(x) - .5); rock = mix(rock, vec3(.66, .50, .42), .55 - .30 * l); c = mix(c, rock, in_); }
    // The stand on the left, with many people, and a row of flags over the track.
    vec2 s = q - vec2(-.235, .0); float roof = step(abs(s.x), .130) * step(abs(s.y - .108 - s.x * .06), .006), seat = step(abs(s.x), .115) * step(-.03, s.y) * step(s.y, .080 + s.x * .10); if (seat > .5) { vec2 g = vec2(s.x * 78., (s.y - s.x * .10) * 78.); g.x += .5 * mod(floor(g.y), 2.); vec2 id = floor(g), f = fract(g) - .5; float r = rnd(id.x + id.y * 31.), hop = .16 * max(0., sin(uTime * (3. + 4. * r) + r * 40.)); vec3 who = r < .25 ? vec3(.95, .72, .30) : r < .5 ? vec3(.38, .78, .70) : r < .75 ? vec3(.70, .52, .86) : vec3(.92, .86, .74); who = mix(who, vec3(.60, .42, .34), .45); c = mix(vec3(.34, .25, .25), vec3(.42, .31, .29), step(.3, f.y + .5)); c = mix(c, who, max(smoothstep(.26, .20, length(f - vec2(0., hop + .12))), step(abs(f.x), .30) * step(f.y, hop - .14))); } c = mix(c, vec3(.86, .82, .74), roof); c = mix(c, vec3(.34, .30, .30), step(abs(abs(s.x) - .112), .0022) * step(-.03, s.y) * step(s.y, .105 + s.x * .06));
    float sag = .165 - .030 * cos((q.x - .16) * 9.); float px = (q.x - .02) * 30., flag = step(0., px) * step(px, 11.); float fx_ = fract(px) - .5, long_ = (sag - q.y) / .030; if (flag > .5) { float tri = step(0., long_) * step(long_, 1.) * step(abs(fx_), .36 * (1. - long_)); float n = mod(floor(px), 3.); vec3 t = n < .5 ? vec3(.95, .93, .86) : n < 1.5 ? vec3(.14, .42, .48) : vec3(.95, .55, .12); c = mix(c, t, tri); c = mix(c, vec3(.2), step(abs(q.y - sag), .0009)); } ${end}`, { side: BackSide, depthWrite: false }));
  const floor = new Mesh(new PlaneGeometry(400, 400, 1, 1).rotateX(-Math.PI / 2), shader(`vec2 p = vP.xz; float far = clamp(length(p - vec2(0., 12.)) / 90., 0., 1.), n = shFbm(vec3(p * .35, 2.)), m = shFbm(vec3(p * vec2(2.2, 3.4), 5.)); vec3 c = mix(vec3(.60, .36, .15), vec3(.80, .54, .26), n * .6 + .4 * m); c *= .92 + .10 * sin(p.y * 5. + 2.4 * sin(p.x * .4) + n * 5.);
    // The track goes from left to right behind it and in front of it stays sand. White and black stones on its edge.
    float z = p.y + 16. + 1.1 * sin(p.x * .10), road = smoothstep(6.05, 5.95, abs(z)), curb = smoothstep(.06, .0, abs(abs(z) - 6.5) - .5); vec3 tar = mix(vec3(.145, .140, .160), vec3(.23, .22, .235), m); float skid = smoothstep(.62, .70, shFbm(vec3(p.x * .05, z * 1.7 + .6 * sin(p.x * .12), 4.))); tar = mix(tar, vec3(.06), skid * .7); tar = mix(tar, vec3(.85, .82, .74), smoothstep(.12, .06, abs(z)) * step(.45, fract(p.x * .16))); float start = step(abs(p.x - 9.), 1.5); tar = mix(tar, mix(vec3(.05), vec3(.88), check(p * .66)), start * .92);
    c = mix(c, tar, road); c = mix(c, mix(vec3(.90, .86, .76), vec3(.10, .34, .40), step(.5, fract(p.x * .30))) * (.8 + .3 * m), curb); vec2 g = p * .8, id = floor(g); float r = rnd(id.x + id.y * 57.), stone = smoothstep(.16, .12, length(fract(g) - .5 - (r - .5) * .4)) * step(.86, r) * (1. - road); c = mix(c, vec3(.44, .24, .12), stone); c = mix(c, vec3(.74, .52, .34), smoothstep(.35, 1., far) * .8); ${end}`)); floor.position.y = FOOT;
  dome.renderOrder = -8; for (const m of [dome, floor]) { m.name = "race stage"; m.frustumCulled = false; } return [dome, floor];
}
const turn = (stage: number, next: "red" | "green") => [{ act: "yellow", len: 1.6 - 0.15 * stage, stage }, { act: next, len: next === "red" ? 2.6 : 3, stage }];
const back = (stage: number) => [{ act: "yellow", len: 1.6 - 0.15 * stage, stage }, { act: "red", len: 2.6, cut: 1.0, stage }, { act: "mirror", len: 1.4, stage }, { act: "dazed", len: 4.5, cut: 2, stage }, { act: "hurt", len: 2.6, stage: stage + 1 }];
/** Stage 3: the lamp lies, the hands do not. */
const cheat = (next: "red" | "green") => [{ act: "yellow", len: 1.3, stage: 2 }, { act: next, len: next === "red" ? 2.6 : 3, stage: 2, v: { lie: 1 } }], angry = (stage: number) => ({ act: "angry", len: 2.4, stage }), funny = (stage: number, list: number[]) => list.map((react) => ({ act: "idle", len: 2.4, stage, v: { react } }));
await loadModels(["kid0", "kid1"], (new URLSearchParams(location.search).get("tier") ?? "high") as Tier);
/** The traffic light with three children and its light on the rocket, as the world would do it. */
function withWorld(): BossActor {
  const u = createLight(), kids = createKids([0, 1, 2].map((i) => ({ matrix: new Matrix4().makeScale(0, 0, 0), body: (i % 2) as 0 | 1, color: i }))); u.root.add(kids.root); kids.root.visible = false; const spot = look.uSpot.value[0], color = look.uSpotColor.value[0];
  return { ...u, pose(s, dt, r) { u.pose(s, dt, r); spot.set(u.glow.at.x, u.glow.at.y, u.glow.at.z + 2.5, look.uSunColor.value.r > 0 ? 2.6 * u.glow.power : 0); color.copy(u.glow.color); kids.root.visible = s.act === "out" || s.act === "friend"; if (kids.root.visible) for (let i = 0; i < 3; i++) { kids.place(i, u.seats[i]); kids.act(i, u.acts[i]); } kids.update(dt); }, dispose() { spot.w = 0; kids.dispose(); u.dispose(); } };
}
await bossViewer({
  id: "b10", load: loadLight, create: withWorld, uniforms: lightLook, stand: [0, FOOT, -7], middle: [0, 4.6, 0], magic: "light effects", fields: { caught: 0, lie: 0, react: 0, wrong: 0 }, mood: DESERT, env: ["#8a5a30", "#bcdcff"], stage,
  len: { intro: 2.6, idle: 2.4, yellow: 1.6, red: 2.6, green: 3, mirror: 1.4, dazed: 4.5, hurt: 2.6, angry: 2.4, out: 8.4, friend: 7.2 }, before: { hurt: "green", angry: "hurt", out: "hurt", friend: "out", red: "yellow", green: "yellow", mirror: "red", dazed: "mirror" },
  rules(s) { if (s.act === "red" && s.len === 2.6 && s.stage === 1 && s.t > 0.8) s.v.caught = Math.max(0, 1 - (s.t - 0.8)); },
  play: [{ act: "intro", len: 2.6, stage: 0 }, { act: "idle", len: 7.2, stage: 0 }, ...turn(0, "red"), ...turn(0, "green"), { act: "idle", len: 1.4, stage: 0 }, ...back(0), angry(1), ...funny(1, [1, 2, 3]), ...turn(1, "green"), ...turn(1, "red"), ...back(1), angry(2), ...funny(2, [4, 5, 6]), ...cheat("green"), ...cheat("red"), ...turn(2, "red"), ...turn(2, "green"), ...back(2), { act: "out", len: 8.4, stage: 3 }, { act: "friend", len: 7.2, stage: 3 }],
});
