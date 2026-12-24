/**
 * The light of all lamps and windows of the orange city, for walls, stairs and bridges. It is painted once into the alpha of the ground picture, so hundreds of lamps cost nothing:
 * each point of a wall reads the street before it. `uLamps` is empty on the other planets.
 */
import type { CubeTexture, Texture } from "three";
import { GLOBE_R } from "../../contract.ts";

export const lampUniforms = { uLamps: { value: null as Texture | CubeTexture | null }, /** 0 without the city, 1 with it. */ uLampOn: { value: 0 } };
export const LAMPLIGHT = /* glsl */ `
uniform samplerCube uLamps; uniform float uLampOn; varying float vLamp;
/** high: metres over the street. */
float lampAt(vec3 p, vec3 n, float high) { if (uLampOn < .5 || uGlobe < .5) return 0.; vec3 u = normalize(p), side = n - u * dot(n, u); return textureLod(uLamps, normalize(p / ${GLOBE_R}. + side * .055), 3.).a * exp(-high * high * .16) * (.55 + .45 * clamp(dot(n, u) + .6, 0., 1.)); }`;
export const LAMP_COLOR = "vec3(2.9, 1.42, .44)";
