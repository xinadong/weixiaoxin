<script setup lang="ts">
defineProps<{ title: string; owner: string }>()
</script>

<template>
  <section class="placeholder">
    <p class="eyebrow">并行开发接口已准备</p>
    <h1>{{ title }}</h1>
    <p>该页面归{{ owner }}所有；公共类型和请求封装位于 <code>shared/</code> 与 <code>src/services/</code>。</p>
  </section>
</template>
