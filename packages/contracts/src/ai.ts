import { z } from 'zod';
import { UUID, Timestamp } from './common';

export const ClarifyRequest = z.object({
  session_id: UUID.optional(),
  question: z.string().min(1),
  context: z.record(z.unknown()).optional(),
});

export const ClarifyResponse = z.object({
  answer: z.string(),
  interaction_id: UUID,
});

export const AIInteractionResponse = z.object({
  id: UUID,
  user_id: UUID,
  session_id: UUID.nullable(),
  kind: z.enum(['clarify', 'generate_question', 'validate_answer', 'explain']),
  input: z.record(z.unknown()),
  output: z.record(z.unknown()),
  created_at: Timestamp,
});

export const ListAIInteractionsQuery = z.object({
  session_id: UUID.optional(),
  limit: z.coerce.number().int().min(1).max(100).default(20).optional(),
});
