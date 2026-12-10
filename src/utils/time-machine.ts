/** "그때 투자했다면" calculator: pure functions over the monthly market tables already in the repo.
 *  Rule: start = first trading-day close of the start month, end = last trading-day close of the end month.
 *  Gold is a monthly average (World Bank Pink Sheet), not a close. USD assets are converted with DEXKOUS
 *  (KRW per USD) on the same boundaries: value = amount × (p_end / p_start) × (fx_end / fx_start). */

export interface IndexMonth {
  firstDate: string;
  lastDate: string;
  first: (number | null)[];
  last: (number | null)[];
  firstSource?: string;
  lastSource?: string;
  secondIndexSource?: string;
  /** Set by the page for US months whose both boundaries cite fred.stlouisfed.org. */
  fred?: boolean;
}
export interface FxMonth { firstDate: string; lastDate: string; first: number | null; last: number | null }
export interface MarketTables {
  korea: Record<string, IndexMonth | undefined>;
  us: Record<string, IndexMonth | undefined>;
  fx: Record<string, FxMonth | undefined>;
  gold: Record<string, number | undefined>;
  fxSourceUrl: string;
  goldSourceUrl: string;
}

export type AssetId = 'kospi' | 'kosdaq' | 'sp500' | 'nasdaq' | 'gold' | 'usd';
export interface Asset {
  id: AssetId;
  label: string;
  currency: 'KRW' | 'USD';
  /** close: boundary trading-day closes; average: monthly average price; cash: the currency itself. */
  basis: 'close' | 'average' | 'cash';
  unit: string;
}
export const assets: readonly Asset[] = [
  { id: 'kospi', label: 'KOSPI', currency: 'KRW', basis: 'close', unit: 'p' },
  { id: 'kosdaq', label: 'KOSDAQ', currency: 'KRW', basis: 'close', unit: 'p' },
  { id: 'sp500', label: 'S&P 500', currency: 'USD', basis: 'close', unit: 'p' },
  { id: 'nasdaq', label: 'Nasdaq Composite', currency: 'USD', basis: 'close', unit: 'p' },
  { id: 'gold', label: '금 (월평균)', currency: 'USD', basis: 'average', unit: 'USD/트로이온스' },
  { id: 'usd', label: '미국 달러 현금', currency: 'USD', basis: 'cash', unit: 'USD' },
];
export const defaultAmount = 10_000_000;
export const defaultSpanMonths = 60;

/** Month `offset` months after `month` (negative offsets go back). */
export function shiftMonth(month: string, offset: number) {
  const [year, index] = month.split('-').map(Number);
  const total = year * 12 + (index - 1) + offset;
  return Math.floor(total / 12) + '-' + String((total % 12) + 1).padStart(2, '0');
}

/** The default period: the most recent five years ending at the latest month in which every asset has both boundaries. */
export function defaultPeriodFor(tables: MarketTables) {
  const months = selectableMonths(tables);
  const complete = months.filter((month) => assets.every(({ id }) =>
    priceBoundary(tables, id, month, 'start') && priceBoundary(tables, id, month, 'end')) && fxBoundary(tables, month, 'start') && fxBoundary(tables, month, 'end'));
  const to = complete.at(-1) ?? months.at(-1) ?? '2026-10';
  return { from: shiftMonth(to, 1 - defaultSpanMonths), to, amount: defaultAmount };
}
export type Period = ReturnType<typeof defaultPeriodFor>;

export interface Boundary { value: number; date: string; source?: string; fred?: boolean }
type Side = 'start' | 'end';

const isMonth = (month: string) => /^\d{4}-(0[1-9]|1[0-2])$/.test(month);
const finite = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value);

function indexBoundary(month: IndexMonth | undefined, position: 0 | 1, side: Side): Boundary | null {
  if (!month) return null;
  const value = (side === 'start' ? month.first : month.last)[position];
  if (!finite(value) || value <= 0) return null;
  const source = side === 'start' ? month.firstSource : month.lastSource;
  return {
    value,
    date: side === 'start' ? month.firstDate : month.lastDate,
    source: position === 1 ? month.secondIndexSource ?? source : source,
    fred: month.fred === true,
  };
}

/** The exchange rate (KRW per USD) applied on one side of the period. */
export function fxBoundary(tables: MarketTables, month: string, side: Side): Boundary | null {
  const row = tables.fx[month];
  const value = side === 'start' ? row?.first : row?.last;
  if (!row || !finite(value) || value <= 0) return null;
  return { value, date: side === 'start' ? row.firstDate : row.lastDate, source: tables.fxSourceUrl };
}

