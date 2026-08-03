import type {
  InheritorFeedback,
  KnowledgeCard,
  ReactionType,
  Story,
  Submission,
  TrendSnapshot,
  UserRecord,
} from '../../shared/contracts'

export interface AuditEntry {
  id: string
  actorId: string
  action: string
  resourceType: string
  resourceId: string
  metadata: Record<string, unknown>
  requestId: string
  createdAt: string
}

export interface ReactionRecord {
  id: string
  userId: string
  submissionId: string
  type: ReactionType
  createdAt: string
}

export interface Repository {
  listStories(): Promise<Story[]>
  getStory(idOrSlug: string): Promise<Story | undefined>
  searchKnowledge(tokens: string[]): Promise<KnowledgeCard[]>
  getUser(id: string): Promise<UserRecord | undefined>
  saveUser(user: UserRecord): Promise<void>
  createSubmission(submission: Submission): Promise<void>
  getSubmission(id: string): Promise<Submission | undefined>
  listSubmissionsByOwner(ownerId: string): Promise<Submission[]>
  listApprovedSubmissions(): Promise<Submission[]>
  updateSubmission(id: string, patch: Partial<Submission>): Promise<Submission>
  createReaction(reaction: ReactionRecord): Promise<void>
  hasReaction(userId: string, submissionId: string, type: ReactionType): Promise<boolean>
  listReactions(): Promise<ReactionRecord[]>
  createFeedback(feedback: InheritorFeedback): Promise<void>
  saveTrend(snapshot: TrendSnapshot): Promise<void>
  getTrend(id: string): Promise<TrendSnapshot | undefined>
  updateTrend(id: string, patch: Partial<TrendSnapshot>): Promise<TrendSnapshot>
  appendAudit(entry: AuditEntry): Promise<void>
}
