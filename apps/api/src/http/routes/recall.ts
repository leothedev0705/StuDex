import { FastifyInstance } from 'fastify';
import { RecallController } from '../controllers/recall.controller.js';
import { RecallUseCase } from '../../usecases/recall.usecase.js';
import { RecallRepository } from '../../infra/repositories/recall.repository.js';
import { SupabaseService } from '../../infra/supabase/client.js';
import { authMiddleware } from '../middleware/auth.js';
import {
  GenerateRecallRequest,
  SubmitAttemptRequest,
  RecallSetResponse,
  RecallResultsResponse,
} from '@studex/contracts';

export async function recallRoutes(
  fastify: FastifyInstance,
  options: { supabaseService: SupabaseService }
) {
  const { supabaseService } = options;

  fastify.addHook('preHandler', async (request, reply) => {
    await authMiddleware(request, reply, supabaseService);
  });

  // Helper to get controller per request
  const getController = (request: any) => {
    if (!request.supabase) {
      throw new Error('Supabase client not available on request');
    }
    const repository = new RecallRepository(request.supabase);
    const useCase = new RecallUseCase(repository);
    return new RecallController(useCase);
  };

  fastify.post<{ Params: { id: string }; Body?: GenerateRecallRequest }>(
    '/sessions/:id/recall/generate',
    {
      schema: {
        description: 'Generate recall set for a session (idempotent)',
        tags: ['recall'],
        body: GenerateRecallRequest.optional(),
        response: {
          201: RecallSetResponse,
        },
      },
    },
    (request, reply) => getController(request).generate(request, reply)
  );

  fastify.get<{ Params: { setId: string } }>(
    '/recall/:setId',
    {
      schema: {
        description: 'Get a recall set by ID',
        tags: ['recall'],
        response: {
          200: RecallSetResponse,
        },
      },
    },
    (request, reply) => getController(request).getSet(request, reply)
  );

  fastify.get<{ Params: { setId: string } }>(
    '/recall/:setId/items',
    {
      schema: {
        description: 'Get recall items for a set',
        tags: ['recall'],
      },
    },
    (request, reply) => getController(request).getItems(request, reply)
  );

  fastify.post<{ Params: { setId: string }; Body: SubmitAttemptRequest }>(
    '/recall/:setId/attempt',
    {
      schema: {
        description: 'Submit a recall attempt',
        tags: ['recall'],
        body: SubmitAttemptRequest,
      },
    },
    (request, reply) => getController(request).submitAttempt(request, reply)
  );

  fastify.get<{ Params: { setId: string } }>(
    '/recall/:setId/results',
    {
      schema: {
        description: 'Get recall results (attempt + items)',
        tags: ['recall'],
        response: {
          200: RecallResultsResponse,
        },
      },
    },
    (request, reply) => getController(request).getResults(request, reply)
  );
}
