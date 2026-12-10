import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

import {
  computeTycoon, equalAllocation, parseAllocationParam, parseEquityEok, parseShare, serializeAllocation,
  validateAllocation, type Allocation, type TycoonAssumptions,
} from '../src/utils/tycoon.ts';

const assumptions = JSON.parse(readFileSync(new URL('../data/brokers/tycoon-assumptions.json', import.meta.url), 'utf8')) as TycoonAssumptions;
const { segments } = assumptions;
const ids = segments.map(({ id }) => id);
const only = (id: string) => Object.fromEntries(ids.map((key) => [key, key === id ? 100 : 0]));

test('the assumptions file is labeled as a game assumption with six segments and three scenario rates each', () => {
  assert.equal(assumptions.dataType, 'assumption');
  assert.equal(assumptions.unit, '백만원');
  assert.equal(assumptions.defaultEquity, 1_000_000);
  assert.match(assumptions.note, /교육용 게임 가정/);
  assert.match(assumptions.note, /공시 수치에서 추정한 값도 아니다/);
  assert.match(assumptions.rateBasis, /순수익률/);
  assert.deepEqual(ids, ['brokerage', 'wm', 'ib', 'trading', 'overseas', 'it']);
  assert.deepEqual(assumptions.scenarios.map(({ id }) => id), ['boom', 'base', 'bust']);
  for (const segment of segments) {
    assert.deepEqual(Object.keys(segment.returns).sort(), ['base', 'boom', 'bust']);
    assert.ok(Object.values(segment.returns).every((rate) => Number.isFinite(rate) && Math.abs(rate) < 1));
    assert.match(segment.rationale, /게임 가정/);
    assert.ok(segment.name && segment.description);
  }
  assert.equal(assumptions.realDisclosureRoute, 'broker-atlas/money-map');
});

test('an allocation is valid only when six integer shares between 0 and 100 add up to exactly 100', () => {
  assert.deepEqual(validateAllocation(only('brokerage'), segments), { ok: true, sum: 100, invalid: [] });
  const equal = equalAllocation(segments);
  assert.deepEqual(validateAllocation(equal, segments), { ok: true, sum: 100, invalid: [] });
  assert.deepEqual(Object.values(equal), [17, 17, 17, 17, 16, 16]);

  const short = validateAllocation({ ...equal, it: 11 }, segments);
  assert.equal(short.ok, false);
  assert.equal(short.sum, 95);
  const over = validateAllocation({ ...equal, it: 26 }, segments);
  assert.equal(over.ok, false);
  assert.equal(over.sum, 110);

  const negative = validateAllocation({ ...only('brokerage'), brokerage: 110, it: -10 }, segments);
  assert.equal(negative.ok, false);
  assert.deepEqual(negative.invalid, ['brokerage', 'it']);

  const fraction = validateAllocation({ ...only('brokerage'), brokerage: 99.5, wm: 0.5 }, segments);
  assert.equal(fraction.ok, false);
  assert.deepEqual(fraction.invalid, ['brokerage', 'wm']);

  const missing = validateAllocation({ brokerage: 100 }, segments);
  assert.equal(missing.ok, false);
  assert.deepEqual(missing.invalid, ['wm', 'ib', 'trading', 'overseas', 'it']);
  assert.equal(validateAllocation({ ...only('brokerage'), wm: Number.NaN }, segments).ok, false);
});

test('a single-segment allocation reproduces the hand calculation: 1조 × 100% × 9% = 900억, ROE 9%', () => {
  const segment = segments.find(({ id }) => id === 'brokerage')!;
  assert.equal(segment.returns.base, 0.09);
  const result = computeTycoon(1_000_000, only('brokerage'), 'base', segments);
  assert.equal(result.netIncomeMillion, 90_000);
  assert.ok(Math.abs(result.roe - 0.09) < 1e-12);
  assert.equal(result.rows.length, 6);
  assert.deepEqual(result.rows.map(({ allocatedMillion }) => allocatedMillion), [1_000_000, 0, 0, 0, 0, 0]);
  assert.ok(result.rows.slice(1).every(({ profitMillion }) => profitMillion === 0));
});

test('a six-way allocation sums each segment share × scenario rate with nothing else subtracted', () => {
  const allocation: Allocation = { brokerage: 30, wm: 20, ib: 15, trading: 15, overseas: 10, it: 10 };
  assert.ok(validateAllocation(allocation, segments).ok);
  const equity = 1_000_000;
  const expected = segments.reduce((total, { id, returns }) => total + Math.round(equity * allocation[id] / 100 * returns.base), 0);
  // 300,000×0.09 + 200,000×0.08 + 150,000×0.08 + 150,000×0.07 + 100,000×0.06 + 100,000×(-0.01) = 70,500 백만원
  assert.equal(expected, 70_500);
  const result = computeTycoon(equity, allocation, 'base', segments);
  assert.equal(result.netIncomeMillion, 70_500);
  assert.ok(Math.abs(result.roe - 0.0705) < 1e-12);
  assert.equal(result.rows.reduce((total, { allocatedMillion }) => total + allocatedMillion, 0), equity);
});

test('switching the scenario changes the result for the same allocation', () => {
  const allocation = equalAllocation(segments);
  const [boom, base, bust] = ['boom', 'base', 'bust'].map((scenario) => computeTycoon(1_000_000, allocation, scenario, segments));
  assert.ok(boom.netIncomeMillion > base.netIncomeMillion);
  assert.ok(base.netIncomeMillion > bust.netIncomeMillion);
  assert.equal(boom.scenarioId, 'boom');
  assert.equal(computeTycoon(500_000, allocation, 'base', segments).netIncomeMillion * 2, base.netIncomeMillion);
});

test('URL and form text parse into shares the validator can judge', () => {
  assert.equal(parseEquityEok('10000'), 10_000);
  assert.equal(parseEquityEok('10,000'), 10_000);
  assert.equal(parseEquityEok('99'), null);
  assert.equal(parseEquityEok(''), null);
  assert.equal(parseEquityEok('abc'), null);
  assert.equal(parseEquityEok('100.5'), null);
  assert.equal(parseShare('30'), 30);
  assert.ok(Number.isNaN(parseShare('30.5')));
  assert.ok(Number.isNaN(parseShare('')));
  assert.ok(Number.isNaN(parseShare('abc')));
  assert.equal(parseShare('-5'), -5);

  const parsed = parseAllocationParam('brokerage:30,wm:20,ib:15,trading:15,overseas:10,it:10,unknown:5', segments);
  assert.deepEqual(parsed, { brokerage: 30, wm: 20, ib: 15, trading: 15, overseas: 10, it: 10 });
  assert.equal(parseAllocationParam(null, segments), null);
  assert.equal(parseAllocationParam('unknown:5', segments), null);
  assert.equal(serializeAllocation(parsed!, segments), 'brokerage:30,wm:20,ib:15,trading:15,overseas:10,it:10');
  assert.equal(serializeAllocation({ brokerage: 30, wm: Number.NaN }, segments), 'brokerage:30,wm:,ib:,trading:,overseas:,it:');
});
