/** The viewer behind glove.html: the knitted glove with a scripted fight, on snow before a giant pink tree at night. See boss-viewer.ts. Only for development. */
import { bossViewer, type Beat } from "./boss-viewer.ts";
import { gloveLook } from "./glove-bits.ts";
import { MARK } from "./glove-pose.ts";
import { createGlove, loadGlove } from "./glove.ts";
import { FOOT, PARTY, stage } from "./party-stage.ts";

const turn = (stage: number, sign: number): Beat[] => [{ act: "sign", len: 1.5 - 0.1 * stage, stage, v: { sign } }, { act: "hit", len: 1.6, stage, v: { sign } }, { act: "open", len: 2.6, stage }, { act: "hurt", len: 2.2, stage: stage + 1 }];
const both = (a: number, b: number, real: number): Beat[] => [{ act: "signs", len: 2.8, stage: 2, v: { a, b, real } }, { act: "hit", len: 1.6, stage: 2, v: { sign: real ? b : a } }, { act: "open", len: 3, stage: 2 }];
const aim = { x: 0 };
await bossViewer({
  id: "b11", load: loadGlove, create: createGlove, uniforms: gloveLook, stand: [0, FOOT, -7], middle: [0, 4.8, 0], magic: "glove effects", fields: { sign: 1, a: 1, b: 2, real: 0, ax: 0, react: 0, wrong: 0 }, mood: PARTY, env: ["#c86aa0", "#5a62c8"], stage,
  len: { hurt: 2.2, angry: 2.2, friend: 9, out: 9, intro: 4.4, idle: 3, sign: 1.5, signs: 2.8, hit: 1.6, open: 3, five: 9 }, before: { hit: "sign", open: "hit", hurt: "open", friend: "out" },
  rules(s, rocket) { const most = MARK[(s.v.sign || 1) as 1 | 2 | 3].most || 9; if (s.act !== "hit" && !(s.act === "out" && s.t > 0)) aim.x = Math.max(-most, Math.min(most, rocket[0] - s.pos[0])); s.v.ax = aim.x; },
  play: [{ act: "intro", len: 4.4, stage: 0 }, { act: "idle", len: 9, stage: 0 }, ...[1, 2, 3, 4, 5, 6].map((react): Beat => ({ act: "idle", len: 2.4, stage: 0, v: { react } })), ...turn(0, 1), ...turn(0, 2), ...turn(0, 3), { act: "idle", len: 3, stage: 1 }, ...turn(1, 3), { act: "angry", len: 2.2, stage: 1 }, ...turn(1, 1), ...both(1, 2, 1), { act: "idle", len: 3, stage: 2 }, ...both(3, 1, 0), ...both(2, 3, 1), { act: "out", len: 9, stage: 3 }, { act: "friend", len: 9, stage: 3 }],
});
