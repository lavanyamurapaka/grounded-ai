import { useState } from 'react';
import {
  ArrowRight,
  AlertTriangle,
  ExternalLink,
  Search,
  UserCheck,
  Quote,
} from 'lucide-react';
import type { AnalysisRecord, ComplianceStatus } from '../types/compliance';
import { ComplianceStatusLabel, TrustworthyAiNotice } from './StatusIndicator';

interface EvidenceExplorerViewProps {
  analyses: AnalysisRecord[];
  onJumpToDocument: (target: { documentId: string; passageId?: string | null; quotation: string }) => void;
}

const FILTER_OPTIONS: Array<{ value: 'ALL' | ComplianceStatus; label: string }> = [
  { value: 'ALL', label: 'All' },
  { value: 'SUPPORTED', label: 'Supported' },
  { value: 'PARTIALLY SUPPORTED', label: 'Partial' },
  { value: 'UNSUPPORTED', label: 'Unsupported' },
  { value: 'INSUFFICIENT EVIDENCE', label: 'Insufficient' },
];

export function EvidenceExplorerView({ analyses, onJumpToDocument }: EvidenceExplorerViewProps) {
  const [statusFilter, setStatusFilter] = useState<'ALL' | ComplianceStatus>('ALL');
  const [search, setSearch] = useState('');

  const filtered = analyses.filter((a) => {
    if (statusFilter !== 'ALL' && a.status !== statusFilter) return false;
    if (!search.trim()) return true;
    const q = search.toLowerCase();
    return (
      a.requirementCode.toLowerCase().includes(q) ||
      a.requirementTitle.toLowerCase().includes(q) ||
      a.reasoning.toLowerCase().includes(q) ||
      a.evidence.some((e) => e.quotation.toLowerCase().includes(q) || e.documentName.toLowerCase().includes(q))
    );
  });

  if (analyses.length === 0) {
    return (
      <div className="vt-glass rounded-2xl p-12 text-center">
        <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-cyan-500/15 to-violet-500/15 text-indigo-600 flex items-center justify-center mx-auto mb-3">
          <Search className="w-6 h-6" />
        </div>
        <h3 className="text-base font-bold text-slate-900">No Evidence Traces Yet</h3>
        <p className="text-sm text-slate-500 mt-1 max-w-md mx-auto">
          Run a compliance audit or the Demo Audit to inspect exact requirement-to-evidence traceability chains.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="vt-glass rounded-2xl p-4 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1 p-1 bg-indigo-50/80 border border-indigo-100 rounded-xl">
          {FILTER_OPTIONS.map((opt) => (
            <button
              key={opt.value}
              onClick={() => setStatusFilter(opt.value)}
              className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-all whitespace-nowrap shrink-0 cursor-pointer ${
                statusFilter === opt.value
                  ? 'bg-gradient-to-r from-blue-600 to-violet-600 text-white shadow-sm'
                  : 'text-slate-600 hover:text-indigo-700'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
        <div className="relative w-full lg:w-72">
          <Search className="w-4 h-4 text-indigo-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search quotations, docs, IDs..."
            className="w-full pl-9 pr-3 py-1.5 text-sm rounded-xl vt-input"
          />
        </div>
      </div>

      <div className="space-y-5">
        {filtered.map((a) => (
          <div key={a.id} className="vt-glass vt-glass-hover rounded-2xl p-6 space-y-5">
            {/* Traceability Flow Header */}
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 pb-3.5 border-b border-indigo-100/80">
              <span className="font-semibold text-indigo-900">Requirement</span>
              <ArrowRight className="w-3.5 h-3.5 text-cyan-500" />
              <span className="font-semibold text-indigo-900">
                Retrieved Evidence ({a.evidence.length})
              </span>
              <ArrowRight className="w-3.5 h-3.5 text-indigo-500" />
              <span className="font-semibold text-indigo-900">AI Reasoning</span>
              <ArrowRight className="w-3.5 h-3.5 text-violet-500" />
              <ComplianceStatusLabel status={a.status} />
            </div>

            {/* 4-column trace grid */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              {/* Step 1: Requirement */}
              <div className="lg:col-span-3 space-y-1.5">
                <div className="text-xs font-mono font-semibold text-indigo-700">{a.requirementCode}</div>
                <h3 className="text-sm font-bold text-slate-900">{a.requirementTitle}</h3>
                <p className="text-xs text-violet-700 font-medium">{a.requirementCategory}</p>
                <div className="pt-2 text-xs text-slate-600 leading-relaxed">{a.requirementSummary}</div>
              </div>

              {/* Step 2: Retrieved Evidence */}
              <div className="lg:col-span-5 space-y-3">
                {a.evidence.length === 0 ? (
                  <div className="bg-amber-50/90 border border-amber-200 rounded-xl p-4 text-xs text-amber-900 flex items-start gap-2.5">
                    <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                    <div>
                      <div className="font-semibold">Missing Evidence Warning</div>
                      <p className="mt-0.5 leading-relaxed">
                        No verifiable supporting or contradicting passage could be cited from the uploaded documents.
                      </p>
                    </div>
                  </div>
                ) : (
                  a.evidence.map((ev) => (
                    <div
                      key={ev.id}
                      className="bg-white/75 border border-indigo-100 rounded-xl p-4 space-y-2"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                        <span
                          className={`font-semibold capitalize ${
                            ev.classification === 'supporting'
                              ? 'text-emerald-700'
                              : ev.classification === 'contradicting'
                                ? 'text-rose-700'
                                : ev.classification === 'partial'
                                  ? 'text-amber-700'
                                  : 'text-slate-600'
                          }`}
                        >
                          {ev.classification} evidence
                        </span>
                        <span className="font-mono text-indigo-700 font-medium tabular-nums">
                          Relevance {(ev.relevanceScore * 100).toFixed(0)}%
                        </span>
                      </div>

                      <blockquote className="text-xs text-slate-800 leading-relaxed flex items-start gap-2">
                        <Quote className="w-3.5 h-3.5 text-cyan-500 shrink-0 mt-0.5" />
                        <span>"{ev.quotation}"</span>
                      </blockquote>

                      <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-[11px] text-slate-500">
                        <span className="truncate max-w-[260px]">
                          {ev.documentName}
                          {ev.pageNumber !== null ? ` · p. ${ev.pageNumber}` : ''}
                          {ev.sectionHeading ? ` · ${ev.sectionHeading}` : ''}
                        </span>
                        {ev.documentId && (
                          <button
                            onClick={() =>
                              onJumpToDocument({
                                documentId: ev.documentId!,
                                passageId: ev.passageId,
                                quotation: ev.quotation,
                              })
                            }
                            className="inline-flex items-center gap-1 text-indigo-600 hover:text-violet-600 font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors"
                          >
                            Open passage <ExternalLink className="w-3 h-3" />
                          </button>
                        )}
                      </div>
                    </div>
                  ))
                )}
              </div>

              {/* Step 3 & 4: AI Reasoning & Decision */}
              <div className="lg:col-span-4 space-y-3">
                <div>
                  <div className="text-xs font-bold text-slate-800 mb-1">AI Reasoning</div>
                  <p className="text-xs text-slate-700 leading-relaxed">{a.reasoning}</p>
                </div>

                {a.contradictoryEvidence && a.contradictoryEvidence !== 'None identified.' && (
                  <div className="text-xs text-rose-800 bg-rose-50/90 border border-rose-200 rounded-xl p-3">
                    <span className="font-semibold">Contradictory evidence:</span> {a.contradictoryEvidence}
                  </div>
                )}

                {a.missingEvidence && a.missingEvidence !== 'None identified.' && (
                  <div className="text-xs text-amber-900 bg-amber-50/90 border border-amber-200 rounded-xl p-3">
                    <span className="font-semibold">Missing evidence:</span> {a.missingEvidence}
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-between gap-2 pt-2.5 border-t border-indigo-100/80 text-xs">
                  <span className="text-slate-600 tabular-nums">
                    Confidence: <strong className="text-indigo-900">{Math.round(a.confidenceScore * 100)}%</strong> ({a.confidenceLabel})
                  </span>
                  {a.humanReviewRequired && (
                    <span className="inline-flex items-center gap-1 text-violet-700 font-semibold">
                      <UserCheck className="w-3.5 h-3.5" /> Human review advised
                    </span>
                  )}
                </div>
              </div>
            </div>
          </div>
        ))}
      </div>

      <TrustworthyAiNotice compact />
    </div>
  );
}
