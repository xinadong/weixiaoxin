<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { RouterLink } from 'vue-router'
import type { Story } from '@shared/contracts'
import { api } from '@/services/api'
import GuideCharacter from '@/components/GuideCharacter.vue'
import { chapterCover } from '@/data/exhibitCovers'

const stories = ref<Story[]>([])
const error = ref('')
const loading = ref(true)

const orderedStories = computed(() => [...stories.value].sort((a, b) => a.chapter - b.chapter))

onMounted(async () => {
  try {
    stories.value = await api.listStories()
  } catch (reason) {
    error.value = reason instanceof Error ? reason.message : '展馆内容暂时无法加载'
  } finally {
    loading.value = false
  }
})
</script>

<template>
  <section class="exhibit-hero">
    <div>
      <p class="eyebrow">云端漫游 · 六个章节</p>
      <h1>走进盘锦苇艺云展馆</h1>
      <p>从辽河口湿地的一片苇荡出发，读懂一根芦苇如何成为当地人的生活器物、指尖技艺与年轻一代的创意灵感。</p>
      <a class="text-link" href="#chapters">从第一章开始 <span aria-hidden="true">↓</span></a>
    </div>
    <GuideCharacter state="guiding" />
  </section>

  <p v-if="loading" class="loading-note">苇小芯正在整理展馆路线…</p>
  <p v-else-if="error" class="notice">{{ error }}</p>

  <section v-else id="chapters" class="story-grid" aria-label="展馆主题章节">
    <RouterLink v-for="story in orderedStories" :key="story.id" class="story-card" :class="`chapter-${story.chapter}`" :to="`/exhibit/${story.slug}`">
      <img v-if="chapterCover(story.chapter)" class="story-cover" :src="chapterCover(story.chapter)?.src" :alt="chapterCover(story.chapter)?.alt" />
      <span class="story-overlay" aria-hidden="true"></span>
      <span class="chapter-number">第 0{{ story.chapter }} 章</span>
      <div>
        <h2>{{ story.title }}</h2>
        <p>{{ story.summary }}</p>
        <span class="card-link">阅读故事 <span aria-hidden="true">→</span></span>
      </div>
    </RouterLink>
  </section>

  <section class="exhibit-cta">
    <GuideCharacter state="thinking" compact />
    <div>
      <p class="eyebrow">把灵感交给下一代</p>
      <h2>如果由你设计，它会是什么样？</h2>
      <p>把你想到的造型、纹样或生活用品记下来，和更多年轻人一起为苇艺添一笔新的可能。</p>
      <RouterLink class="primary" to="/publish">发布我的创意</RouterLink>
    </div>
  </section>
</template>
