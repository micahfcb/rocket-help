import { useImperativeHandle, useLayoutEffect, useMemo, useRef } from "react";
import type { Ev, Found, Hint, LevelState, Phase } from "../../contract.ts";
import type { HudHandle, HudProps } from "../api.ts";
import { has, img, preload, PLAY_PICTURES } from "../img.ts";
import { Sign } from "../signs.tsx";
import { uiSound } from "../sound.ts";
import { speak, HINT_LINES } from "../voice.ts";
import { centerIn, fly, once } from "./motion.ts";
import { drawGauge, drawLaunch, type Dial } from "./rings.ts";
import { createTank } from "./tank.ts";
import { HintHand } from "./hint.ts";

type Hold = "water" | "fire" | "slot0" | "slot1" | "slot2" | "launch";
const HOLDS: Hold[] = ["water", "fire", "slot0", "slot1", "slot2", "launch"];
const MAX_HEARTS = 5, MAX_PIPS = 6;

/** Phases in which the buttons do something. In the others they rest. */
const ARMED = new Set<Phase>(["climb", "planet", "inside", "boss", "presents"]);
/** Short films and choices: the controls leave the picture. */
const AWAY = new Set<Phase>(["gift", "won", "lost"]);

/** How many bits are set. */
const ones = (n: number): number => { let k = 0; for (; n; n &= n - 1) k++; return k; };

const LEARNED_BY: Partial<Record<Ev["e"], Hint>> = { launch: "launch", pickup: "pickup", give: "give" };

export function Hud(props: HudProps) {
  const live = useRef(props);
  live.current = props;
  const root = useRef<HTMLDivElement>(null);
  const engine = useMemo(() => createHud(live), []);

  useLayoutEffect(() => engine.mount(root.current!), [engine]);
  useImperativeHandle(props.ref, () => engine.handle, [engine]);

  const hold = (name: Hold) => ({
    "data-hold": name,
    onPointerDown: (e: React.PointerEvent<HTMLElement>) => { e.currentTarget.setPointerCapture(e.pointerId); engine.press(name, true); },
    onPointerUp: () => engine.press(name, false),
    onPointerCancel: () => engine.press(name, false),
    onLostPointerCapture: () => engine.press(name, false),
  });
  const pic = (name: string, className = "") => <img src={img(name)} alt="" className={className} />;

  return (
    <div ref={root} className="hud" data-phase="none">
      <div className="status">
        <div className="strip hearts">{Array.from({ length: MAX_HEARTS }, (_, i) => (
          <span key={i} className="heart">{pic("heart-off")}{pic("heart-on", "full")}</span>
        ))}</div>
        <div className="strip pips">{Array.from({ length: MAX_PIPS }, (_, i) => (
          <span key={i} className="pip">{pic("flame-off", "off")}{pic("flame", "lit")}</span>
        ))}</div>
        <div className="gauge">{pic("gauge", "base")}{pic("gauge-fire", "firelight")}<canvas />
          <span className="window"><img alt="" className="goal" /></span>{pic("small-glass", "glass")}
        </div>
      </div>

      <button type="button" className="pause" aria-label="Pause" onPointerDown={() => uiSound("open")} onClick={props.onPause}>
        {pic("knob")}<Sign name="pause" />
      </button>

      <div className="controls">
        {pic("pipe3", "pipe three")}<img alt="" className="pipe four" />
        <div className="ctl water" role="button" aria-label="Water" {...hold("water")}>
          <div className="body">{pic("water", "base")}<i className="shine" /><canvas />{pic("water-glass", "glass")}<i className="alarm" />{pic("water-fire", "firelight")}</div>
        </div>
        <div className="ctl fire" role="button" aria-label="Fire" {...hold("fire")}>
          <div className="body">{pic("fire", "base")}<i className="shine" /><span className="flame"><img src={img("flame-strip")} alt="" /></span>{pic("small-glass", "glass")}{pic("slot-fire", "firelight")}</div>
        </div>
        {[0, 1, 2].map((i) => (
          <div key={i} className={`ctl slot s${i}`} role="button" aria-label={`Tool ${i + 1}`} {...hold(`slot${i}` as Hold)}>
            <div className="body">{pic("slot", "base")}<i className="shine" /><img alt="" className="item" />{pic("small-glass", "glass")}{pic("slot-fire", "firelight")}<span className="shots"><i /><i /><i /></span></div>
          </div>
        ))}
        <div className="ctl launch" role="button" aria-label="Launch" {...hold("launch")}>
          <div className="body">{pic("launch", "base")}<canvas />{pic("launch-cap", "cap")}{pic("launch-fire", "firelight")}</div>
        </div>
      </div>
      <div className="flyers" />
      <div className="hint-layer">{pic("glove", "glove")}<i className="ring" /></div>
    </div>
  );
}

