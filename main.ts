// BotArena bidding strategy — short note
// --------------------------------------
// Capacity (24 units) is the scarce resource across 30 orders, so an order is
// judged by its best possible margin per capacity unit, (ceiling - 3*size)/size,
// against a shadow price for capacity. The shadow price rises when many orders
// remain relative to the capacity left (save units for richer orders) and falls
// in the endgame (unused capacity is worth nothing). Orders whose ceiling
// margin per unit cannot clear the shadow price are passed. On orders we take,
// the bid shades the ceiling: it keeps a fraction of the room above cost, a
// smaller fraction on rich orders (winning them matters more than squeezing
// the last point) and a larger fraction on thin ones. Seat 2, which loses
// ties, shades one point lower. Everything is a pure function of the five
// numbers on the line: no randomness, no clock, no state between lines, so a
// second run writes identical bytes. A bid is only ever returned when it is
// strictly above cost, at or below the ceiling, and the size fits the
// capacity left; otherwise the answer is "pass".

import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

export interface Params {
  // Shadow price of one capacity unit when capacity is plentiful / scarce.
  lambdaLo: number;
  lambdaHi: number;
  // Fraction of the room above cost kept in the bid, rich / thin orders.
  keepRich: number;
  keepThin: number;
  // Margin per unit at which an order counts as fully "rich".
  richAt: number;
}

// Tuned by benchmark.mjs grid search (600 duels per point vs random, greedy
// ceiling, midpoint-shading and cost+1 baselines): a high shadow price wins
// because small rich orders are plentiful — capacity spent on a thin large
// order is capacity denied to a rich small one. keepRich 0.5 sits between
// the win-rate optimum (0.45) and the profit optimum (0.75).
export const DEFAULTS: Params = {
  lambdaLo: 0.4,
  lambdaHi: 4.2,
  keepRich: 0.5,
  keepThin: 0.95,
  richAt: 6,
};

export function decide(
  order: number,
  size: number,
  ceiling: number,
  capacity: number,
  seat: number,
  p: Params = DEFAULTS,
): string {
  const cost = 3 * size;
  if (size > capacity || ceiling <= cost) return "pass";

  const room = ceiling - cost; // total margin available at the ceiling
  const marginPerUnit = room / size;
  const ordersLeft = Math.max(1, 31 - order); // including this order

  // Expected future demand if we won everything: mean size 3 per order.
  // pressure = how oversubscribed our remaining capacity is.
  const pressure = (3 * ordersLeft) / Math.max(1, capacity);
  // Map pressure ~0.5 (plenty) .. ~4 (very scarce) onto the shadow price.
  // In the last few orders the shadow price collapses toward zero: capacity
  // that is still unused at order 30 buys nothing.
  const scarcity = Math.min(1, Math.max(0, (pressure - 0.5) / 3.5));
  let lambda = p.lambdaLo + (p.lambdaHi - p.lambdaLo) * scarcity;
  if (ordersLeft <= 3) lambda *= ordersLeft / 4;

  if (marginPerUnit < lambda) return "pass";

  // Shade: keep less of the room on rich orders, more on thin ones.
  const richness = Math.min(1, marginPerUnit / p.richAt);
  const keep = p.keepThin + (p.keepRich - p.keepThin) * richness;
  let bid = cost + Math.max(1, Math.round(room * keep));

  // Seat 1 wins ties, so seat 2 must undercut by a point to win the same
  // matchups; never drop to or below cost.
  if (seat === 2 && bid > cost + 1) bid -= 1;

  if (bid > ceiling) bid = ceiling;
  if (bid <= cost) bid = cost + 1;
  return String(bid);
}

function run(): void {
  const inputDir = "/input";
  const names = readdirSync(inputDir).filter((n) => n.endsWith(".in"));
  if (names.length === 0) return;
  const name = names[0];
  const text = readFileSync(join(inputDir, name), "utf8");
  const lines = text.split("\n").filter((l) => l.trim().length > 0);
  const n = Number(lines[0].trim());
  const out: string[] = [];
  for (let i = 1; i <= n && i < lines.length; i++) {
    const parts = lines[i].trim().split(/\s+/).map(Number);
    const [order, size, ceiling, capacity, seat] = parts;
    out.push(decide(order, size, ceiling, capacity, seat));
  }
  const id = name.slice(0, -".in".length);
  writeFileSync(join("/output", id + ".out"), out.join("\n") + "\n");
}

// Run only when executed as the program, not when imported by benchmark.mjs.
if (process.argv[1] && process.argv[1].endsWith("main.ts")) run();
