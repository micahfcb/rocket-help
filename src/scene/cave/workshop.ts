/**
 * The inside of the giant present: a toy workshop in a wooden box. Sun falls through windows of coloured cellophane and lies in
 * patches on the boards. The fire burns in the doll's house. Wheels of a clock turn at the wall, and a jack-in-the-box sleeps until the fire is out.
 */
import { AdditiveBlending, BufferAttribute, BufferGeometry, CircleGeometry, Color, DoubleSide, Euler, Group, IcosahedronGeometry, InstancedMesh, LatheGeometry, Matrix4, Mesh, MeshLambertMaterial, Quaternion, ShaderMaterial, Vector2, Vector3, Vector4, type Object3D, type WebGLRenderer } from "three";
import type { LevelState, PlaceDef, Tier } from "../../contract.ts";
import { CAVE_FLOOR, caveZ, tunnelCentre } from "../../sim/cave.ts";
import { createScenery, type Piece } from "../globe/scenery.ts";
import { has, thing } from "../kit.ts";
import { finish, look, SHADE, SPOTS } from "../shade.ts";
import type { Cave } from "./index.ts";
import type { Lamp } from "./plants.ts";
import { BOX, rockShape } from "./rock.ts";

const CELL: Record<Tier, number> = { low: 1.05, mid: 0.9, high: 0.78 };
type V = [number, number, number];
/** Toward the sun outside: it shines through the windows on the right. */
const SUN = new Vector3(0.74, 0.62, 0.2).normalize();
/** Windows: middle along the wall, and the heights where they begin and where their arch begins. Half of the width. */
const WINDOW = { side: [-6.4, 0.4, 7.2], back: 7.4, low: -2.1, arch: 1.1, half: 1.6 };
const GLASS: V[] = [[1.0, 0.6, 0.1], [0.08, 0.72, 0.62], [0.2, 0.42, 1.0], [0.42, 0.8, 0.16]];
const f = (x: number) => x.toFixed(3), glsl = (v: V) => `vec3(${v.map(f).join(", ")})`;

/** Shared by the walls and the beams: the shape of a window and its colour. */
const PANES = /* glsl */ `
vec3 glass(float i) { return i < .5 ? ${glsl(GLASS[0])} : i < 1.5 ? ${glsl(GLASS[1])} : i < 2.5 ? ${glsl(GLASS[2])} : ${glsl(GLASS[3])}; }
/** Metres to the edge of an arched window, less than 0 inside. */
float pane(vec2 p) { return p.y > ${f(WINDOW.arch)} ? length(p - vec2(0., ${f(WINDOW.arch)})) - ${f(WINDOW.half)} : max(abs(p.x) - ${f(WINDOW.half)}, ${f(WINDOW.low)} - p.y); }
float bars(vec2 p) { return smoothstep(.05, .10, min(abs(p.x), abs(p.y - .55))); }`;

