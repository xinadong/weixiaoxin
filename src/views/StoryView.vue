<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { RouterLink, useRoute } from 'vue-router'
import type { Story } from '@shared/contracts'
import { api } from '@/services/api'
import GuideCharacter from '@/components/GuideCharacter.vue'
import { chapterMedia } from '@/data/exhibitMedia'
import { chapterCover } from '@/data/exhibitCovers'

const route = useRoute()
const story = ref<Story>()
const loading = ref(true)
const error = ref('')
const isNarrating = ref(false)
const activePanel = ref<number | null>(null)

const paragraphs = computed(() => story.value?.body.split(/\n\n/).filter(Boolean) ?? [])
const galleryItems = computed(() => story.value ? chapterMedia(story.value.chapter) : [])
const cover = computed(() => story.value ? chapterCover(story.value.chapter) : undefined)

onMounted(async () => {
  try {
    const stories = await api.listStories()
    story.value = stories.find((item) => item.slug === route.params.slug)
    if (!story.value) error.value = '没有找到这篇展馆故事。'
  } catch (reason) {
    error.value = reason instanceof Error ? reason.message : '故事暂时无法加载'
  } finally {
    loading.value = false
  }
})

function narrate() {
  if (!story.value) return
  if (!('speechSynthesis' in window)) {
    error.value = '当前浏览器不支持语音播放，请阅读下方字幕。'
    return
  }
  window.speechSynthesis.cancel()
  const utterance = new SpeechSynthesisUtterance(`${story.value.title}。${story.value.summary}`)
  utterance.lang = 'zh-CN'
  utterance.rate = .9
  utterance.onend = () => { isNarrating.value = false }
  isNarrating.value = true
  window.speechSynthesis.speak(utterance)
}
</script>

<template>
  <p v-if="loading" class="loading-note">苇小芯正在打开故事…</p>
  <section v-else-if="error" class="empty-state"><h1>暂未找到内容</h1><p>{{ error }}</p><RouterLink class="primary" to="/exhibit">返回云展馆</RouterLink></section>
  <article v-else-if="story" class="story-detail">
    <RouterLink class="back-link" to="/exhibit">← 返回云展馆</RouterLink>
    <header class="story-header" :class="`chapter-${story.chapter}`">
      <img v-if="cover" class="story-header-cover" :src="cover.src" :alt="cover.alt" />
      <span class="story-header-overlay" aria-hidden="true"></span>
      <div>
        <p class="eyebrow">第 {{ story.chapter }} 章 · 苇艺云展馆</p>
        <h1>{{ story.title }}</h1>
        <p class="story-summary">{{ story.summary }}</p>
      </div>
      <GuideCharacter state="speaking" />
    </header>

    <p v-if="cover" class="cover-credit">封面意象摄影（非盘锦现场实拍）：<a :href="cover.sourceUrl" target="_blank" rel="noreferrer">{{ cover.title }}</a> · {{ cover.author }} · {{ cover.license }}</p>

    <section class="narration-card" aria-label="苇小芯讲故事">
      <div><p class="card-kicker">苇小芯讲故事</p><h2>听见这一章的湿地回响</h2></div>
      <button class="narrate-button" @click="narrate">{{ isNarrating ? '正在讲解…' : '▶ 听苇小芯讲解' }}</button>
      <p class="subtitle" aria-live="polite">字幕：{{ story.summary }}</p>
    </section>

    <section class="story-body" aria-label="故事正文">
      <template v-for="(paragraph, index) in paragraphs" :key="paragraph">
        <h2 v-if="paragraph.startsWith('## ')" :id="`part-${index}`">{{ paragraph.slice(3) }}</h2>
        <p v-else>{{ paragraph }}</p>
      </template>
    </section>

    <section class="gallery-section" aria-labelledby="gallery-title">
      <div><p class="eyebrow">视觉档案</p><h2 id="gallery-title">故事图片画廊</h2></div>
      <p class="gallery-note">以下为实践队线下调研影像。每张图片均保留来源与授权复核提示。</p>
      <div class="gallery-grid">
        <button v-for="(item, index) in galleryItems" :key="item.id" class="gallery-card" @click="activePanel = index">
          <img :src="item.src" :alt="item.alt" /><strong>{{ item.caption }}</strong><small>{{ item.source }} · {{ item.reviewStatus === 'verified' ? '已复核' : '待复核' }}</small>
        </button>
      </div>
    </section>

    <section class="source-card"><div><p class="card-kicker">资料与复核</p><h2>内容来源</h2><ul><li v-for="source in story.sources" :key="source.title">{{ source.title }}<span v-if="source.locator"> · {{ source.locator }}</span></li></ul></div><span class="status-badge" :class="story.reviewStatus">{{ story.reviewStatus === 'verified' ? '已复核' : '待复核' }}</span></section>
    <section class="story-next"><div><p class="eyebrow">轮到你了</p><h2>如果由你设计？</h2><p>把来自这篇故事的灵感，变成属于你的苇艺创意。</p></div><RouterLink class="primary" to="/publish">去发布创意</RouterLink></section>

    <div v-if="activePanel !== null" class="lightbox" role="dialog" aria-modal="true" :aria-label="galleryItems[activePanel].caption" @click.self="activePanel = null"><div class="lightbox-content"><button aria-label="关闭预览" @click="activePanel = null">×</button><img :src="galleryItems[activePanel].src" :alt="galleryItems[activePanel].alt" /><h2>{{ galleryItems[activePanel].caption }}</h2><p>{{ galleryItems[activePanel].source }}</p><p>{{ galleryItems[activePanel].rights }}</p></div></div>
  </article>
</template>
