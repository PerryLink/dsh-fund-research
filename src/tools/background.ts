/**
 * Shared background-job producer for the multi-fund tools. The job kind is
 * declared by each tool; the pipeline runs with an abort signal and forwards
 * progress to the host job handle.
 * @module dsh-fund-research/tools/background
 */

import type { Context } from '@deepseek-ai/cordis'
import type { ValueSchemaSpec } from '@deepseek-ai/dsh-tools'
import type { JobHooks, JobOutcome } from '@deepseek-ai/dsh-jobs'
import type { JobOutputAppendLike } from './shared.ts'

/** Canonical value returned by a tool that started a background job. */
export interface BackgroundValue {
  kind: 'background'
  jobId: string
}

/** Shared schema for the background canonical value. */
export const BACKGROUND_VALUE_SCHEMA = {
  type: 'object',
  properties: {
    kind: { type: 'string', const: 'background', required: true },
    jobId: { type: 'string', required: true },
  },
  additionalProperties: false,
} as const satisfies ValueSchemaSpec

/** Structural surface of the optional `ctx.jobs` service. */
export interface BackgroundJobsLike {
  start(spec: {
    kind: string
    label: string
    owner: string
    run: (handle?: JobOutputAppendLike) => JobHooks
  }): string
}

/** Options for {@link startBackgroundJob}. */
export interface StartBackgroundOptions<T> {
  kind: string
  label: string
  /** Session id that owns the job; undefined fails loud. */
  owner: string | undefined
  /** The deterministic pipeline, receiving the job abort signal and a progress callback. */
  run: (signal: AbortSignal, onProgress: (line: string) => void) => Promise<T>
  render: (value: T) => string
  detail: (value: T) => string
}

/**
 * Start a background job over the optional jobs service. Fails loud when the
 * service or owner is missing. The job result carries the rendered canonical
 * value and a compact detail; listener failures never change the tool result.
 * @param ctx - plugin context carrying the optional jobs service.
 * @param options - job kind/label/owner and pipeline callbacks.
 * @returns the background canonical value with the job id.
 */
export function startBackgroundJob<T>(ctx: Context, options: StartBackgroundOptions<T>): BackgroundValue {
  const jobs = ctx.get('jobs') as unknown as BackgroundJobsLike | undefined
  if (jobs === undefined) {
    throw new Error('background mode requires the ctx.jobs service (shipped in dsh-base); rerun without background: true')
  }
  if (options.owner === undefined) {
    throw new Error('background mode requires an agent-owned execution; rerun without background: true')
  }
  const owner = options.owner
  const jobId = jobs.start({
    kind: options.kind,
    label: options.label,
    owner,
    run: (handle?: JobOutputAppendLike): JobHooks => {
      const abort = new AbortController()
      const progress: string[] = []
      const emit = (line: string): void => {
        progress.push(line)
        handle?.append(line)
      }
      emit(`${options.label}: started`)
      handle?.updateProgress?.('starting')
      const done = (async (): Promise<JobOutcome> => {
        try {
          const value = await options.run(abort.signal, line => handle?.updateProgress?.(line))
          const rendered = options.render(value)
          emit(rendered)
          return { status: 'completed', detail: options.detail(value), result: rendered, output: rendered } as JobOutcome
        } catch (error) {
          const message = error instanceof Error ? error.message : String(error)
          emit(`failed: ${message}`)
          return { status: abort.signal.aborted ? 'killed' : 'failed', detail: message }
        }
      })()
      return {
        cancel: () => { abort.abort() },
        done,
        readOutput: () => progress.splice(0).join('\n'),
      } as JobHooks
    },
  })
  return { kind: 'background', jobId: String(jobId) }
}
