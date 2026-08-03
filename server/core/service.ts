import { randomUUID } from 'node:crypto'
import type {
  ApiResponse,
  AuthContext,
  FunctionEvent,
  Submission,
  TrendAggregate,
  UserRecord,
  UserRole,
} from '../../shared/contracts'
import type { AiGateway } from './ai'
import { AppError, assert } from './errors'
import { SlidingWindowRateLimiter } from './rate-limit'
import type { Repository } from './repository'
import {
  feedbackSchema,
  guideQuestionSchema,
  moderationSchema,
  polishSchema,
  reactionSchema,
  submissionSchema,
  trendReviewSchema,
} from './schemas'

const now = () => new Date().toISOString()

function tokens(value: string) {
  return [...new Set([...value.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ''), ...value.toLowerCase().split(/\s+/)])].filter(Boolean)
}

function count(values: string[]) {
  return values.reduce<Record<string, number>>((result, value) => {
    result[value] = (result[value] ?? 0) + 1
    return result
  }, {})
}

export class PlatformService {
  private readonly limiter = new SlidingWindowRateLimiter()

  constructor(private readonly repo: Repository, private readonly ai: AiGateway) {}

  private response<T>(data: T, requestId: string, code = 'OK', message = 'success'): ApiResponse<T> {
    return { code, message, data, requestId }
  }

  private async user(auth: AuthContext | undefined, roles?: UserRole[]) {
    assert(auth?.userId, 'UNAUTHENTICATED', '请先登录', 401)
    const user = await this.repo.getUser(auth.userId)
    assert(user, 'USER_NOT_INITIALIZED', '请先初始化站内用户', 401)
    if (roles) assert(roles.includes(user.role), 'FORBIDDEN', '没有执行此操作的权限', 403)
    return user
  }

  private async audit(actorId: string, action: string, resourceType: string, resourceId: string, requestId: string, metadata: Record<string, unknown> = {}) {
    await this.repo.appendAudit({ id: randomUUID(), actorId, action, resourceType, resourceId, metadata, requestId, createdAt: now() })
  }

