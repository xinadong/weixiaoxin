<script setup lang="ts">
import { onMounted } from 'vue'
import { RouterLink, RouterView } from 'vue-router'
import avatarUrl from '../assets/branding/weixiaoxin-avatar-mature-144.png'
import { useSessionStore } from '@/stores/session'

const session = useSessionStore()

// 应用启动时恢复登录态，保证任意页面直达时角色状态可用。
onMounted(() => { void session.refresh() })
</script>

<template>
  <div class="app-shell">
    <header class="site-header">
      <RouterLink class="brand" to="/">
        <img :src="avatarUrl" alt="苇小芯形象" />
        <span>苇小芯 <small>WEIXIAOXIN</small></span>
      </RouterLink>
      <nav aria-label="主导航">
        <RouterLink to="/">首页</RouterLink>
        <RouterLink to="/exhibit">云展馆</RouterLink>
        <RouterLink to="/inspiration">灵感广场</RouterLink>
        <RouterLink to="/publish">发布创意</RouterLink>
        <RouterLink to="/me">我的</RouterLink>
      </nav>
    </header>
    <main><RouterView /></main>
    <footer>
      苇小芯 · 盘锦苇艺数字传播与青年共创平台 ·
      <RouterLink to="/about">关于与鸣谢</RouterLink>
    </footer>
  </div>
</template>
