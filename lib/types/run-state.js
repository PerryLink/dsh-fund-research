/**
 * Durable run-state for the `fund-report` pipeline: a `<reportRoot>/.run-state.json`
 * map recording, per fund code, the input fingerprint, the version directory,
 * and which pipeline stages have completed (with timestamps). `resume: true`
 * continues from the first incomplete stage, reusing the sealed artifacts of
 * completed stages; a fingerprint mismatch rejects the resume loudly so a
 * changed input never silently reuses a stale report.
 * @module dsh-fund-research/run-state
 */
import { createHash } from 'node:crypto';
import { mkdir, readFile, rename, rm, stat, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
/** The frozen run-state schema marker. */
export const RUN_STATE_SCHEMA = 'dsh-fund-research/run-state@v1';
/** The two pipeline stages in seal order. */
export const PIPELINE_STAGES = ['snapshot', 'report'];
/**
 * Compute the SHA-256 input fingerprint for one run. Key order is fixed by the
 * object literal, so two equivalent runs always share a fingerprint.
 * @param input - the run inputs.
 * @returns hex fingerprint.
 */
export function runFingerprint(input) {
    const canonical = {
        code: input.code,
        sections: input.sections === undefined ? null : [...input.sections].sort(),
        asOfDate: input.asOfDate,
        offline: input.offline,
        riskFreeRate: input.riskFreeRate,
        styleQuotes: input.styleQuotes,
        includeComparison: input.includeComparison,
        includeWalkForward: input.includeWalkForward,
    };
    return createHash('sha256').update(JSON.stringify(canonical), 'utf8').digest('hex');
}
/** The run-state file path under the report root. */
export function runStatePath(reportRootAbs) {
    return path.join(reportRootAbs, '.run-state.json');
}
/** Retry cadence for the cooperative run-state file lock. */
const LOCK_RETRY_MS = 25;
/** Maximum wait for the lock before a best-effort write proceeds anyway. */
const LOCK_TIMEOUT_MS = 5_000;
/** A lock older than this is treated as a crashed writer and reclaimed. */
const LOCK_STALE_MS = 30_000;
/** Acquire the cooperative lock around one read-modify-write of the state map. */
async function acquireRunStateLock(reportRootAbs) {
    await mkdir(reportRootAbs, { recursive: true });
    const lockPath = path.join(reportRootAbs, '.run-state.json.lock');
    const deadline = Date.now() + LOCK_TIMEOUT_MS;
    for (;;) {
        try {
            await writeFile(lockPath, `${process.pid}\n`, { encoding: 'utf8', flag: 'wx' });
            return async () => { await rm(lockPath, { force: true }).catch(() => undefined); };
        }
        catch (error) {
            if (error.code !== 'EEXIST')
                return undefined;
            try {
                const info = await stat(lockPath);
                if (Date.now() - info.mtimeMs > LOCK_STALE_MS) {
                    await rm(lockPath, { force: true }).catch(() => undefined);
                    continue;
                }
            }
            catch {
                // The holder may release between EEXIST and stat; retry immediately.
                continue;
            }
            if (Date.now() >= deadline)
                return undefined;
            await sleep(LOCK_RETRY_MS);
        }
    }
}
/** Run a state-map update under the cooperative lock (best-effort on lock failure). */
async function withRunStateLock(reportRootAbs, task) {
    const release = await acquireRunStateLock(reportRootAbs);
    try {
        return await task();
    }
    finally {
        await release?.();
    }
}
/**
 * Read the run-state map. A missing or unreadable file yields an empty map
 * (nothing recorded yet); resume then runs fresh and overwrites the file.
 * @param reportRootAbs - absolute report root.
 * @returns the per-code map.
 */
export async function readRunStateMap(reportRootAbs) {
    try {
        const text = await readFile(runStatePath(reportRootAbs), 'utf8');
        const parsed = JSON.parse(text);
        if (parsed === null || typeof parsed !== 'object' || Array.isArray(parsed))
            return {};
        const map = {};
        for (const [code, state] of Object.entries(parsed)) {
            if (state === null || typeof state !== 'object')
                continue;
            const candidate = state;
            if (typeof candidate.fingerprint !== 'string' || candidate.stages === null || typeof candidate.stages !== 'object')
                continue;
            map[code] = state;
        }
        return map;
    }
    catch {
        return {};
    }
}
/** Create a fresh pending state for one code. */
export function newRunState(code, fingerprint, version, now) {
    return {
        schema: RUN_STATE_SCHEMA,
        code,
        fingerprint,
        version,
        startedAt: now,
        updatedAt: now,
        stages: {
            snapshot: { status: 'pending', at: null },
            report: { status: 'pending', at: null },
        },
    };
}
/** Mark one stage done and persist the updated map (best-effort write). */
export async function markStageDone(reportRootAbs, state, stage, now, report) {
    state.stages[stage] = { status: 'done', at: now };
    state.updatedAt = now;
    if (report !== undefined)
        state.report = report;
    await withRunStateLock(reportRootAbs, async () => {
        const map = await readRunStateMap(reportRootAbs);
        map[state.code] = state;
        await writeRunStateMap(reportRootAbs, map);
    });
}
/** Write the full run-state map atomically (best-effort; never fails the pipeline). */
export async function writeRunStateMap(reportRootAbs, map) {
    let temporary;
    try {
        await mkdir(reportRootAbs, { recursive: true });
        const target = runStatePath(reportRootAbs);
        temporary = `${target}.${process.pid}-${Date.now()}.tmp`;
        await writeFile(temporary, JSON.stringify(map, null, 2), 'utf8');
        await rename(temporary, target);
        temporary = undefined;
    }
    catch {
        // A failed state write must not change the pipeline outcome; resume simply
        // has nothing to reuse next time.
        if (temporary !== undefined)
            await rm(temporary, { force: true }).catch(() => undefined);
    }
}
/** Error raised when a resume targets a recorded run with a different input. */
export class ResumeFingerprintMismatchError extends Error {
    constructor(code) {
        super(`resume rejected: .run-state.json fingerprint mismatch for fund ${code} (the inputs changed since the recorded run)`);
        this.name = 'ResumeFingerprintMismatchError';
    }
}
//# sourceMappingURL=run-state.js.map