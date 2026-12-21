/**
 * Shared background-job producer for the multi-fund tools. The job kind is
 * declared by each tool; the pipeline runs with an abort signal and forwards
 * progress to the host job handle.
 * @module dsh-fund-research/tools/background
 */
/** Shared schema for the background canonical value. */
export const BACKGROUND_VALUE_SCHEMA = {
    type: 'object',
    properties: {
        kind: { type: 'string', const: 'background', required: true },
        jobId: { type: 'string', required: true },
    },
    additionalProperties: false,
};
/**
 * Start a background job over the optional jobs service. Fails loud when the
 * service or owner is missing. The job result carries the rendered canonical
 * value and a compact detail; listener failures never change the tool result.
 * @param ctx - plugin context carrying the optional jobs service.
 * @param options - job kind/label/owner and pipeline callbacks.
 * @returns the background canonical value with the job id.
 */
export function startBackgroundJob(ctx, options) {
    const jobs = ctx.get('jobs');
    if (jobs === undefined) {
        throw new Error('background mode requires the ctx.jobs service (shipped in dsh-base); rerun without background: true');
    }
    if (options.owner === undefined) {
        throw new Error('background mode requires an agent-owned execution; rerun without background: true');
    }
    const owner = options.owner;
    const jobId = jobs.start({
        kind: options.kind,
        label: options.label,
        owner,
        run: (handle) => {
            const abort = new AbortController();
            const progress = [];
            const emit = (line) => {
                progress.push(line);
                handle?.append(line);
            };
            emit(`${options.label}: started`);
            handle?.updateProgress?.('starting');
            const done = (async () => {
                try {
                    const value = await options.run(abort.signal, line => handle?.updateProgress?.(line));
                    const rendered = options.render(value);
                    emit(rendered);
                    return { status: 'completed', detail: options.detail(value), result: rendered, output: rendered };
                }
                catch (error) {
                    const message = error instanceof Error ? error.message : String(error);
                    emit(`failed: ${message}`);
                    return { status: abort.signal.aborted ? 'killed' : 'failed', detail: message };
                }
            })();
            return {
                cancel: () => { abort.abort(); },
                done,
                readOutput: () => progress.splice(0).join('\n'),
            };
        },
    });
    return { kind: 'background', jobId: String(jobId) };
}
//# sourceMappingURL=background.js.map