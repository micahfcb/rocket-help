/** Draws the looks of src/looks.ts on a flat canvas: the coloured water and the bits of a trail. The gift films, the signs on the rocket page and the rocket there use the same drawings. */
import type { Look, TrailLook, WaterLook } from "../contract.ts";
import { CLEAR_WATER, LOOK_STYLES, TRAIL_LOOKS, WATER_LOOKS, type BitShape } from "../looks.ts";

type Pen = CanvasRenderingContext2D;
export const isWater = (look: Look): look is WaterLook => LOOK_STYLES[look].kind === "water";

/** Five points, soft corners. */
function star(g: Pen, r: number) {
  g.beginPath();
  for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2 - Math.PI / 2, k = i % 2 ? r * .5 : r; g[i ? "lineTo" : "moveTo"](Math.cos(a) * k, Math.sin(a) * k); }
  g.closePath();
}
/** A light with four thin points. */
function glint(g: Pen, r: number) {
  g.beginPath();
  for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2, k = i % 2 ? r * .22 : r; g[i ? "lineTo" : "moveTo"](Math.cos(a) * k, Math.sin(a) * k); }
  g.closePath();
}

export function drawBit(g: Pen, shape: BitShape, x: number, y: number, r: number, color: string, turn = 0, alpha = 1) {
  if (alpha <= .01 || r <= 0) return;
  g.save(); g.globalAlpha *= alpha; g.translate(x, y); g.rotate(turn); g.lineJoin = g.lineCap = "round";
  if (shape === "bubble") {
    const s = g.createRadialGradient(-r * .2, -r * .25, r * .2, 0, 0, r); s.addColorStop(0, "rgba(255,255,255,.10)"); s.addColorStop(.72, "rgba(255,255,255,.12)"); s.addColorStop(.92, color); s.addColorStop(1, color);
    g.rotate(-turn); g.fillStyle = s; g.beginPath(); g.arc(0, 0, r, 0, 7); g.fill();
    g.strokeStyle = "rgba(255,255,255,.9)"; g.lineWidth = r * .16; g.beginPath(); g.arc(0, 0, r * .68, Math.PI * 1.08, Math.PI * 1.42); g.stroke();
    g.fillStyle = "#fff"; g.beginPath(); g.arc(r * .36, r * .42, r * .09, 0, 7); g.fill();
  } else if (shape === "stick") {
    g.strokeStyle = "rgba(20,10,50,.35)"; g.lineWidth = r * .72; g.beginPath(); g.moveTo(0, -r * .62); g.lineTo(0, r * .62); g.stroke();
    g.strokeStyle = color; g.lineWidth = r * .56; g.stroke();
    g.strokeStyle = "rgba(255,255,255,.65)"; g.lineWidth = r * .13; g.beginPath(); g.moveTo(-r * .12, -r * .55); g.lineTo(-r * .12, r * .35); g.stroke();
  } else if (shape === "star") {
    star(g, r); g.strokeStyle = g.fillStyle = color; g.lineWidth = r * .3; g.stroke(); g.fill();
    star(g, r * .5); g.fillStyle = "rgba(255,255,255,.75)"; g.fill();
  } else if (shape === "glint") {
    glint(g, r); g.fillStyle = color; g.fill(); glint(g, r * .5); g.fillStyle = "#fffdf0"; g.fill();
  } else {
    g.fillStyle = color; g.beginPath(); g.arc(0, 0, r * .6, 0, 7); g.fill(); g.fillStyle = "rgba(255,255,255,.75)"; g.beginPath(); g.arc(-r * .18, -r * .2, r * .17, 0, 7); g.fill();
  }
  g.restore();
}

