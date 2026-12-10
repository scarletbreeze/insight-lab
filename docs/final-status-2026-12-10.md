# Insight Lab 최종 상태 보고 (2026-12-10)

Kiwoom Lab 2기 결과보고서 제작용 정리. 모든 수치는 2026-12-10 로컬 저장소와 빌드에서 집계한 값이며, 확인하지 못한 항목은 그대로 "미확인"으로 둔다. 화면 캡처는 `artifacts/report/screenshots/`(git 제외, 로컬 보관)에 있다.

- 운영 사이트: https://scarletbreeze.github.io/ (루트) · https://scarletbreeze.github.io/insight-lab/ (프로젝트 Pages)
- 저장소: https://github.com/scarletbreeze/insight-lab (main) · 루트 저장소 `scarletbreeze.github.io`의 워크플로가 insight-lab main을 체크아웃해 빌드
- 기준 커밋: 07afd4c (2026-12-10), 총 53개 커밋(2026-11-24 ~ 12-10)

## 1. Audit 결과 요약

| 항목 | 결과 |
|---|---|
| 핸드오프 문서와 실제 코드 | 문서(2026-12-09)는 루트 저장소의 오래된 React+Vite 소스를 기준으로 작성됨. 실제 운영 코드는 insight-lab(Astro 7 + React 19 + TypeScript). "5개 프로젝트 planned"는 사실이 아니며 6개 서비스가 모두 구현·배포됨 |
| 베이스라인(작업 전) | lint 0 · typecheck 0 · Node 테스트 51 · Python 테스트 32 · 992페이지 빌드 · 내부 링크 검사 통과 · 운영 URL 2개 200 |
| 최종(작업 후) | lint 0 · typecheck 0 · Node 테스트 67 · Python 테스트 32 · 994페이지 빌드 · 검색 결과 2,684건 링크 검사 통과 |
| 독립 리뷰 | 코드·데이터 리뷰 `APPROVE WITH FOLLOW-UPS`(Critical/High 0, Medium 3 반영) · UX 검수 Medium 3건 재현 → 수정 → 재검증 통과 |
| 화면 검사 | 26개 경로 × (1440×900, 390×844) 모두 HTTP 200, 가로 넘침 0, 스크립트 오류 0, NaN/undefined 0 |

## 2. 서비스별 구현 상태

| 서비스 | 상태 | 실제 데이터 건수(기준일) | 주요 출처 |
|---|---|---|---|
| Hero Lab | 완료 | 공식 화면 색인 864개, 상세 가이드·공식 이미지 396개, 추천 조합 12개, Legend's Pick 9인 (도움말 대조 2026-11-24~27) | 키움증권 영웅문4 공식 도움말(download.kiwoom.com, 핫링크·원본 주소 표시) |
| VOC Studio | 완료 | 공개 게시판 원글 48,326건·문의 44,764건(2022-01-01~2026-11-30, 11월 완결), 월별 추이 59개월, 공지 전후 관찰 43건, 문의 요약 104건, 분류 규칙 v2026-11-28(블라인드 홀드아웃 70건 검증) | 키움증권 공개 고객게시판·일반 공지(집계만 공개, 원문 비공개) |
| Broker Atlas | 완료 + 교육용 시뮬레이션 추가 | 10개사 연결 결산 2019~2025, 2025·2026년 3분기 누적 손익, 부문 공시 10개사(이 중 6개사는 연간 2022~2025, 신한은 구 체계 2022~2024 별도), 전환점 64건, 별도 자본 비교 2020~2026 Q3 | DART·KIND 공시 원문, 예금보험공사, 금감원 금융통계정보시스템 |
| Market Time Capsule | 완료 + 계산기 추가 | 코스피·코스닥 경계 종가 443개월(1990-01~2026-11), 미국 두 지수 126개월(2008년 6개월 + 2016-12~2026-11 연속), FRED 3계열·금 월평균 443개월, QQQ 월간 Top 10 160개월·연간 2015~2017·2022~2025, SPY 17개월, 국내 Top 10 378개월·연간 2020~2025, 사건 793건, 월별 해설 443개월, 연도 하이라이트 2022~2026 각 5개 | 증권사 보고서·언론 마감 보도·KRX, FRED(DEXKOUS·DGS10·DCOILWTICO, 지수는 38개월만 FRED 출처로 표시), World Bank Pink Sheet, SEC 공시·Stooq(운영자 보유) |
| CEO Lens | 완료, 운영 중 | 시그널 64건(~2026-12-09), 주간 발행 3호(11/16~22, 11/23~25, 11/26~12/9), 브리프 3편, 토큰증권 컨소시엄 12건, 후속 일정 | 금융위원회·금융감독원 보도자료, 증권사 공개 자료 |
| Normalman Archive | 완료 | 공개 기록 36건, 원문 36개 HTTP 200 확인(11/25) | 개인 공개 블로그 |
| 공통 | 완료 | 통합 검색 2,684건, 홈 업데이트 46건, 404, 출처 정책·콘텐츠 정책 | — |

