<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import type { DesignCategory, Submission } from '@shared/contracts'
import { api, type PolishResult } from '@/services/api'
import { cloudbaseConfigured, getCloudbaseApp } from '@/services/cloudbase'
import { useSessionStore } from '@/stores/session'
import { CATEGORY_OPTIONS, COLOR_TAGS, SCENE_TAGS, STYLE_TAGS } from '@/data/taxonomy'

const session = useSessionStore()
const route = useRoute()
const router = useRouter()

const title = ref('')
const category = ref<DesignCategory>('shape')
const description = ref('')
const selected = reactive({ colors: [] as string[], styles: [] as string[], scenes: [] as string[] })
const authorizationConfirmed = ref(false)

const images = ref<Array<{ file: File; preview: string; key?: string }>>([])
const uploadBusy = ref(false)
const uploadError = ref('')
const isMock = import.meta.env.VITE_USE_MOCK_API === 'true' || !cloudbaseConfigured

const polishBusy = ref(false)
const polishError = ref('')
const polishResult = ref<PolishResult | null>(null)

const submitBusy = ref(false)
const submitError = ref('')
const submitted = ref<Submission | null>(null)

// 重新提交：从“我的投稿”携带原稿进入，预填标题、类别、说明与标签，图片需重新上传。
const resubmitSource = ref<Submission | null>(null)
const resubmitError = ref('')

onMounted(async () => {
  const resubmitId = route.query.resubmit
  if (typeof resubmitId !== 'string' || !resubmitId) return
  if (!session.ready) await session.refresh()
  if (!session.isLoggedIn) return
  try {
    const source = await api.getSubmission(resubmitId)
    const isOwner = session.user?.id === source.ownerId
    if (!isOwner || !['rejected', 'offline'].includes(source.status)) {
      resubmitError.value = '该作品当前状态无需重新提交。'
      return
    }
    resubmitSource.value = source
    title.value = source.title
    category.value = source.category
    description.value = source.description
    selected.colors = [...source.colors]
    selected.styles = [...source.styles]
    selected.scenes = [...source.scenes]
  } catch {
    resubmitError.value = '原稿加载失败，你可以手动重新填写。'
  }
})

function cancelResubmit() {
  resubmitSource.value = null
  resubmitError.value = ''
  router.replace({ path: '/publish' })
}

const allowedTypes = ['image/jpeg', 'image/png', 'image/webp', 'image/avif']

const canSubmit = computed(() =>
  session.isLoggedIn
  && title.value.trim().length >= 1 && title.value.trim().length <= 80
  && description.value.trim().length >= 1 && description.value.trim().length <= 1200
  && images.value.length >= 1 && images.value.length <= 3
  && selected.scenes.length >= 1
  && authorizationConfirmed.value,
)

function toggle(list: string[], value: string, max: number) {
  const index = list.indexOf(value)
  if (index >= 0) list.splice(index, 1)
  else if (list.length < max) list.push(value)
}

// 客户端压缩：超过1.5MB或长边超过2000px时重新编码，减轻上传与存储压力。
async function compressImage(file: File): Promise<File> {
  if (file.size <= 1.5 * 1024 * 1024 && !['image/jpeg', 'image/png'].includes(file.type)) return file
  try {
    const bitmap = await createImageBitmap(file)
    const maxSide = 2000
    const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height))
    if (scale === 1 && file.size <= 1.5 * 1024 * 1024) return file
    const canvas = document.createElement('canvas')
    canvas.width = Math.round(bitmap.width * scale)
    canvas.height = Math.round(bitmap.height * scale)
    canvas.getContext('2d')?.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/webp', 0.85))
    if (!blob || blob.size >= file.size) return file
    return new File([blob], file.name.replace(/\.[^.]+$/, '') + '.webp', { type: 'image/webp' })
  } catch {
    return file
  }
}

