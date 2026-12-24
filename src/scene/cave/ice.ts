/** The inside of the ice planet: a tall hall of clear ice under the lake. Daylight falls through the roof, a frozen waterfall hangs beside the fire, and when it melts its flood covers the floor. */
import { AdditiveBlending, CircleGeometry, Color, CylinderGeometry, DoubleSide, Group, Matrix4, Mesh, Quaternion, ShaderMaterial, Vector3, Vector4, type Material, type Texture, type WebGLRenderer } from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import type { LevelState, PlaceDef, Tier } from "../../contract.ts";
import { CAVE_FLOOR, caveZ, tunnelCentre } from "../../sim/cave.ts";
import { randomFrom } from "../globe/layout.ts";
import { createScenery, type Piece } from "../globe/scenery.ts";
import { changed, has, many } from "../kit.ts";
import { look, SHADE, SPOTS } from "../shade.ts";
import type { Cave } from "./index.ts";
import type { Lamp } from "./plants.ts";
import { rockPicture, rockShape } from "./rock.ts";

const CELL: Record<Tier, number> = { low: 0.92, mid: 0.8, high: 0.7 };
/** Light under the lake: strong below the roof of the hall and at the way in, blue in the tunnel. */
const LAKE = /* glsl */ `
uniform vec4 uHall; // x middle z, y radius, z floor
float underLake(vec3 p) { float hall = smoothstep(uHall.y + 7., uHall.y - 4., abs(p.z - uHall.x)), way = smoothstep(-13., 1., p.z); return max(hall, way * .9); }`;

