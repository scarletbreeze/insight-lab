import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { annualized, assets, calculate, defaultPeriodFor, shiftMonth, fxBoundary, investedValue, monthSpan, priceBoundary, selectableMonths,
  type IndexMonth, type MarketTables } from '../src/utils/time-machine.ts';

function readJson<T>(path: string): T {
  return JSON.parse(readFileSync(new URL('../data/market/' + path, import.meta.url), 'utf8')) as T;
}
type FxRow = { firstDate: string; lastDate: string; first: number | null; last: number | null };
function loadTables(): MarketTables {
  const korea = readJson<{ monthly: Record<string, IndexMonth> }>('korea-index-closes.json').monthly;
  const us = readJson<Record<string, IndexMonth>>('us-index-closes.json');
  const snapshots = readJson<{ months: Record<string, { DEXKOUS?: FxRow }> }>('months/snapshots.json');
  const gold = readJson<{ sourceUrl: string; months: Record<string, number> }>('months/gold-averages.json');
  return {
    korea, us,
    fx: Object.fromEntries(Object.entries(snapshots.months).flatMap(([month, row]) => row.DEXKOUS ? [[month, row.DEXKOUS]] : [])),
    gold: gold.months,
    fxSourceUrl: 'https://fred.stlouisfed.org/series/DEXKOUS',
    goldSourceUrl: gold.sourceUrl,
  };
}
const synthetic: MarketTables = {
  korea: {
    '2020-01': { firstDate: '2020-01-02', lastDate: '2020-01-31', first: [100, 50], last: [110, 55], firstSource: 'https://a', lastSource: 'https://b', secondIndexSource: 'https://c' },
    '2021-12': { firstDate: '2021-12-01', lastDate: '2021-12-30', first: [200, null], last: [121, null], firstSource: 'https://d', lastSource: 'https://e' },
  },
  us: {
    '2020-01': { firstDate: '2020-01-02', lastDate: '2020-01-31', first: [100, 1000], last: [101, 1010], firstSource: 'https://fred.stlouisfed.org/x', lastSource: 'https://fred.stlouisfed.org/y', fred: true },
    '2021-12': { firstDate: '2021-12-01', lastDate: '2021-12-31', first: [149, 1490], last: [150, 1500], firstSource: 'https://news', lastSource: 'https://news2' },
  },
  fx: {
    '2020-01': { firstDate: '2020-01-02', lastDate: '2020-01-31', first: 1000, last: 1100 },
    '2021-12': { firstDate: '2021-12-01', lastDate: '2021-12-31', first: 1150, last: 1200 },
  },
  gold: { '2020-01': 1500, '2021-12': 1800 },
  fxSourceUrl: 'https://fred.stlouisfed.org/series/DEXKOUS',
  goldSourceUrl: 'https://www.worldbank.org/en/research/commodity-markets',
};

test('invested value multiplies the price ratio and the FX ratio', () => {
  assert.equal(investedValue(1_000_000, 100, 150, 1000, 1200), 1_800_000);
  assert.equal(investedValue(10_000_000, 2000, 2500, 1, 1), 12_500_000);
  assert.equal(investedValue(0, 100, 150, 1000, 1200), null);
  assert.equal(investedValue(NaN, 100, 150, 1000, 1200), null);
  assert.equal(investedValue(1_000_000, 0, 150, 1000, 1200), null);
});

test('annualized rate uses months / 12 years and rejects unusable inputs', () => {
  assert.ok(Math.abs((annualized(1.21, 24) ?? NaN) - 0.1) < 1e-12);
  assert.equal(annualized(2, 12), 1);
  assert.ok(Math.abs((annualized(0.5, 12) ?? NaN) + 0.5) < 1e-12);
  assert.equal(annualized(1.21, 0), null);
  assert.equal(annualized(0, 12), null);
  assert.equal(annualized(Infinity, 12), null);
});

test('month span counts both boundary months', () => {
  assert.equal(monthSpan('2020-01', '2021-12'), 24);
  assert.equal(monthSpan('2021-11', '2026-10'), 60);
  assert.equal(monthSpan('2026-09', '2026-10'), 2);
});

test('USD index: price return and FX effect combine into the KRW value', () => {
  const result = calculate(synthetic, 'sp500', '2020-01', '2021-12', 1_000_000);
  assert.ok(result.ok);
  assert.equal(result.start.value, 100);
  assert.equal(result.end.value, 150);
  assert.equal(result.start.date, '2020-01-02');
  assert.equal(result.end.date, '2021-12-31');
  assert.equal(result.fxStart.value, 1000);
  assert.equal(result.fxEnd.value, 1200);
  assert.equal(result.priceRatio, 1.5);
  assert.equal(result.fxRatio, 1.2);
  assert.ok(Math.abs(result.value - 1_800_000) < 1e-6);
  assert.ok(Math.abs(result.multiple - 1.8) < 1e-12);
  assert.equal(result.months, 24);
  assert.ok(Math.abs(result.cagr - (Math.sqrt(1.8) - 1)) < 1e-12);
  assert.equal(result.fred, true, 'a FRED-sourced boundary month is flagged');
});

test('KRW index: FX ratio is 1 and the second index uses its own source', () => {
  const kospi = calculate(synthetic, 'kospi', '2020-01', '2021-12', 1_000_000);
  assert.ok(kospi.ok);
  assert.equal(kospi.fxRatio, 1);
  assert.ok(Math.abs(kospi.value - 1_210_000) < 1e-6);
  assert.ok(Math.abs(kospi.cagr - 0.1) < 1e-12);
  assert.equal(kospi.fred, false);
  assert.equal(priceBoundary(synthetic, 'kosdaq', '2020-01', 'start')?.source, 'https://c');
  assert.equal(priceBoundary(synthetic, 'kospi', '2020-01', 'end')?.source, 'https://b');
});

