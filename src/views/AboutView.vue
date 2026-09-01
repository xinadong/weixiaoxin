<script setup lang="ts">
import { ref } from 'vue'

const sections = ref(['about', 'guidelines', 'privacy'])
const active = ref('about')

const sectionTitles: Record<string, string> = {
  about: '关于与鸣谢',
  guidelines: '投稿须知与授权',
  privacy: '隐私政策与联系',
}
</script>

<template>
  <section class="about">
    <header class="about-head">
      <p class="eyebrow">关于苇小芯</p>
      <h1>关于与鸣谢</h1>
    </header>

    <div class="about-layout">
      <nav class="about-nav" aria-label="关于页面目录">
        <button v-for="key in sections" :key="key" :data-active="active === key" @click="active = key">{{ sectionTitles[key] }}</button>
      </nav>

      <article v-if="active === 'about'" class="panel">
        <h2>项目背景</h2>
        <p>“苇小芯”是盘锦苇艺数字传播与青年共创网页平台，由大学生社会实践团队发起。盘锦苇艺以湿地芦苇为材料，编织出兼具实用与审美的作品，是辽河口地区重要的手工技艺。我们希望用数字人导览、云展馆和青年共创的方式，让更多年轻人认识苇艺、爱上苇艺，并把自己的创意带进这项技艺的未来。</p>
        <h2>实践队与指导</h2>
        <p>本平台由实践队成员共同建设：数字人形象与云展馆视觉、青年共创与内容运营、平台服务与AI能力三条主线并行推进。</p>
        <p>感谢指导教师的悉心指导，感谢合作的苇艺传承人、从业者与当地文化单位接受访谈并提供资料，也感谢每一位投稿的青年创作者。</p>
        <h2>内容来源说明</h2>
        <p>云展馆故事、知识问答和图片资料来自公开文献、实地调研访谈与投稿授权，每篇故事页均标注来源与复核状态。若你发现内容有误，欢迎通过下方纠错入口告知我们。</p>
      </article>

      <article v-else-if="active === 'guidelines'" class="panel">
        <h2>投稿须知</h2>
        <ul>
          <li>投稿需登录账号，内容包含1—3张图片、标题、设计类别、创意说明和标签。</li>
          <li>投稿类别：造型设计、图案纹样、IP形象、日常用品、文创礼品。</li>
          <li>所有投稿必须经过人工审核才会公开展示；审核期间内容和图片不会被公开访问或被搜索引擎收录。</li>
          <li>审核重点关注：是否原创、图片是否清晰、是否与苇艺文化相关、是否包含不当内容。</li>
          <li>未通过或被下架的作品会在“我的投稿”中显示审核意见，可以修改后重新提交。</li>
        </ul>
        <h2>原创承诺</h2>
        <p>投稿时需确认：所提交内容为本人原创，或已获得原作者授权；不侵犯他人著作权、肖像权等合法权益；不包含违反法律法规的内容。</p>
        <h2>展示授权范围</h2>
        <p>投稿者同意平台在注明出处的前提下公开展示作品，并授权作品用于盘锦苇艺文化传播与非遗推广相关用途（含展览、演示、公益传播）。平台不会将投稿用于商业售卖；若未来涉及商业化，将另行与作者协商。</p>
        <h2>结构化反馈规则</h2>
        <p>灵感广场不开放自由评论和私信，只提供“想拥有”“很有新意”“适合日常”三种反馈。每位用户对同一作品的同类反馈只能提交一次，统计数据以匿名聚合方式呈现给传承人。</p>
      </article>

      <article v-else class="panel">
        <h2>我们收集哪些信息</h2>
        <p>平台只收集完成投稿、审核和反馈所必需的信息（登录邮箱）。年龄段、审美偏好等字段均为可选项，并以匿名聚合方式用于趋势分析，不与个人身份关联。</p>
        <h2>信息如何使用</h2>
        <p>登录信息用于身份识别与投稿归属；投稿内容经审核后公开展示；反馈数据仅以统计形式呈现。平台不会向第三方出售或共享你的个人信息。</p>
        <h2>内容纠错与侵权投诉</h2>
        <p>如发现内容错误、图片侵权或希望删除自己的投稿，请通过以下方式联系：</p>
        <ul>
          <li>内容纠错：在对应故事页查看来源信息，并发送邮件说明问题。</li>
          <li>侵权投诉：请提供作品链接、权利证明和联系方式，我们将在核实后尽快处理。</li>
          <li>删除申请：投稿者可随时申请下架自己的作品。</li>
        </ul>
        <p>联系方式：<a href="mailto:weixiaoxin@example.com">weixiaoxin@example.com</a>（正式上线前替换为实际邮箱）。</p>
      </article>
    </div>
  </section>
</template>

<style scoped>
.about { max-width: 860px; margin: 0 auto; }
.about-head h1 { margin: 8px 0 20px; font-size: clamp(1.6rem, 4vw, 2.4rem); color: var(--eco-green, #315f47); }
.about-layout { display: grid; grid-template-columns: 180px 1fr; gap: 20px; align-items: start; }
.about-nav { display: flex; flex-direction: column; gap: 8px; position: sticky; top: 90px; }
.about-nav button { border: 1px solid #cfc9b8; background: transparent; border-radius: 999px; padding: 8px 16px; cursor: pointer; text-align: left; color: #4c5a52; }
.about-nav button[data-active="true"] { background: var(--eco-green, #315f47); border-color: var(--eco-green, #315f47); color: #fff; font-weight: 700; }
.panel { background: var(--paper, #fffdf7); border: 1px solid #ddd6c4; border-radius: 16px; padding: 24px 28px; }
.panel h2 { margin: 22px 0 10px; font-size: 1.08rem; color: var(--eco-green, #315f47); }
.panel h2:first-child { margin-top: 0; }
.panel p, .panel li { line-height: 1.9; color: #4c5a52; }
.panel ul { padding-left: 20px; }
@media (max-width: 700px) {
  .about-layout { grid-template-columns: 1fr; }
  .about-nav { position: static; flex-direction: row; flex-wrap: wrap; }
}
</style>
