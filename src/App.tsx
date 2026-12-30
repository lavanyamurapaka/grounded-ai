import { useCallback, useEffect, useRef, useState } from 'react';
import {
  LayoutDashboard,
  FileText,
  ListChecks,
  ShieldCheck,
  SearchCheck,
  ShieldAlert,
  Wrench,
  GitCompare,
  FileDown,
  Settings,
  User,
  LogOut,
  PanelLeftClose,
  PanelLeftOpen,
  Menu,
  X,
  CheckCircle2,
  AlertTriangle,
  Play,
  Loader2,
} from 'lucide-react';
import { api, setInMemoryAuthToken } from './lib/api';
import type {
  AnalysisRecord,
  AppSettings,
  AuditRunRecord,
  AuthUser,
  ComparisonRecord,
  DashboardSummary,
  DocumentRecord,
  RemediationItemRecord,
  RemediationStatus,
  ReportRecord,
  RequirementRecord,
  RiskFindingRecord,
} from './types/compliance';
import { DashboardView } from './components/DashboardView';
import { DocumentsView } from './components/DocumentsView';
import { RequirementsView } from './components/RequirementsView';
import { AuditorView } from './components/AuditorView';
import { EvidenceExplorerView } from './components/EvidenceExplorerView';
import { RiskIntelligenceView } from './components/RiskIntelligenceView';
import { RemediationView } from './components/RemediationView';
import { ComparisonView } from './components/ComparisonView';
import { ReportsView, SettingsView } from './components/ReportsSettingsViews';
import { PublicLandingView, type PublicPage } from './components/PublicLandingView';
import {
  LoginPage,
  RegisterPage,
  ForgotPasswordPage,
  ResetPasswordPage,
} from './components/AuthViews';
import { ProfileView } from './components/ProfileView';

type NavTab =
  | 'dashboard'
  | 'documents'
  | 'requirements'
  | 'auditor'
  | 'evidence'
  | 'risks'
  | 'remediation'
  | 'comparison'
  | 'reports'
  | 'profile'
  | 'settings';

type UnauthView = PublicPage | 'login' | 'register' | 'forgot' | 'reset';

const NAV_ITEMS: Array<{ id: NavTab; label: string; icon: typeof LayoutDashboard }> = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'documents', label: 'Document Intelligence', icon: FileText },
  { id: 'requirements', label: 'Compliance Requirements', icon: ListChecks },
  { id: 'auditor', label: 'AI Compliance Auditor', icon: ShieldCheck },
  { id: 'evidence', label: 'Evidence Explorer', icon: SearchCheck },
  { id: 'risks', label: 'Risk Intelligence', icon: ShieldAlert },
  { id: 'remediation', label: 'Remediation Center', icon: Wrench },
  { id: 'comparison', label: 'Keyword vs AI Comparison', icon: GitCompare },
  { id: 'reports', label: 'Audit Reports', icon: FileDown },
  { id: 'profile', label: 'My Profile', icon: User },
  { id: 'settings', label: 'Settings', icon: Settings },
];

const DEFAULT_SETTINGS: AppSettings = {
  projectName: 'Compliance Workspace',
  organizationName: 'VeriTrace Workspace',
  topKPassages: 6,
  minRelevanceScore: 0.25,
  strictEvidenceMode: true,
  requireHumanReviewBelow: 0.78,
};

