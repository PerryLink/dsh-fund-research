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
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { existsSync } from 'node:fs';
import { resolveConfig } from "./config.js";
import { PoliteFetcher } from "./sources/eastmoney.js";
import { fundResearchDomainSpec } from "./store.js";
import { buildSnapshotTool } from "./tools/snapshot.js";
import { buildResearchTool } from "./tools/research.js";
import { buildSearchTool } from "./tools/search.js";
import { buildCompareTool } from "./tools/compare.js";
import { buildPortfolioTool } from "./tools/portfolio.js";
import { fundResearchProjectionDefinition } from "./projection.js";
import { VERSION } from "./version.js";
import { registerFundResearchCommand } from "./commands.js";
import { FundResearchService } from "./service.js";
export const name = 'dsh-fund-research';
/**
 * Hard services: the tool registry and the durable snapshot domain (shipped
 * profiles compose the storage stack via `dsh-base`; the bundle patch mounts
 * only this plugin row). `jobs`, `skills`, `systemPrompt`, and `dataQuality`
 * stay optional `ctx.get` lookups so the plugin still activates in leaner
 * compositions.
 */
export const inject = ['tools', 'storageDomain'];
export { Config, resolveConfig } from "./config.js";
export { VERSION } from "./version.js";
export * from "./model.js";
export { fundResearchDomainSpec, fundSnapshotSchema, snapshotRecordSchema } from "./store.js";
export { SNAPSHOT_EVENT, REPORT_EVENT, emitAuditEvent } from "./events.js";
export { PoliteFetcher, SourceFetchError, SourceParseError, extractVar, parsePingzhongdata, parseHoldingsPage, parseManagerPage, parseQuote, parseSearchPage, searchUrl, sha256Of, secidOf, sourceUrls, quoteUrl, collectFund, COLLECTOR_HEADERS } from "./sources/eastmoney.js";
export { acquireSnapshot, applyAsOfCutoff, computeMetrics, computationParameters, parseAsOfDate, readDiskSnapshot, readDomainSnapshot, storeSnapshot, OfflineGapError } from "./sources/snapshot.js";
export { buildSourcesDiscovery, renderSourcesDiscoverySection, sourceQualityOf, SOURCES_DISCOVERY_SCHEMA } from "./discovery.js";
export { renderWalkForwardSection, walkForwardSummary, WALK_FORWARD_WINDOW_DAYS } from "./walkforward.js";
export { PIPELINE_STAGES, RUN_STATE_SCHEMA, newRunState, readRunStateMap, writeRunStateMap, markStageDone, runFingerprint, runStatePath, ResumeFingerprintMismatchError } from "./run-state.js";
export { TRACKING_LINE_SCHEMA, appendTrackingRecord, buildTrackingRecord, comparisonFactsOf, readTracking, renderComparisonSection, trackingPath } from "./tracking.js";
export { FUND_REVIEW_JOB_KIND, reviewSealedReport, renderReviewNote } from "./review.js";
export { windowMetrics, decomposePerformance, dateOf, round4, TRADING_DAYS_PER_YEAR, CALENDAR_DAYS_PER_YEAR, STANDARD_WINDOWS } from "./metrics/performance.js";
export { holdingsMetrics, BUILTIN_INDUSTRY_MAP, UNMAPPED_INDUSTRY } from "./metrics/holdings.js";
export { styleMetrics, sizeBandOf, valueBandOf, SIZE_BANDS, VALUE_BANDS, YI_YUAN } from "./metrics/style.js";
export { managerMetrics } from "./metrics/manager.js";
export { benchmarkMetrics } from "./metrics/benchmark.js";
export { buildBody, assembleAppendix, sealSnapshot, sealReport, versionStamp, ALL_SECTIONS, DISCLAIMER, DRAFT_WATERMARK, AI_ASSISTED_NOTICE, applyDraftWatermark } from "./report.js";
export { builtinVerifyCitations, verifyCitations, resolvePath } from "./verify-bridge.js";
export { buildSnapshotTool } from "./tools/snapshot.js";
export { buildResearchTool, FUND_REPORT_JOB_KIND } from "./tools/research.js";
export { buildSearchTool } from "./tools/search.js";
export { buildCompareTool, FUND_COMPARE_JOB_KIND } from "./tools/compare.js";
export { buildPortfolioTool, FUND_PORTFOLIO_JOB_KIND } from "./tools/portfolio.js";
export { compareSnapshots, COMPARISON_WINDOWS } from "./comparison.js";
export { analyzePortfolio } from "./portfolio.js";
export { runResearch, runResearchFanOut, runSnapshotCard, renderSnapshotCard, assertFundCode, workspaceOf, resolveWorkspaceOf, reportRootOf } from "./tools/shared.js";
export { headlineOf } from "./headline.js";
export { FundResearchService } from "./service.js";
export { NAV_BASIS_ADJUSTED, evaluateNavIntegrity, mapWithConcurrencyLimit } from "./nav-integrity.js";
/** Directory of this module: `src/` under tsx, `lib/` when built. */
const MODULE_DIR = dirname(fileURLToPath(import.meta.url));
/** The bundled skill root (`skills/` sits beside `src/` and `lib/`). */
function bundledSkillsRoot() {
    const candidate = join(MODULE_DIR, '..', 'skills');
    return existsSync(join(candidate, 'fund-research', 'SKILL.md')) ? candidate : undefined;
}
/**
 * Mount the plugin: resolve config (fail loud), open the snapshot domain,
 * register the five tools, the read-only service, optional commands, a short
 * prompt section, and the bundled methodology skill. With `enabled: false`
 * nothing registers and the plugin stays inert.
 * @param ctx - the plugin context (host).
 * @param config - raw plugin config.
 */