핸드오프 문서의 "Time Machine Investor"는 Market Time Capsule의 Returner Mode(240개월 자산 비교)와 이번에 추가한 계산기가, "Broker Tycoon"은 이번에 추가한 경영 시뮬레이션이 대응한다. 개별 종목 가격 수집(yfinance·FinanceDataReader)은 공개 재배포 권한이 불명확해 도입하지 않았다(운영자 결정 2026-12-10).

## 3. 이번 보완 작업의 변경 사항 (커밋 07afd4c)

| 구분 | 내용 | 파일 |
|---|---|---|
| 신규 화면 | 그때 투자했다면 `/market-time-capsule/time-machine/` — 6개 자산(KOSPI·KOSDAQ·S&P 500·Nasdaq Composite·금 월평균·달러 현금), 시작·종료 월·투자금 입력, 가격 변화와 환율 효과 분리, 배수·연환산, 6자산 비교표, 결측 월은 '자료 확인 중', 주소 상태 복원, 기본 기간은 자료가 완전한 최신 월에서 60개월 | `src/utils/time-machine.ts`, `src/components/market/TimeMachine.tsx`, `src/pages/market-time-capsule/time-machine.astro`, `tests/time-machine.test.ts` |
| 신규 화면 | 경영 시뮬레이션 `/broker-atlas/tycoon/` — 6개 사업부 배분(정수, 합계 100% 검증 전 결과 미확정), 호황·기준·침체, 가상 순이익·ROE, 가정표 | `src/utils/tycoon.ts`, `src/components/broker/BrokerTycoon.tsx`, `src/pages/broker-atlas/tycoon.astro`, `data/brokers/tycoon-assumptions.json`(dataType: assumption), `tests/tycoon.test.ts` |
| 데이터 | 2026년 11월 코스피 5,859.08→5,221.17·코스닥 734.36→736.55(11/2 경북매일, 11/30 MTN), S&P 500 7,541.40→7,344.73·Nasdaq 25,164.32→24,479.21(AP 전재본, Portfolio Terminal), FRED 3계열 11월, 금 11월 평균 3,821달러(Pink Sheet 12/2판) | `data/market/korea-index-closes.json`, `us-index-closes.json`, `months/snapshots.json`, `months/gold-averages.json` |
| 데이터 | VOC 공개 게시판 2026-11-30까지 재수집(1,062페이지): 11월 완결 월 447건, 공지 전후 관찰 43건, 일반 공지 메타데이터, 연도 라벨 갱신 | `data/voc/*.json`(집계만), `docs/voc-source-research.md` |
| 데이터 | CEO 시그널 8건(자본시장 대전환위원회, 금융권 AX, 증권사 3분기 실적, 투자성 상품 설명 가이드라인, 다올 지분 거래 위원회 입장, KB·한화 토큰증권 컨소시엄, KB AI차트분석, 금감원 사모운용 겸영 점검), 주간 발행 3호, 후속 일정, 컨소시엄 1건 | `data/ceo/signals.json`, `weekly.json`, `follow-ups.json`, `sto-consortiums.json` |
| 표기 | Hero 홈에 자체 큐레이션 고지와 영웅문4 플랫폼 표기, 갱신일 데이터화 · VOC 방법론에 "공개 게시판 ≠ 전체 고객 문의·불만 추세" · 출처 정책에 가상 계산 두 화면 고지 | `src/pages/hero-lab/index.astro`, `screens/[screenNo].astro`, `voc-studio/methodology.astro`, `source-policy.astro` |
| 공통 | 검색 색인 2건, 홈 업데이트 5건, 메뉴 2건, 설계 대조 문서 항목, `.DS_Store` 추적 해제 | `src/utils/catalog.ts`, `data/updates.json`, `MarketLayout.astro`, `BrokerLayout.astro`, `docs/v1-implementation-check.md` |

