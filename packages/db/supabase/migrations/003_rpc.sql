-- RPC Functions for Session State Machine
-- These functions enforce state transitions and mandatory recall gate

-- Trigger to prevent direct status updates (only RPC functions can update status)
CREATE OR REPLACE FUNCTION prevent_direct_status_update()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  -- Allow status updates only if called from RPC context
  -- RPC functions use SECURITY DEFINER, so we check if current_user is a superuser
  -- or if the status change is part of a valid transition
  -- For now, we'll use a simpler approach: check if status actually changed
  IF OLD.status IS DISTINCT FROM NEW.status THEN
    -- Check if this is being called from an RPC function
    -- RPC functions will set a session variable
    IF current_setting('app.allow_status_update', true) = 'true' THEN
      RETURN NEW;
    END IF;
    
    -- Block direct status updates
    RAISE EXCEPTION 'Direct status updates are not allowed. Use RPC functions: start_session, end_session, or complete_session';
  END IF;
  
  RETURN NEW;
END;
$$;

CREATE TRIGGER prevent_direct_status_update_trigger
  BEFORE UPDATE ON study_sessions
  FOR EACH ROW
  EXECUTE FUNCTION prevent_direct_status_update();

-- Function: start_session
-- Transitions: draft -> active
CREATE OR REPLACE FUNCTION start_session(p_session_id UUID)
RETURNS study_sessions
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_session study_sessions;
BEGIN
  -- Validate ownership
  SELECT * INTO v_session
  FROM study_sessions
  WHERE id = p_session_id AND user_id = auth.uid();

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Session not found or access denied';
  END IF;

  -- Validate state: must be 'draft'
  IF v_session.status != 'draft' THEN
    RAISE EXCEPTION 'SESSION_INVALID_STATE: Cannot start session. Current status: %', v_session.status;
  END IF;

  -- Update status and started_at (bypass trigger)
  PERFORM set_config('app.allow_status_update', 'true', true);
  UPDATE study_sessions
  SET
    status = 'active',
    started_at = COALESCE(started_at, NOW())
  WHERE id = p_session_id
  RETURNING * INTO v_session;
  PERFORM set_config('app.allow_status_update', 'false', true);

  RETURN v_session;
END;
$$;

-- Function: end_session
-- Transitions: active -> recall_pending
CREATE OR REPLACE FUNCTION end_session(p_session_id UUID)
RETURNS study_sessions
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_session study_sessions;
BEGIN
  -- Validate ownership
  SELECT * INTO v_session
  FROM study_sessions
  WHERE id = p_session_id AND user_id = auth.uid();

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Session not found or access denied';
  END IF;

  -- Validate state: must be 'active'
  IF v_session.status != 'active' THEN
    RAISE EXCEPTION 'SESSION_INVALID_STATE: Cannot end session. Current status: %', v_session.status;
  END IF;

  -- Update status and ended_at (bypass trigger)
  PERFORM set_config('app.allow_status_update', 'true', true);
  UPDATE study_sessions
  SET
    status = 'recall_pending',
    ended_at = COALESCE(ended_at, NOW())
  WHERE id = p_session_id
  RETURNING * INTO v_session;
  PERFORM set_config('app.allow_status_update', 'false', true);

  RETURN v_session;
END;
$$;

-- Function: complete_session
-- Transitions: recall_pending -> completed
-- ENFORCES MANDATORY RECALL GATE
CREATE OR REPLACE FUNCTION complete_session(p_session_id UUID)
RETURNS study_sessions
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_session study_sessions;
  v_recall_set_id UUID;
  v_attempt_count INTEGER;
  v_item_count INTEGER;
  v_answered_count INTEGER;
