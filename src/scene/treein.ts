/** The round room inside the mirror ball of the last planet: silver tiles on ten petals, the floor, and the mirrors with the false flames. The shapes come from art/treein.py (pack `treein`). */
import { CircleGeometry, DynamicDrawUsage, Group, InstancedBufferAttribute, InstancedMesh, Matrix4, Mesh, MeshLambertMaterial, PlaneGeometry, Quaternion, ShaderMaterial, Vector3 } from "three";
import type { Tier } from "../contract.ts";
import { changedMaterial, geometryOf, instanced } from "./models.ts";
import { finish, look, SHADE } from "./shade.ts";
import { COOL_FLAME } from "./tree.ts";

const rad = Math.PI / 180;
/** Metres. `middle`: height of the middle of the ball over the floor. `foot`: distance of the hinges from the middle of the floor. `open`: angle of the open flower. The same numbers stand in art/treein.py. */
export const BALLROOM = { middle: 5.2, radius: 14.6, petals: 10, foot: 13.642, open: 70 * rad, low: Math.asin(-5.2 / 14.6), top: 84 * rad };

const tip = new Matrix4();
/** Petal `i` around the middle of the floor. `open` 0 to 1, `turn` in radians: the ball turns, the floor does not. */
export function petalAt(i: number, open: number, turn = 0, out = new Matrix4()): Matrix4 {
  const a = (i / BALLROOM.petals) * Math.PI * 2 + turn; return out.makeRotationY(a).multiply(tip.makeRotationX(BALLROOM.open * open)).setPosition(Math.sin(a) * BALLROOM.foot, 0, Math.cos(a) * BALLROOM.foot);
}
/** The tiles of one petal, in the space of the petal. */
function tilesOfPetal(): Matrix4[] {
  const { middle, radius, petals, foot, low, top } = BALLROOM, rows = 15, step = (top - low) / rows, out: Matrix4[] = [], n = new Vector3(), side = new Vector3(), up = new Vector3();
  for (let k = 0; k < rows; k++) {
    const h = low + (k + 0.5) * step, wide = (2 * Math.PI * radius * Math.cos(h + step * 0.3)) / petals - 0.24, m = Math.max(1, Math.round(wide / 1.8));
    for (let i = 0; i < m; i++) {
      const a = ((i + 0.5) / m - 0.5) * (wide / (radius * Math.cos(h + step * 0.3))); n.set(-Math.sin(a) * Math.cos(h), -Math.sin(h), -Math.cos(a) * Math.cos(h)); side.set(-Math.cos(a), 0, Math.sin(a)); up.crossVectors(n, side);
      out.push(new Matrix4().makeBasis(side, up, n).scale(new Vector3(wide / m, step * radius * 0.985, 1)).setPosition(-n.x * radius, -n.y * radius + middle, -n.z * radius - foot));
    }
  }
  return out;
}

