# AGENTS.md

Standalone DeepSeek Harness plugin repository (`dsh-fund-research`). Development follows the dsh-plugin-guide skill and the official plugin contract; this file records repo-local decisions.

## Layout

- `src/index.ts` — function-plugin contract (`name`/`inject`/`Config`/`apply`; NO default export). Hard-injects `tools` and `storageDomain` (shipped profiles compose the storage stack via `dsh-base`; the bundle patch mounts only the plugin row); `jobs`/`skills`/`systemPrompt`/`dataQuality`/`workingDirectory`/`commands`/`settings`/`sessionProjections` are optional `ctx.get`/`ctx.inject` surfaces so leaner compositions still activate. Async `apply`: resolves config, opens the `dsh_fund_research` domain, builds the shared polite fetcher, registers five tools as effects, the `FundResearchService`, the `fundResearch` session projection, then the optional command registration, settings auto-form suppression, dormant prompt section, and bundled skill provider when those services are present.
- `src/config.ts` — Schemastery schema + explicit `resolveConfig` (no hidden `?? default` in run paths). `promptSection`, `offline`, and `styleQuotes` are volatile and resolved through live getters; all other tunables are ordinary validated fields. Bounds fail loud at mount.
- `src/model.ts` — the owned JSON model: `FundSnapshot` (raw + computed + provenance), `ReportManifest`, `TraceRow`. Exactly what gets sealed to disk and validated by the domain zod schema.
- `src/sources/eastmoney.ts` — polite collection (`PoliteFetcher`: shared pacing clock, timeout, exponential-backoff retries) and strict parsers (`pingzhongdata` JS block, F10 `jjcc` holdings, F10 `jjjl` manager page, push2 quotes with the configurable `push2delay` fallback host, and the Eastmoney `fund_search` suggestion API). Remote code is never evaluated; structural drift throws `SourceParseError` naming the source and field.
- `src/sources/snapshot.ts` — acquisition policy: offline reads (domain first, then newest on-disk version snapshot), TTL reuse, compute-on-collect, domain persistence.
- `src/metrics/*.ts` — the deterministic pure functions (performance decomposition, holdings penetration, style attribution, manager profile). No model arithmetic anywhere.
- `src/report.ts` — section assembly (gap-aware), the traceability appendix, and the versioned seal (`snapshot.json` before verification, then `report.md` + `charts/*.svg` + `manifest.json`).
- `src/headline.ts` — the structured `FundHeadline` used in canonical tool values and summary rows.
- `src/charts.ts` — deterministic SVG charts for NAV, drawdown, scale, asset allocation, and top holdings.
- `src/events.ts` — typed Cordis audit events (`fund-research/snapshot`, `fund-research/report`); never session events.
- `src/comparison.ts` / `src/portfolio.ts` — pure aligned-window comparison, common-holding aggregation, constant-weight portfolio NAV, and weighted top-10 exposure.
- `src/projection.ts` — bounded per-session `fundResearch` projection folded from `tool/call`/`tool/result` metadata; backs the right-sidebar report index.
- `src/reports.ts` / `src/service.ts` / `src/commands.ts` — read-only report/snapshot/headline lookups, the `fundResearch` service, and `/fund-research` commands.
- `src/verify-bridge.ts` — the frozen `dsh-data-quality` contract consumed via `ctx.get('dataQuality')` (local structural interface, never imported, never injected) plus the isomorphic `builtin-fallback` checker.
- `src/tools/*.ts` — `fund_snapshot`, `fund_research` (+ the `fund-report` background-job producer), `fund_search`, `fund_compare` (+ `fund-compare` background), `fund_portfolio` (+ `fund-portfolio` background), the shared background producer (`background.ts`), and the shared pipeline (`shared.ts`).
- `client.js` — plain-JS Web client (`window.__ModuleLoader__.load`): locale namespace, `tool.call.toolview` cards for all five tools, the `plugins.row.config` live settings page, and the `sidebar.right.pane.tab` report index; shipped as-is (node --check only, not bundled).
- `skills/fund-research/SKILL.md` — the methodology skill (口径定义、缺口处理、合规话术); computation stays in code.
- `scripts/` — `prepare.mjs` (build), `fix-dts.mjs`, `verify-self-contained.mjs`, `verify-artifacts.mjs`, `check-readme-sync.mjs` (five-language gate), `release.mjs` (bump + stamp + gate + commit + tag, never pushes), `changelog-section.mjs`.
- `test/` — vitest; REAL `Context`/`SessionStore`/`Session`/`ToolRuntime`/`LocalJobRegistry` and the REAL storage seam over an in-memory backend from the 0.3.0-rc.3 peers. The network is replaced only at the fetch boundary by saved real-response fixtures (`fixtures/`). `test/e2e.live.spec.ts` is an opt-in REAL-network E2E (`LIVE_E2E=1 pnpm run test:e2e`) that seals a report for 161725 and spot-checks five numbers against the snapshot and a second independent fetch. The suite has 243 passing tests plus one skipped live E2E.
- `fixtures/` — real collected payloads for fund 161725 (pingzhongdata block, F10 holdings/manager pages, per-stock quotes) plus real fund-search suggestion responses (`fund-search-161725.json`, `fund-search-baijiu.json`). `.tmp/` collector scripts refresh them.

## Hard rules applied here

