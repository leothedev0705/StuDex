export type SessionStatus = 'draft' | 'active' | 'recall_pending' | 'completed';

export interface User {
  id: string;
  email?: string;
  full_name?: string;
  role: string;
}

export interface StudySession {
  id: string;
  user_id: string;
  topic_id: string;
  status: SessionStatus;
  planned_minutes: number;
  started_at: string | null;
  ended_at: string | null;
  completed_at: string | null;
  metadata: Record<string, unknown>;
  created_at: string;
}

export interface RecallSet {
  id: string;
  session_id: string;
  user_id: string;
  mode: string;
  created_at: string;
}

export interface RecallItem {
  id: string;
  recall_set_id: string;
  kind: string;
  prompt: string;
  expected_answer: string | null;
  rubric: Record<string, unknown>;
  topic_id: string | null;
}

export interface RecallAttempt {
  id: string;
  recall_set_id: string;
  user_id: string;
  answers: Record<string, string>;
  score: number;
  feedback: Record<string, unknown>;
  submitted_at: string;
}