/** The local-currency price of an asset on one side of the period, or null when the month is not recorded. */
export function priceBoundary(tables: MarketTables, asset: AssetId, month: string, side: Side): Boundary | null {
  switch (asset) {
    case 'kospi': return indexBoundary(tables.korea[month], 0, side);
    case 'kosdaq': return indexBoundary(tables.korea[month], 1, side);
    case 'sp500': return indexBoundary(tables.us[month], 0, side);
    case 'nasdaq': return indexBoundary(tables.us[month], 1, side);
    case 'gold': {
      const value = tables.gold[month];
      return finite(value) && value > 0 ? { value, date: month + ' 평균', source: tables.goldSourceUrl } : null;
    }
    case 'usd': {
      const fx = fxBoundary(tables, month, side);
      return fx ? { value: 1, date: fx.date, source: fx.source } : null;
    }
  }
}

/** Months spanned from the first trading day of `from` to the last trading day of `to` (inclusive). */
export function monthSpan(from: string, to: string) {
  const [fromYear, fromMonth] = from.split('-').map(Number);
  const [toYear, toMonth] = to.split('-').map(Number);
  return (toYear - fromYear) * 12 + (toMonth - fromMonth) + 1;
}

/** Final value in KRW: price ratio × FX ratio applied to the amount. Null when any input is not usable. */
export function investedValue(amount: number, priceStart: number, priceEnd: number, fxStart: number, fxEnd: number) {
  const inputs = [amount, priceStart, priceEnd, fxStart, fxEnd];
  if (!inputs.every((value) => finite(value) && value > 0)) return null;
  const value = amount * (priceEnd / priceStart) * (fxEnd / fxStart);
  return finite(value) ? value : null;
}

/** Compound annual growth rate from a multiple over `months` months (months / 12 years). */
export function annualized(multiple: number, months: number) {
  if (!finite(multiple) || multiple <= 0 || !Number.isInteger(months) || months <= 0) return null;
  const rate = Math.pow(multiple, 12 / months) - 1;
  return finite(rate) ? rate : null;
}

export type Failure =
  | { ok: false; reason: 'invalid-period' | 'invalid-amount' | 'unknown-asset' }
  | { ok: false; reason: 'missing-data'; missing: { month: string; what: '지수·가격' | '환율' }[] };
export interface Outcome {
  ok: true;
  asset: Asset;
  from: string;
  to: string;
  amount: number;
  months: number;
  start: Boundary;
  end: Boundary;
  /** Both equal 1 and dated like the index for KRW assets, so the FX effect reads as ×1.00. */
  fxStart: Boundary;
  fxEnd: Boundary;
  priceRatio: number;
  fxRatio: number;
  multiple: number;
  value: number;
  cagr: number;
  /** True when either boundary of a US index month is FRED-sourced. */
  fred: boolean;
}
export type Result = Outcome | Failure;

export function calculate(tables: MarketTables, assetId: AssetId, from: string, to: string, amount: number): Result {
  const asset = assets.find(({ id }) => id === assetId);
  if (!asset) return { ok: false, reason: 'unknown-asset' };
  if (!isMonth(from) || !isMonth(to) || from >= to) return { ok: false, reason: 'invalid-period' };
  if (!finite(amount) || amount <= 0) return { ok: false, reason: 'invalid-amount' };
  const start = priceBoundary(tables, assetId, from, 'start');
  const end = priceBoundary(tables, assetId, to, 'end');
  const usd = asset.currency === 'USD';
  const fxStart = usd ? fxBoundary(tables, from, 'start') : start && { value: 1, date: start.date };
  const fxEnd = usd ? fxBoundary(tables, to, 'end') : end && { value: 1, date: end.date };
  const missing: Extract<Failure, { reason: 'missing-data' }>['missing'] = [];
  if (!start) missing.push({ month: from, what: '지수·가격' });
  if (!end) missing.push({ month: to, what: '지수·가격' });
  if (usd && !fxStart) missing.push({ month: from, what: '환율' });
  if (usd && !fxEnd) missing.push({ month: to, what: '환율' });
  if (!start || !end || !fxStart || !fxEnd || missing.length) return { ok: false, reason: 'missing-data', missing };
  const months = monthSpan(from, to);
  const value = investedValue(amount, start.value, end.value, fxStart.value, fxEnd.value);
  const multiple = value === null ? null : value / amount;
  const cagr = multiple === null ? null : annualized(multiple, months);
  if (value === null || multiple === null || cagr === null) return { ok: false, reason: 'missing-data', missing: [{ month: from, what: '지수·가격' }] };
  return {
    ok: true, asset, from, to, amount, months, start, end, fxStart, fxEnd,
    priceRatio: end.value / start.value, fxRatio: fxEnd.value / fxStart.value, multiple, value, cagr,
    fred: Boolean(start.fred || end.fred),
  };
}

/** Months (YYYY-MM) that at least one table records, sorted ascending; this is the selectable range. */
export function selectableMonths(tables: MarketTables) {
  return [...new Set([...Object.keys(tables.korea), ...Object.keys(tables.us)])].filter(isMonth).sort();
}
