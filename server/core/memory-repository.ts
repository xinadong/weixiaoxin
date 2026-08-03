import type {
  InheritorFeedback,
  KnowledgeCard,
  Story,
  Submission,
  TrendSnapshot,
  UserRecord,
} from '../../shared/contracts'
import type { AuditEntry, ReactionRecord, Repository } from './repository'

export class MemoryRepository implements Repository {
  stories: Story[] = []
  knowledge: KnowledgeCard[] = []
  users: UserRecord[] = []
  submissions: Submission[] = []
  reactions: ReactionRecord[] = []
  feedback: InheritorFeedback[] = []
  trends: TrendSnapshot[] = []
  audits: AuditEntry[] = []

  constructor(seed?: Partial<MemoryRepository>) {
    Object.assign(this, seed)
  }

  async listStories() { return this.stories.filter((item) => item.published) }
  async getStory(value: string) { return this.stories.find((item) => item.id === value || item.slug === value) }
  async searchKnowledge(tokens: string[]) {
    const normalized = tokens.map((item) => item.toLowerCase())
    return this.knowledge.filter((card) =>
      card.reviewStatus === 'verified' && card.keywords.some((keyword) => normalized.some((token) => keyword.includes(token) || token.includes(keyword))),
    ).slice(0, 5)
  }
  async getUser(id: string) { return this.users.find((item) => item.id === id) }
  async saveUser(user: UserRecord) {
    const index = this.users.findIndex((item) => item.id === user.id)
    if (index >= 0) this.users[index] = user
    else this.users.push(user)
  }
  async createSubmission(value: Submission) { this.submissions.push(value) }
  async getSubmission(id: string) { return this.submissions.find((item) => item.id === id) }
  async listSubmissionsByOwner(ownerId: string) { return this.submissions.filter((item) => item.ownerId === ownerId) }
  async listApprovedSubmissions() { return this.submissions.filter((item) => item.status === 'approved') }
  async updateSubmission(id: string, patch: Partial<Submission>) {
    const item = await this.getSubmission(id)
    if (!item) throw new Error('submission not found')
    Object.assign(item, patch)
    return item
  }
  async createReaction(value: ReactionRecord) { this.reactions.push(value) }
  async hasReaction(userId: string, submissionId: string, type: ReactionRecord['type']) {
    return this.reactions.some((item) => item.userId === userId && item.submissionId === submissionId && item.type === type)
  }
  async listReactions() { return this.reactions }
  async createFeedback(value: InheritorFeedback) { this.feedback.push(value) }
  async saveTrend(value: TrendSnapshot) { this.trends.push(value) }
  async getTrend(id: string) { return this.trends.find((item) => item.id === id) }
  async updateTrend(id: string, patch: Partial<TrendSnapshot>) {
    const item = await this.getTrend(id)
    if (!item) throw new Error('trend not found')
    Object.assign(item, patch)
    return item
  }
  async appendAudit(value: AuditEntry) { this.audits.push(value) }
}
