<script setup lang="ts">
import type { Submission } from '@shared/contracts'
import { computed } from 'vue'
import { CATEGORY_LABELS, SUBMISSION_STATUS_META, TRANSFORMATION_STATUS_META, formatDate } from '@/data/taxonomy'
import StatusBadge from '@/components/StatusBadge.vue'

const props = defineProps<{ submission: Submission; showStatus?: boolean }>()

const cover = computed(() => {
  const resolvedUrl = props.submission.imageUrls?.[0]
  if (resolvedUrl) return resolvedUrl

  const publicKey = props.submission.imageKeys?.[0]
  return publicKey?.startsWith('public/') ? `/${publicKey.slice('public/'.length)}` : ''
})
const meta = computed(() => SUBMISSION_STATUS_META[props.submission.status])
const transformation = computed(() => TRANSFORMATION_STATUS_META[props.submission.transformationStatus])
const category = computed(() => CATEGORY_LABELS[props.submission.category])
</script>

<template>
  <RouterLink class="work-card" :to="`/inspiration/${submission.id}`">
    <div class="work-cover" :data-category="submission.category">
      <img v-if="cover" :src="cover" :alt="`${submission.title}封面图`" loading="lazy" />
      <span v-else class="cover-fallback" aria-hidden="true">🌾</span>
      <span class="work-category">{{ category }}</span>
    </div>
    <div class="work-body">
      <h3>{{ submission.title }}</h3>
      <p class="work-desc">{{ submission.description }}</p>
      <div class="work-tags" aria-label="标签">
        <span v-for="tag in [...submission.colors, ...submission.styles].slice(0, 4)" :key="tag" class="tag">{{ tag }}</span>
      </div>
      <div class="work-meta">
        <StatusBadge v-if="showStatus" :tone="meta.tone">{{ meta.label }}</StatusBadge>
        <StatusBadge v-if="submission.transformationStatus !== 'none'" :tone="transformation.tone">{{ transformation.label }}</StatusBadge>
        <time :datetime="submission.createdAt">{{ formatDate(submission.createdAt) }}</time>
      </div>
    </div>
  </RouterLink>
</template>

<style scoped>
.work-card {
  display: flex; flex-direction: column; text-decoration: none; color: inherit;
  background: var(--paper, #fffdf7); border: 1px solid #ddd6c4; border-radius: 18px;
  overflow: hidden; transition: transform .18s ease, box-shadow .18s ease;
}
.work-card:hover, .work-card:focus-visible { transform: translateY(-3px); box-shadow: 0 14px 34px rgba(49, 95, 71, .16); }
.work-cover { position: relative; aspect-ratio: 4 / 3; overflow: hidden; }
.work-cover img { width: 100%; height: 100%; object-fit: cover; display: block; }
.work-cover[data-category="shape"] { background: linear-gradient(135deg, #e8dfc3, #c9a45c); }
.work-cover[data-category="pattern"] { background: linear-gradient(135deg, #d7e5e3, #6f9aa6); }
.work-cover[data-category="ip"] { background: linear-gradient(135deg, #f3e7d3, #d8a656); }
.work-cover[data-category="daily_item"] { background: linear-gradient(135deg, #e3ecdd, #7d9f7d); }
.work-cover[data-category="gift"] { background: linear-gradient(135deg, #f0e0cf, #b98b3d); }
.cover-fallback { position: absolute; inset: 0; display: grid; place-items: center; font-size: 3rem; opacity: .55; }
.work-category {
  position: absolute; left: 12px; bottom: 12px; padding: 4px 12px; border-radius: 999px;
  background: rgba(36, 53, 47, .78); color: #fff; font-size: .78rem; font-weight: 700; letter-spacing: .04em;
}
.work-body { display: flex; flex-direction: column; gap: 8px; padding: 16px; flex: 1; }
.work-body h3 { margin: 0; font-size: 1.08rem; color: var(--eco-green, #315f47); }
.work-desc {
  margin: 0; font-size: .88rem; line-height: 1.6; color: #5d6a65;
  display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden;
}
.work-tags { display: flex; flex-wrap: wrap; gap: 6px; }
.tag { padding: 2px 10px; border-radius: 999px; background: #edf3ec; color: #41604f; font-size: .76rem; }
.work-meta { display: flex; align-items: center; gap: 8px; margin-top: auto; font-size: .78rem; color: #8b948f; }
</style>
