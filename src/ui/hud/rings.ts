/** The two glass tubes that fill: heat (or the way that is left) around the planet gauge, and the ring of the launch button. */

function setup(canvas: HTMLCanvasElement, px: number): CanvasRenderingContext2D {
  if (canvas.width !== px) canvas.width = canvas.height = px;
  const g = canvas.getContext("2d")!;
  g.setTransform(px / 2, 0, 0, px / 2, px / 2, px / 2);
  g.clearRect(-1, -1, 2, 2);
  g.lineCap = "round";
  return g;
}

/** Light inside a tube: a wide dim line, the colour, and a pale core. */
function tube(g: CanvasRenderingContext2D, r: number, a: number, b: number, width: number, color: string, core: string) {
  if (b - a < .01) return;
  g.globalAlpha = .35; g.strokeStyle = color; g.lineWidth = width * 1.05; g.beginPath(); g.arc(0, 0, r, a, b); g.stroke();
  g.globalAlpha = 1; g.lineWidth = width * .66; g.beginPath(); g.arc(0, 0, r, a, b); g.stroke();
  g.strokeStyle = core; g.lineWidth = width * .22; g.beginPath(); g.arc(0, 0, r - width * .1, a, b); g.stroke();
}

function empty(g: CanvasRenderingContext2D, r: number, a: number, b: number, width: number) {
  g.strokeStyle = "rgba(140,180,230,.16)"; g.lineWidth = width; g.beginPath(); g.arc(0, 0, r, a, b); g.stroke();
  g.strokeStyle = "rgba(220,238,255,.30)"; g.lineWidth = width * .10; g.beginPath(); g.arc(0, 0, r + width * .22, a, b); g.stroke();
}

const FROM = (232 - 360) * -Math.PI / 180, SPAN = (284 * Math.PI) / 180;
// Canvas angles run with the clock from the right. The scale opens at the bottom, from 128 to 412 degrees.
const mix = (a: number[], b: number[], t: number) => `rgb(${a.map((x, i) => Math.round(x + (b[i]! - x) * t)).join()})`;

export type Dial = "way" | "heat" | "boss" | "gifts";

export function drawGauge(canvas: HTMLCanvasElement, px: number, value: number, kind: Dial) {
  const g = setup(canvas, px), v = Math.min(1, Math.max(0, value)), r = .838;
  empty(g, r, FROM, FROM + SPAN, .125);
  if (kind === "heat") {
    // The danger zone stays visible, also when it is still far away.
    g.strokeStyle = "rgba(255,84,40,.40)"; g.lineWidth = .05; g.beginPath(); g.arc(0, 0, r, FROM + SPAN * .78, FROM + SPAN); g.stroke();
    tube(g, r, FROM, FROM + SPAN * v, .125, mix([255, 190, 70], [255, 58, 24], v), mix([255, 240, 200], [255, 214, 170], v));
  } else {
    const [color, core] = kind === "way" ? ["#5cc4f0", "#e4f8ff"] : kind === "boss" ? ["#ff8a4a", "#fff0d8"] : ["#ffc24a", "#fff4d0"];
    tube(g, r, FROM, FROM + SPAN * v, .125, color!, core!);
  }
}

/** The ring starts at the top and runs with the clock. The bright gate is where letting go is best. */
export function drawLaunch(canvas: HTMLCanvasElement, px: number, value: number, best: number) {
  const g = setup(canvas, px), r = .825, top = -Math.PI / 2, turn = Math.PI * 2;
  empty(g, r, 0, turn, .15);
  const a = top + turn * Math.min(1, best);
  g.lineCap = "butt";
  g.strokeStyle = "rgba(255,206,92,.28)"; g.lineWidth = .17; g.beginPath(); g.arc(0, 0, r, a - .30, a + .30); g.stroke();
  g.strokeStyle = "#ffd980"; g.lineWidth = .17;
  for (const s of [-.30, .30]) { g.beginPath(); g.arc(0, 0, r, a + s - .022, a + s + .022); g.stroke(); }
  g.lineCap = "round";
  const near = Math.abs(value - best) < .30 / turn;
  tube(g, r, top, top + turn * Math.min(1, value), .14, near ? "#ffc23a" : "#58c2f2", near ? "#fffbe6" : "#e4f8ff");
}

/** The launch ring without a gate, for loading. */
export function drawTube(canvas: HTMLCanvasElement, px: number, value: number) {
  const g = setup(canvas, px), top = -Math.PI / 2;
  empty(g, .825, 0, Math.PI * 2, .15);
  tube(g, .825, top, top + Math.PI * 2 * Math.min(1, value), .14, "#ffb93a", "#fff6d8");
}