function VeriTraceMark() {
  return (
    <svg
      width="30"
      height="30"
      viewBox="0 0 32 32"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className="shrink-0 drop-shadow-[0_4px_12px_rgba(99,102,241,0.5)]"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="vtLogoGrad" x1="0" y1="0" x2="32" y2="32" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#06B6D4" />
          <stop offset="50%" stopColor="#4F46E5" />
          <stop offset="100%" stopColor="#9333EA" />
        </linearGradient>
      </defs>
      <rect width="32" height="32" rx="9" fill="url(#vtLogoGrad)" />
      <path
        d="M16 6L24 9.5V15.8C24 20.8 20.6 24.8 16 26.5C11.4 24.8 8 20.8 8 15.8V9.5L16 6Z"
        stroke="#FFFFFF"
        strokeWidth="1.8"
        strokeLinejoin="round"
        fill="rgba(255,255,255,0.12)"
      />
      <path
        d="M12.5 16.2L15 18.7L20 13.4"
        stroke="#67E8F9"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export default function App() {
  const [authChecking, setAuthChecking] = useState(true);
  const [user, setUser] = useState<AuthUser | null>(null);
  const [emailServiceConfigured, setEmailServiceConfigured] = useState(false);
  const [unauthView, setUnauthView] = useState<UnauthView>('home');
  const [resetToken, setResetToken] = useState<string>('');
  const [loginFlash, setLoginFlash] = useState<string | null>(null);

  const [activeTab, setActiveTab] = useState<NavTab>('dashboard');
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [dashboard, setDashboard] = useState<DashboardSummary | null>(null);
  const [documents, setDocuments] = useState<DocumentRecord[]>([]);
  const [requirements, setRequirements] = useState<RequirementRecord[]>([]);
  const [audits, setAudits] = useState<AuditRunRecord[]>([]);
  const [selectedAudit, setSelectedAudit] = useState<AuditRunRecord | null>(null);
  const [analyses, setAnalyses] = useState<AnalysisRecord[]>([]);
  const [risks, setRisks] = useState<RiskFindingRecord[]>([]);
  const [remediations, setRemediations] = useState<RemediationItemRecord[]>([]);
  const [comparisons, setComparisons] = useState<ComparisonRecord[]>([]);
  const [reports, setReports] = useState<ReportRecord[]>([]);
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_SETTINGS);
  const [geminiConfigured, setGeminiConfigured] = useState(true);

  const [loading, setLoading] = useState(false);
  const [runningAudit, setRunningAudit] = useState(false);
  const [toast, setToast] = useState<{ kind: 'success' | 'error'; message: string } | null>(null);
  const [docHighlight, setDocHighlight] = useState<{
    documentId: string;
    passageId?: string | null;
    quotation: string;
  } | null>(null);
  const authEpochRef = useRef(0);

  const notify = useCallback((kind: 'success' | 'error', message: string) => {
    setToast({ kind, message });
    setTimeout(() => {
      setToast((prev) => (prev?.message === message ? null : prev));
    }, 5200);
  }, []);

  const clearWorkspaceState = useCallback(() => {
    setDashboard(null);
    setDocuments([]);
    setRequirements([]);
    setAudits([]);
    setSelectedAudit(null);
    setAnalyses([]);
    setRisks([]);
    setRemediations([]);
    setComparisons([]);
    setReports([]);
    setSettings(DEFAULT_SETTINGS);
    setDocHighlight(null);
    setActiveTab('dashboard');
  }, []);

  const handleUnauthorized = useCallback(() => {
    setInMemoryAuthToken(null);
    setUser(null);
    clearWorkspaceState();
    setUnauthView('login');
  }, [clearWorkspaceState]);

  const loadAuditDetails = useCallback(async (auditId: string) => {
    const [detail, riskRes, remRes] = await Promise.all([
      api.getAuditDetail(auditId),
      api.getRisks(auditId),
      api.getRemediations(auditId),
    ]);
    setSelectedAudit(detail.audit);
    setAnalyses(detail.analyses);
    setRisks(riskRes.risks);
    setRemediations(remRes.items);
  }, []);

  const refreshWorkspace = useCallback(
    async (preferAuditId?: string) => {
      const requestEpoch = authEpochRef.current;
      setLoading(true);
      try {
        const [dash, docs, reqs, auditList, compList, repList, setRes] = await Promise.all([
          api.getDashboard(),
          api.getDocuments(),
          api.getRequirements(),
          api.getAudits(),
          api.getComparisons(),
          api.getReports(),
          api.getSettings(),
        ]);
        if (authEpochRef.current !== requestEpoch) return;
        setDashboard(dash);
        setDocuments(docs);
        setRequirements(reqs);
        setAudits(auditList);
        setComparisons(compList);
        setReports(repList);
        setSettings(setRes.settings);
        setGeminiConfigured(setRes.geminiConfigured);

        const targetId =
          preferAuditId ??
          auditList.find((a) => a.status === 'completed')?.id ??
          null;

        if (targetId) {
          await loadAuditDetails(targetId);
        } else {
          setSelectedAudit(null);
          setAnalyses([]);
          setRisks([]);
          setRemediations([]);
        }
      } catch (err) {
        if (authEpochRef.current !== requestEpoch) return;
        const status = (err as { status?: number })?.status;
        if (status === 401) {
          handleUnauthorized();
          return;
        }
        notify('error', err instanceof Error ? err.message : 'Unable to load workspace data.');
      } finally {
        if (authEpochRef.current === requestEpoch) {
          setLoading(false);
        }
      }
    },
    [handleUnauthorized, loadAuditDetails, notify]
  );

  // Check session + password reset URL token on mount
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const tokenFromUrl = params.get('reset_token');
    if (tokenFromUrl) {
      setResetToken(tokenFromUrl);
      setUnauthView('reset');
      // Strip token from browser URL cleanly without page reload
      window.history.replaceState({}, '', window.location.pathname);
    }

    api
      .getMe()
      .then((res) => {
        setEmailServiceConfigured(res.emailServiceConfigured);
        if (res.user && !tokenFromUrl) {
          setUser(res.user);
        }
      })
      .catch(() => {
        setUser(null);
      })
      .finally(() => setAuthChecking(false));
  }, []);

  // Load isolated workspace data whenever authenticated user changes
  const activeUserId = user?.id ?? null;
  useEffect(() => {
    if (activeUserId) {
      refreshWorkspace();
    }
  }, [activeUserId, refreshWorkspace]);

  const handleAuthSuccess = (authenticatedUser: AuthUser) => {
    authEpochRef.current += 1;
    setLoginFlash(null);
    clearWorkspaceState();
    setLoading(true);
    setUser(authenticatedUser);
  };

  const handleLogout = async () => {
    authEpochRef.current += 1;
    try {
      await api.logout();
    } catch {
      // Clear local session regardless
    }
    setInMemoryAuthToken(null);
    setUser(null);
    clearWorkspaceState();
    setUnauthView('login');
    setLoginFlash('You have been logged out securely.');
  };

  const handleRunAudit = async (payload: {
    projectName: string;
    documentIds: string[];
    requirementIds: string[];
  }) => {
    setRunningAudit(true);
    try {
      const res = await api.runAudit(payload);
      notify(
        'success',
        `Audit completed: ${res.audit.supportedCount} Supported, ${res.audit.partialCount} Partial, ${res.audit.unsupportedCount} Unsupported, ${res.audit.insufficientCount} Insufficient.`
      );
      await refreshWorkspace(res.audit.id);
      setActiveTab('evidence');
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Audit failed.');
      await refreshWorkspace();
    } finally {
      setRunningAudit(false);
    }
  };

  const handleRunDemoAudit = async () => {
    setRunningAudit(true);
    try {
      const res = await api.runDemoAudit();
      notify(
        'success',
        `Demo audit completed via live Gemini analysis (${res.audit.requirementCount} requirements analyzed).`
      );
      await refreshWorkspace(res.audit.id);
      setActiveTab('auditor');
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Demo audit failed.');
      await refreshWorkspace();
    } finally {
      setRunningAudit(false);
    }
  };

  const handleUpdateRemediation = async (id: string, trackingStatus: RemediationStatus) => {
    try {
      await api.updateRemediationStatus(id, trackingStatus);
      setRemediations((prev) =>
        prev.map((item) => (item.id === id ? { ...item, trackingStatus } : item))
      );
      const dash = await api.getDashboard();
      setDashboard(dash);
      notify('success', `Remediation tracking updated to ${trackingStatus}.`);
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Failed to update status.');
    }
  };

  const handleSelectAudit = async (auditId: string) => {
    try {
      await loadAuditDetails(auditId);
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Unable to load audit run.');
    }
  };

  const handleJumpToDocument = (target: {
    documentId: string;
    passageId?: string | null;
    quotation: string;
  }) => {
    setDocHighlight(target);
    setActiveTab('documents');
  };

  // Boot spinner while checking existing session cookie
  if (authChecking) {
    return (
      <div className="min-h-screen vt-midnight flex items-center justify-center text-white">
        <div className="vt-glass-dark px-6 py-4 rounded-2xl flex items-center gap-3 text-sm text-slate-200">
          <Loader2 className="w-5 h-5 animate-spin text-cyan-400" />
          Checking session...
        </div>
      </div>
    );
  }

  // Unauthenticated Public / Auth Routes
  if (!user) {
    if (unauthView === 'login') {
      return (
        <LoginPage
          onSuccess={handleAuthSuccess}
          onGoRegister={() => {
            setLoginFlash(null);
            setUnauthView('register');
          }}
          onGoForgot={() => {
            setLoginFlash(null);
            setUnauthView('forgot');
          }}
          onGoHome={() => {
            setLoginFlash(null);
            setUnauthView('home');
          }}
          flashMessage={loginFlash}
        />
      );
    }
    if (unauthView === 'register') {
      return (
        <RegisterPage
          onSuccess={handleAuthSuccess}
          onGoLogin={() => setUnauthView('login')}
          onGoHome={() => setUnauthView('home')}
        />
      );
    }
    if (unauthView === 'forgot') {
      return (
        <ForgotPasswordPage
          emailServiceConfigured={emailServiceConfigured}
          onGoLogin={() => setUnauthView('login')}
        />
      );
    }
    if (unauthView === 'reset' && resetToken) {
      return (
        <ResetPasswordPage
          token={resetToken}
          onResetComplete={(msg) => {
            setResetToken('');
            setLoginFlash(msg);
            setUnauthView('login');
          }}
          onGoLogin={() => {
            setResetToken('');
            setUnauthView('login');
          }}
        />
      );
    }

    return (
      <PublicLandingView
        activePage={unauthView === 'about' || unauthView === 'features' ? unauthView : 'home'}
        onNavigatePage={(p) => setUnauthView(p)}
        onGoLogin={() => {
          setLoginFlash(null);
          setUnauthView('login');
        }}
        onGoRegister={() => setUnauthView('register')}
      />
    );
  }

  const activeNav = NAV_ITEMS.find((n) => n.id === activeTab) ?? NAV_ITEMS[0];

  const renderNavButtons = (collapsed: boolean) => (
    <div className="flex-1 flex flex-col overflow-hidden">
      <nav className="flex-1 overflow-y-auto sidebar-scroll px-3 py-4 space-y-1">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              onClick={() => {
                setActiveTab(item.id);
                setMobileMenuOpen(false);
              }}
              title={collapsed ? item.label : undefined}
              className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all duration-150 cursor-pointer ${
                isActive
                  ? 'bg-gradient-to-r from-blue-600 via-indigo-600 to-violet-600 text-white shadow-[0_8px_20px_-8px_rgba(99,102,241,0.75)] ring-1 ring-white/20'
                  : 'text-slate-300/90 hover:text-white hover:bg-white/[0.08]'
              } ${collapsed ? 'justify-center px-2' : ''}`}
            >
              <Icon className={`w-4 h-4 shrink-0 ${isActive ? 'text-cyan-200' : 'text-indigo-200/75'}`} />
              {!collapsed && <span className="truncate whitespace-nowrap">{item.label}</span>}
            </button>
          );
        })}
      </nav>

      <div className="p-3 border-t border-white/10 space-y-2 bg-black/15">
        {!collapsed && (
          <div className="px-2.5 py-2 rounded-xl bg-white/[0.05] border border-white/10 min-w-0">
            <div className="text-xs font-semibold text-white truncate">{user.fullName}</div>
            <div className="text-[11px] text-cyan-200/75 truncate">{user.email}</div>
          </div>
        )}
        <button
          onClick={handleLogout}
          title="Logout"
          className={`w-full flex items-center gap-3 px-3 py-2 rounded-xl text-sm font-medium text-slate-300 hover:text-white hover:bg-rose-500/20 hover:ring-1 hover:ring-rose-400/30 transition-all cursor-pointer ${
            collapsed ? 'justify-center px-2' : ''
          }`}
        >
          <LogOut className="w-4 h-4 shrink-0" />
          {!collapsed && <span className="whitespace-nowrap">Logout</span>}
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex vt-canvas text-slate-900">
      {/* Desktop Collapsible Midnight Aurora Sidebar */}
      <aside
        className={`hidden md:flex flex-col vt-midnight border-r border-indigo-500/20 text-white shrink-0 transition-all duration-200 ${
          sidebarCollapsed ? 'w-[74px]' : 'w-[266px]'
        } sticky top-0 h-screen shadow-[8px_0_32px_-16px_rgba(15,23,42,0.45)]`}
      >
        <div
          className={`h-16 px-4 border-b border-white/10 flex items-center ${
            sidebarCollapsed ? 'justify-center' : 'justify-between'
          }`}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <VeriTraceMark />
            {!sidebarCollapsed && (
              <div className="min-w-0">
                <div className="text-sm font-extrabold tracking-tight text-white whitespace-nowrap">
                  VeriTrace AI
                </div>
              </div>
            )}
          </div>
          {!sidebarCollapsed && (
            <button
              onClick={() => setSidebarCollapsed(true)}
              title="Collapse sidebar"
              className="p-1.5 text-slate-300 hover:text-white rounded-lg hover:bg-white/10 transition-colors cursor-pointer"
            >
              <PanelLeftClose className="w-4 h-4" />
            </button>
          )}
        </div>

        {renderNavButtons(sidebarCollapsed)}

        {sidebarCollapsed && (
          <div className="p-2 border-t border-white/10 flex justify-center">
            <button
              onClick={() => setSidebarCollapsed(false)}
              title="Expand sidebar"
              className="p-2 text-slate-300 hover:text-white rounded-lg hover:bg-white/10 transition-colors cursor-pointer"
            >
              <PanelLeftOpen className="w-4 h-4" />
            </button>
          </div>
        )}
      </aside>

      {/* Mobile Sidebar Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 md:hidden flex">
          <div
            className="fixed inset-0 bg-slate-950/65 backdrop-blur-sm"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative z-10 w-[268px] max-w-[85vw] vt-midnight text-white flex flex-col h-full border-r border-white/10 shadow-2xl">
            <div className="h-16 px-4 border-b border-white/10 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <VeriTraceMark />
                <span className="text-sm font-extrabold">VeriTrace AI</span>
              </div>
              <button
                onClick={() => setMobileMenuOpen(false)}
                className="p-1.5 text-slate-300 hover:text-white rounded-lg hover:bg-white/10 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            {renderNavButtons(false)}
          </aside>
        </div>
      )}

      {/* Main Content Shell */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="h-16 bg-white/75 backdrop-blur-xl border-b border-indigo-200/45 px-4 sm:px-6 flex items-center justify-between gap-4 sticky top-0 z-30 shadow-[0_4px_24px_-16px_rgba(79,70,229,0.2)]">
          <div className="flex items-center gap-3 min-w-0">
            <button
              onClick={() => setMobileMenuOpen(true)}
              className="md:hidden p-2 -ml-2 text-slate-700 hover:text-indigo-700 rounded-xl hover:bg-indigo-50/70 transition-colors cursor-pointer"
              aria-label="Open menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0">
              <span className="hidden sm:inline text-slate-500 whitespace-nowrap truncate max-w-[200px]">
                {settings.projectName}
              </span>
              <span className="hidden sm:inline text-indigo-300" aria-hidden="true">
                /
              </span>
              <h1 className="font-bold text-slate-900 truncate whitespace-nowrap">
                {activeNav.label}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <button
              onClick={handleRunDemoAudit}
              disabled={runningAudit}
              className="hidden sm:inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold vt-btn-secondary disabled:opacity-60 rounded-xl whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Play className="w-3.5 h-3.5 text-indigo-600" />
              {runningAudit ? 'Analyzing...' : 'Demo Audit'}
            </button>
            <button
              onClick={() => setActiveTab('auditor')}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold vt-btn-primary rounded-xl whitespace-nowrap shrink-0 cursor-pointer"
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              Start New Audit
            </button>
          </div>
        </header>

        {/* Global Toast Feedback */}
        {toast && (
          <div className="fixed bottom-5 right-5 z-50 max-w-md vt-animate-in">
            <div
              className={`flex items-start gap-2.5 px-4 py-3 rounded-xl shadow-xl backdrop-blur-xl border text-sm ${
                toast.kind === 'success'
                  ? 'bg-[#0B122E]/95 text-white border-indigo-400/35'
                  : 'bg-rose-700/95 text-white border-rose-400/40'
              }`}
            >
              {toast.kind === 'success' ? (
                <CheckCircle2 className="w-4 h-4 text-cyan-300 shrink-0 mt-0.5" />
              ) : (
                <AlertTriangle className="w-4 h-4 text-amber-200 shrink-0 mt-0.5" />
              )}
              <span className="leading-snug">{toast.message}</span>
              <button
                onClick={() => setToast(null)}
                className="ml-2 text-white/70 hover:text-white cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}

        {/* Active Page Viewport */}
        <main key={activeTab} className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1440px] w-full mx-auto vt-animate-in">
          {activeTab === 'dashboard' && (
            <DashboardView
              summary={dashboard}
              loading={loading}
              runningDemo={runningAudit}
              onStartNewAudit={() => setActiveTab('auditor')}
              onRunDemoAudit={handleRunDemoAudit}
              onNavigate={(tab) => setActiveTab(tab as NavTab)}
            />
          )}

          {activeTab === 'documents' && (
            <DocumentsView
              documents={documents}
              highlightTarget={docHighlight}
              onDocumentsChanged={() => refreshWorkspace(selectedAudit?.id)}
              onNotify={notify}
            />
          )}

          {activeTab === 'requirements' && (
            <RequirementsView
              requirements={requirements}
              onRequirementsChanged={() => refreshWorkspace(selectedAudit?.id)}
              onNotify={notify}
            />
          )}

          {activeTab === 'auditor' && (
            <AuditorView
              documents={documents}
              requirements={requirements}
              audits={audits}
              selectedAudit={selectedAudit}
              analyses={analyses}
              projectName={settings.projectName}
              running={runningAudit}
              onRunAudit={handleRunAudit}
              onRunDemoAudit={handleRunDemoAudit}
              onSelectAudit={handleSelectAudit}
              onOpenEvidence={() => setActiveTab('evidence')}
            />
          )}

          {activeTab === 'evidence' && (
            <EvidenceExplorerView
              analyses={analyses}
              onJumpToDocument={handleJumpToDocument}
            />
          )}

          {activeTab === 'risks' && <RiskIntelligenceView risks={risks} />}

          {activeTab === 'remediation' && (
            <RemediationView
              items={remediations}
              onUpdateStatus={handleUpdateRemediation}
            />
          )}

          {activeTab === 'comparison' && (
            <ComparisonView
              requirements={requirements}
              comparisons={comparisons}
              hasProcessedDocs={documents.some((d) => d.extractionStatus === 'processed')}
              onComparisonCreated={(rec) => setComparisons((prev) => [rec, ...prev])}
              onNotify={notify}
            />
          )}

          {activeTab === 'reports' && (
            <ReportsView
              audits={audits}
              selectedAudit={selectedAudit}
              analyses={analyses}
              risks={risks}
              documents={documents}
              reports={reports}
              onSelectAudit={handleSelectAudit}
              onReportRecorded={(rep) => setReports((prev) => [rep, ...prev])}
              onNotify={notify}
            />
          )}

          {activeTab === 'profile' && (
            <ProfileView
              user={user}
              onUserUpdated={(updated) => setUser(updated)}
              onLogout={handleLogout}
              onNotify={notify}
            />
          )}

          {activeTab === 'settings' && (
            <SettingsView
              settings={settings}
              geminiConfigured={geminiConfigured}
              onSettingsUpdated={(s) => setSettings(s)}
              onWorkspaceReset={() => refreshWorkspace()}
              onNotify={notify}
            />
          )}
        </main>
      </div>
    </div>
  );
}
