import { FastifyRequest, FastifyReply } from 'fastify';
import { SupabaseClient } from '@supabase/supabase-js';
import { SupabaseService } from '../../infra/supabase/client.js';

declare module 'fastify' {
  interface FastifyRequest {
    user?: {
      id: string;
      email?: string;
    };
    supabase?: SupabaseClient;
  }
}

export async function authMiddleware(
  request: FastifyRequest,
  reply: FastifyReply,
  supabaseService: SupabaseService
): Promise<void> {
  const authHeader = request.headers.authorization;
  
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return reply.code(401).send({
      error: {
        code: 'UNAUTHORIZED',
        message: 'Missing or invalid authorization header',
      },
    });
  }

  const token = authHeader.substring(7);
  const supabase = supabaseService.getUserClient(token);

  const { data: { user }, error } = await supabase.auth.getUser(token);

  if (error || !user) {
    return reply.code(401).send({
      error: {
        code: 'UNAUTHORIZED',
        message: 'Invalid or expired token',
      },
    });
  }

  request.user = {
    id: user.id,
    email: user.email,
  };
  
  // Attach supabase client to request for repositories
  request.supabase = supabase;
}
