/**
 * Read-only report lookup over the sealed workspace artifacts. Shared by the
 * optional `ctx.fundResearch` service and the `/fund-research` command.
 * @module dsh-fund-research/reports
 */

import path from 'node:path'
import { readFile } from 'node:fs/promises'
import type { ResolvedConfig } from './config.ts'
import type { FundSnapshot } from './model.ts'
import { headlineOf, type FundHeadline } from './headline.ts'
import { readDiskSnapshot } from './sources/snapshot.ts'
import { readTracking, type TrackingRecord } from './tracking.ts'
import { reportRootOf } from './tools/shared.ts'

/** One sealed report in the workspace ledger. */
export interface FundReportSummary {
  code: string
  /** Published fund name from the sealed manifest, when readable. */
  name: string | null
  version: string
  sealedAt: number
  reportSha256: string
  /** Workspace-relative report path (POSIX separators). */
  reportPath: string
  gaps: string[]
}

/** Read the manifest beside one sealed report; malformed/missing manifests become gaps. */
async function manifestSummary(reportRootAbs: string, code: string, version: string, reportSha256: string, sealedAt: number, cwd: string): Promise<FundReportSummary> {
  const reportAbs = path.join(reportRootAbs, code, version, 'report.md')
  const manifestAbs = path.join(reportRootAbs, code, version, 'manifest.json')
  let name: string | null = null
  let gaps: string[] = []
  try {
    const parsed: unknown = JSON.parse(await readFile(manifestAbs, 'utf8'))
    if (parsed !== null && typeof parsed === 'object') {
      const record = parsed as { name?: unknown, gaps?: unknown }
      if (typeof record.name === 'string') name = record.name
      if (Array.isArray(record.gaps)) {
        gaps = record.gaps.filter((gap): gap is string => typeof gap === 'string')
      }
    }
  } catch {
    // A missing or malformed manifest is reported as an empty gap list, never
    // synthesised; the report hash still identifies the sealed report.
  }
  return {
    code,
    name,
    version,
    sealedAt,
    reportSha256,
    reportPath: path.relative(cwd, reportAbs).split(path.sep).join('/'),
    gaps,
  }
}

/**
 * List the latest sealed report per fund, newest first, optionally filtered
 * by a code/name substring.
 * @param config - resolved plugin config.
 * @param cwd - session workspace root.
 * @param limit - maximum number of funds to return (1..100).
 * @param filter - optional case-insensitive substring.
 * @returns report summaries, newest first.
 */
export async function listFundReports(config: ResolvedConfig, cwd: string, limit = 20, filter = ''): Promise<FundReportSummary[]> {
  const root = reportRootOf(config, cwd)
  const records = await readTracking(root)
  const latest = new Map<string, TrackingRecord>()
  for (const record of records) {
    const previous = latest.get(record.code)
    if (previous === undefined || record.recordedAt >= previous.recordedAt) latest.set(record.code, record)
  }
  const needle = filter.trim().toLowerCase()
  const summaries = await Promise.all([...latest.values()].map(record => manifestSummary(root, record.code, record.version, record.reportSha256, record.sealedAt, cwd)))
  return summaries
    .filter(summary => needle === '' || summary.code.includes(needle) || (summary.name ?? '').toLowerCase().includes(needle))
    .sort((a, b) => b.sealedAt - a.sealedAt)
    .slice(0, Math.max(1, Math.min(100, Math.trunc(limit))))
}

/** Read the newest sealed snapshot for one fund from the workspace (none -> null). */
export async function latestFundSnapshot(config: ResolvedConfig, cwd: string, code: string): Promise<FundSnapshot | null> {
  return readDiskSnapshot(reportRootOf(config, cwd), code, undefined, config.riskFreeRate)
}

/** Read one fund's compact headline from the newest sealed snapshot. */
export async function latestFundHeadline(config: ResolvedConfig, cwd: string, code: string): Promise<FundHeadline | null> {
  const snapshot = await latestFundSnapshot(config, cwd, code)
  return snapshot === null ? null : headlineOf(snapshot)
}
