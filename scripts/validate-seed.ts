import { readFile } from 'node:fs/promises'
import { z } from 'zod'

const source = z.object({ title: z.string().min(1), locator: z.string().optional(), reviewer: z.string().optional() })
const story = z.object({
  id: z.string(), slug: z.string(), title: z.string(), summary: z.string(), body: z.string(), chapter: z.number().int().min(1).max(6),
  imageIds: z.array(z.string()), sources: z.array(source).min(1), reviewStatus: z.enum(['unverified', 'verified']), published: z.boolean(),
  createdAt: z.string().datetime(), updatedAt: z.string().datetime(),
})
const knowledgeTuple = z.tuple([z.string(), z.string(), z.array(z.string()).min(1), z.array(z.string()).min(1)])
const submission = z.object({
  id: z.string(), ownerId: z.string(), title: z.string(), category: z.enum(['shape', 'pattern', 'ip', 'daily_item', 'gift']), description: z.string(),
  imageKeys: z.array(z.string()).min(1).max(3), colors: z.array(z.string()), styles: z.array(z.string()), scenes: z.array(z.string()).min(1),
  authorizationConfirmed: z.literal(true), status: z.enum(['draft', 'pending', 'approved', 'rejected', 'offline']),
  transformationStatus: z.enum(['none', 'followed', 'revise_requested', 'prototyping', 'transformed']), createdAt: z.string().datetime(), updatedAt: z.string().datetime(),
})

const stories = z.array(story).min(6).parse(JSON.parse(await readFile(new URL('../content/mock/stories.json', import.meta.url), 'utf8')))
const cards = z.array(knowledgeTuple).min(20).parse(JSON.parse(await readFile(new URL('../content/mock/knowledge-cards.json', import.meta.url), 'utf8')))
const submissions = z.array(submission).min(3).parse(JSON.parse(await readFile(new URL('../content/mock/submissions.json', import.meta.url), 'utf8')))

const unique = (items: string[]) => new Set(items).size === items.length
if (!unique(stories.map((item) => item.id)) || !unique(stories.map((item) => item.slug))) throw new Error('故事ID或slug重复')
if (!unique(cards.map((item) => item[0]))) throw new Error('知识卡ID重复')
if (!unique(submissions.map((item) => item.id))) throw new Error('模拟投稿ID重复')
console.log(`模拟数据有效：${stories.length}篇故事，${cards.length}条知识卡，${submissions.length}份投稿。所有文化内容默认待复核。`)
