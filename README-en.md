# dsh-fund-research

[![npm](https://img.shields.io/npm/v/dsh-fund-research?style=flat-square&labelColor=2B3245&color=CB3837)](https://www.npmjs.com/package/dsh-fund-research)
[![CI](https://img.shields.io/github/actions/workflow/status/PerryLink/dsh-fund-research/ci.yml?branch=main&label=CI&style=flat-square&labelColor=2B3245)](https://github.com/PerryLink/dsh-fund-research/actions/workflows/ci.yml)
[![License](https://img.shields.io/badge/license-Apache--2.0-3366CC?style=flat-square&labelColor=2B3245)](LICENSE)
[![npm downloads](https://img.shields.io/npm/dm/dsh-fund-research?style=flat-square&labelColor=2B3245&color=CB3837)](https://www.npmjs.com/package/dsh-fund-research)
[![dshfind](https://dshfind.com/api/badge/PerryLink/dsh-fund-research?metric=downloads)](https://dshfind.com/plugins/PerryLink/dsh-fund-research?ref=badge)

**Enter a 6-digit Chinese mutual fund code and get a sealed research report where every number traces back to its source snapshot and gaps are declared explicitly.**
*输入六位基金代码，拿到一份每个数字都可回溯、缺口显式声明的封存研究报告。*

<!-- automd:compat -->
DSH `>=0.4.0-rc.1 <0.5.0-0` (verified `v0.4.0-rc.1`) · Node `^24.22.3 || >=26.13.1` · Apache-2.0 · Community plugin, unaffiliated with DeepSeek

[简体中文](README.md) · [繁體中文](README-zh-TW.md) · [English](README-en.md) · [日本語](README-ja.md) · [한국어](README-ko.md) · [हिन्दी](README-hi.md) · [Español](README-es.md) · [Português](README-pt.md) · [Français](README-fr.md) · [Deutsch](README-de.md) · [Русский](README-ru.md)
<!-- /automd:compat -->

<!-- automd:npm-downloads -->
> npm total downloads: **19,022** (2026-08-19 to 2026-12-21, [official API](https://api.npmjs.org/downloads/point/2026-08-19:2026-12-21/dsh-fund-research); raw npm count incl. CI/mirrors/bots)
<!-- /automd:npm-downloads -->

> **Research & Compliance Notice:** This plugin computes deterministic metrics over publicly disclosed mutual fund data for research reference only. It provides **no investment advice, return forecasts, or trading execution**.

```sh
dsh plugin --profile web add dsh-fund-research
```

![Real tool-result card of dsh-fund-research in DSH Web GUI showing fund_research inputs and the sealed report traceability tally (verified 43 / mismatch 0)](docs/assets/dsh-fund-research-tool-card-2026-12-13.png)

## Overview

`dsh-fund-research` is a Chinese public mutual fund research plugin for DeepSeek Harness. It politely fetches public Eastmoney / Tiantian Fund endpoints, computes returns, volatility, max drawdown, Sharpe ratio, holdings concentration, and style buckets purely in deterministic code, verifies every key number against the sealed `snapshot.json`, and writes a versioned Markdown report with SHA-256 manifests and a per-number traceability appendix. Whenever an upstream source fails or degrades, affected sections declare explicit data gaps instead of fabricating numbers.

## Quick Start

```sh
# 1. Install (choose one; restart profile to activate)
dsh plugin --profile web add dsh-fund-research
# or git channel: dsh plugin --profile web add github:PerryLink/dsh-fund-research
# or local tarball: dsh plugin --profile web add ./dsh-fund-research-<version>.tgz
```

Defaults work out of the box. Ask the agent to generate a sealed report:

```text
> Run fund_research for fund 161725
```

Sealed output directory:

```text
fund-reports/161725/20260819-153012/
├── snapshot.json            # Raw extracted data + deterministic metrics + per-source sha256
├── sources-discovery.json   # Endpoint inventory + coverage + gaps
├── report.md                # Research report with SVG charts & traceability appendix
└── manifest.json            # Snapshot/report hashes, parameters, verifier engine, gaps
```

> **Tip:** Also available in DSH Desktop Market via catalog source `https://perrylink-dsh-catalog.perrylink.workers.dev/catalog-source.json`. Bare profiles must compose the `dsh-storage` stack. Remove with `dsh plugin --profile web remove dsh-fund-research`.

### Permissions, Network & Cost at a Glance

| Item | Details |
|---|---|
| **Local permissions** | `fs:read`, `fs:write`, `session:read`, `storage:write`, `network:outbound`, `native-code:none`; writes only to `reportRoot` and the `dsh_fund_research` storage domain |
| **Model & context** | Metric computation, SVG charts, and traceability checks run deterministically in code (0 LLM arithmetic); `promptSection` is off by default |
| **External calls & cost** | `Free` (keyless public Eastmoney/Tiantian Fund endpoints with 1000ms throttling and 12h cache TTL; zero network when `offline: true`) |
| **Uninstall** | `dsh plugin --profile web remove dsh-fund-research` |

## Core Capabilities

- **Traceable Sealed Reports (`fund_research`)**: Supports single `code` and isolated multi-fund `codes` fan-out; renders overview, performance, holdings, style, manager, benchmark, risk/gaps, disclaimer, SVG charts, and the per-number traceability appendix, with `asOfDate` cutoff, `resume`, `includeComparison`, and `includeWalkForward`.
- **Cross-Fund Workbench**: `fund_search` (name/pinyin/code lookup), `fund_snapshot` (lightweight snapshot card), `fund_compare` (2–8 funds aligned on a shared cutoff date with top-10 common holdings), and `fund_portfolio` (1–8 weighted funds constant-weight NAV and weighted top-10 exposure).
- **Verification & Read-Only Review**: Bridges optional `dsh-data-quality` or falls back to `builtin-fallback`; spawns an optional `fund-review` read-only review job writing `review-note.md`.
- **Web Cards, Service & Commands**: Optional `client.js` registers 5 tool-view cards, live volatile settings (`promptSection` / `offline` / `styleQuotes`), and a right-sidebar report index; exposes read-only `ctx.fundResearch` and `/fund-research`.

## How It Works

![dsh-fund-research four-stage pipeline diagram: polite collection from Eastmoney/Tiantian endpoints, hashed snapshot sealing, pure-function metric calculation, and verified report sealing with traceability loop](docs/assets/dsh-fund-research-flow-v5-light.svg)

The four-stage pipeline (collect → snapshot → compute → verify & seal) cleanly separates raw payloads, deterministic metrics, and verification verdicts. Every run seals into an immutable versioned directory without overwriting prior runs; `.tracking.jsonl` appends history, `.run-state.json` enables safe resumption, and `offline: true` runs with zero outbound calls.

## Commands, Tools & UI

### Tool & Command Surface

| Surface | Key Arguments | Description |
|---|---|---|
| `fund_research` | `code` / `codes`, `sections?`, `offline?`, `asOfDate?`, `resume?`, `includeComparison?`, `includeWalkForward?`, `background?` | Generate and seal a traceable Markdown research report |
| `fund_snapshot` | `code`, `offline?`, `asOfDate?` | Seal a lightweight snapshot card (NAV, returns, scale, manager, top 3 holdings) |
| `fund_search` | `query`, `limit?` (1–20) | Search public mutual funds by name, pinyin, or code |
| `fund_compare` | `codes` (2–8), `window?` (`1y`/`3y`/`all`), `offline?`, `asOfDate?`, `background?` | Aligned window comparison and top-10 common holdings |
| `fund_portfolio` | `holdings` (`[{ code, weight }]`), `window?`, `offline?`, `asOfDate?`, `background?` | Constant-weight portfolio NAV and weighted top-10 exposure |
| `/fund-research` | `list \| latest \| headline` | Quick view of sealed reports and headlines in the current session |

### Example Output

Calling `fund_research({ code: "161725", sections: ["overview", "disclaimer"] })`:

```text
招商中证白酒指数(LOF)A（161725）研究报告已封存 — 仅供研究参考，不构成投资建议
版本目录 20261019-124928；报告 fund-reports/161725/20261019-124928/report.md
manifest fund-reports/161725/20261019-124928/manifest.json（报告 sha256 f74b1446d544…）
数字回溯表核查（builtin-fallback）：verified 5 / mismatch 0 / not-found 0 / unverifiable 0
采集方式：快照复用（offline）；章节：overview、disclaimer
```

Invalid calendar date failure branch `{"code":"161725","asOfDate":"2024-02-30"}`:

```text
isError=true; error.message=asOfDate must be a real calendar date, got "2024-02-30"
```

## Configuration

The 7 most common keys are listed below (`promptSection`, `offline`, and `styleQuotes` are live volatile settings editable in the Plugins page without reloading). See [docs/configuration.md](docs/configuration.md) for all **15 keys** and a full patch example.

| Key | Default | Meaning |
|---|---|---|
| `enabled` | `true` | Master switch; mounts nothing when `false` |
| `promptSection` | `false` | Register a short fund-research role section in deployment system prompt (off by default) |
| `offline` | `false` | Never make network requests; read local snapshots only |
| `reportRoot` | `fund-reports` | Root directory for sealed report trees |
| `cacheTtlHours` | `12` | Storage-domain snapshot reuse window in hours |
| `requestIntervalMs` | `1000` | Minimum interval between outbound requests |
| `riskFreeRate` | `0.02` | Annualized risk-free rate used for Sharpe ratio |

## Security Boundaries, Permissions & Limitations

- **Best fit**: Collecting public Chinese mutual fund disclosures, computing deterministic performance/holdings metrics, comparing funds, and sealing auditable reports.
- **Non-goals**: No investment advice, buy/sell signals, or trading; no fee/tax/slippage modeling or intraday live estimates; never executes remote JavaScript (pingzhongdata payloads are scanned statically).
- **Local trust boundary**: Validates 6-digit fund codes before touching URLs or paths and writes only under `reportRoot` using direct Node `fs` and host fetch (intended for trusted local profiles). See [PRIVACY.md](PRIVACY.md) and [SECURITY.md](SECURITY.md).
- **Known limitations**: Upstream HTML/JS layout changes trigger explicit `SourceParseError` gaps rather than silent misparsing; holdings are quarterly disclosures; style attribution uses fixed market-cap/PE buckets; `asOfDate` truncates NAV series only while holdings/scale/manager reflect collection-day snapshots.

## Compatibility

| Dimension | Status |
|---|---|
| **Host** | DeepSeek Harness `>=0.4.0-rc.1 <0.5.0-0` (verified on `v0.4.0-rc.1`; see [docs/compatibility.md](docs/compatibility.md)) |
| **Node.js** | `>=24.9.0 <25 || >=26.13.1` (host runtime line `^24.22.3 \|\| >=26.13.1`) |
| **Platform** | Windows / macOS / Linux (Host plugin + optional Web cards & sidebar index) |
| **Data sources** | Public Eastmoney / Tiantian Fund endpoints (keyless, no login) |

## Extensions & Advanced

- **Built-In Methodology Skill**: Ships the `fund-research` skill to standardize metric definitions, gap reporting, and compliance phrasing while keeping all math in code.
- **Background Jobs & Cordis Events**: `fund_research`, `fund_compare`, and `fund_portfolio` accept `background: true`; sealing emits typed `fund-research/snapshot` and `fund-research/report` Cordis events.

## FAQ

1. **Where are reports and snapshots stored? Do runs overwrite earlier versions?**
   Each run seals into `<reportRoot>/<code>/<YYYYMMDD-HHmmss>/` (`compare/` and `portfolio/` for multi-fund runs) and never overwrites prior versions.
2. **What happens if an upstream source breaks or changes format?**
   Strict parsers raise `SourceParseError` and render explicit data gaps in affected sections instead of fabricating values.
3. **Will it conflict with other plugins' tools, services, or routes?**
   No. All 5 tools are `fund_`-prefixed with zero waterfall hooks or `webServer` prefixes, and optional host services degrade gracefully when absent.
4. **How heavy is a research run?**
   All math runs locally with zero LLM arithmetic; snapshots reuse within 12 hours and `offline: true` makes zero network calls.

## Ecosystem & Interoperability

- Distribution & guides: [Gitee Mirror](https://gitee.com/perrylink/dsh-fund-research) · [dshfind](https://dshfind.com/plugins/PerryLink/dsh-fund-research) · [OpenSSF Scorecard](https://securityscorecards.dev/viewer/?uri=github.com/PerryLink/dsh-fund-research) · [DSH Market](https://dsh.market/) · [Plugin Guide](https://perrylink.github.io/dsh-plugin-guide/)
- Full catalog of all 99 PerryLink plugins: [Plugin Family](docs/family.md).

## Development & License

```sh
pnpm install
pnpm run typecheck && pnpm run typecheck:ci && pnpm run typecheck:checkout
pnpm test && pnpm run build && pnpm run verify:self-contained && pnpm run verify:artifacts
node scripts/check-readme-sync.mjs && node scripts/check-endpoints.mjs && pnpm pack
```

<!-- automd:footer -->
See [CONTRIBUTING](CONTRIBUTING.md), [SECURITY](SECURITY.md), [PRIVACY](PRIVACY.md), and [CHANGELOG](CHANGELOG.md). Licensed under [Apache-2.0](LICENSE).
<!-- /automd:footer -->
