// Broker Tycoon is an educational simulator. Every rate here is a labeled game assumption
// (data/brokers/tycoon-assumptions.json, dataType "assumption"), never a measured or disclosed value.
// Amounts are in 백만원 like the filing data so the shared krw formatter applies unchanged.

export interface TycoonSegment {
  id: string;
  name: string;
  description: string;
  rationale: string;
  returns: Record<string, number>;
}

export interface TycoonScenario { id: string; name: string }

export interface TycoonAssumptions {
  dataType: 'assumption';
  asOf: string;
  note: string;
  unit: string;
  defaultEquity: number;
  rateBasis: string;
  segments: TycoonSegment[];
  scenarios: TycoonScenario[];
  realDisclosureRoute: string;
}

/** Percent of equity per segment id, as entered (may be invalid until validated). */
export type Allocation = Record<string, number>;

export interface AllocationCheck {
  ok: boolean;
  sum: number;
  /** Segment ids whose share is missing, non-integer, negative or above 100. */
  invalid: string[];
}

export interface TycoonRow {
  id: string;
  name: string;
  share: number;
  allocatedMillion: number;
  rate: number;
  profitMillion: number;
}

export interface TycoonResult {
  scenarioId: string;
  equityMillion: number;
  rows: TycoonRow[];
  netIncomeMillion: number;
  /** 가상 순이익 ÷ 총자본, as a fraction (0.09 = 9%). */
  roe: number;
}

export const MIN_EQUITY_EOK = 100;
export const MILLION_PER_EOK = 100;

export function equalAllocation(segments: TycoonSegment[]): Allocation {
  const count = segments.length;
  if (!count) return {};
  const base = Math.floor(100 / count);
  let remainder = 100 - base * count;
  return Object.fromEntries(segments.map(({ id }) => {
    const extra = remainder > 0 ? 1 : 0;
    remainder -= extra;
    return [id, base + extra];
  }));
}

/** Each share must be an integer 0–100 and the shares must add up to exactly 100. */
export function validateAllocation(allocation: Allocation, segments: TycoonSegment[]): AllocationCheck {
  const invalid: string[] = [];
  let sum = 0;
  for (const { id } of segments) {
    const share = allocation[id];
    if (!Number.isInteger(share) || share < 0 || share > 100) invalid.push(id);
    else sum += share;
  }
  return { ok: invalid.length === 0 && sum === 100, sum, invalid };
}

/**
 * 가상 손익 = 총자본 × 배분% × 가정 수익률 per segment; the rates are assumed net of cost,
 * so nothing else is subtracted. Profits round to whole 백만원.
 */
export function computeTycoon(
  equityMillion: number,
  allocation: Allocation,
  scenarioId: string,
  segments: TycoonSegment[],
): TycoonResult {
  const rows = segments.map(({ id, name, returns }) => {
    const share = allocation[id] ?? 0;
    const rate = returns[scenarioId] ?? 0;
    const allocatedMillion = Math.round(equityMillion * share / 100);
    return { id, name, share, allocatedMillion, rate, profitMillion: Math.round(allocatedMillion * rate) };
  });
  const netIncomeMillion = rows.reduce((total, row) => total + row.profitMillion, 0);
  return { scenarioId, equityMillion, rows, netIncomeMillion, roe: equityMillion > 0 ? netIncomeMillion / equityMillion : 0 };
}

/** Parse the UI's 억 원 entry; null unless it is a whole number of 억 of at least MIN_EQUITY_EOK (so 배분 자본 needs no rounding). */
export function parseEquityEok(text: string): number | null {
  const value = Number(text.trim().replace(/,/g, ''));
  if (!text.trim() || !Number.isInteger(value) || value < MIN_EQUITY_EOK) return null;
  return value;
}

/** Parse one allocation field; NaN marks a value the validator must reject. */
export function parseShare(text: string): number {
  const trimmed = text.trim();
  if (!/^-?\d+$/.test(trimmed)) return Number.NaN;
  return Number(trimmed);
}

/** `a=brokerage:30,wm:20` → allocation for the known segments only; unknown ids are dropped. */
export function parseAllocationParam(param: string | null, segments: TycoonSegment[]): Allocation | null {
  if (!param) return null;
  const ids = new Set(segments.map(({ id }) => id));
  const allocation: Allocation = {};
  for (const pair of param.split(',')) {
    const [id, value] = pair.split(':');
    if (id && ids.has(id) && value !== undefined) allocation[id] = parseShare(value);
  }
  return Object.keys(allocation).length ? allocation : null;
}

export function serializeAllocation(allocation: Allocation, segments: TycoonSegment[]): string {
  return segments.map(({ id }) => id + ':' + (Number.isFinite(allocation[id]) ? allocation[id] : '')).join(',');
}

export function formatRate(rate: number): string {
  const percent = rate * 100;
  return (percent > 0 ? '+' : '') + percent.toLocaleString('ko-KR', { minimumFractionDigits: 1, maximumFractionDigits: 1 }) + '%';
}

export function formatRoe(roe: number): string {
  return (roe * 100).toLocaleString('ko-KR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + '%';
}
