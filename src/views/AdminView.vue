<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import type { Submission, TrendSnapshot } from '@shared/contracts'
import { api } from '@/services/api'
import { useSessionStore } from '@/stores/session'
import { CATEGORY_LABELS, MODERATION_ACTIONS, SUBMISSION_STATUS_META, formatDate } from '@/data/taxonomy'
import StatusBadge from '@/components/StatusBadge.vue'

const session = useSessionStore()

const activeTab = ref<'queue' | 'trends'>('queue')
const submissions = ref<Submission[]>([])
const loading = ref(true)
const loadError = ref('')
const statusFilter = ref<string>('all')
const moderationNotes = ref<Record<string, string>>({})
const busyId = ref('')
const actionMessage = ref('')

const trends = ref<TrendSnapshot[]>([])
const trendBusy = ref(false)
const trendMessage = ref('')

const statusFilters = [
  { value: 'all', label: '全部' },
  { value: 'pending', label: '待审核' },
  { value: 'approved', label: '已公开' },
  { value: 'rejected', label: '未通过' },
  { value: 'offline', label: '已下架' },
]

const filtered = computed(() =>
  statusFilter.value === 'all'
    ? submissions.value
    : submissions.value.filter((item) => item.status === statusFilter.value),
)
const pendingCount = computed(() => submissions.value.filter((item) => item.status === 'pending').length)

// 审核按钮可见性与当前状态绑定：已公开不能再通过、未通过不能再驳回，下架仅对已公开作品可用。
function visibleActions(status: Submission['status']) {
  return MODERATION_ACTIONS.filter((action) => {
    if (action.status === 'approved') return status !== 'approved'
    if (action.status === 'rejected') return status !== 'rejected'
    if (action.status === 'offline') return status === 'approved'
    return status === 'rejected' || status === 'offline'
  })
}

async function load() {
  loading.value = true
  loadError.value = ''
  try {
    submissions.value = await api.listAdminSubmissions()
  } catch (err) {
    submissions.value = []
    loadError.value = err instanceof Error ? err.message : '加载失败'
  } finally {
    loading.value = false
  }
}

async function loadTrends() {
  try {
    trends.value = await api.listAllTrends()
  } catch {
    trends.value = []
  }
}

async function moderate(item: Submission, status: string) {
  busyId.value = item.id
  actionMessage.value = ''
  try {
    const note = moderationNotes.value[item.id]?.trim()
    const updated = await api.moderate(item.id, { status, note })
    const index = submissions.value.findIndex((entry) => entry.id === item.id)
    if (index >= 0) submissions.value[index] = updated
    actionMessage.value = `《${item.title}》已${status === 'approved' ? '通过并公开' : status === 'rejected' ? '驳回' : status === 'offline' ? '下架' : '恢复为待审核'}。`
  } catch (err) {
    actionMessage.value = err instanceof Error ? err.message : '操作失败'
  } finally {
    busyId.value = ''
  }
}

async function generateTrend() {
  trendBusy.value = true
  trendMessage.value = ''
  try {
    const snapshot = await api.generateTrend()
    trends.value = [snapshot, ...trends.value]
    trendMessage.value = '简报已生成，请人工审核后再发布。'
  } catch (err) {
    trendMessage.value = err instanceof Error ? err.message : '生成失败'
  } finally {
    trendBusy.value = false
  }
}

async function transitionTrend(snapshot: TrendSnapshot, action: 'review' | 'publish') {
  trendBusy.value = true
  trendMessage.value = ''
  try {
    const updated = action === 'review' ? await api.reviewTrend(snapshot.id) : await api.publishTrend(snapshot.id)
    const index = trends.value.findIndex((entry) => entry.id === snapshot.id)
    if (index >= 0) trends.value[index] = updated
    trendMessage.value = action === 'review' ? '已标记为人工审核通过。' : '简报已发布，传承人端可见。'
  } catch (err) {
    trendMessage.value = err instanceof Error ? err.message : '操作失败'
  } finally {
    trendBusy.value = false
  }
}

onMounted(async () => {
  if (!session.ready) await session.refresh()
  if (session.isAdmin) {
    await load()
    await loadTrends()
  }
})
</script>

