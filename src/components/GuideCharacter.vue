<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { Application } from 'pixi.js'
import { Live2DModel } from 'pixi-live2d-display/cubism4'
import avatarUrl from '../../assets/branding/weixiaoxin-avatar-mature-master.png'

const props = withDefaults(defineProps<{
  state?: 'idle' | 'speaking' | 'thinking' | 'guiding'
  compact?: boolean
  /** Static mode avoids relying on the external Live2D runtime in content-heavy exhibit pages. */
  animated?: boolean
}>(), { state: 'idle', compact: false, animated: true })

const label = computed(() => ({
  idle: '正在等你来访',
  speaking: '正在讲解',
  thinking: '正在思考',
  guiding: '带你去看看',
})[props.state])

const canvas = ref<HTMLCanvasElement>()
const ready = ref(false)
const unavailable = ref(false)
let app: Application | undefined
let model: Live2DModel | undefined

function playStateMotion() {
  if (!model) return
  const animation = {
    idle: { group: 'Idle', index: 0, expression: 'f00' },
    speaking: { group: 'Tap', index: 0, expression: 'f01' },
    thinking: { group: 'Idle', index: 1, expression: 'f02' },
    guiding: { group: 'Tap', index: 1, expression: 'f03' },
  }[props.state]

  model.expression(animation.expression)
  model.motion(animation.group, animation.index)
}

async function mountLive2D() {
  await nextTick()
  if (!props.animated || !canvas.value || !(window as Window & { Live2DCubismCore?: unknown }).Live2DCubismCore) {
    unavailable.value = true
    return
  }

  try {
    ;(window as Window & { PIXI?: typeof import('pixi.js') }).PIXI = await import('pixi.js')
    app = new Application({ view: canvas.value, width: 360, height: 420, transparent: true, antialias: true, resolution: Math.min(window.devicePixelRatio, 2) })
    model = await Live2DModel.from('/digital-human/haru/haru_greeter_t03.model3.json', { autoInteract: false })
    model.anchor.set(0.5, 1)
    model.x = 180
    model.y = 404
    model.scale.set(.08)
    model.on('hit', () => model?.motion('Tap', 0))
    app.stage.addChild(model)
    ready.value = true
    playStateMotion()
  } catch (error) {
    console.warn('苇小芯数字人未能加载', error)
    unavailable.value = true
  }
}

watch(() => props.state, playStateMotion)
onMounted(mountLive2D)
onBeforeUnmount(() => {
  model?.destroy()
  app?.destroy(true, { children: true, texture: true, baseTexture: true })
})
</script>

<template>
  <div class="guide-character" :class="[`is-${state}`, { 'is-compact': compact }]" role="img" :aria-label="`苇小芯，${label}`">
    <span class="guide-aura" aria-hidden="true"></span>
    <canvas ref="canvas" class="guide-live2d" :class="{ 'is-ready': ready }" aria-hidden="true"></canvas>
    <img v-if="unavailable" class="guide-fallback" :src="avatarUrl" alt="" />
    <span class="guide-status">{{ label }}</span>
  </div>
</template>
