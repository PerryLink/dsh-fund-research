/**
 * Optional human-facing `/fund-research` command. It is mounted through
 * `ctx.inject(['commands'], ...)`, so a profile without the command service is
 * unaffected, and it runs host-side against the workspace without creating a
 * model message.
 * @module dsh-fund-research/commands
 */
import { listFundReports } from "./reports.js";
import { latestFundHeadline } from "./reports.js";
import { resolveWorkspaceOf } from "./tools/shared.js";
function isCommandsLike(value) {
    if (typeof value !== 'object' || value === null)
        return false;
    return typeof value.register === 'function';
}
/** Validate a fund code in a command argument without throwing. */
function commandCode(value) {
    if (value === undefined || !/^\d{6}$/u.test(value))
        return null;
    return value;
}
/** Render the compact brief used by `latest` and `headline`. */
function renderBrief(code, headline, reportPath) {
    if (headline === null)
        return `No sealed snapshot found for fund ${code}. Run fund_research once, then try again.`;
    const window = headline.windows.find(entry => entry.label === '近1年') ?? headline.windows[0];
    const lines = [
        `${headline.name}（${code}）`,
        `最新净值 ${headline.latestNav}（${headline.latestDate}）`,
    ];
    if (window !== undefined) {
        lines.push(`${window.label}：收益 ${window.periodReturnPct}% / 最大回撤 ${window.maxDrawdownPct}% / Sharpe ${window.sharpe}`);
    }
    if (headline.manager.name !== '')
        lines.push(`基金经理：${headline.manager.name}`);
    if (headline.holdings !== null && headline.holdings.top.length > 0) {
        lines.push(`前三大重仓：${headline.holdings.top.slice(0, 3).map(row => `${row.name} ${row.navPct}%`).join('、')}`);
    }
    if (headline.manager.tenureReturnPct !== null)
        lines.push(`经理任期回报（数据源口径）：${headline.manager.tenureReturnPct}%`);
    if (reportPath !== null)
        lines.push(`报告：${reportPath}`);
    return lines.join('\n');
}
/**
 * Register the optional command on a context that already provides `commands`.
 * @param ctx - the command-service context.
 * @param config - resolved plugin config.
 */
export function registerFundResearchCommand(ctx, config) {
    const commands = ctx.get('commands');
    if (!isCommandsLike(commands))
        return;
    ctx.effect(() => commands.register({
        name: 'fund-research',
        description: 'List sealed fund reports or show the latest report headline for one fund',
        async handler(invocation) {
            const cwd = await resolveWorkspaceOf(ctx, invocation.agent, invocation.signal);
            const input = invocation.rawInput.trim();
            const tokens = input === '' ? [] : input.split(/\s+/u);
            const action = tokens[0] ?? 'list';
            const rest = tokens.slice(1);
            if (action === 'list') {
                const filter = rest.join(' ');
                const reports = await listFundReports(config, cwd, 20, filter);
                if (reports.length === 0) {
                    return { kind: 'success', text: filter === '' ? 'No sealed fund reports found in this workspace.' : `No sealed fund report matches ${JSON.stringify(filter)}.` };
                }
                return {
                    kind: 'success',
                    text: reports.map(report => `${report.code} ${report.name ?? ''} ${report.version}${report.gaps.length === 0 ? '' : ` gaps=${report.gaps.join(',')}`} → ${report.reportPath}`).join('\n'),
                };
            }
            if (action === 'latest' || action === 'headline') {
                const code = commandCode(rest[0]);
                if (code === null)
                    return { kind: 'error', text: 'Usage: /fund-research latest|headline <six-digit fund code>' };
                const headline = await latestFundHeadline(config, cwd, code);
                const reports = action === 'latest' ? await listFundReports(config, cwd, 20, code) : [];
                return {
                    kind: 'success',
                    text: renderBrief(code, headline, action === 'latest' ? reports.find(report => report.code === code)?.reportPath ?? null : null),
                };
            }
            return { kind: 'error', text: 'Usage: /fund-research [list [filter] | latest <code> | headline <code>]' };
        },
    }), 'dsh-fund-research: command');
}
//# sourceMappingURL=commands.js.map