### 3.1 2차 보강 (최근 5개년 집중, 같은 날 오후)
| 구분 | 내용 |
|---|---|
| 데이터 | 미국 QQQ 연간 Winner·Loser 2022~2025(Stooq 총수익 기준, 생존 편향·제외 종목 공개, 손검산 3건 일치) |
| 데이터 | 연도 하이라이트 2022~2026 각 5개(기존 사건 출처 재사용), 2026년 요약에 11월 금리 인상 반영 |
| 데이터 | 대신·KB·한국투자·하나·메리츠 연간 부문 손익 2022~2025, 신한 구 체계 2022~2024 별도 표(DART 사업보고서 주석 직접 대조, 합계=손익계산서) |
| 코드 | `annualPrevious` 표 렌더링·테스트, 방법론·색인 문구 |

## 4. 검증 결과

### 4.1 자동 검사
- 최종(2차 보강 후): `npm run lint` 0 errors · `npm run typecheck` 0 errors/0 warnings · `npm test` 68/68 · `python3 -m unittest` 32/32 · `npm run build` 994 pages · `scripts/check_site_links.py` 994 pages, 2,690 search results, 오류 0

### 4.2 독립 재계산 (손계산 ↔ 코드)
| 사례 | 손계산 | 코드 결과 |
|---|---|---|
| KOSPI 2020-03-02 2,002.51 → 2026-10-30 5,730.74, 1천만 원, 80개월 | 28,617,785원 · ×2.8618 · 연 17.08% | 28,617,784.68원 · 2.86178 · 17.08% |
| KOSPI 2021-12-01 2,899.72 → 2026-11-30 5,221.17, 60개월 | 18,005,773원 · 연 12.48% | 일치 |
| S&P 500 4,513.04 → 7,344.73, 환율 1,187.45 → 1,326.20 | 18,176,085원 · 연 12.69% | 일치 |
| 금 2020-03 1,592 → 2026-11 3,821, 환율 1,190.89 → 1,326.20, 81개월 | 26,728,301원 | 일치 |
| Tycoon 1조 원, 30/20/15/15/10/10, 호황 | 1,220억 원 · ROE 12.20% | 일치 (기준 705억·7.05%, 침체 65억·0.65%) |
| 2026-11 미국 지수 vs FRED | `verify_us_index_closes.py`: 126개월 504값 중 487 일치, 신규 차이 11/2 Nasdaq 0.04p(안내 표시) | — |

### 4.3 독립 리뷰
- 코드·데이터 리뷰(CLAUDE.md 형식): `APPROVE WITH FOLLOW-UPS`. 신규 출처 URL 13개 전부 200. 반영한 Medium: 자기자본 소수 입력 시 배분 자본 반올림 불일치 → 억 원 정수만 허용, 검색 색인의 가정 화면 출처에서 KIND 제거, 핸드오프 문서 비추적.
- UX 검수(Playwright Chromium 1440×900·360×740): 반영한 Medium — 투자금 입력 step 기준 불일치(ArrowUp 시 3,000,001원) → min 0·step 100,000; 모바일 첫 화면에 컨트롤·결과 없음 → 규칙 문단을 접기로 내려 결과 헤드라인 y=479 노출; 종가 출처가 숫자 링크로만 존재 → "출처: 네이버 증권 일별 시세(원자료)·마감 보도·FRED 관측값" 라벨 표시.
- 캡처 후 회귀 1건 자체 발견·수정: 시그널 출처명에 덧붙인 괄호 문구가 모바일 CEO 홈에서 38px 가로 넘침 → 원복.