async function onFilesChosen(event: Event) {
  const input = event.target as HTMLInputElement
  const files = Array.from(input.files ?? [])
  input.value = ''
  uploadError.value = ''
  const room = 3 - images.value.length
  if (files.length > room) {
    uploadError.value = `最多上传3张图片，已忽略多余的${files.length - room}张。`
  }
  for (const file of files.slice(0, room)) {
    if (!allowedTypes.includes(file.type)) {
      uploadError.value = `"${file.name}"格式不支持，请使用JPG、PNG、WebP或AVIF。`
      continue
    }
    if (file.size > 8 * 1024 * 1024) {
      uploadError.value = `"${file.name}"超过8MB，请压缩后再上传。`
      continue
    }
    const compressed = await compressImage(file)
    images.value.push({ file: compressed, preview: URL.createObjectURL(compressed) })
  }
}

function removeImage(index: number) {
  URL.revokeObjectURL(images.value[index].preview)
  images.value.splice(index, 1)
}

async function ensureUploadKeys() {
  const pending = images.value.filter((item) => !item.key)
  if (!pending.length) return
  uploadBusy.value = true
  try {
    const prepared = await api.prepareUploads(pending.map((item) => ({
      extension: item.file.name.split('.').pop() ?? '',
      size: item.file.size,
    })))
    pending.forEach((item, index) => { item.key = prepared.files[index]?.key })
    if (!isMock) {
      const cloudbaseApp = await getCloudbaseApp()
      if (!cloudbaseApp) throw new Error('CloudBase未配置')
      for (const item of pending) {
        if (!item.key) continue
        // @ts-expect-error js-sdk的uploadFile在浏览器端直接接受File对象。
        await cloudbaseApp.uploadFile({ cloudPath: item.key, filePath: item.file })
      }
    }
  } finally {
    uploadBusy.value = false
  }
}

async function polish() {
  polishBusy.value = true
  polishError.value = ''
  polishResult.value = null
  try {
    polishResult.value = await api.polish({
      title: title.value,
      description: description.value,
      category: category.value,
    })
  } catch (err) {
    polishError.value = err instanceof Error ? err.message : 'AI润色暂不可用，你可以直接提交原始创意。'
  } finally {
    polishBusy.value = false
  }
}

// AI只提供建议稿，必须由用户确认后才替换表单内容。
function adoptPolish() {
  if (!polishResult.value) return
  title.value = polishResult.value.title
  description.value = polishResult.value.description
  polishResult.value = null
}

function addSuggestedTag(tag: string) {
  const pools = [selected.colors, selected.styles, selected.scenes]
  const libraries = [COLOR_TAGS, STYLE_TAGS, SCENE_TAGS]
  for (let index = 0; index < pools.length; index += 1) {
    if (libraries[index].includes(tag)) {
      toggle(pools[index], tag, 5)
      return
    }
  }
}

async function submit() {
  if (!canSubmit.value || submitBusy.value) return
  submitBusy.value = true
  submitError.value = ''
  try {
    await ensureUploadKeys()
    if (images.value.some((item) => !item.key)) throw new Error('图片尚未上传完成，请稍候重试')
    submitted.value = await api.createSubmission({
      title: title.value.trim(),
      category: category.value,
      description: description.value.trim(),
      imageKeys: images.value.map((item) => item.key!),
      colors: selected.colors,
      styles: selected.styles,
      scenes: selected.scenes,
      authorizationConfirmed: true,
    })
  } catch (err) {
    submitError.value = err instanceof Error ? err.message : '提交失败，请稍后重试'
  } finally {
    submitBusy.value = false
  }
}
</script>

