import { z } from 'zod';
import { UUID, Timestamp } from './common';

export const CreateBlocklistRequest = z.object({
  pattern: z.string().min(1),
  type: z.enum(['domain', 'app', 'keyword']),
});

export const BlocklistResponse = z.object({
  id: UUID,
  user_id: UUID,
  pattern: z.string(),
  type: z.string(),
  is_active: z.boolean(),
  created_at: Timestamp,
});

export const UpdateBlocklistRequest = z.object({
  is_active: z.boolean().optional(),
  pattern: z.string().min(1).optional(),
});
