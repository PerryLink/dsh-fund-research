# Changelog

## [Unreleased]

## [0.6.7] - 2027-01-02

- Docs: standardize the 11-language READMEs, market docs, and documentation gate.
- Release: patch version bump.

## [0.6.6] - 2026-12-27

- Compatibility: support DeepSeek Harness `0.4.0-rc.1` and Node `>=24.9.0 <25 || >=26.13.1`.

## [0.6.5] - 2026-12-24

- Compatibility: align with DeepSeek Harness 0.4.0-alpha.1 (`dsh-v0.4.0-alpha.1`); refresh devDependencies/toolchain pins, append-only peer/engines clauses, and the five-language README verification stamps.

## [0.6.4] - 2026-12-23

- Maintenance release: sync the latest repository state, metadata and documentation.

## [0.6.3] - 2026-12-21

- Maintenance release: sync the latest repository state, metadata and documentation.

## [0.6.2] - 2026-12-20

- Add v2 modules, tests and main-entry wiring.

## [0.6.1] - 2026-12-18

- Compatibility: verify against DeepSeek Harness 0.3.0-rc.4 and refresh the README verification stamps; devDependencies/toolchain pins are aligned to 0.3.0-rc.4 (engines.dsh/peers only append >=0.3.0-0 <0.4.0-0 where the previous range did not already admit it).

## [0.6.0] - 2026-12-16

### Added

- **`fund_search`**: resolve a fund name, partial name, pinyin, or code through the public Eastmoney suggestion API, with non-fund suggestions filtered out and source SHA-256 recorded.
- **`fund_compare`**: compare 2–8 funds over one common aligned window (`1y` / `3y` / `all`), with aligned returns/volatility/max drawdown/Sharpe, top-10 common-holding overlap, per-fund failure isolation, and a sealed `compare/<version>/` directory containing full snapshot copies, `comparison.json`, `report.md`, and `manifest.json`.
- **`fund_portfolio`**: analyze a user-weighted 1–8 fund portfolio: aligned per-fund metrics, a constant-weight portfolio NAV series, weighted top-10 holding exposure, all-or-nothing input resolution, and a sealed `portfolio/<version>/` directory.
- **Structured headline + custom Web cards**: `FundHeadline` in canonical values and `presentationMeta` for all five tools; `client.js` registers a `tool.call.toolview` card for `fund_research`, `fund_snapshot`, `fund_search`, `fund_compare`, and `fund_portfolio`, with locale-aware labels and `dsh.client` manifest metadata.
- **Read-only service and command**: `ctx.fundResearch` (`listReports`, `latestSnapshot`, `latestHeadline`) and `/fund-research list|latest|headline`.
- **Typed Cordis events**: `fund-research/snapshot` and `fund-research/report` replace the old session-event audit attempts.
- **Report charts and previously unused data**: deterministic SVG charts for NAV, drawdown, scale, asset allocation, and top holdings under `charts/`; the report now surfaces source-published performance evaluation, scale/allocation history, manager tenures, and managed funds, all in the traceability appendix.
- **Background progress**: `fund_research` job progress lines are forwarded to the host job handle.
- **Background compare/portfolio**: `fund_compare` and `fund_portfolio` accept `background: true`, produce `fund-compare` / `fund-portfolio` jobs, fold their own pipeline progress into the host job handle, and declare job failures in the output.
- **Live settings**: `promptSection`, `offline`, and `styleQuotes` are volatile Config fields; the Web client adds a `plugins.row.config` page (`dsh-fund-research#dsh-fund-research`) with live switches, Save/Discard, and no-op behavior when the host has no settings/plugin-manager surface. The plugin suppresses the generic settings form via `settings.configure({ auto: false })`.
- **Session report index**: the host registers a bounded `fundResearch` session projection folded from this plugin's own tool/call/tool/result pairs; the Web client adds a right-sidebar `Fund reports` tab (`sidebar.right.pane.tab`) that lists session reports/comparisons/portfolios/snapshots and opens report/manifest files through the host file-resource address.
- **Working-directory resolution**: tools prefer the optional `ctx.workingDirectory` service (including late provisioning) before falling back to the session header or `process.cwd()`.

### Changed

- Upgraded the development/test baseline to DeepSeek Harness `0.3.0-rc.3` (Cordis `4.2.1`, Cordis loader/include `1.2.1`, Schemastery `3.20.1`), extended the compatibility matrix, and declared `dsh.client` in the package manifest.
- Optional `systemPrompt` and `skills` registrations now use `ctx.inject` and scoped effects instead of unstructured `ctx.get`/`ctx.effect` registration.
- `engines.dsh` and peer ranges remain the 0.2.2–0.3.x compatibility line; `dshWorkshop.compatibility.dshVersions` explicitly lists `0.3.0-rc.3`.
- `dsh.client.inject` now orders `@deepseek-ai/dsh-client-ui-plugin-manager` and `@deepseek-ai/dsh-client-ui-sidebar-right` for the optional settings page and report index.
- The opt-in prompt section is registered dormant when `promptSection` is false and its text follows the live volatile value, so the settings toggle applies without a profile reload.
- Fresh runs claim their version directory with an atomic `mkdir`; concurrent `.run-state.json` updates use a cooperative lock plus atomic rename instead of a bare read-modify-write.

