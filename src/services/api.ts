import type { ApiResponse, Story, Submission, TrendAggregate, TrendSnapshot, UserRecord, InheritorFeedback } from '@shared/contracts'
import storySeed from '../../content/mock/stories.json'
import submissionSeed from '../../content/mock/submissions.json'
import { cloudbaseConfigured, getCloudbaseApp } from './cloudbase'

const useMock = import.meta.env.VITE_USE_MOCK_API === 'true' || !cloudbaseConfigured

const mockStories = storySeed as Story[]

export interface PolishResult {
  title: string
  description: string
  tags: string[]
  missingFields: string[]
  degraded: boolean
}

async function invoke<T>(method: string, path: string, body?: unknown, query?: Record<string, string>): Promise<T> {
  if (useMock) return mockInvoke<T>(method, path, body)
  const cloudbaseApp = await getCloudbaseApp()
  if (!cloudbaseApp) throw new Error('CloudBase未配置')
  const result = await cloudbaseApp.callFunction({
    name: 'api',
    data: { method, path, body, query },
    parse: false,
  })

const parseJson = (value: unknown): unknown => {
  if (typeof value !== 'string') return value

  try {
    return JSON.parse(value)
  } catch {
    return value
  }
}

const resultRecord = result as unknown as Record<string, unknown>
const parsedResult = parseJson(resultRecord.result)
const parsedData = parseJson(resultRecord.data)

const candidates: unknown[] = [
  parsedResult &&
  typeof parsedResult === 'object'
    ? parseJson((parsedResult as Record<string, unknown>).data)
    : undefined,

  parsedData &&
  typeof parsedData === 'object'
    ? parseJson((parsedData as Record<string, unknown>).data)
    : undefined,

  parsedResult,
  parsedData,
  parseJson(result),
]

const response = candidates.find((candidate): candidate is ApiResponse<T> =>
  !!candidate &&
  typeof candidate === 'object' &&
  typeof (candidate as Record<string, unknown>).code === 'string' &&
  ['OK', 'CREATED'].includes(
    (candidate as Record<string, unknown>).code as string,
  )
)

if (!response) {
  const failure = candidates.find(
    (candidate) =>
      !!candidate &&
      typeof candidate === 'object' &&
      typeof (candidate as Record<string, unknown>).message === 'string',
  ) as Record<string, unknown> | undefined

  throw new Error(
    typeof failure?.message === 'string'
      ? failure.message
      : '接口响应格式错误',
  )
}

return response.data
}

export const api = {
  listStories: () => invoke<Story[]>('GET', '/api/stories'),
  listSubmissions: async () => {
  const submissions = await invoke<Submission[]>('GET', '/api/submissions')

  if (submissions.length > 0) {
    return submissions
  }

  return mockSubmissions.filter(
    (submission) => submission.status === 'approved',
  )
},
  getSubmission: async (id: string) => {
  try {
    return await invoke<Submission>('GET', `/api/submissions/${id}`)
  } catch (error) {
    const mockSubmission = mockSubmissions.find(
      (submission) =>
        submission.id === id &&
        submission.status === 'approved',
    )

    if (mockSubmission) {
      return mockSubmission
    }

    throw error
  }
},
  createSubmission: (body: unknown) => invoke<Submission>('POST', '/api/submissions', body),
  listMySubmissions: () => invoke<Submission[]>('GET', '/api/submissions/mine'),
  prepareUploads: (files: Array<{ extension: string; size: number }>) =>
    invoke<{ files: Array<{ key: string }> }>('POST', '/api/uploads/prepare', { files }),
  polish: (body: { title: string; description: string; category?: string }) =>
    invoke<PolishResult>('POST', '/api/submissions/polish', body),
  react: (id: string, type: string) => invoke<{ accepted: true }>('POST', `/api/submissions/${id}/reactions`, { type }),
  moderate: (id: string, body: { status: string; note?: string }) =>
    invoke<Submission>('POST', `/api/admin/submissions/${id}/moderate`, body),
  inheritorFeedback: (id: string, body: { content: string; transformationStatus: string; collectedOffline?: boolean }) =>
    invoke<{ id: string }>('POST', `/api/inheritor/submissions/${id}/feedback`, body),
  getMe: () => invoke<UserRecord>('GET', '/api/users/me'),
  getTrends: () => invoke<TrendAggregate>('GET', '/api/trends'),
  generateTrend: () => invoke<TrendSnapshot>('POST', '/api/admin/trends/generate'),
  reviewTrend: (id: string) => invoke<TrendSnapshot>('POST', `/api/admin/trends/${id}/review`),
  publishTrend: (id: string) => invoke<TrendSnapshot>('POST', `/api/admin/trends/${id}/publish`),
  // 注意：以下三个读取接口当前服务端尚未实现，真实环境下会失败，调用方需自行降级。
  // 待与组长同步的服务端补充清单：
  //  1. GET /api/admin/submissions          管理员查看全部状态投稿（审核队列）
  //  2. GET /api/trends/snapshots           传承人/管理员查看已发布趋势简报
  //  3. GET /api/submissions/:id/feedback   查看作品反馈历史
  listAdminSubmissions: () => invoke<Submission[]>('GET', '/api/admin/submissions'),
  listAllTrends: () => invoke<TrendSnapshot[]>('GET', '/api/admin/trends'),
  listPublishedTrends: () => invoke<TrendSnapshot[]>('GET', '/api/trends/snapshots'),
  listFeedback: (submissionId: string) => invoke<InheritorFeedback[]>('GET', `/api/submissions/${submissionId}/feedback`),
}

