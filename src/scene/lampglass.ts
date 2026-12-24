/** The eight panes of glass around the lamp of the lighthouse. Glass is what it mirrors: a pale moon that slides over the panes, bright edges, and the warm lamp behind. One draw call. */
import { BufferAttribute, BufferGeometry, Mesh, ShaderMaterial } from "three";
import { PRE, SOFT } from "./globe/sea-arena.ts";
import { look, SHADE } from "./shade.ts";

const R = 0.60, LOW = 6.97, HIGH = 7.82, PANES = 8;
let shared: ShaderMaterial | null = null;
/** In the space of the model `lighthouse`: add it to the tower. `uLit`: 0 the lamp is off, 1 it burns. */
export function createLampGlass(): Mesh<BufferGeometry, ShaderMaterial> {
  const at: number[] = [], out: number[] = [], uv: number[] = [];
  for (let i = 0; i < PANES; i++) {
    const a = ((i + 0.5) / PANES) * 2 * Math.PI, b = ((i + 1.5) / PANES) * 2 * Math.PI, m = (a + b) / 2, p = [[a, LOW, 0, 0], [b, LOW, 1, 0], [b, HIGH, 1, 1], [a, LOW, 0, 0], [b, HIGH, 1, 1], [a, HIGH, 0, 1]];
    for (const [t, y, u, v] of p) { at.push(Math.sin(t) * R, y, Math.cos(t) * R); out.push(Math.sin(m), 0, Math.cos(m)); uv.push(u + i, v); }
  }
  const g = new BufferGeometry(); g.setAttribute("position", new BufferAttribute(new Float32Array(at), 3)); g.setAttribute("normal", new BufferAttribute(new Float32Array(out), 3)); g.setAttribute("uv", new BufferAttribute(new Float32Array(uv), 2));
  shared ??= new ShaderMaterial({
    ...PRE, uniforms: { ...look, uLit: { value: 1 } },
    vertexShader: "varying vec3 vW, vN; varying vec2 vQ; void main() { vQ = uv; vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; vN = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * w; }",
    fragmentShader: `#define SHADE_FRAGMENT
      ${SHADE} varying vec3 vW, vN; varying vec2 vQ; uniform float uLit;
      void main() {
        vec3 eye = normalize(cameraPosition - vW); float face = abs(dot(eye, vN)), rim = pow(1. - face, 2.5); vec2 q = vec2(fract(vQ.x), vQ.y);
        // Two slanted strips of moonlight that slide over the pane when the eye moves.
        float s = q.x * .8 + q.y * .55 + dot(eye, vec3(1.7, .9, -1.3)) + floor(vQ.x) * .37, k = fract(s), strip = smoothstep(.0, .05, k) * smoothstep(.26, .20, k) + .6 * smoothstep(.32, .35, k) * smoothstep(.42, .39, k);
        float edge = smoothstep(.06, .0, min(min(q.x, 1. - q.x), min(q.y, 1. - q.y))), warm = uLit * exp(-dot(q - vec2(.5, .48), q - vec2(.5, .48)) * 7.) * step(0., dot(eye, vN));
        vec3 c = vec3(.78, .93, 1.05) * (rim * .9 + strip * .75 + edge * .35) + vec3(1.5, .92, .34) * warm * .55; float cover = clamp(.05 + rim * .45 + strip * .24 + edge * .22 + warm * .20, 0., .72);${SOFT} }`,
  });
  const m = new Mesh(g, shared); m.name = "lampglass"; m.renderOrder = 21; return m;
}
export const setLampGlass = (lit: number): void => { if (shared) shared.uniforms.uLit.value = lit; };
