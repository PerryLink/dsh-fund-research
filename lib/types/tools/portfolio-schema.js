/**
 * Author-facing schema for the `fund_portfolio` canonical value.
 * @module dsh-fund-research/tools/portfolio-schema
 */
import { COMPARISON_WINDOW_SCHEMA } from "./compare-schema.js";
import { requiredHeadlineSchema } from "./headline-schema.js";
const PORTFOLIO_FUND_SCHEMA = {
    type: 'object',
    properties: {
        code: { type: 'string', required: true },
        name: { type: 'string', required: true },
        weight: { type: 'number', required: true },
        snapshotPath: { type: 'string', required: true },
        snapshotSha256: { type: 'string', required: true },
        live: { type: 'boolean', required: true },
        gaps: { type: 'array', items: { type: 'string' }, required: true },
        headline: requiredHeadlineSchema,
        window: { oneOf: [COMPARISON_WINDOW_SCHEMA, { type: 'null' }], required: true },
    },
    additionalProperties: false,
};
const EXPOSURE_FUND_SCHEMA = {
    type: 'object',
    properties: {
        code: { type: 'string', required: true },
        weight: { type: 'number', required: true },
        navPct: { type: 'number', required: true },
    },
    additionalProperties: false,
};
const PORTFOLIO_EXPOSURE_SCHEMA = {
    type: 'object',
    properties: {
        code: { type: 'string', required: true },
        name: { type: 'string', required: true },
        weightedNavPct: { type: 'number', required: true },
        funds: { type: 'array', items: EXPOSURE_FUND_SCHEMA, required: true },
    },
    additionalProperties: false,
};
/** Canonical output schema for `fund_portfolio`. */
export const FUND_PORTFOLIO_SCHEMA = {
    type: 'object',
    properties: {
        kind: { type: 'string', const: 'portfolio', required: true },
        version: { type: 'string', required: true },
        reportPath: { type: 'string', required: true },
        dataPath: { type: 'string', required: true },
        manifestPath: { type: 'string', required: true },
        reportSha256: { type: 'string', required: true },
        dataSha256: { type: 'string', required: true },
        manifestSha256: { type: 'string', required: true },
        commonEndDate: { type: 'string', required: true },
        windowKey: { type: 'string', enum: ['1y', '3y', 'all'], required: true },
        windowLabel: { type: 'string', required: true },
        asOfDate: { oneOf: [{ type: 'string' }, { type: 'null' }], required: true },
        funds: { type: 'array', items: PORTFOLIO_FUND_SCHEMA, required: true },
        portfolioWindow: { oneOf: [COMPARISON_WINDOW_SCHEMA, { type: 'null' }], required: true },
        exposures: { type: 'array', items: PORTFOLIO_EXPOSURE_SCHEMA, required: true },
        gaps: { type: 'array', items: { type: 'string' }, required: true },
    },
    additionalProperties: false,
};
//# sourceMappingURL=portfolio-schema.js.map