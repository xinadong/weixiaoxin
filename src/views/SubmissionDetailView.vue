<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { RouterLink, useRoute } from 'vue-router'
import type { InheritorFeedback, Submission } from '@shared/contracts'
import { api } from '@/services/api'
import { useSessionStore } from '@/stores/session'
import { CATEGORY_LABELS, REACTION_META, SUBMISSION_STATUS_META, TRANSFORMATION_STATUS_META, formatDate } from '@/data/taxonomy'
import StatusBadge from '@/components/StatusBadge.vue'

const route = useRoute()
const session = useSessionStore()

const submission = ref<Submission | null>(null)
const cover = computed(() => {
  const item = submission.value

  if (!item) return ''
  if (item.imageUrls?.[0]) return item.imageUrls[0]

  const imageKey = item.imageKeys?.[0]

  if (imageKey?.startsWith('public/')) {
    return `/${imageKey.slice('public/'.length)}`
  }

  return ''
})
const feedbackList = ref<InheritorFeedback[]>([])
const loading = ref(true)
const error = ref('')
const activeImage = ref(0)
const submittedReactions = ref<string[]>([])
const reacting = ref('')
const reactionMessage = ref('')

const feedbackContent = ref('')
const feedbackTransformation = ref('none')
const collectedOffline = ref(false)
const feedbackBusy = ref(false)
const feedbackMessage = ref('')

const id = computed(() => String(route.params.id))
const images = computed(() => submission.value?.imageUrls ?? [])
const statusMeta = computed(() => submission.value ? SUBMISSION_STATUS_META[submission.value.status] : null)
const transformationMeta = computed(() => submission.value ? TRANSFORMATION_STATUS_META[submission.value.transformationStatus] : null)
const isOwnerOrAdmin = computed(() => {
  if (!submission.value || !session.user) return false
  return session.user.id === submission.value.ownerId || session.isAdmin
})
// 传承人反馈历史对传承人、管理员和作品作者可见，便于作者查看改进建议。
const canViewFeedback = computed(() => session.isInheritor || isOwnerOrAdmin.value)

// 已提交反馈持久化到本地，避免刷新页面后重复点击；服务端仍做最终防重校验。
function reactionStorageKey() {
  return `weixiaoxin.reactions.${session.user?.id ?? 'guest'}`
}

function loadSubmittedReactions(submissionId: string) {
  try {
    const raw = localStorage.getItem(reactionStorageKey())
    const map = raw ? JSON.parse(raw) as Record<string, string[]> : {}
    submittedReactions.value = map[submissionId] ?? []
  } catch {
    submittedReactions.value = []
  }
}

function saveSubmittedReaction(submissionId: string, type: string) {
  try {
    const raw = localStorage.getItem(reactionStorageKey())
    const map = raw ? JSON.parse(raw) as Record<string, string[]> : {}
    map[submissionId] = [...new Set([...(map[submissionId] ?? []), type])]
    localStorage.setItem(reactionStorageKey(), JSON.stringify(map))
  } catch {
    // 本地存储不可用时忽略，服务端会拦截重复反馈。
  }
}

async function load() {
  loading.value = true
  error.value = ''
  try {
    submission.value = await api.getSubmission(id.value)
    loadSubmittedReactions(id.value)
    if (session.isInheritor || session.user?.id === submission.value?.ownerId) {
      try { feedbackList.value = await api.listFeedback(id.value) } catch { /* 真实环境暂无反馈读取接口 */ }
    }
  } catch (err) {
    error.value = err instanceof Error ? err.message : '加载失败'
  } finally {
    loading.value = false
  }
}

onMounted(load)
watch(id, load)

