import { useEffect, useState } from 'react';
import assumptionData from '../../../data/brokers/tycoon-assumptions.json';
import { formatEok, formatKrwMillion } from '../../utils/krw';
import {
  MILLION_PER_EOK, MIN_EQUITY_EOK, computeTycoon, equalAllocation, formatRate, formatRoe,
  parseAllocationParam, parseEquityEok, parseShare, serializeAllocation, validateAllocation,
  type Allocation, type TycoonAssumptions,
} from '../../utils/tycoon';

// Every number on this screen comes from the labeled GAME ASSUMPTIONS file; no filing amount is imported here.
const assumptions = assumptionData as TycoonAssumptions;
const { segments, scenarios } = assumptions;
const defaultEquityEok = assumptions.defaultEquity / MILLION_PER_EOK;
const defaultShares = () => Object.fromEntries(Object.entries(equalAllocation(segments)).map(([id, share]) => [id, String(share)]));
const toAllocation = (shares: Record<string, string>): Allocation =>
  Object.fromEntries(segments.map(({ id }) => [id, parseShare(shares[id] ?? '')]));

export default function BrokerTycoon() {
  const [equityText, setEquityText] = useState(String(defaultEquityEok));
  const [shares, setShares] = useState<Record<string, string>>(defaultShares);
  const [scenarioId, setScenarioId] = useState(scenarios.find(({ id }) => id === 'base')?.id ?? scenarios[0].id);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const equity = params.get('e');
    if (equity && parseEquityEok(equity) !== null) setEquityText(equity);
    const scenario = params.get('s');
    if (scenario && scenarios.some(({ id }) => id === scenario)) setScenarioId(scenario);
    const allocation = parseAllocationParam(params.get('a'), segments);
    if (allocation) setShares(Object.fromEntries(segments.map(({ id }) => [id, Number.isFinite(allocation[id]) ? String(allocation[id]) : ''])));
    setReady(true);
  }, []);

  useEffect(() => {
    if (!ready) return;
    const url = new URL(window.location.href);
    url.searchParams.set('e', equityText.trim());
    url.searchParams.set('s', scenarioId);
    url.searchParams.set('a', serializeAllocation(toAllocation(shares), segments));
    window.history.replaceState(window.history.state, '', url);
  }, [ready, equityText, scenarioId, shares]);

  const equityEok = parseEquityEok(equityText);
  const allocation = toAllocation(shares);
  const check = validateAllocation(allocation, segments);
  const scenario = scenarios.find(({ id }) => id === scenarioId) ?? scenarios[0];
  const confirmed = check.ok && equityEok !== null;
  const equityMillion = (equityEok ?? 0) * MILLION_PER_EOK;
  const result = confirmed ? computeTycoon(equityMillion, allocation, scenario.id, segments) : null;
  const sensitivity = confirmed ? scenarios.map((entry) => ({ ...entry, ...computeTycoon(equityMillion, allocation, entry.id, segments) })) : [];

  const status = [
    equityEok === null ? '총 자기자본은 ' + MIN_EQUITY_EOK.toLocaleString('ko-KR') + '억 원 이상의 숫자여야 합니다.' : '',
    check.invalid.length ? '배분은 0~100 사이의 정수여야 합니다(' + check.invalid.map((id) => segments.find((segment) => segment.id === id)?.name ?? id).join(', ') + ').' : '',
    check.ok ? '배분 합계 100% · 결과를 확정했습니다.' : '배분 합계 ' + check.sum + '% · 100%가 되어야 결과를 확정합니다.',
  ].filter(Boolean).join(' ');

  return <>
    <section className="lab-block" id="tycoon-inputs">
      <h2>자본 배분 입력</h2>
      <p>총 자기자본을 억 원 단위로 적고 여섯 사업부에 퍼센트로 나눕니다. 합계가 정확히 100%일 때만 결과가 나옵니다. 입력값은 주소에 저장되어 그대로 공유할 수 있습니다.</p>
      <div className="lab-controls">
        <label>총 자기자본(억 원)
          <input type="number" inputMode="numeric" min={MIN_EQUITY_EOK} step={1} value={equityText} disabled={!ready}
            aria-describedby="tycoon-equity-note" onChange={(event) => setEquityText(event.target.value)} />
        </label>
        <label>시나리오
          <select value={scenario.id} disabled={!ready} onChange={(event) => setScenarioId(event.target.value)}>
            {scenarios.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
          </select>
        </label>
        <button type="button" disabled={!ready} onClick={() => setShares(defaultShares())}>균등 배분</button>
      </div>
      <p id="tycoon-equity-note"><small>{equityEok !== null ? '= ' + formatEok(equityEok) : '최소 ' + MIN_EQUITY_EOK + '억 원'} · 기본값 1조 원은 자릿수를 읽기 쉽게 고른 임의의 값입니다.</small></p>
      <fieldset style={{ border: 0, padding: 0, margin: 0, minWidth: 0 }}>
        <legend>사업부별 배분(%)</legend>
        <div className="lab-controls">
          {segments.map(({ id, name, description }) => <label key={id}>{name}
            <input type="number" inputMode="numeric" min={0} max={100} step={1} value={shares[id] ?? ''} disabled={!ready}
              aria-invalid={check.invalid.includes(id) || undefined} title={description} style={{ width: '7rem' }}
              onChange={(event) => setShares({ ...shares, [id]: event.target.value })} />
          </label>)}
        </div>
      </fieldset>
      <p role="status">{status}</p>
    </section>

    <section className="lab-block" id="tycoon-result">
      <h2>가상 결과 · {scenario.name} 시나리오</h2>
      {result ? <>
        <dl className="lab-facts lab-facts--inline">
          <div><dt>가상 순이익</dt><dd>{formatKrwMillion(result.netIncomeMillion)}</dd></div>
          <div><dt>가상 ROE</dt><dd>{formatRoe(result.roe)}</dd></div>
          <div><dt>총 자기자본</dt><dd>{formatKrwMillion(result.equityMillion)}</dd></div>
        </dl>
        <p>가상 손익은 배분 자본 × 가정 수익률이며 가정 수익률은 비용을 뺀 순수익률로 두었으므로 그 밖의 비용·세금은 다시 빼지 않습니다. 가상 ROE는 가상 순이익을 입력한 총 자기자본으로 나눈 값입니다. 자기자본은 억 원 단위 정수로 받고, 사업부별 가상 손익은 백만원 단위로 반올림한 뒤 더합니다.</p>
        <div className="lab-table-wrap" role="region" aria-label="사업부별 가상 손익 표" tabIndex={0}>
          <table className="lab-table lab-table--sticky-first">
            <caption>사업부별 배분 자본과 가상 손익 · 수익률은 게임 가정이며 공시 측정값이 아님</caption>
            <thead><tr><th scope="col">사업부</th><th scope="col">배분(%)</th><th scope="col">배분 자본</th><th scope="col">가정 수익률</th><th scope="col">가상 손익</th></tr></thead>
            <tbody>
              {result.rows.map(({ id, name, share, allocatedMillion, rate, profitMillion }) => <tr key={id}>
                <th scope="row">{name}</th><td>{share}%</td><td>{formatKrwMillion(allocatedMillion)}</td><td>{formatRate(rate)}</td><td>{formatKrwMillion(profitMillion)}</td>
              </tr>)}
              <tr><th scope="row">합계</th><td>100%</td><td>{formatKrwMillion(result.equityMillion)}</td><td>ROE {formatRoe(result.roe)}</td><td>{formatKrwMillion(result.netIncomeMillion)}</td></tr>
            </tbody>
          </table>
        </div>
        <h3 id="tycoon-sensitivity">같은 배분, 세 시나리오</h3>
        <div className="lab-table-wrap" role="region" aria-label="시나리오별 가상 결과 표" tabIndex={0}>
          <table className="lab-table">
            <caption>같은 배분을 세 시나리오의 가정 수익률에 적용한 결과</caption>
            <thead><tr><th scope="col">시나리오</th><th scope="col">가상 순이익</th><th scope="col">가상 ROE</th></tr></thead>
            <tbody>{sensitivity.map(({ id, name, netIncomeMillion, roe }) => <tr key={id}>
              <th scope="row">{name}{id === scenario.id ? ' (선택)' : ''}</th><td>{formatKrwMillion(netIncomeMillion)}</td><td>{formatRoe(roe)}</td>
            </tr>)}</tbody>
          </table>
        </div>
      </> : <p>배분 합계가 100%이고 총 자기자본이 올바를 때 결과가 표시됩니다.</p>}
    </section>

    <section className="lab-block" id="tycoon-assumptions">
      <h2>게임 가정표</h2>
      <p>{assumptions.note} 기준일 {assumptions.asOf}.</p>
      <div className="lab-table-wrap" role="region" aria-label="사업부별 가정 수익률 표" tabIndex={0}>
        <table className="lab-table lab-table--sticky-first">
          <caption>사업부별 가정 수익률 · 임의의 교육용 값</caption>
          <thead><tr><th scope="col">사업부</th>{scenarios.map(({ id, name }) => <th key={id} scope="col">{name} 가정 수익률</th>)}<th scope="col">가정의 설명</th></tr></thead>
          <tbody>{segments.map(({ id, name, returns, rationale }) => <tr key={id}>
            <th scope="row">{name}</th>{scenarios.map((entry) => <td key={entry.id}>{formatRate(returns[entry.id] ?? 0)}</td>)}<td data-wrap>{rationale}</td>
          </tr>)}</tbody>
        </table>
      </div>
    </section>
  </>;
}