/** Everything that happens while playing, without React. It keeps the last shown value of each sign and touches the page only on a change. */
function createHud(live: { current: HudProps }) {
  let root: HTMLDivElement, tankCanvas: HTMLCanvasElement, gaugeCanvas: HTMLCanvasElement, launchCanvas: HTMLCanvasElement;
  let tank: ReturnType<typeof createTank>, hand: HintHand;
  const $ = <T extends Element = HTMLElement>(s: string) => root.querySelector<T>(s)!;
  const all = (s: string) => [...root.querySelectorAll<HTMLElement>(s)];
  const is = (el: HTMLElement, name: string, yes: boolean) => el.classList.toggle(name, yes);

  let controls: Record<Hold, HTMLElement>, hearts: HTMLElement[], pips: HTMLElement[], slots: HTMLElement[], firelights: HTMLElement[], goal: HTMLImageElement;
  let px = { tank: 0, gauge: 0, launch: 0 };
  const seen = { phase: "" as Phase | "", hearts: -1, max: -1, slots: ["", "", ""], left: [-1, -1, -1], count: -1, gauge: -1, dial: "" as Dial | "", ring: -1, pips: "", tank: 1, goal: "", light: -1, low: false, full: true, side: "" };
  let fires = 0, armed = false, filling = 0, light = 0, clock = 0, hintFor: Hint | null = null, hintAge = 0, startPos: number[] | null = null;
  let state: LevelState | null = null;

  const measure = () => {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const of = (el: HTMLElement) => Math.round(el.offsetWidth * dpr);
    px = { tank: Math.min(320, of(tankCanvas)), gauge: of(gaugeCanvas), launch: of(launchCanvas) };
    tank.resize(px.tank);
    seen.gauge = seen.ring = -1;
  };

  const wake = (el: HTMLElement, ms = 1500) => {
    is(el, "awake", true);
    clearTimeout(Number(el.dataset.wake));
    el.dataset.wake = String(setTimeout(() => is(el, "awake", false), ms));
  };

  function usable(name: Hold, s: LevelState): boolean {
    if (name === "launch") return s.phase === "launch";
    if (!armed) return false;
    return !name.startsWith("slot") || !!s.slots[Number(name[4])];
  }

  function press(name: Hold, down: boolean) {
    const b = live.current.buttons, el = controls[name];
    const ok = down && !!state && usable(name, state);
    if (name.startsWith("slot")) b.slots[Number(name[4])] = ok;
    else b[name as "water" | "fire" | "launch"] = ok;
    is(el, "down", ok);
    if (down && !ok) { once(el, "no"); uiSound("blocked"); }
  }

  function release() { for (const name of HOLDS) press(name, false); }

  function showPhase(s: LevelState) {
    root.dataset.phase = s.phase;
    armed = ARMED.has(s.phase);
    is(root, "launching", s.phase === "launch");
    is(root, "armed", armed);
    is(root, "away", AWAY.has(s.phase));
    fires = 0; startPos = null;
    seen.count = seen.gauge = -1; seen.pips = "";
    if (!armed && s.phase !== "launch") release();
    wake($(".status"), 2500);
  }

  function showHearts(s: LevelState) {
    if (s.maxHearts !== seen.max) hearts.forEach((h, i) => { h.hidden = i >= s.maxHearts; });
    hearts.forEach((h, i) => {
      const had = i < seen.hearts, has = i < s.hearts;
      if (had === has && seen.hearts >= 0) return;
      is(h, "lost", !has);
      if (seen.hearts >= 0) once(h, has ? "gain" : "crack");
    });
    if (seen.hearts >= 0) wake($(".status"), 2200);
    is($(".hearts"), "last", s.hearts === 1);
    seen.max = s.maxHearts; seen.hearts = s.hearts;
  }

  function showSlots(s: LevelState) {
    const count = s.slots.length;
    if (count !== seen.count) { is(root, "three", count > 2); if (count > 2) $<HTMLImageElement>(".pipe.four").src = img("pipe4"); seen.count = count; }
    for (let i = 0; i < count; i++) {
      const slot = s.slots[i] ?? null, el = slots[i]!, kind = slot && slot.left > 0 ? slot.kind : "";
      if (kind !== seen.slots[i]) {
        const item = el.querySelector<HTMLImageElement>(".item")!;
        if (kind) item.src = img(kind);
        is(el, "empty", !kind);
        el.dataset.kind = kind;
        if (kind) once(el, "arrive");
        seen.slots[i] = kind; seen.left[i] = -1;
      }
      const left = slot?.left ?? 0;
      if (left !== seen.left[i]) {
        el.querySelectorAll<HTMLElement>(".shots i").forEach((dot, k) => is(dot, "on", k < left));
        seen.left[i] = left;
      }
    }
  }

  function showGauge(s: LevelState) {
    const boss = s.phase === "bossIntro" || s.phase === "boss" || s.phase === "bossOut";
    const kind: Dial = s.phase === "climb" || s.phase === "launch" ? "way" : boss ? "boss" : s.phase === "presents" || AWAY.has(s.phase) ? "gifts" : "heat";
    const value = kind === "way" ? s.climb : kind === "boss" ? 1 - (s.boss?.stage ?? 0) / 3 : kind === "gifts" ? s.party : s.heat;
    if (kind !== seen.dial || Math.abs(value - seen.gauge) > .004) {
      drawGauge(gaugeCanvas, px.gauge, value, kind);
      if (seen.gauge >= 0 && value - seen.gauge > .03) wake($(".status"));
      seen.gauge = value; seen.dial = kind;
      is($(".gauge"), "hot", kind === "heat" && value > .7);
    }
    const picture = boss && s.boss && has(`boss-${s.boss.id}`) ? `boss-${s.boss.id}` : kind === "gifts" ? `${s.setup.place}-saved` : `${s.setup.place}-burning`;
    if (picture !== seen.goal) { goal.src = img(picture); is(goal, "face", picture.startsWith("boss")); once(goal, "arrive"); seen.goal = picture; }

    // What is left to do: one flame for each fire, or three marks on the boss, or the presents.
    let lit = 0, total = 0, sign = "";
    if (kind === "heat") {
      sign = "flame";
      // One flame for each source: a group of small flames is one, and a spark before a leap adds none. Fires without a source count one by one.
      let all = 0, burning = 0;
      for (const f of s.fires) {
        const on = f.size > .02;
        if (f.source === undefined) { total++; if (on) lit++; } else { all |= 1 << f.source; if (on) burning |= 1 << f.source; }
      }
      total += ones(all); lit += ones(burning);
      total = fires = Math.min(MAX_PIPS, Math.max(fires, total)); lit = Math.min(lit, total);
    } else if (kind === "gifts" && s.phase === "presents") { sign = "gift"; total = Math.min(MAX_PIPS, s.presents.total); lit = Math.round((s.presents.given / Math.max(1, s.presents.total)) * total); }
    const key = `${sign}${lit}/${total}`;
    if (key !== seen.pips) {
      pips.forEach((p, i) => { p.hidden = i >= total; is(p, "on", i < lit); if (sign) { p.querySelector<HTMLImageElement>(".lit")!.src = img(sign); p.querySelector<HTMLImageElement>(".off")!.src = img(`${sign}-off`); } });
      is($(".pips"), "none", !total);
      if (seen.pips) wake($(".status"));
      seen.pips = key;
    }
  }

  /** The metal catches the light of the nearest fire. */
  function showLight(s: LevelState, dt: number) {
    let near = s.phase === "climb" ? .12 + s.climb * .25 : 0;
    const [x, y, z] = s.rocket.pos;
    for (const f of s.fires) {
      if (f.size <= 0) continue;
      const d = Math.hypot(f.pos[0] - x, f.pos[1] - y, f.pos[2] - z);
      near = Math.max(near, (f.size / 5 + .35) * Math.max(0, 1 - Math.max(0, d - 5) / 15));
    }
    if (s.jet.on && s.jet.kind === "fire") near = Math.max(near, .8);
    const calm = live.current.settings.calm;
    light += (Math.min(.62, near * .7) - light) * Math.min(1, dt * 3);
    const v = light * (calm ? 1 : .88 + .12 * Math.sin(clock * 11) * Math.sin(clock * 6.3));
    if (Math.abs(v - seen.light) > .02) { for (const el of firelights) el.style.opacity = v.toFixed(2); seen.light = v; }
  }

  function anchor(hint: Hint, s: LevelState): [number, number] | null {
    const side = live.current.settings.side === "left" ? -1 : 1;
    const inStage = (el: HTMLElement) => centerIn(el, root);
    const world = (p: LevelState["rocket"]["pos"] | undefined): [number, number] | null => {
      const q = p && live.current.project?.(p);
      return q ? [q[0] * root.offsetWidth, q[1] * root.offsetHeight] : null;
    };
    const nearest = <T extends { pos: LevelState["rocket"]["pos"] }>(list: T[]) => {
      const [x, y, z] = s.rocket.pos;
      return list.reduce<T | null>((best, t) => (!best || Math.hypot(t.pos[0] - x, t.pos[1] - y, t.pos[2] - z) < Math.hypot(best.pos[0] - x, best.pos[1] - y, best.pos[2] - z) ? t : best), null);
    };
    switch (hint) {
      case "launch": return inStage(controls.launch);
      case "water": case "refill": return inStage(controls.water);
      case "slot": return inStage(controls[s.slots.findIndex(Boolean) === 1 ? "slot1" : "slot0"]);
      case "root": return world(nearest(s.fires.filter((f) => f.size > 0))?.pos);
      case "smoke": case "goIn": return world(s.opening?.pos);
      case "pickup": return world(nearest(s.things.filter((t) => t.kind === "wheel" || t.kind === "star" || t.kind === "ornament" || t.kind === "land"))?.pos);
      default: return [root.offsetWidth * (.5 - side * .22), root.offsetHeight * .66];
    }
  }

  function learn(hint: Hint) {
    if (live.current.learned[hint]) return;
    live.current.onLearned?.(hint);
    if (hint === hintFor) hand.hide();
  }

  function showHint(s: LevelState, dt: number) {
    if (s.hint !== hintFor) { hintFor = s.hint; hintAge = 0; hand.hide(); }
    if (!hintFor) return;
    hintAge += dt;
    // Someone who has done it once sees the hand again only after eight seconds without success.
    if (live.current.learned[hintFor] && hintAge < 8) return;
    const at = anchor(hintFor, s);
    if (!at) { hand.hide(); return; }
    if (hand.show(hintFor, at, live.current.settings.calm) && live.current.settings.effects) speak(HINT_LINES[hintFor]);
  }

  function frame(s: LevelState, dt: number) {
    state = s; clock += dt;
    if (live.current.settings.side !== seen.side) { seen.side = live.current.settings.side; hintFor = null; }
    if (s.phase !== seen.phase) { seen.phase = s.phase; showPhase(s); }
    if (s.hearts !== seen.hearts || s.maxHearts !== seen.max) showHearts(s);
    showSlots(s);
    showGauge(s);
    showLight(s, dt);
    if (s.phase === "launch") {
      if (Math.abs(s.launchRing - seen.ring) > .003) { drawLaunch(launchCanvas, px.launch, s.launchRing, s.launchBest); seen.ring = s.launchRing; }
    } else {
      const spraying = s.jet.on && s.jet.kind === "water";
      filling = s.tank > seen.tank + 1e-4 ? .25 : Math.max(0, filling - dt);
      tank.step(dt, { level: s.tank, bank: s.rocket.bank, spraying, filling: filling > 0, awake: spraying || filling > 0 });
      seen.tank = s.tank;
      const low = armed && s.tank < .22;
      if (low !== seen.low) { is(controls.water, "low", low); seen.low = low; }
      if (spraying && s.jet.pressure > .5) learn("water");
    }
    if (hintFor === "steer" || hintFor === "dodge") {
      const [x, y, z] = s.rocket.pos;
      startPos ??= [x, y, z];
      const moved = hintFor === "steer" ? Math.hypot(x - startPos[0]!, s.phase === "climb" ? 0 : y - startPos[1]!, z - startPos[2]!) : Math.abs(x - startPos[0]!);
      if (moved > 1.6) learn(hintFor);
    } else startPos = null;
    showHint(s, dt);
  }

  function event(ev: Ev, s: LevelState) {
    const lesson = LEARNED_BY[ev.e];
    if (lesson) learn(lesson);
    switch (ev.e) {
      case "pickup": {
        const slot = s.slots.findIndex((x) => x?.kind === ev.kind), at = live.current.project?.(ev.pos);
        if (slot >= 0 && has(ev.kind)) fly($(".flyers"), img(ev.kind), at ? [at[0] * root.offsetWidth, at[1] * root.offsetHeight] : null, controls[`slot${slot}` as Hold], root);
        break;
      }
      case "swap": {
        const slot = seen.slots.indexOf(ev.lost);
        if (slot >= 0) fly($(".flyers"), img(ev.lost), "away", controls[`slot${slot}` as Hold], root);
        break;
      }
      case "shoot": {
        const slot = s.slots.findIndex((x) => x?.kind === (ev.tool as Found));
        if (slot >= 0) { once(slots[slot]!, "shot"); learn("slot"); }
        if (ev.tool === "fire") once(controls.fire, "shot");
        break;
      }
      case "empty": once(controls.water, "dry"); break;
      case "refill": learn("refill"); if (ev.full) once(controls.water, "brim"); break;
      case "fireSmaller": learn("root"); break;
      case "hurt": once($(".hearts"), "jolt"); break;
      case "phase": if (ev.phase === "enter") { learn("smoke"); learn("goIn"); } break;
      default:
    }
  }

  function mount(node: HTMLDivElement) {
    root = node;
    controls = Object.fromEntries(HOLDS.map((h) => [h, $(`[data-hold=${h}]`)])) as Record<Hold, HTMLElement>;
    slots = [controls.slot0, controls.slot1, controls.slot2];
    hearts = all(".heart"); pips = all(".pip"); firelights = all(".firelight"); goal = $<HTMLImageElement>(".goal");
    slots.forEach((el) => is(el, "empty", true));
    tankCanvas = $(".water canvas"); gaugeCanvas = $(".gauge canvas"); launchCanvas = $(".launch canvas");
    tank = createTank(tankCanvas); tank.jump(1);
    hand = new HintHand($(".hint-layer"));
    void preload(PLAY_PICTURES);
    measure();
    const watch = new ResizeObserver(measure);
    watch.observe(tankCanvas);
    const leave = () => release();
    addEventListener("blur", leave);
    document.addEventListener("visibilitychange", leave);
    return () => { watch.disconnect(); removeEventListener("blur", leave); document.removeEventListener("visibilitychange", leave); release(); };
  }

  return { mount, press, handle: { frame, event, release } satisfies HudHandle };
}
