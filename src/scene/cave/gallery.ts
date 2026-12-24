/**
 * The last fire of the autumn planet: the round wooden gallery high on the windmill, under the open evening sky. It is no cave. The wood lies far below in the mist.
 * The fire burns on the cap in the middle (`state.mill.face`), and four sails turn before it (`state.mill.turn`). The axle is so low that the sails dip through a round slot in the floor: there one looks down along the tower.
 * The shadow of the sails runs over the floor, so the gap can be seen there too. At the end the sails run free, and a great gust of golden leaves lifts the rocket.
 */
import { CircleGeometry, Color, ConeGeometry, CylinderGeometry, Group, Matrix4, Mesh, MeshLambertMaterial, PlaneGeometry, Quaternion, RingGeometry, ShaderMaterial, SphereGeometry, TorusGeometry, Vector3, Vector4, type InstancedMesh, type WebGLRenderer } from "three";
import type { LevelState, PlaceDef, Tier } from "../../contract.ts";
import { CAVE_FLOOR, caveZ } from "../../sim/cave.ts";
import { FALL } from "../globe/autumn-air.ts";
import { createDrift, createMistSea, createOpenFall } from "../globe/autumn-open.ts";
import { randomFrom } from "../globe/layout.ts";
import { box, pole, put, round, sewBits, type Bit, type SeaPiece } from "../globe/sea-props.ts";
import { seaSet } from "../globe/sea-real.ts";
import { seaHero } from "../hero-hole.ts";
import { has, many, thing } from "../kit.ts";
import { finish, look, SHADE } from "../shade.ts";
import type { Cave } from "./index.ts";
import type { Lamp } from "./plants.ts";

/** x and z the side of the sun, w its height in radians. The same side as `sunFrom` of the mood `inside`. */
export const GALLERY_SUN = new Vector4(-0.5, 0, -0.7, 0.20);
/** The cap is drawn so large that its axle reaches `mill.front`. The slot for the sails, the rail, and the mist below. Metres from the middle. */
const CAP_SIZE = 1.6, SLOT = [2.05, 4.0] as const, MIST = CAVE_FLOOR - 10, BEAM = "#5a3b28", GOLD = "#e8b040", LIT = "#ffc46a", FLAGS = ["#c8452c", "#e8b040", "#2f8a86", "#efe0bd"];

