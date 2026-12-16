import { existsSync } from 'node:fs'
import { mkdir } from 'node:fs/promises'
import path from 'node:path'
import { CallId } from './call-id.ts'
import { afterEach, describe, expect, it } from 'vitest'
import { mountBase, unmountBase, type BaseHarness } from './harness.ts'
import { buildFixtureSnapshot, FIXTURE_CODE, loadFixtures } from './fixtures.ts'
import { fundResearchDomainSpec } from '../src/store.ts'

const fibers: Array<{ dispose(): Promise<void> }> = []
const bases: BaseHarness[] = []
afterEach(async () => {
  await Promise.all(fibers.splice(0).map(fiber => fiber.dispose()))
  await Promise.all(bases.splice(0).map(base => unmountBase(base)))
})

describe('working directory resolution', () => {
  it('seals under the effective working directory when ctx.workingDirectory is present', async () => {
    const base = await mountBase('fund-working-directory')
    bases.push(base)
    const worktree = path.join(base.workspace, 'worktree')
    await mkdir(worktree, { recursive: true })

    const domain = await base.ctx.storageDomain.open(fundResearchDomainSpec)
    const snapshot = buildFixtureSnapshot(await loadFixtures())
    await domain.table('snapshots').put(FIXTURE_CODE, { code: FIXTURE_CODE, storedAt: Date.now(), snapshot })
    await domain.close()

    const plugin = await import('../src/index.ts')
    const fiber = await base.ctx.plugin(plugin as never, { offline: true } as never)
    fibers.push(fiber)
    // A late-mounted optional service is consulted at call time.
    base.ctx.provide('workingDirectory', {
      ensure: async () => worktree,
      get: () => worktree,
    } as never)

    const batch = await base.ctx.tools.execute({
      calls: [{ type: 'tool-call', id: CallId('fund-working-directory-call'), name: 'fund_snapshot', arguments: JSON.stringify({ code: FIXTURE_CODE }) }],
      agent: base.agent,
      signal: new AbortController().signal,
    })
    const result = batch.results[0]?.result
    expect(result?.isError).toBe(false)
    const value = result?.value as Record<string, unknown>
    const cardPath = String(value.cardPath)
    expect(existsSync(path.resolve(worktree, cardPath))).toBe(true)
    expect(existsSync(path.resolve(base.workspace, cardPath))).toBe(false)
  })
})
