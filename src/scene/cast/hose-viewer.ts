/** The viewer behind hose.html: the orange S with a scripted fight. See boss-viewer.ts. */
import { bossViewer } from "./boss-viewer.ts";
import { smooth } from "./boss-kit.ts";
import { hoseLook } from "./hose-bits.ts";
import { createHose, loadHose } from "./hose.ts";

const at = { x: 0, y: 0 };
await bossViewer({
  id: "hose", load: loadHose, create: createHose, uniforms: hoseLook, stand: [0, -1.7, -9], middle: [0.4, 4.2, 0], magic: "hose rays", fields: { locked: 0, back: 0, gunk: 0, stuck: 0, react: 0, wrong: 0, hits: 0, ax: 0, ay: 0, tx: 0, ty: 0 },
  len: { intro: 2.2, idle: 2.1, aim: 2.4, laser: 0.9, gunk: 1.6, sting: 2.8, dizzy: 3.6, hurt: 1.9, out: 8 }, before: { laser: "aim", dizzy: "laser", hurt: "dizzy", out: "hurt" },
  rules(s, rocket) {
    const v = s.v, near = s.act === "aim" ? smooth(s.t / Math.max(0.1, s.len - 1.3)) : 1, search = 1 - near; v.locked = s.act === "aim" && s.len - s.t < 1.2 ? 1 : 0; if (s.act === "sting" && !v.hits) v.stuck = s.t >= s.len * 0.64 ? 1 : 0;
    if (s.act === "aim" && !v.locked) { at.x = rocket[0] + 3 * search * Math.sin(s.t * 5); at.y = rocket[1] + 1.7 + 2 * search * Math.cos(s.t * 4); } else if (s.act === "sting" && s.t < s.len * 0.3) { v.tx = rocket[0]; v.ty = rocket[1] + 1.7; } else if (s.act === "gunk" && s.t < 0.6) { at.x = rocket[0]; at.y = rocket[1] + 1.7; } v.ax = at.x; v.ay = at.y;
  },
  play: [
    { act: "intro", len: 2.2, stage: 0 }, { act: "idle", len: 2.1, stage: 0 }, { act: "aim", len: 2.4, stage: 0 }, { act: "laser", len: 0.9, stage: 0 }, { act: "idle", len: 2.1, stage: 0 }, { act: "aim", len: 2.4, stage: 0 }, { act: "laser", len: 0.9, stage: 0, v: { back: 1 } }, { act: "dizzy", len: 3.6, stage: 0 }, { act: "hurt", len: 1.9, stage: 1 },
    { act: "idle", len: 2.1, stage: 1, v: { react: 5 } }, { act: "gunk", len: 1.6, stage: 1 }, { act: "aim", len: 2.2, stage: 1 }, { act: "laser", len: 0.9, stage: 1 }, { act: "sting", len: 2.8, stage: 1 }, { act: "idle", len: 2.1, stage: 1, v: { react: 3 } }, { act: "gunk", len: 1.6, stage: 1 }, { act: "aim", len: 2.2, stage: 1 }, { act: "laser", len: 0.9, stage: 1, v: { back: 1 } }, { act: "dizzy", len: 3.6, stage: 1 }, { act: "hurt", len: 1.9, stage: 2 },
    { act: "idle", len: 2.1, stage: 2, v: { react: 1 } }, { act: "aim", len: 1.9, stage: 2 }, { act: "laser", len: 0.7, stage: 2 }, { act: "aim", len: 1.6, stage: 2 }, { act: "laser", len: 0.7, stage: 2 }, { act: "sting", len: 2.8, stage: 2, v: { hits: 1 } }, { act: "idle", len: 2.1, stage: 2, v: { react: 4 } }, { act: "idle", len: 2.1, stage: 2, v: { react: 2 } }, { act: "aim", len: 1.9, stage: 2 }, { act: "laser", len: 0.9, stage: 2, v: { back: 1 } }, { act: "dizzy", len: 3.6, stage: 2 }, { act: "hurt", len: 1.9, stage: 3 }, { act: "out", len: 8, stage: 3 },
  ],
});
