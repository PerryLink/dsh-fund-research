/**
 * Typed Cordis observability events: emitted facts, containment of listener
 * failures, and the absence of Session-log writes.
 * @module dsh-fund-research/test/events.spec
 */

import type { Context } from '@deepseek-ai/cordis'
import { describe, expect, it } from 'vitest'
import {
  emitAuditEvent,
  REPORT_EVENT,
  SNAPSHOT_EVENT,
  type ReportAuditData,
  type SnapshotAuditData,
} from '../src/events.ts'
import { audit } from '../src/tools/shared.ts'

const snapshotPayload: SnapshotAuditData = {
  code: '161725',
  name: 'Test Fund',
  fetchedAt: 1,
  live: false,
  sourceHashes: { pingzhongdata: 'a' },
  gaps: [],
}

const reportPayload: ReportAuditData = {
  code: '161725',
  name: 'Test Fund',
  version: '20261216-000000',
  reportPath: 'fund-reports/161725/20261216-000000/report.md',
  manifestSha256: 'm',
  reportSha256: 'r',
  verifyEngine: 'builtin-fallback',
  gaps: [],
}

describe('emitAuditEvent', () => {
  it('emits snapshot and report observability events on Cordis', () => {
    const calls: unknown[][] = []
    const ctx = {
      emit: (type: string, data: unknown) => { calls.push([type, data]) },
      logger: () => ({ warn: () => undefined }),
    } as unknown as Context
    emitAuditEvent(ctx, SNAPSHOT_EVENT, snapshotPayload)
    emitAuditEvent(ctx, REPORT_EVENT, reportPayload)
    expect(calls).toEqual([
      [SNAPSHOT_EVENT, snapshotPayload],
      [REPORT_EVENT, reportPayload],
    ])
  })

  it('contains listener failures and logs them without changing a tool result', () => {
    const warnings: string[] = []
    const ctx = {
      emit: () => { throw new Error('listener failed') },
      logger: () => ({ warn: (message: string) => warnings.push(message) }),
    } as unknown as Context
    expect(() => emitAuditEvent(ctx, SNAPSHOT_EVENT, snapshotPayload)).not.toThrow()
    expect(warnings[0]).toContain('listener failed')
  })

  it('audit is a no-fail wrapper for the same event', () => {
    const calls: string[] = []
    const ctx = {
      emit: (type: string) => { calls.push(type) },
      logger: () => ({ warn: () => undefined }),
    } as unknown as Context
    expect(() => audit(ctx, REPORT_EVENT, reportPayload)).not.toThrow()
    expect(calls).toEqual([REPORT_EVENT])
  })

  it('contains non-Error throws and logger failures', () => {
    const ctx = {
      emit: () => { throw 'listener string failure' },
      logger: () => { throw new Error('logger unavailable') },
    } as unknown as Context
    expect(() => emitAuditEvent(ctx, REPORT_EVENT, reportPayload)).not.toThrow()
  })
})
