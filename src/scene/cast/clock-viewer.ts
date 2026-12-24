/** The viewer behind clock.html: the alarm clock with a scripted fight, in a workshop version of the honey light. See boss-viewer.ts. Only for development. */
import { BackSide, BufferAttribute, Mesh, MeshStandardMaterial, PlaneGeometry, ShaderMaterial, SphereGeometry } from "three";
import { MOODS, type Mood } from "../moods.ts";
import { finish, look, SHADE } from "../shade.ts";
import { bossViewer } from "./boss-viewer.ts";
import { clockLook } from "./clock-bits.ts";
import { createClock, loadClock, STAND } from "./clock.ts";

/** Late golden sun through amber: it comes from the left, and the shade stays brown and warm. */
const HONEY: Mood = {
  ...MOODS.boss, sun: "#ffc66a", sunPower: 4.6, sunFrom: [-0.74, 0.50, 0.30], sky: "#e0a860", skyPower: 0.72, bounce: "#c8641c", bouncePower: 0.6, rim: "#ffd27a", rimPower: 2.2, haze: "#8a4208", hazePower: 0.55, hazeSun: "#ffb040", hazeSunPower: 0.8, fog: [0.010, 30, 0.6],
  shade: "#ffe8d0", light: "#fff4dc", grade: [1.06, 1.1, 0.36, 1.04], nebula: "#ffcc80", nebulaPower: 0.2, dust: 0.6, dustColor: "#ffe0a0", glow: 0.17,
};
const GROUND = 1.1 - STAND, STAGE = "clock stage";
/** Six-sided cells: distance to the wall (0 at the wall) and a number for each cell. */
const CELLS = /* glsl */ `vec3 comb(vec2 p) { const vec2 s = vec2(1., 1.7320508); vec4 c = floor(vec4(p, p - vec2(.5, 1.)) / s.xyxy) + .5; vec4 h = vec4(p - c.xy * s, p - (c.zw + .5) * s); vec4 r = dot(h.xy, h.xy) < dot(h.zw, h.zw) ? vec4(h.xy, c.xy) : vec4(h.zw, c.zw + .5); vec2 q = abs(r.xy); return vec3(.5 - max(q.x, dot(q, s * .5)), fract(sin(dot(r.zw, vec2(12.7, 78.2))) * 4375.5), 0.); }`;