async function react(type: string) {
  reacting.value = type
  reactionMessage.value = ''
  try {
    await api.react(id.value, type)
    submittedReactions.value.push(type)
    saveSubmittedReaction(id.value, type)
    reactionMessage.value = '反馈已记录，感谢支持！'
  } catch (err) {
    reactionMessage.value = err instanceof Error ? err.message : '提交失败'
    if (reactionMessage.value.includes('重复')) {
      submittedReactions.value.push(type)
      saveSubmittedReaction(id.value, type)
    }
  } finally {
    reacting.value = ''
  }
}

async function submitFeedback() {
  if (!feedbackContent.value.trim()) {
    feedbackMessage.value = '请填写反馈内容'
    return
  }
  feedbackBusy.value = true
  feedbackMessage.value = ''
  try {
    await api.inheritorFeedback(id.value, {
      content: feedbackContent.value,
      transformationStatus: feedbackTransformation.value,
      collectedOffline: collectedOffline.value,
    })
    feedbackMessage.value = '反馈已保存。'
    feedbackContent.value = ''
    collectedOffline.value = false
    feedbackTransformation.value = 'none'
    await load()
  } catch (err) {
    feedbackMessage.value = err instanceof Error ? err.message : '提交失败'
  } finally {
    feedbackBusy.value = false
  }
}
</script>

<template>
  <section class="detail">
    <RouterLink class="back-link" to="/inspiration">
    ← 返回灵感广场
  </RouterLink>
    <p v-if="loading" class="status">正在加载作品…</p>
    <p v-else-if="error" class="status error">{{ error }}</p>
    <template v-else-if="submission">
      <header class="detail-head">
        <div>
          <p class="eyebrow">{{ CATEGORY_LABELS[submission.category] }} · {{ formatDate(submission.createdAt) }}</p>
          <h1>{{ submission.title }}</h1>
        </div>
        <div class="head-badges">
          <StatusBadge v-if="isOwnerOrAdmin && statusMeta" :tone="statusMeta.tone">{{ statusMeta.label }}</StatusBadge>
          <StatusBadge v-if="transformationMeta && submission.transformationStatus !== 'none'" :tone="transformationMeta.tone">{{ transformationMeta.label }}</StatusBadge>
        </div>
      </header>

      <div v-if="isOwnerOrAdmin && submission.moderationNote" class="moderation-note">
        <strong>审核意见：</strong>{{ submission.moderationNote }}
      </div>

      <div class="detail-grid">
        <div class="gallery">
          <div class="gallery-main" :data-category="submission.category">
            <img
  v-if="cover"
  :src="cover"
  :alt="`${submission.title}图片`"
