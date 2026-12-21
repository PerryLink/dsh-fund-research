/**
 * Optional human-facing `/fund-research` command. It is mounted through
 * `ctx.inject(['commands'], ...)`, so a profile without the command service is
 * unaffected, and it runs host-side against the workspace without creating a
 * model message.
 * @module dsh-fund-research/commands
 */
import type { Context } from '@deepseek-ai/cordis';
import type { ResolvedConfig } from './config.js';
/**
 * Register the optional command on a context that already provides `commands`.
 * @param ctx - the command-service context.
 * @param config - resolved plugin config.
 */
export declare function registerFundResearchCommand(ctx: Context, config: ResolvedConfig): void;
//# sourceMappingURL=commands.d.ts.map