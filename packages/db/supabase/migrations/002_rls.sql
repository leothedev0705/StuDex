-- Row Level Security Policies
-- Enforce ownership and prevent direct status updates

-- Enable RLS on all tables
ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE courses ENABLE ROW LEVEL SECURITY;
ALTER TABLE topics ENABLE ROW LEVEL SECURITY;
ALTER TABLE study_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE session_materials ENABLE ROW LEVEL SECURITY;
ALTER TABLE focus_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE recall_sets ENABLE ROW LEVEL SECURITY;
ALTER TABLE recall_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE recall_attempts ENABLE ROW LEVEL SECURITY;
ALTER TABLE topic_mastery ENABLE ROW LEVEL SECURITY;
ALTER TABLE blocklists ENABLE ROW LEVEL SECURITY;
ALTER TABLE ai_interactions ENABLE ROW LEVEL SECURITY;

-- Profiles: users can read/update their own profile
CREATE POLICY "profiles_select_own" ON profiles
  FOR SELECT USING (auth.uid() = id);

CREATE POLICY "profiles_update_own" ON profiles
  FOR UPDATE USING (auth.uid() = id);

-- Courses: users can CRUD their own courses
CREATE POLICY "courses_all_own" ON courses
  FOR ALL USING (auth.uid() = user_id);

-- Topics: users can read topics from their courses, create/update/delete in their courses
CREATE POLICY "topics_select_own_courses" ON topics
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM courses
      WHERE courses.id = topics.course_id
      AND courses.user_id = auth.uid()
    )
  );

CREATE POLICY "topics_insert_own_courses" ON topics
  FOR INSERT WITH CHECK (
    EXISTS (
      SELECT 1 FROM courses
      WHERE courses.id = topics.course_id
      AND courses.user_id = auth.uid()
    )
  );

CREATE POLICY "topics_update_own_courses" ON topics
  FOR UPDATE USING (
    EXISTS (
      SELECT 1 FROM courses
      WHERE courses.id = topics.course_id
      AND courses.user_id = auth.uid()
    )
  );

CREATE POLICY "topics_delete_own_courses" ON topics
  FOR DELETE USING (
    EXISTS (
      SELECT 1 FROM courses
      WHERE courses.id = topics.course_id
      AND courses.user_id = auth.uid()
    )
  );

-- Study Sessions: users can CRUD their own sessions
-- BUT: status updates are blocked except via RPC (enforced by trigger)
CREATE POLICY "sessions_select_own" ON study_sessions
  FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY "sessions_insert_own" ON study_sessions
  FOR INSERT WITH CHECK (auth.uid() = user_id);

-- Allow updates to own sessions (status changes blocked by trigger)
CREATE POLICY "sessions_update_own" ON study_sessions
  FOR UPDATE USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "sessions_delete_own" ON study_sessions
  FOR DELETE USING (auth.uid() = user_id);

-- Session Materials: access via parent session ownership
CREATE POLICY "materials_all_via_session" ON session_materials
  FOR ALL USING (
    EXISTS (
      SELECT 1 FROM study_sessions
      WHERE study_sessions.id = session_materials.session_id
      AND study_sessions.user_id = auth.uid()
    )
  );

-- Focus Events: access via parent session ownership
CREATE POLICY "focus_events_all_via_session" ON focus_events
  FOR ALL USING (
    EXISTS (
      SELECT 1 FROM study_sessions
      WHERE study_sessions.id = focus_events.session_id
      AND study_sessions.user_id = auth.uid()
    )
  );

-- Recall Sets: users can CRUD their own
CREATE POLICY "recall_sets_all_own" ON recall_sets
  FOR ALL USING (auth.uid() = user_id);

-- Recall Items: access via parent recall_set ownership
CREATE POLICY "recall_items_all_via_set" ON recall_items
  FOR ALL USING (
    EXISTS (
      SELECT 1 FROM recall_sets
      WHERE recall_sets.id = recall_items.recall_set_id
      AND recall_sets.user_id = auth.uid()
    )
  );

-- Recall Attempts: users can CRUD their own
CREATE POLICY "recall_attempts_all_own" ON recall_attempts
  FOR ALL USING (auth.uid() = user_id);

-- Topic Mastery: users can read/update their own (updates via RPC only in practice)
CREATE POLICY "mastery_select_own" ON topic_mastery
  FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY "mastery_upsert_own" ON topic_mastery
  FOR ALL USING (auth.uid() = user_id);

-- Blocklists: users can CRUD their own
CREATE POLICY "blocklists_all_own" ON blocklists
  FOR ALL USING (auth.uid() = user_id);

-- AI Interactions: users can CRUD their own
CREATE POLICY "ai_interactions_all_own" ON ai_interactions
  FOR ALL USING (auth.uid() = user_id);
