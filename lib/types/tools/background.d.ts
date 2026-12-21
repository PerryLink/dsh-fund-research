/**
 * Shared background-job producer for the multi-fund tools. The job kind is
 * declared by each tool; the pipeline runs with an abort signal and forwards
 * progress to the host job handle.
 * @module dsh-fund-research/tools/background
 */
import type { Context } from '@deepseek-ai/cordis';
import type { JobHooks } from '@deepseek-ai/dsh-jobs';
import type { JobOutputAppendLike } from './shared.js';
/** Canonical value returned by a tool that started a background job. */
export interface BackgroundValue {
    kind: 'background';
    jobId: string;
}
/** Shared schema for the background canonical value. */
export declare const BACKGROUND_VALUE_SCHEMA: {
    readonly type: "object";
    readonly properties: {
        readonly kind: {
            readonly type: "string";
            readonly const: "background";
            readonly required: true;
        };
        readonly jobId: {
            readonly type: "string";
            readonly required: true;
        };
    };
    readonly additionalProperties: false;
};
/** Structural surface of the optional `ctx.jobs` service. */
export interface BackgroundJobsLike {
    start(spec: {
        kind: string;
        label: string;
        owner: string;
        run: (handle?: JobOutputAppendLike) => JobHooks;
    }): string;
}
/** Options for {@link startBackgroundJob}. */
export interface StartBackgroundOptions<T> {
    kind: string;
    label: string;
    /** Session id that owns the job; undefined fails loud. */
    owner: string | undefined;
    /** The deterministic pipeline, receiving the job abort signal and a progress callback. */
    run: (signal: AbortSignal, onProgress: (line: string) => void) => Promise<T>;
    render: (value: T) => string;
    detail: (value: T) => string;
}
/**
 * Start a background job over the optional jobs service. Fails loud when the
 * service or owner is missing. The job result carries the rendered canonical
 * value and a compact detail; listener failures never change the tool result.
 * @param ctx - plugin context carrying the optional jobs service.
 * @param options - job kind/label/owner and pipeline callbacks.
 * @returns the background canonical value with the job id.
 */
export declare function startBackgroundJob<T>(ctx: Context, options: StartBackgroundOptions<T>): BackgroundValue;
//# sourceMappingURL=background.d.ts.map