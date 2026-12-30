import { useState } from 'react';
import { FileDown, FileSpreadsheet, RotateCcw, Save, ShieldCheck } from 'lucide-react';
import { api } from '../lib/api';
import { downloadAuditCsv, downloadAuditPdf } from '../lib/reportExport';
import type {
  AnalysisRecord,
  AppSettings,
  AuditRunRecord,
  DocumentRecord,
  ReportRecord,
  RiskFindingRecord,
} from '../types/compliance';
import { TrustworthyAiNotice, formatDateTime } from './StatusIndicator';

interface ReportsViewProps {
  audits: AuditRunRecord[];
  selectedAudit: AuditRunRecord | null;
  analyses: AnalysisRecord[];
  risks: RiskFindingRecord[];
  documents: DocumentRecord[];
  reports: ReportRecord[];
  onSelectAudit: (id: string) => void;
  onReportRecorded: (report: ReportRecord) => void;
  onNotify: (kind: 'success' | 'error', message: string) => void;
}

export function ReportsView({
  audits,
  selectedAudit,
  analyses,
  risks,
  documents,
  reports,
  onSelectAudit,
  onReportRecorded,
  onNotify,
}: ReportsViewProps) {
  const [exporting, setExporting] = useState<'PDF' | 'CSV' | null>(null);

  const handleExport = async (format: 'PDF' | 'CSV') => {
    if (!selectedAudit) return;
    setExporting(format);
    try {
      if (format === 'PDF') {
        downloadAuditPdf(
          selectedAudit,
          analyses,
          risks,
          documents.map((d) => d.originalName)
        );
      } else {
        downloadAuditCsv(selectedAudit, analyses, risks);
      }
      const recorded = await api.recordReport(selectedAudit.id, format);
      onReportRecorded(recorded);
      onNotify('success', `Generated and downloaded ${format} compliance report.`);
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : `Failed to export ${format}.`);
    } finally {
      setExporting(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="vt-glass rounded-2xl p-6 space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div>
            <h2 className="text-lg font-bold text-slate-900">Audit Report Generator</h2>
            <p className="text-sm text-slate-600 mt-0.5">
              Download auditor-ready PDF and CSV reports containing exact quotations, page references, risk findings, and remediation steps.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              onClick={() => handleExport('CSV')}
              disabled={!selectedAudit || Boolean(exporting)}
              className="inline-flex items-center gap-2 px-4 py-2.5 vt-btn-secondary disabled:opacity-50 text-sm font-semibold rounded-xl whitespace-nowrap shrink-0 cursor-pointer"
            >
              <FileSpreadsheet className="w-4 h-4 text-emerald-600" />
              {exporting === 'CSV' ? 'Generating...' : 'Download CSV'}
            </button>
            <button
              onClick={() => handleExport('PDF')}
              disabled={!selectedAudit || Boolean(exporting)}
              className="inline-flex items-center gap-2 px-5 py-2.5 vt-btn-primary disabled:opacity-50 text-sm font-semibold rounded-xl whitespace-nowrap shrink-0 cursor-pointer"
            >
              <FileDown className="w-4 h-4" />
              {exporting === 'PDF' ? 'Generating...' : 'Download PDF Report'}
            </button>
          </div>
        </div>

        {audits.length > 0 && (
          <div className="flex flex-col sm:flex-row sm:items-center gap-3 pt-3 border-t border-indigo-100/80">
            <label className="text-xs font-semibold text-slate-700 shrink-0">Select Audit Run:</label>
            <select
              value={selectedAudit?.id ?? ''}
              onChange={(e) => onSelectAudit(e.target.value)}
              className="px-3.5 py-2 text-sm rounded-xl vt-input max-w-md w-full"
            >
              {audits.map((run) => (
                <option key={run.id} value={run.id}>
                  {run.projectName} — {formatDateTime(run.createdAt)} ({run.coveragePct}%)
                </option>
              ))}
            </select>
          </div>
        )}

        {selectedAudit ? (
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3.5 pt-2">
            <div className="p-4 rounded-xl bg-gradient-to-br from-blue-50/90 to-indigo-50/75 border border-blue-200/60">
              <div className="text-xs font-medium text-blue-700">Coverage Index</div>
              <div className="text-2xl font-extrabold font-mono tabular-nums vt-gradient-text-dark mt-1">
                {selectedAudit.coveragePct}%
              </div>
            </div>
            <div className="p-4 rounded-xl bg-gradient-to-br from-emerald-50/90 to-cyan-50/70 border border-emerald-200/60">
              <div className="text-xs font-medium text-emerald-700">Supported</div>
              <div className="text-2xl font-extrabold font-mono tabular-nums text-emerald-700 mt-1">
                {selectedAudit.supportedCount}
              </div>
            </div>
            <div className="p-4 rounded-xl bg-gradient-to-br from-amber-50/90 to-orange-50/60 border border-amber-200/60">
              <div className="text-xs font-medium text-amber-800">Partial</div>
              <div className="text-2xl font-extrabold font-mono tabular-nums text-amber-700 mt-1">
                {selectedAudit.partialCount}
              </div>
            </div>
            <div className="p-4 rounded-xl bg-gradient-to-br from-rose-50/90 to-pink-50/60 border border-rose-200/60">
              <div className="text-xs font-medium text-rose-700">Unsupported</div>
              <div className="text-2xl font-extrabold font-mono tabular-nums text-rose-700 mt-1">
                {selectedAudit.unsupportedCount}
              </div>
            </div>
            <div className="p-4 rounded-xl bg-gradient-to-br from-violet-50/90 to-indigo-50/75 border border-violet-200/60">
              <div className="text-xs font-medium text-violet-700">Insufficient</div>
              <div className="text-2xl font-extrabold font-mono tabular-nums text-indigo-800 mt-1">
                {selectedAudit.insufficientCount}
              </div>
            </div>
          </div>
        ) : (
          <p className="text-sm text-slate-500 py-4">
            Run a compliance audit first to generate downloadable PDF or CSV reports.
          </p>
        )}
      </div>

      {/* Report Export History */}
      <div className="vt-glass rounded-2xl overflow-hidden">
        <div className="px-5 py-4 border-b border-indigo-100/80">
          <h3 className="text-sm font-bold text-slate-900">Report Export History ({reports.length})</h3>
        </div>
        {reports.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500">
            Exported reports will be tracked here for audit traceability.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-gradient-to-r from-indigo-50/80 via-blue-50/60 to-violet-50/80 border-b border-indigo-100 text-xs font-semibold text-slate-600 text-left">
                  <th className="py-3.5 px-4">Project</th>
                  <th className="py-3.5 px-4">Format</th>
                  <th className="py-3.5 px-4 text-right">Docs</th>
                  <th className="py-3.5 px-4 text-right">Reqs</th>
                  <th className="py-3.5 px-4 text-right">Coverage</th>
                  <th className="py-3.5 px-4 text-right">Generated</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-indigo-100/60">
                {reports.map((rep) => (
                  <tr key={rep.id} className="hover:bg-indigo-50/35 transition-colors">
                    <td className="py-3 px-4 font-semibold text-slate-900">{rep.projectName}</td>
                    <td className="py-3 px-4 font-mono text-xs text-violet-700 font-semibold">{rep.format}</td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-600">{rep.documentCount}</td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-600">{rep.requirementCount}</td>
                    <td className="py-3 px-4 text-right font-mono font-semibold tabular-nums text-indigo-800">{rep.coveragePct}%</td>
                    <td className="py-3 px-4 text-right text-xs text-slate-500 tabular-nums">{formatDateTime(rep.createdAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <TrustworthyAiNotice compact />
    </div>
  );
}

interface SettingsViewProps {
  settings: AppSettings;
  geminiConfigured: boolean;
  onSettingsUpdated: (settings: AppSettings) => void;
  onWorkspaceReset: () => void;
  onNotify: (kind: 'success' | 'error', message: string) => void;
}

export function SettingsView({
  settings,
  geminiConfigured,
  onSettingsUpdated,
  onWorkspaceReset,
  onNotify,
}: SettingsViewProps) {
  const [form, setForm] = useState<AppSettings>(settings);
  const [saving, setSaving] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await api.updateSettings(form);
      onSettingsUpdated(res.settings);
      onNotify('success', 'Audit settings saved to database.');
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Unable to save settings.');
    } finally {
      setSaving(false);
    }
  };

  const handleReset = async () => {
    try {
      await api.resetWorkspace();
      setConfirmReset(false);
      onWorkspaceReset();
      onNotify('success', 'Workspace data cleared.');
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Unable to reset workspace.');
    }
  };

  return (
    <div className="max-w-3xl space-y-6">
      <form onSubmit={handleSave} className="vt-glass rounded-2xl p-6 space-y-5">
        <div>
          <h2 className="text-lg font-bold text-slate-900">Workspace & Auditor Settings</h2>
          <p className="text-sm text-slate-600 mt-0.5">
            Configure retrieval depth, grounding strictness, and human-review thresholds.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Default Project Name</label>
            <input
              type="text"
              value={form.projectName}
              onChange={(e) => setForm({ ...form, projectName: e.target.value })}
              className="w-full px-3.5 py-2 text-sm rounded-xl vt-input"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Organization / Team</label>
            <input
              type="text"
              value={form.organizationName}
              onChange={(e) => setForm({ ...form, organizationName: e.target.value })}
              className="w-full px-3.5 py-2 text-sm rounded-xl vt-input"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Top-K Passages Retrieved
            </label>
            <input
              type="number"
              min={2}
              max={12}
              value={form.topKPassages}
              onChange={(e) => setForm({ ...form, topKPassages: Number(e.target.value) })}
              className="w-full px-3.5 py-2 text-sm font-mono tabular-nums rounded-xl vt-input"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Min Relevance Score
            </label>
            <input
              type="number"
              step={0.05}
              min={0.05}
              max={0.9}
              value={form.minRelevanceScore}
              onChange={(e) => setForm({ ...form, minRelevanceScore: Number(e.target.value) })}
              className="w-full px-3.5 py-2 text-sm font-mono tabular-nums rounded-xl vt-input"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Human Review Below
            </label>
            <input
              type="number"
              step={0.05}
              min={0.3}
              max={0.99}
              value={form.requireHumanReviewBelow}
              onChange={(e) => setForm({ ...form, requireHumanReviewBelow: Number(e.target.value) })}
              className="w-full px-3.5 py-2 text-sm font-mono tabular-nums rounded-xl vt-input"
            />
          </div>
        </div>

        <label className="flex items-start gap-3 p-4 bg-gradient-to-r from-blue-50/70 to-violet-50/70 border border-indigo-100 rounded-xl cursor-pointer">
          <input
            type="checkbox"
            checked={form.strictEvidenceMode}
            onChange={(e) => setForm({ ...form, strictEvidenceMode: e.target.checked })}
            className="mt-0.5 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
          />
          <div>
            <div className="text-sm font-semibold text-slate-900">Strict Evidence Mode</div>
            <p className="text-xs text-slate-600 mt-0.5">
              Require explicit verbatim evidence for every sub-condition before assigning SUPPORTED status.
            </p>
          </div>
        </label>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-indigo-100/80">
          <div className="flex items-center gap-2 text-xs text-slate-600">
            <ShieldCheck className={`w-4 h-4 ${geminiConfigured ? 'text-emerald-600' : 'text-amber-600'}`} />
            <span>
              Server-side AI integration: {geminiConfigured ? 'Connected' : 'Configure GEMINI_API_KEY in Settings > Secrets'}
            </span>
          </div>
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 px-5 py-2 vt-btn-primary disabled:opacity-60 text-sm font-semibold rounded-xl cursor-pointer"
          >
            <Save className="w-4 h-4" />
            {saving ? 'Saving...' : 'Save Settings'}
          </button>
        </div>
      </form>

      {/* Workspace Data Reset */}
      <div className="vt-glass rounded-2xl p-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h3 className="text-sm font-bold text-slate-900">Reset Workspace Database</h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Permanently remove all documents, requirements, audits, comparisons, and report records from SQLite.
          </p>
        </div>
        {!confirmReset ? (
          <button
            onClick={() => setConfirmReset(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-rose-700 bg-rose-50 hover:bg-rose-100 border border-rose-200 rounded-xl whitespace-nowrap shrink-0 cursor-pointer transition-colors"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Clear All Data
          </button>
        ) : (
          <div className="flex items-center gap-2 shrink-0">
            <button
              onClick={() => setConfirmReset(false)}
              className="px-3 py-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 cursor-pointer"
            >
              Cancel
            </button>
            <button
              onClick={handleReset}
              className="px-3.5 py-1.5 text-xs font-semibold text-white bg-gradient-to-r from-rose-600 to-red-600 hover:brightness-105 rounded-xl cursor-pointer"
            >
              Confirm Reset
            </button>
          </div>
        )}
      </div>

      <TrustworthyAiNotice />
    </div>
  );
}
