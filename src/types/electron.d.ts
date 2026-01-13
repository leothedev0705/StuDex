export interface ElectronAPI {
  getVersion: () => Promise<string>;
  toggleFullscreen: () => Promise<boolean>;
  // Database methods
  createSession: (session: any) => Promise<number>;
  getActiveSession: () => Promise<any>;
  updateSession: (id: number, updates: any) => Promise<void>;
  addRecallAttempt: (attempt: any) => Promise<void>;
  getRecallAccuracy: (sessionId: number) => Promise<number>;
  updateConceptStrength: (concept: string, topic: string, isCorrect: boolean) => Promise<void>;
  getConceptsForReview: () => Promise<any[]>;
}

declare global {
  interface Window {
    electronAPI: ElectronAPI;
  }
}
