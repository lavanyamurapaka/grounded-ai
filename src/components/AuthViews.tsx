import { useState } from 'react';
import {
  Eye,
  EyeOff,
  AlertTriangle,
  CheckCircle2,
  ArrowLeft,
  Loader2,
  ShieldCheck,
  Mail,
} from 'lucide-react';
import { api, setInMemoryAuthToken } from '../lib/api';
import AUTH_IMAGE from '../assets/images/veritrace_auth_visual_1798611933314.jpg';
import type { AuthUser } from '../types/compliance';

function AuthLogo() {
  return (
    <div className="flex items-center justify-center gap-2.5 mb-2">
      <svg width="36" height="36" viewBox="0 0 32 32" fill="none" xmlns="http://www.w3.org/2000/svg" className="drop-shadow-[0_6px_14px_rgba(99,102,241,0.45)]" aria-hidden="true">
        <defs>
          <linearGradient id="vtAuthGrad" x1="0" y1="0" x2="32" y2="32" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#06B6D4" />
            <stop offset="50%" stopColor="#4F46E5" />
            <stop offset="100%" stopColor="#9333EA" />
          </linearGradient>
        </defs>
        <rect width="32" height="32" rx="9" fill="url(#vtAuthGrad)" />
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
      <span className="text-xl font-extrabold tracking-tight vt-gradient-text-dark">VeriTrace AI</span>
    </div>
  );
}

function AuthShell({ children, subtitle }: { children: React.ReactNode; subtitle: string }) {
  return (
    <div className="min-h-screen vt-midnight relative overflow-hidden flex items-center justify-center px-4 py-10">
      {/* Ambient floating aurora orbs */}
      <div
        aria-hidden="true"
        className="vt-aurora-orb-1 absolute -top-24 -left-20 w-[26rem] h-[26rem] rounded-full bg-cyan-500/20 blur-3xl pointer-events-none"
      />
      <div
        aria-hidden="true"
        className="vt-aurora-orb-2 absolute -bottom-24 -right-20 w-[28rem] h-[28rem] rounded-full bg-purple-600/25 blur-3xl pointer-events-none"
      />

      <div className="relative z-10 w-full max-w-5xl rounded-3xl overflow-hidden grid grid-cols-1 lg:grid-cols-12 shadow-[0_32px_80px_-24px_rgba(0,0,0,0.65)] border border-white/15 vt-animate-in">
        {/* Left Visual Showcase Panel (Desktop) */}
        <div className="hidden lg:flex lg:col-span-5 relative flex-col justify-between p-9 bg-[#070B1E] text-white overflow-hidden">
          <img
            src={AUTH_IMAGE}
            alt=""
            aria-hidden="true"
            referrerPolicy="no-referrer"
            className="absolute inset-0 w-full h-full object-cover opacity-80"
          />
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-b from-[#06091A]/85 via-[#09102A]/40 to-[#0C0828]/90"
          />
          <div className="relative z-10">
            <span className="text-xs font-semibold tracking-wide text-cyan-300">
              Grounded Compliance Intelligence
            </span>
            <h2 className="mt-3 text-2xl font-bold leading-snug text-white">
              Verify every software requirement with real evidence.
            </h2>
          </div>

          <div className="relative z-10 vt-glass-dark rounded-2xl p-5 space-y-2.5">
            <div className="flex items-center gap-2 text-cyan-300 text-xs font-semibold">
              <ShieldCheck className="w-4 h-4" />
              Private Isolated Workspace
            </div>
            <p className="text-xs text-slate-200/90 leading-relaxed">
              {subtitle}
            </p>
          </div>
        </div>

        {/* Right Form Card (Light Frosted Glass) */}
        <div className="lg:col-span-7 bg-white/95 backdrop-blur-2xl p-7 sm:p-10 lg:p-11 flex flex-col justify-center">
          <div className="w-full max-w-md mx-auto">{children}</div>
        </div>
      </div>
    </div>
  );
}

function getPasswordChecks(pw: string) {
  return [
    { label: 'At least 8 characters', ok: pw.length >= 8 },
    { label: 'One uppercase letter', ok: /[A-Z]/.test(pw) },
    { label: 'One lowercase letter', ok: /[a-z]/.test(pw) },
    { label: 'One number', ok: /[0-9]/.test(pw) },
    { label: 'One special character', ok: /[^A-Za-z0-9]/.test(pw) },
  ];
}

function validateEmailClient(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim());
}

