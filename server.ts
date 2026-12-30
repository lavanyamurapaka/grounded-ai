import 'dotenv/config';
import express from 'express';
import multer from 'multer';
import crypto from 'node:crypto';
import path from 'node:path';
import fs from 'node:fs';
import { createServer as createViteServer } from 'vite';
import { db, getSettings, logActivity, updateSettings } from './server/db.ts';
import {
  type AuthenticatedRequest,
  checkRateLimit,
  clearSessionCookie,
  consumePasswordResetToken,
  createPasswordResetToken,
  createSession,
  hashPassword,
  isEmailServiceConfigured,
  isRateLimited,
  isValidEmail,
  normalizeEmail,
  purgeExpiredSessions,
  recordRateLimitFailure,
  requireAuth,
  resetRateLimit,
  resolveSession,
  revokeOtherUserSessions,
  revokeSessionById,
  revokeSessionsForRequest,
  sendPasswordResetEmail,
  setSessionCookie,
  validatePasswordStrength,
  verifyPassword,
} from './server/auth.ts';
import { parseUploadedDocument } from './server/parser.ts';
import {
  extractKeywords,
  isGeminiConfigured,
  lexicalScore,
  normalizeGeminiError,
  runComparisonAnalysis,
} from './server/gemini.ts';
import {
  ensureDemoAssetsLoaded,
  executeComplianceAudit,
  retrieveRelevantPassages,
  saveParsedDocument,
} from './server/auditService.ts';
import type {
  AnalysisRecord,
  AuditRunRecord,
  ComparisonRecord,
  DashboardSummary,
  DocumentRecord,
  EvidenceRef,
  RemediationItemRecord,
  RemediationStatus,
  RequirementRecord,
  RiskFindingRecord,
  RiskSeverity,
} from './src/types/compliance.ts';

const app = express();
app.set('trust proxy', 1);
const PORT = Number(process.env.PORT || 3000);

app.use(express.json({ limit: '5mb' }));

// Security headers (avoid X-Frame-Options because preview runs inside AI Studio iframe)
app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  next();
});

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 15 * 1024 * 1024, files: 10 },
});

function getClientIp(req: express.Request): string {
  const fwd = req.headers['x-forwarded-for'];
  if (typeof fwd === 'string' && fwd.trim()) {
    return fwd.split(',')[0].trim();
  }
  return req.socket.remoteAddress || 'unknown';
}

function mapDocumentRow(row: Record<string, unknown>): DocumentRecord {
  const counts = db
    .prepare(
      `SELECT COUNT(*) as total, SUM(CASE WHEN embedding_json IS NOT NULL THEN 1 ELSE 0 END) as embedded
       FROM passages WHERE document_id = ?`
    )
    .get(String(row.id)) as { total: number; embedded: number | null };

  return {
    id: String(row.id),
    name: String(row.name),
    originalName: String(row.original_name),
    mimeType: String(row.mime_type),
    fileSize: Number(row.file_size),
    pageCount: row.page_count === null ? null : Number(row.page_count),
    passageCount: counts?.total ?? 0,
    embeddedCount: counts?.embedded ?? 0,
    extractionStatus: String(row.extraction_status) as DocumentRecord['extractionStatus'],
    extractionNote: row.extraction_note ? String(row.extraction_note) : null,
    versionDate: row.version_date ? String(row.version_date) : null,
    isDemo: Boolean(row.is_demo),
    uploadedAt: String(row.uploaded_at),
  };
}

function mapRequirementRow(row: Record<string, unknown>): RequirementRecord {
  return {
    id: String(row.id),
    code: String(row.code),
    title: String(row.title),
    description: String(row.description),
    category: String(row.category),
    severityHint: String(row.severity_hint || 'High') as RiskSeverity,
    isDemo: Boolean(row.is_demo),
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
  };
}

function mapAuditRunRow(row: Record<string, unknown>): AuditRunRecord {
  return {
    id: String(row.id),
    projectName: String(row.project_name),
    isDemo: Boolean(row.is_demo),
    documentCount: Number(row.document_count),
    requirementCount: Number(row.requirement_count),
    supportedCount: Number(row.supported_count),
    partialCount: Number(row.partial_count),
    unsupportedCount: Number(row.unsupported_count),
    insufficientCount: Number(row.insufficient_count),
    coveragePct: Number(row.coverage_pct),
    retrievalMode: String(row.retrieval_mode),
    status: String(row.status) as AuditRunRecord['status'],
    errorMessage: row.error_message ? String(row.error_message) : null,
    createdAt: String(row.created_at),
    completedAt: row.completed_at ? String(row.completed_at) : null,
  };
}

function loadAnalysesForRun(auditRunId: string): AnalysisRecord[] {
  const rows = db
    .prepare(`SELECT * FROM analyses WHERE audit_run_id = ? ORDER BY requirement_code ASC`)
    .all(auditRunId) as Array<Record<string, unknown>>;

  const getEvidence = db.prepare(
    `SELECT * FROM evidence_refs WHERE analysis_id = ? ORDER BY relevance_score DESC`
  );

  return rows.map((r) => {
    const evRows = getEvidence.all(String(r.id)) as Array<Record<string, unknown>>;
    const evidence: EvidenceRef[] = evRows.map((e) => ({
      id: String(e.id),
      analysisId: String(e.analysis_id),
      passageId: e.passage_id ? String(e.passage_id) : null,
      documentId: e.document_id ? String(e.document_id) : null,
      documentName: String(e.document_name),
      pageNumber: e.page_number === null ? null : Number(e.page_number),
      sectionHeading: e.section_heading ? String(e.section_heading) : null,
      quotation: String(e.quotation),
      relevanceScore: Number(e.relevance_score),
      classification: String(e.classification) as EvidenceRef['classification'],
      reasoning: String(e.reasoning),
    }));

    let subChecks: AnalysisRecord['subChecks'] = [];
    try {
      subChecks = JSON.parse(String(r.sub_checks_json || '[]'));
    } catch {
      subChecks = [];
    }

    return {
      id: String(r.id),
      auditRunId: String(r.audit_run_id),
      requirementId: String(r.requirement_id),
      requirementCode: String(r.requirement_code),
      requirementTitle: String(r.requirement_title),
      requirementCategory: String(r.requirement_category),
      status: String(r.status) as AnalysisRecord['status'],
      confidenceLabel: String(r.confidence_label) as AnalysisRecord['confidenceLabel'],
      confidenceScore: Number(r.confidence_score),
      requirementSummary: String(r.requirement_summary),
      subChecks,
      reasoning: String(r.reasoning),
      missingEvidence: String(r.missing_evidence),
      contradictoryEvidence: String(r.contradictory_evidence),
      nextSteps: String(r.next_steps),
      humanReviewRequired: Boolean(r.human_review_required),
      humanReviewReason: String(r.human_review_reason),
      retrievalMethod: String(r.retrieval_method) as AnalysisRecord['retrievalMethod'],
      modelUsed: String(r.model_used),
      evidence,
      analyzedAt: String(r.analyzed_at),
    };
  });
}

