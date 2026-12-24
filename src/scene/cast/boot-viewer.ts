/** The viewer behind boot.html: the old boot with a scripted fight, in an autumn wood with a low red sun. See boss-viewer.ts. Only for development. */
import { BackSide, Mesh, PlaneGeometry, ShaderMaterial, SphereGeometry } from "three";
import { MOODS, type Mood } from "../moods.ts";
import { look, SHADE } from "../shade.ts";
import { bossViewer } from "./boss-viewer.ts";
import { bootLook } from "./boot-bits.ts";
import { createBoot, loadBoot } from "./boot.ts";

/** The sun stands low on the left between the trunks. The open sky on the right is cool. */
const AUTUMN: Mood = {
  ...MOODS.boss, sun: "#ff9a4e", sunPower: 4.6, sunFrom: [-0.80, 0.34, 0.30], sky: "#d89a78", skyPower: 0.75, bounce: "#b8501c", bouncePower: 0.55, rim: "#ffb068", rimPower: 2.4, haze: "#a8502a", hazePower: 0.45, hazeSun: "#ff8a3a", hazeSunPower: 0.7, fog: [0.008, 28, 0.4],
  shade: "#ffe8dc", light: "#fff0dc", grade: [1.06, 1.08, 0.36, 1.03], nebula: "#ffb080", nebulaPower: 0.1, dust: 0.5, dustColor: "#ffd8a0", glow: 0.16,
};
const FOOT = -4.9, vertex = "varying vec3 vP; void main() { vec4 w = modelMatrix * vec4(position, 1.); vP = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }";
const end = `gl_FragColor = vec4(shadeGrade(c), 1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>`;
const shader = (body: string, more = {}) => new ShaderMaterial({ uniforms: look as never, vertexShader: vertex, fragmentShader: `#define SHADE_FRAGMENT
    ${SHADE}
    varying vec3 vP; float rnd(float n) { return fract(sin(n * 127.1) * 43758.5453); }
    const vec2 SUN = vec2(-.33, .075);
    vec3 air(vec2 q) { float sun = length((q - SUN) * vec2(1., 1.1)); vec3 c = mix(vec3(.50, .150, .045), vec3(.13, .055, .085), smoothstep(-.02, .30, q.y)); c *= mix(1.15, .55, smoothstep(-.4, .8, q.x)); return c + vec3(1.4, .46, .09) * exp(-sun * sun * 16.) * .75 + vec3(3.2, 1.3, .38) * smoothstep(.042, .034, sun); }
    void main() { ${body} }`, ...more });
