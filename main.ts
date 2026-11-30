import { runBars, type BarsState } from './vendor/makefun-bars.ts';

const SYMBOL = 'CBBTC';
const LOOKBACK = 240;
const DIP_BPS = 100n;
const DONCHIAN = 60;
const TRAIL_BPS = 120n;
const STOP_BPS = 250n;
const SIZE_BPS = 8000n;
const MAX_ENTRIES = 2;
const FALLBACK_BARS = 21 * 60;
const FALLBACK_SIZE_BPS = 2000n;
const FALLBACK_TRAIL_BPS = 80n;
const MAX_SLIPPAGE_BPS = 100;
const BPS = 10_000n;

const closes: bigint[] = [];
let dipArmed = false;
let entriesFilled = 0;
let entryPrice: bigint | null = null;
let tradeHigh: bigint | null = null;
let fallbackPos = false;
let pending = false;

function dropBps(peak: bigint, price: bigint): bigint {
  if (peak <= 0n || price >= peak) return 0n;
  return ((peak - price) * BPS) / peak;
}

function windowMax(count: number, skipLast: number): bigint | null {
  if (closes.length < count + skipLast) return null;
  const end = closes.length - skipLast;
  const start = end - count;
  let max = closes[start] as bigint;
  for (let i = start + 1; i < end; i++) {
    const px = closes[i] as bigint;
    if (px > max) max = px;
  }
  return max;
}

function clipBuy(state: BarsState, sizeBps: bigint): bigint | null {
  const minNotional = BigInt(state.hello.fees.min_notional_quote_units);
  let notional = (state.cash * sizeBps) / BPS;
  if (notional > state.cash) notional = state.cash;
  const room = state.weightRoom(SYMBOL);
  if (notional > room) notional = room;
  if (notional < minNotional) return null;
  return notional;
}

await runBars({
  onBatch(state, batch) {
    if (state.warmingUp) return [];
    const bar = batch.bars.find((b) => b.symbol === SYMBOL);
    if (bar === undefined) return [];

    const close = BigInt(bar.c);
    const high = BigInt(bar.h);
    closes.push(close);

    if (batch.fills.length > 0) {
      for (const fill of batch.fills) {
        if (fill.symbol !== SYMBOL) continue;
        if (fill.side === 'buy' && fill.status === 'filled') {
          const px = BigInt(fill.price);
          entryPrice = px;
          tradeHigh = high > px ? high : px;
          entriesFilled += 1;
        } else if (fill.side === 'sell' && fill.status === 'filled') {
          entryPrice = null;
          tradeHigh = null;
          dipArmed = false;
          fallbackPos = false;
        }
      }
      pending = false;
    }

    const peak = windowMax(LOOKBACK, 0);
    if (peak !== null && dropBps(peak, close) >= DIP_BPS) dipArmed = true;

    if (pending) return [];

    const qty = state.positions.get(SYMBOL)?.qty ?? 0n;
    if (qty === 0n) {
      const priorHigh = windowMax(DONCHIAN, 1);
      if (dipArmed && entriesFilled < MAX_ENTRIES && priorHigh !== null && close > priorHigh) {
        const notional = clipBuy(state, SIZE_BPS);
        if (notional !== null) {
          dipArmed = false;
          fallbackPos = false;
          pending = true;
          return [{ side: 'buy', symbol: SYMBOL, notional_quote_units: notional, max_slippage_bps: MAX_SLIPPAGE_BPS }];
        }
      }
      if (entriesFilled === 0 && state.seq - state.warmupBars >= FALLBACK_BARS) {
        const notional = clipBuy(state, FALLBACK_SIZE_BPS);
        if (notional !== null) {
          fallbackPos = true;
          pending = true;
          return [{ side: 'buy', symbol: SYMBOL, notional_quote_units: notional, max_slippage_bps: MAX_SLIPPAGE_BPS }];
        }
      }
      return [];
    }

    if (entryPrice !== null && tradeHigh !== null) {
      if (high > tradeHigh) tradeHigh = high;
      const trail = fallbackPos ? FALLBACK_TRAIL_BPS : TRAIL_BPS;
      if (dropBps(entryPrice, close) >= STOP_BPS || dropBps(tradeHigh, close) >= trail) {
        pending = true;
        return [{ side: 'sell', symbol: SYMBOL, qty, max_slippage_bps: MAX_SLIPPAGE_BPS }];
      }
    }
    return [];
  },
});