/** Water along a curve: `at` gives the place for 0 to 1, `wide` the width there. `grow`: how far it has come. */
export function drawWater(g: Pen, look: WaterLook | null, at: (p: number) => readonly [number, number], wide: (p: number) => number, grow: number, t: number) {
  if (grow <= .02) return;
  const n = 30, last = Math.max(2, Math.ceil(n * grow)), style = look && WATER_LOOKS[look];
  const spots = Array.from({ length: last + 1 }, (_, i) => {
    const p = Math.min(grow, i / n), [x, y] = at(p), [ax, ay] = at(Math.max(0, p - .02)), [bx, by] = at(Math.min(1, p + .02)), d = Math.hypot(bx - ax, by - ay) || 1;
    return { p, x, y, nx: -(by - ay) / d, ny: (bx - ax) / d, w: wide(p) };
  });
  /** A ribbon of the water, from side to side: -1 is the upper edge, 1 the lower one. */
  const ribbon = (from: number, to: number, color: string) => {
    g.fillStyle = color; g.beginPath();
    spots.forEach((s, i) => g[i ? "lineTo" : "moveTo"](s.x + s.nx * s.w * from, s.y + s.ny * s.w * from));
    for (const s of [...spots].reverse()) g.lineTo(s.x + s.nx * s.w * to, s.y + s.ny * s.w * to);
    g.closePath(); g.fill();
  };
  const between = (p: number) => { const [x, y] = at(p), i = Math.min(last, Math.round(p * n)), s = spots[i]!; return { x, y, nx: s.nx, ny: s.ny, w: s.w }; };
  const { body, light, edge } = CLEAR_WATER;
  g.save(); g.lineJoin = g.lineCap = "round";
  if (!style || style.paint === "glitter") {
    g.globalAlpha = .8; ribbon(-1, 1, edge); g.globalAlpha = 1; ribbon(-.8, .8, body); ribbon(-.42, .05, light);
  } else if (style.paint === "bands") {
    ribbon(-1.12, 1.12, "rgba(255,255,255,.9)");
    style.colors.forEach((c, i) => ribbon(-1 + (i * 2) / style.colors.length, -1 + ((i + 1.15) * 2) / style.colors.length, c));
    ribbon(-.66, -.5, "rgba(255,255,255,.55)");
  } else {
    ribbon(-1.1, 1.1, "rgba(150,20,80,.55)"); ribbon(-1, 1, style.colors[0]!);
    // White stripes that run along and lean: the jet seems to turn.
    for (let k = -1; k < 9; k++) {
      const p = (k + ((t * 1.6) % 1)) / 8; if (p < 0 || p > grow - .06) continue;
      const a = between(p), b = between(Math.min(grow, p + .055)), c = between(Math.min(grow, p + .115)), d = between(Math.min(grow, p + .06));
      g.fillStyle = style.colors[1]!; g.beginPath(); g.moveTo(a.x - a.nx * a.w, a.y - a.ny * a.w); g.lineTo(b.x - b.nx * b.w, b.y - b.ny * b.w); g.lineTo(c.x + c.nx * c.w, c.y + c.ny * c.w); g.lineTo(d.x + d.nx * d.w, d.y + d.ny * d.w); g.closePath(); g.fill();
    }
    ribbon(-.7, -.5, "rgba(255,255,255,.6)");
  }
  // Drops, or glitter, run along with it.
  const colors = style ? style.colors : [light];
  for (let i = 0; i < (style?.paint === "glitter" ? 20 : 14); i++) {
    const p = (t * 1.3 + i / 14 + (i > 13 ? .036 : 0)) % 1; if (p > grow) continue;
    const s = between(p), side = Math.sin(i * 5.1) * (style?.paint === "glitter" ? 1.25 : 1.5), x = s.x + s.nx * s.w * side, y = s.y + s.ny * s.w * side, blink = .55 + .45 * Math.sin(t * 9 + i * 2.3);
    if (style?.bits === "glint") drawBit(g, "glint", x, y, s.w * (.75 + (i % 3) * .3) * (.6 + .6 * blink), colors[i % colors.length]!, i, .65 + .35 * blink);
    else drawBit(g, "drop", x, y, s.w * (.24 + (i % 3) * .1), colors[i % colors.length]!, 0, .95);
  }
  g.restore();
}

