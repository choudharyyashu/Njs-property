import React, { useState, useEffect } from 'react';
import {
  Mail,
  Save,
  CheckCircle2,
  AlertCircle,
  RefreshCw,
  ShieldCheck,
  Send,
  ExternalLink,
} from 'lucide-react';
import { PageHeader } from '../../components/PageHeader';
import { Modal } from '../../components/common/Modal';
import { useToast } from '../../components/ToastContext';
import { useAuth } from '../../auth/AuthContext';
import { useCompanySettings } from '../../context/CompanySettingsContext';
import { adminSettingsApi } from '../../api/adminApi';
import { getApiBaseUrl } from '../../api/apiClient';
import { siteConfig } from '../../config/siteConfig';
import { RateCardManager } from '../../components/admin/RateCardManager';
import { EmailLogsPanel } from '../../components/admin/EmailLogsPanel';
import { StageEmailTemplatesPanel } from '../../components/admin/StageEmailTemplatesPanel';
import { TermsMappingPanel } from '../../components/admin/TermsMappingPanel';
import { AdminSecurityPanel } from '../../components/admin/AdminSecurityPanel';
import { PropertyPulsePanel } from '../../components/admin/PropertyPulsePanel';

// Outbound Email Display Preferences (secrets live in environment variables only)
const DEFAULT_EMAIL_CONFIG = {
  fromName: siteConfig.companyName,
  fromEmail: siteConfig.contact.email,
  replyTo: siteConfig.contact.email,
  footerText: `RICS Regulated Practice • ${siteConfig.contact.address.full} • Tel: ${siteConfig.contact.telephoneDisplay}`,
};

function getProviderDisplayLabel(status) {
  if (!status?.isConfigured) return 'Not Configured';
  if (status.provider === 'gmail_api') return 'Gmail API (OAuth2 — Recorded in Sent)';
  if (status.provider === 'smtp') return 'SMTP (Environment)';
  if (status.provider === 'resend') return 'Resend API (Environment)';
  return status.provider || 'Configured (Environment)';
}

