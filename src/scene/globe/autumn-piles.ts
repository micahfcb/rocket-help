/** The nine piles of leaves. One draw call for each kind. Dry ones are gold and rough, wet ones dark and shiny, burnt ones flat gray ash. A pile that smokes has glowing gaps between its leaves. */
import { Group, InstancedBufferAttribute, InstancedMesh, Matrix4, MeshLambertMaterial, type Material } from "three";
import type { LevelState, PlaceDef } from "../../contract.ts";
import { changed, has, many } from "../kit.ts";
import { finish, type Finish } from "../shade.ts";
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
    .replace("#include <lights_lambert_fragment>", "{ float wet = smoothstep(.0, .35, vPile.x * 1.45 - (1. - min(vRise, 1.)) * .45); diffuseColor.rgb *= mix(vec3(1.), vec3(.34, .19, .17), wet); float g = dot(diffuseColor.rgb, vec3(.3, .5, .2)); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.045, .042, .046) + g * .22, vPile.y); }\n#include <lights_lambert_fragment>")
    .replace("#include <opaque_fragment>", `{
      vec3 v = normalize(cameraPosition - vW), n = normalize(mix(wN, wUp, .25)), r = reflect(-v, n), way = fallWay(wUp, vSun); float wet = smoothstep(.2, 1., vPile.x) * (1. - vPile.y), fres = .25 + .75 * pow(1. - max(dot(n, v), 0.), 2.2);
      // Wet leaves are a mirror in many pieces: the sky in the flat ones, the sun and the fires as sharp glints.
      outgoingLight += wet * (min(fallSky(r, wUp, way, asin(clamp(dot(r, wUp), 0., 1.)), vParty), vec3(1.)) * fres * vec3(.34, .42, .46) * smoothstep(.35, .75, texture2D(uNoise, vW.xy * .9 + vW.z * .7).b) + vSunC * (pow(max(dot(r, vSun), 0.), 26.) * .9 + .05 * pow(max(dot(r, vSun), 0.), 4.)));
      for (int i = 0; i < 3; i++) { vec3 l = normalize(uSpot[i].xyz - vW); outgoingLight += wet * uSpotColor[i] * pow(max(dot(r, l), 0.), 22.) * min(uSpot[i].w, 12.) * .05; }
      float gap = smoothstep(.62, .86, texture2D(uNoise, vW.xz * .55 + vW.y * .4 + uTime * .02).g + .25 * (1. - vRise)); outgoingLight += vec3(3.2, .70, .08) * gap * vPile.z * vPile.z * .7 * (.7 + .3 * sin(uTime * 9. + vW.x * 7.));
      outgoingLight += vec3(1.5, 1.05, .35) * vPile.w * (.25 + .20 * sin(uTime * 5.)) * (.3 + pow(1. - abs(dot(wN, v)), 2.));
    }
    #include <opaque_fragment>`);
} };

export function createPiles(place: PlaceDef): { group: Group; update(state: LevelState): void; dispose(): void } {
  const group = new Group(), defs = pilesOf(place), real = has("pile0"), kinds = real ? ["pile0", "pile1", "pile2"].filter(has) : ["pile0"], own: { mesh: InstancedMesh; of: number[]; aPile: InstancedBufferAttribute }[] = []; group.name = "piles";
  let paint: Material | null = null;
  kinds.forEach((name, k) => {
    const of = defs.flatMap((_, i) => (i % kinds.length === k ? [i] : [])), one = real ? null : sewBits([{ bits: AUTUMN_SHAPES[name](), at: new Matrix4() }]); paint ??= real ? changed(name, STATE) : finish(new MeshLambertMaterial({ vertexColors: true, side: 2 }), { thin: 0.3, extra: STATE });
    const mesh = one ? new InstancedMesh(one.geometry, paint!, of.length) : many(name, of.length)[0]; mesh.material = paint!; const aPile = new InstancedBufferAttribute(new Float32Array(of.length * 4), 4); mesh.geometry.setAttribute("aPile", aPile); mesh.frustumCulled = false;
    of.forEach((i, n) => mesh.setMatrixAt(n, stand(place, { dir: defs[i].dir, scale: 1 + 0.10 * ((i * 0.37) % 1), turn: i * 2.4 }, 0.02))); group.add(mesh); own.push({ mesh, of, aPile });
  });
  return {
    group,
    update(state) { const now = pilesNow(state); for (const { of, aPile } of own) { of.forEach((i, n) => { const p = now[i]; aPile.setXYZW(n, p?.wet ?? 0, p?.burnt ? 1 : 0, p && !p.burnt && p.wet < 1 ? p.smoke : 0, p?.next ?? 0); }); aPile.needsUpdate = true; } },
    dispose() { paint?.dispose(); for (const { mesh } of own) { if (!real) mesh.geometry.dispose(); mesh.dispose(); } },
  };
}
