# Database Review Checklist

## RLS Policies Review

- [ ] **profiles**: Users can only read/update their own profile
- [ ] **courses**: Users can only CRUD their own courses
- [ ] **topics**: Users can only access topics from their own courses
- [ ] **study_sessions**: Users can only CRUD their own sessions
- [ ] **session_materials**: Access controlled via parent session ownership
- [ ] **focus_events**: Access controlled via parent session ownership
- [ ] **recall_sets**: Users can only CRUD their own
- [ ] **recall_items**: Access controlled via parent recall_set ownership
- [ ] **recall_attempts**: Users can only CRUD their own
- [ ] **topic_mastery**: Users can only read/update their own
- [ ] **blocklists**: Users can only CRUD their own
- [ ] **ai_interactions**: Users can only CRUD their own

## Critical: Status Update Protection

- [ ] **study_sessions.status**: Direct updates blocked by RLS policy
- [ ] Only RPC functions (`start_session`, `end_session`, `complete_session`) can update status
- [ ] RPC functions use `SECURITY DEFINER` to bypass RLS for status updates

## RPC Functions Review

### start_session
- [ ] Validates ownership (user_id = auth.uid())
- [ ] Only allows transition: draft → active
- [ ] Sets started_at if null
- [ ] Returns updated session

### end_session
- [ ] Validates ownership
- [ ] Only allows transition: active → recall_pending
- [ ] Sets ended_at if null
- [ ] Returns updated session

### complete_session
- [ ] Validates ownership
- [ ] Only allows transition: recall_pending → completed
- [ ] **MANDATORY RECALL GATE**: Verifies recall_set exists with mode='end_of_session'
- [ ] **MANDATORY RECALL GATE**: Verifies at least one recall_attempt exists
- [ ] **MANDATORY RECALL GATE**: Verifies answers cover >= 3 items (or all if fewer than 3)
- [ ] Raises 'RECALL_REQUIRED' error if gate fails
- [ ] Sets completed_at if null
- [ ] Returns updated session

### generate_recall_for_session
- [ ] Validates ownership
- [ ] **IDEMPOTENT**: Returns existing recall_set if present
- [ ] Creates new recall_set if not exists
- [ ] Default: 7 items, mode='end_of_session'

### upsert_mastery_from_attempt
- [ ] Validates ownership of recall_set
- [ ] Gets latest attempt for recall_set
- [ ] Calculates strength_score (weighted average: 70% old + 30% new)
- [ ] Calculates next_review_at based on score:
  - score < 40: +1 day
  - score 40-70: +3 days
  - score > 70: +7 days
- [ ] Upserts topic_mastery

## Security Checklist

- [ ] All tables have RLS enabled
- [ ] All RPC functions use SECURITY DEFINER
- [ ] All RPC functions validate auth.uid() ownership
- [ ] No direct status updates possible (RLS blocks them)
- [ ] Child table access controlled via parent ownership
- [ ] 404 responses for ownership violations (not 403)

## Testing Requirements

- [ ] Integration test: Cannot complete session without recall_set
- [ ] Integration test: Cannot complete session without recall_attempt
- [ ] Integration test: Cannot complete session with < 3 answered items
- [ ] Integration test: Cannot skip state transitions (draft → completed)
- [ ] Integration test: Ownership isolation (user A cannot access user B data)
- [ ] Integration test: Recall generation idempotency

## Migration Order

1. `001_init.sql` - Creates all tables
2. `002_rls.sql` - Enables RLS and creates policies
3. `003_rpc.sql` - Creates RPC functions

## Notes

- Session status transitions are **hard enforced** at the database layer
- Mandatory recall gate is **impossible to bypass** even with direct Supabase access
- All RPC functions are idempotent where applicable
- Error codes: `SESSION_INVALID_STATE`, `RECALL_REQUIRED`