/** Boards from the slot to the rail in four rings, with a beam between two rings. Worn, with leaves in the corners. Also the shadows of the sails and of the rocket. */
function floorOf(edge: number, hub: Vector3, long: number, front: number, u: { uFace: { value: Vector3 }; uTurn: { value: number } }): Mesh {
  const wide = (edge - SLOT[1]) / 4, m = finish(new MeshLambertMaterial({ color: "#ffffff" }), { extra: { name: "gallery floor", change(s) {
    Object.assign(s.uniforms, u, { uHub: { value: hub }, uSeaHero: seaHero });
    s.fragmentShader = s.fragmentShader.replace("void main() {", `uniform vec3 uHub, uFace; uniform float uTurn; uniform vec4 uSeaHero; float boardGap = 0.;
      const float SAILS = ${front.toFixed(2)};
      float sailShade(vec3 p) { vec3 hub = uHub + uFace * SAILS; float up = dot(uSun, uFace), k = dot(hub - p, uFace) / (abs(up) < .05 ? .05 * sign(up + 1e-5) : up); if (k < 0.) return 0.; vec3 q = p + uSun * k - hub; vec2 l = vec2(dot(q, cross(vec3(0., 1., 0.), uFace)), q.y); float c = cos(uTurn), s = sin(uTurn), dark = 0.; l = vec2(l.x * c + l.y * s, -l.x * s + l.y * c);
        for (int i = 0; i < 4; i++) { dark = max(dark, smoothstep(-.12, .10, l.x) * smoothstep(1.40, 1.18, l.x) * smoothstep(.55, .85, l.y) * smoothstep(${(long + 0.12).toFixed(2)}, ${(long - 0.12).toFixed(2)}, l.y)); l = vec2(l.y, -l.x); } return dark; }
      void main() {`).replace("#include <color_fragment>", `{
        vec2 p = vW.xz - uHub.xz; float r = length(p), a = atan(p.x, p.y) / 6.28319 + .5, k = (r - ${SLOT[1].toFixed(1)}) / ${wide.toFixed(4)}, ring = clamp(floor(k), 0., 3.), in1 = k - ring, many = 46. + 25. * ring, b = a * many, id = floor(b), x = (fract(b) - .5) * 6.28319 * r / many, half1 = 3.14159 * r / many;
        float tone = shHash(vec3(id, ring, 4.)), pixel = fwidth(r) + .004; vec4 grain = texture2D(uNoise, vec2(x * .55 + id * .37, r * .055 + tone)), wear = texture2D(uNoise, p * .045);
        vec3 wood = mix(vec3(.235, .120, .058), vec3(.400, .225, .110), tone * .7 + grain.g * .45 - .1); wood *= .80 + .42 * smoothstep(.30, .62, grain.r); wood = mix(wood, vec3(.31, .24, .17), smoothstep(.50, .85, wear.r) * .5);
        float gap = smoothstep(pixel * 1.4 + .012, .010, half1 - abs(x)), over = smoothstep(.095, .080, abs(in1 - .5) < .5 ? min(in1, 1. - in1) * ${wide.toFixed(3)} : 0.); boardGap = gap * (1. - over);
        vec3 beam = vec3(.150, .072, .036) * (.75 + .6 * texture2D(uNoise, vec2(a * 30., r * 1.1)).g); wood = mix(wood * (1. - .82 * gap), beam, over); float nail = smoothstep(.040, .024, length(vec2(abs(x) - half1 * .55, (min(in1, 1. - in1) * ${wide.toFixed(3)} - .16)))); wood = mix(wood, vec3(.05, .045, .045), nail * .8);
        // Leaves that the wind has left: many at the rail, few in the middle.
        { vec2 g = p * 2.1 + 40., i = floor(g), f = fract(g) - .5; float pick = shHash(vec3(i, 2.)), turn = pick * 40., size = .30 + .12 * shHash(vec3(i, 7.)); f -= (vec2(shHash(vec3(i, 3.)), shHash(vec3(i, 5.))) - .5) * .35; f = mat2(cos(turn), -sin(turn), sin(turn), cos(turn)) * f; float leaf1 = smoothstep(size, size * .82, length(f * vec2(1.9 + .6 * f.y, 1.))) * step(mix(.93, .42, smoothstep(9.2, 13., r + 1.6 * (wear.g - .5))), shHash(vec3(i, 9.))); wood = mix(wood, (pick < .4 ? vec3(.60, .32, .055) : pick < .75 ? vec3(.46, .15, .035) : vec3(.30, .075, .035)) * (.8 + .5 * smoothstep(.0, .06, abs(f.x))), leaf1); }
        diffuseColor.rgb = wood;
      }`).replace("reflectedLight.directDiffuse += glow * material.diffuseColor;", "{ float dark = sailShade(vW) * .72; vec3 h = uSeaHero.xyz - vW; vec2 o = h.xz - uSun.xz / max(uSun.y, .2) * h.y * .35; dark = max(dark, .62 * smoothstep(1.5, .3, length(o))); reflectedLight.directDiffuse *= 1. - dark; }\n reflectedLight.directDiffuse += glow * material.diffuseColor;");
  } } });
  return new Mesh(new RingGeometry(SLOT[1], edge, 72, 3).rotateX(-Math.PI / 2).translate(hub.x, CAVE_FLOOR, hub.z), m);
}

