import { useState } from 'react';
import {
  User,
  Save,
  KeyRound,
  LogOut,
  Eye,
  EyeOff,
  CheckCircle2,
  AlertTriangle,
} from 'lucide-react';
import { api } from '../lib/api';
import type { AuthUser } from '../types/compliance';
import { formatRelativeDate } from './StatusIndicator';

interface ProfileViewProps {
  user: AuthUser;
  onUserUpdated: (user: AuthUser) => void;
  onLogout: () => void;
  onNotify: (kind: 'success' | 'error', message: string) => void;
}

export function ProfileView({ user, onUserUpdated, onLogout, onNotify }: ProfileViewProps) {
  const [fullName, setFullName] = useState(user.fullName);
  const [savingProfile, setSavingProfile] = useState(false);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPasswords, setShowPasswords] = useState(false);
  const [changingPassword, setChangingPassword] = useState(false);
  const [pwStatus, setPwStatus] = useState<{ kind: 'success' | 'error'; text: string } | null>(null);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (fullName.trim().length < 2) {
      onNotify('error', 'Full name must be at least 2 characters.');
      return;
    }
    setSavingProfile(true);
    try {
      const res = await api.updateProfile(fullName.trim());
      onUserUpdated(res.user);
      onNotify('success', 'Profile updated.');
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Unable to update profile.');
    } finally {
      setSavingProfile(false);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPwStatus(null);
    if (!currentPassword || !newPassword || !confirmPassword) {
      setPwStatus({ kind: 'error', text: 'All password fields are required.' });
      return;
    }
    if (newPassword !== confirmPassword) {
      setPwStatus({ kind: 'error', text: 'New password and confirmation do not match.' });
      return;
    }
    setChangingPassword(true);
    try {
      const res = await api.changePassword({ currentPassword, newPassword, confirmPassword });
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setPwStatus({ kind: 'success', text: res.message });
      onNotify('success', res.message);
    } catch (err) {
      setPwStatus({
        kind: 'error',
        text: err instanceof Error ? err.message : 'Unable to update password.',
      });
    } finally {
      setChangingPassword(false);
    }
  };

  return (
    <div className="max-w-3xl space-y-6">
      {/* Account Summary */}
      <div className="vt-glass rounded-2xl p-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 bg-gradient-to-r from-white/90 via-blue-50/45 to-violet-50/55">
        <div className="flex items-center gap-4">
          <div className="w-13 h-13 rounded-2xl bg-gradient-to-br from-cyan-400 via-indigo-500 to-purple-600 text-white flex items-center justify-center shrink-0 shadow-lg shadow-indigo-500/25">
            <User className="w-6 h-6" />
          </div>
          <div>
            <h2 className="text-lg font-bold text-slate-900">{user.fullName}</h2>
            <div className="text-xs text-slate-600 mt-0.5 flex flex-wrap items-center gap-x-2">
              <span>{user.email}</span>
              <span aria-hidden="true">·</span>
              <span>Member since {formatRelativeDate(user.createdAt)}</span>
            </div>
          </div>
        </div>
        <button
          onClick={onLogout}
          className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-rose-700 bg-rose-50 hover:bg-rose-100 border border-rose-200 rounded-xl transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <LogOut className="w-3.5 h-3.5" />
          Logout
        </button>
      </div>

      {/* Profile Settings */}
      <form onSubmit={handleSaveProfile} className="vt-glass rounded-2xl p-6 space-y-4">
        <h3 className="text-base font-bold text-slate-900">Profile Settings</h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="profile-name" className="block text-xs font-semibold text-slate-700 mb-1">
              Full Name
            </label>
            <input
              id="profile-name"
              type="text"
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="w-full px-3.5 py-2 text-sm rounded-xl vt-input"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Email Address</label>
            <input
              type="email"
              value={user.email}
              disabled
              className="w-full px-3.5 py-2 text-sm bg-slate-100/80 text-slate-500 border border-slate-200 rounded-xl"
            />
          </div>
        </div>
        <div className="flex justify-end">
          <button
            type="submit"
            disabled={savingProfile}
            className="inline-flex items-center gap-1.5 px-5 py-2 vt-btn-primary disabled:opacity-60 text-sm font-semibold rounded-xl cursor-pointer"
          >
            <Save className="w-4 h-4" />
            {savingProfile ? 'Saving...' : 'Save Name'}
          </button>
        </div>
      </form>

      {/* Change Password */}
      <form onSubmit={handleChangePassword} className="vt-glass rounded-2xl p-6 space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <KeyRound className="w-4 h-4 text-indigo-600" />
            <h3 className="text-base font-bold text-slate-900">Change Password</h3>
          </div>
          <button
            type="button"
            onClick={() => setShowPasswords((v) => !v)}
            className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 hover:text-violet-600 cursor-pointer transition-colors"
          >
            {showPasswords ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
            {showPasswords ? 'Hide' : 'Show'}
          </button>
        </div>

        {pwStatus && (
          <div
            className={`flex items-start gap-2 rounded-xl px-3.5 py-2.5 text-xs border ${
              pwStatus.kind === 'success'
                ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                : 'bg-rose-50 border-rose-200 text-rose-900'
            }`}
          >
            {pwStatus.kind === 'success' ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
            ) : (
              <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
            )}
            <span>{pwStatus.text}</span>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label htmlFor="pw-current" className="block text-xs font-semibold text-slate-700 mb-1">
              Current Password
            </label>
            <input
              id="pw-current"
              type={showPasswords ? 'text' : 'password'}
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              className="w-full px-3.5 py-2 text-sm rounded-xl vt-input"
            />
          </div>
          <div>
            <label htmlFor="pw-new" className="block text-xs font-semibold text-slate-700 mb-1">
              New Password
            </label>
            <input
              id="pw-new"
              type={showPasswords ? 'text' : 'password'}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              className="w-full px-3.5 py-2 text-sm rounded-xl vt-input"
            />
          </div>
          <div>
            <label htmlFor="pw-confirm" className="block text-xs font-semibold text-slate-700 mb-1">
              Confirm New Password
            </label>
            <input
              id="pw-confirm"
              type={showPasswords ? 'text' : 'password'}
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              className="w-full px-3.5 py-2 text-sm rounded-xl vt-input"
            />
          </div>
        </div>
        <p className="text-[11px] text-slate-500">
          Minimum 8 characters with uppercase, lowercase, number, and special character. Changing your password signs out other active sessions.
        </p>
        <div className="flex justify-end">
          <button
            type="submit"
            disabled={changingPassword}
            className="inline-flex items-center gap-1.5 px-5 py-2 vt-btn-cyan disabled:opacity-60 text-sm font-semibold rounded-xl cursor-pointer"
          >
            {changingPassword ? 'Updating...' : 'Update Password'}
          </button>
        </div>
      </form>
    </div>
  );
}
