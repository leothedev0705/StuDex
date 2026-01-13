import { z } from 'zod';
import { UUID, Timestamp } from './common';

export const GenerateRecallRequest = z.object({
  item_count: z.number().int().min(1).max(20).default(7).optional(),
  mode: z.enum(['end_of_session', 'spaced_review', 'ad_hoc']).default('end_of_session').optional(),
});

export const RecallSetResponse = z.object({
  id: UUID,
  session_id: UUID,
  user_id: UUID,
  mode: z.string(),
  created_at: Timestamp,
});

export const RecallItemResponse = z.object({
  id: UUID,
  recall_set_id: UUID,
  kind: z.enum(['question', 'definition', 'concept', 'problem']),
  prompt: z.string(),
  expected_answer: z.string().nullable(),
  rubric: z.record(z.unknown()),
  topic_id: UUID.nullable(),
});

export const SubmitAttemptRequest = z.object({
  answers: z.record(z.string()), // item_id -> answer
});

export const RecallAttemptResponse = z.object({
  id: UUID,
  recall_set_id: UUID,
  user_id: UUID,
  answers: z.record(z.string()),
  score: z.number().min(0).max(100),
  feedback: z.record(z.unknown()),
  submitted_at: Timestamp,
});

export const RecallResultsResponse = z.object({
  attempt: RecallAttemptResponse,
  items: z.array(RecallItemResponse),
});
