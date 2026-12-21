/**
 * The optional `fund_search` tool: resolve a code or fund name through the
 * public Eastmoney suggestion API, without sealing a report. Search results
 * are only candidates; a full research run still requires `fund_research`.
 * @module dsh-fund-research/tools/search
 */
import { defineTool } from '@deepseek-ai/dsh-tools';
import { parseSearchPage, searchUrl, sha256Of } from "../sources/eastmoney.js";
/** Render search candidates for the model. */
function renderSearch(value) {
    const lines = [
        `基金搜索 "${value.query}" — ${value.count} 个候选（仅供研究参考，不构成投资建议）`,
    ];
    if (value.results.length === 0) {
        lines.push('未找到匹配的基金候选；请补充名称或六位基金代码后重试。');
        return lines.join('\n');
    }
    for (const hit of value.results) {
        const parts = [`- ${hit.code} ${hit.name}`];
        if (hit.type !== '')
            parts.push(`（${hit.type}）`);
        if (hit.latestNav !== null)
            parts.push(`最新净值 ${hit.latestNav}`);
        if (hit.latestDate !== null)
            parts.push(`@ ${hit.latestDate}`);
        if (hit.manager !== null)
            parts.push(`经理 ${hit.manager}`);
        lines.push(parts.join(' '));
    }
    lines.push('候选只用于定位代码；请用 fund_research / fund_snapshot 获取可回溯数据。');
    return lines.join('\n');
}
/**
 * Build the `fund_search` tool definition.
 * @param deps - shared tool dependencies.
 * @returns the registry-ready tool definition.
 */
export function buildSearchTool(deps) {
    return defineTool({
        name: 'fund_search',
        description: 'Resolve a Chinese public fund code or name to candidate funds with the public Eastmoney suggestion API. Returns codes, names, fund type, latest NAV/date, manager and company. Use this before fund_research when only a name is known; research use only — not investment advice.',
        parameters: {
            query: { type: 'string', description: 'Fund name, partial name, pinyin, or six-digit code, e.g. "161725" or "白酒".', required: true },
            limit: { type: 'integer', description: 'Maximum number of fund candidates to return (1-20, default 10).' },
        },
        output: {
            schema: {
                type: 'object',
                properties: {
                    kind: { type: 'string', const: 'search', required: true },
                    query: { type: 'string', required: true },
                    count: { type: 'integer', required: true },
                    results: {
                        type: 'array',
                        required: true,
                        items: {
                            type: 'object',
                            properties: {
                                code: { type: 'string', required: true },
                                name: { type: 'string', required: true },
                                type: { type: 'string', required: true },
                                pinyin: { oneOf: [{ type: 'string' }, { type: 'null' }], required: true },
                                manager: { oneOf: [{ type: 'string' }, { type: 'null' }], required: true },
                                company: { oneOf: [{ type: 'string' }, { type: 'null' }], required: true },
                                latestNav: { oneOf: [{ type: 'number' }, { type: 'null' }], required: true },
                                latestDate: { oneOf: [{ type: 'string' }, { type: 'null' }], required: true },
                            },
                            additionalProperties: false,
                        },
                    },
                    source: {
                        type: 'object',
                        required: true,
                        properties: {
                            url: { type: 'string', required: true },
                            sha256: { type: 'string', required: true },
                            fetchedAt: { type: 'number', required: true },
                            ok: { type: 'boolean', required: true },
                            error: { type: 'string' },
                        },
                        additionalProperties: false,
                    },
                    offline: { type: 'boolean', required: true },
                },
                additionalProperties: false,
            },
            render: (_args, value) => [{ type: 'text', text: renderSearch(value) }],
            presentationMeta: (_args, value) => ({ ...value }),
        },
        presentCall: args => ({ card: 'generic', title: `fund_search ${args.query}`, kind: 'fetch' }),
        async execute(args, exec) {
            const query = typeof args.query === 'string' ? args.query.trim() : '';
            if (query === '' || query.length > 80)
                throw new Error('fund_search query must be 1-80 characters');
            const limit = args.limit ?? 10;
            if (!Number.isSafeInteger(limit) || limit < 1 || limit > 20)
                throw new Error('fund_search limit must be an integer between 1 and 20');
            if (deps.config.offline)
                throw new Error('fund_search requires network access; offline mode is enabled');
            const url = searchUrl(deps.config.searchBaseUrl, query);
            const text = await deps.store.fetcher.fetchText(url, 'https://fund.eastmoney.com/', exec.signal);
            const fetchedAt = Date.now();
            const results = parseSearchPage(text).slice(0, limit);
            return {
                kind: 'search',
                query,
                count: results.length,
                results,
                source: { url, sha256: sha256Of(text), fetchedAt, ok: true },
                offline: deps.config.offline,
            };
        },
    });
}
//# sourceMappingURL=search.js.map