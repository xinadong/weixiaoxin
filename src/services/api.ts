import type { ApiResponse, Story, Submission, TrendAggregate } from '@shared/contracts'
import storySeed from '../../content/mock/stories.json'
import submissionSeed from '../../content/mock/submissions.json'
import { cloudbaseConfigured, getCloudbaseApp } from './cloudbase'

const useMock = import.meta.env.VITE_USE_MOCK_API === 'true' || !cloudbaseConfigured

const mockStories = storySeed as Story[]
const mockSubmissions = submissionSeed as Submission[]

async function invoke<T>(method: string, path: string, body?: unknown, query?: Record<string, string>): Promise<T> {
  if (useMock) return mockInvoke<T>(method, path, body)
  const cloudbaseApp = await getCloudbaseApp()
  if (!cloudbaseApp) throw new Error('CloudBase未配置')
  const result = await cloudbaseApp.callFunction({
    name: 'api',
    data: { method, path, body, query },
    parse: true,
  })
  const rawResponse = result.result ?? result
  const response = (typeof rawResponse === 'string'
    ? JSON.parse(rawResponse)
    : rawResponse) as ApiResponse<T>
  if (!response || !['OK', 'CREATED'].includes(response.code)) {
    throw new Error(response?.message ?? '接口响应格式错误')
  }
  return response.data
}

async function mockInvoke<T>(method: string, path: string, body?: unknown): Promise<T> {
  if (method === 'GET' && path === '/api/stories') return mockStories as T
  if (method === 'GET' && path === '/api/submissions') return mockSubmissions as T
  if (method === 'POST' && path === '/api/guide/answer') {
    const question = String((body as { question?: string })?.question ?? '')
    return {
      answer: question.includes('材料') ? '苇艺以芦苇等材料进行创作；当前为模拟回答，正式文化表述需引用已复核知识卡。' : '苇小芯暂时还没有找到可靠资料。',
      sources: [],
      reviewStatus: 'unverified',
      degraded: true,
    } as T
  }
  throw new Error(`模拟接口尚未实现：${method} ${path}`)
}

export const api = {
  listStories: () => invoke<Story[]>('GET', '/api/stories'),
  listSubmissions: () => invoke<Submission[]>('GET', '/api/submissions'),
  createSubmission: (body: unknown) => invoke<Submission>('POST', '/api/submissions', body),
  react: (id: string, type: string) => invoke<{ accepted: true }>('POST', `/api/submissions/${id}/reactions`, { type }),
  getTrends: () => invoke<TrendAggregate>('GET', '/api/trends'),
}

export function askGuide(question: string) {
  return invoke<{ answer: string; sources: unknown[]; reviewStatus: string; degraded: boolean }>('POST', '/api/guide/answer', { question })
}