BEGIN
  -- Validate ownership
  SELECT * INTO v_session
  FROM study_sessions
  WHERE id = p_session_id AND user_id = auth.uid();

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Session not found or access denied';
  END IF;

  -- Validate state: must be 'recall_pending'
  IF v_session.status != 'recall_pending' THEN
    RAISE EXCEPTION 'SESSION_INVALID_STATE: Cannot complete session. Current status: %', v_session.status;
  END IF;

  -- MANDATORY RECALL GATE: Find recall_set for this session
  SELECT id INTO v_recall_set_id
  FROM recall_sets
  WHERE session_id = p_session_id
    AND mode = 'end_of_session'
    AND user_id = auth.uid();

  IF v_recall_set_id IS NULL THEN
    RAISE EXCEPTION 'RECALL_REQUIRED: Cannot complete session without recall_set';
  END IF;

  -- MANDATORY RECALL GATE: Verify at least one recall_attempt exists
  SELECT COUNT(*) INTO v_attempt_count
  FROM recall_attempts
  WHERE recall_set_id = v_recall_set_id
    AND user_id = auth.uid();

  IF v_attempt_count = 0 THEN
    RAISE EXCEPTION 'RECALL_REQUIRED: Cannot complete session without recall attempt';
  END IF;

  -- MANDATORY RECALL GATE: Verify answers cover >= 3 items (or all if fewer than 3)
  SELECT COUNT(*) INTO v_item_count
  FROM recall_items
  WHERE recall_set_id = v_recall_set_id;

  SELECT COUNT(*) INTO v_answered_count
  FROM recall_attempts ra
  CROSS JOIN LATERAL jsonb_object_keys(ra.answers) AS key
  WHERE ra.recall_set_id = v_recall_set_id
    AND ra.user_id = auth.uid()
    AND key::text IN (
      SELECT id::text FROM recall_items WHERE recall_set_id = v_recall_set_id
    )
  LIMIT 1;

  -- Check if we have at least min(3, total_items) answers
  IF v_answered_count < LEAST(3, v_item_count) THEN
    RAISE EXCEPTION 'RECALL_REQUIRED: Must answer at least % items (answered: %)', LEAST(3, v_item_count), v_answered_count;
  END IF;

  -- All checks passed: complete the session (bypass trigger)
  PERFORM set_config('app.allow_status_update', 'true', true);
  UPDATE study_sessions
  SET
    status = 'completed',
    completed_at = COALESCE(completed_at, NOW())
  WHERE id = p_session_id
  RETURNING * INTO v_session;
  PERFORM set_config('app.allow_status_update', 'false', true);

  RETURN v_session;
END;
$$;

-- Function: generate_recall_for_session (idempotent)
-- Creates recall_set with N items (default 7)
CREATE OR REPLACE FUNCTION generate_recall_for_session(
  p_session_id UUID,
  p_mode TEXT DEFAULT 'end_of_session',
  p_item_count INTEGER DEFAULT 7
)
RETURNS recall_sets
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_recall_set recall_sets;
  v_session study_sessions;
BEGIN
  -- Validate ownership
  SELECT * INTO v_session
  FROM study_sessions
  WHERE id = p_session_id AND user_id = auth.uid();

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Session not found or access denied';
  END IF;

  -- Idempotency: return existing recall_set if present
  SELECT * INTO v_recall_set
  FROM recall_sets
  WHERE session_id = p_session_id
    AND mode = p_mode
    AND user_id = auth.uid();

  IF FOUND THEN
    RETURN v_recall_set;
  END IF;

  -- Create new recall_set
  INSERT INTO recall_sets (session_id, user_id, mode)
  VALUES (p_session_id, auth.uid(), p_mode)
  RETURNING * INTO v_recall_set;

  -- TODO: Generate recall_items based on session_materials
  -- For now, create placeholder items
  -- In production, this would use AI to generate questions from session_materials

  RETURN v_recall_set;
END;
$$;

-- Function: upsert_mastery_from_attempt
-- Updates topic_mastery based on recall attempt score
CREATE OR REPLACE FUNCTION upsert_mastery_from_attempt(p_recall_set_id UUID)
RETURNS topic_mastery
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_recall_set recall_sets;
  v_session study_sessions;
  v_attempt recall_attempts;
  v_mastery topic_mastery;
  v_new_strength NUMERIC;
  v_next_review TIMESTAMPTZ;
BEGIN
  -- Validate ownership
  SELECT * INTO v_recall_set
  FROM recall_sets
  WHERE id = p_recall_set_id AND user_id = auth.uid();

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Recall set not found or access denied';
  END IF;

  -- Get session to find topic_id
  SELECT * INTO v_session
  FROM study_sessions
  WHERE id = v_recall_set.session_id;

  -- Get latest attempt
  SELECT * INTO v_attempt
  FROM recall_attempts
  WHERE recall_set_id = p_recall_set_id
    AND user_id = auth.uid()
  ORDER BY submitted_at DESC
  LIMIT 1;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'No recall attempt found';
  END IF;

  -- Calculate new strength (simple heuristic: weighted average)
  SELECT COALESCE(
    (strength_score * 0.7 + v_attempt.score * 0.3),
    v_attempt.score
  ) INTO v_new_strength
  FROM topic_mastery
  WHERE user_id = auth.uid() AND topic_id = v_session.topic_id;

  -- Calculate next_review based on score
  IF v_attempt.score < 40 THEN
    v_next_review := NOW() + INTERVAL '1 day';
  ELSIF v_attempt.score < 70 THEN
    v_next_review := NOW() + INTERVAL '3 days';
  ELSE
    v_next_review := NOW() + INTERVAL '7 days';
  END IF;

  -- Upsert mastery
  INSERT INTO topic_mastery (user_id, topic_id, strength_score, last_tested_at, next_review_at)
  VALUES (auth.uid(), v_session.topic_id, v_new_strength, NOW(), v_next_review)
  ON CONFLICT (user_id, topic_id)
  DO UPDATE SET
    strength_score = v_new_strength,
    last_tested_at = NOW(),
    next_review_at = v_next_review
  RETURNING * INTO v_mastery;

  RETURN v_mastery;
END;
$$;
