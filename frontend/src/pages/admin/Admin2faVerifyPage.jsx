import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ShieldCheck, KeyRound, AlertCircle, Loader2, LogOut } from 'lucide-react';
import { authApi } from '../../api/authApi';
import { useAuth } from '../../auth/AuthContext';
import { useToast } from '../../components/ToastContext';

export const Admin2faVerifyPage = () => {
  const navigate = useNavigate();
  const { user, logout, complete2faSession } = useAuth();
  const { addToast } = useToast();

  const mode = 'email';
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [sendingEmailOtp, setSendingEmailOtp] = useState(false);

  const handleSendEmailOtp = async () => {
    setError('');
    setSendingEmailOtp(true);
    try {
      const res = await authApi.sendEmailOtp2fa();
      const targetEmail = res?.data?.targetEmail || res?.targetEmail || user?.email || 'your email';
      addToast({
        type: 'success',
        title: 'Code Sent',
        message: `A 6-digit verification code has been sent to ${targetEmail}.`,
      });
    } catch {
      const friendlyMsg = 'Unable to send verification code email. Please try again or contact support.';
      setError(friendlyMsg);
      addToast({
        type: 'error',
        title: 'Email Delivery Failed',
        message: friendlyMsg,
      });
    } finally {
      setSendingEmailOtp(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    const trimmed = code.trim();

    if ((mode === 'totp' || mode === 'email') && !/^\d{6}$/.test(trimmed)) {
      setError(
        mode === 'email'
          ? 'Enter the 6-digit verification code sent to your email.'
          : 'Enter the 6-digit code from your authenticator app.'
      );
      return;
    }
    if (mode === 'backup' && trimmed.length < 6) {
      setError('Enter a valid backup code (e.g. A1B2-C3D4).');
      return;
    }

    setSubmitting(true);
    try {
      const payload =
        mode === 'backup'
          ? { backupCode: trimmed }
          : mode === 'email'
          ? { emailOtp: trimmed }
          : { code: trimmed };
      const res = await authApi.verify2faSession(payload);
      const data = res?.data || res;
      complete2faSession({ user: data.user, token: data.token });
      addToast({
        type: 'success',
        title: 'Verified',
        message: 'Two-factor authentication verified.',
      });

      const isSurveyor = user?.role === 'surveyor';
      let returnTo = isSurveyor ? '/surveyor/dashboard' : '/admin/dashboard';
      try {
        const saved = sessionStorage.getItem('njs_2fa_return_to');
        if (saved && (saved.startsWith('/admin') || saved.startsWith('/surveyor')) && !saved.startsWith('/admin/2fa-')) {
          returnTo = saved;
        }
        sessionStorage.removeItem('njs_2fa_return_to');
      } catch {
        // ignore
      }
      navigate(returnTo, { replace: true });
    } catch (err) {
      const rawMsg = String(err?.message || '').toLowerCase();
      const isExpired = rawMsg.includes('expired');
      const friendlyMsg = isExpired
        ? 'Your verification code has expired. Please request a new code.'
        : 'Invalid verification code. Please check the 6-digit code and try again.';
      setError(friendlyMsg);
      addToast({
        type: 'error',
        title: isExpired ? 'Code Expired' : 'Invalid Code',
        message: friendlyMsg,
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F1F5F9] flex flex-col justify-center p-4 sm:p-6">
      <div className="max-w-md w-full mx-auto bg-white rounded-3xl border border-slate-200 shadow-sm p-6 sm:p-8 space-y-6">
        <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-4">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-blue-50 text-[#2563EB] flex items-center justify-center shrink-0">
              <ShieldCheck className="w-6 h-6" />
            </div>
            <div>
              <h1 className="text-lg sm:text-xl font-extrabold text-[#0B1F4D]">
                Two-Factor Verification
              </h1>
              <p className="text-xs text-slate-500 mt-0.5">
                {user?.email || 'Admin session'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={logout}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 text-xs font-bold text-slate-600 hover:bg-slate-50 cursor-pointer shrink-0"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Sign Out</span>
          </button>
        </div>

        {error && (
          <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-semibold flex items-start gap-2">
            <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          {mode === 'email' && (
            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between gap-2 text-xs">
              <span className="text-slate-600">
                Code sent to <strong className="text-[#0B1F4D]">{user?.email}</strong>
              </span>
              <button
                type="button"
                disabled={sendingEmailOtp}
                onClick={handleSendEmailOtp}
                className="px-2.5 py-1.5 rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] disabled:opacity-50 text-white font-bold shrink-0 cursor-pointer"
              >
                {sendingEmailOtp ? 'Sending...' : 'Send / Resend'}
              </button>
            </div>
          )}

          <div className="space-y-1.5">
            <label htmlFor="verify-2fa-input" className="block text-xs font-bold text-slate-700">
              {mode === 'email'
                ? 'Enter the 6-digit verification code sent to your email'
                : mode === 'totp'
                ? 'Enter the 6-digit code from your authenticator app'
                : 'Enter one of your single-use backup codes'}
            </label>
            <div className="relative">
              <KeyRound className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                id="verify-2fa-input"
                type="text"
                inputMode={mode === 'totp' || mode === 'email' ? 'numeric' : 'text'}
                autoComplete="one-time-code"
                maxLength={mode === 'totp' || mode === 'email' ? 6 : 16}
                placeholder={mode === 'totp' || mode === 'email' ? '123456' : 'A1B2-C3D4'}
                value={code}
                onChange={(e) =>
                  setCode(
                    mode === 'totp' || mode === 'email'
                      ? e.target.value.replace(/[^\d]/g, '').slice(0, 6)
                      : e.target.value.toUpperCase()
                  )
                }
                className="w-full pl-10 pr-4 py-3 rounded-xl bg-slate-50 border border-slate-200 font-mono text-base tracking-[0.2em] text-[#0B1F4D] font-bold focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#2563EB]/40"
                required
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-[#0B1F4D] hover:bg-[#162E6E] disabled:opacity-50 text-white text-sm font-bold transition-all cursor-pointer"
          >
            {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
            <span>{submitting ? 'Verifying...' : 'Verify & Continue'}</span>
          </button>
        </form>
      </div>
    </div>
  );
};
