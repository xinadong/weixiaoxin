// 成员B负责的投稿分类与固定标签库（依据产品方案第五节"运营规则和授权"）。
// 标签库为封闭集合：投稿端只能从这里选择，便于趋势统计聚合。
import type { DesignCategory, ReactionType, SubmissionStatus, TransformationStatus } from '@shared/contracts'

export interface CategoryMeta {
  value: DesignCategory
  label: string
  hint: string
}

export const CATEGORY_OPTIONS: CategoryMeta[] = [
  { value: 'shape', label: '造型设计', hint: '器物、家具、装置等立体造型构想' },
  { value: 'pattern', label: '图案纹样', hint: '基于苇编肌理、湿地意象的平面纹样' },
  { value: 'ip', label: 'IP形象', hint: '苇小芯伙伴形象、表情、衍生角色' },
  { value: 'daily_item', label: '日常用品', hint: '灯、收纳、文具等生活场景用品' },
  { value: 'gift', label: '文创礼品', hint: '伴手礼、包装、节庆文创' },
]

export const CATEGORY_LABELS: Record<DesignCategory, string> = CATEGORY_OPTIONS.reduce(
  (result, item) => ({ ...result, [item.value]: item.label }),
  {} as Record<DesignCategory, string>,
)

// 固定颜色标签：与盘锦苇艺材料与湿地色系对应。
export const COLOR_TAGS = ['原色', '芦苇金', '湿地蓝', '生态绿', '暖棕', '米白', '炭灰', '渐变色']

// 固定风格标签。
export const STYLE_TAGS = ['自然质朴', '现代简约', '青年潮流', '国风传统', '手作温度', '艺术装置', '极简治愈']

// 固定使用场景标签。
export const SCENE_TAGS = ['家居生活', '学习阅读', '社交传播', '文创礼品', '展览陈设', '随身携带', '节庆礼品']

export const REACTION_META: Array<{ value: ReactionType; label: string; description: string; emoji: string }> = [
  { value: 'want_it', label: '想拥有', description: '希望这件设计真的被做出来', emoji: '💜' },
  { value: 'innovative', label: '很有新意', description: '创意角度让人眼前一亮', emoji: '✨' },
  { value: 'daily_use', label: '适合日常', description: '能融入日常生活的实用设计', emoji: '🌾' },
]

export const SUBMISSION_STATUS_META: Record<SubmissionStatus, { label: string; tone: string }> = {
  draft: { label: '草稿', tone: 'neutral' },
  pending: { label: '待审核', tone: 'warn' },
  approved: { label: '已公开', tone: 'ok' },
  rejected: { label: '未通过', tone: 'bad' },
  offline: { label: '已下架', tone: 'neutral' },
}

export const TRANSFORMATION_STATUS_META: Record<TransformationStatus, { label: string; tone: string }> = {
  none: { label: '暂无传承人反馈', tone: 'neutral' },
  followed: { label: '传承人关注', tone: 'info' },
  revise_requested: { label: '建议修改', tone: 'warn' },
  prototyping: { label: '准备打样', tone: 'info' },
  transformed: { label: '已经转化', tone: 'ok' },
}

export const MODERATION_ACTIONS = [
  { status: 'approved' as const, label: '通过并公开', tone: 'ok' },
  { status: 'rejected' as const, label: '驳回', tone: 'bad' },
  { status: 'offline' as const, label: '下架', tone: 'neutral' },
  { status: 'pending' as const, label: '恢复待审', tone: 'warn' },
]

export function formatDate(value: string) {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return value
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
}
