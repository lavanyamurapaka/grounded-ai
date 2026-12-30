import { useState } from 'react';
import { Wrench, Check, Copy, Info } from 'lucide-react';
import type { RemediationItemRecord, RemediationStatus } from '../types/compliance';
import { ComplianceStatusLabel } from './StatusIndicator';

interface RemediationViewProps {
  items: RemediationItemRecord[];
  onUpdateStatus: (id: string, status: RemediationStatus) => void;
}

export function RemediationView({ items, onUpdateStatus }: RemediationViewProps) {
  const [filter, setFilter] = useState<'ALL' | RemediationStatus>('ALL');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const filtered = items.filter((it) => filter === 'ALL' || it.trackingStatus === filter);

  const copyExample = (id: string, text: string) => {
    navigator.clipboard.writeText(text).then(() => {
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 1800);
    });
  };

  if (items.length === 0) {
    return (
      <div className="vt-glass rounded-2xl p-12 text-center">
        <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-blue-500/15 to-cyan-500/15 text-blue-600 flex items-center justify-center mx-auto mb-3">
          <Wrench className="w-6 h-6" />
        </div>
        <h3 className="text-base font-bold text-slate-900">No Remediation Items Yet</h3>
        <p className="text-sm text-slate-500 mt-1 max-w-md mx-auto">
          Actionable remediation guidance is generated automatically for every partially supported, unsupported, or insufficient-evidence requirement.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-start gap-3 bg-gradient-to-r from-cyan-50/85 via-blue-50/80 to-indigo-50/85 backdrop-blur-md border border-indigo-200/60 rounded-xl p-4 text-xs text-slate-700 shadow-sm">
        <div className="w-6 h-6 rounded-lg bg-gradient-to-br from-cyan-500 to-indigo-600 text-white flex items-center justify-center shrink-0 mt-0.5">
          <Info className="w-3.5 h-3.5" />
        </div>
        <p className="leading-relaxed">
          <span className="font-semibold text-indigo-950">Tracking vs Verification:</span>{' '}
          Marking a remediation item as "Resolved" tracks your team&apos;s workflow only. It does not prove the underlying software or documentation is compliant — upload updated specs and run a new audit to verify.
        </p>
      </div>

      <div className="vt-glass rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1 p-1 bg-indigo-50/80 border border-indigo-100 rounded-xl">
          {(['ALL', 'Open', 'In Progress', 'Resolved'] as const).map((st) => (
            <button
              key={st}
              onClick={() => setFilter(st)}
              className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-all whitespace-nowrap shrink-0 cursor-pointer ${
                filter === st
                  ? 'bg-gradient-to-r from-blue-600 to-violet-600 text-white shadow-sm'
                  : 'text-slate-600 hover:text-indigo-700'
              }`}
            >
              {st === 'ALL' ? `All (${items.length})` : st}
            </button>
          ))}
        </div>
      </div>

      <div className="space-y-5">
        {filtered.map((item) => (
          <div key={item.id} className="vt-glass vt-glass-hover rounded-2xl p-6 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4 pb-3.5 border-b border-indigo-100/80">
              <div>
                <div className="flex items-center gap-2 text-xs text-slate-500 mb-1">
                  <span className="font-mono font-semibold text-indigo-700">{item.requirementCode}</span>
                  <span aria-hidden="true">·</span>
                  <ComplianceStatusLabel status={item.complianceStatus} />
                </div>
                <h3 className="text-base font-bold text-slate-900">{item.requirementTitle}</h3>
              </div>

              <div className="flex items-center gap-1 p-1 bg-indigo-50/80 border border-indigo-100 rounded-xl shrink-0">
                {(['Open', 'In Progress', 'Resolved'] as RemediationStatus[]).map((st) => (
                  <button
                    key={st}
                    onClick={() => onUpdateStatus(item.id, st)}
                    className={`px-2.5 py-1 text-xs font-semibold rounded-lg transition-all whitespace-nowrap shrink-0 cursor-pointer ${
                      item.trackingStatus === st
                        ? 'bg-gradient-to-r from-indigo-600 to-violet-600 text-white shadow-sm'
                        : 'text-slate-600 hover:text-indigo-700'
                    }`}
                  >
                    {st}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 text-xs">
              <div>
                <div className="font-bold text-indigo-950 mb-1">What Is Missing</div>
                <p className="text-slate-600 leading-relaxed">{item.whatIsMissing}</p>
              </div>
              <div>
                <div className="font-bold text-indigo-950 mb-1">Why It Matters</div>
                <p className="text-slate-600 leading-relaxed">{item.whyItMatters}</p>
              </div>
              <div>
                <div className="font-bold text-indigo-950 mb-1">Recommended Corrective Action</div>
                <p className="text-slate-700 leading-relaxed">{item.recommendedAction}</p>
              </div>
            </div>

            {item.exampleDocumentation && (
              <div className="bg-slate-950/95 text-slate-100 border border-indigo-400/25 rounded-xl p-4 space-y-2 shadow-inner">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-cyan-300">
                    Example Compliance Documentation Snippet
                  </span>
                  <button
                    onClick={() => copyExample(item.id, item.exampleDocumentation)}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-violet-300 hover:text-cyan-300 transition-colors cursor-pointer"
                  >
                    {copiedId === item.id ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-emerald-400" /> Copied
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" /> Copy snippet
                      </>
                    )}
                  </button>
                </div>
                <pre className="text-xs font-mono text-slate-200 whitespace-pre-wrap leading-relaxed">
                  {item.exampleDocumentation}
                </pre>
              </div>
            )}

            {item.verificationSteps.length > 0 && (
              <div className="text-xs">
                <div className="font-bold text-indigo-950 mb-1.5">Suggested Verification Steps</div>
                <ul className="list-disc list-inside space-y-1 text-slate-600">
                  {item.verificationSteps.map((step, i) => (
                    <li key={i}>{step}</li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