/>
            <span v-else class="cover-fallback" aria-hidden="true">🌾</span>
          </div>
          <div v-if="images.length > 1" class="gallery-thumbs" role="group" aria-label="作品图片">
            <button
              v-for="(_, index) in images" :key="index" class="thumb" :data-active="index === activeImage"
              :aria-label="`查看第${index + 1}张图片`" @click="activeImage = index"
            ><img :src="images[index]" alt="" /></button>
          </div>
          <p v-if="!images.length" class="gallery-hint">演示模式封面示意；正式环境下这里展示投稿者上传的图片。</p>
        </div>

        <div class="detail-side">
          <div class="panel">
            <h2>创意说明</h2>
            <p class="description">{{ submission.description }}</p>
            <dl class="tag-groups">
              <div v-if="submission.colors.length"><dt>颜色</dt><dd><span v-for="tag in submission.colors" :key="tag" class="tag">{{ tag }}</span></dd></div>
              <div v-if="submission.styles.length"><dt>风格</dt><dd><span v-for="tag in submission.styles" :key="tag" class="tag">{{ tag }}</span></dd></div>
              <div v-if="submission.scenes.length"><dt>应用场景</dt><dd><span v-for="tag in submission.scenes" :key="tag" class="tag">{{ tag }}</span></dd></div>
            </dl>
          </div>

          <div class="panel reactions">
            <h2>你的反馈</h2>
            <template v-if="session.isLoggedIn">
              <div class="reaction-row">
                <button
                  v-for="item in REACTION_META" :key="item.value" class="reaction-btn"
                  :disabled="reacting !== '' || submittedReactions.includes(item.value)"
                  :data-done="submittedReactions.includes(item.value)"
                  @click="react(item.value)"
                >
                  <span aria-hidden="true">{{ item.emoji }}</span>
                  <span>{{ item.label }}</span>
                </button>
              </div>
              <p class="hint">每种反馈对同一作品只能提交一次。</p>
            </template>
            <p v-else class="hint">访客可以浏览全部作品；<RouterLink to="/me">登录后</RouterLink>可以提交反馈支持喜欢的创意。</p>
            <p v-if="reactionMessage" class="hint" aria-live="polite">{{ reactionMessage }}</p>
          </div>

          <div v-if="session.isInheritor" class="panel">
            <h2>传承人反馈</h2>
            <label for="feedback-content">反馈内容</label>
            <textarea id="feedback-content" v-model="feedbackContent" rows="4" maxlength="800" placeholder="写下你对这件作品的看法、改进建议或转化意向…"></textarea>
            <label for="feedback-status">转化状态</label>
            <select id="feedback-status" v-model="feedbackTransformation">
              <option value="none">暂无进展</option>
              <option value="followed">关注</option>
              <option value="revise_requested">建议修改</option>
              <option value="prototyping">准备打样</option>
              <option value="transformed">已经转化</option>
            </select>
            <label v-if="session.isAdmin" class="checkbox-row">
              <input v-model="collectedOffline" type="checkbox" />
              <span>根据线下交流代录（将以“由管理员根据线下交流录入”署名）</span>
            </label>
            <button class="primary-btn" :disabled="feedbackBusy" @click="submitFeedback">{{ feedbackBusy ? '提交中…' : '提交反馈' }}</button>
            <p v-if="feedbackMessage" class="hint" aria-live="polite">{{ feedbackMessage }}</p>
          </div>

          <div v-if="canViewFeedback && feedbackList.length" class="panel">
            <h2>传承人反馈记录</h2>
            <p v-if="!session.isInheritor" class="hint">传承人对这件作品留下的建议与转化进展。</p>
            <ul class="feedback-history">
              <li v-for="item in feedbackList" :key="item.id">
                <p>{{ item.content }}</p>
                <p class="feedback-meta">
                  <span v-if="item.displayAttribution">{{ item.displayAttribution }}</span>
                  <span v-else>{{ item.actorRole === 'inheritor' ? '传承人' : '管理员' }} · {{ formatDate(item.createdAt) }}</span>
                  <span v-if="item.transformationStatus !== 'none'"> · {{ TRANSFORMATION_STATUS_META[item.transformationStatus].label }}</span>
                </p>
              </li>
            </ul>
          </div>

          <RouterLink class="design-cta" to="/publish">如果由你设计，会是什么样？发布你的创意 →</RouterLink>
        </div>
      </div>
    </template>
  </section>
</template>

