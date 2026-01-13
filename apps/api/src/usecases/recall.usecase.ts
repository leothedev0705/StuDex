import { RecallRepository } from '../infra/repositories/recall.repository.js';
import type {
  RecallSet,
  RecallItem,
  RecallAttempt,
} from '@studex/domain';
import type {
  GenerateRecallRequest,
  SubmitAttemptRequest,
} from '@studex/contracts';

export class RecallUseCase {
  constructor(private repository: RecallRepository) {}

  async generateRecallSet(
    sessionId: string,
    userId: string,
    options?: GenerateRecallRequest
  ): Promise<RecallSet> {
    return this.repository.generateRecallSet(sessionId, {
      mode: options?.mode,
      item_count: options?.item_count,
    });
  }

  async getRecallSet(id: string, userId: string): Promise<RecallSet | null> {
    return this.repository.getRecallSet(id, userId);
  }

  async getRecallItems(recallSetId: string, userId: string): Promise<RecallItem[]> {
    // Verify ownership via recall_set
    const recallSet = await this.repository.getRecallSet(recallSetId, userId);
    if (!recallSet) {
      throw new Error('Recall set not found');
    }

    return this.repository.getRecallItems(recallSetId);
  }

  async submitAttempt(
    recallSetId: string,
    userId: string,
    data: SubmitAttemptRequest
  ): Promise<RecallAttempt> {
    // Verify ownership
    const recallSet = await this.repository.getRecallSet(recallSetId, userId);
    if (!recallSet) {
      throw new Error('Recall set not found');
    }

    // Calculate score (simple heuristic: placeholder)
    // In production, this would use AI or rubric-based scoring
    const items = await this.repository.getRecallItems(recallSetId);
    const score = this.calculateScore(items, data.answers);

    return this.repository.submitAttempt(recallSetId, userId, {
      answers: data.answers,
      score,
      feedback: {},
    });
  }

  async getResults(recallSetId: string, userId: string) {
    const recallSet = await this.repository.getRecallSet(recallSetId, userId);
    if (!recallSet) return null;

    const items = await this.repository.getRecallItems(recallSetId);
    const attempts = await this.repository.getAttempts(recallSetId, userId);
    
    if (attempts.length === 0) return null;

    return {
      attempt: attempts[0],
      items,
    };
  }

  private calculateScore(items: RecallItem[], answers: Record<string, string>): number {
    // Simple heuristic: count answered items
    // In production, use AI or rubric-based scoring
    const answeredCount = Object.keys(answers).length;
    const totalCount = items.length;
    
    if (totalCount === 0) return 0;
    
    // Base score on coverage (placeholder)
    return Math.min(100, (answeredCount / totalCount) * 100);
  }
}
