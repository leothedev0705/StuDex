import { z } from 'zod';
import { UUID, Timestamp, DateRangeQuery, PaginationQuery } from './common';

export const SessionStatus = z.enum(['draft', 'active', 'recall_pending', 'completed']);

export const CreateSessionRequest = z.object({
  topic_id: UUID,
  planned_minutes: z.number().int().min(1).max(480).default(25),
  metadata: z.record(z.unknown()).default({}),
});

export const SessionResponse = z.object({
  id: UUID,
  user_id: UUID,
  topic_id: UUID,
  status: SessionStatus,
  planned_minutes: z.number().int(),
  started_at: Timestamp.nullable(),
  ended_at: Timestamp.nullable(),
  completed_at: Timestamp.nullable(),
  metadata: z.record(z.unknown()),
  created_at: Timestamp,
});

export const ListSessionsQuery = DateRangeQuery.merge(PaginationQuery).extend({
  status: SessionStatus.optional(),
  topic_id: UUID.optional(),
});

export const FocusEventRequest = z.object({
  event_type: z.enum(['blur', 'idle', 'app_switch', 'blocked_attempt']),
  payload: z.record(z.unknown()).default({}),
});

export const FocusEventResponse = z.object({
  id: UUID,
  session_id: UUID,
  user_id: UUID,
  event_type: z.string(),
  occurred_at: Timestamp,
  payload: z.record(z.unknown()),
});
