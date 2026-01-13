import { z } from 'zod';
import { UUID, Timestamp } from './common';

export const CreateTopicRequest = z.object({
  course_id: UUID,
  title: z.string().min(1).max(200),
  parent_topic_id: UUID.optional(),
});

export const TopicResponse = z.object({
  id: UUID,
  course_id: UUID,
  title: z.string(),
  parent_topic_id: UUID.nullable(),
  created_at: Timestamp,
});

export const ListTopicsQuery = z.object({
  course_id: UUID,
});
