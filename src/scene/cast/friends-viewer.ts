/** The viewer behind friends.html: the eleven friends of the last party, in a row, around a tree, or alone. Only for development. See boss-viewer.ts. */
import { Object3D } from "three";
import type { V3 } from "../../contract.ts";
import type { BossActor } from "./boss-kit.ts";
import { bossViewer, type Beat } from "./boss-viewer.ts";
import { FOOT, PARTY, stage } from "./party-stage.ts";
import { createFriends, FRIENDS, friendsLook, JOKES, loadFriends } from "./friends.ts";

/** lay 0: a row. 1: half a ring, as around a tree. 2: only `who`. */
function create(): BossActor {
  const all = createFriends(), root = new Object3D(); root.add(all.root); let laid = -1, tapped = "";
  const lay = (kind: number, who: number, yaw: number) => {
    const wide = all.who.map((w) => w.max[0] - w.min[0] + 0.45), sum = wide.reduce((a, b) => a + b, 0); let x = -sum / 2;
    all.who.forEach((w, i) => {
      const mid = (w.max[0] + w.min[0]) / 2, a = ((i - 5) / 11) * Math.PI * 1.15; all.show(i, kind !== 2 || i === who);
      if (kind === 0) all.place(i, [x + wide[i] / 2 - mid, 0, 0]); else if (kind === 1) all.place(i, [Math.sin(a) * 10.5, 0, Math.cos(a) * 10.5 - 10.5], [Math.sin(a) * 0.6, 0, 1]); else all.place(i, [-mid, 0, 0], [Math.sin(yaw), 0, Math.cos(yaw)]); x += wide[i];
    });
  };
  return {
    root, setCalm: all.setCalm, dispose: all.dispose,
    pose(s, dt, rocket?: V3) {
      root.position.set(...s.pos); const kind = s.v.lay, key = kind * 20 + s.v.who; if (laid !== key) { lay(kind, s.v.who, s.v.yaw); laid = key; } const word = `${s.act}${s.v.who}`; if (s.act === "joke" && tapped !== word) all.tap(s.v.who); tapped = word;
      all.update(dt, rocket && s.v.ship ? [rocket[0] - s.pos[0], rocket[1] - s.pos[1], rocket[2] - s.pos[2]] : undefined);
    },
  };
}
await bossViewer({
  id: "friends", load: loadFriends, create, uniforms: friendsLook, stand: [0, FOOT, -7], middle: [0, 1.5, 0], magic: "friends effects", fields: { lay: 0, who: 0, yaw: 0, ship: 0 }, mood: PARTY, env: ["#c86aa0", "#5a62c8"], stage,
  len: { dance: 60, joke: 4 }, before: { joke: "dance" }, rules() {},
  play: FRIENDS.flatMap((n, who): Beat[] => [{ act: "dance", len: 1.5, stage: 0, v: { who } }, { act: "joke", len: JOKES[n].len + 0.2, stage: 0, v: { who } }]),
});
