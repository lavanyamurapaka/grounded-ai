import { useState } from 'react';
import {
  Play,
  ShieldCheck,
  Loader2,
  CheckCircle2,
  AlertTriangle,
  History,
  ArrowRight,
  UserCheck,
} from 'lucide-react';
import type {
  AnalysisRecord,
  AuditRunRecord,
  DocumentRecord,
  RequirementRecord,
} from '../types/compliance';
import {
  ComplianceStatusLabel,
  TrustworthyAiNotice,
  formatDateTime,
} from './StatusIndicator';

interface AuditorViewProps {
  documents: DocumentRecord[];
  requirements: RequirementRecord[];
  audits: AuditRunRecord[];
  selectedAudit: AuditRunRecord | null;
  analyses: AnalysisRecord[];
  projectName: string;
  running: boolean;
  onRunAudit: (payload: { projectName: string; documentIds: string[]; requirementIds: string[] }) => void;
  onRunDemoAudit: () => void;
  onSelectAudit: (auditId: string) => void;
  onOpenEvidence: () => void;
}

const STAGES = [
  'Stage 1: Requirement understanding & condition decomposition',
  'Stage 2: Semantic embedding & vector passage retrieval',
  'Stage 3: Evidence verification & contradiction detection',
  'Stage 4: Grounded 4-status compliance decision generation',
  'Stage 5: Explainability, risk findings & remediation synthesis',
];

