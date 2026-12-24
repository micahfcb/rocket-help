/** The viewer behind glove.html: the knitted glove with a scripted fight, on snow before a giant pink tree at night. See boss-viewer.ts. Only for development. */
import { BackSide, Mesh, PlaneGeometry, ShaderMaterial, SphereGeometry } from "three";
import { MOODS, type Mood } from "../moods.ts";
import { look, SHADE } from "../shade.ts";
import { bossViewer, type Beat } from "./boss-viewer.ts";
import { gloveLook } from "./glove-bits.ts";
import { MARK } from "./glove-pose.ts";
import { createGlove, loadGlove } from "./glove.ts";

/** Night, and a thousand lights: warm light from the front left, violet sky, and pink light from the tree behind it. */
const PARTY: Mood = {
  ...MOODS.boss, sun: "#ffe4e0", sunPower: 3.0, sunFrom: [-0.48, 0.60, 0.62], sky: "#6a70d8", skyPower: 0.75, bounce: "#ff9ac4", bouncePower: 0.55, rim: "#ff9ecb", rimPower: 3.0, haze: "#5a3a86", hazePower: 0.35, hazeSun: "#ff9ac8", hazeSunPower: 0.3, fog: [0.005, 34, 0.25],
  shade: "#eeeaff", light: "#fff8f4", grade: [1.10, 1.12, 0.40, 1.0], nebula: "#d8a0ff", nebulaPower: 0.2, dust: 0.9, dustColor: "#ffffff", glow: 0.22,
};
const FOOT = -4.9, vertex = "varying vec3 vP; void main() { vec4 w = modelMatrix * vec4(position, 1.); vP = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }";
const end = `gl_FragColor = vec4(shadeGrade(c), 1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>`;
const shader = (body: string, more = {}) => new ShaderMaterial({ uniforms: look as never, vertexShader: vertex, fragmentShader: `#define SHADE_FRAGMENT
    ${SHADE}
    varying vec3 vP; float rnd(float n) { return fract(sin(n * 127.1) * 43758.5453); }
    vec3 lamp(float r) { return r < .34 ? vec3(1.7, 1.15, .45) : r < .62 ? vec3(.45, 1.35, 1.5) : r < .82 ? vec3(1.6, 1.5, 1.5) : vec3(1.7, .35, .75); }
    void main() { ${body} }`, ...more });
