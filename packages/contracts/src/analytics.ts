import { z } from 'zod';
import { UUID } from './common';

export const MasteryResponse = z.object({
  topic_id: UUID,
  topic_title: z.string(),
  strength_score: z.number().min(0).max(100),
  last_tested_at: z.string().datetime().nullable(),
  next_review_at: z.string().datetime().nullable(),
});

export const StreakResponse = z.object({
  current_streak: z.number().int().min(0),
  longest_streak: z.number().int().min(0),
  last_session_date: z.string().datetime().nullable(),
});
