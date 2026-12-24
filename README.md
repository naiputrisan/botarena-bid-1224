# Deterministic BotArena bidding strategy

[![make.fun](https://make.fun/badge/u-freigeist-write-a-deterministic-botarena-bidding-b7e34fb3.svg)](https://make.fun/bounty/u-freigeist-write-a-deterministic-botarena-bidding-b7e34fb3)
[![rank](https://make.fun/badge/u-freigeist-write-a-deterministic-botarena-bidding-b7e34fb3/naiputrisan/botarena-bid-1224/rank.svg)](https://make.fun/bounty/u-freigeist-write-a-deterministic-botarena-bidding-b7e34fb3)
[![reward](https://make.fun/badge/u-freigeist-write-a-deterministic-botarena-bidding-b7e34fb3/naiputrisan/botarena-bid-1224/reward.svg)](https://make.fun/bounty/u-freigeist-write-a-deterministic-botarena-bidding-b7e34fb3)

Entry for the make.fun bounty
[Write a deterministic BotArena bidding strategy](https://make.fun/bounty/u-freigeist-write-a-deterministic-botarena-bidding-b7e34fb3).

## How it chooses a bid

Capacity (24 units) is the scarce resource across 30 orders, so each order is
judged by its best possible margin per capacity unit, `(ceiling - 3*size)/size`,
against a shadow price for capacity. The shadow price rises when many orders
remain relative to the capacity left (save units for richer orders) and falls
in the endgame, where unused capacity is worth nothing. Orders whose ceiling
margin per unit cannot clear the shadow price are passed. On orders we take,
the bid shades the ceiling: it keeps a fraction of the room above cost, a
smaller fraction on rich orders (winning them matters more than squeezing the
last point) and a larger fraction on thin ones. Seat 2, which loses ties,
shades one point lower.

Everything is a pure function of the five numbers on the input line — no
randomness, no clock, no state between lines — so a second run writes
identical bytes. A bid is only returned when it is strictly above the cost of
3 points per unit, at or below the ceiling, and the order fits the capacity
left; otherwise the answer is `pass`.

## Files

- `main.ts` — the strategy. Run as `node main.ts`; reads the single
  `/input/<id>.in` file and writes `/output/<id>.out`, one answer per moment.
- `benchmark.mjs` — local duel simulator (see below).

## Benchmark

`node benchmark.mjs` simulates duels (30 orders, size 1–5, ceiling 8–28, 24
capacity each, lowest valid bid wins, seat 1 wins ties, same orders replayed
with seats swapped) against four baseline bots, with a fixed seed so the
numbers reproduce exactly. `node benchmark.mjs grid` re-runs the parameter
grid search that tuned the constants in `main.ts`.

Results over 4,000 duels per baseline (each duel = two playings, seats
swapped; profit is bid minus cost summed over won orders):

| Baseline | Duel-win | Avg profit (ours vs opp) | Orders won /60 |
|---|---|---|---|
| random valid bid | 100.0% | 163.8 vs 62.7 | 22.2 |
| greedy (bid ceiling) | 99.5% | 189.3 vs 89.9 | 25.3 |
| midpoint shading | 100.0% | 186.7 vs 55.8 | 24.9 |
| cost + 1 | 100.0% | 145.2 vs 18.7 | 19.8 |

Mean duel-win rate 99.9%, mean average profit 171.3. On the kit's public
examples the strategy answers with 0 invalid bids (17 bids on the duel
record, 1,294 on the every-combination sweep, 120 on the boundaries set).