interface LoginPageProps {
  onSuccess: (user: AuthUser) => void;
  onGoRegister: () => void;
  onGoForgot: () => void;
  onGoHome: () => void;
  flashMessage?: string | null;
}

export function LoginPage({
  onSuccess,
  onGoRegister,
  onGoForgot,
  onGoHome,
  flashMessage,
}: LoginPageProps) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!validateEmailClient(email)) {
      setError('Please enter a valid email address.');
      return;
    }
    if (!password) {
      setError('Please enter your password.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await api.login({ email: email.trim(), password, rememberMe });
      setInMemoryAuthToken(res.token);
      onSuccess(res.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to log in. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthShell subtitle="Your specifications, semantic embeddings, audit trails, and compliance reports stay securely isolated inside your account.">
      <AuthLogo />
      <p className="text-center text-sm text-slate-500 mb-6">
        Sign in to your private compliance workspace
      </p>

      {flashMessage && (
        <div className="mb-4 flex items-start gap-2.5 bg-emerald-50 border border-emerald-200 text-emerald-900 rounded-xl px-3.5 py-2.5 text-xs">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
          <span>{flashMessage}</span>
        </div>
      )}

      {error && (
        <div className="mb-4 flex items-start gap-2.5 bg-rose-50 border border-rose-200 text-rose-900 rounded-xl px-3.5 py-2.5 text-xs">
          <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        <div>
          <label htmlFor="login-email" className="block text-xs font-semibold text-slate-700 mb-1.5">
            Email Address
          </label>
          <input
            id="login-email"
            type="email"
            autoComplete="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="name@company.com"
            className="w-full px-3.5 py-2.5 text-sm rounded-xl vt-input"
          />
        </div>

        <div>
          <label htmlFor="login-password" className="block text-xs font-semibold text-slate-700 mb-1.5">
            Password
          </label>
          <div className="relative">
            <input
              id="login-password"
              type={showPassword ? 'text' : 'password'}
              autoComplete="current-password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter your password"
              className="w-full pl-3.5 pr-10 py-2.5 text-sm rounded-xl vt-input"
            />
            <button
              type="button"
              onClick={() => setShowPassword((v) => !v)}
              aria-label={showPassword ? 'Hide password' : 'Show password'}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-indigo-600 transition-colors cursor-pointer"
            >
              {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </button>
          </div>
        </div>

        <div className="flex items-center justify-between text-xs pt-0.5">
          <label className="flex items-center gap-2 text-slate-600 cursor-pointer">
            <input
              type="checkbox"
              checked={rememberMe}
              onChange={(e) => setRememberMe(e.target.checked)}
              className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
            />
            Remember me
          </label>
          <button
            type="button"
            onClick={onGoForgot}
            className="font-semibold text-indigo-600 hover:text-violet-600 transition-colors cursor-pointer"
          >
            Forgot password?
          </button>
        </div>

        <button
          type="submit"
          disabled={submitting}
          className="w-full inline-flex items-center justify-center gap-2 py-3 px-4 vt-btn-primary disabled:opacity-60 text-sm font-semibold rounded-xl cursor-pointer"
        >
          {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <ShieldCheck className="w-4 h-4" />}
          {submitting ? 'Signing in...' : 'Login'}
        </button>
      </form>

      <div className="mt-6 pt-5 border-t border-slate-200/80 text-center space-y-3">
        <p className="text-xs text-slate-600">
          New to VeriTrace AI?{' '}
          <button
            onClick={onGoRegister}
            className="font-semibold text-indigo-600 hover:text-violet-600 transition-colors cursor-pointer"
          >
            Create Account
          </button>
        </p>
        <button
          onClick={onGoHome}
          className="inline-flex items-center gap-1 text-xs text-slate-500 hover:text-indigo-700 transition-colors cursor-pointer"
        >
          <ArrowLeft className="w-3.5 h-3.5" /> Back to Home
        </button>
      </div>
    </AuthShell>
  );
}

interface RegisterPageProps {
  onSuccess: (user: AuthUser) => void;
  onGoLogin: () => void;
  onGoHome: () => void;
}

export function RegisterPage({ onSuccess, onGoLogin, onGoHome }: RegisterPageProps) {
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const checks = getPasswordChecks(password);
  const allChecksMet = checks.every((c) => c.ok);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (fullName.trim().length < 2) {
      setError('Please enter your full name (at least 2 characters).');
      return;
    }
    if (!validateEmailClient(email)) {
      setError('Please enter a valid email address.');
      return;
    }
    if (!allChecksMet) {
      setError('Please choose a stronger password that meets all requirements below.');
      return;
    }
    if (password !== confirmPassword) {
      setError('Confirm Password must match Password.');
      return;
    }
    if (!acceptedTerms) {
      setError('Please accept the Terms and Conditions to create an account.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await api.register({
        fullName: fullName.trim(),
        email: email.trim(),
        password,
        confirmPassword,
        acceptedTerms,
      });
      setInMemoryAuthToken(res.token);
      onSuccess(res.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to create account.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthShell subtitle="Launch your own grounded compliance auditing workspace with multi-stage semantic retrieval and exportable evidence reports.">
      <AuthLogo />
      <p className="text-center text-sm text-slate-500 mb-6">
        Create your account for an isolated compliance workspace
      </p>

      {error && (
        <div className="mb-4 flex items-start gap-2.5 bg-rose-50 border border-rose-200 text-rose-900 rounded-xl px-3.5 py-2.5 text-xs">
          <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        <div>
          <label htmlFor="reg-name" className="block text-xs font-semibold text-slate-700 mb-1.5">
            Full Name
          </label>
          <input
            id="reg-name"
            type="text"
            autoComplete="name"
            required
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            placeholder="Alex Morgan"
            className="w-full px-3.5 py-2.5 text-sm rounded-xl vt-input"
          />
        </div>

        <div>
          <label htmlFor="reg-email" className="block text-xs font-semibold text-slate-700 mb-1.5">
            Email Address
          </label>
          <input
            id="reg-email"
            type="email"
            autoComplete="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="name@company.com"
            className="w-full px-3.5 py-2.5 text-sm rounded-xl vt-input"
          />
        </div>

        <div>
          <label htmlFor="reg-password" className="block text-xs font-semibold text-slate-700 mb-1.5">
            Password
          </label>
          <div className="relative">
            <input
              id="reg-password"
              type={showPassword ? 'text' : 'password'}
              autoComplete="new-password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Create a strong password"
              className="w-full pl-3.5 pr-10 py-2.5 text-sm rounded-xl vt-input"
            />
            <button
              type="button"
              onClick={() => setShowPassword((v) => !v)}
              aria-label={showPassword ? 'Hide password' : 'Show password'}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-indigo-600 transition-colors cursor-pointer"
            >
              {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </button>
          </div>
          {password && (
            <div className="mt-2.5 p-3 rounded-xl bg-indigo-50/60 border border-indigo-100 grid grid-cols-1 gap-1.5 text-[11px]">
              {checks.map((c) => (
                <div
                  key={c.label}
                  className={`flex items-center gap-1.5 ${c.ok ? 'text-emerald-700 font-medium' : 'text-slate-500'}`}
                >
                  <CheckCircle2 className={`w-3.5 h-3.5 shrink-0 ${c.ok ? 'text-emerald-500' : 'text-slate-300'}`} />
                  {c.label}
                </div>
              ))}
            </div>
          )}
        </div>

        <div>
          <label htmlFor="reg-confirm" className="block text-xs font-semibold text-slate-700 mb-1.5">
            Confirm Password
          </label>
          <div className="relative">
            <input
              id="reg-confirm"
              type={showConfirm ? 'text' : 'password'}
              autoComplete="new-password"
              required
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="Re-enter your password"
              className="w-full pl-3.5 pr-10 py-2.5 text-sm rounded-xl vt-input"
            />
            <button
              type="button"
              onClick={() => setShowConfirm((v) => !v)}
              aria-label={showConfirm ? 'Hide confirm password' : 'Show confirm password'}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-indigo-600 transition-colors cursor-pointer"
            >
              {showConfirm ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </button>
          </div>
        </div>

        <label className="flex items-start gap-2.5 text-xs text-slate-600 cursor-pointer pt-1">
          <input
            type="checkbox"
            checked={acceptedTerms}
            onChange={(e) => setAcceptedTerms(e.target.checked)}
            className="mt-0.5 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
          />
          <span>
            I accept the VeriTrace AI Terms and Conditions and understand that AI compliance assessments are decision-support outputs.
          </span>
        </label>

        <button
          type="submit"
          disabled={submitting}
          className="w-full inline-flex items-center justify-center gap-2 py-3 px-4 vt-btn-primary disabled:opacity-60 text-sm font-semibold rounded-xl cursor-pointer"
        >
          {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <ShieldCheck className="w-4 h-4" />}
          {submitting ? 'Creating Account...' : 'Create Account'}
        </button>
      </form>

      <div className="mt-6 pt-5 border-t border-slate-200/80 text-center space-y-3">
        <p className="text-xs text-slate-600">
          Already have an account?{' '}
          <button
            onClick={onGoLogin}
            className="font-semibold text-indigo-600 hover:text-violet-600 transition-colors cursor-pointer"
          >
            Login
          </button>
        </p>
        <button
          onClick={onGoHome}
          className="inline-flex items-center gap-1 text-xs text-slate-500 hover:text-indigo-700 transition-colors cursor-pointer"
        >
          <ArrowLeft className="w-3.5 h-3.5" /> Back to Home
        </button>
      </div>
    </AuthShell>
  );
}

interface ForgotPasswordPageProps {
  emailServiceConfigured: boolean;
  onGoLogin: () => void;
}

export function ForgotPasswordPage({ emailServiceConfigured, onGoLogin }: ForgotPasswordPageProps) {
  const [email, setEmail] = useState('');
  const [status, setStatus] = useState<{ kind: 'success' | 'error'; text: string } | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatus(null);
    if (!validateEmailClient(email)) {
      setStatus({ kind: 'error', text: 'Please enter a valid registered email address.' });
      return;
    }
    setSubmitting(true);
    try {
      const res = await api.forgotPassword(email.trim());
      setStatus({ kind: 'success', text: res.message });
    } catch (err) {
      setStatus({
        kind: 'error',
        text: err instanceof Error ? err.message : 'Unable to process password reset request.',
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthShell subtitle="Password recovery uses single-use, time-limited tokens to protect your compliance records.">
      <AuthLogo />
      <h2 className="text-center text-lg font-bold text-slate-900 mt-2">Recover your password</h2>
      <p className="text-center text-xs text-slate-500 mt-1 mb-6">
        Enter your registered email to receive a single-use reset link valid for 30 minutes.
      </p>

      {!emailServiceConfigured && (
        <div className="mb-4 flex items-start gap-2.5 bg-amber-50 border border-amber-200 text-amber-900 rounded-xl px-3.5 py-2.5 text-xs">
          <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
          <span>
            Password recovery requires email-service configuration (SMTP_HOST, SMTP_USER, and SMTP_PASS) on the server before reset links can be delivered.
          </span>
        </div>
      )}

      {status && (
        <div
          className={`mb-4 flex items-start gap-2.5 rounded-xl px-3.5 py-2.5 text-xs border ${
            status.kind === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
              : 'bg-rose-50 border-rose-200 text-rose-900'
          }`}
        >
          {status.kind === 'success' ? (
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
          ) : (
            <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
          )}
          <span>{status.text}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        <div>
          <label htmlFor="forgot-email" className="block text-xs font-semibold text-slate-700 mb-1.5">
            Registered Email Address
          </label>
          <input
            id="forgot-email"
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="name@company.com"
            className="w-full px-3.5 py-2.5 text-sm rounded-xl vt-input"
          />
        </div>

        <button
          type="submit"
          disabled={submitting}
          className="w-full inline-flex items-center justify-center gap-2 py-3 px-4 vt-btn-primary disabled:opacity-60 text-sm font-semibold rounded-xl cursor-pointer"
        >
          {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Mail className="w-4 h-4" />}
          {submitting ? 'Sending...' : 'Send Reset Link'}
        </button>
      </form>

      <div className="mt-6 pt-5 border-t border-slate-200/80 text-center">
        <button
          onClick={onGoLogin}
          className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 hover:text-violet-600 cursor-pointer"
        >
          <ArrowLeft className="w-3.5 h-3.5" /> Back to Login
        </button>
      </div>
    </AuthShell>
  );
}

interface ResetPasswordPageProps {
  token: string;
  onResetComplete: (message: string) => void;
  onGoLogin: () => void;
}

export function ResetPasswordPage({ token, onResetComplete, onGoLogin }: ResetPasswordPageProps) {
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const checks = getPasswordChecks(password);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!checks.every((c) => c.ok)) {
      setError('Please choose a password that meets all security requirements.');
      return;
    }
    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }
    setSubmitting(true);
    try {
      const res = await api.resetPassword({ token, password, confirmPassword });
      onResetComplete(res.message);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to reset password.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthShell subtitle="Choose a strong new password to restore secure access to your VeriTrace AI workspace.">
      <AuthLogo />
      <h2 className="text-center text-lg font-bold text-slate-900 mt-2">Set a new password</h2>
      <p className="text-center text-xs text-slate-500 mt-1 mb-6">
        Choose a strong password to finish resetting your account access.
      </p>

      {error && (
        <div className="mb-4 flex items-start gap-2.5 bg-rose-50 border border-rose-200 text-rose-900 rounded-xl px-3.5 py-2.5 text-xs">
          <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        <div>
          <label htmlFor="reset-pw" className="block text-xs font-semibold text-slate-700 mb-1.5">
            New Password
          </label>
          <div className="relative">
            <input
              id="reset-pw"
              type={showPassword ? 'text' : 'password'}
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full pl-3.5 pr-10 py-2.5 text-sm rounded-xl vt-input"
            />
            <button
              type="button"
              onClick={() => setShowPassword((v) => !v)}
              aria-label={showPassword ? 'Hide password' : 'Show password'}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-indigo-600 cursor-pointer"
            >
              {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </button>
          </div>
          {password && (
            <div className="mt-2.5 p-3 rounded-xl bg-indigo-50/60 border border-indigo-100 grid grid-cols-1 gap-1.5 text-[11px]">
              {checks.map((c) => (
                <div key={c.label} className={`flex items-center gap-1.5 ${c.ok ? 'text-emerald-700 font-medium' : 'text-slate-500'}`}>
                  <CheckCircle2 className={`w-3.5 h-3.5 shrink-0 ${c.ok ? 'text-emerald-500' : 'text-slate-300'}`} />
                  {c.label}
                </div>
              ))}
            </div>
          )}
        </div>

        <div>
          <label htmlFor="reset-confirm" className="block text-xs font-semibold text-slate-700 mb-1.5">
            Confirm New Password
          </label>
          <input
            id="reset-confirm"
            type={showPassword ? 'text' : 'password'}
            required
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            className="w-full px-3.5 py-2.5 text-sm rounded-xl vt-input"
          />
        </div>

        <button
          type="submit"
          disabled={submitting}
          className="w-full py-3 px-4 vt-btn-primary disabled:opacity-60 text-sm font-semibold rounded-xl cursor-pointer"
        >
          {submitting ? 'Updating...' : 'Update Password'}
        </button>
      </form>

      <div className="mt-6 pt-5 border-t border-slate-200/80 text-center">
        <button
          onClick={onGoLogin}
          className="text-xs font-semibold text-indigo-600 hover:text-violet-600 cursor-pointer"
        >
          Back to Login
        </button>
      </div>
    </AuthShell>
  );
}