<template>
  <section class="admin">
    <header class="admin-head">
      <div>
        <p class="eyebrow">管理后台 · 不对公开展示</p>
        <h1>投稿审核与内容管理</h1>
      </div>
      <div class="tabs" role="tablist">
        <button role="tab" :aria-selected="activeTab === 'queue'" :data-active="activeTab === 'queue'" @click="activeTab = 'queue'">
          审核队列<template v-if="pendingCount">（{{ pendingCount }}）</template>
        </button>
        <button role="tab" :aria-selected="activeTab === 'trends'" :data-active="activeTab === 'trends'" @click="activeTab = 'trends'">趋势简报</button>
      </div>
    </header>

    <div v-if="!session.isAdmin" class="panel">该页面仅管理员可访问。<RouterLink to="/me">返回我的页面</RouterLink></div>

    <template v-else>
      <div v-if="activeTab === 'queue'">
        <div class="filter-row">
          <button
            v-for="filter in statusFilters" :key="filter.value" class="chip"
            :data-active="statusFilter === filter.value" @click="statusFilter = filter.value"
          >{{ filter.label }}</button>
        </div>
        <p v-if="loadError" class="panel notice">
          投稿队列加载失败：{{ loadError }}。真实环境需要服务端提供 <code>GET /api/admin/submissions</code> 接口（已列入与组长的同步清单）。
        </p>
        <p v-else-if="loading" class="panel">加载中…</p>
        <p v-else-if="!filtered.length" class="panel">当前筛选下没有投稿。</p>
        <p v-if="actionMessage" class="action-message" aria-live="polite">{{ actionMessage }}</p>

        <article v-for="item in filtered" :key="item.id" class="queue-item">
          <div class="queue-main">
            <div class="queue-title-row">
              <h3><RouterLink :to="`/inspiration/${item.id}`">{{ item.title }}</RouterLink></h3>
              <StatusBadge :tone="SUBMISSION_STATUS_META[item.status].tone">{{ SUBMISSION_STATUS_META[item.status].label }}</StatusBadge>
            </div>
            <p class="queue-meta">{{ CATEGORY_LABELS[item.category] }} · 提交于 {{ formatDate(item.createdAt) }} · 作者 {{ item.ownerId }} · {{ item.imageKeys.length }}张图片</p>
            <p class="queue-desc">{{ item.description }}</p>
            <p v-if="item.moderationNote" class="queue-note">上次审核意见：{{ item.moderationNote }}</p>
            <label :for="`note-${item.id}`">审核说明（将通过“我的投稿”展示给投稿者）</label>
            <input :id="`note-${item.id}`" v-model="moderationNotes[item.id]" maxlength="500" placeholder="例如：图案细节清晰，授权信息完整，同意公开。" />
          </div>
          <div class="queue-actions">
            <button
              v-for="action in visibleActions(item.status)" :key="action.status"
              class="action-btn" :data-tone="action.tone" :disabled="busyId === item.id"
              @click="moderate(item, action.status)"
            >{{ action.label }}</button>
          </div>
        </article>
        <p class="hint">审核标准见《关于与鸣谢》中的投稿须知；未通过与下架作品不会出现在灵感广场，其图片不签发新的访问链接。</p>
      </div>

      <div v-else class="trends-panel">
        <div class="panel">
          <h2>青年审美趋势简报</h2>
          <p class="hint">基于已公开投稿与结构化反馈的匿名聚合数据生成，AI只负责整理草稿，必须人工审核后才能发布给传承人。</p>
          <button class="primary-btn" :disabled="trendBusy" @click="generateTrend">{{ trendBusy ? '生成中…' : '生成新简报草稿' }}</button>
          <p v-if="trendMessage" aria-live="polite" class="hint">{{ trendMessage }}</p>
        </div>
        <article v-for="snapshot in trends" :key="snapshot.id" class="trend-item">
          <div class="trend-head">
            <h3>{{ formatDate(snapshot.createdAt) }} 简报</h3>
            <StatusBadge :tone="snapshot.status === 'published' ? 'ok' : snapshot.status === 'reviewed' ? 'info' : 'warn'">
              {{ snapshot.status === 'published' ? '已发布' : snapshot.status === 'reviewed' ? '已审核' : '草稿' }}
            </StatusBadge>
          </div>
          <p class="trend-summary">{{ snapshot.summary }}</p>
          <p class="hint">样本：{{ snapshot.aggregate.sampleSize }}件作品 · {{ snapshot.aggregate.reactionCount }}次反馈</p>
          <div class="trend-actions">
            <button v-if="snapshot.status === 'generated'" class="action-btn" data-tone="warn" :disabled="trendBusy" @click="transitionTrend(snapshot, 'review')">标记人工审核</button>
            <button v-if="snapshot.status === 'reviewed'" class="action-btn" data-tone="ok" :disabled="trendBusy" @click="transitionTrend(snapshot, 'publish')">发布给传承人</button>
          </div>
        </article>
        <p v-if="!trends.length" class="panel">还没有生成过简报。点击上方按钮生成第一份草稿。</p>
      </div>
    </template>
  </section>
