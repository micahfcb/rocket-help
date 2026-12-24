/** The hero: poses the rocket model, its warm window, and its shadow on the ground. */
import { BackSide, Color, Group, Matrix4, Quaternion, ShaderMaterial, Vector3, Vector4, type Material, type Mesh, type Object3D } from "three";
import type { Jet, LevelState, RocketId } from "../contract.ts";
import { groundUniforms } from "./globe/ground.ts";
import { changed, poseRocket, thing } from "./kit.ts";
import type { Finish } from "./shade.ts";

/** How far the nose is lifted when flying along the ground, in radians. It shows the engine and the legs. */
export const LIFT = 0.3;

/** Where the dents come, one per lost heart, on the sides that the player sees: place on the body, and size. */
const DENTS: [number, number, number, number][] = [[0.3, 0.2, 0.32, 0.44], [-0.34, -0.16, 0.26, 0.4], [0.24, -0.36, -0.3, 0.42], [-0.2, 0.46, 0.24, 0.32]];
const dents = { value: DENTS.map(() => new Vector4(0, 0, 0, 0)) };
/** Green slime of the garden hose, or honey, 0 to 1. Water takes it off from the nose down. */
const slime = { value: 0 }, amber = { value: 0 };
/** Before gold a cream rocket gets lost. There its outline is cool, and the rocket itself a little brighter than the place: xyz colour of the light on its edge, w how strong, 0 to 1. */
const cool = { value: new Vector4(0, 0, 0, 0) };
/** Dents are pressed into the metal and black with soot. */
const beaten: NonNullable<Finish["extra"]> = {
  name: "dents",
  change(s) {
    s.uniforms.uDent = dents; s.uniforms.uSlime = slime; s.uniforms.uAmber = amber; s.uniforms.uCool = cool;
    s.vertexShader = s.vertexShader.replace("void main() {", "uniform vec4 uDent[4]; uniform float uSlime; varying float vDent; varying vec3 vBody;\nvoid main() { vBody = position;").replace("#include <begin_vertex>", `#include <begin_vertex>
      vDent = 0.; for (int i = 0; i < 4; i++) { float r = uDent[i].w; if (r > .01) { float k = smoothstep(r, r * .15, distance(position, uDent[i].xyz)); vDent = max(vDent, k); transformed -= vec3(position.x, 0., position.z) * .52 * k; } }
      if (uSlime > .001) transformed += normal * .05 * uSlime * (.6 + .4 * sin(position.y * 9. + position.x * 7.));`);
    s.fragmentShader = s.fragmentShader.replace("void main() {", "varying float vDent; varying vec3 vBody; uniform float uSlime, uAmber; uniform vec4 uCool;\nvoid main() {")
      .replace("gl_FragColor.rgb = shadeFinish(gl_FragColor.rgb, vW);", `if (uCool.w > 0.) { float turned = 1. - abs(dot(normal, normalize(vViewPosition))); gl_FragColor.rgb = mix(gl_FragColor.rgb * mix(vec3(1.), vec3(1.10, 1.20, 1.34), uCool.w), uCool.rgb * (.55 + .45 * clamp(dot(wN, wUp) + .6, 0., 1.)), uCool.w * smoothstep(.22, .70, turned)); }
        gl_FragColor.rgb = shadeFinish(gl_FragColor.rgb, vW);`).replace("float lamp = vFlag.y;", `float lamp = vFlag.y * (1. - vDent); diffuseColor.rgb *= mix(vec3(1.), vec3(.07, .06, .07), smoothstep(.12, .8, vDent + (tex.g - .5) * .25));
      if (uSlime > .001) { vec3 q = vBody; q.y += .10 * sin(q.x * 9. + q.z * 7.); float lump = sin(q.x * 8. + 2.1 * sin(q.y * 5.)) * sin(q.z * 9. + 1.7 * sin(q.x * 6.)) + .55 * sin(q.y * 6. + q.x * 4.), lie = smoothstep(.12, .0, lump * .5 + .62 - uSlime * 1.25 + q.y * .25); diffuseColor.rgb = mix(diffuseColor.rgb, mix(mix(vec3(.10, .30, .02), vec3(.42, .14, .01), uAmber), mix(vec3(.42, .85, .06), vec3(1., .62, .08), uAmber), smoothstep(-.6, .5, sin(q.y * 13. + q.x * 9.) * .4 + lump * .5)), lie); }`);
  },
};