/** Stand-in for the model `gallery`: what is built of wood and stone and never moves. Origin in the middle on the floor. */
function works(edge: number, low: boolean): Bit[] {
  const out: Bit[] = [], n = 28, rail = edge - 0.22, foot = LANDING, t = new Matrix4();
  // The tower: it goes down through the slot into the mist, and carries the cap.
  out.push({ shape: round([[3.2, -13], [2.6, -6], [2.05, -1.0], [1.86, 0], [1.80, foot - 0.12]], 36), color: "#e8d6b0" }, { shape: round([[1.80, foot - 0.22], [2.02, foot - 0.18], [2.06, foot - 0.04], [1.9, foot]], 36), color: BEAM }, { shape: put(new TorusGeometry(1.90, 0.10, 6, 36), 0, 0.02, 0, Math.PI / 2), color: BEAM });
  for (let i = 0; i < 8; i++) { const a = i * 0.7854 + 0.39; out.push({ shape: put(new CylinderGeometry(0.10, 0.10, 1.05, 6), Math.sin(a) * 1.90, foot * 0.5 - 0.05, Math.cos(a) * 1.90), color: BEAM }); }
  for (let i = 0; i < 4; i++) { const a = i * 1.5708 + 0.785; out.push({ shape: put(new SphereGeometry(0.30, 14, 10), Math.sin(a) * 1.80, 0.48, Math.cos(a) * 1.80, 0, a, 0, 1, 1, 0.3), color: LIT, glow: 1.5 }, { shape: put(new TorusGeometry(0.32, 0.06, 6, 18), Math.sin(a) * 1.84, 0.48, Math.cos(a) * 1.84, 0, a, 0), color: BEAM }); }
  for (const [y, a] of [[-2.6, 0.4], [-3.4, 2.4], [-4.0, 4.2]]) out.push({ shape: put(new SphereGeometry(0.34, 12, 8), Math.sin(a) * 2.18, y, Math.cos(a) * 2.18, 0, a, 0, 1, 1.2, 0.3), color: LIT, glow: 1.6 });
  // Struts from the tower to the floor, seen through the slot, and a kerb around it so that nobody walks in.
  for (let i = 0; i < 12; i++) { const a = i * 0.5236 + 0.26; out.push({ shape: put(new CylinderGeometry(0.11, 0.11, 3.4, 6), 0, -1.45, 3.35, 0.85).applyMatrix4(t.makeRotationY(a)), color: "#4a3024" }); }
  out.push({ shape: round([[SLOT[1] - 0.02, -0.34], [SLOT[1] - 0.10, 0.06], [SLOT[1] - 0.02, 0.17], [SLOT[1] + 0.14, 0.17], [SLOT[1] + 0.18, 0.0]], 48), color: "#8a5a36" }); for (let i = 0; i < 24; i++) { const a = (i / 24) * 6.2832; out.push({ shape: box(0.10, 0.20, 0.30, 0, 0.08, SLOT[1] + 0.05).applyMatrix4(t.makeRotationY(a)), color: i % 2 ? GOLD : "#c8452c" }); }
  // The rail: posts, two bars, thin crosses, and the edge of the floor.
  out.push({ shape: round([[edge - 0.10, 0.02], [edge + 0.10, 0.05], [edge + 0.10, -0.42], [edge - 0.5, -0.42]], 60), color: BEAM });
  for (let i = 0; i < n; i++) { const a = (i / n) * 6.2832, x = Math.sin(a) * rail, z = Math.cos(a) * rail; out.push({ shape: put(new CylinderGeometry(0.075, 0.095, 1.15, 7), x, 0.57, z), color: "#7a5236" }, { shape: put(new SphereGeometry(0.12, 8, 6), x, 1.2, z), color: GOLD }); }
  for (const [y, r] of [[1.02, 0.065], [0.50, 0.05]]) out.push({ shape: put(new TorusGeometry(rail, r, 5, 56), 0, y, 0, Math.PI / 2), color: "#8a5a36" });
  const step = 6.2832 / n; for (let i = 0; i < n; i++) for (const s of low ? [1] : [-1, 1]) out.push({ shape: box(0.045, 0.045, Math.hypot(step * rail, 0.46)).applyMatrix4(t.makeRotationX(s * Math.atan(0.46 / (step * rail)))).applyMatrix4(t.makeRotationY(Math.PI / 2)).applyMatrix4(t.makeTranslation(0, 0.76, rail * Math.cos(step / 2))).applyMatrix4(t.makeRotationY((i + 0.5) * step)), color: "#6a4630" });
  // Small flags from lantern to lantern, over the rail.
  const flags = 7; for (let i = 0; i < flags; i++) { const a0 = (i / flags) * 6.2832, a1 = ((i + 1) / flags) * 6.2832; for (const a of [a0]) out.push({ shape: put(new CylinderGeometry(0.06, 0.08, 2.7, 7), Math.sin(a) * rail, 1.35, Math.cos(a) * rail), color: BEAM });
    const at = (k: number) => { const a = a0 + (a1 - a0) * k; return new Vector3(Math.sin(a) * rail, 2.6 - 2.6 * k * (1 - k), Math.cos(a) * rail); }, parts = 12; for (let k = 0; k < parts; k++) { const p = at(k / parts), q = at((k + 1) / parts), d = q.clone().sub(p), l = d.length(), mid = p.clone().add(q).multiplyScalar(0.5), turn = new Quaternion().setFromUnitVectors(new Vector3(0, 0, 1), d.normalize()), m = new Matrix4().compose(mid, turn, new Vector3(1, 1, 1)); out.push({ shape: box(0.025, 0.025, l).applyMatrix4(m), color: "#e8dcc0" }); if (k % 2) out.push({ shape: put(new ConeGeometry(0.21, 0.42, 4), 0, -0.22, 0, Math.PI, 0, 0, 1, 1, 0.08).applyMatrix4(new Matrix4().makeRotationY(a0 + (a1 - a0) * ((k + 0.5) / parts)).setPosition(mid)), color: FLAGS[(k + i) % 4], glow: 0.06 }); } }
  return out;
}
/** Height of the cap over the floor: its axle is `mill.hub` high. */
const LANDING = 2.2 - 0.72 * CAP_SIZE;
/** The rain barrel, 1 is its radius. The water is a mesh of its own. */
const barrel = (): Bit[] => [{ shape: round([[0.84, 0], [0.98, 0.35], [1.02, 0.62], [0.98, 0.90], [0.88, 1.22], [0.78, 1.22], [0.80, 1.0]], 28), color: "#9a6238" }, ...[0.22, 0.62, 1.04].map((y, i) => ({ shape: put(new TorusGeometry([0.95, 1.03, 0.95][i], 0.045, 5, 30), 0, y, 0, Math.PI / 2), color: "#4a4e52" }))];
const sack = (): Bit[] => [{ shape: round([[0, 0], [0.36, 0.02], [0.44, 0.22], [0.40, 0.48], [0.22, 0.66], [0.10, 0.70], [0.17, 0.82], [0, 0.80]], 14), color: "#dcc496" }, { shape: put(new TorusGeometry(0.12, 0.03, 5, 12), 0, 0.69, 0, Math.PI / 2), color: "#a8402c" }];
const crate = (): Bit[] => [{ shape: box(0.78, 0.62, 0.78, 0, 0.31, 0), color: "#a87a4c" }, ...[0.08, 0.54].map((y) => ({ shape: box(0.84, 0.10, 0.84, 0, y, 0), color: "#7a5236" }))];

