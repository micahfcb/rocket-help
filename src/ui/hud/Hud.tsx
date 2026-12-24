import { useImperativeHandle, useLayoutEffect, useMemo, useRef } from "react";
import { ARENA_X, ARENA_Y, GLOBE_R } from "../../contract.ts";
import type { Ev, Found, Hint, LevelState, Phase, PlaceId, V3 } from "../../contract.ts";
import type { HudHandle, HudProps } from "../api.ts";
import { has, img, preload, PLAY_PICTURES, picture } from "../img.ts";
import { uiSound } from "../sound.ts";
import { keepStill, onlyThis, speak, talking, HINT_LINES, MOUTH_LINES, NAMES, PRESENT_LINES, WHO_LINES, BEE_LINES, BOAT_LINES, MILL_LINES, GLASS_LINES, PIT_LINES, BALL_LINES, CHILD_LINES } from "../voice.ts";
import { RescueSteps, type Rescue } from "../steps.tsx";
import { hasBoss, hidePicture, housePicture, level, placePictures, smallPlanet, stepPicture } from "../pictures.ts";
import { placeRules, type PlaceRules } from "../../sim/places.ts";
import { lineAt } from "../../sim/bosses/hose.ts";
import { chimneyOf, surfacePoint, windowOf } from "../../sim/ground.ts";
import { lidOf } from "../../sim/lids.ts";
import { lampOf } from "../../sim/beam.ts";
import { millTop, pilePos } from "../../sim/wind.ts";
import { streamAt } from "../../sim/streams.ts";
import { inWind } from "../../sim/bosses/boot.ts";
import { inRing, ringsOf } from "../../sim/bosses/pot.ts";
import { BEFORE, EYE, STAR } from "../../sim/bosses/light.ts";
import { lightOf, roadAt } from "../../sim/track.ts";
import { holesOf, isUnder } from "../../sim/dig.ts";
import { add, mix, norm, scale, tangent, turn } from "../../sim/math.ts";
import { Beats, FreePlace, Look, Twin } from "../parts.tsx";
import { centerIn, fly, once } from "./motion.ts";
import { drawGauge, drawLaunch, type Dial } from "./rings.ts";
import { createTank } from "./tank.ts";
import { createFingers } from "./fingers.ts";
import { createSteady } from "./steady.ts";
import { HintHand, type Pointing } from "./hint.ts";
import { createBrief, freeNear, gapes, hides, lightNow, rainbowNear, runs, stands, STOPS, STUCK, truck } from "./brief.ts";
import { createBossRow, landHit, takeHit } from "./blows.ts";
import { createWay, edgeFor, hidden, inView, placeSign, roof, type Edge, type Free } from "./way.ts";

type Hold = "water" | "fire" | "slot0" | "slot1" | "slot2" | "launch";
const HOLDS: Hold[] = ["water", "fire", "slot0", "slot1", "slot2", "launch"];
/** Places in the row. How many show is `state.maxHearts`. */
const MAX_HEARTS = 8, MAX_PIPS = 6;
/** From the middle of the way sign to its tip, in --u. */
const SIGN = 10.4;

/** Phases in which the buttons do something. In the others they rest. */
const ARMED = new Set<Phase>(["climb", "planet", "inside", "boss", "presents"]);
/** Short films and choices: the controls leave the picture. */
const AWAY = new Set<Phase>(["gift", "won", "lost"]);

/** How many bits are set. */
const ones = (n: number): number => { let k = 0; for (; n; n &= n - 1) k++; return k; };

/** What a boss does between its warning and its blow. */
const WARNS = new Set(["sign", "attack", "slash", "bite", "charge", "blow", "aim", "sting", "gunk", "laser", "stomp", "lick", "sniff", "sneeze", "toss"]);

const LEARNED_BY: Partial<Record<Ev["e"], Hint>> = { launch: "launch", pickup: "pickup", give: "give" };


/** The hose looks for the rocket with its red light. A ball counts from here on: in the first stage at once, later shortly before the light stands still. */
const aims = (s: LevelState): boolean => s.boss?.id === "hose" && s.boss.act === "aim";
const ballAt = (s: LevelState): number => (aims(s) && (s.tip === "bend" || s.boss!.v.locked) && !caught(s) ? s.slots.findIndex((x) => x?.kind === "ornament") : -1);
/** A ball that was thrown waits in the red light. The ball that floats there by itself has skin 1. */
const caught = (s: LevelState): boolean => s.things.some((t) => t.kind === "ornament" && t.skin !== 1 && t.pos[2] < -1);
/** The ball that floats before the hose. Nobody can catch it. */
const floating = (s: LevelState) => s.things.find((t) => t.kind === "ornament" && t.skin === 1);
/** Metres to the place behind the ball, from which the hand is in the way. */
const NEARLY = 2.2;
/** The floating ball lies in the light already: the beam will come back. */
const glassIn = (s: LevelState): boolean => { const g = floating(s), to = lineAt(s.boss!, g?.pos[2] ?? -3); return !!g && !!s.boss!.v.locked && Math.hypot(g.pos[0] - to[0], g.pos[1] - to[1]) < 1; };
/** The rocket has the floating ball between itself and the hose, or nearly. The ball rolls the rest of the way. */
function isBehind(s: LevelState): boolean {
  const b = s.boss!, ball = floating(s), x = b.pos[0] + b.v.mx, y = b.pos[1] + b.v.my;
  if (!ball) return false;
  const k = -b.pos[2] / (ball.pos[2] - b.pos[2]), to = (v: number, end: number) => Math.max(-end, Math.min(end, v));
  return Math.hypot(to(x + (ball.pos[0] - x) * k, ARENA_X) - s.rocket.pos[0], to(y + (ball.pos[1] - y) * k, ARENA_Y) - s.rocket.pos[1]) < NEARLY;
}

/** Nobody is sent to these on the climb. */
const AVOID = new Set(["lamp", "snapper", "landbite", "waxlump", "buoy", "parasol", "puffball", "sprout", "signal", "racecar", "mirrorball"]);
/** Metres to the side of the bite of the teeth, the foot of the clock, or the mark of the tongue: there nothing happens. */
const ASIDE = 4.4;

/** What a rocket can carry and throw. */
const CATCH = new Set(["wheel", "star", "ornament", "land"]);

/** A place this near to the middle of a button counts as covered by it. 1 is the edge of the button. */
const COVER = 1.4;
/** Where water is wanted now. A pile of leaves: it smokes, or it has the mark of the next wind. Or the carrot that wiggles. `seen`: it is in the picture. */
type Heap = { id: number; /** A little over the ground. */ pos: V3; /** It cannot wait. */ smokes: boolean; seen: boolean };
/** The leaves of a giant carrot are this far over its hole, in metres. */
const LEAVES = 1.3;
/** In metres: a carrot farther away than this has time. */
const NEAR = 15;
/** So full of water the hole needs no more. */
const WET = .9;
/** Seconds before the end of the opening from which nothing gets into the pot any more. */
const SHUTS = 1.2;
/** Another pile must be this much nearer, in metres, so that the sign does not hang between two. */
const STAY = 2.5;
/** The hand points this far into a stream of leaves, in metres over the rocket. */
const INTO = 9;
/** Metres from the edge of the sneeze at which nobody has to fly away any more. */
const CLEAR = .6;
/** Seconds of waiting where only one thing can be meant. */
const SOON = 2.5;
/** So long after a car went through, the sign for the next light comes without a pause. */
const GOT_AWAY = 4;
/** Metres before a traffic light: here the rocket waits for the car. */
const WAITS = 4;
/** Pink tree: so long the player looks for the smoke alone. After water on a mirror the hand comes at once. */
const LOOKS = 4.5, LOOKS_CLIMB = 3;
/** The snow under the glove, in metres: the hand lies on it. */
const SNOW = -4.7;
/** Whoever has the rock for the scissors sees only that for this part of the sign. Then the arrow to the free place comes too. */
const ROCK_FIRST = .55;
/** What a house covers, in metres around its foot and over the ground. And how high the hand goes up along the smoke until it is over the roof. */
const HOUSE_R = 1.35, HOUSE_H = 2.9, SMOKE_UP = [2, 3, 4, 5, 6, 7.5, 9];
/** The last party: seconds without a tap until the hand shows once more that the friends can be tapped, and until it shows the button to the map. */
const JOKES = 9, HOME = 20;
/** The button to the map does nothing for so long after it has come, and after a tap on a friend, in milliseconds. */
const FRESH = 900, AFTER_JOKE = 450;
/** Seconds that the sign waits before the hand shows that it can be tapped. */
const SIGN_PATIENCE = 4;

