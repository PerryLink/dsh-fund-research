/**
 * Session projection for the fund-research tool results. The fold is pure and
 * synchronous: it follows tool/call and tool/result events, keeps at most 30
 * bounded artifacts, and exposes only a client-safe summary to the Web report
 * index. Durability comes from the session log plus the projection cache.
 * @module dsh-fund-research/projection
 */
import { z as zod } from 'zod';
import type { SessionEvent } from '@deepseek-ai/dsh-session';
/** The projection key. */
export declare const FUND_RESEARCH_PROJECTION_KEY: "fundResearch";
/** Artifact kinds kept by the session report index. */
export type FundResearchArtifactKind = 'report' | 'summary' | 'comparison' | 'portfolio' | 'snapshot' | 'search' | 'background';
/** One bounded session artifact shown by the report index. */
export interface FundResearchArtifact {
    kind: FundResearchArtifactKind;
    at: number;
    title: string;
    code?: string | undefined;
    name?: string | undefined;
    version?: string | undefined;
    reportPath?: string | undefined;
    manifestPath?: string | undefined;
    asOfDate?: string | null | undefined;
    gaps: string[];
    windowLabel?: string | undefined;
    count?: number | undefined;
    failed?: number | undefined;
    jobId?: string | undefined;
}
/** Client-visible view of the projection. */
export interface FundResearchProjectionView {
    artifacts: FundResearchArtifact[];
    counts: {
        reports: number;
        summaries: number;
        comparisons: number;
        portfolios: number;
        snapshots: number;
        searches: number;
        backgrounds: number;
    };
}
/** Internal projection state including outstanding tool call ids. */
export interface FundResearchProjectionState extends FundResearchProjectionView {
    pending: Record<string, true>;
}
declare module '@deepseek-ai/dsh-session-projection/types' {
    interface SessionProjectionMap {
        /** Bounded fund-research artifacts from the Session log. */
        fundResearch: FundResearchProjectionView;
    }
}
/**
 * Convert one tool-result presentation meta into bounded session artifacts.
 * @param meta - the presentation meta from the tool result.
 * @param at - committed event time.
 * @returns zero or more artifacts; unknown kinds are ignored.
 */
export declare function artifactsOf(meta: unknown, at: number): FundResearchArtifact[];
/** The projection definition. */
export declare const fundResearchProjectionDefinition: {
    key: "fundResearch";
    stateVersion: number;
    stateSchema: zod.ZodObject<{
        artifacts: zod.ZodArray<zod.ZodObject<{
            kind: zod.ZodEnum<{
                snapshot: "snapshot";
                search: "search";
                report: "report";
                background: "background";
                summary: "summary";
                comparison: "comparison";
                portfolio: "portfolio";
            }>;
            at: zod.ZodNumber;
            title: zod.ZodString;
            code: zod.ZodOptional<zod.ZodString>;
            name: zod.ZodOptional<zod.ZodString>;
            version: zod.ZodOptional<zod.ZodString>;
            reportPath: zod.ZodOptional<zod.ZodString>;
            manifestPath: zod.ZodOptional<zod.ZodString>;
            asOfDate: zod.ZodOptional<zod.ZodNullable<zod.ZodString>>;
            gaps: zod.ZodArray<zod.ZodString>;
            windowLabel: zod.ZodOptional<zod.ZodString>;
            count: zod.ZodOptional<zod.ZodNumber>;
            failed: zod.ZodOptional<zod.ZodNumber>;
            jobId: zod.ZodOptional<zod.ZodString>;
        }, zod.core.$strict>>;
        counts: zod.ZodObject<{
            reports: zod.ZodNumber;
            summaries: zod.ZodNumber;
            comparisons: zod.ZodNumber;
            portfolios: zod.ZodNumber;
            snapshots: zod.ZodNumber;
            searches: zod.ZodNumber;
            backgrounds: zod.ZodNumber;
        }, zod.core.$strict>;
        pending: zod.ZodRecord<zod.ZodString, zod.ZodLiteral<true>>;
    }, zod.core.$strict>;
    init: () => FundResearchProjectionState;
    apply: (state: FundResearchProjectionState, event: SessionEvent) => FundResearchProjectionState;
    wire: {
        viewSchema: zod.ZodObject<{
            artifacts: zod.ZodArray<zod.ZodObject<{
                kind: zod.ZodEnum<{
                    snapshot: "snapshot";
                    search: "search";
                    report: "report";
                    background: "background";
                    summary: "summary";
                    comparison: "comparison";
                    portfolio: "portfolio";
                }>;
                at: zod.ZodNumber;
                title: zod.ZodString;
                code: zod.ZodOptional<zod.ZodString>;
                name: zod.ZodOptional<zod.ZodString>;
                version: zod.ZodOptional<zod.ZodString>;
                reportPath: zod.ZodOptional<zod.ZodString>;
                manifestPath: zod.ZodOptional<zod.ZodString>;
                asOfDate: zod.ZodOptional<zod.ZodNullable<zod.ZodString>>;
                gaps: zod.ZodArray<zod.ZodString>;
                windowLabel: zod.ZodOptional<zod.ZodString>;
                count: zod.ZodOptional<zod.ZodNumber>;
                failed: zod.ZodOptional<zod.ZodNumber>;
                jobId: zod.ZodOptional<zod.ZodString>;
            }, zod.core.$strict>>;
            counts: zod.ZodObject<{
                reports: zod.ZodNumber;
                summaries: zod.ZodNumber;
                comparisons: zod.ZodNumber;
                portfolios: zod.ZodNumber;
                snapshots: zod.ZodNumber;
                searches: zod.ZodNumber;
                backgrounds: zod.ZodNumber;
            }, zod.core.$strict>;
        }, zod.core.$strict>;
        summary: false;
        view: (state: FundResearchProjectionState) => FundResearchProjectionView;
    };
};
//# sourceMappingURL=projection.d.ts.map