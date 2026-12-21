/**
 * Read-only review stage for the `fund-report` pipeline: after sealing, a
 * `fund-review` background job performs a deterministic, code-only review of
 * the sealed artifacts (gap-declaration completeness, disclaimer presence, and
 * a re-verification of the traceability table against the sealed snapshot) and
 * writes `review-note.md` into the version directory. No model and no network
 * are involved; the review is scheduled only through the optional `ctx.jobs`
 * service, and skips gracefully when it is absent.
 * @module dsh-fund-research/review
 */
import type { ReportManifest } from './model.js';
/** The background-job kind this reviewer registers (declaration-merged into JobKindMap). */
export declare const FUND_REVIEW_JOB_KIND: "fund-review";
declare module '@deepseek-ai/dsh-jobs' {
    interface JobKindMap {
        'fund-review': typeof FUND_REVIEW_JOB_KIND;
    }
}
/** The deterministic checks the review produces. */
export interface ReviewChecks {
    disclaimerPresent: boolean;
    gapDeclared: {
        declared: string[];
        missing: string[];
    };
    traceTally: {
        verified: number;
        mismatch: number;
        notFound: number;
        unverifiable: number;
    };
}
/**
 * Review one sealed report directory read-only: parse the sealed snapshot,
 * manifest, and report, run the deterministic checks, and write review-note.md.
 * @param versionDir - absolute version directory holding snapshot/report/manifest.
 * @returns the review-note markdown and the check results.
 */
export declare function reviewSealedReport(versionDir: string): Promise<{
    markdown: string;
    checks: ReviewChecks;
}>;
/** Render the review-note markdown from the manifest and the check results. */
export declare function renderReviewNote(manifest: ReportManifest, checks: ReviewChecks): string;
//# sourceMappingURL=review.d.ts.map