export const AdminSettingsPage = () => {
  const { addToast } = useToast();
  const { user } = useAuth();
  const { refreshCompanySettings } = useCompanySettings();
  const isOwner = String(user?.adminLevel || '').toUpperCase() === 'OWNER' || !user?.adminLevel;

  const INITIAL_COMPANY_DEFAULTS = {
    company_legal_name: siteConfig.legalName,
    company_number: siteConfig.companyNumber,
    registered_office_address: siteConfig.registeredOfficeAddress || 'The Belmont, Belmont Road, Uxbridge, UB8 1HE',
    trading_address: siteConfig.tradingAddress || siteConfig.contact.address.full,
    phone_main: siteConfig.contact.telephoneDisplay,
    phone_mobile: siteConfig.contact.mobileDisplay || '07444 918809',
    email_info: siteConfig.contact.email,
    rics_firm_number: '',
    vat_status: '',
    vat_number: '',
    opening_hours: siteConfig.contact.openingHours,
  };

  const [companyForm, setCompanyForm] = useState(INITIAL_COMPANY_DEFAULTS);
  const [initialCompanyForm, setInitialCompanyForm] = useState(INITIAL_COMPANY_DEFAULTS);
  const [companyUpdatedAt, setCompanyUpdatedAt] = useState(null);
  const [companyErrors, setCompanyErrors] = useState({});
  const [lastSavedAt, setLastSavedAt] = useState(null);
  const [savingCompany, setSavingCompany] = useState(false);

  const [emailConfig, setEmailConfig] = useState(DEFAULT_EMAIL_CONFIG);
  const [emailStatus, setEmailStatus] = useState(null);
  const [emailStatusError, setEmailStatusError] = useState(false);
  const [isTestModalOpen, setIsTestModalOpen] = useState(false);
  const [testEmailAddress, setTestEmailAddress] = useState(user?.email || '');
  const [isSendingTest, setIsSendingTest] = useState(false);
  const [testEmailResult, setTestEmailResult] = useState(null);

  const companyDirty = Object.keys(companyForm).some(
    (k) => String(companyForm[k] ?? '') !== String(initialCompanyForm[k] ?? '')
  );

  const applyServerSettings = (s, updatedAtVal = null) => {
    if (!s) return;
    const nextCompany = {
      company_legal_name: s.company_legal_name ?? INITIAL_COMPANY_DEFAULTS.company_legal_name,
      company_number: s.company_number ?? INITIAL_COMPANY_DEFAULTS.company_number,
      registered_office_address: s.registered_office_address ?? INITIAL_COMPANY_DEFAULTS.registered_office_address,
      trading_address: s.trading_address ?? INITIAL_COMPANY_DEFAULTS.trading_address,
      phone_main: s.phone_main ?? INITIAL_COMPANY_DEFAULTS.phone_main,
      phone_mobile: s.phone_mobile ?? INITIAL_COMPANY_DEFAULTS.phone_mobile,
      email_info: s.email_info ?? INITIAL_COMPANY_DEFAULTS.email_info,
      rics_firm_number: s.rics_firm_number ?? '',
      vat_status: s.vat_status ?? '',
      vat_number: s.vat_number ?? '',
      opening_hours: s.opening_hours ?? INITIAL_COMPANY_DEFAULTS.opening_hours,
    };
    setCompanyForm(nextCompany);
    setInitialCompanyForm(nextCompany);
    setCompanyErrors({});
    if (updatedAtVal) setCompanyUpdatedAt(updatedAtVal);
    setEmailConfig((prev) => ({
      ...prev,
      fromName: s.from_name || s.smtp_from_name || s.practice_name || prev.fromName,
      fromEmail: s.email_from || s.smtp_from_email || s.operations_email || prev.fromEmail,
      replyTo: s.reply_to || s.smtp_reply_to || s.operations_email || prev.replyTo,
      footerText: s.footer_text || s.smtp_footer_text || prev.footerText,
    }));
  };

  const [surveyorDirectReleaseEnabled, setSurveyorDirectReleaseEnabled] = useState(false);

  const loadSettings = () => {
    return adminSettingsApi
      .getSettings()
      .then((res) => {
        const payload = res?.data?.data || res?.data || res || {};
        const s = payload.settings;
        if (s) {
          applyServerSettings(s, payload.updatedAt || null);
          setSurveyorDirectReleaseEnabled(String(s.surveyor_direct_release_enabled || '').toLowerCase() === 'true');
        }
      })
      .catch((err) => {
        console.warn('Failed to load settings from API:', err);
      });
  };

  const loadEmailStatus = () => {
    setEmailStatusError(false);
    const timeoutPromise = new Promise((_, reject) =>
      setTimeout(() => reject(new Error('Email status check timed out')), 15000)
    );
    Promise.race([adminSettingsApi.getEmailStatus(), timeoutPromise])
      .then((res) => {
        const d = res?.data?.data || res?.data || res;
        if (d && typeof d === 'object') {
          setEmailStatus(d);
          setEmailStatusError(false);
        } else {
          setEmailStatusError(true);
        }
      })
      .catch((err) => {
        console.warn('Failed to load email status:', err);
        setEmailStatusError(true);
      });
  };

  useEffect(() => {
    if (!companyDirty) return undefined;
    const handler = (e) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', handler);
    return () => window.removeEventListener('beforeunload', handler);
  }, [companyDirty]);

  // Sync settings and real email status from backend API
  useEffect(() => {
    loadEmailStatus();
    loadSettings();
  }, []);

  // Handle Input Changes
  const handleInputChange = (field, value) => {
    setEmailConfig((prev) => ({
      ...prev,
      [field]: value,
    }));
  };

  const validateCompanyForm = (form) => {
    const errs = {};
    const trimmed = {};
    for (const [k, v] of Object.entries(form)) {
      trimmed[k] = typeof v === 'string' ? v.trim() : String(v ?? '').trim();
    }
    if (!trimmed.company_legal_name) errs.company_legal_name = 'Legal name is required.';
    if (!/^[A-Za-z0-9]{8}$/.test(trimmed.company_number)) {
      errs.company_number = 'Company number must be exactly 8 characters.';
    }
    const ukPostcodeRe = /\b[A-Z]{1,2}\d[A-Z\d]?\s*\d[A-Z]{2}\b/i;
    if (!ukPostcodeRe.test(trimmed.registered_office_address)) {
      errs.registered_office_address = 'Include a valid UK postcode (e.g. PO16 0EN).';
    }
    if (trimmed.trading_address && !ukPostcodeRe.test(trimmed.trading_address)) {
      errs.trading_address = 'Include a valid UK postcode (e.g. UB8 1QS).';
    }
    const ukPhoneRe = /^(?:(?:\+44\s?|0)(?:7\d{3}|[123]\d{3}|[1-9]\d{2})\s?\d{3}\s?\d{3,4})$/;
    if (trimmed.phone_main && !ukPhoneRe.test(trimmed.phone_main)) {
      errs.phone_main = 'Enter a valid UK phone number (e.g. 0333 305 2777).';
    }
    if (trimmed.phone_mobile && !ukPhoneRe.test(trimmed.phone_mobile)) {
      errs.phone_mobile = 'Enter a valid UK mobile number (e.g. 07444 918809).';
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed.email_info)) {
      errs.email_info = 'Enter a valid email address.';
    }
    if (trimmed.opening_hours.length > 120) {
      errs.opening_hours = 'Opening hours must be 120 characters or fewer.';
    }
    if (trimmed.rics_firm_number && !/^\d{3,8}$/.test(trimmed.rics_firm_number)) {
      errs.rics_firm_number = 'RICS firm number must be 3 to 8 digits only.';
    }
    if (trimmed.vat_number) {
      const normalizedVat = trimmed.vat_number.replace(/\s+/g, '').toUpperCase();
      if (!/^GB\d{9}$/.test(normalizedVat)) {
        errs.vat_number = 'VAT number must be "GB" followed by 9 digits (e.g. GB 123 4567 89).';
      } else {
        trimmed.vat_number = normalizedVat;
      }
    }
    if (trimmed.vat_status === 'REGISTERED' && !trimmed.vat_number) {
      errs.vat_number = 'VAT number is required when VAT status is REGISTERED.';
    }
    return { valid: Object.keys(errs).length === 0, errors: errs, trimmed };
  };

  const handleSaveCompanyDetails = async (e) => {
    e?.preventDefault();
    if (!isOwner) return;
    if (!companyDirty) {
      addToast({
        type: 'info',
        title: 'No Changes',
        message: 'Company details are already up to date.',
      });
      return;
    }
    const { valid, errors, trimmed } = validateCompanyForm(companyForm);
    setCompanyErrors(errors);
    if (!valid) {
      addToast({
        type: 'error',
        title: 'Validation Error',
        message: Object.values(errors)[0],
      });
      return;
    }

    const changedPayload = {};
    for (const k of Object.keys(trimmed)) {
      if (String(trimmed[k] ?? '') !== String(initialCompanyForm[k] ?? '')) {
        changedPayload[k] = trimmed[k];
      }
    }
    if (Object.keys(changedPayload).length === 0) return;
    if (companyUpdatedAt) {
      changedPayload.expectedUpdatedAt = companyUpdatedAt;
    }

    setSavingCompany(true);
    try {
      const res = await adminSettingsApi.updateSettings(changedPayload);
      const payload = res?.data?.data || res?.data || res || {};
      if (payload.settings) {
        applyServerSettings(payload.settings, payload.updatedAt || null);
      } else {
        await loadSettings();
      }
      await refreshCompanySettings();
      const hhmm = new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
      setLastSavedAt(hhmm);
      addToast({
        type: 'success',
        title: 'Company Details Saved',
        message: `Saved at ${hhmm}. Company, RICS, and VAT settings updated and audited.`,
      });
    } catch (err) {
      const status = err?.status || err?.response?.status;
      const msg = err?.response?.data?.message || err?.message || 'Failed to save company details.';
      if (status === 409) {
        await loadSettings();
      }
      addToast({
        type: 'error',
        title: status === 409 ? 'Settings Conflict' : 'Save Failed',
        message: msg,
      });
    } finally {
      setSavingCompany(false);
    }
  };

  // Save Email Sender Identity & Footer Preferences
  const handleSaveEmailConfig = async (e) => {
    e?.preventDefault();
    if (!emailConfig.fromEmail?.trim()) {
      addToast({
        type: 'error',
        title: 'Validation Error',
        message: 'Sender Email Address is a mandatory field.',
      });
      return;
    }

    try {
      await adminSettingsApi.updateSettings({
        email_from: emailConfig.fromEmail,
        from_name: emailConfig.fromName,
        reply_to: emailConfig.replyTo,
        footer_text: emailConfig.footerText,
        smtp_from_name: emailConfig.fromName,
        smtp_from_email: emailConfig.fromEmail,
        smtp_reply_to: emailConfig.replyTo,
        smtp_footer_text: emailConfig.footerText,
      });
      addToast({
        type: 'success',
        title: 'Email Configuration Saved',
        message: `Sender preferences for ${emailConfig.fromEmail} saved.`,
      });
    } catch (err) {
      addToast({
        type: 'error',
        title: 'Save Failed',
        message: err?.response?.data?.message || err?.message || 'Only OWNER admins can update email settings.',
      });
    }
  };

  // Send Real Test Email via Backend Email Provider
  const handleSendTestEmail = async (e) => {
    e.preventDefault();
    if (!testEmailAddress.trim()) {
      addToast({
        type: 'error',
        title: 'Recipient Required',
        message: 'Please enter a valid recipient email address.',
      });
      return;
    }

    setIsSendingTest(true);
    setTestEmailResult(null);
    try {
      const res = await adminSettingsApi.sendTestEmail(testEmailAddress.trim());
      const data = res?.data?.data || res?.data || res || {};
      const msg = `Sent via ${data.provider || 'provider'} (ID: ${data.messageId || 'logged'}) to ${testEmailAddress.trim()}.`;
      setTestEmailResult({ type: 'success', message: msg });
      addToast({
        type: 'success',
        title: 'Test Email Sent',
        message: msg,
      });
    } catch (err) {
      const errMsg = err?.response?.data?.message || err?.response?.data?.data?.error || err?.message || 'Email provider failed to send test email.';
      setTestEmailResult({ type: 'error', message: errMsg });
      addToast({
        type: 'error',
        title: 'Test Email Failed',
        message: errMsg,
      });
    } finally {
      setIsSendingTest(false);
      loadEmailStatus();
    }
  };

  return (
    <div className="p-4 sm:p-6 max-w-7xl mx-auto space-y-6 pb-12">
      <PageHeader
        title="System Governance & Settings"
        subtitle="Configure company details, VAT/RICS status, Gmail / transactional email delivery, and statutory footer."
        breadcrumb={['Admin', 'Settings']}
      />

      {/* COMPANY, RICS & VAT SINGLE SOURCE OF TRUTH (OWNER ONLY) */}
      <form onSubmit={handleSaveCompanyDetails} className="bg-white p-6 rounded-3xl border border-slate-200/90 shadow-xs space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100">
          <div>
            <h3 className="text-base font-bold text-[#0B1F4D]">Company, RICS &amp; VAT Details (Single Source of Truth)</h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Used across website footer, quotes, invoices, PDFs, terms, and emails. {isOwner ? 'OWNER editable (audited).' : 'Read-only (OWNER only).'}
            </p>
          </div>
          {isOwner && (
            <div className="flex items-center gap-3 self-start">
              {lastSavedAt && !companyDirty && (
                <span className="text-xs font-semibold text-emerald-700">Saved at {lastSavedAt}</span>
              )}
              {companyDirty && (
                <span className="text-xs font-semibold text-amber-700">Unsaved changes</span>
              )}
              <button
                type="submit"
                disabled={savingCompany}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#0B1F4D] hover:bg-[#162E6E] disabled:opacity-50 text-white text-xs font-bold transition-all cursor-pointer"
              >
                <Save className="w-4 h-4" />
                <span>{savingCompany ? 'Saving...' : 'Save Company Details'}</span>
              </button>
            </div>
          )}
        </div>

        {!companyForm.vat_status && (
          <div className="rounded-xl bg-amber-50 border border-amber-200 px-4 py-3 text-xs text-amber-900 font-semibold">
            VAT status not confirmed — sending new quotes is blocked until VAT status is set to REGISTERED (with VAT number) or NOT_REGISTERED.
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {[
            ['company_legal_name', 'Legal Name'],
            ['company_number', 'Company Number'],
            ['registered_office_address', 'Registered Office Address (Legal Docs)'],
            ['trading_address', 'Trading / Contact Address (Website)'],
            ['phone_main', 'Main Phone'],
            ['phone_mobile', 'Mobile (Terms Docs)'],
            ['email_info', 'Info Email'],
            ['opening_hours', 'Opening Hours'],
            ['rics_firm_number', 'RICS Firm Number (leave blank if unconfirmed)'],
          ].map(([key, label]) => (
            <div key={key}>
              <label htmlFor={`company-${key}`} className="block text-xs font-semibold text-slate-700 mb-1">{label}</label>
              <input
                id={`company-${key}`}
                name={key}
                type="text"
                disabled={!isOwner}
                value={companyForm[key] ?? ''}
                onChange={(e) => {
                  const val = e.target.value;
                  setCompanyForm((p) => ({ ...p, [key]: val }));
                  if (companyErrors[key]) {
                    setCompanyErrors((prev) => ({ ...prev, [key]: undefined }));
                  }
                }}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-900 disabled:opacity-60"
              />
              {companyErrors[key] && (
                <p className="text-[11px] text-rose-700 font-medium mt-1">{companyErrors[key]}</p>
              )}
            </div>
          ))}

          <div>
            <label htmlFor="company-vat_status" className="block text-xs font-semibold text-slate-700 mb-1">VAT Status</label>
            <select
              id="company-vat_status"
              name="vat_status"
              disabled={!isOwner}
              value={companyForm.vat_status}
              onChange={(e) => {
                const val = e.target.value;
                setCompanyForm((p) => ({ ...p, vat_status: val }));
                if (companyErrors.vat_number) {
                  setCompanyErrors((prev) => ({ ...prev, vat_number: undefined }));
                }
              }}
              className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-900 disabled:opacity-60"
            >
              <option value="">Not confirmed (quotes blocked)</option>
              <option value="REGISTERED">REGISTERED (20% UK VAT)</option>
              <option value="NOT_REGISTERED">NOT_REGISTERED (0% VAT)</option>
            </select>
          </div>

          <div>
            <label htmlFor="company-vat_number" className="block text-xs font-semibold text-slate-700 mb-1">
              VAT Number {companyForm.vat_status === 'REGISTERED' ? '(Required)' : '(Optional)'}
            </label>
            <input
              id="company-vat_number"
              name="vat_number"
              type="text"
              disabled={!isOwner}
              placeholder={companyForm.vat_status === 'REGISTERED' ? 'e.g. GB 123 4567 89' : 'Optional unless VAT registered (e.g. GB 123 4567 89)'}
              value={companyForm.vat_number ?? ''}
              onChange={(e) => {
                const val = e.target.value;
                setCompanyForm((p) => ({ ...p, vat_number: val }));
                if (companyErrors.vat_number) {
                  setCompanyErrors((prev) => ({ ...prev, vat_number: undefined }));
                }
              }}
              className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-900 disabled:opacity-60"
            />
            {companyErrors.vat_number && (
              <p className="text-[11px] text-rose-700 font-medium mt-1">{companyErrors.vat_number}</p>
            )}
          </div>
        </div>
      </form>

      {/* RESEND TRANSACTIONAL EMAIL CONFIGURATION */}
      <form onSubmit={handleSaveEmailConfig} className="space-y-6">
        {/* Top Status & Overview Banner */}
        <div className="bg-white p-5 sm:p-6 rounded-3xl border border-slate-200/90 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div className={`w-12 h-12 rounded-2xl border flex items-center justify-center shrink-0 ${emailStatus?.isConfigured ? 'bg-emerald-50 border-emerald-100 text-emerald-600' : 'bg-amber-50 border-amber-200 text-amber-700'}`}>
              <Mail className="w-6 h-6" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-base font-bold text-[#0B1F4D]">
                  Transactional Email Delivery
                </h3>
                {emailStatusError ? (
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-rose-100 text-rose-800 border border-rose-200">
                    <AlertCircle className="w-3 h-3 text-rose-700" />
                    Not reachable
                  </span>
                ) : emailStatus === null ? (
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-slate-100 text-slate-600 border border-slate-200">
                    Checking...
                  </span>
                ) : emailStatus.isConfigured ? (
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-100 text-emerald-800 border border-emerald-200">
                    <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                    Configured (Env)
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-amber-100 text-amber-900 border border-amber-200">
                    <AlertCircle className="w-3 h-3 text-amber-700" />
                    Not Configured
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-500 mt-0.5">
                Provider:{' '}
                <span className="font-semibold text-slate-700">
                  {emailStatusError && emailStatus === null
                    ? 'Unavailable'
                    : getProviderDisplayLabel(emailStatus)}
                </span>
                {' • '}
                {emailStatus && emailStatus.totalEmails > 0
                  ? `Last 7 days: ${emailStatus.sentLast7Days} sent, ${emailStatus.failedLast7Days} failed`
                  : emailStatusError
                    ? 'Status check failed'
                    : 'No emails sent yet'}
                {' • '}
                Logo reachable:{' '}
                <span className={`font-semibold ${emailStatus?.logoReachable ? 'text-emerald-700' : 'text-amber-700'}`}>
                  {emailStatusError ? 'Not reachable' : emailStatus ? (emailStatus.logoReachable ? 'yes' : 'no') : 'checking...'}
                </span>
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
            <button
              type="button"
              onClick={loadEmailStatus}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-bold transition-colors cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5 text-slate-600" />
              <span>Refresh Status</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setTestEmailResult(null);
                setIsTestModalOpen(true);
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold transition-colors cursor-pointer"
            >
              <Send className="w-3.5 h-3.5 text-[#2563EB]" />
              <span>Send Test Email</span>
            </button>

            <button
              type="submit"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#0B1F4D] hover:bg-[#162E6E] text-white text-xs font-bold transition-all shadow-xs cursor-pointer"
            >
              <Save className="w-4 h-4" />
              <span>Save Configuration</span>
            </button>
          </div>
        </div>

        {/* Configuration Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* CARD 1: Environment Provider & Real EmailLog Delivery Stats */}
          <div className="bg-white p-6 rounded-3xl border border-slate-200/90 shadow-xs space-y-4">
            <h4 className="text-sm font-bold text-[#0B1F4D] flex items-center gap-2 pb-2 border-b border-slate-100">
              <ShieldCheck className="w-4 h-4 text-[#2563EB]" />
              <span>Email Provider Status (Environment Only)</span>
            </h4>

            <div className="space-y-2.5 text-xs">
              <div className="p-3 bg-slate-50 rounded-2xl border border-slate-100 flex items-center justify-between gap-3">
                <span className="text-slate-500">Provider configured:</span>
                <span className={`font-mono font-bold ${emailStatus?.isConfigured ? 'text-emerald-700' : 'text-amber-700'}`}>
                  {emailStatusError && emailStatus === null
                    ? 'Unavailable — click Refresh'
                    : emailStatus === null
                      ? 'Checking...'
                      : emailStatus.isConfigured
                        ? 'Yes'
                        : 'No'}
                </span>
              </div>

              <div className="p-3 bg-slate-50 rounded-2xl border border-slate-100 flex items-center justify-between gap-3">
                <span className="text-slate-500 shrink-0">Active delivery provider:</span>
                <span className="font-mono font-bold text-slate-700 text-right">
                  {emailStatusError && emailStatus === null
                    ? 'Unavailable — click Refresh'
                    : emailStatus === null
                      ? 'Checking...'
                      : getProviderDisplayLabel(emailStatus)}
                </span>
              </div>

              <div className="p-3 bg-slate-50 rounded-2xl border border-slate-100 flex items-center justify-between gap-3">
                <span className="text-slate-500 shrink-0">Gmail Sent folder sync:</span>
                <span className={`font-mono font-bold ${emailStatus?.sentFolderRecorded ? 'text-emerald-700' : 'text-slate-700'}`}>
                  {emailStatusError && emailStatus === null
                    ? 'Unavailable'
                    : emailStatus === null
                      ? 'Checking...'
                      : emailStatus.sentFolderRecorded
                        ? 'Enabled (Gmail Sent)'
                        : 'Not recorded in Gmail Sent'}
                </span>
              </div>

              <div className="p-3 bg-slate-50 rounded-2xl border border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                <span className="text-slate-500 shrink-0">Verified sender address (env):</span>
                <span className="font-mono font-bold text-slate-700 break-all">
                  {emailStatus?.emailFrom || '—'}
                </span>
              </div>

              <div className="p-3 bg-slate-50 rounded-2xl border border-slate-100 flex items-center justify-between gap-3">
                <span className="text-slate-500">Last successful send:</span>
                <span className="font-mono font-bold text-slate-700">
                  {emailStatus?.lastSuccessfulSendAt
                    ? new Date(emailStatus.lastSuccessfulSendAt).toLocaleString('en-GB', { timeZone: 'Europe/London' })
                    : 'No emails sent yet'}
                </span>
              </div>

              <div className="p-3 bg-slate-50 rounded-2xl border border-slate-100 flex items-center justify-between gap-3">
                <span className="text-slate-500">Last 7 days (EmailLog):</span>
                <span className="font-mono font-bold text-slate-700">
                  {emailStatusError && emailStatus === null
                    ? 'Unavailable — click Refresh'
                    : emailStatus === null
                      ? 'Loading...'
                      : emailStatus.totalEmails === 0
                        ? 'No emails sent yet'
                        : `Sent: ${emailStatus.sentLast7Days} • Failed: ${emailStatus.failedLast7Days}`}
                </span>
              </div>
            </div>

            {(emailStatus?.gmailOauthConfigured || emailStatus?.provider === 'gmail_api') && (
              <div className="flex items-center justify-between gap-2 pt-1">
                <span className="text-[11px] text-slate-500">
                  Gmail OAuth user:{' '}
                  <span className="font-mono font-semibold text-slate-700">
                    {emailStatus.gmailUser || emailConfig.fromEmail}
                  </span>
                </span>
                <a
                  href={`${getApiBaseUrl().replace(/\/+$/, '')}/gmail/connect`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-[#0B1F4D] text-[11px] font-bold transition-colors"
                >
                  <span>Reconnect Gmail OAuth</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
              </div>
            )}

            <div className="p-3 bg-blue-50/70 border border-blue-100 rounded-2xl flex items-start gap-2.5 text-blue-900 text-xs">
              <ShieldCheck className="w-4 h-4 text-[#2563EB] shrink-0 mt-0.5" />
              <p className="text-[11px] text-blue-800 leading-relaxed">
                Email credentials (<code className="font-mono bg-blue-100 px-1 py-0.5 rounded text-blue-900">EMAIL_PROVIDER</code>, <code className="font-mono bg-blue-100 px-1 py-0.5 rounded text-blue-900">GMAIL_*</code> / <code className="font-mono bg-blue-100 px-1 py-0.5 rounded text-blue-900">SMTP_*</code> / <code className="font-mono bg-blue-100 px-1 py-0.5 rounded text-blue-900">RESEND_API_KEY</code>) are read exclusively from server environment variables and are never stored in the database or exposed in the UI.
              </p>
            </div>
          </div>

          {/* CARD 2: Sender Identity & From Headers */}
          <div className="bg-white p-6 rounded-3xl border border-slate-200/90 shadow-xs space-y-4">
            <h4 className="text-sm font-bold text-[#0B1F4D] flex items-center gap-2 pb-2 border-b border-slate-100">
              <Mail className="w-4 h-4 text-[#2563EB]" />
              <span>Outbound Sender Identity</span>
            </h4>

            {/* Sender Display Name */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Sender Display Name *
              </label>
              <input
                type="text"
                required
                placeholder="e.g. NJS Property Group"
                value={emailConfig.fromName}
                onChange={(e) => handleInputChange('fromName', e.target.value)}
                className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#2563EB]/40 transition-all font-semibold"
              />
            </div>

            {/* From Email */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                From Email Address *
              </label>
              <input
                type="email"
                required
                placeholder="e.g. info@njspropertygroup.com"
                value={emailConfig.fromEmail}
                onChange={(e) => handleInputChange('fromEmail', e.target.value)}
                className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-900 font-mono focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#2563EB]/40 transition-all"
              />
              <span className="text-[10px] text-slate-400 mt-1 block">
                {emailStatus?.provider === 'gmail_api'
                  ? 'Matches your connected Gmail account (GMAIL_USER / EMAIL_FROM).'
                  : emailStatus?.provider === 'smtp'
                    ? 'Configured via SMTP_FROM / EMAIL_FROM.'
                    : 'Must be verified in your email provider dashboard.'}
              </span>
            </div>

            {/* Reply-To Email */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Reply-To Email Address
              </label>
              <input
                type="email"
                placeholder="e.g. info@njspropertygroup.com"
                value={emailConfig.replyTo}
                onChange={(e) => handleInputChange('replyTo', e.target.value)}
                className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-900 font-mono focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#2563EB]/40 transition-all"
              />
            </div>
          </div>
        </div>

        {/* CARD 3: Official Email Footer / Statutory Disclaimer */}
        <div className="bg-white p-6 rounded-3xl border border-slate-200/90 shadow-xs space-y-4">
          <h4 className="text-sm font-bold text-[#0B1F4D] flex items-center gap-2 pb-2 border-b border-slate-100">
            <ShieldCheck className="w-4 h-4 text-[#2563EB]" />
            <span>Official Email Footer / Statutory Disclaimer</span>
          </h4>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Footer Disclaimer Text
            </label>
            <textarea
              rows="2"
              value={emailConfig.footerText}
              onChange={(e) => handleInputChange('footerText', e.target.value)}
              placeholder="RICS Regulated Practice • The Belmont, Belmont Road, Uxbridge, UB8 1HE"
              className="w-full px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-800 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#2563EB]/40 transition-all"
            />
            <span className="text-[10px] text-slate-400 mt-1 block">
              Automatically appended to all quotation notifications, booking confirmations, and customer portal invite emails.
            </span>
          </div>
          <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between gap-4">
            <div>
              <div className="text-xs font-bold text-[#0B1F4D]">Allow Surveyors to Release Reports Directly to Client</div>
              <div className="text-[11px] text-slate-500 mt-0.5">
                Disabled by default so surveyors submit reports for Admin QA Review first.
              </div>
            </div>
            <button
              type="button"
              onClick={async () => {
                const nextVal = !surveyorDirectReleaseEnabled;
                setSurveyorDirectReleaseEnabled(nextVal);
                try {
                  await adminSettingsApi.updateSettings({
                    surveyor_direct_release_enabled: nextVal ? 'true' : 'false',
                  });
                  addToast({
                    type: 'success',
                    title: 'Setting Updated',
                    message: nextVal
                      ? 'Surveyors can now release reports directly to clients.'
                      : 'Direct client release disabled for surveyors.',
                  });
                } catch {
                  setSurveyorDirectReleaseEnabled(!nextVal);
                  addToast({
                    type: 'error',
                    title: 'Save Failed',
                    message: 'Could not update surveyor direct release setting.',
                  });
                }
              }}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-bold cursor-pointer transition-colors shrink-0 ${
                surveyorDirectReleaseEnabled
                  ? 'bg-emerald-600 text-white hover:bg-emerald-700'
                  : 'bg-slate-200 text-slate-700 hover:bg-slate-300'
              }`}
            >
              {surveyorDirectReleaseEnabled ? 'Enabled' : 'Disabled'}
            </button>
          </div>
        </div>

        {/* Footer Submit Toolbar */}
        <div className="flex items-center justify-between pt-2">
          <button
            type="button"
            onClick={() => {
              setEmailConfig(DEFAULT_EMAIL_CONFIG);
              adminSettingsApi
                .updateSettings({
                  email_from: DEFAULT_EMAIL_CONFIG.fromEmail,
                  from_name: DEFAULT_EMAIL_CONFIG.fromName,
                  reply_to: DEFAULT_EMAIL_CONFIG.replyTo,
                  footer_text: DEFAULT_EMAIL_CONFIG.footerText,
                })
                .then(() => {
                  addToast({
                    type: 'info',
                    title: 'Default Configuration Restored',
                    message: 'Restored default email delivery parameters.',
                  });
                })
                .catch((err) => {
                  console.error('Failed to restore default settings:', err);
                  addToast({
                    type: 'error',
                    title: 'Reset Failed',
                    message: 'Could not restore default settings on server.',
                  });
                });
            }}
            className="text-xs font-bold text-slate-500 hover:text-slate-800 transition-colors cursor-pointer"
          >
            Reset to Factory Defaults
          </button>

          <button
            type="submit"
            className="inline-flex items-center gap-2 px-6 py-2.5 bg-[#0B1F4D] hover:bg-[#162E6E] text-white rounded-xl text-xs font-bold transition-all shadow-md cursor-pointer"
          >
            <Save className="w-4 h-4" />
            <span>Save Configuration</span>
          </button>
        </div>
      </form>

      {/* MODAL: Send Test Verification Email */}
      {isTestModalOpen && (
        <Modal
          isOpen={isTestModalOpen}
          onClose={() => !isSendingTest && setIsTestModalOpen(false)}
          title="Send Test Email"
          subtitle={`Verify transactional email dispatch via ${getProviderDisplayLabel(emailStatus)}`}
          maxWidth="max-w-md"
          footer={
            <div className="flex items-center justify-end gap-2 w-full">
              <button
                type="button"
                disabled={isSendingTest}
                onClick={() => setIsTestModalOpen(false)}
                className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-600 hover:bg-slate-100 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                form="test-resend-form"
                disabled={isSendingTest}
                className="px-4 py-2 rounded-xl bg-[#0B1F4D] text-white text-xs font-bold hover:bg-[#162E6E] shadow-sm flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                {isSendingTest ? (
                  <>
                    <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                    <span>Dispatching test email...</span>
                  </>
                ) : (
                  <>
                    <Send className="w-3.5 h-3.5" />
                    <span>Dispatch Test Message</span>
                  </>
                )}
              </button>
            </div>
          }
        >
          <form id="test-resend-form" onSubmit={handleSendTestEmail} className="space-y-4 text-xs">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                Recipient Email Address *
              </label>
              <input
                type="email"
                required
                placeholder="e.g. admin@njspropertygroup.com"
                value={testEmailAddress}
                onChange={(e) => setTestEmailAddress(e.target.value)}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#2563EB]/40 focus:bg-white"
              />
            </div>

            <div className="p-3 bg-slate-50 rounded-2xl border border-slate-100 space-y-1 font-mono text-[11px] text-slate-600">
              <div>Sender (env): <span className="font-bold text-slate-900">{emailStatus?.emailFrom || `${emailConfig.fromName} <${emailConfig.fromEmail}>`}</span></div>
              <div>Provider: <span className="text-slate-900">{emailStatus?.provider || 'not_configured'}</span></div>
              <div>Logo reachable: <span className="text-slate-900">{emailStatus ? (emailStatus.logoReachable ? 'yes' : 'no') : 'checking...'}</span></div>
              <div>Subject: <span className="text-slate-900">[Test Email] NJS Property Group Email Delivery Check</span></div>
            </div>

            {testEmailResult && (
              <div
                role="status"
                className={`p-3 rounded-2xl border text-xs font-medium ${
                  testEmailResult.type === 'success'
                    ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                    : 'bg-rose-50 border-rose-200 text-rose-800'
                }`}
              >
                {testEmailResult.message}
              </div>
            )}
          </form>
        </Modal>
      )}
      <RateCardManager />
      <EmailLogsPanel />
      <StageEmailTemplatesPanel />
      <TermsMappingPanel />
      <AdminSecurityPanel />
      <PropertyPulsePanel />
    </div>
  );
};
