/**
 * `dsh-fund-research` — deterministic research reports for Chinese public
 * mutual funds. Collects public data from Tiantian Fund / Eastmoney endpoints
 * (polite, keyed-off, no login), computes manager profile / holdings
 * penetration / simplified style attribution / performance decomposition as
 * pure functions, verifies every key report number against the sealed source
 * snapshot (via the optional `dsh-data-quality` service or the built-in
 * fallback), and seals versioned Markdown reports with a traceability table
 * under the workspace report root. Research only — no trading, no investment
 * advice.
 *
 * Function plugin — no default export (the Loader unwraps
 * `exports.default ?? exports`, and a stray default would discard
 * `name`/`inject`/`Config`/`apply`).
 * @module dsh-fund-research
 */
import type { Context } from '@deepseek-ai/cordis';
import { Config } from './config.js';
export declare const name = "dsh-fund-research";
/**
 * Hard services: the tool registry and the durable snapshot domain (shipped
 * profiles compose the storage stack via `dsh-base`; the bundle patch mounts
 * only this plugin row). `jobs`, `skills`, `systemPrompt`, and `dataQuality`
 * stay optional `ctx.get` lookups so the plugin still activates in leaner
 * compositions.
 */
export declare const inject: string[];
export { Config, resolveConfig } from './config.js';
export type { ResolvedConfig } from './config.js';
export { VERSION } from './version.js';
export * from './model.js';
export { fundResearchDomainSpec, fundSnapshotSchema, snapshotRecordSchema } from './store.js';
export type { SnapshotRecord } from './store.js';
export { SNAPSHOT_EVENT, REPORT_EVENT, emitAuditEvent } from './events.js';
export type { SnapshotAuditData, ReportAuditData, FundResearchAuditEvent } from './events.js';
export { PoliteFetcher, SourceFetchError, SourceParseError, extractVar, parsePingzhongdata, parseHoldingsPage, parseManagerPage, parseQuote, parseSearchPage, searchUrl, sha256Of, secidOf, sourceUrls, quoteUrl, collectFund, COLLECTOR_HEADERS } from './sources/eastmoney.js';
export type { FetchPolicy, SourceUrls, CollectedSources } from './sources/eastmoney.js';
export type { FundSearchHit } from './sources/eastmoney.js';
export { acquireSnapshot, applyAsOfCutoff, computeMetrics, computationParameters, parseAsOfDate, readDiskSnapshot, readDomainSnapshot, storeSnapshot, OfflineGapError } from './sources/snapshot.js';
export type { SnapshotStore, AcquireOptions, AcquireResult } from './sources/snapshot.js';
export { buildSourcesDiscovery, renderSourcesDiscoverySection, sourceQualityOf, SOURCES_DISCOVERY_SCHEMA } from './discovery.js';
export type { SourcesDiscovery, SourceEndpointRecord, QuoteDiscoveryFacts, SourceQuality, SourceQualityEntry } from './discovery.js';
export { renderWalkForwardSection, walkForwardSummary, WALK_FORWARD_WINDOW_DAYS } from './walkforward.js';
export type { WalkForwardSummary } from './walkforward.js';
export { PIPELINE_STAGES, RUN_STATE_SCHEMA, newRunState, readRunStateMap, writeRunStateMap, markStageDone, runFingerprint, runStatePath, ResumeFingerprintMismatchError } from './run-state.js';
export type { RunState, RunStateMap, PipelineStage, StageRecord, ReportStageFacts, RunFingerprintInput } from './run-state.js';
export { TRACKING_LINE_SCHEMA, appendTrackingRecord, buildTrackingRecord, comparisonFactsOf, readTracking, renderComparisonSection, trackingPath } from './tracking.js';
export type { TrackingRecord, TrackingComparisonFacts } from './tracking.js';
export { FUND_REVIEW_JOB_KIND, reviewSealedReport, renderReviewNote } from './review.js';
export type { ReviewChecks } from './review.js';
export { windowMetrics, decomposePerformance, dateOf, round4, TRADING_DAYS_PER_YEAR, CALENDAR_DAYS_PER_YEAR, STANDARD_WINDOWS } from './metrics/performance.js';
export { holdingsMetrics, BUILTIN_INDUSTRY_MAP, UNMAPPED_INDUSTRY } from './metrics/holdings.js';
export { styleMetrics, sizeBandOf, valueBandOf, SIZE_BANDS, VALUE_BANDS, YI_YUAN } from './metrics/style.js';
export { managerMetrics } from './metrics/manager.js';
export { benchmarkMetrics } from './metrics/benchmark.js';
export { buildBody, assembleAppendix, sealSnapshot, sealReport, versionStamp, ALL_SECTIONS, DISCLAIMER, DRAFT_WATERMARK, AI_ASSISTED_NOTICE, applyDraftWatermark } from './report.js';
export type { SectionId, BuiltSection, ReportBody, SealOptions, SealResult } from './report.js';
export { builtinVerifyCitations, verifyCitations, resolvePath } from './verify-bridge.js';
export type { CitationCheckRequest, CitationCheckResult, DataQualityLike, VerifyOutcome } from './verify-bridge.js';
export { buildSnapshotTool } from './tools/snapshot.js';
export type { SnapshotCardValue } from './tools/snapshot.js';
export { buildResearchTool, FUND_REPORT_JOB_KIND } from './tools/research.js';
export type { ResearchValue, BackgroundValue, SummaryValue } from './tools/research.js';
export { buildSearchTool } from './tools/search.js';
export type { FundSearchValue } from './tools/search.js';
export { buildCompareTool, FUND_COMPARE_JOB_KIND } from './tools/compare.js';
export type { FundCompareValue, FundCompareValueFund } from './tools/compare.js';
export { buildPortfolioTool, FUND_PORTFOLIO_JOB_KIND } from './tools/portfolio.js';
export type { FundPortfolioValue, FundPortfolioValueFund } from './tools/portfolio.js';
export { compareSnapshots, COMPARISON_WINDOWS } from './comparison.js';
export type { ComparisonResult, ComparisonFundRow, ComparisonWindow, ComparisonWindowSpec, ComparisonWindowKey, CommonHolding } from './comparison.js';
export { analyzePortfolio } from './portfolio.js';
export type { PortfolioResult, PortfolioFundInput, PortfolioExposure } from './portfolio.js';
export { runResearch, runResearchFanOut, runSnapshotCard, renderSnapshotCard, assertFundCode, workspaceOf, resolveWorkspaceOf, reportRootOf } from './tools/shared.js';
export type { ToolDeps, ResearchRun, ResearchOptions, SnapshotCardRun, FundRunSummaryEntry } from './tools/shared.js';
export { headlineOf } from './headline.js';
export type { FundHeadline, HeadlineWindow, HeadlineHolding, HeadlineDistributionRow, HeadlineBenchmarkRow, HeadlineNavPoint } from './headline.js';
export { FundResearchService } from './service.js';
export type { FundReportSummary } from './reports.js';
export { NAV_BASIS_ADJUSTED, evaluateNavIntegrity, mapWithConcurrencyLimit } from './nav-integrity.js';
export type { NavBasis, NavIntegrityMeta, ConcurrencyOptions } from './nav-integrity.js';
/**
 * Mount the plugin: resolve config (fail loud), open the snapshot domain,
 * register the five tools, the read-only service, optional commands, a short
 * prompt section, and the bundled methodology skill. With `enabled: false`
 * nothing registers and the plugin stays inert.
 * @param ctx - the plugin context (host).
 * @param config - raw plugin config.
 */
export declare function apply(ctx: Context, config?: Config): Promise<void>;
//# sourceMappingURL=index.d.ts.map