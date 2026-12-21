/**
 * Read-only report lookup over the sealed workspace artifacts. Shared by the
 * optional `ctx.fundResearch` service and the `/fund-research` command.
 * @module dsh-fund-research/reports
 */
import path from 'node:path';
import { readFile } from 'node:fs/promises';
import { headlineOf } from "./headline.js";
import { readDiskSnapshot } from "./sources/snapshot.js";
import { readTracking } from "./tracking.js";
import { reportRootOf } from "./tools/shared.js";
/** Read the manifest beside one sealed report; malformed/missing manifests become gaps. */
async function manifestSummary(reportRootAbs, code, version, reportSha256, sealedAt, cwd) {
    const reportAbs = path.join(reportRootAbs, code, version, 'report.md');
    const manifestAbs = path.join(reportRootAbs, code, version, 'manifest.json');
    let name = null;
    let gaps = [];
    try {
        const parsed = JSON.parse(await readFile(manifestAbs, 'utf8'));
        if (parsed !== null && typeof parsed === 'object') {
            const record = parsed;
            if (typeof record.name === 'string')
                name = record.name;
            if (Array.isArray(record.gaps)) {
                gaps = record.gaps.filter((gap) => typeof gap === 'string');
            }
        }
    }
    catch {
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
    };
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
export async function listFundReports(config, cwd, limit = 20, filter = '') {
    const root = reportRootOf(config, cwd);
    const records = await readTracking(root);
    const latest = new Map();
    for (const record of records) {
        const previous = latest.get(record.code);
        if (previous === undefined || record.recordedAt >= previous.recordedAt)
            latest.set(record.code, record);
    }
    const needle = filter.trim().toLowerCase();
    const summaries = await Promise.all([...latest.values()].map(record => manifestSummary(root, record.code, record.version, record.reportSha256, record.sealedAt, cwd)));
    return summaries
        .filter(summary => needle === '' || summary.code.includes(needle) || (summary.name ?? '').toLowerCase().includes(needle))
        .sort((a, b) => b.sealedAt - a.sealedAt)
        .slice(0, Math.max(1, Math.min(100, Math.trunc(limit))));
}
/** Read the newest sealed snapshot for one fund from the workspace (none -> null). */
export async function latestFundSnapshot(config, cwd, code) {
    return readDiskSnapshot(reportRootOf(config, cwd), code, undefined, config.riskFreeRate);
}
/** Read one fund's compact headline from the newest sealed snapshot. */
export async function latestFundHeadline(config, cwd, code) {
    const snapshot = await latestFundSnapshot(config, cwd, code);
    return snapshot === null ? null : headlineOf(snapshot);
}
//# sourceMappingURL=reports.js.map