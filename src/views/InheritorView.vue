<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import type { Submission, TrendAggregate, TrendSnapshot } from '@shared/contracts'
import { api } from '@/services/api'
import { useSessionStore } from '@/stores/session'
import { CATEGORY_LABELS, formatDate } from '@/data/taxonomy'

const session = useSessionStore()

const aggregate = ref<TrendAggregate | null>(null)
const publishedTrends = ref<TrendSnapshot[]>([])
const followedWorks = ref<Submission[]>([])
const loading = ref(true)
const loadError = ref('')

const charts = computed(() => {
  if (!aggregate.value) return []
  const build = (title: string, data: Record<string, number>, labelMap?: Record<string, string>) => {
    const entries = Object.entries(data).sort((a, b) => b[1] - a[1]).slice(0, 6)
    const max = Math.max(1, ...entries.map(([, value]) => value))
    return { title, entries: entries.map(([key, value]) => ({ label: labelMap?.[key] ?? key, value, ratio: value / max })) }
  }
  return [
    build('热门设计类别', aggregate.value.categories, CATEGORY_LABELS),
    build('热门颜色', aggregate.value.colors),
    build('热门风格', aggregate.value.styles),
    build('热门使用场景', aggregate.value.scenes),
  ]
})

async function load() {
  if (!session.isInheritor) {
    loading.value = false
    return
  }
  loading.value = true
  loadError.value = ''
  try {
    aggregate.value = await api.getTrends()
  } catch (err) {
    loadError.value = err instanceof Error ? err.message : '统计数据加载失败'
  }
  try {
    publishedTrends.value = await api.listPublishedTrends()
  } catch {
    publishedTrends.value = [] // 真实环境待组长提供已发布简报读取接口
  }
  try {
    const all = await api.listSubmissions()
    followedWorks.value = all
      .filter((item) => item.transformationStatus !== 'none')
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
  } catch {
    followedWorks.value = []
  } finally {
    loading.value = false
  }
}

onMounted(async () => {
  if (!session.ready) await session.refresh()
  await load()
})
</script>

<template>
  <section class="inheritor">
    <header class="inheritor-head">
      <p class="eyebrow">传承人工作台</p>
      <h1>年轻人在喜欢什么</h1>
      <p class="sub">以下统计来自灵感广场的匿名聚合数据：已公开作品的标签分布和结构化反馈次数，不涉及任何个人信息。</p>
    </header>

    <div v-if="!session.isInheritor" class="panel">该页面仅传承人与管理员可访问。<RouterLink to="/me">返回我的页面</RouterLink></div>

    <template v-else>
      <p v-if="loading" class="panel">加载中…</p>
      <p v-else-if="loadError" class="panel notice">{{ loadError }}</p>

      <template v-else>
        <div v-if="aggregate" class="stat-cards">
          <div class="stat-card"><strong>{{ aggregate.sampleSize }}</strong><span>已公开作品</span></div>
          <div class="stat-card"><strong>{{ aggregate.reactionCount }}</strong><span>结构化反馈</span></div>
        </div>

        <div class="chart-grid">
          <article v-for="chart in charts" :key="chart.title" class="panel chart">
            <h2>{{ chart.title }}</h2>
            <div v-if="!chart.entries.length" class="hint">暂无数据</div>
            <ul v-else class="bar-list">
              <li v-for="entry in chart.entries" :key="entry.label">
                <span class="bar-label">{{ entry.label }}</span>
                <span class="bar-track"><span class="bar-fill" :style="{ width: `${Math.max(6, entry.ratio * 100)}%` }"></span></span>
                <span class="bar-value">{{ entry.value }}</span>
              </li>
            </ul>
          </article>
        </div>

        <div class="panel">
          <h2>青年审美趋势简报（经人工核验）</h2>
          <p v-if="!publishedTrends.length" class="hint">暂无已发布的简报。简报由管理员基于匿名聚合数据生成、经人工审核后发布。</p>
          <article v-for="snapshot in publishedTrends" :key="snapshot.id" class="trend-brief">
            <h3>{{ formatDate(snapshot.createdAt) }}</h3>
            <p>{{ snapshot.summary }}</p>
          </article>
        </div>

        <div class="panel">
          <h2>我关注的作品</h2>
          <p class="hint">在灵感广场的任意作品页都可以留言反馈并更新转化状态（关注 / 建议修改 / 准备打样 / 已经转化）。以下是你最近更新过状态的作品：</p>
          <p v-if="!followedWorks.length" class="hint">还没有标记过作品，去<RouterLink to="/inspiration">灵感广场</RouterLink>看看年轻人的创意吧。</p>
          <ul v-else class="followed-list">
            <li v-for="item in followedWorks" :key="item.id">
              <RouterLink :to="`/inspiration/${item.id}`">{{ item.title }}</RouterLink>
              <span class="followed-date">{{ formatDate(item.updatedAt) }}</span>
            </li>
          </ul>
        </div>
      </template>
    </template>
  </section>
</template>

<style scoped>
.inheritor { max-width: 900px; margin: 0 auto; display: flex; flex-direction: column; gap: 20px; }
.inheritor-head h1 { margin: 8px 0 10px; font-size: clamp(1.5rem, 3.5vw, 2.2rem); color: var(--eco-green, #315f47); }
.sub { color: #5d6a65; line-height: 1.8; margin: 0; }
.panel { background: var(--paper, #fffdf7); border: 1px solid #ddd6c4; border-radius: 16px; padding: 20px; }
.panel h2 { margin: 0 0 12px; font-size: 1.05rem; color: var(--eco-green, #315f47); }
.hint { font-size: .88rem; color: #6b736d; line-height: 1.8; }
.notice { background: #fff4d7; }
.stat-cards { display: grid; grid-template-columns: repeat(auto-fit, minmax(180px, 1fr)); gap: 14px; }
.stat-card { background: var(--paper, #fffdf7); border: 1px solid #ddd6c4; border-radius: 16px; padding: 18px; display: flex; flex-direction: column; gap: 6px; }
.stat-card strong { font-size: 2rem; color: var(--eco-green, #315f47); }
.stat-card span { color: #6b736d; font-size: .88rem; }
.chart-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(320px, 1fr)); gap: 14px; }
.bar-list { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 10px; }
.bar-list li { display: grid; grid-template-columns: 88px 1fr 32px; align-items: center; gap: 10px; }
.bar-label { font-size: .85rem; color: #4c5a52; text-align: right; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.bar-track { background: #ece9df; border-radius: 999px; height: 12px; overflow: hidden; }
.bar-fill { display: block; height: 100%; background: linear-gradient(90deg, var(--reed-gold, #b98b3d), var(--eco-green, #315f47)); border-radius: 999px; }
.bar-value { font-size: .82rem; color: #6b736d; text-align: right; }
.trend-brief { padding: 14px 16px; background: #f6f4ea; border-radius: 12px; margin-top: 10px; }
.trend-brief h3 { margin: 0 0 8px; font-size: .95rem; color: var(--eco-green, #315f47); }
.trend-brief p { margin: 0; line-height: 1.8; white-space: pre-wrap; }
.followed-list { list-style: none; margin: 8px 0 0; padding: 0; display: flex; flex-direction: column; gap: 8px; }
.followed-list a { color: var(--eco-green, #315f47); text-decoration: none; font-weight: 700; }
.followed-list a:hover { text-decoration: underline; }
.followed-date { margin-left: 10px; font-size: .8rem; color: #8b948f; }
</style>
