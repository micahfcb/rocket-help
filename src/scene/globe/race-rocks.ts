/** The table rocks of the race planet, all in one draw call. Their picture is coarse, because they are large, so the shader adds what one sees from near: thin layers, worn edges, and cracks. */
import { Mesh, type Group, type Material } from "three";
import { GLOBE_R } from "../../contract.ts";
import { changed, has } from "../kit.ts";
import { createScenery, type Piece } from "./scenery.ts";

/** `floor`: height of a flat ground. Without it they stand on the ball. */
export function createRocks(pieces: Piece[], floor?: number): { group: Group; dispose(): void } | null {
  if (!pieces.length || !has(pieces[0].name)) return null;
  const sewn = createScenery(pieces, 1, "rocks"), own: Material | null = changed(pieces[0].name, { name: floor === undefined ? "layers" : "layers flat", change(s) {
    s.fragmentShader = s.fragmentShader.replace("float lamp = vFlag.y;", `float lamp = vFlag.y;
      {
        vec3 upR = ${floor === undefined ? "normalize(vW)" : "vec3(0., 1., 0.)"}, eR = normalize(cross(vec3(.31, .85, .42), upR)), gR = cross(upR, eR); float high = ${floor === undefined ? `length(vW) - ${GLOBE_R.toFixed(1)}` : `(vW.y - (${floor.toFixed(1)})) * .4`}, far = distance(vW, cameraPosition); vec2 flatR = vec2(dot(vW, eR), dot(vW, gR));
        vec4 broad = texture2D(uNoise, vec2((flatR.x + flatR.y) * .045, high * .10)), layers = texture2D(uNoise, vec2((flatR.x - flatR.y) * .030 + 5., high * .62 + broad.g * .16)), grain = texture2D(uNoise, vec2((flatR.x + flatR.y) * .21, high * .34) + flatR.yx * .11);
        float near = smoothstep(${floor === undefined ? "34., 9." : "190., 50."}, far), line = smoothstep(.60, .40, layers.g), crack = smoothstep(.030, .008, abs(grain.b - .5)) * smoothstep(.45, .6, broad.r); vec3 stone = diffuseColor.rgb * mix(1., .62 + .62 * layers.r, .85) * mix(1., .80 + .40 * grain.g, near);
        stone *= 1. - .34 * line * near - .5 * crack * near; diffuseColor.rgb = mix(stone, stone * vec3(1.14, 1.05, .93), smoothstep(.62, .85, broad.b) * .5);
      }`);
  } });
  if (own) sewn.group.traverse((o) => { if (o instanceof Mesh) o.material = own; });
  return { group: sewn.group, dispose() { sewn.dispose(); own?.dispose(); } };
}
