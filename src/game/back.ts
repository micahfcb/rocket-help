/**
 * The back button of the browser or the tablet. The game has no addresses, so it lays a few empty steps into the history, and each "back" takes one away.
 * A browser jumps over steps that were laid without a tap. So one is laid with each tap, until there are enough for some backs in a row.
 */
const STEPS = 3;
type Page = Pick<Window, "history" | "addEventListener" | "removeEventListener">;

/** `go` does what "back" means now. False: there is no page before this one, and the browser may leave. */
export function createBack(go: () => boolean, page: Page = window): { dispose(): void } {
  const depth = () => Number((page.history.state as { step?: number } | null)?.step ?? 0);
  const lay = () => { const n = depth(); if (n < STEPS) page.history.pushState({ step: n + 1 }, ""); };
  const back = () => { if (!go()) page.history.go(-(depth() + 1)); };
  const taps = ["pointerup", "keydown"] as const;
  for (const t of taps) page.addEventListener(t, lay);
  page.addEventListener("popstate", back);
  return { dispose() { for (const t of taps) page.removeEventListener(t, lay); page.removeEventListener("popstate", back); } };
}