/** The same shape once more, a little larger and seen from inside: a thin dark line around the rocket. `uWide`: its width as a part of half the height of the picture. */
const ink = new ShaderMaterial({
  side: BackSide, uniforms: { uInk: { value: new Color() }, uWide: { value: 0.0048 } },
  vertexShader: `#include <common>
    #include <skinning_pars_vertex>
    uniform float uWide;
    void main() {
      #include <beginnormal_vertex>
      #include <skinbase_vertex>
      #include <skinnormal_vertex>
      #include <begin_vertex>
      #include <skinning_vertex>
      vec4 at = modelViewMatrix * vec4(transformed, 1.); vec3 n = normalize((modelViewMatrix * vec4(objectNormal, 0.)).xyz); gl_Position = projectionMatrix * at;
      gl_Position.xy += normalize(n.xy + 1e-5) * vec2(projectionMatrix[0][0] / projectionMatrix[1][1], 1.) * uWide * gl_Position.w * smoothstep(0., .3, length(n.xy));
    }`,
  fragmentShader: `uniform vec3 uInk; void main() { gl_FragColor = vec4(uInk, 1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
});

/** The turns after a hit: seconds, and turns around the long axis. */
const REEL = 0.95, TURNS = 2;

const drawn: Jet = { on: false, pressure: 1, from: [0, 0, 0], to: [0, 0, 0], hit: null, kind: "water" };
export type Hero = { /** A hit: it reels, and smokes for some seconds. `smoke` 0 to 1 is how much right now. */ hit(): void; smoke: number; /** The jet, but from the drawn nose. */ jet(jet: Jet): Jet; group: Group; /** Middle of the engine ring, and backward. */ engine: Vector3; back: Vector3; nose: Vector3; pose(state: LevelState, flat: boolean, time: number, calm: boolean): void; /** `honeyed`: what sticks to it is honey, not slime. */ use(id: RocketId, honeyed?: boolean): void; /** Cool light on its edge, 0 is none, and a thin dark line around it. */ edge(color: string, power: number, line: string | null): void };

export function createHero(): Hero {
  const group = new Group(); group.name = "hero";
  const nose = new Vector3(), up = new Vector3(), side = new Vector3(), m = new Matrix4(), roll = new Quaternion(), Y = new Vector3(0, 1, 0);
  let body: Object3D | null = null, fold = 0, tank = 1, before = 0, reel = 9, ill = 0; const skins: Material[] = [], lines: Mesh[] = [], tint = new Color(), over = new Quaternion(), Z = new Vector3(0, 0, 1);
  const hero: Hero = {
    hit() { reel = 0; ill = 1; }, smoke: 0, edge(color, power, line) { tint.set(color); cool.value.set(tint.r, tint.g, tint.b, power); lines.forEach((l) => { l.visible = !!line; }); if (line) (ink.uniforms.uInk.value as Color).set(line); },
    jet(jet) { const p = group.position, k = 0.985 * group.scale.x, n = hero.nose; drawn.from[0] = p.x + n.x * k; drawn.from[1] = p.y + n.y * k; drawn.from[2] = p.z + n.z * k; return Object.assign(drawn, jet, { from: drawn.from }); },
    group, engine: new Vector3(), back: new Vector3(), nose: new Vector3(),
    use(id, honeyed = false) { amber.value = honeyed ? 1 : 0; if (body) group.remove(body); body = thing(`rocket${id}`); group.add(body);
      for (const m of skins) m.dispose(); skins.length = 0; const skin = changed(`rocket${id}`, beaten); if (skin) { skins.push(skin); body.traverse((o) => { if ((o as Mesh).isMesh) (o as Mesh).material = skin; }); }
      lines.length = 0; body.traverse((o) => { if ((o as Mesh).isMesh) lines.push(o as Mesh); }); lines.forEach((o, i) => { const l = o.clone(false) as Mesh; l.material = ink; l.name = "line"; l.visible = false; l.frustumCulled = false; o.parent!.add(l); lines[i] = l; });
    },
    pose(state, flat, time, calm) {
      const r = state.rocket;
      nose.set(...r.nose); up.set(...r.up);
      if (flat) { nose.multiplyScalar(Math.cos(LIFT)).addScaledVector(up, Math.sin(LIFT)); }
      nose.normalize(); up.addScaledVector(nose, -up.dot(nose)).normalize(); side.crossVectors(nose, up);
      group.quaternion.setFromRotationMatrix(m.makeBasis(side, nose, up)).multiply(roll.setFromAxisAngle(Y, -r.bank * 0.5));
      group.position.set(...r.pos);
      // The legs swing in after the start and stay half out near the ground. The water in the tank follows softly.
      const dt = Math.min(0.1, Math.max(0, time - before)); before = time;
      fold += ((state.phase === "launch" ? 0 : flat ? 0.45 : 1) - fold) * (1 - Math.exp(-3 * dt)); tank += (state.tank - tank) * (1 - Math.exp(-8 * dt));
      if (body) poseRocket(body, fold, tank);
      slime.value += ((r.gunk ?? 0) - slime.value) * (1 - Math.exp(-9 * dt)); if (slime.value < 0.002) slime.value = 0;
      // Lost hearts show on the metal.
      const lost = Math.max(0, state.maxHearts - state.hearts); dents.value.forEach((d, i) => { const want = i < Math.min(lost, 4) ? DENTS[i][3] : 0; d.set(DENTS[i][0], DENTS[i][1], DENTS[i][2], d.w + (want - d.w) * (1 - Math.exp(-14 * dt))); });
      // A hit throws it around: two turns and a nod that die out.
      reel += dt; if (reel < REEL) { const k = 1 - (1 - reel / REEL) ** 2.4, sway = Math.sin(reel * 15) * (1 - reel / REEL); if (calm) group.quaternion.multiply(over.setFromAxisAngle(Z, sway * 0.25)); else group.quaternion.multiply(over.setFromAxisAngle(Y, k * TURNS * 6.2832)).multiply(roll.setFromAxisAngle(Z, sway * 0.75)); }
      ill = Math.max(0, ill - dt / 1.8); hero.smoke = Math.max(ill, state.hearts === 1 && state.phase !== "won" && state.phase !== "gift" ? 0.22 : 0);
      // It never hangs still.
      if (!calm && state.phase !== "launch") group.position.addScaledVector(flat ? up : side, Math.sin(time * 1.9) * 0.07);
      group.visible = r.safe <= 0 || reel < REEL || Math.sin(time * 26) > -0.35 || calm;
      hero.nose.copy(nose); hero.back.copy(nose).negate(); hero.engine.copy(group.position).addScaledVector(nose, -0.72 * group.scale.x);
      const [a, b] = groundUniforms.uBall.value, g = group.position;
      a.set(g.x - nose.x * 0.35, g.y - nose.y * 0.35, g.z - nose.z * 0.35, 0.52); b.set(g.x + nose.x * 0.35, g.y + nose.y * 0.35, g.z + nose.z * 0.35, 0.36);
    },
  };
  return hero;
}
