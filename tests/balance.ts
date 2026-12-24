/**
 * The balance table: node tests/balance.ts [place] [rounds]
 * Each player runs in its own process, at most three at the same time.
 */
import { fork } from "node:child_process";
import { fileURLToPath } from "node:url";
import type { Found, PlaceId, Power } from "../src/contract.ts";
import { earned, playRound, setupOf, type Round } from "../src/sim/players/run.ts";
import { LAZY, PLAYERS, type PlayerName } from "../src/sim/players/players.ts";

type Job = { id: string; name: PlayerName; rounds: number; place: PlaceId; losses?: number; help?: number; powers?: Power[]; boss?: boolean; slots?: Found[] };
const me = fileURLToPath(import.meta.url);

if (process.send) {
  process.on("message", (job: Job) => {
    const all: Round[] = [];
    for (let i = 1; i <= job.rounds; i++) {
      all.push(playRound(job.name, setupOf(i, { place: job.place, losses: job.losses ?? 0, help: job.help ?? 0, powers: job.powers ?? [] }), job.boss ? { from: "bossIntro", slots: job.slots ?? ["wheel"] } : {}));
    }
    process.send!({ job, line: summary(all) });
  });
} else main();

const tally = (names: string[]) => [...new Set(names)].map((k) => `${k} ${names.filter((n) => n === k).length}`).join(", ");

function summary(all: Round[]) {
  const n = all.length, share = (f: (r: Round) => boolean) => (100 * all.filter(f).length) / n;
  const mean = (f: (r: Round) => number, of = all) => (of.length ? of.reduce((a, r) => a + f(r), 0) / of.length : 0);
  const won = all.filter((r) => r.won), boss = all.filter((r) => r.toBoss);
  return {
    win: share((r) => r.won), toBoss: share((r) => r.toBoss), bossWin: boss.length ? (100 * boss.filter((r) => r.won).length) / boss.length : 0,
    heat: share((r) => r.lostTo === "heat"), lostBoss: share((r) => r.lostTo === "boss"), stuck: share((r) => r.lostTo === "time"),
    time: mean((r) => r.time, won), hearts: mean((r) => r.hearts, won), houses: share((r) => r.won && r.goals.noHouseLost), kept: boss.length ? (100 * boss.filter((r) => r.goals.noHouseLost).length) / boss.length : 0, gifts: share((r) => r.won && r.goals.allPresents),
    earned: mean(earned), bossAt: mean((r) => r.bossAt, boss), bossTime: mean((r) => (r.phases.boss ?? 0), won),
    picks: mean((r) => r.picks), swaps: mean((r) => r.swaps), firstFire: mean((r) => r.firstFire, all.filter((r) => r.firstFire)), firstHouse: Math.min(999, ...all.map((r) => r.firstHouse || 999)),
    empty: Math.max(...all.map((r) => r.empty)), emptyIn: tally(all.filter((r) => r.empty > 12).map((r) => r.emptyIn)), emptyMean: mean((r) => r.empty), choices: Object.fromEntries(["climb", "planet", "inside", "boss"].map((p) => [p, all.reduce((a, r) => a + ((r.phases as Record<string, number>)[p] ?? 0), 0) / Math.max(1, all.reduce((a, r) => a + (r.decisions[p] ?? 0), 0))])),
    hits: all.flatMap((r) => Object.entries(r.hurtBy)).reduce((a, [k, v]) => ({ ...a, [k]: (a[k] ?? 0) + (v as number) }), {} as Record<string, number>),
    saved: mean((r) => r.savedAt, all.filter((r) => r.savedAt)),
    phases: Object.fromEntries(["launch", "climb", "arrive", "planet", "inside", "boss", "presents"].map((p) => [p, mean((r) => (r.phases as Record<string, number>)[p] ?? 0, all.filter((r) => (r.phases as Record<string, number>)[p]))])),
  };
}
type Line = ReturnType<typeof summary>;

