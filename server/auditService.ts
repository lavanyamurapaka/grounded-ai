import crypto from 'node:crypto';
import { db, getSettings, logActivity } from './db.ts';
import { DEMO_DOCUMENTS, DEMO_REQUIREMENTS } from './demoData.ts';
import { parsePlainTextDocument, type ParsedDocument } from './parser.ts';
import {
  AUDIT_MODEL,
  cosineSimilarity,
  embedTexts,
  isGeminiConfigured,
  lexicalScore,
  runGroundedRequirementAudit,
} from './gemini.ts';
import type {
  AuditRunRecord,
  DocumentRecord,
  PassageRecord,
  RequirementRecord,
} from '../src/types/compliance.ts';

interface PassageRow {
  id: string;
  document_id: string;
  document_name: string;
  page_number: number | null;
  section_heading: string | null;
  content: string;
  char_offset: number;
  embedding_json: string | null;
}

export async function saveParsedDocument(params: {
  userId: string;
  name: string;
  originalName: string;
  mimeType: string;
  fileSize: number;
  parsed: ParsedDocument;
  versionDate?: string | null;
  isDemo?: boolean;
}): Promise<DocumentRecord> {
  const docId = crypto.randomUUID();
  const uploadedAt = new Date().toISOString();

  db.prepare(`
    INSERT INTO documents (
      id, user_id, name, original_name, mime_type, file_size, page_count,
      extraction_status, extraction_note, version_date, is_demo, uploaded_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    docId,
    params.userId,
    params.name,
    params.originalName,
    params.mimeType,
    params.fileSize,
    params.parsed.pageCount,
    params.parsed.extractionStatus,
    params.parsed.extractionNote,
    params.versionDate ?? params.parsed.versionDate,
    params.isDemo ? 1 : 0,
    uploadedAt
  );

  let embeddedCount = 0;
  if (params.parsed.passages.length > 0) {
    const texts = params.parsed.passages.map((p) =>
      p.sectionHeading ? `${p.sectionHeading}\n${p.content}` : p.content
    );
    const embeddings = await embedTexts(texts);
    const insertPassage = db.prepare(`
      INSERT INTO passages (
        id, document_id, page_number, section_heading, content, char_offset, embedding_json
      ) VALUES (?, ?, ?, ?, ?, ?, ?)
    `);

    params.parsed.passages.forEach((p, idx) => {
      const emb = embeddings[idx] ?? null;
      if (emb) embeddedCount++;
      insertPassage.run(
        crypto.randomUUID(),
        docId,
        p.pageNumber,
        p.sectionHeading,
        p.content,
        p.charOffset,
        emb ? JSON.stringify(emb) : null
      );
    });
  }

  logActivity(
    params.userId,
    'document',
    `Uploaded ${params.originalName}`,
    params.parsed.extractionStatus === 'processed'
      ? `${params.parsed.passages.length} passages extracted (${embeddedCount} vector-indexed)`
      : params.parsed.extractionNote || params.parsed.extractionStatus
  );

  return {
    id: docId,
    name: params.name,
    originalName: params.originalName,
    mimeType: params.mimeType,
    fileSize: params.fileSize,
    pageCount: params.parsed.pageCount,
    passageCount: params.parsed.passages.length,
    embeddedCount,
    extractionStatus: params.parsed.extractionStatus,
    extractionNote: params.parsed.extractionNote,
    versionDate: params.versionDate ?? params.parsed.versionDate,
    isDemo: Boolean(params.isDemo),
    uploadedAt,
  };
}

export async function ensureDemoAssetsLoaded(userId: string): Promise<{
  documentsLoaded: number;
  requirementsLoaded: number;
  documentIds: string[];
  requirementIds: string[];
}> {
  let documentsLoaded = 0;
  let requirementsLoaded = 0;
  const documentIds: string[] = [];
  const requirementIds: string[] = [];

  for (const docSeed of DEMO_DOCUMENTS) {
    const existing = db
      .prepare(`SELECT id FROM documents WHERE user_id = ? AND original_name = ? LIMIT 1`)
      .get(userId, docSeed.name) as { id: string } | undefined;

    if (existing) {
      documentIds.push(existing.id);
      continue;
    }

    const parsed = parsePlainTextDocument(docSeed.content);
    const saved = await saveParsedDocument({
      userId,
      name: docSeed.name,
      originalName: docSeed.name,
      mimeType: 'text/plain',
      fileSize: Buffer.byteLength(docSeed.content, 'utf-8'),
      parsed,
      versionDate: docSeed.versionDate,
      isDemo: true,
    });
    documentIds.push(saved.id);
    documentsLoaded++;
  }

  const now = new Date().toISOString();
  for (const reqSeed of DEMO_REQUIREMENTS) {
    const existing = db
      .prepare(`SELECT id FROM requirements WHERE user_id = ? AND code = ? LIMIT 1`)
      .get(userId, reqSeed.code) as { id: string } | undefined;
    if (existing) {
      requirementIds.push(existing.id);
      continue;
    }

    const id = crypto.randomUUID();
    db.prepare(`
      INSERT INTO requirements (
        id, user_id, code, title, description, category, severity_hint, is_demo, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, 1, ?, ?)
    `).run(id, userId, reqSeed.code, reqSeed.title, reqSeed.description, reqSeed.category, reqSeed.severityHint, now, now);
    requirementIds.push(id);
    requirementsLoaded++;
  }

  if (documentsLoaded > 0 || requirementsLoaded > 0) {
    logActivity(
      userId,
      'requirement',
      'Demo dataset prepared',
      `Loaded ${documentsLoaded} sample specification(s) and ${requirementsLoaded} compliance requirement(s).`
    );
  }

  return { documentsLoaded, requirementsLoaded, documentIds, requirementIds };
}

export async function retrieveRelevantPassages(
  userId: string,
  queryText: string,
  options?: {
    topK?: number;
    minScore?: number;
    documentIds?: string[];
  }
): Promise<{
  method: 'semantic_embeddings' | 'lexical_fallback';
  passages: Array<PassageRecord & { documentName: string; similarityScore: number }>;
}> {
  const settings = getSettings(userId);
  const topK = options?.topK ?? settings.topKPassages;
  const minScore = options?.minScore ?? settings.minRelevanceScore;

  let rows: PassageRow[];
  if (options?.documentIds && options.documentIds.length > 0) {
    const placeholders = options.documentIds.map(() => '?').join(',');
    rows = db
      .prepare(`
        SELECT p.id, p.document_id, d.original_name as document_name,
               p.page_number, p.section_heading, p.content, p.char_offset, p.embedding_json
        FROM passages p
        JOIN documents d ON d.id = p.document_id
        WHERE d.user_id = ?
          AND p.document_id IN (${placeholders})
          AND d.extraction_status = 'processed'
      `)
      .all(userId, ...options.documentIds) as unknown as PassageRow[];
  } else {
    rows = db
      .prepare(`
        SELECT p.id, p.document_id, d.original_name as document_name,
               p.page_number, p.section_heading, p.content, p.char_offset, p.embedding_json
        FROM passages p
        JOIN documents d ON d.id = p.document_id
        WHERE d.user_id = ?
          AND d.extraction_status = 'processed'
      `)
      .all(userId) as unknown as PassageRow[];
  }

  if (!rows.length) {
    return { method: 'lexical_fallback', passages: [] };
  }

  let queryEmbedding: number[] | null = null;
  const rowsWithEmbeddings = rows.filter((r) => Boolean(r.embedding_json));

  if (isGeminiConfigured() && rowsWithEmbeddings.length > 0) {
    const missing = rows.filter((r) => !r.embedding_json);
    if (missing.length > 0 && missing.length <= 48) {
      const embList = await embedTexts(
        missing.map((m) => (m.section_heading ? `${m.section_heading}\n${m.content}` : m.content))
      );
      const updateEmb = db.prepare(`UPDATE passages SET embedding_json = ? WHERE id = ?`);
      missing.forEach((m, i) => {
        if (embList[i]) {
          const json = JSON.stringify(embList[i]);
          m.embedding_json = json;
          updateEmb.run(json, m.id);
        }
      });
    }

    const qRes = await embedTexts([queryText]);
    queryEmbedding = qRes[0] ?? null;
  }

  const useEmbeddings = Boolean(queryEmbedding && rows.some((r) => r.embedding_json));

  const scored = rows.map((row) => {
    const lex = lexicalScore(queryText, `${row.section_heading ?? ''} ${row.content}`);
    let score = lex.score;

    if (useEmbeddings && queryEmbedding && row.embedding_json) {
      try {
        const vec = JSON.parse(row.embedding_json) as number[];
        const cos = cosineSimilarity(queryEmbedding, vec);
        score = Number((Math.max(0, cos) * 0.85 + lex.score * 0.15).toFixed(4));
      } catch {
        score = lex.score;
      }
    }

    return {
      id: row.id,
      documentId: row.document_id,
      documentName: row.document_name,
      pageNumber: row.page_number,
      sectionHeading: row.section_heading,
      content: row.content,
      charOffset: row.char_offset,
      hasEmbedding: Boolean(row.embedding_json),
      similarityScore: score,
    };
  });

  scored.sort((a, b) => b.similarityScore - a.similarityScore);

  const filtered = scored.filter((s) => s.similarityScore >= minScore).slice(0, topK);
  const selected = filtered.length > 0 ? filtered : scored.slice(0, Math.min(2, scored.length));

  return {
    method: useEmbeddings ? 'semantic_embeddings' : 'lexical_fallback',
    passages: selected,
  };
}

export async function executeComplianceAudit(params: {
  userId: string;
  projectName?: string;
  documentIds?: string[];
  requirementIds?: string[];
  isDemo?: boolean;
}): Promise<AuditRunRecord> {
  const settings = getSettings(params.userId);
  const projectName = params.projectName?.trim() || settings.projectName;

  const docCountRow = params.documentIds?.length
    ? (db
        .prepare(
          `SELECT COUNT(*) as c FROM documents
           WHERE user_id = ?
             AND id IN (${params.documentIds.map(() => '?').join(',')})
             AND extraction_status = 'processed'`
        )
        .get(params.userId, ...params.documentIds) as { c: number })
    : (db
        .prepare(`SELECT COUNT(*) as c FROM documents WHERE user_id = ? AND extraction_status = 'processed'`)
        .get(params.userId) as { c: number });

  if (docCountRow.c === 0) {
    throw new Error('Upload at least one processed document (PDF, DOCX, or TXT) before running an audit.');
  }

  let reqRows: Array<{
    id: string;
    code: string;
    title: string;
    description: string;
    category: string;
    severity_hint: string;
    is_demo: number;
    created_at: string;
    updated_at: string;
  }>;

  if (params.requirementIds && params.requirementIds.length > 0) {
    const placeholders = params.requirementIds.map(() => '?').join(',');
    reqRows = db
      .prepare(`SELECT * FROM requirements WHERE user_id = ? AND id IN (${placeholders}) ORDER BY code ASC`)
      .all(params.userId, ...params.requirementIds) as unknown as typeof reqRows;
  } else {
    reqRows = db
      .prepare(`SELECT * FROM requirements WHERE user_id = ? ORDER BY code ASC`)
      .all(params.userId) as unknown as typeof reqRows;
  }

  if (!reqRows.length) {
    throw new Error('Add at least one compliance requirement before running an audit.');
  }

  const requirements: RequirementRecord[] = reqRows.map((r) => ({
    id: r.id,
    code: r.code,
    title: r.title,
    description: r.description,
    category: r.category,
    severityHint: (r.severity_hint || 'High') as RequirementRecord['severityHint'],
    isDemo: Boolean(r.is_demo),
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  }));

  const runId = crypto.randomUUID();
  const createdAt = new Date().toISOString();

  db.prepare(`
    INSERT INTO audit_runs (
      id, user_id, project_name, is_demo, document_count, requirement_count,
      supported_count, partial_count, unsupported_count, insufficient_count,
      coverage_pct, retrieval_mode, status, error_message, created_at, completed_at
    ) VALUES (?, ?, ?, ?, ?, ?, 0, 0, 0, 0, 0, 'semantic_embeddings', 'running', NULL, ?, NULL)
  `).run(runId, params.userId, projectName, params.isDemo ? 1 : 0, docCountRow.c, requirements.length, createdAt);

  let supportedCount = 0;
  let partialCount = 0;
  let unsupportedCount = 0;
  let insufficientCount = 0;
  let usedEmbeddings = false;

  try {
    for (const req of requirements) {
      const query = `${req.title}. ${req.description}`;
      const retrieved = await retrieveRelevantPassages(params.userId, query, {
        documentIds: params.documentIds,
      });
      if (retrieved.method === 'semantic_embeddings') usedEmbeddings = true;

      const decision = await runGroundedRequirementAudit({
        requirementCode: req.code,
        requirementTitle: req.title,
        requirementDescription: req.description,
        requirementCategory: req.category,
        severityHint: req.severityHint,
        passages: retrieved.passages,
        totalDocumentsCount: docCountRow.c,
        strictEvidenceMode: settings.strictEvidenceMode,
        requireHumanReviewBelow: settings.requireHumanReviewBelow,
      });

      if (decision.status === 'SUPPORTED') supportedCount++;
      else if (decision.status === 'PARTIALLY SUPPORTED') partialCount++;
      else if (decision.status === 'UNSUPPORTED') unsupportedCount++;
      else insufficientCount++;

      const analysisId = crypto.randomUUID();
      const analyzedAt = new Date().toISOString();

      db.prepare(`
        INSERT INTO analyses (
          id, audit_run_id, requirement_id, requirement_code, requirement_title,
          requirement_category, status, confidence_label, confidence_score,
          requirement_summary, sub_checks_json, reasoning, missing_evidence,
          contradictory_evidence, next_steps, human_review_required,
          human_review_reason, retrieval_method, model_used, analyzed_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(
        analysisId,
        runId,
        req.id,
        req.code,
        req.title,
        req.category,
        decision.status,
        decision.confidenceLabel,
        decision.confidenceScore,
        decision.requirementSummary,
        JSON.stringify(decision.subChecks),
        decision.reasoning,
        decision.missingEvidence,
        decision.contradictoryEvidence,
        decision.nextSteps,
        decision.humanReviewRequired ? 1 : 0,
        decision.humanReviewReason,
        retrieved.method,
        AUDIT_MODEL,
        analyzedAt
      );

      const passageMap = new Map(retrieved.passages.map((p) => [p.id, p]));
      const insertEv = db.prepare(`
        INSERT INTO evidence_refs (
          id, analysis_id, passage_id, document_id, document_name,
          page_number, section_heading, quotation, relevance_score, classification, reasoning
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `);

      for (const cite of decision.evidenceCitations) {
        const src = passageMap.get(cite.passageId);
        if (!src) continue;
        insertEv.run(
          crypto.randomUUID(),
          analysisId,
          src.id,
          src.documentId,
          src.documentName,
          src.pageNumber,
          src.sectionHeading,
          cite.quotation,
          src.similarityScore,
          cite.classification,
          cite.reasoning
        );
      }

      if (decision.riskFinding.shouldCreate && decision.status !== 'SUPPORTED') {
        const primaryCite = decision.evidenceCitations[0];
        const primarySrc = primaryCite ? passageMap.get(primaryCite.passageId) : undefined;
        db.prepare(`
          INSERT INTO risk_findings (
            id, audit_run_id, analysis_id, requirement_id, requirement_code,
            title, explanation, finding_type, severity, source_evidence,
            document_name, page_number, suggested_action, created_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `).run(
          crypto.randomUUID(),
          runId,
          analysisId,
          req.id,
          req.code,
          decision.riskFinding.title,
          decision.riskFinding.explanation,
          decision.riskFinding.findingType,
          decision.riskFinding.severity,
          primaryCite ? primaryCite.quotation : 'No supporting passage found in uploaded documents.',
          primarySrc?.documentName ?? null,
          primarySrc?.pageNumber ?? null,
          decision.riskFinding.suggestedAction,
          analyzedAt
        );
      }

      if (decision.remediation.shouldCreate && decision.status !== 'SUPPORTED') {
        db.prepare(`
          INSERT INTO remediations (
            id, analysis_id, requirement_id, requirement_code, requirement_title,
            compliance_status, what_is_missing, why_it_matters, recommended_action,
            example_documentation, verification_steps_json, tracking_status, updated_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Open', ?)
        `).run(
          crypto.randomUUID(),
          analysisId,
          req.id,
          req.code,
          req.title,
          decision.status,
          decision.remediation.whatIsMissing,
          decision.remediation.whyItMatters,
          decision.remediation.recommendedAction,
          decision.remediation.exampleDocumentation,
          JSON.stringify(decision.remediation.verificationSteps),
          analyzedAt
        );
      }
    }

    const total = requirements.length;
    const coveragePct = total > 0 ? Number((((supportedCount + partialCount * 0.5) / total) * 100).toFixed(1)) : 0;
    const completedAt = new Date().toISOString();
    const retrievalMode = usedEmbeddings ? 'semantic_embeddings' : 'lexical_fallback';

    db.prepare(`
      UPDATE audit_runs
      SET supported_count = ?, partial_count = ?, unsupported_count = ?,
          insufficient_count = ?, coverage_pct = ?, retrieval_mode = ?,
          status = 'completed', completed_at = ?
      WHERE id = ? AND user_id = ?
    `).run(supportedCount, partialCount, unsupportedCount, insufficientCount, coveragePct, retrievalMode, completedAt, runId, params.userId);

    logActivity(
      params.userId,
      'audit',
      params.isDemo ? `Demo audit completed (${projectName})` : `Audit completed (${projectName})`,
      `${total} requirements analyzed: ${supportedCount} Supported, ${partialCount} Partial, ${unsupportedCount} Unsupported, ${insufficientCount} Insufficient.`
    );

    return {
      id: runId,
      projectName,
      isDemo: Boolean(params.isDemo),
      documentCount: docCountRow.c,
      requirementCount: total,
      supportedCount,
      partialCount,
      unsupportedCount,
      insufficientCount,
      coveragePct,
      retrievalMode,
      status: 'completed',
      errorMessage: null,
      createdAt,
      completedAt,
    };
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Audit execution failed.';
    db.prepare(
      `UPDATE audit_runs SET status = 'failed', error_message = ?, completed_at = ? WHERE id = ? AND user_id = ?`
    ).run(message, new Date().toISOString(), runId, params.userId);
    throw err;
  }
}
