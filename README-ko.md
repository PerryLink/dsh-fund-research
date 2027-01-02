# dsh-fund-research

**6자리 중국 공모펀드 코드를 입력하면 모든 수치가 원본 스냅샷까지 추적되고 데이터 공백이 명시된 봉인 리서치 보고서를 생성합니다.**
*Chinese public mutual fund research plugin for DeepSeek Harness: fund search, deterministic metrics, sealed Markdown reports with traceable numbers, aligned comparison, and weighted portfolio analysis.*

DSH `>=0.4.0-rc.1 <0.5.0-0` (검증됨 `v0.4.0-rc.1`) · Node `^24.22.3 || >=26.13.1` · Apache-2.0 · 커뮤니티 플러그인 (DeepSeek 공식 무관)

[简体中文](README.md) · [繁體中文](README-zh-TW.md) · [English](README-en.md) · [日本語](README-ja.md) · [한국어](README-ko.md) · [हिन्दी](README-hi.md) · [Español](README-es.md) · [Português](README-pt.md) · [Français](README-fr.md) · [Deutsch](README-de.md) · [Русский](README-ru.md)

> **규정 준수 및 연구 범위 안내:** 본 플러그인은 공개 공시 데이터에 대한 결정론적 지표 계산과 연구 정리만 수행하며, **투자 조언, 수익률 예측 또는 매매 체결 기능을 제공하지 않습니다**.

```sh
dsh plugin --profile web add dsh-fund-research
```

![dsh-fund-research Web UI 도구 결과 카드 (fund_research 입력 및 verified 43 / mismatch 0 추적 집계)](docs/assets/dsh-fund-research-tool-card-2026-12-13.png)

## 개요

`dsh-fund-research`는 DeepSeek Harness용 중국 공모펀드 리서치 플러그인입니다. 공개 엔드포인트에서 데이터를 정중하게 수집하고 수익률, 변동성, 최대 낙폭(MDD), 샤프 비율, 보유 집중도, 스타일 분류를 순수 함수로 결정론적 계산합니다. 봉인 전 `snapshot.json`과 대조해 모든 핵심 수치를 검증하고, SHA-256 매니페스트와 수치 추적 부록이 포함된 버전별 Markdown 보고서를 기록합니다. 상류 소스가 실패하면 수치를 지어내지 않고 데이터 공백을 명시합니다.

## 빠른 시작

```sh
# 1. 설치 (택 1, 설치 후 프로파일 재시작)
dsh plugin --profile web add dsh-fund-research
# git 채널: dsh plugin --profile web add github:PerryLink/dsh-fund-research
# 로컬 tarball: dsh plugin --profile web add ./dsh-fund-research-<version>.tgz
```

기본 설정으로 바로 실행할 수 있습니다.

```text
> Run fund_research for fund 161725
```

봉인 디렉터리 구조:

```text
fund-reports/161725/20260819-153012/
├── snapshot.json            # 원본 추출 데이터 + 결정론적 지표 + 소스별 sha256
├── sources-discovery.json   # 엔드포인트 목록 + 커버리지 + 공백
├── report.md                # SVG 차트 및 수치 추적 부록 포함 보고서
└── manifest.json            # 스냅샷/보고서 해시, 파라미터, 검증 엔진, 공백
```

### 권한, 네트워크 및 비용 요약

| 항목 | 설명 |
|---|---|
| **로컬 권한** | `fs:read`, `fs:write`, `session:read`, `storage:write`, `network:outbound`, `native-code:none` (`reportRoot` 및 `dsh_fund_research` 스토리지 도메인만 사용) |
| **모델 및 컨텍스트** | 지표 계산·SVG 생성·추적 검증은 100% 코드 실행(LLM 암산 없음); `promptSection` 기본 비활성화 |
| **외부 호출 및 비용** | `Free` (키/로그인 불필요 공개 엔드포인트, 기본 1000ms 간격 + 12시간 캐시, `offline: true` 시 네트워크 0) |
| **제거 명령** | `dsh plugin --profile web remove dsh-fund-research` |

## 핵심 기능

- **추적 가능한 봉인 보고서 (`fund_research`)**: 단일 `code` 및 격리된 다중 `codes` 지원. 개요, 성과, 보유 종목, 스타일, 매니저, 벤치마크, 리스크/공백 선언, 면책 조항, SVG 차트, 수치 추적 부록 생성 및 `asOfDate`, `resume`, `includeComparison`, `includeWalkForward` 지원.
- **교차 펀드 워크벤치**: `fund_search`(이름/병음/코드 검색), `fund_snapshot`(경량 스냅샷 카드), `fund_compare`(2–8개 펀드 공통 기준일 비교 및 상위 10개 공통 보유 종목), `fund_portfolio`(1–8개 펀드 고정 비중 포트폴리오 NAV 및 가중 상위 10개 노출 분석).
- **결정론적 검증 및 읽기 전용 리뷰**: `dsh-data-quality`를 우선 연동하고 미설치 시 `builtin-fallback`으로 자동 폴백.
- **Web 카드, 서비스 및 명령**: `client.js`로 5개 도구 카드, Plugins 화면 실시간 설정 토글(`promptSection` / `offline` / `styleQuotes`), 우측 사이드바 보고서 인덱스 및 `ctx.fundResearch`, `/fund-research` 제공.

## 동작 방식

![dsh-fund-research 4단계 파이프라인 구조도](docs/assets/dsh-fund-research-flow-v5-light.svg)

수집 → 스냅샷 → 계산 → 검증·봉인의 4단계 파이프라인으로 원본 데이터와 계산·검증 결과를 엄격히 분리합니다. 매 실행마다 새 버전 디렉터리에 저장되어 이전 기록을 덮어쓰지 않습니다.

## 명령, 도구 및 UI