export async function apply(ctx, config = {}) {
    const resolved = resolveConfig(config);
    const logger = ctx.logger(name);
    if (!resolved.enabled) {
        logger.info('disabled: enabled is false — no fund-research capabilities are mounted');
        return;
    }
    const fiber = ctx.fiber;
    if (fiber?.isDisposed || fiber?.signal?.aborted || fiber?.uid === null)
        return;
    const domain = await ctx.storageDomain.open(fundResearchDomainSpec);
    if (fiber?.isDisposed || fiber?.signal?.aborted || fiber?.uid === null) {
        await domain.close();
        return;
    }
    ctx.effect(() => async () => { await domain.close(); }, 'dsh-fund-research: storage domain');
    const fetcher = new PoliteFetcher({
        requestIntervalMs: resolved.requestIntervalMs,
        timeoutMs: resolved.timeoutMs,
        retries: resolved.retries,
    });
    const deps = {
        ctx,
        config: resolved,
        store: { domain, config: resolved, fetcher },
        logger,
        generator: `dsh-fund-research@${VERSION}`,
    };
    // Service Provider — register the five tools on ctx.tools, the read-only
    // service, optional commands, and the bundled methodology skill below; every
    // registration is an effect on this fiber.
    ctx.effect(() => ctx.tools.register(buildSnapshotTool(deps)), 'dsh-fund-research: fund_snapshot tool');
    ctx.effect(() => ctx.tools.register(buildResearchTool(deps)), 'dsh-fund-research: fund_research tool');
    ctx.effect(() => ctx.tools.register(buildSearchTool(deps)), 'dsh-fund-research: fund_search tool');
    ctx.effect(() => ctx.tools.register(buildCompareTool(deps)), 'dsh-fund-research: fund_compare tool');
    ctx.effect(() => ctx.tools.register(buildPortfolioTool(deps)), 'dsh-fund-research: fund_portfolio tool');
    // Read-only programmatic surface for sibling plugins and future UI.
    ctx.plugin(FundResearchService, resolved);
    const parentFiber = ctx.fiber;
    // Optional human surface: only appears where the command service exists.
    ctx.inject(['commands'], (child) => {
        const childFiber = child.fiber;
        if (parentFiber?.isDisposed || parentFiber?.signal?.aborted || childFiber?.isDisposed || childFiber?.signal?.aborted)
            return;
        registerFundResearchCommand(child, resolved);
    });
    // Session-scoped report index, folded from the committed tool-result log.
    ctx.inject(['sessionProjections'], async (scope) => {
        const scopeFiber = scope.fiber;
        if (parentFiber?.isDisposed || parentFiber?.signal?.aborted || scopeFiber?.isDisposed || scopeFiber?.signal?.aborted)
            return;
        try {
            const handle = await scope.sessionProjections.register(fundResearchProjectionDefinition);
            if (parentFiber?.isDisposed || parentFiber?.signal?.aborted || scopeFiber?.isDisposed || scopeFiber?.signal?.aborted) {
                await handle.dispose();
                return;
            }
            scope.effect(() => async () => { await handle.dispose(); }, 'dsh-fund-research: session projection');
        }
        catch (error) {
            logger.warn(`session projection unavailable: ${error instanceof Error ? error.message : String(error)}`);
        }
    });
    // The plugin ships its own row-settings page; suppress the generic schema form.
    ctx.inject(['settings'], (child) => {
        const childFiber = child.fiber;
        if (parentFiber?.isDisposed || parentFiber?.signal?.aborted || childFiber?.isDisposed || childFiber?.signal?.aborted)
            return;
        const settings = child.get('settings');
        if (settings === undefined)
            return;
        child.effect(() => settings.configure({ auto: false }, ctx.fiber), 'dsh-fund-research: settings presentation');
    });
    // Short role-statement prompt section: the compliance stance and when to use
    // the tools. The assembled prompt is logged via request/header events.
    // Optional services are activated with ctx.inject so a late mount or reload
    // re-registers the contribution instead of being missed at apply time.
    const tools = ctx.tools;
    ctx.inject(['systemPrompt'], (scope) => {
        const scopeFiber = scope.fiber;
        if (parentFiber?.isDisposed || parentFiber?.signal?.aborted || scopeFiber?.isDisposed || scopeFiber?.signal?.aborted)
            return;
        const systemPrompt = scope.get('systemPrompt');
        if (systemPrompt === undefined || typeof systemPrompt.section !== 'function')
            return;
        scope.effect(() => systemPrompt.section({
            name: 'fund-research',
            order: 1900,
            text: ({ scope: viewScope }) => {
                if (!resolved.promptSection)
                    return '';
                const snapshot = tools.get('fund_snapshot', viewScope) !== undefined;
                const research = tools.get('fund_research', viewScope) !== undefined;
                if (!snapshot && !research)
                    return '';
                return '处理中国公募基金任务时，用 fund_search 定位基金代码；用 fund_snapshot / fund_research 获取快照与版本化报告；跨基金比较用 fund_compare（先对齐共同截止日与窗口），按用户权重分析组合用 fund_portfolio。指标由插件确定性计算，引用结论时保留数据截止（asOf）、窗口与缺口声明；结论仅供研究参考，不构成投资建议。方法论见 fund-research skill。';
            },
        }), 'dsh-fund-research: prompt section');
    });
    // Bundled methodology skill via the official filesystem provider. Dynamic
    // import keeps the optional peer truly optional: a composition without
    // dsh-skill-filesystem still activates.
    const skillsRoot = bundledSkillsRoot();
    if (skillsRoot === undefined) {
        logger.info('bundled methodology skill not present; skipping the skills provider');
        return;
    }
    ctx.inject(['skills'], async (scope) => {
        const skills = scope.get('skills');
        if (skills === undefined || typeof skills.registerProvider !== 'function')
            return;
        try {
            const filesystem = await import('@deepseek-ai/dsh-skill-filesystem');
            // The dynamic import opens an await window. If the injected fiber was
            // disposed while the module resolved, registering now would throw
            // INACTIVE_EFFECT; skip instead. A remount runs this path again.
            const scopeFiber = scope.fiber;
            if (scopeFiber?.isDisposed || scopeFiber?.signal?.aborted || (typeof scopeFiber?.isLive === 'boolean' ? !scopeFiber.isLive : scopeFiber?.uid === null))
                return;
            scope.effect(() => skills.registerProvider(control => new filesystem.FileSystemSkillProvider(scope, control, {
                providerName: 'dsh-fund-research',
                includeDefaultRoots: false,
                customSkillDirs: [skillsRoot],
                watch: false,
            })), 'dsh-fund-research: skill provider');
        }
        catch (error) {
            logger.warn(`skill provider unavailable: ${error instanceof Error ? error.message : String(error)}`);
        }
    });
}
//# sourceMappingURL=index.js.map