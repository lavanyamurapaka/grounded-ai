import {
  AlertTriangle,
  CheckCircle2,
  HelpCircle,
  ShieldAlert,
  XCircle,
  Info,
} from 'lucide-react';
import type { ComplianceStatus, RiskSeverity } from '../types/compliance';

export function ComplianceStatusLabel({ status }: { status: ComplianceStatus }) {
  if (status === 'SUPPORTED') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700 whitespace-nowrap shrink-0">
        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
        Supported
      </span>
    );
  }
  if (status === 'PARTIALLY SUPPORTED') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-700 whitespace-nowrap shrink-0">
        <AlertTriangle className="w-3.5 h-3.5 text-amber-500 shrink-0" />
        Partially Supported
      </span>
    );
  }
  if (status === 'UNSUPPORTED') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-rose-700 whitespace-nowrap shrink-0">
        <XCircle className="w-3.5 h-3.5 text-rose-500 shrink-0" />
        Unsupported
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-indigo-700/80 whitespace-nowrap shrink-0">
      <HelpCircle className="w-3.5 h-3.5 text-indigo-500 shrink-0" />
      Insufficient Evidence
    </span>
  );
}

export function SeverityLabel({ severity }: { severity: RiskSeverity }) {
  const colorMap: Record<RiskSeverity, string> = {
    Critical: 'text-rose-800',
    High: 'text-rose-600',
    Medium: 'text-amber-700',
    Low: 'text-cyan-700',
  };
  return (
    <span className={`inline-flex items-center gap-1.5 text-xs font-semibold whitespace-nowrap shrink-0 ${colorMap[severity]}`}>
      <ShieldAlert className="w-3.5 h-3.5 shrink-0" />
      {severity}
    </span>
  );
}

export function TrustworthyAiNotice({ compact = false }: { compact?: boolean }) {
  return (
    <div
      className={`flex items-start gap-3 rounded-xl bg-gradient-to-r from-blue-50/85 via-indigo-50/80 to-violet-50/85 backdrop-blur-md border border-indigo-200/60 text-slate-700 shadow-sm ${
        compact ? 'px-4 py-3 text-xs' : 'px-5 py-3.5 text-sm'
      }`}
    >
      <div className="w-6 h-6 rounded-lg bg-gradient-to-br from-blue-500 to-violet-600 text-white flex items-center justify-center shrink-0 mt-0.5 shadow-sm">
        <Info className="w-3.5 h-3.5" />
      </div>
      <p className="leading-relaxed">
        <span className="font-semibold text-indigo-950">Trustworthy AI Notice:</span>{' '}
        AI-generated compliance assessments are decision-support results, not formal certification.
        Review important findings with a qualified human auditor.
      </p>
    </div>
  );
}

export function formatRelativeDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
}

export function formatDateTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}
