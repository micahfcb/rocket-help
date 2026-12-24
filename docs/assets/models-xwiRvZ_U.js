import{$ as e,Dt as t,K as n,L as r,M as i,Ot as a,U as o,X as s,Z as c,_ as l,_t as u,et as d,ft as ee,h as te,l as ne,q as re,r as f,s as p,st as m,v as h,vt as ie,xt as ae}from"./shade-nwKnEW-C.js";var g=`
/** Red fades late but then quickly: without the second part a deep cell is a red disc instead of a brown hole. */
vec3 honeyThrough(float d) { return exp(-vec3(.20, .46, 2.0) * d - vec3(.011, 0., 0.) * d * d); }
/** The sky as honey gives it back: a violet sky on amber would look like plums. */
vec3 honeySky(vec3 sky, float warm) { return mix(sky, dot(sky, vec3(.3, .5, .2)) * vec3(1.18, 1., .62), warm); }
float honeyDepth(vec3 paint) { return -log(max(paint.g, .02)) / .46; }
/**
 * Light that comes out of honey (clear 1) or wax (clear 0). Linear colour, without the mirror light on the surface.
 *   n, v, sun, up  normal, to the eye, to the sun, up: the same space, unit length
 *   at, slide      as for iceColor: a place on the surface (1.5 units per metre), and the way the eye moves along it
 */
vec3 honeyLight(vec3 paint, float clear, vec3 n, vec3 v, vec3 sun, vec3 sunColor, vec3 up, float party, vec2 at, vec2 slide, float dist) {
  float straight = clamp(dot(n, v), 0., 1.), d = honeyDepth(paint), lod = clamp(log2(dist * .22), 0., 5.);
  // Slow clouds under the skin slide when the eye moves: that reads as depth. From the side the way through is short.
  float cloud = textureLod(uNoise, (at - slide * .55) * .13 + vec2(0., uTime * .003), lod).r;
  d *= mix(1., (.18 + 1.05 * straight * straight) * (.55 + .90 * cloud), clear);
  vec3 c = honeyThrough(d);
  float front = .5 + .5 * dot(n, sun), behind = max(dot(v, -sun), 0.);
  // Sun that wanders inside: most on the lit side, some comes out at the side away from the sun, and much when the sun stands behind.
  float wander = mix(.20, .15, clear) * front * front + mix(.08, .24, clear) * pow(max(1. - front, 0.), 2.) + .40 * behind * behind * behind;
  vec3 lit = c * (sunColor * wander + honeySky(skyLight(-v, up, party), .85) * mix(.10, .46, clear));
  // Wax is milky: a little of the cool sky comes straight back from the skin, and that keeps the shade from turning into custard.
  lit += (1. - clear) * honeySky(skyLight(n, up, party), .80) * vec3(.090, .080, .075) * (.12 + .88 * smoothstep(.08, .5, paint.g));
  // Bubbles hang in clear honey.
  float bub = textureLod(uNoise, (at - slide * .35) * .30, lod).b, ring = smoothstep(.13, .09, bub) * clear * smoothstep(9., 3., dist);
  return lit + honeyThrough(d * .4) * sunColor * ring * .05;
}
/** What little light honey throws back: one long soft streak and a breath of sky at flat angles. More than this, and it looks like polished metal. */
vec3 honeyShine(vec3 n, vec3 v, vec3 up, vec3 sun, vec3 sunColor, float party, float clear) {
  vec3 r = reflect(-v, n); float f = 1. - clamp(dot(n, v), 0., 1.); f = .02 + .22 * f * f * f * f;
  // The light stands high beside the eye. The streak is narrow across and long from top to bottom, as on a spoon full of honey.
  vec3 side = normalize(cross(up, v) + vec3(1e-4)), to = normalize(up * .8 + v * .7 + side * .55), lift = cross(to, side);
  vec2 off = vec2(dot(r, side) - dot(to, side), dot(r, lift)); float ahead = smoothstep(.1, .6, dot(r, to));
  float streak = exp(-off.x * off.x * 42. - off.y * off.y * 3.2) * ahead, s = max(dot(r, sun), 0.); s *= s; s *= s; s *= s;
  return honeySky(skyLight(r, up, party), .75) * f * mix(.6, 1., clear) + sunColor * vec3(1., .92, .72) * streak * .16 * clear + sunColor * s * .05 * (1. - clear);
}`,_=Math.PI/180,oe=new a(1,1,1),v=[[-76,23],[-38,21],[0,23],[38,21],[76,23],[-54,55],[0,54],[54,55]];function se(e){let t=v[e][0]*_,n=v[e][1]*_,r=new a(Math.sin(t)*Math.cos(n),Math.sin(n),Math.cos(t)*Math.cos(n)),i=new a(0,1,0).cross(r).normalize();return new s().makeBasis(i,new a().crossVectors(r,i),r).setPosition(r.x*5.46,r.y*5.46-.6,r.z*5.46)}var y=[[`comb0`,-102,5.5,58,14,1.05],[`comb0`,104,5.6,-62,16,.95],[`comb1`,138,5.4,-30,14,1.05],[`comb1`,-140,5.6,20,12,1.15]];function ce(e){let[,t,n,r,o,c]=y[e],l=t*_,u=new a(Math.sin(l),0,Math.cos(l)),d=new m().setFromAxisAngle(new a(u.z,0,-u.x),o*_).multiply(new m().setFromEuler(new i(0,r*_,0)));return new s().compose(u.multiplyScalar(n).setY(-n*n/32),d,oe.clone().multiplyScalar(c))}var b=e=>new s().makeRotationY(-e*45*_);function x(e=13.4){let t=1.1*Math.sqrt(3),n=[];for(let r=-6;r<=6;r++)for(let i=-6;i<=6;i++){let a=t*(2.5*r+.5*i),o=t*(Math.sqrt(3)/2*r+1.5*Math.sqrt(3)*i);Math.hypot(a,o)<e+2.9&&n.push(new s().makeTranslation(a,0,o))}return n}var S=`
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
}`,C=`?v=471d7931`,w=e=>`./${e}${C}`,T={uLamps:{value:null},uLampOn:{value:0}},le=`
uniform samplerCube uLamps; uniform float uLampOn; varying float vLamp;
/** high: metres over the street. */
float lampAt(vec3 p, vec3 n, float high) { if (uLampOn < .5 || uGlobe < .5) return 0.; vec3 u = normalize(p), side = n - u * dot(n, u); return textureLod(uLamps, normalize(p / 16. + side * .055), 3.).a * exp(-high * high * .16) * (.55 + .45 * clamp(dot(n, u) + .6, 0., 1.)); }`,E=`vec3(2.9, 1.42, .44)`,D=e=>({names:[`rocket${e}`],hero:!0,look:{rim:.8},glow:[1.7,1.7]}),O={rocket1:D(1),rocket2:D(2),rocket3:D(3),rocket4:D(4),rocket5:D(5),village:{names:`house0.house1.house2.house0burned.house1burned.house2burned.lamp.fence.bridge.well.tree0.tree1.tree2.tree0far.tree1far.tree2far.bush0.bush1.rock0.rock1.rock2.rim0.rim1.rim2.flower0.flower1`.split(`.`),look:{rim:.25,snow:.95,thin:.5},glow:[.3,2.6],village:!0},ice:{names:`cabin0.cabin1.cabin2.cabin0burned.cabin1burned.cabin2burned.icehouse0.icelamp.sledge.fir0.fir1.fir0far.fir1far.crystal0.crystal1.crystal2.slab0.slab1.slab2.slab0far.slab1far.slab2far.drift0.geyser.waterfall.icepillar0.icepillar1.block0.block1.block2.block3.spaceplant`.split(`.`),look:{rim:.25,snow:.6,thin:.5},glow:[1.5,2.6],village:!0,ice:!0},floats:{names:[`land0`,`land1`,`land2`,`wheel`,`star`,`ornament0`,`ornament1`,`ornament2`,`present0`,`present1`,`present2`,`racecar`,`icechunk`,`shell0`,`shell1`,`shell2`,`sprinkle`],look:{rim:.6},hero:!0},red:{names:[`clay0`,`clay1`,`clay2`,`clay0burned`,`clay1burned`,`clay2burned`,`cactus0`,`cactus1`,`cactus0far`,`cactus1far`,`arch0`,`mesa0`,`mesa1`,`mesa2`,`spring`,`jar`,`chime`,`feather`,`rib`,`streetlamp`,`clock`,`comet`,`drop`],look:{rim:.35,snow:0,thin:.35},glow:[1.5,2.6],village:!0,breath:!0},green:{names:`giftribbon.giftknot.giftpaper.giftbox.giftgate.giftmoss.teapot0.gourd0.gourd1.teapot0burned.gourd0burned.gourd1burned.clover0.clover1.clover0far.clover1far.fern0.fern0far.fernroll0.toadstool0.toadstool0far.lantern0.lantern0far.mossrock0.mossrock1.mossrock2.ribbonpath.ribbonpathburned.leafhat`.split(`.`),look:{rim:.3,snow:0,thin:.3},glow:[1.5,2.6],village:!0,light:!0,swaps:`awake`},orange:{names:`town0.town1.town2.town3.town0burned.town1burned.town2burned.town3burned.town0far.town1far.town2far.town3far.clocktower.stairs.skybridge.skybridgefar.bay.curtainL.curtainR.burnedL.burnedR.cat.bather.baker.stall.stallfar.lamppost.lamppostfar.washline.washlinefar.apple.landbite`.split(`.`),look:{rim:.35,snow:0,thin:.35},glow:[1.25,2.6],village:!0,paint:!0,swaps:`awake`},honey:{names:`hive0.hive1.hive2.hive0burned.hive1burned.hive2burned.hive0far.hive1far.hive2far.combhill.comb0.comb1.lid.lidhot.lidopen.drip.driphot.bee.beefly.beeyawn.beefar.lampflower0.lampflower1.lampflower0far.cellfloor0.cellfloor1.cellfloor2.cellfloor0far.cellfloor1far.cellfloor2far.dewdrop.landwax`.split(`.`),look:{rim:.35,snow:0,thin:.35},glow:[1.8,2.8],village:!0,honey:!0},honeycomb:{names:[`domewall0`,`domewall1`,`domecrown`,`domefloor0`,`domefloor1`,`waxcone`,`waxicicle`,`hangcomb0`,`hangcomb1`,`honeydrop`,`splash`,`cradle`,`honeypot`,`domegate`],look:{rim:.3,snow:0},glow:[1.6,2.6],village:!0,honey:!0},attic:{names:[`storey0`,`storey1`,`atticbay`,`atticfloor`,`atticwall`,`horse`,`bear`,`blocks`,`toydrum`,`spintop`,`chest`,`hanglamp`],look:{rim:.35,snow:0,thin:.35},glow:[2.1,3],village:!0,paint:!0,swaps:`asleep`},workshop:{names:[`dollhouse`,`jackbox`,`boxstack`,`toyspring`,`papertree`,`clockwheel`],look:{rim:.35,snow:0},glow:[1.6,2.2],village:!0,light:!0,swaps:`asleep`},sleeper:{names:[`sleeper`],look:{rim:.35,snow:0},glow:[1.8,2.6]},cast:{names:[`kid0`,`kid1`,`monster`],look:{rim:.5},glow:[2,2]}},k=new Map(Object.entries(O).flatMap(([e,t])=>t.names.map(t=>[t,e]))),A=new Map,j=new Map,M=new Map,N=new Map,P=new Map,F=e=>w(`models/${e}`);async function I(e,t){let n=new Set(e.map(e=>{let t=k.get(e);if(!t)throw Error(`No model named ${e}`);return t}));await Promise.all([...n].map(e=>{let n=N.get(e);return n||(n=rt(e,t),N.set(e,n),n.catch(()=>N.delete(e))),n}))}function L(e){let t=q(e),n=j.get(t.pack),i=new r;if(i.name=e,!t.bones.length)return i.add(new c(t.geometry,n)),i;let a=new ie(t.geometry,n),o=new Map;for(let e of t.bones){let t=new te;t.name=e.name,t.position.fromArray(e.pos),t.quaternion.set(e.rot[1],e.rot[2],e.rot[3],e.rot[0]);let n=e.parent?o.get(e.parent):a;e.parent&&(n.updateMatrixWorld(!0),new s().copy(n.matrixWorld).invert().multiply(new s().compose(t.position,t.quaternion,t.scale)).decompose(t.position,t.quaternion,t.scale)),n.add(t),t.updateMatrixWorld(!0),t.userData.rest={position:t.position.clone(),quaternion:t.quaternion.clone()},o.set(e.name,t)}return a.bind(new u([...o.values()])),a.boundingSphere=t.geometry.boundingSphere.clone(),a.boundingSphere.radius*=1.35,i.add(a),i}function R(e,t){let n=q(e);return[new o(n.geometry,j.get(n.pack),t)]}var z=e=>q(e).geometry,B=e=>j.get(q(e).pack),V=(e,t)=>$(q(e).pack,t);function H(e){for(let t of new Set(e.map(e=>k.get(e)))){for(let[e,n]of A)n.pack===t&&(n.geometry.dispose(),A.delete(e));let e=j.get(t);e?.map?.dispose(),e?.normalMap?.dispose(),e?.dispose(),j.delete(t),M.delete(t),N.delete(t),P.get(t)?.ready?.forEach(e=>e.close()),P.delete(t)}}function U(e){for(let t of new Set(e.map(e=>k.get(e)))){let e=P.get(t),n=M.get(t);if(e?.awake&&n){e.awake=!1;for(let e of[n.color,n.relief])e.dispose(),e.image.close?.(),e.image=K(e===n.color),e.needsUpdate=!0}}}function W(e){return Promise.all([...new Set(e.map(e=>k.get(e)))].map(e=>{let t=P.get(e);return!t||t.awake||t.ready?null:t.next??=G(e,t).then(n=>{t.next=null,P.get(e)===t&&!t.awake?t.ready=n:n.forEach(e=>e.close())},()=>{t.next=null,t.awake=!0})}))}function ue(e,t){let n=!0;for(let r of new Set(e.map(e=>k.get(e)))){let i=P.get(r),a=M.get(r);i&&!i.awake&&a&&(i.ready?([a.color,a.relief].forEach((e,n)=>{e.dispose(),e.image.close?.(),e.image=i.ready[n],e.needsUpdate=!0,t(e)}),i.ready=null,i.awake=!0):(n=!1,W(e)))}return n}var G=(e,t)=>Promise.all([X(t.files[0]),X(t.files[1],!!O[e].light&&t.tier===`mid`)]);function K(e){let t=new OffscreenCanvas(4,4),n=t.getContext(`2d`);return n.fillStyle=e?`#8a8070`:`#8080ff`,n.fillRect(0,0,4,4),t.transferToImageBitmap()}function de(e,t){for(let n=1;n<=3;n++){let r=e.getObjectByName(`leg${n}`),i=e.getObjectByName(`foot${n}`);if(!r||!i)return;r.quaternion.copy(r.userData.rest.quaternion),r.rotateX(.33*t),i.position.copy(i.userData.rest.position).addScaledVector(et.set(0,1,0).applyQuaternion(i.quaternion),.17*t)}}var et=new a;function tt(e,t){for(let n=0;n<4;n++){let r=e.getObjectByName(`wheel${n}`);r&&(r.rotation.x=t)}}function nt(e,t){for(let n of[`water`,`water2`])e.getObjectByName(n)?.scale.setX(Math.max(.001,t))}function q(e){let t=A.get(e);if(!t)throw Error(`Model ${e} is not loaded`);return t}async function rt(e,t){let n=O[e],r=t===`low`?`-s`:``,i=[`${e}-color${r}.webp`,`${e}-relief${r}.webp`],[a,o,s]=n.swaps?await it(e,i,t):await Promise.all([fetch(F(`${e}.bin`)).then(J),Z(i[0],t),Z(i[1],t,n.light&&t===`mid`)]);o.colorSpace=ee,at(a,e),M.set(e,{tier:t,color:o,relief:s}),j.set(e,$(e))}async function J(e){if(!e.ok||!e.body)throw Error(`${e.url} ${e.status}`);return new Response(e.body.pipeThrough(new DecompressionStream(`deflate`))).arrayBuffer()}async function it(e,t,n){let r=O[e].swaps===`awake`,[i,...a]=await Promise.all([fetch(F(`${e}.bin`)).then(J),...t.map(Y)]),o={files:a,tier:n,awake:r,next:null,ready:null};P.set(e,o);let[s,c]=r?await G(e,o):[K(!0),K(!1)];return[i,Q(s,n),Q(c,n)]}async function Y(e){let t=await fetch(F(e));if(!t.ok)throw Error(`${t.url} ${t.status}`);return t.blob()}async function X(e,t=!1){let n={premultiplyAlpha:`none`,colorSpaceConversion:`none`},r=await createImageBitmap(e,n);if(t){let e=r;r=await createImageBitmap(e,{...n,resizeWidth:e.width/2,resizeHeight:e.height/2,resizeQuality:`high`}),e.close()}return r}var Z=async(e,t,n=!1)=>Q(await X(await Y(e),n),t);function Q(e,t){let r=new ae(e);return r.flipY=!1,r.magFilter=n,r.minFilter=re,r.anisotropy=t===`high`?8:t===`mid`?4:2,r.needsUpdate=!0,r}function at(e,t){let n=new DataView(e).getUint32(0,!0),r=new Uint8Array(e),i=JSON.parse(new TextDecoder().decode(r.subarray(4,4+n))),a=4+n,o=e=>{let t=new Uint16Array(e);for(let n=0,i=0;n<e;n++){let o=r[a+n]|r[a+e+n]<<8;i=i+(o>>>1^-(o&1))&65535,t[n]=i}return a+=e*2,t},s=e=>{let t=new Uint8Array(e);for(let n=0,i=0;n<e;n++)i=i+r[a+n]&255,t[n]=i;return a+=e,t};for(let e of i.meshes){let n=e.verts,r=new h,i=new Float32Array(n*3),a=new Float32Array(n*2),c=new Int8Array(n*4),u=new Uint8Array(n*4);for(let t=0;t<3;t++){let r=o(n),a=(e.max[t]-e.min[t])/65535;for(let o=0;o<n;o++)i[o*3+t]=e.min[t]+r[o]*a}for(let e=0;e<2;e++){let t=o(n);for(let r=0;r<n;r++)a[r*2+e]=t[r]/65535}for(let e=0;e<3;e++){let t=s(n);for(let r=0;r<n;r++)c[r*4+e]=t[r]}for(let e=0;e<4;e++){let t=s(n);for(let r=0;r<n;r++)u[r*4+e]=t[r]}let d=s(n);if(r.setAttribute(`position`,new l(i,3)),r.setAttribute(`normal`,new l(c,4,!0)),r.setAttribute(`uv`,new l(a,2)),r.setAttribute(`aFlag`,new l(u,4,!0)),e.bones.length){let e=new Uint8Array(n*4),t=new Uint8Array(n*4);for(let r=0;r<n;r++)e[r*4]=d[r],t[r*4]=255;r.setAttribute(`skinIndex`,new l(e,4)),r.setAttribute(`skinWeight`,new l(t,4,!0))}r.setIndex(new l(o(e.tris*3),1)),r.computeBoundingBox(),r.computeBoundingSphere(),A.set(e.name,{geometry:r,bones:e.bones,pack:t})}}function $(n,r){let i=O[n],{tier:a,color:o,relief:s}=M.get(n),c=i.hero||a!==`low`,l=c?new d({map:o,normalMap:s}):new e({map:o,normalMap:s});l.name=n;let u={value:new t(...i.glow??[1,1])};return l.userData.glow=u,f(l,{...i.look,extra:{name:`model ${c} ${i.village??!1} ${i.ice??!1}${i.breath?` breath`:``}${i.paint?` paint`:``}${i.honey?` honey`:``} ${r?.name??``}`,change(e){e.uniforms.uGlow=u,e.vertexShader=e.vertexShader.replace(`void main() {`,`attribute vec4 aFlag; varying vec4 vFlag;
void main() {
 vFlag = aFlag;`),e.fragmentShader=e.fragmentShader.replace(`void main() {`,`varying vec4 vFlag; uniform vec2 uGlow;
void main() {`).replace(`#include <map_fragment>`,`vec4 tex = texture2D(map, vMapUv); diffuseColor.rgb *= tex.rgb; float lamp = vFlag.y;`).replace(`#include <roughnessmap_fragment>`,`float roughnessFactor = clamp(1. - tex.a, .05, 1.);`).replace(`#include <metalnessmap_fragment>`,`float metalnessFactor = vFlag.x;`).replace(`#include <emissivemap_fragment>`,`
            totalEmissiveRadiance += diffuseColor.rgb * diffuseColor.rgb * (lamp * mix(uGlow.x, uGlow.y, vParty));
            diffuseColor.rgb *= 1. - .75 * lamp;`),i.village&&ot(e,!!i.breath),i.paint&&st(e),i.honey&&function(e){e.vertexShader=e.vertexShader.replace(`#include <project_vertex>`,`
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
${g}
void main() {`).replace(`float lamp = vFlag.y;`,`float amber = step(.5, vFlag.z) * (1. - step(.25, vFlag.w) * step(vFlag.w, .75)), warm = vFlag.y * amber, lamp = vFlag.y * (1. - amber);
      // Straw is golden: the violet sky would turn its brown into stone. Dark seams stay dark.
      float straw = (1. - amber) * (1. - step(.1, vFlag.y)) * (1. - step(.4, vFlag.x)) * smoothstep(1.25, 1.9, tex.r / max(tex.b, .004)); diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(1.75, 1.38, .50) * (.55 + .75 * smoothstep(.03, .30, tex.g)), straw);`).replace(`directLight.direction = normalize(`,`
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
      directLight.direction = normalize(`)}(e),i.ice&&function(e){e.fragmentShader=e.fragmentShader.replace(`varying vec4 vFlag; uniform vec2 uGlow;
void main() {`,`varying vec4 vFlag; uniform vec2 uGlow;
${S}
void main() {`).replace(`float lamp = vFlag.y;`,`float ice = step(.5, vFlag.z), warm = vFlag.y * ice, lamp = vFlag.y * (1. - ice); vec3 icy = vec3(0.);`).replace(`directLight.direction = normalize(`,`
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
      directLight.direction = normalize(`)}(e),r?.change(e)}}}),l}function ot(e,t){t&&(Object.assign(e.uniforms,ne),e.vertexShader=e.vertexShader.replace(`void main() {`,`${p}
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
      directLight.direction = normalize(`)}function st(e){Object.assign(e.uniforms,T),e.vertexShader=e.vertexShader.replace(`void main() {`,`${le}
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
      #endif`).replace(`diffuseColor.rgb *= 1. - .75 * lamp;`,`diffuseColor.rgb *= 1. - .75 * lamp; totalEmissiveRadiance += vec3(1., .40, .09) * (spill * .30 * mix(uGlow.x, uGlow.y, vParty)) + diffuseColor.rgb * (${E} * vLamp * .95 + vec3(.62, .36, .20) * uLampOn * (.55 + .45 * paint));`)}export{x as C,b as S,w as _,z as a,v as b,B as c,nt as d,tt as f,T as g,E as h,de as i,L as l,ue as m,V as n,R as o,W as p,H as r,I as s,O as t,U as u,y as v,se as w,ce as x,g as y};