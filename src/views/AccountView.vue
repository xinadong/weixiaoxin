<script setup lang="ts">
import { onMounted, ref } from 'vue'
import type { Submission } from '@shared/contracts'
import { api } from '@/services/api'
import { cloudbaseConfigured } from '@/services/cloudbase'
import { useSessionStore } from '@/stores/session'
import { SUBMISSION_STATUS_META, formatDate } from '@/data/taxonomy'
import StatusBadge from '@/components/StatusBadge.vue'

const session = useSessionStore()

const email = ref('')
const token = ref('')
const sent = ref(false)
const busy = ref(false)
const message = ref('')

const mySubmissions = ref<Submission[]>([])
const loadingMine = ref(false)

const roleLabels: Record<string, string> = { youth: '青年用户', inheritor: '传承人', admin: '管理员' }

async function send() {
  busy.value = true
  message.value = ''
  try {
    await session.requestOtp(email.value)
    sent.value = true
    message.value = '验证码已发送，请检查邮箱。'
  } catch (error) {
    message.value = error instanceof Error ? error.message : '发送失败'
  } finally {
    busy.value = false
  }
}

async function verify() {
  busy.value = true
  message.value = ''
  try {
    await session.loginWithEmail(email.value, token.value)
    message.value = '登录成功。'
    await loadMine()
  } catch (error) {
    message.value = error instanceof Error ? error.message : '验证失败'
  } finally {
    busy.value = false
  }
}

async function logout() {
  await session.logout()
  sent.value = false
  token.value = ''
  mySubmissions.value = []
  message.value = '已退出登录。'
}

async function loadMine() {
  if (!session.isLoggedIn) return
  loadingMine.value = true
  try {
    mySubmissions.value = await api.listMySubmissions()
  } catch {
    mySubmissions.value = []
  } finally {
    loadingMine.value = false
  }
}

onMounted(async () => {
  await session.refresh()
  await loadMine()
})
</script>

<template>
  <section class="account">
    <header class="account-head">
      <p class="eyebrow">我的</p>
      <h1>{{ session.isLoggedIn ? `你好，${session.user?.email ?? roleLabels[session.role]}` : '登录苇小芯' }}</h1>
      <p v-if="session.isLoggedIn" class="role-line">当前身份：<strong>{{ roleLabels[session.role] }}</strong></p>
    </header>

    <div v-if="!session.ready" class="panel">正在恢复会话…</div>

    <div v-else-if="!session.isLoggedIn" class="panel">
      <p v-if="!cloudbaseConfigured" class="notice">当前处于模拟模式，可在下方直接切换身份体验全流程；配置CloudBase环境后可测试真实邮箱验证码登录。</p>
      <p v-else>登录后可以投稿、查看审核进度并参与作品反馈。</p>

      <div v-if="session.isMock" class="mock-switch">
        <p class="hint">模拟模式身份切换（本地开发演示用）：</p>
        <div class="mock-buttons">
          <button @click="session.switchMockRole('youth')">青年用户</button>
          <button @click="session.switchMockRole('inheritor')">传承人</button>
          <button @click="session.switchMockRole('admin')">管理员</button>
        </div>
      </div>

      <template v-if="cloudbaseConfigured && !session.isMock">
        <label for="email">邮箱</label>
        <div class="question-row">
          <input id="email" v-model="email" type="email" autocomplete="email" placeholder="name@example.com" />
          <button :disabled="busy || !email.includes('@')" @click="send">发送验证码</button>
        </div>
        <template v-if="sent">
          <label for="otp">验证码</label>
          <div class="question-row">
            <input id="otp" v-model="token" inputmode="numeric" autocomplete="one-time-code" maxlength="8" />
            <button :disabled="busy || token.length < 4" @click="verify">验证并登录</button>
          </div>
        </template>
      </template>
    </div>

    <template v-else>
      <div class="panel quick-links">
        <RouterLink class="primary-btn" to="/publish">发布新创意</RouterLink>
        <RouterLink v-if="session.isInheritor" class="ghost-btn" to="/inheritor">传承人工作台</RouterLink>
        <RouterLink v-if="session.isAdmin" class="ghost-btn" to="/admin">管理后台</RouterLink>
        <button class="ghost-btn" @click="logout">退出登录</button>
      </div>

      <div v-if="session.isMock" class="panel mock-switch">
        <h2>模拟身份切换（演示用）</h2>
        <p class="hint">本地演示可在三种身份间自由切换，验证投稿、审核与传承人反馈全流程。</p>
        <div class="mock-buttons">
          <button :data-active="session.role === 'youth'" @click="session.switchMockRole('youth')">青年用户</button>
          <button :data-active="session.role === 'inheritor'" @click="session.switchMockRole('inheritor')">传承人</button>
          <button :data-active="session.role === 'admin'" @click="session.switchMockRole('admin')">管理员</button>
        </div>
      </div>

      <div class="panel">
        <h2>我的投稿</h2>
        <p v-if="loadingMine" class="hint">加载中…</p>
        <p v-else-if="!mySubmissions.length" class="hint">还没有投稿。第一件苇艺创意，也许就从今天开始。<RouterLink to="/publish">去发布 →</RouterLink></p>
        <div v-else class="mine-list">
          <article v-for="item in mySubmissions" :key="item.id" class="mine-item">
            <div class="mine-info">
              <h3><RouterLink :to="`/inspiration/${item.id}`">{{ item.title }}</RouterLink></h3>
              <p class="mine-desc">{{ item.description }}</p>
              <p v-if="item.moderationNote" class="mine-note"><strong>审核意见：</strong>{{ item.moderationNote }}</p>
              <p class="mine-meta">{{ formatDate(item.createdAt) }}</p>
              <RouterLink
                v-if="item.status === 'rejected' || item.status === 'offline'"
                class="resubmit-link" :to="`/publish?resubmit=${item.id}`"
              >修改并重新提交 →</RouterLink>
            </div>
            <StatusBadge :tone="SUBMISSION_STATUS_META[item.status].tone">{{ SUBMISSION_STATUS_META[item.status].label }}</StatusBadge>
          </article>
        </div>
      </div>
    </template>

    <p v-if="message" class="hint" aria-live="polite">{{ message }}</p>
  </section>
