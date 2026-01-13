import { FastifyRequest, FastifyReply } from 'fastify';
import { SessionRepository } from '../../infra/repositories/session.repository.js';
import { SessionUseCase } from '../../usecases/session.usecase.js';
import {
  CreateSessionRequest,
  SessionResponse,
  ListSessionsQuery,
  FocusEventRequest,
} from '@studex/contracts';

export class SessionController {
  constructor(private useCase: SessionUseCase) {}

  async create(request: FastifyRequest<{ Body: CreateSessionRequest }>, reply: FastifyReply) {
    const userId = request.user!.id;
    const session = await this.useCase.createSession(userId, request.body);
    return reply.code(201).send(session);
  }

  async getById(request: FastifyRequest<{ Params: { id: string } }>, reply: FastifyReply) {
    const userId = request.user!.id;
    const session = await this.useCase.getSessionById(request.params.id, userId);
    
    if (!session) {
      return reply.code(404).send({
        error: {
          code: 'NOT_FOUND',
          message: 'Session not found',
        },
      });
    }

    return reply.send(session);
  }

  async list(request: FastifyRequest<{ Querystring: ListSessionsQuery }>, reply: FastifyReply) {
    const userId = request.user!.id;
    const result = await this.useCase.listSessions(userId, request.query);
    return reply.send(result);
  }

  async start(request: FastifyRequest<{ Params: { id: string } }>, reply: FastifyReply) {
    const userId = request.user!.id;
    try {
      const session = await this.useCase.startSession(request.params.id, userId);
      return reply.send(session);
    } catch (error: any) {
      if (error.message?.includes('SESSION_INVALID_STATE')) {
        return reply.code(409).send({
          error: {
            code: 'SESSION_INVALID_STATE',
            message: error.message,
          },
        });
      }
      throw error;
    }
  }

  async end(request: FastifyRequest<{ Params: { id: string } }>, reply: FastifyReply) {
    const userId = request.user!.id;
    try {
      const session = await this.useCase.endSession(request.params.id, userId);
      return reply.send(session);
    } catch (error: any) {
      if (error.message?.includes('SESSION_INVALID_STATE')) {
        return reply.code(409).send({
          error: {
            code: 'SESSION_INVALID_STATE',
            message: error.message,
          },
        });
      }
      throw error;
    }
  }

  async complete(request: FastifyRequest<{ Params: { id: string } }>, reply: FastifyReply) {
    const userId = request.user!.id;
    try {
      const session = await this.useCase.completeSession(request.params.id, userId);
      return reply.send(session);
    } catch (error: any) {
      if (error.message?.includes('RECALL_REQUIRED')) {
        return reply.code(409).send({
          error: {
            code: 'RECALL_REQUIRED',
            message: error.message,
          },
        });
      }
      if (error.message?.includes('SESSION_INVALID_STATE')) {
        return reply.code(409).send({
          error: {
            code: 'SESSION_INVALID_STATE',
            message: error.message,
          },
        });
      }
      throw error;
    }
  }

  async addFocusEvent(
    request: FastifyRequest<{ Params: { id: string }; Body: FocusEventRequest }>,
    reply: FastifyReply
  ) {
    const userId = request.user!.id;
    await this.useCase.addFocusEvent(request.params.id, userId, request.body);
    return reply.code(201).send({ success: true });
  }
}
