import { defineStore } from 'pinia'
import { ref, computed } from 'vue'
import type { UserRecord } from '@shared/contracts'
import { api, getMockRole, setMockRole } from '@/services/api'
import { cloudbaseConfigured } from '@/services/cloudbase'
import { currentSession, restoreSession, sendEmailOtp, signOut, verifyEmailOtp } from '@/services/auth'

export const useSessionStore = defineStore('session', () => {
  const user = ref<UserRecord | null>(null)
  const ready = ref(false)
  const isMock = import.meta.env.VITE_USE_MOCK_API === 'true' || !cloudbaseConfigured

  const isLoggedIn = computed(() => Boolean(user.value))
  const role = computed(() => user.value?.role ?? 'guest')
  const isAdmin = computed(() => role.value === 'admin')
  const isInheritor = computed(() => role.value === 'inheritor' || isAdmin.value)

  async function refresh() {
    if (isMock) {
      const mockRole = getMockRole()
      user.value = mockRole === 'guest' ? null : await api.getMe()
      ready.value = true
      return
    }
    try {
      const session = await restoreSession()
      currentSession.value = session
      user.value = session ? await api.getMe() : null
    } catch {
      user.value = null
    } finally {
      ready.value = true
    }
  }

  async function loginWithEmail(email: string, token: string) {
    await verifyEmailOtp(token)
    user.value = await api.getMe()
  }

  async function requestOtp(email: string) {
    await sendEmailOtp(email)
  }

  async function logout() {
    if (isMock) {
      setMockRole('guest')
      user.value = null
      return
    }
    await signOut()
    user.value = null
  }

  // 仅模拟模式：本地切换角色便于演示青年/传承人/管理员全流程。
  async function switchMockRole(roleValue: 'guest' | 'youth' | 'inheritor' | 'admin') {
    if (!isMock) return
    setMockRole(roleValue)
    await refresh()
  }

  return {
    user, ready, isMock, isLoggedIn, role, isAdmin, isInheritor,
    refresh, loginWithEmail, requestOtp, logout, switchMockRole,
  }
})
