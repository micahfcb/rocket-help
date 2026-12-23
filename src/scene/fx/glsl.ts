/**
 * Shader text for all effects.
 *
 * See-through layers are the most expensive thing on a weak tablet, so the colours of an effect are finished in the
 * vertex shader: light, haze, grade, tone curve. The fragment shader only mixes a few finished colours.
 * Transparency is premultiplied: "cover" says how much of the picture behind is hidden, so one material can hold
 * smoke (cover 1) and light (cover 0).
 */
import { Vector2 } from "three";
import { look, SHADE, TONE } from "../shade.ts";
import { flameMap, flowMap, spriteMap, SPRITE_COLUMNS, SPRITE_ROWS } from "./maps.ts";

/** Uniforms of all effect materials. One object, like `look`. */
export const fxLook = {
  ...look,
  /** Clock of the effects in seconds. */
  uNow: { value: 0 },
  /** 1 when the scene draws into a wide-range picture that gets its tone curve later. */
  uWide: { value: 0 },
  uFlame: { value: flameMap },
  uFlow: { value: flowMap },
  uSprites: { value: spriteMap },
  uCells: { value: new Vector2(SPRITE_COLUMNS, SPRITE_ROWS) },
};

/** For vertex shaders. */
export const FX_VERTEX = /* glsl */ `
${SHADE}
${TONE}
uniform float uNow, uWide;
/** A linear light colour as it must arrive on the drawing: haze by the amount h, grade, and the tone curve. */
vec3 finished(vec3 c, vec3 haze, float h, float cover) {
  c = (c * (1. - h) + haze * h * cover) * uGrade.w;
  float l = dot(c, vec3(.25, .5, .25));
  c *= mix(uShadeTint, uLightTint, smoothstep(0., .5, l));
  c = max(mix(vec3(l), c, uGrade.x), 0.);
  c = .18 * pow(c / .18, vec3(uGrade.y));
  if (uWide > .5) return c;
  c = filmCurve(c);
  return mix(c * 12.92, 1.055 * pow(max(c, 1e-5), vec3(1. / 2.4)) - .055, step(.0031308, c));
}
/** Moves a corner toward the camera in depth only, so that a flat picture is not cut by the ground under it. */
vec4 lifted(vec3 p, float metres) {
  vec4 v = viewMatrix * vec4(p, 1.);
  vec4 near = projectionMatrix * vec4(v.xy, min(v.z + metres, -.35), 1.);
  vec4 c = projectionMatrix * v;
  c.z = near.z / near.w * c.w;
  return c;
}
`;
