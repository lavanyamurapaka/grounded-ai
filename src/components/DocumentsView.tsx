import { useEffect, useRef, useState } from 'react';
import {
  FileText,
  UploadCloud,
  Trash2,
  Search,
  AlertTriangle,
  CheckCircle2,
  XCircle,
  BookOpen,
} from 'lucide-react';
import { api } from '../lib/api';
import type { DocumentRecord, PassageRecord } from '../types/compliance';
import { formatBytes, formatDateTime } from './StatusIndicator';

interface DocumentsViewProps {
  documents: DocumentRecord[];
  highlightTarget?: { documentId: string; passageId?: string | null; quotation?: string } | null;
  onDocumentsChanged: () => void;
  onNotify: (kind: 'success' | 'error', message: string) => void;
}

function renderHighlightedText(text: string, query: string, quotation?: string) {
  const needle = (quotation && quotation.trim().length >= 12 ? quotation.trim() : query.trim());
  if (!needle) return text;

  const lowerText = text.toLowerCase();
  const candidates = [needle, needle.slice(0, 60).trim(), needle.slice(0, 32).trim()].filter(
    (c) => c.length >= 4
  );

  for (const cand of candidates) {
    const idx = lowerText.indexOf(cand.toLowerCase());
    if (idx >= 0) {
      return (
        <>
          {text.slice(0, idx)}
          <mark className="bg-amber-200/90 text-slate-900 rounded px-0.5 font-medium">
            {text.slice(idx, idx + cand.length)}
          </mark>
          {text.slice(idx + cand.length)}
        </>
      );
    }
  }
  return text;
}

