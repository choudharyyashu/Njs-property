import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import QRCode from 'qrcode';
import {
  ShieldCheck,
  Copy,
  Check,
  Download,
  KeyRound,
  AlertCircle,
  Loader2,
  LogOut,
  ArrowRight,
} from 'lucide-react';
import { authApi } from '../../api/authApi';
import { useAuth } from '../../auth/AuthContext';
import { useToast } from '../../components/ToastContext';

export const Admin2faSetupPage = () => {
  const navigate = useNavigate();
  const { user, logout, complete2faSession } = useAuth();
  const { addToast } = useToast();

  const [loading, setLoading] = useState(true);
  const [setupMethod, setSetupMethod] = useState('email'); // 'email' | 'totp'
  const [emailOtpSent, setEmailOtpSent] = useState(false);
  const [sendingEmailOtp, setSendingEmailOtp] = useState(false);
  const [error, setError] = useState('');
  const [secret, setSecret] = useState('');
  const [qrDataUrl, setQrDataUrl] = useState('');
  const [copiedSecret, setCopiedSecret] = useState(false);

  const [code, setCode] = useState('');
  const [verifying, setVerifying] = useState(false);

  // Step 2: Backup codes after successful TOTP confirmation
  const [backupCodes, setBackupCodes] = useState(null);
  const [verifiedToken, setVerifiedToken] = useState(null);
  const [savedConfirmed, setSavedConfirmed] = useState(false);
  const [copiedCodes, setCopiedCodes] = useState(false);

  useEffect(() => {
    let active = true;
    const init = async () => {
      setLoading(true);
      setError('');
      try {
        const res = await authApi.setup2fa();
        const data = res?.data || res;
        if (!active) return;
        setSecret(data.secret || '');
        if (data.otpauthUrl) {
          const url = await QRCode.toDataURL(data.otpauthUrl, { width: 220, margin: 2 });
          if (active) setQrDataUrl(url);
        }
      } catch (err) {
        if (active) setError(err?.message || 'Unable to initialize two-factor setup.');
      } finally {
        if (active) setLoading(false);
      }
    };
    init();
    return () => {
      active = false;
    };
  }, []);

  const handleCopySecret = async () => {
    if (!secret) return;
    try {
      await navigator.clipboard.writeText(secret);
      setCopiedSecret(true);
      setTimeout(() => setCopiedSecret(false), 2000);
    } catch {
      addToast({ type: 'error', title: 'Copy Failed', message: 'Copy the key manually.' });
    }
  };

  const handleSendEmailOtp = async () => {
    setError('');
    setSendingEmailOtp(true);
    try {
      await authApi.sendEmailOtp2fa();
      setEmailOtpSent(true);
      addToast({
        type: 'success',
        title: 'Code Sent',
        message: `A 6-digit verification code has been sent to ${user?.email || 'your email'}.`,
      });
    } catch (err) {
      setError(err?.message || 'Unable to send email verification code.');
    } finally {
      setSendingEmailOtp(false);
    }
  };

  const handleVerifySetup = async (e) => {
    e.preventDefault();
    setError('');
    const cleaned = code.replace(/\s+/g, '');
    if (!/^\d{6}$/.test(cleaned)) {
      setError(
        setupMethod === 'email'
          ? 'Enter the 6-digit verification code sent to your email.'
          : 'Enter the 6-digit code from your authenticator app.'
      );
      return;
    }

    setVerifying(true);
    try {
      const res =
        setupMethod === 'email'
          ? await authApi.verifyEmail2faSetup(cleaned)
          : await authApi.verify2fa(cleaned);
      const data = res?.data || res;
      setBackupCodes(data.backupCodes || []);
      setVerifiedToken(data.token || null);
      addToast({
        type: 'success',
        title: '2FA Enabled',
        message: 'Save your 10 one-time backup codes before continuing.',
      });
    } catch (err) {
      setError(err?.message || 'Invalid verification code. Please check your code and try again.');
    } finally {
      setVerifying(false);
    }
  };

  const handleCopyBackupCodes = async () => {
    if (!backupCodes?.length) return;
    try {
      await navigator.clipboard.writeText(backupCodes.join('\n'));
      setCopiedCodes(true);
      setTimeout(() => setCopiedCodes(false), 2000);
    } catch {
      addToast({ type: 'error', title: 'Copy Failed', message: 'Use Download to save your codes.' });
    }
  };

  const handleDownloadBackupCodes = () => {
    if (!backupCodes?.length) return;
    const text = [
      'NJS Property Group — Admin 2FA Backup Codes',
      `Account: ${user?.email || 'Admin'}`,
      `Generated: ${new Date().toISOString()}`,
      '',
      'Each code can be used ONCE if you lose access to your authenticator app:',
      '',
      ...backupCodes,
      '',
    ].join('\n');
    const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'njs-admin-2fa-backup-codes.txt';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleFinish = () => {
    if (!savedConfirmed) return;
    complete2faSession({ token: verifiedToken });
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
  };

  return (
    <div className="min-h-screen bg-[#F1F5F9] flex flex-col justify-center p-4 sm:p-6">
      <div className="max-w-lg w-full mx-auto bg-white rounded-3xl border border-slate-200 shadow-sm p-6 sm:p-8 space-y-6">
        <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-4">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-blue-50 text-[#2563EB] flex items-center justify-center shrink-0">
              <ShieldCheck className="w-6 h-6" />
            </div>
            <div>
              <h1 className="text-lg sm:text-xl font-extrabold text-[#0B1F4D]">
                {backupCodes ? 'Save Your Backup Codes' : 'Set Up Two-Factor Authentication'}
              </h1>
              <p className="text-xs text-slate-500 mt-0.5">
                {user?.email || 'Admin account'} • Mandatory security step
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

        {loading ? (
          <div className="py-12 flex flex-col items-center justify-center gap-3 text-slate-500 text-xs">
            <Loader2 className="w-6 h-6 animate-spin text-[#2563EB]" />
            <span>Generating authenticator key...</span>
          </div>
        ) : backupCodes ? (
          <div className="space-y-5">
            <div className="p-3.5 rounded-2xl bg-amber-50 border border-amber-200 text-xs text-amber-900 leading-relaxed">
              <strong>Shown once only:</strong> Store these 10 single-use backup codes in a safe place. You will need one if you ever lose your phone or authenticator app.
            </div>

            <div className="grid grid-cols-2 gap-2 p-4 rounded-2xl bg-slate-50 border border-slate-200 font-mono text-xs sm:text-sm font-bold text-[#0B1F4D]">
              {backupCodes.map((c, idx) => (
                <div key={idx} className="px-2.5 py-1.5 rounded-lg bg-white border border-slate-200/80 text-center">
                  {c}
                </div>
              ))}
            </div>

            <div className="flex flex-col sm:flex-row gap-2.5">
              <button
                type="button"
                onClick={handleCopyBackupCodes}
                className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-white border border-slate-200 hover:bg-slate-50 text-xs font-bold text-[#0B1F4D] cursor-pointer"
              >
                {copiedCodes ? <Check className="w-4 h-4 text-emerald-600" /> : <Copy className="w-4 h-4 text-[#2563EB]" />}
                <span>{copiedCodes ? 'Copied' : 'Copy All Codes'}</span>
              </button>
              <button
                type="button"
                onClick={handleDownloadBackupCodes}
                className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-white border border-slate-200 hover:bg-slate-50 text-xs font-bold text-[#0B1F4D] cursor-pointer"
              >
                <Download className="w-4 h-4 text-[#2563EB]" />
                <span>Download .txt</span>
              </button>
            </div>

            <label className="flex items-start gap-2.5 p-3.5 rounded-2xl border border-slate-200 bg-slate-50/70 cursor-pointer text-xs text-slate-700">
              <input
                type="checkbox"
                checked={savedConfirmed}
                onChange={(e) => setSavedConfirmed(e.target.checked)}
                className="mt-0.5 h-4 w-4 rounded border-slate-300 text-[#0B1F4D]"
              />
              <span className="font-semibold">
                I have saved these 10 backup codes securely and understand they will not be shown again.
              </span>
            </label>

            <button
              type="button"
              disabled={!savedConfirmed}
              onClick={handleFinish}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-[#0B1F4D] hover:bg-[#162E6E] disabled:opacity-50 disabled:cursor-not-allowed text-white text-sm font-bold transition-all cursor-pointer"
            >
              <span>Continue to Admin Portal</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        ) : (
          <form onSubmit={handleVerifySetup} className="space-y-5">
            <div className="flex rounded-xl bg-slate-100 p-1 text-xs font-bold">
              <button
                type="button"
                onClick={() => {
                  setSetupMethod('email');
                  setCode('');
                  setError('');
                }}
                className={`flex-1 py-2 rounded-lg transition-all cursor-pointer ${
                  setupMethod === 'email' ? 'bg-white text-[#0B1F4D] shadow-2xs' : 'text-slate-500'
                }`}
              >
                Email Code
              </button>
              <button
                type="button"
                onClick={() => {
                  setSetupMethod('totp');
                  setCode('');
                  setError('');
                }}
                className={`flex-1 py-2 rounded-lg transition-all cursor-pointer ${
                  setupMethod === 'totp' ? 'bg-white text-[#0B1F4D] shadow-2xs' : 'text-slate-500'
                }`}
              >
                Authenticator App (QR)
              </button>
            </div>

            {setupMethod === 'email' ? (
              <div className="space-y-3 p-4 rounded-2xl bg-slate-50 border border-slate-200 text-xs text-slate-700">
                <p>
                  <strong>Step 1:</strong> Receive a 6-digit verification code directly at{' '}
                  <strong className="text-[#0B1F4D]">{user?.email || 'your email'}</strong> on every sign-in.
                </p>
                <button
                  type="button"
                  disabled={sendingEmailOtp}
                  onClick={handleSendEmailOtp}
                  className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] disabled:opacity-50 text-white text-xs font-bold cursor-pointer"
                >
                  {sendingEmailOtp && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>{emailOtpSent ? 'Resend 6-Digit Email Code' : 'Send 6-Digit Code to Email'}</span>
                </button>
                {emailOtpSent && (
                  <p className="text-emerald-700 font-semibold">
                    Code sent! Check your inbox (valid for 10 minutes) and enter it below.
                  </p>
                )}
              </div>
            ) : (
              <>
                <div className="space-y-2 text-xs text-slate-600">
                  <p>
                    <strong>Step 1:</strong> Scan this QR code using Google Authenticator, Microsoft Authenticator, 1Password, or any TOTP app.
                  </p>
                  {qrDataUrl && (
                    <div className="flex justify-center p-4 bg-slate-50 rounded-2xl border border-slate-200">
                      <img src={qrDataUrl} alt="Admin 2FA QR Code" className="w-48 h-48 rounded-xl bg-white p-2 border border-slate-200" />
                    </div>
                  )}
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-bold text-slate-700">
                    Or enter this manual setup key:
                  </label>
                  <div className="flex items-center gap-2">
                    <code className="flex-1 px-3 py-2.5 rounded-xl bg-slate-50 border border-slate-200 font-mono text-xs text-[#0B1F4D] font-bold break-all">
                      {secret || '—'}
                    </code>
                    <button
                      type="button"
                  onClick={handleCopySecret}
                  className="px-3 py-2.5 rounded-xl bg-white border border-slate-200 hover:bg-slate-50 text-xs font-bold text-[#0B1F4D] inline-flex items-center gap-1.5 cursor-pointer shrink-0"
                >
                  {copiedSecret ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5 text-[#2563EB]" />}
                  <span>{copiedSecret ? 'Copied' : 'Copy'}</span>
                </button>
              </div>
            </div>
              </>
            )}

            <div className="space-y-1.5 pt-2 border-t border-slate-100">
              <label htmlFor="totp-setup-code" className="block text-xs font-bold text-slate-700">
                Step 2: Enter the 6-digit confirmation code
              </label>
              <div className="relative">
                <KeyRound className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  id="totp-setup-code"
                  type="text"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  maxLength={6}
                  placeholder="123456"
                  value={code}
                  onChange={(e) => setCode(e.target.value.replace(/[^\d]/g, '').slice(0, 6))}
                  className="w-full pl-10 pr-4 py-3 rounded-xl bg-slate-50 border border-slate-200 font-mono text-base tracking-[0.35em] text-[#0B1F4D] font-bold focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#2563EB]/40"
                  required
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={verifying || code.length !== 6}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-[#0B1F4D] hover:bg-[#162E6E] disabled:opacity-50 text-white text-sm font-bold transition-all cursor-pointer"
            >
              {verifying && <Loader2 className="w-4 h-4 animate-spin" />}
              <span>{verifying ? 'Verifying...' : 'Verify & Enable 2FA'}</span>
            </button>
          </form>
        )}
      </div>
    </div>
  );
};
