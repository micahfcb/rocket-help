/**
 * A tall column of smoke over each fire. It stands above the horizon, so it shows the way from the other side of the planet.
 * One draw call. Near a fire it thins out, because there the flames are seen.
 */
import { AddEquation, CustomBlending, DoubleSide, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, OneFactor, OneMinusSrcAlphaFactor, PlaneGeometry, ShaderMaterial, Vector3, Vector4 } from "three";
import type { LevelState, PlaceDef } from "../../contract.ts";
import { look, SHADE } from "../shade.ts";
import { lidOf } from "../../sim/lids.ts";
import { surfaceRadius } from "../../sim/ground.ts";
import { styleOf } from "../styles.ts";
import { BREATH, breathUniforms } from "./breath.ts";
import { drawnPoint } from "./shape.ts";
import { WIND, windLook } from "./autumn-wind.ts";

const MOST = 8;
/** Age 0 to 1 of the smoke at a height 0 to 1, and back: it leaves the fire fast and slows down. Puffs get larger with age. */
const PUFF = `
      #define COUNT 19.
      #define RATE 1.35
      float ageAt(float h) { return 1. - pow(max(0., 1. - h), .74); }
      float highAt(float age) { return 1. - pow(max(0., 1. - age), 1.351); }
      float sizeAt(float age) { return .62 + 2.5 * pow(age, .85); }`;
/** Smoke over the desert: brown grey, gold where the low sun meets it. `far` is how dark and how light it is. */
const PINKISH = { dark: "vec3(.020, .018, .036)", light: "vec3(.180, .158, .285)" }, DUSTY = { dark: "vec3(.050, .030, .022)", light: "vec3(.30, .205, .150)" }, PEARLY = { dark: "vec3(.150, .150, .165)", light: "vec3(.66, .65, .64)" }, /** At night it needs an own grey, or it is lost before the sky. */ SOOTY = { dark: "vec3(.030, .024, .046)", light: "vec3(.30, .26, .40)" };
type Column = { at: Vector3; on: number; size: number };

