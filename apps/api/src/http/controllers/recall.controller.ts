import { FastifyRequest, FastifyReply } from 'fastify';
import { RecallUseCase } from '../../usecases/recall.usecase.js';
import {
  GenerateRecallRequest,
  SubmitAttemptRequest,
  RecallSetResponse,
  RecallItemResponse,
  RecallResultsResponse,
} from '@studex/contracts';

export class RecallController {
  constructor(private useCase: RecallUseCase) {}

  async generate(
    request: FastifyRequest<{ Params: { id: string }; Body?: GenerateRecallRequest }>,
    reply: FastifyReply
  ) {
    const userId = request.user!.id;
    const recallSet = await this.useCase.generateRecallSet(
      request.params.id,
      userId,
      request.body
    );
    return reply.code(201).send(recallSet);
  }

  async getSet(
    request: FastifyRequest<{ Params: { setId: string } }>,
    reply: FastifyReply
  ) {
    const userId = request.user!.id;
    const recallSet = await this.useCase.getRecallSet(request.params.setId, userId);
    
    if (!recallSet) {
      return reply.code(404).send({
        error: {
          code: 'NOT_FOUND',
          message: 'Recall set not found',
        },
      });
    }

    return reply.send(recallSet);
  }

  async getItems(
    request: FastifyRequest<{ Params: { setId: string } }>,
    reply: FastifyReply
  ) {
    const userId = request.user!.id;
    const items = await this.useCase.getRecallItems(request.params.setId, userId);
    return reply.send({ items });
  }

  async submitAttempt(
    request: FastifyRequest<{ Params: { setId: string }; Body: SubmitAttemptRequest }>,
    reply: FastifyReply
  ) {
    const userId = request.user!.id;
    const attempt = await this.useCase.submitAttempt(
      request.params.setId,
      userId,
      request.body
    );
    return reply.code(201).send(attempt);
  }

  async getResults(
    request: FastifyRequest<{ Params: { setId: string } }>,
    reply: FastifyReply
  ) {
    const userId = request.user!.id;
    const results = await this.useCase.getResults(request.params.setId, userId);
    
    if (!results) {
      return reply.code(404).send({
        error: {
          code: 'NOT_FOUND',
          message: 'Recall set or attempt not found',
        },
      });
    }

    return reply.send(results);
  }
}