<style scoped>
.detail { display: flex; flex-direction: column; gap: 20px; }
.detail-head { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: flex-end; gap: 12px; }
.detail-head h1 { margin: 8px 0 0; font-size: clamp(1.6rem, 4vw, 2.6rem); color: var(--eco-green, #315f47); }
.head-badges { display: flex; gap: 8px; }
.moderation-note { padding: 14px 18px; background: #fff4d7; border-radius: 12px; line-height: 1.7; }
.detail-grid { display: grid; grid-template-columns: 1.05fr .95fr; gap: 28px; align-items: start; }
.gallery-main { aspect-ratio: 4 / 3; border-radius: 18px; overflow: hidden; display: grid; place-items: center; }
.gallery-main[data-category="shape"] { background: linear-gradient(135deg, #e8dfc3, #c9a45c); }
.gallery-main[data-category="pattern"] { background: linear-gradient(135deg, #d7e5e3, #6f9aa6); }
.gallery-main[data-category="ip"] { background: linear-gradient(135deg, #f3e7d3, #d8a656); }
.gallery-main[data-category="daily_item"] { background: linear-gradient(135deg, #e3ecdd, #7d9f7d); }
.gallery-main[data-category="gift"] { background: linear-gradient(135deg, #f0e0cf, #b98b3d); }
.gallery-main img { width: 100%; height: 100%; object-fit: cover; }
.cover-fallback { font-size: 4rem; opacity: .55; }
.gallery-thumbs { display: flex; gap: 8px; margin-top: 10px; }
.thumb { width: 72px; height: 54px; border-radius: 8px; overflow: hidden; padding: 0; border: 2px solid transparent; cursor: pointer; background: #ddd6c4; }
.thumb[data-active="true"] { border-color: var(--reed-gold, #b98b3d); }
.thumb img { width: 100%; height: 100%; object-fit: cover; display: block; }
.gallery-hint { font-size: .8rem; color: #8b948f; margin-top: 10px; }
.detail-side { display: flex; flex-direction: column; gap: 18px; }
.panel { background: var(--paper, #fffdf7); border: 1px solid #ddd6c4; border-radius: 16px; padding: 20px; }
.panel h2 { margin: 0 0 12px; font-size: 1.05rem; color: var(--eco-green, #315f47); }
.description { line-height: 1.8; white-space: pre-wrap; margin: 0 0 14px; }
.tag-groups { display: flex; flex-direction: column; gap: 8px; margin: 0; }
.tag-groups dt { font-size: .8rem; color: #8b948f; font-weight: 700; }
.tag-groups dd { margin: 4px 0 0; display: flex; flex-wrap: wrap; gap: 6px; }
.tag { padding: 2px 10px; border-radius: 999px; background: #edf3ec; color: #41604f; font-size: .78rem; }
.reaction-row { display: flex; gap: 10px; flex-wrap: wrap; }
.reaction-btn { flex: 1; min-width: 108px; display: flex; flex-direction: column; align-items: center; gap: 6px; padding: 14px 10px; border-radius: 14px; border: 1px solid #cfc9b8; background: #fff; cursor: pointer; font-weight: 700; color: #4c5a52; }
.reaction-btn:hover:not(:disabled) { border-color: var(--reed-gold, #b98b3d); background: #fffaf0; }
.reaction-btn:disabled { opacity: .55; cursor: not-allowed; }
.reaction-btn[data-done="true"] { background: #edf3ec; border-color: #a8c3a8; }
.hint { font-size: .85rem; color: #6b736d; line-height: 1.7; }
.panel label { display: block; margin: 12px 0 6px; font-weight: 700; font-size: .88rem; }
.panel textarea, .panel select { width: 100%; border: 1px solid #a9aa9f; border-radius: 10px; padding: 10px 12px; font: inherit; }
.checkbox-row { display: flex; align-items: flex-start; gap: 8px; font-weight: 400 !important; line-height: 1.6; }
.primary-btn { margin-top: 14px; border: 0; border-radius: 999px; padding: 10px 22px; background: var(--eco-green, #315f47); color: #fff; font-weight: 700; cursor: pointer; }
.primary-btn:disabled { opacity: .55; }
.feedback-history { list-style: none; margin: 16px 0 0; padding: 0; display: flex; flex-direction: column; gap: 10px; }
.feedback-history li { padding: 12px 14px; background: #f6f4ea; border-radius: 10px; }
.feedback-history p { margin: 0; line-height: 1.7; }
.feedback-meta { font-size: .78rem; color: #8b948f; margin-top: 4px !important; }
.design-cta { display: block; text-align: center; padding: 16px; border-radius: 14px; background: var(--eco-green, #315f47); color: #fff; text-decoration: none; font-weight: 800; }
.status { padding: 60px 0; text-align: center; color: #6b736d; }
.status.error { color: #a33a3a; }
@media (max-width: 900px) {
  .detail-grid { grid-template-columns: 1fr; }
}
</style>