export function AuditorView({
  documents,
  requirements,
  audits,
  selectedAudit,
  analyses,
  projectName: defaultProjectName,
  running,
  onRunAudit,
  onRunDemoAudit,
  onSelectAudit,
  onOpenEvidence,
}: AuditorViewProps) {
  const [projectName, setProjectName] = useState(defaultProjectName);
  const [selectedDocIds, setSelectedDocIds] = useState<string[]>([]);
  const [selectedReqIds, setSelectedReqIds] = useState<string[]>([]);

  const processedDocs = documents.filter((d) => d.extractionStatus === 'processed');

  const toggleDoc = (id: string) => {
    setSelectedDocIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const toggleReq = (id: string) => {
    setSelectedReqIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const handleLaunch = () => {
    onRunAudit({
      projectName: projectName.trim() || defaultProjectName,
      documentIds: selectedDocIds.length > 0 ? selectedDocIds : processedDocs.map((d) => d.id),
      requirementIds: selectedReqIds.length > 0 ? selectedReqIds : requirements.map((r) => r.id),
    });
  };

  const humanReviewCount = analyses.filter((a) => a.humanReviewRequired).length;
  const unverifiedCount = analyses.filter((a) => a.status === 'INSUFFICIENT EVIDENCE').length;
  const contradictoryCount = analyses.filter((a) => a.status === 'UNSUPPORTED').length;
  const missingEvCount = analyses.filter(
    (a) => a.missingEvidence && a.missingEvidence !== 'None identified.'
  ).length;

  return (
    <div className="space-y-6">
      {/* Audit Configuration */}
      <div className="vt-glass rounded-2xl p-6 space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div>
            <h2 className="text-lg font-bold text-slate-900">AI Compliance Auditor</h2>
            <p className="text-sm text-slate-600 mt-0.5">
              Execute multi-stage Gemini reasoning strictly grounded in your uploaded documents.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              onClick={onRunDemoAudit}
              disabled={running}
              className="inline-flex items-center gap-2 px-4 py-2.5 vt-btn-cyan disabled:opacity-60 text-sm font-semibold rounded-xl whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Play className="w-4 h-4" />
              Run Demo Audit
            </button>
            <button
              onClick={handleLaunch}
              disabled={running || processedDocs.length === 0 || requirements.length === 0}
              className="inline-flex items-center gap-2 px-5 py-2.5 vt-btn-primary disabled:opacity-50 text-sm font-semibold rounded-xl whitespace-nowrap shrink-0 cursor-pointer"
            >
              {running ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <ShieldCheck className="w-4 h-4" />
              )}
              {running ? 'Analyzing...' : 'Run Compliance Audit'}
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 pt-4 border-t border-indigo-100/80">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-2">Audit Project Name</label>
            <input
              type="text"
              value={projectName}
              onChange={(e) => setProjectName(e.target.value)}
              className="w-full px-3.5 py-2 text-sm rounded-xl vt-input"
            />
            <div className="mt-4 space-y-2">
              <div className="text-xs font-semibold text-slate-700 mb-1">5-Stage Verification Pipeline</div>
              {STAGES.map((stage) => (
                <div key={stage} className="flex items-start gap-2 text-xs text-slate-600">
                  {running ? (
                    <Loader2 className="w-3.5 h-3.5 text-indigo-600 animate-spin shrink-0 mt-0.5" />
                  ) : (
                    <CheckCircle2 className="w-3.5 h-3.5 text-cyan-600 shrink-0 mt-0.5" />
                  )}
                  <span>{stage}</span>
                </div>
              ))}
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-semibold text-slate-700">
                Scope Documents ({selectedDocIds.length || processedDocs.length} selected)
              </span>
              {selectedDocIds.length > 0 && (
                <button
                  onClick={() => setSelectedDocIds([])}
                  className="text-xs font-semibold text-indigo-600 hover:underline cursor-pointer"
                >
                  Select all
                </button>
              )}
            </div>
            {processedDocs.length === 0 ? (
              <p className="text-xs text-amber-800 bg-amber-50/90 border border-amber-200 rounded-xl p-3">
                No processed documents available. Upload files in Document Intelligence or click "Run Demo Audit".
              </p>
            ) : (
              <div className="space-y-1.5 max-h-48 overflow-y-auto pr-1">
                {processedDocs.map((doc) => {
                  const checked = selectedDocIds.length === 0 || selectedDocIds.includes(doc.id);
                  return (
                    <label
                      key={doc.id}
                      className="flex items-center gap-2.5 p-2.5 rounded-xl bg-white/75 border border-indigo-100 hover:border-indigo-300/70 hover:bg-indigo-50/40 cursor-pointer text-xs transition-colors"
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleDoc(doc.id)}
                        className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                      />
                      <span className="truncate font-medium text-slate-800">{doc.originalName}</span>
                    </label>
                  );
                })}
              </div>
            )}
          </div>

          <div>
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-semibold text-slate-700">
                Scope Requirements ({selectedReqIds.length || requirements.length} selected)
              </span>
              {selectedReqIds.length > 0 && (
                <button
                  onClick={() => setSelectedReqIds([])}
                  className="text-xs font-semibold text-indigo-600 hover:underline cursor-pointer"
                >
                  Select all
                </button>
              )}
            </div>
            {requirements.length === 0 ? (
              <p className="text-xs text-amber-800 bg-amber-50/90 border border-amber-200 rounded-xl p-3">
                No requirements loaded. Add requirements or click "Run Demo Audit".
              </p>
            ) : (
              <div className="space-y-1.5 max-h-48 overflow-y-auto pr-1">
                {requirements.map((req) => {
                  const checked = selectedReqIds.length === 0 || selectedReqIds.includes(req.id);
                  return (
                    <label
                      key={req.id}
                      className="flex items-start gap-2.5 p-2.5 rounded-xl bg-white/75 border border-indigo-100 hover:border-indigo-300/70 hover:bg-indigo-50/40 cursor-pointer text-xs transition-colors"
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleReq(req.id)}
                        className="mt-0.5 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                      />
                      <span className="min-w-0">
                        <span className="font-mono font-semibold text-indigo-700">{req.code}</span>{' '}
                        <span className="text-slate-700">{req.title}</span>
                      </span>
                    </label>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Trustworthy AI Controls Panel */}
      {selectedAudit && (
        <div className="vt-glass rounded-2xl p-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
            <div>
              <h3 className="text-base font-bold text-slate-900">Trustworthy AI Controls</h3>
              <p className="text-xs text-slate-500">
                Verification signals for audit: {selectedAudit.projectName} · Retrieval: {selectedAudit.retrievalMode === 'semantic_embeddings' ? 'Gemini Semantic Embeddings' : 'Lexical Retrieval'}
              </p>
            </div>
            <button
              onClick={onOpenEvidence}
              className="text-xs font-semibold text-indigo-600 hover:text-violet-600 inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
            >
              Inspect Evidence Trace <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-5 gap-3.5 pt-1">
            <div className="p-4 rounded-xl bg-gradient-to-br from-blue-50/90 to-cyan-50/75 border border-blue-200/60">
              <div className="text-xs font-medium text-blue-700">Evidence Traceability</div>
              <div className="text-xl font-extrabold font-mono tabular-nums text-slate-900 mt-1">
                {analyses.reduce((s, a) => s + a.evidence.length, 0)}
              </div>
              <div className="text-[11px] text-slate-600">Verified source citations</div>
            </div>
            <div className="p-4 rounded-xl bg-gradient-to-br from-indigo-50/90 to-violet-50/75 border border-indigo-200/60">
              <div className="text-xs font-medium text-indigo-700">Unverified Claims</div>
              <div className="text-xl font-extrabold font-mono tabular-nums text-slate-900 mt-1">
                {unverifiedCount}
              </div>
              <div className="text-[11px] text-slate-600">Insufficient evidence</div>
            </div>
            <div className="p-4 rounded-xl bg-gradient-to-br from-amber-50/90 to-orange-50/60 border border-amber-200/60">
              <div className="text-xs font-medium text-amber-800">Missing Evidence</div>
              <div className="text-xl font-extrabold font-mono tabular-nums text-slate-900 mt-1">
                {missingEvCount}
              </div>
              <div className="text-[11px] text-slate-600">Controls lacking proof</div>
            </div>
            <div className="p-4 rounded-xl bg-gradient-to-br from-rose-50/90 to-purple-50/65 border border-rose-200/60">
              <div className="text-xs font-medium text-rose-700">Contradictory</div>
              <div className="text-xl font-extrabold font-mono tabular-nums text-rose-700 mt-1">
                {contradictoryCount}
              </div>
              <div className="text-[11px] text-slate-600">Unsupported decisions</div>
            </div>
            <div className="p-4 rounded-xl bg-gradient-to-br from-violet-50/90 to-purple-50/80 border border-violet-200/60">
              <div className="text-xs font-medium text-violet-700 flex items-center gap-1">
                <UserCheck className="w-3.5 h-3.5" /> Human Review
              </div>
              <div className="text-xl font-extrabold font-mono tabular-nums text-slate-900 mt-1">
                {humanReviewCount}
              </div>
              <div className="text-[11px] text-slate-600">Flagged for auditor check</div>
            </div>
          </div>

          <TrustworthyAiNotice compact />
        </div>
      )}

      {/* Results + Audit History */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-4 vt-glass rounded-2xl overflow-hidden">
          <div className="px-5 py-4 border-b border-indigo-100/80 flex items-center gap-2">
            <History className="w-4 h-4 text-indigo-600" />
            <h3 className="text-sm font-bold text-slate-900">Audit Run History ({audits.length})</h3>
          </div>
          {audits.length === 0 ? (
            <div className="p-6 text-center text-xs text-slate-500">
              Completed audits are persisted in SQLite and remain available across page reloads.
            </div>
          ) : (
            <div className="divide-y divide-indigo-100/60 max-h-[520px] overflow-y-auto">
              {audits.map((run) => {
                const active = selectedAudit?.id === run.id;
                return (
                  <button
                    key={run.id}
                    onClick={() => onSelectAudit(run.id)}
                    className={`w-full text-left p-4 transition-colors cursor-pointer ${
                      active
                        ? 'bg-gradient-to-r from-blue-50/90 via-indigo-50/75 to-violet-50/70'
                        : 'hover:bg-indigo-50/35'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-semibold text-slate-900 truncate">
                        {run.projectName}
                      </span>
                      <span className="font-mono text-xs font-bold tabular-nums text-indigo-700 shrink-0">
                        {run.status === 'completed' ? `${run.coveragePct}%` : run.status}
                      </span>
                    </div>
                    <div className="mt-1 text-xs text-slate-500 tabular-nums">
                      {formatDateTime(run.createdAt)} · {run.requirementCount} reqs · {run.documentCount} docs
                    </div>
                    {run.errorMessage && (
                      <div className="mt-1 text-xs text-rose-600 flex items-center gap-1">
                        <AlertTriangle className="w-3 h-3 shrink-0" /> {run.errorMessage}
                      </div>
                    )}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        <div className="lg:col-span-8 vt-glass rounded-2xl overflow-hidden">
          <div className="px-5 py-4 border-b border-indigo-100/80 flex items-center justify-between">
            <h3 className="text-sm font-bold text-slate-900">
              {selectedAudit ? `Requirement Decisions — ${selectedAudit.projectName}` : 'Requirement Decisions'}
            </h3>
          </div>
          {analyses.length === 0 ? (
            <div className="p-10 text-center text-sm text-slate-500">
              Run an audit to view stage-by-stage compliance determinations and reasoning.
            </div>
          ) : (
            <div className="divide-y divide-indigo-100/60">
              {analyses.map((a) => (
                <div key={a.id} className="p-5 space-y-2.5">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                        <span className="font-mono font-semibold text-indigo-700">{a.requirementCode}</span>
                        <span aria-hidden="true">·</span>
                        <span>{a.requirementCategory}</span>
                        <span aria-hidden="true">·</span>
                        <span className="tabular-nums">Confidence {Math.round(a.confidenceScore * 100)}% ({a.confidenceLabel})</span>
                      </div>
                      <h4 className="text-sm font-bold text-slate-900 mt-0.5">{a.requirementTitle}</h4>
                    </div>
                    <ComplianceStatusLabel status={a.status} />
                  </div>
                  <p className="text-xs text-slate-700 leading-relaxed">{a.reasoning}</p>
                  {a.subChecks.length > 0 && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
                      {a.subChecks.map((sc, i) => (
                        <div key={i} className="text-xs bg-white/75 border border-indigo-100/80 rounded-xl px-3.5 py-2.5">
                          <div className="font-medium text-slate-800 flex items-center justify-between gap-2">
                            <span>{sc.condition}</span>
                            <span
                              className={`shrink-0 font-semibold ${
                                sc.met === true
                                  ? 'text-emerald-700'
                                  : sc.met === 'partial'
                                    ? 'text-amber-700'
                                    : sc.met === false
                                      ? 'text-rose-700'
                                      : 'text-slate-500'
                              }`}
                            >
                              {sc.met === true ? 'Met' : sc.met === 'partial' ? 'Partial' : sc.met === false ? 'Not Met' : 'Unknown'}
                            </span>
                          </div>
                          {sc.note && <div className="text-slate-500 mt-0.5">{sc.note}</div>}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