export type BallRoom = { group: Group; /** open: the flower, 0 to 1. light: the tiles light up from the floor to the top, 0 to 1. turn: radians that the ball has turned. */ set(open: number, light: number, turn?: number): void; dispose(): void };
/** Wall and floor: three draw calls. The origin is the middle of the floor. */
export function createBallRoom(tier: Tier): BallRoom {
  const group = new Group(), N = BALLROOM.petals, places = tilesOfPetal(), uLight = { value: 0 }, petal = instanced("petal", N)[0]; group.name = "ball room";
  // Silver without a mirror: each tile hangs a little crooked and shows another part of a drawn room, dusky below and pale above. The fires warm it as they warm all things.
  const silver = changedMaterial("tile", { name: "silver tiles", change(s) {
    s.uniforms.uTiles = uLight; s.vertexShader = s.vertexShader.replace("void main() {", "varying vec3 vTile; varying vec2 vSeat;\nvoid main() { vSeat = position.xy * 2.; vec3 seat = instanceMatrix[3].xyz; float id = float(gl_InstanceID); vTile = vec3(fract(id * .61803), fract(id * .75488), seat.y);");
    s.fragmentShader = s.fragmentShader.replace("void main() {", "varying vec3 vTile; varying vec2 vSeat; uniform float uTiles;\nvoid main() {").replace("#include <lights_fragment_begin>", `{
      vec3 toEye = normalize(cameraPosition - vW), /* The form, not the picture: a packed picture shows its blocks in a mirror. */ n0 = transformNormalByInverseViewMatrix(normalize(vNormal), viewMatrix), n = normalize(n0 + (vec3(vTile.x, vTile.y, fract(vTile.x * 7.)) - .5) * .30), r = reflect(-toEye, n);
      vec3 room = mix(vec3(.10, .055, .17), vec3(.22, .24, .46), smoothstep(-.35, .75, r.y)); room = mix(room, vec3(.60, .68, .98), smoothstep(.10, .0, abs(r.y - .30 - .25 * r.x)) * .55);
      float flash = max(dot(r, normalize(vec3(sin(vTile.x * 6.28), .35 + vTile.y, cos(vTile.x * 6.28)))), 0.); flash *= flash; flash *= flash; flash *= flash; flash *= flash; room += vec3(1.1, 1.15, 1.4) * flash * flash;
      // Dark ceiling: only the lamps and a breath of the fire reach it. Down at the wall the silver holds the color of the fire.
      room *= mix(.95, .30, smoothstep(1., 11., vW.y + 5.5)); vec3 warm = spotLight(vW, n), kept = min(warm, vec3(2.2)); room = room * (1. + kept * .5) + kept * (.24 + .22 * vTile.y);
      float on = smoothstep(0., .22, uTiles * 1.4 - vTile.z * .055 - vTile.y * .10); vec3 hue = vTile.x < .5 ? vec3(1.25, .82, .36) : vTile.x < .78 ? vec3(1.2, .48, .78) : vec3(1.0, 1.05, 1.3); float heart = max(0., 1. - .62 * dot(vSeat, vSeat)); room = mix(room, hue * (.34 + 1.15 * heart) * (.85 + .15 * sin(uTime * (2. + 3. * vTile.y) + vTile.x * 40.)) + room * .6, on);
      totalEmissiveRadiance += room * (.35 + .65 * diffuseColor.b); diffuseColor.rgb *= .30;
      #ifdef STANDARD
        material.diffuseContribution = diffuseColor.rgb; material.specularColor *= .3; material.specularColorBlended *= .3;
      #endif
      material.diffuseColor = diffuseColor.rgb;
    }
    #include <lights_fragment_begin>`);
  } });
  const tiles = new InstancedMesh(geometryOf("tile"), silver, places.length * N); tiles.name = "silver tiles"; for (const m of [petal, tiles]) { m.frustumCulled = false; m.instanceMatrix.setUsage(DynamicDrawUsage); group.add(m); }
  // The floor: rings of violet stone, polished and calm. What stands on it throws its light there.
  const stone = finish(new MeshLambertMaterial({ color: "#ffffff" }), { rim: 0, extra: { name: "ball floor", change(s) {
    s.uniforms.uTiles = uLight; s.vertexShader = s.vertexShader.replace("void main() {", "varying vec2 vFloor;\nvoid main() { vFloor = position.xz;");
    s.fragmentShader = s.fragmentShader.replace("void main() {", "varying vec2 vFloor; uniform float uTiles;\nvoid main() {").replace("#include <map_fragment>", `
      float far = length(vFloor), at = far / 1.7, ring = floor(at), many = max(1., floor(6.2832 * (ring + .5))), turn = (atan(vFloor.y, vFloor.x) / 6.2832 + .5) * many, wide = fwidth(at) + .012; vec2 q = vec2(.5 - abs(fract(turn) - .5), .5 - abs(fract(at) - .5));
      float joint = 1. - smoothstep(0., wide, min(q.y, ring < 1. ? 1. : q.x * 6.2832 * at / many) - .012), tone = shHash(vec3(ring, floor(turn), 3.));
      diffuseColor.rgb = mix(vec3(.105, .080, .21), vec3(.17, .135, .32), tone); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.42, .30, .14), joint * .55);`)
      .replace("#include <emissivemap_fragment>", `{ vec3 eye = normalize(cameraPosition - vW); float f = 1. - max(eye.y, 0.); /* Polished: the fire lies on it as a long warm shine toward the eye. */ vec3 shine = spotLight(vW, normalize(reflect(-eye, vec3(0., 1., 0.)) + vec3(0., .35, 0.))); totalEmissiveRadiance += (mix(vec3(.018, .014, .05), vec3(.13, .12, .30), f * f * f) + vec3(.34, .20, .16) * uTiles + min(shine, vec3(2.)) * vec3(.30, .22, .20) * (.35 + f)) * (.75 + .5 * tone); }`);
  } } });
  const floor = new Mesh(new CircleGeometry(BALLROOM.foot + 0.2, tier === "low" ? 40 : 60).rotateX(-Math.PI / 2), stone); floor.name = "ball floor"; group.add(floor);
  const p = new Matrix4(), m = new Matrix4(); let was = [-1, 0];
  const room: BallRoom = {
    group,
    set(open, light, turn = 0) {
      uLight.value = light; if (open === was[0] && turn === was[1]) return; was = [open, turn];
      for (let i = 0; i < N; i++) { petalAt(i, open, turn, p); petal.setMatrixAt(i, p); places.forEach((t, k) => tiles.setMatrixAt(i * places.length + k, m.multiplyMatrices(p, t))); }
      petal.instanceMatrix.needsUpdate = tiles.instanceMatrix.needsUpdate = true;
    },
    dispose() { silver.dispose(); tiles.dispose(); petal.dispose(); floor.geometry.dispose(); stone.dispose(); },
  };
  room.set(0, 0); return room;
}

