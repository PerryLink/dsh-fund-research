import { describe, expect, it } from 'vitest'
import { DRAFT_WATERMARK, applyDraftWatermark } from '../src/report.ts'

describe('WP-04b: dsh-fund-research draft watermark guard', () => {
  it('prepends DRAFT — UNREVIEWED watermark by default and ignores LLM confirmedBy', () => {
    const res = applyDraftWatermark('# 基金研究报告', { confirmedBy: 'Analyst LLM' })
    expect(res.watermarked).toBe(true)
    expect(res.markdown).toContain(DRAFT_WATERMARK)
    expect(res.markdown).toContain('AI 辅助生成')
  })

  it('allows watermark removal only with matching host-side release token', () => {
    const token = 'host-release-fund-report-2026-ok'
    const res = applyDraftWatermark('# 基金研究报告', {
      hostReleaseToken: token,
      expectedHostReleaseToken: token,
    })
    expect(res.watermarked).toBe(false)
    expect(res.markdown).toBe('# 基金研究报告')
  })
})
