import { SessionRepository } from '../infra/repositories/session.repository.js';
import type { StudySession } from '@studex/domain';
import type {
  CreateSessionRequest,
  ListSessionsQuery,
  FocusEventRequest,
} from '@studex/contracts';

export class SessionUseCase {
  constructor(private repository: SessionRepository) {}

  async createSession(userId: string, data: CreateSessionRequest): Promise<StudySession> {
    return this.repository.create({
      user_id: userId,
      topic_id: data.topic_id,
      planned_minutes: data.planned_minutes,
      metadata: data.metadata,
    });
  }

  async getSessionById(id: string, userId: string): Promise<StudySession | null> {
    return this.repository.findById(id, userId);
  }

  async listSessions(userId: string, filters: ListSessionsQuery) {
    return this.repository.list(userId, filters);
  }

  async startSession(sessionId: string, userId: string): Promise<StudySession> {
    // Verify ownership first
    const session = await this.repository.findById(sessionId, userId);
    if (!session) {
      throw new Error('Session not found');
    }

    return this.repository.startSession(sessionId);
  }

  async endSession(sessionId: string, userId: string): Promise<StudySession> {
    const session = await this.repository.findById(sessionId, userId);
    if (!session) {
      throw new Error('Session not found');
    }

    return this.repository.endSession(sessionId);
  }

  async completeSession(sessionId: string, userId: string): Promise<StudySession> {
    const session = await this.repository.findById(sessionId, userId);
    if (!session) {
      throw new Error('Session not found');
    }

    return this.repository.completeSession(sessionId);
  }

  async addFocusEvent(sessionId: string, userId: string, data: FocusEventRequest): Promise<void> {
    // Verify session exists and is active
    const session = await this.repository.findById(sessionId, userId);
    if (!session) {
      throw new Error('Session not found');
    }
    if (session.status !== 'active') {
      throw new Error('Focus events can only be added to active sessions');
    }

    return this.repository.addFocusEvent(sessionId, userId, {
      event_type: data.event_type,
      payload: data.payload,
    });
  }
}