export function askGuide(question: string) {
  return invoke<{ answer: string; sources: unknown[]; reviewStatus: string; degraded: boolean }>('POST', '/api/guide/answer', { question })
}

/* ------------------------------------------------------------------ */
/* 模拟接口层：供成员A、B在无CloudBase环境下并行开发与全流程演示。 */
/* ------------------------------------------------------------------ */

type MockRole = 'guest' | 'youth' | 'inheritor' | 'admin'
const MOCK_ROLE_KEY = 'weixiaoxin.mock.role'

export function getMockRole(): MockRole {
  if (!useMock) return 'guest'
  return (localStorage.getItem(MOCK_ROLE_KEY) as MockRole | null) ?? 'youth'
}

export function setMockRole(role: MockRole) {
  localStorage.setItem(MOCK_ROLE_KEY, role)
}

const mockUserIds: Record<Exclude<MockRole, 'guest'>, string> = {
  youth: 'mock-youth-01',
  inheritor: 'mock-inheritor-01',
  admin: 'mock-admin-01',
}

interface MockReaction { id: string; userId: string; submissionId: string; type: string }

// 模拟数据持久化到sessionStorage：保证整页刷新后投稿、审核、反馈等操作结果仍可演示。
const MOCK_STORE_KEY = 'weixiaoxin.mock.store'

interface MockStore {
  submissions: Submission[]
  reactions: MockReaction[]
  feedback: InheritorFeedback[]
  trends: TrendSnapshot[]
}

function loadMockStore(): MockStore | null {
  try {
    const raw = sessionStorage.getItem(MOCK_STORE_KEY)
    return raw ? JSON.parse(raw) as MockStore : null
  } catch {
    return null
  }
}

function saveMockStore() {
  try {
    sessionStorage.setItem(MOCK_STORE_KEY, JSON.stringify({
      submissions: mockSubmissions, reactions: mockReactions, feedback: mockFeedback, trends: mockTrends,
    }))
  } catch {
    // 存储失败时静默降级为内存模式。
  }
}

const restoredStore = loadMockStore()
const mockSubmissions = restoredStore?.submissions ?? (structuredClone(submissionSeed) as Submission[])
const mockReactions = restoredStore?.reactions ?? []
const mockFeedback = restoredStore?.feedback ?? []
const mockTrends = restoredStore?.trends ?? []

function mockCurrentUser(): UserRecord | undefined {
  const role = getMockRole()
  if (role === 'guest') return undefined
  const timestamp = '2026-08-01T00:00:00.000Z'
  return { id: mockUserIds[role], role, createdAt: timestamp, updatedAt: timestamp }
}

function mockCount(values: string[]) {
  return values.reduce<Record<string, number>>((result, value) => {
    result[value] = (result[value] ?? 0) + 1
    return result
  }, {})
}

function mockAggregate(): TrendAggregate {
  const approved = mockSubmissions.filter((item) => item.status === 'approved')
  return {
    sampleSize: approved.length,
    reactionCount: mockReactions.length,
    categories: mockCount(approved.map((item) => item.category)),
    colors: mockCount(approved.flatMap((item) => item.colors)),
    styles: mockCount(approved.flatMap((item) => item.styles)),
    scenes: mockCount(approved.flatMap((item) => item.scenes)),
  }
}

