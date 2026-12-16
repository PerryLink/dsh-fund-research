/**
 * Author-facing schema for the `fund_compare` canonical value.
 * @module dsh-fund-research/tools/compare-schema
 */

import type { ValueSchemaSpec } from '@deepseek-ai/dsh-tools'
import { requiredHeadlineSchema } from './headline-schema.ts'

export const COMPARISON_WINDOW_SCHEMA = {
  type: 'object',
  properties: {
    label: { type: 'string', required: true },
    start: { type: 'string', required: true },
    end: { type: 'string', required: true },
    days: { type: 'integer', required: true },
    periodReturnPct: { type: 'number', required: true },
    annualizedReturnPct: { type: 'number', required: true },
    volatilityPct: { type: 'number', required: true },
    maxDrawdownPct: { type: 'number', required: true },
    sharpe: { type: 'number', required: true },
  },
  additionalProperties: false,
} as const satisfies ValueSchemaSpec

const PER_FUND_WEIGHT_SCHEMA = {
  type: 'object',
  properties: {
    code: { type: 'string', required: true },
    navPct: { type: 'number', required: true },
  },
  additionalProperties: false,
} as const satisfies ValueSchemaSpec

const COMMON_HOLDING_SCHEMA = {
  type: 'object',
  properties: {
    code: { type: 'string', required: true },
    name: { type: 'string', required: true },
    funds: { type: 'integer', required: true },
    combinedNavPct: { type: 'number', required: true },
    perFund: { type: 'array', items: PER_FUND_WEIGHT_SCHEMA, required: true },
  },
  additionalProperties: false,
} as const satisfies ValueSchemaSpec

const COMPARISON_FUND_SCHEMA = {
  type: 'object',
  properties: {
    code: { type: 'string', required: true },
    name: { type: 'string', required: true },
    snapshotPath: { type: 'string', required: true },
    snapshotSha256: { type: 'string', required: true },
    live: { type: 'boolean', required: true },
    gaps: { type: 'array', items: { type: 'string' }, required: true },
    headline: requiredHeadlineSchema,
    window: { oneOf: [COMPARISON_WINDOW_SCHEMA, { type: 'null' }], required: true },
  },
  additionalProperties: false,
} as const satisfies ValueSchemaSpec

const FAILED_FUND_SCHEMA = {
  type: 'object',
  properties: {
    code: { type: 'string', required: true },
    error: { type: 'string', required: true },
  },
  additionalProperties: false,
} as const satisfies ValueSchemaSpec

/** Canonical output schema for `fund_compare`. */
export const FUND_COMPARE_SCHEMA = {
  type: 'object',
  properties: {
    kind: { type: 'string', const: 'comparison', required: true },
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
    funds: { type: 'array', items: COMPARISON_FUND_SCHEMA, required: true },
    commonHoldings: { type: 'array', items: COMMON_HOLDING_SCHEMA, required: true },
    gaps: { type: 'array', items: { type: 'string' }, required: true },
    failed: { type: 'array', items: FAILED_FUND_SCHEMA, required: true },
  },
  additionalProperties: false,
} as const satisfies ValueSchemaSpec