| 인터페이스 | 주요 인자 | 설명 |
|---|---|---|
| `fund_research` | `code` / `codes`, `sections?`, `offline?`, `asOfDate?`, `resume?`, `includeComparison?`, `includeWalkForward?`, `background?` | 수치 추적 부록 포함 봉인 리서치 보고서 생성 |
| `fund_snapshot` | `code`, `offline?`, `asOfDate?` | 경량 펀드 스냅샷 카드 생성 및 봉인 |
| `fund_search` | `query`, `limit?` (1–20) | 이름, 병음, 코드로 공모펀드 검색 |
| `fund_compare` | `codes` (2–8), `window?` (`1y`/`3y`/`all`), `offline?`, `asOfDate?`, `background?` | 공통 기준일 정렬 비교 및 공통 보유 종목 집계 |
| `fund_portfolio` | `holdings` (`[{ code, weight }]`), `window?`, `offline?`, `asOfDate?`, `background?` | 고정 비중 포트폴리오 NAV 및 가중 보유 노출 분석 |
| `/fund-research` | `list \| latest \| headline` | 현재 세션의 봉인 보고서 빠른 조회 |

## 설정

가장 자주 사용하는 7개 설정 키입니다. 전체 **15개 키**는 [docs/configuration.md](docs/configuration.md)를 참조하세요.

| 키 | 기본값 | 의미 |
|---|---|---|
| `enabled` | `true` | 마스터 스위치 (`false` 시 마운트 안 함) |
| `promptSection` | `false` | system prompt에 펀드 리서치 역할 설명 주입 여부 |
| `offline` | `false` | 네트워크 요청 금지, 로컬 스냅샷만 사용 |
| `reportRoot` | `fund-reports` | 봉인 보고서 루트 디렉터리 |
| `cacheTtlHours` | `12` | 스토리지 도메인 스냅샷 재사용 시간(시간) |
| `requestIntervalMs` | `1000` | 외부 요청 최소 간격(ms) |
| `riskFreeRate` | `0.02` | 샤프 비율 계산용 연환산 무위험 이자율 |

## 보안 경계, 권한 및 알려진 제한

- **적합한 용도**: 중국 공모펀드 공개 데이터 수집, 결정론적 성과/보유 지표 계산, 다중 펀드 비교 및 감사 가능한 보고서 봉인.
- **비대상 (Non-goals)**: 투자 조언, 매매 신호/거래 실행, 수수료/세금/슬리피지 모델링, 원격 JavaScript 실행은 수행하지 않습니다.
- **로컬 신뢰 경계**: 6자리 숫자 펀드 코드를 검증한 후 공개 엔드포인트에 접근하며 `reportRoot` 하위에만 기록합니다. 자세한 내용은 [PRIVACY.md](PRIVACY.md) 및 [SECURITY.md](SECURITY.md)를 참조하세요.
- **알려진 제한**: 상류 페이지 구조 변경 시 명시적 데이터 공백으로 강등되며, 보유 종목은 분기 공시 기준입니다. `asOfDate`는 NAV 시계열만 절단합니다.

## 호환성

| 항목 | 상태 |
|---|---|
| **호스트** | DeepSeek Harness `>=0.4.0-rc.1 <0.5.0-0` (자세한 내용: [docs/compatibility.md](docs/compatibility.md)) |
| **Node.js** | `^24.22.3 \|\| >=26.13.1` |
| **플랫폼** | Windows / macOS / Linux |
| **데이터 소스** | 톈톈펀드 / 동방재부 공개 엔드포인트 (키/로그인 불필요) |

## 확장 및 고급 기능

- **내장 방법론 Skill**: `fund-research` skill을 포함해 지표 정의, 공백 표기 및 규정 준수 문구를 일관되게 유지합니다.
- **백그라운드 작업 및 Cordis 이벤트**: `background: true` 실행과 `fund-research/snapshot`, `fund-research/report` 감사 이벤트를 지원합니다.

## FAQ

1. **보고서와 스냅샷은 어디에 저장되며 이전 버전을 덮어쓰나요?**
   `<reportRoot>/<code>/<YYYYMMDD-HHmmss>/`에 버전별로 저장되며 기존 결과를 덮어쓰지 않습니다.
2. **상류 소스가 실패하면 수치를 임의로 채우나요?**
   아니요. `SourceParseError`로 감지하고 해당 섹션에 명시적인 데이터 공백을 표시합니다.
3. **다른 플러그인의 도구 이름이나 라우트와 충돌하나요?**
   아니요. 5개 도구 모두 `fund_` 접두사를 사용하며 waterfall 훅이나 `webServer` 라우트를 등록하지 않습니다.
4. **실행 비용이 큰가요?**
   모든 수치 계산은 로컬 코드에서 수행되며 12시간 캐시와 `offline: true`로 외부 호출을 최소화합니다.

## 생태계 및 상호운용성

- 전체 PerryLink 플러그인 카탈로그는 [docs/family.md](docs/family.md)를 참조하세요.
- 상세 설정 및 호환성은 [docs/configuration.md](docs/configuration.md), [docs/compatibility.md](docs/compatibility.md)를 확인하세요.

## 개발 및 라이선스

```sh
pnpm install
pnpm run typecheck && pnpm run typecheck:ci && pnpm run typecheck:checkout
pnpm test && pnpm run build && pnpm run verify:self-contained && pnpm run verify:artifacts
node scripts/check-readme-sync.mjs && pnpm pack
```

[CONTRIBUTING.md](CONTRIBUTING.md), [SECURITY.md](SECURITY.md), [PRIVACY.md](PRIVACY.md), [CHANGELOG.md](CHANGELOG.md)를 참조하세요. [Apache-2.0](LICENSE) 라이선스로 배포됩니다.
