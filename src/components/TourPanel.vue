<script setup lang="ts">
import { computed, onBeforeUnmount, ref } from 'vue'
import tourSeed from '../../content/mock/digital human guide.json'
import GuideCharacter from '@/components/GuideCharacter.vue'

type TourStop = { storyTitle: string; duration: string; script: string }
const stops = tourSeed.contentDesign.singleExhibitScripts as TourStop[]
const open = ref(false)
const index = ref(0)
const playing = ref(false)
const stopped = ref(false)

const stop = computed(() => stops[index.value])
const progress = computed(() => `${((index.value + 1) / stops.length) * 100}%`)

function stopSpeech() {
  window.speechSynthesis?.cancel()
  playing.value = false
}

function speakCurrent() {
  if (!('speechSynthesis' in window)) return
  stopSpeech()
  stopped.value = false
  playing.value = true
  const speech = new SpeechSynthesisUtterance(stop.value.script)
  speech.lang = 'zh-CN'
  speech.rate = .83
  speech.onend = () => {
    if (stopped.value) return
    if (index.value < stops.length - 1) {
      index.value += 1
      speakCurrent()
    } else {
      playing.value = false
    }
  }
  speech.onerror = () => { playing.value = false }
  window.speechSynthesis.speak(speech)
}

function selectStop(next: number) {
  index.value = next
  if (playing.value) speakCurrent()
}

function close() {
  stopped.value = true
  stopSpeech()
  open.value = false
}

onBeforeUnmount(stopSpeech)
</script>

<template>
  <button class="tour-launch" @click="open = true"><span aria-hidden="true">✦</span> 开始 3 分钟数字人导览</button>
  <Teleport to="body">
    <section v-if="open" class="tour-panel" role="dialog" aria-modal="true" aria-label="苇小芯数字人导览">
      <div class="tour-backdrop" @click="close"></div>
      <div class="tour-window">
        <header class="tour-header"><div><p class="eyebrow">苇小芯数字人导览</p><h2>六站 · 约 3 分钟</h2></div><button class="icon-button" aria-label="关闭导览" @click="close">×</button></header>
        <div class="tour-stage"><GuideCharacter :state="playing ? 'speaking' : 'idle'" compact /><div><p class="tour-stop">第 {{ index + 1 }} 站 / {{ stops.length }}</p><h3>{{ stop.storyTitle }}</h3><p class="tour-duration">{{ stop.duration }}</p></div></div>
        <div class="tour-progress" aria-label="导览进度"><span :style="{ width: progress }"></span></div>
        <p class="tour-subtitle" aria-live="polite">{{ stop.script }}</p>
        <div class="tour-controls"><button class="secondary-button" :disabled="index === 0" @click="selectStop(index - 1)">上一站</button><button class="tour-play" @click="playing ? stopSpeech() : speakCurrent()">{{ playing ? '暂停讲解' : '▶ 讲解这一站' }}</button><button class="secondary-button" :disabled="index === stops.length - 1" @click="selectStop(index + 1)">下一站</button></div>
        <nav class="tour-stops" aria-label="导览章节"><button v-for="(_, itemIndex) in stops" :key="itemIndex" :class="{ active: itemIndex === index }" :aria-label="`转到第${itemIndex + 1}站`" @click="selectStop(itemIndex)">{{ itemIndex + 1 }}</button></nav>
        <p class="tour-note">提示：首次点击“讲解”后，浏览器将使用本机中文语音播放；字幕始终可阅读。</p>
      </div>
    </section>
  </Teleport>
</template>
