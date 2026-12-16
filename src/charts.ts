/**
 * Deterministic SVG charts for the sealed Markdown report. The files are
 * written under `charts/` next to `report.md`; DSH's file preview resolves
 * their relative paths. Values come only from the sealed snapshot.
 * @module dsh-fund-research/charts
 */

import type { FundSnapshot } from './model.ts'
import { dateOf } from './metrics/performance.ts'
import { sha256Of } from './sources/eastmoney.ts'

/** One generated chart file. */
export interface ChartArtifact {
  /** Path relative to the report version directory. */
  file: string
  sha256: string
  svg: string
}

const WIDTH = 720
const HEIGHT = 240
const LEFT = 58
const RIGHT = 18
const TOP = 28
const BOTTOM = 34
const PLOT_W = WIDTH - LEFT - RIGHT
const PLOT_H = HEIGHT - TOP - BOTTOM

/** Escape text for XML/SVG. */
function escapeXml(value: string): string {
  const entities: Record<string, string> = {
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    '\'': '&apos;',
  }
  return value.replace(/[&<>"']/gu, character => entities[character] as string)
}

/** Format a number with a fixed number of decimals. */
function number(value: number, digits = 2): string {
  return Number.isFinite(value) ? value.toFixed(digits) : '—'
}

/** Chart frame with title, plot grid and axis captions. */
function frame(title: string, body: string, yMin: number, yMax: number, yDigits: number, xLabels: readonly string[], ySuffix = ''): string {
  const grid = [0, 1, 2, 3].map(index => {
    const y = TOP + (PLOT_H * index) / 3
    const value = yMax - ((yMax - yMin) * index) / 3
    return `<line x1="${LEFT}" x2="${WIDTH - RIGHT}" y1="${y.toFixed(2)}" y2="${y.toFixed(2)}" stroke="#e5e7eb" stroke-width="1" />`
      + `<text x="${LEFT - 8}" y="${(y + 4).toFixed(2)}" text-anchor="end" font-size="11" fill="#4b5563">${number(value, yDigits)}${ySuffix}</text>`
  }).join('')
  const xText = xLabels.length === 0
    ? ''
    : `<text x="${LEFT}" y="${HEIGHT - 8}" font-size="11" fill="#4b5563">${escapeXml(xLabels[0] ?? '')}</text>`
      + `<text x="${WIDTH - RIGHT}" y="${HEIGHT - 8}" text-anchor="end" font-size="11" fill="#4b5563">${escapeXml(xLabels[xLabels.length - 1] ?? '')}</text>`
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${WIDTH} ${HEIGHT}" width="${WIDTH}" height="${HEIGHT}" role="img">`
    + `<rect x="0" y="0" width="${WIDTH}" height="${HEIGHT}" fill="#ffffff" />`
    + `<text x="${LEFT}" y="18" font-size="13" font-weight="600" fill="#111827">${escapeXml(title)}</text>`
    + grid
    + `<line x1="${LEFT}" y1="${TOP}" x2="${LEFT}" y2="${HEIGHT - BOTTOM}" stroke="#9ca3af" stroke-width="1" />`
    + `<line x1="${LEFT}" y1="${HEIGHT - BOTTOM}" x2="${WIDTH - RIGHT}" y2="${HEIGHT - BOTTOM}" stroke="#9ca3af" stroke-width="1" />`
    + body
    + xText
    + '</svg>'
}

/** Map a numeric series to an SVG polyline inside the plot. */
function polyline(values: readonly number[], yMin: number, yMax: number, stroke: string): string {
  if (values.length === 0) return ''
  const span = yMax - yMin || 1
  const points = values.map((value, index) => {
    const x = LEFT + (PLOT_W * index) / Math.max(1, values.length - 1)
    const y = TOP + PLOT_H - ((value - yMin) / span) * PLOT_H
    return `${x.toFixed(2)},${y.toFixed(2)}`
  })
  return `<polyline points="${points.join(' ')}" fill="none" stroke="${stroke}" stroke-width="1.8" />`
}

/** NAV trend chart. */
function navChart(snapshot: FundSnapshot): string {
  const points = snapshot.raw.navTrend
  if (points.length < 2) return frame('单位净值走势', '<text x="360" y="140" text-anchor="middle" font-size="14" fill="#6b7280">数据不足，无法绘制</text>', 0, 1, 2, [])
  const values = points.map(point => point.nav)
  const rawMin = Math.min(...values)
  const rawMax = Math.max(...values)
  const padding = (rawMax - rawMin || rawMax || 1) * 0.06
  const yMin = Math.max(0, rawMin - padding)
  const yMax = rawMax + padding
  const xLabels = [dateOf(points[0]?.t ?? 0), dateOf(points[points.length - 1]?.t ?? 0)]
  return frame('单位净值走势', polyline(values, yMin, yMax, '#2563eb'), yMin, yMax, 3, xLabels)
}

/** Drawdown chart: percentage below the running peak. */
function drawdownChart(snapshot: FundSnapshot): string {
  const points = snapshot.raw.navTrend
  if (points.length < 2) return frame('回撤走势', '<text x="360" y="140" text-anchor="middle" font-size="14" fill="#6b7280">数据不足，无法绘制</text>', -1, 0, 1, [], '%')
  let peak = points[0]?.nav ?? 0
  const drawdowns = points.map(point => {
    if (point.nav > peak) peak = point.nav
    return peak > 0 ? ((point.nav - peak) / peak) * 100 : 0
  })
  const rawMin = Math.min(...drawdowns)
  const yMin = Math.min(-1, rawMin * 1.05)
  const xLabels = [dateOf(points[0]?.t ?? 0), dateOf(points[points.length - 1]?.t ?? 0)]
  return frame('回撤走势', polyline(drawdowns, yMin, 0, '#dc2626'), yMin, 0, 1, xLabels, '%')
}

/** Scale-history chart (亿元). */
function scaleChart(snapshot: FundSnapshot): string {
  const values = snapshot.raw.scaleHistory.values
  const dates = snapshot.raw.scaleHistory.dates
  if (values.length < 2 || dates.length < 2) return frame('规模变化（亿元）', '<text x="360" y="140" text-anchor="middle" font-size="14" fill="#6b7280">数据不足，无法绘制</text>', 0, 1, 1, [])
  const rawMin = Math.min(...values)
  const rawMax = Math.max(...values)
  const padding = (rawMax - rawMin || rawMax || 1) * 0.08
  const yMin = Math.max(0, rawMin - padding)
  const yMax = rawMax + padding
  return frame('规模变化（亿元）', polyline(values, yMin, yMax, '#0f766e'), yMin, yMax, 1, [dates[0] ?? '', dates[dates.length - 1] ?? ''])
}

/** Asset-allocation stacked-bar chart for the quarterly history. */
function allocationChart(snapshot: FundSnapshot): string {
  const allocation = snapshot.raw.assetAllocation
  const count = allocation.dates.length
  if (count === 0) return frame('资产配置（季度）', '<text x="360" y="140" text-anchor="middle" font-size="14" fill="#6b7280">数据不足，无法绘制</text>', 0, 100, 0, [], '%')
  const scale = (value: number): number => (Math.max(0, Math.min(100, value)) / 100) * PLOT_H
  const step = PLOT_W / Math.max(1, count)
  const barWidth = Math.max(2, step * 0.68)
  const bars = allocation.dates.map((date, index) => {
    const x = LEFT + index * step + (step - barWidth) / 2
    let y = HEIGHT - BOTTOM
    const stock = scale(allocation.stockPct[index] ?? 0)
    const bond = scale(allocation.bondPct[index] ?? 0)
    const cash = scale(allocation.cashPct[index] ?? 0)
    let shapes = ''
    if (stock > 0) {
      y -= stock
      shapes += `<rect x="${x.toFixed(2)}" y="${y.toFixed(2)}" width="${barWidth.toFixed(2)}" height="${stock.toFixed(2)}" fill="#2563eb"><title>${escapeXml(date)} 股票 ${allocation.stockPct[index] ?? 0}%</title></rect>`
    }
    if (bond > 0) {
      y -= bond
      shapes += `<rect x="${x.toFixed(2)}" y="${y.toFixed(2)}" width="${barWidth.toFixed(2)}" height="${bond.toFixed(2)}" fill="#7c3aed"><title>${escapeXml(date)} 债券 ${allocation.bondPct[index] ?? 0}%</title></rect>`
    }
    if (cash > 0) {
      y -= cash
      shapes += `<rect x="${x.toFixed(2)}" y="${y.toFixed(2)}" width="${barWidth.toFixed(2)}" height="${cash.toFixed(2)}" fill="#f59e0b"><title>${escapeXml(date)} 现金 ${allocation.cashPct[index] ?? 0}%</title></rect>`
    }
    return shapes
  }).join('')
  const legend = `<g font-size="11" fill="#4b5563"><rect x="300" y="7" width="10" height="10" fill="#2563eb" /><text x="314" y="16">股票</text><rect x="358" y="7" width="10" height="10" fill="#7c3aed" /><text x="372" y="16">债券</text><rect x="416" y="7" width="10" height="10" fill="#f59e0b" /><text x="430" y="16">现金</text></g>`
  return frame('资产配置（季度）', bars, 0, 100, 0, [allocation.dates[0] ?? '', allocation.dates[count - 1] ?? ''], '%').replace('</svg>', `${legend}</svg>`)
}

/** Top-holdings horizontal bar chart. */
function holdingsChart(snapshot: FundSnapshot): string {
  const rows = snapshot.raw.holdings?.rows ?? []
  if (rows.length === 0) return frame('前十大重仓', '<text x="360" y="140" text-anchor="middle" font-size="14" fill="#6b7280">数据缺口：无持仓明细</text>', 0, 1, 2, [])
  const height = 46 + rows.length * 24
  const left = 170
  const plotWidth = WIDTH - left - 70
  const maxPct = Math.max(...rows.map(row => row.navPct), 1)
  const bars = rows.map((row, index) => {
    const y = 32 + index * 24
    const width = (row.navPct / maxPct) * plotWidth
    return `<text x="${left - 8}" y="${y + 14}" text-anchor="end" font-size="11" fill="#374151">${escapeXml(`${row.name}（${row.code}）`)}</text>`
      + `<rect x="${left}" y="${y}" width="${width.toFixed(2)}" height="16" fill="#2563eb" rx="2"><title>${escapeXml(row.name)} ${row.navPct}%</title></rect>`
      + `<text x="${(left + width + 6).toFixed(2)}" y="${y + 13}" font-size="11" fill="#374151">${row.navPct}%</text>`
  }).join('')
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${WIDTH} ${height}" width="${WIDTH}" height="${height}" role="img">`
    + `<rect x="0" y="0" width="${WIDTH}" height="${height}" fill="#ffffff" />`
    + `<text x="18" y="18" font-size="13" font-weight="600" fill="#111827">前十大重仓（占净值比例）</text>`
    + bars
    + '</svg>'
}

/**
 * Build the deterministic chart set for one snapshot. Missing source sections
 * produce explicitly labelled placeholder SVGs rather than invented data.
 * @param snapshot - the sealed fund snapshot.
 * @returns chart files with hashes.
 */
export function buildCharts(snapshot: FundSnapshot): ChartArtifact[] {
  const charts = [
    { file: 'charts/nav.svg', svg: navChart(snapshot) },
    { file: 'charts/drawdown.svg', svg: drawdownChart(snapshot) },
    { file: 'charts/scale.svg', svg: scaleChart(snapshot) },
    { file: 'charts/allocation.svg', svg: allocationChart(snapshot) },
    { file: 'charts/holdings.svg', svg: holdingsChart(snapshot) },
  ]
  return charts.map(chart => ({ ...chart, sha256: sha256Of(chart.svg) }))
}
