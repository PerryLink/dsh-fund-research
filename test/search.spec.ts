import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { CallId } from './call-id.ts'
import { afterEach, describe, expect, it } from 'vitest'
import { mountBase, unmountBase, type BaseHarness } from './harness.ts'
import { FIXTURE_DIR } from './fixtures.ts'
import { parseSearchPage, SourceParseError } from '../src/sources/eastmoney.ts'

const fibers: Array<{ dispose(): Promise<void> }> = []
const bases: BaseHarness[] = []
afterEach(async () => {
  await Promise.all(fibers.splice(0).map(fiber => fiber.dispose()))
  await Promise.all(bases.splice(0).map(base => unmountBase(base)))
})

describe('fund search parser', () => {
  it('reads a code query and filters non-fund suggestions', async () => {
    const exact = parseSearchPage(await readFile(join(FIXTURE_DIR, 'fund-search-161725.json'), 'utf8'))
    expect(exact).toHaveLength(1)
    expect(exact[0]?.code).toBe('161725')
    expect(exact[0]?.name).toContain('招商中证白酒')
    expect(exact[0]?.latestNav).toBeTypeOf('number')

    const nameHits = parseSearchPage(await readFile(join(FIXTURE_DIR, 'fund-search-baijiu.json'), 'utf8'))
    expect(nameHits.map(hit => hit.code)).toEqual(['032137', '012414', '161725'])
    expect(nameHits.every(hit => hit.type !== '')).toBe(true)
  })

  it('fails loud on malformed or error payloads', () => {
    expect(() => parseSearchPage('not-json')).toThrow(SourceParseError)
    expect(() => parseSearchPage('{"ErrCode":1,"ErrMsg":"bad"}')).toThrow(/ErrCode/u)
    expect(() => parseSearchPage('{"ErrCode":0}')).toThrow(/Datas/u)
    expect(() => parseSearchPage('null')).toThrow(/not an object/u)
    expect(() => parseSearchPage('[]')).toThrow(/not an object/u)
  })

  it('skips malformed records, duplicates, and non-fund categories while preserving partial metadata', () => {
    const hits = parseSearchPage(JSON.stringify({
      Datas: [
        null,
        { CODE: '161725', NAME: '第一只基金', CATEGORYDESC: '基金', FundBaseInfo: { FTYPE: '混合型', JJJL: '经理甲', DWJZ: 1.2, FSRQ: '2025-01-01' } },
        { CODE: '161725', NAME: '重复记录', CATEGORYDESC: '基金' },
        { CODE: '12345', NAME: '短代码', CATEGORYDESC: '基金' },
        { CODE: '000001', NAME: '无类型基金', CATEGORYDESC: '基金', FundBaseInfo: null },
        { CODE: '600000', NAME: '指数', CATEGORYDESC: '指数', FundBaseInfo: { FTYPE: '指数' } },
        { CODE: '000002', NAME: '   ', CATEGORYDESC: '基金' },
        { CODE: '000003', NAME: '缺失字段基金', CATEGORYDESC: '基金', FundBaseInfo: { FTYPE: '', JJJL: '', JJGS: '', DWJZ: 'bad', FSRQ: 123 } },
      ],
    }))
    expect(hits.map(hit => hit.code)).toEqual(['161725', '000001', '000003'])
    expect(hits[0]).toMatchObject({ type: '混合型', manager: '经理甲', latestNav: 1.2, latestDate: '2025-01-01' })
    expect(hits[1]).toMatchObject({ type: '', latestNav: null, latestDate: null, manager: null, company: null })
    expect(hits[2]).toMatchObject({ type: '', latestNav: null, latestDate: null, manager: null, company: null })
  })
})

