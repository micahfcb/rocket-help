/** The soft round hole in everything that stands between the eye and the rocket. models.ts uses it, and the rules tests reach that file through the camera: so import nothing from the scene here. */
import { Vector4 } from "three";

/** Where the rocket is. w 1: what stands between it and the eye opens up in a soft round hole, so that the tower never hides it. */
export const seaHero = { value: new Vector4() };
/** Goes to the start of `main` in a fragment shader with `vViewPosition`. Needs `uniform vec4 uSeaHero`. */
export const HERO_HOLE = "\n  if (uSeaHero.w > .5) { vec3 eye = (viewMatrix * vec4(uSeaHero.xyz, 1.)).xyz, here = -vViewPosition; float far = length(eye), along = dot(here, eye) / far, off = length(here - eye * along / far), hole = smoothstep(far - .8, far - 2., along) * (1. - smoothstep(1.0, 2.1, off * far / max(along, 1.))); if (hole > .04 + .96 * fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715))))) discard; }";
