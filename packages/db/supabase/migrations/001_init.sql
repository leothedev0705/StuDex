-- StuDex Database Schema
-- Enforces mandatory recall before session completion

-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- Profiles table (1:1 with auth.users)
CREATE TABLE profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name TEXT,
  role TEXT NOT NULL DEFAULT 'student',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Courses table
CREATE TABLE courses (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_courses_user_id ON courses(user_id);

-- Topics table (hierarchical)
CREATE TABLE topics (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  course_id UUID NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  parent_topic_id UUID REFERENCES topics(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_topics_course_id ON topics(course_id);
CREATE INDEX idx_topics_parent ON topics(parent_topic_id);

-- Study Sessions table (state machine: draft -> active -> recall_pending -> completed)
CREATE TABLE study_sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  topic_id UUID NOT NULL REFERENCES topics(id) ON DELETE RESTRICT,
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'active', 'recall_pending', 'completed')),
  planned_minutes INTEGER NOT NULL DEFAULT 25,
  started_at TIMESTAMPTZ,
  ended_at TIMESTAMPTZ,
  completed_at TIMESTAMPTZ,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_sessions_user_created ON study_sessions(user_id, created_at DESC);
CREATE INDEX idx_sessions_topic_created ON study_sessions(topic_id, created_at DESC);
CREATE INDEX idx_sessions_user_status ON study_sessions(user_id, status);

-- Session Materials table
CREATE TABLE session_materials (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id UUID NOT NULL REFERENCES study_sessions(id) ON DELETE CASCADE,
  type TEXT NOT NULL,
  source_ref TEXT NOT NULL,
  extracted_text TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_materials_session_id ON session_materials(session_id);

-- Focus Events table (append-only)
CREATE TABLE focus_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id UUID NOT NULL REFERENCES study_sessions(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  event_type TEXT NOT NULL CHECK (event_type IN ('blur', 'idle', 'app_switch', 'blocked_attempt')),
  occurred_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  payload JSONB NOT NULL DEFAULT '{}'::jsonb
);

CREATE INDEX idx_focus_events_session ON focus_events(session_id, occurred_at);
CREATE INDEX idx_focus_events_user ON focus_events(user_id, occurred_at);

-- Recall Sets table
CREATE TABLE recall_sets (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id UUID NOT NULL REFERENCES study_sessions(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  mode TEXT NOT NULL CHECK (mode IN ('end_of_session', 'spaced_review', 'ad_hoc')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(session_id, mode)
);

CREATE INDEX idx_recall_sets_session ON recall_sets(session_id);
CREATE INDEX idx_recall_sets_user ON recall_sets(user_id, created_at DESC);

-- Recall Items table
CREATE TABLE recall_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  recall_set_id UUID NOT NULL REFERENCES recall_sets(id) ON DELETE CASCADE,
  kind TEXT NOT NULL CHECK (kind IN ('question', 'definition', 'concept', 'problem')),
  prompt TEXT NOT NULL,
  expected_answer TEXT,
  rubric JSONB NOT NULL DEFAULT '{}'::jsonb,
  topic_id UUID REFERENCES topics(id) ON DELETE SET NULL
);

CREATE INDEX idx_recall_items_set ON recall_items(recall_set_id);

-- Recall Attempts table
CREATE TABLE recall_attempts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  recall_set_id UUID NOT NULL REFERENCES recall_sets(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  answers JSONB NOT NULL,
  score NUMERIC(5,2) NOT NULL DEFAULT 0 CHECK (score >= 0 AND score <= 100),
  feedback JSONB NOT NULL DEFAULT '{}'::jsonb,
  submitted_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_recall_attempts_set ON recall_attempts(recall_set_id, submitted_at DESC);
CREATE INDEX idx_recall_attempts_user ON recall_attempts(user_id, submitted_at DESC);

-- Topic Mastery table
CREATE TABLE topic_mastery (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  topic_id UUID NOT NULL REFERENCES topics(id) ON DELETE CASCADE,
  strength_score NUMERIC(5,2) NOT NULL DEFAULT 0 CHECK (strength_score >= 0 AND strength_score <= 100),
  last_tested_at TIMESTAMPTZ,
  next_review_at TIMESTAMPTZ,
  UNIQUE(user_id, topic_id)
);

CREATE INDEX idx_mastery_user_strength ON topic_mastery(user_id, strength_score);
CREATE INDEX idx_mastery_next_review ON topic_mastery(next_review_at) WHERE next_review_at IS NOT NULL;

-- Blocklists table
CREATE TABLE blocklists (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  pattern TEXT NOT NULL,
  type TEXT NOT NULL CHECK (type IN ('domain', 'app', 'keyword')),
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_blocklists_user_active ON blocklists(user_id, is_active);

-- AI Interactions table
CREATE TABLE ai_interactions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  session_id UUID REFERENCES study_sessions(id) ON DELETE SET NULL,
  kind TEXT NOT NULL CHECK (kind IN ('clarify', 'generate_question', 'validate_answer', 'explain')),
  input JSONB NOT NULL DEFAULT '{}'::jsonb,
  output JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_ai_user_created ON ai_interactions(user_id, created_at DESC);
CREATE INDEX idx_ai_session_created ON ai_interactions(session_id, created_at DESC) WHERE session_id IS NOT NULL;
