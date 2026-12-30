import {
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
} from 'recharts';
import {
  ArrowRight,
  FileText,
  Play,
  ShieldCheck,
  AlertTriangle,
  Clock,
  Layers,
  CheckCircle2,
  ShieldAlert,
  TrendingUp,
} from 'lucide-react';
import type { DashboardSummary } from '../types/compliance';
import HERO_IMAGE from '../assets/images/veritrace_hero_visual_1798611932115.jpg';
import { ComplianceStatusLabel, TrustworthyAiNotice, formatDateTime } from './StatusIndicator';

interface DashboardViewProps {
  summary: DashboardSummary | null;
  loading: boolean;
  runningDemo: boolean;
  onStartNewAudit: () => void;
  onRunDemoAudit: () => void;
  onNavigate: (tab: string) => void;
}

const STATUS_GRADIENTS: Record<string, string> = {
  Supported: 'url(#vtGradSupported)',
  'Partially Supported': 'url(#vtGradPartial)',
  Unsupported: 'url(#vtGradUnsupported)',
  'Insufficient Evidence': 'url(#vtGradInsufficient)',
};

const STATUS_COLORS = {
  Supported: '#10B981',
  'Partially Supported': '#F59E0B',
  Unsupported: '#F43F5E',
  'Insufficient Evidence': '#6366F1',
};

const RISK_GRADIENTS: Record<string, string> = {
  Critical: 'url(#vtRiskCritical)',
  High: 'url(#vtRiskHigh)',
  Medium: 'url(#vtRiskMedium)',
  Low: 'url(#vtRiskLow)',
};

