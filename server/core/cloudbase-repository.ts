import type cloudbase from '@cloudbase/node-sdk'
import type {
  InheritorFeedback,
  KnowledgeCard,
  Story,
  Submission,
  TrendSnapshot,
  UserRecord,
} from '../../shared/contracts'
import type { AuditEntry, ReactionRecord, Repository } from './repository'

type Database = ReturnType<ReturnType<typeof cloudbase.init>['database']>

function unwrapOne<T>(result: { data?: T[] | T }): T | undefined {
  if (Array.isArray(result.data)) return result.data[0]
  return result.data
}

export class CloudBaseRepository implements Repository {
  constructor(private readonly db: Database) {}

  async listStories() {
    const result = await this.db.collection('stories').where({ published: true }).orderBy('chapter', 'asc').get()
    return (result.data ?? []) as unknown as Story[]
  }
  async getStory(value: string) {
    const direct = await this.db.collection('stories').doc(value).get().catch(() => ({ data: [] }))
    const found = unwrapOne<Story>(direct as never)
    if (found) return found
    const bySlug = await this.db.collection('stories').where({ slug: value, published: true }).limit(1).get()
    return unwrapOne<Story>(bySlug as never)
  }
  async searchKnowledge(tokens: string[]) {
    if (!tokens.length) return []
    const result = await this.db.collection('knowledge_cards').where({ reviewStatus: 'verified' }).limit(100).get()
    const cards = (result.data ?? []) as unknown as KnowledgeCard[]
    return cards.filter((card) => card.keywords.some((keyword) => tokens.some((token) => keyword.includes(token) || token.includes(keyword)))).slice(0, 5)
  }
  async getUser(id: string) {
    const result = await this.db.collection('users').doc(id).get().catch(() => ({ data: [] }))
    return unwrapOne<UserRecord>(result as never)
  }
  async saveUser(user: UserRecord) { await this.db.collection('users').doc(user.id).set(user as never) }
  async createSubmission(value: Submission) { await this.db.collection('submissions').doc(value.id).set(value as never) }
  async getSubmission(id: string) {
    const result = await this.db.collection('submissions').doc(id).get().catch(() => ({ data: [] }))
    return unwrapOne<Submission>(result as never)
  }
  async listSubmissionsByOwner(ownerId: string) {
    const result = await this.db.collection('submissions').where({ ownerId }).orderBy('createdAt', 'desc').get()
    return (result.data ?? []) as unknown as Submission[]
  }
  async listApprovedSubmissions() {
    const result = await this.db.collection('submissions').where({ status: 'approved' }).orderBy('createdAt', 'desc').get()
    return (result.data ?? []) as unknown as Submission[]
  }
  async updateSubmission(id: string, patch: Partial<Submission>) {
    await this.db.collection('submissions').doc(id).update(patch as never)
    const item = await this.getSubmission(id)
    if (!item) throw new Error('submission not found after update')
    return item
  }
  async createReaction(value: ReactionRecord) {
    await this.db.collection('reactions').doc(value.id).set(value as never)
  }
  async hasReaction(userId: string, submissionId: string, type: ReactionRecord['type']) {
    const result = await this.db.collection('reactions').where({ userId, submissionId, type }).limit(1).get()
    return Boolean(result.data?.length)
  }
  async listReactions() {
    const result = await this.db.collection('reactions').limit(1000).get()
    return (result.data ?? []) as unknown as ReactionRecord[]
  }
  async createFeedback(value: InheritorFeedback) { await this.db.collection('inheritor_feedback').doc(value.id).set(value as never) }
  async saveTrend(value: TrendSnapshot) { await this.db.collection('trend_snapshots').doc(value.id).set(value as never) }
  async getTrend(id: string) {
    const result = await this.db.collection('trend_snapshots').doc(id).get().catch(() => ({ data: [] }))
    return unwrapOne<TrendSnapshot>(result as never)
  }
  async updateTrend(id: string, patch: Partial<TrendSnapshot>) {
    await this.db.collection('trend_snapshots').doc(id).update(patch as never)
    const item = await this.getTrend(id)
    if (!item) throw new Error('trend not found after update')
    return item
  }
  async appendAudit(value: AuditEntry) { await this.db.collection('audit_logs').doc(value.id).set(value as never) }
}
