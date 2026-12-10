import { useEffect, useState } from 'react';
import { assets, calculate, type AssetId, type Boundary, type MarketTables, type Period, type Result } from '../../utils/time-machine';

const krw = new Intl.NumberFormat('ko-KR', { maximumFractionDigits: 0 });
const price = new Intl.NumberFormat('ko-KR', { maximumFractionDigits: 2 });
const ratio = new Intl.NumberFormat('ko-KR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const percent = new Intl.NumberFormat('ko-KR', { style: 'percent', minimumFractionDigits: 1, maximumFractionDigits: 1 });
const isAsset = (value: string | null): value is AssetId => assets.some(({ id }) => id === value);
const monthLabel = (month: string) => month.slice(0, 4) + '년 ' + Number(month.slice(5)) + '월';

const sourceLabel = (url: string) => {
  const host = new URL(url).hostname;
  if (host.includes('naver')) return '네이버 증권 일별 시세(원자료)';
  if (host.includes('fred.stlouisfed')) return 'FRED 관측값';
  if (host.includes('kiwoom')) return '키움증권 자료';
  if (host.includes('worldbank')) return '세계은행 Pink Sheet';
  if (host.includes('krx')) return 'KRX 자료';
  return '마감 보도 · ' + host.replace(/^www\./, '');
};

export default function TimeMachine({ tables, months, base, defaultPeriod, usFrom }: { tables: MarketTables; months: string[]; base: string; defaultPeriod: Period; usFrom: string }) {
  const [asset, setAsset] = useState<AssetId>('kospi');
  const [from, setFrom] = useState<string>(defaultPeriod.from);
  const [to, setTo] = useState<string>(defaultPeriod.to);
  const [amountText, setAmountText] = useState(String(defaultPeriod.amount));
  useEffect(() => {
    const query = new URLSearchParams(window.location.search);
    const [queryAsset, queryFrom, queryTo, queryAmount] = ['asset', 'from', 'to', 'amount'].map((key) => query.get(key));
    if (isAsset(queryAsset)) setAsset(queryAsset);
    if (queryFrom && months.includes(queryFrom)) setFrom(queryFrom);
    if (queryTo && months.includes(queryTo)) setTo(queryTo);
    if (queryAmount !== null && Number.isFinite(Number(queryAmount)) && Number(queryAmount) > 0) setAmountText(String(Math.round(Number(queryAmount))));
  }, [months]);

  const amount = amountText.trim() === '' ? NaN : Number(amountText);
  const update = (next: { asset?: AssetId; from?: string; to?: string; amount?: string }) => {
    if (next.asset) setAsset(next.asset);
    if (next.from) setFrom(next.from);
    if (next.to) setTo(next.to);
    if (next.amount !== undefined) setAmountText(next.amount);
    const url = new URL(window.location.href);
    url.searchParams.set('asset', next.asset ?? asset);
    url.searchParams.set('from', next.from ?? from);
    url.searchParams.set('to', next.to ?? to);
    url.searchParams.set('amount', next.amount ?? amountText);
    window.history.replaceState(window.history.state, '', url);
  };
  const monthLink = (month: string) => base + month.replace('-', '/') + '/';
  const dated = (boundary: Boundary, unit: string) => <>
    {price.format(boundary.value)} {unit}
    <br /><small>{boundary.date}{boundary.source ? <> · 출처: <a href={boundary.source}>{sourceLabel(boundary.source)}</a></> : null}</small>
  </>;
  const missingText = (result: Result) => result.ok ? '' : result.reason === 'missing-data'
    ? '자료 확인 중 · ' + result.missing.map(({ month, what }) => monthLabel(month) + ' ' + what).join(', ')
    : '자료 확인 중';

  const selected = calculate(tables, asset, from, to, amount);
  const comparison = assets.map((row) => ({ row, result: calculate(tables, row.id, from, to, amount) }));
  const periodInvalid = from >= to;
  const amountInvalid = !Number.isFinite(amount) || amount <= 0;

  return <>
    <div className="lab-controls">
      <label>자산
        <select value={asset} onChange={(event) => update({ asset: event.target.value as AssetId })}>
          {assets.map(({ id, label }) => <option key={id} value={id}>{label}</option>)}
        </select>
      </label>
      <label>시작 월
        <select value={from} onChange={(event) => update({ from: event.target.value })}>
          {months.map((id) => <option key={id}>{id}</option>)}
        </select>
      </label>
      <label>종료 월
        <select value={to} onChange={(event) => update({ to: event.target.value })}>
          {months.map((id) => <option key={id}>{id}</option>)}
        </select>
      </label>
      <label>투자금 (원)
        <input type="number" inputMode="numeric" min={0} step={100_000} value={amountText} aria-describedby="time-machine-status" aria-invalid={amountInvalid || undefined}
          onChange={(event) => update({ amount: event.target.value })} />
      </label>
    </div>
    <p role="status" id="time-machine-status">
      {periodInvalid && '종료 월은 시작 월보다 뒤여야 합니다. 서로 다른 두 달을 고르세요.'}
      {!periodInvalid && amountInvalid && '투자금은 0보다 큰 숫자(원)로 입력하세요.'}
      {!periodInvalid && !amountInvalid && !selected.ok && <>{missingText(selected)}. 이 달의 자료가 수록되지 않아 계산하지 않습니다. 다른 달이나 자산을 고르세요.{(asset === 'sp500' || asset === 'nasdaq') && <> 미국 지수는 {usFrom}부터 빠진 달 없이 수록되어 있습니다.</>}</>}
    </p>
    {selected.ok && <>
      <dl className="lab-facts lab-facts--inline" aria-label="선택한 자산의 결과">
        <div><dt>{monthLabel(to)} 말 평가액</dt><dd>{krw.format(selected.value)}원 <small>투자 {krw.format(selected.amount)}원</small></dd></div>
        <div><dt>배수</dt><dd>×{ratio.format(selected.multiple)}</dd></div>
        <div><dt>연환산 수익률</dt><dd>{percent.format(selected.cagr)} <small>{selected.months}개월 기준</small></dd></div>
      </dl>
      <div className="lab-table-wrap" role="region" aria-label={selected.asset.label + ' 계산에 쓴 값'} tabIndex={0}>
        <table className="lab-table lab-table--sticky-first">
          <caption>{selected.asset.label}: {monthLabel(from)} 첫 거래일부터 {monthLabel(to)} 마지막 거래일까지 적용한 값</caption>
          <thead><tr><th scope="col">항목</th><th scope="col"><a href={monthLink(from)}>{from}</a> 시작</th><th scope="col"><a href={monthLink(to)}>{to}</a> 종료</th><th scope="col">변화</th></tr></thead>
          <tbody>
            <tr>
              <th scope="row">{selected.asset.basis === 'average' ? '월평균 가격' : selected.asset.basis === 'cash' ? '보유 달러' : '종가'}</th>
              <td>{dated(selected.start, selected.asset.unit)}</td>
              <td>{dated(selected.end, selected.asset.unit)}</td>
              <td>×{ratio.format(selected.priceRatio)} <small>({percent.format(selected.priceRatio - 1)}, {selected.asset.currency} 기준)</small></td>
            </tr>
            <tr>
              <th scope="row">원/달러 환율</th>
              {selected.asset.currency === 'USD' ? <>
                <td>{dated(selected.fxStart, 'KRW/USD')}</td>
                <td>{dated(selected.fxEnd, 'KRW/USD')}</td>
                <td>×{ratio.format(selected.fxRatio)} <small>({percent.format(selected.fxRatio - 1)} 환율 효과)</small></td>
              </> : <td colSpan={3}>원화 자산이라 환율을 적용하지 않습니다.</td>}
            </tr>
            <tr>
              <th scope="row">원화 평가액</th>
              <td>{krw.format(selected.amount)}원</td>
              <td>{krw.format(selected.value)}원</td>
              <td>×{ratio.format(selected.multiple)} <small>(가격 × 환율)</small></td>
            </tr>
          </tbody>
        </table>
      </div>
      {selected.fred && <p>이 기간의 미국 지수 경계 월 가운데 당시 보도를 확보하지 못한 달은 FRED 관측값을 출처로 합니다. 위 표의 종가 링크가 fred.stlouisfed.org이면 해당 달입니다.</p>}
      {selected.asset.basis === 'average' && <p>금은 세계은행이 집계한 월평균 가격입니다. 특정 거래일의 종가가 아니므로 지수와 같은 날짜 기준으로 비교할 수 없습니다.</p>}
    </>}
    {!periodInvalid && !amountInvalid && <div className="lab-table-wrap" role="region" aria-label="같은 기간 여섯 자산의 비교" tabIndex={0}>
      <table className="lab-table lab-table--sticky-first">
        <caption>같은 기간({from} 첫 거래일 ~ {to} 마지막 거래일), 같은 투자금 {krw.format(amount)}원으로 본 여섯 자산</caption>
        <thead><tr><th scope="col">자산</th><th scope="col">평가액 (원)</th><th scope="col">배수</th><th scope="col">연환산</th><th scope="col">가격 변화</th><th scope="col">환율 효과</th></tr></thead>
        <tbody>{comparison.map(({ row, result }) => <tr key={row.id} aria-current={row.id === asset ? 'true' : undefined}>
          <th scope="row">{row.label}{row.id === asset ? ' (선택)' : ''}</th>
          {result.ok ? <>
            <td>{krw.format(result.value)}원</td>
            <td>×{ratio.format(result.multiple)}</td>
            <td>{percent.format(result.cagr)}</td>
            <td>×{ratio.format(result.priceRatio)}{result.fred ? <><br /><small>FRED 출처 월 포함</small></> : null}</td>
            <td>{row.currency === 'USD' ? '×' + ratio.format(result.fxRatio) : '해당 없음'}</td>
          </> : <td colSpan={5}>{missingText(result)}</td>}
        </tr>)}</tbody>
      </table>
    </div>}
  </>;
}
