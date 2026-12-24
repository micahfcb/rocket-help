/**
 * The lazy players: node tests/blind.ts [seeds] [place]
 * Whole levels, and boss fights alone, on every planet: how many they win, and how long they last. It ends with an error when one of them wins a level, wins more than 5 % of the fights, or gets stuck.
 */
import { fork } from "node:child_process";
import { fileURLToPath } from "node:url";
import type { Found, PlaceId } from "../src/contract.ts";
import { finished } from "../src/sim/places.ts";
import { LAZY, type PlayerName } from "../src/sim/players/players.ts";
import { playRound, setupOf } from "../src/sim/players/run.ts";

type Job = { who: PlayerName; place: PlaceId; mode: "level" | "fight" | "fight, 2 losses"; seeds: number };
type Line = { won: number; beaten: number; stuck: number; longest: number };
const BRINGS: Found[][] = [["wheel", "star"], ["land", "ornament"], ["wheel"], ["star", "ornament"], ["land", "wheel"]];

function play({ who, place, mode, seeds }: Job): Line {
  const out: Line = { won: 0, beaten: 0, stuck: 0, longest: 0 }, help = mode === "fight, 2 losses" ? { losses: 2, help: -1 } : {};
  for (let seed = 1; seed <= seeds; seed++) {
    const r = playRound(who, setupOf(seed, { place, ...help }), mode === "level" ? {} : { from: "bossIntro", slots: BRINGS[seed % 5] });
    out.won += Number(r.won); out.beaten += Number(r.stage >= 3 || r.won); out.stuck += Number(mode === "level" ? r.time > 240 : r.lostTo === "time" && r.stage < 3); out.longest = Math.max(out.longest, r.time);
  }
  return out;
}

if (process.send) process.on("message", (job: Job) => process.send!({ job, line: play(job) }));
else {
  const seeds = Number(process.argv[2] ?? 40), places = process.argv[3] ? [process.argv[3] as PlaceId] : finished(), modes: Job["mode"][] = ["level", "fight", "fight, 2 losses"];
  const queue: Job[] = modes.flatMap((mode) => LAZY.flatMap((who) => places.map((place) => ({ who, place, mode, seeds })))), lines = new Map<string, Line>(), key = (j: Omit<Job, "seeds">) => `${j.mode} ${j.who} ${j.place}`;
  await Promise.all(Array.from({ length: 3 }, () => new Promise<void>((done, fail) => {
    const child = fork(fileURLToPath(import.meta.url), [], { stdio: "inherit" });
    const next = () => { const j = queue.shift(); if (j) child.send(j); else { child.disconnect(); done(); } };
    child.on("message", (m: { job: Job; line: Line }) => { lines.set(key(m.job), m.line); next(); });
    child.on("exit", (code) => { if (code) fail(new Error(`worker ended with ${code}`)); });
    next();
  })));
  let bad = 0;
  console.log(`${seeds} seeds for each place. A place with a win, a beaten boss or a stuck player stands at the end.`);
  for (const mode of modes) for (const who of LAZY) {
    const all = places.map((place) => ({ place, ...lines.get(key({ mode, who, place }))! })), sum = (k: "won" | "beaten" | "stuck") => all.reduce((a, x) => a + x[k], 0);
    const wrong = all.filter((x) => (mode === "level" ? x.won : x.beaten > seeds / 20) || (x.stuck && !(who === "none" && mode !== "level"))); bad += wrong.length;
    console.log(`${mode.padEnd(16)} ${who.padEnd(10)} won ${sum("won")}, boss beaten ${sum("beaten")}, stuck ${sum("stuck")} of ${seeds * places.length}, longest ${Math.max(...all.map((x) => x.longest)).toFixed(0)} s   ${all.filter((x) => x.won || x.beaten || x.stuck).map((x) => `${x.place} ${x.won}/${x.beaten}/${x.stuck}`).join(", ")}`);
  }
  if (bad) { console.log(`${bad} over the limit`); process.exitCode = 1; }
}
