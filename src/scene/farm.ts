/** Glass of the palm house on the vegetable planet, seen from outside and from inside. */
import { CircleGeometry, Matrix4, Mesh, ShaderMaterial, Vector2, Vector3, type Texture } from "three";
import type { Change } from "./models.ts";
import { look, SHADE } from "./shade.ts";

/**
 * A pane is not see-through, so nothing has to be sorted and it costs one layer. The leaves behind it are painted on it.
 * The sky lies on top: more of it at a flat angle, and the sun flashes from pane to pane.
 * All colours are linear. Needs SHADE (uNoise) before it.
 *   n, v, up, sun   unit length, in the space of the world
 *   at              a place on the glass, about 1.5 units per metre
 * Gives the light of the mirror (rgb) and how much of the paint it hides (a).
 */
export const PANE = /* glsl */ `
vec4 paneSky(vec3 n, vec3 v, vec3 up, vec3 sun, vec3 sunColor, vec2 at, float dist) {
  // Old glass is a little wavy. Far away the waves are too small to see.
  vec4 wave = textureLod(uNoise, at * .11, clamp(log2(dist * .3), 1., 5.)); n = normalize(n + (vec3(wave.r, wave.g, wave.b) - .5) * .16);
  float nv = clamp(dot(n, v), 0., 1.), f = 1. - nv, much = .13 + .77 * f * f * f; vec3 r = reflect(-v, n); float h = dot(r, up);
  vec3 sky = mix(vec3(.55, .82, .98), vec3(.045, .22, .78), smoothstep(.0, .75, h)); vec3 side = r - up * h;
  float cloud = textureLod(uNoise, (side.xz + side.yx * .4) / (max(h, 0.) + .35) * .16, 2.).r; sky = mix(sky, vec3(1.05, 1.08, 1.1), smoothstep(.50, .66, cloud) * smoothstep(.0, .3, h) * .85);
  sky = mix(vec3(.05, .10, .035), sky, smoothstep(-.12, .06, h));
  float spot = max(dot(r, sun), 0.); spot *= spot; spot *= spot; spot *= spot; float wide = spot; spot *= spot; spot *= spot; spot *= spot;
  return vec4(sky * much + sunColor * (spot * 1.1 + wide * .05), much);
}`;

/** For packs with panes: the flag z is 0.3, and the gloss of the picture says what is glass and what is an iron bar. */
export function glazed(s: Parameters<Change["change"]>[0]): void {
  s.fragmentShader = s.fragmentShader
    .replace("varying vec4 vFlag; uniform vec2 uGlow;", `varying vec4 vFlag; uniform vec2 uGlow;\n${PANE}`)
    .replace("directLight.direction = normalize(", `
      if (vFlag.z > .2 && vFlag.z < .45) {
        vec3 toEye = normalize(cameraPosition - vW); float glass = smoothstep(.68, .86, tex.a);
        vec4 pane = paneSky(wN, toEye, wUp, vSun, vSunC, vMapUv * 16., length(vViewPosition)) * glass;
        // Plants inside have light around them, also where the wall is in the shade.
        totalEmissiveRadiance += pane.rgb + diffuseColor.rgb * glass * (.22 * (1. - pane.a));
        material.diffuseColor *= 1. - pane.a;
        #ifdef STANDARD
          material.diffuseContribution = material.diffuseColor; material.specularColor = mix(material.specularColor, vec3(0.), glass); material.specularColorBlended = mix(material.specularColorBlended, vec3(0.), glass); material.specularF90 *= 1. - glass;
        #endif
      }
      directLight.direction = normalize(`);
}

// ---------------------------------------------------------------- the hall inside

/** The sky over the hall, in linear light. Deep blue, because the fire must be the brightest thing before it. Needs SHADE (uNoise) before it. For the open roof draw the same sky behind the petals. */
export const HALL_SKY = /* glsl */ `
vec3 hallSky(vec3 d, vec3 sun, vec3 sunColor) {
  float h = max(d.y, 0.); vec3 sky = mix(vec3(.060, .235, .56), vec3(.018, .105, .46), smoothstep(.0, .7, h));
  float cloud = textureLod(uNoise, d.xz / (h + .35) * .14 + .3, 1.).r; sky = mix(sky, vec3(.40, .56, .78), smoothstep(.52, .70, cloud) * smoothstep(.06, .45, h) * .8);
  float spot = max(dot(d, sun), 0.); spot *= spot; spot *= spot; spot *= spot; spot *= spot; return sky + sunColor * (spot * .10 + spot * spot * spot * .5);
}`;

