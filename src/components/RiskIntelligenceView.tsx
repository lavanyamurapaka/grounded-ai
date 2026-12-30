import { useState } from 'react';
import { ShieldAlert, Info } from 'lucide-react';
import type { RiskFindingRecord, RiskSeverity } from '../types/compliance';
import { SeverityLabel } from './StatusIndicator';

interface RiskIntelligenceViewProps {
  risks: RiskFindingRecord[];
}

export function RiskIntelligenceView({ risks }: RiskIntelligenceViewProps) {
  const [severityFilter, setSeverityFilter] = useState<'ALL' | RiskSeverity>('ALL');
  const [typeFilter, setTypeFilter] = useState<string>('ALL');

  const filtered = risks.filter((r) => {
    if (severityFilter !== 'ALL' && r.severity !== severityFilter) return false;
    if (typeFilter !== 'ALL' && r.findingType !== typeFilter) return false;
    return true;
  });

  if (risks.length === 0) {
    return (
      <div className="vt-glass rounded-2xl p-12 text-center">
        <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-purple-500/15 to-rose-500/15 text-purple-600 flex items-center justify-center mx-auto mb-3">
          <ShieldAlert className="w-6 h-6" />
        </div>
        <h3 className="text-base font-bold text-slate-900">No Risk Findings Available</h3>
        <p className="text-sm text-slate-500 mt-1 max-w-md mx-auto">
          Run a compliance audit to surface verified contradictions, incomplete control specifications, and documentation gaps.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-start gap-3 bg-gradient-to-r from-blue-50/85 via-indigo-50/80 to-violet-50/85 backdrop-blur-md border border-indigo-200/60 rounded-xl p-4 text-xs text-slate-700 shadow-sm">
        <div className="w-6 h-6 rounded-lg bg-gradient-to-br from-blue-500 to-violet-600 text-white flex items-center justify-center shrink-0 mt-0.5">
          <Info className="w-3.5 h-3.5" />
        </div>
        <p className="leading-relaxed">
          <span className="font-semibold text-indigo-950">Evidence Distinction:</span>{' '}
          Documentation gaps indicate missing proof in uploaded specs — not necessarily a live production vulnerability. Verified contradictions denote technical statements that directly conflict with a requirement.
        </p>
      </div>

      {/* Filters */}
      <div className="vt-glass rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1 p-1 bg-indigo-50/80 border border-indigo-100 rounded-xl">
          {(['ALL', 'Critical', 'High', 'Medium', 'Low'] as const).map((sev) => (
            <button
              key={sev}
              onClick={() => setSeverityFilter(sev)}
              className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-all whitespace-nowrap shrink-0 cursor-pointer ${
                severityFilter === sev
                  ? 'bg-gradient-to-r from-indigo-600 to-purple-600 text-white shadow-sm'
                  : 'text-slate-600 hover:text-indigo-700'
              }`}
            >
              {sev === 'ALL' ? 'All Severities' : sev}
            </button>
          ))}
        </div>

        <select
          value={typeFilter}
          onChange={(e) => setTypeFilter(e.target.value)}
          className="px-3.5 py-2 text-xs rounded-xl vt-input"
        >
          <option value="ALL">All Finding Types</option>
          <option value="Verified Contradiction">Verified Contradictions</option>
          <option value="Control Gap">Control Gaps</option>
          <option value="Documentation Gap">Documentation Gaps</option>
          <option value="Outdated Documentation">Outdated Documentation</option>
        </select>
      </div>

      {/* Findings List */}
      <div className="space-y-4">
        {filtered.map((risk) => (
          <div key={risk.id} className="vt-glass vt-glass-hover rounded-2xl p-6 space-y-3.5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                  <span className="font-mono font-semibold text-indigo-700">{risk.requirementCode}</span>
                  <span aria-hidden="true">·</span>
                  <span
                    className={`font-semibold ${
                      risk.findingType === 'Verified Contradiction'
                        ? 'text-rose-700'
                        : risk.findingType === 'Control Gap'
                          ? 'text-amber-700'
                          : 'text-violet-700'
                    }`}
                  >
                    {risk.findingType}
                  </span>
                  {risk.documentName && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span>
                        {risk.documentName}
                        {risk.pageNumber !== null ? ` (p. ${risk.pageNumber})` : ''}
                      </span>
                    </>
                  )}
                </div>
                <h3 className="text-base font-bold text-slate-900 mt-1">{risk.title}</h3>
              </div>
              <SeverityLabel severity={risk.severity} />
            </div>

            <p className="text-sm text-slate-700 leading-relaxed">{risk.explanation}</p>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 pt-3 border-t border-indigo-100/80 text-xs">
              <div className="p-3.5 rounded-xl bg-white/70 border border-indigo-100/80">
                <div className="font-semibold text-indigo-900 mb-1">Source Evidence</div>
                <p className="text-slate-600 leading-relaxed italic">"{risk.sourceEvidence}"</p>
              </div>
              <div className="p-3.5 rounded-xl bg-gradient-to-br from-blue-50/60 to-violet-50/60 border border-indigo-100/80">
                <div className="font-semibold text-indigo-900 mb-1">Suggested Action</div>
                <p className="text-slate-700 leading-relaxed">{risk.suggestedAction}</p>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
