import { randomUUID } from 'node:crypto'
import cloudbase from '@cloudbase/node-sdk'
import { ZodError } from 'zod'
import type { FunctionEvent } from '../../../shared/contracts'
import { DeepSeekGateway } from '../../core/ai'
import { CloudBaseRepository } from '../../core/cloudbase-repository'
import { AppError } from '../../core/errors'
import { PlatformService } from '../../core/service'

const app = cloudbase.init({ env: cloudbase.SYMBOL_CURRENT_ENV })
const repo = new CloudBaseRepository(app.database())
const service = new PlatformService(repo, new DeepSeekGateway())

export async function main(event: FunctionEvent, context: Parameters<typeof cloudbase.parseContext>[0]) {
  const requestId = randomUUID()
  const startedAt = Date.now()
  try {
    cloudbase.parseContext(context)
    const auth = app.auth()
    const runtimeUser = await auth.getAuthContext(context)
    let email: string | undefined
    if (runtimeUser.uid) {
      try {
        const detail = await auth.getEndUserInfo(runtimeUser.uid)
        email = detail.userInfo?.email
      } catch {
        // 获取展示邮箱失败不应阻断已验证会话。
      }
    }
    const trustedEvent: FunctionEvent = {
      method: event.method ?? 'GET',
      path: event.path ?? '/api/health',
      body: event.body,
      query: event.query,
      headers: event.headers,
      auth: runtimeUser.uid ? { userId: runtimeUser.uid, email } : undefined,
    }
    const response = await service.handle(trustedEvent, requestId)
    if (trustedEvent.method.toUpperCase() === 'GET' && trustedEvent.path.startsWith('/api/submissions')) {
      response.data = await attachTemporaryImageUrls(response.data)
    }
    console.info(JSON.stringify({ type: 'request_metric', requestId, path: trustedEvent.path, code: response.code, durationMs: Date.now() - startedAt }))
    return JSON.stringify(response)
  } catch (error) {
    const known = error instanceof AppError
    const validation = error instanceof ZodError
    const code = known ? error.code : validation ? 'VALIDATION_ERROR' : 'INTERNAL_ERROR'
    const message = known ? error.message : validation ? '请求字段不符合接口契约' : '服务暂时不可用'
    console.error(JSON.stringify({ type: 'request_error', requestId, code, durationMs: Date.now() - startedAt, detail: error instanceof Error ? error.message : String(error) }))
    return JSON.stringify({
      code,
      message,
      data: validation ? { issues: error.issues } : null,
      requestId,
    })
  }
}

async function attachTemporaryImageUrls(data: unknown): Promise<unknown> {
  if (Array.isArray(data)) return Promise.all(data.map(attachTemporaryImageUrls))
  if (!data || typeof data !== 'object' || !('imageKeys' in data)) return data
  const item = data as Record<string, unknown> & { imageKeys: string[] }
  if (!Array.isArray(item.imageKeys) || !item.imageKeys.length) return { ...item, imageKeys: [] }
  const signed = await app.getTempFileURL({ fileList: item.imageKeys.map((fileID) => ({ fileID, maxAge: 300 })) })
  return {
    ...item,
    imageKeys: [],
    imageUrls: (signed.fileList ?? []).filter((file) => file.code === 'SUCCESS' || file.tempFileURL).map((file) => file.tempFileURL),
  }
}