/** For the pack `glasshall`: where a pane shows no leaf and no bar, the sky is seen through it. Neighbouring panes show one sky. */
export function throughPane(s: Parameters<Change["change"]>[0]): void {
  s.fragmentShader = s.fragmentShader
    .replace("varying vec4 vFlag; uniform vec2 uGlow;", `varying vec4 vFlag; uniform vec2 uGlow;\n${HALL_SKY}`)
    .replace("directLight.direction = normalize(", `
      if (vFlag.z > .2 && vFlag.z < .45) {
        float open = smoothstep(.70, .90, tex.a); totalEmissiveRadiance += hallSky(normalize(vW - cameraPosition), vSun, vSunC) * open + diffuseColor.rgb * (.20 * (1. - open)); material.diffuseColor *= 1. - open;
        #ifdef STANDARD
          material.diffuseContribution = material.diffuseColor; material.specularColor *= 1. - open; material.specularColorBlended *= 1. - open; material.specularF90 *= 1. - open;
        #endif
      }
      directLight.direction = normalize(`);
}

const rad = Math.PI / 180;
/** Metres: the panes stand so far from the middle, and the petals turn so high over the floor. `OPEN`: the angle of the open flower. The same numbers stand in art/glasshall.py. */
export const HALL = { wall: 13.9 * Math.cos(15 * rad), eave: 6.6, open: 62 * rad, sides: 12, heap: [0, -8] as const, barrel: [-7, -1] as const, floor: 28.4 };
export type HallPiece = { name: string; at: Matrix4 };
const stand = (name: string, x: number, z: number, turn = 0, size = 1, y = 0): HallPiece => ({ name, at: new Matrix4().makeRotationY(turn * rad).scale(new Vector3(size, size, size)).setPosition(x, y, z) });
/** Petal `i` of 12. `open` 0 shut to 1 the open flower. */
export function hallPetal(i: number, open: number, out = new Matrix4()): Matrix4 {
  const a = (30 * i + 15) * rad; return out.makeRotationY(a).multiply(tip.makeRotationX(HALL.open * open)).setPosition(Math.sin(a) * HALL.wall, HALL.eave, Math.cos(a) * HALL.wall);
}
const tip = new Matrix4();
/** Everything in the hall that never moves. The origin is the floor in the middle, the heap lies toward -z. Petals, carrots, the mole, the stream and the drop belong to the scene. */
export function hallPlaces(): HallPiece[] {
  const [bx, bz] = HALL.barrel, out: HallPiece[] = [];
  for (let i = 0; i < 12; i++) {
    out.push(stand(i > 3 && i < 8 ? "hallwall0" : "hallwall1", 0, 0, 30 * i + 15), stand("hallcolumn", 0, 0, 30 * i));
    // Nothing hangs right behind the fire.
    if (i % 2 === 0 && i !== 6) out.push(stand(`hangpot${(i / 2) % 2}`, Math.sin(30 * i * rad) * 11.8, Math.cos(30 * i * rad) * 11.8, 40 * i, 1, 5.55));
  }
  out.push(stand("heap", ...HALL.heap), stand("tomatorack", 9.3, -2, -40), stand("pottingtable", 9.9, 2.6, -80), stand("potstack", -9.6, -3.6, 35), stand("rainbarrel", bx, bz, 25), stand("barrelwater", bx, bz), stand("waterrun", bx, bz), stand("waterstream", bx, bz),
    stand("wheelbarrow", 6.6, -0.9, 150), stand("can", -8.3, 0.7, 70));
  for (const [x, z, a] of [[-3.4, -2.6, 0], [4.6, -1.9, 70], [-8.4, 5.2, 140], [8.2, 6.6, 200], [1.4, 9.6, 260], [-4.6, 8.8, 320]]) out.push(stand("leafscatter", x, z, a));
  return out;
}