export async function createGallery(_renderer: WebGLRenderer, place: PlaceDef, tier: Tier, pause: () => Promise<void>): Promise<Cave> {
  const group = new Group(), low = tier === "low", def = place.inside.mill ?? { hub: 2.2, front: 2.6, long: 3.4 }, Z = caveZ(place), R = place.inside.caveR + 0.4, rnd = randomFrom(61), base = new Matrix4().setPosition(0, CAVE_FLOOR, Z), Y = new Vector3(0, 1, 0); group.name = "gallery";
  const air = createOpenFall(GALLERY_SUN, 0.05, low), mist = createMistSea(MIST, Z, GALLERY_SUN); group.add(air, mist); await pause();
  const turnU = { uFace: { value: new Vector3(0, 0, 1) }, uTurn: { value: 0 } }, floor = floorOf(R, new Vector3(0, CAVE_FLOOR + def.hub, Z), def.long, def.front + 0.15, turnU); floor.frustumCulled = false; group.add(floor);
  // Barrel, sacks and crates.
  const real = has("gallery"), loose: { bits: Bit[]; at: Matrix4 }[] = real ? [] : [{ bits: works(R, low), at: base }], pieces: SeaPiece[] = real ? [{ name: "gallery", at: base }] : [], pools = place.inside.pools, at = (r: number, a: number, s = 1, turn = a, y = 0) => new Matrix4().compose(new Vector3(Math.sin(a) * r, CAVE_FLOOR + y, Z + Math.cos(a) * r), new Quaternion().setFromAxisAngle(Y, turn), new Vector3(s, s, s));
  for (const p of pools) { const m = new Matrix4().makeScale(1.35, 1.35, 1.35).setPosition(p[0], CAVE_FLOOR, p[2]); if (has("barrel")) pieces.push({ name: "barrel", at: m }); else loose.push({ bits: barrel(), at: m }); loose.push({ bits: [{ shape: put(new CylinderGeometry(0.21, 0.16, 0.36, 12), 0, 0.18, 0), color: "#5a7a86" }], at: new Matrix4().setPosition(p[0] + 1.7, CAVE_FLOOR, p[2] + 0.9) }); }
  for (const [r, a, s] of [[12.0, 1.0, 1], [12.2, 1.09, 1.1], [11.3, 1.06, 0.95], [12.1, 3.95, 1.1], [11.7, 4.04, 0.9], [12.1, 5.55, 1]]) loose.push({ bits: sack(), at: at(r, a, s * 1.2, rnd() * 6) });
  for (const [r, a, s] of [[12.0, 1.2, 1.1], [12.1, 2.5, 1.2], [11.9, 5.42, 1.15], [12.0, 3.80, 1]]) loose.push({ bits: crate(), at: at(r, a, s) }); loose.push({ bits: crate(), at: at(12.05, 2.5, 0.8, 0.4, 0.74) });
  const plain = sewBits(loose); plain.frustumCulled = false; group.add(plain); await pause();
  // Seven lanterns on the tall posts, and two rakes.
  const lampAt = Array.from({ length: 7 }, (_, i) => { const a = (i / 7) * 6.2832; return new Vector3(Math.sin(a) * (R - 0.22), CAVE_FLOOR + 2.35, Z + Math.cos(a) * (R - 0.22)); }); if (has("lantern")) lampAt.forEach((_, i) => { const a = (i / 7) * 6.2832; pieces.push({ name: "lantern", at: at(R - 0.75, a, 1.5, a + Math.PI / 2) }); });
  const bulbs = has("lantern") ? null : sewBits(lampAt.map((p) => ({ bits: [{ shape: put(new SphereGeometry(0.26, 14, 10), 0, 0.42, 0, 0, 0, 0, 1, 1.2, 1), color: LIT, glow: 1.7 }, { shape: put(new ConeGeometry(0.30, 0.18, 10), 0, 0.80, 0), color: BEAM }, { shape: pole(0.18, 0.20, 0.08, 0, 0.08, 0, 10), color: BEAM }], at: new Matrix4().setPosition(p) }))); if (bulbs) { bulbs.frustumCulled = false; group.add(bulbs); }
  pieces.push({ name: "rake", at: at(11.9, 1.45, 1.5, 4.4) }, { name: "rake", at: at(11.9, 3.55, 1.5, 0.3) }); const things = seaSet(pieces, "gallery things"); group.add(things.group); await pause();

  // The crowns of the wood look out of the mist.
  const kinds = ["tall0", "tall1", "tall2"], crowns: InstancedMesh[] = [], count = low ? 42 : 84, spots = Array.from({ length: count }, (_, i) => { const a = i * 2.39996 + rnd() * 0.3, r = 17 + 40 * ((i + 0.5) / count) ** 0.75 * (0.85 + 0.3 * rnd()), s = 2.1 + rnd() * 0.8; return { kind: i % 3, far: r > (low ? 0 : 34), at: new Matrix4().compose(new Vector3(Math.sin(a) * r, MIST - 5.0 * s + 3.2 + 3.4 * rnd(), Z + Math.cos(a) * r), new Quaternion().setFromAxisAngle(Y, rnd() * 6), new Vector3(s * 1.15, s, s * 1.15)) }; });
  for (const far of [false, true]) kinds.forEach((kind, k) => {
    const list = spots.filter((s) => s.kind === k && s.far === far); if (!list.length) return; const name = far && (has(`${kind}far`) || !has(kind)) ? `${kind}far` : kind;
    for (const p of many(name, list.length)) { list.forEach((s, i) => p.setMatrixAt(i, s.at)); p.frustumCulled = false; p.name = "crowns"; group.add(p); crowns.push(p); }
  }); await pause();

  // The cap and its sails.
  const holder = new Group(), cap = thing("mill-cap"); cap.scale.setScalar(CAP_SIZE); cap.position.y = LANDING; cap.traverse((o) => { o.frustumCulled = false; }); holder.position.set(0, CAVE_FLOOR, Z); holder.add(cap); group.add(holder);
  const sails = new Group(), quarter = (i: number) => new Matrix4().makeRotationZ((i * Math.PI) / 2).scale(new Vector3(def.long / 3.4, def.long / 3.4, 1)); sails.position.set(0, def.hub, def.front + 0.15); holder.add(sails);
  for (const m of many("mill-sail", 4)) { for (let i = 0; i < 4; i++) m.setMatrixAt(i, quarter(i)); m.frustumCulled = false; sails.add(m); crowns.push(m); }

  // Rain water in the barrel: bright, with the sky in it.
  const disc = new CircleGeometry(1.08, 28).rotateX(-Math.PI / 2), water = new ShaderMaterial({
    uniforms: { ...look, uSunAt: { value: GALLERY_SUN } }, dithering: true, vertexShader: "varying vec3 vW; varying vec2 vQ; void main() { vQ = position.xz / 1.08; vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }",
    fragmentShader: `#define SHADE_FRAGMENT
      #include <common>
      #include <dithering_pars_fragment>
      ${SHADE} ${FALL} varying vec3 vW; varying vec2 vQ; uniform vec4 uSunAt;
      void main() { vec3 up = vec3(0., 1., 0.), v = normalize(cameraPosition - vW); float r = length(vQ); vec4 a = texture2D(uNoise, vW.xz * .30 + uTime * vec2(.02, .013)), b = texture2D(uNoise, vW.zx * .55 - uTime * .024); vec3 n = normalize(vec3(a.r + b.g - 1. + .10 * sin(r * 22. - uTime * 3.), 5., a.g + b.r - 1.)), q = reflect(-v, n); q.y = abs(q.y);
        vec3 way = normalize(vec3(uSunAt.x, 0., uSunAt.z)), c = mix(vec3(.030, .24, .36), vec3(.10, .52, .66), smoothstep(.35, .7, a.g * .6 + b.r * .5)) * 1.15; c = mix(c, fallSky(q, up, way, asin(min(q.y, 1.)) * .6, 0.) * 1.3 + .12, .12 + .6 * pow(1. - max(dot(n, v), 0.), 3.)); c += spotLight(vW, n) * vec3(.14, .13, .10) + vec3(1.5, 1.7, 1.7) * smoothstep(.70, .80, a.g * .5 + b.g * .5) * .8 + vec3(.5, .7, .75) * smoothstep(.86, .97, r) * .6;
        gl_FragColor = vec4(shadeFinish(c, vW), 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <dithering_fragment>
      }` }); for (const p of pools) { const m = new Mesh(disc, water); m.position.set(p[0], CAVE_FLOOR + 1.45, p[2]); group.add(m); }

  const drift = createDrift(tier, new Vector3(0, CAVE_FLOOR + 5.5, Z), new Vector3(46, 17, 46), new Vector3(2.7, -0.10, 0.9)), middle = new Vector3(0, CAVE_FLOOR, Z); group.add(drift.mesh);
  const gold = new Color("#ffb45a"), lamps: Lamp[] = lampAt.map((p) => ({ at: p.clone().add(new Vector3(0, 0.4, 0)), color: gold, power: 1.7 })), v = new Vector3(), sorted = [...lamps], score = new Map<Lamp, number>(), fog = look.uMist.value, was = [look.uMistColor.value.clone(), look.uMistMoon.value.clone()], cool = new Color(0.120, 0.240, 0.245), warm = new Color(0.66, 0.36, 0.17); let last = look.uTime.value;
  return {
    group,
    lamps(eye, ahead) { for (const l of lamps) { const d = v.copy(l.at).sub(eye).length(); score.set(l, (1 - Math.min(1, d / 30)) * (0.45 + 0.55 * Math.max(-0.4, v.dot(ahead) / d))); } return sorted.sort((a, b) => score.get(b)! - score.get(a)!); },
    update(state: LevelState) {
      const now = look.uTime.value, dt = Math.min(0.1, Math.max(0, now - last)), m = state.mill, r = state.rocket.pos, f = state.fires[0]; last = now;
      const face = m?.face ?? 0, turn = m?.turn ?? now * 0.6, free = m?.free ?? 0; holder.rotation.y = face; cap.rotation.z = free * 0.03 * Math.sin(now * 43); sails.rotation.z = turn; turnU.uFace.value.set(Math.sin(face), 0, Math.cos(face)); turnU.uTurn.value = turn;
      look.uMistColor.value.copy(cool); look.uMistMoon.value.copy(warm); fog.set(0.060, 1.5, MIST - 0.4, 1); seaHero.value.set(r[0], r[1], r[2], state.phase === "exit" ? 0 : 1);
      // The great wind: first the leaves rush, then they turn around the mill and rise.
      const gust = state.phase === "exit" ? free : 0; drift.step(dt, 1 + 0.7 * (m?.speed ?? 0) + 4 * gust); drift.swirl(middle, gust, dt); if (f && f.size > 0.05) drift.clear[0].set(f.pos[0], f.pos[1] + 0.4 * f.size, f.pos[2], 0.5 + 0.42 * f.size); else drift.clear[0].w = 0;
    },
    dispose() {
      fog.w = 0; seaHero.value.w = 0; look.uMistColor.value.copy(was[0]); look.uMistMoon.value.copy(was[1]); drift.dispose(); things.dispose(); disc.dispose(); water.dispose();
      for (const x of [air, mist, floor]) { x.geometry.dispose(); (x.material as ShaderMaterial).dispose(); } for (const x of [plain, bulbs]) x?.geometry.dispose(); for (const c of crowns) c.dispose();
    },
  };
}