async function main() {
  const place = (process.argv[2] ?? "pink") as PlaceId, rounds = Number(process.argv[3] ?? 300), started = Date.now();
  const jobs: Job[] = [
    ...PLAYERS.map((name) => ({ id: name, name, rounds, place })),
    // The same person, who has understood the breath of the red planet.
    ...(place === "red" ? (["waiter", "strong waiter"] as const).map((name) => ({ id: name === "waiter" ? "beginner who waits for the breath" : "strong who waits for the breath", name, rounds, place })) : []),
    // The same person, who always races to the carrot, or always only holds the water.
    ...(place === "farm" ? (["beginner races", "beginner chases", "average chases"] as const).map((name) => ({ id: name, name, rounds, place })) : []),
    ...LAZY.flatMap((name) => [{ id: `${name}, 2 losses`, name, rounds: Math.ceil(rounds / 2), place, losses: 2, help: -1 }]),
    { id: "beginner, 1 loss", name: "beginner", rounds, place, losses: 1 }, { id: "beginner, 2 losses", name: "beginner", rounds, place, losses: 2 },
    ...[0, 1, 2].map((losses) => ({ id: `BOSS beginner, ${losses} losses`, name: "beginner" as const, rounds: 100, place, losses, boss: true })),
    ...LAZY.map((name) => ({ id: `BOSS ${name}, 2 losses`, name, rounds: 100, place, losses: 2, help: -1, boss: true })),
    // One power each: no power may be the only good choice.
    ...(["reach", "heart", "split", "tank", "magnet", "slot"] as Power[]).map((p) => ({ id: `beginner with ${p}`, name: "beginner" as const, rounds: Math.ceil(rounds / 2), place, powers: [p] })),
    ...([["ornament", "star"], ["ornament", "land"], ["star", "land"], ["wheel", "star"], ["wheel", "land"], ["wheel", "ornament"]] as Found[][]).map((slots) => ({ id: `BOSS average, ${slots.join("+")}`, name: "average" as const, rounds: 100, place, boss: true, slots })),
  ];
  const lines = new Map<string, Line>(), queue = [...jobs];
  await Promise.all(Array.from({ length: 3 }, () => new Promise<void>((done, fail) => {
    const child = fork(me, [], { stdio: "inherit" });
    const next = () => { const j = queue.shift(); if (j) child.send(j); else { child.disconnect(); done(); } };
    child.on("message", (m: { job: Job; line: Line }) => { lines.set(m.job.id, m.line); next(); });
    child.on("exit", (code) => { if (code) fail(new Error(`worker ended with ${code}`)); });
    next();
  })));
  const f = (x: number, n = 0, w = 7) => x.toFixed(n).padStart(w);
  console.log(`${place}, ${rounds} rounds, ${((Date.now() - started) / 1000).toFixed(0)} s\n`);
  console.log("player".padEnd(34), " win%  boss reached%  boss won%  heat%  lost to boss%  stuck%  time s  hearts  won+houses%  houses kept%  gifts%  earned  boss at s  fight s");
  for (const j of jobs) {
    const l = lines.get(j.id)!;
    console.log(j.id.padEnd(34), f(l.win, 0, 5), f(l.toBoss, 0, 14), f(l.bossWin, 0, 10), f(l.heat, 0, 6), f(l.lostBoss, 0, 14), f(l.stuck), f(l.time), f(l.hearts, 1), f(l.houses, 0, 12), f(l.kept, 0, 13), f(l.gifts), f(l.earned, 1), f(l.bossAt, 0, 10), f(l.bossTime, 0, 8));
  }
  // Only the fight: what takes the hearts there.
  for (const j of jobs.filter((x) => x.boss && !x.slots && !LAZY.includes(x.name as never))) {
    const h = lines.get(j.id)!.hits, sum = Object.values(h).reduce((a, x) => a + x, 0) || 1;
    console.log(`\nHits, ${j.id}: ${Object.entries(h).map(([k, v]) => `${k} ${v} (${((100 * v) / sum).toFixed(0)}%)`).join(", ")}`);
  }
  const p = lines.get("beginner")!;
  console.log("\nPace of a beginner, seconds:", Object.entries(p.phases).map(([k, v]) => `${k} ${v.toFixed(0)}`).join(", "));
  console.log(`Longest empty stretch: ${p.empty.toFixed(1)} s (mean ${p.emptyMean.toFixed(1)}; over 12 s: ${p.emptyIn || "none"}). Seconds for each real choice: ${Object.entries(p.choices).map(([k, v]) => `${k} ${v.toFixed(0)}`).join(", ")}`);
  if (place === "red") console.log(`Seconds on the planet until all outside fires are out: ${["beginner", "beginner who waits for the breath", "strong", "strong who waits for the breath"].map((n) => `${n} ${lines.get(n)!.saved.toFixed(1)}`).join(", ")}`);
  const pick = (name: string) => lines.get(name)!, sum = (o: Record<string, number>) => Object.entries(o).map(([k, v]) => `${k} ${v.toFixed(0)}`).join(", ");
  for (const n of ["average", "planner"]) console.log(`Seconds for each real choice, ${n}: ${sum(pick(n).choices)}. Pickups of tools on the climb: ${pick(n).picks.toFixed(1)}, swaps ${pick(n).swaps.toFixed(1)}`);
  console.log(`Pickups of tools on the climb, beginner: ${p.picks.toFixed(1)}, swaps ${p.swaps.toFixed(1)}. First smaller fire at ${p.firstFire.toFixed(0)} s, first house lost at ${p.firstHouse.toFixed(0)} s on the planet at the earliest`);
}
