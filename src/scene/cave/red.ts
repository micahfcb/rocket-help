/**
 * The belly of the sleeping animal: not a stomach, but the hull of an old ship. Ribs carry a warm skin, and the evening outside
 * shines through it, amber. Here stand the things that it swallowed: a street lamp that still burns, a clock, a race car,
 * glass balls, jars. The whole room swells and sinks with the breath. When the fire is out the light turns teal, and it has the hiccups.
 */
import { CircleGeometry, Color, Euler, Group, Matrix4, Mesh, NoColorSpace, LinearFilter, LinearMipmapLinearFilter, OrthographicCamera, PlaneGeometry, Quaternion, RepeatWrapping, Scene, ShaderMaterial, Vector3, Vector4, WebGLRenderTarget, type Object3D, type Texture, type WebGLRenderer } from "three";
import type { LevelState, PlaceDef, Tier } from "../../contract.ts";
import { CAVE_FLOOR, caveZ, TUNNEL_R, tunnelCentre } from "../../sim/cave.ts";
import { createScenery, type Piece } from "../globe/scenery.ts";
import { has, thing } from "../kit.ts";
import { look, SHADE, SPOTS } from "../shade.ts";
import type { Cave } from "./index.ts";
import type { Lamp } from "./plants.ts";
import { rockShape } from "./rock.ts";

const CELL: Record<Tier, number> = { low: 0.92, mid: 0.8, high: 0.7 };
/** Metres between two ribs. */
const GAP = 3.1;
/** How much larger the room is after a full breath in. */
const SWELL = 0.045;

/** Tiling picture of old soft leather: rg slope, b height, a veins. Painted once. */
function skinPicture(renderer: WebGLRenderer, size: number): WebGLRenderTarget {
  const out = new WebGLRenderTarget(size, size, { colorSpace: NoColorSpace, depthBuffer: false, generateMipmaps: true, minFilter: LinearMipmapLinearFilter, magFilter: LinearFilter, wrapS: RepeatWrapping, wrapT: RepeatWrapping, anisotropy: 4 });
  const m = new ShaderMaterial({
    uniforms: look, depthTest: false, depthWrite: false, toneMapped: false, vertexShader: "varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }",
    fragmentShader: `${SHADE} varying vec2 vUv;
      float vein(vec2 uv, float wide) { float k = abs(texture2D(uNoise, uv).r - .5); return smoothstep(wide, wide * .15, k); }
      float veins(vec2 uv) { vec2 w = uv + (texture2D(uNoise, uv * 2.).gb - .5) * .03; return vein(w, .020) * smoothstep(.40, .62, texture2D(uNoise, uv + .57).g); }
      float height(vec2 uv) {
        // Long folds that hang across the ribs, small creases between them, and the veins stand out.
        vec2 w = uv + (texture2D(uNoise, uv).gb - .5) * .05; float folds = 1. - abs(texture2D(uNoise, w * vec2(2., 1.)).r * 2. - 1.), crease = 1. - abs(texture2D(uNoise, w * vec2(5., 3.) + .4).g * 2. - 1.);
        return folds * .40 + crease * .16 + veins(uv) * .08 + texture2D(uNoise, uv * 8.).g * .10;
      }
      void main() { float e = 1.5 / ${size}., h = height(vUv), x = height(vUv + vec2(e, 0.)) - h, y = height(vUv + vec2(0., e)) - h; gl_FragColor = vec4(clamp(vec2(x, y) * ${(size / 80).toFixed(1)} * .5 + .5, 0., 1.), h, veins(vUv)); }`,
  });
  const s = new Scene(), q = new Mesh(new PlaneGeometry(2, 2), m); q.frustumCulled = false; s.add(q);
  renderer.setRenderTarget(out); renderer.render(s, new OrthographicCamera()); renderer.setRenderTarget(null); m.dispose(); q.geometry.dispose(); return out;
}

/** The room swells around the middle of its floor. Ribs and things at the wall move in the same way. */
const ROOM = /* glsl */ `
uniform vec4 uRoom; // x the breath, y middle z, z radius, w 0 burning to 1 out
vec3 swellRoom(vec3 p) { float hall = smoothstep(${(-26).toFixed(1)}, ${(-36).toFixed(1)}, p.z); return vec3(p.x * (1. + ${SWELL} * uRoom.x), (p.y - ${CAVE_FLOOR.toFixed(1)}) * (1. + ${(SWELL * 1.5).toFixed(4)} * uRoom.x * mix(.6, 1., hall)) + ${CAVE_FLOOR.toFixed(1)}, p.z); }`;

