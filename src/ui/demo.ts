/**
 * What each power and each look does, played as a tiny film behind a round window. One canvas per window.
 * Everything is laid out in the unit circle: x to the right, y down, the window's edge at 1.
 */
import type { Gift, Look, PlaceId, Power, RocketId } from "../contract.ts";
import { img } from "./img.ts";
import { drawTrail, drawWater, isWater } from "./looks.ts";
import { rocketPicture } from "./pictures.ts";
import { createTank } from "./hud/tank.ts";

const load = (src: string) => { const el = new Image(); el.src = src; return el; };
const ease = (t: number) => { const x = Math.min(1, Math.max(0, t)); return x * x * (3 - 2 * x); };
const between = (t: number, a: number, b: number) => ease((t - a) / (b - a));

/** The ground in the films, from the light edge down into the dark. */
const GROUNDS: Partial<Record<PlaceId, [string, string, string]>> = {
  pink: ["#c25a92", "#7c2f66", "#2a1036"], ice: ["#e4f5ff", "#7fb4e0", "#1d3b74"], red: ["#f08a50", "#a23c2c", "#3c1228"],
  green: ["#a4d860", "#3f8c40", "#123c2c"], orange: ["#ffc878", "#c87434", "#4a2218"], honey: ["#ffd866", "#cc8a26", "#4c2a56"], sea: ["#bfe8fa", "#4f9fd2", "#1c3f74"], autumn: ["#f0b04a", "#b4562a", "#46203a"], farm: ["#b4d862", "#5f8a34", "#33241a"], race: ["#f8d684", "#d8973c", "#5a2e22"], tree: ["#ffd9ec", "#d9699f", "#4a1c44"],
};

