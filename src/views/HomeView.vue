<script setup lang="ts">
import { computed, onBeforeUnmount, ref } from 'vue'
import { askGuide } from '@/services/api'
import { RouterLink } from 'vue-router'
import type { ReviewStatus, SourceRef } from '@shared/contracts'
import { cloudbaseConfigured } from '@/services/cloudbase'
import GuideCharacter from '@/components/GuideCharacter.vue'
import TourPanel from '@/components/TourPanel.vue'
import { chapterCover } from '@/data/exhibitCovers'

const question = ref('苇艺使用什么材料？')
type GuideAnswer = { answer: string; sources: SourceRef[]; reviewStatus: ReviewStatus; degraded: boolean }
const guideServiceMode = import.meta.env.VITE_USE_MOCK_API === 'true' || !cloudbaseConfigured ? 'demo' : 'cloud'
const guideResult = ref<GuideAnswer | null>(null)
const requestError = ref('')
const loading = ref(false)
const isIntroPlaying = ref(false)
let introTimer: number | undefined
const characterState = computed(() => loading.value ? 'thinking' : isIntroPlaying.value ? 'speaking' : 'idle')

const introText = '你好，我是苇小芯。盘锦湿地的芦苇，经过选料、处理和编织，会变成陪伴日常生活的苇艺作品。欢迎和我一起走进云展馆，也把你的创意留在这里。'
const homeCover = chapterCover(1)!

async function ask() {
  const text = question.value.trim()
  if (!text) return
  loading.value = true
  requestError.value = ''
  try {
    guideResult.value = await askGuide(text) as GuideAnswer
  } catch (error) {
    guideResult.value = null
    requestError.value = error instanceof Error ? error.message : '暂时无法完成这次查询，请稍后再试。'
  } finally {
    loading.value = false
  }
}

function askSuggested(value: string) {
  question.value = value
  void ask()
}

function playIntro() {
  isIntroPlaying.value = true
  window.clearTimeout(introTimer)
  introTimer = window.setTimeout(() => { isIntroPlaying.value = false }, 13000)
  if ('speechSynthesis' in window) {
    window.speechSynthesis.cancel()
    const utterance = new SpeechSynthesisUtterance(introText)
    utterance.lang = 'zh-CN'
    utterance.rate = .9
    utterance.onend = () => { isIntroPlaying.value = false }
    window.speechSynthesis.speak(utterance)
  }
}

onBeforeUnmount(() => window.clearTimeout(introTimer))
</script>

<template>
  <section class="hero home-hero home-hero-photographic">
    <img class="home-hero-photo" :src="homeCover.src" :alt="homeCover.alt" />
    <span class="home-hero-overlay" aria-hidden="true"></span>
    <div class="hero-copy">
      <p class="eyebrow">盘锦苇艺数字传播与青年共创</p>
      <h1>让一根芦苇，遇见年轻人的想象</h1>
      <p>跟随数字人“苇小芯”，从辽河口湿地出发，认识一根芦苇如何成为有温度的生活艺术。</p>
      <div class="actions">
        <RouterLink class="primary" to="/exhibit/reeds-and-panjin">认识盘锦苇艺</RouterLink>
        <RouterLink class="primary" to="/exhibit">参观云展馆</RouterLink>
        <RouterLink class="secondary" to="/publish">设计我的苇艺作品</RouterLink>
      </div>
    </div>
    <aside class="hero-guide guide-editorial" aria-label="苇小芯学生志愿讲解员">
      <div class="guide-editorial-copy">
        <p class="guide-role">校园实践 · 学生讲解员</p>
        <p class="guide-note">随调研笔记，走近盘锦苇艺</p>
      </div>
      <div class="guide-figure-frame">
        <GuideCharacter :state="characterState" />
      </div>
      <button class="listen-button" @click="playIntro">{{ isIntroPlaying ? '正在讲解…' : '🔊 听苇小芯讲解' }}</button>
    </aside>
    <p class="home-cover-credit">封面意象摄影：<a :href="homeCover.sourceUrl" target="_blank" rel="noreferrer">{{ homeCover.author }}</a> · {{ homeCover.license }}</p>
  </section>

  <section class="intro-subtitle" aria-live="polite"><p class="card-kicker">欢迎字幕</p><p>{{ introText }}</p></section>
  <div class="tour-entry"><TourPanel /></div>

  <section class="qa-card" aria-labelledby="qa-title">
    <div class="qa-heading">
      <div>
        <p class="card-kicker">知识问答</p>
        <h2 id="qa-title">问苇小芯</h2>
      </div>
      <span class="qa-service-state" :class="`is-${guideServiceMode}`">
        {{ guideServiceMode === 'cloud' ? '云端知识问答已连接' : '本地演示模式' }}
      </span>
    </div>
    <p class="qa-description">回答将优先基于已收录资料生成，并在正式云端服务中附上可核查的资料出处。</p>
    <div class="question-row">
      <label class="sr-only" for="question">输入苇艺问题</label>
      <input id="question" v-model="question" maxlength="200" @keyup.enter="ask" />
      <button :disabled="loading || !question.trim()" @click="ask">{{ loading ? '查找中…' : '提问' }}</button>
    </div>
    <div class="qa-suggestions" aria-label="推荐问题">
      <button v-for="item in ['盘锦湿地的芦苇有什么生态作用？', '苇艺制作通常要经历哪些步骤？', '青年可以怎样参与苇艺传承？']" :key="item" :disabled="loading" @click="askSuggested(item)">{{ item }}</button>
    </div>
    <div v-if="guideResult" class="answer qa-answer-card" aria-live="polite">
      <div class="qa-answer-meta">
        <span>
  {{
    guideResult.reviewStatus === 'verified'
      ? guideResult.degraded
        ? '知识卡保守回答'
        : '已由云端模型整理'
      : 'AI通识回答'
  }}
</span>
        <span>{{ guideResult.reviewStatus === 'verified' ? '资料已复核' : '资料待复核' }}</span>
      </div>
      <p>{{ guideResult.answer }}</p>
      <div v-if="guideResult.sources.length" class="qa-sources">
        <strong>资料出处</strong>
        <ul>
          <li v-for="source in guideResult.sources" :key="`${source.title}-${source.locator ?? source.url ?? ''}`">
            <a v-if="source.url" :href="source.url" target="_blank" rel="noreferrer">{{ source.title }}</a>
            <span v-else>{{ source.title }}</span>
            <small v-if="source.locator"> · {{ source.locator }}</small>
          </li>
        </ul>
      </div>
      <p
  v-else-if="guideResult.reviewStatus !== 'verified'"
  class="qa-disclosure"
>
  当前回答未引用已复核项目资料，因此仅作通识参考，不作为可引用结论。
</p>
    </div>
    <p v-if="requestError" class="qa-error" aria-live="polite">{{ requestError }}</p>
  </section>
</template>
