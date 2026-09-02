import type { KnowledgeCard, SourceRef, TrendAggregate } from '../../shared/contracts'

export interface GuideAnswer {
  answer: string
  sources: SourceRef[]
  reviewStatus: 'verified' | 'unverified'
  degraded: boolean
}

export interface PolishSuggestion {
  title: string
  description: string
  tags: string[]
  missingFields: string[]
  degraded: boolean
}

export interface AiGateway {
  answer(question: string, cards: KnowledgeCard[]): Promise<GuideAnswer>
  polish(input: { title: string; description: string; category?: string }): Promise<PolishSuggestion>
  summarizeTrend(aggregate: TrendAggregate): Promise<{ summary: string; degraded: boolean }>
}

const FIXED_TAGS = ['自然质朴', '现代简约', '传统纹样', '生态环保', '家居生活', '文创礼品', '青年潮流', '实用设计']

function fallbackAnswer(cards: KnowledgeCard[]): GuideAnswer {
  return {
    answer: cards.flatMap((card) => card.facts).slice(0, 3).join('；'),
    sources: cards.flatMap((card) => card.sources),
    reviewStatus: 'verified',
    degraded: true,
  }
}

export class DeepSeekGateway implements AiGateway {
  constructor(
    private readonly apiKey = process.env.DEEPSEEK_API_KEY,
    private readonly baseUrl = process.env.DEEPSEEK_BASE_URL ?? 'https://api.deepseek.com',
    private readonly model = process.env.DEEPSEEK_MODEL ?? 'deepseek-v4-flash',
  ) {}

  private async chat(system: string, user: string): Promise<string> {
    if (!this.apiKey) throw new Error('DeepSeek is not configured')
    const controller = new AbortController()
    const timeout = setTimeout(() => controller.abort(), 12_000)
    try {
      const response = await fetch(`${this.baseUrl.replace(/\/$/, '')}/chat/completions`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', authorization: `Bearer ${this.apiKey}` },
        body: JSON.stringify({ model: this.model, temperature: 0.2, messages: [{ role: 'system', content: system }, { role: 'user', content: user }] }),
        signal: controller.signal,
      })
      if (!response.ok) throw new Error(`DeepSeek HTTP ${response.status}`)
      const payload = await response.json() as { choices?: Array<{ message?: { content?: string } }> }
      const usage = (payload as { usage?: { prompt_tokens?: number; completion_tokens?: number; total_tokens?: number } }).usage
      console.info(JSON.stringify({ type: 'ai_usage', model: this.model, ...usage }))
      const content = payload.choices?.[0]?.message?.content?.trim()
      if (!content) throw new Error('DeepSeek returned empty content')
      return content
    } finally {
      clearTimeout(timeout)
    }
  }

  async answer(
  question: string,
  cards: KnowledgeCard[],
): Promise<GuideAnswer> {
  if (!cards.length) {
    const fallback: GuideAnswer = {
      answer: '大模型暂时无法回答，请稍后重试。',
      sources: [],
      reviewStatus: 'unverified',
      degraded: true,
    }

    try {
      const answer = await this.chat(
        [
          '你是盘锦苇艺导览员“苇小芯”。',
          '当前没有可引用的已复核项目资料，可以基于一般常识回答。',
          '不得虚构非遗级别、传承谱系、历史年份、人物经历或产业数据。',
          '涉及盘锦当地事实、具体工艺参数或历史结论时，必须提醒用户进一步核实。',
          '使用120字以内简体中文回答，不输出Markdown。',
        ].join(''),
        `问题：${question}`,
      )

      return {
        answer: `AI通识回答（未经项目资料核验）：${answer}`,
        sources: [],
        reviewStatus: 'unverified',
        degraded: true,
      }
    } catch {
      return fallback
    }
  }

  const fallback = fallbackAnswer(cards)

  try {
    const evidence = cards
      .map(
        (card, index) =>
          `[资料${index + 1}] ${card.facts.join('；')}`,
      )
      .join('\n')

    const answer = await this.chat(
      '你是盘锦苇艺导览员苇小芯。只能根据给定资料回答；不得补充非遗级别、传承谱系、历史年份或产业数据；资料不足时明确说不知道。用120字以内简体中文回答，不输出Markdown。',
      `问题：${question}\n已复核资料：\n${evidence}`,
    )

    return {
      ...fallback,
      answer,
      degraded: false,
    }
  } catch {
    return fallback
  }
}

  async polish(input: { title: string; description: string; category?: string }): Promise<PolishSuggestion> {
    const fallback: PolishSuggestion = {
      title: input.title || '我的苇艺创意',
      description: input.description,
      tags: FIXED_TAGS.filter((tag) => input.description.includes(tag.slice(0, 2))).slice(0, 4),
      missingFields: input.description.length < 40 ? ['建议补充使用场景和与苇艺的联系'] : [],
      degraded: true,
    }
    try {
      const raw = await this.chat(
        `你是创意提案编辑。保持作者原意，不添加无法确认的文化事实。只能从标签库选择标签：${FIXED_TAGS.join('、')}。只返回JSON：{"title":"","description":"","tags":[],"missingFields":[]}。`,
        JSON.stringify(input),
      )
      const parsed = JSON.parse(raw.replace(/^```json\s*|\s*```$/g, '')) as Omit<PolishSuggestion, 'degraded'>
      return {
        title: String(parsed.title).slice(0, 80),
        description: String(parsed.description).slice(0, 1200),
        tags: (parsed.tags ?? []).filter((tag) => FIXED_TAGS.includes(tag)).slice(0, 5),
        missingFields: (parsed.missingFields ?? []).map(String).slice(0, 5),
        degraded: false,
      }
    } catch {
      return fallback
    }
  }

  async summarizeTrend(aggregate: TrendAggregate) {
    const fallback = `本期汇总${aggregate.sampleSize}份已审核创意和${aggregate.reactionCount}次结构化反馈。趋势内容需结合样本量人工复核后发布。`
    try {
      const summary = await this.chat(
        '你是青年审美趋势分析助手。只能解释给定匿名聚合数字，不推断个人信息，不夸大样本代表性。输出180字以内简体中文，不输出Markdown。',
        JSON.stringify(aggregate),
      )
      return { summary, degraded: false }
    } catch {
      return { summary: fallback, degraded: true }
    }
  }
}
