/**
 * JSON schema for the bounded {@link FundHeadline} attached to tool results.
 * Kept in the author-facing `ValueSchemaSpec` form so `defineTool` compiles it
 * into both the runtime validator and the inferred TypeScript value type.
 * @module dsh-fund-research/tools/headline-schema
 */

import type { ValueSchemaSpec } from '@deepseek-ai/dsh-tools'

const nullableString = { oneOf: [{ type: 'string' }, { type: 'null' }] } as const
const nullableNumber = { oneOf: [{ type: 'number' }, { type: 'null' }] } as const
const nullableInteger = { oneOf: [{ type: 'integer' }, { type: 'null' }] } as const

const HEADLINE_HOLDING_SCHEMA = {
  type: 'object',
  properties: {
    code: { type: 'string', required: true },
    name: { type: 'string', required: true },
    navPct: { type: 'number', required: true },
  },
  additionalProperties: false,
} as const satisfies ValueSchemaSpec

const HEADLINE_WINDOW_SCHEMA = {
  type: 'object',
  properties: {
    label: { type: 'string', required: true },
    periodReturnPct: { type: 'number', required: true },
    annualizedReturnPct: { type: 'number', required: true },
    volatilityPct: { type: 'number', required: true },
    maxDrawdownPct: { type: 'number', required: true },
    sharpe: { type: 'number', required: true },
  },
  additionalProperties: false,
} as const satisfies ValueSchemaSpec

const HEADLINE_DISTRIBUTION_SCHEMA = {
  type: 'object',
  properties: {
    label: { type: 'string', required: true },
    pct: { type: 'number', required: true },
  },
  additionalProperties: false,
} as const satisfies ValueSchemaSpec

const HEADLINE_BENCHMARK_SCHEMA = {
  type: 'object',
  properties: {
    label: { type: 'string', required: true },
    valuePct: { type: 'number', required: true },
    fundPct: { type: 'number', required: true },
    excessPct: { type: 'number', required: true },
  },
  additionalProperties: false,
} as const satisfies ValueSchemaSpec

const HEADLINE_NAV_SCHEMA = {
  type: 'object',
  properties: {
    t: { type: 'number', required: true },
    nav: { type: 'number', required: true },
  },
  additionalProperties: false,
} as const satisfies ValueSchemaSpec

const HEADLINE_HOLDINGS_SCHEMA = {
  type: 'object',
  properties: {
    top3Pct: { type: 'number', required: true },
    top10Pct: { type: 'number', required: true },
    hhi: { type: 'number', required: true },
    top: { type: 'array', items: HEADLINE_HOLDING_SCHEMA, required: true },
  },
  additionalProperties: false,
} as const satisfies ValueSchemaSpec

const HEADLINE_STYLE_SCHEMA = {
  type: 'object',
  properties: {
    sizeDistribution: { type: 'array', items: HEADLINE_DISTRIBUTION_SCHEMA, required: true },
    valueDistribution: { type: 'array', items: HEADLINE_DISTRIBUTION_SCHEMA, required: true },
    coverage: { type: 'string', required: true },
  },
  additionalProperties: false,
} as const satisfies ValueSchemaSpec

const HEADLINE_MANAGER_SCHEMA = {
  type: 'object',
  properties: {
    name: { type: 'string', required: true },
    tenureStart: { ...nullableString, required: true },
    tenureReturnPct: { ...nullableNumber, required: true },
    managedFundCount: { ...nullableInteger, required: true },
    beatPeerCount: { ...nullableInteger, required: true },
  },
  additionalProperties: false,
} as const satisfies ValueSchemaSpec

const HEADLINE_ALLOCATION_SCHEMA = {
  type: 'object',
  properties: {
    date: { type: 'string', required: true },
    stockPct: { type: 'number', required: true },
    bondPct: { type: 'number', required: true },
    cashPct: { type: 'number', required: true },
  },
  additionalProperties: false,
} as const satisfies ValueSchemaSpec

/** Bounded structured snapshot headline used by tool results. */
export const FUND_HEADLINE_SCHEMA = {
  type: 'object',
  properties: {
    code: { type: 'string', required: true },
    name: { type: 'string', required: true },
    asOfDate: { ...nullableString, required: true },
    latestNav: { type: 'number', required: true },
    latestDate: { type: 'string', required: true },
    windows: { type: 'array', items: HEADLINE_WINDOW_SCHEMA, required: true },
    holdings: { oneOf: [HEADLINE_HOLDINGS_SCHEMA, { type: 'null' }], required: true },
    style: { oneOf: [HEADLINE_STYLE_SCHEMA, { type: 'null' }], required: true },
    manager: { ...HEADLINE_MANAGER_SCHEMA, required: true },
    benchmark: { type: 'array', items: HEADLINE_BENCHMARK_SCHEMA, required: true },
    latestScaleYi: { ...nullableNumber, required: true },
    assetAllocation: { oneOf: [HEADLINE_ALLOCATION_SCHEMA, { type: 'null' }], required: true },
    sparkline: { type: 'array', items: HEADLINE_NAV_SCHEMA, required: true },
  },
  additionalProperties: false,
} as const satisfies ValueSchemaSpec

/** Required or nullable form of the headline schema for outer result objects. */
export const nullableHeadlineSchema = {
  oneOf: [FUND_HEADLINE_SCHEMA, { type: 'null' }],
  required: true,
} as const

/** Required form of the headline schema for outer result objects. */
export const requiredHeadlineSchema = {
  ...FUND_HEADLINE_SCHEMA,
  required: true,
} as const
