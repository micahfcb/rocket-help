/** The nine piles of leaves. One draw call for each kind. Dry ones are gold and rough, wet ones dark and shiny, burnt ones flat gray ash. A pile that smokes has glowing gaps between its leaves. */
import { AdditiveBlending, BufferAttribute, BufferGeometry, DoubleSide, Group, InstancedBufferAttribute, InstancedMesh, Matrix4, MeshLambertMaterial, ShaderMaterial, Vector3, type Material } from "three";
import type { LevelState, PlaceDef } from "../../contract.ts";
import { changed, has, many } from "../kit.ts";
import { finish, look, SHADE, type Finish } from "../shade.ts";
import { LAND_AT } from "./autumn-sizes.ts";
import { AUTUMN_SHAPES } from "./autumn-props.ts";
import { FALL } from "./autumn-air.ts";
import { pilesNow, pilesOf } from "./autumn-wind.ts";
import { sewBits } from "./sea-props.ts";
import { stand } from "./stand.ts";

/** Per copy: x wet, y ash, z smoke, w the mark after a visit to the mill. */
const STATE: NonNullable<Finish["extra"]> = { name: "autumn pile", change(s) {
  s.vertexShader = s.vertexShader.replace("void main() {", "attribute vec4 aPile; varying vec4 vPile; varying float vRise;\nvoid main() { vPile = aPile;").replace("#include <project_vertex>", "vRise = transformed.y; transformed.y *= mix(1., .20, aPile.y); transformed.xz *= mix(1., 1.12, aPile.y);\n#include <project_vertex>");
  s.fragmentShader = s.fragmentShader.replace("void main() {", `varying vec4 vPile; varying float vRise; ${FALL}\nvoid main() {`)
    // Water runs down from the top.
    .replace("#include <normal_fragment_begin>", "{ float wet = smoothstep(.0, .35, vPile.x * 1.45 - (1. - min(vRise, 1.)) * .45); diffuseColor.rgb *= mix(vec3(1.), vec3(.34, .19, .17), wet); float g = dot(diffuseColor.rgb, vec3(.3, .5, .2)); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.045, .042, .046) + g * .22, vPile.y); }\n#include <normal_fragment_begin>")
    .replace("#include <opaque_fragment>", `{
      // Dry leaves glow a little by themselves, so that a pile is light gold from every side and from far away.
      outgoingLight += diffuseColor.rgb * vec3(.30, .30, .24) * (1. - smoothstep(0., .5, vPile.x)) * (1. - vPile.y);
      vec3 v = normalize(cameraPosition - vW), n = normalize(mix(wN, wUp, .25)), r = reflect(-v, n), way = fallWay(wUp, vSun); float wet = smoothstep(.2, 1., vPile.x) * (1. - vPile.y), fres = .25 + .75 * pow(1. - max(dot(n, v), 0.), 2.2);
      // Wet leaves are a mirror in many pieces: the sky in the flat ones, the sun and the fires as sharp glints.
      outgoingLight += wet * (min(fallSky(r, wUp, way, asin(clamp(dot(r, wUp), 0., 1.)), vParty), vec3(1.)) * fres * vec3(.34, .42, .46) * smoothstep(.35, .75, texture2D(uNoise, vW.xy * .9 + vW.z * .7).b) + vSunC * (pow(max(dot(r, vSun), 0.), 26.) * .9 + .05 * pow(max(dot(r, vSun), 0.), 4.)));
      for (int i = 0; i < 3; i++) { vec3 l = normalize(uSpot[i].xyz - vW); outgoingLight += wet * uSpotColor[i] * pow(max(dot(r, l), 0.), 22.) * min(uSpot[i].w, 12.) * .05; }
      float gap = smoothstep(.62, .86, texture2D(uNoise, vW.xz * .55 + vW.y * .4 + uTime * .02).g + .25 * (1. - vRise)); outgoingLight += vec3(3.2, .70, .08) * gap * vPile.z * vPile.z * .7 * (.7 + .3 * sin(uTime * 9. + vW.x * 7.));
      outgoingLight += vec3(1.5, 1.05, .35) * vPile.w * (.25 + .20 * sin(uTime * 5.)) * (.3 + pow(1. - abs(dot(wN, v)), 2.));
    }
    #include <opaque_fragment>`);
} };

