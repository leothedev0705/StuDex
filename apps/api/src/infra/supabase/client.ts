import { createClient, SupabaseClient } from '@supabase/supabase-js';
import type { Env } from '../../config/env.js';

export class SupabaseService {
  private anonClient: SupabaseClient;
  private serviceRoleClient: SupabaseClient;

  constructor(private env: Env) {
    this.anonClient = createClient(env.SUPABASE_URL, env.SUPABASE_ANON_KEY, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
      },
    });

    this.serviceRoleClient = createClient(env.SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, {
      auth: {
        autoRefreshToken: false,
        persistSession: false,
      },
    });
  }

  /**
   * Get an anonymous client (for public operations)
   */
  getAnonClient(): SupabaseClient {
    return this.anonClient;
  }

  /**
   * Get a user-scoped client with JWT token
   */
  getUserClient(jwt: string): SupabaseClient {
    return createClient(this.env.SUPABASE_URL, this.env.SUPABASE_ANON_KEY, {
      global: {
        headers: {
          Authorization: `Bearer ${jwt}`,
        },
      },
      auth: {
        persistSession: false,
        autoRefreshToken: false,
      },
    });
  }

  /**
   * Get service role client (bypasses RLS, use with caution)
   */
  getServiceRoleClient(): SupabaseClient {
    return this.serviceRoleClient;
  }

  /**
   * Test database connection
   */
  async testConnection(): Promise<boolean> {
    try {
      const { error } = await this.serviceRoleClient
        .from('profiles')
        .select('count')
        .limit(1);

      if (error && error.code !== 'PGRST116') {
        // PGRST116 is "no rows returned" which is fine for a connection test
        throw error;
      }

      return true;
    } catch (error) {
      console.error('Database connection test failed:', error);
      return false;
    }
  }
}
