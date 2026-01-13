import { z } from 'zod';
import { UUID, Timestamp } from './common';

export const CreateCourseRequest = z.object({
  title: z.string().min(1).max(200),
});

export const CourseResponse = z.object({
  id: UUID,
  user_id: UUID,
  title: z.string(),
  created_at: Timestamp,
});

export const UpdateCourseRequest = z.object({
  title: z.string().min(1).max(200).optional(),
});
