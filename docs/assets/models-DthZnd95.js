import{$ as e,Ft as t,Ot as n,Pt as r,S as i,T as a,Tt as o,W as s,X as c,et as l,f as u,it as d,l as ee,ot as f,r as te,rt as p,s as m,st as h,w as g,wt as _,yt as ne}from"./shade-BJTo4Pj1.js";var re=`
vec3 iceColor(vec3 paint, vec3 n, vec3 v, vec2 at, vec2 slide, float dist) {
  float straight = clamp(dot(n, v), 0., 1.), lod = clamp(log2(dist * .22), 0., 5.);
  // Two layers inside. The deeper one slides more when the eye moves, and that reads as depth.
  float deep = textureLod(uNoise, (at - slide * .75) * .22, lod).r, near = textureLod(uNoise, (at - slide * .30) * vec2(.30, .17) + deep * .22, lod).g;
  float cloud = smoothstep(.42, .72, deep), sheet = smoothstep(.45, .85, near) * smoothstep(.40, .75, deep);
  vec3 inside = mix(vec3(.006, .060, .110), vec3(.020, .235, .320), cloud) + vec3(.10, .30, .33) * sheet * .55;
  // Looked at from the side the way through the ice is short and pale. Looked into, it is long and dark.
  // Paint that is nearly black marks the thick middle of a plate: no light comes back from there.
  float light = dot(paint, vec3(.3, .5, .2)), thin = smoothstep(.012, .080, light); inside *= mix(vec3(.18, .30, .48), vec3(1.), thin);
  float side = (1. - straight) * mix(.72, 1., thin); inside = mix(inside, vec3(.26, .62, .70), side * side * .85);
  return mix(inside, paint, smoothstep(.16, .62, light));
}
/** Mirror light of the sky and the sun, for devices without a reflection picture. */
vec3 iceShine(vec3 n, vec3 v, vec3 up, vec3 sun, vec3 sunColor, float party) {
  vec3 r = reflect(-v, n); float f = 1. - clamp(dot(n, v), 0., 1.); f = .05 + .75 * f * f * f * f;
  float spot = max(dot(r, sun), 0.); spot *= spot; spot *= spot; spot *= spot; spot *= spot; spot *= spot;
  return skyLight(r, up, party) * f * 1.6 + sunColor * (spot * .55);
}`,ie=`?v=3151d2a5`,v=e=>`./${e}${ie}`,y={uLamps:{value:null},uLampOn:{value:0}},ae=`
uniform samplerCube uLamps; uniform float uLampOn; varying float vLamp;
/** high: metres over the street. */
float lampAt(vec3 p, vec3 n, float high) { if (uLampOn < .5 || uGlobe < .5) return 0.; vec3 u = normalize(p), side = n - u * dot(n, u); return textureLod(uLamps, normalize(p / 16. + side * .055), 3.).a * exp(-high * high * .16) * (.55 + .45 * clamp(dot(n, u) + .6, 0., 1.)); }`,b=`vec3(2.9, 1.42, .44)`,x=e=>({names:[`rocket${e}`],hero:!0,look:{rim:.8},glow:[1.7,1.7]}),S={rocket1:x(1),rocket2:x(2),rocket3:x(3),rocket4:x(4),rocket5:x(5),village:{names:`house0.house1.house2.house0burned.house1burned.house2burned.lamp.fence.bridge.well.tree0.tree1.tree2.tree0far.tree1far.tree2far.bush0.bush1.rock0.rock1.rock2.rim0.rim1.rim2.flower0.flower1`.split(`.`),look:{rim:.25,snow:.95,thin:.5},glow:[.3,2.6],village:!0},ice:{names:`cabin0.cabin1.cabin2.cabin0burned.cabin1burned.cabin2burned.icehouse0.icelamp.sledge.fir0.fir1.fir0far.fir1far.crystal0.crystal1.crystal2.slab0.slab1.slab2.slab0far.slab1far.slab2far.drift0.geyser.waterfall.icepillar0.icepillar1.block0.block1.block2.block3.spaceplant`.split(`.`),look:{rim:.25,snow:.6,thin:.5},glow:[1.5,2.6],village:!0,ice:!0},floats:{names:[`land0`,`land1`,`land2`,`wheel`,`star`,`ornament0`,`ornament1`,`ornament2`,`present0`,`present1`,`present2`,`racecar`,`icechunk`,`shell0`,`shell1`,`shell2`,`sprinkle`],look:{rim:.6},hero:!0},red:{names:[`clay0`,`clay1`,`clay2`,`clay0burned`,`clay1burned`,`clay2burned`,`cactus0`,`cactus1`,`cactus0far`,`cactus1far`,`arch0`,`mesa0`,`mesa1`,`mesa2`,`spring`,`jar`,`chime`,`feather`,`rib`,`streetlamp`,`clock`,`comet`,`drop`],look:{rim:.35,snow:0,thin:.35},glow:[1.5,2.6],village:!0,breath:!0},green:{names:`giftribbon.giftknot.giftpaper.giftbox.giftgate.giftmoss.teapot0.gourd0.gourd1.teapot0burned.gourd0burned.gourd1burned.clover0.clover1.clover0far.clover1far.fern0.fern0far.fernroll0.toadstool0.toadstool0far.lantern0.lantern0far.mossrock0.mossrock1.mossrock2.ribbonpath.ribbonpathburned.leafhat`.split(`.`),look:{rim:.3,snow:0,thin:.3},glow:[1.5,2.6],village:!0,light:!0,swaps:`awake`},orange:{names:`town0.town1.town2.town3.town0burned.town1burned.town2burned.town3burned.town0far.town1far.town2far.town3far.clocktower.stairs.skybridge.skybridgefar.bay.curtainL.curtainR.burnedL.burnedR.cat.bather.baker.stall.stallfar.lamppost.lamppostfar.washline.washlinefar.apple.landbite`.split(`.`),look:{rim:.35,snow:0,thin:.35},glow:[1.25,2.6],village:!0,paint:!0,swaps:`awake`},honey:{names:`hive0.hive1.hive2.hive0burned.hive1burned.hive2burned.hive0far.hive1far.hive2far.combhill.comb0.comb1.lid.lidhot.lidopen.drip.driphot.bee.beefly.beeyawn.beefar.lampflower0.lampflower1.lampflower0far.cellfloor0.cellfloor1.cellfloor2.cellfloor0far.cellfloor1far.cellfloor2far.dewdrop.landwax`.split(`.`),look:{rim:.35,snow:0,thin:.35},glow:[1.8,2.8],village:!0,honey:!0,light:!0,swaps:`awake`},honeycomb:{names:[`domewall0`,`domewall1`,`domecrown`,`domefloor0`,`domefloor1`,`waxcone`,`waxicicle`,`hangcomb0`,`hangcomb1`,`honeydrop`,`splash`,`cradle`,`honeypot`,`domegate`],look:{rim:.3,snow:0},glow:[1.6,2.6],village:!0,honey:!0,light:!0,swaps:`asleep`},sea:{names:[`lighthouse`,`sealamp`,`isle0`,`stilt0`,`ferry`,`boat0`],look:{rim:.35,snow:0,thin:.35},glow:[1.5,2.6],village:!0,fill:[.3,.23,.19],light:!0,swaps:`awake`},attic:{names:[`storey0`,`storey1`,`atticbay`,`atticfloor`,`atticwall`,`horse`,`bear`,`blocks`,`toydrum`,`spintop`,`chest`,`hanglamp`],look:{rim:.35,snow:0,thin:.35},glow:[2.1,3],village:!0,paint:!0,swaps:`asleep`},workshop:{names:[`dollhouse`,`jackbox`,`boxstack`,`toyspring`,`papertree`,`clockwheel`],look:{rim:.35,snow:0},glow:[1.6,2.2],village:!0,light:!0,swaps:`asleep`},sleeper:{names:[`sleeper`],look:{rim:.35,snow:0},glow:[1.8,2.6]},cast:{names:[`kid0`,`kid1`,`monster`],look:{rim:.5},glow:[2,2]}},C=new Map(Object.entries(S).flatMap(([e,t])=>t.names.map(t=>[t,e]))),w=new Map,T=new Map,E=new Map,D=new Map,O=new Map,k=e=>v(`models/${e}`);async function oe(e,t){let n=new Set(e.map(e=>{let t=C.get(e);if(!t)throw Error(`No model named ${e}`);return t}));await Promise.all([...n].map(e=>{let n=D.get(e);return n||(n=K(e,t),D.set(e,n),n.catch(()=>D.delete(e))),n}))}function A(e){let t=G(e),n=T.get(t.pack),r=new s;if(r.name=e,!t.bones.length)return r.add(new d(t.geometry,n)),r;let a=new o(t.geometry,n),c=new Map;for(let e of t.bones){let t=new i;t.name=e.name,t.position.fromArray(e.pos),t.quaternion.set(e.rot[1],e.rot[2],e.rot[3],e.rot[0]);let n=e.parent?c.get(e.parent):a;e.parent&&(n.updateMatrixWorld(!0),new p().copy(n.matrixWorld).invert().multiply(new p().compose(t.position,t.quaternion,t.scale)).decompose(t.position,t.quaternion,t.scale)),n.add(t),t.updateMatrixWorld(!0),t.userData.rest={position:t.position.clone(),quaternion:t.quaternion.clone()},c.set(e.name,t)}return a.bind(new _([...c.values()])),a.boundingSphere=t.geometry.boundingSphere.clone(),a.boundingSphere.radius*=1.35,r.add(a),r}function j(e,t){let n=G(e);return[new c(n.geometry,T.get(n.pack),t)]}var M=e=>G(e).geometry,N=e=>T.get(G(e).pack),P=(e,t)=>Q(G(e).pack,t);function F(e){for(let t of new Set(e.map(e=>C.get(e)))){for(let[e,n]of w)n.pack===t&&(n.geometry.dispose(),w.delete(e));let e=T.get(t);e?.map?.dispose(),e?.normalMap?.dispose(),e?.dispose(),T.delete(t),E.delete(t),D.delete(t),O.get(t)?.ready?.forEach(e=>e.close()),O.delete(t)}}function I(e){for(let t of new Set(e.map(e=>C.get(e)))){let e=O.get(t),n=E.get(t);if(e?.awake&&n){e.awake=!1;for(let e of[n.color,n.relief])e.dispose(),e.image.close?.(),e.image=B(e===n.color),e.needsUpdate=!0}}}function L(e){return Promise.all([...new Set(e.map(e=>C.get(e)))].map(e=>{let t=O.get(e);return!t||t.awake||t.ready?null:t.next??=z(e,t).then(n=>{t.next=null,O.get(e)===t&&!t.awake?t.ready=n:n.forEach(e=>e.close())},()=>{t.next=null,t.awake=!0})}))}function R(e,t){let n=!0;for(let r of new Set(e.map(e=>C.get(e)))){let i=O.get(r),a=E.get(r);i&&!i.awake&&a&&(i.ready?([a.color,a.relief].forEach((e,n)=>{e.dispose(),e.image.close?.(),e.image=i.ready[n],e.needsUpdate=!0,t(e)}),i.ready=null,i.awake=!0):(n=!1,L(e)))}return n}var z=(e,t)=>Promise.all([Y(t.files[0]),Y(t.files[1],!!S[e].light&&t.tier===`mid`)]);function B(e){let t=new OffscreenCanvas(4,4),n=t.getContext(`2d`);return n.fillStyle=e?`#8a8070`:`#8080ff`,n.fillRect(0,0,4,4),t.transferToImageBitmap()}function V(e,t){for(let n=1;n<=3;n++){let r=e.getObjectByName(`leg${n}`),i=e.getObjectByName(`foot${n}`);if(!r||!i)return;r.quaternion.copy(r.userData.rest.quaternion),r.rotateX(.33*t),i.position.copy(i.userData.rest.position).addScaledVector(H.set(0,1,0).applyQuaternion(i.quaternion),.17*t)}}var H=new t;function U(e,t){for(let n=0;n<4;n++){let r=e.getObjectByName(`wheel${n}`);r&&(r.rotation.x=t)}}function W(e,t){for(let n of[`water`,`water2`])e.getObjectByName(n)?.scale.setX(Math.max(.001,t))}function G(e){let t=w.get(e);if(!t)throw Error(`Model ${e} is not loaded`);return t}async function K(e,t){let n=S[e],r=t===`low`?`-s`:``,i=[`${e}-color${r}.webp`,`${e}-relief${r}.webp`],[a,o,s]=n.swaps?await se(e,i,t):await Promise.all([fetch(k(`${e}.bin`)).then(q),X(i[0],t),X(i[1],t,n.light&&t===`mid`)]);o.colorSpace=ne,ce(a,e),E.set(e,{tier:t,color:o,relief:s}),T.set(e,Q(e))}async function q(e){if(!e.ok||!e.body)throw Error(`${e.url} ${e.status}`);return new Response(e.body.pipeThrough(new DecompressionStream(`deflate`))).arrayBuffer()}async function se(e,t,n){let r=S[e].swaps===`awake`,[i,...a]=await Promise.all([fetch(k(`${e}.bin`)).then(q),...t.map(J)]),o={files:a,tier:n,awake:r,next:null,ready:null};O.set(e,o);let[s,c]=r?await z(e,o):[B(!0),B(!1)];return[i,Z(s,n),Z(c,n)]}async function J(e){let t=await fetch(k(e));if(!t.ok)throw Error(`${t.url} ${t.status}`);return t.blob()}async function Y(e,t=!1){let n={premultiplyAlpha:`none`,colorSpaceConversion:`none`},r=await createImageBitmap(e,n);if(t){let e=r;r=await createImageBitmap(e,{...n,resizeWidth:e.width/2,resizeHeight:e.height/2,resizeQuality:`high`}),e.close()}return r}var X=async(e,t,n=!1)=>Z(await Y(await J(e),n),t);function Z(t,r){let i=new n(t);return i.flipY=!1,i.magFilter=e,i.minFilter=l,i.anisotropy=r===`high`?8:r===`mid`?4:2,i.needsUpdate=!0,i}function ce(e,t){let n=new DataView(e).getUint32(0,!0),r=new Uint8Array(e),i=JSON.parse(new TextDecoder().decode(r.subarray(4,4+n))),o=4+n,s=e=>{let t=new Uint16Array(e);for(let n=0,i=0;n<e;n++){let a=r[o+n]|r[o+e+n]<<8;i=i+(a>>>1^-(a&1))&65535,t[n]=i}return o+=e*2,t},c=e=>{let t=new Uint8Array(e);for(let n=0,i=0;n<e;n++)i=i+r[o+n]&255,t[n]=i;return o+=e,t};for(let e of i.meshes){let n=e.verts,r=new a,i=new Float32Array(n*3),o=new Float32Array(n*2),l=new Int8Array(n*4),u=new Uint8Array(n*4);for(let t=0;t<3;t++){let r=s(n),a=(e.max[t]-e.min[t])/65535;for(let o=0;o<n;o++)i[o*3+t]=e.min[t]+r[o]*a}for(let e=0;e<2;e++){let t=s(n);for(let r=0;r<n;r++)o[r*2+e]=t[r]/65535}for(let e=0;e<3;e++){let t=c(n);for(let r=0;r<n;r++)l[r*4+e]=t[r]}for(let e=0;e<4;e++){let t=c(n);for(let r=0;r<n;r++)u[r*4+e]=t[r]}let d=c(n);if(r.setAttribute(`position`,new g(i,3)),r.setAttribute(`normal`,new g(l,4,!0)),r.setAttribute(`uv`,new g(o,2)),r.setAttribute(`aFlag`,new g(u,4,!0)),e.bones.length){let e=new Uint8Array(n*4),t=new Uint8Array(n*4);for(let r=0;r<n;r++)e[r*4]=d[r],t[r*4]=255;r.setAttribute(`skinIndex`,new g(e,4)),r.setAttribute(`skinWeight`,new g(t,4,!0))}r.setIndex(new g(s(e.tris*3),1)),r.computeBoundingBox(),r.computeBoundingSphere(),w.set(e.name,{geometry:r,bones:e.bones,pack:t})}}function Q(e,t){let n=S[e],{tier:i,color:a,relief:o}=E.get(e),s=n.hero||i!==`low`,c=s?new h({map:a,normalMap:o}):new f({map:a,normalMap:o});c.name=e;let l={value:new r(...n.glow??[1,1])};return c.userData.glow=l,te(c,{...n.look,extra:{name:`model ${s} ${n.village??!1} ${n.ice??!1}${n.breath?` breath`:``}${n.paint?` paint`:``}${n.honey?` honey`:``}${n.fill?` fill`:``} ${t?.name??``}`,change(e){e.uniforms.uGlow=l,e.vertexShader=e.vertexShader.replace(`void main() {`,`attribute vec4 aFlag; varying vec4 vFlag;
void main() {
 vFlag = aFlag;`),e.fragmentShader=e.fragmentShader.replace(`void main() {`,`varying vec4 vFlag; uniform vec2 uGlow;
void main() {`).replace(`#include <map_fragment>`,`vec4 tex = texture2D(map, vMapUv); diffuseColor.rgb *= tex.rgb; float lamp = vFlag.y;`).replace(`#include <roughnessmap_fragment>`,`float roughnessFactor = clamp(1. - tex.a, .05, 1.);`).replace(`#include <metalnessmap_fragment>`,`float metalnessFactor = vFlag.x;`).replace(`#include <emissivemap_fragment>`,`
            totalEmissiveRadiance += diffuseColor.rgb * diffuseColor.rgb * (lamp * mix(uGlow.x, uGlow.y, vParty));
            diffuseColor.rgb *= 1. - .75 * lamp;`),n.village&&le(e,!!n.breath),n.paint&&$(e),n.fill&&(e.fragmentShader=e.fragmentShader.replace(`diffuseColor.rgb *= 1. - .75 * lamp;`,`diffuseColor.rgb *= 1. - .75 * lamp; totalEmissiveRadiance += diffuseColor.rgb * vec3(${n.fill.map(e=>e.toFixed(3)).join(`, `)});`)),n.honey&&function(e){e.vertexShader=e.vertexShader.replace(`#include <project_vertex>`,`
    if (aFlag.z > .15 && aFlag.z < .45) {
      float beat = modelMatrix[3].x * 3.;
      #ifdef USE_INSTANCING
        beat += instanceMatrix[3].x * 3. + instanceMatrix[3].z * 5.;
      #endif
      transformed.y += .42 * max(abs(transformed.x) - .17, 0.) * sin(uTime * 34. + beat);
    }
    // A string of honey swells where more of it runs down. Hot honey (it has a glow) runs four times as fast.
    if (aFlag.z > .5 && aFlag.w > .75) transformed.xz *= 1. + .34 * smoothstep(.2, 1., sin(transformed.y * 7. + uTime * (aFlag.y > .1 ? 7. : 1.6)));
    #include <project_vertex>`),e.fragmentShader=e.fragmentShader.replace(`varying vec4 vFlag; uniform vec2 uGlow;
void main() {`,`varying vec4 vFlag; uniform vec2 uGlow;
${u}
void main() {`).replace(`float lamp = vFlag.y;`,`float amber = step(.5, vFlag.z) * (1. - step(.25, vFlag.w) * step(vFlag.w, .75)), warm = vFlag.y * amber, lamp = vFlag.y * (1. - amber);
      // Straw is golden: the violet sky would turn its brown into stone. Pale strands get less of it, or straw looks like split wood.
      float straw = (1. - amber) * (1. - step(.1, vFlag.y)) * (1. - step(.4, vFlag.x)) * (1. - step(.25, vFlag.w) * step(vFlag.w, .75)) * smoothstep(1.25, 1.9, tex.r / max(tex.b, .004)); diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(1.50, 1.42, .58) * (1. - .16 * smoothstep(.10, .60, tex.g)), straw);`).replace(`directLight.direction = normalize(`,`
      if (amber > .5) {
        vec3 toEye = normalize(vViewPosition), wV = transformNormalByInverseViewMatrix(toEye, viewMatrix), along = toEye * tbn, paint = honeyThrough(honeyDepth(diffuseColor.rgb)); // the baked shade has blue in it, and blue on amber looks like plums
        float clear = smoothstep(.62, .86, tex.a);
        reflectedLight.directDiffuse += honeyLight(paint, clear, wN, wV, vSun, vSunC, wUp, vParty, vMapUv * 16., along.xy / (max(along.z, 0.) + .35), length(vViewPosition));
        // Fire behind it: only thin places and cracks let it out.
        totalEmissiveRadiance += warm * mix(uGlow.x, uGlow.y, vParty) * (paint * paint * vec3(1.7, 1.25, .8) + paint * vec3(.10, .03, .0));
        // Wax has a pale bloom on its skin, most where the paint is thin. Without it the yellow looks like plastic.
        material.diffuseColor = mix(mix(paint, vec3(.80, .66, .50), .22 * smoothstep(.15, .6, paint.g)) * .60, paint * .10, clear);
        #ifdef STANDARD
          material.diffuseContribution = material.diffuseColor; // The violet sky must not shine back from a deep cell, or the hole looks like a plum.
          material.specularColor = material.specularColorBlended = mix(vec3(.03, .024, .014) * smoothstep(.06, .45, paint.g), vec3(.012), clear); material.specularF90 = mix(.25, 1., clear); material.roughness = mix(material.roughness, .42, clear);
        #endif
        reflectedLight.directDiffuse += honeyShine(wN, wV, wUp, vSun, vSunC, vParty, clear);
      } else if (straw > .01) { // Light comes through loose stalks at the edge.
        float brim = 1. - abs(dot(wN, normalize(cameraPosition - vW))); totalEmissiveRadiance += diffuseColor.rgb * vSunC * straw * (brim * brim * brim * .30 + .035);
      }
      directLight.direction = normalize(`)}(e),n.ice&&function(e){e.fragmentShader=e.fragmentShader.replace(`varying vec4 vFlag; uniform vec2 uGlow;
void main() {`,`varying vec4 vFlag; uniform vec2 uGlow;
${re}
void main() {`).replace(`float lamp = vFlag.y;`,`float ice = step(.5, vFlag.z), warm = vFlag.y * ice, lamp = vFlag.y * (1. - ice); vec3 icy = vec3(0.);
      // A crystal between the eye and the rocket dissolves before it fills the picture.
      if (ice > .5 && smoothstep(4.8, 3.6, length(vViewPosition)) > fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715))))) discard;`).replace(`directLight.direction = normalize(`,`
      if (ice > .5) {
        vec3 toEye = normalize(vViewPosition), wV = transformNormalByInverseViewMatrix(toEye, viewMatrix), along = toEye * tbn;
        icy = iceColor(diffuseColor.rgb, wN, wV, vMapUv * 16., along.xy / (max(along.z, 0.) + .35), length(vViewPosition));
        material.diffuseColor = icy;
        // Sun that comes through from behind, and light that wanders around inside.
        float through = max(dot(wV, -vSun), 0.);
        reflectedLight.directDiffuse += icy * (vSunC * (.05 + .30 * through * through) + skyLight(-wV, wUp, vParty) * .45);
        totalEmissiveRadiance += warm * mix(uGlow.x, uGlow.y, vParty) * vec3(1., .36, .07) * (.25 + .75 * clamp(dot(wN, wV), 0., 1.)) * 1.5 * clamp((diffuseColor.r - diffuseColor.b) * 1.6, 0., 1.);
        #ifdef STANDARD
          material.diffuseContribution = icy; material.specularColor = material.specularColorBlended = vec3(.06);
        #else
          reflectedLight.directDiffuse += iceShine(wN, wV, wUp, vSun, vSunC, vParty);
        #endif
      } else {
        // Painted snow gets the tones of the snow on the ground: less white, and turquoise where the light leaves it.
        vec3 d = material.diffuseColor; float white = smoothstep(.42, .62, min(d.r, min(d.g, d.b))), turn = dot(wN, vSun);
        material.diffuseColor = mix(d, d * vec3(.70, .75, .80), white); reflectedLight.directDiffuse += white * vec3(.02, .10, .13) * vSunC.g * .22 * smoothstep(.55, .0, abs(turn - .05));
        #ifdef STANDARD
          material.diffuseContribution = material.diffuseColor * (1. - metalnessFactor);
        #endif
      }
      directLight.direction = normalize(`)}(e),t?.change(e)}}}),c}function le(e,t){t&&(Object.assign(e.uniforms,ee),e.vertexShader=e.vertexShader.replace(`void main() {`,`${m}
void main() {`)),e.vertexShader=e.vertexShader.replace(`#include <project_vertex>`,`
    if (aFlag.w > .75) {
      vec3 place = modelMatrix[3].xyz;
      #ifdef USE_INSTANCING
        place += instanceMatrix[3].xyz;
      #endif
      float phase = dot(place, vec3(.7, .9, .5)), h = max(transformed.y, 0.);
      transformed.xz += .02 * h * vec2(sin(uTime * 1.2 + phase), .6 * sin(uTime * 1.6 + phase * 1.3));
      transformed += .012 * sin(uTime * 3.1 + phase + transformed.yzx * 9.);${t?`
      // Cloth leans away from the breath and flaps in it.
      #ifdef USE_INSTANCING
        transformed += (awayAt(normalize(place)) * mat3(instanceMatrix)) * h * (.045 * uBreath + .022 * abs(uBreath) * sin(uTime * 11. + transformed.y * 5. + transformed.x * 4. + phase));
      #endif`:``}
    }
    #include <project_vertex>`),e.fragmentShader=e.fragmentShader.replace(`uFinish.y * (`,`uFinish.y * step(.75, vFlag.w) * (`).replace(`float lamp = vFlag.y;`,`float lamp = vFlag.y;
      if (vFlag.w > .25 && vFlag.w < .75) {
        vec4 n = texture2D(uNoise, vMapUv * 5.);
        diffuseColor.rgb = mix(diffuseColor.rgb * .55, vec3(.018, .015, .02), smoothstep(.25, .6, n.r * .7 + n.g * .4));
        lamp = 0.;
      }`).replace(`directLight.direction = normalize(`,`
      #ifdef STANDARD
        material.diffuseContribution = material.diffuseColor * (1. - metalnessFactor);
        material.specularColor *= .3; material.specularColorBlended = mix(material.specularColor, material.specularColorBlended, metalnessFactor);
      #endif
      directLight.direction = normalize(`)}function $(e){Object.assign(e.uniforms,y),e.vertexShader=e.vertexShader.replace(`void main() {`,`${ae}
void main() {`).replace(`vSun = sunAt(vW);`,`vSun = sunAt(vW);
    #ifdef USE_COLOR_ALPHA
      float high = color.a * 8.;
    #else
      float high = max(position.y, 0.);
    #endif
    vLamp = lampAt(vW, transformNormalByInverseViewMatrix(transformedNormal, viewMatrix), high);`),e.fragmentShader=e.fragmentShader.replace(`void main() {`,`varying float vLamp; uniform float uLampOn;
void main() {`),e.fragmentShader=e.fragmentShader.replace(`#include <color_fragment>`,`
      float paint = step(.1, vFlag.w) * step(vFlag.w, .6), spill = paint * step(vFlag.w, .25) * step(vFlag.y, .02) * smoothstep(.12, .75, tex.r - tex.b);
      #if defined(USE_COLOR) || defined(USE_COLOR_ALPHA)
        diffuseColor.rgb *= mix(vec3(1.), vColor.rgb, paint);
        // Most slate roofs of the city are tiles of burnt orange. Which ones, the tint decides.
        if (uLampOn > .5 && paint < .5 && lamp < .02) { float slate = smoothstep(1.02, 1.35, tex.b / max(tex.r, .004)), l = dot(tex.rgb, vec3(.3, .5, .2)); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(1.9, .62, .26) * l * 1.5, slate * step(vColor.b, .3) * step(.002, abs(vColor.b - .0394)));
          // Awnings: orange and cream.
          float red = smoothstep(1.35, 2., tex.r / max(tex.g, .004)) * step(.12, tex.r); if (vColor.b < .048 && vColor.b > .0415 && vColor.g > .36) diffuseColor.rgb = mix(diffuseColor.rgb * vec3(1., .90, .70), vec3(1., .33, .035) * max(tex.r, .3), red); }
      #endif`).replace(`diffuseColor.rgb *= 1. - .75 * lamp;`,`diffuseColor.rgb *= 1. - .75 * lamp; totalEmissiveRadiance += vec3(1., .40, .09) * (spill * .30 * mix(uGlow.x, uGlow.y, vParty)) + diffuseColor.rgb * (${b} * vLamp * .95 + vec3(.62, .36, .20) * uLampOn * (.55 + .45 * paint));`)}export{v as _,M as a,N as c,W as d,U as f,y as g,b as h,V as i,A as l,R as m,P as n,j as o,L as p,F as r,oe as s,S as t,I as u};