/** The bits behind a rocket. `was` tells where the engine was so many seconds ago. `grow` 0 to 1: how long the trail is already. */
export function drawTrail(g: Pen, look: TrailLook, was: (ago: number) => readonly [number, number], t: number, size: number, life = 1.5, many = 30, grow = 1) {
  const { colors, bits } = TRAIL_LOOKS[look], gap = life / many, first = Math.floor(t / gap);
  for (let i = many - 1; i >= 0; i--) {
    const id = first - i, ago = t - id * gap, k = ago / life; if (k > grow || k > 1) continue;
    const [x, y] = was(ago), a = id * 2.399, away = size * (.5 + 2.1 * k) * (.35 + .65 * Math.abs(Math.sin(id * 7.3)));
    drawBit(g, bits, x + Math.cos(a) * away, y + Math.sin(a) * away - (bits === "bubble" ? k * size * 1.6 : 0), size * (.75 + .5 * Math.abs(Math.sin(id * 3.7))) * Math.min(1, k * 9) * (bits === "bubble" ? .9 + .5 * k : 1.05 - .45 * k), colors[((id % colors.length) + colors.length) % colors.length]!, id + t * (bits === "stick" ? 2.4 : .9), Math.min(1, (1 - k) * 2.2));
  }
}

/** The sign of a look, for its button: a curl of the water, or five bits. The canvas is square. */
export function drawSign(canvas: HTMLCanvasElement, look: Look) {
  const g = canvas.getContext("2d")!, px = canvas.width;
  g.setTransform(px / 2, 0, 0, px / 2, px / 2, px / 2); g.clearRect(-1, -1, 2, 2);
  if (isWater(look)) { drawWater(g, look, (p) => { const a = -2.9 + p * 3.5; return [Math.cos(a) * .55 - .08 + p * .12, Math.sin(a) * .58 + .24]; }, (p) => .22 + .13 * p, 1, .3); return; }
  const { colors, bits } = LOOK_STYLES[look];
  ([[.02, .0, .50, .2], [-.52, -.44, .34, -.5], [.52, -.48, .32, .6], [-.48, .54, .32, 1], [.52, .48, .36, -.8]] as const).forEach(([x, y, r, turn], i) => drawBit(g, bits, x, y, r, colors[i % colors.length]!, turn));
}

/** The rocket on its stand shows what it wears: two arches of water behind it, and the bits of the trail that rise around it. Lengths are parts of the height, 0 is the middle of the width. `on` 0 to 1 since each look was put on. */
export function drawWorn(canvas: HTMLCanvasElement, wear: { water?: WaterLook; trail?: TrailLook }, t: number, on: { water: number; trail: number }) {
  const g = canvas.getContext("2d")!, k = canvas.height;
  g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, canvas.width, canvas.height); g.setTransform(k, 0, 0, k, canvas.width / 2, 0);
  const { water, trail } = wear;
  if (water) for (const side of [-1, 1]) {
    const at = (p: number) => { const q = 1 - p; return [side * (2 * q * p * .27 + p * p * .29), q * q * .44 + 2 * q * p * -.10 + p * p * .80] as const; };
    drawWater(g, water, at, (p) => .010 + .024 * p, Math.min(1, on.water / .5), t);
    // Where it comes down it splashes.
    if (on.water > .5) for (let i = 0; i < 9; i++) {
      const p = (t * 1.5 + i / 9) % 1, a = -Math.PI * (.12 + .76 * ((i * .37) % 1)), far = .07 * Math.sqrt(p) * (1 + (i % 3) * .4), colors = LOOK_STYLES[water].colors;
      drawBit(g, LOOK_STYLES[water].bits, side * .29 + Math.cos(a) * far, .80 + Math.sin(a) * far + p * p * .06, .013 + (i % 3) * .004, colors[i % colors.length]!, i + t * 3, 1 - p);
    }
  }
  if (trail) for (const start of [0, Math.PI]) {
    const was = (ago: number) => { const p = ago / 2.6, a = start + t * .5 - ago * 2.1; return [Math.cos(a) * (.13 + .15 * p), .70 - .52 * p + Math.sin(a) * .03] as const; };
    drawTrail(g, trail, was, t + 20 + start, trail === "bubbles" ? .024 : .026, 2.6, 24, Math.min(1, on.trail / 1.2));
  }
}