export function createDemo(canvas: HTMLCanvasElement, what: Gift, rocketId: RocketId, place: PlaceId = "pink") {
  const g = canvas.getContext("2d")!;
  const rocket = load(rocketPicture(rocketId)), strip = load(img("flame-strip")), heart = load(img("heart-on")), noHeart = load(img("heart-off"));
  const slot = load(img("slot")), star = load(img("star")), wheel = load(img("wheel")), orn = load(img("ornament")), gift = load(img("gift")), rim = load(img("water")), glass = load(img("water-glass"));
  const tankCanvas = document.createElement("canvas"), tank = createTank(tankCanvas);
  tank.resize(220); tank.jump(1);
  const stars = Array.from({ length: 34 }, (_, i) => ({ x: Math.sin(i * 12.9) * .98, y: Math.sin(i * 78.2 + 1) * .98, r: .004 + (i % 4) * .003 }));

  const pic = (el: HTMLImageElement, x: number, y: number, size: number, turn = 0, alpha = 1) => {
    if (!el.naturalWidth || alpha <= 0 || size <= 0) return;
    const k = el.naturalHeight / el.naturalWidth;
    g.save(); g.globalAlpha *= alpha; g.translate(x, y); g.rotate(turn);
    g.drawImage(el, -size / 2, -size * k / 2, size, size * k); g.restore();
  };
  const flame = (x: number, y: number, size: number, t: number) => {
    if (!strip.naturalWidth || size <= .01) return;
    const w = strip.naturalWidth / 10, f = Math.floor(t * 11 + x * 7) % 10;
    const glow = g.createRadialGradient(x, y - size * .4, 0, x, y - size * .4, size * 1.2);
    glow.addColorStop(0, "rgba(255,120,30,.40)"); glow.addColorStop(1, "rgba(255,90,20,0)");
    g.fillStyle = glow; g.fillRect(x - size * 1.3, y - size * 1.7, size * 2.6, size * 2.6);
    g.drawImage(strip, ((f + 10) % 10) * w, 0, w, strip.naturalHeight, x - size / 2, y - size * 1.08, size, size * 1.11);
  };
  const steam = (x: number, y: number, k: number, t: number) => {
    for (let i = 0; i < 7; i++) {
      const p = (t * .9 + i / 7) % 1;
      g.fillStyle = `rgba(226,240,250,${.34 * k * (1 - p)})`;
      g.beginPath(); g.arc(x + Math.sin(i * 2.4 + t) * .10 * (1 + p), y - p * .5, .05 + p * .13, 0, 7); g.fill();
    }
  };
  /** A jet from the nozzle along a curve: a wide soft body, a bright core, and drops that run along it. */
  const jet = (x0: number, y0: number, x1: number, y1: number, lift: number, grow: number, t: number, width = 1) => {
    if (grow <= .02) return;
    const cx = (x0 + x1) / 2, cy = Math.min(y0, y1) - lift, n = 26, last = Math.ceil(n * grow);
    const at = (p: number) => { const q = 1 - p; return [q * q * x0 + 2 * q * p * cx + p * p * x1, q * q * y0 + 2 * q * p * cy + p * p * y1] as const; };
    g.lineCap = g.lineJoin = "round";
    for (const [color, w] of [["rgba(40,130,220,.55)", .13], ["rgba(90,196,248,.85)", .085], ["rgba(232,251,255,.95)", .028]] as const) {
      g.strokeStyle = color; g.lineWidth = w * width; g.beginPath();
      for (let i = 0; i <= last; i++) { const [x, y] = at(Math.min(grow, i / n)); if (i) g.lineTo(x, y); else g.moveTo(x, y); }
      g.stroke();
    }
    for (let i = 0; i < 12; i++) {
      const p = (t * 1.5 + i / 12) % 1; if (p > grow) continue;
      const [x, y] = at(p), s = Math.sin(i * 5.1);
      g.fillStyle = "rgba(214,246,255,.9)"; g.beginPath(); g.arc(x + s * .035, y + s * .06 * p + .02, .011 + (i % 3) * .006, 0, 7); g.fill();
    }
  };
  const ground = (y: number) => {
    const s = g.createLinearGradient(0, y - .05, 0, 1); (GROUNDS[place] ?? GROUNDS.pink!).forEach((c, i) => s.addColorStop([0, .35, 1][i]!, c));
    g.fillStyle = s; g.beginPath(); g.ellipse(.15, y + 1.55, 1.9, 1.55, 0, 0, 7); g.fill();
  };
  const shine = (x: number, y: number, r: number, a: number) => {
    const s = g.createRadialGradient(x, y, 0, x, y, r); s.addColorStop(0, `rgba(255,214,120,${a})`); s.addColorStop(1, "rgba(255,170,60,0)");
    g.fillStyle = s; g.fillRect(x - r, y - r, r * 2, r * 2);
  };

  const films: Record<Power, (t: number, clock: number) => void> = {
    reach(t, c) {
      ground(.42);
      // The spray stands nearly all the time: first it falls short, then it grows until it reaches the fire.
      const far = between(t, .75, 1.35), on = between(t, 0, .15) * (1 - between(t, 3.32, 3.48)), hit = between(t, 1.4, 2.5);
      flame(.60, .50, .42 * between(t, 0, .2) * (1 - hit), c);
      if (t > 1.35) steam(.60, .42, between(t, 1.35, 1.6) * (1 - between(t, 2.7, 3.3)), c);
      jet(-.42, -.02, .02 + .58 * far, .46 - .04 * far, .16 + .16 * far, on, c, 1.15);
      pic(rocket, -.62, .12, .62, .92);
    },
    split(t, c) {
      ground(.42);
      const on = between(t, 0, .2) * (1 - between(t, 3.32, 3.48)), out = between(t, .7, 2.3), back = between(t, 0, .2);
      [[-.02, .50, .30], [.34, .46, .32], [.68, .52, .28]].forEach(([x, y, s], i) => {
        flame(x!, y!, s! * back * (1 - out), c + i); if (t > .8 && t < 2.9) steam(x!, y! - .05, 1 - between(t, 2.3, 2.9), c + i);
        jet(-.42, -.02, x!, y! - .06, .16 + i * .10, on, c + i * .3, .72);
      });
      pic(rocket, -.62, .12, .62, .92);
    },
    tank(t, c) {
      const k = .62 + .30 * between(t, .7, 1.2) + .05 * Math.sin(Math.min(1, Math.max(0, (t - 1.1) * 3)) * Math.PI);
      tank.step(1 / 60, { level: t < .7 ? .42 : .42 + .5 * between(t, .9, 2), bank: Math.sin(c * 1.4) * .3, spraying: false, filling: t > .8 && t < 2.2, awake: true });
      shine(0, 0, 1.05, .45 * between(t, .8, 1.3) * (1 - between(t, 2.6, 3.2)));
      if (rim.naturalWidth) { const r = k * 1.1; g.drawImage(rim, -r, -r, r * 2, r * 2); g.drawImage(tankCanvas, -k * .7, -k * .7, k * 1.4, k * 1.4); g.drawImage(glass, -r, -r, r * 2, r * 2); }
    },
    heart(t) {
      const p = between(t, .8, 1.15), bump = 1 + .28 * Math.sin(Math.min(1, Math.max(0, (t - .8) * 2)) * Math.PI);
      const spots = [[-.42, -.24], [.02, -.32], [.44, -.22], [-.24, .22]] as const;
      for (const [x, y] of spots) pic(heart, x, y, .46);
      shine(.24, .24, .62, .85 * p * (1 - between(t, 2.4, 3.1)));
      pic(noHeart, .24, .24, .50, 0, 1 - p); pic(heart, .24, .24, .50 * p * bump * 1.12);
    },
    slot(t, c) {
      const p = between(t, .7, 1.05), fly = between(t, 1.2, 1.8);
      const put = (x: number, y: number, item: HTMLImageElement, k: number, show = 1) => { pic(slot, x, y, .74 * k); pic(item, x, y, .40 * k, Math.sin(c + x) * .15, show); };
      put(-.44, .16, wheel, 1); put(.0, -.30, star, 1);
      shine(.44, .16, .6, .7 * p * (1 - between(t, 2.6, 3.2)));
      put(.44, .16, orn, p * (1 + .15 * Math.sin(Math.min(1, Math.max(0, (t - .8) * 2.5)) * Math.PI)), 0);
      pic(orn, .44 + (1 - fly) * .5, .16 - (1 - fly) * 1.1, .40 + (1 - fly) * .2, (1 - fly) * 2, t > 1.2 ? 1 : 0);
    },
    magnet(t, c) {
      const pull = between(t, .7, 2.3);
      for (let i = 0; i < 3; i++) { // rings run inwards, towards the rocket
        const r = 1 - ((c * .55 + i / 3) % 1);
        g.strokeStyle = `rgba(255,206,110,${.38 * r * (1 - r) * 4 * (t > .5 ? 1 : 0)})`; g.lineWidth = .03; g.beginPath(); g.arc(0, 0, .25 + r * .7, 0, 7); g.stroke();
      }
      const things: [HTMLImageElement, number][] = [[gift, .4], [wheel, 2.2], [star, 3.5], [orn, 5.1]];
      for (const [el, a] of things) { const d = .82 - .66 * pull, s = .34 * (1 - .75 * between(t, 2, 2.4)); pic(el, Math.cos(a + pull * 1.3) * d, Math.sin(a + pull * 1.3) * d, s, c * .6 + a, 1 - between(t, 2.25, 2.45)); }
      pic(rocket, 0, 0, .60 * (1 + .06 * Math.sin(Math.min(1, Math.max(0, (t - 2.2) * 3)) * Math.PI)), .12 + Math.sin(c * 1.2) * .06);
    },
  };

  /** A look: the water changes its colour while it runs, or the rocket flies a round and leaves its bits behind. */
  const wear = (look: Look, t: number, c: number) => {
    if (isWater(look)) {
      ground(.42);
      const on = between(t, 0, .2) * (1 - between(t, 3.3, 3.48)), wet = between(t, .9, 2.6), dressed = between(t, .25, .6);
      flame(.60, .50, .5 * between(t, 0, .2) * (1 - wet), c);
      const at = (p: number) => { const q = 1 - p; return [q * q * -.40 + 2 * q * p * .02 + p * p * .60, q * q * -.06 + 2 * q * p * -.92 + p * p * .44] as const; };
      drawWater(g, dressed > .5 ? look : null, at, (p) => .07 + .095 * p, on, c);
      if (t > .9) steam(.60, .40, between(t, .9, 1.2) * (1 - between(t, 2.8, 3.3)), c);
      shine(-.36, -.1, .6, .9 * between(t, .3, .45) * (1 - between(t, .45, .95)));
      pic(rocket, -.58, .14, .80, .80);
      return;
    }
    // Round and round, and never the same start and end.
    const way = (at: number) => { const a = (at / 3.5) * Math.PI * 2 - 2.2; return [Math.cos(a) * .53, Math.sin(a) * .38 + Math.sin(a * 2) * .10] as const; };
    const [x, y] = way(c), [nx, ny] = way(c + .05), turn = Math.atan2(ny - y, nx - x) + Math.PI / 2;
    drawTrail(g, look, (ago) => { const [px, py] = way(c - ago); return [px, py]; }, c + 20, what === "bubbles" ? .115 : .135, 2.1, 28);
    pic(rocket, x, y, .64, turn);
  };

  let clock = 0;
  return {
    step(dt: number) {
      clock += dt;
      const px = canvas.width;
      g.setTransform(px / 2, 0, 0, px / 2, px / 2, px / 2);
      g.save(); g.beginPath(); g.arc(0, 0, 1, 0, 7); g.clip();
      const sky = g.createRadialGradient(-.3, -.5, 0, 0, 0, 1.15); sky.addColorStop(0, "#28459a"); sky.addColorStop(.55, "#161f55"); sky.addColorStop(1, "#090b24");
      g.fillStyle = sky; g.fillRect(-1, -1, 2, 2);
      g.fillStyle = "rgba(220,234,255,.75)"; for (const s of stars) g.fillRect(s.x, s.y, s.r, s.r);
      if (what in films) films[what as Power](clock % 3.5, clock); else wear(what as Look, clock % 3.5, clock);
      const edge = g.createRadialGradient(0, 0, .72, 0, 0, 1); edge.addColorStop(0, "rgba(3,5,18,0)"); edge.addColorStop(1, "rgba(3,5,18,.72)");
      g.fillStyle = edge; g.fillRect(-1, -1, 2, 2);
      g.restore();
    },
  };
}