export function createColumns(place: PlaceDef): { mesh: Mesh; update(state: LevelState, dt: number): void; dispose(): void } {
  const columns: Column[] = Array.from({ length: Math.min(MOST, place.fires.length + (place.comb ? 2 : place.wind ? 1 + place.fires.length : 1)) }, () => ({ at: new Vector3(0, 1, 0), on: 0, size: 0 }));
  const shape = new InstancedBufferGeometry(), strip = new PlaneGeometry(2, 1, 1, 16).translate(0, 0.5, 0); shape.index = strip.index; shape.setAttribute("position", strip.getAttribute("position"));
  const at = new InstancedBufferAttribute(new Float32Array(MOST * 4), 4), kind = new InstancedBufferAttribute(new Float32Array(MOST * 2), 2); shape.setAttribute("aAt", at); shape.setAttribute("aKind", kind); shape.instanceCount = 0;
  const dry = !!place.sleeper, tone = dry || place.track ? DUSTY : place.mirrors ? SOOTY : styleOf(place).wet ? PEARLY : PINKISH, homes = { value: place.houses.slice(0, 6).map((h) => { const p = drawnPoint(place, h.dir, 1.3); return new Vector4(p.x, p.y, p.z, 1); }) }; while (homes.value.length < 6) homes.value.push(new Vector4(0, 0, 0, 0));
  const up = new Vector3(), mesh = new Mesh(shape, new ShaderMaterial({
    uniforms: place.wind ? { ...look, ...windLook } : dry ? { ...look, ...breathUniforms, uHomes: homes } : look, transparent: true, depthWrite: false, side: DoubleSide, premultipliedAlpha: true, blending: CustomBlending, blendEquation: AddEquation, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor,
    vertexShader: `${SHADE} ${dry ? BREATH : place.wind ? WIND : ""} attribute vec4 aAt; attribute vec2 aKind; varying vec3 vQ, vL, vW; varying vec4 vK;
      ${PUFF}
      void main() {
        // One wind for the planet. The column stands up from the fire, then leans with it more and more.
        vec3 up = normalize(aAt.xyz), wind = normalize(cross(up, vec3(.2, .9, .35))); float h = position.y, tall = aKind.x, thick = .55 + tall * .022;
        ${dry ? "wind = awayAt(up); " : place.wind ? "wind = windWay(up); " : ""}float lean = tall * ${dry ? "(.03 * h + h * h * (.16 + .34 * uBreath))" : "(.05 * h + .30 * h * h)"}, sway = sin(uTime * .32 - h * 4. + aKind.y * 9.) * h * .55;
        vec3 mid = aAt.xyz + up * (h * tall) + wind * (lean + sway), along = normalize(up + wind * ${dry ? "(.03 + 2. * h * (.16 + .34 * uBreath))" : "(.05 + .6 * h)"}), eye = normalize(cameraPosition - mid), side = normalize(cross(along, eye));
        float x = position.x * sizeAt(ageAt(h)) * thick * 1.95; vW = mid + side * x;
        vec3 sun = sunAt(vW); vL = vec3(dot(side, sun), dot(along, sun), dot(eye, sun));
        vQ = vec3(x / thick, h, position.x); vK = vec4(aAt.w * ${place.track ? "smoothstep(.94, .78, abs(dot(along, eye))) *" : ""}mix(aKind.x < 9. ? .8 : .10, 1., smoothstep(9., 15., distance(cameraPosition, aAt.xyz))), aKind.y, tall / thick, 0.);
        gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.);
      }`,
    // Round puffs that rise, slow down and swell. Together they are one mass: one outline, one light.
    fragmentShader: `#define SHADE_FRAGMENT
      ${SHADE} varying vec3 vQ, vL, vW; varying vec4 vK;${dry ? " uniform vec4 uHomes[6];" : ""}
      ${PUFF}
      float hash(float n) { return fract(sin(n * 12.9898 + vK.y * 37.) * 4375.5453); }
      void main() {
        float h = vQ.y, age = ageAt(h), t = uTime * RATE + vK.y * 50., here = age * COUNT - t, first = floor(here + .5), size = sizeAt(age);
        vec4 a = texture2D(uNoise, vec2(vQ.x * .10 + vK.y, h * vK.z * .10 - uTime * .05) * (1. - .45 * h));
        vec2 warp = (a.rg - .5) * 1.25 * size; float clear = 1., sum = 0.; vec3 n = vec3(0.);
        for (int j = -3; j <= 3; j++) {
          float id = first + float(j), old = (id + t) / COUNT; if (old < 0. || old > 1.) continue;
          float r = sizeAt(old) * (.72 + .5 * hash(id)); vec2 d = (vec2(vQ.x - (hash(id + .37) - .5) * 1.15 * r, (h - highAt(old)) * vK.z) + warp) / r; float q = length(d) + (a.b - .5) * .35;
          float body = smoothstep(1.02, .70 - .25 * old, q) * smoothstep(3.6, 2.4, abs(id - here)) * smoothstep(0., .05, old), z = sqrt(max(0., 1. - min(q * q, 1.))), w = body * exp(5. * z * (.7 + .6 * hash(id + .71)));
          clear *= 1. - body; n += w * vec3(d, z); sum += w;
        }
        n = normalize(n / max(sum, 1e-3) + vec3(0., 0., .25));
        // Dark grey violet with a lit side. The fire lights the bellies of the lowest puffs, and its light is gone after a third.
        float lit = clamp(dot(n, vL) * .75 + .3, 0., 1.), low = exp(-h * 17.), belly = clamp(.45 - n.y * .75, 0., 1.);
        vec3 c = mix(${tone.dark}, ${tone.light}${dry ? " + uSunColor * vec3(.040, .024, .012) * lit * lit" : ""}, lit * (.55 + .45 * a.g) * mix(.22, 1., smoothstep(.07, .30, h))) + vec3(1.6, .36, .05) * low * (.10 + belly) + vec3(.20, .035, .03) * exp(-h * 8.) * belly * .5;
        // The top gets thin and torn until nothing is left.
        float thin = smoothstep(.98, .38, h + (a.b - .5) * .35), alpha = (1. - clear) * thin * smoothstep(0., .035, h) * smoothstep(1., .86, abs(vQ.z)) * vK.x * .9;${dry ? `
        // It is thin where a house stands behind it.
        vec3 ray = normalize(vW - cameraPosition); float mine = distance(vW, cameraPosition); for (int i = 0; i < 6; i++) { vec3 to = uHomes[i].xyz - cameraPosition; float far = dot(to, ray); alpha *= 1. - .68 * uHomes[i].w * smoothstep(3., 1.5, length(to - ray * far)) * step(mine - 2.5, far); }` : ""} if (alpha < .004) discard;
        gl_FragColor = vec4(shadeGrade(mix(c, hazeColor(vW), hazeAt(vW) * .6)), alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        gl_FragColor.rgb *= gl_FragColor.a; // after the tone curve, which needs the colour alone
      }`,
  }));
  const m = mesh.material as ShaderMaterial;
  mesh.frustumCulled = false; mesh.renderOrder = 18; mesh.name = "columns";
  return {
    mesh,
    update(state, dt) {
      const flying = state.phase === "planet" || state.phase === "arrive" || state.phase === "enter"; let n = 0;
      columns.forEach((c, i) => {
        let want = 0, under = false;
        if (i < place.fires.length) {
          let best = 0; for (const f of state.fires) if ((f.source ?? state.fires.indexOf(f)) === i && f.size > best) { best = f.size; c.at.set(f.pos[0], f.pos[1], f.pos[2]); if ((f.under ?? 0) > 0.5) under = true; }
          want = best > 0.1 ? 1 : 0; if (under) { const p = state.rocket.pos; want = 0.6 * Math.min(1, Math.max(0, (Math.hypot(p[0] - c.at.x, p[1] - c.at.y, p[2] - c.at.z) - 20) / 6)); } if (best > 0) c.size += (Math.min(best, 5) - c.size) * (c.on < 0.02 ? 1 : 1 - Math.exp(-2 * dt));
        } else if (i > place.fires.length && place.wind) { // Autumn: the pile that smokes, first a thread, then a column. A burning one is a fire of its own.
          const of = i - place.fires.length - 1; let most = 0; state.piles?.forEach((p, k) => { if (place.piles![k].fire === of && !p.burnt && p.wet < 1 && p.smoke > most) { most = p.smoke; const u = place.piles![k].dir, r = surfaceRadius(place, u) + 0.75; c.at.set(u[0] * r, u[1] * r, u[2] * r); } }); want = most > 0.02 ? 0.35 + 0.6 * most : 0; if (most > 0) c.size = -5.6 + 3.2 * most;
        } else if (i > place.fires.length) { // A thin thread of smoke out of the hot lid, when somebody has looked for a while, and the steam after the test with water.
          const q = state.lids; if (!q || q.all[q.hot].open > 0.5) want = 0; else { const p = lidOf(place, q.hot).pos; want = Math.min(0.9, Math.max(q.all[q.hot].steam, 0.8 * Math.max(0, (q.tell - 0.6) / 0.4))); c.at.set(p[0], p[1], p[2]).multiplyScalar(1 + 0.6 / c.at.length()); c.size = -4.4;
            // Pink tree: the first sign is dark smoke from the cap of the real ball.
            if (place.mirrors) { want = Math.max((q.signs ?? 0) > 0 ? 0.95 : 0, want); c.at.set(p[0], p[1], p[2]).addScaledVector(up.set(...place.opening.dir), 1.35); c.size = -3.6; } }
        } else if (state.opening) { want = state.opening.smoke > 0.05 ? 0.6 + 0.4 * state.opening.smoke : 0; c.size = 4; c.at.set(state.opening.pos[0], state.opening.pos[1], state.opening.pos[2]);
          // Out of the nose of the animal, over its face. Near it the face must be seen, so the column is only a sign from far away.
          if (place.opening.kind === "mouth") { c.at.multiplyScalar(1 + 2.2 / (c.at.length() || 1)); const p = state.rocket.pos, k = Math.min(1, Math.max(0, (Math.hypot(p[0] - c.at.x, p[1] - c.at.y, p[2] - c.at.z) - 12) / 8)); want *= 0.8 * k; }
          // Over the hill of lids. From far it shows the way, near it nothing tells which lid is the hot one.
          if (place.opening.kind === "lid" || place.opening.kind === "balls") { const p = state.rocket.pos; want *= Math.min(1, Math.max(0, (Math.hypot(p[0] - c.at.x, p[1] - c.at.y, p[2] - c.at.z) - 13) / 7)); }
          // Over the lid of the giant present. Near it the smoke of the gap is seen, and the column only shows the way from far.
          if (place.opening.kind === "present") { const l = c.at.length() || 1, p = state.rocket.pos; c.at.multiplyScalar(1 + 5.4 / l); want *= 0.75 * Math.min(1, Math.max(0, (Math.hypot(p[0] - c.at.x, p[1] - c.at.y, p[2] - c.at.z) - 17) / 8)); } }
        if (!flying) { c.on = 0; return; } // the planet is saved: no dark smoke is left from before the boss
        c.on += (want - c.on) * (1 - Math.exp(-(want || place.comb ? 3 : 1.1) * dt)); if (c.on < 0.02) return;
        // It begins in the upper half of the flames, or low in the opening.
        const start = i < place.fires.length ? 0.35 + c.size * 0.4 : c.size < 0 ? 0.1 : 0.3, k = 1 + start / (c.at.length() || 1);
        at.setXYZW(n, c.at.x * k, c.at.y * k, c.at.z * k, c.on); kind.setXY(n, 11 + c.size * 1.5, i * 0.31 + 0.1); n++;
      });
      shape.instanceCount = n; mesh.visible = n > 0; at.needsUpdate = kind.needsUpdate = true;
    },
    dispose() { shape.dispose(); m.dispose(); },
  };
}
