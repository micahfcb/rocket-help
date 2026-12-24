/**
 * One rule for every helping hand: it never lies on the words of a button.
 * The fingertip stays on its goal, and the hand turns around it as little as it must, so that it comes from a side without words.
 */

/** left, top, right, bottom */
type Box = [number, number, number, number];
/** The movements of the hand in hud.css: where it moves (parts of its width and height), its turn in degrees, and its size. */
const TAP = [[.06, .22, -8, 1], [0, 0, -8, .95]], POSES = {
  tap: TAP, hold: [[.08, .26, -8, 1], [0, 0, -8, .94]], point: [[0, .16, -10, 1], [0, .05, -10, 1]],
  lift: [[0, 0, -8, .95], [.26, .4, 10, 1.08]], rise: [[0, 0, -8, .95], [0, -.24, -4, 1.1]],
};
export type HandMove = keyof typeof POSES;
/** The picture of the hand as circles: x, y and radius in parts of its width. The fingertip is at TIP. */
const SHAPE = [[.42, .12, .1], [.42, .28, .1], [.42, .42, .11], [.52, .64, .27], [.53, .9, .22], [.53, 1.02, .22], [.53, 1.15, .17]], TALL = 173 / 130, TIP = [.42, .02 * TALL];
/** Degrees from one try to the next, and the air between the hand and the words, in parts of the hand. */
const STEP = 5, AIR = .06;

const turned = (x: number, y: number, deg: number): [number, number] => { const a = (deg * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a); return [x * c - y * s, x * s + y * c]; };

/** The turn in degrees. `now` is the turn that the hand has: it stays as long as it is good. */
export function turnFor(tip: [number, number], width: number, move: HandMove, words: Box[], stage: [number, number], now = 0): number {
  if (!words.length || !width) return 0;
  const parts = POSES[move].flatMap(([mx, my, deg, k]) => SHAPE.map(([x, y, r]) => { const [px, py] = turned((x! - TIP[0]!) * k!, (y! - TIP[1]!) * k!, deg!); return [px + mx!, py + my! * TALL, r! * k!] as const; }));
  /** How far the hand lies on words, and outside of the screen, in parts of its width. */
  const faults = (turn: number) => {
    let on = 0, out = 0;
    for (const [x, y, r] of parts) {
      const [dx, dy] = turned(x, y, turn), cx = tip[0] + dx * width, cy = tip[1] + dy * width;
      for (const [l, t, right, b] of words) on = Math.max(on, r + AIR - Math.hypot(Math.max(l - cx, 0, cx - right), Math.max(t - cy, 0, cy - b)) / width);
      out = Math.max(out, r - Math.min(cx, cy, stage[0] - cx, stage[1] - cy) / width);
    }
    return [on, out] as const;
  };
  const first = faults(0);
  if (first[0] <= 0) return 0;
  if (now) { const [on, out] = faults(now); if (on <= 0 && out <= 0) return now; }
  // Both sides are as good: then the hand comes from the middle of the screen.
  const inward = tip[0] < stage[0] / 2 ? -1 : 1;
  let best = 0, least = Infinity;
  for (let a = STEP; a <= 180; a += STEP) for (const turn of [a * inward, -a * inward]) {
    const [on, out] = faults(turn), cost = on * 1e4 + out * 1e3 + a;
    if (cost < least) { least = cost; best = turn; }
  }
  return best;
}

/** Where the words are, as seen from `root`. */
export function boxesIn(root: HTMLElement, words: Iterable<Element>): Box[] {
  const { left, top } = root.getBoundingClientRect();
  return [...words].map((el) => el.getBoundingClientRect()).filter((r) => r.width > 0).map((r) => [r.left - left, r.top - top, r.right - left, r.bottom - top]);
}