</template>

<style scoped>
.account { max-width: 760px; margin: 0 auto; display: flex; flex-direction: column; gap: 18px; }
.account-head h1 { margin: 8px 0 10px; font-size: clamp(1.6rem, 4vw, 2.4rem); color: var(--eco-green, #315f47); }
.role-line { color: #5d6a65; }
.panel { background: var(--paper, #fffdf7); border: 1px solid #ddd6c4; border-radius: 16px; padding: 22px; }
.panel h2 { margin: 0 0 12px; font-size: 1.05rem; color: var(--eco-green, #315f47); }
.panel label { display: block; margin: 16px 0 8px; font-weight: 700; }
.notice { padding: 14px; background: #fff4d7; border-radius: 12px; line-height: 1.7; }
.hint { font-size: .88rem; color: #6b736d; line-height: 1.8; }
.question-row { display: flex; gap: 10px; }
.question-row input { flex: 1; min-width: 0; border: 1px solid #a9aa9f; border-radius: 999px; padding: 10px 18px; }
.question-row button { border-radius: 999px; padding: 10px 20px; border: 0; background: var(--eco-green, #315f47); color: #fff; font-weight: 700; cursor: pointer; }
.question-row button:disabled { opacity: .55; }
.mock-switch { margin-top: 14px; }
.mock-switch .hint { margin: 0 0 8px; }
.mock-buttons { display: flex; gap: 10px; flex-wrap: wrap; }
.mock-buttons button { border: 1px solid var(--eco-green, #315f47); border-radius: 999px; padding: 8px 18px; background: #fff; color: var(--eco-green, #315f47); font-weight: 700; cursor: pointer; }
.mock-buttons button[data-active="true"] { background: var(--eco-green, #315f47); color: #fff; }
.panel .mock-switch { margin-top: 0; }
.quick-links { display: flex; gap: 12px; flex-wrap: wrap; }
.primary-btn { border-radius: 999px; padding: 10px 24px; background: var(--eco-green, #315f47); color: #fff; font-weight: 700; text-decoration: none; }
.ghost-btn { border-radius: 999px; padding: 9px 20px; border: 1px solid var(--eco-green, #315f47); background: transparent; color: var(--eco-green, #315f47); font-weight: 700; text-decoration: none; cursor: pointer; }
.mine-list { display: flex; flex-direction: column; gap: 12px; }
.mine-item { display: flex; justify-content: space-between; align-items: flex-start; gap: 14px; padding: 14px 16px; background: #f6f4ea; border-radius: 12px; }
.mine-info h3 { margin: 0 0 6px; font-size: 1rem; }
.mine-info h3 a { color: var(--eco-green, #315f47); text-decoration: none; }
.mine-info h3 a:hover { text-decoration: underline; }
.mine-desc { margin: 0; font-size: .86rem; color: #5d6a65; line-height: 1.6; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }
.mine-note { margin: 8px 0 0; font-size: .84rem; background: #fff4d7; border-radius: 8px; padding: 8px 10px; line-height: 1.6; }
.mine-meta { margin: 8px 0 0; font-size: .78rem; color: #8b948f; }
.resubmit-link { display: inline-block; margin-top: 8px; font-size: .84rem; font-weight: 700; color: var(--eco-green, #315f47); text-decoration: none; }
.resubmit-link:hover { text-decoration: underline; }
</style>
