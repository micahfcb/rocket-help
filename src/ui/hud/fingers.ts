/** Which fingers hold which button. A button goes down with its first finger and comes up with its last one. */
export function createFingers<Name extends string>(press: (name: Name, down: boolean) => void) {
  const on = new Map<Name, Set<number>>();
  return {
    touch(name: Name, finger: number, down: boolean): void {
      const all = on.get(name) ?? new Set<number>(), before = all.size;
      on.set(name, all);
      if (down) all.add(finger); else all.delete(finger);
      // A finger on a button that did nothing may be the one that works: every new one counts.
      if (down ? all.size > before : before > 0 && !all.size) press(name, down);
    },
    clear(): void { on.clear(); },
  };
}
