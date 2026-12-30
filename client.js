// dsh-fund-research browser half.
// Plain browser script: no import/export. Loaded by DSH client-modules through
// package.json#dsh.client and exports["./client"].
window.__ModuleLoader__.load({
  id: 'dsh-fund-research',
  factory(require) {
    const React = require('react')
    const h = React.createElement
    const NS = 'dshFundResearch'

    const en = {
      title: 'Fund research',
      snapshot: 'Fund snapshot',
      search: 'Fund search',
      compare: 'Fund compare',
      portfolio: 'Fund portfolio',
      summary: 'Fund research',
      background: 'Fund research',
      preparing: 'preparing',
      running: 'running',
      failed: 'failed',
      sealed: 'sealed',
      latestNav: 'Latest NAV',
      latestDate: 'as of',
      oneYear: '1Y',
      maxDrawdown: 'Max drawdown',
      sharpe: 'Sharpe',
      scale: 'Scale (100M CNY)',
      manager: 'Manager',
      top3: 'Top 3 holdings',
      navTrend: 'NAV trend',
      dataGaps: 'Data gaps',
      openReport: 'Open report',
      openManifest: 'Open manifest',
      openSnapshot: 'Open snapshot',
      openCard: 'Open card',
      verified: 'verified',
      mismatch: 'mismatch',
      notFound: 'not found',
      unverifiable: 'unverifiable',
      funds: 'funds',
      failedFunds: 'failed',
      output: 'Tool output',
      backgroundJob: 'Background job',
      results: 'results',
      noResults: 'No matching fund candidates.',
      commonHoldings: 'Common holdings',
      weightedExposures: 'Weighted top-10 exposure',
      noCommonHoldings: 'No common top-10 holdings found across the compared funds.',
      weight: 'weight',
      offline: 'offline',
      realtime: 'live',
      cache: 'snapshot reuse',
      settingsTitle: 'Fund research settings',
      settingsSummary: 'Live prompt, offline, and valuation-quote switches.',
      settingsIntro: 'These live toggles are written to your profile immediately. Other options (report root, endpoints, pacing, risk-free rate) remain in cordis.patch.yml.',
      settingsPromptSection: 'Prompt section',
      settingsPromptSectionHint: 'Include the fund-research role statement in the system prompt for this profile.',
      settingsOffline: 'Offline mode',
      settingsOfflineHint: 'Never send requests; read sealed snapshots only.',
      settingsStyleQuotes: 'Valuation quotes for style attribution',
      settingsStyleQuotesHint: 'Fetch per-stock market-cap/PE/PB quotes; disabling declares a style-attribution gap.',
      settingsNotWritable: 'This profile configuration is read-only here.',
      settingsUnavailable: 'The settings service is not serving this entry.',
      settingsLoading: 'Loading configuration…',
      settingsNoForm: 'No configuration form is available for this entry.',
      settingsSave: 'Save',
      settingsDiscard: 'Discard',
      settingsSaving: 'Saving…',
      settingsSaveError: 'The host rejected the change; the previous values remain.',
      settingsOn: 'On',
      settingsOff: 'Off',
      settingsOrdinaryNote: 'Other fields remain in cordis.patch.yml; ordinary fields take effect after a profile reload.',
      reportsTab: 'Fund reports',
      reportsTabHint: 'Session index of sealed reports, comparisons, portfolios, and snapshots.',
      reportsTitle: 'Fund reports',
      reportsSubtitle: 'Reports, comparisons, portfolios, and snapshots from this session.',
      reportsEmpty: 'No fund-research artifacts in this session yet. Run fund_research, fund_compare, or fund_portfolio.',
      reportsKindReport: 'Report',
      reportsKindComparison: 'Comparison',
      reportsKindPortfolio: 'Portfolio',
      reportsKindSnapshot: 'Snapshot',
      reportsKindSummary: 'Summary',
      reportsKindSearch: 'Search',
      reportsKindBackground: 'Background',
    }
    const zh = {
      title: '基金研究',
      snapshot: '基金快照',
      search: '基金搜索',
      compare: '基金对比',
      portfolio: '基金组合',
      summary: '基金研究',
      background: '基金研究',
      preparing: '准备中',
      running: '运行中',
      failed: '失败',
      sealed: '已封存',
      latestNav: '最新净值',
      latestDate: '截至',
      oneYear: '近1年',
      maxDrawdown: '最大回撤',
      sharpe: 'Sharpe',
      scale: '规模（亿）',
      manager: '基金经理',
      top3: '前三大重仓',
      navTrend: '净值走势',
      dataGaps: '数据缺口',
      openReport: '打开报告',
      openManifest: '打开清单',
      openSnapshot: '打开快照',
      openCard: '打开快照卡',
      verified: '已验证',
      mismatch: '不匹配',
      notFound: '未找到',
      unverifiable: '不可核验',
      funds: '只基金',
      failedFunds: '失败',
      output: '工具输出',
      backgroundJob: '后台任务',
      results: '个候选',
      noResults: '未找到匹配的基金候选。',
      commonHoldings: '共同重仓',
      weightedExposures: '加权重仓暴露',
      noCommonHoldings: '所选基金前十大重仓中没有共同持有的股票。',
      weight: '权重',
      offline: '离线',
      realtime: '实时采集',
      cache: '快照复用',
      settingsTitle: '基金研究设置',
      settingsSummary: '实时调整角色提示、离线模式和估值行情开关。',
      settingsIntro: '这些实时开关会立即写入 profile；报告根目录、端点、限速、无风险利率等普通配置仍在 cordis.patch.yml 中。',
      settingsPromptSection: '角色提示段',
      settingsPromptSectionHint: '把基金研究角色说明加入本 profile 的 system prompt。',
      settingsOffline: '离线模式',
      settingsOfflineHint: '永不发请求，只读已封存快照。',
      settingsStyleQuotes: '风格归因估值行情',
      settingsStyleQuotesHint: '抓取个股总市值/PE/PB；关闭后风格归因声明数据缺口。',
      settingsNotWritable: '当前 profile 配置在此处为只读。',
      settingsUnavailable: 'settings 服务未提供此配置项。',
      settingsLoading: '正在加载配置……',
      settingsNoForm: '此配置项没有可用的配置表单。',
      settingsSave: '保存',
      settingsDiscard: '放弃修改',
      settingsSaving: '保存中……',
      settingsSaveError: '宿主拒绝了本次修改，先前值保持不变。',
      settingsOn: '开',
      settingsOff: '关',
      settingsOrdinaryNote: '其他字段仍在 cordis.patch.yml 中；普通字段需要 profile 重载后生效。',
      reportsTab: '基金报告索引',
      reportsTabHint: '本会话已封存报告、对比、组合与快照的索引。',
      reportsTitle: '基金报告索引',
      reportsSubtitle: '本会话的报告、对比、组合与快照。',
      reportsEmpty: '本会话还没有基金研究产物；运行 fund_research、fund_compare 或 fund_portfolio 后出现在这里。',
      reportsKindReport: '报告',
      reportsKindComparison: '对比',
      reportsKindPortfolio: '组合',
      reportsKindSnapshot: '快照',
      reportsKindSummary: '汇总',
      reportsKindSearch: '搜索',
      reportsKindBackground: '后台任务',
    }

    const COLORS = {
      text: 'var(--dsw-alias-label-primary)',
      secondary: 'var(--dsw-alias-label-secondary)',
      tertiary: 'var(--dsw-alias-label-tertiary)',
      border: 'var(--dsw-alias-border-l2)',
      surface: 'var(--dsw-alias-bg-layer-1)',
      link: 'var(--dsw-alias-link)',
      success: 'var(--dsw-alias-state-success-primary)',
      error: 'var(--dsw-alias-state-error-primary)',
      warn: 'var(--dsw-alias-state-warn-primary)',
    }

    const CARD = {
      display: 'flex',
      flexDirection: 'column',
      gap: 6,
      padding: '8px 10px',
      border: `0.5px solid ${COLORS.border}`,
      borderRadius: 10,
      background: COLORS.surface,
      color: COLORS.text,
      fontFamily: 'inherit',
      fontSize: 12,
      lineHeight: 1.5,
      minWidth: 0,
    }
    const ROW = { display: 'flex', flexWrap: 'wrap', gap: 6, alignItems: 'baseline', minWidth: 0 }
    const METRICS = {
      display: 'grid',
      gridTemplateColumns: 'repeat(auto-fit, minmax(84px, 1fr))',
      gap: 8,
      padding: '2px 0',
    }
    const LINK_BUTTON = {
      border: 0,
      padding: 0,
      background: 'transparent',
      color: COLORS.link,
      font: 'inherit',
      fontWeight: 500,
      cursor: 'pointer',
      textAlign: 'left',
      textDecoration: 'underline',
      overflowWrap: 'anywhere',
    }

    function isRecord(value) {
      return typeof value === 'object' && value !== null && !Array.isArray(value)
    }

    function finite(value) {
      return typeof value === 'number' && Number.isFinite(value) ? value : null
    }

    function textOf(block) {
      if (!isRecord(block) || !Array.isArray(block.content)) return ''
      return block.content
        .map(part => isRecord(part) && part.type === 'text' && typeof part.text === 'string' ? part.text : '')
        .filter(Boolean)
        .join('\n')
    }

    function translateOf(raw) {
      return typeof raw === 'function' ? raw : key => key
    }

    function readCounts(value) {
      if (!isRecord(value)) return null
      const counts = {}
      for (const key of ['verified', 'mismatch', 'notFound', 'unverifiable']) {
        const count = value[key]
        if (!Number.isInteger(count) || count < 0) return null
        counts[key] = count
      }
      return counts
    }

    function readWindow(headline) {
      if (!isRecord(headline) || !Array.isArray(headline.windows)) return null
      const windows = headline.windows.filter(isRecord)
      const oneYear = windows.find(entry => entry.label === '近1年') ?? windows[0] ?? null
      if (oneYear === null) return null
      return {
        label: typeof oneYear.label === 'string' ? oneYear.label : '',
        periodReturnPct: finite(oneYear.periodReturnPct),
        maxDrawdownPct: finite(oneYear.maxDrawdownPct),
        sharpe: finite(oneYear.sharpe),
      }
    }

    function readHeadline(meta) {
      if (!isRecord(meta) || !isRecord(meta.headline)) return null
      return meta.headline
    }

    function readPoints(headline) {
      if (!isRecord(headline) || !Array.isArray(headline.sparkline)) return []
      return headline.sparkline
        .map(point => isRecord(point) && finite(point.nav) !== null ? { t: finite(point.t), nav: finite(point.nav) } : null)
        .filter(point => point !== null && point.nav !== null)
    }

    function Metric(props) {
      return h('div', { style: { minWidth: 0 } },
        h('div', { style: { color: COLORS.tertiary, fontSize: 11 } }, props.label),
        h('div', { style: { color: props.color ?? COLORS.text, fontVariantNumeric: 'tabular-nums', fontWeight: 500, overflowWrap: 'anywhere' } }, props.value))
    }

    function PathButton(props) {
      return h('button', {
        type: 'button',
        title: props.path,
        onClick: () => { if (typeof props.openFile === 'function') props.openFile(props.path) },
        style: LINK_BUTTON,
      }, `${props.label}: ${props.path}`)
    }

    function Sparkline(props) {
      const { points, label } = props
      const values = points.map(point => point.nav).filter(value => value !== null)
      if (values.length < 2) return null
      const min = Math.min(...values)
      const max = Math.max(...values)
      const span = max - min || 1
      const coords = values.map((value, index) => {
        const x = (index / (values.length - 1)) * 240
        const y = 44 - ((value - min) / span) * 40
        return `${x.toFixed(2)},${y.toFixed(2)}`
      })
      return h('svg', {
        viewBox: '0 0 240 48',
        role: 'img',
        'aria-label': label,
        style: { display: 'block', width: '100%', height: 48 },
      }, h('polyline', {
        points: coords.join(' '),
        fill: 'none',
        stroke: COLORS.link,
        strokeWidth: 1.5,
        vectorEffect: 'non-scaling-stroke',
      }))
    }

    function Progress(props) {
      return h('div', {
        role: 'progressbar',
        'aria-busy': 'true',
        'aria-valuetext': props.label,
        style: { height: 3, borderRadius: 2, background: 'var(--dsw-alias-bg-layer-3)', overflow: 'hidden' },
      },
        h('style', null,
          '@keyframes dshFundResearchPulse{from{transform:translateX(-100%)}to{transform:translateX(250%)}}',
          '@media (prefers-reduced-motion: reduce){.dshFundResearchBar{animation:none !important;transform:none !important;width:100% !important}}'),
        h('div', {
          className: 'dshFundResearchBar',
          style: {
            height: '100%',
            width: '40%',
            background: COLORS.link,
            animation: 'dshFundResearchPulse 1.4s ease-in-out infinite',
          },
        }))
    }

    function InFlight(props) {
      const { phase, toolName, t } = props
      const title = toolName === 'fund_snapshot' ? t('snapshot') : t('title')
      const label = `${title} · ${t(phase === 'preparing' ? 'preparing' : 'running')}`
      return h('div', { 'data-tool': toolName, 'data-state': phase, style: CARD },
        h('div', { style: ROW }, h('span', { style: { fontWeight: 600 } }, title), h('span', { 'aria-hidden': true, style: { color: COLORS.tertiary } }, '·'), h('span', { style: { color: COLORS.secondary } }, t(phase === 'preparing' ? 'preparing' : 'running'))),
        h(Progress, { label }))
    }

    function Verdicts(props) {
      const { counts, t } = props
      if (counts === null) return null
      const entries = [
        ['verified', COLORS.success],
        ['mismatch', COLORS.error],
        ['notFound', COLORS.warn],
        ['unverifiable', COLORS.tertiary],
      ]
      return h('div', { style: ROW },
        ...entries.filter(([key]) => counts[key] > 0).map(([key, color]) =>
          h('span', { key, style: { color, fontWeight: 500 } }, `${counts[key]} ${t(key)}`)))
    }

    function Gaps(props) {
      const { gaps, t } = props
      if (!Array.isArray(gaps) || gaps.length === 0) return null
      const shown = gaps.slice(0, 3)
      const rest = gaps.length - shown.length
      return h('div', { style: { color: COLORS.warn, overflowWrap: 'anywhere' } },
        `${t('dataGaps')}: ${shown.join('、')}${rest > 0 ? ` …+${rest}` : ''}`)
    }

    function RawOutput(props) {
      const text = props.text
      if (text === '') return null
      return h('details', null,
        h('summary', { style: { color: COLORS.secondary, cursor: 'pointer' } }, props.label),
        h('pre', {
          style: {
            whiteSpace: 'pre-wrap',
            margin: '6px 0 0',
            fontFamily: 'inherit',
            fontSize: 11,
            color: COLORS.secondary,
            overflowWrap: 'anywhere',
          },
        }, text))
    }

    function Title(props) {
      const { kind, name, code, t } = props
      return h('div', { style: ROW },
        h('span', { style: { fontWeight: 600, color: COLORS.text } }, `${t(kind)}${name === undefined ? '' : ` · ${name}`}${code === undefined ? '' : `（${code}）`}`),
        h('span', { style: { color: COLORS.tertiary } }, kind === 'snapshot' ? '' : t('sealed')))
    }

    function FundResearchCard(props) {
      const { meta, block, openFile, t } = props
      const headline = readHeadline(meta)
      if (headline === null) return h(Fallback, { block, toolName: 'fund_research', t })
      const window = readWindow(headline)
      const counts = readCounts(meta.verdicts)
      const scale = finite(headline.latestScaleYi)
      const lastDate = typeof headline.latestDate === 'string' ? headline.latestDate : ''
      const asOf = typeof meta.asOfDate === 'string' ? meta.asOfDate : null
      return h('div', { 'data-tool': 'fund_research', 'data-state': 'ok', style: CARD },
        h(Title, { kind: 'title', name: typeof headline.name === 'string' ? headline.name : meta.name, code: typeof headline.code === 'string' ? headline.code : meta.code, t }),
        h('div', { style: { color: COLORS.secondary, fontSize: 11 } },
          `${t('latestDate')} ${lastDate}${asOf === null ? '' : ` · asOf ${asOf}`}${meta.live === true ? ` · ${t('realtime')}` : meta.offline === true ? ` · ${t('offline')}` : ` · ${t('cache')}`}`),
        h('div', { style: METRICS },
          h(Metric, { label: t('latestNav'), value: typeof headline.latestNav === 'number' ? String(headline.latestNav) : '—' }),
          h(Metric, { label: window?.label ?? t('oneYear'), value: window?.periodReturnPct === null || window?.periodReturnPct === undefined ? '—' : `${window.periodReturnPct}%` }),
          h(Metric, { label: t('maxDrawdown'), value: window?.maxDrawdownPct === null || window?.maxDrawdownPct === undefined ? '—' : `${window.maxDrawdownPct}%` }),
          h(Metric, { label: t('sharpe'), value: window?.sharpe === null || window?.sharpe === undefined ? '—' : String(window.sharpe) }),
          h(Metric, { label: t('scale'), value: scale === null ? '—' : String(scale) }),
          h(Metric, { label: t('manager'), value: isRecord(headline.manager) && typeof headline.manager.name === 'string' ? headline.manager.name : '—' })),
        h(Sparkline, { points: readPoints(headline), label: t('navTrend') }),
        h(Verdicts, { counts, t }),
        h(Gaps, { gaps: meta.gaps, t }),
        h('div', { style: ROW },
          typeof meta.reportPath === 'string' && h(PathButton, { path: meta.reportPath, label: t('openReport'), openFile }),
          typeof meta.manifestPath === 'string' && h(PathButton, { path: meta.manifestPath, label: t('openManifest'), openFile }),
          typeof meta.snapshotPath === 'string' && h(PathButton, { path: meta.snapshotPath, label: t('openSnapshot'), openFile })),
        h(RawOutput, { text: textOf(block), label: t('output') }))
    }

    function FundSnapshotCard(props) {
      const { meta, block, openFile, t } = props
      if (!isRecord(meta)) return h(Fallback, { block, toolName: 'fund_snapshot', t })
      const returns = isRecord(meta.returns) ? meta.returns : {}
      const top3 = Array.isArray(meta.top3) ? meta.top3.filter(isRecord) : []
      const counts = readCounts(meta.verdicts)
      return h('div', { 'data-tool': 'fund_snapshot', 'data-state': 'ok', style: CARD },
        h(Title, { kind: 'snapshot', name: typeof meta.name === 'string' ? meta.name : undefined, code: typeof meta.code === 'string' ? meta.code : undefined, t }),
        h('div', { style: { color: COLORS.secondary, fontSize: 11 } },
          `${t('latestDate')} ${typeof meta.asOf === 'string' ? meta.asOf : '—'}${meta.live === true ? ` · ${t('realtime')}` : meta.offline === true ? ` · ${t('offline')}` : ` · ${t('cache')}`}`),
        h('div', { style: METRICS },
          h(Metric, { label: t('latestNav'), value: typeof meta.latestNav === 'number' ? String(meta.latestNav) : '—' }),
          h(Metric, { label: t('oneYear'), value: typeof returns.year1 === 'string' ? `${returns.year1}%` : '—' }),
          h(Metric, { label: t('scale'), value: typeof meta.latestScaleYi === 'number' ? String(meta.latestScaleYi) : '—' }),
          h(Metric, { label: t('manager'), value: typeof meta.manager === 'string' ? meta.manager : '—' })),
        top3.length > 0 && h('div', { style: { color: COLORS.secondary, overflowWrap: 'anywhere' } },
          `${t('top3')}: ${top3.map(row => `${typeof row.name === 'string' ? row.name : '?'} ${typeof row.navPct === 'number' ? row.navPct : '?'}%`).join('、')}`),
        h(Verdicts, { counts, t }),
        h(Gaps, { gaps: meta.gaps, t }),
        h('div', { style: ROW },
          typeof meta.cardPath === 'string' && h(PathButton, { path: meta.cardPath, label: t('openCard'), openFile }),
          typeof meta.snapshotPath === 'string' && h(PathButton, { path: meta.snapshotPath, label: t('openSnapshot'), openFile })),
        h(RawOutput, { text: textOf(block), label: t('output') }))
    }

    function SummaryCard(props) {
      const { meta, block, openFile, t } = props
      const funds = Array.isArray(meta.funds) ? meta.funds.filter(isRecord) : []
      return h('div', { 'data-tool': 'fund_research', 'data-state': 'ok', style: CARD },
        h('div', { style: ROW },
          h('span', { style: { fontWeight: 600 } }, `${t('title')} · ${funds.length} ${t('funds')}`),
          meta.failed > 0 && h('span', { style: { color: COLORS.error } }, `${meta.failed} ${t('failedFunds')}`)),
        ...funds.map((fund, index) => {
          const metrics = isRecord(fund.metrics) ? fund.metrics : null
          const window = metrics !== null ? readWindow({ windows: metrics.window === null ? [] : [metrics.window] }) : null
          const counts = readCounts(fund.verdicts)
          return h('div', { key: `${fund.code ?? index}`, style: { padding: '4px 0', borderTop: index === 0 ? 'none' : `0.5px solid ${COLORS.border}`, minWidth: 0 } },
            h('div', { style: ROW },
              h('span', { style: { fontWeight: 500 } }, `${fund.code ?? ''} ${fund.name ?? ''}`.trim()),
              metrics !== null && h('span', { style: { color: COLORS.secondary, fontVariantNumeric: 'tabular-nums' } },
                window === null ? '' : `${window.label} ${window.periodReturnPct ?? '—'}% · ${t('maxDrawdown')} ${window.maxDrawdownPct ?? '—'}% · ${t('sharpe')} ${window.sharpe ?? '—'}`)),
            h(Verdicts, { counts, t }),
            h(Gaps, { gaps: fund.gaps, t }),
            typeof fund.error === 'string' && fund.error !== '' && h('div', { style: { color: COLORS.error, overflowWrap: 'anywhere' } }, fund.error),
            typeof fund.reportPath === 'string' && h(PathButton, { path: fund.reportPath, label: t('openReport'), openFile }))
        }),
        h(RawOutput, { text: textOf(block), label: t('output') }))
    }

    function BackgroundCard(props) {
      const { meta, block, t } = props
      return h('div', { 'data-tool': 'fund_research', 'data-state': 'ok', style: CARD },
        h('div', { style: ROW },
          h('span', { style: { fontWeight: 600 } }, `${t('title')} · ${t('backgroundJob')}`),
          typeof meta.jobId === 'string' && h('span', { style: { color: COLORS.secondary, fontFamily: 'monospace' } }, meta.jobId)),
        h(RawOutput, { text: textOf(block), label: t('output') }))
    }

    function SearchCard(props) {
      const { meta, block, t } = props
      const results = Array.isArray(meta.results) ? meta.results.filter(isRecord) : []
      return h('div', { 'data-tool': 'fund_search', 'data-state': 'ok', style: CARD },
        h('div', { style: ROW },
          h('span', { style: { fontWeight: 600 } }, `${t('search')} · ${typeof meta.query === 'string' ? meta.query : ''}`),
          h('span', { style: { color: COLORS.secondary } }, `${results.length} ${t('results')}`)),
        results.length === 0
          ? h('div', { style: { color: COLORS.secondary } }, t('noResults'))
          : results.map((hit, index) => h('div', { key: `${hit.code ?? index}`, style: { padding: '3px 0', borderTop: index === 0 ? 'none' : `0.5px solid ${COLORS.border}`, overflowWrap: 'anywhere' } },
              h('span', { style: { fontWeight: 500 } }, `${hit.code ?? ''} ${hit.name ?? ''}`.trim()),
              typeof hit.type === 'string' && hit.type !== '' && h('span', { style: { color: COLORS.secondary } }, ` · ${hit.type}`),
              typeof hit.latestNav === 'number' && h('span', { style: { color: COLORS.secondary, fontVariantNumeric: 'tabular-nums' } }, ` · ${t('latestNav')} ${hit.latestNav}${typeof hit.latestDate === 'string' ? ` (${hit.latestDate})` : ''}`))),
        h(RawOutput, { text: textOf(block), label: t('output') }))
    }

    function CompareCard(props) {
      const { meta, block, openFile, t } = props
      const funds = Array.isArray(meta.funds) ? meta.funds.filter(isRecord) : []
      const common = Array.isArray(meta.commonHoldings) ? meta.commonHoldings.filter(isRecord) : []
      const failed = Array.isArray(meta.failed) ? meta.failed.filter(isRecord) : []
      return h('div', { 'data-tool': 'fund_compare', 'data-state': 'ok', style: CARD },
        h('div', { style: ROW },
          h('span', { style: { fontWeight: 600 } }, `${t('compare')} · ${funds.length} ${t('funds')}`),
          h('span', { style: { color: COLORS.secondary, fontSize: 11 } },
            `${typeof meta.windowLabel === 'string' ? meta.windowLabel : ''} · ${t('latestDate')} ${typeof meta.commonEndDate === 'string' ? meta.commonEndDate : '—'}`)),
        ...funds.map((fund, index) => {
          const window = isRecord(fund.window) ? fund.window : null
          return h('div', { key: `${fund.code ?? index}`, style: { padding: '4px 0', borderTop: index === 0 ? 'none' : `0.5px solid ${COLORS.border}`, minWidth: 0 } },
            h('div', { style: ROW },
              h('span', { style: { fontWeight: 500 } }, `${fund.code ?? ''} ${fund.name ?? ''}`.trim()),
              window !== null && h('span', { style: { color: COLORS.secondary, fontVariantNumeric: 'tabular-nums' } },
                `${window.label} ${window.periodReturnPct ?? '—'}% · ${t('maxDrawdown')} ${window.maxDrawdownPct ?? '—'}% · ${t('sharpe')} ${window.sharpe ?? '—'}`)),
            typeof fund.latestNav === 'number' && h('div', { style: { color: COLORS.secondary, fontSize: 11 } },
              `${t('latestNav')} ${fund.latestNav}${typeof fund.latestDate === 'string' ? ` (${fund.latestDate})` : ''}${typeof fund.manager === 'string' && fund.manager !== '' ? ` · ${t('manager')} ${fund.manager}` : ''}`),
            h(Gaps, { gaps: fund.gaps, t }),
            typeof fund.snapshotPath === 'string' && h(PathButton, { path: fund.snapshotPath, label: t('openSnapshot'), openFile }))
        }),
        h('div', { style: { color: COLORS.secondary, fontWeight: 500 } }, t('commonHoldings')),
        common.length === 0
          ? h('div', { style: { color: COLORS.secondary } }, t('noCommonHoldings'))
          : common.slice(0, 8).map((holding, index) => h('div', { key: `${holding.code ?? index}`, style: { overflowWrap: 'anywhere' } },
              h('span', { style: { fontWeight: 500 } }, `${holding.name ?? ''} (${holding.funds ?? '?'})`),
              h('span', { style: { color: COLORS.secondary } }, ` · ${holding.combinedNavPct ?? '—'}%`))),
        h(Gaps, { gaps: meta.gaps, t }),
        failed.length > 0 && h('div', { style: { color: COLORS.error, overflowWrap: 'anywhere' } },
          `${t('failedFunds')}: ${failed.map(item => `${item.code ?? '?'}: ${item.error ?? '?'}`).join('；')}`),
        h('div', { style: ROW },
          typeof meta.reportPath === 'string' && h(PathButton, { path: meta.reportPath, label: t('openReport'), openFile }),
          typeof meta.manifestPath === 'string' && h(PathButton, { path: meta.manifestPath, label: t('openManifest'), openFile })),
        h(RawOutput, { text: textOf(block), label: t('output') }))
    }

    function PortfolioCard(props) {
      const { meta, block, openFile, t } = props
      const funds = Array.isArray(meta.funds) ? meta.funds.filter(isRecord) : []
      const exposures = Array.isArray(meta.exposures) ? meta.exposures.filter(isRecord) : []
      const portfolioWindow = isRecord(meta.portfolioWindow) ? meta.portfolioWindow : null
      return h('div', { 'data-tool': 'fund_portfolio', 'data-state': 'ok', style: CARD },
        h('div', { style: ROW },
          h('span', { style: { fontWeight: 600 } }, `${t('portfolio')} · ${funds.length} ${t('funds')}`),
          h('span', { style: { color: COLORS.secondary, fontSize: 11 } },
            `${typeof meta.windowLabel === 'string' ? meta.windowLabel : ''} · ${t('latestDate')} ${typeof meta.commonEndDate === 'string' ? meta.commonEndDate : '—'}`)),
        portfolioWindow !== null && h('div', { style: METRICS },
          h(Metric, { label: typeof portfolioWindow.label === 'string' ? portfolioWindow.label : t('oneYear'), value: portfolioWindow.periodReturnPct === undefined ? '—' : `${portfolioWindow.periodReturnPct}%` }),
          h(Metric, { label: t('maxDrawdown'), value: portfolioWindow.maxDrawdownPct === undefined ? '—' : `${portfolioWindow.maxDrawdownPct}%` }),
          h(Metric, { label: t('sharpe'), value: portfolioWindow.sharpe === undefined ? '—' : String(portfolioWindow.sharpe) })),
        ...funds.map((fund, index) => {
          const window = isRecord(fund.window) ? fund.window : null
          return h('div', { key: `${fund.code ?? index}`, style: { padding: '4px 0', borderTop: index === 0 ? 'none' : `0.5px solid ${COLORS.border}`, minWidth: 0 } },
            h('div', { style: ROW },
              h('span', { style: { fontWeight: 500 } }, `${fund.code ?? ''} ${fund.name ?? ''}`.trim()),
              typeof fund.weight === 'number' && h('span', { style: { color: COLORS.secondary, fontVariantNumeric: 'tabular-nums' } }, `${t('weight')} ${fund.weight}`),
              window !== null && h('span', { style: { color: COLORS.secondary, fontVariantNumeric: 'tabular-nums' } },
                `${window.periodReturnPct ?? '—'}% · ${t('maxDrawdown')} ${window.maxDrawdownPct ?? '—'}% · ${t('sharpe')} ${window.sharpe ?? '—'}`)),
            h(Gaps, { gaps: fund.gaps, t }),
            typeof fund.snapshotPath === 'string' && h(PathButton, { path: fund.snapshotPath, label: t('openSnapshot'), openFile }))
        }),
        exposures.length > 0 && h('div', { style: { color: COLORS.secondary, fontWeight: 500 } }, t('weightedExposures')),
        exposures.slice(0, 8).map((exposure, index) => h('div', { key: `${exposure.code ?? index}`, style: { overflowWrap: 'anywhere' } },
          h('span', { style: { fontWeight: 500 } }, `${exposure.name ?? ''} (${exposure.weightedNavPct ?? '?'}%)`),
          typeof exposure.funds === 'object' && exposure.funds !== null && h('span', { style: { color: COLORS.secondary } },
            ` · ${Array.isArray(exposure.funds) ? exposure.funds.map(fund => `${fund.code ?? '?'}:${fund.weight ?? '?'}×${fund.navPct ?? '?'}%`).join('、') : ''}`))),
        h(Gaps, { gaps: meta.gaps, t }),
        h('div', { style: ROW },
          typeof meta.reportPath === 'string' && h(PathButton, { path: meta.reportPath, label: t('openReport'), openFile }),
          typeof meta.manifestPath === 'string' && h(PathButton, { path: meta.manifestPath, label: t('openManifest'), openFile })),
        h(RawOutput, { text: textOf(block), label: t('output') }))
    }

    function Fallback(props) {
      const { block, toolName, t } = props
      const error = isRecord(block) && block.isError === true
      const text = textOf(block)
      const title = toolName === 'fund_snapshot' ? t('snapshot') : t('title')
      return h('div', { 'data-tool': toolName, 'data-state': error ? 'error' : 'ok', style: CARD },
        h('div', { style: ROW },
          h('span', { style: { fontWeight: 600 } }, title),
          h('span', { style: { color: error ? COLORS.error : COLORS.secondary } }, error ? t('failed') : '')),
        text !== '' && h(RawOutput, { text, label: t('output') }))
    }

    function ToolCard(props) {
      const { phase, block, openFile, toolName } = props
      const t = translateOf(props.t)
      if (phase !== 'result' || !isRecord(block)) return h(InFlight, { phase, toolName, t })
      if (block.isError === true) return h(Fallback, { block, toolName, t })
      const meta = isRecord(block.meta) ? block.meta : {}
      if (toolName === 'fund_snapshot') return h(FundSnapshotCard, { meta, block, openFile, t })
      if (meta.kind === 'summary') return h(SummaryCard, { meta, block, openFile, t })
      if (meta.kind === 'background') return h(BackgroundCard, { meta, block, t })
      if (meta.kind === 'search') return h(SearchCard, { meta, block, t })
      if (meta.kind === 'comparison') return h(CompareCard, { meta, block, openFile, t })
      if (meta.kind === 'portfolio') return h(PortfolioCard, { meta, block, openFile, t })
      if (meta.kind === 'sealed') return h(FundResearchCard, { meta, block, openFile, t })
      return h(Fallback, { block, toolName, t })
    }

    function SettingsSwitch(props) {
      const { label, hint, checked, disabled, onChange, t } = props
      return h('div', { style: { display: 'flex', alignItems: 'flex-start', gap: 10, padding: '4px 0', minWidth: 0 } },
        h('div', { style: { flex: 1, minWidth: 0 } },
          h('div', { style: { fontWeight: 500 } }, label),
          hint !== undefined && h('div', { style: { color: COLORS.secondary, fontSize: 11, lineHeight: 1.45 } }, hint)),
        h('button', {
          type: 'button',
          role: 'switch',
          'aria-checked': checked,
          'aria-label': label,
          disabled,
          onClick: onChange,
          style: {
            display: 'inline-flex',
            alignItems: 'center',
            gap: 4,
            padding: '2px 8px',
            borderRadius: 999,
            border: `0.5px solid ${COLORS.border}`,
            background: COLORS.surface,
            color: checked ? COLORS.link : COLORS.secondary,
            opacity: disabled ? 0.5 : 1,
            fontFamily: 'inherit',
            fontSize: 11,
            cursor: disabled ? 'default' : 'pointer',
          },
        },
        h('span', {
          style: {
            width: 8,
            height: 8,
            borderRadius: 999,
            background: checked ? COLORS.link : 'transparent',
            border: `1px solid ${checked ? COLORS.link : COLORS.border}`,
          },
        }),
        checked ? t('settingsOn') : t('settingsOff')))
    }

    function SettingsCard(props) {
      const t = translateOf(props.t)
      const form = isRecord(props.form) ? props.form : null
      const state = form !== null && isRecord(form.state) ? form.state : null
      const hostValue = state !== null && isRecord(state.value) ? state.value : {}
      const initial = {
        promptSection: hostValue.promptSection === true,
        offline: hostValue.offline === true,
        styleQuotes: hostValue.styleQuotes !== false,
      }
      const [draft, setDraft] = React.useState(initial)
      const [saving, setSaving] = React.useState(false)
      const [error, setError] = React.useState('')
      const revision = state !== null && typeof state.revision === 'number' ? state.revision : undefined
      React.useEffect(() => { setDraft(initial) }, [revision])
      if (props.view !== 'page') return h('div', { 'data-settings': 'dsh-fund-research', style: { color: COLORS.secondary } }, t('settingsSummary'))
      if (form === null || state === null) return h('div', { 'data-settings': 'dsh-fund-research', style: { color: COLORS.secondary } }, t('settingsNoForm'))
      if (state.status === 'loading') return h('div', { 'data-settings': 'dsh-fund-research', style: { color: COLORS.secondary } }, t('settingsLoading'))
      if (state.status === 'unavailable') return h('div', { 'data-settings': 'dsh-fund-research', style: { color: COLORS.secondary } }, t('settingsUnavailable'))
      const disabled = state.writable !== true || saving
      const dirty = draft.promptSection !== (hostValue.promptSection === true)
        || draft.offline !== (hostValue.offline === true)
        || draft.styleQuotes !== (hostValue.styleQuotes !== false)
      const buttonStyle = {
        padding: '4px 10px',
        borderRadius: 8,
        border: `0.5px solid ${COLORS.border}`,
        background: 'transparent',
        color: COLORS.text,
        opacity: disabled || !dirty ? 0.5 : 1,
        fontFamily: 'inherit',
        fontSize: 12,
        cursor: disabled || !dirty ? 'default' : 'pointer',
      }
      const toggle = field => {
        setError('')
        setDraft(prev => ({ ...prev, [field]: !prev[field] }))
      }
      const save = async () => {
        const ops = []
        if (draft.promptSection !== (hostValue.promptSection === true)) ops.push({ op: 'set', path: ['promptSection'], value: draft.promptSection })
        if (draft.offline !== (hostValue.offline === true)) ops.push({ op: 'set', path: ['offline'], value: draft.offline })
        if (draft.styleQuotes !== (hostValue.styleQuotes !== false)) ops.push({ op: 'set', path: ['styleQuotes'], value: draft.styleQuotes })
        if (ops.length === 0) return
        setSaving(true)
        setError('')
        try {
          const accepted = await form.mutate(ops, revision)
          if (!accepted) setError(t('settingsSaveError'))
        } catch {
          setError(t('settingsSaveError'))
        } finally {
          setSaving(false)
        }
      }
      return h('div', { 'data-settings': 'dsh-fund-research', style: { ...CARD, gap: 8 } },
        h('div', { style: { fontWeight: 600 } }, t('settingsTitle')),
        h('div', { style: { color: COLORS.secondary } }, t('settingsIntro')),
        state.writable !== true && h('div', { style: { color: COLORS.warn } }, t('settingsNotWritable')),
        h(SettingsSwitch, { label: t('settingsPromptSection'), hint: t('settingsPromptSectionHint'), checked: draft.promptSection, disabled, t, onChange: () => toggle('promptSection') }),
        h(SettingsSwitch, { label: t('settingsOffline'), hint: t('settingsOfflineHint'), checked: draft.offline, disabled, t, onChange: () => toggle('offline') }),
        h(SettingsSwitch, { label: t('settingsStyleQuotes'), hint: t('settingsStyleQuotesHint'), checked: draft.styleQuotes, disabled, t, onChange: () => toggle('styleQuotes') }),
        error !== '' && h('div', { role: 'alert', style: { color: COLORS.error } }, error),
        h('div', { style: ROW },
          h('button', { type: 'button', disabled: disabled || !dirty, onClick: () => { void save() }, style: buttonStyle }, saving ? t('settingsSaving') : t('settingsSave')),
          h('button', { type: 'button', disabled: disabled || !dirty, onClick: () => { setDraft(initial); setError('') }, style: buttonStyle }, t('settingsDiscard'))),
        h('div', { style: { color: COLORS.secondary, fontSize: 11 } }, t('settingsOrdinaryNote')))
    }

    function encodeResourceSegment(segment) {
      return encodeURIComponent(segment).replace(/%3A/gi, ':')
    }

    function fileAddressFor(sessionId, path) {
      const normalized = String(path).replace(/\\/g, '/').replace(/^(?:\.\/)+/u, '')
      const encoded = normalized.split('/').map(encodeResourceSegment).join('/')
      if (normalized.startsWith('/')) {
        return `dsh-resource://file/absolute/${encoded.replace(/^\/+/u, '')}`
      }
      return `dsh-resource://file/session/${encodeResourceSegment(String(sessionId))}/${encoded}`
    }

    function ReportsTab(props) {
      const t = translateOf(props.t)
      const projection = typeof props.useProjection === 'function' ? props.useProjection('fundResearch') : undefined
      const artifacts = isRecord(projection) && Array.isArray(projection.artifacts) ? projection.artifacts.filter(isRecord) : []
      const visible = artifacts
        .filter(artifact => artifact.kind === 'report' || artifact.kind === 'comparison' || artifact.kind === 'portfolio' || artifact.kind === 'snapshot')
        .slice()
        .reverse()
      const kindLabel = {
        report: t('reportsKindReport'),
        comparison: t('reportsKindComparison'),
        portfolio: t('reportsKindPortfolio'),
        snapshot: t('reportsKindSnapshot'),
      }
      return h('div', { 'data-panel': 'fund-reports', style: { padding: 12, display: 'flex', flexDirection: 'column', gap: 8, color: COLORS.text, minWidth: 0 } },
        h('div', { style: { fontWeight: 600, fontSize: 13 } }, t('reportsTitle')),
        h('div', { style: { color: COLORS.secondary, fontSize: 11 } }, t('reportsSubtitle')),
        visible.length === 0
          ? h('div', { style: { color: COLORS.secondary, fontSize: 12 } }, t('reportsEmpty'))
          : visible.map((artifact, index) => {
              const meta = [artifact.code, artifact.name, artifact.windowLabel, artifact.version].filter(value => typeof value === 'string' && value !== '').join(' · ')
              const gaps = Array.isArray(artifact.gaps) ? artifact.gaps : []
              return h('div', { key: `${artifact.at ?? index}-${artifact.kind ?? ''}-${artifact.reportPath ?? index}`, style: { ...CARD, gap: 4 } },
                h('div', { style: ROW },
                  h('span', { style: { fontWeight: 500 } }, typeof artifact.title === 'string' ? artifact.title : t('reportsTab')),
                  h('span', { style: { color: COLORS.secondary, fontSize: 11 } }, kindLabel[artifact.kind] ?? String(artifact.kind ?? ''))),
                meta !== '' && h('div', { style: { color: COLORS.secondary, fontSize: 11, overflowWrap: 'anywhere' } }, meta),
                typeof artifact.reportPath === 'string' && h('div', { style: { color: COLORS.secondary, fontSize: 11, overflowWrap: 'anywhere' } }, artifact.reportPath),
                h(Gaps, { gaps, t }),
                typeof artifact.reportPath === 'string' && h('div', { style: ROW },
                  h(PathButton, { path: artifact.reportPath, label: artifact.kind === 'snapshot' ? t('openCard') : t('openReport'), openFile: props.openFile }),
                  typeof artifact.manifestPath === 'string' && h(PathButton, { path: artifact.manifestPath, label: t('openManifest'), openFile: props.openFile })))
            }))
    }

    return {
      inject: ['slots', 'locale'],
      apply(ctx) {
        ctx.effect(
          () => ctx.locale.register(NS, { en, zh }),
          'dsh-fund-research: dictionaries',
        )
        for (const toolName of ['fund_research', 'fund_snapshot', 'fund_search', 'fund_compare', 'fund_portfolio']) {
          ctx.slots.inject('tool.call.toolview', () => ctx.slots.register({
            name: 'tool.call.toolview',
            key: toolName,
            locale: NS,
          }, ToolCard))
        }
        ctx.slots.inject('plugins.row.config', () => ctx.slots.register({
          name: 'plugins.row.config',
          key: 'dsh-fund-research#dsh-fund-research',
          locale: NS,
        }, SettingsCard))
        const t = typeof ctx.locale.bind === 'function' ? ctx.locale.bind(NS) : key => key
        ctx.inject(['sidebarRightTabs', 'sidebarRight'], scope => {
          if (ctx?.fiber?.isDisposed || ctx?.fiber?.signal?.aborted || scope?.fiber?.isDisposed || scope?.fiber?.signal?.aborted) return
          const tabs = scope.sidebarRightTabs
          const right = scope.sidebarRight
          if (tabs === undefined || right === undefined) return
          scope.effect(() => tabs.register({
            id: 'dsh-fund-research/reports',
            kind: 'fundResearchReports',
            title: () => t('reportsTab'),
            guide: [{
              id: 'dsh-fund-research-reports',
              order: 30,
              title: () => t('reportsTab'),
              description: () => t('reportsTabHint'),
            }],
          }), 'dsh-fund-research: reports tab type')
          scope.slots.inject('sidebar.right.pane.tab', () => scope.slots.register({
            name: 'sidebar.right.pane.tab',
            key: 'dsh-fund-research/reports',
            locale: NS,
            inject: sessionId => ({
              openFile: path => {
                if (typeof path !== 'string' || path === '') return
                right.openResource(fileAddressFor(sessionId, path))
              },
            }),
          }, ReportsTab))
        })
      },
    }
  },
})