## 5. 화면 캡처 목록 (`artifacts/report/screenshots/`, `-desktop` 1440×900 / `-mobile` 390×844 @2x)

01 홈 · 02 통합 검색(0130) · 03 Hero 홈 · 04 Hero 화면 탐색(종목 분석) · 05 Hero 0130 상세 · 06 추천 조합 · 07 VOC 홈 · 08 VOC 2026년 · 09 VOC 연도 비교 · 10 VOC 방법론 · 11 Broker 홈 · 12 두 증권사 비교 · 13 키움증권 상세 · 14 Money Map · 15 경영 시뮬레이션 · 16 Market 홈 · 17 2026년 · 18 2026년 10월 · 19 그때 투자했다면 · 20 Returner Mode · 21 두 달 비교 · 22 CEO 홈 · 23 자본·인가 로드맵 · 23b 시그널 · 24 Archive 홈 · 25 출처 정책 (총 52장)

## 6. 미해결 이슈와 제한

| 구분 | 내용 | 상태 |
|---|---|---|
| 데이터 | VOC 재수집에서 2022년 −1·2025년 −13·2026년 −4건(HTS)이 원 게시판에서 사라짐 | 원 게시판 삭제로 판단해 새 분모로 재발행, 자료 조사 문서에 공개 |
| 데이터 | 미국 종목 Top 10 2026-11, 국내 Top 10 2026-11 | 운영자 보유 Stooq 아카이브가 11-25까지라 미수록(marcap 2026 parquet도 필요) |
| 데이터 | 키움·NH·미래에셋·삼성의 연간 부문 표는 기존 수록 연도(2~4개년) 유지 | 후속 |
| 데이터 | 미국 지수 1990~2007, 2009~2016-11 | 보도·공식 출처 미확보로 미수록(FRED는 재배포 사전승인 자료) |
| 데이터 | 2026-11 국내 지수 출처가 키움 데일리 PDF가 아닌 언론 마감 기사 | 검색 색인에 PDF가 없어 대체 |
| 권한 | Hero 화면 이미지 396개 키움 서버 핫링크 | 운영자 결정(11-28)으로 유지, 출처 정책에 고지 |
| 권한 | 개별 종목 가격(야후·KRX) 재배포 | 불명확하여 미도입 |
| UX(Low) | Broker 홈에서 경영 시뮬레이션이 접힌 메뉴에만 노출, 1억 원 미만 가상 손익 표기, 배분 입력마다 바뀌는 상태 문구 낭독, 주간호 미수록 시그널 2건 | 후속 |
| 검증 | iOS Safari·VoiceOver 실기기, 실제 터치 스와이프 | 미검증(헤드리스 Chromium·WebKit 자동 검사만) |
| 운영 | 루트 사이트 배포는 insight-lab main 푸시 후 루트 저장소 워크플로 수동 실행 필요 | 절차 유지 |
| 운영 | CEO Lens 주간 발행, VOC·시장 월간 갱신 | 지속 운영 항목 |

## 7. AI 활용 방법론 — 이번 배치의 실측 기록

- 구성: 리드 1(통합·쓰기·git·배포) + 구현 2(market, broker) + 데이터 3(ceo, market-data, voc) + 독립 리뷰 2(코드·데이터, UX). 파일 단위 단일 작성자(Single Writer), 리드가 updates·docs·git을 전담.
- 서브에이전트 토큰 실측(완료 알림 기준): market 약 10.0만, broker 약 10.0만, ceo 약 12.3만, market-data 약 9.9만, 코드 리뷰 약 14.4만, UX 검수 약 13.3만. 절감률이나 최적 에이전트 수는 측정하지 않았으므로 보고서에 수치로 쓰지 않는다.
- 장애: 네트워크(DNS) 순단으로 에이전트 3개가 중단됐고 재생성 대신 컨텍스트를 유지한 채 재개해 중복 조사를 피했다.
- 설계 문서 대비 판단은 리드가 직접 수행했고(요구사항 §8·§9·§18·§20), 리뷰어 지적 중 Medium 이상은 모두 반영 후 재검증했다.