  async handle(event: FunctionEvent, requestId = randomUUID()): Promise<ApiResponse<unknown>> {
    const method = event.method.toUpperCase()
    const path = event.path.replace(/\/$/, '') || '/'

    if (method === 'GET' && path === '/api/health') {
      return this.response({ status: 'ok', environment: process.env.APP_ENV ?? 'development', aiConfigured: Boolean(process.env.DEEPSEEK_API_KEY) }, requestId)
    }
    if (method === 'POST' && path === '/api/users/ensure') {
      assert(event.auth?.userId, 'UNAUTHENTICATED', '请先登录', 401)
      const existing = await this.repo.getUser(event.auth.userId)
      if (existing) return this.response(existing, requestId)
      const timestamp = now()
      const user: UserRecord = { id: event.auth.userId, email: event.auth.email, role: 'youth', createdAt: timestamp, updatedAt: timestamp }
      await this.repo.saveUser(user)
      return this.response(user, requestId, 'CREATED', '用户已初始化')
    }
    if (method === 'GET' && path === '/api/users/me') return this.response(await this.user(event.auth), requestId)
    if (method === 'GET' && path === '/api/stories') return this.response(await this.repo.listStories(), requestId)

    const storyMatch = path.match(/^\/api\/stories\/([^/]+)$/)
    if (method === 'GET' && storyMatch) {
      const story = await this.repo.getStory(decodeURIComponent(storyMatch[1]))
      assert(story?.published, 'NOT_FOUND', '故事不存在', 404)
      return this.response(story, requestId)
    }

    if (method === 'POST' && path === '/api/guide/answer') {
      const input = guideQuestionSchema.parse(event.body)
      this.limiter.check(`guide:${event.auth?.userId ?? event.headers?.['x-forwarded-for'] ?? 'guest'}`, 20, 60_000)
      const cards = await this.repo.searchKnowledge(tokens(input.question))
      if (!cards.length) return this.response({ answer: '苇小芯暂时还没有找到可靠资料。', sources: [], reviewStatus: 'unverified', degraded: true }, requestId)
      return this.response(await this.ai.answer(input.question, cards), requestId)
    }

    if (method === 'POST' && path === '/api/submissions/polish') {
      const user = await this.user(event.auth, ['youth', 'admin'])
      this.limiter.check(`polish:${user.id}`, 10, 60_000)
      return this.response(await this.ai.polish(polishSchema.parse(event.body)), requestId)
    }

    if (method === 'POST' && path === '/api/uploads/prepare') {
      const user = await this.user(event.auth, ['youth', 'admin'])
      const input = event.body as { files?: Array<{ extension?: string; size?: number }> }
      assert(Array.isArray(input?.files) && input.files.length >= 1 && input.files.length <= 3, 'INVALID_UPLOAD', '每次只能上传1至3张图片')
      const files = input.files.map((file) => {
        const extension = String(file.extension ?? '').toLowerCase().replace(/^\./, '')
        assert(['jpg', 'jpeg', 'png', 'webp', 'avif'].includes(extension), 'INVALID_UPLOAD_TYPE', '仅支持JPG、PNG、WebP或AVIF图片')
        assert(Number(file.size) > 0 && Number(file.size) <= 8 * 1024 * 1024, 'INVALID_UPLOAD_SIZE', '单张图片不能超过8MB')
        return { key: `private/submissions/${user.id}/${randomUUID()}.${extension}` }
      })
      return this.response({ files }, requestId)
    }

    if (method === 'POST' && path === '/api/submissions') {
      const user = await this.user(event.auth, ['youth', 'admin'])
      this.limiter.check(`submit:${user.id}`, 5, 60_000)
      const input = submissionSchema.parse(event.body)
      const prefix = `private/submissions/${user.id}/`
      assert(input.imageKeys.every((key) => key.includes(prefix) && !key.includes('..')), 'INVALID_IMAGE_KEY', '投稿图片路径无效')
      const timestamp = now()
      const submission: Submission = { id: randomUUID(), ownerId: user.id, ...input, status: 'pending', transformationStatus: 'none', createdAt: timestamp, updatedAt: timestamp }
      await this.repo.createSubmission(submission)
      await this.audit(user.id, 'submission.create', 'submission', submission.id, requestId)
      return this.response(submission, requestId, 'CREATED', '投稿已进入审核')
    }

    if (method === 'GET' && path === '/api/submissions/mine') {
      const user = await this.user(event.auth)
      return this.response(await this.repo.listSubmissionsByOwner(user.id), requestId)
    }
    if (method === 'GET' && path === '/api/submissions') return this.response(await this.repo.listApprovedSubmissions(), requestId)

    const moderateMatch = path.match(/^\/api\/admin\/submissions\/([^/]+)\/moderate$/)
    if (method === 'POST' && moderateMatch) {
      const admin = await this.user(event.auth, ['admin'])
      const input = moderationSchema.parse(event.body)
      const updated = await this.repo.updateSubmission(moderateMatch[1], { status: input.status, moderationNote: input.note, updatedAt: now() })
      await this.audit(admin.id, `submission.${input.status}`, 'submission', updated.id, requestId, { note: input.note })
      return this.response(updated, requestId)
    }

    const reactionMatch = path.match(/^\/api\/submissions\/([^/]+)\/reactions$/)
    if (method === 'POST' && reactionMatch) {
      const user = await this.user(event.auth)
      const input = reactionSchema.parse(event.body)
      const submission = await this.repo.getSubmission(reactionMatch[1])
      assert(submission?.status === 'approved', 'NOT_FOUND', '作品不存在或尚未公开', 404)
      assert(!(await this.repo.hasReaction(user.id, submission.id, input.type)), 'DUPLICATE_REACTION', '不能重复提交同类反馈', 409)
      await this.repo.createReaction({ id: `${user.id}_${submission.id}_${input.type}`, userId: user.id, submissionId: submission.id, type: input.type, createdAt: now() })
      return this.response({ accepted: true }, requestId, 'CREATED', '反馈已记录')
    }

    const feedbackMatch = path.match(/^\/api\/inheritor\/submissions\/([^/]+)\/feedback$/)
    if (method === 'POST' && feedbackMatch) {
      const actor = await this.user(event.auth, ['inheritor', 'admin'])
      const input = feedbackSchema.parse(event.body)
      if (input.collectedOffline) assert(actor.role === 'admin', 'FORBIDDEN', '只有管理员可代录线下反馈', 403)
      const submission = await this.repo.getSubmission(feedbackMatch[1])
      assert(submission?.status === 'approved', 'NOT_FOUND', '作品不存在或尚未公开', 404)
      const id = randomUUID()
      await this.repo.createFeedback({ id, submissionId: submission.id, actorId: actor.id, actorRole: actor.role as 'inheritor' | 'admin', content: input.content, collectedOffline: input.collectedOffline, displayAttribution: input.collectedOffline ? '由管理员根据线下交流录入' : undefined, transformationStatus: input.transformationStatus, createdAt: now() })
      await this.repo.updateSubmission(submission.id, { transformationStatus: input.transformationStatus, updatedAt: now() })
      await this.audit(actor.id, 'inheritor_feedback.create', 'submission', submission.id, requestId, { collectedOffline: input.collectedOffline })
      return this.response({ id }, requestId, 'CREATED', '反馈已保存')
    }

    if (method === 'GET' && path === '/api/trends') {
      await this.user(event.auth, ['inheritor', 'admin'])
      return this.response(await this.aggregate(), requestId)
    }
    if (method === 'POST' && path === '/api/admin/trends/generate') {
      const admin = await this.user(event.auth, ['admin'])
      const aggregate = await this.aggregate()
      const generated = await this.ai.summarizeTrend(aggregate)
      const timestamp = now()
      const snapshot = { id: randomUUID(), aggregate, summary: generated.summary, status: 'generated' as const, generatedBy: admin.id, createdAt: timestamp, updatedAt: timestamp }
      await this.repo.saveTrend(snapshot)
      await this.audit(admin.id, 'trend.generate', 'trend_snapshot', snapshot.id, requestId, { degraded: generated.degraded })
      return this.response(snapshot, requestId, 'CREATED', '趋势简报已生成，等待人工审核')
    }

    const trendMatch = path.match(/^\/api\/admin\/trends\/([^/]+)\/(review|publish)$/)
    if (method === 'POST' && trendMatch) {
      const admin = await this.user(event.auth, ['admin'])
      const action = trendReviewSchema.parse({ action: trendMatch[2] }).action
      const current = await this.repo.getTrend(trendMatch[1])
      assert(current, 'NOT_FOUND', '趋势简报不存在', 404)
      assert(action !== 'publish' || current.status === 'reviewed', 'TREND_NOT_REVIEWED', '趋势简报必须先审核再发布', 409)
      const status = action === 'review' ? 'reviewed' : 'published'
      const updated = await this.repo.updateTrend(current.id, { status, reviewedBy: admin.id, updatedAt: now() })
      await this.audit(admin.id, `trend.${action}`, 'trend_snapshot', current.id, requestId)
      return this.response(updated, requestId)
    }

    const submissionMatch = path.match(/^\/api\/submissions\/([^/]+)$/)
    if (method === 'GET' && submissionMatch) {
      const item = await this.repo.getSubmission(submissionMatch[1])
      const viewer = event.auth?.userId ? await this.repo.getUser(event.auth.userId) : undefined
      assert(item && (item.status === 'approved' || viewer?.id === item.ownerId || viewer?.role === 'admin'), 'NOT_FOUND', '作品不存在或无权访问', 404)
      return this.response(item, requestId)
    }

    throw new AppError('NOT_FOUND', '接口不存在', 404)
  }

  private async aggregate(): Promise<TrendAggregate> {
    const submissions = await this.repo.listApprovedSubmissions()
    const reactions = await this.repo.listReactions()
    return {
      sampleSize: submissions.length,
      reactionCount: reactions.length,
      categories: count(submissions.map((item) => item.category)),
      colors: count(submissions.flatMap((item) => item.colors)),
      styles: count(submissions.flatMap((item) => item.styles)),
      scenes: count(submissions.flatMap((item) => item.scenes)),
    }
  }
}