function stage(): Mesh[] {
  const dome = new Mesh(new SphereGeometry(120, 32, 20), shader(`vec3 d = normalize(vP - cameraPosition); vec2 q = vec2(atan(d.x, -d.z), d.y); vec3 sky = air(q), c = sky; float near = exp(-length(q - SUN) * 3.);
    for (int k = 0; k < 3; k++) { float l = float(k), many = 30. - l * 10., x = q.x * many + l * 3.7 + .25 * sin(q.y * 7. + l * 2.), id = floor(x), r = rnd(id + l * 31.), at = fract(x) - .5 - (r - .5) * .55, wide = (.045 + .07 * r * r) * (1. + .35 * l) * (1. + .5 * smoothstep(.05, -.02, q.y)), trunk = smoothstep(wide + .012, wide - .012, abs(at)) * step(.30, r);
      vec3 bark = mix(sky, vec3(.045, .016, .022), .45 + .22 * l) + vec3(.8, .28, .06) * smoothstep(-wide * .3, -wide, at) * near * .8; c = mix(c, bark, trunk);
      float big = shFbm(vec3(q * vec2(9., 11.) + l * 9., l)), fine = shFbm(vec3(q * vec2(75., 85.) + l * 5., l + uTime * .04)), top = smoothstep(.0, .05, q.y - .10 - .035 * (2. - l) + (big - .5) * .34 + (fine - .5) * .16); vec3 leaf = mix(vec3(.36, .045, .018), vec3(.70, .19, .025), smoothstep(.35, .65, big + (fine - .5) * .5)) * (.25 + 1.5 * smoothstep(.3, .75, fine)) * (.55 + .75 * near); c = mix(c, mix(leaf, sky, .5 - .2 * l), top); }
    vec2 s = q - SUN; float far = length(s), rays = shFbm(vec3(atan(s.y, s.x) * 4., 1., uTime * .05)); c += vec3(1., .40, .10) * smoothstep(.42, .75, rays) * exp(-far * 3.5) * smoothstep(.05, .22, far) * .5; ${end}`, { side: BackSide, depthWrite: false }));
  const floor = new Mesh(new PlaneGeometry(240, 160, 1, 1).rotateX(-Math.PI / 2), shader(`vec3 way = normalize(vP - cameraPosition); vec2 p = vP.xz; float far = clamp(length(p - vec2(0., 12.)) / 80., 0., 1.); float n = shFbm(vec3(p * .35, 2.)); vec3 c = mix(vec3(.085, .030, .018), vec3(.20, .068, .024), n);
    for (int k = 0; k < 3; k++) { float w = float(k), t = w * 1.1 + .4; vec2 g = mat2(cos(t), -sin(t), sin(t), cos(t)) * p * (1.25 - .22 * w) + w * 7.3, id = floor(g); float r = rnd(id.x + id.y * 57. + w), r2 = rnd(id.x * 3.1 + id.y * 17. + w); vec2 l = fract(g) - .5 - (vec2(r, r2) - .5) * .3; float an = r * 6.28; l = mat2(cos(an), -sin(an), sin(an), cos(an)) * l; float leaf = smoothstep(.34, .29, length(l * vec2(1.9, 1.)) + .15 * abs(l.x)) * step(.35, r2); vec3 tone = r < .33 ? vec3(.62, .12, .025) : r < .66 ? vec3(.72, .30, .04) : vec3(.36, .085, .03); c = mix(c, tone * (.35 + .5 * n) * (1. - .35 * smoothstep(.05, .0, abs(l.x))), leaf * smoothstep(.62, .12, far)); }
    c = mix(c, vec3(.40, .125, .035) * (.4 + .9 * n), smoothstep(.12, .5, far)); float sun = exp(-pow((p.x + 6. + p.y * .25) / 9., 2.)); c *= .75 + .9 * sun * smoothstep(.35, .6, shFbm(vec3(p * vec2(.5, .08), 5.))); c = mix(c, air(vec2(atan(way.x, -way.z), .0)), smoothstep(.30, .85, far)); ${end}`)); floor.position.y = FOOT;
  dome.renderOrder = -8; for (const m of [dome, floor]) { m.name = "autumn stage"; m.frustumCulled = false; } return [dome, floor];
}
/** The place of the sneeze. A new act of the script clears the numbers. */
const aim = { x: 3, y: 3, after: "" }, LEN = { intro: 2.6, idle: 2.4, sniff: 2.4, sneeze: 1.3, plug: 1.5, back: 5, hanky: 3, hurt: 2.4, angry: 2.4, out: 7.5, friend: 7.2 }, turn = (stage: number) => [{ act: "sniff", len: 2.4 - 0.2 * stage, stage }, { act: "sneeze", len: 1.3, stage }];
const catch_ = (stage: number, what: number) => [{ act: "sniff", len: 2.4 - 0.2 * stage, stage }, { act: "plug", len: 1.5, stage, v: { what } }, { act: "back", len: 5, cut: 2.6, stage, v: { what } }];
await bossViewer({
  id: "boot", load: loadBoot, create: createBoot, uniforms: bootLook, stand: [0, FOOT, -12], middle: [0, 4.4, 0], magic: "boot effects", fields: { locked: 0, tx: 0, ty: 0, what: 1, react: 0, wrong: 0 }, mood: AUTUMN, env: ["#4a2012", "#ffa860"], stage, len: LEN, before: { sneeze: "sniff", plug: "sniff", back: "plug", hanky: "idle", hurt: "back", angry: "hurt", out: "hurt", friend: "out" },
  rules(s, rocket) { const v = s.v; v.locked = s.act === "sneeze" || s.act === "plug" || s.act === "back" || s.act === "hurt" || (s.act === "sniff" && s.t > s.len * 0.62) ? 1 : 0; if (!v.locked || (s.act !== aim.after && aim.after !== "sniff" && aim.after !== "plug" && aim.after !== "back")) { aim.x = rocket[0] - s.pos[0]; aim.y = rocket[1] - s.pos[1]; } aim.after = s.act; v.tx = aim.x; v.ty = aim.y; },
  play: [{ act: "intro", len: 2.6, stage: 0 }, { act: "idle", len: 7.2, stage: 0 }, ...turn(0), { act: "idle", len: 1.4, stage: 0 }, ...catch_(0, 1), { act: "hurt", len: 2.4, stage: 1 }, { act: "angry", len: 2.4, stage: 1 }, ...[1, 2, 3].map((react) => ({ act: "idle", len: 2.4, stage: 1, v: { react } })), ...turn(1), ...catch_(1, 2), { act: "hurt", len: 2.4, stage: 2, v: { what: 2 } }, { act: "angry", len: 2.4, stage: 2 }, ...[4, 5, 6].map((react) => ({ act: "idle", len: 2.4, stage: 2, v: { react } })), ...turn(2), ...catch_(2, 1), { act: "hurt", len: 2.4, stage: 3 }, { act: "out", len: 7.5, stage: 3 }, { act: "friend", len: 7.2, stage: 3 }],
});
