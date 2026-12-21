/**
 * Shared tool pipeline for `dsh-fund-research`: workspace/report-root
 * resolution, the snapshot acquisition + seal, and the full research pipeline
 * (acquire → compute → body → verify → appendix → seal → audit events) shared
 * by the foreground tool and the background-job producer.
 * @module dsh-fund-research/tools/shared
 */
import type { Context } from '@deepseek-ai/cordis';
import type { Agent } from '@deepseek-ai/dsh-agent';
import type { Logger } from '@deepseek-ai/cordis';
import type { ResolvedConfig } from '../config.js';
import type { FundSnapshot } from '../model.js';
import { type FundHeadline } from '../headline.js';
import { type SnapshotStore } from '../sources/snapshot.js';
import { type SectionId, type SealResult } from '../report.js';
import { type VerifyOutcome } from '../verify-bridge.js';
import { type FundResearchAuditEvent, type ReportAuditData, type SnapshotAuditData } from '../events.js';
import { type SourcesDiscovery } from '../discovery.js';
/** Everything the tools need; assembled by `src/index.ts`. */
export interface ToolDeps {
    readonly ctx: Context;
    readonly config: ResolvedConfig;
    readonly store: SnapshotStore;
    readonly logger: Logger;
    /** Plugin version string for manifests. */
    readonly generator: string;
}
/** Validate a six-digit fund code, failing loud on anything else. */
export declare function assertFundCode(code: string): void;
/** Resolve the workspace root for one execution (session cwd, else process cwd). */
export declare function workspaceOf(agent: Agent | undefined): string;
/**
 * Resolve the workspace root for one execution. The effective directory comes
 * from the optional `ctx.workingDirectory` service (so worktrees and
 * `workspace-root/change` sessions land in the current checkout); profiles
 * without that service fall back to the original Session header directory.
 * @param ctx - plugin context that may provide `workingDirectory`.
 * @param agent - the owning agent.
 * @param signal - cancellation for the directory check.
 * @returns the absolute workspace root.
 */
export declare function resolveWorkspaceOf(ctx: Context, agent: Agent | undefined, signal?: AbortSignal): Promise<string>;
/** Resolve the absolute report root for one execution. */
export declare function reportRootOf(config: ResolvedConfig, workspace: string): string;
/** Emit one typed audit event; a failed listener never changes the tool outcome. */
export declare function audit(ctx: Context, type: FundResearchAuditEvent, event: SnapshotAuditData | ReportAuditData): void;
/** Options for one research run. */
export interface ResearchOptions {
    sections?: readonly SectionId[];
    offline?: boolean;
    signal?: AbortSignal;
    /** Optional stage callback; the background producer feeds it to `JobHandle.updateProgress`. */
    onProgress?: (line: string) => void;
    /** asOf cutoff date (ISO YYYY-MM-DD); NAV points strictly after it are excluded (other sources are collection-day snapshots). */
    asOfDate?: string;
    /** Resume from `.run-state.json` when its fingerprint matches; mismatch fails loud. */
    resume?: boolean;
    /** Render a 与上次对比 section against the previous `.tracking.jsonl` record. */
    includeComparison?: boolean;
    /** Render a 样本外稳定性摘要 (walk-forward) section over the NAV series. */
    includeWalkForward?: boolean;
}
/** The complete research-run result (canonical tool value / job outcome facts). */
export interface ResearchRun {
    snapshot: FundSnapshot;
    seal: SealResult;
    outcome: VerifyOutcome;
    live: boolean;
    /** Section ids actually rendered. */
    sections: SectionId[];
    /** Verdict tallies across the traceability table. */
    verdicts: {
        verified: number;
        mismatch: number;
        notFound: number;
        unverifiable: number;
    };
    /** The data-source discovery record (per-source quality signals included). */
    discovery: SourcesDiscovery;
}
/**
 * Run the full research pipeline for one fund, checkpointed to
 * `<reportRoot>/.run-state.json`. The snapshot is sealed into the version
 * directory before citation verification reads it back, then the report and
 * manifest are sealed and both audit events are appended. `resume: true`
 * continues a recorded run from the first incomplete stage, reusing the sealed
 * artifacts of completed stages; a fingerprint mismatch fails loud.
 * @param deps - tool dependencies.
 * @param code - six-digit fund code.
 * @param agent - the owning agent (workspace + session for audit events).
 * @param options - section selection, offline override, cancellation, asOf cutoff, resume.
 * @returns the run facts.
 */
