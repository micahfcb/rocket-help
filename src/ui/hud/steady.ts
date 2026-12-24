/** A yes or no that never flickers. It follows at once, but each answer stays at least `least` seconds. */
export function createSteady(least = .6) {
  let on = false, age = Infinity;
  return {
    get on() { return on; },
    /** True in the moment of a change. */
    step(want: boolean, dt: number): boolean {
      age += dt;
      if (want === on || age < least) return false;
      on = want; age = 0;
      return true;
    },
    /** Another part of the level: nothing of the old one is left. */
    clear(): void { on = false; age = Infinity; },
  };
}
