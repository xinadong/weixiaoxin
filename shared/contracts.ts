export const USER_ROLES = ['youth', 'inheritor', 'admin'] as const
export type UserRole = (typeof USER_ROLES)[number]

export const SUBMISSION_STATUSES = ['draft', 'pending', 'approved', 'rejected', 'offline'] as const
export type SubmissionStatus = (typeof SUBMISSION_STATUSES)[number]

export const TRANSFORMATION_STATUSES = [
  'none',
  'followed',
  'revise_requested',
  'prototyping',
  'transformed',
] as const
export type TransformationStatus = (typeof TRANSFORMATION_STATUSES)[number]

export const REVIEW_STATUSES = ['unverified', 'verified'] as const
export type ReviewStatus = (typeof REVIEW_STATUSES)[number]

export const TREND_STATUSES = ['generated', 'reviewed', 'published'] as const
export type TrendStatus = (typeof TREND_STATUSES)[number]

export const REACTION_TYPES = ['want_it', 'innovative', 'daily_use'] as const
export type ReactionType = (typeof REACTION_TYPES)[number]

export const DESIGN_CATEGORIES = ['shape', 'pattern', 'ip', 'daily_item', 'gift'] as const
export type DesignCategory = (typeof DESIGN_CATEGORIES)[number]

export interface ApiResponse<T> {
  code: string
  message: string
  data: T
  requestId: string
}

export interface UserRecord {
  id: string
  email?: string
  role: UserRole
  displayName?: string
  ageGroup?: string
  preferences?: string[]
  createdAt: string
  updatedAt: string
}

export interface Story {
  id: string
  slug: string
  title: string
  summary: string
  body: string
  chapter: number
  coverUrl?: string
  imageIds: string[]
  sources: SourceRef[]
  reviewStatus: ReviewStatus
  published: boolean
  createdAt: string
  updatedAt: string
}

export interface SourceRef {
  title: string
  locator?: string
  url?: string
  reviewer?: string
}

export interface KnowledgeCard {
  id: string
  question: string
  facts: string[]
  keywords: string[]
  sources: SourceRef[]
  reviewer: string
  reviewStatus: ReviewStatus
  updatedAt: string
}

export interface Submission {
  id: string
  ownerId: string
  title: string
  category: DesignCategory
  description: string
  imageKeys: string[]
  imageUrls?: string[]
  colors: string[]
  styles: string[]
  scenes: string[]
  authorizationConfirmed: boolean
  status: SubmissionStatus
  moderationNote?: string
  transformationStatus: TransformationStatus
  createdAt: string
  updatedAt: string
}

export interface InheritorFeedback {
  id: string
  submissionId: string
  actorId: string
  actorRole: 'inheritor' | 'admin'
  content: string
  collectedOffline: boolean
  displayAttribution?: string
  transformationStatus: TransformationStatus
  createdAt: string
}

export interface TrendAggregate {
  sampleSize: number
  reactionCount: number
  categories: Record<string, number>
  colors: Record<string, number>
  styles: Record<string, number>
  scenes: Record<string, number>
}

export interface TrendSnapshot {
  id: string
  aggregate: TrendAggregate
  summary: string
  status: TrendStatus
  generatedBy: string
  reviewedBy?: string
  createdAt: string
  updatedAt: string
}

export interface AuthContext {
  userId?: string
  email?: string
  role?: UserRole
}

export interface FunctionEvent {
  method: string
  path: string
  body?: unknown
  query?: Record<string, string | undefined>
  headers?: Record<string, string | undefined>
  auth?: AuthContext
}