describe('fund_search tool', () => {
  it('returns candidates with source provenance through the shared polite fetcher', async () => {
    const fixture = await readFile(join(FIXTURE_DIR, 'fund-search-baijiu.json'), 'utf8')
    const base = await mountBase('fund-search')
    bases.push(base)
    const originalFetch = globalThis.fetch
    const requests: string[] = []
    globalThis.fetch = (async (input: string | URL | Request) => {
      const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url
      requests.push(url)
      return new Response(fixture, { status: 200, headers: { 'content-type': 'application/json' } })
    }) as typeof fetch
    try {
      const plugin = await import('../src/index.ts')
      const fiber = await base.ctx.plugin(plugin as never, { requestIntervalMs: 0, timeoutMs: 5000, retries: 0 } as never)
      fibers.push(fiber)
      const batch = await base.ctx.tools.execute({
        calls: [{ type: 'tool-call', id: CallId('fund-search-call'), name: 'fund_search', arguments: JSON.stringify({ query: '白酒', limit: 10 }) }],
        agent: base.agent,
        signal: new AbortController().signal,
      })
      const result = batch.results[0]?.result
      expect(result?.isError).toBe(false)
      const value = result?.value as Record<string, unknown>
      expect(value.kind).toBe('search')
      expect(value.count).toBe(3)
      expect((value.results as { code: string }[]).map(hit => hit.code)).toEqual(['032137', '012414', '161725'])
      expect(requests).toHaveLength(1)
      expect(requests[0]).toContain('FundSearchAPI.ashx')
      const source = value.source as { url: string, sha256: string, ok: boolean }
      expect(source.url).toContain('key=%E7%99%BD%E9%85%92')
      expect(source.sha256).toHaveLength(64)
      expect(source.ok).toBe(true)
    } finally {
      globalThis.fetch = originalFetch
    }
  })

  it('renders partial metadata and an explicit no-match response', async () => {
    const base = await mountBase('fund-search-partial')
    bases.push(base)
    const originalFetch = globalThis.fetch
    const payloads: Record<string, string> = {
      partial: JSON.stringify({
        ErrCode: 0,
        Datas: [
          { CODE: '000001', NAME: '测试基金A', CATEGORYDESC: '基金', FundBaseInfo: { FTYPE: '混合型' } },
          { CODE: '000002', NAME: '测试基金B', CATEGORYDESC: '基金', FundBaseInfo: { DWJZ: 1.2, FSRQ: '2025-01-01', JJJL: '经理乙' } },
        ],
      }),
      none: JSON.stringify({ ErrCode: 0, Datas: [] }),
    }
    globalThis.fetch = (async (input: string | URL | Request) => {
      const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url
      const key = new URL(url).searchParams.get('key') ?? ''
      return new Response(payloads[key] ?? '{}', { status: 200 })
    }) as typeof fetch
    try {
      const plugin = await import('../src/index.ts')
      const fiber = await base.ctx.plugin(plugin as never, { requestIntervalMs: 0, timeoutMs: 5000, retries: 0 } as never)
      fibers.push(fiber)
      const batch = await base.ctx.tools.execute({
        calls: [
          { type: 'tool-call', id: CallId('fund-search-partial'), name: 'fund_search', arguments: JSON.stringify({ query: 'partial' }) },
          { type: 'tool-call', id: CallId('fund-search-none'), name: 'fund_search', arguments: JSON.stringify({ query: 'none' }) },
        ],
        agent: base.agent,
        signal: new AbortController().signal,
      })
      const partial = batch.results[0]?.result
      expect(partial?.isError).toBe(false)
      const partialValue = partial?.value as Record<string, unknown>
      expect((partialValue.results as { code: string }[]).map(hit => hit.code)).toEqual(['000001', '000002'])
      const partialText = (partial?.content ?? []).map(item => item.type === 'text' ? item.text : '').join('\n')
      expect(partialText).toContain('测试基金A')
      expect(partialText).toContain('混合型')
      expect(partialText).toContain('经理乙')
      const none = batch.results[1]?.result
      expect(none?.isError).toBe(false)
      const noneText = (none?.content ?? []).map(item => item.type === 'text' ? item.text : '').join('\n')
      expect(noneText).toContain('未找到')
    } finally {
      globalThis.fetch = originalFetch
    }
  })

  it('validates query/limit and refuses network access in offline mode', async () => {
    const base = await mountBase('fund-search-invalid')
    bases.push(base)
    const originalFetch = globalThis.fetch
    globalThis.fetch = (async () => { throw new Error('unexpected network request') }) as typeof fetch
    try {
      const plugin = await import('../src/index.ts')
      const fiber = await base.ctx.plugin(plugin as never, { requestIntervalMs: 0, timeoutMs: 5000, retries: 0 } as never)
      fibers.push(fiber)
      const batch = await base.ctx.tools.execute({
        calls: [
          { type: 'tool-call', id: CallId('fund-search-empty-query'), name: 'fund_search', arguments: JSON.stringify({ query: '   ' }) },
          { type: 'tool-call', id: CallId('fund-search-bad-limit'), name: 'fund_search', arguments: JSON.stringify({ query: '白酒', limit: 0 }) },
        ],
        agent: base.agent,
        signal: new AbortController().signal,
      })
      expect(batch.results[0]?.result.isError).toBe(true)
      expect(batch.results[1]?.result.isError).toBe(true)
    } finally {
      globalThis.fetch = originalFetch
    }
    const offlineBase = await mountBase('fund-search-offline')
    bases.push(offlineBase)
    const plugin = await import('../src/index.ts')
    const offlineFiber = await offlineBase.ctx.plugin(plugin as never, { offline: true } as never)
    fibers.push(offlineFiber)
    const offlineBatch = await offlineBase.ctx.tools.execute({
      calls: [{ type: 'tool-call', id: CallId('fund-search-offline'), name: 'fund_search', arguments: JSON.stringify({ query: '白酒' }) }],
      agent: offlineBase.agent,
      signal: new AbortController().signal,
    })
    expect(offlineBatch.results[0]?.result.isError).toBe(true)
  })
})