/**
 * The floor: warm tiles, sun that falls through the roof with the shadows of its ribs, earth from the heap, and a wet place at the barrel. One draw call, three texture reads.
 * `picture`: glasshall-floor.webp (red sun, green earth, blue open sky). Lay the mesh at y 0 in the middle of the hall, and raise `uOpen` with the petals.
 */
export function createHallFloor(picture: Texture): Mesh<CircleGeometry, ShaderMaterial> {
  picture.flipY = false; picture.needsUpdate = true;
  const material = new ShaderMaterial({
    uniforms: { ...look, uFloor: { value: picture }, uOpen: { value: 0 }, uBarrel: { value: new Vector2(...HALL.barrel) } }, dithering: true,
    vertexShader: "varying vec3 vW; varying vec2 vP; void main() { vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; vP = position.xz; gl_Position = projectionMatrix * viewMatrix * w; }",
    fragmentShader: /* glsl */ `#define SHADE_FRAGMENT
      #include <common>
      #include <dithering_pars_fragment>
      ${SHADE} ${HALL_SKY} varying vec3 vW; varying vec2 vP; uniform sampler2D uFloor; uniform float uOpen; uniform vec2 uBarrel;
      void main() {
        vec3 on = texture2D(uFloor, vP / ${HALL.floor.toFixed(1)} + .5).rgb, up = vec3(0., 1., 0.), v = normalize(cameraPosition - vW); vec4 n = texture2D(uNoise, vP * .17), fine = texture2D(uNoise, vP * .71 + .4);
        // Tiles of 1.1 m, laid across. Each has its own tone, but all are near to each other: the floor is calm.
        vec2 t = mat2(.7071, -.7071, .7071, .7071) * vP / 1.1, id = floor(t), q = abs(fract(t) - .5); float edge = .5 - max(q.x, q.y), wide = length(fwidth(t)), tone = shHash(vec3(id, 5.));
        float joint = (1. - smoothstep(.016, .016 + max(wide, .02), edge)) * smoothstep(.5, .12, wide), worn = smoothstep(.10, .0, edge) * .5;
        vec3 c = mix(vec3(.43, .185, .078), vec3(.54, .255, .115), tone); c = mix(c, vec3(.60, .33, .165), smoothstep(.45, .75, n.r) * .5); c *= .88 + .24 * fine.g; c *= 1. - .16 * worn; c = mix(c, vec3(.17, .080, .042), joint * .5);
        float earth = smoothstep(.34, .66, on.g + (fine.g - .5) * .7 + (n.g - .5) * .3); c = mix(c, mix(vec3(.075, .036, .018), vec3(.155, .080, .040), fine.r), earth);
        float pool = length(vP - uBarrel - vec2(.35, .75)) + (n.r - .5) * 2.4 + (n.g - .5) * .6, wet = smoothstep(2.5, 1.6, pool), water = smoothstep(1.55, 1.05, pool); c *= 1. - .48 * wet;
        float sun = mix(.26 + .74 * on.r, smoothstep(.45, .9, on.b), uOpen * .85); vec3 light = uSunColor * (uSun.y * sun * RECIPROCAL_PI) + skyLight(up, up, 0.) * (.30 + .52 * on.b); c = c * light + c * spotLight(vW, up);
        // Water on the tiles mirrors the blue roof, and rings run out from the drops.
        float far = length(vP - uBarrel - vec2(.35, 1.0)), ring = sin(far * 17. - uTime * 5.) * smoothstep(1.4, .1, far) * water; vec3 m = reflect(-v, normalize(up + vec3((n.r - .5) * .10 + ring * .10, 0., (n.g - .5) * .10 + ring * .06))); float f = 1. - max(v.y, 0.); f = .10 + .90 * f * f * f;
        c = mix(c, hallSky(m, uSun, uSunColor) * vec3(.6, 1.35, 1.2) + vec3(.01, .16, .18), clamp(f * wet, 0., .2) + water * (.22 + .5 * f)); c += vec3(.55, .8, .9) * max(ring, 0.) * .5;
        gl_FragColor = vec4(shadeFinish(c, vW), 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <dithering_fragment>
      }`,
  });
  const mesh = new Mesh(new CircleGeometry(12.9, 36).rotateX(-Math.PI / 2), material); mesh.name = "hallfloor"; mesh.renderOrder = 1; return mesh;
}