export function Hud(props: HudProps) {
  const live = useRef(props);
  live.current = props; level.rocket = props.rocket;
  const root = useRef<HTMLDivElement>(null);
  const engine = useMemo(() => createHud(live), []);

  useLayoutEffect(() => engine.mount(root.current!), [engine]);
  useImperativeHandle(props.ref, () => engine.handle, [engine]);

  const hold = (name: Hold) => ({
    "data-hold": name,
    onPointerDown: (e: React.PointerEvent<HTMLElement>) => { e.currentTarget.setPointerCapture(e.pointerId); engine.touch(name, e.pointerId, true); },
    onPointerUp: (e: React.PointerEvent) => engine.touch(name, e.pointerId, false),
    onPointerCancel: (e: React.PointerEvent) => engine.touch(name, e.pointerId, false),
    onLostPointerCapture: (e: React.PointerEvent) => engine.touch(name, e.pointerId, false),
  });
  const pic = (name: string, className = "") => <img src={img(name)} alt="" className={className} />;

  return (
    <div ref={root} className="hud" data-phase="none">
      <div className="hurt-edge" />
      <div className="heat-edge" aria-hidden="true"><i /><i /><i /><i /></div>
      <div className="boss-row" aria-hidden="true"><div className="strip">{[0, 1, 2].map((i) => <span key={i} className="heart">{pic("heart-off")}{pic("heart-boss", "full")}</span>)}</div></div>
      <div className="status">
        <div className="strip hearts">{Array.from({ length: MAX_HEARTS }, (_, i) => (
          <span key={i} className="heart">{pic("heart-off")}{pic("heart-on", "full")}</span>
        ))}</div>
        <div className="strip pips">{Array.from({ length: MAX_PIPS }, (_, i) => (
          <span key={i} className="pip">{pic("flame-off", "off")}{pic("flame", "lit")}</span>
        ))}</div>
        <div className="gauge">{pic("gauge", "base")}{pic("gauge-fire", "firelight")}<canvas />
          <span className="window"><img alt="" className="goal" /></span>{pic("small-glass", "glass")}
          <span className="flames" aria-hidden="true"><i><img src={img("flame-strip")} alt="" /></i><i><img src={img("flame-strip")} alt="" /></i><i><img src={img("flame-strip")} alt="" /></i></span>
        </div>
      </div>

      <div className="level-row" aria-hidden="true">{STOPS.map((stop) => (
        <span key={stop} className="leg" data-stop={stop}><i className="light" />{pic("slot", "base")}{pic(stop === "fires" ? "flame" : stop === "cave" ? "do-cave" : stop === "boss" ? "heart-boss" : "gift", "what")}{pic("button-done", "check")}</span>
      ))}</div>

      <button type="button" className="pause" aria-label="Pause" onPointerDown={() => uiSound("open")} onClick={props.onPause}>
        {pic("button-pause")}
      </button>

      <div className="controls">
        {pic("pipe3", "pipe three")}<img alt="" className="pipe four" />
        <div className="ctl water" role="button" aria-label="Water" {...hold("water")}>
          <div className="body">{pic("water", "base")}<i className="shine" /><canvas />{pic("water-glass", "glass")}<i className="alarm" />{pic("water-fire", "firelight")}</div>
          <span className="drips"><i /><i /><i /></span>
        </div>
        <div className="ctl fire" role="button" aria-label="Fire" {...hold("fire")}>
          <div className="body">{pic("fire", "base")}<i className="shine" /><span className="flame"><img src={img("flame-strip")} alt="" /></span>{pic("small-glass", "glass")}{pic("slot-fire", "firelight")}</div>
        </div>
        {[0, 1, 2].map((i) => (
          <div key={i} className={`ctl slot s${i}`} role="button" aria-label={`Tool ${i + 1}`} {...hold(`slot${i}` as Hold)}>
            <div className="body"><img alt="" className="base" /><img alt="" className="item" /><span className="shots"><i /><i /><i /></span></div>
          </div>
        ))}
        <div className="ctl launch" role="button" aria-label="Launch" {...hold("launch")}>
          <div className="body">{pic("launch", "base")}<canvas />{pic("launch-cap", "cap")}{pic("launch-fire", "firelight")}</div>
        </div>
      </div>
      <div className="way-sign"><div className="in" role="button" aria-label="Fly there" onPointerDown={engine.follow}>{pic("pointer", "tip")}<span className="flame"><img src={img("flame-strip")} alt="" /></span><i className="drop" />{pic("gift", "gift")}{pic("kid", "kid")}<img alt="" className="hole" /><i className="lights"><i /><i /></i>{pic("wheel", "found")}<span className="smoke"><i /><i /><i /><i /><i /></span></div></div>
      <div className="cargo" aria-hidden="true">{[0, 1, 2].map((i) => <img key={i} src={img("gift")} alt="" />)}</div>
      <div className="flyers" />
      <div className="brief" aria-hidden="true">
        <span className="do">{pic("port", "rim")}<span className="cinema"><img alt="" className="scene" /><img alt="" className="after" /></span><span className="key" hidden><img alt="" /><img alt="" className="item" /></span><i className="lights"><i /><i /></i><span className="reds"><i /><i /></span><Twin /><FreePlace /><Look /><Beats /><svg className="around" viewBox="0 0 100 100"><path d="M52 82C86 80 96 52 83 21" /><path className="tip" d="M71 28 82 14 94 27" /></svg><RescueSteps onReady={engine.rescuer} /><b /></span>
        {pic("glove", "glove")}
      </div>
      <div className="go-arrow" aria-hidden="true"><i /></div>
      <button type="button" className="to-map" aria-label="To the map" aria-hidden="true" tabIndex={-1} onPointerDown={() => engine.homeDown(true)} onPointerUp={() => engine.homeDown(false)} onPointerLeave={() => engine.homeDown(false)} onPointerCancel={() => engine.homeDown(false)} onClick={engine.home}>
        <i className="halo" />{pic("button-map")}<b>To the map!</b>
      </button>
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
  const seen = { phase: "" as Phase | "", hearts: -1, max: -1, slots: ["", "", ""], left: [-1, -1, -1], count: -1, gauge: -1, dial: "" as Dial | "", ring: -1, pips: "", tank: 1, goal: "", light: -1, low: false, side: "", right: -1, why: "", dry: false, wants: null as "water" | "fire" | null };
  let fires = 0, armed = false, filling = 0, light = 0, clock = 0, hintFor: Pointing | null = null, hintAge = 0, signAge = 0, startPos: number[] | null = null;
  let state: LevelState | null = null;
  let burning: V3 | null = null, /** The pile of leaves or the carrot that matters now. */ heap: Heap | null = null, rode = false, later: { line: string; after: number } | null = null;
  let /** Race track: the car that stood at red, by its fire, and seconds since it went on through a green light. */ stood = -1, away = 9, reds = 0;
  let /** Pink tree: seconds since the picture about the mirrors has come, and whether water has hit one since. */ lookedFor = 0, fooled = false, /** The last party: seconds since the last joke, when it was, and when the button to the map has come. */ quiet = 0, joked = 0, homeAt = 0, sent = false, friendAt = -1;
  let /** Shows the two pictures. React keeps them. */ rescue: ((what: Rescue) => void) | null = null, heated = -1;
  let emptied = false, hole = "", cargo = 0, looks: string[] = [], brief: ReturnType<typeof createBrief>, bossRow: ReturnType<typeof createBossRow>, rules: PlaceRules | null = null, unit = 7;
  const way = createWay(), sign = { el: null! as HTMLElement, tip: null! as HTMLElement, edge: null as Edge | null, x: 0, y: 0, turn: 0, free: null as Free | null, wide: 0, target: null as V3 | null };

  /** Pixels of one --u. Read again before each use that matters, because the stage may get its size after the first measuring. */
  const scaled = () => (unit = $(".gauge").offsetWidth / 18);
  const measure = () => {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const of = (el: HTMLElement) => Math.round(el.offsetWidth * dpr);
    px = { tank: Math.min(320, of(tankCanvas)), gauge: of(gaugeCanvas), launch: of(launchCanvas) };
    tank.resize(px.tank);
    scaled();
    seen.gauge = seen.ring = -1;
    if (sign.edge) sign.free = room();
    placeRow(); placeButtons();
  };

  /** The row of the level stands in the middle of the free room between the hearts and pause. On a narrow stage it gets smaller. */
  function placeRow() {
    const row = $(".level-row"), u = scaled(), l = $(".hearts").offsetLeft + $(".status").offsetLeft + $(".hearts").offsetWidth + 2 * u, r = $(".pause").offsetLeft - 3 * u, w = row.offsetWidth;
    if (!w) return;
    const k = Math.min(1, (r - l) / w), x = Math.max(l + (w * k) / 2, Math.min(r - (w * k) / 2, root.offsetWidth / 2));
    row.style.left = `${(x - w / 2).toFixed(1)}px`; row.style.scale = k.toFixed(3); row.dataset.k = String(k);
  }

  /** Where the round buttons are: middle and radius, as parts of the picture's width and height. */
  let round: { x: number; y: number; r: number }[] = [];
  function placeButtons() { round = HOLDS.filter((n) => n !== "launch" && controls[n].offsetWidth).map((n) => { const [x, y] = centerIn(controls[n], root); return { x, y, r: controls[n].offsetWidth / 2 }; }); }
  /** Like `project`, but a place under a button is not to be seen: nobody can tap it there. */
  const seenAt = (p: V3): [number, number] | null => { const q = live.current.project?.(p) ?? null; return q && round.some((c) => Math.hypot(q[0] * root.offsetWidth - c.x, q[1] * root.offsetHeight - c.y) < c.r * COVER) ? null : q; };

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

  /** Two thumbs may rest on one button: it is let go when the last one lifts. */
  const fingers = createFingers<Hold>(press);
  function release() { live.current.buttons.tap = null; fingers.clear(); for (const name of HOLDS) press(name, false); }

  function showPhase(s: LevelState) {
    root.dataset.phase = s.phase;
    scaled();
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
    if (s.maxHearts !== seen.max) { hearts.forEach((h, i) => { h.hidden = i >= s.maxHearts; }); placeRow(); }
    hearts.forEach((h, i) => {
      const had = i < seen.hearts, has = i < s.hearts;
      if (had === has && seen.hearts >= 0) return;
      is(h, "lost", !has);
      if (seen.hearts >= 0) once(h, has ? "gain" : "crack");
    });
    if (seen.hearts > s.hearts) takeHit(root, $(".flyers"), $(".hurt-edge"), hearts[s.hearts], scaled(), live.current.settings.calm);
    is($(".hurt-edge"), "last", s.hearts === 1);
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
        if (kind) { item.src = img(kind); el.querySelector<HTMLImageElement>(".base")!.src = img(`tool-${kind}`); }
        is(el, "empty", !kind);
        if (!kind) press(`slot${i}` as Hold, false);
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
    // The pipe reaches only as far as there are things.
    const pipes = String(seen.slots.findIndex((k) => !k) < 0 ? 3 : seen.slots.findIndex((k) => !k));
    if (root.dataset.pipes !== pipes) root.dataset.pipes = pipes;
    showRight(s);
  }

  /** The button that works now glows and jumps. The others step back. */
  function showRight(s: LevelState) {
    const b = s.phase === "boss" ? s.boss : null, open = s.open ?? (!!b && b.act === rules!.boss.openAct);
    // Also outside the opening: the wheel for the box of the giant present, and the ball while the hose aims.
    const right = s.boss?.act === "red" ? -1 : s.tip === "stick" || s.tip === "nose" || s.tip === "ball" || (s.tip === "jam" && b?.id === "glove") ? s.right ?? -1 : b?.id === "clock" && s.tip !== "door" ? -1 : gapes(s) ? s.slots.findIndex((x) => x?.kind === "land") : b && open ? s.right ?? s.slots.findIndex((x) => x?.kind === rules!.needs) : s.tip === "box" ? s.right ?? -1 : ballAt(s);
    if (right === seen.right) return;
    seen.right = right;
    is(root, "choose", right >= 0);
    slots.forEach((el, i) => is(el, "right", i === right));
  }

  /** The traffic light says stop: every button sinks and goes gray, and the one that is still held burns red. Yellow gets them ready. */
  function showRest(s: LevelState) {
    const act = s.phase === "boss" && s.boss?.id === "light" ? s.boss.act : "", now = act === "red" || act === "yellow" ? act : "";
    if ((root.dataset.rest ?? "") !== now) root.dataset.rest = now;
  }

  /** Blind tapping: in a fight nothing counts, so the buttons sleep. They still give way under a finger. When it counts again, they wake with a pop. */
  const wild = createSteady();
  function showWild(s: LevelState, dt: number) {
    const fight = s.phase === "boss";
    if (!fight && s.phase !== "planet" && s.phase !== "inside") wild.clear(); else wild.step(!!s.wild, dt);
    const now = fight && wild.on ? "yes" : "";
    if ((root.dataset.wild ?? "") === now) return;
    root.dataset.wild = now;
    if (!now && fight) { for (const el of [controls.water, controls.fire, ...slots]) once(el, "woke"); uiSound("choose"); }
  }

  /** The rules tell why nothing happens. */
  function showWhy(s: LevelState) {
    const why = s.why ?? "";
    if (why === seen.why) return;
    seen.why = why;
    const line = why === "fires" ? "Put out the fires first!" : why === "closed" ? "Not yet! Wait!" : "";
    if (line && live.current.settings.effects) speak(line, 4000);
  }

  /** An empty tank says it: it drips, the glass blinks, and the sign points to the lake. */
  function showDry(s: LevelState) {
    // The rules name the button that works now. Held flame flies to the ice by itself, so it glows from everywhere.
    // The dark lamp on the climb wants a tap, like the lighthouse later.
    const wants = burning || (s.cars && s.jet.aimOn && stands(s) && nearFire(s)) ? "water" : s.phase === "climb" && (s.tip === "beam" || s.tip === "signal" || s.tip === "mirror") ? null : !armed || (aims(s) && (ballAt(s) >= 0 || caught(s))) ? null : s.goal?.kind === "melt" ? "fire" : s.wants ?? (rainbowNear(s) ? "water" : null);
    if (wants !== seen.wants) { seen.wants = wants; is(controls.fire, "right", wants === "fire"); is(controls.water, "right", wants === "water"); }
    const dry = armed && (emptied || s.tank <= .001 || s.why === "empty") && s.tank < .55;
    emptied = dry;
    if (dry === seen.dry) return;
    seen.dry = dry;
    is(controls.water, "drained", dry);
  }

  /** The last seconds before the planet is too hot: the edges of the picture glow, the small planet at the top burns and beats, faster and faster. Nothing lies over the middle. */
  function showHeat(s: LevelState) {
    const hot = s.phase === "planet" || s.phase === "inside" ? s.tooHot ?? 0 : 0, step = hot > 0 ? 1 + Math.min(3, Math.floor(hot * 4)) : 0;
    if (step === heated) return;
    if (step && heated <= 0) wake($(".status"), 15e3);
    heated = step; root.dataset.heat = step ? String(step) : "";
  }

  function showGauge(s: LevelState) {
    const boss = s.phase === "bossIntro" || s.phase === "boss" || s.phase === "bossOut";
    const kind: Dial = s.phase === "climb" || s.phase === "launch" ? "way" : boss ? "boss" : s.phase === "presents" || AWAY.has(s.phase) ? "gifts" : "heat";
    const value = kind === "way" ? s.climb : kind === "boss" ? 1 - ((s.boss?.stage ?? 0) + (s.boss?.v.part ?? 0)) / 3 : kind === "gifts" ? s.party : s.heat;
    if (kind !== seen.dial || Math.abs(value - seen.gauge) > .004) {
      drawGauge(gaugeCanvas, px.gauge, value, kind);
      if (seen.gauge >= 0 && value - seen.gauge > .03) wake($(".status"));
      seen.gauge = value; seen.dial = kind;
      is($(".gauge"), "hot", kind === "heat" && value > .7);
    }
    const face = boss && !!s.boss && hasBoss(s.boss.id), state = kind === "gifts" ? "saved" as const : "burning" as const, picture = face ? `boss-${s.boss!.id}` : `${s.setup.place}-${state}`;
    if (picture !== seen.goal) { goal.src = face ? img(picture) : smallPlanet(s.setup.place, state); is(goal, "face", picture.startsWith("boss")); once(goal, "arrive"); seen.goal = picture; }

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
      // On the deck: one flame for each wave.
      if (s.deck) { total = fires = s.deck.waves; lit = total - s.deck.wave - (s.fires.length && !burning && (s.deck.breath > 0 || s.phase !== "inside") ? 1 : 0); }
      // In the greenhouse: one flame for each third of the last fire.
      if (s.heap && s.phase !== "planet") { total = fires = 3; lit = s.heap.left; }
      total = fires = Math.min(MAX_PIPS, Math.max(fires, total)); lit = Math.min(lit, total);
    } else if (kind === "gifts" && s.phase === "presents") { sign = "gift"; total = Math.min(MAX_PIPS, s.presents.total); lit = Math.round((s.presents.given / Math.max(1, s.presents.total)) * total); }
    else if (kind === "boss" && s.boss && tall(s.boss.id)) { sign = "heart-boss"; total = 3; lit = Math.max(0, 3 - s.boss.stage); }
    const key = `${sign}${lit}/${total}`;
    if (key !== seen.pips) {
      pips.forEach((p, i) => { p.hidden = i >= total; if (sign === "heart-boss" && i === lit && p.classList.contains("on")) once(p, "crack"); is(p, "on", i < lit); if (sign) { p.querySelector<HTMLImageElement>(".lit")!.src = img(sign); p.querySelector<HTMLImageElement>(".off")!.src = img(sign === "heart-boss" ? "heart-off" : `${sign}-off`); } });
      is($(".pips"), "none", !total); is($(".pips"), "of-boss", sign === "heart-boss");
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

  /** The free room for the sign. It is read each time the sign comes, so that hearts, buttons and side are right. */
  function room(): Free {
    const u = scaled(), box = (el: HTMLElement) => { const [x, y] = centerIn(el, root), w = el.offsetWidth / 2, h = el.offsetHeight / 2; return { l: x - w, t: y - h, r: x + w, b: y + h }; };
    const status = $(".status"), marks = [$(".hearts"), $(".pips")].map(box), pause = box($(".pause")), left = live.current.settings.side === "left";
    const buttons = HOLDS.filter((n) => n !== "launch" && controls[n].offsetWidth).map((n) => box(controls[n]));
    return {
      l: status.offsetLeft - 2.6 * u, t: status.offsetTop - 2.4 * u, r: pause.r + 3 * u, b: $(".controls").offsetTop + 16.4 * u, half: SIGN * u,
      status: [Math.max(...marks.map((m) => m.r)) + u, Math.max(box($(".gauge")).b, ...marks.map((m) => m.b)) + u], pause: [pause.l - u, pause.b + u],
      row: [$(".level-row").offsetLeft, $(".level-row").offsetLeft + $(".level-row").offsetWidth, $(".level-row").offsetTop + $(".level-row").offsetHeight + u],
      controls: [left ? Math.max(...buttons.map((q) => q.r)) + 1.6 * u : Math.min(...buttons.map((q) => q.l)) - 1.6 * u, Math.min(...buttons.map((q) => q.t)) - 1.6 * u], leftHand: left,
    };
  }

  const lakes = (s: LevelState) => (s.source ? [s.source] : s.phase === "planet" ? rules!.def.lakes.filter((l) => !l.frozen).map((l) => surfacePoint(rules!.def, l.dir)) : null);

  let kidsOf: PlaceRules | null = null, kids: V3[] = [];
  const kidPlaces = () => { if (kidsOf !== rules) { kidsOf = rules; kids = rules!.def.kids.map((k) => surfacePoint(rules!.def, k.dir)); } return kids; };

  /** Where the tools touch the giant present: the middle of its front, as in src/sim/present.ts. */
  const giftFront = (): V3 => { const { dir, gate } = rules!.def.opening, on = norm(add(dir, tangent(gate!, dir), Math.tan(4.2 / GLOBE_R))); return add(surfacePoint(rules!.def, on), on, 2); };

  /** A tap on the sign means the thing that it shows: the rocket flies there by itself. */
  function follow() {
    if (!sign.edge || !sign.target) return;
    live.current.buttons.tap = sign.target;
    uiSound("tap"); once(sign.el, "tapped");
  }

  /** The picture on the sign, where no smoke shows the way in: the thin ice, the mouth of the animal, the giant present, the red window, or the hot lid. */
  const sightOf = (s: LevelState): string => { const place = s.setup.place, o = s.opening!; return s.tip === "beam" ? stepPicture("do-tower", place) : s.tip === "mill" ? stepPicture("do-mill", place) : o.glow ? stepPicture("do-melt", place) : s.search || s.lids || (o.layers && o.open < 1) ? hidePicture(place) : stepPicture("do-cave", place); };

  /** The middle of a washing line that smokes, when it is in view. */
  function lineIn(s: LevelState): V3 | null {
    if (s.phase !== "planet" || !s.lines) return null;
    for (const l of s.lines) {
      if (l.smoke <= 0 || l.wet || l.burnt) continue;
      const at = mix(chimneyOf(rules!.def, l.from), chimneyOf(rules!.def, l.to), .5);
      if (inView(at, s, seenAt)) return at;
    }
    return null;
  }

  /** The lids of the hill. They do not move, so they are worked out once for each place. */
  let lidsOf: PlaceRules | null = null, lids: V3[] = [];
  const lidPlaces = () => { if (lidsOf !== rules) { lidsOf = rules; lids = rules!.def.comb!.lids.map((_, i) => lidOf(rules!.def, i).pos); } return lids; };
  /** The windows or lids that are still shut, while one of them is looked for. */
  const shut = (s: LevelState): V3[] => (s.phase !== "planet" ? [] : s.search && s.tip === "window" ? s.search.windows.flatMap((w, i) => (w.open > 0 || s.housesLost.includes(i) ? [] : [windowOf(rules!.def, i).pos])) : s.lids && s.tip ? lidPlaces().filter((_, i) => s.lids!.all[i].open === 0) : []);

  /** The lighthouse, from the lamp down to its door. A tap on any part of it turns the light. */
  let towerOf: PlaceRules | null = null, tower: V3[] = [];
  const towerPlaces = () => { if (towerOf !== rules) { towerOf = rules; const sea = rules!.def.sea; tower = sea ? [lampOf(rules!.def), ...[.8, .6, .4].map((k) => scale(norm(sea.light), GLOBE_R + sea.high * k))] : []; } return tower; };

  /** The windmill, from the fire on its cap down to its door. A tap on any part of it means it. */
  let millsOf: PlaceRules | null = null, mill: V3[] = [];
  const millPlaces = () => { if (millsOf !== rules) { millsOf = rules; const m = rules!.def.wind?.mill; mill = m ? [millTop(rules!.def), ...[.75, .5, .25].map((k) => scale(norm(m.dir), GLOBE_R + 1.8 + (m.high - 1.8) * k))] : []; } return mill; };
  /** The pile of leaves that comes first: the nearest one that smokes, when the rules ask for it, and else the one that the windmill has marked. */
  function heapIn(s: LevelState): Heap | null {
    if (s.holes) return carrotIn(s);
    if (s.phase !== "planet" || !s.piles || !rules!.def.piles) return null;
    const all = (yes: (p: NonNullable<LevelState["piles"]>[number]) => boolean, smokes: boolean): Heap[] => s.piles!.flatMap((p, i) => { if (p.burnt || p.wet >= 1 || !yes(p)) return []; const at = pilePos(rules!.def, i), pos = add(at, norm(at), .6); return [{ id: i, pos, smokes, seen: inView(pos, s, seenAt) }]; });
    const list = s.tip === "pile" ? all((p) => p.smoke > 0, true) : [], some = list.length ? list : s.tip !== "mill" && s.wind!.ask > 0 ? all((p) => p.next > 0, false) : [], d = (h: Heap) => Math.hypot(h.pos[0] - s.rocket.pos[0], h.pos[1] - s.rocket.pos[1], h.pos[2] - s.rocket.pos[2]) - (h.id === heap?.id ? STAY : 0);
    return some.sort((a, b) => Number(b.seen) - Number(a.seen) || d(a) - d(b))[0] ?? null;
  }
  /** The carrot that wiggles, because the fire runs to it. When there are two: the nearer one. */
  function carrotIn(s: LevelState): Heap | null {
    if ((s.phase !== "planet" && s.phase !== "inside") || !runs(s)) return null;
    const outside = s.phase === "planet", d = (h: Heap) => Math.hypot(h.pos[0] - s.rocket.pos[0], h.pos[1] - s.rocket.pos[1], h.pos[2] - s.rocket.pos[2]) - (h.id === heap?.id ? STAY : 0);
    // Far away the fire in the earth waits for the rocket: a fire that burns in the picture comes first.
    const busy = outside && s.fires.some((f) => f.size > .02 && !isUnder(f) && inView(f.pos, s, seenAt));
    return holesOf({ s, def: rules!.def }).flatMap((at, id): Heap[] => { if (!(s.holes![id].wiggle > 0)) return []; const pos = add(at, outside ? norm(at) : [0, 1, 0], LEAVES); return [{ id, pos, smokes: true, seen: outside ? inView(pos, s, seenAt) : !!seenAt(pos) }]; }).filter((h) => !busy || d(h) < NEAR).sort((a, b) => Number(b.seen) - Number(a.seen) || d(a) - d(b))[0] ?? null;
  }
  /** The player has not found out about the carrot yet: the rules ask for it, or nothing has worked in the greenhouse. */
  const learnsCarrot = (s: LevelState) => s.tip === "hole" || (!!s.heap && s.heap.left > 2 && runs(s));
  /** What the edge of the picture shows before every fire. */
  const firstOf = (s: LevelState): { kind: "light" | "pile" | "carrot" | "signal"; spots: V3[]; at?: V3; now?: boolean } | null => (s.cars ? roadSign(s) : s.tip === "beam" ? { kind: "light", spots: towerPlaces() } : s.tip === "mill" ? { kind: "light", spots: millPlaces() } : heap && !heap.seen ? { kind: s.holes ? "carrot" : "pile", spots: [heap.pos] } : null);

  /** The sign at the edge of the picture: where the next fire is, when none has been in view for a while. */
  function showWay(s: LevelState, dt: number) {
    const go = live.current.project ? way.step(s, dt, seenAt, seen.dry ? lakes(s) : null, kidPlaces(), burning ?? (heap?.seen && s.goal?.kind !== "pile" && s.goal?.kind !== "hole" && (!s.holes || learnsCarrot(s)) ? heap.pos : null), shut(s), s.lids ? lidPlaces()[s.lids.hot] : null, firstOf(s)) : null, hiding = !!s.opening && (!!s.beam || !!s.wind || !!s.holes || !!s.opening.glow || !!s.opening.layers || !!s.search || !!s.lids || s.breath !== undefined);
    if (!go) { if (sign.edge) { is(sign.el, "on", false); sign.edge = null; } return; }
    const fresh = !sign.edge;
    sign.target = go.target;
    // Also after a change of the size: the watcher of the tank may come later.
    if (fresh || sign.wide !== root.offsetWidth) { sign.free = room(); sign.wide = root.offsetWidth; }
    // Where the fire lies under ice, no smoke comes out: the sign shows the hole.
    const kind = (go.kind === "smoke" && hiding) || go.kind === "house" || go.kind === "light" ? "hole" : go.kind === "line" || go.kind === "pile" || go.kind === "carrot" ? "drop" : go.kind;
    const sight = kind !== "hole" ? "" : go.kind === "house" && !s.lids ? housePicture(s.setup.place) : img(sightOf(s));
    if (sight && sight !== hole) { hole = sight; $<HTMLImageElement>(".way-sign .hole").src = sight; }
    if (sign.el.dataset.kind !== kind) sign.el.dataset.kind = kind;
    is(sign.el, "mark", !!go.at);
    // In view: the sign stands over the place and points down at it.
    const edge = go.at ? "top" : edgeFor(go.bearing, sign.edge), f = sign.free!;
    const [x, y] = go.at ? [go.at[0] * root.offsetWidth, Math.max(roof(go.at[0] * root.offsetWidth, f) + f.half, go.at[1] * root.offsetHeight - f.half * 1.1)] : placeSign(edge, go.bearing, f);
    if (edge !== sign.edge) sign.el.dataset.edge = sign.edge = edge;
    const goal = go.at ? Math.PI : go.bearing, k = fresh ? 1 : 1 - Math.exp(-7 * dt), off = Math.atan2(Math.sin(goal - sign.turn), Math.cos(goal - sign.turn));
    sign.x += (x - sign.x) * k; sign.y += (y - sign.y) * k; sign.turn += off * k;
    sign.el.style.transform = `translate(${sign.x.toFixed(1)}px, ${sign.y.toFixed(1)}px)`;
    sign.tip.style.rotate = `${sign.turn.toFixed(3)}rad`;
    if (fresh) { void sign.el.offsetWidth; is(sign.el, "on", true); }
  }

  /** Where each free present floats, and how it looks. The model with number `skin % 3`, as in the scene. */
  const free = new Map<number, { pos: V3; look: string }>();
  const lookOf = (skin: number) => (skin % 3 ? `gift${skin % 3}` : "gift");

  /** Each present on board floats beside the rocket with its own look, until a child has it. The first one that came goes first. */
  function showCargo(s: LevelState) {
    if (s.phase === "presents") for (const t of s.things) if (t.kind === "present") free.set(t.id, { pos: t.pos, look: lookOf(t.skin) });
    const held = s.phase === "presents" && s.party <= 0 ? s.presents.held : 0, el = $(".cargo");
    if (!held && looks.length) looks = [];
    while (looks.length < held) looks.push("gift");
    looks.length = held;
    if (held !== cargo) {
      el.dataset.held = String(Math.min(3, held));
      [...el.children].forEach((e, i) => { if (looks[i]) (e as HTMLImageElement).src = img(looks[i]!); });
      if (held > cargo) once(el, "got");
      cargo = held;
    }
    const at = held ? live.current.project?.(s.rocket.pos) : null;
    is(el, "gone", !at);
    if (!at) return;
    const side = live.current.settings.side === "left" ? -1 : 1, bob = live.current.settings.calm ? 0 : Math.sin(clock * 3) * .8;
    carry.x = at[0] * root.offsetWidth + side * 11.5 * unit; carry.y = at[1] * root.offsetHeight - (5 + bob) * unit;
    el.style.transform = `translate(${carry.x.toFixed(1)}px, ${carry.y.toFixed(1)}px)`;
  }
  /** The hearts of these bosses stand under the hearts of the rocket: over their head they would lie on eyes or on the horn. */
  const tall = (id: string) => id === "letters" || id === "unicorn" || id === "hose" || id === "clock" || id === "umbrella" || id === "boot" || id === "pot" || id === "light" || id === "glove";
  /** A boss as wide as a word: its eyes are where the hearts over the head and the large picture of other bosses stand. */
  const wide = (id: string) => id === "letters";

  /** Where the large picture has room in a fight. A low phone has only two places: the free side, and the middle, beside the buttons. */
  function cardSide(s: LevelState): "left" | "right" | "low" | null {
    const low = root.offsetHeight < 92 * unit, hand = live.current.settings.side;
    if (s.phase === "planet" || s.phase === "inside") {
      // On a low phone the hill of lids fills the middle, and only the free side has room.
      if (low && s.lids && s.part === "cave" && s.phase === "planet") return null;
      // Three flames side by side, and only one is real: the picture may cover a false one, but never that one.
      if (s.hall && s.phase === "inside") { const f = s.fires.find((x) => x.size > .02), q = f && live.current.project?.(f.pos), free = q && q[0] < .5 ? "right" : "left"; return !q ? null : !low ? free : free === hand ? "low" : null; }
      // The five balls fill the middle and both sides are narrow: the picture stands away from the ball that smokes.
      if (s.lids?.signs !== undefined && s.part === "cave" && s.phase === "planet") { const q = live.current.project?.(lidPlaces()[s.lids.hot]!); return q ? (q[0] < .5 ? "right" : "left") : null; }
      // The rocket comes over the side of the deck, where the picture would be.
      if (s.deck && s.phase === "inside") return low ? "low" : hand;
      // The picture never lies on the thing that it speaks of.
      const covers = (p: V3) => { const q = inFrame(p, s) ? live.current.project?.(p) : null, x = q ? (hand === "left" ? 1 - q[0] : q[0]) : 1; return !!q && x < .37 && q[1] > .2 && q[1] < .8; };
      if (s.cars && !(s.part === "cave" && !s.tanker)) { const car = stands(s), n = s.signals!.findIndex((x) => x.ask); return (car ? carNear(car.pos).some(covers) : n >= 0 && !inView(lightOf(rules!.def, n), s, seenAt) ? beside(lightOf(rules!.def, n), s) === (hand === "left" ? 1 : -1) : n >= 0 && [lightOf(rules!.def, n), roadAt(rules!.def, rules!.def.track!.lights[n]!).pos].some(covers)) ? (low ? "low" : hand) : null; }
      const what = burning ? covers(burning) : s.tip === "beam" && s.phase === "planet" ? towerPlaces().some(covers) : (s.tip === "mill" || (s.wind && s.part === "cave")) && s.phase === "planet" ? millPlaces().some(covers) : heap && s.holes && !heap.seen ? beside(heap.pos, s) === (hand === "left" ? 1 : -1) : heap ? covers(heap.pos) || covers(heap.pos.map((v) => v * 1.06) as V3) : s.part === "cave" && s.phase === "planet" ? s.opening && ((s.lids ? lidPlaces().some(covers) : covers(s.opening.pos)) || (!!s.opening.layers && covers(giftFront()))) : s.fires.some((f) => f.size > .02 && !hidden(s, f) && covers(f.pos)) || !!s.mirrors?.some((m) => m.on > .2 && covers(m.pos));
      return what ? (low ? "low" : hand) : null;
    }
    if (s.phase !== "boss" || !s.boss) return null;
    // The view moves a wide boss away from the buttons, so the room is over them.
    if (wide(s.boss.id)) return low ? "low" : hand;
    // The clock walks to its shadow. The very first stomp goes past the rocket, to the wider side.
    const walks = s.boss.id === "clock" ? (s.boss.act === "idle" ? (s.rocket.pos[0] > 0 ? -1 : 1) : s.boss.v.tx) : 0, at = live.current.project?.(s.boss.pos);
    if (!at) return null;
    const other = (walks ? walks < 0 : at[0] < .5) ? "right" : "left";
    return low ? (other === hand ? "low" : null) : other;
  }

  /** On which side of the view a place on the planet lies: the sign at the edge stands there. */
  const beside = (p: V3, s: LevelState) => { const up = norm(s.rocket.pos); return -Math.sign(turn(tangent(s.rocket.view ?? s.rocket.nose, up), tangent(p, up), up)); };
  /** On the climb: the ball of earth whose carrot wiggles. */
  const sproutNow = (s: LevelState) => s.things.find((t) => t.kind === "sprout" && t.alert > 0 && !t.lit);
  /** A car from its wheels to its flames. */
  const carNear = (p: V3): V3[] => [p, add(p, norm(p), 1.5)];
  /** Race track: the traffic light that comes next. Where it is red already, a tap on its sign flies there, and the rocket waits for the car. */
  function roadSign(s: LevelState): { kind: "signal"; spots: V3[]; at?: V3; now: boolean } | null {
    if (s.phase !== "planet" || !s.signals || stands(s)) return null;
    const n = s.signals.findIndex((x) => x.ask), def = rules!.def;
    return n < 0 ? null : { kind: "signal", spots: [lightOf(def, n)], now: away < GOT_AWAY, ...(s.signals[n]!.red > 0 && { at: roadAt(def, def.track!.lights[n]! - WAITS).pos }) };
  }
  const carry = { x: 0, y: 0 };

  /** The present goes over to the child. */
  function handOver(to: [number, number], look: string) {
    const el = picture(img(look)), at = (x: number, y: number, k: number, turn = 0) => `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) translate(-50%, -50%) scale(${k}) rotate(${turn}deg)`, x = to[0] * root.offsetWidth, y = to[1] * root.offsetHeight;
    el.style.width = `${11 * unit}px`; $(".flyers").append(el);
    el.animate([{ transform: at(carry.x, carry.y, 1), easing: "ease-out" }, { transform: at((carry.x + x) / 2, Math.min(carry.y, y) - 9 * unit, 1.4, 14), offset: .5, easing: "ease-in" }, { transform: at(x, y, .6) }], { duration: 480 }).onfinish = () => el.remove();
  }

  /** A house stands between the eye and this place. The eye flies behind and above the rocket, as in `inView`. */
  function behindHouse(p: V3, s: LevelState): boolean {
    const up = norm(s.rocket.pos), eye = add(add(s.rocket.pos, tangent(s.rocket.view ?? s.rocket.nose, up), -7.4), up, 6.7), way = add(p, eye, -1), high = rules!.def.homes ? rules!.def.homes.high * 2 : HOUSE_H;
    return rules!.def.houses.some((h) => {
      const foot = surfacePoint(rules!.def, h.dir), out = norm(foot);
      // Not at its own wall: a fire in front of a house, or on its roof, is seen.
      for (let k = .3; k < .97; k += .035) { const q = add(add(eye, way, k), foot, -1), over = q[0] * out[0] + q[1] * out[1] + q[2] * out[2]; if (over > 0 && over < high && Math.hypot(...add(q, out, -over)) < HOUSE_R) return true; }
      return false;
    });
  }
  /** The fire, or, when a house hides it, its smoke over the roof. A tap there means the fire too. */
  function flameOrSmoke(p: V3, s: LevelState): V3 {
    if (s.phase !== "planet" || !behindHouse(p, s)) return p;
    const up = norm(p);
    for (const m of SMOKE_UP) { const q = add(p, up, m), at = live.current.project?.(q); if (at && at[1] > .1 && !behindHouse(q, s)) return q; }
    return p;
  }

  function anchor(hint: Pointing, s: LevelState): [number, number] | null {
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
      case "calm": return inStage(s.jet.on && s.jet.kind === "fire" ? controls.fire : controls.water);
      case "slot": return inStage(controls[`slot${Math.max(0, s.slots.findIndex((x) => x?.kind === rules!.needs))}` as Hold]);
      case "root": return world(nearest(s.fires.filter((f) => f.size > 0 && !isUnder(f)))?.pos);
      // A little above the ground, in the flames, as the sign at the edge sees it.
      case "real": case "flame": { const f = nearest(s.fires.filter((f) => f.size > 0 && !hidden(s, f) && !isUnder(f)).map((f) => ({ pos: s.phase === "planet" ? add(f.pos, norm(f.pos), 1) : f.pos })).filter((f) => s.phase !== "planet" || inView(f.pos, s, seenAt))); return f ? world(flameOrSmoke(f.pos, s)) : null; }
      case "present": return world(nearest(s.things.filter((t) => t.kind === "present" && inView(t.pos, s, seenAt)))?.pos);
      case "melt": case "ribbon": case "wax": return inStage(controls.fire);
      case "eyes": case "paper": case "nozzle": case "rinse": case "line": case "scrub": case "test": case "gears": case "belly": case "leaves": case "gap": case "fill": case "soak": case "douse": case "stew": case "drink": case "tickle": return inStage(controls.water);
      case "jam": case "tooth": case "hatch": case "stick": case "nose": case "sole": case "soup": case "lamp": case "toss": case "palm": return inStage(controls[`slot${Math.max(0, seen.right)}` as Hold]);
      case "window": return s.opening && inFrame(s.opening.pos, s) ? world(s.opening.pos) : sign.edge ? [sign.x, sign.y] : null;
      case "signal": { const n = s.signals!.findIndex((x) => x.ask), p = n < 0 ? null : lightOf(rules!.def, n); return p && inView(p, s, seenAt) ? world(p) : sign.edge ? [sign.x, sign.y] : null; }
      case "car": { const f = stands(s); return f && inView(f.pos, s, seenAt) ? world(f.pos) : sign.edge ? [sign.x, sign.y] : null; }
      case "row": return world(nearest(s.things.filter((t) => t.kind === "signal" && (t.lit ?? 0) < 1))?.pos);
      case "twin": return world(s.things.find((t) => t.kind === "mirrorball" && t.alert > 0 && !t.lit)?.pos);
      case "free": return freeAt(s);
      // The one in the middle, until somebody has tapped. Then another one.
      case "friend": return friendAt < 0 ? null : world(friendPlaces()[friendAt]);
      case "map": return inStage($(".to-map"));
      case "star": return world(s.boss?.act === "dazed" ? EYE : STAR);
      case "pile": case "carrot": return heap?.seen ? world(heap.pos) : sign.edge ? [sign.x, sign.y] : null;
      case "mill": { const seen = millPlaces().filter((p) => inView(p, s, seenAt)); return world(seen.find((p) => live.current.project!(p)![1] > .17) ?? seen[seen.length - 1]) ?? (sign.edge ? [sign.x, sign.y] : null); }
      case "stream": { const next = s.streams?.find((x) => x.to[1] > s.rocket.pos[1] + 10); return next ? world(streamAt(next, Math.max(next.from[1], s.rocket.pos[1]) + INTO)) : null; }
      case "sprout": return world(sproutNow(s)?.pos);
      case "between": return world([gapNear(s), s.boss!.pos[1], 0]);
      case "lid": { const p = lidPlaces()[s.lids!.hot]; return inFrame(p, s) ? world(p) : sign.edge ? [sign.x, sign.y] : null; }
      // Out of view the sign at the edge stands for it.
      case "light": { const seen = towerPlaces().filter((p) => inView(p, s, seenAt)); return world(seen.find((p) => live.current.project!(p)![1] > .17) ?? seen[seen.length - 1]) ?? (sign.edge ? [sign.x, sign.y] : null); }
      case "buoy": return world(nearest(s.things.filter((t) => t.kind === "buoy" && (t.lit ?? 0) < 1))?.pos);
      case "rock": return world(nearest(s.things.filter((t) => t.kind === "land" && Math.abs(t.pos[0]) < ARENA_X && live.current.project?.(t.pos)))?.pos);
      // To the wider side of the bite or the foot.
      case "away": { const b = s.boss!, x = blowAt(b); return world([x > 0 ? Math.max(-ARENA_X, x - ASIDE) : Math.min(ARENA_X, x + ASIDE), s.rocket.pos[1], 0]); }
      case "box": case "bend": return inStage(controls[`slot${Math.max(0, s.slots.findIndex((x) => x?.kind === (hint === "box" ? "wheel" : "ornament")))}` as Hold]);
      case "take": { const t = s.things.find((x) => x.kind === "wheel"); return t && inFrame(t.pos, s) ? world(t.pos) : sign.edge ? [sign.x, sign.y] : null; }
      case "behind": return world(floating(s)?.pos);
      case "smoke": case "goIn": return s.opening && inFrame(s.opening.pos, s) ? world(s.opening.pos) : null; // behind the horizon the sign shows the way
      case "pickup": {
        // First what the boss needs. The big rocks of the fight cannot be caught.
        const sticks = s.boss?.id === "umbrella" || s.boss?.id === "boot", needed = s.things.filter((t) => t.kind === rules!.needs || (sticks && t.kind === "ornament")), others = s.things.filter((t) => t.kind === "wheel" || t.kind === "star" || t.kind === "ornament" || (t.kind === "land" && t.r <= 1));
        return world(nearest(needed.length ? needed : others)?.pos);
      }
      case "steer": {
        // Where to point: at a fire, or at the next thing on the path.
        const at = world(nearest(s.fires.filter((f) => f.size > 0))?.pos) ?? world(nearest(s.things.filter((t) => !AVOID.has(t.kind) && !(t.kind === "ornament" && t.skin === 1) && t.pos[1] > s.rocket.pos[1] + 3))?.pos);
        return at && at[0] > root.offsetWidth * .2 && at[0] < root.offsetWidth * .7 && at[1] > root.offsetHeight * .2 && at[1] < root.offsetHeight * .7 ? at : [root.offsetWidth * (.5 - side * .12), root.offsetHeight * .36];
      }
      case "give": {
        const given = s.kidsGiven ?? [], at = world(nearest(rules!.def.kids.flatMap((k, i) => (given.includes(i) ? [] : [{ pos: surfacePoint(rules!.def, k.dir) }])))?.pos);
        return at ?? [root.offsetWidth * (.5 - side * .12), root.offsetHeight * .36];
      }
      case "dodge": return world((s.things.find((t) => t.glow) ?? nearest(s.things.filter((t) => t.kind === "land" && t.r > 1)))?.pos) ?? [root.offsetWidth * (.5 - side * .22), root.offsetHeight * .6];
      default: return [root.offsetWidth * (.5 - side * .22), root.offsetHeight * .66];
    }
  }

  /** The mark also lies on the giant present, which water does not put out. */
  const nearFire = (s: LevelState) => { const a = s.jet.aim; return !a || s.fires.some((f) => f.size > .02 && Math.hypot(f.pos[0] - a[0], f.pos[1] - a[1], f.pos[2] - a[2]) < 4.5); };

  const inFrame = (p: V3, s: LevelState) => (s.phase === "planet" ? inView(p, s, seenAt) : !!live.current.project?.(p));

  /** What helps now, when the rules say nothing: the rocket has done nothing useful for some seconds. */
  function helpFor(s: LevelState): Pointing | null {
    if (burning) return s.jet.on && s.jet.kind === "water" ? null : "line";
    if (s.beam && s.phase === "planet" && s.part === "fires") { if (s.hint === "refill") return s.hint; if (s.tip === "beam") return "light"; }
    if (s.phase === "climb" && s.tip === "beam") return "buoy";
    if (s.friends) return partyHelp(s);
    if (s.phase === "climb" && s.tip === "mirror") return lookedFor > LOOKS_CLIMB ? "twin" : null;
    if (s.mirrors && (s.tip === "mirror" || inHall(s))) return mirrorHelp(s);
    if (s.hall?.turn) return null;
    if (s.phase === "climb" && s.tip === "stream") return "stream";
    if (s.phase === "climb" && s.tip === "signal") return "row";
    if (s.cars && s.phase === "planet" && (s.part === "fires" || s.tanker)) return roadHelp(s);
    // The gate goes up.
    if (s.cars && s.phase === "planet" && s.opening!.open > 0) return null;
    // The wind steers.
    if (s.phase === "climb" && s.streams?.some((x) => x.in > 0)) return null;
    if (s.wind && s.phase === "planet" && s.part === "fires") { const help = windHelp(s); if (help) return help; if (s.tip) return null; }
    if (s.phase === "inside" && s.tip === "gap" && s.hint !== "refill") return s.jet.on && s.jet.kind === "water" ? null : "gap";
    if (s.phase === "climb" && s.tip === "sprout") return s.goal?.kind === "thing" ? null : "sprout";
    if (s.holes && heap && (learnsCarrot(s) || s.phase === "inside")) return carrotHelp(s);
    // It looks out of the heap: the eyes are on the carrots now.
    if (s.phase === "inside" && s.heap && s.heap.left > 2) return s.hint === "refill" ? s.hint : null;
    if (s.search && s.phase === "planet" && s.part === "cave") return s.tip && way.told && sign.edge ? "window" : null;
    if (s.lids && s.phase === "planet" && s.part === "cave") return lidHelp(s);
    if (s.phase === "climb" && s.tip === "wax") return s.jet.on && s.jet.kind === "fire" ? null : "wax";
    // Honey is on the rocket.
    if (s.phase === "inside" && s.rocket.gunk > .05) return s.jet.on && s.jet.kind === "water" ? null : "rinse";
    if (s.boss?.id === "teeth") return teethHelp(s);
    if (s.boss?.id === "clock") return clockHelp(s);
    if (s.boss?.id === "umbrella") return umbrellaHelp(s);
    if (s.boss?.id === "boot") return bootHelp(s);
    if (s.boss?.id === "pot") return potHelp(s);
    if (s.boss?.id === "light") return lightHelp(s);
    if (s.boss?.id === "glove") return gloveHelp(s);
    if (s.tip === "hide" && s.goal?.kind === "rock") return null;
    if (s.tip === "hide") return "dodge";
    if (s.tip === "eyes") return "eyes";
    // Held flame takes the rocket to the ice, so the button is always the answer.
    if (s.tip === "melt" || s.tip === "flood") return "melt";
    // The giant present: first the tool of the layer that is on top. While a layer falls there is nothing to do.
    if (s.tip === "ribbon" || s.tip === "paper") return s.tip;
    if (s.tip === "box") return (s.right ?? -1) >= 0 ? "box" : "take";
    if (s.phase === "planet" && s.opening?.layers && s.opening.open < 1 && s.part === "cave") return null;
    if (s.boss?.id === "hose") return hoseHelp(s);
    // The lamp on the climb shows something: nothing lies over it.
    if (s.phase === "climb" && s.things.some((t) => t.kind === "lamp" && t.aim)) return null;
    if (s.wants === "water") return "water";
    // It hides from the water, or the fire ducks when the water rests: the hand lets go of the button.
    if (s.boss && hides(s)) return "calm";
    // The button is up already.
    if (s.boss?.id === "unicorn" && s.hint === "refill" && !s.jet.on) return null;
    if (s.tip === "breath" && s.jet.on) return hintAge < 5 ? "calm" : null;
    if (rainbowNear(s)) return "water";
    if (s.tip === "gate") return null;
    // It hovers at the fire that was tapped, and nothing more comes. Inside there is only one thing to do.
    if (!s.hint && (s.idle ?? 0) > SOON && s.goal?.kind === "fire" && s.phase === "planet" && s.jet.aimOn && nearFire(s) && s.tank > .1) return "water";
    if (s.hint || (s.idle ?? 0) < (s.phase === "inside" ? SOON : STUCK) || s.goal) return s.hint;
    switch (s.part) {
      case "launch": return "launch";
      case "climb": return s.things.some((t) => t.kind === rules!.needs) ? "pickup" : "steer";
      case "fires": return s.jet.aimOn && nearFire(s) ? "water" : "flame";
      case "cave": return s.phase === "inside" ? (s.jet.aimOn ? "water" : "flame") : "goIn";
      case "presents": return s.presents.held ? "give" : "present";
      default: return null;
    }
  }

  function hoseHelp(s: LevelState): Pointing | null {
    const b = s.boss!, sprays = s.jet.on && s.jet.kind === "water";
    if (s.phase !== "boss") return null;
    if (s.hint === "refill") return "calm";
    if (s.open) return s.tip === "nozzle" ? "nozzle" : null;
    // Water would wash the ball out of the red light.
    if (aims(s) && caught(s)) return sprays ? "calm" : null;
    if (ballAt(s) >= 0) return "bend";
    if (s.tip === "bend" && floating(s)) return glassIn(s) || isBehind(s) ? null : "behind";
    if (s.rocket.gunk > .05) return sprays ? null : "rinse";
    return null;
  }

  function teethHelp(s: LevelState): Pointing | null {
    const b = s.boss!, sprays = s.jet.on && s.jet.kind === "water";
    if (s.phase !== "boss") return null;
    if (s.hint === "refill") return "calm";
    if (s.tip === "tooth" && b.act === "jam") return seen.right >= 0 ? "tooth" : sprays ? null : "scrub";
    if (gapes(s) && seen.right >= 0) return sprays ? "calm" : s.tip === "jam" ? "jam" : null; // water makes the rock slip off
    if (b.act === "sign" || b.act === "bite") return s.hint === "dodge" && !b.v.locked && Math.abs(b.pos[0] + b.v.tx - s.rocket.pos[0]) < ASIDE - 1 ? "away" : null;
    return seen.right < 0 && !s.slots.some((x) => x?.kind === "land") && s.things.some((t) => t.kind === "land") ? "rock" : null;
  }

  /** The player looks for the hot lid alone. Before a lid the hand shows the button for it. */
  function lidHelp(s: LevelState): Pointing | null {
    const sprays = s.jet.on ? s.jet.kind : null;
    if (s.tip === "wax") return sprays === "fire" ? null : "wax";
    if (s.tip === "test") return sprays === "water" ? null : "test";
    return s.tip === "lid" && way.told && sign.edge ? "lid" : null;
  }

  function umbrellaHelp(s: LevelState): Pointing | null {
    const b = s.boss!, sprays = s.jet.on;
    if (s.phase !== "boss") return null;
    if (s.hint === "refill") return "calm";
    if (s.open) return s.jet.on && s.jet.kind === "water" ? null : "belly";
    // A wet tongue does not stick, and the open cloth throws everything back.
    if (b.act === "shield" || b.act === "lick" || (b.act === "sign" && b.v.locked)) { if (sprays) return "calm"; }
    if (s.tip === "stick") return "stick";
    if (s.tip === "aside") return under(s) ? "away" : null;
    return b.act === "idle" && s.slots.every((x) => x?.kind !== "land" && x?.kind !== "ornament") && s.things.some((t) => t.kind === "land" || t.kind === "ornament") ? "pickup" : null;
  }

  /** The windmill, or the leaves: first where they are, and beside them the button. */
  function windHelp(s: LevelState): Pointing | null {
    if (s.hint === "refill") return s.hint;
    if (s.tip === "mill") return s.goal?.kind === "mill" ? null : "mill";
    if (!heap?.smokes) return null;
    if (s.jet.on && s.jet.kind === "water") return null;
    return s.wants === "water" ? "leaves" : s.goal?.kind === "pile" ? null : "pile";
  }

  function bootHelp(s: LevelState): Pointing | null {
    const b = s.boss!;
    if (s.phase !== "boss") return null;
    if (s.hint === "refill") return "calm";
    if (s.tip === "sole") return b.act !== "back" ? null : seen.right >= 0 ? "sole" : s.jet.on && s.jet.kind === "water" ? null : "fill";
    // A wet nose holds nothing: it takes its handkerchief.
    if ((b.act === "sniff" || b.act === "hanky") && s.jet.on) return "calm";
    if (s.tip === "nose" && b.act === "sniff" && seen.right >= 0) return "nose";
    if (b.act === "sniff") return s.tip === "aside" && inWind(b, s.rocket.pos) > -CLEAR ? "away" : null;
    return b.act === "idle" && s.slots.every((x) => x?.kind !== "star" && x?.kind !== "ornament") && s.things.some((t) => t.kind === "star" || t.kind === "ornament") ? "pickup" : null;
  }
  /** The carrot that wiggles: first the hand taps it, and then it holds the water button. */
  function carrotHelp(s: LevelState): Pointing | null {
    if (s.hint === "refill") return s.hint;
    if (!learnsCarrot(s) || s.holes![heap!.id].wet >= WET) return null;
    const aim = s.jet.aim, there = holesOf({ s, def: rules!.def })[heap!.id], on = (s.goal?.kind === "hole" && s.goal.id === heap!.id) || (!!aim && Math.hypot(aim[0] - there[0], aim[1] - there[1], aim[2] - there[2]) < 1);
    return !on ? "carrot" : s.jet.on && s.jet.kind === "water" ? null : "soak";
  }

  /** The light first. When the car stands: the car, and then the water button. */
  function roadHelp(s: LevelState): Pointing | null {
    if (s.hint === "refill") return s.hint;
    if (stands(s)) return s.jet.on && s.jet.kind === "water" ? null : s.jet.aimOn && nearFire(s) ? "water" : s.goal?.kind === "fire" ? null : "car";
    if (lightNow(s) >= 0) return "signal";
    return (s.idle ?? 0) > STUCK && s.signals!.some((x) => x.ask && x.red === 0) ? "signal" : null;
  }

  /** In red no hand lies on any button: the picture shows the hand that is up. */
  function lightHelp(s: LevelState): Pointing | null {
    const b = s.boss!, sprays = s.jet.on;
    if (s.phase !== "boss" || b.act === "red") return null;
    if (b.act === "yellow") return s.hint === "refill" || (s.tip === "ball" && sprays) ? "calm" : s.tip === "ball" && seen.right >= 0 ? "lamp" : null;
    // The star lamp is low, and only who is in front of it can hit it.
    if (b.act === "green" && Math.abs(s.rocket.pos[0]) > BEFORE - .2) return s.goal ? null : "star";
    if (s.open) return s.tip !== "go" ? null : seen.right >= 0 ? "toss" : sprays ? null : "drink";
    return b.act === "idle" && s.slots.every((x) => !x) && s.things.some((t) => CATCH.has(t.kind)) ? "pickup" : null;
  }

  /** In the last mirror ball, before the player has found the real fire: from its middle the rules do not say it yet. */
  const inHall = (s: LevelState) => s.phase === "inside" && !!s.hall && !s.jet.on && !s.hall.turn;
  /** First the player looks. After a wrong flame, or a while, the hand is on the one that smokes, and then on the water button. */
  function mirrorHelp(s: LevelState): Pointing | null {
    if (s.hint === "refill") return s.hint;
    if (s.jet.on && s.jet.kind === "water") return null;
    if ((!fooled && lookedFor < LOOKS) || s.hall?.turn) return null;
    return s.goal?.kind === "fire" ? (s.jet.aimOn && nearFire(s) ? "water" : null) : s.jet.aimOn && nearFire(s) ? "water" : "real";
  }

  /** Away from the place on the snow, then into the open hand. */
  function gloveHelp(s: LevelState): Pointing | null {
    const b = s.boss!, sprays = s.jet.on && s.jet.kind === "water";
    if (s.phase !== "boss") return null;
    // Wet wool stays shut.
    if (s.hint === "refill" || ((b.act === "sign" || b.act === "hit") && sprays)) return "calm";
    if (s.open) return seen.right >= 0 ? "palm" : sprays ? null : "tickle";
    if (s.tip === "jam" && seen.right >= 0) return "jam";
    if (s.tip === "aside" && b.act === "sign") return freeNear(b, s.rocket.pos[0]) !== s.rocket.pos[0] ? "free" : null;
    return b.act === "idle" && s.slots.every((x) => !x) && s.things.some((t) => CATCH.has(t.kind)) ? "pickup" : null;
  }
  /** The free place on the snow. Under a button nobody can tap it: there the hand is as high as the rocket. */
  function freeAt(s: LevelState): [number, number] | null {
    const x = freeNear(s.boss!, s.rocket.pos[0]), low = seenAt([x, SNOW, 0]), at = low && low[1] < .9 ? low : live.current.project?.([x, s.rocket.pos[1], 0]);
    return at ? [at[0] * root.offsetWidth, at[1] * root.offsetHeight] : null;
  }
  /** From the rocket to the free place, as long as the hand of the glove would come down on it. */
  function showArrow(s: LevelState) {
    const b = s.phase === "boss" && s.boss?.id === "glove" && s.boss.act === "sign" && (s.tip !== "jam" || s.boss.t > s.boss.len * ROCK_FIRST) ? s.boss : null, x = s.rocket.pos[0], goal = b ? freeNear(b, x) : x, el = $(".go-arrow");
    const from = Math.abs(goal - x) > .4 ? live.current.project?.(s.rocket.pos) : null, to = from ? live.current.project?.([goal, s.rocket.pos[1], 0]) : null;
    is(el, "on", !!from && !!to);
    if (!from || !to) return;
    const side = Math.sign(to[0] - from[0]) || 1, start = from[0] * root.offsetWidth + side * 8 * unit, long = Math.max(13 * unit, Math.abs(to[0] * root.offsetWidth - start));
    el.style.width = `${long.toFixed(0)}px`; el.style.transform = `translate(${start.toFixed(1)}px, ${(from[1] * root.offsetHeight).toFixed(1)}px) scaleX(${side})`;
  }

  let friendsOf: PlaceRules | null = null, friends: V3[] = [];
  /** The middle of each friend at the last party. */
  const friendPlaces = () => { if (friendsOf !== rules) { friendsOf = rules; friends = (rules!.def.friends ?? []).map((d) => add(surfacePoint(rules!.def, d), norm(d), 1.3)); } return friends; };
  /** The last party: all controls leave. After a while the button to the map is there, and nothing hurries. */
  function showParty(s: LevelState, dt: number) {
    const on = !!s.friends && s.phase === "presents", el = $(".to-map"), ready = on && s.friends!.ready;
    if (root.classList.contains("party") !== on) { is(root, "party", on); if (on) release(); joked = homeAt = 0; sent = false; friendAt = -1; quiet = 0; }
    if (!on) { if (el.classList.contains("on")) { is(el, "on", false); el.tabIndex = -1; } return; }
    quiet += dt;
    // The hand is on a friend that everybody can see: the first time on the one next to the middle, and later on another one.
    if (hintFor !== "friend") { const all = friendPlaces().slice(0, s.friends!.shown).map((p, i) => ({ i, at: live.current.project?.(p) })).filter((x) => x.at && x.i !== s.friends!.joke && x.at[0] > .1 && x.at[0] < .9 && x.at[1] < .85); friendAt = all.sort((a, b) => Math.abs(a.at![0] - .5) - Math.abs(b.at![0] - .5))[0]?.i ?? -1; }
    if (ready && !el.classList.contains("on")) {
      is(el, "on", true); el.tabIndex = 0; el.setAttribute("aria-hidden", "false"); homeAt = performance.now();
      if (live.current.settings.effects) speak("Tap the map when you are done!", 1500);
    }
  }
  function partyHelp(s: LevelState): Pointing | null {
    if (sent) return null;
    if (s.friends!.joke < 0 && !(s.friends!.ready && quiet > HOME)) return s.friends!.shown > 5 ? "friend" : null;
    return s.friends!.ready && quiet > HOME ? "map" : quiet > JOKES && quiet < JOKES + 5 ? "friend" : null;
  }
  const homeDown = (down: boolean) => { is($(".to-map"), "down", down); if (down) uiSound("tap"); };
  /** Nobody leaves by accident: not in the first moment, and not right after a tap on a friend. */
  function home() {
    const t = performance.now();
    if (!homeAt || sent || t - homeAt < FRESH || t - joked < AFTER_JOKE) return;
    sent = true; uiSound("choose");
    is($(".to-map"), "gone", true);
    // The rules read it with the next step. When the party ends, all buttons are let go.
    live.current.buttons.launch = true;
  }

  function potHelp(s: LevelState): Pointing | null {
    const b = s.boss!, sprays = s.jet.on && s.jet.kind === "water";
    if (s.phase !== "boss") return null;
    // It feels the water, and sits down on its fire.
    if (s.hint === "refill" || (b.act === "sign" && s.jet.on)) return "calm";
    if (s.tip === "soup") return b.act !== "open" || b.t > b.len - SHUTS ? null : seen.right >= 0 ? "soup" : sprays ? null : "stew";
    if (s.tip === "under" && b.act !== "cold") return sprays ? null : "douse";
    // Until the rings stand still they follow the rocket.
    if (s.tip === "aside") return b.v.locked && ringsOf(b).some((x) => inRing(x, s.rocket.pos[0])) ? "between" : null;
    return b.act === "idle" && s.slots.every((x) => !x) && s.things.some((t) => CATCH.has(t.kind)) ? "pickup" : null;
  }
  /** The nearest free place on the ground between two rings of the pot, or beside them. */
  function gapNear(s: LevelState): number {
    const [a, b, c] = ringsOf(s.boss!).sort((p, q) => p - q), x = s.rocket.pos[0], half = (b - a) / 2;
    return [a - half, a + half, b + half, c + half].filter((p) => Math.abs(p) < ARENA_X).sort((p, q) => Math.abs(p - x) - Math.abs(q - x))[0] ?? x;
  }
  /** Where the bite, the foot, the tongue or the wind meets the plane of the rocket. The boot turns on its heel: its wind goes on in the same direction. */
  const blowAt = (b: NonNullable<LevelState["boss"]>): number => (b.id === "boot" ? (b.v.tx * -b.pos[2]) / (-b.pos[2] - 2.96) : b.pos[0] + b.v.tx);

  function clockHelp(s: LevelState): Pointing | null {
    const b = s.boss!, sprays = s.jet.on && s.jet.kind === "water";
    if (s.phase !== "boss") return null;
    if (s.hint === "refill") return "calm";
    if (s.tip === "door" && b.act === "open") return seen.right >= 0 ? "hatch" : sprays ? null : "gears";
    // Water under the foot makes it slip, and then the door stays shut.
    if (b.act === "stomp" || (b.act === "sign" && b.v.locked)) return sprays ? "calm" : s.tip === "aside" && under(s) ? "away" : null;
    if (b.act === "sign") return s.tip === "aside" && under(s) ? "away" : null;
    return b.act === "idle" && s.slots.every((x) => !x) && s.things.some((t) => CATCH.has(t.kind)) ? "pickup" : null;
  }
  /** The shadow of the foot is over the rocket, or nearly. */
  const under = (s: LevelState) => Math.abs(s.boss!.pos[0] + s.boss!.v.tx - s.rocket.pos[0]) < ASIDE - 1;

  function learn(hint: Hint) {
    if (live.current.learned[hint]) return;
    live.current.onLearned?.(hint);
    if (hint === hintFor) hand.hide();
  }

  function showHint(s: LevelState, dt: number) {
    if (brief.rescues || brief.slows || (s.phase === "climb" && s.tip === "wake")) { hintFor = null; hand.hide(); return; }
    // Nobody has followed the sign at the edge: the hand taps on it. Nothing else can be done without that.
    signAge = sign.edge && !s.goal ? signAge + dt : 0;
    // The large picture explains. Only at the start, and while a boss is open, does the hand show the real button at the same time.
    if (brief.on && s.phase !== "launch" && !s.open && !burning && s.boss?.id !== "teeth" && s.boss?.id !== "clock" && s.boss?.id !== "umbrella" && s.boss?.id !== "boot" && s.boss?.id !== "pot" && s.boss?.id !== "light" && s.boss?.id !== "glove" && !s.friends && s.tip !== "signal" && !(s.cars && (stands(s) || truck(s))) && !(s.phase === "planet" && (s.tip === "wax" || s.tip === "test")) && s.tip !== "beam" && s.tip !== "pile" && s.tip !== "mill" && s.tip !== "gap" && s.tip !== "stream" && s.tip !== "sprout" && !(heap && s.holes) && !(s.tip === "box" && (s.right ?? -1) >= 0) && !(rules!.boss.water && s.boss && (hides(s) || s.wants === "water" || aims(s)))) { hintFor = null; hand.hide(); return; }
    if (signAge > SIGN_PATIENCE && !way.told && !burning && !heap?.smokes) { hintFor = null; hand.show("sign", [sign.x, sign.y], live.current.settings.calm); return; }
    const help = helpFor(s);
    if (help !== hintFor) { hintFor = help; hintAge = 0; hand.hide(); }
    if (!hintFor) { hand.hide(); return; }
    hintAge += dt;
    // Someone who has done it once sees the hand again only after eight seconds without success.
    if (live.current.learned[hintFor as Hint] && hintAge < 8 && (s.idle ?? 0) < STUCK) return;
    const at = anchor(hintFor, s);
    if (!at) { hand.hide(); return; }
    if (hand.show(hintFor, at, live.current.settings.calm) && live.current.settings.effects && !brief.on && !talking() && s.tip !== "breath" && !(rules!.boss.water && s.boss && (hintFor === "water" || (hintFor === "calm" && s.boss.id === "unicorn") || hintFor === "refill"))) { // there the large picture speaks
      const hint = hintFor; speak(hint === "eyes" && s.boss && s.boss.stage > 0 ? "Spray both eyes!" : (s.breath !== undefined && MOUTH_LINES[hint]) || (s.opening?.layers && PRESENT_LINES[hint]) || (s.beam && BOAT_LINES[hint]) || ((s.wind || s.mill) && MILL_LINES[hint]) || (s.holes && GLASS_LINES[hint]) || (s.cars && PIT_LINES[hint]) || (s.lids?.signs !== undefined && BALL_LINES[hint]) || HINT_LINES[hint as Hint], 8000, () => hintFor === hint); }
  }

  function frame(s: LevelState, dt: number) {
    state = s; clock += dt;
    if (!rules || rules.def.id !== s.setup.place) { rules = placeRules(s.setup.place); level.place = s.setup.place; level.inside = false; preload(placePictures(s.setup.place, rules.def.boss)); }
    burning = lineIn(s); heap = heapIn(s); away += dt;
    lookedFor = s.tip === "mirror" || inHall(s) ? lookedFor + dt : 0; if (!lookedFor) fooled = false;
    showRest(s); showWild(s, dt); showArrow(s); showParty(s, dt);
    if (s.phase === "launch") { rode = false; reds = 0; stood = -1; }
    if (later && (later.after -= dt) <= 0) { const { line } = later; later = null; if ((s.phase === "planet" || s.phase === "exit") && live.current.settings.effects) speak(line, 1500); }
    // From the moment the boss has chosen its place until the blow, its warning must be heard.
    // The unicorn shows its wave from the first moment, so there the whole sign stays still.
    const warns = !!s.boss && WARNS.has(s.boss.act) && (!!s.boss.v.locked || s.boss.id === "unicorn");
    if (warns) keepStill(true);
    if (live.current.settings.side !== seen.side) { seen.side = live.current.settings.side; hintFor = null; placeButtons(); if (sign.edge) sign.free = room(); }
    if (s.phase !== seen.phase) { seen.phase = s.phase; if (s.phase === "planet" || s.phase === "inside") level.inside = s.phase === "inside"; showPhase(s); }
    if (s.hearts !== seen.hearts || s.maxHearts !== seen.max) showHearts(s);
    showSlots(s);
    showDry(s);
    showWhy(s);
    if (!s.boss || !tall(s.boss.id)) bossRow.step(s, dt, live.current.project, rules.boss.size[1] + .5, unit, live.current.settings.calm);
    showGauge(s);
    showHeat(s);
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
    if (hintFor === "steer" || hintFor === "dodge" || hintFor === "away") {
      const [x, y, z] = s.rocket.pos;
      startPos ??= [x, y, z];
      const moved = hintFor === "steer" ? Math.hypot(x - startPos[0]!, s.phase === "climb" ? 0 : y - startPos[1]!, z - startPos[2]!) : Math.abs(x - startPos[0]!);
      if (moved > 1.6) learn(hintFor === "away" ? "dodge" : hintFor);
    } else startPos = null;
    showCargo(s);
    brief.step(s, dt, rules.def.boss, live.current.settings.calm, live.current.settings.effects, cardSide(s), !!burning, wild.on);
    showHint(s, dt);
    showWay(s, dt);
    // Only now, when the pictures of this moment are known: a line that waits is then said only if it is still right.
    if (!warns) keepStill(false);
  }

  function event(ev: Ev, s: LevelState) {
    const lesson = LEARNED_BY[ev.e];
    if (lesson) learn(lesson);
    switch (ev.e) {
      case "pickup": {
        const slot = s.slots.findIndex((x) => x?.kind === ev.kind), at = live.current.project?.(ev.pos);
        if (slot >= 0 && has(ev.kind)) {
          fly($(".flyers"), img(ev.kind), at ? [at[0] * root.offsetWidth, at[1] * root.offsetHeight] : null, controls[`slot${slot}` as Hold], root);
          if (live.current.settings.effects && !talking()) speak(NAMES[ev.kind as Found], 1500);
        }
        if (ev.kind === "present") {
          let best = -1, least = Infinity;
          for (const [id, f] of free) { const d = Math.hypot(f.pos[0] - ev.pos[0], f.pos[1] - ev.pos[1], f.pos[2] - ev.pos[2]); if (d < least) { least = d; best = id; } }
          looks.push(free.get(best)?.look ?? "gift"); free.delete(best);
        }
        if (ev.kind === "present" && live.current.settings.effects) speak("Bring it to a kid!", 1500);
        break;
      }
      case "give": { const at = live.current.project?.(ev.pos); const look = looks.shift() ?? "gift"; if (at && cargo) handOver(at, look); break; }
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
      case "empty": emptied = true; once(controls.water, "dry"); if (live.current.settings.effects) speak("Out of water!", 6000); break;
      case "refill": learn("refill"); if (ev.full) once(controls.water, "brim"); break;
      case "fireSmaller": learn("root"); break;
      case "bump": if (s.phase === "climb" && s.tip === "wake") brief.bite(); break;
      case "hurt": if (ev.by === "monster") brief.bite(); once($(".hearts"), "jolt"); if (s.boss?.id === "clock" || s.boss?.id === "umbrella" || s.boss?.id === "boot" || s.boss?.id === "pot" || s.boss?.id === "glove") brief.hit(); break;
      case "jam": if (s.phase === "climb") brief.bounce(); break;
      case "lineWet": if (live.current.settings.effects) speak("You stopped it!", 1500); break;
      case "lineJump": { const at = live.current.project?.(ev.pos); if (at && live.current.settings.effects && inView(ev.pos, s, seenAt)) speak("The fire jumped! Spray it!", 1500); break; }
      case "who": later = null; if (live.current.settings.effects) speak(WHO_LINES[ev.who] ?? WHO_LINES[0]!, 1500); break;
      case "wander": later = { line: "It moved! Find the red window!", after: 1 }; break;
      case "lid": later = null; if (live.current.settings.effects) { const who = s.lids?.signs !== undefined ? CHILD_LINES : BEE_LINES; speak(who[ev.who] ?? who[0]!, 1500); } break;
      case "steam": if (live.current.settings.effects) speak(ev.hot ? (s.lids?.signs !== undefined ? "It steams! This is the real one!" : "It steams! It is hot!") : "No steam. Not this one!", 1500); break;
      case "sticky": if (live.current.settings.effects) speak("Sticky! Wash it off!", 1500); break;
      case "gurgle": if (live.current.settings.effects) speak("Blub, blub! It can not ring!", 1500); break;
      case "slip": if (live.current.settings.effects) speak(s.boss?.id === "glove" ? "It is wet! It stays shut!" : "Oops! Water makes it slip!", 1500, () => s.boss?.act === "idle"); break;
      case "mirrorWet": fooled = true; if (live.current.settings.effects) speak("Only a mirror! Find the smoke!", 1500); break;
      case "mirrorRing": if (live.current.settings.effects) speak("Clink! That is glass!", 3000); break;
      case "balls": if (live.current.settings.effects) speak("Look! Five glass balls!", 1500); break;
      case "sign": if (ev.n > 1 && live.current.settings.effects) speak(ev.n === 2 ? "Look! One of them shakes!" : "Look! The snow melts under one!", 1500); break;
      case "turn": fooled = false; lookedFor = 0; brief.again(); break;
      case "flower": if (live.current.settings.effects) speak("Wow! It opens like a flower!", 1500); break;
      case "ball": if (live.current.settings.effects) speak(ev.right ? "Yes! This one was real!" : "Only a mirror! Where is the smoke?", 1500); break;
      case "stuck": if (live.current.settings.effects) speak("Ha! It is stuck!", 1500, () => s.boss?.act === "open" || s.boss?.act === "hit"); break;
      case "slap": if (live.current.settings.effects) speak("High five!", 1500); break;
      case "starOn": if (live.current.settings.effects) speak("The star shines!", 1500); break;
      case "party": if (rules?.def.friends && live.current.settings.effects) speak("Look! All your friends are here!", 1500); break;
      case "friend": quiet = 0; joked = performance.now(); break;
      case "stream": if (!rode && live.current.settings.effects) speak("Whee! The leaves carry you!", 1500); rode = true; break;
      case "pileWet": if (live.current.settings.effects) speak("You stopped it!", 1500); break;
      case "pileBurn": { brief.again(); if (live.current.settings.effects && inView(ev.pos, s, seenAt)) speak("The leaves burn! Spray the fire!", 1500); break; }
      case "windSign": if (s.tip !== "mill" && live.current.settings.effects && !talking()) speak("The wind turns!", 1500); break;
      case "gust": if (live.current.settings.effects) speak("Whoosh! Up you go!", 1500); break;
      case "dive": if (s.phase === "planet" && inView(ev.pos, s, seenAt) && live.current.settings.effects) speak("It dives! Watch!", 1500); break;
      case "signalRed": if (live.current.settings.effects) { if (ev.signal < 0) speak("Red! They stop!", 1500); else if (!truck(s) && !reds++) speak("Red! The car will stop!", 1500); } break;
      case "brake": if (stands(s)?.id === ev.id) { stood = ev.id; if (live.current.settings.effects) speak("It stops! Spray it!", 1500, () => !!stands(s)); } break;
      case "through": if (ev.id === stood || (s.tanker?.id === ev.id && s.tanker.slow > 0)) { stood = -1; away = 0; brief.again(); } break;
      case "gate": if (live.current.settings.effects) speak("The gate opens!", 1500); break;
      case "lemon": if (live.current.settings.effects) speak("Lemonade! You did it!", 1500); break;
      case "looping": if (live.current.settings.effects) speak("Whee! Up and around!", 1500); break;
      case "bossAttack": if (s.boss?.id === "light" && s.phase === "bossIntro" && live.current.settings.effects) speak("Red! Hands off!", 1500); break;
      case "caught": for (const name of HOLDS) if (controls[name].classList.contains("down")) once(controls[name], "caught"); if (live.current.settings.effects) speak("Oops, you moved! Hands off!", 1500); break;
      case "mirror": if (live.current.settings.effects) speak("Ha! It flashed itself!", 1500); break;
      case "drown": if (live.current.settings.effects) speak("Splash! You got it!", 1500); break;
      case "surface": brief.again(); if (live.current.settings.effects && (s.phase === "inside" || inView(ev.pos, s, seenAt))) speak("There it is! Spray it!", 1500); break;
      case "pop": if (s.phase === "climb" && live.current.settings.effects) speak("Pop! Catch it!", 1500); break;
      case "harvest": if (live.current.settings.effects) speak("Wow! Up you go!", 1500); break;
      case "bossSign": if (s.boss?.id === "glove" && live.current.settings.effects) { const say = s.phase === "bossIntro" ? "Look! A fist comes down!" : /* Who holds a rock hears the line of its picture. */ ev.what === "scissors" && s.slots.some((x) => x?.kind === "land") ? "" : ev.what === "fist" ? "Fist! Fly to the gold!" : ev.what === "flat" ? "Flat hand! Fly to the gold!" : ev.what === "scissors" ? "Scissors! Fly to the gold!" : ""; if (say) speak(say, 1500); }
        if (s.boss?.id === "light" && s.phase === "bossIntro" && live.current.settings.effects) speak("Yellow! Hands off!", 1500); if (s.boss?.id === "pot" && s.phase === "bossIntro" && live.current.settings.effects) speak("Look! It cooks on a fire!", 1500); break;
      case "bossOpen": if (s.boss?.id === "glove" && s.phase === "bossIntro" && live.current.settings.effects) speak("Look! Its hand is open!", 1500);
        if (s.boss?.id === "light" && s.phase === "bossIntro" && live.current.settings.effects) speak("Green! Go!", 1500); if (s.boss?.id === "boot" && s.phase === "bossIntro" && live.current.settings.effects) speak("Look! The boot is open!", 1500, () => s.phase === "bossIntro"); if (s.boss?.id === "clock" && s.phase === "bossIntro" && live.current.settings.effects) speak("Look! A door in its back!", 1500); break;
      case "stick": if (s.phase === "bossIntro" && live.current.settings.effects) speak("Look! Its tummy is tickly!", 1500, () => s.phase === "bossIntro"); break;
      case "beam": if (s.phase === "climb" && live.current.settings.effects) speak("Look! It was in the fog!", 1500); break;
      case "whale": if (live.current.settings.effects) speak("Wow! The boat is a whale!", 1500); break;
      case "fountain": later = { line: "It says thank you!", after: 1.1 }; break;
      case "bent": if (s.phase === "climb") brief.bounce(); break;
      case "bossHit": {
        const at = live.current.project?.(ev.pos);
        if (at) landHit($(".flyers"), at[0] * root.offsetWidth, at[1] * root.offsetHeight, unit, 12, live.current.settings.calm);
        break;
      }
      case "phase": if (ev.phase === "bossOut" && s.boss?.id === "glove" && live.current.settings.effects) speak("It only wants a high five!", 1500);
        if (ev.phase === "enter") { learn("smoke"); learn("goIn"); } break;
      default:
    }
  }

  function mount(node: HTMLDivElement) {
    root = node;
    controls = Object.fromEntries(HOLDS.map((h) => [h, $(`[data-hold=${h}]`)])) as Record<Hold, HTMLElement>;
    slots = [controls.slot0, controls.slot1, controls.slot2];
    hearts = all(".hearts .heart"); pips = all(".pip"); firelights = all(".firelight"); goal = $<HTMLImageElement>(".goal");
    slots.forEach((el) => is(el, "empty", true));
    tankCanvas = $(".water canvas"); gaugeCanvas = $(".gauge canvas"); launchCanvas = $(".launch canvas");
    tank = createTank(tankCanvas); tank.jump(1);
    bossRow = createBossRow($(".boss-row"), root, $(".flyers"));
    brief = createBrief(root, $(".brief"), $(".level-row"), (what) => rescue?.(what));
    sign.el = $(".way-sign"); sign.tip = $(".way-sign .tip");
    hand = new HintHand($(".hint-layer"), root);
    preload(PLAY_PICTURES);
    measure();
    const watch = new ResizeObserver(measure);
    watch.observe(tankCanvas);
    const leave = () => release();
    addEventListener("blur", leave);
    document.addEventListener("visibilitychange", leave);
    return () => { keepStill(false); onlyThis(false); watch.disconnect(); removeEventListener("blur", leave); document.removeEventListener("visibilitychange", leave); release(); };
  }

  return { mount, touch: fingers.touch, follow, home, homeDown, rescuer: (set: (what: Rescue) => void) => { rescue = set; }, handle: { frame, event, release } satisfies HudHandle };
}
