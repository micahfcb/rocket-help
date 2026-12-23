/** The open holes in the ice, where the rocket drinks: clear turquoise water that never rests, slush at its edge, and steam in the cold air. Two draw calls. */
import { AddEquation, BufferAttribute, CustomBlending, Group, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, OneFactor, OneMinusSrcAlphaFactor, PlaneGeometry, ShaderMaterial, Vector3 } from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { GLOBE_R, type PlaceDef, type V3 } from "../../contract.ts";
import { LAKE_LEVEL } from "../../sim/ground.ts";
import { AURORA } from "../aurora.ts";
import { look, SHADE } from "../shade.ts";
import { GROUND_LIGHT, groundUniforms, lakeShape } from "./ground.ts";

/** Clouds of steam over one hole. */
const PUFFS = 7;

/** `vents`: other warm places that steam a little, the geysers. `light`: for slow devices, no aurora in the mirror. */
export function createHoles(place: PlaceDef, vents: V3[], light = false): { group: Group; dispose(): void } {
  const group = new Group(), holes = place.lakes.filter((l) => !l.frozen); group.name = "holes";
  const shapes = holes.map((l) => { const g = lakeShape(place, l), n = g.getAttribute("position").count, mid = new Float32Array(n * 4); for (let i = 0; i < n; i++) mid.set([...l.dir.map((x) => x * (GLOBE_R + LAKE_LEVEL)), l.angle * GLOBE_R], i * 4); g.setAttribute("aMid", new BufferAttribute(mid, 4)); return g; });
  const shape = shapes.length ? mergeGeometries(shapes)! : null; for (const g of shapes) g.dispose();
  const water = shape && new Mesh(shape, new ShaderMaterial({
    uniforms: { ...look, ...groundUniforms }, defines: light ? { PLAIN: 1 } : {}, transparent: true, depthWrite: false, dithering: true,
    vertexShader: `${SHADE} attribute float aDepth; attribute vec4 aMid; varying vec3 vW, vSun, vSunC, vUp; varying vec4 vQ; varying float vParty;
      void main() { vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; vUp = normalize(aMid.xyz); vec3 e = normalize(cross(vec3(0., 1., .01), vUp)), v = vW - aMid.xyz; vQ = vec4(dot(v, e), dot(v, cross(vUp, e)), aDepth, aMid.w); vSun = sunAt(vW); vParty = partyAt(vW); vSunC = sunColorAt(vW, vParty); gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `#define SHADE_FRAGMENT
      #include <common>
      #include <dithering_pars_fragment>
      ${SHADE} ${GROUND_LIGHT} ${AURORA}
      uniform samplerCube uColour; varying vec3 vW, vSun, vSunC, vUp; varying vec4 vQ; varying float vParty;
      /** Rings that run out from a drop: slope along the way from it. */
      vec2 drop(vec2 q, vec2 at, float t0) { float t = fract(uTime * .23 + t0), d = distance(q, at), r = t * 3.4; return (q - at) / (d + .05) * sin((d - r) * 9.) * exp(-(d - r) * (d - r) * 5.) * (1. - t) * smoothstep(0., .08, t); }
      void main() {
        vec3 u = normalize(vW), view = normalize(cameraPosition - vW), e = normalize(cross(vec3(0., 1., .01), vUp)), f = cross(vUp, e); vec2 q = vQ.xy; float R = vQ.w, r = length(q) / R;
        vec4 a = texture2D(uNoise, q * .16 + uTime * vec2(.030, .018)), b = texture2D(uNoise, q * .29 - uTime * vec2(.022, .036));
        vec2 s = vec2(a.g + b.r - 1., a.r + b.g - 1.) * .55 + (drop(q, vec2(.45, .3) * R, 0.) + drop(q, vec2(-.5, -.15) * R, .37) + drop(q, vec2(.05, -.55) * R, .71)) * .42;
        vec3 n = normalize(u + e * s.x + f * s.y), sun = normalize(vSun), m = reflect(-view, n); m += u * max(-dot(m, u), 0.) * 1.2; m = normalize(m);
        float shade = mix(.45, 1., textureCube(uColour, u).a) * rocketShade(vW, sun), fres = .05 + .95 * pow(1. - max(dot(n, view), 0.), 3.);
        // Light plays on the ice wall and far down in the water: a net of bright lines that never stands still.
        vec2 g = q * .30 + s * .10 - view.xy * .05; float net = pow(texture2D(uNoise, g + uTime * vec2(.016, -.011)).b, 3.) + pow(texture2D(uNoise, g * 1.37 - uTime * vec2(.013, .019) + .4).b, 3.);
        float deep = smoothstep(.95, .15, r); vec3 day = vSunC * .20 * shade + skyLight(u, u, vParty) * .9;
        vec3 c = mix(vec3(.05, .62, .66), vec3(.006, .17, .30), deep) * day + vec3(.10, .75, .72) * net * net * .55 * mix(1., .55, deep) * (.25 + day.g);
        vec3 mirror = skyLight(m, u, vParty) * .7;
        #ifndef PLAIN
          mirror += auroraAt(m, u, max(asin(clamp(dot(m, u), -1., 1.)), .02), .5) * .55;
        #endif
        c = mix(c, mirror, fres);
        c += vSunC * pow(max(dot(m, sun), 0.), 90.) * 1.1 * shade; c += vec3(.85, 1., 1.) * smoothstep(.972, .994, dot(n, normalize(view + sun + u * .6))) * smoothstep(.45, .7, b.g) * .8;
        for (int i = 0; i < 3; i++) { vec3 l = normalize(uSpot[i].xyz + u * 1.2 - vW); c += uSpotColor[i] * pow(max(dot(m, l), 0.), 26.) * min(uSpot[i].w, 14.) * .13; }
        // Slush and small plates of ice rock at the edge.
        float edge = vQ.z + (a.r - .5) * .16 + .035 * sin(uTime * 1.3 + a.g * 9.), slush = smoothstep(.17, .05, edge), bits = smoothstep(.34, .22, texture2D(uNoise, q * .42 + s * .02 + .2).b) * smoothstep(.62, .82, r + (a.g - .5) * .3);
        c = mix(c, vec3(.74, .90, .95) * (vSunC * .26 * shade + skyLight(u, u, vParty)), clamp(max(slush * .9, bits * .8), 0., 1.));
        gl_FragColor = vec4(shadeFinish(c, vW), smoothstep(-.02, .04, vQ.z));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <dithering_fragment>
      }`,
  }));
  if (water) { water.renderOrder = 1; group.add(water); }

  // Steam: soft clouds that rise, lean with the wind and thin out.
  const from: number[] = [], turn: number[] = [], v = new Vector3();
  for (const l of holes) for (let i = 0; i < PUFFS; i++) { const a = i * 2.4, r = l.angle * GLOBE_R * 0.62 * Math.sqrt((i + 0.3) / PUFFS); v.set(...l.dir); const e = new Vector3(0, 1, 0.01).cross(v).normalize(), f = v.clone().cross(e); v.multiplyScalar(GLOBE_R + LAKE_LEVEL).addScaledVector(e, Math.cos(a) * r).addScaledVector(f, Math.sin(a) * r); from.push(v.x, v.y, v.z); turn.push(i / PUFFS, 1); }
  for (const p of vents) for (let i = 0; i < 3; i++) { from.push(...p); turn.push(i / 3 + 0.1, 0.7); }
  const puff = new InstancedBufferGeometry(), flat = new PlaneGeometry(2, 2); puff.index = flat.index; puff.setAttribute("position", flat.getAttribute("position")); puff.setAttribute("aFrom", new InstancedBufferAttribute(new Float32Array(from), 3)); puff.setAttribute("aTurn", new InstancedBufferAttribute(new Float32Array(turn), 2)); puff.instanceCount = from.length / 3;
  const steam = new Mesh(puff, new ShaderMaterial({
    uniforms: look, transparent: true, depthWrite: false, premultipliedAlpha: true, blending: CustomBlending, blendEquation: AddEquation, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor,
    vertexShader: `${SHADE} attribute vec3 aFrom; attribute vec2 aTurn; varying vec2 vQ; varying vec4 vC; varying float vT;
      void main() {
        vec3 up = normalize(aFrom), wind = normalize(vec3(1., 0., 0.) - up.x / (1.02 + up.y) * (up + vec3(0., 1., 0.))); float t = fract(uTime * .13 + aTurn.x), big = (.45 + 1.15 * t) * aTurn.y;
        vec3 at = aFrom + up * (.25 + t * 2.5 * aTurn.y) + wind * t * t * 1.3; vQ = position.xy; vT = t + aTurn.x * 7.;
        vec4 w = viewMatrix * vec4(at, 1.); w.xy += position.xy * big; gl_Position = dot(cameraPosition - at, up) < -2. ? vec4(2., 2., 2., 1.) : projectionMatrix * w;
        float party = partyAt(at); vec3 sun = sunColorAt(at, party); vC = vec4((mix(sun, vec3(sun.g), .55) * .13 + skyLight(up, up, party) * .75) * (1. - hazeAt(at) * .5), smoothstep(0., .22, t) * smoothstep(1., .45, t) * .8);
      }`,
    fragmentShader: `#define SHADE_FRAGMENT
      ${SHADE} varying vec2 vQ; varying vec4 vC; varying float vT;
      void main() {
        float r = dot(vQ, vQ); if (r > 1.) discard; vec2 q = vQ * .17 + vT * .31; float n = texture2D(uNoise, q).r * .6 + texture2D(uNoise, q * 2.1 + uTime * .02).g * .5, alpha = smoothstep(.34, .85, n * (1.25 - r * .7)) * (1. - r) * vC.a;
        gl_FragColor = vec4(shadeGrade(vC.rgb * (.75 + .5 * n)), alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        gl_FragColor.rgb *= gl_FragColor.a;
      }`,
  }));
  steam.frustumCulled = false; steam.renderOrder = 16; steam.name = "steam"; group.add(steam);
  return { group, dispose() { for (const m of [water, steam]) if (m) { m.geometry.dispose(); m.material.dispose(); } } };
}
