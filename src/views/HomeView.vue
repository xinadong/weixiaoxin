<script setup lang="ts">
import { ref } from 'vue'
import { askGuide } from '@/services/api'
import avatarUrl from '../../assets/branding/weixiaoxin-avatar-mature-144.png'

const question = ref('苇艺使用什么材料？')
const answer = ref('')
const loading = ref(false)

async function ask() {
  loading.value = true
  try {
    const result = await askGuide(question.value)
    answer.value = result.answer
  } catch (error) {
    answer.value = error instanceof Error ? error.message : '请求失败'
  } finally {
    loading.value = false
  }
}
</script>

<template>
  <section class="hero">
    <div>
      <p class="eyebrow">盘锦苇艺数字传播与青年共创</p>
      <h1>让一根芦苇，遇见年轻人的想象</h1>
      <p>当前版本已接好平台公共契约、CloudBase入口与安全降级，数字人和展馆视觉由成员A继续完善。</p>
      <div class="actions">
        <RouterLink class="primary" to="/exhibit">参观云展馆</RouterLink>
        <RouterLink class="secondary" to="/publish">设计我的苇艺作品</RouterLink>
      </div>
    </div>
    <img class="hero-avatar" :src="avatarUrl" alt="苇小芯正在介绍盘锦苇艺" />
  </section>

  <section class="qa-card" aria-labelledby="qa-title">
    <h2 id="qa-title">问苇小芯</h2>
    <div class="question-row">
      <label class="sr-only" for="question">输入苇艺问题</label>
      <input id="question" v-model="question" maxlength="200" @keyup.enter="ask" />
      <button :disabled="loading || !question.trim()" @click="ask">{{ loading ? '查找中…' : '提问' }}</button>
    </div>
    <p v-if="answer" class="answer" aria-live="polite">{{ answer }}</p>
  </section>
</template>
