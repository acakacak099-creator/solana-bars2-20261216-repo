// Dip-buy bot for the Solana hourly bars sprint.
//
// Idea, from my own look at the dev window: hourly moves in this universe
// overshoot. A symbol stretched well below its own 24h mean tends to snap
// back part-way over the next day, while chasing strength kept buying the
// top of each bounce. So this bot only buys stretched dips that have
// started to turn, sizes each at about a fifth of equity, and leaves on a
// fixed take-profit, stop-loss or time stop. Cash is the default position:
// in a falling tape that alone beats buy-and-hold, and the dip entries are
// where the extra PnL comes from.

import { runBars, type OrderInput } from './vendor/makefun-bars.ts';

const WINDOW = 24;          // hours of history for the mean / sigma
const Z_ENTRY = -1.0;       // buy only at least 1 sigma below the 24h mean
const TAKE_PROFIT = 0.06;   // +6% from entry
const STOP_LOSS = -0.04;    // -4% from entry
const MAX_HOLD = 30;        // bars, then out regardless
const SIZE = 0.22;          // fraction of equity per position
const MAX_POSITIONS = 4;
const SLIPPAGE_BPS = 300;   // generous: hourly bars move, impact is tiny

const closes = new Map<string, number[]>();
const entryBar = new Map<string, number>();
const entryPrice = new Map<string, number>();
const cooldownUntil = new Map<string, number>();
let ordersSent = 0;
let tradedBars = 0;

function mean(xs: number[]): number {
  return xs.reduce((a, b) => a + b, 0) / xs.length;
}

function stdev(xs: number[], mu: number): number {
  return Math.sqrt(xs.reduce((a, x) => a + (x - mu) * (x - mu), 0) / xs.length);
}

await runBars({
  onBatch(state, batch) {
    for (const bar of batch.bars) {
      const list = closes.get(bar.symbol) ?? [];
      list.push(Number(BigInt(bar.c)));
      if (list.length > WINDOW + 8) list.shift();
      closes.set(bar.symbol, list);
    }
    if (state.warmingUp) return [];
    tradedBars += 1;

    const orders: OrderInput[] = [];
    const held = new Set<string>();
    for (const [symbol, pos] of state.positions) {
      if (pos.qty <= 0n) continue;
      held.add(symbol);
      const list = closes.get(symbol) ?? [];
      const last = list[list.length - 1];
      const entry = entryPrice.get(symbol);
      const since = state.seq - (entryBar.get(symbol) ?? state.seq);
      const ret = entry && last ? last / entry - 1 : 0;
      if (ret >= TAKE_PROFIT || ret <= STOP_LOSS || since >= MAX_HOLD) {
        orders.push({ side: 'sell', symbol, qty: pos.qty, max_slippage_bps: SLIPPAGE_BPS });
        held.delete(symbol);
        entryBar.delete(symbol);
        entryPrice.delete(symbol);
        // No same-bar rebuy (a sell cannot fund a buy in one reply anyway)
        // and a short cooldown so a stopped-out dip must set up again.
        cooldownUntil.set(symbol, state.seq + 6);
      }
    }

    // Rank dip candidates by z-score, most stretched first. The bounce
    // confirm (last 3h falling slower than the 6h pace) keeps us from
    // catching a knife that is still accelerating down.
    const candidates: { symbol: string; z: number }[] = [];
    for (const symbol of state.symbols.keys()) {
      if (held.has(symbol)) continue;
      if (state.seq < (cooldownUntil.get(symbol) ?? -1)) continue;
      const list = closes.get(symbol) ?? [];
      if (list.length < 13) continue;
      const window = list.slice(-WINDOW);
      const mu = mean(window);
      const sd = stdev(window, mu);
      if (sd <= 0) continue;
      const last = list[list.length - 1]!;
      const z = (last - mu) / sd;
      const ret3 = last / list[list.length - 4]! - 1;
      const ret6 = last / list[list.length - 7]! - 1;
      if (z < Z_ENTRY && ret3 > ret6 / 2) candidates.push({ symbol, z });
    }
    candidates.sort((a, b) => a.z - b.z);

    const equity = Number(state.equity);
    const cash = Number(state.cash);
    let room = MAX_POSITIONS - held.size;
    let budget = cash * 0.98;
    for (const c of candidates) {
      if (room <= 0 || budget <= 0) break;
      const spend = Math.min(equity * SIZE, budget, Number(state.weightRoom(c.symbol)) * 0.98);
      if (spend < 10_000_000) continue; // under $10, not worth the fee
      orders.push({
        side: 'buy',
        symbol: c.symbol,
        notional_quote_units: BigInt(Math.floor(spend)),
        max_slippage_bps: SLIPPAGE_BPS,
      });
      const list = closes.get(c.symbol) ?? [];
      entryBar.set(c.symbol, state.seq);
      entryPrice.set(c.symbol, list[list.length - 1] ?? 0);
      budget -= spend;
      room -= 1;
    }

    ordersSent += orders.length;
    return orders;
  },
});
