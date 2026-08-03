<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { cloudbaseConfigured } from '@/services/cloudbase'
import { currentSession, restoreSession, sendEmailOtp, signOut, verifyEmailOtp } from '@/services/auth'

const email = ref('')
const token = ref('')
const sent = ref(false)
const busy = ref(false)
const message = ref('')

onMounted(async () => {
  try { await restoreSession() } catch (error) { message.value = error instanceof Error ? error.message : '会话恢复失败' }
})

async function send() {
  busy.value = true
  message.value = ''
  try {
    await sendEmailOtp(email.value)
    sent.value = true
    message.value = '验证码已发送，请检查邮箱。'
  } catch (error) { message.value = error instanceof Error ? error.message : '发送失败' }
  finally { busy.value = false }
}

async function verify() {
  busy.value = true
  message.value = ''
  try {
    await verifyEmailOtp(token.value)
    message.value = '登录成功，站内青年用户已初始化。'
  } catch (error) { message.value = error instanceof Error ? error.message : '验证失败' }
  finally { busy.value = false }
}

async function logout() {
  await signOut()
  sent.value = false
  token.value = ''
  message.value = '已退出登录。'
}
</script>

<template>
  <section class="account-card">
    <p class="eyebrow">CloudBase邮箱OTP</p>
    <h1>我的账号</h1>
    <p v-if="!cloudbaseConfigured" class="notice">当前处于模拟模式。复制 <code>.env.example</code> 为 <code>.env.local</code> 并填写CloudBase环境后可测试真实登录。</p>
    <template v-else-if="!currentSession">
      <label for="email">邮箱</label>
      <div class="question-row">
        <input id="email" v-model="email" type="email" autocomplete="email" placeholder="name@example.com" />
        <button :disabled="busy || !email.includes('@')" @click="send">发送验证码</button>
      </div>
      <template v-if="sent">
        <label for="otp">验证码</label>
        <div class="question-row">
          <input id="otp" v-model="token" inputmode="numeric" autocomplete="one-time-code" maxlength="8" />
          <button :disabled="busy || token.length < 4" @click="verify">验证并登录</button>
        </div>
      </template>
    </template>
    <template v-else>
      <p>会话已恢复。角色由服务端 <code>users</code> 集合决定。</p>
      <button class="secondary-button" @click="logout">退出登录</button>
    </template>
    <p v-if="message" aria-live="polite">{{ message }}</p>
  </section>
</template>
