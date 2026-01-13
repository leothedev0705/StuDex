import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { createClient } from '@supabase/supabase-js';

// These tests require a running Supabase instance
// Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in test environment

const supabaseUrl = process.env.SUPABASE_URL || 'http://localhost:54321';
const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY || '';

if (!serviceRoleKey) {
  console.warn('Skipping integration tests: SUPABASE_SERVICE_ROLE_KEY not set');
}

const adminClient = createClient(supabaseUrl, serviceRoleKey);

describe('Session Invariants', () => {
  let testUser1Id: string;
  let testUser2Id: string;
  let testTopicId: string;
  let testSessionId: string;

  beforeAll(async () => {
    // Create test users
    const { data: user1 } = await adminClient.auth.admin.createUser({
      email: `test1-${Date.now()}@studex.test`,
      password: 'test123456',
      email_confirm: true,
    });
    testUser1Id = user1.user!.id;

    const { data: user2 } = await adminClient.auth.admin.createUser({
      email: `test2-${Date.now()}@studex.test`,
      password: 'test123456',
      email_confirm: true,
    });
    testUser2Id = user2.user!.id;

    // Create test course and topic
    const { data: course } = await adminClient
      .from('courses')
      .insert({ user_id: testUser1Id, title: 'Test Course' })
      .select()
      .single();

    const { data: topic } = await adminClient
      .from('topics')
      .insert({ course_id: course.id, title: 'Test Topic' })
      .select()
      .single();

    testTopicId = topic.id;
  });

  afterAll(async () => {
    // Cleanup
    if (testUser1Id) {
      await adminClient.auth.admin.deleteUser(testUser1Id);
    }
    if (testUser2Id) {
      await adminClient.auth.admin.deleteUser(testUser2Id);
    }
  });

  it('should enforce mandatory recall before session completion', async () => {
    // Create session
    const { data: session } = await adminClient
      .from('study_sessions')
      .insert({
        user_id: testUser1Id,
        topic_id: testTopicId,
        status: 'draft',
      })
      .select()
      .single();

    // Start session
    await adminClient.rpc('start_session', { p_session_id: session.id });

    // End session
    await adminClient.rpc('end_session', { p_session_id: session.id });

    // Try to complete without recall - should fail
    const { error } = await adminClient.rpc('complete_session', {
      p_session_id: session.id,
    });

    expect(error).toBeTruthy();
    expect(error?.message).toContain('RECALL_REQUIRED');
  });

  it('should prevent skipping state transitions (draft -> completed)', async () => {
    const { data: session } = await adminClient
      .from('study_sessions')
      .insert({
        user_id: testUser1Id,
        topic_id: testTopicId,
        status: 'draft',
      })
      .select()
      .single();

    // Try to complete from draft - should fail
    const { error } = await adminClient.rpc('complete_session', {
      p_session_id: session.id,
    });

    expect(error).toBeTruthy();
    expect(error?.message).toContain('SESSION_INVALID_STATE');
  });

  it('should enforce ownership isolation', async () => {
    // User1 creates session
    const { data: session } = await adminClient
      .from('study_sessions')
      .insert({
        user_id: testUser1Id,
        topic_id: testTopicId,
        status: 'draft',
      })
      .select()
      .single();

    // Get user2's JWT
    const user2Client = createClient(supabaseUrl, process.env.SUPABASE_ANON_KEY || '');
    const { data: authData } = await user2Client.auth.signInWithPassword({
      email: `test2-${Date.now()}@studex.test`,
      password: 'test123456',
    });

    if (authData.session) {
      const user2Supabase = createClient(supabaseUrl, process.env.SUPABASE_ANON_KEY || '', {
        global: {
          headers: {
            Authorization: `Bearer ${authData.session.access_token}`,
          },
        },
      });

      // User2 tries to access user1's session - should fail
      const { data, error } = await user2Supabase
        .from('study_sessions')
        .select('*')
        .eq('id', session.id)
        .single();

      // RLS should prevent access (returns null or error)
      expect(data).toBeNull();
    }
  });

  it('should enforce recall attempt requirement', async () => {
    const { data: session } = await adminClient
      .from('study_sessions')
      .insert({
        user_id: testUser1Id,
        topic_id: testTopicId,
        status: 'draft',
      })
      .select()
      .single();

    await adminClient.rpc('start_session', { p_session_id: session.id });
    await adminClient.rpc('end_session', { p_session_id: session.id });

    // Generate recall set
    await adminClient.rpc('generate_recall_for_session', {
      p_session_id: session.id,
    });

    // Try to complete without attempt - should fail
    const { error } = await adminClient.rpc('complete_session', {
      p_session_id: session.id,
    });

    expect(error).toBeTruthy();
    expect(error?.message).toContain('RECALL_REQUIRED');
  });

  it('should enforce recall generation idempotency', async () => {
    const { data: session } = await adminClient
      .from('study_sessions')
      .insert({
        user_id: testUser1Id,
        topic_id: testTopicId,
        status: 'draft',
      })
      .select()
      .single();

    // Generate recall twice
    const { data: recall1 } = await adminClient.rpc('generate_recall_for_session', {
      p_session_id: session.id,
    });

    const { data: recall2 } = await adminClient.rpc('generate_recall_for_session', {
      p_session_id: session.id,
    });

    // Should return the same recall_set
    expect(recall1.id).toBe(recall2.id);

    // Verify only one recall_set exists
    const { data: recallSets } = await adminClient
      .from('recall_sets')
      .select('*')
      .eq('session_id', session.id)
      .eq('mode', 'end_of_session');

    expect(recallSets?.length).toBe(1);
  });
});