export function DashboardView({
  summary,
  loading: _loading,
  runningDemo,
  onStartNewAudit,
  onRunDemoAudit,
  onNavigate,
}: DashboardViewProps) {
  if (!summary) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="h-36 vt-glass rounded-2xl" />
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((k) => (
            <div key={k} className="h-28 vt-glass rounded-2xl" />
          ))}
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="h-72 vt-glass rounded-2xl" />
          <div className="h-72 vt-glass rounded-2xl" />
        </div>
      </div>
    );
  }

  const data = summary;
  const hasAudit = Boolean(data.latestAudit);

  const donutData = [
    { name: 'Supported', value: data.supportedCount },
    { name: 'Partially Supported', value: data.partialCount },
    { name: 'Unsupported', value: data.unsupportedCount },
    { name: 'Insufficient Evidence', value: data.insufficientCount },
  ].filter((d) => d.value > 0);

  return (
    <div className="space-y-6">
      {/* Executive Aurora Banner */}
      <div className="relative vt-midnight text-white rounded-2xl overflow-hidden border border-indigo-400/25 shadow-[0_18px_48px_-20px_rgba(37,99,235,0.45)]">
        <img
          src={HERO_IMAGE}
          alt=""
          aria-hidden="true"
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-cover opacity-30 mix-blend-screen pointer-events-none select-none"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-r from-[#070B1E]/92 via-[#0E163B]/78 to-[#1B1142]/76 pointer-events-none"
        />
        <div className="relative z-10 p-6 sm:p-7 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6">
          <div className="max-w-2xl">
            <p className="text-xs font-semibold text-cyan-300 tracking-wide mb-1.5">
              VeriTrace AI · Grounded Spec-to-Compliance Intelligence
            </p>
            <h2 className="text-2xl sm:text-[1.75rem] font-extrabold tracking-tight text-white">
              Every compliance claim must have{' '}
              <span className="vt-gradient-text">proof.</span>
            </h2>
            <p className="text-sm text-slate-200/90 mt-2 leading-relaxed">
              Upload software architecture specs, API definitions, and security runbooks. VeriTrace AI
              retrieves exact passages using semantic embeddings and verifies whether evidence proves,
              partially covers, contradicts, or leaves each requirement unaddressed.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <button
              onClick={onStartNewAudit}
              className="inline-flex items-center gap-2 px-5 py-2.5 vt-btn-primary text-sm font-semibold rounded-xl whitespace-nowrap shrink-0 cursor-pointer"
            >
              <ShieldCheck className="w-4 h-4" />
              Start New Audit
            </button>
            <button
              onClick={onRunDemoAudit}
              disabled={runningDemo}
              className="inline-flex items-center gap-2 px-4 py-2.5 bg-white/10 hover:bg-white/18 backdrop-blur-md disabled:opacity-60 text-white border border-white/20 text-sm font-medium rounded-xl transition-all duration-150 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Play className="w-4 h-4 text-cyan-300" />
              {runningDemo ? 'Running Demo Audit...' : 'Run Demo Audit'}
            </button>
          </div>
        </div>
      </div>

      {!data.geminiConfigured && (
        <div className="bg-amber-50/90 backdrop-blur-md border border-amber-200/90 text-amber-950 rounded-xl px-4 py-3 text-sm flex items-start gap-3 shadow-sm">
          <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
          <p>
            Gemini API key is not detected on the server environment. Document upload, parsing, and
            requirement management are ready, and live AI auditing activates as soon as{' '}
            <span className="font-mono font-medium">GEMINI_API_KEY</span> is available in Settings &gt; Secrets.
          </p>
        </div>
      )}

      {/* Colourful Glassmorphic KPI Metrics Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="vt-glass vt-glass-hover rounded-2xl p-5 bg-gradient-to-br from-white/90 via-white/80 to-blue-50/85">
          <div className="flex items-start justify-between gap-3">
            <div>
              <div className="text-xs font-semibold text-blue-700/90">Compliance Coverage</div>
              <div className="mt-2 flex items-baseline gap-2">
                <span className="text-3xl font-extrabold font-mono tabular-nums vt-gradient-text-dark">
                  {hasAudit ? `${data.complianceCoveragePct}%` : '—'}
                </span>
              </div>
            </div>
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-blue-500 to-indigo-600 text-white flex items-center justify-center shrink-0 shadow-md shadow-blue-500/25">
              <TrendingUp className="w-5 h-5" />
            </div>
          </div>
          <div className="mt-2.5 text-xs text-slate-600 tabular-nums">
            {hasAudit
              ? `${data.analyzedRequirements} requirements analyzed`
              : 'No completed audit yet'}
          </div>
        </div>

        <div className="vt-glass vt-glass-hover rounded-2xl p-5 bg-gradient-to-br from-white/90 via-white/80 to-cyan-50/85">
          <div className="flex items-start justify-between gap-3">
            <div>
              <div className="text-xs font-semibold text-cyan-700">Documents Indexed</div>
              <div className="mt-2 text-3xl font-extrabold font-mono tabular-nums text-slate-900">
                {data.totalDocuments}
              </div>
            </div>
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-cyan-400 to-blue-600 text-white flex items-center justify-center shrink-0 shadow-md shadow-cyan-500/25">
              <FileText className="w-5 h-5" />
            </div>
          </div>
          <div className="mt-2.5 text-xs text-slate-600 tabular-nums">
            {data.totalPassages} passages · {data.embeddedPassages} embedded
            {data.ocrNeededDocuments > 0 ? ` · ${data.ocrNeededDocuments} need OCR` : ''}
          </div>
        </div>

        <div className="vt-glass vt-glass-hover rounded-2xl p-5 bg-gradient-to-br from-white/90 via-white/80 to-violet-50/85">
          <div className="flex items-start justify-between gap-3">
            <div>
              <div className="text-xs font-semibold text-violet-700">Supported vs Gaps</div>
              <div className="mt-2 text-3xl font-extrabold font-mono tabular-nums text-slate-900">
                {data.supportedCount}
                <span className="text-base font-medium text-violet-400">
                  {' '}/ {data.totalRequirements}
                </span>
              </div>
            </div>
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-indigo-500 to-violet-600 text-white flex items-center justify-center shrink-0 shadow-md shadow-violet-500/25">
              <CheckCircle2 className="w-5 h-5" />
            </div>
          </div>
          <div className="mt-2.5 text-xs text-slate-600 tabular-nums">
            {data.partialCount} partial · {data.unsupportedCount} unsupported · {data.insufficientCount} insufficient
          </div>
        </div>

        <div className="vt-glass vt-glass-hover rounded-2xl p-5 bg-gradient-to-br from-white/90 via-white/80 to-purple-50/85">
          <div className="flex items-start justify-between gap-3">
            <div>
              <div className="text-xs font-semibold text-purple-700">High-Priority Risks</div>
              <div className="mt-2 text-3xl font-extrabold font-mono tabular-nums text-slate-900">
                {data.criticalRiskCount + data.highRiskCount}
              </div>
            </div>
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-purple-500 to-rose-500 text-white flex items-center justify-center shrink-0 shadow-md shadow-purple-500/25">
              <ShieldAlert className="w-5 h-5" />
            </div>
          </div>
          <div className="mt-2.5 text-xs text-slate-600 tabular-nums">
            {data.criticalRiskCount} critical · {data.highRiskCount} high · {data.openRemediations} open actions
          </div>
        </div>
      </div>

      {/* Interactive Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="vt-glass rounded-2xl p-6">
          <div className="flex items-center justify-between gap-3 mb-4">
            <div>
              <h3 className="text-base font-bold text-slate-900">Compliance Status Distribution</h3>
              <p className="text-xs text-slate-500 mt-0.5">
                {data.latestAudit
                  ? `Latest audit: ${data.latestAudit.projectName}`
                  : 'Run an audit or Demo Audit to populate status breakdown'}
              </p>
            </div>
            <button
              onClick={() => onNavigate('evidence')}
              className="text-xs font-semibold text-indigo-600 hover:text-violet-600 inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
            >
              Evidence <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {donutData.length > 0 ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 items-center gap-4">
              <div className="h-56 relative">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <defs>
                      <linearGradient id="vtGradSupported" x1="0" y1="0" x2="1" y2="1">
                        <stop offset="0%" stopColor="#06B6D4" />
                        <stop offset="100%" stopColor="#10B981" />
                      </linearGradient>
                      <linearGradient id="vtGradPartial" x1="0" y1="0" x2="1" y2="1">
                        <stop offset="0%" stopColor="#FBBF24" />
                        <stop offset="100%" stopColor="#F59E0B" />
                      </linearGradient>
                      <linearGradient id="vtGradUnsupported" x1="0" y1="0" x2="1" y2="1">
                        <stop offset="0%" stopColor="#FB7185" />
                        <stop offset="100%" stopColor="#E11D48" />
                      </linearGradient>
                      <linearGradient id="vtGradInsufficient" x1="0" y1="0" x2="1" y2="1">
                        <stop offset="0%" stopColor="#818CF8" />
                        <stop offset="100%" stopColor="#7C3AED" />
                      </linearGradient>
                    </defs>
                    <Pie
                      data={donutData}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      innerRadius={60}
                      outerRadius={88}
                      paddingAngle={3}
                      cornerRadius={6}
                      stroke="none"
                    >
                      {donutData.map((entry) => (
                        <Cell
                          key={entry.name}
                          fill={STATUS_GRADIENTS[entry.name] || STATUS_COLORS[entry.name as keyof typeof STATUS_COLORS]}
                        />
                      ))}
                    </Pie>
                    <Tooltip
                      contentStyle={{
                        backgroundColor: 'rgba(11, 18, 46, 0.94)',
                        border: '1px solid rgba(129, 140, 248, 0.35)',
                        borderRadius: '12px',
                        color: '#F8FAFC',
                        fontSize: '12px',
                        boxShadow: '0 12px 32px rgba(15, 23, 42, 0.35)',
                      }}
                    />
                  </PieChart>
                </ResponsiveContainer>
                <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                  <span className="text-2xl font-extrabold font-mono tabular-nums vt-gradient-text-dark">
                    {data.complianceCoveragePct}%
                  </span>
                  <span className="text-[11px] font-medium text-slate-500">Coverage</span>
                </div>
              </div>
              <div className="space-y-3">
                {[
                  { label: 'Supported', value: data.supportedCount, color: STATUS_COLORS.Supported },
                  { label: 'Partially Supported', value: data.partialCount, color: STATUS_COLORS['Partially Supported'] },
                  { label: 'Unsupported', value: data.unsupportedCount, color: STATUS_COLORS.Unsupported },
                  { label: 'Insufficient Evidence', value: data.insufficientCount, color: STATUS_COLORS['Insufficient Evidence'] },
                ].map((row) => (
                  <div
                    key={row.label}
                    className="flex items-center justify-between text-sm px-3 py-2 rounded-xl bg-white/60 border border-slate-200/60"
                  >
                    <div className="flex items-center gap-2.5 text-slate-700">
                      <span
                        className="w-2.5 h-2.5 rounded-sm shrink-0"
                        style={{ backgroundColor: row.color }}
                      />
                      <span className="text-xs font-medium">{row.label}</span>
                    </div>
                    <span className="font-mono font-bold tabular-nums text-slate-900">
                      {row.value}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <div className="h-56 flex flex-col items-center justify-center text-center px-6 bg-gradient-to-br from-indigo-50/50 via-white/60 to-cyan-50/50 rounded-xl border border-dashed border-indigo-200/70">
              <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-blue-500/15 to-violet-500/15 text-indigo-600 flex items-center justify-center mb-2.5">
                <Layers className="w-5 h-5" />
              </div>
              <p className="text-sm font-semibold text-slate-800">No audit results yet</p>
              <p className="text-xs text-slate-500 mt-1 max-w-xs">
                Click "Run Demo Audit" above to load sample specs and execute live Gemini compliance checks.
              </p>
            </div>
          )}
        </div>

        <div className="vt-glass rounded-2xl p-6">
          <div className="flex items-center justify-between gap-3 mb-4">
            <div>
              <h3 className="text-base font-bold text-slate-900">Risk Finding Severity</h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Contradictions, control gaps, and missing documentation
              </p>
            </div>
            <button
              onClick={() => onNavigate('risks')}
              className="text-xs font-semibold text-indigo-600 hover:text-violet-600 inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
            >
              Risk View <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {hasAudit ? (
            <div className="h-56">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data.riskDistribution} margin={{ top: 10, right: 12, left: -16, bottom: 0 }}>
                  <defs>
                    <linearGradient id="vtRiskCritical" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#9333EA" />
                      <stop offset="100%" stopColor="#BE123C" />
                    </linearGradient>
                    <linearGradient id="vtRiskHigh" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#FB7185" />
                      <stop offset="100%" stopColor="#E11D48" />
                    </linearGradient>
                    <linearGradient id="vtRiskMedium" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#FBBF24" />
                      <stop offset="100%" stopColor="#D97706" />
                    </linearGradient>
                    <linearGradient id="vtRiskLow" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#22D3EE" />
                      <stop offset="100%" stopColor="#2563EB" />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.28)" vertical={false} />
                  <XAxis dataKey="severity" tick={{ fontSize: 12, fill: '#475569' }} axisLine={false} tickLine={false} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: '#475569' }} axisLine={false} tickLine={false} />
                  <Tooltip
                    cursor={{ fill: 'rgba(99, 102, 241, 0.08)' }}
                    contentStyle={{
                      backgroundColor: 'rgba(11, 18, 46, 0.94)',
                      border: '1px solid rgba(129, 140, 248, 0.35)',
                      borderRadius: '12px',
                      color: '#F8FAFC',
                      fontSize: '12px',
                      boxShadow: '0 12px 32px rgba(15, 23, 42, 0.35)',
                    }}
                  />
                  <Bar dataKey="count" radius={[8, 8, 2, 2]} maxBarSize={52}>
                    {data.riskDistribution.map((entry) => (
                      <Cell key={entry.severity} fill={RISK_GRADIENTS[entry.severity] || '#6366F1'} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="h-56 flex flex-col items-center justify-center text-center px-6 bg-gradient-to-br from-violet-50/50 via-white/60 to-purple-50/50 rounded-xl border border-dashed border-violet-200/70">
              <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-purple-500/15 to-rose-500/15 text-purple-600 flex items-center justify-center mb-2.5">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <p className="text-sm font-semibold text-slate-800">No risk findings recorded</p>
              <p className="text-xs text-slate-500 mt-1 max-w-xs">
                Findings are generated strictly from verified audit analyses in SQLite.
              </p>
            </div>
          )}
        </div>
      </div>

      {/* Bottom 2-Column Operational Details */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 space-y-6">
          {/* Top Unresolved Requirements */}
          <div className="vt-glass rounded-2xl p-6">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-base font-bold text-slate-900">Top Unresolved Requirements</h3>
              <button
                onClick={() => onNavigate('remediation')}
                className="text-xs font-semibold text-indigo-600 hover:text-violet-600 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
              >
                Open Remediation
              </button>
            </div>

            {data.topUnresolved.length > 0 ? (
              <div className="divide-y divide-indigo-100/70">
                {data.topUnresolved.map((item) => (
                  <div key={item.id} className="py-3.5 first:pt-0 last:pb-0 flex items-start justify-between gap-4 hover:bg-indigo-50/35 -mx-2 px-2 rounded-lg transition-colors">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 text-xs text-slate-500">
                        <span className="font-mono font-semibold text-indigo-700">{item.requirementCode}</span>
                        <span aria-hidden="true">·</span>
                        <span>{item.category}</span>
                      </div>
                      <div className="text-sm font-semibold text-slate-900 mt-0.5 truncate">
                        {item.requirementTitle}
                      </div>
                      <p className="text-xs text-slate-500 mt-1 line-clamp-1">{item.missingEvidence}</p>
                    </div>
                    <ComplianceStatusLabel status={item.status} />
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-sm text-slate-500 py-4">
                {hasAudit
                  ? 'All analyzed requirements in the latest audit are marked Supported.'
                  : 'Unresolved requirements will appear here after your first compliance audit.'}
              </p>
            )}
          </div>

          {/* Document Processing Stats */}
          <div className="vt-glass rounded-2xl p-6">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-base font-bold text-slate-900">Document Processing Statistics</h3>
              <button
                onClick={() => onNavigate('documents')}
                className="text-xs font-semibold text-indigo-600 hover:text-violet-600 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
              >
                Manage Documents
              </button>
            </div>

            {data.documentStats.length > 0 ? (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-indigo-100 text-xs font-semibold text-slate-500 text-left">
                      <th className="pb-2.5 pr-4">Document</th>
                      <th className="pb-2.5 px-2 text-right">Pages</th>
                      <th className="pb-2.5 px-2 text-right">Passages</th>
                      <th className="pb-2.5 pl-2 text-right">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100/80">
                    {data.documentStats.map((doc) => (
                      <tr key={doc.id} className="hover:bg-indigo-50/40 transition-colors">
                        <td className="py-2.5 pr-4 font-medium text-slate-800 truncate max-w-[220px]">
                          <div className="flex items-center gap-2">
                            <FileText className="w-3.5 h-3.5 text-cyan-600 shrink-0" />
                            <span className="truncate">{doc.name}</span>
                          </div>
                        </td>
                        <td className="py-2.5 px-2 text-right font-mono tabular-nums text-slate-600">
                          {doc.pageCount ?? '—'}
                        </td>
                        <td className="py-2.5 px-2 text-right font-mono tabular-nums text-slate-600">
                          {doc.passageCount}
                        </td>
                        <td className="py-2.5 pl-2 text-right text-xs font-semibold">
                          {doc.extractionStatus === 'processed' ? (
                            <span className="text-emerald-700">Processed</span>
                          ) : doc.extractionStatus === 'ocr_needed' ? (
                            <span className="text-amber-700">OCR Needed</span>
                          ) : (
                            <span className="text-rose-700">Failed</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="text-sm text-slate-500 py-4">
                No documents uploaded yet. Upload PDF, DOCX, or TXT specifications in Document Intelligence.
              </p>
            )}
          </div>
        </div>

        {/* Recent Activity Timeline */}
        <div className="lg:col-span-5 vt-glass rounded-2xl p-6 flex flex-col">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-base font-bold text-slate-900">Recent Audit Activity</h3>
            <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-indigo-500/15 to-cyan-500/15 text-indigo-600 flex items-center justify-center">
              <Clock className="w-4 h-4" />
            </div>
          </div>

          {data.recentActivity.length > 0 ? (
            <div className="space-y-4 flex-1">
              {data.recentActivity.map((ev) => (
                <div key={ev.id} className="pb-4 border-b border-indigo-100/70 last:border-b-0 last:pb-0">
                  <div className="flex items-center justify-between gap-2 text-xs text-slate-500 mb-0.5">
                    <span className="font-semibold capitalize text-indigo-600">{ev.type}</span>
                    <span className="tabular-nums">{formatDateTime(ev.timestamp)}</span>
                  </div>
                  <div className="text-sm font-semibold text-slate-900">{ev.title}</div>
                  <div className="text-xs text-slate-500 mt-0.5 leading-relaxed">{ev.detail}</div>
                </div>
              ))}
            </div>
          ) : (
            <div className="flex-1 flex flex-col items-center justify-center text-center py-8 text-slate-500">
              <p className="text-sm">Workspace activity will be recorded here as you upload specs, add requirements, and run audits.</p>
            </div>
          )}
        </div>
      </div>

      <TrustworthyAiNotice compact />
    </div>
  );
}
