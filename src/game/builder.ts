/**
 * Builds the picture of a place, one at a time. The scene is large and cannot be stopped in the middle, so whoever asks for another place
 * waits until the old one has let go. It also knows when the graphics card has lost everything, and builds only when the card is back.
 */
import type { LevelSetup, SceneApi } from "../contract.ts";

/** Another place was chosen meanwhile. */
class Old extends Error {}
/** So often one place is built again because the card lost it halfway. After that it counts as failed. */
const TRIES = 3;

export type Builder = ReturnType<typeof createBuilder>;

export function createBuilder(make: () => Promise<SceneApi>, /** Size, side and calm of a new scene. */ dress: (scene: SceneApi) => void) {
  let scene: SceneApi | null = null, stands = "", asked = 0, busy: Promise<unknown> = Promise.resolve(), lost = false, losses = 0;
  let back = Promise.resolve(), isBack = () => {};

  async function work(key: string, setup: LevelSetup, progress: (p: number) => void, before: Promise<unknown>, current: () => void): Promise<void> {
    await before.catch(() => {});
    for (let n = 1; ; n++) {
      current(); await back; current();
      if (stands === key) return;
      const was = losses;
      try {
        scene ??= await make(); current();
        stands = ""; dress(scene);
        await scene.prepare(setup, (p) => { if (p < 1) current(); progress(p); });
        if (was === losses) { stands = key; return; }
      } catch (e) { if (was === losses || e instanceof Old || n >= TRIES) throw e; }
    }
  }

  return {
    get scene() { return scene; },
    /** True while the graphics card has nothing. */
    get lost() { return lost; },
    stands: (key: string) => stands === key,
    /** The same place in another quality: nothing has to be built. */
    rename(key: string) { if (stands) stands = key; },
    /** True: the place stands. False: somebody has asked for another one meanwhile. It throws when it cannot be built. */
    async build(key: string, setup: LevelSetup, progress: (p: number) => void = () => {}): Promise<boolean> {
      const mine = ++asked, current = () => { if (mine !== asked) throw new Old(); };
      const job = work(key, setup, progress, busy, current); busy = job;
      try { await job; return mine === asked; } catch (e) { if (mine !== asked) return false; throw e; }
    },
    /** Nobody waits for it any more. */
    cancel() { asked++; },
    cardLost() { if (lost) return; lost = true; losses++; stands = ""; back = new Promise((r) => { isBack = r; }); },
    cardBack() { lost = false; isBack(); },
  };
}
