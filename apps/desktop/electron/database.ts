import Database from 'better-sqlite3';
import * as path from 'path';
import { app } from 'electron';

export interface StudySession {
  id?: number;
  topic: string;
  subtopic?: string;
  objective: string;
  duration_minutes: number;
  start_time: string;
  end_time?: string;
  recall_attempts: number;
  recall_accuracy?: number;
  status: 'active' | 'completed' | 'abandoned';
  created_at: string;
  updated_at: string;
}

export interface RecallAttempt {
  id?: number;
  session_id: number;
  question: string;
  user_answer: string;
  correct_answer: string;
  is_correct: boolean;
  attempt_time: string;
}

export interface ConceptStrength {
  id?: number;
  concept: string;
  topic: string;
  strength: number; // 0-100
  last_reviewed: string;
  next_review: string;
  review_count: number;
}

class DatabaseService {
  private db: Database.Database | null = null;

  initialize() {
    const userDataPath = app.getPath('userData');
    const dbPath = path.join(userDataPath, 'studex.db');
    
    this.db = new Database(dbPath);
    this.createTables();
  }

  private createTables() {
    if (!this.db) return;

    // Study Sessions Table
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS study_sessions (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        topic TEXT NOT NULL,
        subtopic TEXT,
        objective TEXT NOT NULL,
        duration_minutes INTEGER NOT NULL,
        start_time TEXT NOT NULL,
        end_time TEXT,
        recall_attempts INTEGER DEFAULT 0,
        recall_accuracy REAL,
        status TEXT NOT NULL DEFAULT 'active',
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
      )
    `);

    // Recall Attempts Table
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS recall_attempts (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        session_id INTEGER NOT NULL,
        question TEXT NOT NULL,
        user_answer TEXT NOT NULL,
        correct_answer TEXT NOT NULL,
        is_correct INTEGER NOT NULL DEFAULT 0,
        attempt_time TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (session_id) REFERENCES study_sessions(id)
      )
    `);

    // Concept Strength Table (Knowledge Graph)
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS concept_strength (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        concept TEXT NOT NULL UNIQUE,
        topic TEXT NOT NULL,
        strength INTEGER NOT NULL DEFAULT 0,
        last_reviewed TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
        next_review TEXT NOT NULL,
        review_count INTEGER DEFAULT 0,
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
      )
    `);

    // Create indexes for performance
    this.db.exec(`
      CREATE INDEX IF NOT EXISTS idx_sessions_status ON study_sessions(status);
      CREATE INDEX IF NOT EXISTS idx_sessions_topic ON study_sessions(topic);
      CREATE INDEX IF NOT EXISTS idx_recall_session ON recall_attempts(session_id);
      CREATE INDEX IF NOT EXISTS idx_concept_topic ON concept_strength(topic);
    `);
  }

  // Study Session Methods
  createSession(session: Omit<StudySession, 'id' | 'created_at' | 'updated_at'>): number {
    if (!this.db) throw new Error('Database not initialized');
    
    const stmt = this.db.prepare(`
      INSERT INTO study_sessions (topic, subtopic, objective, duration_minutes, start_time, status)
      VALUES (?, ?, ?, ?, ?, ?)
    `);
    
    const result = stmt.run(
      session.topic,
      session.subtopic || null,
      session.objective,
      session.duration_minutes,
      session.start_time,
      session.status
    );
    
    return result.lastInsertRowid as number;
  }

  getActiveSession(): StudySession | null {
    if (!this.db) return null;
    
    const stmt = this.db.prepare('SELECT * FROM study_sessions WHERE status = ? ORDER BY created_at DESC LIMIT 1');
    return stmt.get('active') as StudySession | null;
  }

  updateSession(id: number, updates: Partial<StudySession>) {
    if (!this.db) return;
    
    const fields = Object.keys(updates).map(key => `${key} = ?`).join(', ');
    const values = Object.values(updates);
    values.push(id);
    
    this.db.prepare(`UPDATE study_sessions SET ${fields}, updated_at = CURRENT_TIMESTAMP WHERE id = ?`).run(...values);
  }

  // Recall Attempt Methods
  addRecallAttempt(attempt: Omit<RecallAttempt, 'id' | 'attempt_time'>) {
    if (!this.db) return;
    
    const stmt = this.db.prepare(`
      INSERT INTO recall_attempts (session_id, question, user_answer, correct_answer, is_correct)
      VALUES (?, ?, ?, ?, ?)
    `);
    
    stmt.run(
      attempt.session_id,
      attempt.question,
      attempt.user_answer,
      attempt.correct_answer,
      attempt.is_correct ? 1 : 0
    );
    
    // Update session recall count
    this.db.prepare('UPDATE study_sessions SET recall_attempts = recall_attempts + 1 WHERE id = ?').run(attempt.session_id);
  }

  getSessionRecallAccuracy(sessionId: number): number {
    if (!this.db) return 0;
    
    const stmt = this.db.prepare(`
      SELECT 
        COUNT(*) as total,
        SUM(is_correct) as correct
      FROM recall_attempts
      WHERE session_id = ?
    `);
    
    const result = stmt.get(sessionId) as { total: number; correct: number };
    if (result.total === 0) return 0;
    
    return (result.correct / result.total) * 100;
  }

  // Concept Strength Methods
  updateConceptStrength(concept: string, topic: string, isCorrect: boolean) {
    if (!this.db) return;
    
    const existing = this.db.prepare('SELECT * FROM concept_strength WHERE concept = ?').get(concept) as ConceptStrength | undefined;
    
    if (existing) {
      // Update existing concept
      const newStrength = isCorrect 
        ? Math.min(100, existing.strength + 5)
        : Math.max(0, existing.strength - 10);
      
      const nextReview = new Date();
      nextReview.setDate(nextReview.getDate() + Math.max(1, Math.floor(10 - (newStrength / 10))));
      
      this.db.prepare(`
        UPDATE concept_strength 
        SET strength = ?, last_reviewed = CURRENT_TIMESTAMP, next_review = ?, review_count = review_count + 1
        WHERE concept = ?
      `).run(newStrength, nextReview.toISOString(), concept);
    } else {
      // Create new concept
      const initialStrength = isCorrect ? 50 : 20;
      const nextReview = new Date();
      nextReview.setDate(nextReview.getDate() + 7);
      
      this.db.prepare(`
        INSERT INTO concept_strength (concept, topic, strength, next_review, review_count)
        VALUES (?, ?, ?, ?, 1)
      `).run(concept, topic, initialStrength, nextReview.toISOString());
    }
  }

  getConceptsForReview(): ConceptStrength[] {
    if (!this.db) return [];
    
    const stmt = this.db.prepare(`
      SELECT * FROM concept_strength 
      WHERE next_review <= datetime('now')
      ORDER BY strength ASC, last_reviewed ASC
      LIMIT 20
    `);
    
    return stmt.all() as ConceptStrength[];
  }

  close() {
    if (this.db) {
      this.db.close();
      this.db = null;
    }
  }
}

export const dbService = new DatabaseService();
