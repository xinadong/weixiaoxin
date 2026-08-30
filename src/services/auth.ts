import { ref } from 'vue'
import { cloudbaseConfigured, getCloudbaseApp } from './cloudbase'

type OtpVerifier = (params: { token: string }) => Promise<{ data: unknown; error: { message?: string } | null }>

const otpVerifier = ref<OtpVerifier>()
export const currentSession = ref<unknown>()

export async function sendEmailOtp(email: string) {
  const cloudbaseApp = await getCloudbaseApp()
  if (!cloudbaseConfigured || !cloudbaseApp) throw new Error('请先配置CloudBase环境与Publishable Key')
  const { data, error } = await cloudbaseApp.auth.signInWithOtp({ email, options: { shouldCreateUser: true } })
  if (error) throw new Error(error.message)
  if (!data.verifyOtp) throw new Error('CloudBase未返回验证码校验器')
  otpVerifier.value = data.verifyOtp as OtpVerifier
}

export async function verifyEmailOtp(token: string) {
  if (!otpVerifier.value) throw new Error('请先发送邮箱验证码')
  const { data, error } = await otpVerifier.value({ token })
  if (error) throw new Error(error.message ?? '验证码无效')
  currentSession.value = data
  await invokeApi('POST', '/api/users/ensure')
  return data
}

export async function restoreSession() {
  const cloudbaseApp = await getCloudbaseApp()
  if (!cloudbaseApp) return undefined
  const { data, error } = await cloudbaseApp.auth.getSession()
  if (error) throw new Error(error.message)
  currentSession.value = data.session
  return data.session
}

export async function signOut() {
  const cloudbaseApp = await getCloudbaseApp()
  if (!cloudbaseApp) return
  // Web SDK的signOut失败时会直接reject，成功时返回void或无error字段的结果。
  await cloudbaseApp.auth.signOut()
  currentSession.value = undefined
}

async function invokeApi(method: string, path: string, body?: unknown) {
  const cloudbaseApp = await getCloudbaseApp()
  if (!cloudbaseApp) throw new Error('CloudBase未配置')
  const result = await cloudbaseApp.callFunction({ name: 'api', data: { method, path, body } })
  return result.result
}
