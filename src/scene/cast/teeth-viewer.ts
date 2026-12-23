/** The viewer behind teeth.html: the wind-up teeth with a scripted fight. See boss-viewer.ts. */
import { bossViewer } from "./boss-viewer.ts";
import { teethLook } from "./teeth-bits.ts";
import { BAD, createTeeth, loadTeeth } from "./teeth.ts";

const one = (gone: number, bite = 1.0) => [{ act: "sign", len: 2.4, stage: gone }, { act: "bite", len: bite, stage: gone }];
await bossViewer({
  id: "teeth", load: loadTeeth, create: createTeeth, uniforms: teethLook, stand: [0, 0.6, -7], middle: [0.1, -0.2, 0], magic: "teeth effects", fields: { locked: 0, react: 0, wrong: 0, tx: 0, ty: 0 },
  len: { intro: 2.4, idle: 2.2, sign: 2.4, bite: 1.0, gape: 1.8, jam: 4, chew: 3, hurt: 2.0, out: 9 }, before: { bite: "sign", gape: "bite", jam: "bite", hurt: "jam", out: "hurt" },
  rules(s, rocket, time) {
    const v = s.v; s.pos[0] = s.act === "idle" || s.act === "sign" ? 2.2 * Math.sin(time * 0.35) : s.pos[0]; v.locked = s.act === "bite" || (s.act === "sign" && s.len - s.t < 0.8) ? 1 : 0; v.gone = s.stage; v.bad = BAD[Math.min(s.stage, 2)];
    if (s.act === "sign" && !v.locked) { v.tx = rocket[0] - s.pos[0]; v.ty = rocket[1] - s.pos[1]; } else if (s.act === "sign" || s.act === "bite") { v.tx ??= 0; v.ty ??= 0; }
  },
  play: [
    { act: "intro", len: 2.4, stage: 0 }, { act: "idle", len: 2.2, stage: 0 }, ...one(0), { act: "gape", len: 1.8, stage: 0 }, { act: "idle", len: 2.2, stage: 0, v: { react: 5 } }, ...one(0), { act: "gape", len: 1.8, stage: 0, v: { react: 6 } }, { act: "idle", len: 2.2, stage: 0 }, ...one(0), { act: "jam", len: 4, stage: 0 }, { act: "hurt", len: 2, stage: 1 },
    { act: "idle", len: 2.2, stage: 1, v: { react: 2 } }, ...one(1, 0.9), ...one(1, 0.9), { act: "gape", len: 1.8, stage: 1 }, { act: "idle", len: 2.2, stage: 1, v: { react: 1 } }, { act: "chew", len: 3, stage: 1 }, ...one(1, 0.9), { act: "jam", len: 4, stage: 1 }, { act: "hurt", len: 2, stage: 2 },
    { act: "idle", len: 2.2, stage: 2, v: { react: 3 } }, ...one(2, 0.8), { act: "gape", len: 1.6, stage: 2 }, { act: "idle", len: 2.2, stage: 2, v: { react: 4 } }, ...one(2, 0.8), { act: "jam", len: 3.6, stage: 2 }, { act: "hurt", len: 2, stage: 3 }, { act: "out", len: 9, stage: 3 },
  ],
});
