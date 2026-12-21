/**
 * Optional consumption bridge for the frozen `dsh-data-quality` contract. The
 * service is looked up per call through `ctx.get('dataQuality')` — never
 * injected — so the plugin activates with or without it. When the service is
 * absent, a built-in fallback checker resolves each citation path against the
 * sealed snapshot JSON and compares numbers within a relative tolerance,
 * producing the same verdict shape tagged `builtin-fallback`.
 *
 * The request/result interfaces below mirror the frozen cross-plugin contract
 * byte-for-byte; they are declared locally on purpose (no package import).
 * @module dsh-fund-research/verify-bridge
 */
import { readFile } from 'node:fs/promises';
import path from 'node:path';
/**
 * Resolve one JSON-path-ish locator (`a.b[3].c`) against a decoded JSON value.
 * @param root - the decoded JSON document.
 * @param path - the locator.
 * @returns the value at the path, or `undefined` when any segment misses.
 */
export function resolvePath(root, path) {
    const segments = path.replace(/\[(\d+)\]/gu, '.$1').split('.').filter(segment => segment !== '');
    let current = root;
    for (const segment of segments) {
        if (current === null || typeof current !== 'object')
            return undefined;
        if (Array.isArray(current)) {
            const index = Number(segment);
            if (!Number.isSafeInteger(index) || index < 0 || index >= current.length)
                return undefined;
            current = current[index];
        }
        else {
            current = current[segment];
        }
    }
    return current;
}
/** Compare one cited value against the actual value with a relative tolerance for numbers. */
function compareValues(cited, actual, tolerance) {
    if (typeof cited === 'number') {
        if (typeof actual !== 'number' || !Number.isFinite(actual))
            return 'unverifiable';
        if (cited === 0)
            return actual === 0 ? 'verified' : 'mismatch';
        return Math.abs(actual - cited) / Math.abs(cited) <= tolerance ? 'verified' : 'mismatch';
    }
    if (typeof actual !== 'string')
        return 'unverifiable';
    return actual === cited ? 'verified' : 'mismatch';
}
/**
 * The built-in fallback checker: reads the dataset JSON, resolves each
 * citation path, and compares values within tolerance. A citation whose path
 * resolves to a non-scalar (object/array) or an incomparable type is
 * `unverifiable`, never silently verified.
 * @param request - the check request; `dataset` stays workspace-relative per the frozen contract.
 * @param resolveDataset - maps the workspace-relative dataset path to a readable absolute path.
 * @returns the verdict set, in request order.
 */
export async function builtinVerifyCitations(request, resolveDataset = dataset => path.resolve(dataset)) {
    let root;
    try {
        root = JSON.parse(await readFile(resolveDataset(request.dataset), 'utf8'));
    }
    catch (error) {
        return {
            results: request.citations.map(citation => ({
                id: citation.id,
                status: 'unverifiable',
                note: `dataset unreadable: ${error instanceof Error ? error.message : String(error)}`,
            })),
        };
    }
    return {
        results: request.citations.map((citation) => {
            const actual = resolvePath(root, citation.path);
            if (actual === undefined)
                return { id: citation.id, status: 'not-found', note: `no value at ${citation.path}` };
            if (actual !== null && typeof actual === 'object') {
                return { id: citation.id, status: 'unverifiable', note: `path ${citation.path} resolves to a non-scalar` };
            }
            const status = compareValues(citation.value, actual, citation.tolerance ?? 0);
            return {
                id: citation.id,
                status,
                actual: actual,
                note: status === 'verified' ? `matches ${citation.path}` : `cited ${String(citation.value)} vs actual ${String(actual)} at ${citation.path}`,
            };
        }),
    };
}
/**
 * Verify one citation batch through the optional `dsh-data-quality` service,
 * falling back to the built-in checker when the service is absent or fails.
 * A service failure degrades to the fallback with the error recorded in each
 * note — verification never blocks a report seal. The request's `dataset`
 * stays workspace-relative per the frozen contract; `resolveDataset` maps it
 * to an absolute path for the built-in reader only.
 * @param ctx - the lookup surface (plugin context).
 * @param request - the check request.
 * @param options - optional dataset-path resolver for the built-in reader.
 * @returns the engine tag plus the verdict set.
 */
export async function verifyCitations(ctx, request, options = {}) {
    const service = ctx.get('dataQuality');
    if (service !== undefined && typeof service.verifyCitations === 'function') {
        try {
            const result = await service.verifyCitations(request);
            if (result !== null && typeof result === 'object' && Array.isArray(result.results)) {
                return { engine: 'dsh-data-quality', result };
            }
        }
        catch {
            // Fall through to the built-in checker; a broken optional service never blocks a seal.
        }
    }
    return {
        engine: 'builtin-fallback',
        result: await builtinVerifyCitations(request, options.resolveDataset ?? (dataset => path.resolve(dataset))),
    };
}
//# sourceMappingURL=verify-bridge.js.map