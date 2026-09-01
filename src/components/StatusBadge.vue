<script setup lang="ts">
// 公共状态徽章：投稿状态、转化状态等共用同一套配色，收敛原先在四个文件里重复的 .badge 样式。
defineProps<{ tone: string }>()
</script>

<template>
  <span class="badge" :data-tone="tone"><slot /></span>
</template>

<style scoped>
.badge { display: inline-block; padding: 3px 12px; border-radius: 999px; font-weight: 700; font-size: .8rem; white-space: nowrap; }
.badge[data-tone="ok"] { background: #e2f0e2; color: #2c6b3f; }
.badge[data-tone="warn"] { background: #fff4d7; color: #93690a; }
.badge[data-tone="bad"] { background: #fde5e5; color: #a33a3a; }
.badge[data-tone="info"] { background: #e3edf3; color: #3b7080; }
.badge[data-tone="neutral"] { background: #ece9df; color: #6b6f68; }
</style>