function wallMaterial(picture: Texture, hall: { value: unknown }, hot: { value: unknown }): ShaderMaterial {
  return new ShaderMaterial({
    uniforms: { ...look, uRock: { value: picture }, uHall: hall, uHot: hot }, dithering: true,
    vertexShader: "attribute float aOpen; varying vec3 vW, vN; varying float vOpen; void main() { vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; vN = normal; vOpen = aOpen; gl_Position = projectionMatrix * viewMatrix * w; }",
    fragmentShader: `#define SHADE_FRAGMENT
      #include <common>
      #include <dithering_pars_fragment>
      ${SHADE} ${LAKE} varying vec3 vW, vN; varying float vOpen; uniform sampler2D uRock; uniform vec4 uHot;
      void main() {
        vec3 n0 = normalize(vN), toEye = cameraPosition - vW; float dist = length(toEye); vec3 view = toEye / dist, a = abs(n0);
        vec3 w = a; float least = min(a.x, min(a.y, a.z)); w = pow(max(w - least, 0.) + 1e-4, vec3(3.)); w /= w.x + w.y + w.z;
        vec4 s = vec4(0.); vec3 bump = vec3(0.);
        if (w.x > .02) { vec4 t = textureLod(uRock, vW.zy * vec2(.13, .085), clamp(log2(dist * .10), 0., 4.)); s += t * w.x; bump += vec3(0., t.g - .5, t.r - .5) * w.x; }
        if (w.y > .02) { vec4 t = textureLod(uRock, vW.xz * .13, clamp(log2(dist * .10), 0., 4.)); s += t * w.y; bump += vec3(t.r - .5, 0., t.g - .5) * w.y; }
        if (w.z > .02) { vec4 t = textureLod(uRock, vW.xy * vec2(.13, .085), clamp(log2(dist * .10), 0., 4.)); s += t * w.z; bump += vec3(t.r - .5, t.g - .5, 0.) * w.z; }
        vec3 n = normalize(n0 - bump * .75); float straight = max(dot(n, view), 0.), floor1 = smoothstep(.6, .9, n0.y);
        // What lies a metre inside the wall slides when the eye moves.
        vec3 q = vW - (view - n0 * dot(view, n0)) / (max(dot(view, n0), 0.) + .35) * 1.1; float lod = clamp(log2(dist * .2), 0., 4.);
        vec2 at = a.y > .7 ? q.xz : a.x > a.z ? q.zy : q.xy; float deep = textureLod(uNoise, at * .10, lod).r, cloud = smoothstep(.36, .72, deep);
        float vein = smoothstep(.30, .06, s.b), frost = smoothstep(.62, .92, n.y + (s.b - .5) * .4) * (1. - floor1 * .8);
        vec3 inside = mix(vec3(.008, .095, .160), vec3(.045, .34, .43), cloud); inside = mix(inside, vec3(.20, .58, .66), pow(1. - straight, 2.) * .7);
        vec3 c = mix(inside, vec3(.50, .80, .86), vein * .38); c = mix(c, vec3(.46, .66, .74), frost * mix(.75, .5, floor1)) * (.6 + .55 * s.b);
        // Daylight comes through the roof and is lost on the way down. In the roof itself the ice shines.
        float lake = underLake(vW), high = smoothstep(uHall.z - 1., uHall.y - 1., vW.y), open = vOpen;
        vec3 day = uSunColor * lake * (max(dot(n, uSun), 0.) * .28 * mix(.35, 1., open) + .10 + .16 * high) + skyLight(n, vec3(0., 1., 0.), 0.) * (.35 + .65 * open);
        vec3 fires = spotLight(vW, n), col = c * (day + fires * mix(.4, 1., open) * 1.1);
        float roof = smoothstep(.15, -.6, n0.y) * smoothstep(2.5, 11., vW.y) * step(vW.z, -26.); // seen from below: the lake with its cracks
        col += uSunColor * roof * (vec3(.03, .15, .18) * (.35 + 1.1 * cloud) + vec3(.35, .55, .55) * vein * .5);
        // The fire shines into the ice and lights it from inside, amber.
        vec3 glow = vec3(0.); for (int i = 0; i < 2; i++) { vec3 v = uSpot[i].xyz - vW; glow += uSpotColor[i] * uSpot[i].w / (1. + dot(v, v) * .09); } col += glow * vec3(.62, .42, .30) * (.008 + .040 * cloud * cloud * (1. - frost));
        // Smooth ice: every light stands in it as a streak, and the floor mirrors the roof.
        vec3 r = reflect(-view, n); float fres = .05 + .75 * pow(1. - straight, 4.);
        for (int i = 0; i < ${SPOTS}; i++) { vec3 l = uSpot[i].xyz - vW; float d2 = dot(l, l), k = max(dot(r, l * inversesqrt(d2)), 0.); col += uSpotColor[i] * uSpot[i].w * (pow(k, 14.) * .07 + pow(k, 90.) * 1.1) * (.12 + fres) * 1.6 / (1. + d2 * .1) * (1. - frost * .7); }
        col += uSunColor * vec3(.35, .8, .9) * (smoothstep(.2, 1., r.y) * lake * fres * .38 + floor1 * lake * smoothstep(.5, 1., r.y) * .05);
        float heat = smoothstep(6.5, 1.5, distance(vW, uHot.xyz)) * uHot.w; col += vec3(2.2, .42, .05) * heat * (vein * .8 + .25 * cloud) * (.75 + .25 * sin(uTime * 2.3 + vW.x));
        vec3 ro = cameraPosition, rd = -view, air = vec3(0.);
        for (int i = 0; i < 2; i++) { vec3 o = ro - uSpot[i].xyz; float b = dot(rd, o), t = 1. / sqrt(max(dot(o, o) - b * b, .3)); air += uSpotColor[i] * uSpot[i].w * (atan((dist + b) * t) - atan(b * t)) * t; }
        gl_FragColor = vec4(shadeGrade(mix(col, hazeColor(vW), hazeAt(vW)) + air * .0022), 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <dithering_fragment>
      }`,
  });
}

