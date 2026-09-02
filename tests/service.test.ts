import { beforeEach, describe, expect, it } from 'vitest'
import type { AiGateway } from '../server/core/ai'
import { MemoryRepository } from '../server/core/memory-repository'
import { PlatformService } from '../server/core/service'
import type { KnowledgeCard, Submission, UserRecord } from '../shared/contracts'

const timestamp = '2026-08-03T00:00:00.000Z'
const users: UserRecord[] = [
  { id: 'youth-1', role: 'youth', createdAt: timestamp, updatedAt: timestamp },
  { id: 'inheritor-1', role: 'inheritor', createdAt: timestamp, updatedAt: timestamp },
  { id: 'admin-1', role: 'admin', createdAt: timestamp, updatedAt: timestamp },
]
const verifiedCard: KnowledgeCard = {
  id: 'card-1', question: '如何投稿', facts: ['投稿必须经过人工审核。'], keywords: ['投稿', '审核'],
  sources: [{ title: '投稿规则', reviewer: '组长' }], reviewer: '组长', reviewStatus: 'verified', updatedAt: timestamp,
}
const approved: Submission = {
  id: 'approved-1', ownerId: 'youth-1', title: '作品', category: 'shape', description: '说明', imageKeys: ['private/submissions/youth-1/a.jpg'],
  colors: ['原色'], styles: ['自然质朴'], scenes: ['家居'], authorizationConfirmed: true, status: 'approved', transformationStatus: 'none', createdAt: timestamp, updatedAt: timestamp,
}
const ai: AiGateway = {
  async answer(_question, cards) {
    if (!cards.length) {
      return {
        answer: 'AI通识回答（未经项目资料核验）',
        sources: [],
        reviewStatus: 'unverified',
        degraded: true,
      }
    }

    return {
      answer: cards[0].facts[0],
      sources: cards[0].sources,
      reviewStatus: 'verified',
      degraded: false,
    }
  },
  async polish(input) { return { title: input.title, description: input.description, tags: [], missingFields: [], degraded: false } },
  async summarizeTrend() { return { summary: '人工审核前的趋势草稿', degraded: false } },
}

describe('PlatformService security and workflows', () => {
  let repo: MemoryRepository
  let service: PlatformService

  beforeEach(() => {
    repo = new MemoryRepository({ users: structuredClone(users), knowledge: [structuredClone(verifiedCard)], submissions: [structuredClone(approved)] })
    service = new PlatformService(repo, ai)
  })

  it('拒绝访客投稿', async () => {
    await expect(service.handle({ method: 'POST', path: '/api/submissions', body: {} })).rejects.toMatchObject({ code: 'UNAUTHENTICATED' })
  })

  it('不信任客户端伪造的管理员角色', async () => {
    await expect(service.handle({ method: 'POST', path: '/api/admin/submissions/approved-1/moderate', auth: { userId: 'youth-1', role: 'admin' }, body: { status: 'offline' } })).rejects.toMatchObject({ code: 'FORBIDDEN' })
  })

  it('只依据已复核知识卡回答并返回来源', async () => {
    const result = await service.handle({ method: 'POST', path: '/api/guide/answer', body: { question: '投稿为什么要审核？' } })
    expect((result.data as { answer: string }).answer).toContain('人工审核')
    repo.knowledge[0].reviewStatus = 'unverified'
    const fallback = await service.handle({ method: 'POST', path: '/api/guide/answer', body: { question: '投稿为什么要审核？' } })
    expect((fallback.data as { reviewStatus: string }).reviewStatus).toBe('unverified')
  })

  it('校验投稿图片属于当前用户的私有路径', async () => {
    const body = { title: '新设计', category: 'shape', description: '一个用于测试的青年苇艺创意说明', imageKeys: ['private/submissions/another-user/a.jpg'], colors: [], styles: [], scenes: ['家居'], authorizationConfirmed: true }
    await expect(service.handle({ method: 'POST', path: '/api/submissions', auth: { userId: 'youth-1' }, body })).rejects.toMatchObject({ code: 'INVALID_IMAGE_KEY' })
  })

  it('防止同一用户对同一作品重复提交同类反馈', async () => {
    const event = { method: 'POST', path: '/api/submissions/approved-1/reactions', auth: { userId: 'youth-1' }, body: { type: 'want_it' } }
    await service.handle(event)
    await expect(service.handle(event)).rejects.toMatchObject({ code: 'DUPLICATE_REACTION' })
  })

  it('管理员审核写入审计日志', async () => {
    const result = await service.handle({ method: 'POST', path: '/api/admin/submissions/approved-1/moderate', auth: { userId: 'admin-1' }, body: { status: 'offline', note: '授权待确认' } })
    expect((result.data as Submission).status).toBe('offline')
    expect(repo.audits[0].action).toBe('submission.offline')
  })

  it('管理员代录反馈显示固定归属说明', async () => {
    await service.handle({ method: 'POST', path: '/api/inheritor/submissions/approved-1/feedback', auth: { userId: 'admin-1' }, body: { content: '线下交流记录', transformationStatus: 'followed', collectedOffline: true } })
    expect(repo.feedback[0].displayAttribution).toBe('由管理员根据线下交流录入')
  })

  it('趋势简报必须审核后才能发布', async () => {
    const generated = await service.handle({ method: 'POST', path: '/api/admin/trends/generate', auth: { userId: 'admin-1' } })
    const id = (generated.data as { id: string }).id
    await expect(service.handle({ method: 'POST', path: `/api/admin/trends/${id}/publish`, auth: { userId: 'admin-1' } })).rejects.toMatchObject({ code: 'TREND_NOT_REVIEWED' })
    await service.handle({ method: 'POST', path: `/api/admin/trends/${id}/review`, auth: { userId: 'admin-1' } })
    const published = await service.handle({ method: 'POST', path: `/api/admin/trends/${id}/publish`, auth: { userId: 'admin-1' } })
    expect((published.data as { status: string }).status).toBe('published')
  })
})
