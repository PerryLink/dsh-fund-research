/**
 * Versioned report assembly: fold one snapshot into the Markdown research
 * report (概览 / 业绩拆解 / 持仓穿透 / 风格归因 / 经理画像 / 风险与缺口声明 /
 * 免责声明 / 附录), collecting one traceability-table row per key number, then
 * seal `snapshot.json` + `report.md` + `manifest.json` into
 * `{reportRoot}/{code}/{YYYYMMDD-HHmmss}/`. Data gaps render as explicit
 * section-level declarations; no number outside the snapshot ever appears.
 * @module dsh-fund-research/report
 */
import type { FundSnapshot, ReportManifest, TraceRow } from './model.js';
import { sha256Of } from './sources/eastmoney.js';
import type { VerifyOutcome } from './verify-bridge.js';
import { type SourcesDiscovery } from './discovery.js';
/** All report section ids in default order. */
export declare const ALL_SECTIONS: readonly ["overview", "performance", "holdings", "style", "manager", "benchmark", "risk", "disclaimer", "appendix"];
/** A report section id. */
export type SectionId = (typeof ALL_SECTIONS)[number];
/** One assembled section: Markdown plus its traceability rows. */
export interface BuiltSection {
    id: SectionId;
    markdown: string;
    traces: TraceRow[];
}
/** The compliance disclaimer rendered into every report and echoed in tool descriptions. */
export declare const DISCLAIMER = "\u672C\u62A5\u544A\u7531 dsh-fund-research \u57FA\u4E8E\u516C\u5F00\u6570\u636E\u81EA\u52A8\u751F\u6210\uFF0C\u4EC5\u4F9B\u7814\u7A76\u53C2\u8003\uFF0C\u4E0D\u6784\u6210\u4EFB\u4F55\u6295\u8D44\u5EFA\u8BAE\u3002\u6570\u636E\u53EF\u80FD\u5B58\u5728\u6EDE\u540E\u6216\u7F3A\u6F0F\uFF0C\u636E\u6B64\u64CD\u4F5C\u98CE\u9669\u81EA\u8D1F\u3002";
export declare const DRAFT_WATERMARK = "DRAFT \u2014 UNREVIEWED";
export declare const AI_ASSISTED_NOTICE = "AI \u8F85\u52A9\u751F\u6210 \u00B7 \u672A\u7ECF\u6295\u7814\u5408\u89C4\u590D\u6838\uFF0C\u4EC5\u4F9B\u5185\u90E8\u7814\u7A76\u53C2\u8003";
/**
 * Apply the mandatory WP-04b draft watermark unless a verified host-side
 * non-LLM release token is presented. Any LLM-forged `confirmedBy` field is ignored.
 */
export declare function applyDraftWatermark(markdown: string, options?: {
    hostReleaseToken?: string;
    expectedHostReleaseToken?: string;
    confirmedBy?: string;
}): {
    watermarked: boolean;
    markdown: string;
};
/** The body assembly result: markdown plus the flat citation list. */
export interface ReportBody {
    markdown: string;
    citations: TraceRow[];
    /** Section ids actually rendered (gap sections still render — as declarations). */
    renderedSections: SectionId[];
}
/**
 * Assemble the report body (every requested section except the appendix).
 * @param snapshot - the fund snapshot.
 * @param sections - section ids to render (defaults to all).
 * @returns the body markdown and the citations to verify before sealing.
 */
export declare function buildBody(snapshot: FundSnapshot, sections?: readonly SectionId[]): ReportBody;
/**
 * Assemble the 附录（数字回溯表）from the verified citations. Every key number
 * in the report maps to one row: report value ↔ snapshot JSON path ↔ verdict.
 * @param citations - the citations with verdicts filled in.
 * @param outcome - the verification outcome (engine + verdicts).
 * @param snapshot - the fund snapshot.
 * @param discovery - the data-source discovery record (appended as 数据源与缺口声明).
 * @returns the appendix markdown.
 */
export declare function assembleAppendix(citations: readonly TraceRow[], outcome: VerifyOutcome, snapshot: FundSnapshot, discovery?: SourcesDiscovery): string;
/** The sealed-report facts returned to the tools and the session event. */
export interface SealResult {
    /** Version directory name (YYYYMMDD-HHmmss). */
    version: string;
    /** Absolute version directory. */
    versionDir: string;
    /** Workspace-relative report path. */
    reportPathRel: string;
    /** Workspace-relative manifest path. */
    manifestPathRel: string;
    /** Workspace-relative snapshot path. */
    snapshotPathRel: string;
    /** Absolute report path. */
    reportPathAbs: string;
    /** Absolute manifest path. */
    manifestPathAbs: string;
    /** SHA-256 of the sealed manifest.json bytes. */
    manifestSha256: string;
    /** The sealed manifest. */
    manifest: ReportManifest;
    /** The full report markdown. */
    markdown: string;
}
/** Format epoch milliseconds as the version-directory stamp (YYYYMMDD-HHmmss, UTC). */
export declare function versionStamp(now: number): string;
/** Options for {@link sealReport}. */
export interface SealOptions {
    /** Absolute report root (already resolved against the workspace). */
    reportRootAbs: string;
    /** Workspace root used to compute the relative paths (`undefined` keeps paths absolute in the manifest). */
    workspaceRoot?: string;
    /** The verification outcome over the body's citations. */
    outcome: VerifyOutcome;
    /** SHA-256 of the already-sealed snapshot.json in this version directory. */
    snapshotSha256: string;
    /** Seal clock (tests inject a fixed value). */
    now?: number;
    /** Generator identity for the manifest. */
    generator: string;
}
/**
 * Seal the snapshot into its version directory. Always done before citation
 * verification, because the checker reads the sealed file back from disk.
 * @param snapshot - the fund snapshot.
 * @param versionDir - absolute version directory.
 * @returns the absolute snapshot path and its SHA-256.
 */
export declare function sealSnapshot(snapshot: FundSnapshot, versionDir: string): Promise<{
    path: string;
    sha256: string;
}>;
/**
 * Seal one report version: write report.md and manifest.json into the version
 * directory that {@link sealSnapshot} already holds.
 * @param snapshot - the fund snapshot.
 * @param markdown - the full report markdown (body + appendix).
 * @param options - seal options.
 * @returns the sealed-report facts.
 */
export declare function sealReport(snapshot: FundSnapshot, markdown: string, options: SealOptions): Promise<SealResult>;
/** Re-export for the tool layer. */
export { sha256Of };
//# sourceMappingURL=report.d.ts.map