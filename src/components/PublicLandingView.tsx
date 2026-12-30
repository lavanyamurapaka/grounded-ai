import { ShieldCheck, FileSearch, GitCompare, FileDown, Lock, ArrowRight } from 'lucide-react';
import HERO_IMAGE from '../assets/images/veritrace_hero_visual_1798611932115.jpg';
import { TrustworthyAiNotice } from './StatusIndicator';

export type PublicPage = 'home' | 'about' | 'features';

interface PublicLandingViewProps {
  activePage: PublicPage;
  onNavigatePage: (page: PublicPage) => void;
  onGoLogin: () => void;
  onGoRegister: () => void;
}

function LandingLogo() {
  return (
    <svg width="30" height="30" viewBox="0 0 32 32" fill="none" xmlns="http://www.w3.org/2000/svg" className="shrink-0 drop-shadow-[0_4px_12px_rgba(99,102,241,0.5)]" aria-hidden="true">
      <defs>
        <linearGradient id="vtLandGrad" x1="0" y1="0" x2="32" y2="32" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#06B6D4" />
          <stop offset="50%" stopColor="#4F46E5" />
          <stop offset="100%" stopColor="#9333EA" />
        </linearGradient>
      </defs>
      <rect width="32" height="32" rx="9" fill="url(#vtLandGrad)" />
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

export function PublicLandingView({
  activePage,
  onNavigatePage,
  onGoLogin,
  onGoRegister,
}: PublicLandingViewProps) {
  return (
    <div className="min-h-screen flex flex-col vt-canvas text-slate-900">
      {/* Clean 3-zone Top Navigation Bar */}
      <header className="sticky top-0 z-30 bg-[#070B1E]/85 backdrop-blur-xl border-b border-white/10">
        <div className="max-w-7xl mx-auto h-16 px-4 sm:px-6 flex items-center justify-between gap-8">
          <button
            onClick={() => onNavigatePage('home')}
            className="flex items-center gap-2.5 text-white font-bold text-lg tracking-tight whitespace-nowrap shrink-0 cursor-pointer transition-opacity hover:opacity-90"
          >
            <LandingLogo />
            VeriTrace AI
          </button>

          <nav className="flex items-center gap-5 sm:gap-7 text-sm font-medium">
            {(['home', 'about', 'features'] as PublicPage[]).map((p) => (
              <button
                key={p}
                onClick={() => onNavigatePage(p)}
                className={`capitalize transition-colors whitespace-nowrap shrink-0 cursor-pointer relative py-1 ${
                  activePage === p
                    ? 'text-white after:content-[""] after:absolute after:left-0 after:right-0 after:bottom-0 after:h-[2px] after:rounded-full after:bg-gradient-to-r after:from-cyan-400 after:to-violet-400'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                {p}
              </button>
            ))}
            <button
              onClick={onGoLogin}
              className="text-slate-200 hover:text-cyan-300 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Login
            </button>
          </nav>

          <button
            onClick={onGoRegister}
            className="hidden sm:inline-flex items-center gap-1.5 px-4 py-2 vt-btn-primary text-xs font-semibold rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
          >
            Create Account
          </button>
        </div>
      </header>

      <main className="flex-1">
        {/* Home Hero */}
        {activePage === 'home' && (
          <>
            <section className="relative vt-midnight text-white overflow-hidden border-b border-indigo-500/20">
              {/* Generated high-res prism background with measured contrast scrim */}
              <img
                src={HERO_IMAGE}
                alt=""
                aria-hidden="true"
                referrerPolicy="no-referrer"
                className="absolute inset-0 w-full h-full object-cover opacity-35 mix-blend-screen pointer-events-none select-none"
              />
              <div
                aria-hidden="true"
                className="absolute inset-0 bg-gradient-to-r from-[#06091A]/92 via-[#0A1130]/78 to-[#130D35]/72 pointer-events-none"
              />
              {/* Subtle floating aurora light orbs */}
              <div
                aria-hidden="true"
                className="vt-aurora-orb-1 absolute -top-24 -left-24 w-96 h-96 rounded-full bg-cyan-500/20 blur-3xl pointer-events-none"
              />
              <div
                aria-hidden="true"
                className="vt-aurora-orb-2 absolute -bottom-28 right-10 w-[28rem] h-[28rem] rounded-full bg-violet-600/25 blur-3xl pointer-events-none"
              />

              <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 py-20 lg:py-28 grid grid-cols-1 lg:grid-cols-12 gap-12 items-center vt-animate-in">
                <div className="lg:col-span-7 space-y-6">
                  <p className="text-sm font-semibold text-cyan-300 tracking-wide">
                    Trustworthy AI in Software Engineering
                  </p>
                  <h1 className="text-4xl sm:text-5xl lg:text-[3.5rem] font-extrabold tracking-tight leading-[1.08] text-white">
                    Every compliance claim must have{' '}
                    <span className="vt-gradient-text">proof.</span>
                  </h1>
                  <p className="text-base sm:text-lg text-slate-200/90 max-w-2xl leading-relaxed">
                    Traditional systems search for matching words. VeriTrace AI reads your software
                    architecture specifications and API docs, retrieves relevant passages semantically,
                    and verifies whether real evidence supports, partially covers, contradicts, or
                    leaves each security requirement unaddressed.
                  </p>
                  <div className="flex flex-wrap items-center gap-3.5 pt-2">
                    <button
                      onClick={onGoRegister}
                      className="inline-flex items-center gap-2 px-6 py-3 vt-btn-primary text-sm font-semibold rounded-xl whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      Create Account
                      <ArrowRight className="w-4 h-4" />
                    </button>
                    <button
                      onClick={onGoLogin}
                      className="inline-flex items-center gap-2 px-6 py-3 bg-white/10 hover:bg-white/16 backdrop-blur-md border border-white/20 text-white text-sm font-medium rounded-xl transition-all duration-200 whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      Login to Workspace
                    </button>
                  </div>
                </div>

                {/* Grounded Evidence Trace Preview (Glassmorphic Card) */}
                <div className="lg:col-span-5 vt-glass-dark rounded-2xl p-6 sm:p-7 space-y-4">
                  <div className="flex items-center justify-between text-xs border-b border-white/15 pb-3.5">
                    <span className="font-semibold text-white">Grounded Traceability Example</span>
                    <span className="font-mono text-cyan-300 font-medium">REQ-001</span>
                  </div>
                  <div className="space-y-4 text-xs">
                    <div>
                      <div className="text-indigo-200/80 mb-1.5 font-medium">Security Requirement</div>
                      <div className="text-white text-sm font-medium leading-relaxed">
                        User passwords must be securely stored using salted adaptive hashing and never in plain text.
                      </div>
                    </div>
                    <div className="bg-slate-950/55 border border-cyan-400/25 rounded-xl p-4">
                      <div className="text-cyan-300/90 mb-1.5 font-medium">Extracted Specification Passage</div>
                      <div className="text-slate-100 italic leading-relaxed">
                        &quot;All user passwords for legacy accounts are currently stored in plain text inside users.password_raw.&quot;
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-white/15">
                      <span className="text-slate-300">
                        Keyword Match: <strong className="text-amber-300">High overlap</strong>
                      </span>
                      <span className="text-rose-300 font-semibold">AI Verdict: Unsupported</span>
                    </div>
                  </div>
                </div>
              </div>
            </section>

            {/* Colourful Feature Triad */}
            <section className="max-w-7xl mx-auto px-4 sm:px-6 py-16 lg:py-20">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <div className="vt-glass vt-glass-hover rounded-2xl p-7 space-y-3.5">
                  <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-cyan-400 to-blue-600 text-white flex items-center justify-center shadow-lg shadow-cyan-500/25">
                    <FileSearch className="w-5 h-5" />
                  </div>
                  <h2 className="text-lg font-bold text-slate-900">Document Intelligence</h2>
                  <p className="text-sm text-slate-600 leading-relaxed">
                    Upload PDF, DOCX, and TXT specs with preserved page numbers, headings, and automatic OCR-needed warnings for scanned PDFs.
                  </p>
                </div>

                <div className="vt-glass vt-glass-hover rounded-2xl p-7 space-y-3.5">
                  <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-indigo-500 to-violet-600 text-white flex items-center justify-center shadow-lg shadow-indigo-500/25">
                    <GitCompare className="w-5 h-5" />
                  </div>
                  <h2 className="text-lg font-bold text-slate-900">Keyword vs Semantic AI</h2>
                  <p className="text-sm text-slate-600 leading-relaxed">
                    Catch dangerous false positives where naive keyword overlap misses plain contradictions or deferred security controls.
                  </p>
                </div>

                <div className="vt-glass vt-glass-hover rounded-2xl p-7 space-y-3.5">
                  <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-violet-500 to-purple-700 text-white flex items-center justify-center shadow-lg shadow-purple-500/25">
                    <Lock className="w-5 h-5" />
                  </div>
                  <h2 className="text-lg font-bold text-slate-900">Isolated Workspaces</h2>
                  <p className="text-sm text-slate-600 leading-relaxed">
                    Every account has its own private database scope for documents, requirements, audits, evidence, risks, and reports.
                  </p>
                </div>
              </div>
            </section>
          </>
        )}

        {/* About Page */}
        {activePage === 'about' && (
          <section className="max-w-4xl mx-auto px-4 sm:px-6 py-16 space-y-8 vt-animate-in">
            <div className="space-y-3">
              <p className="text-sm font-semibold vt-gradient-text-dark">About VeriTrace AI</p>
              <h1 className="text-3xl sm:text-4xl font-extrabold text-slate-900 tracking-tight">
                Built to eliminate unverified compliance claims
              </h1>
              <p className="text-base text-slate-600 leading-relaxed">
                Created in the Trustworthy AI in Software Engineering domain, VeriTrace AI
                gives engineering teams and security auditors an explainable workflow from requirement
                definition to cited source passage.
              </p>
            </div>

            <div className="vt-glass rounded-2xl p-8 space-y-4 text-sm text-slate-700 leading-relaxed">
              <h2 className="text-lg font-bold text-slate-900">Problems We Solve</h2>
              <ul className="space-y-3">
                {[
                  'Manual spec-to-compliance reviews consume days per release cycle.',
                  'Keyword search flags documents containing matching words without understanding contradictions.',
                  'Missing documentation is often confused with either compliance or proven vulnerability.',
                  'Auditors need exact document names, page numbers, and verbatim quotations behind every verdict.',
                ].map((item, idx) => (
                  <li key={item} className="flex items-start gap-3">
                    <span className="w-6 h-6 rounded-lg bg-gradient-to-br from-blue-500 to-violet-600 text-white font-mono text-xs font-semibold flex items-center justify-center shrink-0 mt-0.5">
                      {idx + 1}
                    </span>
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>

            <TrustworthyAiNotice />
          </section>
        )}

        {/* Features Page */}
        {activePage === 'features' && (
          <section className="max-w-6xl mx-auto px-4 sm:px-6 py-16 space-y-10 vt-animate-in">
            <div className="max-w-2xl space-y-2">
              <p className="text-sm font-semibold vt-gradient-text-dark">Platform Capabilities</p>
              <h1 className="text-3xl sm:text-4xl font-extrabold text-slate-900 tracking-tight">
                End-to-end grounded compliance auditing
              </h1>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {[
                {
                  icon: ShieldCheck,
                  grad: 'from-blue-500 to-indigo-600 shadow-blue-500/25',
                  title: '5-Stage Gemini Compliance Auditor',
                  body: 'Decomposes requirements into sub-checks, retrieves passages via semantic embeddings, detects contradictions, assigns one of 4 strict statuses, and validates every citation against source text.',
                },
                {
                  icon: FileSearch,
                  grad: 'from-cyan-400 to-blue-600 shadow-cyan-500/25',
                  title: 'Live Evidence Explorer',
                  body: 'Trace Requirement → Retrieved Evidence → AI Reasoning → Final Status, and jump straight to the highlighted source passage inside Document Intelligence.',
                },
                {
                  icon: GitCompare,
                  grad: 'from-indigo-500 to-violet-600 shadow-indigo-500/25',
                  title: 'Keyword vs Semantic Comparison',
                  body: 'Run side-by-side comparisons on your uploaded specs to reveal exactly where word-matching creates misleading false positives.',
                },
                {
                  icon: FileDown,
                  grad: 'from-violet-500 to-purple-700 shadow-purple-500/25',
                  title: 'Risk, Remediation & Reports',
                  body: 'Distinguishes verified contradictions from documentation gaps, tracks engineering remediation workflow, and exports auditor-ready PDF and CSV reports.',
                },
              ].map((feat) => {
                const Icon = feat.icon;
                return (
                  <div key={feat.title} className="vt-glass vt-glass-hover rounded-2xl p-7 space-y-3.5">
                    <div className={`w-11 h-11 rounded-xl bg-gradient-to-br ${feat.grad} text-white flex items-center justify-center shadow-lg`}>
                      <Icon className="w-5 h-5" />
                    </div>
                    <h2 className="text-lg font-bold text-slate-900">{feat.title}</h2>
                    <p className="text-sm text-slate-600 leading-relaxed">{feat.body}</p>
                  </div>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <button
                onClick={onGoRegister}
                className="px-6 py-2.5 vt-btn-primary text-sm font-semibold rounded-xl cursor-pointer"
              >
                Create Account
              </button>
              <button
                onClick={onGoLogin}
                className="px-6 py-2.5 vt-btn-secondary text-sm font-medium rounded-xl cursor-pointer"
              >
                Login
              </button>
            </div>
          </section>
        )}
      </main>

      <footer className="border-t border-indigo-200/50 bg-white/60 backdrop-blur-md py-6">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 text-xs text-slate-500">
          <span className="font-medium text-slate-600">VeriTrace AI · Grounded Software Spec-to-Compliance Checker</span>
        </div>
      </footer>
    </div>
  );
}
