import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import crypto from 'node:crypto';
import type { AppSettings } from '../src/types/compliance.ts';

const DATA_DIR = path.resolve(process.cwd(), 'data');
if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

const DB_PATH = path.join(DATA_DIR, 'veritrace.sqlite');

export const db = new DatabaseSync(DB_PATH);

db.exec(`PRAGMA journal_mode = WAL;`);
db.exec(`PRAGMA foreign_keys = ON;`);

function tableHasColumn(tableName: string, columnName: string): boolean {
  const cols = db.prepare(`PRAGMA table_info(${tableName})`).all() as Array<{ name: string }>;
  return cols.some((c) => c.name === columnName);
}

function addColumnIfMissing(tableName: string, columnDef: string, columnName: string): void {
  if (!tableHasColumn(tableName, columnName)) {
    db.exec(`ALTER TABLE ${tableName} ADD COLUMN ${columnDef};`);
  }
}

export function initSchema(): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      full_name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      terms_accepted_at TEXT NOT NULL,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS sessions (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      token_hash TEXT NOT NULL UNIQUE,
      remember_me INTEGER NOT NULL DEFAULT 0,
      expires_at TEXT NOT NULL,
      created_at TEXT NOT NULL,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS idx_sessions_user ON sessions(user_id);
    CREATE INDEX IF NOT EXISTS idx_sessions_expires ON sessions(expires_at);

    CREATE TABLE IF NOT EXISTS password_reset_tokens (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      token_hash TEXT NOT NULL UNIQUE,
      expires_at TEXT NOT NULL,
      used_at TEXT,
      created_at TEXT NOT NULL,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS idx_reset_user ON password_reset_tokens(user_id);

    CREATE TABLE IF NOT EXISTS user_settings (
      user_id TEXT NOT NULL,
      key TEXT NOT NULL,
      value TEXT NOT NULL,
      PRIMARY KEY (user_id, key),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS documents (
      id TEXT PRIMARY KEY,
      user_id TEXT,
      name TEXT NOT NULL,
      original_name TEXT NOT NULL,
      mime_type TEXT NOT NULL,
      file_size INTEGER NOT NULL,
      page_count INTEGER,
      extraction_status TEXT NOT NULL,
      extraction_note TEXT,
      version_date TEXT,
      is_demo INTEGER NOT NULL DEFAULT 0,
      uploaded_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS passages (
      id TEXT PRIMARY KEY,
      document_id TEXT NOT NULL,
      page_number INTEGER,
      section_heading TEXT,
      content TEXT NOT NULL,
      char_offset INTEGER NOT NULL DEFAULT 0,
      embedding_json TEXT,
      FOREIGN KEY (document_id) REFERENCES documents(id) ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS idx_passages_doc ON passages(document_id);

    CREATE TABLE IF NOT EXISTS requirements (
      id TEXT PRIMARY KEY,
      user_id TEXT,
      code TEXT NOT NULL,
      title TEXT NOT NULL,
      description TEXT NOT NULL,
      category TEXT NOT NULL,
      severity_hint TEXT NOT NULL DEFAULT 'High',
      is_demo INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      UNIQUE(user_id, code)
    );

    CREATE TABLE IF NOT EXISTS audit_runs (
      id TEXT PRIMARY KEY,
      user_id TEXT,
      project_name TEXT NOT NULL,
      is_demo INTEGER NOT NULL DEFAULT 0,
      document_count INTEGER NOT NULL DEFAULT 0,
      requirement_count INTEGER NOT NULL DEFAULT 0,
      supported_count INTEGER NOT NULL DEFAULT 0,
      partial_count INTEGER NOT NULL DEFAULT 0,
      unsupported_count INTEGER NOT NULL DEFAULT 0,
      insufficient_count INTEGER NOT NULL DEFAULT 0,
      coverage_pct REAL NOT NULL DEFAULT 0,
      retrieval_mode TEXT NOT NULL DEFAULT 'semantic_embeddings',
      status TEXT NOT NULL,
      error_message TEXT,
      created_at TEXT NOT NULL,
      completed_at TEXT
    );

    CREATE TABLE IF NOT EXISTS analyses (
      id TEXT PRIMARY KEY,
      audit_run_id TEXT NOT NULL,
      requirement_id TEXT NOT NULL,
      requirement_code TEXT NOT NULL,
      requirement_title TEXT NOT NULL,
      requirement_category TEXT NOT NULL,
      status TEXT NOT NULL,
      confidence_label TEXT NOT NULL,
      confidence_score REAL NOT NULL,
      requirement_summary TEXT NOT NULL,
      sub_checks_json TEXT NOT NULL,
      reasoning TEXT NOT NULL,
      missing_evidence TEXT NOT NULL,
      contradictory_evidence TEXT NOT NULL,
      next_steps TEXT NOT NULL,
      human_review_required INTEGER NOT NULL DEFAULT 0,
      human_review_reason TEXT NOT NULL,
      retrieval_method TEXT NOT NULL,
      model_used TEXT NOT NULL,
      analyzed_at TEXT NOT NULL,
      FOREIGN KEY (audit_run_id) REFERENCES audit_runs(id) ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS idx_analyses_run ON analyses(audit_run_id);

    CREATE TABLE IF NOT EXISTS evidence_refs (
      id TEXT PRIMARY KEY,
      analysis_id TEXT NOT NULL,
      passage_id TEXT,
      document_id TEXT,
      document_name TEXT NOT NULL,
      page_number INTEGER,
      section_heading TEXT,
      quotation TEXT NOT NULL,
      relevance_score REAL NOT NULL,
      classification TEXT NOT NULL,
      reasoning TEXT NOT NULL,
      FOREIGN KEY (analysis_id) REFERENCES analyses(id) ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS idx_evidence_analysis ON evidence_refs(analysis_id);

    CREATE TABLE IF NOT EXISTS risk_findings (
      id TEXT PRIMARY KEY,
      audit_run_id TEXT NOT NULL,
      analysis_id TEXT NOT NULL,
      requirement_id TEXT NOT NULL,
      requirement_code TEXT NOT NULL,
      title TEXT NOT NULL,
      explanation TEXT NOT NULL,
      finding_type TEXT NOT NULL,
      severity TEXT NOT NULL,
      source_evidence TEXT NOT NULL,
      document_name TEXT,
      page_number INTEGER,
      suggested_action TEXT NOT NULL,
      created_at TEXT NOT NULL,
      FOREIGN KEY (audit_run_id) REFERENCES audit_runs(id) ON DELETE CASCADE,
      FOREIGN KEY (analysis_id) REFERENCES analyses(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS remediations (
      id TEXT PRIMARY KEY,
      analysis_id TEXT NOT NULL,
      requirement_id TEXT NOT NULL,
      requirement_code TEXT NOT NULL,
      requirement_title TEXT NOT NULL,
      compliance_status TEXT NOT NULL,
      what_is_missing TEXT NOT NULL,
      why_it_matters TEXT NOT NULL,
      recommended_action TEXT NOT NULL,
      example_documentation TEXT NOT NULL,
      verification_steps_json TEXT NOT NULL,
      tracking_status TEXT NOT NULL DEFAULT 'Open',
      updated_at TEXT NOT NULL,
      FOREIGN KEY (analysis_id) REFERENCES analyses(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS comparisons (
      id TEXT PRIMARY KEY,
      user_id TEXT,
      requirement_id TEXT,
      requirement_text TEXT NOT NULL,
      keyword_terms_json TEXT NOT NULL,
      keyword_match_count INTEGER NOT NULL,
      keyword_top_matches_json TEXT NOT NULL,
      keyword_verdict TEXT NOT NULL,
      semantic_top_matches_json TEXT NOT NULL,
      ai_status TEXT NOT NULL,
      ai_explanation TEXT NOT NULL,
      difference_summary TEXT NOT NULL,
      false_positive_detected INTEGER NOT NULL DEFAULT 0,
      false_positive_reason TEXT NOT NULL,
      retrieval_method TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS reports (
      id TEXT PRIMARY KEY,
      user_id TEXT,
      audit_run_id TEXT NOT NULL,
      project_name TEXT NOT NULL,
      format TEXT NOT NULL,
      document_count INTEGER NOT NULL,
      requirement_count INTEGER NOT NULL,
      coverage_pct REAL NOT NULL,
      created_at TEXT NOT NULL,
      FOREIGN KEY (audit_run_id) REFERENCES audit_runs(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS activity_log (
      id TEXT PRIMARY KEY,
      user_id TEXT,
      type TEXT NOT NULL,
      title TEXT NOT NULL,
      detail TEXT NOT NULL,
      timestamp TEXT NOT NULL
    );
  `);

  // Safe migrations for databases created before multi-user authentication
  addColumnIfMissing('documents', 'user_id TEXT', 'user_id');
  addColumnIfMissing('audit_runs', 'user_id TEXT', 'user_id');
  addColumnIfMissing('comparisons', 'user_id TEXT', 'user_id');
  addColumnIfMissing('reports', 'user_id TEXT', 'user_id');
  addColumnIfMissing('activity_log', 'user_id TEXT', 'user_id');

  // Ensure requirements table supports per-user unique requirement codes (User A & User B can both have REQ-001)
  if (!tableHasColumn('requirements', 'user_id')) {
    db.exec(`
      PRAGMA foreign_keys = OFF;
      ALTER TABLE requirements RENAME TO requirements_legacy;
      CREATE TABLE requirements (
        id TEXT PRIMARY KEY,
        user_id TEXT,
        code TEXT NOT NULL,
        title TEXT NOT NULL,
        description TEXT NOT NULL,
        category TEXT NOT NULL,
        severity_hint TEXT NOT NULL DEFAULT 'High',
        is_demo INTEGER NOT NULL DEFAULT 0,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        UNIQUE(user_id, code)
      );
      INSERT INTO requirements (id, user_id, code, title, description, category, severity_hint, is_demo, created_at, updated_at)
      SELECT id, NULL, code, title, description, category, severity_hint, is_demo, created_at, updated_at
      FROM requirements_legacy;
      DROP TABLE requirements_legacy;
      PRAGMA foreign_keys = ON;
    `);
  }

  // Create indexes AFTER migrations guarantee user_id exists
  db.exec(`
    CREATE INDEX IF NOT EXISTS idx_documents_user ON documents(user_id);
    CREATE INDEX IF NOT EXISTS idx_requirements_user ON requirements(user_id);
    CREATE INDEX IF NOT EXISTS idx_audits_user ON audit_runs(user_id);
    CREATE INDEX IF NOT EXISTS idx_comparisons_user ON comparisons(user_id);
    CREATE INDEX IF NOT EXISTS idx_reports_user ON reports(user_id);
    CREATE INDEX IF NOT EXISTS idx_activity_user ON activity_log(user_id);
  `);
}

export const DEFAULT_USER_SETTINGS: AppSettings = {
  projectName: 'FinCore Cloud Platform',
  organizationName: 'VeriTrace Workspace',
  topKPassages: 6,
  minRelevanceScore: 0.25,
  strictEvidenceMode: true,
  requireHumanReviewBelow: 0.78,
};

export function getSettings(userId: string): AppSettings {
  const rows = db
    .prepare(`SELECT key, value FROM user_settings WHERE user_id = ?`)
    .all(userId) as Array<{ key: string; value: string }>;
  const map = new Map<string, string>();
  for (const row of rows) map.set(row.key, row.value);

  const parse = <T>(key: string, fallback: T): T => {
    const raw = map.get(key);
    if (!raw) return fallback;
    try {
      return JSON.parse(raw) as T;
    } catch {
      return fallback;
    }
  };

  return {
    projectName: parse('projectName', DEFAULT_USER_SETTINGS.projectName),
    organizationName: parse('organizationName', DEFAULT_USER_SETTINGS.organizationName),
    topKPassages: parse('topKPassages', DEFAULT_USER_SETTINGS.topKPassages),
    minRelevanceScore: parse('minRelevanceScore', DEFAULT_USER_SETTINGS.minRelevanceScore),
    strictEvidenceMode: parse('strictEvidenceMode', DEFAULT_USER_SETTINGS.strictEvidenceMode),
    requireHumanReviewBelow: parse('requireHumanReviewBelow', DEFAULT_USER_SETTINGS.requireHumanReviewBelow),
  };
}

export function updateSettings(userId: string, partial: Partial<AppSettings>): AppSettings {
  const current = getSettings(userId);
  const next: AppSettings = {
    projectName:
      typeof partial.projectName === 'string' && partial.projectName.trim()
        ? partial.projectName.trim().slice(0, 120)
        : current.projectName,
    organizationName:
      typeof partial.organizationName === 'string' && partial.organizationName.trim()
        ? partial.organizationName.trim().slice(0, 120)
        : current.organizationName,
    topKPassages:
      typeof partial.topKPassages === 'number'
        ? Math.max(2, Math.min(12, Math.round(partial.topKPassages)))
        : current.topKPassages,
    minRelevanceScore:
      typeof partial.minRelevanceScore === 'number'
        ? Math.max(0.05, Math.min(0.9, partial.minRelevanceScore))
        : current.minRelevanceScore,
    strictEvidenceMode:
      typeof partial.strictEvidenceMode === 'boolean'
        ? partial.strictEvidenceMode
        : current.strictEvidenceMode,
    requireHumanReviewBelow:
      typeof partial.requireHumanReviewBelow === 'number'
        ? Math.max(0.3, Math.min(0.99, partial.requireHumanReviewBelow))
        : current.requireHumanReviewBelow,
  };

  const upsert = db.prepare(`
    INSERT INTO user_settings (user_id, key, value) VALUES (?, ?, ?)
    ON CONFLICT(user_id, key) DO UPDATE SET value = excluded.value
  `);
  for (const [k, v] of Object.entries(next)) {
    upsert.run(userId, k, JSON.stringify(v));
  }
  return next;
}

export function logActivity(
  userId: string,
  type: 'document' | 'requirement' | 'audit' | 'remediation' | 'report' | 'comparison',
  title: string,
  detail: string
): void {
  db.prepare(
    `INSERT INTO activity_log (id, user_id, type, title, detail, timestamp) VALUES (?, ?, ?, ?, ?, ?)`
  ).run(crypto.randomUUID(), userId, type, title, detail, new Date().toISOString());
}

initSchema();