export function DocumentsView({
  documents,
  highlightTarget,
  onDocumentsChanged,
  onNotify,
}: DocumentsViewProps) {
  const [selectedDocId, setSelectedDocId] = useState<string | null>(null);
  const [passages, setPassages] = useState<PassageRecord[]>([]);
  const [loadingPassages, setLoadingPassages] = useState(false);
  const [searchText, setSearchText] = useState('');
  const [uploading, setUploading] = useState(false);
  const [dragActive, setDragActive] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const passageRefs = useRef<Record<string, HTMLDivElement | null>>({});

  useEffect(() => {
    if (highlightTarget?.documentId) {
      setSelectedDocId(highlightTarget.documentId);
      setSearchText('');
    } else if (!selectedDocId && documents.length > 0) {
      setSelectedDocId(documents[0].id);
    } else if (selectedDocId && !documents.some((d) => d.id === selectedDocId)) {
      setSelectedDocId(documents[0]?.id ?? null);
    }
  }, [documents, highlightTarget, selectedDocId]);

  useEffect(() => {
    if (!selectedDocId) {
      setPassages([]);
      return;
    }
    let cancelled = false;
    setLoadingPassages(true);
    api
      .getDocumentPassages(selectedDocId, searchText)
      .then((res) => {
        if (!cancelled) setPassages(res.passages);
      })
      .catch((err) => {
        if (!cancelled) onNotify('error', err instanceof Error ? err.message : 'Unable to load passages.');
      })
      .finally(() => {
        if (!cancelled) setLoadingPassages(false);
      });
    return () => {
      cancelled = true;
    };
  }, [selectedDocId, searchText, onNotify]);

  useEffect(() => {
    if (highlightTarget?.passageId && passageRefs.current[highlightTarget.passageId]) {
      passageRefs.current[highlightTarget.passageId]?.scrollIntoView({
        behavior: 'smooth',
        block: 'center',
      });
    }
  }, [passages, highlightTarget]);

  const handleFiles = async (files: FileList | File[]) => {
    const arr = Array.from(files);
    if (!arr.length) return;
    setUploading(true);
    try {
      const res = await api.uploadDocuments(arr);
      const ocrCount = res.documents.filter((d) => d.extractionStatus === 'ocr_needed').length;
      if (ocrCount > 0) {
        onNotify(
          'error',
          `Uploaded ${res.documents.length} file(s). ${ocrCount} document(s) require OCR because no embedded text was found.`
        );
      } else {
        onNotify('success', `Uploaded and processed ${res.documents.length} document(s).`);
      }
      if (res.documents[0]) setSelectedDocId(res.documents[0].id);
      onDocumentsChanged();
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Upload failed.');
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleDelete = async (doc: DocumentRecord) => {
    try {
      await api.deleteDocument(doc.id);
      onNotify('success', `Deleted ${doc.originalName}.`);
      onDocumentsChanged();
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Delete failed.');
    }
  };

  const selectedDoc = documents.find((d) => d.id === selectedDocId) ?? null;

  return (
    <div className="space-y-6">
      {/* Glass Upload Dropzone */}
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragActive(true);
        }}
        onDragLeave={() => setDragActive(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragActive(false);
          if (e.dataTransfer.files?.length) handleFiles(e.dataTransfer.files);
        }}
        className={`vt-glass rounded-2xl border-2 border-dashed p-6 sm:p-7 transition-all duration-200 ${
          dragActive
            ? 'border-indigo-500 bg-indigo-50/70 scale-[1.005]'
            : 'border-indigo-300/60 bg-gradient-to-r from-white/85 via-blue-50/50 to-violet-50/55'
        }`}
      >
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="flex items-start gap-4">
            <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-cyan-400 via-blue-500 to-violet-600 text-white flex items-center justify-center shrink-0 shadow-lg shadow-indigo-500/25">
              <UploadCloud className="w-6 h-6" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900">Upload Technical Specifications</h2>
              <p className="text-sm text-slate-600 mt-0.5 leading-relaxed">
                Drag and drop PDF, DOCX, TXT, MD, JSON, or YAML files (up to 15 MB each). Scanned PDFs without text layers are transparently flagged as OCR Needed.
              </p>
            </div>
          </div>

          <div className="shrink-0">
            <input
              ref={fileInputRef}
              type="file"
              multiple
              accept=".pdf,.docx,.txt,.md,.json,.yaml,.yml"
              className="hidden"
              onChange={(e) => e.target.files && handleFiles(e.target.files)}
            />
            <button
              onClick={() => fileInputRef.current?.click()}
              disabled={uploading}
              className="px-5 py-2.5 vt-btn-primary disabled:opacity-60 text-sm font-semibold rounded-xl whitespace-nowrap shrink-0 cursor-pointer"
            >
              {uploading ? 'Extracting Text...' : 'Select Files'}
            </button>
          </div>
        </div>
      </div>

      {/* Document Library + Passage Preview */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-5 vt-glass rounded-2xl overflow-hidden">
          <div className="px-5 py-4 border-b border-indigo-100/80 flex items-center justify-between">
            <h3 className="text-sm font-bold text-slate-900">
              Uploaded Documents ({documents.length})
            </h3>
          </div>

          {documents.length === 0 ? (
            <div className="p-8 text-center">
              <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-cyan-500/15 to-indigo-500/15 text-indigo-600 flex items-center justify-center mx-auto mb-2.5">
                <FileText className="w-5 h-5" />
              </div>
              <p className="text-sm font-semibold text-slate-800">No documents uploaded</p>
              <p className="text-xs text-slate-500 mt-1">
                Upload your architecture docs or run Demo Audit from the Dashboard to load sample specs.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-indigo-100/60 max-h-[600px] overflow-y-auto">
              {documents.map((doc) => {
                const active = doc.id === selectedDocId;
                return (
                  <div
                    key={doc.id}
                    onClick={() => setSelectedDocId(doc.id)}
                    className={`p-4 cursor-pointer transition-colors ${
                      active
                        ? 'bg-gradient-to-r from-blue-50/90 via-indigo-50/75 to-violet-50/70'
                        : 'hover:bg-indigo-50/35'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <FileText
                            className={`w-4 h-4 shrink-0 ${
                              active ? 'text-indigo-600' : 'text-cyan-600'
                            }`}
                          />
                          <span className="text-sm font-semibold text-slate-900 truncate">
                            {doc.originalName}
                          </span>
                        </div>
                        <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500 tabular-nums">
                          <span>{formatBytes(doc.fileSize)}</span>
                          <span aria-hidden="true">·</span>
                          <span>{doc.pageCount !== null ? `${doc.pageCount} pages` : 'No fixed pages'}</span>
                          <span aria-hidden="true">·</span>
                          <span>{doc.passageCount} passages</span>
                          {doc.isDemo && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="text-violet-700 font-semibold">Demo</span>
                            </>
                          )}
                        </div>
                        <div className="mt-1.5 flex items-center gap-1.5 text-xs font-medium">
                          {doc.extractionStatus === 'processed' ? (
                            <span className="inline-flex items-center gap-1 text-emerald-700">
                              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" /> Extracted · {doc.embeddedCount} embedded
                            </span>
                          ) : doc.extractionStatus === 'ocr_needed' ? (
                            <span className="inline-flex items-center gap-1 text-amber-700">
                              <AlertTriangle className="w-3.5 h-3.5 text-amber-500" /> OCR Needed
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-rose-700">
                              <XCircle className="w-3.5 h-3.5 text-rose-500" /> Extraction Failed
                            </span>
                          )}
                        </div>
                      </div>

                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          handleDelete(doc);
                        }}
                        title="Delete document"
                        className="p-1.5 text-slate-400 hover:text-rose-600 rounded-lg hover:bg-rose-50 transition-colors shrink-0 cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="lg:col-span-7 vt-glass rounded-2xl overflow-hidden">
          <div className="px-5 py-4 border-b border-indigo-100/80 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div className="min-w-0">
              <h3 className="text-sm font-bold text-slate-900 truncate">
                {selectedDoc ? selectedDoc.originalName : 'Extracted Content Preview'}
              </h3>
              {selectedDoc && (
                <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
                  Uploaded {formatDateTime(selectedDoc.uploadedAt)}
                  {selectedDoc.versionDate ? ` · Doc date ${selectedDoc.versionDate}` : ''}
                </p>
              )}
            </div>

            {selectedDoc && (
              <div className="relative w-full sm:w-64 shrink-0">
                <Search className="w-3.5 h-3.5 text-indigo-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchText}
                  onChange={(e) => setSearchText(e.target.value)}
                  placeholder="Search extracted text..."
                  className="w-full pl-8 pr-3 py-1.5 text-xs rounded-xl vt-input"
                />
              </div>
            )}
          </div>

          {!selectedDoc ? (
            <div className="p-12 text-center">
              <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-indigo-500/15 to-violet-500/15 text-indigo-600 flex items-center justify-center mx-auto mb-2.5">
                <BookOpen className="w-5 h-5" />
              </div>
              <p className="text-sm text-slate-500">Select a document to inspect extracted passages and metadata.</p>
            </div>
          ) : selectedDoc.extractionStatus !== 'processed' ? (
            <div className="p-8">
              <div className="bg-amber-50/90 border border-amber-200 rounded-xl p-5 text-sm text-amber-900">
                <div className="font-semibold flex items-center gap-2 mb-1">
                  <AlertTriangle className="w-4 h-4 text-amber-600" />
                  {selectedDoc.extractionStatus === 'ocr_needed' ? 'OCR Required for This Document' : 'Extraction Error'}
                </div>
                <p className="leading-relaxed">{selectedDoc.extractionNote}</p>
              </div>
            </div>
          ) : loadingPassages ? (
            <div className="p-6 space-y-3 animate-pulse">
              {[1, 2, 3].map((k) => (
                <div key={k} className="h-24 bg-indigo-50/70 rounded-xl" />
              ))}
            </div>
          ) : passages.length === 0 ? (
            <div className="p-10 text-center text-sm text-slate-500">
              No passages matched "{searchText}".
            </div>
          ) : (
            <div className="divide-y divide-indigo-100/60 max-h-[600px] overflow-y-auto p-5 space-y-4">
              {selectedDoc.extractionNote && (
                <p className="text-xs text-slate-500 pb-2">{selectedDoc.extractionNote}</p>
              )}
              {passages.map((p, idx) => {
                const isTargeted =
                  highlightTarget?.documentId === selectedDoc.id &&
                  highlightTarget?.passageId === p.id;
                return (
                  <div
                    key={p.id}
                    ref={(el) => {
                      passageRefs.current[p.id] = el;
                    }}
                    className={`pt-4 first:pt-0 rounded-xl transition-colors ${
                      isTargeted ? 'bg-amber-50/80 p-3.5 ring-1 ring-amber-300' : ''
                    }`}
                  >
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500 mb-1.5">
                      <span className="font-mono font-semibold text-indigo-700">
                        Passage {idx + 1}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{p.pageNumber !== null ? `Page ${p.pageNumber}` : 'Unpaged text'}</span>
                      {p.sectionHeading && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="font-medium text-cyan-700">{p.sectionHeading}</span>
                        </>
                      )}
                      {p.hasEmbedding && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="text-emerald-700 font-medium">Vector indexed</span>
                        </>
                      )}
                    </div>
                    <p className="text-sm text-slate-800 leading-relaxed whitespace-pre-wrap">
                      {renderHighlightedText(
                        p.content,
                        searchText,
                        isTargeted ? highlightTarget?.quotation : undefined
                      )}
                    </p>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
