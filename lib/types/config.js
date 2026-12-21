/**
 * Config schema and resolution for `dsh-fund-research`. Every tunable is a
 * validated {@link Config} field changeable from cordis.yml — data-source base
 * URLs, polite-collection pacing, retry budget, snapshot TTL, the risk-free
 * rate, offline mode, and the report root — so no deployment-varying choice is
 * hardcoded. The resolution step validates bounds so misconfiguration fails
 * loud at mount.
 * @module dsh-fund-research/config
 */
import z from '@deepseek-ai/schemastery';
/** Schemastery schema: the loader validates and fills defaults before `apply`. */
export const Config = z.object({
    enabled: z.boolean().default(true),
    promptSection: z.boolean().default(false).volatile(),
    eastmoneyBaseUrl: z.string().default('https://fund.eastmoney.com'),
    f10BaseUrl: z.string().default('https://fundf10.eastmoney.com'),
    quoteBaseUrl: z.string().default('https://push2.eastmoney.com'),
    searchBaseUrl: z.string().default('https://fundsuggest.eastmoney.com'),
    quoteFallbackBaseUrl: z.string().default('https://push2delay.eastmoney.com'),
    requestIntervalMs: z.number().default(1000),
    timeoutMs: z.number().default(15_000),
    retries: z.number().default(2),
    cacheTtlHours: z.number().default(12),
    riskFreeRate: z.number().default(0.02),
    offline: z.boolean().default(false).volatile(),
    reportRoot: z.string().default('fund-reports'),
    styleQuotes: z.boolean().default(true).volatile(),
});
/** Resolve a possibly-live boolean into a getter that always reads the current value. */
function liveBoolean(field, fallback) {
    if (field === undefined)
        return () => fallback;
    if (typeof field === 'boolean')
        return () => field;
    return () => field.get();
}
/** Throw unless `value` is a positive safe integer. */
function assertPositiveInt(name, value) {
    if (!Number.isSafeInteger(value) || value <= 0) {
        throw new TypeError(`${name} must be a positive safe integer, got ${String(value)}`);
    }
}
/** Throw unless `value` is a non-negative safe integer. */
function assertNonNegativeInt(name, value) {
    if (!Number.isSafeInteger(value) || value < 0) {
        throw new TypeError(`${name} must be a non-negative safe integer, got ${String(value)}`);
    }
}
/** Throw unless `value` is a finite number in `[min, max]`. */
function assertFiniteRange(name, value, min, max) {
    if (typeof value !== 'number' || !Number.isFinite(value) || value < min || value > max) {
        throw new TypeError(`${name} must be a finite number in [${min}, ${max}], got ${String(value)}`);
    }
}
/** Throw unless `value` is a non-empty http(s) URL without a trailing slash. */
function assertBaseUrl(name, value) {
    if (!/^https?:\/\/[^/\s]+(?:\/[^/\s]+)*$/u.test(value)) {
        throw new TypeError(`${name} must be an http(s) base URL without a trailing slash, got ${JSON.stringify(value)}`);
    }
}
/**
 * Validate raw values and fill explicit defaults. Invalid bounds throw here —
 * misconfiguration fails loud at mount even without the Schemastery loader.
 * @param config - raw (possibly partial) plugin config.
 * @returns the fully resolved config.
 */
export function resolveConfig(config = {}) {
    const eastmoneyBaseUrl = config.eastmoneyBaseUrl ?? 'https://fund.eastmoney.com';
    const f10BaseUrl = config.f10BaseUrl ?? 'https://fundf10.eastmoney.com';
    const quoteBaseUrl = config.quoteBaseUrl ?? 'https://push2.eastmoney.com';
    const searchBaseUrl = config.searchBaseUrl ?? 'https://fundsuggest.eastmoney.com';
    const quoteFallbackBaseUrl = config.quoteFallbackBaseUrl ?? 'https://push2delay.eastmoney.com';
    assertBaseUrl('eastmoneyBaseUrl', eastmoneyBaseUrl);
    assertBaseUrl('f10BaseUrl', f10BaseUrl);
    assertBaseUrl('quoteBaseUrl', quoteBaseUrl);
    assertBaseUrl('searchBaseUrl', searchBaseUrl);
    if (quoteFallbackBaseUrl !== '')
        assertBaseUrl('quoteFallbackBaseUrl', quoteFallbackBaseUrl);
    const requestIntervalMs = config.requestIntervalMs ?? 1000;
    assertNonNegativeInt('requestIntervalMs', requestIntervalMs);
    const timeoutMs = config.timeoutMs ?? 15_000;
    assertPositiveInt('timeoutMs', timeoutMs);
    const retries = config.retries ?? 2;
    assertNonNegativeInt('retries', retries);
    const cacheTtlHours = config.cacheTtlHours ?? 12;
    assertPositiveInt('cacheTtlHours', cacheTtlHours);
    const riskFreeRate = config.riskFreeRate ?? 0.02;
    assertFiniteRange('riskFreeRate', riskFreeRate, 0, 0.2);
    const reportRoot = config.reportRoot ?? 'fund-reports';
    if (typeof reportRoot !== 'string' || reportRoot.trim() === '') {
        throw new TypeError(`reportRoot must be a non-empty path, got ${JSON.stringify(reportRoot)}`);
    }
    const promptSection = liveBoolean(config.promptSection, false);
    const offline = liveBoolean(config.offline, false);
    const styleQuotes = liveBoolean(config.styleQuotes, true);
    return {
        enabled: config.enabled ?? true,
        get promptSection() { return promptSection(); },
        eastmoneyBaseUrl,
        f10BaseUrl,
        quoteBaseUrl,
        searchBaseUrl,
        quoteFallbackBaseUrl,
        requestIntervalMs,
        timeoutMs,
        retries,
        cacheTtlHours,
        riskFreeRate,
        get offline() { return offline(); },
        reportRoot: reportRoot.trim(),
        get styleQuotes() { return styleQuotes(); },
    };
}
//# sourceMappingURL=config.js.map