export async function createIceCave(renderer: WebGLRenderer, place: PlaceDef, tier: Tier, pause: () => Promise<void>): Promise<Cave> {
  const group = new Group(), Z = caveZ(place), R = place.inside.caveR, rnd = randomFrom(91), hall = { value: new Vector4(Z, R, CAVE_FLOOR, 0) }, fire = place.inside.fires[0], hot = { value: new Vector4(fire.pos[0], fire.pos[1] + 0.5, fire.pos[2], 1) }; group.name = "cave";
  const picture = rockPicture(renderer, tier === "low" ? 256 : 512); await pause();
  group.add(new Mesh(rockShape(place, CELL[tier]), wallMaterial(picture.texture, hall, hot))); await pause();

  // Pillars at the walls, crystals that keep the daylight, plates on the floor.
  const pieces: Piece[] = [], lamps: Lamp[] = [], cyan = new Color("#6fe8ff"), mint = new Color("#8fffd8"), q = new Quaternion(), Y = new Vector3(0, 1, 0), falls = place.inside.falls!;
  const put = (name: string, x: number, y: number, z: number, turn: number, size: number, tall = size, lean = 0) => pieces.push({ name, at: new Matrix4().compose(new Vector3(x, y, z), q.setFromAxisAngle(Y, turn).multiply(new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), lean)), new Vector3(size, tall, size)) });
  const ring = (deg: number, r: number): [number, number] => { const a = (deg * Math.PI) / 180; return [Math.cos(a) * r, Z + Math.sin(a) * r]; };
  [[-125, 0], [172, 1], [8, 1], [-88, 0], [128, 0], [48, 1]].forEach(([deg, kind], i) => { const [x, z] = ring(deg, R - 1.5), size = 2.5 + rnd() * 0.5; if (deg !== 48) put(`icepillar${kind}`, x, CAVE_FLOOR - 0.5, z, i * 1.7, size, 3.1); }); // at 48 degrees it would hide the waterfall from who comes in
  [[-108, 9.6], [-148, 10.4], [160, 9.8], [25, 10.6], [-15, 11], [112, 10.6]].forEach(([deg, r], i) => {
    const [x, z] = ring(deg, r); for (let k = 0; k < 4; k++) put(`crystal${(i + k) % 3}`, x + (k ? Math.cos(k * 2.1 + i) * 1.0 : 0), CAVE_FLOOR - 0.1, z + (k ? Math.sin(k * 2.1 + i) * 1.0 : 0), k * 2 + i, (k ? 0.8 + rnd() * 0.5 : 1.7 + rnd() * 0.5) * (deg === 25 ? 0.6 : 1));
    lamps.push({ at: new Vector3(x * 0.94, CAVE_FLOOR + 1.6, Z + (z - Z) * 0.94), color: i % 2 ? mint : cyan, power: 2 });
  });
  for (let i = 0; i < 12; i++) { const [x, z] = ring(i * 30 + rnd() * 20, R - 2.6 + rnd()); if (Math.hypot(x - falls.pos[0], z - falls.pos[2]) > 3) put("slab2", x, CAVE_FLOOR - 0.1, z, rnd() * 6, 1 + rnd()); }
  // The way there: crystals beside the path, and light every few metres.
  for (let i = 0; i < 7; i++) { const z = -4.5 - i * 4.3, [cx, cy] = tunnelCentre(place, z), side = i % 2 ? 1 : -1; put(`crystal${i % 3}`, cx + side * 3.1, cy - 3.9, z, i * 2, 1.1 + rnd() * 0.5); put(`crystal${(i + 1) % 3}`, cx + side * 3.9, cy - 3.5, z - 0.9, i, 0.8); lamps.push({ at: new Vector3(cx + side * 2.6, cy - 2.4, z), color: i % 2 ? cyan : mint, power: 1.7 }); }
  const scenery = createScenery(pieces, 1, "ice hall"); group.add(scenery.group);

  // The waterfall: the same shape frozen and flowing.
  const melt = { value: 0 }, own: Material[] = [];
  if (has("waterfall")) for (const m of many("waterfall", 1)) {
    const wet = changed("waterfall", { name: "falls", change(s) {
      s.uniforms.uMelt = melt; const end = "gl_FragColor.rgb = shadeFinish(gl_FragColor.rgb, vW);"; const cut = s.fragmentShader.includes(end) ? end : "gl_FragColor.rgb = shadeFinish(gl_FragColor.rgb, vW)";
      s.vertexShader = s.vertexShader.replace("#include <project_vertex>", "transformed.z += .07 * uMelt * sin(position.y * 5. + uTime * 9. + position.x * 7.);\n#include <project_vertex>").replace("void main() {", "uniform float uMelt;\nvoid main() {");
      s.fragmentShader = s.fragmentShader.replace("void main() {", "uniform float uMelt;\nvoid main() {").replace(cut, `{
        // Water runs down in strands, first a few, then everywhere. Behind it glows the ice.
        float a = texture2D(uNoise, vec2(vW.x * .55 + vW.z * .35, vW.y * .06 + uTime * (.25 + .45 * uMelt))).g, b = texture2D(uNoise, vec2(vW.x * 1.3 - vW.z * .6, vW.y * .12 + uTime * (.4 + .7 * uMelt))).r, run = smoothstep(1. - .75 * uMelt, 1.15 - .75 * uMelt, a * .6 + b * .55) * smoothstep(0., .1, uMelt);
        vec3 foam = vec3(.62, .84, .90) * (uSunColor * .16 + uSky * .6) + spotLight(vW, normalize(vec3(0., .2, 1.))) * .35;
        gl_FragColor.rgb += uSunColor * vec3(.005, .030, .036) + vec3(1.2, .30, .04) * uMelt * (1. - uMelt) * smoothstep(3., -5., vW.y) * .5;
        gl_FragColor.rgb = mix(gl_FragColor.rgb, foam * (.55 + .7 * b), run * .9);
      }
      ${cut}`);
    } });
    if (wet) { own.push(wet); m.material = wet; }
    const [x, y, z] = falls.pos, away = new Vector3(-x, 0, Z - z).normalize(); m.setMatrixAt(0, new Matrix4().compose(new Vector3(x - away.x * 0.9, y - 0.3, z - away.z * 0.9), new Quaternion().setFromUnitVectors(new Vector3(0, 0, 1), away), new Vector3(1.9, 2.5, 1.6))); m.frustumCulled = false; group.add(m);
  }

  // The flood: it runs over the floor from the foot of the falls, and leaves a pool.
  const flood = { value: new Vector4(falls.pos[0], falls.pos[2], 0, 0) };
  const water = new Mesh(new CircleGeometry(R - 0.6, 48).rotateX(-Math.PI / 2), new ShaderMaterial({
    uniforms: { ...look, uFlood: flood }, transparent: true, depthWrite: false, dithering: true,
    vertexShader: "varying vec3 vW; void main() { vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }",
    fragmentShader: `#define SHADE_FRAGMENT
      #include <common>
      #include <dithering_pars_fragment>
      ${SHADE} varying vec3 vW; uniform vec4 uFlood; // xy the foot, z how far it runs in metres, w how much water is there
      void main() {
        vec2 off = vW.xz - uFlood.xy; float d = length(off); vec4 a = texture2D(uNoise, vW.xz * .11 + off / max(d, .1) * -uTime * .10), b = texture2D(uNoise, vW.zx * .21 - uTime * .02); float edge = uFlood.z - d + (a.r - .5) * 2.2; if (edge < 0.) discard;
        vec3 view = normalize(cameraPosition - vW), n = normalize(vec3((a.g - .5) * .35, 1., (b.r - .5) * .35)), r = reflect(-view, n); float fres = .06 + .94 * pow(1. - max(dot(n, view), 0.), 4.);
        vec3 c = vec3(.004, .085, .125) * (.6 + uSunColor * .16) + uSunColor * vec3(.35, .8, .9) * smoothstep(.1, 1., r.y) * fres * .5 + spotLight(vW, n) * vec3(.05, .22, .26);
        for (int i = 0; i < ${SPOTS}; i++) { vec3 q = uSpot[i].xyz - vW; float along = max(dot(r, q), 0.), d2 = max(dot(q, q) - along * along, 0.); c += uSpotColor[i] * min(uSpot[i].w, 16.) * exp(-d2 * .9) * .30 * (.25 + fres); }
        c += uSunColor * vec3(.10, .26, .28) * pow(smoothstep(.45, .95, b.b * .6 + a.b * .6), 3.) * .5; float foam = smoothstep(1.3, .1, edge) * smoothstep(.3, .6, a.g) + smoothstep(2.6, .6, d) * smoothstep(.35, .7, b.g); c = mix(c, vec3(.60, .82, .88) * (.35 + uSunColor * .2), clamp(foam, 0., 1.) * .85);
        gl_FragColor = vec4(shadeFinish(c, vW), smoothstep(0., .5, edge) * mix(.80, .95, fres) * uFlood.w);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <dithering_fragment>
      }`,
  }));
  water.position.set(0, CAVE_FLOOR + 0.12, Z); water.renderOrder = 1; group.add(water);

  // Shafts of daylight from the roof: soft cones, all in one mesh. One falls on the waterfall and shows it.
  const cone = (x: number, z: number, top: number, foot: number, high: number) => { const g = new CylinderGeometry(top, foot, high, 18, 1, true); g.translate(x, CAVE_FLOOR + high / 2, z); return g; };
  const cones = [cone(-4.5, Z - 3, 1.2, 2.6, 17), cone(-9.5, Z + 3.5, 0.8, 1.9, 13), cone(falls.pos[0] - 0.7, falls.pos[2] + 1.2, 1.3, 2.4, 15), cone(-1, Z + 7, 0.6, 1.5, 15)], beams = new Mesh(mergeGeometries(cones), new ShaderMaterial({
    uniforms: look, transparent: true, depthWrite: false, blending: AdditiveBlending, side: DoubleSide,
    vertexShader: "varying vec3 vW, vN; varying float vH; void main() { vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; vN = normalize(normal); vH = uv.y; gl_Position = projectionMatrix * viewMatrix * w; }",
    fragmentShader: `#define SHADE_FRAGMENT
      ${SHADE} varying vec3 vW, vN; varying float vH;
      void main() { vec3 view = normalize(cameraPosition - vW); float face = abs(dot(normalize(vN.xz), normalize(view.xz))), k = pow(face, 3.) * smoothstep(0., .25, vH) * smoothstep(1., .8, vH) * (.55 + .7 * texture2D(uNoise, vec2(vW.x * .12 + vW.z * .12, vW.y * .03 - uTime * .02)).r) * (.4 + .6 * vH);
        gl_FragColor = vec4(shadeGrade(uSunColor * vec3(.30, .85, 1.) * k * ${tier === "low" ? ".018" : ".075"} * smoothstep(1., 5., distance(vW, cameraPosition))), 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  })); for (const g of cones) g.dispose(); beams.renderOrder = 3; group.add(beams);

  const v = new Vector3(), sorted = [...lamps], score = new Map<Lamp, number>(); let old = 0;
  return {
    group,
    lamps(eye, ahead) { for (const l of lamps) { const d = v.copy(l.at).sub(eye).length(); score.set(l, (1 - Math.min(1, d / 26)) * (0.45 + 0.55 * Math.max(-0.4, v.dot(ahead) / d))); } return sorted.sort((a, b) => score.get(b)! - score.get(a)!); },
    update(state: LevelState) {
      const f = state.fires[0], dt = Math.min(0.1, Math.max(0, look.uTime.value - old)); old = look.uTime.value;
      hot.value.w += ((f ? Math.min(1, f.size / 4) : 0) - hot.value.w) * 0.04; melt.value += ((state.falls ?? 0) - melt.value) * (1 - Math.exp(-8 * dt));
      const on = state.falls === 1, to = on ? 2 * R : 0; flood.value.z = on ? flood.value.z + (to - flood.value.z) * (1 - Math.exp(-1.6 * dt)) : 0; flood.value.w = on ? Math.min(1, flood.value.w + dt * 3) : 0; water.visible = on;
    },
    dispose() { picture.dispose(); scenery.dispose(); for (const o of own) o.dispose(); group.traverse((o) => { const m = o as Mesh; if (m.geometry && (m.material as ShaderMaterial).isShaderMaterial) { m.geometry.dispose(); (m.material as ShaderMaterial).dispose(); } }); },
  };
}
