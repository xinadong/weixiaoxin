import { z } from 'zod'
import {
  DESIGN_CATEGORIES,
  REACTION_TYPES,
  SUBMISSION_STATUSES,
  TRANSFORMATION_STATUSES,
} from '../../shared/contracts'

const text = (max: number) => z.string().trim().min(1).max(max)

export const guideQuestionSchema = z.object({ question: text(200) })

export const polishSchema = z.object({
  title: z.string().trim().max(80).default(''),
  description: text(1200),
  category: z.enum(DESIGN_CATEGORIES).optional(),
})

export const submissionSchema = z.object({
  title: text(80),
  category: z.enum(DESIGN_CATEGORIES),
  description: text(1200),
  imageKeys: z.array(text(300)).min(1).max(3),
  colors: z.array(text(30)).max(5).default([]),
  styles: z.array(text(30)).max(5).default([]),
  scenes: z.array(text(40)).min(1).max(5),
  authorizationConfirmed: z.literal(true),
})

export const moderationSchema = z.object({
  status: z.enum(SUBMISSION_STATUSES).refine((value) => ['approved', 'rejected', 'offline', 'pending'].includes(value)),
  note: z.string().trim().max(500).optional(),
})

export const reactionSchema = z.object({ type: z.enum(REACTION_TYPES) })

export const feedbackSchema = z.object({
  content: text(800),
  transformationStatus: z.enum(TRANSFORMATION_STATUSES),
  collectedOffline: z.boolean().default(false),
})

export const trendReviewSchema = z.object({ action: z.enum(['review', 'publish']) })