<template>
  <section class="publish">
    <header class="publish-head">
      <p class="eyebrow">青年共创 · 发布创意</p>
      <h1>把你的苇艺灵感发给世界</h1>
      <p class="publish-sub">手绘草图、数码设计、图案纹样、IP形象或生活用品构想都可以。提交后进入人工审核，通过后将在灵感广场公开展示。</p>
    </header>

    <div v-if="resubmitSource" class="panel resubmit-banner">
      <h2>正在修改并重新提交《{{ resubmitSource.title }}》</h2>
      <p v-if="resubmitSource.moderationNote"><strong>上次审核意见：</strong>{{ resubmitSource.moderationNote }}</p>
      <p class="hint">已为你预填标题、类别、说明和标签。图片不会自动带出，请重新上传修改后的图片；提交后将作为新投稿重新进入审核。</p>
      <button class="ghost-btn" type="button" @click="cancelResubmit">放弃预填，发布全新创意</button>
    </div>
    <p v-if="resubmitError" class="error-text" aria-live="polite">{{ resubmitError }}</p>

    <div v-if="!session.isLoggedIn" class="panel login-required">
      <h2>请先登录</h2>
      <p>投稿、查看投稿状态和提交反馈需要登录账号；游客可以浏览全部公开内容。</p>
      <RouterLink class="primary-btn" to="/me">前往登录</RouterLink>
    </div>

    <div v-else-if="submitted" class="panel success">
      <h2>投稿已提交，进入人工审核 🎉</h2>
      <p>作品《{{ submitted.title }}》已进入待审核队列。审核通过后将在灵感广场公开展示；如需修改或补充，可在“我的投稿”中查看审核意见。</p>
      <div class="success-actions">
        <RouterLink class="primary-btn" to="/me">查看我的投稿</RouterLink>
        <RouterLink class="ghost-btn" to="/inspiration">去灵感广场逛逛</RouterLink>
      </div>
    </div>

    <template v-else>
      <div class="panel">
        <h2>1 · 上传设计图片（1—3张）</h2>
        <p class="hint">支持JPG、PNG、WebP、AVIF，单张不超过8MB。上传前会自动压缩。</p>
        <div class="upload-zone">
          <div v-for="(item, index) in images" :key="item.preview" class="preview-card">
            <img :src="item.preview" :alt="`已选图片${index + 1}`" />
            <button class="remove-btn" :aria-label="`移除第${index + 1}张图片`" @click="removeImage(index)">×</button>
          </div>
          <label v-if="images.length < 3" class="upload-trigger" :class="{ busy: uploadBusy }">
            <input type="file" accept="image/jpeg,image/png,image/webp,image/avif" multiple :disabled="uploadBusy" @change="onFilesChosen" />
            <span>{{ uploadBusy ? '处理中…' : '+ 添加图片' }}</span>
          </label>
        </div>
        <p v-if="uploadError" class="error-text" aria-live="polite">{{ uploadError }}</p>
      </div>

      <div class="panel">
        <h2>2 · 填写创意信息</h2>
        <label for="title">设计标题（1—80字）</label>
        <input id="title" v-model="title" maxlength="80" placeholder="例如：芦苇灯影" />
        <p class="char-count">{{ title.length }}/80</p>

        <fieldset class="category-field">
          <legend>设计类别</legend>
          <div class="chips">
            <button
              v-for="option in CATEGORY_OPTIONS" :key="option.value" type="button" class="chip"
              :data-active="category === option.value" :title="option.hint"
              @click="category = option.value"
            >{{ option.label }}</button>
          </div>
        </fieldset>

        <label for="description">创意说明（1—1200字）</label>
        <textarea id="description" v-model="description" rows="6" maxlength="1200" placeholder="说说你的灵感来源、苇编工艺如何与你的设计结合、希望它被用在哪里…"></textarea>
        <div class="description-tools">
          <p class="char-count">{{ description.length }}/1200</p>
          <button class="ghost-btn" type="button" :disabled="polishBusy || !description.trim()" @click="polish">
            {{ polishBusy ? 'AI整理中…' : '✨ AI帮我把想法整理成提案' }}
          </button>
        </div>
        <p v-if="polishError" class="error-text" aria-live="polite">{{ polishError }}</p>

        <div v-if="polishResult" class="polish-result" aria-live="polite">
          <h3>AI建议稿（仅供参考，采纳后才会替换你的内容）</h3>
          <p class="polish-title">标题：{{ polishResult.title }}</p>
          <p class="polish-desc">{{ polishResult.description }}</p>
          <div v-if="polishResult.tags.length" class="polish-tags">
            <span>推荐标签：</span>
            <button v-for="tag in polishResult.tags.filter((item) => !selected.colors.includes(item) && !selected.styles.includes(item) && !selected.scenes.includes(item))" :key="tag" type="button" class="tag-btn" @click="addSuggestedTag(tag)">+ {{ tag }}</button>
          </div>
          <p v-if="polishResult.missingFields.length" class="hint">还可以补充：{{ polishResult.missingFields.join('、') }}。</p>
          <p v-if="polishResult.degraded" class="hint">当前为降级建议（DeepSeek暂不可用），正式润色将在联调环境启用。</p>
          <div class="polish-actions">
            <button type="button" class="primary-btn" @click="adoptPolish">采纳建议</button>
            <button type="button" class="ghost-btn" @click="polishResult = null">保留我的原稿</button>
          </div>
        </div>

        <div class="tag-selectors">
          <fieldset>
            <legend>颜色标签（最多5个）</legend>
            <div class="chips">
              <button v-for="tag in COLOR_TAGS" :key="tag" type="button" class="chip" :data-active="selected.colors.includes(tag)" @click="toggle(selected.colors, tag, 5)">{{ tag }}</button>
            </div>
          </fieldset>
          <fieldset>
            <legend>风格标签（最多5个）</legend>
            <div class="chips">
              <button v-for="tag in STYLE_TAGS" :key="tag" type="button" class="chip" :data-active="selected.styles.includes(tag)" @click="toggle(selected.styles, tag, 5)">{{ tag }}</button>
            </div>
          </fieldset>
          <fieldset>
            <legend>希望应用的生活场景（1—5个）</legend>
            <div class="chips">
              <button v-for="tag in SCENE_TAGS" :key="tag" type="button" class="chip" :data-active="selected.scenes.includes(tag)" @click="toggle(selected.scenes, tag, 5)">{{ tag }}</button>
            </div>
          </fieldset>
        </div>
      </div>

      <div class="panel">
        <h2>3 · 原创承诺与展示授权</h2>
        <label class="checkbox-row">
          <input v-model="authorizationConfirmed" type="checkbox" />
          <span>我确认投稿内容为本人原创或已获授权，同意平台在注明出处的前提下公开展示，并授权用于盘锦苇艺文化传播与非遗推广相关用途。</span>
        </label>
        <p class="hint">详细说明见<RouterLink to="/about">《投稿须知与授权说明》</RouterLink>。审核中的图片和文字不会被公开访问或被搜索引擎收录。</p>
      </div>

      <div class="submit-row">
        <button class="primary-btn submit-btn" :disabled="!canSubmit || submitBusy" @click="submit">
          {{ submitBusy ? '提交中…' : '提交审核' }}
        </button>
        <p v-if="submitError" class="error-text" aria-live="polite">{{ submitError }}</p>
        <p v-else class="hint">提交后进入人工审核，审核结果可在“我的”页面查看。</p>
      </div>
    </template>
  </section>