- **Every report number traces to the sealed snapshot.** The appendix table maps report value ↔ snapshot JSON path ↔ verification verdict (`dsh-data-quality` when present, else `builtin-fallback`). Computed values live under `computed.*` in the sealed snapshot so the check is exact; anyone can recompute them from `raw.*` with the documented口径.
- **Gaps are declared, never filled.** A failed/degradable source adds a gap label; the section renders an explicit 数据缺口 declaration. No invented numbers.
- **Research only.** Every tool description and report carries 仅供研究、不构成投资建议; no trading, no predictions, no target prices.
- **No tunables hardcoded.** Base URLs, pacing, timeout, retries, TTL, risk-free rate, offline, report root are all validated `Config` fields (cordis.patch.yml comments + the five-language README table).
- **Audit events are typed Cordis events.** `fund-research/snapshot` and `fund-research/report` are emitted through `ctx.emit` in `src/events.ts`; listener exceptions are caught and logged as warnings and never change a tool outcome. The old session-event gate is removed. Do not re-introduce session event types without verifying the current host contract.
- **Client cards stay dependency-free.** `client.js` is plain browser JavaScript loaded by `window.__ModuleLoader__`, uses only host-provided React/locale/slots/services, has no build step, and must pass `node --check`. The settings page and report tab are optional contributions: they register through host-declared slots/services and must no-op when those surfaces are absent.
- **Session projection is bounded and pure.** `src/projection.ts` folds only this plugin's own tool call/result pairs, keeps at most 30 artifacts, and never writes the session log. The client view uses the `fundResearch` projection key; keep `summary: false` so it does not bloat session-list summaries.
- **Live settings only touch volatile fields.** The row settings page may write only `promptSection`, `offline`, and `styleQuotes`; ordinary fields remain in `cordis.patch.yml`. The plugin suppresses the generic settings form with `settings.configure({ auto: false })`.
- **Concurrent fresh runs must not overwrite each other.** Version directories are claimed with an atomic `mkdir` (not an existence check); `.run-state.json` read-modify-write updates use the cooperative lock and atomic rename in `src/run-state.ts`. Keep both when changing the pipeline.
- **Comparison/portfolio boundaries are explicit.** `fund_compare` aligns a common cutoff and window and declares per-fund failures; `fund_portfolio` refuses missing holdings instead of renormalizing. Portfolio NAV assumes constant weights with implicit interval rebalancing; holdings exposure is limited to published top-10 positions.
- **Local-trust execution boundary.** File writes use Node `fs` under the resolved report root and network reads use the host fetch implementation; do not describe the plugin as session-sandbox-mediated.
- **This plugin registers no waterfall listeners.** If one is ever added, allow/passthrough MUST call `next()`.
- **Cordis identity.** `@deepseek-ai/cordis` stays a peerDependency (+dev); scoped/unscoped mixing splits the identity.

## Checks

`pnpm run typecheck && pnpm run typecheck:ci && pnpm run typecheck:checkout && pnpm test && pnpm run build && pnpm run verify:self-contained && pnpm run verify:artifacts && node scripts/check-readme-sync.mjs && pnpm run check:lockfile && pnpm pack`

- `typecheck` resolves `@deepseek-ai/*` through the installed 0.3.0-rc.3 peers; `typecheck:ci` clears `skipLibCheck` and enables `verbatimModuleSyntax` against the published types; `typecheck:checkout` compiles against the local harness checkout's built types through `tsconfig.checkout.json` (the only ruler with `paths`). All three must stay green.
- oxlint discovers files only after `git init` (the parent checkout's `.oxlintrc.json` otherwise matches nothing here).
- `test/composition.spec.ts` drives `scripts/loader-runner.mjs` in a child process. `cordis-plugin-loader` 1.0.6 no longer makes `loader.await()` reject when a row's `apply` threw (`Entry._reload()` swallows the throw into `fiber._error` in the same turn it resolves `fiber.inertia`), so the runner re-awaits every `FAILED` row — `Fiber.await()` still rethrows the stored error — and rethrows the first failure. Without that walk the invalid-config negative is judged on the downstream symptom ("tool is missing from the tools registry") instead of the cause. The two reports are mutually exclusive — the rethrow precedes the registry check — and the suite asserts exactly that, so a symptom-only stderr fails. `DSH_LOADER_RUNNER_NO_RETHROW=1` disables the walk for re-measurement only.

## Release

`node scripts/release.mjs <x.y.z>` bumps package.json + `src/version.ts`, stamps the CHANGELOG `[Unreleased]` section, re-runs the full gate, and commits + tags (never pushes). `git push origin main --follow-tags` triggers `.github/workflows/release.yml`, which re-runs the gate, publishes to npm with provenance, and creates the GitHub Release from the stamped CHANGELOG section.

## Docs

- Five-language READMEs (`README.md`, `README-en.md`, `README-es.md`, `README-pt.md`, `README-hi.md`) — keep all five in sync; the English file is the source of truth. `scripts/check-readme-sync.mjs` (CI) enforces section structure and configuration-table keys.
- GitHub topics `dsh`, `dsh-plugin`, `deepseek-harness`, `cordis`, `fund-research`, `mutual-fund`, `investment-research`, `finance`, `research-report` (mirror `package.json` keywords).
- License is Apache-2.0 (`LICENSE` + the package.json `license` field). `THIRD_PARTY_NOTICES.md` documents the build-time dependencies.
