import { readFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { runInNewContext } from 'node:vm'
import { describe, expect, it } from 'vitest'

interface VNode {
  type: unknown
  props: Record<string, unknown>
}

interface Registration {
  options: { name?: unknown, key?: unknown }
  component: (props: Record<string, unknown>) => unknown
}

interface ClientPlugin {
  inject: string[]
  apply(ctx: unknown): void
}

interface ClientSpec {
  id: string
  factory(require: (id: string) => unknown): ClientPlugin
}

const source = readFileSync(path.join(path.dirname(path.dirname(fileURLToPath(import.meta.url))), 'client.js'), 'utf8')

function isVNode(value: unknown): value is VNode {
  return typeof value === 'object' && value !== null && 'type' in value && 'props' in value
}

function createElement(type: unknown, props: Record<string, unknown> | null, ...children: unknown[]): VNode {
  const base: Record<string, unknown> = props === null ? {} : props
  return { type, props: { ...base, children: children.length <= 1 ? children[0] : children } }
}

function evaluateClient(): { plugin: ClientPlugin; registrations: Registration[]; locales: Record<string, Record<string, string>>; tabTypes: Array<{ id: string, kind: string, guide?: unknown[] }>; opened: string[] } {
  let captured: ClientSpec | undefined
  runInNewContext(source, {
    window: { __ModuleLoader__: { load: (spec: ClientSpec) => { captured = spec } } },
  })
  if (captured === undefined) throw new Error('client.js did not register a module')
  const react = {
    createElement,
    useState: (initial: unknown) => [initial, () => undefined],
    useEffect: () => undefined,
  }
  const plugin = captured.factory(name => {
    if (name === 'react') return react
    throw new Error(`unexpected browser module request: ${name}`)
  })
  const registrations: Registration[] = []
  const locales: Record<string, Record<string, string>> = {}
  const tabTypes: Array<{ id: string, kind: string, guide?: unknown[] }> = []
  const opened: string[] = []
  const ctx = {
    effect: (callback: () => unknown) => {
      callback()
      return () => undefined
    },
    locale: {
      register: (_namespace: string, dictionaries: Record<string, Record<string, string>>) => {
        Object.assign(locales, dictionaries)
        return () => undefined
      },
      bind: () => (key: string) => locales.en?.[key] ?? key,
    },
    slots: {
      inject: (_name: string, callback: () => void) => callback(),
      register: (options: Registration['options'], component: Registration['component']) => {
        registrations.push({ options, component })
        return () => undefined
      },
    },
    inject: (_names: string[], callback: (scope: unknown) => void) => callback(ctx),
    sidebarRightTabs: {
      register: (definition: { id: string, kind: string, guide?: unknown[] }) => {
        tabTypes.push(definition)
        return () => undefined
      },
    },
    sidebarRight: {
      openResource: (address: string) => { opened.push(address) },
    },
  }
  plugin.apply(ctx)
  return { plugin, registrations, locales, tabTypes, opened }
}

function render(node: unknown, t: (key: string) => string): string {
  if (node === null || node === undefined || typeof node === 'boolean') return ''
  if (typeof node === 'string' || typeof node === 'number') return String(node)
  if (Array.isArray(node)) return node.map(child => render(child, t)).join('')
  if (!isVNode(node)) return ''
  if (typeof node.type === 'function') return render(node.type({ ...node.props, t: node.props.t ?? t }), t)
  if (node.type === 'style') return ''
  return render(node.props.children, t)
}

function buttons(node: unknown): VNode[] {
  if (node === null || node === undefined || typeof node !== 'object') return []
  if (Array.isArray(node)) return node.flatMap(child => buttons(child))
  if (!isVNode(node)) return []
  if (typeof node.type === 'function') return buttons(node.type(node.props))
  return node.type === 'button' ? [node, ...buttons(node.props.children)] : buttons(node.props.children)
}

function components(): { research: Registration['component']; snapshot: Registration['component']; search: Registration['component']; compare: Registration['component']; portfolio: Registration['component']; locales: Record<string, Record<string, string>> } {
  const { registrations, locales } = evaluateClient()
  const research = registrations.find(registration => registration.options.key === 'fund_research')?.component
  const snapshot = registrations.find(registration => registration.options.key === 'fund_snapshot')?.component
  const search = registrations.find(registration => registration.options.key === 'fund_search')?.component
  const compare = registrations.find(registration => registration.options.key === 'fund_compare')?.component
  const portfolio = registrations.find(registration => registration.options.key === 'fund_portfolio')?.component
  if (research === undefined || snapshot === undefined || search === undefined || compare === undefined || portfolio === undefined) throw new Error('expected fund_research, fund_snapshot, fund_search, fund_compare and fund_portfolio tool views')
  return { research, snapshot, search, compare, portfolio, locales }
}

const fund = {
  code: '161725',
  name: '招商中证白酒指数(LOF)A',
  latestNav: 0.5617,
  latestDate: '2026-12-15',
  windows: [{ label: '近1年', periodReturnPct: -29.74, annualizedReturnPct: -29.74, volatilityPct: 24.1, maxDrawdownPct: 40.8869, sharpe: -1.2 }],
  holdings: { top3Pct: 45.1, top10Pct: 80.2, hhi: 200, top: [] },
  style: null,
  manager: { name: '侯昊', tenureStart: '2017-01-01', tenureReturnPct: 100, managedFundCount: 3, beatPeerCount: 2 },
  benchmark: [],
  latestScaleYi: 197.4,
  assetAllocation: null,
  sparkline: [{ t: 1, nav: 0.5 }, { t: 2, nav: 0.6 }],
}

describe('browser tool cards', () => {
  it('registers the keyed tool views, the row settings card, and both locale dictionaries', () => {
    const { plugin, registrations, locales } = evaluateClient()
    expect(plugin.inject).toEqual(['slots', 'locale'])
    const toolViews = registrations.filter(registration => registration.options.name === 'tool.call.toolview')
    expect(toolViews.map(registration => registration.options.key).sort()).toEqual(['fund_compare', 'fund_portfolio', 'fund_research', 'fund_search', 'fund_snapshot'])
    expect(registrations.some(registration => registration.options.name === 'plugins.row.config'
      && registration.options.key === 'dsh-fund-research#dsh-fund-research')).toBe(true)
    expect(Object.keys(locales).sort()).toEqual(['en', 'zh'])
    expect(locales.en?.title).toBe('Fund research')
    expect(locales.zh?.title).toBe('基金研究')
  })

  it('renders a sealed research result with metrics, verdicts, gaps, and an open-report action', () => {
    const { research, locales } = components()
    const t = (key: string) => locales.en?.[key] ?? key
    const opened: string[] = []
    const card = research({
      phase: 'result',
      toolName: 'fund_research',
      openFile: (target: string) => opened.push(target),
      t,
      block: {
        isError: false,
        content: [{ type: 'text', text: 'report sealed' }],
        meta: {
          kind: 'sealed',
          code: '161725',
          name: '招商中证白酒指数(LOF)A',
          version: '20261216-000000',
          reportPath: 'fund-reports/161725/20261216-000000/report.md',
          manifestPath: 'fund-reports/161725/20261216-000000/manifest.json',
          snapshotPath: 'fund-reports/161725/20261216-000000/snapshot.json',
          live: true,
          offline: false,
          asOfDate: null,
          verdicts: { verified: 43, mismatch: 0, notFound: 0, unverifiable: 0 },
          gaps: ['quotes'],
          headline: fund,
        },
      },
    })
    const text = render(card, t)
    expect(text).toContain('Fund research · 招商中证白酒指数(LOF)A（161725）')
    expect(text).toContain('Latest NAV')
    expect(text).toContain('0.5617')
    expect(text).toContain('-29.74%')
    expect(text).toContain('43 verified')
    expect(text).toContain('Data gaps: quotes')
    expect(text).toContain('Open report')
    const button = buttons(card).find(node => node.props.title === 'fund-reports/161725/20261216-000000/report.md')
    expect(button).toBeDefined()
    if (button !== undefined && typeof button.props.onClick === 'function') button.props.onClick()
    expect(opened).toEqual(['fund-reports/161725/20261216-000000/report.md'])
  })

  it('renders snapshot, summary, background, and in-flight states without throwing', () => {
    const { research, snapshot, locales } = components()
    const t = (key: string) => locales.en?.[key] ?? key
    const snapshotCard = snapshot({
      phase: 'result',
      toolName: 'fund_snapshot',
      t,
      block: {
        isError: false,
        content: [],
        meta: {
          kind: 'snapshot',
          code: '161725',
          name: '招商中证白酒指数(LOF)A',
          asOf: '2026-12-15',
          latestNav: 0.5617,
          returns: { month1: '1', month3: '2', month6: '3', year1: '-29.74' },
          latestScaleYi: 197.4,
          manager: '侯昊',
          top3: [{ code: '600519', name: '贵州茅台', navPct: 17.28 }],
          gaps: [],
          live: true,
        },
      },
    })
    expect(render(snapshotCard, t)).toContain('Fund snapshot · 招商中证白酒指数(LOF)A（161725）')
    expect(render(snapshotCard, t)).toContain('贵州茅台 17.28%')

    const summaryCard = research({
      phase: 'result',
      toolName: 'fund_research',
      t,
      block: {
        isError: false,
        content: [],
        meta: {
          kind: 'summary',
          count: 2,
          failed: 1,
          funds: [
            {
              code: '161725',
              name: '招商中证白酒指数(LOF)A',
              reportPath: 'fund-reports/161725/report.md',
              verdicts: { verified: 10, mismatch: 0, notFound: 0, unverifiable: 0 },
              gaps: ['holdings'],
              error: null,
              metrics: { latestNav: 0.5, latestDate: '2026-12-15', window: { label: '近1年', periodReturnPct: -2, maxDrawdownPct: 3, sharpe: -0.1 }, latestScaleYi: 1, top3Pct: 2, manager: '侯昊' },
            },
            { code: '000001', name: null, reportPath: null, verdicts: null, gaps: [], error: 'source failed', metrics: null },
          ],
        },
      },
    })
    const summaryText = render(summaryCard, t)
    expect(summaryText).toContain('2 funds')
    expect(summaryText).toContain('1 failed')
    expect(summaryText).toContain('source failed')
    expect(summaryText).toContain('Data gaps: holdings')

    const background = render(research({
      phase: 'result',
      toolName: 'fund_research',
      t,
      block: { isError: false, content: [], meta: { kind: 'background', jobId: 'fund-report-abc' } },
    }), t)
    expect(background).toContain('Background job')
    expect(background).toContain('fund-report-abc')

    const inFlight = research({ phase: 'start', toolName: 'fund_research', t, block: {} })
    expect(render(inFlight, t)).toContain('running')
  })

  it('renders search candidates', () => {
    const { search, locales } = components()
    const t = (key: string) => locales.en?.[key] ?? key
    const card = search({
      phase: 'result',
      toolName: 'fund_search',
      t,
      block: {
        isError: false,
        content: [],
        meta: {
          kind: 'search',
          query: '白酒',
          count: 2,
          results: [
            { code: '161725', name: '招商中证白酒指数(LOF)A', type: '指数型-股票', latestNav: 0.6231, latestDate: '2026-12-15' },
            { code: '012414', name: '招商中证白酒指数(LOF)C', type: '指数型-股票', latestNav: 0.6, latestDate: '2026-12-15' },
          ],
        },
      },
    })
    const text = render(card, t)
    expect(text).toContain('Fund search · 白酒')
    expect(text).toContain('2 results')
    expect(text).toContain('161725 招商中证白酒指数(LOF)A')
  })

  it('renders a comparison with aligned metrics and common holdings', () => {
    const { compare, locales } = components()
    const t = (key: string) => locales.en?.[key] ?? key
    const card = compare({
      phase: 'result',
      toolName: 'fund_compare',
      t,
      block: {
        isError: false,
        content: [],
        meta: {
          kind: 'comparison',
          windowLabel: '近1年',
          commonEndDate: '2026-12-15',
          funds: [
            { code: '161725', name: '招商中证白酒指数(LOF)A', window: { label: '近1年', periodReturnPct: -2, maxDrawdownPct: 3, sharpe: -0.1 }, latestNav: 0.5, latestDate: '2026-12-15', manager: '侯昊', gaps: [], snapshotPath: 'fund-reports/compare/v/snapshots/161725.json' },
            { code: '000001', name: '测试基金B', window: null, gaps: ['holdings'] },
          ],
          commonHoldings: [{ code: '600519', name: '贵州茅台', funds: 2, combinedNavPct: 20.1 }],
          failed: [{ code: '000002', error: 'source failed' }],
          gaps: ['holdings'],
          reportPath: 'fund-reports/compare/v/report.md',
          manifestPath: 'fund-reports/compare/v/manifest.json',
        },
      },
    })
    const text = render(card, t)
    expect(text).toContain('Fund compare · 2 funds')
    expect(text).toContain('161725 招商中证白酒指数(LOF)A')
    expect(text).toContain('Common holdings')
    expect(text).toContain('贵州茅台 (2)')
    expect(text).toContain('000002: source failed')
  })

  it('renders a weighted portfolio with a portfolio and per-fund window', () => {
    const { portfolio, locales } = components()
    const t = (key: string) => locales.en?.[key] ?? key
    const card = portfolio({
      phase: 'result',
      toolName: 'fund_portfolio',
      t,
      block: {
        isError: false,
        content: [],
        meta: {
          kind: 'portfolio',
          windowLabel: '近1年',
          commonEndDate: '2026-12-15',
          portfolioWindow: { label: '近1年', periodReturnPct: 3, maxDrawdownPct: 4, sharpe: 0.5 },
          funds: [
            { code: '161725', name: '招商中证白酒指数(LOF)A', weight: 0.6, window: { label: '近1年', periodReturnPct: -2, maxDrawdownPct: 3, sharpe: -0.1 }, snapshotPath: 'fund-reports/portfolio/v/snapshots/161725.json', gaps: [] },
            { code: '000001', name: '测试基金B', weight: 0.4, window: { label: '近1年', periodReturnPct: 10, maxDrawdownPct: 1, sharpe: 1 }, snapshotPath: 'fund-reports/portfolio/v/snapshots/000001.json', gaps: [] },
          ],
          exposures: [{ code: '600519', name: '贵州茅台', weightedNavPct: 10.3, funds: [{ code: '161725', weight: 0.6, navPct: 17.28 }] }],
          gaps: [],
          reportPath: 'fund-reports/portfolio/v/report.md',
          manifestPath: 'fund-reports/portfolio/v/manifest.json',
        },
      },
    })
    const text = render(card, t)
    expect(text).toContain('Fund portfolio · 2 funds')
    expect(text).toContain('Weighted top-10 exposure')
    expect(text).toContain('贵州茅台 (10.3%)')
    expect(text).toContain('weight 0.6')
  })

  it('renders the bundle row settings card with its volatile switches', () => {
    const { registrations, locales } = evaluateClient()
    const t = (key: string) => locales.en?.[key] ?? key
    const registration = registrations.find(entry => entry.options.name === 'plugins.row.config')
    expect(registration?.options.key).toBe('dsh-fund-research#dsh-fund-research')
    if (registration === undefined) return
    const summary = render(registration.component({ view: 'summary', t }), t)
    expect(summary).toContain('Live prompt, offline, and valuation-quote switches.')
    const card = registration.component({
      view: 'page',
      t,
      form: {
        state: {
          status: 'ready',
          writable: true,
          revision: 3,
          value: { promptSection: false, offline: true, styleQuotes: true },
        },
        mutate: async () => true,
      },
    })
    const text = render(card, t)
    expect(text).toContain('Fund research settings')
    expect(text).toContain('Offline mode')
    expect(text).toContain('Valuation quotes for style attribution')
    expect(text).toContain('Save')
    expect(text).toContain('On')
  })

  it('registers the report-index sidebar type and renders projected artifacts', () => {
    const { registrations, locales, tabTypes } = evaluateClient()
    const t = (key: string) => locales.en?.[key] ?? key
    const type = tabTypes.find(entry => entry.kind === 'fundResearchReports')
    expect(type?.id).toBe('dsh-fund-research/reports')
    expect(type?.guide).toHaveLength(1)
    const registration = registrations.find(entry => entry.options.name === 'sidebar.right.pane.tab'
      && entry.options.key === 'dsh-fund-research/reports')
    if (registration === undefined) throw new Error('report tab body is not registered')
    const opened: string[] = []
    const card = registration.component({
      t,
      openFile: (path: string) => opened.push(path),
      useProjection: (key: string) => key === 'fundResearch'
        ? {
            artifacts: [
              { kind: 'report', at: 2, title: '报告 161725 招商中证白酒', code: '161725', name: '招商中证白酒', reportPath: 'fund-reports/161725/v/report.md', manifestPath: 'fund-reports/161725/v/manifest.json', gaps: [] },
              { kind: 'comparison', at: 1, title: '基金对比 161725 / 000001', windowLabel: '近1年', reportPath: 'fund-reports/compare/v/report.md', gaps: ['quotes'] },
            ],
          }
        : undefined,
    })
    const text = render(card, t)
    expect(text).toContain('Fund reports')
    expect(text).toContain('报告 161725 招商中证白酒')
    expect(text).toContain('基金对比 161725 / 000001')
    expect(text).toContain('quotes')
  })
})
