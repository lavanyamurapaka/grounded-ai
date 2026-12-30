import { useState } from 'react';
import { Plus, Trash2, Edit3, Upload, Search, Check, X, Library } from 'lucide-react';
import { api } from '../lib/api';
import {
  REQUIREMENT_CATEGORIES,
  type RequirementRecord,
  type RiskSeverity,
} from '../types/compliance';
import { SeverityLabel } from './StatusIndicator';

interface RequirementsViewProps {
  requirements: RequirementRecord[];
  onRequirementsChanged: () => void;
  onNotify: (kind: 'success' | 'error', message: string) => void;
}

const EMPTY_FORM = {
  code: '',
  title: '',
  description: '',
  category: 'Authentication',
  severityHint: 'High' as RiskSeverity,
};

export function RequirementsView({
  requirements,
  onRequirementsChanged,
  onNotify,
}: RequirementsViewProps) {
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<string>('ALL');
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [showCsvModal, setShowCsvModal] = useState(false);
  const [csvText, setCsvText] = useState(
    'code,title,description,category,severity\nREQ-007,Session timeout control,Inactive user sessions must automatically expire after 30 minutes.,Authentication,Medium'
  );

  const filtered = requirements.filter((r) => {
    if (categoryFilter !== 'ALL' && r.category !== categoryFilter) return false;
    if (!search.trim()) return true;
    const q = search.toLowerCase();
    return (
      r.code.toLowerCase().includes(q) ||
      r.title.toLowerCase().includes(q) ||
      r.description.toLowerCase().includes(q) ||
      r.category.toLowerCase().includes(q)
    );
  });

  const openAdd = () => {
    const nextNum = requirements.length + 1;
    setEditingId(null);
    setForm({
      ...EMPTY_FORM,
      code: `REQ-${String(nextNum).padStart(3, '0')}`,
    });
    setShowForm(true);
  };

  const openEdit = (req: RequirementRecord) => {
    setEditingId(req.id);
    setForm({
      code: req.code,
      title: req.title,
      description: req.description,
      category: req.category,
      severityHint: req.severityHint,
    });
    setShowForm(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      if (editingId) {
        await api.updateRequirement(editingId, form);
        onNotify('success', `Updated requirement ${form.code}.`);
      } else {
        await api.createRequirement(form);
        onNotify('success', `Created requirement ${form.code}.`);
      }
      setShowForm(false);
      setEditingId(null);
      onRequirementsChanged();
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Unable to save requirement.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (req: RequirementRecord) => {
    try {
      await api.deleteRequirement(req.id);
      onNotify('success', `Deleted ${req.code}.`);
      onRequirementsChanged();
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Unable to delete requirement.');
    }
  };

  const handleCsvImport = async () => {
    try {
      const res = await api.importRequirementsCsv(csvText);
      onNotify('success', `Imported ${res.imported} requirement(s) from CSV.`);
      setShowCsvModal(false);
      onRequirementsChanged();
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'CSV import failed.');
    }
  };

  const handleCsvFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => setCsvText(String(reader.result || ''));
    reader.readAsText(file);
  };

  const handleLoadSamples = async () => {
    try {
      const res = await api.loadSampleAssets();
      onNotify(
        'success',
        `Loaded ${res.requirementsLoaded} sample requirement(s) and ${res.documentsLoaded} sample document(s).`
      );
      onRequirementsChanged();
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Unable to load sample library.');
    }
  };

  return (
    <div className="space-y-6">
      {/* Toolbar */}
      <div className="vt-glass rounded-2xl p-5 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3 flex-1">
          <div className="relative flex-1 min-w-[220px] max-w-sm">
            <Search className="w-4 h-4 text-indigo-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search requirements..."
              className="w-full pl-9 pr-3 py-2 text-sm rounded-xl vt-input"
            />
          </div>

          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="px-3.5 py-2 text-sm rounded-xl vt-input"
          >
            <option value="ALL">All Categories ({requirements.length})</option>
            {REQUIREMENT_CATEGORIES.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            onClick={handleLoadSamples}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold vt-btn-secondary rounded-xl whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Library className="w-3.5 h-3.5 text-cyan-600" />
            Load Samples
          </button>
          <button
            onClick={() => setShowCsvModal(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold vt-btn-secondary rounded-xl whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Upload className="w-3.5 h-3.5 text-violet-600" />
            Import CSV
          </button>
          <button
            onClick={openAdd}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold vt-btn-primary rounded-xl whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            Add Requirement
          </button>
        </div>
      </div>

      {/* Add / Edit Inline Form */}
      {showForm && (
        <form
          onSubmit={handleSave}
          className="vt-glass rounded-2xl p-6 space-y-4 ring-1 ring-indigo-300/60 vt-animate-in"
        >
          <div className="flex items-center justify-between">
            <h3 className="text-base font-bold text-slate-900">
              {editingId ? `Edit Requirement ${form.code}` : 'New Compliance Requirement'}
            </h3>
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="p-1.5 text-slate-400 hover:text-indigo-700 hover:bg-indigo-50 rounded-lg cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Requirement ID</label>
              <input
                type="text"
                required
                value={form.code}
                onChange={(e) => setForm({ ...form, code: e.target.value })}
                placeholder="REQ-001"
                className="w-full px-3 py-2 text-sm font-mono rounded-xl vt-input"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 mb-1">Category</label>
              <select
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value })}
                className="w-full px-3 py-2 text-sm rounded-xl vt-input"
              >
                {REQUIREMENT_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Risk Priority</label>
              <select
                value={form.severityHint}
                onChange={(e) => setForm({ ...form, severityHint: e.target.value as RiskSeverity })}
                className="w-full px-3 py-2 text-sm rounded-xl vt-input"
              >
                <option value="Critical">Critical</option>
                <option value="High">High</option>
                <option value="Medium">Medium</option>
                <option value="Low">Low</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Short Title</label>
            <input
              type="text"
              required
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              placeholder="e.g., Encryption of sensitive data in transit and at rest"
              className="w-full px-3 py-2 text-sm rounded-xl vt-input"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Full Compliance Requirement</label>
            <textarea
              required
              rows={3}
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              placeholder="Specify exact security conditions to verify against technical documents..."
              className="w-full px-3 py-2 text-sm rounded-xl vt-input"
            />
          </div>

          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="px-4 py-2 text-sm font-medium text-slate-600 hover:text-indigo-700 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-semibold vt-btn-primary rounded-xl disabled:opacity-60 cursor-pointer"
            >
              <Check className="w-4 h-4" />
              {saving ? 'Saving...' : 'Save Requirement'}
            </button>
          </div>
        </form>
      )}

      {/* CSV Import Panel */}
      {showCsvModal && (
        <div className="vt-glass rounded-2xl p-6 space-y-4 ring-1 ring-violet-300/60 vt-animate-in">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-base font-bold text-slate-900">Import Requirements from CSV</h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Supported columns: code, title, description, category, severity
              </p>
            </div>
            <button
              onClick={() => setShowCsvModal(false)}
              className="p-1.5 text-slate-400 hover:text-indigo-700 hover:bg-indigo-50 rounded-lg cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <input
            type="file"
            accept=".csv,text/csv"
            onChange={handleCsvFile}
            className="block text-xs text-slate-600"
          />
          <textarea
            rows={5}
            value={csvText}
            onChange={(e) => setCsvText(e.target.value)}
            className="w-full p-3 text-xs font-mono rounded-xl vt-input"
          />
          <div className="flex justify-end gap-2">
            <button
              onClick={() => setShowCsvModal(false)}
              className="px-4 py-2 text-sm font-medium text-slate-600 hover:text-indigo-700 cursor-pointer"
            >
              Cancel
            </button>
            <button
              onClick={handleCsvImport}
              className="px-4 py-2 text-sm font-semibold vt-btn-primary rounded-xl cursor-pointer"
            >
              Import CSV
            </button>
          </div>
        </div>
      )}

      {/* Requirements Table */}
      <div className="vt-glass rounded-2xl overflow-hidden">
        {filtered.length === 0 ? (
          <div className="p-10 text-center">
            <p className="text-sm font-semibold text-slate-800">No compliance requirements found</p>
            <p className="text-xs text-slate-500 mt-1">
              Add a custom requirement, import a CSV file, or click "Load Samples" for the standard security library.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-gradient-to-r from-indigo-50/80 via-blue-50/60 to-violet-50/80 border-b border-indigo-100 text-xs font-semibold text-slate-600 text-left">
                  <th className="py-3.5 px-4 w-28">ID</th>
                  <th className="py-3.5 px-4">Requirement</th>
                  <th className="py-3.5 px-4 w-44">Category</th>
                  <th className="py-3.5 px-4 w-28">Priority</th>
                  <th className="py-3.5 px-4 w-24 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-indigo-100/60">
                {filtered.map((req) => (
                  <tr key={req.id} className="hover:bg-indigo-50/35 align-top transition-colors">
                    <td className="py-3.5 px-4 font-mono text-xs font-semibold text-indigo-700 whitespace-nowrap">
                      {req.code}
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="font-semibold text-slate-900">{req.title}</div>
                      <div className="text-xs text-slate-600 mt-1 leading-relaxed max-w-2xl">
                        {req.description}
                      </div>
                    </td>
                    <td className="py-3.5 px-4 text-xs text-slate-600 whitespace-nowrap">
                      {req.category}
                    </td>
                    <td className="py-3.5 px-4">
                      <SeverityLabel severity={req.severityHint} />
                    </td>
                    <td className="py-3.5 px-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        <button
                          onClick={() => openEdit(req)}
                          title="Edit requirement"
                          className="p-1.5 text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg transition-colors cursor-pointer"
                        >
                          <Edit3 className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => handleDelete(req)}
                          title="Delete requirement"
                          className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
