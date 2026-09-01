<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import type { Submission } from '@shared/contracts'
import { api } from '@/services/api'
import { CATEGORY_OPTIONS } from '@/data/taxonomy'
import SubmissionCard from '@/components/SubmissionCard.vue'

type SortKey = 'latest' | 'hot' | 'inheritor'

const SORT_OPTIONS: Array<{ value: SortKey; label: string }> = [
  { value: 'latest', label: '最新' },
  { value: 'hot', label: '热门' },
  { value: 'inheritor', label: '传承人关注' },
]

const submissions = ref<Submission[]>([])
const loading = ref(true)
const error = ref('')
const activeCategory = ref<string>('all')
const sortKey = ref<SortKey>('latest')

const filtered = computed(() => {
  let list = submissions.value.filter((item) => activeCategory.value === 'all' || item.category === activeCategory.value)
  // 传承人互动深度：转化状态越高说明传承人投入越多。
  const engagementRank = (item: Submission) =>
    item.transformationStatus === 'transformed' ? 3
      : item.transformationStatus === 'prototyping' ? 2
        : item.transformationStatus !== 'none' ? 1 : 0
  if (sortKey.value === 'inheritor') {
    // 传承人关注：只展示传承人标记过的作品，按最近互动时间排序。
    list = list.filter((item) => item.transformationStatus !== 'none')
    return [...list].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
  }
  const sorted = [...list]
  if (sortKey.value === 'latest') sorted.sort((a, b) => b.createdAt.localeCompare(a.createdAt))
  else sorted.sort((a, b) => engagementRank(b) - engagementRank(a) || b.createdAt.localeCompare(a.createdAt))
  return sorted
})

const emptyMessage = computed(() => {
  if (sortKey.value === 'inheritor') return '传承人还没有标记过这个分类下的作品。'
  return '这个分类下还没有公开作品，也许第一件就来自你。'
})

onMounted(async () => {
  try {
    submissions.value = await api.listSubmissions()
  } catch (err) {
    error.value = err instanceof Error ? err.message : '加载失败'
  } finally {
    loading.value = false
  }
})
</script>

<template>
  <section class="square">
    <header class="square-head">
      <div>
        <p class="eyebrow">青年共创 · 灵感广场</p>
        <h1>看看年轻人把芦苇变成了什么</h1>
        <p class="square-sub">这里展示的所有作品都已通过人工审核。喜欢就点亮反馈，你的每一次点击都会进入匿名审美统计，帮助传承人看见年轻人的偏好。</p>
      </div>
      <RouterLink class="primary publish-entry" to="/publish">发布创意</RouterLink>
    </header>

    <div class="filter-bar" role="group" aria-label="作品筛选">
      <div class="chips">
        <button class="chip" :aria-pressed="activeCategory === 'all'" :data-active="activeCategory === 'all'" @click="activeCategory = 'all'">全部</button>
        <button
          v-for="option in CATEGORY_OPTIONS" :key="option.value" class="chip"
          :aria-pressed="activeCategory === option.value" :data-active="activeCategory === option.value"
          @click="activeCategory = option.value"
        >{{ option.label }}</button>
      </div>
      <div class="sort-row" role="group" aria-label="排序方式">
        <button
          v-for="option in SORT_OPTIONS" :key="option.value" class="sort-btn"
          :aria-pressed="sortKey === option.value" :data-active="sortKey === option.value"
          @click="sortKey = option.value"
        >{{ option.label }}</button>
      </div>
    </div>

    <p v-if="loading" class="status">正在加载灵感广场…</p>
    <p v-else-if="error" class="status error">{{ error }}</p>
    <p v-else-if="!filtered.length" class="status">{{ emptyMessage }}</p>

    <div v-else class="work-grid" aria-live="polite">
      <SubmissionCard v-for="item in filtered" :key="item.id" :submission="item" />
    </div>
  </section>
</template>

<style scoped>
.square { display: flex; flex-direction: column; gap: 24px; }
.square-head { display: flex; flex-wrap: wrap; align-items: flex-end; justify-content: space-between; gap: 20px; }
.square-head h1 { margin: 8px 0 12px; font-size: clamp(1.8rem, 4vw, 3rem); color: var(--eco-green, #315f47); line-height: 1.15; }
.square-sub { max-width: 62ch; line-height: 1.8; color: #5d6a65; margin: 0; }
.publish-entry { border-radius: 999px; padding: 14px 28px; text-decoration: none; font-weight: 800; background: var(--eco-green, #315f47); color: #fff; white-space: nowrap; }
.filter-bar { display: flex; flex-wrap: wrap; gap: 14px; align-items: center; justify-content: space-between; padding: 14px 16px; background: var(--paper, #fffdf7); border: 1px solid #ddd6c4; border-radius: 16px; }
.chips { display: flex; flex-wrap: wrap; gap: 8px; }
.chip, .sort-btn { border: 1px solid #cfc9b8; background: transparent; border-radius: 999px; padding: 7px 16px; cursor: pointer; color: #4c5a52; }
.chip[data-active="true"], .sort-btn[data-active="true"] { background: var(--eco-green, #315f47); border-color: var(--eco-green, #315f47); color: #fff; font-weight: 700; }
.sort-row { display: flex; gap: 6px; }
.sort-btn { font-size: .88rem; padding: 7px 12px; }
.work-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(260px, 1fr)); gap: 20px; }
.status { padding: 40px 0; text-align: center; color: #6b736d; }
.status.error { color: #a33a3a; }
@media (max-width: 760px) {
  .filter-bar { flex-direction: column; align-items: stretch; }
  .sort-row { justify-content: flex-end; }
}
</style>