test('USD cash and gold average follow the same boundaries', () => {
  const cash = calculate(synthetic, 'usd', '2020-01', '2021-12', 1_000_000);
  assert.ok(cash.ok);
  assert.ok(Math.abs(cash.value - 1_200_000) < 1e-6);
  assert.equal(cash.priceRatio, 1);
  const gold = calculate(synthetic, 'gold', '2020-01', '2021-12', 1_000_000);
  assert.ok(gold.ok);
  assert.equal(gold.start.date, '2020-01 평균');
  assert.ok(Math.abs(gold.value - 1_000_000 * 1.2 * 1.2) < 1e-6);
  assert.equal(gold.start.source, synthetic.goldSourceUrl);
  assert.equal(fxBoundary(synthetic, '2021-12', 'end')?.source, synthetic.fxSourceUrl);
});

test('missing data is reported by month, never replaced by another month or zero', () => {
  const kosdaq = calculate(synthetic, 'kosdaq', '2020-01', '2021-12', 1_000_000);
  assert.deepEqual(kosdaq, { ok: false, reason: 'missing-data', missing: [{ month: '2021-12', what: '지수·가격' }] });
  assert.equal(priceBoundary(synthetic, 'kosdaq', '2021-12', 'end'), null);
  assert.equal(priceBoundary(synthetic, 'nasdaq', '2019-12', 'start'), null);
  const noFx = calculate({ ...synthetic, fx: {} }, 'sp500', '2020-01', '2021-12', 1_000_000);
  assert.ok(!noFx.ok && noFx.reason === 'missing-data');
  assert.deepEqual(noFx.missing.map(({ what }) => what), ['환율', '환율']);
});

test('period and amount validation', () => {
  assert.deepEqual(calculate(synthetic, 'kospi', '2021-12', '2020-01', 1), { ok: false, reason: 'invalid-period' });
  assert.deepEqual(calculate(synthetic, 'kospi', '2020-01', '2020-01', 1), { ok: false, reason: 'invalid-period' });
  assert.deepEqual(calculate(synthetic, 'kospi', '2020-1', '2021-12', 1), { ok: false, reason: 'invalid-period' });
  assert.deepEqual(calculate(synthetic, 'kospi', '2020-01', '2021-12', 0), { ok: false, reason: 'invalid-amount' });
  assert.deepEqual(calculate(synthetic, 'kospi', '2020-01', '2021-12', NaN), { ok: false, reason: 'invalid-amount' });
  assert.deepEqual(calculate(synthetic, 'kospi', '2020-01', '2021-12', -5), { ok: false, reason: 'invalid-amount' });
});

test('shiftMonth moves across year boundaries', () => {
  assert.equal(shiftMonth('2026-11', -59), '2021-12');
  assert.equal(shiftMonth('2026-01', -1), '2025-12');
  assert.equal(shiftMonth('2025-12', 1), '2026-01');
});

test('repo data: every asset has start and end values from 2016-12 to the latest month and in the default period', () => {
  const tables = loadTables();
  const months = selectableMonths(tables);
  const latest = months[months.length - 1];
  assert.equal(months[0], '1990-01');
  assert.ok(latest >= '2026-10', latest);
  const defaultPeriod = defaultPeriodFor(tables);
  assert.ok(defaultPeriod.to >= '2026-10' && defaultPeriod.to <= latest, defaultPeriod.to);
  assert.equal(defaultPeriod.from, shiftMonth(defaultPeriod.to, -59));
  for (const { id } of assets) {
    for (const [from, to] of [['2016-12', '2026-10'], [defaultPeriod.from, defaultPeriod.to]]) {
      const result = calculate(tables, id, from, to, defaultPeriod.amount);
      assert.ok(result.ok, `${id} ${from}~${to}: ${JSON.stringify(result)}`);
      assert.ok(Number.isFinite(result.value) && result.value > 0 && Number.isFinite(result.cagr));
      assert.ok(result.start.source && result.end.source, `${id} boundaries carry source URLs`);
    }
  }
  // Every continuous US month has both FX boundaries so the conversion never falls back.
  for (const month of months.filter((key) => key >= '2016-12')) {
    assert.ok(priceBoundary(tables, 'sp500', month, 'start') && priceBoundary(tables, 'nasdaq', month, 'end'), month);
    assert.ok(fxBoundary(tables, month, 'start') && fxBoundary(tables, month, 'end'), month);
  }
  // Hand-checked example: KOSPI 2020-03 first close 2002.51 → 2026-10 last close 5730.74, 80 months.
  const kospi = calculate(tables, 'kospi', '2020-03', '2026-10', 10_000_000);
  assert.ok(kospi.ok);
  assert.equal(kospi.start.value, 2002.51);
  assert.equal(kospi.end.value, 5730.74);
  assert.equal(kospi.start.date, '2020-03-02');
  assert.equal(kospi.end.date, '2026-10-30');
  assert.equal(kospi.months, 80);
  assert.equal(Math.round(kospi.value), Math.round(10_000_000 * 5730.74 / 2002.51));
  // Unrecorded US months stay unrecorded.
  const early = calculate(tables, 'nasdaq', '2010-01', '2026-10', 10_000_000);
  assert.deepEqual(early, { ok: false, reason: 'missing-data', missing: [{ month: '2010-01', what: '지수·가격' }] });
});