### Fixed

- **Version source mismatch**: `src/version.ts` had remained at `0.4.24` while `package.json` was `0.5.13`; both are now `0.6.0`, and `scripts/check-version-sync.mjs` now checks `src/version.ts` (and requires the rc.3 compatibility entry).
- Folder resolution for tools now respects a late-provisioned session working directory instead of always using `process.cwd()`.

## [0.5.13] - 2026-12-15

### Fixed

- Security, correctness, documentation, and DSH 0.3.x compatibility fixes from the 2026-12-14 audit; peer dependencies aligned to the 0.3 line.

## [0.5.12] - 2026-12-13

### Changed

- Docs: the five-language README hero is now a **real tool-result-card screenshot** instead of an illustrative banner — `docs/assets/dsh-fund-research-tool-card-2026-12-13.png`, captured with Playwright from the live DeepSeek Harness `dsh-v0.3.0-rc.1` Web UI rendering a fixture session whose tool results are this plugin's genuine `fund_research` output (offline snapshot rebuilt from the repo's own fixtures/*-161725.* saved responses). Because this repository ships no `samples/quickstart`, the fixture input is the smallest legal input constructed from the tool schema/README and is flagged `input_constructed: true` in the spec. `capture.json` and `screenshots.json` record the capture as `real: true` together with the session fixture, generation command, selectors, assertions and sha256. README version lines synced to 0.5.12. Generated banner/flow/demo images stay in docs/assets. No code/API change.

## [0.5.11] - 2026-12-13

### Changed

- Image assets are now labelled as **Illustrative mockup** (frames rendered from real command output, not screenshots): README captions/alt text were corrected, and `capture.json`/`screenshots.json` record the illustrative flag. No code/API change.

## [0.5.10] - 2026-12-13

### Changed

- README language filenames switched from `README.<lang>.md` to `README-<lang>.md` so the npm package page selects `README.md` (npm takes the alphabetically last `README*` file). Five-language switch links, `package.json#files`, and packaging checks were updated accordingly. No code/API change.

## [0.5.9] - 2026-12-12

- Compatibility: verify against DeepSeek Harness 0.3.0-rc.1 and refresh the five-language README verification stamps; declared ranges are aligned to 0.3.0-rc.1 (engines.dsh/peers only gain >=0.3.0-0 <0.4.0-0 where the previous range did not already admit it).

## [0.5.8] - 2026-12-12

- Compatibility: verify against DeepSeek Harness 0.3.0-alpha.1 and refresh the five-language README verification stamps; declared ranges are aligned to 0.3.0-alpha.1 (engines.dsh/peers only gain >=0.3.0-0 <0.4.0-0 where the previous range did not already admit it).

### Changed

- **Systemic release hygiene.** `engines.dsh` is now the single tested range `>=0.2.2-0 <0.3.0` (three overlapping 0.2.x clauses collapsed into one) and `engines.node` follows the host: `^24.22.3 || >=26.13.1`. `compat.yml` matrix-tests DSH `0.2.2-rc.5` (npm latest) and `0.2.3-alpha.4` (npm alpha) on Node 24, and the READMEs' Node claim now matches `package.json`. Added `scripts/check-version-sync.mjs` (`check:version`) and `scripts/check-published.mjs` (`check:published`). Peer `@deepseek-ai/dsh-*` ranges are intentionally left as-is (the host only gates on `engines.dsh`).

### Fixed

- **The configured per-request timeout applies to real tool calls.** `PoliteFetcher` now combines the caller signal with `AbortSignal.timeout(timeoutMs)` via `AbortSignal.any`; `signal ?? timeout` silently disabled the 15s timeout whenever `exec.signal` was present (every tool call).
- **asOf wording matches what is actually truncated.** The overview, appendix, risk declaration, tool renderers, and five READMEs now say “only the NAV series is truncated; holdings/scale/published returns/manager remain collection-day snapshots” instead of claiming all data is cut at `asOfDate`.
- **Missing published profit-comparison values are no longer padded with 0.** `profitComparison.valuePct` is `number | null`; the report renders `N/A（数据源未给出）` and the benchmark builder skips the row instead of computing an inflated excess return.
- **Snapshot cache reuse is parameter-aware.** Domain/disk/TTL reuse now requires the stored `parameters.riskFreeRate` (and trading-day basis) to match the current config; a changed risk-free rate refetches online or fails loud offline.

## [0.5.3] - 2026-11-05

### Changed

- **Host 0.2.2 line support.** devDependencies move from 0.2.1-rc.2 to 0.2.2-rc.1, cordis to 4.1.0 / include 1.1.0 / loader 1.1.0, and schemastery to ~3.19.0 so a single copy resolves against `@deepseek-ai/dsh-llm` 0.2.2. `engines.dsh` appends `>=0.2.2-0 <0.3.0` (append-only) and `engines.node` becomes `^22.19.0 || >=24.9.0`.

### Fixed

- **Tool dispatch uses the 0.2.2 batch executor.** `ctx.tools.execute()` now takes `{ calls, signal }` with JSON-encoded `arguments` and settles `{ results }`; the native executor is mounted in the test harness because raw batch execution moved behind a pluggable executor in 0.2.2.
- **The harness mounts the projection registry the agent registry now injects**, and the in-memory KV unit implements `deleteRecords` from the 0.2.2 storage contract.
- Add `@deepseek-ai/dsh-package-manifest`: `@deepseek-ai/dsh-llm` 0.2.2's published types import it but its manifest does not declare it.

## [0.5.1] - 2026-10-24

### Fixed

- **Pin `zod` to 4.4.3 and ignore its dependabot bumps until the host packages align.** The npm-minor-patch group pulled `zod@4.6.7` alongside the host's `4.4.3`; the duplicated `ZodType` identity breaks `tsc`. The exact pin keeps one zod identity.

## [0.5.0] - 2026-10-23

### Changed

- **The fund-research system-prompt section is now opt-in and tool-scoped (issue #17).** The section was registered globally from the plugin's profile-root context, so every session in the profile received the “基金研究助手” persona, including unrelated work. `promptSection` now defaults to `false`; set it to `true` to restore the section. When enabled it is registered at order 1900 (tool-guidance band) with a render-time text that returns empty unless `fund_snapshot` / `fund_research` are visible in the assembling scope, and the copy no longer claims the assistant's identity. `true` remains deployment-wide for scopes that see the tools, including sessions that never call them; mount the row in a preset for per-session isolation. All five READMEs document the key and the opt-in semantics.

## [0.4.25] - 2026-10-18

### Changed

- Move `tsdown`/`typescript` (and `@types/react` where present) from runtime dependencies to devDependencies. Git installs still build: pnpm installs devDependencies for a git dependency and runs `prepare`; npm tarballs ship the built `lib/`. The runtime tree no longer carries the build chain.

## [0.4.24] - 2026-10-18

### Changed

- Docs: five READMEs name `dsh-v0.2.1-rc.2`; the `sections` lists include `benchmark` in every language; the limitation now states that `codes` is a multi-fund fan-out, not “one fund per call”.

## [0.4.23] - 2026-10-18

### Changed

- Add a 1280×720 hero and a 960×540, 4-second terminal GIF rendered from the test run; `screenshots.json` is an object array and `capture.json` records the command.

## [0.4.22] - 2026-10-18

### Changed

- Compatibility: `engines.dsh` -> `>=0.2.1-0 <0.3.0`; devDependencies to `0.2.1-rc.2`; add `@deepseek-ai/dsh-working-directory`; pin `zod` 4.4.3; `dshVersions` includes rc.2.

## [0.4.21] - 2026-10-18

### Fixed

- **`sections: ["benchmark"]` is accepted, and `code` + `codes` is a loud error.** The known-section set matched the old chapter list; it now derives from `ALL_SECTIONS` minus the appendix, so the documented benchmark chapter is selectable. Passing both fund arguments, or an empty `codes`, fails with a clear message instead of silently dropping `code`.

All notable changes to this project are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).


## [0.4.20] - 2026-10-10

### Changed

- The README now carries the terminal demo and an animated version of it: the same
  real run, shown assembling line by line. The static image stays as the primary
  one, because a crawler or an assistant can read a PNG and cannot read a GIF.

  Both frames are that plugin's own output — the card is generated by running its
  code over its own fixture, not drawn by hand.


## [0.4.19] - 2026-10-05

### Changed

- Correct the release date in the previous section, which was stamped with the literal string `undefined` by the release stamper. No content or behaviour change; the version is bumped only because npm will not republish an existing version.


## [Unreleased]

- Compatibility: declare DeepSeek Harness 0.2.3-alpha.4 support (>=0.2.3-0 <0.3.0-0 in engines.dsh and every @deepseek-ai/dsh-* peer range) and refresh README verification stamps.

## [0.5.7] - 2026-11-22

### Changed

- Marketplace display metadata: icon, localized title/description, author.

## [0.5.6] - 2026-11-22

- Compatibility: declare DeepSeek Harness 0.2.3-alpha.1 support (>=0.2.3-0 <0.3.0-0 in engines.dsh and every @deepseek-ai/dsh-* peer range) and refresh README verification stamps.

## [0.5.5] - 2026-11-18

## [0.4.18] - 2026-10-04

undefined

## [0.4.17] - 2026-10-04


### Changed

- Host pins move to `0.2.1-alpha.1`; re-verified against that host line. Every `@deepseek-ai/dsh-*` dev/test dependency now pins `0.2.1-alpha.1`, the `dshWorkshop.compatibility.dshVersions` timeline appends `0.2.1-alpha.1`, and the compatibility baseline in every README records the `dsh-v0.2.1-alpha.1` host. The declared host ranges (`engines.dsh` and the `peerDependencies` union) gain the `|| >=0.2.0-0 <0.3.0 || >=0.2.1-0 <0.3.0` clauses: the previous upper bound was `<0.2.0`, which under semver rejects every 0.2.x host, so the probe host itself was not installable. Nothing was narrowed — the `0.1.x` clauses are unchanged, in place and in order.

### Fixed

- The invalid-config composition regression (`test/composition.spec.ts`) now fails for the *real* reason again. `cordis-plugin-loader` 1.0.6 dropped the failure surface `loader.await()` had in 1.0.4: the old body collected each `entry._await()` outcome and rejected with the single failure (or an `AggregateError`), while 1.0.6 only polls `entry._initTask || entry.fiber?.inertia`. `Entry._reload()` resolves `fiber.inertia` in the same turn it swallows the throw into `fiber._error`, so a row whose `apply` threw — an out-of-bounds `requestIntervalMs` here — leaves nothing pending and `await()` resolves cleanly, which let the case be judged purely on the downstream symptom (`fund_snapshot` missing from the tools registry) instead of the cause. `scripts/loader-runner.mjs` now re-awaits every `FAILED` row through `Fiber.await()`, which still rethrows the stored error, and rethrows the first failure; `DSH_LOADER_RUNNER_NO_RETHROW=1` disables that walk for re-measurement only. `apply`, `Config`, and the runner's positive path are unchanged, and the suite additionally pins the causal chain: the rethrow happens before the registry check, so stderr must carry the real reason and must *not* carry the "tool is missing" symptom.

## [0.4.16] - 2026-09-25

### Changed

- Host pins move to `0.1.7-rc.2`; re-verified against that host line. Every `@deepseek-ai/dsh-*` dev/test dependency now pins `0.1.7-rc.2`, the `dshWorkshop.compatibility.dshVersions` timeline appends `0.1.7-rc.2`, and the compatibility baseline in every README records the `dsh-v0.1.7-rc.2` host. The declared host ranges (`engines.dsh` and the `peerDependencies` union) are deliberately **unchanged** — they already admit `0.1.7-rc.2`, and a range is what the manifest accepts, not what has been tested.

## [0.4.15] - 2026-09-24
### Changed

- Move the `@deepseek-ai/dsh-*` pins from `0.1.7-alpha.2` to `0.1.7-rc.1` and re-verify against that host line. `dshWorkshop.compatibility.dshVersions` records `0.1.7-rc.1` alongside the earlier lines, the five READMEs name `dsh-v0.1.7-rc.1`, and the compat workflow installs the `0.1.7-rc.1` host (`@deepseek-ai/dsh`, `dsh-base`, `dsh-headless`). The declared peer ranges and `engines.dsh` are deliberately **unchanged**: the existing four-clause union already admits `0.1.7-rc.1`, and the family convention keeps the declared range wider than the verified line. `0.1.7-rc.1` carries no plugin-facing seam change over `0.1.7-alpha.2` — the host's core packages differ only in their version fields — so no source or test expectation had to change.

## [0.4.14] - 2026-09-23

### Fixed

- The `ctx.jobs` rework on the `0.1.7` line took the whole suite down with it. The declaration build failed with `'output' does not exist in type 'JobOutcome'` and `'readOutput' does not exist in type 'JobHooks'`, and at runtime the registry threw `session "[object Object]" has no live agent (background job owner must be live)` because `JobSpec.owner` is now a `SessionId`, not the live `Agent`; that error was folded into the tool value, so 17 tests across seven spec files went red — including specs that never mention jobs. Both producers (the `fund-report` job in `src/tools/research.ts` and the `fund-review` job in `src/tools/shared.ts`) now pass `owner: <agent>.id`, matching the sibling producers already on this line, and their `run` feeds ONE `emit(line)` helper that writes to both producer faces: the ring through `JobHandle.append` (the `0.1.7` face) and the local progress array behind `readOutput` (the pre-`0.1.7` lines). `JobOutcome` literals carry `result` alongside the pre-`0.1.7` `output` with the same text, so the plugin stays off the host's types for this optional seam and a host on either line behaves identically. The two specs that asserted on a job read go through a new `readJobText(read)` harness helper that renders the `0.1.7` `chunks` plus the settled `result`; the asserted content is unchanged. No assertion was weakened, skipped or deleted.

### Changed

- Move the `@deepseek-ai/dsh-*` dev/test pins to `0.1.7-alpha.2`, and the `@deepseek-ai/cordis` / `@deepseek-ai/schemastery` dev carets to the versions that line declares, so the repo and the harness packages resolve one Schemastery copy.
- Every declared host range — `engines.dsh` and the six `peerDependencies` bands — gains the `|| >=0.1.7-0 <0.2.0` arm, so the bands now admit the `0.1.7` prerelease line. Under semver's prerelease rule a range whose only prerelease comparators sit on earlier version tuples cannot admit a later alpha, so the previous three-clause form excluded the very host this release targets. No existing arm was removed or narrowed.
- `dshWorkshop.compatibility.dshVersions` gains `0.1.7-alpha.2`, and all five READMEs name the verified line.
- A new `typecheck:checkout` ruler (`tsc -p tsconfig.checkout.json --noEmit`) compiles against the local harness checkout's built type faces alongside the published-face ruler.
- The compat workflow now installs the `0.1.7-alpha.2` host instead of `0.1.6-alpha.2`, so the scheduled end-to-end run exercises the line this package declares.

## [0.4.13] - 2026-09-19

### Added

- `pnpm run check:lockfile` (`scripts/check-lockfile-drift.mjs`) fails fast when `package.json` and `pnpm-lock.yaml` disagree; the probe is read-only and the documented checks chain runs it alongside the other gates.

### Changed

- The release workflow now publishes through **npm trusted publishing** (OIDC) instead of the long-lived `NPM_TOKEN` secret: `setup-node` no longer sets `registry-url` (its empty `_authToken` line made the registry answer 404 on PUT), npm is upgraded to >= 11.5.1 before publishing, and the "NPM_TOKEN is not set -> skip" guard is gone so a missing publisher cannot turn a release into a silent no-op.
## [0.4.12] - 2026-09-18

### Changed

- Remove the `ignorable`-envelope source-text probe from the audit gate. On the `0.1.6-alpha.2` line `Session.append`'s third parameter is a `SurfaceIntent` and exists only for surface-eligible event types, so the non-surface `fund-research/*` events cannot be stamped and are simply not appended (the tool results and the sealed snapshot/report remain the audit trail). A hard-rule comment plus a real-session test pin the removal so the marked append cannot be resurrected.
- Skip the bundled-skill provider registration when the plugin fiber was disposed while the optional `@deepseek-ai/dsh-skill-filesystem` import was in flight (A02): the registration is no longer attempted into a dead fiber, and a remount registers exactly one provider.
- Declare `dsh.manifestVersion: 1` and the canonical three-clause `engines.dsh` (G-3).

### Docs

- Re-anchor the five-language compatibility baseline to `dsh-v0.1.6-alpha.2` and state the audit-event gap explicitly.

## [0.4.11] - 2026-09-12

### Changed

- Rename the four translated READMEs to `README-<lang>.md`. npm selects the package-page readme as the first markdown file matching its `{README,README.*}` glob (`@npmcli/package-json`, publish path), and that glob order puts `README.<lang>.md` ahead of `README.md` — so npm was serving the Simplified-Chinese file for this package too (measured on 15/15 sampled packages of the family). The new names sit outside the glob, so the English source is served again. No content changed apart from the language-switcher link each translation holds to its siblings, and the repo readme gate still passes. Takes effect with the next release; an already-published version cannot gain a corrected readme retroactively.
- Pin the `@deepseek-ai/dsh-*` dev/test dependencies to the published `0.1.5-rc.2` line and record `0.1.5-rc.2` in `dshWorkshop.compatibility.dshVersions`; the monthly Compat workflow now runs against `0.1.5-rc.2`. The peer range `>=0.1.2-rc.1 <0.2.0 || >=0.1.5-alpha.1 <0.2.0` is unchanged, so no supported host line is dropped.

### Fixed

- The release workflow claimed provenance but never passed the flag: it runs `npm publish --access public`, and npm only attests a token-based publish when `--provenance` is given explicitly. The publish step is now `npm publish --access public --provenance`, matching `dsh-github` and `dsh-plugin-guide`. Takes effect from the next release; an already-published version cannot gain attestations retroactively.
## [0.4.10] - 2026-09-10

### Fixed

- The monthly **Endpoint liveness** workflow never probed anything: `actions/setup-node@v5`
  auto-enables package-manager caching from `package.json#packageManager` (pnpm here), so the
  step failed with `Unable to locate executable file: pnpm` and the probe step was skipped on
  every scheduled run (observed on the 2026-09-01 run). The job only runs `node`, so the
  automatic cache is now disabled with `package-manager-cache: false` instead of installing a
  package manager it does not use.
- The liveness probe now sends the same browser identity and per-endpoint `Referer` the
  collector sends (`COLLECTOR_HEADERS` in `src/sources/eastmoney.ts`). The F10 archive
  endpoints answer `404` to a bare request and `200` to a browser-identified one, so the
  probe previously reported a false outage for `f10-holdings`. Verified locally: 4/4
  endpoints ALIVE (was 3/4).

## [0.4.9] - 2026-09-10

### Changed

- Pin the `@deepseek-ai/dsh-*` dev/test dependencies to the published `0.1.5-rc.1` line and record `0.1.5-rc.1` in `dshWorkshop.compatibility.dshVersions`; the monthly Compat workflow now runs against `0.1.5-rc.1`. The peer range `>=0.1.2-rc.1 <0.2.0 || >=0.1.5-alpha.1 <0.2.0` is unchanged, so no supported host line is dropped.

### Docs

- Refresh the five-language README compatibility baseline to `dsh-v0.1.5-rc.1` (verified 2026-09-10).

## [0.4.8] - 2026-09-09

### Fixed

- Adapt the test harness to the 0.1.5 `Inbox` interface: `@deepseek-ai/dsh-agent` no longer exports a constructible `Inbox` class (the concrete inbox is loop-internal since `0.1.5-alpha.1`), so `test/harness.ts` now builds the official agent-loop-testkit stub shape (empty `nextTurn`/`nextStep` plus mutation methods that throw) instead of `new Inbox(session, …)`, and the new `test/harness.spec.ts` pins that contract. This unblocks the 39 failing tests and both typecheck gates; no runtime behavior change.

### Changed

- Pin the verified baseline to dsh `0.1.5-alpha.1`: devDependencies resolve the `0.1.5-alpha.1` peers, the six `@deepseek-ai/dsh-*` peer ranges accept both lines (`>=0.1.2-rc.1 <0.2.0 || >=0.1.5-alpha.1 <0.2.0`), and `dshWorkshop.compatibility.dshVersions` declares both `0.1.2-rc.1` and `0.1.5-alpha.1`.
- Point the Compat workflow (`dsh` / `dsh-base` / `dsh-headless`) and the CI typecheck step name at the `0.1.5-alpha.1` baseline; source-level support for the `0.1.2-rc.1` line is unchanged.
- Keep the audit gate in `src/events.ts` as-is and correct its documentation instead: from `0.1.2-alpha.1` on (including `0.1.5-alpha.1`), `KNOWN_SESSION_EVENT_TYPES` is a build-generated in-repo catalog that excludes out-of-repo events and `Session.append` takes no `ignorable` envelope, so both gate branches are unreachable and no session event is appended. Appending unconditionally would make `0.1.5`+ readers refuse the stored log, so the tool results and sealed artifacts stay the audit trail.

### Docs

- Refresh the five-language READMEs and `AGENTS.md`: the compatibility row now names `dsh-v0.1.5-alpha.1` (verified 2026-09-09, with the profile smoke left to the monthly Compat workflow), the harness-peer wording points at the `0.1.5-alpha.1` devDeps, the test count reflects the current suite (176), and the session-audit wording states the host-dependent behavior above.

## [0.4.7] - 2026-09-08

### Docs

- Repair GBK mojibake in the package.json description (the U+95B3 U+003F marker pair restored to the em dash of the clean 0.4.0 text) and translate the leftover Chinese data-gap term in the EN/ES/PT/HI READMEs; no behavior change.

## [0.4.6] - 2026-09-07

### Docs

- Fix the DSH plugin badge URL: shields.io rejects the four-segment static badge form with "404 badge not found"; the label now uses the documented double-dash form (`dsh--plugin`), rendering identically; no behavior change.

## [0.4.5] - 2026-09-07

### Fixed

- Align the `@deepseek-ai/dsh-*` peer ranges to `>=0.1.2-rc.1 <0.2.0`: the older `>=0.1.0-rc.8 <0.2.0` band resolved to only the `0.1.0-rc.8` prerelease under registry-driven resolution and broke fresh tarball installs; no behavior change.

### Docs

- Refresh the five-language README support-version wording: the verified GitHub tag `dsh-v0.1.3-alpha.1` now leads the compatibility claim, while npm `0.1.2-rc.1` stays the published dependency-pin line (peers `>=0.1.2-rc.1 <0.2.0`); no behavior change.


## [0.4.4] - 2026-09-04

### Fixed

- Remove the `storage` / `storage-json` / `storage-domain` rows from the bundle patch: the shipped profiles compose that stack through `dsh-base`, so the inserted rows collided with the same ids and made the profile refuse to boot (`duplicate loader entry id: storage`). The patch now mounts only the plugin row; bare profiles compose the storage stack themselves.

## [0.4.3] - 2026-09-04

### Changed

- Align the devDependency pins to the published dsh `0.1.2-rc.1` line, refresh `dshWorkshop.dshVersions` and the five-language README version strings, point the compat workflow probes at `0.1.2-rc.1`, and re-verify the adaptation claims; no behavior change.

## [0.4.2] - 2026-09-02

### Changed

- Align the devDependency pins to the published dsh 0.1.2-alpha.5 line and re-verify the adaptation claims; no behavior change.

## [0.4.1] - 2026-09-01

### Changed

- Upgrade the `@deepseek-ai/dsh-*` dev dependencies from `0.1.2-alpha.2` to `0.1.2-alpha.3` (peer ranges stay `>=0.1.0-rc.8 <0.2.0`), align the `@deepseek-ai/cordis` / `@deepseek-ai/schemastery` carets to `^4.0.2` / `^3.18.2`, and refresh `dshWorkshop.compatibility.dshVersions` and the five-language README version strings to `0.1.2-alpha.3`.

## [0.4.0] - 2026-08-30

### Changed

- The `fund-research/snapshot` / `fund-research/report` audit appends now ride an adaptive gate: hosts that know the vocabulary append plainly, hosts with the `ignorable` envelope append with the marker, and envelope-less hosts (`0.1.0-rc.6`–`0.1.0-rc.8`, `0.1.1-rc.2`, and `0.1.2-alpha.1`, which removed the envelope and fails closed on unknown types at read) get no append — their tool results and sealed artifacts remain the reconstructable audit trail. This prevents polluting session logs with unknown event types on 0.1.2-alpha.1 and later.

### Fixed

- Tests no longer import the `CallId` brand from `@deepseek-ai/dsh-llm` (renamed to `ToolCallId` on host master): the call-id brand is now derived from the `dsh-tools` execution contract, staying green on both the published rc line and the 0.1.2-alpha.1 checkout.

## [0.3.0] - 2026-08-26

### Added

- Benchmark and peer-rank comparison section: the research report benchmarks the fund and ranks it against peer funds.

### Fixed

- Retry teardown `rm` to close the async review-job append race (ENOTEMPTY on Linux).

## [0.2.0] - 2026-08-23

### Added

- asOf-date cutoff: `fund_research` and `fund_snapshot` accept an optional `asOfDate` (ISO `YYYY-MM-DD`); data strictly after the cutoff is excluded (the NAV series is truncated before computation), the snapshot and report carry the asOf semantics, invalid or future dates fail loudly, and cached-snapshot TTL reuse stays consistent with the cutoff.
- Checkpoint resume: the `fund-report` pipeline records stage progress (snapshot/report, timestamps, input fingerprint) in `<reportRoot>/.run-state.json`; `resume: true` continues from the first incomplete stage, reusing the sealed artifacts of completed stages, and rejects a fingerprint mismatch loudly.
- Data-source discovery record: every acquisition seals a code-generated `sources-discovery.json` (endpoint roster, primary/fallback resolution, per-source coverage and gaps, degradation reasons) and folds it into the report appendix as the 数据源与缺口声明 section.
- Multi-fund fan-out: `fund_research` accepts a `codes` array (single `code` stays compatible); each fund runs the pipeline independently with per-fund failure isolation and a summary card (code/asOf/seal hash/verdicts/failure reason), sharing one polite fetcher and the storage-domain cache per call.
- Long-term tracking ledger: every successful seal appends a deterministic line to `<reportRoot>/.tracking.jsonl` (code/asOf/snapshot+quotes+report hashes/record time + comparison facts); `includeComparison: true` renders a deterministic 与上次对比 section (NAV range/scale/top holdings) with a gap declaration when no prior record exists.
- Read-only review stage: after sealing, the pipeline schedules a `fund-review` job (via `ctx.jobs`) that reviews the sealed artifacts (gap-declaration completeness, traceability-table consistency, disclaimer) and writes `review-note.md`; with no jobs service it skips gracefully and records `review: skipped(jobs unavailable)` in run-state.
- Methodology-skill trigger expansion: the `fund-research` skill description/whenToUse and a new capability section cover asOf/resume/multi-fund/tracking-comparison/review.
- Per-source metadata quality signals: `SourcesDiscovery` now carries deterministic per-source quality (`requested`/`succeeded`/`fieldsPresent`/`parseWarnings`/`degraded`) derived from collection facts (quote coverage, parse soft-degradation), rendered in the 数据源与缺口声明 appendix and surfaced in both tool values so downstream can downweight (never hard-filter) low-quality sources.
- Minimal walk-forward stability summary: `fund_research` gains `includeWalkForward` (default false) — a deterministic rolling-window summary (window count, return/Sharpe sign persistence, mean/std) over the NAV series, rendered as 样本外稳定性摘要 with an explicit statistical-description-only disclaimer; an insufficient series is declared a gap.

### Deviations

Documented items intentionally not implemented across these batches:

- (a) **Local SQLite accumulation cache** — the existing storage-domain TTL cache plus the on-disk snapshot fallback already cover reuse without a new dependency.
- (b) **AKShare second data source** — requires a Python sidecar / external process, which breaks this repository's zero-dependency plugin contract.
- (c) **Bull/bear debate multi-agent review** — model orchestration contradicts this repository's "computation stays in code" principle; the deterministic `review-note.md` stage is the substitute.
- (d) **Desktop notifications** — DeepSeek Harness exposes no cross-platform notification seam to depend on directly.

## [0.1.4] - 2026-08-23

### Added

- Real Loader composition suite (C3): `test/composition.spec.ts` + `scripts/loader-runner.mjs` mount the plugin through the real `@deepseek-ai/cordis-plugin-loader` Loader over a cordis.yml (real harness services + the real storage seam + the built `lib/index.js` entry), assert both tools through the authoritative registry, and prove an out-of-bounds `requestIntervalMs` fails loud at load.
- Tool-contract assertions (U2): compiled JSON-schema projection, canonical value, and rendered content blocks asserted together for both `fund_snapshot` and `fund_research`.
- Adversarial HTTP fixtures (U5/U6): `PoliteFetcher` fail-closed coverage for 401/404/429 statuses and a timeout-signal hang, plus `collectFund` loud aborts for a malformed 200 core body and a 404 core response.
- Config negatives (U4): out-of-bounds and non-integer `requestIntervalMs`/`timeoutMs`/`retries` values fail loud.
- Endpoint liveness (M3): `scripts/check-endpoints.mjs` probes the four public Tiantian Fund / Eastmoney endpoints (401/403/405/5xx = alive; 404/410/DNS/TLS/timeout = fail) and `.github/workflows/check-endpoints.yml` runs it monthly and on demand.

## [0.1.3] - 2026-08-22

### Changed

- Upgrade the `@deepseek-ai/dsh-*` peer family from `0.1.0-rc.8` to `0.1.1-rc.2`: devDependencies pin `0.1.1-rc.2`, `dshWorkshop.compatibility.dshVersions` advertises `0.1.1-rc.2`, and the compat workflow, five-language READMEs, AGENTS.md, and THIRD_PARTY_NOTICES reference the rc.2 peers. All gates (typecheck, typecheck:ci, test, coverage, lint, build, verify:self-contained, verify:artifacts, readme-sync, pack) stay green against the published rc.2 peers, and the plugin mounts and answers a headless task in a scratch profile over rc.2 (`dsh-base` + `dsh-headless` + this plugin).

## [0.1.2] - 2026-08-21

### Changed

- Upgrade the `@deepseek-ai/dsh-*` peer family from `0.1.0-rc.6` to `0.1.0-rc.8`: devDependencies pin `0.1.0-rc.8`, peerDependencies widen to `>=0.1.0-rc.8 <0.2.0` (storage stack, session, tools, skill, agent, jobs, llm, system-prompt). All gates (typecheck, typecheck:ci, test, coverage, lint, build, verify:self-contained, verify:artifacts, readme-sync, pack) stay green against the published rc.8 peers, and the plugin mounts and answers a headless task in a scratch profile over rc.8 (`dsh-base` + `dsh-headless` + this plugin).

## [0.1.1] - 2026-08-19

### Added

- Quote resilience: per-stock valuation fetches fall back to Eastmoney's own delayed-quote host (`quoteFallbackBaseUrl`, default `push2delay.eastmoney.com`) when the primary push2 host fails; per-stock gaps stay loud and declared.
- Opt-in live end-to-end suite (`pnpm run test:e2e`, gated by `LIVE_E2E=1`): seals a real network report for 161725 and spot-checks five key numbers against the sealed snapshot and a second independent fetch of the same endpoints.
- Community engineering: issue forms (`bug_report.yml`, `feature_request.yml`), a PR checklist template, and npm/CI badges across the five-language READMEs.

## [0.1.0] - 2026-08-19

### Added

- First release: deterministic research reports for Chinese public mutual funds. Public data collection from Tiantian Fund / Eastmoney endpoints (pingzhongdata JS block, F10 holdings and manager pages, per-stock valuation quotes) with polite pacing, per-source SHA-256 provenance, and loud failure on structural drift.
- `fund_snapshot` tool: a light snapshot card (latest NAV, published stage returns, scale, manager, top-3 holdings) sealed with its source snapshot into the fund's day directory.
- `fund_research` tool: the full pipeline (acquire → compute → assemble → verify → seal) producing a versioned Markdown report (`fund-reports/{code}/{YYYYMMDD-HHmmss}/report.md` + `manifest.json` + `snapshot.json`) whose appendix maps every key number to a snapshot JSON path and a verification verdict. `background: true` runs the pipeline as a `fund-report` background job over `ctx.jobs`.
- Deterministic metrics as pure functions: performance decomposition (period/annualized return, volatility, max drawdown, Sharpe), holdings penetration (top-N concentration, HHI, industry distribution, quarter-over-quarter comparison), simplified size-value style attribution, and manager profile.
- Citation verification against the sealed snapshot through the optional `dsh-data-quality` service (`ctx.get('dataQuality')`, never injected) with an isomorphic built-in fallback (`builtin-fallback`).
- Offline mode (`offline: true` or the `offline` tool argument): the snapshot layer is read from the storage domain or the newest on-disk version snapshot; zero outbound requests.
- `fund-research/snapshot` and `fund-research/report` session audit events; a short compliance prompt section; and the bundled `fund-research` methodology skill (registered when the skills service is present).
- Fail-loud Schemastery config, five-language READMEs, and real `Context`/`Session`/`ToolRuntime`/`JobRegistry` vitest coverage against the 0.1.0-rc.6 peers.
