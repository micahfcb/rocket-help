/**
 * The same planet from far away: the goal of the climb inside its crown of flames, and the dark horizon behind a boss.
 * It uses the painted pictures of the globe, so it always shows the real place, burning or celebrating.
 */
import { AddEquation, Color, CustomBlending, Group, Mesh, OneFactor, OneMinusSrcAlphaFactor, PlaneGeometry, Quaternion, ShaderMaterial, Vector3, type BufferGeometry, type Camera, type Object3D } from "three";
import { GLOBE_R, type V3 } from "../contract.ts";
import { RELIEF, type Painted } from "./globe/paint.ts";
import { look, SHADE } from "./shade.ts";

export type Far = {
  group: Group;
  /** Middle, size, slow turn. `crown`: 0 to 1 flames around it. `rim`: strength of the light behind its edge. */
  set(to: { middle: V3; scale: number; /** Without hills: a clean edge for the light behind it. */ flat: boolean; turn: number; crown: number; rim: number; rimColor: string; light: V3; dim: number; /** This direction on the ball is turned to `eye`. */ face?: V3; eye?: Vector3 }): void;
  update(camera: Camera): void;
  dispose(): void;
};

export function createFar(painted: Painted, faces: BufferGeometry[], fires: V3[], /** The paint of an ice planet, see globe/ice-paint.ts. */ icy = false, /** What lies on the ball and shows from far: the sleeping animal. */ rider: Object3D | null = null, /** A city: orange roofs where houses stand, and the lights of its streets. */ town = false, /** A ball of honey: lemon yellow, dark at the edge like a drop. */ honey = false, /** A ball of light blue water with white shores and milk in its valleys. */ sea = false, /** Yellow sand with dark waves. */ sand = false): Far {
  const group = new Group(), ball = new Group(); group.name = "far"; group.add(ball);
  const u = {
    ...look, uColour: { value: painted.colour.texture }, uRelief: { value: painted.relief.texture }, uMiddle: { value: new Vector3() }, uSize: { value: 1 }, uFlat: { value: 0 },
    uLight: { value: new Vector3(0, 1, 0) }, uCrown: { value: 0 }, uRim: { value: 0 }, uRimTint: { value: new Color() }, uDim: { value: 1 },
    uFireDir: { value: Array.from({ length: 3 }, (_, i) => new Vector3(...(fires[i] ?? [0, 0, 0]))) },
  };
  const land = new ShaderMaterial({
    uniforms: u, dithering: true, defines: icy ? { ICY: 1 } : town ? { TOWN: 1 } : honey ? { HONEY: 1 } : sea ? { SEA: 1 } : sand ? { SAND: 1 } : {},
    vertexShader: "uniform float uFlat; varying vec3 vD, vW; void main() { vD = position; vec4 w = modelMatrix * vec4(mix(position, normalize(position) * 16., uFlat), 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }",
    fragmentShader: `#define SHADE_FRAGMENT
      #include <common>
      #include <dithering_pars_fragment>
      ${SHADE} ${RELIEF}
      #ifdef TOWN
        #define TOWN_LIGHT 1.
      #else
        #define TOWN_LIGHT paint.a
      #endif
      varying vec3 vD, vW; uniform samplerCube uColour, uRelief; uniform vec3 uMiddle, uLight, uRimTint, uFireDir[3]; uniform float uCrown, uRim, uDim;
      void main() {
        vec3 d = normalize(vD), out1 = normalize(vW - uMiddle), view = normalize(cameraPosition - vW);
        vec4 paint = textureCube(uColour, d), form = textureCube(uRelief, d);
        #ifdef ICY
          // Bare ice: deep water under white cracks, and the light of the hidden fire far below.
          float bare = smoothstep(.35, .65, form.b), slow = texture2D(uNoise, d.xz * 1.3 + d.y).r; paint.rgb = mix(paint.rgb * .8, mix(vec3(.012, .15, .21), vec3(.05, .36, .44), slow) + paint.rgb * .8, bare);
        #endif
        #ifdef TOWN
          float roof = smoothstep(.62, .34, form.a), pick = shNoise(d * 9.); paint.rgb = mix(mix(paint.rgb, vec3(.62, .26, .10), .55), mix(vec3(.95, .30, .07), vec3(1., .55, .22), pick), roof);
        #endif
        #ifdef HONEY
          // Dark cells amber, bright ones lemon, and the dew ponds shine turquoise.
          float pale = dot(paint.rgb, vec3(.4, .55, .05)), dew = smoothstep(.02, .16, paint.b - paint.r * .55); paint.rgb = mix(mix(vec3(.30, .085, .006), vec3(1., .72, .055), smoothstep(.12, .50, pale)), vec3(.03, 1.1, 1.), dew);
        #endif
        #ifdef SEA
          // Round and soft: light blue water, wide white hems around the islands, and fog that lies in long bows.
          float over = form.b * 1.2 - .9, milk = smoothstep(.46, .78, texture2D(uNoise, d.xy * .85 + d.z * .5 + uTime * .002).r * .65 + texture2D(uNoise, d.yz * 1.7 - d.x * .8).r * .4); paint.rgb = mix(mix(vec3(.050, .330, .900), vec3(.200, .680, .980), smoothstep(-.75, -.30, over)), paint.rgb * 1.1, smoothstep(-.02, .06, over));
          paint.rgb = mix(paint.rgb, vec3(.86, .96, 1.), max(smoothstep(-.42, -.06, over) * smoothstep(.10, .0, over) * .85, milk * .40));
        #endif
        #ifdef SAND
          float pale = dot(paint.rgb, vec3(.4, .4, .2)), dune = texture2D(uNoise, d.xy * 1.1 + d.z * .7).r; paint.rgb = mix(vec3(.44, .155, .040), vec3(.86, .44, .145), smoothstep(.22, .62, pale * .7 + dune * .4));
        #endif
        vec3 bump = reliefNormal(form, d) - d, n = normalize(out1 + bump * .8);
        float key = max(dot(n, uLight), 0.), edge = 1. - max(dot(out1, view), 0.);
        vec3 c = paint.rgb * (uSunColor * key * .34 * mix(.5, 1., TOWN_LIGHT) + uSky * (.35 + .4 * form.a) * uDim);
        #ifdef TOWN
          c += vec3(1.9, .74, .20) * (paint.a * .75 + pow(paint.a, 3.) * 1.6) * (1. - roof) + vec3(2.4, 1.5, .55) * step(.80, shHash(floor(d * 46.))) * roof * 1.4; c *= 1.35;
        #endif
        // Burning: hot cracks between dark ground, strongest around the fires.
        vec4 a = texture2D(uNoise, d.xy * 1.7 + d.z * .9), b = texture2D(uNoise, d.yz * 2.9 - d.x + uTime * .008);
        float near = 0.; for (int i = 0; i < 3; i++) near += exp(-distance(d, uFireDir[i]) * distance(d, uFireDir[i]) * 5.);
        float heat = smoothstep(.42, .75, a.r * .6 + near * .5 + .12) * uCrown, crack = pow(1. - abs(b.g - .5) * 2., 7.) + pow(1. - abs(a.g - .5) * 2., 9.) * .7;
        c = mix(c, c * .22, heat * .85);
        c += vec3(3.4, .75, .10) * heat * crack * (.75 + .25 * sin(uTime * 2.2 + a.r * 30.)) + vec3(1., .22, .03) * heat * heat * .10;
        #ifdef HONEY
          c *= mix(vec3(1.35), vec3(.34, .13, .10), smoothstep(.12, .85, edge));
        #else
        c += vec3(1.5, .42, .09) * uCrown * pow(edge, 2.6) * .8;
        #endif
        c += uRimTint * uRim * pow(edge, 5.) * smoothstep(-.35, .5, dot(out1, uLight) + .2);
        gl_FragColor = vec4(shadeGrade(c), 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <dithering_fragment>
      }`,
  });
  for (const f of faces) ball.add(new Mesh(f, land));

  if (rider) {
    ball.add(rider); let was = 0;
    // The haze of the ground is not meant for this distance.
    rider.traverse((o) => { if (!(o as Mesh).isMesh) return; o.frustumCulled = false; o.onBeforeRender = () => { was = look.uHaze.value.z; look.uHaze.value.z = 0; }; o.onAfterRender = () => { look.uHaze.value.z = was; }; });
  }
  // Flames, or thin air, on one flat piece that faces the camera, behind the ball.
  const halo = new Mesh(new PlaneGeometry(2, 2), new ShaderMaterial({
    uniforms: u, defines: honey ? { HONEY: 1 } : {}, transparent: true, depthWrite: false, premultipliedAlpha: true, blending: CustomBlending, blendEquation: AddEquation, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor,
    vertexShader: "varying vec2 vQ; varying vec3 vW; void main() { vQ = position.xy * 2.1; vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }",
    fragmentShader: `#define SHADE_FRAGMENT
      ${SHADE} varying vec2 vQ; varying vec3 vW; uniform vec3 uMiddle, uLight, uRimTint; uniform float uCrown, uRim;
      void main() {
        float r = length(vQ), h = max(r - .995, 0.), a = atan(vQ.y, vQ.x) / 6.28318;
        if (r > 2.08 || r < .8) discard;
        vec3 side = normalize(vW - uMiddle);
        float lit = smoothstep(-.3, .9, dot(side, uLight));
        vec3 c = uRimTint * uRim * (exp(-h * 60.) * 1.2 + exp(-h * 14.) * .16 + exp(-h * 3.5) * .035) * (.08 + .92 * lit * lit);
        float cover = 0.;
        if (uCrown > .001) {
          // Tongues of different length. The root stays still, the tips move most.
          float slow = texture2D(uNoise, vec2(a, uTime * .02)).r * .6 + texture2D(uNoise, vec2(a * 7. + .37, .5 - uTime * .03)).r * .45, reach = mix(.32, 1.25, slow * slow * 1.35) * (.75 + .35 * uCrown);
          #ifdef HONEY
            reach *= .62;
          #endif
          float t = h / reach;
          vec2 q = vec2(a * 8. + (texture2D(uNoise, vec2(a * 5., h * .5 - uTime * .16)).g - .5) * .55 * t, h * .55 - uTime * .22);
          float n = texture2D(uNoise, q).r * .55 + texture2D(uNoise, q * vec2(2., 1.9) + vec2(.3, -uTime * .13)).g * .45;
          float body = smoothstep(t * .95 - .12, t * .95 + .28, n * (1.18 - t * .45)) * smoothstep(1.35, .5, t);
          float core = smoothstep(.35, 1., body) * exp(-t * 2.4);
          vec3 fire = mix(vec3(.55, .05, .01), vec3(2.3, .52, .05), smoothstep(.1, .75, body)); fire = mix(fire, vec3(4.6, 2.5, .7), core);
          #ifdef HONEY
            fire *= vec3(.85, .42, .45); // Redder than elsewhere, so that the ball is the yellow thing.
          #endif
          float smoke = smoothstep(.45, .8, texture2D(uNoise, vec2(a * 4., h * .7 - uTime * .06)).r) * smoothstep(.25, .6, t) * smoothstep(1.9, .9, t) * .5;
          c += fire * body * uCrown + vec3(1.4, .3, .05) * exp(-h * 3.2) * .22 * uCrown;
          cover = clamp(body * .55 + smoke * (1. - body), 0., 1.) * uCrown; c += vec3(.05, .02, .03) * smoke * (1. - body) * uCrown;
        }
        gl_FragColor = vec4(shadeGrade(c), cover);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  }));
  halo.frustumCulled = false; halo.renderOrder = -40; group.add(halo);
  const q = new Quaternion(), tilt = new Quaternion().setFromAxisAngle(new Vector3(0.3, 0, 0.95).normalize(), 0.35), Y = new Vector3(0, 1, 0), toEye = new Vector3(), faceOf = new Vector3();
  return {
    group,
    set(o) {
      group.position.set(...o.middle); u.uMiddle.value.copy(group.position); u.uSize.value = o.scale; u.uFlat.value = o.flat ? 1 : 0; if (rider) rider.visible = !o.flat;
      ball.scale.setScalar(o.scale); ball.quaternion.copy(tilt).multiply(q.setFromAxisAngle(Y, o.turn));
      if (o.face && o.eye) { toEye.copy(o.eye).sub(group.position).normalize(); ball.quaternion.setFromAxisAngle(toEye, 0.5 + 0.16 * Math.sin(o.turn * 3)).multiply(q.setFromUnitVectors(faceOf.set(...o.face), toEye)); }
      u.uCrown.value = o.crown; u.uRim.value = o.rim; u.uRimTint.value.set(o.rimColor); u.uLight.value.set(...o.light).normalize(); u.uDim.value = o.dim;
    },
    update(camera) {
      halo.up.set(0, 1, 0.001); halo.lookAt(camera.position);
      // Near a ball its edge is wider than its middle.
      const k = (GLOBE_R * u.uSize.value) / camera.position.distanceTo(group.position); halo.scale.setScalar((2.1 * GLOBE_R * u.uSize.value) / Math.sqrt(Math.max(0.05, 1 - k * k)));
    },
    dispose() { land.dispose(); halo.geometry.dispose(); halo.material.dispose(); },
  };
}