/**
 * Tall mirrors that show the false flames inside. One draw call, no blending. They stand on the floor and look to the middle.
 *   put(i, angle, far)   angle in radians, 0 is toward -z. far: metres from the middle.
 *   set(i, on, wash)     as in `createMirrors`: how strong the flame is, and the water that runs down (at 1 the glass is empty).
 */
export function createWallMirrors(count: number): { mesh: InstancedMesh; put(i: number, angle: number, far: number): void; set(i: number, on: number, wash?: number): void; dispose(): void } {
  const g = new PlaneGeometry(4.2, 6.4).translate(0, 3.15, 0), state = new InstancedBufferAttribute(new Float32Array(count * 3), 3); state.setUsage(DynamicDrawUsage); g.setAttribute("aState", state);
  const material = new ShaderMaterial({ uniforms: { ...look }, dithering: true,
    vertexShader: "attribute vec3 aState; varying vec2 vP; varying vec3 vW, vState; varying vec3 vN; void main() { vec4 w = modelMatrix * instanceMatrix * vec4(position, 1.); vW = w.xyz; vN = normalize((modelMatrix * instanceMatrix * vec4(0., 0., 1., 0.)).xyz); vP = uv * 2. - 1.; vState = aState; gl_Position = projectionMatrix * viewMatrix * w; }",
    fragmentShader: /* glsl */ `#define SHADE_FRAGMENT
      #include <common>
      #include <dithering_pars_fragment>
      ${SHADE} ${COOL_FLAME} varying vec2 vP; varying vec3 vW, vN, vState;
      void main() {
        // An arch with a round top. d: distance to its edge in metres, inside over 0.
        vec2 m = vP * vec2(2.1, 3.2); float d = m.y > 1.1 ? 2.1 - length(m - vec2(0., 1.1)) : min(2.1 - abs(m.x), m.y + 3.2); if (d < 0.) discard;
        vec3 eye = normalize(cameraPosition - vW); float seed = vState.z, wash = vState.y, line = texture2D(uNoise, vec2(vP.x * .3 + seed, .3)).r, gone = wash <= 0. ? 0. : smoothstep(-.10, .10, vP.y - 1.25 + 2.7 * wash + (line - .5) * .9), cord = (texture2D(uNoise, vec2(vP.x * 1.4 + seed, vP.y * .16 + uTime * .22)).g - .5) * gone * (1. - smoothstep(1.2, 1.7, wash)); vec2 p = vP; p.x += cord * .22;
        vec3 c = mix(vec3(.13, .13, .36), vec3(.022, .026, .10), smoothstep(-.6, .7, p.y)); float rim = -.70 + .03 * sin(p.x * 5. + seed * 20.), deep = rim - p.y; c = mix(c, mix(vec3(.66, .74, 1.02), vec3(.26, .30, .62), smoothstep(.0, .3, deep)), smoothstep(-.03, .03, deep));
        float e, on = vState.x * (1. - gone); vec4 flame = coolFlame((p - vec2(0., -.74)) / vec2(.86, 1.42 * (.55 + .45 * vState.x)), seed, e); c += vec3(.12, .18, .34) * on * exp(-dot(p - vec2(0., -.2), p - vec2(0., -.2)) * 2.); c = mix(c, flame.rgb, flame.a * on); c += vec3(.75, .85, 1.1) * max(cord, 0.) * 1.6;
        // Streaks of light slide over the glass when the eye moves: this is glass, not fire.
        float slide = m.x + m.y * .55 + dot(eye, normalize(cross(vec3(0., 1., 0.), vN))) * 5.; c += vec3(.26, .30, .48) * (smoothstep(.42, .30, abs(fract(slide * .22) - .5) * 3.) * .30 + smoothstep(.10, .06, abs(fract(slide * .22 + .2) - .5)) * .20);
        // A frame of cool silver, round like a rope.
        float f = d / .24; if (f < 1.) { vec2 o = m.y > 1.1 ? normalize(m - vec2(0., 1.1)) : (2.1 - abs(m.x) < m.y + 3.2 ? vec2(sign(m.x), 0.) : vec2(0., -1.)); vec3 side = normalize(cross(vec3(0., 1., 0.), vN)), n = normalize(vN * sqrt(max(0., 1. - (1. - 2. * f) * (1. - 2. * f)) + .02) + (side * o.x + vec3(0., 1., 0.) * o.y) * (1. - 2. * f)); vec3 r = reflect(-eye, n); c = mix(vec3(.10, .10, .22), vec3(.72, .78, 1.0), smoothstep(-.3, .8, r.y)) + min(spotLight(vW, n), vec3(1.)) * .5; c += vec3(.9) * pow(max(dot(r, normalize(vec3(.3, .8, .5))), 0.), 24.); } else c *= smoothstep(.9, 2., f) * .4 + .6;
        gl_FragColor = vec4(shadeFinish(c, vW), 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <dithering_fragment>
      }` });
  const mesh = new InstancedMesh(g, material, count), m = new Matrix4(), q = new Quaternion(), up = new Vector3(0, 1, 0), at = new Vector3(), one = new Vector3(1, 1, 1); mesh.name = "wall mirrors"; mesh.frustumCulled = false;
  for (let i = 0; i < count; i++) { state.setXYZ(i, 1, 0, i * 0.37 + 0.15); mesh.setMatrixAt(i, m.makeScale(0, 0, 0)); }
  return {
    mesh, put(i, angle, far) { mesh.setMatrixAt(i, m.compose(at.set(Math.sin(angle) * far, 0, -Math.cos(angle) * far), q.setFromAxisAngle(up, -angle), one)); mesh.instanceMatrix.needsUpdate = true; },
    set(i, on, wash = 0) { state.setX(i, on); state.setY(i, wash); state.needsUpdate = true; }, dispose() { g.dispose(); material.dispose(); mesh.dispose(); },
  };
}