async function mockInvoke<T>(method: string, path: string, body?: unknown): Promise<T> {
  const user = mockCurrentUser()
  const now = new Date().toISOString()
  const requireUser = (roles?: string[]) => {
    if (!user) throw new Error('请先登录')
    if (roles && !roles.includes(user.role)) throw new Error('没有执行此操作的权限')
    return user
  }

  if (method === 'GET' && path === '/api/stories') return mockStories as T
  if (method === 'GET' && path === '/api/users/me') {
    const me = requireUser()
    return me as T
  }
  if (method === 'GET' && path === '/api/submissions') {
    return mockSubmissions.filter((item) => item.status === 'approved') as T
  }
  if (method === 'GET' && path === '/api/submissions/mine') {
    const me = requireUser()
    return mockSubmissions.filter((item) => item.ownerId === me.id) as T
  }
  if (method === 'GET' && path === '/api/trends') {
    requireUser(['inheritor', 'admin'])
    return mockAggregate() as T
  }
  if (method === 'GET' && path === '/api/trends/snapshots') {
    requireUser(['inheritor', 'admin'])
    return mockTrends.filter((item) => item.status === 'published') as T
  }
  if (method === 'GET' && path === '/api/admin/submissions') {
    requireUser(['admin'])
    return [...mockSubmissions].sort((a, b) => b.createdAt.localeCompare(a.createdAt)) as T
  }
  if (method === 'GET' && path === '/api/admin/trends') {
    requireUser(['admin'])
    return [...mockTrends].sort((a, b) => b.createdAt.localeCompare(a.createdAt)) as T
  }

  const submissionMatch = path.match(/^\/api\/submissions\/([^/]+)$/)
  if (method === 'GET' && submissionMatch) {
    const item = mockSubmissions.find((entry) => entry.id === submissionMatch[1])
    if (!item) throw new Error('作品不存在或无权访问')
    if (item.status !== 'approved' && user?.id !== item.ownerId && user?.role !== 'admin') {
      throw new Error('作品不存在或无权访问')
    }
    return item as T
  }

  const feedbackListMatch = path.match(/^\/api\/submissions\/([^/]+)\/feedback$/)
  if (method === 'GET' && feedbackListMatch) {
    const item = mockSubmissions.find((entry) => entry.id === feedbackListMatch[1])
    if (!item || item.status !== 'approved') throw new Error('作品不存在或尚未公开')
    return mockFeedback.filter((entry) => entry.submissionId === item.id) as T
  }

  if (method === 'POST' && path === '/api/guide/answer') {
    const question = String((body as { question?: string })?.question ?? '')
    return {
      answer: question.includes('材料') ? '苇艺以芦苇等材料进行创作；当前为模拟回答，正式文化表述需引用已复核知识卡。' : '苇小芯暂时还没有找到可靠资料。',
      sources: [],
      reviewStatus: 'unverified',
      degraded: true,
    } as T
  }

  if (method === 'POST' && path === '/api/uploads/prepare') {
    const me = requireUser(['youth', 'admin'])
    const files = (body as { files?: Array<{ extension?: string; size?: number }> })?.files ?? []
    if (files.length < 1 || files.length > 3) throw new Error('每次只能上传1至3张图片')
    const prepared = files.map((file) => {
      const extension = String(file.extension ?? '').toLowerCase().replace(/^\./, '')
      if (!['jpg', 'jpeg', 'png', 'webp', 'avif'].includes(extension)) throw new Error('仅支持JPG、PNG、WebP或AVIF图片')
      if (!(Number(file.size) > 0 && Number(file.size) <= 8 * 1024 * 1024)) throw new Error('单张图片不能超过8MB')
      return { key: `private/submissions/${me.id}/${crypto.randomUUID()}.${extension}` }
    })
    return { files: prepared } as T
  }

  if (method === 'POST' && path === '/api/submissions') {
    const me = requireUser(['youth', 'admin'])
    const input = body as Partial<Submission>
    if (!input.title?.trim() || input.title.length > 80) throw new Error('标题需为1至80字')
    if (!input.description?.trim() || input.description.length > 1200) throw new Error('创意说明需为1至1200字')
    if (!input.imageKeys?.length || input.imageKeys.length > 3) throw new Error('请上传1至3张图片')
    if (!input.scenes?.length) throw new Error('请至少选择一个应用场景')
    if (input.authorizationConfirmed !== true) throw new Error('提交前必须确认原创与展示授权')
    const prefix = `private/submissions/${me.id}/`
    if (!input.imageKeys.every((key) => key.includes(prefix))) throw new Error('投稿图片路径无效')
    const submission: Submission = {
      id: crypto.randomUUID(),
      ownerId: me.id,
      title: input.title.trim(),
      category: input.category ?? 'shape',
      description: input.description.trim(),
      imageKeys: input.imageKeys,
      colors: input.colors ?? [],
      styles: input.styles ?? [],
      scenes: input.scenes,
      authorizationConfirmed: true,
      status: 'pending',
      transformationStatus: 'none',
      createdAt: now,
      updatedAt: now,
    }
    mockSubmissions.push(submission)
    saveMockStore()
    return submission as T
  }

  if (method === 'POST' && path === '/api/submissions/polish') {
    requireUser(['youth', 'admin'])
    const input = body as { title?: string; description?: string; category?: string }
    const description = (input.description ?? '').trim()
    if (!description) throw new Error('请先填写创意说明草稿')
    return {
      title: input.title?.trim() || '未命名苇艺创意',
      description: `${description}\n\n（AI润色建议：可补充设计灵感来源、苇编工艺结合方式以及希望应用的生活场景，让传承人更直观理解你的想法。）`,
      tags: ['自然质朴', '手作温度'],
      missingFields: description.length < 60 ? ['使用场景', '文化关联'] : [],
      degraded: true,
    } as T
  }

  const reactionMatch = path.match(/^\/api\/submissions\/([^/]+)\/reactions$/)
  if (method === 'POST' && reactionMatch) {
    const me = requireUser()
    const type = String((body as { type?: string })?.type ?? '')
    const item = mockSubmissions.find((entry) => entry.id === reactionMatch[1])
    if (!item || item.status !== 'approved') throw new Error('作品不存在或尚未公开')
    if (mockReactions.some((entry) => entry.userId === me.id && entry.submissionId === item.id && entry.type === type)) {
      throw new Error('不能重复提交同类反馈')
    }
    mockReactions.push({ id: `${me.id}_${item.id}_${type}`, userId: me.id, submissionId: item.id, type })
    saveMockStore()
    return { accepted: true } as T
  }

  const moderateMatch = path.match(/^\/api\/admin\/submissions\/([^/]+)\/moderate$/)
  if (method === 'POST' && moderateMatch) {
    requireUser(['admin'])
    const input = body as { status?: string; note?: string }
    const item = mockSubmissions.find((entry) => entry.id === moderateMatch[1])
    if (!item) throw new Error('投稿不存在')
    item.status = input.status as Submission['status']
    item.moderationNote = input.note?.trim() || undefined
    item.updatedAt = now
    saveMockStore()
    return item as T
  }

  const feedbackMatch = path.match(/^\/api\/inheritor\/submissions\/([^/]+)\/feedback$/)
  if (method === 'POST' && feedbackMatch) {
    const actor = requireUser(['inheritor', 'admin'])
    const input = body as { content?: string; transformationStatus?: string; collectedOffline?: boolean }
    if (input.collectedOffline && actor.role !== 'admin') throw new Error('只有管理员可代录线下反馈')
    const item = mockSubmissions.find((entry) => entry.id === feedbackMatch[1])
    if (!item || item.status !== 'approved') throw new Error('作品不存在或尚未公开')
    if (!input.content?.trim()) throw new Error('请填写反馈内容')
    const feedback: InheritorFeedback = {
      id: crypto.randomUUID(),
      submissionId: item.id,
      actorId: actor.id,
      actorRole: actor.role as 'inheritor' | 'admin',
      content: input.content.trim(),
      collectedOffline: Boolean(input.collectedOffline),
      displayAttribution: input.collectedOffline ? '由管理员根据线下交流录入' : undefined,
      transformationStatus: (input.transformationStatus ?? 'none') as InheritorFeedback['transformationStatus'],
      createdAt: now,
    }
    mockFeedback.push(feedback)
    item.transformationStatus = feedback.transformationStatus
    item.updatedAt = now
    return { id: feedback.id } as T
  }

  if (method === 'POST' && path === '/api/admin/trends/generate') {
    const admin = requireUser(['admin'])
    const aggregate = mockAggregate()
    const snapshot: TrendSnapshot = {
      id: crypto.randomUUID(),
      aggregate,
      summary: `本期共收录 ${aggregate.sampleSize} 件已公开青年创意、${aggregate.reactionCount} 次结构化反馈。（模拟简报：正式环境由DeepSeek基于匿名聚合数据生成，并经人工审核后发布。）`,
      status: 'generated',
      generatedBy: admin.id,
      createdAt: now,
      updatedAt: now,
    }
    mockTrends.push(snapshot)
    saveMockStore()
    return snapshot as T
  }

  const trendMatch = path.match(/^\/api\/admin\/trends\/([^/]+)\/(review|publish)$/)
  if (method === 'POST' && trendMatch) {
    const admin = requireUser(['admin'])
    const snapshot = mockTrends.find((entry) => entry.id === trendMatch[1])
    if (!snapshot) throw new Error('趋势简报不存在')
    if (trendMatch[2] === 'publish' && snapshot.status !== 'reviewed') throw new Error('趋势简报必须先审核再发布')
    snapshot.status = trendMatch[2] === 'review' ? 'reviewed' : 'published'
    snapshot.reviewedBy = admin.id
    snapshot.updatedAt = now
    saveMockStore()
    return snapshot as T
  }

  throw new Error(`模拟接口尚未实现：${method} ${path}`)
}