function wallMaterial(picture: Texture, room: { value: Vector4 }, hot: { value: Vector4 }): ShaderMaterial {
  return new ShaderMaterial({
    uniforms: { ...look, uSkin: { value: picture }, uRoom: room, uHot: hot }, dithering: true,
    vertexShader: `${ROOM} attribute float aOpen; varying vec3 vP, vW, vN; varying float vOpen; void main() { vP = position; vec4 w = modelMatrix * vec4(swellRoom(position), 1.); vW = w.xyz; vN = normal; vOpen = aOpen; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `#define SHADE_FRAGMENT
      #include <common>
      #include <dithering_pars_fragment>
      ${SHADE} varying vec3 vP, vW, vN; varying float vOpen; uniform sampler2D uSkin; uniform vec4 uHot, uRoom;
      void main() {
        vec3 n0 = normalize(vN), toEye = cameraPosition - vW; float dist = length(toEye); vec3 view = toEye / dist, a = abs(n0);
        vec3 w = a; float least = min(a.x, min(a.y, a.z)); w = pow(max(w - least, 0.) + 1e-4, vec3(3.)); w /= w.x + w.y + w.z;
        vec4 s = vec4(0.); vec3 bump = vec3(0.);
        if (w.x > .02) { vec4 t = texture2D(uSkin, vP.zy * vec2(.13, .10)); s += t * w.x; bump += vec3(0., t.g - .5, t.r - .5) * w.x; }
        if (w.y > .02) { vec4 t = texture2D(uSkin, vP.zx * vec2(.13, .10)); s += t * w.y; bump += vec3(t.g - .5, 0., t.r - .5) * w.y; }
        if (w.z > .02) { vec4 t = texture2D(uSkin, vP.xy * .12); s += t * w.z; bump += vec3(t.r - .5, t.g - .5, 0.) * w.z; }
        vec3 n = normalize(n0 - bump * 1.5); vec4 wide = texture2D(uNoise, vec2(vP.z * .023 + vP.x * .011, vP.y * .031 + vP.x * .017));
        float floor1 = smoothstep(.55, .9, n0.y), cavity = smoothstep(.22, .74, s.b), hall = smoothstep(-28., -36., vP.z);
        // Boards of the hull: long strips of hide from bow to stern, sewn together. They meet in the bow.
        float strip = atan(vP.y + 1., vP.x) * 3.5014, across = abs(fract(strip + wide.g * .25) - .5) * 2., seam = smoothstep(.86, .97, across) * hall * (1. - floor1), tone = fract(sin(floor(strip + wide.g * .25) * 12.9898) * 437.585);
        // Skin: rose brown leather, darker in the folds, plum veins. Below lies a worn floor.
        vec3 c = mix(vec3(.235, .080, .052), vec3(.56, .27, .150), cavity) * mix(1., .75 + .45 * tone, hall); c = mix(c, vec3(.36, .10, .10), smoothstep(.45, .75, wide.b) * .35); c = mix(c, vec3(.17, .045, .055), s.a * .45); c *= 1. - .62 * seam; c = mix(c, vec3(.215, .100, .062) * (.45 + .9 * cavity), floor1 * .8);
        // The evening outside shines through the thin places between the ribs. Bone, folds and veins keep it back.
        float at = (vP.z - uRoom.y) / ${GAP.toFixed(2)}, rib = abs(fract(at + .5) - .5) * ${GAP.toFixed(2)}, bone = mix(1., smoothstep(.20, 1.05, rib), hall), side = smoothstep(-8., 3., vP.y) * (1. - floor1);
        float thin = bone * (.42 + .58 * smoothstep(.32, .68, wide.r + .10 * hall)) * (.62 + .38 * cavity) * (1. - .55 * s.a) * (1. - .8 * seam) * mix(1., .80 + .3 * tone, hall) * side * mix(.72, 1., hall);
        vec3 day = mix(vec3(1.55, .50, .095), vec3(.10, 1.02, .82), uRoom.w); float core = smoothstep(.55, 1., thin);
        vec3 col = day * thin * thin * mix(1.25, .85, uRoom.w) * (1. + .16 * uRoom.x) + mix(vec3(1.5, .95, .35), vec3(.6, 1.2, .9), uRoom.w) * core * .35;
        vec3 fires = spotLight(vW, n) * mix(.35, 1., vOpen); vec3 ambient = mix(vec3(.52, .205, .085), vec3(.10, .34, .32), uRoom.w) * (.42 + .30 * n.y) * (.25 + .75 * vOpen);
        col += c * (fires * 1.1 + ambient);
        // It is soft and a little moist: broad highlights of every light, more on the floor.
        vec3 r = reflect(-view, n); float fres = .05 + .6 * pow(1. - max(dot(n, view), 0.), 4.);
        for (int i = 0; i < ${SPOTS}; i++) { vec3 l = uSpot[i].xyz - vW; float d2 = dot(l, l), k = max(dot(r, l * inversesqrt(d2)), 0.); col += uSpotColor[i] * uSpot[i].w * (pow(k, 10.) * .10 + pow(k, 48.) * (.18 + .7 * floor1)) * fres * 1.8 / (1. + d2 * .1) * vOpen; }
        float heat = smoothstep(7., 1.5, distance(vW, uHot.xyz)) * uHot.w; col += vec3(2.2, .42, .05) * heat * (1. - cavity) * .55 * (.75 + .25 * sin(uTime * 2.3 + vW.x));
        vec3 ro = cameraPosition, rd = -view, air = vec3(0.);
        for (int i = 0; i < 2; i++) { vec3 o = ro - uSpot[i].xyz; float b = dot(rd, o), t = 1. / sqrt(max(dot(o, o) - b * b, .3)); air += uSpotColor[i] * uSpot[i].w * (atan((dist + b) * t) - atan(b * t)) * t; }
        gl_FragColor = vec4(shadeGrade(mix(col, hazeColor(vW), hazeAt(vW)) + air * .0022), 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <dithering_fragment>
      }`,
  });
}

export async function createBelly(renderer: WebGLRenderer, place: PlaceDef, tier: Tier, pause: () => Promise<void>): Promise<Cave> {
  const group = new Group(), Z = caveZ(place), R = place.inside.caveR, fire = place.inside.fires[0], hot = { value: new Vector4(fire.pos[0], fire.pos[1] + 0.5, fire.pos[2], 1) }, room = { value: new Vector4(0, Z, R, 0) }; group.name = "cave";
  const picture = skinPicture(renderer, tier === "low" ? 256 : 512); await pause();
  group.add(new Mesh(rockShape(place, CELL[tier]), wallMaterial(picture.texture, room, hot))); await pause();

  // Ribs across the hall and in the throat, jars in a corner: one piece. It is scaled with the breath, around the middle of the floor.
  const pieces: Piece[] = [], put = (name: string, x: number, y: number, z: number, turn: V, size: [number, number, number]) => pieces.push({ name, at: new Matrix4().compose(new Vector3(x, y - CAVE_FLOOR, z), new Quaternion().setFromEuler(new Euler(...turn)), new Vector3(...size)) });
  for (let k = -4; k <= 3; k++) { const dz = k * GAP, c = Math.sqrt(R * R - dz * dz) - 0.15; put("rib", 0, CAVE_FLOOR - 0.4, Z + dz, [0, k % 2 ? Math.PI : 0, 0], [(c + 0.6) / 5.3, (c + 5.2) / 6.3, 1.25]); }
  for (let z = -5; z > -place.inside.length + 2; z -= GAP * 1.5) { const [cx, cy] = tunnelCentre(place, z); put("rib", cx, cy - TUNNEL_R + 0.3, z, [0, 0, 0], [(TUNNEL_R + 1.5) / 5.3, (2 * TUNNEL_R + 1.4) / 6.3, 0.8]); }
  for (const [x, z, s] of [[8.7, -40.6, 1.7], [9.6, -42, 1.2], [8.2, -39.2, 1.1], [-9.9, -47.6, 1.4]] as const) put("jar", x, CAVE_FLOOR - 0.05, z, [0, x * 3, s < 1.2 ? 1.35 : 0], [s, s, s]);
  const scenery = createScenery(pieces, 1, "ribs"); group.add(scenery.group); scenery.group.position.y = CAVE_FLOOR;

  // What it swallowed.
  const own = new Group(), stand = (name: string, x: number, y: number, z: number, turn: V, size: number): Object3D | null => { if (!has(name)) return null; const o = thing(name); o.position.set(x, CAVE_FLOOR + y, z); o.rotation.set(...turn); o.scale.setScalar(size); own.add(o); return o; };
  stand("streetlamp", 5.6, -0.15, -52, [0.05, -0.5, -0.13], 1.45);
  const clock = stand("clock", 8.9, -0.12, -47.6, [-0.10, -1.05, 0.12], 1.75), comet = stand("comet", fire.pos[0], 0.35, fire.pos[2], [0.3, 0.4, 0.2], 0.95);
  stand("racecar", -5.9, 1.05, -52.8, [-0.55, 0.75, 0.22], 1.35);
  const balls = [stand("ornament0", -9.2, 0.75, -46, [0.4, 0, 0.5], 1.2), stand("ornament1", 2.2, 0.6, -55.4, [0.2, 1, -0.4], 1), stand("ornament2", -7.9, 0.55, -44.4, [0.9, 2, 0.2], 0.8)]; group.add(own);

  // A pool of what it drank last: the lights stand in it.
  const water = new ShaderMaterial({
    uniforms: { ...look, uRoom: room }, transparent: true, depthWrite: false, dithering: true,
    vertexShader: "varying vec3 vW; varying float vR; void main() { vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; vR = length(uv - .5) * 2.; gl_Position = projectionMatrix * viewMatrix * w; }",
    fragmentShader: `#define SHADE_FRAGMENT
      #include <common>
      #include <dithering_pars_fragment>
      ${SHADE} varying vec3 vW; varying float vR; uniform vec4 uRoom;
      void main() {
        vec3 view = normalize(cameraPosition - vW); vec4 a = texture2D(uNoise, vW.xz * .09 + uTime * .006), b = texture2D(uNoise, vW.zx * .17 - uTime * .008); vec2 s = (vec2(a.r, b.r) - .5) * (.12 + .10 * abs(uRoom.x));
        vec3 n = normalize(vec3(s.x, 1., s.y)), r = reflect(-view, n); float fres = .06 + .94 * pow(1. - max(dot(n, view), 0.), 4.);
        // Clear teal over a dark bottom. The lit skin and the dark ribs of the roof stand in it, and shiver.
        float deep = smoothstep(1., .25, vR), roof = (vW.z + r.z / max(r.y, .12) * 7.) / ${GAP.toFixed(2)}, bone = smoothstep(.10, .26, abs(fract(roof + .5) - .5));
        vec3 c = mix(vec3(.030, .240, .205), vec3(.003, .060, .068), deep) * (.7 + .6 * a.g) + vec3(.02, .24, .22) * spotLight(vW, n) * .35 + mix(vec3(1.25, .46, .10), vec3(.1, .8, .66), uRoom.w) * (.05 + fres) * (.25 + .75 * bone) * smoothstep(-.1, .5, r.y) * .75;
        for (int i = 0; i < ${SPOTS}; i++) { vec3 q = uSpot[i].xyz - vW; float along = max(dot(r, q), 0.), d2 = max(dot(q, q) - along * along, 0.); c += uSpotColor[i] * min(uSpot[i].w, 16.) * (exp(-d2 * .9) * .32 + .05 / (1. + d2 * 1.4)) * (.25 + fres); }
        c += vec3(.25, .9, .75) * smoothstep(.05, .0, abs(vR - .86 + (a.g - .5) * .16)) * .16;
        gl_FragColor = vec4(shadeFinish(c, vW), smoothstep(1., .82, vR) * .93);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <dithering_fragment>
      }`,
  });
  for (const p of place.inside.pools) { const m = new Mesh(new CircleGeometry(3.5, 40).rotateX(-Math.PI / 2), water); m.position.set(p[0], p[1] - 0.1, p[2]); m.renderOrder = 1; group.add(m); }

  const amber = new Color("#ffae4a"), gold = new Color("#ffd98a"), blue = new Color("#5fb4ff"), teal = new Color("#5fffe0"), tealSky = new Color("#6fe8d8").multiplyScalar(0.9), tealBounce = new Color("#2a6a78").multiplyScalar(0.8), tealHaze = new Color("#0f5a58").multiplyScalar(0.7), lamps: Lamp[] = [{ at: new Vector3(5.1, CAVE_FLOOR + 4.3, -51.8), color: gold, power: 4.2 }, { at: new Vector3(fire.pos[0], CAVE_FLOOR + 1.6, fire.pos[2] + 1.2), color: blue, power: 2.2 }, { at: new Vector3(-7.5, CAVE_FLOOR + 1.1, -42), color: teal, power: 1.2 }, { at: new Vector3(8.2, CAVE_FLOOR + 3, -41), color: amber, power: 1.6 }];
  for (let i = 0; i < 6; i++) { const z = -4 - i * 5, [cx, cy] = tunnelCentre(place, z), side = i % 2 ? 1 : -1; lamps.push({ at: new Vector3(cx + side * 2.4, cy + 1.6, z), color: amber, power: 1.6 }); }

  const v = new Vector3(), sorted = [...lamps], score = new Map<Lamp, number>(); let old = 0, chest = 0, hand = 0;
  const hour = clock?.getObjectByName("hour"), minute = clock?.getObjectByName("minute"), restHour = hour?.quaternion.clone(), restMinute = minute?.quaternion.clone(), axis = new Vector3(0, 0, 1), turn = new Quaternion();
  return {
    group,
    lamps(eye, ahead) { for (const l of lamps) { const d = v.copy(l.at).sub(eye).length(); score.set(l, (1 - Math.min(1, d / 26)) * (0.45 + 0.55 * Math.max(-0.4, v.dot(ahead) / d)) * (l.power > 2 ? 1.6 : 1)); } return sorted.sort((a, b) => score.get(b)! - score.get(a)!); },
    update(state: LevelState) {
      const f = state.fires[0], dt = Math.min(0.1, Math.max(0, look.uTime.value - old)), out = state.phase === "exit"; old = look.uTime.value;
      hot.value.w += ((f ? Math.min(1, f.size / 4) : 0) - hot.value.w) * (1 - Math.exp(-2.5 * dt)); room.value.w += ((state.fires.some((x) => x.size > 0.02) ? 0 : 1) - room.value.w) * (1 - Math.exp(-3.2 * dt));
      // Without the fire the light in the room turns to the teal of the springs outside.
      const k = room.value.w * 0.85; look.uSky.value.lerp(tealSky, k); look.uBounce.value.lerp(tealBounce, k); look.uHazeColor.value.lerp(tealHaze, k); look.uHazeSun.value.lerp(tealHaze, k);
      // The chest is wide when it has breathed in: that is the end of the breath in, so it lags behind the wind. At the end: two hiccups, then the big breath of a sneeze.
      const t = state.t, want = out ? (t < 0.62 ? 0.9 * Math.max(0, Math.sin(t * 20)) : t < 0.9 ? 1.4 : -1.6) : -(state.breath ?? 0); chest += (want - chest) * (1 - Math.exp(-(out ? 16 : 2.2) * dt));
      room.value.x = chest; scenery.group.scale.set(1 + SWELL * chest, 1 + SWELL * 1.5 * chest, 1);
      // The clock goes with the breath: tick when it breathes in, tock when it breathes out.
      hand += ((state.breath ?? 0) > 0 ? 1 : -1) * dt * 2.2; hand = Math.max(-0.5, Math.min(0.5, hand)); if (minute && restMinute) minute.quaternion.copy(restMinute).multiply(turn.setFromAxisAngle(axis, -0.9 - hand * 0.7)); if (hour && restHour) hour.quaternion.copy(restHour).multiply(turn.setFromAxisAngle(axis, 1.1 - hand * 0.06));
      own.position.y = 0.12 * chest * (out ? 1.6 : 0.5); if (comet) { comet.rotation.y += dt * 0.12; comet.scale.setScalar(0.95 * (0.75 + 0.25 * hot.value.w)); lamps[1].power = 2.2 * (0.3 + 0.7 * hot.value.w); } balls.forEach((b, i) => { if (b) b.rotation.z = Math.sin(look.uTime.value * 0.8 + i) * 0.12 + 0.2 * chest; });
    },
    dispose() { picture.dispose(); scenery.dispose(); group.traverse((o) => { const m = o as Mesh; if (m.geometry && (m.material as ShaderMaterial).isShaderMaterial) { m.geometry.dispose(); (m.material as ShaderMaterial).dispose(); } }); },
  };
}
type V = [number, number, number];