</template>

<style scoped>
.admin { max-width: 860px; margin: 0 auto; display: flex; flex-direction: column; gap: 18px; }
.admin-head { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: flex-end; gap: 16px; }
.admin-head h1 { margin: 8px 0 0; font-size: clamp(1.5rem, 3.5vw, 2.2rem); color: var(--eco-green, #315f47); }
.tabs { display: flex; gap: 8px; }
.tabs button { border: 1px solid #cfc9b8; background: transparent; border-radius: 999px; padding: 8px 18px; cursor: pointer; font-weight: 700; color: #4c5a52; }
.tabs button[data-active="true"] { background: var(--eco-green, #315f47); border-color: var(--eco-green, #315f47); color: #fff; }
.panel { background: var(--paper, #fffdf7); border: 1px solid #ddd6c4; border-radius: 16px; padding: 20px; }
.panel h2 { margin: 0 0 10px; font-size: 1.05rem; color: var(--eco-green, #315f47); }
.notice { background: #fff4d7; line-height: 1.8; }
.hint { font-size: .85rem; color: #6b736d; line-height: 1.7; }
.filter-row { display: flex; flex-wrap: wrap; gap: 8px; }
.chip { border: 1px solid #cfc9b8; background: transparent; border-radius: 999px; padding: 6px 16px; cursor: pointer; color: #4c5a52; }
.chip[data-active="true"] { background: var(--eco-green, #315f47); border-color: var(--eco-green, #315f47); color: #fff; font-weight: 700; }
.action-message { padding: 12px 16px; background: #e2f0e2; border-radius: 10px; color: #2c6b3f; }
.queue-item { display: flex; flex-wrap: wrap; gap: 16px; justify-content: space-between; background: var(--paper, #fffdf7); border: 1px solid #ddd6c4; border-radius: 16px; padding: 18px; }
.queue-main { flex: 1; min-width: 260px; }
.queue-title-row { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; }
.queue-title-row h3 { margin: 0; font-size: 1.05rem; }
.queue-title-row a { color: var(--eco-green, #315f47); text-decoration: none; }
.queue-title-row a:hover { text-decoration: underline; }
.queue-meta { margin: 6px 0 0; font-size: .82rem; color: #8b948f; }
.queue-desc { margin: 10px 0 0; line-height: 1.7; color: #4c5a52; white-space: pre-wrap; }
.queue-note { margin: 10px 0 0; font-size: .85rem; background: #f6f4ea; padding: 8px 12px; border-radius: 8px; }
.queue-main label { display: block; margin: 14px 0 6px; font-weight: 700; font-size: .85rem; }
.queue-main input { width: 100%; border: 1px solid #a9aa9f; border-radius: 10px; padding: 9px 12px; font: inherit; }
.queue-actions { display: flex; flex-direction: column; gap: 8px; min-width: 140px; }
.action-btn { border-radius: 999px; padding: 9px 16px; font-weight: 700; cursor: pointer; border: 1px solid transparent; }
.action-btn[data-tone="ok"] { background: #e2f0e2; color: #2c6b3f; }
.action-btn[data-tone="bad"] { background: #fde5e5; color: #a33a3a; }
.action-btn[data-tone="neutral"] { background: #ece9df; color: #6b6f68; }
.action-btn[data-tone="warn"] { background: #fff4d7; color: #93690a; }
button:disabled { opacity: .55; cursor: not-allowed; }
.trends-panel { display: flex; flex-direction: column; gap: 16px; }
.primary-btn { border: 0; border-radius: 999px; padding: 10px 24px; background: var(--eco-green, #315f47); color: #fff; font-weight: 700; cursor: pointer; margin-top: 8px; }
.trend-item { background: var(--paper, #fffdf7); border: 1px solid #ddd6c4; border-radius: 16px; padding: 18px; }
.trend-head { display: flex; justify-content: space-between; align-items: center; gap: 10px; }
.trend-head h3 { margin: 0; font-size: 1rem; }
.trend-summary { line-height: 1.8; white-space: pre-wrap; margin: 12px 0 8px; }
.trend-actions { display: flex; gap: 10px; margin-top: 8px; }
</style>