function floor(): Mesh {
  const g = new PlaneGeometry(64, 40, 420, 260).rotateX(-Math.PI / 2), p = g.attributes.position, colors = new Float32Array(p.count * 3), S = 1.7320508;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i) / 2.5, z = p.getZ(i) / 2.5, cell = (ox: number, oz: number): [number, number, number, number] => { const cx = Math.floor(x - ox) + 0.5 + ox, cz = (Math.floor((z - oz) / S) + 0.5) * S + oz; return [x - cx, z - cz, cx, cz]; }, a = cell(0, 0), b = cell(0.5, S / 2), c = a[0] ** 2 + a[1] ** 2 < b[0] ** 2 + b[1] ** 2 ? a : b, wall = 0.5 - Math.max(Math.abs(c[0]), Math.abs(c[0]) * 0.5 + Math.abs(c[1]) * S * 0.5), own = Math.abs(Math.sin(c[2] * 12.7 + c[3] * 78.2) * 43.7) % 1, up = 1 - Math.min(1, wall / 0.14), rim = up * up * (3 - 2 * up);
    p.setY(i, GROUND + rim * 0.20 - 0.16 - 0.02 * Math.hypot(p.getX(i), p.getZ(i) + 4) ** 1.35 * 0.25); const k = 0.55 + 0.45 * own, t = rim * 0.75; colors.set([(0.36 * k) * (1 - t) + 0.62 * t, (0.115 * k) * (1 - t) + 0.30 * t, (0.018 * k) * (1 - t) + 0.07 * t], i * 3);
  }
  g.setAttribute("color", new BufferAttribute(colors, 3)); g.computeVertexNormals(); const m = new Mesh(g, finish(new MeshStandardMaterial({ vertexColors: true, roughness: 0.32 }), { rim: 0.2 })); m.position.z = -4; return m;
}
function dome(): Mesh {
  return new Mesh(new SphereGeometry(90, 40, 24), new ShaderMaterial({ uniforms: look as never, side: BackSide, depthWrite: false, vertexShader: "varying vec3 vP; void main() { vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }", fragmentShader: `#define SHADE_FRAGMENT
    ${SHADE}
    ${CELLS}
    varying vec3 vP; void main() { vec3 d = normalize(vP); vec2 q = vec2(atan(d.x, -d.z), d.y); vec3 h = comb(q * vec2(7., 7.5)); float sun = exp(-dot(q - vec2(-.42, .24), q - vec2(-.42, .24)) * 9.), wide = exp(-dot(q - vec2(-.3, .1), q - vec2(-.3, .1)) * 1.6);
      float wall = smoothstep(.10, .02, h.x), body = .55 + .45 * h.y, thick = shFbm(vec3(q * 3., 1.)); vec3 c = mix(vec3(.050, .014, .006), vec3(.46, .16, .025), wide * .8 + .06) * body * (.7 + .5 * thick); c += vec3(1.1, .56, .15) * sun * (.45 + .5 * h.y); c = mix(c, c * .38 + vec3(.10, .035, .005), wall * .8); c += vec3(1., .6, .2) * smoothstep(.12, .10, h.x) * smoothstep(.07, .10, h.x) * .10 * wide;
      gl_FragColor = vec4(shadeGrade(c), 1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }` }));
}
/** The place of the stomp. A new act of the script clears the numbers. */
const aim = { x: 0 };
const STOMP = 1.1, one = (stage: number) => [{ act: "sign", len: 2.6 - 0.3 * stage, stage }, { act: "stomp", len: STOMP, stage }];
await bossViewer({
  id: "clock", load: loadClock, create: createClock, uniforms: clockLook, stand: [0, 1.1, -7], middle: [0, -1.6, 0], magic: "clock effects", fields: { locked: 0, tx: 0, react: 0, wrong: 0 }, mood: HONEY, env: ["#7a3408", "#ffc46a"], stage: () => { const all = [dome(), floor()]; for (const m of all) m.name = STAGE; all[0].renderOrder = -8; return all; },
  len: { intro: 2.6, idle: 2.4, sign: 2.6, stomp: STOMP, open: 5.5, hurt: 2.4, gurgle: 2.6, angry: 2.4, out: 8, friend: 9, sleep: 6 }, before: { stomp: "sign", open: "stomp", hurt: "open", out: "hurt", friend: "out", sleep: "idle" },
  rules(s, rocket) { const v = s.v; v.locked = s.act === "stomp" || s.act === "open" || (s.act === "sign" && s.len - s.t < 0.7) ? 1 : 0; if (s.act !== "open" && s.act !== "hurt" && !v.locked) aim.x = v.tx = rocket[0] - s.pos[0]; else if (!v.tx) v.tx = aim.x; },
  play: [{ act: "intro", len: 2.6, stage: 0 }, { act: "idle", len: 2.4, stage: 0 }, ...one(0), { act: "open", len: 5.5, stage: 0 }, { act: "idle", len: 2.4, stage: 0 }, ...one(0), { act: "open", len: 4, stage: 0 }, { act: "hurt", len: 2.4, stage: 1 }, { act: "angry", len: 2.4, stage: 1 }, { act: "idle", len: 2.4, stage: 1, v: { react: 1 } }, { act: "gurgle", len: 2.6, stage: 1 }, { act: "idle", len: 2.4, stage: 1, v: { react: 2 } }, { act: "idle", len: 2.4, stage: 1, v: { react: 3 } }, ...one(1), { act: "open", len: 4, stage: 1 }, { act: "hurt", len: 2.4, stage: 2 }, { act: "angry", len: 2.4, stage: 2 }, { act: "idle", len: 2.4, stage: 2, v: { react: 4 } }, { act: "idle", len: 2.4, stage: 2, v: { react: 5 } }, { act: "idle", len: 2.4, stage: 2, v: { react: 6 } }, ...one(2), { act: "open", len: 4, stage: 2 }, { act: "hurt", len: 2.4, stage: 3 }, { act: "out", len: 8, stage: 3 }, { act: "friend", len: 9, stage: 3 }],
});
