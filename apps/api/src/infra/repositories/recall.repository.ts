import { SupabaseClient } from '@supabase/supabase-js';
import type { RecallSet, RecallItem, RecallAttempt } from '@studex/domain';

export class RecallRepository {
  constructor(private supabase: SupabaseClient) {}

  async generateRecallSet(session_id: string, options?: {
    mode?: string;
    item_count?: number;
  }): Promise<RecallSet> {
    const { data, error } = await this.supabase.rpc('generate_recall_for_session', {
      p_session_id: session_id,
      p_mode: options?.mode || 'end_of_session',
      p_item_count: options?.item_count || 7,
    });

    if (error) throw error;
    return data as RecallSet;
  }

  async getRecallSet(id: string, user_id: string): Promise<RecallSet | null> {
    const { data, error } = await this.supabase
      .from('recall_sets')
      .select('*')
      .eq('id', id)
      .eq('user_id', user_id)
      .single();

    if (error) {
      if (error.code === 'PGRST116') return null;
      throw error;
    }
    return data as RecallSet;
  }

  async getRecallItems(recall_set_id: string): Promise<RecallItem[]> {
    const { data, error } = await this.supabase
      .from('recall_items')
      .select('*')
      .eq('recall_set_id', recall_set_id);

    if (error) throw error;
    return (data || []) as RecallItem[];
  }

  async submitAttempt(recall_set_id: string, user_id: string, data: {
    answers: Record<string, string>;
    score: number;
    feedback?: Record<string, unknown>;
  }): Promise<RecallAttempt> {
    const { data: attempt, error } = await this.supabase
      .from('recall_attempts')
      .insert({
        recall_set_id,
        user_id,
        answers: data.answers,
        score: data.score,
        feedback: data.feedback || {},
      })
      .select()
      .single();

    if (error) throw error;

    // Update mastery
    await this.supabase.rpc('upsert_mastery_from_attempt', {
      p_recall_set_id: recall_set_id,
    });

    return attempt as RecallAttempt;
  }

  async getAttempts(recall_set_id: string, user_id: string): Promise<RecallAttempt[]> {
    const { data, error } = await this.supabase
      .from('recall_attempts')
      .select('*')
      .eq('recall_set_id', recall_set_id)
      .eq('user_id', user_id)
      .order('submitted_at', { ascending: false });

    if (error) throw error;
    return (data || []) as RecallAttempt[];
  }
}