// ================================================================
// Public Health & Authentication Endpoints
// ================================================================

app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    geminiConfigured: isGeminiConfigured(),
    emailServiceConfigured: isEmailServiceConfigured(),
  });
});

app.get('/api/auth/me', (req, res) => {
  purgeExpiredSessions();
  const resolved = resolveSession(req);
  res.json({
    user: resolved?.user ?? null,
    emailServiceConfigured: isEmailServiceConfigured(),
  });
});

app.post('/api/auth/register', async (req, res) => {
  const ip = getClientIp(req);
  const limit = checkRateLimit(`register:${ip}`, 10, 15 * 60 * 1000);
  if (!limit.allowed) {
    res.setHeader('Retry-After', String(limit.retryAfterSec));
    res.status(429).json({
      error: `Too many registration attempts. Please try again in ${limit.retryAfterSec} seconds.`,
    });
    return;
  }

  const body = (req.body || {}) as Record<string, unknown>;
  const fullName = typeof body.fullName === 'string' ? body.fullName.trim().slice(0, 120) : '';
  const email = normalizeEmail(body.email);
  const password = typeof body.password === 'string' ? body.password : '';
  const confirmPassword = typeof body.confirmPassword === 'string' ? body.confirmPassword : '';
  const acceptedTerms = Boolean(body.acceptedTerms);

  if (!fullName || fullName.length < 2) {
    res.status(400).json({ error: 'Please enter your full name (at least 2 characters).' });
    return;
  }
  if (!isValidEmail(email)) {
    res.status(400).json({ error: 'Please enter a valid email address.' });
    return;
  }
  const pwErr = validatePasswordStrength(password);
  if (pwErr) {
    res.status(400).json({ error: pwErr });
    return;
  }
  if (password !== confirmPassword) {
    res.status(400).json({ error: 'Passwords do not match.' });
    return;
  }
  if (!acceptedTerms) {
    res.status(400).json({ error: 'You must accept the Terms and Conditions to create an account.' });
    return;
  }

  const existing = db
    .prepare(`SELECT id FROM users WHERE LOWER(TRIM(email)) = ? LIMIT 1`)
    .get(email) as { id: string } | undefined;
  if (existing) {
    res.status(409).json({ error: 'An account with this email address is already registered.' });
    return;
  }

  try {
    const passwordHash = await hashPassword(password);
    const id = crypto.randomUUID();
    const now = new Date().toISOString();

    db.prepare(`
      INSERT INTO users (id, full_name, email, password_hash, terms_accepted_at, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `).run(id, fullName, email, passwordHash, now, now, now);

    // Default project name personalized cleanly
    updateSettings(id, {
      projectName: `${fullName.split(' ')[0]}'s Compliance Workspace`,
      organizationName: 'VeriTrace Workspace',
    });

    resetRateLimit(`login:${ip}:${email}`);
    const session = createSession(id, false);
    setSessionCookie(res, session.rawToken, false);

    res.status(201).json({
      user: { id, fullName, email, createdAt: now },
      token: session.rawToken,
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : '';
    if (msg.includes('UNIQUE')) {
      res.status(409).json({ error: 'An account with this email address is already registered.' });
      return;
    }
    res.status(500).json({ error: 'Unable to create account right now. Please try again.' });
  }
});

app.post('/api/auth/login', async (req, res) => {
  const body = (req.body || {}) as Record<string, unknown>;
  const email = normalizeEmail(body.email);
  const password = typeof body.password === 'string' ? body.password : '';
  const rememberMe = Boolean(body.rememberMe);
  const ip = getClientIp(req);
  const ipKey = `login-ip:${ip}`;
  const acctKey = `login:${ip}:${email}`;

  const ipLimit = isRateLimited(ipKey, 30);
  const acctLimit = isRateLimited(acctKey, 5);
  if (ipLimit.limited || acctLimit.limited) {
    const retry = Math.max(ipLimit.retryAfterSec, acctLimit.retryAfterSec);
    res.setHeader('Retry-After', String(retry));
    res.status(429).json({
      error: `Too many failed login attempts. Account temporarily locked — try again in ${Math.ceil(retry / 60)} minute(s).`,
    });
    return;
  }

  if (!isValidEmail(email) || !password) {
    res.status(400).json({ error: 'Please enter both a valid email address and password.' });
    return;
  }

  const userRow = db
    .prepare(
      `SELECT id, full_name, email, password_hash, created_at
       FROM users
       WHERE LOWER(TRIM(email)) = ?
       LIMIT 1`
    )
    .get(email) as
    | { id: string; full_name: string; email: string; password_hash: string; created_at: string }
    | undefined;

  if (!userRow) {
    recordRateLimitFailure(ipKey, 15 * 60 * 1000);
    recordRateLimitFailure(acctKey, 15 * 60 * 1000);
    res.status(401).json({ error: 'Invalid email address or password.' });
    return;
  }

  const valid = await verifyPassword(password, userRow.password_hash);
  if (!valid) {
    recordRateLimitFailure(ipKey, 15 * 60 * 1000);
    recordRateLimitFailure(acctKey, 15 * 60 * 1000);
    res.status(401).json({ error: 'Invalid email address or password.' });
    return;
  }

  resetRateLimit(acctKey);
  purgeExpiredSessions();

  const session = createSession(userRow.id, rememberMe);
  setSessionCookie(res, session.rawToken, rememberMe);

  res.json({
    user: {
      id: userRow.id,
      fullName: userRow.full_name,
      email: userRow.email,
      createdAt: userRow.created_at,
    },
    token: session.rawToken,
  });
});

app.post('/api/auth/logout', (req: AuthenticatedRequest, res) => {
  revokeSessionsForRequest(req);
  clearSessionCookie(res);
  res.json({ loggedOut: true });
});

app.post('/api/auth/forgot-password', async (req, res) => {
  const ip = getClientIp(req);
  const limit = checkRateLimit(`forgot:${ip}`, 5, 15 * 60 * 1000);
  if (!limit.allowed) {
    res.setHeader('Retry-After', String(limit.retryAfterSec));
    res.status(429).json({
      error: `Too many password reset requests. Please try again in ${limit.retryAfterSec} seconds.`,
    });
    return;
  }

  const email = normalizeEmail((req.body as Record<string, unknown>)?.email);
  if (!isValidEmail(email)) {
    res.status(400).json({ error: 'Please enter a valid registered email address.' });
    return;
  }

  if (!isEmailServiceConfigured()) {
    res.status(503).json({
      emailServiceConfigured: false,
      error:
        'Password recovery requires email-service configuration. Set SMTP_HOST, SMTP_USER, and SMTP_PASS in the server environment to send reset links.',
    });
    return;
  }

  // Always respond generically to avoid user enumeration
  const userRow = db
    .prepare(`SELECT id, full_name, email FROM users WHERE email = ? LIMIT 1`)
    .get(email) as { id: string; full_name: string; email: string } | undefined;

  if (userRow) {
    try {
      const rawToken = createPasswordResetToken(userRow.id);
      const baseUrl =
        process.env.APP_URL && process.env.APP_URL !== 'MY_APP_URL'
          ? process.env.APP_URL.replace(/\/$/, '')
          : `${req.protocol}://${req.get('host')}`;
      const resetUrl = `${baseUrl}/?reset_token=${encodeURIComponent(rawToken)}`;
      await sendPasswordResetEmail(userRow.email, userRow.full_name, resetUrl);
    } catch {
      res.status(502).json({
        error: 'Unable to send the password reset email. Verify your SMTP settings and try again.',
      });
      return;
    }
  }

  res.json({
    emailServiceConfigured: true,
    message:
      'If an account exists for that email address, a single-use password reset link (valid for 30 minutes) has been sent.',
  });
});

app.post('/api/auth/reset-password', async (req, res) => {
  const ip = getClientIp(req);
  const limit = checkRateLimit(`reset:${ip}`, 10, 15 * 60 * 1000);
  if (!limit.allowed) {
    res.setHeader('Retry-After', String(limit.retryAfterSec));
    res.status(429).json({ error: 'Too many reset attempts. Please try again later.' });
    return;
  }

  const body = (req.body || {}) as Record<string, unknown>;
  const token = typeof body.token === 'string' ? body.token.trim() : '';
  const password = typeof body.password === 'string' ? body.password : '';
  const confirmPassword = typeof body.confirmPassword === 'string' ? body.confirmPassword : '';

  const pwErr = validatePasswordStrength(password);
  if (pwErr) {
    res.status(400).json({ error: pwErr });
    return;
  }
  if (password !== confirmPassword) {
    res.status(400).json({ error: 'Passwords do not match.' });
    return;
  }

  const consumed = consumePasswordResetToken(token);
  if (!consumed) {
    res.status(400).json({
      error: 'This password reset link is invalid, expired, or has already been used.',
    });
    return;
  }

  const newHash = await hashPassword(password);
  const now = new Date().toISOString();
  db.prepare(`UPDATE users SET password_hash = ?, updated_at = ? WHERE id = ?`).run(
    newHash,
    now,
    consumed.userId
  );
  revokeOtherUserSessions(consumed.userId);
  clearSessionCookie(res);

  res.json({
    reset: true,
    message: 'Your password has been updated. Please log in with your new password.',
  });
});

app.put('/api/auth/profile', requireAuth, (req: AuthenticatedRequest, res) => {
  const userId = req.user!.id;
  const fullName = typeof req.body?.fullName === 'string' ? req.body.fullName.trim().slice(0, 120) : '';
  if (!fullName || fullName.length < 2) {
    res.status(400).json({ error: 'Full name must be at least 2 characters.' });
    return;
  }
  const now = new Date().toISOString();
  db.prepare(`UPDATE users SET full_name = ?, updated_at = ? WHERE id = ?`).run(fullName, now, userId);

  res.json({
    user: {
      ...req.user!,
      fullName,
    },
  });
});

app.post('/api/auth/change-password', requireAuth, async (req: AuthenticatedRequest, res) => {
  const userId = req.user!.id;
  const body = (req.body || {}) as Record<string, unknown>;
  const currentPassword = typeof body.currentPassword === 'string' ? body.currentPassword : '';
  const newPassword = typeof body.newPassword === 'string' ? body.newPassword : '';
  const confirmPassword = typeof body.confirmPassword === 'string' ? body.confirmPassword : '';

  if (!currentPassword) {
    res.status(400).json({ error: 'Current password is required.' });
    return;
  }
  const pwErr = validatePasswordStrength(newPassword);
  if (pwErr) {
    res.status(400).json({ error: pwErr });
    return;
  }
  if (newPassword !== confirmPassword) {
    res.status(400).json({ error: 'New password and confirmation do not match.' });
    return;
  }
  if (currentPassword === newPassword) {
    res.status(400).json({ error: 'New password must be different from your current password.' });
    return;
  }

  const row = db
    .prepare(`SELECT password_hash FROM users WHERE id = ? LIMIT 1`)
    .get(userId) as { password_hash: string } | undefined;
  if (!row) {
    res.status(404).json({ error: 'Account not found.' });
    return;
  }

  const valid = await verifyPassword(currentPassword, row.password_hash);
  if (!valid) {
    res.status(401).json({ error: 'Current password is incorrect.' });
    return;
  }

  const newHash = await hashPassword(newPassword);
  db.prepare(`UPDATE users SET password_hash = ?, updated_at = ? WHERE id = ?`).run(
    newHash,
    new Date().toISOString(),
    userId
  );
  // Revoke any other active sessions on password change
  revokeOtherUserSessions(userId, req.sessionId);

  res.json({ changed: true, message: 'Password updated successfully.' });
});

// ================================================================
// Protected Workspace Endpoints (Strictly Scoped to req.user.id)
// ================================================================

app.get('/api/dashboard', requireAuth, (req: AuthenticatedRequest, res) => {
  const userId = req.user!.id;
  const docRows = db
    .prepare(`SELECT * FROM documents WHERE user_id = ? ORDER BY uploaded_at DESC`)
    .all(userId) as Array<Record<string, unknown>>;
  const docs = docRows.map(mapDocumentRow);

  const reqCount = (
    db.prepare(`SELECT COUNT(*) as c FROM requirements WHERE user_id = ?`).get(userId) as { c: number }
  ).c;
  const totalPassages = docs.reduce((s, d) => s + d.passageCount, 0);
  const embeddedPassages = docs.reduce((s, d) => s + d.embeddedCount, 0);
  const ocrNeededDocuments = docs.filter((d) => d.extractionStatus === 'ocr_needed').length;

  const latestRow = db
    .prepare(
      `SELECT * FROM audit_runs WHERE user_id = ? AND status = 'completed'
       ORDER BY completed_at DESC, created_at DESC LIMIT 1`
    )
    .get(userId) as Record<string, unknown> | undefined;

  const latestAudit = latestRow ? mapAuditRunRow(latestRow) : null;

  let riskDistribution: Array<{ severity: RiskSeverity; count: number }> = [
    { severity: 'Critical', count: 0 },
    { severity: 'High', count: 0 },
    { severity: 'Medium', count: 0 },
    { severity: 'Low', count: 0 },
  ];
  let highRiskCount = 0;
  let criticalRiskCount = 0;
  let openRemediations = 0;
  let topUnresolved: DashboardSummary['topUnresolved'] = [];

  if (latestAudit) {
    const rfCounts = db
      .prepare(`SELECT severity, COUNT(*) as c FROM risk_findings WHERE audit_run_id = ? GROUP BY severity`)
      .all(latestAudit.id) as Array<{ severity: RiskSeverity; c: number }>;
    const countMap = new Map<string, number>();
    for (const row of rfCounts) countMap.set(row.severity, row.c);
    riskDistribution = (['Critical', 'High', 'Medium', 'Low'] as RiskSeverity[]).map((sev) => ({
      severity: sev,
      count: countMap.get(sev) ?? 0,
    }));
    criticalRiskCount = countMap.get('Critical') ?? 0;
    highRiskCount = countMap.get('High') ?? 0;

    const remRow = db
      .prepare(
        `SELECT COUNT(*) as c FROM remediations r
         JOIN analyses a ON a.id = r.analysis_id
         WHERE a.audit_run_id = ? AND r.tracking_status != 'Resolved'`
      )
      .get(latestAudit.id) as { c: number };
    openRemediations = remRow.c;

    const unresolvedRows = db
      .prepare(
        `SELECT id, requirement_code, requirement_title, requirement_category, status, missing_evidence
         FROM analyses
         WHERE audit_run_id = ? AND status != 'SUPPORTED'
         ORDER BY CASE status WHEN 'UNSUPPORTED' THEN 1 WHEN 'PARTIALLY SUPPORTED' THEN 2 ELSE 3 END
         LIMIT 5`
      )
      .all(latestAudit.id) as Array<Record<string, unknown>>;

    topUnresolved = unresolvedRows.map((r) => ({
      id: String(r.id),
      requirementCode: String(r.requirement_code),
      requirementTitle: String(r.requirement_title),
      category: String(r.requirement_category),
      status: String(r.status) as AnalysisRecord['status'],
      missingEvidence: String(r.missing_evidence),
    }));
  }

  const activityRows = db
    .prepare(
      `SELECT id, type, title, detail, timestamp FROM activity_log
       WHERE user_id = ? ORDER BY timestamp DESC LIMIT 12`
    )
    .all(userId) as Array<Record<string, unknown>>;

  const summary: DashboardSummary = {
    totalDocuments: docs.length,
    ocrNeededDocuments,
    totalPassages,
    embeddedPassages,
    totalRequirements: reqCount,
    analyzedRequirements: latestAudit ? latestAudit.requirementCount : 0,
    supportedCount: latestAudit ? latestAudit.supportedCount : 0,
    partialCount: latestAudit ? latestAudit.partialCount : 0,
    unsupportedCount: latestAudit ? latestAudit.unsupportedCount : 0,
    insufficientCount: latestAudit ? latestAudit.insufficientCount : 0,
    complianceCoveragePct: latestAudit ? latestAudit.coveragePct : 0,
    highRiskCount,
    criticalRiskCount,
    openRemediations,
    latestAudit,
    riskDistribution,
    topUnresolved,
    documentStats: docs.slice(0, 6).map((d) => ({
      id: d.id,
      name: d.originalName,
      pageCount: d.pageCount,
      passageCount: d.passageCount,
      embeddedCount: d.embeddedCount,
      extractionStatus: d.extractionStatus,
      uploadedAt: d.uploadedAt,
    })),
    recentActivity: activityRows.map((a) => ({
      id: String(a.id),
      type: String(a.type) as DashboardSummary['recentActivity'][number]['type'],
      title: String(a.title),
      detail: String(a.detail),
      timestamp: String(a.timestamp),
    })),
    geminiConfigured: isGeminiConfigured(),
  };

  res.json(summary);
});

// Documents
app.get('/api/documents', requireAuth, (req: AuthenticatedRequest, res) => {
  const rows = db
    .prepare(`SELECT * FROM documents WHERE user_id = ? ORDER BY uploaded_at DESC`)
    .all(req.user!.id) as Array<Record<string, unknown>>;
  res.json(rows.map(mapDocumentRow));
});

app.post('/api/documents/upload', requireAuth, upload.array('files', 10), async (req: AuthenticatedRequest, res) => {
  try {
    const files = (req.files as Express.Multer.File[]) || [];
    if (!files.length) {
      res.status(400).json({ error: 'Please select at least one PDF, DOCX, or TXT file.' });
      return;
    }

    const uploaded: DocumentRecord[] = [];
    for (const file of files) {
      const safeName = path.basename(file.originalname).replace(/[\r\n]/g, ' ').slice(0, 180);
      const parsed = await parseUploadedDocument(file.buffer, safeName, file.mimetype);
      const saved = await saveParsedDocument({
        userId: req.user!.id,
        name: safeName,
        originalName: safeName,
        mimeType: file.mimetype || 'application/octet-stream',
        fileSize: file.size,
        parsed,
        isDemo: false,
      });
      uploaded.push(saved);
    }

    res.status(201).json({ documents: uploaded });
  } catch (err) {
    res.status(500).json({
      error: err instanceof Error ? err.message : 'Failed to process uploaded document.',
    });
  }
});

app.get('/api/documents/:id/passages', requireAuth, (req: AuthenticatedRequest, res) => {
  const docId = String(req.params.id);
  const query = typeof req.query.q === 'string' ? req.query.q.trim() : '';

  const docRow = db
    .prepare(`SELECT * FROM documents WHERE id = ? AND user_id = ?`)
    .get(docId, req.user!.id) as Record<string, unknown> | undefined;
  if (!docRow) {
    res.status(404).json({ error: 'Document not found.' });
    return;
  }

  let rows: Array<Record<string, unknown>>;
  if (query) {
    const likeTerm = `%${query}%`;
    rows = db
      .prepare(
        `SELECT id, document_id, page_number, section_heading, content, char_offset,
                CASE WHEN embedding_json IS NOT NULL THEN 1 ELSE 0 END as has_embedding
         FROM passages
         WHERE document_id = ? AND (content LIKE ? OR section_heading LIKE ?)
         ORDER BY COALESCE(page_number, 0) ASC, char_offset ASC`
      )
      .all(docId, likeTerm, likeTerm) as Array<Record<string, unknown>>;
  } else {
    rows = db
      .prepare(
        `SELECT id, document_id, page_number, section_heading, content, char_offset,
                CASE WHEN embedding_json IS NOT NULL THEN 1 ELSE 0 END as has_embedding
         FROM passages
         WHERE document_id = ?
         ORDER BY COALESCE(page_number, 0) ASC, char_offset ASC`
      )
      .all(docId) as Array<Record<string, unknown>>;
  }

  res.json({
    document: mapDocumentRow(docRow),
    passages: rows.map((p) => ({
      id: String(p.id),
      documentId: String(p.document_id),
      pageNumber: p.page_number === null ? null : Number(p.page_number),
      sectionHeading: p.section_heading ? String(p.section_heading) : null,
      content: String(p.content),
      charOffset: Number(p.char_offset),
      hasEmbedding: Boolean(p.has_embedding),
    })),
  });
});

app.delete('/api/documents/:id', requireAuth, (req: AuthenticatedRequest, res) => {
  const docId = String(req.params.id);
  const existing = db
    .prepare(`SELECT original_name FROM documents WHERE id = ? AND user_id = ?`)
    .get(docId, req.user!.id) as { original_name: string } | undefined;
  if (!existing) {
    res.status(404).json({ error: 'Document not found.' });
    return;
  }
  db.prepare(`DELETE FROM documents WHERE id = ? AND user_id = ?`).run(docId, req.user!.id);
  logActivity(req.user!.id, 'document', `Deleted ${existing.original_name}`, 'Removed document and its extracted passages.');
  res.json({ deleted: true });
});

// Requirements
app.get('/api/requirements', requireAuth, (req: AuthenticatedRequest, res) => {
  const rows = db
    .prepare(`SELECT * FROM requirements WHERE user_id = ? ORDER BY code ASC`)
    .all(req.user!.id) as Array<Record<string, unknown>>;
  res.json(rows.map(mapRequirementRow));
});

app.post('/api/requirements', requireAuth, (req: AuthenticatedRequest, res) => {
  const body = req.body as Record<string, unknown>;
  const code = String(body.code || '').trim().toUpperCase().slice(0, 32);
  const title = String(body.title || '').trim().slice(0, 200);
  const description = String(body.description || '').trim().slice(0, 2000);
  const category = String(body.category || 'API Security').trim().slice(0, 80);
  const severityHint = String(body.severityHint || 'High') as RiskSeverity;

  if (!code || !title || !description) {
    res.status(400).json({ error: 'Requirement code, title, and description are required.' });
    return;
  }

  const validSeverities = new Set(['Critical', 'High', 'Medium', 'Low']);
  const safeSeverity = validSeverities.has(severityHint) ? severityHint : 'High';
  const id = crypto.randomUUID();
  const now = new Date().toISOString();

  try {
    db.prepare(`
      INSERT INTO requirements (
        id, user_id, code, title, description, category, severity_hint, is_demo, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, 0, ?, ?)
    `).run(id, req.user!.id, code, title, description, category, safeSeverity, now, now);

    logActivity(req.user!.id, 'requirement', `Added ${code}`, title);
    res.status(201).json({
      id,
      code,
      title,
      description,
      category,
      severityHint: safeSeverity,
      isDemo: false,
      createdAt: now,
      updatedAt: now,
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : '';
    if (msg.includes('UNIQUE')) {
      res.status(409).json({ error: `Requirement ID "${code}" already exists in your workspace.` });
      return;
    }
    res.status(500).json({ error: 'Unable to save requirement.' });
  }
});

app.put('/api/requirements/:id', requireAuth, (req: AuthenticatedRequest, res) => {
  const id = String(req.params.id);
  const existing = db
    .prepare(`SELECT * FROM requirements WHERE id = ? AND user_id = ?`)
    .get(id, req.user!.id) as Record<string, unknown> | undefined;
  if (!existing) {
    res.status(404).json({ error: 'Requirement not found.' });
    return;
  }

  const body = req.body as Record<string, unknown>;
  const code = String(body.code ?? existing.code).trim().toUpperCase().slice(0, 32);
  const title = String(body.title ?? existing.title).trim().slice(0, 200);
  const description = String(body.description ?? existing.description).trim().slice(0, 2000);
  const category = String(body.category ?? existing.category).trim().slice(0, 80);
  const severityHint = String(body.severityHint ?? existing.severity_hint) as RiskSeverity;
  const validSeverities = new Set(['Critical', 'High', 'Medium', 'Low']);
  const safeSeverity = validSeverities.has(severityHint) ? severityHint : 'High';
  const now = new Date().toISOString();

  if (!code || !title || !description) {
    res.status(400).json({ error: 'Requirement code, title, and description are required.' });
    return;
  }

  try {
    db.prepare(`
      UPDATE requirements
      SET code = ?, title = ?, description = ?, category = ?, severity_hint = ?, updated_at = ?
      WHERE id = ? AND user_id = ?
    `).run(code, title, description, category, safeSeverity, now, id, req.user!.id);
    res.json({
      id,
      code,
      title,
      description,
      category,
      severityHint: safeSeverity,
      isDemo: Boolean(existing.is_demo),
      createdAt: String(existing.created_at),
      updatedAt: now,
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : '';
    if (msg.includes('UNIQUE')) {
      res.status(409).json({ error: `Requirement ID "${code}" already exists in your workspace.` });
      return;
    }
    res.status(500).json({ error: 'Failed to update requirement.' });
  }
});

app.delete('/api/requirements/:id', requireAuth, (req: AuthenticatedRequest, res) => {
  const id = String(req.params.id);
  const existing = db
    .prepare(`SELECT code FROM requirements WHERE id = ? AND user_id = ?`)
    .get(id, req.user!.id) as { code: string } | undefined;
  if (!existing) {
    res.status(404).json({ error: 'Requirement not found.' });
    return;
  }
  db.prepare(`DELETE FROM requirements WHERE id = ? AND user_id = ?`).run(id, req.user!.id);
  logActivity(req.user!.id, 'requirement', `Deleted ${existing.code}`, 'Removed compliance requirement from library.');
  res.json({ deleted: true });
});

function parseCsvRows(csvText: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let inQuotes = false;

  for (let i = 0; i < csvText.length; i++) {
    const ch = csvText[i];
    const next = csvText[i + 1];
    if (inQuotes) {
      if (ch === '"' && next === '"') {
        field += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        field += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      row.push(field.trim());
      field = '';
    } else if (ch === '\n' || (ch === '\r' && next === '\n')) {
      row.push(field.trim());
      if (row.some((cell) => cell.length > 0)) rows.push(row);
      row = [];
      field = '';
      if (ch === '\r') i++;
    } else {
      field += ch;
    }
  }
  row.push(field.trim());
  if (row.some((cell) => cell.length > 0)) rows.push(row);
  return rows;
}

app.post('/api/requirements/import-csv', requireAuth, (req: AuthenticatedRequest, res) => {
  const csvText = String((req.body as Record<string, unknown>)?.csvText || '').trim();
  if (!csvText) {
    res.status(400).json({ error: 'CSV content is empty.' });
    return;
  }

  const rows = parseCsvRows(csvText);
  if (rows.length < 2) {
    res.status(400).json({ error: 'CSV must include a header row and at least one requirement row.' });
    return;
  }

  const header = rows[0].map((h) => h.toLowerCase());
  const idxCode = header.findIndex((h) => h.includes('code') || h === 'id');
  const idxTitle = header.findIndex((h) => h.includes('title') || h.includes('name'));
  const idxDesc = header.findIndex((h) => h.includes('desc') || h.includes('requirement') || h.includes('text'));
  const idxCat = header.findIndex((h) => h.includes('cat'));
  const idxSev = header.findIndex((h) => h.includes('sev') || h.includes('risk'));

  const now = new Date().toISOString();
  const upsert = db.prepare(`
    INSERT INTO requirements (id, user_id, code, title, description, category, severity_hint, is_demo, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, 0, ?, ?)
    ON CONFLICT(user_id, code) DO UPDATE SET
      title = excluded.title,
      description = excluded.description,
      category = excluded.category,
      severity_hint = excluded.severity_hint,
      updated_at = excluded.updated_at
  `);

  let imported = 0;
  for (let i = 1; i < rows.length; i++) {
    const r = rows[i];
    const code = (idxCode >= 0 ? r[idxCode] : r[0] || `REQ-${String(i).padStart(3, '0')}`).toUpperCase().slice(0, 32);
    const title = (idxTitle >= 0 ? r[idxTitle] : r[1] || code).slice(0, 200);
    const description = (idxDesc >= 0 ? r[idxDesc] : r[2] || title).slice(0, 2000);
    const category = (idxCat >= 0 ? r[idxCat] : 'API Security').slice(0, 80) || 'API Security';
    const rawSev = (idxSev >= 0 ? r[idxSev] : 'High') || 'High';
    const severity = ['Critical', 'High', 'Medium', 'Low'].includes(rawSev) ? rawSev : 'High';

    if (!code || !description) continue;
    upsert.run(crypto.randomUUID(), req.user!.id, code, title, description, category, severity, now, now);
    imported++;
  }

  logActivity(req.user!.id, 'requirement', `Imported ${imported} CSV requirements`, 'Updated requirement library from CSV upload.');
  res.json({ imported });
});

app.post('/api/requirements/load-samples', requireAuth, async (req: AuthenticatedRequest, res) => {
  try {
    const result = await ensureDemoAssetsLoaded(req.user!.id);
    res.json(result);
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : 'Unable to load samples.' });
  }
});

// Audits
app.get('/api/audits', requireAuth, (req: AuthenticatedRequest, res) => {
  const rows = db
    .prepare(`SELECT * FROM audit_runs WHERE user_id = ? ORDER BY created_at DESC`)
    .all(req.user!.id) as Array<Record<string, unknown>>;
  res.json(rows.map(mapAuditRunRow));
});

app.get('/api/audits/:id', requireAuth, (req: AuthenticatedRequest, res) => {
  const id = String(req.params.id);
  const row = db
    .prepare(`SELECT * FROM audit_runs WHERE id = ? AND user_id = ?`)
    .get(id, req.user!.id) as Record<string, unknown> | undefined;
  if (!row) {
    res.status(404).json({ error: 'Audit run not found.' });
    return;
  }
  const analyses = loadAnalysesForRun(id);
  res.json({ audit: mapAuditRunRow(row), analyses });
});

app.post('/api/audits/run', requireAuth, async (req: AuthenticatedRequest, res) => {
  try {
    const body = (req.body || {}) as {
      projectName?: string;
      documentIds?: string[];
      requirementIds?: string[];
    };
    const audit = await executeComplianceAudit({
      userId: req.user!.id,
      projectName: body.projectName,
      documentIds: Array.isArray(body.documentIds) && body.documentIds.length > 0 ? body.documentIds : undefined,
      requirementIds: Array.isArray(body.requirementIds) && body.requirementIds.length > 0 ? body.requirementIds : undefined,
      isDemo: false,
    });
    const analyses = loadAnalysesForRun(audit.id);
    res.status(201).json({ audit, analyses });
  } catch (err) {
    const mapped = normalizeGeminiError(err);
    res.status(mapped.status).json({ error: mapped.message });
  }
});

app.post('/api/demo/run', requireAuth, async (req: AuthenticatedRequest, res) => {
  try {
    const seeded = await ensureDemoAssetsLoaded(req.user!.id);
    const audit = await executeComplianceAudit({
      userId: req.user!.id,
      projectName: 'FinCore Cloud Platform (Demo Audit)',
      documentIds: seeded.documentIds,
      requirementIds: seeded.requirementIds,
      isDemo: true,
    });
    const analyses = loadAnalysesForRun(audit.id);
    res.status(201).json({ audit, analyses, seeded });
  } catch (err) {
    const mapped = normalizeGeminiError(err);
    res.status(mapped.status).json({ error: mapped.message });
  }
});

// Risks
app.get('/api/risks', requireAuth, (req: AuthenticatedRequest, res) => {
  const auditRunId = typeof req.query.auditRunId === 'string' && req.query.auditRunId ? req.query.auditRunId : null;
  let targetRunId = auditRunId;
  if (targetRunId) {
    const owned = db
      .prepare(`SELECT id FROM audit_runs WHERE id = ? AND user_id = ?`)
      .get(targetRunId, req.user!.id) as { id: string } | undefined;
    if (!owned) {
      res.status(404).json({ error: 'Audit run not found.' });
      return;
    }
  } else {
    const latest = db
      .prepare(`SELECT id FROM audit_runs WHERE user_id = ? AND status = 'completed' ORDER BY completed_at DESC, created_at DESC LIMIT 1`)
      .get(req.user!.id) as { id: string } | undefined;
    targetRunId = latest?.id ?? null;
  }
  if (!targetRunId) {
    res.json({ auditRunId: null, risks: [] });
    return;
  }

  const rows = db
    .prepare(
      `SELECT * FROM risk_findings WHERE audit_run_id = ?
       ORDER BY CASE severity WHEN 'Critical' THEN 1 WHEN 'High' THEN 2 WHEN 'Medium' THEN 3 ELSE 4 END, created_at DESC`
    )
    .all(targetRunId) as Array<Record<string, unknown>>;

  const risks: RiskFindingRecord[] = rows.map((r) => ({
    id: String(r.id),
    auditRunId: String(r.audit_run_id),
    analysisId: String(r.analysis_id),
    requirementId: String(r.requirement_id),
    requirementCode: String(r.requirement_code),
    title: String(r.title),
    explanation: String(r.explanation),
    findingType: String(r.finding_type) as RiskFindingRecord['findingType'],
    severity: String(r.severity) as RiskSeverity,
    sourceEvidence: String(r.source_evidence),
    documentName: r.document_name ? String(r.document_name) : null,
    pageNumber: r.page_number === null ? null : Number(r.page_number),
    suggestedAction: String(r.suggested_action),
    createdAt: String(r.created_at),
  }));

  res.json({ auditRunId: targetRunId, risks });
});

// Remediations
app.get('/api/remediations', requireAuth, (req: AuthenticatedRequest, res) => {
  const auditRunId = typeof req.query.auditRunId === 'string' && req.query.auditRunId ? req.query.auditRunId : null;
  let targetRunId = auditRunId;
  if (targetRunId) {
    const owned = db
      .prepare(`SELECT id FROM audit_runs WHERE id = ? AND user_id = ?`)
      .get(targetRunId, req.user!.id) as { id: string } | undefined;
    if (!owned) {
      res.status(404).json({ error: 'Audit run not found.' });
      return;
    }
  } else {
    const latest = db
      .prepare(`SELECT id FROM audit_runs WHERE user_id = ? AND status = 'completed' ORDER BY completed_at DESC, created_at DESC LIMIT 1`)
      .get(req.user!.id) as { id: string } | undefined;
    targetRunId = latest?.id ?? null;
  }
  if (!targetRunId) {
    res.json({ auditRunId: null, items: [] });
    return;
  }

  const rows = db
    .prepare(
      `SELECT r.* FROM remediations r
       JOIN analyses a ON a.id = r.analysis_id
       WHERE a.audit_run_id = ?
       ORDER BY CASE r.tracking_status WHEN 'Open' THEN 1 WHEN 'In Progress' THEN 2 ELSE 3 END, r.requirement_code ASC`
    )
    .all(targetRunId) as Array<Record<string, unknown>>;

  const items: RemediationItemRecord[] = rows.map((r) => {
    let steps: string[] = [];
    try {
      steps = JSON.parse(String(r.verification_steps_json || '[]'));
    } catch {
      steps = [];
    }
    return {
      id: String(r.id),
      analysisId: String(r.analysis_id),
      requirementId: String(r.requirement_id),
      requirementCode: String(r.requirement_code),
      requirementTitle: String(r.requirement_title),
      complianceStatus: String(r.compliance_status) as RemediationItemRecord['complianceStatus'],
      whatIsMissing: String(r.what_is_missing),
      whyItMatters: String(r.why_it_matters),
      recommendedAction: String(r.recommended_action),
      exampleDocumentation: String(r.example_documentation),
      verificationSteps: steps,
      trackingStatus: String(r.tracking_status) as RemediationStatus,
      updatedAt: String(r.updated_at),
    };
  });

  res.json({ auditRunId: targetRunId, items });
});

app.patch('/api/remediations/:id', requireAuth, (req: AuthenticatedRequest, res) => {
  const id = String(req.params.id);
  const status = String((req.body as Record<string, unknown>)?.trackingStatus || '') as RemediationStatus;
  if (!['Open', 'In Progress', 'Resolved'].includes(status)) {
    res.status(400).json({ error: 'Invalid tracking status.' });
    return;
  }
  const existing = db
    .prepare(
      `SELECT r.requirement_code FROM remediations r
       JOIN analyses a ON a.id = r.analysis_id
       JOIN audit_runs ar ON ar.id = a.audit_run_id
       WHERE r.id = ? AND ar.user_id = ?`
    )
    .get(id, req.user!.id) as { requirement_code: string } | undefined;
  if (!existing) {
    res.status(404).json({ error: 'Remediation item not found.' });
    return;
  }
  const now = new Date().toISOString();
  db.prepare(`UPDATE remediations SET tracking_status = ?, updated_at = ? WHERE id = ?`).run(status, now, id);
  logActivity(
    req.user!.id,
    'remediation',
    `Marked ${existing.requirement_code} as ${status}`,
    'User tracking status updated (technical re-verification requires a new audit).'
  );
  res.json({ id, trackingStatus: status, updatedAt: now });
});

// Comparisons
app.get('/api/comparisons', requireAuth, (req: AuthenticatedRequest, res) => {
  const rows = db
    .prepare(`SELECT * FROM comparisons WHERE user_id = ? ORDER BY created_at DESC LIMIT 20`)
    .all(req.user!.id) as Array<Record<string, unknown>>;

  const items: ComparisonRecord[] = rows.map((r) => ({
    id: String(r.id),
    requirementId: r.requirement_id ? String(r.requirement_id) : null,
    requirementText: String(r.requirement_text),
    keywordTerms: JSON.parse(String(r.keyword_terms_json || '[]')),
    keywordMatchCount: Number(r.keyword_match_count),
    keywordTopMatches: JSON.parse(String(r.keyword_top_matches_json || '[]')),
    keywordVerdict: String(r.keyword_verdict),
    semanticTopMatches: JSON.parse(String(r.semantic_top_matches_json || '[]')),
    aiStatus: String(r.ai_status) as ComparisonRecord['aiStatus'],
    aiExplanation: String(r.ai_explanation),
    differenceSummary: String(r.difference_summary),
    falsePositiveDetected: Boolean(r.false_positive_detected),
    falsePositiveReason: String(r.false_positive_reason),
    retrievalMethod: String(r.retrieval_method) as ComparisonRecord['retrievalMethod'],
    createdAt: String(r.created_at),
  }));

  res.json(items);
});

app.post('/api/comparisons/run', requireAuth, async (req: AuthenticatedRequest, res) => {
  try {
    const body = req.body as { requirementId?: string; requirementText?: string };
    let requirementText = String(body.requirementText || '').trim();
    const requirementId = body.requirementId ? String(body.requirementId) : null;

    if (!requirementText && requirementId) {
      const r = db
        .prepare(`SELECT title, description FROM requirements WHERE id = ? AND user_id = ?`)
        .get(requirementId, req.user!.id) as { title: string; description: string } | undefined;
      if (r) requirementText = `${r.title}: ${r.description}`;
    }

    if (!requirementText) {
      res.status(400).json({ error: 'Enter a requirement or select one from the library to compare.' });
      return;
    }

    const allPassages = db
      .prepare(
        `SELECT p.id, p.document_id, d.original_name as document_name,
                p.page_number, p.section_heading, p.content
         FROM passages p
         JOIN documents d ON d.id = p.document_id
         WHERE d.user_id = ? AND d.extraction_status = 'processed'`
      )
      .all(req.user!.id) as Array<{
      id: string;
      document_id: string;
      document_name: string;
      page_number: number | null;
      section_heading: string | null;
      content: string;
    }>;

    if (!allPassages.length) {
      res.status(400).json({ error: 'Upload at least one processed document first to run a comparison.' });
      return;
    }

    const keywordTerms = extractKeywords(requirementText);
    const kwScored = allPassages
      .map((p) => {
        const lex = lexicalScore(requirementText, p.content);
        return {
          passageId: p.id,
          documentName: p.document_name,
          pageNumber: p.page_number,
          sectionHeading: p.section_heading,
          content: p.content,
          matchedTerms: lex.matchedTerms,
          keywordScore: lex.score,
        };
      })
      .filter((m) => m.matchedTerms.length > 0)
      .sort((a, b) => b.keywordScore - a.keywordScore);

    const keywordTopMatches = kwScored.slice(0, 3);
    const keywordVerdict =
      keywordTopMatches.length > 0 && keywordTopMatches[0].keywordScore >= 0.35
        ? 'Likely Match (Keyword overlap detected)'
        : keywordTopMatches.length > 0
          ? 'Weak Keyword Hit'
          : 'No Keyword Matches Found';

    const retrieved = await retrieveRelevantPassages(req.user!.id, requirementText, { topK: 3, minScore: 0.1 });
    const semanticTopMatches = retrieved.passages.map((p) => ({
      passageId: p.id,
      documentName: p.documentName,
      pageNumber: p.pageNumber,
      sectionHeading: p.sectionHeading,
      content: p.content,
      similarityScore: p.similarityScore,
    }));

    const aiComp = await runComparisonAnalysis({
      requirementText,
      keywordVerdict,
      keywordMatches: keywordTopMatches,
      semanticMatches: semanticTopMatches,
    });

    const id = crypto.randomUUID();
    const createdAt = new Date().toISOString();

    db.prepare(`
      INSERT INTO comparisons (
        id, user_id, requirement_id, requirement_text, keyword_terms_json, keyword_match_count,
        keyword_top_matches_json, keyword_verdict, semantic_top_matches_json,
        ai_status, ai_explanation, difference_summary, false_positive_detected,
        false_positive_reason, retrieval_method, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      id,
      req.user!.id,
      requirementId,
      requirementText,
      JSON.stringify(keywordTerms),
      kwScored.length,
      JSON.stringify(keywordTopMatches),
      keywordVerdict,
      JSON.stringify(semanticTopMatches),
      aiComp.aiStatus,
      aiComp.aiExplanation,
      aiComp.differenceSummary,
      aiComp.falsePositiveDetected ? 1 : 0,
      aiComp.falsePositiveReason,
      retrieved.method,
      createdAt
    );

    logActivity(
      req.user!.id,
      'comparison',
      aiComp.falsePositiveDetected ? 'Keyword false positive caught' : 'Keyword vs AI comparison completed',
      `Keyword: "${keywordVerdict}" vs AI: ${aiComp.aiStatus}`
    );

    const record: ComparisonRecord = {
      id,
      requirementId,
      requirementText,
      keywordTerms,
      keywordMatchCount: kwScored.length,
      keywordTopMatches,
      keywordVerdict,
      semanticTopMatches,
      aiStatus: aiComp.aiStatus,
      aiExplanation: aiComp.aiExplanation,
      differenceSummary: aiComp.differenceSummary,
      falsePositiveDetected: aiComp.falsePositiveDetected,
      falsePositiveReason: aiComp.falsePositiveReason,
      retrievalMethod: retrieved.method,
      createdAt,
    };

    res.status(201).json(record);
  } catch (err) {
    const mapped = normalizeGeminiError(err);
    res.status(mapped.status).json({ error: mapped.message });
  }
});

// Reports
app.get('/api/reports', requireAuth, (req: AuthenticatedRequest, res) => {
  const rows = db
    .prepare(`SELECT * FROM reports WHERE user_id = ? ORDER BY created_at DESC LIMIT 30`)
    .all(req.user!.id) as Array<Record<string, unknown>>;
  res.json(
    rows.map((r) => ({
      id: String(r.id),
      auditRunId: String(r.audit_run_id),
      projectName: String(r.project_name),
      format: String(r.format) as 'PDF' | 'CSV',
      documentCount: Number(r.document_count),
      requirementCount: Number(r.requirement_count),
      coveragePct: Number(r.coverage_pct),
      createdAt: String(r.created_at),
    }))
  );
});

app.post('/api/reports/record', requireAuth, (req: AuthenticatedRequest, res) => {
  const body = req.body as { auditRunId?: string; format?: 'PDF' | 'CSV' };
  const auditRunId = String(body.auditRunId || '');
  const format = body.format === 'CSV' ? 'CSV' : 'PDF';

  const runRow = db
    .prepare(`SELECT * FROM audit_runs WHERE id = ? AND user_id = ?`)
    .get(auditRunId, req.user!.id) as Record<string, unknown> | undefined;
  if (!runRow) {
    res.status(404).json({ error: 'Audit run not found.' });
    return;
  }

  const id = crypto.randomUUID();
  const createdAt = new Date().toISOString();
  db.prepare(`
    INSERT INTO reports (id, user_id, audit_run_id, project_name, format, document_count, requirement_count, coverage_pct, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    id,
    req.user!.id,
    auditRunId,
    String(runRow.project_name),
    format,
    Number(runRow.document_count),
    Number(runRow.requirement_count),
    Number(runRow.coverage_pct),
    createdAt
  );

  logActivity(
    req.user!.id,
    'report',
    `Exported ${format} audit report`,
    `${String(runRow.project_name)} (${Number(runRow.requirement_count)} requirements)`
  );
  res.status(201).json({
    id,
    auditRunId,
    projectName: String(runRow.project_name),
    format,
    documentCount: Number(runRow.document_count),
    requirementCount: Number(runRow.requirement_count),
    coveragePct: Number(runRow.coverage_pct),
    createdAt,
  });
});

// Settings (per user)
app.get('/api/settings', requireAuth, (req: AuthenticatedRequest, res) => {
  res.json({ settings: getSettings(req.user!.id), geminiConfigured: isGeminiConfigured() });
});

app.put('/api/settings', requireAuth, (req: AuthenticatedRequest, res) => {
  const updated = updateSettings(req.user!.id, req.body || {});
  res.json({ settings: updated, geminiConfigured: isGeminiConfigured() });
});

// Reset ONLY the authenticated user's workspace data
app.post('/api/workspace/reset', requireAuth, (req: AuthenticatedRequest, res) => {
  const userId = req.user!.id;
  db.prepare(`DELETE FROM reports WHERE user_id = ?`).run(userId);
  db.prepare(`DELETE FROM comparisons WHERE user_id = ?`).run(userId);
  db.prepare(`DELETE FROM audit_runs WHERE user_id = ?`).run(userId);
  db.prepare(`DELETE FROM documents WHERE user_id = ?`).run(userId);
  db.prepare(`DELETE FROM requirements WHERE user_id = ?`).run(userId);
  db.prepare(`DELETE FROM activity_log WHERE user_id = ?`).run(userId);
  res.json({ reset: true });
});

// Vite / Static asset integration
async function startServer() {
  const isProd = process.env.NODE_ENV === 'production';

  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get('*', (req, res, next) => {
        if (req.path.startsWith('/api/')) return next();
        res.sendFile(path.join(distDir, 'index.html'));
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`VeriTrace AI server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
