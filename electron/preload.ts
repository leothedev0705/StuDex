import { contextBridge, ipcRenderer } from 'electron';

contextBridge.exposeInMainWorld('electronAPI', {
  getVersion: () => ipcRenderer.invoke('app:get-version'),
  toggleFullscreen: () => ipcRenderer.invoke('app:toggle-fullscreen'),
  // Database methods
  createSession: (session: any) => ipcRenderer.invoke('db:create-session', session),
  getActiveSession: () => ipcRenderer.invoke('db:get-active-session'),
  updateSession: (id: number, updates: any) => ipcRenderer.invoke('db:update-session', id, updates),
  addRecallAttempt: (attempt: any) => ipcRenderer.invoke('db:add-recall-attempt', attempt),
  getRecallAccuracy: (sessionId: number) => ipcRenderer.invoke('db:get-recall-accuracy', sessionId),
  updateConceptStrength: (concept: string, topic: string, isCorrect: boolean) => 
    ipcRenderer.invoke('db:update-concept-strength', concept, topic, isCorrect),
  getConceptsForReview: () => ipcRenderer.invoke('db:get-concepts-for-review'),
});