function wallMaterial(hot: { value: Vector4 }, room: { value: Vector4 }, Z: number, low: boolean): ShaderMaterial {
  const side = WINDOW.side.map((z) => f(Z + z));
  return new ShaderMaterial({
    uniforms: { ...look, uHot: hot, uRoom: room, uRay: { value: SUN } }, dithering: true,
    vertexShader: "attribute float aOpen; attribute vec2 aTube; varying vec3 vW, vN; varying vec2 vTube; varying float vOpen; void main() { vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; vN = normal; vOpen = aOpen; vTube = aTube; gl_Position = projectionMatrix * viewMatrix * w; }",
    fragmentShader: `#define SHADE_FRAGMENT
      #include <common>
      #include <dithering_pars_fragment>
      ${SHADE} ${PANES} varying vec3 vW, vN; varying vec2 vTube; varying float vOpen; uniform vec4 uHot, uRoom; uniform vec3 uRay;
      float hash(float x) { return fract(sin(x * 12.9898) * 43758.5453); }
      /** Boards: x across, y along. Gives the tone of a board and how deep the gap beside it is. */
      vec2 board(vec2 p, float wide) { float i = floor(p.x / wide), a = abs(fract(p.x / wide) - .5) * wide, along = p.y / 5.3 + hash(i) * 3., b = abs(fract(along) - .5) * 5.3; return vec2(hash(i + floor(along) * 7.3), max(smoothstep(wide * .5 - .07, wide * .5 - .02, a), smoothstep(2.60, 2.64, b))); }
      void main() {
        vec3 n = normalize(vN), toEye = cameraPosition - vW; float dist = length(toEye); vec3 view = toEye / dist, a = abs(n);
        float hall = smoothstep(-32., -35.5, vW.z), floor1 = smoothstep(.55, .75, n.y), roof = smoothstep(.55, .75, -n.y), post = smoothstep(.50, .62, min(a.x, a.z)), wall = (1. - floor1) * (1. - roof), gloss = .25;
        vec2 on = vec2(a.x > a.z ? vW.z : vW.x, vW.y); vec3 c = vec3(0.), glow = vec3(0.);
        vec4 wide = texture2D(uNoise, on * .031 + vW.xz * .017);
        if (hall > 0.) {
          vec2 q = floor1 > .5 ? vW.xz : roof > .5 ? vW.zx : on; vec4 grain = texture2D(uNoise, floor1 > .5 ? vW.xz * vec2(.42, .05) : roof > .5 ? vW.zx * vec2(.42, .05) : on * vec2(.40, .06));
          // Worn boards of honey wood.
          vec2 b = board(q, floor1 > .5 ? 1.25 : 1.5); vec3 wood = mix(vec3(.30, .145, .055), vec3(.56, .32, .13), clamp(.15 + b.x * .55 + (grain.r - .5) * 1.5, 0., 1.)) * (1. - .75 * b.y); gloss = .5 * (1. - b.y);
          // A round rug lies before the doll's house.
          vec2 r0 = vW.xz - vec2(-.3, ${f(Z + 1.2)}); float r = length(r0), ray = atan(r0.y, r0.x); vec3 rug = mix(vec3(.60, .50, .31), vec3(.085, .27, .26), step(.5, fract(r * .36 + .12))); rug = mix(rug, vec3(.62, .36, .10), smoothstep(.10, .06, abs(r - 5.15))); rug *= .72 + .5 * texture2D(uNoise, vW.xz * .55).g;
          float star = smoothstep(.05, -.05, r - 1.55 * (.72 + .28 * cos(ray * 5. + .6))); rug = mix(rug, vec3(.66, .42, .12), star); float lies = smoothstep(5.62, 5.56, r); vec3 ground = mix(wood, rug, lies); ground *= 1. - .45 * smoothstep(.35, .0, abs(r - 5.7)) * (1. - lies); gloss *= 1. - lies * floor1;
          // Wallpaper with stripes and little stars over a panel of painted boards.
          float strip = smoothstep(.46, .50, abs(fract(on.x / 1.7) - .5) * 2.); vec3 paper = mix(vec3(.235, .355, .270), vec3(.330, .440, .320), strip); vec2 cell = vec2(on.x / 1.7, on.y / 1.7 + .5 * mod(floor(on.x / 1.7), 2.)), at = (fract(cell) - .5) * 1.7; float turn = atan(at.x, at.y);
          paper = mix(paper, vec3(.66, .52, .25), smoothstep(.02, -.02, length(at) - .19 * (.66 + .34 * cos(turn * 5.)))) * (.80 + .35 * wide.r); paper = mix(paper, vec3(.16, .15, .10), smoothstep(.62, .80, wide.b) * .35);
          vec2 p = board(vec2(on.x, 0.), .85); vec3 panel = mix(vec3(.50, .44, .30), vec3(.60, .54, .38), p.x) * (.78 + .4 * grain.r) * (1. - .6 * smoothstep(.33, .40, abs(fract(on.x / .85) - .5) * .85)); float rail = smoothstep(.17, .13, abs(vW.y + 3.15)); vec3 trim = vec3(.115, .235, .225) * (.8 + .4 * grain.g);
          vec3 side = mix(paper, panel, step(vW.y, -3.15)); side = mix(side, trim, max(rail, smoothstep(${f(CAVE_FLOOR + 0.62)}, ${f(CAVE_FLOOR + 0.55)}, vW.y))); side *= 1. - .5 * smoothstep(.36, .17, vW.y + 3.15) * step(-3.15, vW.y) * .0 - .35 * smoothstep(-3.55, -3.32, vW.y) * step(vW.y, -3.30);
          side = mix(side, wood * .8, post); c = mix(mix(side, wood * .62, roof), ground, floor1);
          // Thin light comes through the gaps of the lid.
          glow += vec3(1., .86, .6) * roof * b.y * .35 * hall;
          // The windows. They are deep in the wood, with a painted frame.
          float mid = 99., kind = 0.; if (a.x > a.z) { ${side.map((z, i) => `if (abs(on.x - ${z}) < abs(mid)) { mid = on.x - ${z}; kind = vW.x > 0. ? ${i}. : ${(i + 2) % 4}.; }`).join(" ")} } else if (vW.z < ${f(Z)}) { mid = abs(on.x) - ${f(WINDOW.back)}; kind = on.x > 0. ? 3. : 0.; }
          vec2 g = vec2(mid, vW.y); float d = pane(g); if (d < .42 && wall > .5) {
            float frame = smoothstep(.0, .03, d); vec4 fold = texture2D(uNoise, g * .23 + kind * .37); float crease = 1. - abs(fold.r * 2. - 1.), lead = bars(g); vec3 tint = glass(kind);
            // Crumpled cellophane: bright folds, and the white sky behind it.
            vec3 shine = (tint * (.80 + .75 * crease * crease) + vec3(.9, 1., .9) * pow(crease, 12.) * .28) * (vW.x > 9. ? 1.35 : .95) * mix(.85, 1.25, uRoom.w);
            c = mix(vec3(.0), mix(vec3(.62, .55, .38), vec3(.30, .26, .18), smoothstep(.30, .42, d) * .6 + .5 * smoothstep(.10, .0, d)), max(frame, 1. - lead)); glow += shine * (1. - frame) * lead; gloss = .1; }
          else glow += c * glass(kind) * smoothstep(2.6, .3, d) * wall * .30;
        }
        if (hall < 1.) {
          // The way in: a tube of wrapping paper. A red ribbon with gold edges winds around it.
          float ang = atan(vTube.y, vTube.x) / 6.2832, turn = fract(ang * 2. + vW.z / 11.), off = abs(turn - .5) * 5.5, ribbon = smoothstep(.78, .74, off), edge = smoothstep(.12, .07, abs(off - .60)); vec4 fold = texture2D(uNoise, vec2(ang * 3., vW.z * .06));
          vec2 dot1 = fract(vec2(ang * 24., vW.z / 1.6 + .5 * floor(mod(ang * 24., 2.)))) - .5; vec3 paper = mix(vec3(.50, .40, .22), vec3(.62, .52, .31), fold.r); paper = mix(paper, vec3(.12, .30, .27), smoothstep(.17, .13, length(dot1)));
          vec3 red = mix(vec3(.50, .035, .028), vec3(.72, .09, .06), fold.g); red = mix(red, vec3(.85, .56, .16), edge); vec3 tube = mix(paper * (1. - .35 * smoothstep(1.1, .75, off)), red, ribbon); c = mix(tube, c, hall); gloss = mix(.25 + .5 * ribbon, gloss, hall); post *= hall;
        }
        // Sun through the panes, in soft coloured patches.
        vec3 light = spotLight(vW, n) * mix(.35, 1., vOpen) + skyLight(n, vec3(0., 1., 0.), 0.) * (.25 + .75 * vOpen); float to = max(dot(n, uRay), 0.);
        if (to > .02 && vW.z < -33.) { float t = (${f(BOX.half)} - vW.x) / uRay.x; vec3 h = vW + uRay * t; ${side.map((z, i) => `{ vec2 g = vec2(h.z - ${z}, h.y); float d = pane(g), soft = .06 + t * .012; if (d < soft) light += mix(glass(${i}.), vec3(1.), .22) * (smoothstep(soft, -soft, d) * mix(1., bars(g), .6) * to * mix(3.6, 5.2, uRoom.w)); }`).join(" ")} }
        c *= mix(1., .45, uHot.w * smoothstep(5.5, 1., distance(vW, uHot.xyz)) * smoothstep(.30, .65, wide.r + .1)); // soot around the fire
        vec3 col = c * light * (1. - .25 * (1. - vOpen)) + glow; vec3 r = reflect(-view, n); float fres = .04 + .5 * pow(1. - max(dot(n, view), 0.), 4.);
        for (int i = 0; i < ${low ? 3 : SPOTS}; i++) { vec3 l = uSpot[i].xyz - vW; float d2 = dot(l, l), k = max(dot(r, l * inversesqrt(d2)), 0.); col += uSpotColor[i] * uSpot[i].w * (pow(k, 8.) * .10 + pow(k, 40.) * .5) * fres * gloss * 2. / (1. + d2 * .1) * vOpen; }
        vec3 ro = cameraPosition, rd = -view, air = vec3(0.);
        for (int i = 0; i < 2; i++) { vec3 o = ro - uSpot[i].xyz; float b = dot(rd, o), t = 1. / sqrt(max(dot(o, o) - b * b, .3)); air += uSpotColor[i] * uSpot[i].w * (atan((dist + b) * t) - atan(b * t)) * t; }
        // The lid opens for the way out: bright sky over the rocket.
        if (roof > .5 && uRoom.z > 0.) { vec2 o = abs(vW.xz - uRoom.xy); float s = max(o.x, o.y) - 7.5 * uRoom.z; col = mix(col, vec3(2.1, 2.3, 2.1), smoothstep(.1, -.1, s)); }
        gl_FragColor = vec4(shadeGrade(mix(col, hazeColor(vW), hazeAt(vW)) + air * .0020), 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <dithering_fragment>
      }`,
  });
}

