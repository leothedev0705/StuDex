import { SupabaseClient } from '@supabase/supabase-js';
import type { StudySession, SessionStatus } from '@studex/domain';

export class SessionRepository {
  constructor(private supabase: SupabaseClient) {}

  async create(data: {
    user_id: string;
    topic_id: string;
    planned_minutes: number;
    metadata?: Record<string, unknown>;
  }): Promise<StudySession> {
    const { data: session, error } = await this.supabase
      .from('study_sessions')
      .insert({
        user_id: data.user_id,
        topic_id: data.topic_id,
        planned_minutes: data.planned_minutes,
        metadata: data.metadata || {},
        status: 'draft',
      })
      .select()
      .single();

    if (error) throw error;
    return session as StudySession;
  }

  async findById(id: string, user_id: string): Promise<StudySession | null> {
    const { data, error } = await this.supabase
      .from('study_sessions')
      .select('*')
      .eq('id', id)
      .eq('user_id', user_id)
      .single();

    if (error) {
      if (error.code === 'PGRST116') return null; // Not found
      throw error;
    }
    return data as StudySession;
  }

  async list(user_id: string, filters: {
    from?: string;
    to?: string;
    status?: SessionStatus;
    topic_id?: string;
    page?: number;
    limit?: number;
  }): Promise<{ data: StudySession[]; count: number }> {
    let query = this.supabase
      .from('study_sessions')
      .select('*', { count: 'exact' })
      .eq('user_id', user_id)
      .order('created_at', { ascending: false });

    if (filters.from) {
      query = query.gte('created_at', filters.from);
    }
    if (filters.to) {
      query = query.lte('created_at', filters.to);
    }
    if (filters.status) {
      query = query.eq('status', filters.status);
    }
    if (filters.topic_id) {
      query = query.eq('topic_id', filters.topic_id);
    }

    const page = filters.page || 1;
    const limit = filters.limit || 20;
    const from = (page - 1) * limit;
    const to = from + limit - 1;

    query = query.range(from, to);

    const { data, error, count } = await query;

    if (error) throw error;
    return {
      data: (data || []) as StudySession[],
      count: count || 0,
    };
  }

  async startSession(session_id: string): Promise<StudySession> {
    const { data, error } = await this.supabase.rpc('start_session', {
      p_session_id: session_id,
    });

    if (error) throw error;
    return data as StudySession;
  }

  async endSession(session_id: string): Promise<StudySession> {
    const { data, error } = await this.supabase.rpc('end_session', {
      p_session_id: session_id,
    });

    if (error) throw error;
    return data as StudySession;
  }

  async completeSession(session_id: string): Promise<StudySession> {
    const { data, error } = await this.supabase.rpc('complete_session', {
      p_session_id: session_id,
    });

    if (error) throw error;
    return data as StudySession;
  }

  async addFocusEvent(session_id: string, user_id: string, data: {
    event_type: string;
    payload?: Record<string, unknown>;
  }): Promise<void> {
    const { error } = await this.supabase
      .from('focus_events')
      .insert({
        session_id,
        user_id,
        event_type: data.event_type,
        payload: data.payload || {},
      });

    if (error) throw error;
  }
}