export declare function runResearch(deps: ToolDeps, code: string, agent: Agent | undefined, options?: ResearchOptions): Promise<ResearchRun>;
/**
 * The 0.1.7 producer face: the registry hands `run` a handle whose `append`
 * pushes one chunk into the job's output ring. The pre-0.1.7 lines handed no
 * handle at all and read the producer's narration through `JobHooks.readOutput`,
 * so both faces are fed (see `emit` below).
 */
export interface JobOutputAppendLike {
    append(text: string, options?: {
        channel?: 'stdout' | 'stderr' | 'log';
    }): void;
    /** 0.3.0 producer face: replace the live progress line. Optional on older hosts. */
    updateProgress?(line: string): void;
}
/** One fund's outcome inside a multi-fund fan-out summary. */
export interface FundRunSummaryEntry {
    code: string;
    name: string | null;
    version: string | null;
    asOfDate: string | null;
    snapshotSha256: string | null;
    reportSha256: string | null;
    verdicts: ResearchRun['verdicts'] | null;
    reportPath: string | null;
    /** Data gaps declared by this fund's report; empty on failure. */
    gaps: string[];
    /** Bounded structured headline for programmatic comparison; `null` on failure. */
    headline: FundHeadline | null;
    error: string | null;
}
/**
 * Run the pipeline for many funds, isolating per-fund failure: a failing fund
 * becomes an error entry in the summary and never aborts the others. All runs
 * share one polite fetcher and the same storage-domain cache through `deps`.
 * @param deps - tool dependencies.
 * @param codes - validated six-digit fund codes (deduplicated, order preserved).
 * @param agent - the owning agent.
 * @param options - the per-run options (reused by every fund).
 * @returns one summary entry per fund, in input order.
 */
export declare function runResearchFanOut(deps: ToolDeps, codes: readonly string[], agent: Agent | undefined, options?: ResearchOptions): Promise<FundRunSummaryEntry[]>;
/** The snapshot-card run result (canonical value of `fund_snapshot`). */
export interface SnapshotCardRun {
    snapshot: FundSnapshot;
    live: boolean;
    /** Version directory name (`YYYYMMDD-snapshot`). */
    version: string;
    /** Workspace-relative card path. */
    cardPathRel: string;
    /** Workspace-relative snapshot path. */
    snapshotPathRel: string;
    /** Workspace-relative sources-discovery path. */
    discoveryPathRel: string;
    /** The data-source discovery record (per-source quality signals included). */
    discovery: SourcesDiscovery;
    /** Absolute card path. */
    cardPathAbs: string;
}
/** Build the light snapshot-card markdown. */
export declare function renderSnapshotCard(snapshot: FundSnapshot): string;
/**
 * Run the snapshot-card pipeline: acquire (or read offline) and seal the card
 * plus the snapshot into the fund's day directory (`{code}/{YYYYMMDD}-snapshot/`,
 * reused by every same-day call).
 * @param deps - tool dependencies.
 * @param code - six-digit fund code.
 * @param agent - the owning agent.
 * @param options - offline override, cancellation, asOf cutoff.
 * @returns the card run facts.
 */
export declare function runSnapshotCard(deps: ToolDeps, code: string, agent: Agent | undefined, options?: {
    offline?: boolean;
    signal?: AbortSignal;
    asOfDate?: string;
}): Promise<SnapshotCardRun>;
//# sourceMappingURL=shared.d.ts.map