/** Soft beams from the panes on the right to the floor: a few sheets in the light of each window, all in one mesh. */
function sunBeams(Z: number, low: boolean): Mesh {
  const at: number[] = [], where: number[] = [], tint: number[] = [], index: number[] = [], sheets = low ? [-0.55, 0.55] : [-1.1, -0.4, 0.4, 1.1], long = 13.5;
  WINDOW.side.forEach((dz, i) => sheets.forEach((o) => {
    const x = BOX.half - 0.1, z = Z + dz + o, high = WINDOW.arch + Math.sqrt(WINDOW.half ** 2 - o * o), k = at.length / 3;
    for (const [y, t] of [[WINDOW.low, 0], [high, 0], [WINDOW.low, 1], [high, 1]]) { at.push(x - SUN.x * long * t, y - SUN.y * long * t, z - SUN.z * long * t); where.push(t, y === high ? 1 : 0); tint.push(...GLASS[i].map((c) => 0.25 + 0.75 * c)); }
    index.push(k, k + 1, k + 2, k + 2, k + 1, k + 3);
  }));
  const g = new BufferGeometry(); g.setAttribute("position", new BufferAttribute(new Float32Array(at), 3)); g.setAttribute("aWhere", new BufferAttribute(new Float32Array(where), 2)); g.setAttribute("aTint", new BufferAttribute(new Float32Array(tint), 3)); g.setIndex(index);
  const m = new Mesh(g, new ShaderMaterial({
    uniforms: look, transparent: true, depthWrite: false, blending: AdditiveBlending, side: DoubleSide,
    vertexShader: "attribute vec2 aWhere; attribute vec3 aTint; varying vec2 vK; varying vec3 vW, vC; void main() { vK = aWhere; vC = aTint; vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }",
    fragmentShader: `#define SHADE_FRAGMENT
      ${SHADE} varying vec2 vK; varying vec3 vW, vC;
      void main() {
        float body = smoothstep(0., .3, vK.y) * smoothstep(1., .7, vK.y) * smoothstep(1., .35, vK.x) * smoothstep(0., .08, vK.x) * smoothstep(${f(CAVE_FLOOR)}, ${f(CAVE_FLOOR + 1.4)}, vW.y) * smoothstep(1.5, 5., distance(vW, cameraPosition));
        float dust = texture2D(uNoise, vec2(vW.z * .1 + vW.x * .07 - uTime * .006, vW.y * .09 + uTime * .004)).r; gl_FragColor = vec4(shadeGrade(vC * body * (.35 + dust) * ${low ? ".034" : ".020"}), 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  })); m.renderOrder = 3; m.name = "beams"; return m;
}

/** Clear water in white china or enamel. `room`: w 0 to 1, the fire is out. */
export function saucerWater(room: { value: unknown }, low: boolean): ShaderMaterial {
  return new ShaderMaterial({
    uniforms: { ...look, uRoom: room }, transparent: true, depthWrite: false, dithering: true,
    vertexShader: "varying vec3 vW; varying float vR; void main() { vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; vR = length(uv - .5) * 2.; gl_Position = projectionMatrix * viewMatrix * w; }",
    fragmentShader: `#define SHADE_FRAGMENT
      #include <common>
      #include <dithering_pars_fragment>
      ${SHADE} varying vec3 vW; varying float vR; uniform vec4 uRoom;
      void main() {
        vec3 view = normalize(cameraPosition - vW); vec4 a = texture2D(uNoise, vW.xz * .10 + uTime * .006), b = texture2D(uNoise, vW.zx * .19 - uTime * .008); vec2 s = (vec2(a.r, b.r) - .5) * .14;
        vec3 n = normalize(vec3(s.x, 1., s.y)), r = reflect(-view, n); float fres = .06 + .94 * pow(1. - max(dot(n, view), 0.), 4.);
        // Clear water over white china. The window on the right stands in it.
        vec3 c = mix(vec3(.10, .52, .50), vec3(.03, .30, .34), smoothstep(1., .2, vR)) * (.55 + .5 * a.g + spotLight(vW, n) * .3) + vec3(.9, 1.1, .9) * fres * (.30 + .45 * smoothstep(.1, .7, r.x)) + vec3(1., .95, .75) * pow(max(b.r * a.g * 3.2 - .72, 0.), 3.) * 1.2;
        for (int i = 0; i < ${low ? 2 : SPOTS}; i++) { vec3 q = uSpot[i].xyz - vW; float along = max(dot(r, q), 0.), d2 = max(dot(q, q) - along * along, 0.); c += uSpotColor[i] * min(uSpot[i].w, 16.) * exp(-d2 * .9) * .25 * (.25 + fres); }
        gl_FragColor = vec4(shadeFinish(c, vW), smoothstep(1., .93, vR) * .90);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <dithering_fragment>
      }`,
  });
}

export async function createWorkshop(_renderer: WebGLRenderer, place: PlaceDef, tier: Tier, pause: () => Promise<void>): Promise<Cave> {
  const group = new Group(), Z = caveZ(place), fire = place.inside.fires[0], hot = { value: new Vector4(fire.pos[0], fire.pos[1] + 0.8, fire.pos[2], 1) }, room = { value: new Vector4(0, Z, 0, 0) }, low = tier === "low"; group.name = "cave";
  const shape = rockShape(place, CELL[tier]), p = shape.getAttribute("position"), tube = new Float32Array(p.count * 2); for (let i = 0; i < p.count; i++) { const [cx, cy] = tunnelCentre(place, Math.min(0, p.getZ(i))); tube[i * 2] = p.getX(i) - cx; tube[i * 2 + 1] = p.getY(i) - cy; } shape.setAttribute("aTube", new BufferAttribute(tube, 2));
  group.add(new Mesh(shape, wallMaterial(hot, room, Z, low)), sunBeams(Z, low)); await pause();

  // What stands around and never moves: one piece.
  const pieces: Piece[] = [], put = (name: string, x: number, z: number, size: number, turn = 0, y = 0, lean: V = [0, 0, 0]) => pieces.push({ name, at: new Matrix4().compose(new Vector3(x, CAVE_FLOOR + y, z), new Quaternion().setFromEuler(new Euler(lean[0], turn, lean[2])), new Vector3(size, size, size)) });
  put("dollhouse", fire.pos[0], fire.pos[2] - 1.7, 1.5);
  put("boxstack", -10.6, Z - 9.4, 1.7, 0.5); put("boxstack", 10.6, Z - 9.6, 1.5, -0.9); put("boxstack", 10.2, Z + 7.6, 1.5, -2.2); put("boxstack", -10.8, Z + 6.2, 1.6, 1.9);
  put("papertree", -6.2, Z - 11, 1.45, 0.3); put("papertree", 5.4, Z - 11.2, 1.2, 1.4); put("papertree", 8, Z - 10.9, 1.6, 2.4); put("papertree", -11.7, Z - 3.6, 1.5, 0.9); put("papertree", 11.6, Z + 3.4, 1.35, 2); put("papertree", -11.4, Z + 2.2, 1.1, 2.9);
  put("toyspring", -4.9, Z - 8.7, 1.15, 0.4); put("toyspring", 10.8, Z - 5.6, 1.2, 1.2, 0.72, [0, 0, 1.45]); put("toyspring", -8.4, Z + 9, 1.2, 2, 0.72, [1.45, 0, 0]);
  const scenery = createScenery(pieces, 1, "toys"); group.add(scenery.group); await pause();

  // The clock at the back wall drives everything: each wheel turns against its neighbour.
  const own = new Group(); group.add(own); own.name = "clockwork";
  const wheels = ([[-3.4, 2.7, 1.5, 1], [-0.4, 3.9, 1.15, -1], [2.6, 2.9, 1.35, 1], [-11.6, -3.9, 1.0, -1]] as const).flatMap(([x, y, size, way], i) => { if (!has("clockwheel")) return []; const o = thing("clockwheel"); o.position.set(x, y, Z - BOX.half + 0.35); if (i === 3) { o.position.set(-BOX.half + 1.1, CAVE_FLOOR + 1.2, Z - 0.9); o.rotation.set(0.25, 1.2, 0); } o.scale.setScalar(size); own.add(o); return [{ o, way: i === 3 ? 0 : way / size, at: i * 0.35 }]; });
  // It sleeps with its chin on the edge of the box. When the fire is out it jumps up.
  const jack: Object3D | null = has("jackbox") ? thing("jackbox") : null, bones = jack && (["head", "spring", "crank", "lid"] as const).map((n) => jack.getObjectByName(n)), rest = bones?.map((b) => ({ y: b?.position.y ?? 0, turn: b?.quaternion.clone() }));
  if (jack) { jack.position.set(-7.2, CAVE_FLOOR, Z - 3.2); jack.rotation.y = 0.75; jack.scale.setScalar(1.45); own.add(jack); }

  // Rain that came through a gap stands in a saucer: here the tank fills.
  const cup = finish(new MeshLambertMaterial({ vertexColors: true, side: DoubleSide }), { rim: 0.3, coat: 0 }), rim = new LatheGeometry([[0.2, 0.02], [2.4, 0.02], [3.1, 0.16], [3.75, 0.56], [3.95, 0.6], [3.9, 0.5], [3.2, 0.02], [2.5, -0.1]].map(([x, y]) => new Vector2(x, y)), low ? 28 : 44), hue = new Color(), paint = new Float32Array(rim.getAttribute("position").count * 3), rp = rim.getAttribute("position");
  for (let i = 0; i < rp.count; i++) { const r = Math.hypot(rp.getX(i), rp.getZ(i)); hue.set(r > 3.8 ? "#c89a3a" : r > 3.4 ? "#e9e2cc" : r > 3 ? "#4f8f98" : "#dfe4d4").toArray(paint, i * 3); } rim.setAttribute("color", new BufferAttribute(paint, 3));
  const water = saucerWater(room, low);
  for (const at of place.inside.pools) { const dish = new Mesh(rim, cup), top = new Mesh(new CircleGeometry(3.55, 40).rotateX(-Math.PI / 2), water); dish.position.set(at[0], CAVE_FLOOR + 0.02, at[2]); top.position.set(at[0], CAVE_FLOOR + 0.42, at[2]); top.renderOrder = 1; group.add(dish, top); }

  // Little lamps on a string: along the ribbon in the tunnel, and around the room under the roof.
  const bulbs: { at: Vector3; tint: Color }[] = [], tints = ["#ffd27a", "#8ff0dc", "#ffd27a", "#a8d0ff"].map((h) => new Color(h));
  for (let i = 0; i < 34; i++) { const z = -1.5 - i * 0.95, [cx, cy] = tunnelCentre(place, z), a = -z * 0.571 / 2 + 1, k = 4.75 / Math.max(Math.abs(Math.cos(a)), Math.abs(Math.sin(a)), 0.76); bulbs.push({ at: new Vector3(cx + Math.cos(a) * k, cy + Math.sin(a) * k, z), tint: tints[i % 4] }); }
  for (let i = 0; i < 40; i++) { const t = i / 39, x = -1 + 2 * t, sag = 0.7 * Math.abs(Math.sin(t * Math.PI * 5)), k = BOX.half - 0.5; bulbs.push({ at: t < 0.3 ? new Vector3(-k, 4.6 - sag, Z + 8 - (t / 0.3) * 18) : t > 0.7 ? new Vector3(k, 4.6 - sag, Z - 10 + ((t - 0.7) / 0.3) * 18) : new Vector3((x / 0.4) * 11, 5.1 - sag, Z - k), tint: tints[i % 4] }); }
  const chain = new InstancedMesh(new IcosahedronGeometry(0.13, 1), new ShaderMaterial({ uniforms: look, vertexShader: "varying vec3 vC, vW; void main() { vC = instanceColor; vec4 w = modelMatrix * instanceMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }", fragmentShader: `#define SHADE_FRAGMENT\n${SHADE} varying vec3 vC, vW; void main() { gl_FragColor = vec4(shadeFinish(vC * vC * 2.6, vW), 1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}` }), bulbs.length);
  bulbs.forEach((b, i) => { chain.setMatrixAt(i, new Matrix4().setPosition(b.at)); chain.setColorAt(i, b.tint); }); chain.frustumCulled = false; group.add(chain);

  const amber = new Color("#ffbe6a"), teal = new Color("#7ff0e0"), gold = new Color("#ffd98a"), lamps: Lamp[] = [{ at: new Vector3(-7.2, CAVE_FLOOR + 4.6, Z - 1), color: gold, power: 2.2 }, { at: new Vector3(8, CAVE_FLOOR + 3.4, Z + 2), color: teal, power: 1.8 }, { at: new Vector3(0, 4.4, Z - 11.6), color: gold, power: 2.4 }];
  for (let i = 0; i < 6; i++) { const z = -4 - i * 5, [cx, cy] = tunnelCentre(place, z), side = i % 2 ? 1 : -1; lamps.push({ at: new Vector3(cx + side * 2.6, cy + 1.8, z), color: amber, power: 2.2 }); }

  const v = new Vector3(), sorted = [...lamps], score = new Map<Lamp, number>(), pearl = new Color("#eef6e4").multiplyScalar(1.15), pearlFloor = new Color("#a8a070").multiplyScalar(0.7), X = new Vector3(1, 0, 0), turn = new Quaternion(); let old = 0, up = 0, speed = 0, awake = 0;
  return {
    group,
    lamps(eye, ahead) { for (const l of lamps) { const d = v.copy(l.at).sub(eye).length(); score.set(l, (1 - Math.min(1, d / 26)) * (0.45 + 0.55 * Math.max(-0.4, v.dot(ahead) / d))); } return sorted.sort((a, b) => score.get(b)! - score.get(a)!); },
    update(state: LevelState) {
      const time = look.uTime.value, flame = state.fires[0], dt = Math.min(0.1, Math.max(0, time - old)), burning = state.fires.some((x) => x.size > 0.02); old = time;
      hot.value.w += ((flame ? Math.min(1, flame.size / 4) : 0) - hot.value.w) * (1 - Math.exp(-2.5 * dt)); room.value.w += ((burning ? 0 : 1) - room.value.w) * (1 - Math.exp(-2.6 * dt));
      const k = room.value.w * 0.8; look.uSky.value.lerp(pearl, k); look.uBounce.value.lerp(pearlFloor, k);
      if (state.phase === "exit") { room.value.x = state.rocket.pos[0]; room.value.y = state.rocket.pos[2]; const t = Math.min(1, state.t / 0.8); room.value.z = t * t * (3 - 2 * t); } else room.value.z = 0;
      // A clock moves in steps: it stands, jumps on, and swings a little.
      const beat = time * 1.4, whole = Math.floor(beat), part = beat - whole, step = whole + 1 - Math.exp(-14 * part) * Math.cos(part * 30); for (const w of wheels) if (w.way) w.o.rotation.z = w.at + w.way * step * 0.18;
      if (jack && bones && rest) {
        // The spring: pushed down asleep, too far up when it wakes, then it sways.
        const want = burning ? -0.95 + 0.05 * Math.sin(time * 1.3) : 0.12; speed += ((want - up) * (burning ? 30 : 120) - speed * (burning ? 9 : 5)) * dt; up += speed * dt; awake += ((burning ? 0 : 1) - awake) * (1 - Math.exp(-6 * dt));
        const [head, spring, crank] = bones; if (head) { head.position.y = rest[0].y + up; if (rest[0].turn) head.quaternion.copy(rest[0].turn).multiply(turn.setFromEuler(TILT.set(0.34 * (1 - awake) + awake * 0.10 * Math.sin(time * 5.2), awake * 0.3 * Math.sin(time * 1.7), 0.16 * (1 - awake) + awake * 0.16 * Math.sin(time * 3.7)))); }
        if (spring) spring.scale.y = Math.max(0.3, (2.37 + up) / 2.37); if (crank && rest[2].turn) crank.quaternion.copy(rest[2].turn).multiply(turn.setFromAxisAngle(X, awake * time * 3));
      }
    },
    dispose() { scenery.dispose(); chain.dispose(); rim.dispose(); cup.dispose(); group.traverse((o) => { const m = o as Mesh; if (m.geometry && (m.material as ShaderMaterial).isShaderMaterial) { m.geometry.dispose(); (m.material as ShaderMaterial).dispose(); } }); },
  };
}
const TILT = new Euler();
