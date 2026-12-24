// Local benchmark: simulate BotArena duels (30 orders, size 1-5, ceiling
// 8-28, 24 capacity each, cost 3/unit, lowest valid bid wins, seat 1 wins
// ties, same orders replayed with seats swapped) against baseline bots.
// Deterministic: a fixed-seed PRNG drives order generation and the random
// baseline, so every run prints the same numbers.
// Usage: node benchmark.mjs          -> report vs baselines
//        node benchmark.mjs grid     -> grid-search strategy parameters

import { decide, DEFAULTS } from "./main.ts";

// mulberry32: small deterministic PRNG for the simulation only.
function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const valid = (bid, size, ceiling, cap) =>
  bid !== null && bid > 3 * size && bid <= ceiling && size <= cap;

// Baseline bots: (order, size, ceiling, cap, seat, rand) -> bid | null
const baselines = {
  random: (o, s, c, cap, seat, rand) => {
    if (s > cap || c <= 3 * s) return null;
    return 3 * s + 1 + Math.floor(rand() * (c - 3 * s));
  },
  greedyCeiling: (o, s, c, cap) => (s <= cap && c > 3 * s ? c : null),
  midpointShade: (o, s, c, cap) =>
    s <= cap && c > 3 * s ? 3 * s + Math.ceil((c - 3 * s) / 2) : null,
  costPlusOne: (o, s, c, cap) => (s <= cap && c > 3 * s ? 3 * s + 1 : null),
};

function playOnce(orders, oursSeat, ourParams, oppFn, rand) {
  let ourCap = 24, oppCap = 24, ourProfit = 0, oppProfit = 0, ourWins = 0;
  orders.forEach(([size, ceiling], i) => {
    const order = i + 1;
    const oppSeat = oursSeat === 1 ? 2 : 1;
    const a = decide(order, size, ceiling, ourCap, oursSeat, ourParams);
    const ourBid = a === "pass" ? null : Number(a);
    const oppBid = oppFn(order, size, ceiling, oppCap, oppSeat, rand);
    const ov = valid(ourBid, size, ceiling, ourCap);
    const pv = valid(oppBid, size, ceiling, oppCap);
    if (!ov && !pv) return;
    const weWin = ov && (!pv || ourBid < oppBid || (ourBid === oppBid && oursSeat === 1));
    if (weWin) {
      ourCap -= size; ourProfit += ourBid - 3 * size; ourWins++;
    } else {
      oppCap -= size; oppProfit += oppBid - 3 * size;
    }
  });
  return { ourProfit, oppProfit, ourWins };
}

function evaluate(params, duels, seedBase) {
  const rows = {};
  for (const [name, fn] of Object.entries(baselines)) {
    let duelWins = 0, ties = 0, ourP = 0, oppP = 0, ordersWon = 0;
    for (let d = 0; d < duels; d++) {
      const rand = rng(seedBase + d * 7919);
      const orders = Array.from({ length: 30 }, () => [
        1 + Math.floor(rand() * 5),
        8 + Math.floor(rand() * 21),
      ]);
      // Same orders twice, seats swapped; fresh rand stream per playing.
      const r1 = playOnce(orders, 1, params, fn, rng(seedBase + d * 104729 + 1));
      const r2 = playOnce(orders, 2, params, fn, rng(seedBase + d * 104729 + 2));
      const ours = r1.ourProfit + r2.ourProfit;
      const opps = r1.oppProfit + r2.oppProfit;
      if (ours > opps) duelWins++; else if (ours === opps) ties++;
      ourP += ours; oppP += opps; ordersWon += r1.ourWins + r2.ourWins;
    }
    rows[name] = {
      duelWinRate: duelWins / duels,
      tieRate: ties / duels,
      avgOurProfit: ourP / duels,
      avgOppProfit: oppP / duels,
      avgOrdersWon: ordersWon / duels,
    };
  }
  const mean = (k) =>
    Object.values(rows).reduce((s, r) => s + r[k], 0) / Object.keys(rows).length;
  return { rows, meanWin: mean("duelWinRate"), meanProfit: mean("avgOurProfit") };
}

if (process.argv[2] === "grid") {
  let best = null;
  for (const lambdaHi of [2.8, 3.4, 4.2, 5.0, 6.0, 7.0])
    for (const keepRich of [0.35, 0.45, 0.55, 0.65, 0.75])
      for (const keepThin of [0.75, 0.9, 1.0]) {
        const p = { ...DEFAULTS, lambdaHi, keepRich, keepThin };
        const r = evaluate(p, 600, 12345);
        const score = r.meanWin * 100 + r.meanProfit;
        if (!best || score > best.score) best = { p, score, ...r };
        console.log(
          `lambdaHi=${lambdaHi} keepRich=${keepRich} keepThin=${keepThin}` +
          ` win=${(r.meanWin * 100).toFixed(1)}% profit=${r.meanProfit.toFixed(1)}`,
        );
      }
  console.log("BEST", JSON.stringify(best.p),
    `win=${(best.meanWin * 100).toFixed(1)}% profit=${best.meanProfit.toFixed(1)}`);
} else {
  const duels = 4000;
  const r = evaluate(DEFAULTS, duels, 987654);
  console.log(`duels per baseline: ${duels} (each = 2 playings, seats swapped)`);
  for (const [name, row] of Object.entries(r.rows)) {
    console.log(
      `${name.padEnd(14)} duel-win ${(row.duelWinRate * 100).toFixed(1)}%` +
      ` tie ${(row.tieRate * 100).toFixed(1)}%` +
      ` avg profit ours ${row.avgOurProfit.toFixed(1)} vs opp ${row.avgOppProfit.toFixed(1)}` +
      ` orders won ${row.avgOrdersWon.toFixed(1)}/60`,
    );
  }
  console.log(
    `mean duel-win ${(r.meanWin * 100).toFixed(1)}%, mean avg profit ${r.meanProfit.toFixed(1)}`,
  );
}