function stage(): Mesh[] {
  const dome = new Mesh(new SphereGeometry(120, 32, 20), shader(`vec3 d = normalize(vP - cameraPosition); vec2 q = vec2(atan(d.x, -d.z), d.y); vec3 c = mix(vec3(.10, .055, .22), vec3(.012, .016, .075), smoothstep(.0, .36, q.y));
    vec2 sp = q * 95., si = floor(sp); float sr = rnd(si.x + si.y * 71.); c += step(.93, sr) * smoothstep(.16, .0, length(fract(sp) - .5)) * (.5 + .5 * sin(uTime * 2. + sr * 90.)) * vec3(.8, .85, 1.2);
    // Rows of branches, the upper ones over the lower ones. Pink needles, snow on the back, and light chains.
    for (int k = 0; k < 8; k++) { float l = float(k), base = -.045 + l * .058, wide = .50 - l * .062, much = .105 + .035 * rnd(l * 3.), x = (q.x + .02) / much + l * .5 + .22 * sin(q.x * 11. + l * 4.) + rnd(l), id = floor(x), u = fract(x) - .5, r = rnd(id + l * 13.);
      float rim = base - .030 - .022 * r, low_ = rim + (.030 + .022 * r) * pow(abs(u + .16 * (r - .5)) * 2., 1.35) + .008 * abs(fract(q.x * 75. + l * .37) - .5), top = base + .10, side = smoothstep(wide + .004, wide - .004, abs(q.x + .02) + .75 * (q.y - base) + .012 * abs(fract(q.y * 70.) - .5));
      if (q.y > low_ && q.y < top && side > 0.) { float h = clamp((q.y - low_) / (top - low_), 0., 1.), needle = texture2D(uNoise, vec2(q.x * 9. - u * h * 1.6, q.y * 2.6 + l * .3)).a, soft = texture2D(uNoise, q * 3. + l * .17).r; vec3 p = mix(vec3(.66, .13, .34), vec3(.10, .014, .10), smoothstep(.0, .75, h)); p *= .30 + 1.15 * needle + .30 * soft; p *= 1.15 - .6 * smoothstep(.12, .5, abs(u)); p *= .75 + .5 * r;
        float lie = (q.y - low_) / .020, snow = smoothstep(.52, .70, soft * .7 + needle * .45) * smoothstep(.05, .35, lie) * smoothstep(1.25, .6, lie); p = mix(p, vec3(.46, .42, .78), snow * .75); c = mix(c, p, side);
        // The chain hangs in bows.
        for (int j = -1; j < 2; j++) { float n = q.x * 46. + l * 3.7, ln = floor(n) + float(j), lr = rnd(ln + l * 37.), lx = (ln + .5) / 46. - l * 3.7 / 46., cy = base + .020 + .010 * sin(lx * 24. + l * 2.) + .005 * lr; float g = length(q - vec2(lx, cy)), on = .6 + .4 * sin(uTime * (1. + lr) + lr * 40.); c += lamp(rnd(ln * 3. + l)) * side * on * (smoothstep(.0044, .0022, g) * 1.4 + .20 * exp(-g * g * 7000.) + .05 * exp(-g * g * 1100.)); } }
      if (r > .55 && abs(q.x + .02) < wide - .06) { float R = .011 + .008 * rnd(id * 7. + l); vec2 b = vec2(u * much, q.y - rim + R * .7) / R; float w = dot(b, b); if (w < 1.) { vec3 nn = vec3(b, sqrt(1. - w)), t = lamp(rnd(id * 5. + l * 3.)); float li = max(dot(nn, vec3(-.45, .62, .64)), 0.); c = t * (.05 + .42 * li) + pow(li, 30.) * 1.5 + vec3(.45, .10, .28) * pow(1. - nn.z, 2.); } } } ${end}`, { side: BackSide, depthWrite: false }));
  const floor = new Mesh(new PlaneGeometry(400, 400, 1, 1).rotateX(-Math.PI / 2), shader(`vec2 p = vP.xz; float far = clamp(length(p - vec2(0., 12.)) / 90., 0., 1.), n = shFbm(vec3(p * vec2(.16, .30), 2.)), m = shFbm(vec3(p * 1.4, 5.)); vec3 c = mix(vec3(.045, .055, .19), vec3(.17, .19, .44), smoothstep(.25, .75, n)) * (.86 + .20 * m); c += vec3(.36, .05, .20) * smoothstep(0., -30., p.y) * .4; c *= 1. + .5 * exp(-dot(p - vec2(0., -5.), p - vec2(0., -5.)) * .006);
    // The lights of the tree lie on the snow as soft pools.
    vec2 g = p * vec2(.16, .24), id = floor(g); for (int i = 0; i < 2; i++) { vec2 o = id + vec2(float(i), 0.); float r = rnd(o.x + o.y * 57.); vec2 f = g - o - vec2(.2 + .6 * r, .5); c += lamp(rnd(r * 91.)) * .10 * exp(-dot(f, f) * 9.) * (.7 + .3 * sin(uTime * (1. + r) + r * 30.)); }
    vec2 s = p * 6., t = floor(s); float gl = rnd(t.x + t.y * 131.); c += step(.985, gl) * smoothstep(.3, .0, length(fract(s) - .5)) * (.4 + .6 * sin(uTime * 3. + gl * 700.)) * .7; c = mix(c, vec3(.20, .07, .24), smoothstep(.30, 1., far) * .8); ${end}`)); floor.position.y = FOOT;
  dome.renderOrder = -8; for (const m of [dome, floor]) { m.name = "tree stage"; m.frustumCulled = false; } return [dome, floor];
}
const turn = (stage: number, sign: number): Beat[] => [{ act: "sign", len: 1.5 - 0.1 * stage, stage, v: { sign } }, { act: "hit", len: 1.6, stage, v: { sign } }, { act: "open", len: 2.6, stage }, { act: "hurt", len: 2.2, stage: stage + 1 }];
const both = (a: number, b: number, real: number): Beat[] => [{ act: "signs", len: 2.8, stage: 2, v: { a, b, real } }, { act: "hit", len: 1.6, stage: 2, v: { sign: real ? b : a } }, { act: "open", len: 3, stage: 2 }];
const aim = { x: 0 };
await bossViewer({
  id: "b11", load: loadGlove, create: createGlove, uniforms: gloveLook, stand: [0, FOOT, -7], middle: [0, 4.8, 0], magic: "glove effects", fields: { sign: 1, a: 1, b: 2, real: 0, ax: 0, react: 0, wrong: 0 }, mood: PARTY, env: ["#c86aa0", "#5a62c8"], stage,
  len: { hurt: 2.2, angry: 2.2, friend: 9, out: 9, intro: 4.4, idle: 3, sign: 1.5, signs: 2.8, hit: 1.6, open: 3, five: 9 }, before: { hit: "sign", open: "hit", hurt: "open", friend: "out" },
  rules(s, rocket) { const most = MARK[(s.v.sign || 1) as 1 | 2 | 3].most || 9; if (s.act !== "hit" && !(s.act === "out" && s.t > 0)) aim.x = Math.max(-most, Math.min(most, rocket[0] - s.pos[0])); s.v.ax = aim.x; },
  play: [{ act: "intro", len: 4.4, stage: 0 }, { act: "idle", len: 9, stage: 0 }, ...[1, 2, 3, 4, 5, 6].map((react): Beat => ({ act: "idle", len: 2.4, stage: 0, v: { react } })), ...turn(0, 1), ...turn(0, 2), ...turn(0, 3), { act: "idle", len: 3, stage: 1 }, ...turn(1, 3), { act: "angry", len: 2.2, stage: 1 }, ...turn(1, 1), ...both(1, 2, 1), { act: "idle", len: 3, stage: 2 }, ...both(3, 1, 0), ...both(2, 3, 1), { act: "out", len: 9, stage: 3 }, { act: "friend", len: 9, stage: 3 }],
});
