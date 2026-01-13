import { FastifyInstance } from 'fastify';
import { SessionController } from '../controllers/session.controller.js';
import { SessionUseCase } from '../../usecases/session.usecase.js';
import { SessionRepository } from '../../infra/repositories/session.repository.js';
import { SupabaseService } from '../../infra/supabase/client.js';
import { authMiddleware } from '../middleware/auth.js';
import {
  CreateSessionRequest,
  SessionResponse,
  ListSessionsQuery,
  FocusEventRequest,
} from '@studex/contracts';

export async function sessionRoutes(
  fastify: FastifyInstance,
  options: { supabaseService: SupabaseService }
) {
  const { supabaseService } = options;

  // Apply auth middleware to all routes
  fastify.addHook('preHandler', async (request, reply) => {
    await authMiddleware(request, reply, supabaseService);
  });

  // Helper to get controller per request (uses request-scoped supabase client)
  const getController = (request: any) => {
    if (!request.supabase) {
      throw new Error('Supabase client not available on request');
    }
    const repository = new SessionRepository(request.supabase);
    const useCase = new SessionUseCase(repository);
    return new SessionController(useCase);
  };

  fastify.post<{ Body: CreateSessionRequest }>(
    '/',
    {
      schema: {
        description: 'Create a new study session',
        tags: ['sessions'],
        body: CreateSessionRequest,
        response: {
          201: SessionResponse,
        },
      },
    },
    (request, reply) => getController(request).create(request, reply)
  );

  fastify.get<{ Params: { id: string } }>(
    '/:id',
    {
      schema: {
        description: 'Get a session by ID',
        tags: ['sessions'],
        response: {
          200: SessionResponse,
          404: { type: 'object' },
        },
      },
    },
    (request, reply) => getController(request).getById(request, reply)
  );

  fastify.get<{ Querystring: ListSessionsQuery }>(
    '/',
    {
      schema: {
        description: 'List sessions with filters',
        tags: ['sessions'],
        querystring: ListSessionsQuery,
      },
    },
    (request, reply) => getController(request).list(request, reply)
  );

  fastify.post<{ Params: { id: string } }>(
    '/:id/start',
    {
      schema: {
        description: 'Start a session (draft -> active)',
        tags: ['sessions'],
        response: {
          200: SessionResponse,
          409: { type: 'object' },
        },
      },
    },
    (request, reply) => getController(request).start(request, reply)
  );

  fastify.post<{ Params: { id: string } }>(
    '/:id/end',
    {
      schema: {
        description: 'End a session (active -> recall_pending)',
        tags: ['sessions'],
        response: {
          200: SessionResponse,
          409: { type: 'object' },
        },
      },
    },
    (request, reply) => getController(request).end(request, reply)
  );

  fastify.post<{ Params: { id: string } }>(
    '/:id/complete',
    {
      schema: {
        description: 'Complete a session (recall_pending -> completed). Requires recall attempt.',
        tags: ['sessions'],
        response: {
          200: SessionResponse,
          409: { type: 'object' },
        },
      },
    },
    (request, reply) => getController(request).complete(request, reply)
  );

  fastify.post<{ Params: { id: string }; Body: FocusEventRequest }>(
    '/:id/focus-events',
    {
      schema: {
        description: 'Add a focus event to an active session',
        tags: ['sessions'],
        body: FocusEventRequest,
      },
    },
    (request, reply) => getController(request).addFocusEvent(request, reply)
  );
}
