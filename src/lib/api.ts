import type {
  AnalysisRecord,
  AppSettings,
  AuditRunRecord,
  AuthUser,
  ComparisonRecord,
  DashboardSummary,
  DocumentRecord,
  PassageRecord,
  RemediationItemRecord,
  RemediationStatus,
  ReportRecord,
  RequirementRecord,
  RiskFindingRecord,
  RiskSeverity,
} from '../types/compliance';

// Hold optional bearer token strictly in JS memory (never localStorage/sessionStorage)
let memoryToken: string | null = null;

export function setInMemoryAuthToken(token: string | null): void {
  memoryToken = token;
}

async function request<T>(url: string, init?: RequestInit): Promise<T> {
  const headers = new Headers(init?.headers || {});
  headers.set('X-Requested-With', 'VeriTrace');
  if (memoryToken) {
    headers.set('Authorization', `Bearer ${memoryToken}`);
  }

  const res = await fetch(url, {
    ...init,
    credentials: 'include',
    headers,
  });
  let data: unknown = null;
  try {
    data = await res.json();
  } catch {
    data = null;
  }
  if (!res.ok) {
    const errMsg =
      data && typeof data === 'object' && 'error' in data
        ? String((data as { error: unknown }).error)
        : `Request failed (${res.status})`;
    const err = new Error(errMsg) as Error & { status?: number };
    err.status = res.status;
    throw err;
  }
  return data as T;
}

export const api = {
  // Authentication & Profile
  getMe: () =>
    request<{ user: AuthUser | null; emailServiceConfigured: boolean }>('/api/auth/me'),
  register: (payload: {
    fullName: string;
    email: string;
    password: string;
    confirmPassword: string;
    acceptedTerms: boolean;
  }) =>
    request<{ user: AuthUser; token: string }>('/api/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    }),
  login: (payload: { email: string; password: string; rememberMe: boolean }) =>
    request<{ user: AuthUser; token: string }>('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    }),
  logout: () =>
    request<{ loggedOut: boolean }>('/api/auth/logout', { method: 'POST' }),
  forgotPassword: (email: string) =>
    request<{ emailServiceConfigured: boolean; message: string }>('/api/auth/forgot-password', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email }),
    }),
  resetPassword: (payload: { token: string; password: string; confirmPassword: string }) =>
    request<{ reset: boolean; message: string }>('/api/auth/reset-password', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    }),
  updateProfile: (fullName: string) =>
    request<{ user: AuthUser }>('/api/auth/profile', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ fullName }),
    }),
  changePassword: (payload: {
    currentPassword: string;
    newPassword: string;
    confirmPassword: string;
  }) =>
    request<{ changed: boolean; message: string }>('/api/auth/change-password', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    }),

  // Dashboard
  getDashboard: () => request<DashboardSummary>('/api/dashboard'),

  // Documents
  getDocuments: () => request<DocumentRecord[]>('/api/documents'),
  uploadDocuments: (files: File[]) => {
    const form = new FormData();
    files.forEach((f) => form.append('files', f));
    return request<{ documents: DocumentRecord[] }>('/api/documents/upload', {
      method: 'POST',
      body: form,
    });
  },
  getDocumentPassages: (docId: string, q?: string) =>
    request<{ document: DocumentRecord; passages: PassageRecord[] }>(
      `/api/documents/${encodeURIComponent(docId)}/passages${q ? `?q=${encodeURIComponent(q)}` : ''}`
    ),
  deleteDocument: (docId: string) =>
    request<{ deleted: boolean }>(`/api/documents/${encodeURIComponent(docId)}`, {
      method: 'DELETE',
    }),

  // Requirements
  getRequirements: () => request<RequirementRecord[]>('/api/requirements'),
  createRequirement: (payload: {
    code: string;
    title: string;
    description: string;
    category: string;
    severityHint: RiskSeverity;
  }) =>
    request<RequirementRecord>('/api/requirements', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    }),
  updateRequirement: (
    id: string,
    payload: Partial<{
      code: string;
      title: string;
      description: string;
      category: string;
      severityHint: RiskSeverity;
    }>
  ) =>
    request<RequirementRecord>(`/api/requirements/${encodeURIComponent(id)}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    }),
  deleteRequirement: (id: string) =>
    request<{ deleted: boolean }>(`/api/requirements/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    }),
  importRequirementsCsv: (csvText: string) =>
    request<{ imported: number }>('/api/requirements/import-csv', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ csvText }),
    }),
  loadSampleAssets: () =>
    request<{ documentsLoaded: number; requirementsLoaded: number }>('/api/requirements/load-samples', {
      method: 'POST',
    }),

  // Audits
  getAudits: () => request<AuditRunRecord[]>('/api/audits'),
  getAuditDetail: (id: string) =>
    request<{ audit: AuditRunRecord; analyses: AnalysisRecord[] }>(
      `/api/audits/${encodeURIComponent(id)}`
    ),
  runAudit: (payload?: { projectName?: string; documentIds?: string[]; requirementIds?: string[] }) =>
    request<{ audit: AuditRunRecord; analyses: AnalysisRecord[] }>('/api/audits/run', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload || {}),
    }),
  runDemoAudit: () =>
    request<{
      audit: AuditRunRecord;
      analyses: AnalysisRecord[];
      seeded: { documentsLoaded: number; requirementsLoaded: number };
    }>('/api/demo/run', {
      method: 'POST',
    }),

  // Risk & Remediation
  getRisks: (auditRunId?: string) =>
    request<{ auditRunId: string | null; risks: RiskFindingRecord[] }>(
      `/api/risks${auditRunId ? `?auditRunId=${encodeURIComponent(auditRunId)}` : ''}`
    ),
  getRemediations: (auditRunId?: string) =>
    request<{ auditRunId: string | null; items: RemediationItemRecord[] }>(
      `/api/remediations${auditRunId ? `?auditRunId=${encodeURIComponent(auditRunId)}` : ''}`
    ),
  updateRemediationStatus: (id: string, trackingStatus: RemediationStatus) =>
    request<{ id: string; trackingStatus: RemediationStatus; updatedAt: string }>(
      `/api/remediations/${encodeURIComponent(id)}`,
      {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ trackingStatus }),
      }
    ),

  // Comparisons
  getComparisons: () => request<ComparisonRecord[]>('/api/comparisons'),
  runComparison: (payload: { requirementId?: string; requirementText?: string }) =>
    request<ComparisonRecord>('/api/comparisons/run', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    }),

  // Reports
  getReports: () => request<ReportRecord[]>('/api/reports'),
  recordReport: (auditRunId: string, format: 'PDF' | 'CSV') =>
    request<ReportRecord>('/api/reports/record', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ auditRunId, format }),
    }),

  // Settings
  getSettings: () => request<{ settings: AppSettings; geminiConfigured: boolean }>('/api/settings'),
  updateSettings: (payload: Partial<AppSettings>) =>
    request<{ settings: AppSettings; geminiConfigured: boolean }>('/api/settings', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    }),
  resetWorkspace: () => request<{ reset: boolean }>('/api/workspace/reset', { method: 'POST' }),
};