/** After a visit to the mill: a ring of cool light on the ground around each pile that comes next, a soft column over it, and rings of wind that climb in it. Pale blue, the only cool light of this planet. */
function createMarks(place: PlaceDef, /** Low adds its light straight to the picture, so it takes less. */ low: boolean): { mesh: InstancedMesh; aOn: InstancedBufferAttribute } {
  const defs = pilesOf(place), at: number[] = [], q: number[] = [], index: number[] = [], quad = (corners: number[][], kind: number) => { const k = at.length / 3; corners.forEach((c, i) => { at.push(...c); q.push(i === 1 || i === 2 ? 1 : -1, i > 1 ? 1 : 0, kind); }); index.push(k, k + 1, k + 2, k, k + 2, k + 3); }, R = 2.6;
  quad([[-R, 0.12, R], [R, 0.12, R], [R, 0.12, -R], [-R, 0.12, -R]], 0); quad([[-1, 0, 0], [1, 0, 0], [1, 5.4, 0], [-1, 5.4, 0]], 1);
  const g = new BufferGeometry(); g.setAttribute("position", new BufferAttribute(new Float32Array(at), 3)); g.setAttribute("aQ", new BufferAttribute(new Float32Array(q), 3)); g.setIndex(index); const aOn = new InstancedBufferAttribute(new Float32Array(defs.length), 1); g.setAttribute("aOn", aOn);
  const mesh = new InstancedMesh(g, new ShaderMaterial({
    uniforms: look, transparent: true, depthWrite: false, blending: AdditiveBlending, side: DoubleSide,
    vertexShader: `${SHADE} attribute vec3 aQ; attribute float aOn; varying vec3 vQ; varying float vOn;
      void main() { vQ = aQ; vOn = aOn; if (aOn < .01) { gl_Position = vec4(2., 2., 2., 1.); return; } vec4 w = modelMatrix * instanceMatrix * vec4(position, 1.);
        if (aQ.z > .5) { vec3 foot = (modelMatrix * instanceMatrix * vec4(0., 0., 0., 1.)).xyz, up = normalize(foot), side = normalize(cross(up, cameraPosition - foot)); w.xyz = foot + side * position.x * 1.9 + up * position.y; }
        gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `#define SHADE_FRAGMENT
      ${SHADE} varying vec3 vQ; varying float vOn;
      void main() { float a; vec3 cool = vec3(.42, .95, 1.10);
        if (vQ.z < .5) { vec2 p = vec2(vQ.x, vQ.y * 2. - 1.); float r = length(p), turn = atan(p.y, p.x), beat = .5 + .5 * sin(uTime * 4.); a = smoothstep(.07, .02, abs(r - .74 - .05 * beat)) * (.75 + .25 * sin(turn * 3. - uTime * 3.)) * 1.5 + smoothstep(.95, .55, r) * smoothstep(.2, .7, r) * .35; }
        else { float x = vQ.x, y = vQ.y, round = max(1. - x * x, 0.), climb = fract(y * 2.2 - uTime * .55 + .10 * round); a = (.26 + smoothstep(.30, .0, abs(climb - .5)) * .42) * round * round * smoothstep(.9, .15, y) * smoothstep(.0, .12, y); }
        a *= vOn; if (a < .005) discard; gl_FragColor = vec4(shadeGrade(cool * a * ${low ? ".30" : "1."}), 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  }), defs.length); defs.forEach((d, i) => mesh.setMatrixAt(i, stand(place, { dir: d.dir, scale: 1, turn: 0 }, 0))); mesh.frustumCulled = false; mesh.renderOrder = 18; mesh.name = "next piles"; mesh.visible = false; return { mesh, aOn };
}

export function createPiles(place: PlaceDef, low = false): { group: Group; update(state: LevelState): void; dispose(): void } {
  const group = new Group(), defs = pilesOf(place), real = has("pile0"), kinds = real ? ["pile0", "pile1", "pile2"].filter(has) : ["pile0"], own: { mesh: InstancedMesh; of: number[]; aPile: InstancedBufferAttribute }[] = []; group.name = "piles";
  let paint: Material | null = null;
  kinds.forEach((name, k) => {
    const of = defs.flatMap((_, i) => (i % kinds.length === k ? [i] : [])), one = real ? null : sewBits([{ bits: AUTUMN_SHAPES[name](), at: new Matrix4() }]); paint ??= real ? changed(name, STATE) : finish(new MeshLambertMaterial({ vertexColors: true, side: 2 }), { thin: 0.4, rim: 0.5, extra: STATE });
    const mesh = one ? new InstancedMesh(one.geometry, paint!, of.length) : many(name, of.length)[0]; mesh.material = paint!; const aPile = new InstancedBufferAttribute(new Float32Array(of.length * 4), 4); mesh.geometry.setAttribute("aPile", aPile); mesh.frustumCulled = false;
    of.forEach((i, n) => mesh.setMatrixAt(n, stand(place, { dir: defs[i].dir, scale: 1 + 0.10 * ((i * 0.37) % 1), turn: i * 2.4 }, 0.02))); group.add(mesh); own.push({ mesh, of, aPile });
  });
  const marks = createMarks(place, low); group.add(marks.mesh);
  // Who has a wet pile gets a guest: a hedgehog climbs on it and sleeps there. So everybody sees that the pile is safe.
  const guests = many("hedgehog", defs.length), up = defs.map((d) => new Vector3(...d.dir)), seat = defs.map((d, i) => new Matrix4().copy(stand(place, { dir: d.dir, scale: 1, turn: i * 2.4 + 1 }, 0))), asleep = new Float32Array(defs.length), m = new Matrix4(), s1 = new Vector3(); for (const g of guests) { g.frustumCulled = false; g.visible = false; group.add(g); }
  return {
    group,
    update(state) { const now = pilesNow(state); let any = 0; defs.forEach((_, i) => { const on = now[i]?.next ?? 0; any = Math.max(any, on); marks.aOn.setX(i, on); }); marks.mesh.visible = any > 0.01; marks.aOn.needsUpdate = true;
      const t = look.uTime.value; let some = false; defs.forEach((_, i) => { const p = now[i], want = p && p.wet >= 1 && !p.burnt ? 1 : 0; asleep[i] += (want - asleep[i]) * 0.05; const k = asleep[i]; some ||= k > 0.02; m.copy(seat[i]).scale(s1.set(1.2 * k, 1.2 * k * (1 + 0.05 * Math.sin(t * 1.6 + i)), 1.2 * k)); const l = LAND_AT.pileHigh * 0.93 + 0.9 * k * (1 - k); m.elements[12] += up[i].x * l; m.elements[13] += up[i].y * l; m.elements[14] += up[i].z * l; for (const g of guests) g.setMatrixAt(i, m); }); for (const g of guests) { g.visible = some; if (some) g.instanceMatrix.needsUpdate = true; } for (const { of, aPile } of own) { of.forEach((i, n) => { const p = now[i]; aPile.setXYZW(n, p?.wet ?? 0, p?.burnt ? 1 : 0, p && !p.burnt && p.wet < 1 ? p.smoke : 0, p?.next ?? 0); }); aPile.needsUpdate = true; } },
    dispose() { for (const g of guests) g.dispose(); marks.mesh.geometry.dispose(); (marks.mesh.material as Material).dispose(); marks.mesh.dispose(); paint?.dispose(); for (const { mesh } of own) { if (!real) mesh.geometry.dispose(); mesh.dispose(); } },
  };
}
