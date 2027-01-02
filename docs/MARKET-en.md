# Fund Research (`dsh-fund-research`)

**Enter a 6-digit Chinese mutual fund code and get a sealed research report where every key number traces back to its source snapshot and missing data is declared explicitly.**

## What Problem It Solves

- **Zero LLM arithmetic drift**: Returns, volatility, max drawdown, Sharpe ratio, holdings concentration, and style buckets are computed deterministically in code.
- **Per-number traceability**: Before sealing, every key metric is checked against `snapshot.json`, producing a versioned report directory with SHA-256 hashes and a per-number traceability appendix without overwriting prior runs.
- **Explicit data gaps**: When an upstream public endpoint degrades or omits fields, affected sections explicitly report data gaps instead of fabricating numbers.

## Core Tools & UI

- `fund_research`: Seals a full Markdown research report (single `code` or isolated multi-fund `codes`) with SVG charts, `asOfDate` cutoff, `resume`, `includeComparison`, `includeWalkForward`, and `background`.
- `fund_snapshot`: Seals a lightweight snapshot card (NAV, returns, scale, manager, top 3 holdings).
- `fund_search`: Searches Chinese public mutual funds by name, pinyin, or code.
- `fund_compare`: Aligns 2–8 funds on a shared cutoff date and aggregates top-10 common holdings.
- `fund_portfolio`: Computes constant-weight portfolio NAV and weighted top-10 exposure for 1–8 funds.
- `/fund-research` & Web UI: Right-sidebar report index, 5 tool-result cards, and live volatile settings (`promptSection`, `offline`, `styleQuotes`).

## Quick Install

```sh
dsh plugin --profile web add dsh-fund-research
```

Restart the profile, then ask the agent:

> Run fund_research for fund 161725 and output traceable metrics with explicit gap declarations.

## Security Boundaries & Limitations

- **Research-only scope**: Computes deterministic metrics over publicly disclosed mutual fund data only. Provides **no investment advice, return forecasts, or trading execution**.
- **Local permissions & network**: Writes only under `reportRoot` and the `dsh_fund_research` storage domain; politely fetches keyless public Eastmoney / Tiantian Fund endpoints (1000ms interval + 12h cache TTL), with zero outbound traffic when `offline: true`; never executes remote JavaScript.
- **Known limitations**: Holdings reflect quarterly disclosures; style attribution uses fixed market-cap and PE buckets; `asOfDate` truncates NAV history while holdings/scale/manager reflect collection-day snapshots.
