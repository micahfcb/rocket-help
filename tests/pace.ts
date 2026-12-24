/**
 * How long a slow child needs for each thing: node tests/pace.ts [places, or all] [rounds] [player] [losses]
 * One thing goes from the moment at which the one before is done until it is done itself. So the way to it counts too.
 */
import type { LevelState, PlaceId } from "../src/contract.ts";
import { finished } from "../src/sim/places.ts";
import type { PlayerName } from "../src/sim/players/players.ts";
import { playRound, setupOf } from "../src/sim/players/run.ts";

const places = !process.argv[2] || process.argv[2] === "all" ? finished() : (process.argv[2].split(",") as PlaceId[]);
const rounds = Number(process.argv[3] ?? 100), player = (process.argv[4] ?? "slow") as PlayerName, losses = Number(process.argv[5] ?? 0), LONG = 40;
for (const place of places) {
  const times = new Map<string, number[]>(), phases: Record<string, number[]> = {}; let won = 0, total = 0; const lost: Record<string, number> = {};
  const add = (k: string, t: number) => times.set(k, [...(times.get(k) ?? []), t]);
  for (let i = 1; i <= rounds; i++) {
    let from = 0, n = 0, stage = 0;
    const done = (k: string, t: number) => { add(k, t - from); from = t; };
    const r = playRound(player, setupOf(i, { place, losses }), { watch: (e, t, s: LevelState) => {
      if (e.e === "phase") {
        if (e.phase === "planet") { from = t; n = 0; } else if (e.phase === "enter") done("way in", t); else if (e.phase === "exit") done(s.tanker !== undefined ? "tanker" : "inside", t); else if (e.phase === "inside" || e.phase === "boss" || e.phase === "presents") { from = t; stage = 0; }
      } else if (s.phase === "planet" && e.e === "fireOut" && s.fires.find((f) => f.id === e.id)?.source !== undefined) { const f = s.fires.find((x) => x.id === e.id)!; if (s.fires.every((x) => x.source !== f.source || x.size === 0) && !s.tanker) done(`fire ${++n}`, t); }
      else if (e.e === "tanker") done("way in", t);
      else if (s.phase === "inside" && s.deck && e.e === "fireOut" && s.fires.every((x) => x.size === 0)) done(`wave ${s.deck.wave + 1}`, t);
      else if (s.phase === "boss" && e.e === "bossHit") done(`boss hit ${++stage}`, t);
      else if (e.e === "give") done("present", t);
    } });
    if (r.won) { won++; total += r.time; } else lost[r.lostTo!] = (lost[r.lostTo!] ?? 0) + 1;
    for (const [k, v] of Object.entries(r.phases)) (phases[k] ??= []).push(v as number);
  }
  const mean = (a: number[]) => a.reduce((x, y) => x + y, 0) / Math.max(1, a.length), at = (a: number[], q: number) => [...a].sort((x, y) => x - y)[Math.min(a.length - 1, Math.floor(a.length * q))];
  console.log(`\n${place}: ${player} wins ${((100 * won) / rounds).toFixed(0)}% in ${(total / Math.max(1, won)).toFixed(0)} s${Object.keys(lost).length ? `, lost to ${Object.entries(lost).map(([k, v]) => `${k} ${v}`).join(", ")}` : ""}. Seconds: ${["climb", "planet", "inside", "boss", "presents"].filter((p) => phases[p]).map((p) => `${p} ${mean(phases[p]).toFixed(0)}`).join(", ")}`);
  for (const [k, a] of times) console.log(`  ${k.padEnd(12)} middle ${at(a, 0.5).toFixed(0).padStart(3)}  90% ${at(a, 0.9).toFixed(0).padStart(3)}  most ${Math.max(...a).toFixed(0).padStart(3)}  over ${LONG} s: ${((100 * a.filter((x) => x > LONG).length) / a.length).toFixed(0)}%`);
}
