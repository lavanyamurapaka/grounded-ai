import { useState } from 'react';
import { GitCompare, Loader2, AlertTriangle, CheckCircle2, Play } from 'lucide-react';
import { api } from '../lib/api';
import type { ComparisonRecord, RequirementRecord } from '../types/compliance';
import { ComplianceStatusLabel, formatDateTime } from './StatusIndicator';

interface ComparisonViewProps {
  requirements: RequirementRecord[];
  comparisons: ComparisonRecord[];
  hasProcessedDocs: boolean;
  onComparisonCreated: (record: ComparisonRecord) => void;
  onNotify: (kind: 'success' | 'error', message: string) => void;
}

export function ComparisonView({
  requirements,
  comparisons,
  hasProcessedDocs,
  onComparisonCreated,
  onNotify,
}: ComparisonViewProps) {
  const [selectedReqId, setSelectedReqId] = useState<string>('');
  const [customText, setCustomText] = useState(
    'All user passwords must be securely stored using salted adaptive hashing and must never be stored in plain text.'
  );
  const [running, setRunning] = useState(false);
  const [active, setActive] = useState<ComparisonRecord | null>(comparisons[0] ?? null);

  const handleSelectReq = (id: string) => {
    setSelectedReqId(id);
    const req = requirements.find((r) => r.id === id);
    if (req) setCustomText(`${req.title}: ${req.description}`);
  };

  const handleRun = async () => {
    setRunning(true);
    try {
      const record = await api.runComparison({
        requirementId: selectedReqId || undefined,
        requirementText: customText.trim(),
      });
      setActive(record);
      onComparisonCreated(record);
      onNotify(
        'success',
        record.falsePositiveDetected
          ? 'Comparison complete — keyword false positive detected!'
          : 'Comparison complete.'
      );
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Comparison failed.');
    } finally {
      setRunning(false);
    }
  };

  const displayed = active ?? comparisons[0] ?? null;

  return (
    <div className="space-y-6">
      <div className="vt-glass rounded-2xl p-6 space-y-4">
        <div>
          <h2 className="text-lg font-bold text-slate-900">Keyword Matching vs Semantic AI Verification</h2>
          <p className="text-sm text-slate-600 mt-0.5">
            Traditional systems search for matching words. VeriTrace AI verifies whether actual technical evidence proves or contradicts the requirement.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-end">
          <div className="lg:col-span-4">
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Load From Requirement Library
            </label>
            <select
              value={selectedReqId}
              onChange={(e) => handleSelectReq(e.target.value)}
              className="w-full px-3 py-2 text-sm rounded-xl vt-input"
            >
              <option value="">Custom requirement prompt...</option>
              {requirements.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.code} — {r.title}
                </option>
              ))}
            </select>
          </div>
          <div className="lg:col-span-6">
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Requirement to Test Against Uploaded Documents
            </label>
            <input
              type="text"
              value={customText}
              onChange={(e) => {
                setSelectedReqId('');
                setCustomText(e.target.value);
              }}
              className="w-full px-3.5 py-2 text-sm rounded-xl vt-input"
            />
          </div>
          <div className="lg:col-span-2">
            <button
              onClick={handleRun}
              disabled={running || !hasProcessedDocs || !customText.trim()}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2 vt-btn-primary disabled:opacity-50 text-sm font-semibold rounded-xl whitespace-nowrap shrink-0 cursor-pointer"
            >
              {running ? <Loader2 className="w-4 h-4 animate-spin" /> : <Play className="w-4 h-4" />}
              Compare
            </button>
          </div>
        </div>

        {!hasProcessedDocs && (
          <p className="text-xs text-amber-800 bg-amber-50/90 border border-amber-200 rounded-xl px-3.5 py-2.5">
            Upload a document or run Demo Audit first so there is real technical text to compare against.
          </p>
        )}
      </div>

      {displayed ? (
        <div className="space-y-5">
          {displayed.falsePositiveDetected && (
            <div className="bg-gradient-to-r from-rose-50/95 via-pink-50/85 to-purple-50/85 border border-rose-200/80 rounded-2xl p-5 flex items-start gap-3 shadow-sm">
              <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-rose-500 to-purple-600 text-white flex items-center justify-center shrink-0">
                <AlertTriangle className="w-4 h-4" />
              </div>
              <div>
                <div className="text-sm font-bold text-rose-900">
                  Keyword False Positive Caught by VeriTrace AI
                </div>
                <p className="text-xs text-rose-800 mt-1 leading-relaxed">
                  {displayed.falsePositiveReason}
                </p>
              </div>
            </div>
          )}

          {/* Side-by-side comparison */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-stretch">
            {/* Naive Keyword Side */}
            <div className="vt-glass rounded-2xl p-6 flex flex-col space-y-4">
              <div className="flex items-center justify-between border-b border-slate-200/70 pb-3.5">
                <div>
                  <div className="text-xs font-medium text-slate-500">Baseline Method</div>
                  <h3 className="text-base font-bold text-slate-900">Basic Keyword Matching</h3>
                </div>
                <span className="text-xs font-mono font-semibold text-slate-700 tabular-nums">
                  {displayed.keywordMatchCount} hit(s)
                </span>
              </div>

              <div className="text-sm font-medium text-slate-800 bg-slate-50/90 border border-slate-200/80 rounded-xl px-3.5 py-2.5">
                {displayed.keywordVerdict}
              </div>

              <div className="text-xs text-slate-500">
                Searched tokens:{' '}
                <span className="font-mono text-slate-700">{displayed.keywordTerms.join(', ')}</span>
              </div>

              <div className="space-y-3 flex-1">
                {displayed.keywordTopMatches.length === 0 ? (
                  <p className="text-xs text-slate-500">No literal keyword overlaps found.</p>
                ) : (
                  displayed.keywordTopMatches.map((m, idx) => (
                    <div key={idx} className="bg-white/75 border border-slate-200/80 rounded-xl p-3.5 text-xs space-y-1.5">
                      <div className="flex items-center justify-between text-slate-500">
                        <span className="font-semibold text-slate-700 truncate">{m.documentName}</span>
                        <span className="font-mono tabular-nums">
                          Score {(m.keywordScore * 100).toFixed(0)}%
                        </span>
                      </div>
                      <div className="text-[11px] text-amber-800 font-medium">
                        Matched words: {m.matchedTerms.join(', ')}
                      </div>
                      <p className="text-slate-700 leading-relaxed line-clamp-4">{m.content}</p>
                    </div>
                  ))
                )}
              </div>
            </div>

            {/* Semantic AI Side */}
            <div className="vt-glass rounded-2xl p-6 flex flex-col space-y-4 ring-1 ring-indigo-300/60 bg-gradient-to-br from-white/85 via-blue-50/40 to-violet-50/50">
              <div className="flex items-center justify-between border-b border-indigo-100 pb-3.5">
                <div>
                  <div className="text-xs font-semibold vt-gradient-text-dark">VeriTrace AI Pipeline</div>
                  <h3 className="text-base font-bold text-slate-900">
                    Semantic Retrieval + Contextual Verification
                  </h3>
                </div>
                <ComplianceStatusLabel status={displayed.aiStatus} />
              </div>

              <div className="text-xs text-slate-800 bg-gradient-to-r from-cyan-50/85 via-blue-50/85 to-violet-50/85 border border-indigo-200/70 rounded-xl p-3.5 leading-relaxed">
                <div className="font-semibold text-indigo-950 mb-1 flex items-center gap-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5 text-indigo-600" /> Why Semantic AI Differs
                </div>
                {displayed.differenceSummary}
              </div>

              <div className="text-xs text-slate-700 leading-relaxed">
                <span className="font-semibold text-slate-900">Contextual Analysis:</span>{' '}
                {displayed.aiExplanation}
              </div>

              <div className="space-y-3 flex-1">
                {displayed.semanticTopMatches.map((m, idx) => (
                  <div key={idx} className="bg-white/80 border border-indigo-100 rounded-xl p-3.5 text-xs space-y-1.5">
                    <div className="flex items-center justify-between text-slate-500">
                      <span className="font-semibold text-slate-800 truncate">
                        {m.documentName}
                        {m.pageNumber !== null ? ` · p. ${m.pageNumber}` : ''}
                      </span>
                      <span className="font-mono font-semibold tabular-nums text-indigo-700">
                        Similarity {(m.similarityScore * 100).toFixed(0)}%
                      </span>
                    </div>
                    <p className="text-slate-700 leading-relaxed line-clamp-4">{m.content}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Recent Comparison History */}
          {comparisons.length > 1 && (
            <div className="vt-glass rounded-2xl p-5">
              <h4 className="text-xs font-bold text-slate-800 mb-3">Saved Comparisons</h4>
              <div className="divide-y divide-indigo-100/60">
                {comparisons.slice(0, 6).map((c) => (
                  <button
                    key={c.id}
                    onClick={() => setActive(c)}
                    className={`w-full py-2.5 text-left flex flex-wrap items-center justify-between gap-2 text-xs hover:bg-indigo-50/45 px-2.5 rounded-xl transition-colors cursor-pointer ${
                      displayed.id === c.id ? 'bg-indigo-50/80' : ''
                    }`}
                  >
                    <span className="truncate max-w-md font-medium text-slate-800">{c.requirementText}</span>
                    <div className="flex items-center gap-3 shrink-0">
                      {c.falsePositiveDetected && (
                        <span className="text-rose-700 font-semibold">False positive caught</span>
                      )}
                      <ComplianceStatusLabel status={c.aiStatus} />
                      <span className="text-slate-400 tabular-nums">{formatDateTime(c.createdAt)}</span>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      ) : (
        <div className="vt-glass rounded-2xl p-12 text-center">
          <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-indigo-500/15 to-cyan-500/15 text-indigo-600 flex items-center justify-center mx-auto mb-3">
            <GitCompare className="w-6 h-6" />
          </div>
          <p className="text-sm text-slate-600">
            Click "Compare" above to run live keyword matching alongside semantic embedding retrieval and Gemini reasoning.
          </p>
        </div>
      )}
    </div>
  );
}