</template>

<style scoped>
.publish { max-width: 860px; margin: 0 auto; display: flex; flex-direction: column; gap: 20px; }
.publish-head h1 { margin: 8px 0 12px; font-size: clamp(1.8rem, 4vw, 2.8rem); color: var(--eco-green, #315f47); }
.publish-sub { line-height: 1.8; color: #5d6a65; margin: 0; }
.panel { background: var(--paper, #fffdf7); border: 1px solid #ddd6c4; border-radius: 16px; padding: 22px; }
.panel h2 { margin: 0 0 12px; font-size: 1.05rem; color: var(--eco-green, #315f47); }
.hint { font-size: .85rem; color: #6b736d; line-height: 1.7; }
.error-text { color: #a33a3a; font-size: .88rem; }
.login-required { text-align: center; padding: 48px 24px; }
.login-required p { line-height: 1.8; color: #5d6a65; }
.resubmit-banner { border: 1px dashed #b98b3d; background: #fffaf0; }
.resubmit-banner p { line-height: 1.7; margin: 8px 0 0; }
.resubmit-banner .ghost-btn { margin-top: 12px; }
.success { text-align: center; padding: 48px 24px; }
.success p { line-height: 1.8; color: #5d6a65; }
.success-actions { display: flex; gap: 12px; justify-content: center; margin-top: 16px; flex-wrap: wrap; }
.upload-zone { display: flex; flex-wrap: wrap; gap: 12px; margin-top: 12px; }
.preview-card { position: relative; width: 132px; height: 100px; border-radius: 12px; overflow: hidden; border: 1px solid #ddd6c4; }
.preview-card img { width: 100%; height: 100%; object-fit: cover; display: block; }
.remove-btn { position: absolute; top: 4px; right: 4px; width: 24px; height: 24px; border-radius: 50%; border: 0; background: rgba(36, 53, 47, .8); color: #fff; cursor: pointer; font-size: .9rem; line-height: 1; }
/* 注意：.panel label 的 display:block 特异性更高，这里必须用 .panel .upload-trigger 覆盖才能实现居中。 */
.panel .upload-trigger { position: relative; display: flex; align-items: center; justify-content: center; text-align: center; width: 132px; height: 100px; border: 2px dashed #b7b19e; border-radius: 12px; cursor: pointer; color: #7a837c; font-weight: 700; }
.upload-trigger.busy { opacity: .5; pointer-events: none; }
.upload-trigger input { position: absolute; top: 0; left: 0; width: 1px; height: 1px; opacity: 0; }
.panel label { display: block; margin: 14px 0 6px; font-weight: 700; font-size: .9rem; }
.panel input[type="text"], .panel input:not([type]), .panel textarea {
  width: 100%; border: 1px solid #a9aa9f; border-radius: 10px; padding: 10px 12px; font: inherit;
}
.char-count { font-size: .78rem; color: #8b948f; text-align: right; margin: 4px 0 0; }
.category-field, .tag-selectors fieldset { border: 0; padding: 0; margin: 14px 0 0; }
.category-field legend, .tag-selectors legend { font-weight: 700; font-size: .9rem; padding: 0; margin-bottom: 8px; }
.chips { display: flex; flex-wrap: wrap; gap: 8px; }
.chip { border: 1px solid #cfc9b8; background: transparent; border-radius: 999px; padding: 7px 16px; cursor: pointer; color: #4c5a52; }
.chip[data-active="true"] { background: var(--eco-green, #315f47); border-color: var(--eco-green, #315f47); color: #fff; font-weight: 700; }
.description-tools { display: flex; justify-content: space-between; align-items: center; gap: 10px; }
.polish-result { margin-top: 14px; padding: 16px; background: #f6f4ea; border: 1px dashed #c9c2ab; border-radius: 12px; }
.polish-result h3 { margin: 0 0 10px; font-size: .92rem; color: #6b5320; }
.polish-title { font-weight: 700; margin: 0 0 8px; }
.polish-desc { white-space: pre-wrap; line-height: 1.8; margin: 0 0 10px; }
.polish-tags { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; font-size: .85rem; margin-bottom: 8px; }
.tag-btn { border: 1px solid #cfc9b8; background: #fff; border-radius: 999px; padding: 4px 12px; cursor: pointer; font-size: .8rem; }
.polish-actions { display: flex; gap: 10px; margin-top: 12px; }
.primary-btn { display: inline-block; border: 0; border-radius: 999px; padding: 10px 24px; background: var(--eco-green, #315f47); color: #fff; font-weight: 700; text-decoration: none; cursor: pointer; }
.primary-btn:disabled { opacity: .5; cursor: not-allowed; }
.ghost-btn { display: inline-block; border: 1px solid var(--eco-green, #315f47); border-radius: 999px; padding: 9px 20px; background: transparent; color: var(--eco-green, #315f47); font-weight: 700; text-decoration: none; cursor: pointer; }
.ghost-btn:disabled { opacity: .5; }
.checkbox-row { display: flex; align-items: flex-start; gap: 10px; font-weight: 400 !important; line-height: 1.8; }
.submit-row { display: flex; flex-direction: column; gap: 10px; align-items: center; padding: 8px 0 32px; }
.submit-btn { font-size: 1.05rem; padding: 14px 44px; }
</style>
