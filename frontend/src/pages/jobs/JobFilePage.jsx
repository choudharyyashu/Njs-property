import React, { useState, useEffect, useCallback } from 'react';
import { useParams, useNavigate, useLocation } from 'react-router-dom';
import {
  ArrowLeft,
  Building2,
  Calendar,
  CheckCircle2,
  Clock,
  CreditCard,
  Download,
  Edit3,
  FileSignature,
  FileText,
  History,
  Key,
  Mail,
  MessageSquare,
  PhoneCall,
  Plus,
  PoundSterling,
  Send,
  ShieldAlert,
  StickyNote,
  Trash2,
  Upload,
  User,
  Ban,
} from 'lucide-react';
import { api, downloadProtectedFile } from '../../api/apiClient';
import { publicApi } from '../../api/publicApi';
import { adminSurveyJobsApi, bookingChangesApi } from '../../api/adminApi';
import { useToast } from '../../components/ToastContext';
import { Modal } from '../../components/common/Modal';
import { StatusPill } from '../../components/common/StatusPill';
import { SendTermsModal } from '../../components/crm/SendTermsModal';
import { useLiveRefresh, triggerLiveRefresh } from '../../hooks/useLiveRefresh';
import { LiveFreshnessBadge } from '../../components/common/LiveFreshnessBadge';
import { ClientProfileModal } from '../../components/crm/ClientProfileModal';
import { AdminStageTracker } from '../../components/crm/AdminStageTracker';
import { RescheduleModal } from '../../components/crm/RescheduleModal';
import { UploadSendReportModal } from '../../components/crm/UploadSendReportModal';
import { quoteServices } from '../../config/services';

const TABS = [
  { id: 'summary', label: 'Summary' },
  { id: 'quote', label: 'Quote' },
  { id: 'terms', label: 'Terms' },
  { id: 'payments', label: 'Payments' },
  { id: 'access', label: 'Appointment & Access' },
  { id: 'contacts', label: 'Contacts' },
  { id: 'notes', label: 'Notes' },
  { id: 'documents', label: 'Documents' },
  { id: 'emails', label: 'Emails' },
  { id: 'messages', label: 'Messages' },
  { id: 'complaints', label: 'Complaints / Call Log' },
  { id: 'timeline', label: 'Timeline' },
];

const DOC_TYPES = [
  { value: 'SURVEY_INSTRUCTION', label: 'Survey Instruction' },
  { value: 'REPORT_DRAFT', label: 'Draft Report' },
  { value: 'REPORT_FINAL', label: 'Final Report' },
  { value: 'SIGNED_TERMS', label: 'Signed Terms' },
  { value: 'PAYMENT_PROOF', label: 'Payment Proof' },
  { value: 'SITE_PHOTO', label: 'Site Photo' },
  { value: 'OTHER', label: 'Other' },
];

const ACCESS_ARRANGEMENTS = [
  { value: '', label: 'Select arrangement...' },
  { value: 'KEYS', label: 'Keys collected from agent' },
  { value: 'LOCKBOX', label: 'Lockbox / Key safe' },
  { value: 'OWNER_PRESENT', label: 'Owner / Vendor present' },
  { value: 'AGENT_ACCOMPANIED', label: 'Estate agent accompanied' },
  { value: 'TENANT_PRESENT', label: 'Tenant present' },
  { value: 'OTHER', label: 'Other' },
];

function InlineEditField({
  label,
  labelRight = null,
  value,
  field,
  type = 'text',
  options = null,
  listId = undefined,
  placeholder = 'Click to edit...',
  onSave,
  onDraftChange = null,
  className = '',
}) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(value ?? '');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!editing) {
      setDraft(value ?? '');
    }
  }, [value, editing]);

  const commit = async () => {
    setEditing(false);
    const prev = value ?? '';
    if (type === 'number' && String(draft ?? '').trim() === '') {
      setDraft(prev);
      onDraftChange?.(null);
      return;
    }
    if (String(draft ?? '') === String(prev)) {
      onDraftChange?.(null);
      return;
    }
    setSaving(true);
    try {
      await onSave(field, draft);
    } catch {
      setDraft(prev);
    } finally {
      onDraftChange?.(null);
      setSaving(false);
    }
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && type !== 'textarea') {
      e.preventDefault();
      commit();
    } else if (e.key === 'Escape') {
      setDraft(value ?? '');
      onDraftChange?.(null);
      setEditing(false);
    }
  };

  return (
    <div className={`group ${className}`}>
      {label && (
        <div className="text-[13px] font-extrabold text-[#0B1F4D] mb-0.5 flex items-center justify-between gap-2">
          <div className="flex items-center gap-1">
            <span>{label}</span>
            {saving && <span className="text-[#2563EB] lowercase font-normal">saving...</span>}
          </div>
          {labelRight}
        </div>
      )}
      {editing ? (
        options ? (
          <select
            autoFocus
            value={draft}
            onChange={(e) => {
              setDraft(e.target.value);
              onDraftChange?.(e.target.value);
            }}
            onBlur={commit}
            className="w-full px-2.5 py-1.5 text-sm border border-[#2563EB] rounded-lg bg-white text-[#0B1F4D] focus:outline-none"
          >
            {options.map((opt) => (
              <option key={String(opt.value)} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        ) : type === 'textarea' ? (
          <textarea
            autoFocus
            rows={3}
            value={draft}
            onChange={(e) => {
              setDraft(e.target.value);
              onDraftChange?.(e.target.value);
            }}
            onBlur={commit}
            onKeyDown={handleKeyDown}
            className="w-full px-2.5 py-1.5 text-sm border border-[#2563EB] rounded-lg bg-white text-[#0B1F4D] focus:outline-none"
          />
        ) : (
          <input
            autoFocus
            type={type}
            list={listId}
            step={type === 'number' ? 'any' : undefined}
            value={draft}
            onFocus={(e) => {
              if (type === 'number') e.target.select();
            }}
            onChange={(e) => {
              setDraft(e.target.value);
              onDraftChange?.(e.target.value);
            }}
            onBlur={commit}
            onKeyDown={handleKeyDown}
            className="w-full px-2.5 py-1.5 text-sm border border-[#2563EB] rounded-lg bg-white text-[#0B1F4D] focus:outline-none"
          />
        )
      ) : (
        <button
          type="button"
          onClick={() => setEditing(true)}
          data-inline-field={field}
          className="w-full text-left px-2 py-1 -mx-2 rounded-lg hover:bg-blue-50/70 transition-colors flex items-center justify-between gap-2 cursor-pointer"
          title="Click to edit inline"
        >
          <span className={`text-sm ${(saving ? draft : value) ? 'text-slate-700 font-normal' : 'text-slate-400 italic'}`}>
            {options
              ? options.find((o) => String(o.value) === String((saving ? draft : value) ?? ''))?.label || (saving ? draft : value) || placeholder
              : type === 'date' && /^\d{4}-\d{2}-\d{2}$/.test(String((saving ? draft : value) ?? ''))
                ? String(saving ? draft : value).split('-').reverse().join('/')
                : (saving ? draft : value) || placeholder}
          </span>
          <Edit3 className="w-3.5 h-3.5 text-slate-400 opacity-0 group-hover:opacity-100 shrink-0" />
        </button>
      )}
    </div>
  );
}

function InlineVatInput({ value, onSave, onDraftChange }) {
  const [draft, setDraft] = useState(String(value ?? 20));

  useEffect(() => {
    setDraft(String(value ?? 20));
  }, [value]);

  const commit = async () => {
    if (draft === '' || Number(draft) === Number(value)) {
      setDraft(String(value ?? 20));
      onDraftChange?.(null);
      return;
    }
    try {
      await onSave('vatRate', draft);
    } catch {
      setDraft(String(value ?? 20));
    } finally {
      onDraftChange?.(null);
    }
  };

  return (
    <label className="inline-flex items-center gap-1 text-[10px] font-semibold text-slate-500 normal-case tracking-normal">
      <span>VAT</span>
      <input
        type="number"
        min="0"
        max="100"
        step="any"
        value={draft}
        onFocus={(e) => e.target.select()}
        onChange={(e) => {
          setDraft(e.target.value);
          onDraftChange?.(e.target.value);
        }}
        onBlur={commit}
        onKeyDown={(e) => {
          if (e.key === 'Enter') {
            e.preventDefault();
            e.currentTarget.blur();
          } else if (e.key === 'Escape') {
            setDraft(String(value ?? 20));
            onDraftChange?.(null);
            e.currentTarget.blur();
          }
        }}
        className="w-12 px-1.5 py-0.5 rounded border border-slate-200 bg-slate-50 text-[#0B1F4D] font-bold text-[10px] text-right focus:outline-none focus:border-[#2563EB] focus:bg-white"
        title="Enter VAT % (0-100)"
      />
      <span>%</span>
    </label>
  );
}

export const JobFilePage = () => {
  const { jobId } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const { addToast } = useToast();

  const [activeTab, setActiveTab] = useState('summary');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [job, setJob] = useState(null);
  const [companies, setCompanies] = useState([]);
  const [surveyors, setSurveyors] = useState([]);
  const [contacts, setContacts] = useState([]);
  const [emails, setEmails] = useState([]);
  const [emailTrackingInfo, setEmailTrackingInfo] = useState({ provider: 'resend', openTrackingAvailable: true });
  const [previewEmail, setPreviewEmail] = useState(null);
  const [liveFeeDraft, setLiveFeeDraft] = useState(null);
  const [postcodeLookupLoading, setPostcodeLookupLoading] = useState(false);
  const [postcodeSuggestions, setPostcodeSuggestions] = useState([]);
  const [postcodeLookupMsg, setPostcodeLookupMsg] = useState('');

  // Modals
  const [sendTermsOpen, setSendTermsOpen] = useState(false);
  const [clientModalOpen, setClientModalOpen] = useState(false);
  const [clientModalTab, setClientModalTab] = useState('calls');
  const [confirmPaymentModal, setConfirmPaymentModal] = useState(null);
  const [confirmingPayment, setConfirmingPayment] = useState(false);

  // Notes form
  const [noteType, setNoteType] = useState('INTERNAL');
  const [noteContent, setNoteContent] = useState('');
  const [savingNote, setSavingNote] = useState(false);
  const [editingNoteId, setEditingNoteId] = useState(null);
  const [editingNoteText, setEditingNoteText] = useState('');
  const [savingNoteEdit, setSavingNoteEdit] = useState(false);

  // Manual payment form
  const [payAmount, setPayAmount] = useState('');
  const [payMethod, setPayMethod] = useState('BACS_TRANSFER');
  const [payRef, setPayRef] = useState('');
  const [payNotes, setPayNotes] = useState('');
  const [savingPayment, setSavingPayment] = useState(false);

  // Document upload form
  const [docFile, setDocFile] = useState(null);
  const [docType, setDocType] = useState('OTHER');
  const [docVisible, setDocVisible] = useState(false);
  const [uploadingDoc, setUploadingDoc] = useState(false);
  const [pendingDeleteDoc, setPendingDeleteDoc] = useState(null);
  const [deletingDoc, setDeletingDoc] = useState(false);
  const [confirmingInspection, setConfirmingInspection] = useState(false);
  const [wentAheadDueModalOpen, setWentAheadDueModalOpen] = useState(false);
  const [wentAheadDueDate, setWentAheadDueDate] = useState('');
  const [rearrangeOpen, setRearrangeOpen] = useState(false);
  const [uploadReportOpen, setUploadReportOpen] = useState(false);
  const [cancelModalOpen, setCancelModalOpen] = useState(false);
  const [cancelReason, setCancelReason] = useState('');
  const [cancellingJob, setCancellingJob] = useState(false);
  const [activityTimeline, setActivityTimeline] = useState([]);
  const [timelineFilter, setTimelineFilter] = useState('ALL');
  const [dueDateInput, setDueDateInput] = useState('');
  const [savingDueDate, setSavingDueDate] = useState(false);

  const backPath = location.pathname.startsWith('/staff') ? '/staff/survey-jobs' : '/admin/jobs';

  const loadJobFile = useCallback(async () => {
    if (!jobId) return;
    setLoading((prev) => (job ? prev : true));
    setError(null);
    try {
      const res = await api.get(`/survey-jobs/${jobId}/file`);
      const data = res?.data || res;
      if (!data?.job) {
        throw new Error('Job file not found');
      }
      setJob(data.job);
      setDueDateInput(
        data.job.reportDueDate
          ? new Date(data.job.reportDueDate).toLocaleDateString('en-CA', { timeZone: 'Europe/London' })
          : ''
      );
      setCompanies(data.companies || []);
      setSurveyors(data.surveyors || []);
      setContacts(data.contacts || []);
      setEmails(data.emails || []);
      setActivityTimeline(data.activityTimeline || []);
      if (data.emailTrackingInfo) setEmailTrackingInfo(data.emailTrackingInfo);
    } catch (err) {
      setError(err?.message || 'Failed to load job file');
    } finally {
      setLoading(false);
    }
  }, [jobId]);

  const { updatedLabel, isRefreshing, refreshNow } = useLiveRefresh(loadJobFile, {
    intervalMs: 40000,
    enabled: Boolean(jobId),
  });

  const handleSaveDueDate = async () => {
    if (!job?.id) return;
    setSavingDueDate(true);
    try {
      const res = await adminSurveyJobsApi.updateReportDueDate(job.id, dueDateInput || null);
      const savedYmd = res?.data?.data?.reportDueDateYmd ?? (dueDateInput || '');
      setDueDateInput(savedYmd || '');
      setJob((prev) => (prev ? { ...prev, reportDueDate: res?.data?.data?.job?.reportDueDate || prev.reportDueDate } : prev));
      addToast({
        type: 'success',
        title: savedYmd ? 'Report Due Date Saved' : 'Report Due Date Cleared',
        message: savedYmd ? `Surveyor report due on ${savedYmd} (UK).` : 'Report due date cleared.',
      });
      await loadJobFile();
    } catch (err) {
      addToast({
        type: 'error',
        title: 'Save Failed',
        message: err?.response?.data?.message || err?.message || 'Could not update report due date.',
      });
    } finally {
      setSavingDueDate(false);
    }
  };

  const handleInlineSave = async (field, rawValue) => {
    const prevJob = job;
    let payloadValue = rawValue;
    if (field === 'surveyorId' || field === 'secondarySurveyorId' || field === 'companyId' || field === 'contactId' || field === 'propertyId' || field === 'agentCompanyId' || field === 'agentContactId') {
      payloadValue = rawValue ? Number(rawValue) : null;
    } else if (field === 'fee' || field === 'totalIncVat' || field === 'vatRate') {
      if (String(rawValue ?? '').trim() === '') {
        addToast({ type: 'error', title: 'Error', message: 'Please enter a valid number' });
        throw new Error('Empty numeric value');
      }
      payloadValue = Number(rawValue);
      if (!Number.isFinite(payloadValue) || payloadValue < 0 || (field === 'vatRate' && payloadValue > 100)) {
        addToast({
          type: 'error',
          title: 'Error',
          message: field === 'vatRate' ? 'VAT % must be between 0 and 100' : 'Fee must be a valid non-negative number',
        });
        throw new Error('Invalid numeric value');
      }
    }

    // Optimistic update for direct job fields & fee/VAT quotes
    if (!['fee', 'totalIncVat', 'vatRate'].includes(field)) {
      setJob((prev) => ({ ...prev, [field]: payloadValue }));
    } else {
      setJob((prev) => {
        if (!prev) return prev;
        const existingQuote = prev.quotes?.[0] || null;
        const vatRate = field === 'vatRate'
          ? Math.round(payloadValue * 100) / 100
          : (existingQuote ? Number(existingQuote.vatRate ?? 20) : 20);
        let baseFee = existingQuote ? Number(existingQuote.baseFee ?? 0) : 0;
        let vatAmount = 0;
        let totalAmount = 0;

        if (field === 'fee') {
          baseFee = Math.round(payloadValue * 100) / 100;
          vatAmount = Math.round(baseFee * (vatRate / 100) * 100) / 100;
          totalAmount = Math.round((baseFee + vatAmount) * 100) / 100;
        } else if (field === 'totalIncVat') {
          totalAmount = Math.round(payloadValue * 100) / 100;
          baseFee = Math.round((totalAmount / (1 + vatRate / 100)) * 100) / 100;
          vatAmount = Math.round((totalAmount - baseFee) * 100) / 100;
        } else {
          vatAmount = Math.round(baseFee * (vatRate / 100) * 100) / 100;
          totalAmount = Math.round((baseFee + vatAmount) * 100) / 100;
        }

        const nextQuote = existingQuote
          ? { ...existingQuote, baseFee, vatRate, vatAmount, totalAmount }
          : {
            id: 'optimistic',
            reference: `Q-${prev.reference}-R1`,
            baseFee,
            vatRate,
            vatAmount,
            totalAmount,
            status: 'DRAFT',
          };
        const nextQuotes = existingQuote ? [nextQuote, ...prev.quotes.slice(1)] : [nextQuote];
        return { ...prev, quotes: nextQuotes };
      });
    }

    try {
      await api.patch(`/survey-jobs/${jobId}/inline`, { [field]: payloadValue });
      addToast({ type: 'success', title: 'Saved', message: 'Saved & logged to audit timeline' });
      await loadJobFile();
    } catch (err) {
      setJob(prevJob);
      addToast({ type: 'error', title: 'Error', message: err?.message || 'Failed to save inline change' });
      throw err;
    }
  };

  const handleAddNote = async (e) => {
    e.preventDefault();
    if (!noteContent.trim()) return;
    setSavingNote(true);
    try {
      await api.post(`/survey-jobs/${jobId}/notes`, { noteType, content: noteContent.trim() });
      setNoteContent('');
      addToast({ type: 'success', title: 'Note Saved', message: `${noteType === 'ACCESS' ? 'Access' : 'Internal'} note saved` });
      await loadJobFile();
    } catch (err) {
      addToast({ type: 'error', title: 'Error', message: err?.message || 'Failed to add note' });
    } finally {
      setSavingNote(false);
    }
  };

  const handleSaveNoteEdit = async (noteId) => {
    if (!editingNoteText.trim()) {
      addToast({ type: 'error', title: 'Note Required', message: 'Note content cannot be empty.' });
      return;
    }
    setSavingNoteEdit(true);
    try {
      await api.patch(`/survey-jobs/${jobId}/notes/${noteId}`, { content: editingNoteText.trim() });
      setEditingNoteId(null);
      setEditingNoteText('');
      addToast({ type: 'success', title: 'Note Updated', message: 'Note changes saved' });
      await loadJobFile();
    } catch (err) {
      addToast({ type: 'error', title: 'Error', message: err?.message || 'Failed to update note' });
    } finally {
      setSavingNoteEdit(false);
    }
  };

  const handlePaymentEmail = async (isReminder) => {
    try {
      await api.post(`/survey-jobs/${jobId}/payments/${isReminder ? 'reminder' : 'request'}`, {});
      addToast({ type: 'success', title: 'Email Sent', message: isReminder ? 'Payment reminder sent & logged' : 'Payment request sent & logged' });
      await loadJobFile();
    } catch (err) {
      addToast({ type: 'error', title: 'Error', message: err?.message || 'Failed to send payment email' });
    }
  };

  const handleAddManualPayment = async (e) => {
    e.preventDefault();
    if (!payAmount || Number(payAmount) <= 0) {
      addToast({ type: 'error', title: 'Error', message: 'Enter a valid payment amount' });
      return;
    }
    setSavingPayment(true);
    try {
      await api.post(`/survey-jobs/${jobId}/payments/manual`, {
        amount: Number(payAmount),
        method: payMethod,
        reference: payRef || job.reference,
        notes: payNotes,
      });
      setPayAmount('');
      setPayRef('');
      setPayNotes('');
      addToast({ type: 'success', title: 'Payment Recorded', message: 'Manual payment recorded' });
      await loadJobFile();
    } catch (err) {
      addToast({ type: 'error', title: 'Error', message: err?.message || 'Failed to record payment' });
    } finally {
      setSavingPayment(false);
    }
  };

  const handleVerifyPaid = async (invoiceId) => {
    try {
      await api.post(`/quotations-and-payments/invoices/${invoiceId}/settle-bacs`, {});
      addToast({ type: 'success', title: 'Invoice Paid', message: 'Invoice verified & marked PAID' });
      await loadJobFile();
    } catch (err) {
      addToast({ type: 'error', title: 'Error', message: err?.message || 'Failed to verify payment' });
    }
  };

  const handleUploadDocument = async (e) => {
    e.preventDefault();
    if (!docFile) {
      addToast({ type: 'error', title: 'Error', message: 'Please choose a file first' });
      return;
    }
    setUploadingDoc(true);
    try {
      const fd = new FormData();
      fd.append('file', docFile);
      fd.append('jobId', String(job.id));
      fd.append('type', docType);
      fd.append('visibleToCustomer', String(docVisible));
      await api.post('/documents/upload', fd);
      setDocFile(null);
      setDocVisible(false);
      addToast({ type: 'success', title: 'Uploaded', message: 'Document uploaded' });
      await loadJobFile();
    } catch (err) {
      addToast({ type: 'error', title: 'Error', message: err?.message || 'Failed to upload document' });
    } finally {
      setUploadingDoc(false);
    }
  };

  const openConfirmInspectionModal = () => {
    const existingDue = job?.reportDueDate
      ? new Date(job.reportDueDate).toISOString().slice(0, 10)
      : new Date(Date.now() + 5 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
    setWentAheadDueDate(existingDue);
    setWentAheadDueModalOpen(true);
  };

  const handleConfirmInspectionWentAhead = async (e) => {
    if (e?.preventDefault) e.preventDefault();
    if (!job?.id || confirmingInspection || !wentAheadDueDate) return;
    setConfirmingInspection(true);
    try {
      const res = await adminSurveyJobsApi.confirmInspectionWentAhead(job.id, {
        reportDueDate: wentAheadDueDate,
      });
      const data = res?.data || res;
      setWentAheadDueModalOpen(false);
      addToast({
        type: 'success',
        title: 'Inspection Confirmed',
        message: data?.emailSent
          ? 'Client notified via email with report due date.'
          : 'Inspection went ahead confirmed & report due date saved.',
      });
      await loadJobFile();
    } catch (err) {
      addToast({
        type: 'error',
        title: 'Action Failed',
        message: err?.message || 'Could not confirm inspection went ahead.',
      });
    } finally {
      setConfirmingInspection(false);
    }
  };

  if (loading && !job) {
    return (
      <div className="p-8 max-w-6xl mx-auto">
        <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center text-slate-500">
          Loading Job File...
        </div>
      </div>
    );
  }

  if (error && !job) {
    return (
      <div className="p-8 max-w-4xl mx-auto space-y-4">
        <button
          type="button"
          onClick={() => navigate(backPath)}
          className="inline-flex items-center gap-2 text-sm font-bold text-[#0B1F4D] hover:underline cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" /> Back to Jobs
        </button>
        <div className="bg-rose-50 border border-rose-200 text-rose-800 rounded-2xl p-6">{error}</div>
      </div>
    );
  }

  const latestQuote = job.quotes?.[0] || null;
  const currentVatRate = latestQuote ? Number(latestQuote.vatRate ?? 20) : 20;
  const hasLiveDraft =
    liveFeeDraft !== null &&
    String(liveFeeDraft.value ?? '').trim() !== '' &&
    Number.isFinite(Number(liveFeeDraft.value)) &&
    Number(liveFeeDraft.value) >= 0 &&
    (liveFeeDraft.field !== 'vatRate' || Number(liveFeeDraft.value) <= 100);

  let currentFee = latestQuote ? Number(latestQuote.baseFee).toFixed(2) : '';
  let currentTotalIncVat = latestQuote ? Number(latestQuote.totalAmount).toFixed(2) : '';

  if (hasLiveDraft) {
    const liveNum = Number(liveFeeDraft.value);
    if (liveFeeDraft.field === 'fee') {
      currentFee = liveNum.toFixed(2);
      currentTotalIncVat = (liveNum * (1 + currentVatRate / 100)).toFixed(2);
    } else if (liveFeeDraft.field === 'totalIncVat') {
      currentTotalIncVat = liveNum.toFixed(2);
      currentFee = (liveNum / (1 + currentVatRate / 100)).toFixed(2);
    } else if (liveFeeDraft.field === 'vatRate' && latestQuote) {
      currentTotalIncVat = (Number(latestQuote.baseFee) * (1 + liveNum / 100)).toFixed(2);
    }
  }

  const vatRateControl = (
    <InlineVatInput
      value={currentVatRate}
      onSave={handleInlineSave}
      onDraftChange={(val) => setLiveFeeDraft(val === null ? null : { field: 'vatRate', value: val })}
    />
  );
  const latestInvoice = job.invoices?.[0] || null;
  const latestTerm = job.terms?.[0] || null;
  const internalNotes = (job.jobNotes || []).filter((n) => n.noteType !== 'ACCESS');
  const accessNotes = (job.jobNotes || []).filter((n) => n.noteType === 'ACCESS');
  const allMessages = (job.conversations || []).flatMap((c) => c.messages || []);

  return (
    <div className="p-4 sm:p-6 max-w-7xl mx-auto space-y-5">
      {/* Top Bar */}
      {job.cancelled && (
        <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-900 text-xs flex items-center justify-between gap-2">
          <div>
            <strong>Job Cancelled</strong>
            {job.cancellationReason ? ` — Reason: ${job.cancellationReason}` : ''}
          </div>
          {job.cancelledAt && (
            <span className="font-mono text-[11px] text-rose-700">
              {new Date(job.cancelledAt).toLocaleDateString('en-GB')}
            </span>
          )}
        </div>
      )}
      {job.isHistorical && (
        <div className="p-3 rounded-xl bg-slate-100 border border-slate-300 text-xs text-slate-700 flex items-center justify-between gap-3">
          <span>
            <strong>Imported Historical Record (SurveyBooker)</strong> — read-only by default to preserve historical accuracy.
            {job.needsReview ? ' Flagged for review.' : ''}
          </span>
        </div>
      )}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => navigate(backPath)}
          className="inline-flex items-center gap-2 text-xs sm:text-sm font-bold text-slate-600 hover:text-[#0B1F4D] cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" /> Back to Jobs
        </button>
        <div className="flex flex-wrap items-center gap-2">
          {['INSPECTED', 'DRAFTING', 'QA_REVIEW', 'COMPLETE'].includes(String(job.stage || '').toUpperCase()) && (
            <button
              type="button"
              onClick={() => setUploadReportOpen(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#2563EB] hover:bg-blue-700 text-white text-xs font-bold shadow-xs transition-colors cursor-pointer"
            >
              <FileText className="w-3.5 h-3.5" />
              <span>{String(job.stage || '').toUpperCase() === 'COMPLETE' ? 'Preview / Re-send Report' : 'Preview / Send Report'}</span>
            </button>
          )}
          {!job.cancelled && (
            <button
              type="button"
              onClick={openConfirmInspectionModal}
              disabled={confirmingInspection}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white text-xs font-bold shadow-xs transition-colors cursor-pointer"
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>{confirmingInspection ? 'Sending...' : 'Confirm Inspection Went Ahead'}</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => setRearrangeOpen(true)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-bold shadow-xs transition-colors cursor-pointer"
          >
            <Calendar className="w-3.5 h-3.5 text-rose-600" />
            <span>Rearrange Inspection</span>
          </button>
          {!job.cancelled && String(job.stage || '').toUpperCase() !== 'COMPLETE' && (
            <button
              type="button"
              onClick={() => {
                setCancelReason('');
                setCancelModalOpen(true);
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-amber-300 bg-amber-50 hover:bg-amber-100 text-amber-900 text-xs font-bold shadow-xs transition-colors cursor-pointer"
            >
              <Ban className="w-3.5 h-3.5 text-amber-700" />
              <span>Cancel Job</span>
            </button>
          )}
          <LiveFreshnessBadge updatedLabel={updatedLabel} isRefreshing={isRefreshing} onRefresh={refreshNow} />
          <span className="font-mono text-xs px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700 font-bold">
            {job.reference}
          </span>
          <StatusPill status={job.stage} />
          <span className="text-xs px-2.5 py-1 rounded-lg bg-blue-50 text-[#0B1F4D] font-semibold">
            Source: {job.lead?.source || 'DIRECT'}
          </span>
        </div>
      </div>

      {/* Navy Theme Header Banner (matching Client Profile) */}
      <div className="bg-[#0B1F4D] text-white rounded-2xl px-5 py-4 flex flex-wrap items-center justify-between gap-3 shadow-sm">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-10 h-10 rounded-xl bg-white/15 border border-white/20 flex items-center justify-center font-black text-sm shrink-0">
            {(job.clientName || 'C')
              .split(/\s+/)
              .filter(Boolean)
              .slice(0, 2)
              .map((w) => w[0]?.toUpperCase())
              .join('') || 'C'}
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-base font-extrabold truncate">{job.clientName || 'Client'}</h2>
              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-white/15 text-blue-100 border border-white/20 font-mono">
                {job.reference || `JOB-${job.id}`}
              </span>
              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/20 text-emerald-200 border border-emerald-400/30">
                {job.serviceType || 'Survey'}
              </span>
            </div>
            <div className="text-xs text-slate-300 truncate mt-0.5">
              {job.clientEmail || '—'} • {job.propertyAddress || 'No address'}{job.postcode && job.postcode !== 'N/A' ? ` (${job.postcode})` : ''}
            </div>
          </div>
        </div>
        {job.clientEmail && (
          <button
            type="button"
            onClick={() => navigate(`/admin/client-file?email=${encodeURIComponent(job.clientEmail)}${job.leadId ? `&leadId=${job.leadId}` : ''}&jobId=${job.id}`)}
            className="px-3 py-1.5 rounded-xl bg-white/15 hover:bg-white/25 text-white text-xs font-bold border border-white/20 cursor-pointer shrink-0"
          >
            View Client Profile →
          </button>
        )}
      </div>

      {/* Clear Admin Progress Tracker */}
      <AdminStageTracker
        job={job}
        title="Survey Progress Tracker"
        onStepClick={(stepKey, ctx) => {
          if (stepKey === 'payment_received') {
            if (!ctx?.isDone) {
              const unpaidInv = (job?.invoices || []).find(
                (inv) => String(inv?.status || '').toUpperCase() !== 'PAID'
              );
              const fallbackAmt =
                unpaidInv?.total ??
                unpaidInv?.totalAmount ??
                job?.totalIncVat ??
                job?.fee ??
                '';
              setConfirmPaymentModal({
                invoice: unpaidInv || null,
                amount: fallbackAmt ? String(fallbackAmt) : '',
                reference: unpaidInv?.invoiceNumber || job?.reference || '',
              });
              return;
            }
            setActiveTab('payments');
            return;
          }
          if (stepKey === 'quote' || stepKey === 'quote_accepted') {
            setActiveTab('quotes');
          } else if (stepKey === 'terms_sent' || stepKey === 'terms_signed') {
            setActiveTab('terms');
          } else if (stepKey === 'booked') {
            setActiveTab('overview');
          } else if (stepKey === 'preparing_report') {
            if (!ctx?.isDone) {
              openConfirmInspectionModal();
            } else {
              setActiveTab('overview');
            }
          } else if (stepKey === 'completed') {
            if (!ctx?.isDone) {
              setUploadReportOpen(true);
            } else {
              setActiveTab('documents');
            }
          }
        }}
      />

      {/* Summary Header Card — Client Name First + Inline Editable */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 sm:p-6">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
          <div>
            <InlineEditField
              label="Client Name"
              field="clientName"
              value={job.clientName}
              onSave={handleInlineSave}
            />
            <div className="text-xs text-slate-500 mt-1">{job.clientEmail}</div>
          </div>

          <div>
            <InlineEditField
              label="Property Address"
              field="propertyAddress"
              value={job.propertyAddress}
              onSave={handleInlineSave}
            />
            <InlineEditField
              label="Postcode"
              field="postcode"
              value={job.postcode}
              onSave={handleInlineSave}
              className="mt-2"
              labelRight={(
                <button
                  type="button"
                  disabled={postcodeLookupLoading || !String(job.postcode || '').trim()}
                  onClick={async (e) => {
                    e.stopPropagation();
                    const raw = String(job.postcode || '').trim();
                    if (!raw) {
                      setPostcodeLookupMsg('Enter a postcode first.');
                      return;
                    }
                    setPostcodeLookupLoading(true);
                    setPostcodeLookupMsg('');
                    setPostcodeSuggestions([]);
                    try {
                      const res = await publicApi.lookupPostcode(raw);
                      const data = res?.data || res;
                      if (data?.success && Array.isArray(data.addresses) && data.addresses.length > 0) {
                        setPostcodeSuggestions(data.addresses);
                        setPostcodeLookupMsg(`${data.addresses.length} addresses found — select below.`);
                      } else if (data?.success) {
                        if (data.postcode && data.postcode !== job.postcode) {
                          await handleInlineSave('postcode', data.postcode);
                        }
                        setPostcodeLookupMsg(
                          data.district
                            ? `Postcode verified (${data.district}${data.region ? `, ${data.region}` : ''}) — enter street address manually.`
                            : 'Postcode verified — enter street address manually.'
                        );
                      } else {
                        setPostcodeLookupMsg('Postcode not found.');
                      }
                    } catch {
                      setPostcodeLookupMsg('Lookup failed.');
                    } finally {
                      setPostcodeLookupLoading(false);
                    }
                  }}
                  className="px-2 py-0.5 rounded-md bg-blue-50 hover:bg-blue-100 text-[#0B1F4D] border border-blue-200 text-[10px] font-bold cursor-pointer disabled:opacity-50"
                >
                  {postcodeLookupLoading ? 'Looking up...' : 'Lookup'}
                </button>
              )}
            />
            {postcodeLookupMsg && (
              <p className="text-[11px] font-medium text-blue-700 mt-1">{postcodeLookupMsg}</p>
            )}
            {postcodeSuggestions.length > 0 && (
              <select
                value=""
                onChange={async (e) => {
                  const idx = Number(e.target.value);
                  const picked = Number.isInteger(idx) ? postcodeSuggestions[idx] : null;
                  if (!picked) return;
                  const chosen =
                    typeof picked === 'string'
                      ? picked
                      : [picked.line_1, picked.line_2, picked.post_town].filter(Boolean).join(', ') || picked.fullAddress;
                  if (!chosen) return;
                  await handleInlineSave('propertyAddress', chosen);
                  if (picked?.postcode && picked.postcode !== job.postcode) {
                    await handleInlineSave('postcode', picked.postcode);
                  }
                  setPostcodeSuggestions([]);
                  setPostcodeLookupMsg('Address updated.');
                }}
                className="w-full mt-1.5 px-2.5 py-1.5 rounded-lg border border-blue-300 bg-blue-50/70 text-xs font-medium text-[#0B1F4D] focus:outline-none"
              >
                <option value="">Select suggested address...</option>
                {postcodeSuggestions.map((addr, i) => {
                  const label =
                    typeof addr === 'string'
                      ? addr
                      : addr.fullAddress || [addr.line_1, addr.line_2, addr.post_town, addr.postcode].filter(Boolean).join(', ');
                  return (
                    <option key={i} value={i}>{label}</option>
                  );
                })}
              </select>
            )}
          </div>

          <div>
            <InlineEditField
              label="Survey Service"
              field="serviceType"
              value={job.serviceType}
              options={[
                { value: '', label: 'Select Survey Service' },
                ...quoteServices.map((s) => ({ value: s.name, label: s.name })),
                ...(job.serviceType && !quoteServices.some((s) => s.name === job.serviceType)
                  ? [{ value: job.serviceType, label: job.serviceType }]
                  : []),
              ]}
              onSave={handleInlineSave}
            />
            <InlineEditField
              label="Base Fee (£ ex VAT)"
              field="fee"
              type="number"
              value={currentFee}
              placeholder="Set fee..."
              onSave={handleInlineSave}
              onDraftChange={(val) => setLiveFeeDraft(val === null ? null : { field: 'fee', value: val })}
              className="mt-2"
            />
            <InlineEditField
              label="Fee (£ inc VAT)"
              labelRight={vatRateControl}
              field="totalIncVat"
              type="number"
              value={currentTotalIncVat}
              placeholder="Set fee inc VAT..."
              onSave={handleInlineSave}
              onDraftChange={(val) => setLiveFeeDraft(val === null ? null : { field: 'totalIncVat', value: val })}
              className="mt-2"
            />
          </div>

          <div>
            <InlineEditField
              label="Assigned Surveyor"
              field="surveyorId"
              value={job.surveyorId ?? ''}
              options={[
                { value: '', label: 'Unassigned' },
                ...surveyors.map((s) => ({ value: s.id, label: s.name })),
              ]}
              onSave={handleInlineSave}
            />
            <InlineEditField
              label="Second Surveyor (Optional)"
              field="secondarySurveyorId"
              value={job.secondarySurveyorId ?? ''}
              options={[
                { value: '', label: 'None' },
                ...surveyors.map((s) => ({ value: s.id, label: s.name })),
              ]}
              onSave={handleInlineSave}
              className="mt-2"
            />
            <InlineEditField
              label="Inspection Date"
              field="inspectionDate"
              type="date"
              value={job.inspectionDate ? new Date(job.inspectionDate).toISOString().slice(0, 10) : ''}
              onSave={handleInlineSave}
              className="mt-2"
            />
            {(['INSPECTED', 'DRAFTING', 'QA_REVIEW'].includes(String(job.stage || '').toUpperCase()) || job.reportDueDate) && (
              <div className="mt-2.5 pt-2 border-t border-slate-100">
                <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">
                  Report Due Date
                </label>
                <div className="flex items-center gap-1.5">
                  <input
                    type="date"
                    value={dueDateInput}
                    onChange={(e) => setDueDateInput(e.target.value)}
                    className="px-2 py-1 text-xs border border-slate-200 rounded-lg bg-slate-50 text-slate-800 font-semibold"
                  />
                  <button
                    type="button"
                    disabled={savingDueDate}
                    onClick={handleSaveDueDate}
                    className="px-2.5 py-1 bg-[#0B1F4D] hover:bg-[#162E6E] text-white text-[11px] font-bold rounded-lg disabled:opacity-50 cursor-pointer"
                  >
                    {savingDueDate ? 'Saving...' : 'Save'}
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* 12-Tab Workspace (Clean Horizontal Tabs + Quick-Jump Overview) */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="px-4 py-3 border-b border-blue-200/80 bg-[#EEF3FB] flex items-center flex-wrap gap-2">
          {TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setActiveTab(t.id)}
              className={`px-3 py-1.5 rounded-xl border text-xs sm:text-[13px] whitespace-nowrap transition-all cursor-pointer ${activeTab === t.id
                ? 'bg-[#0B1F4D] text-white border-[#0B1F4D] font-bold shadow-sm'
                : 'bg-white text-[#0B1F4D] border-slate-200/90 hover:bg-blue-50 hover:border-blue-300 font-semibold'
                }`}
            >
              {t.id === 'summary' ? 'Overview' : t.label}
            </button>
          ))}
        </div>

        {activeTab === 'summary' && (
          <div className="px-5 py-2 bg-white border-b border-slate-200/80 flex items-center gap-2 overflow-x-auto text-[11px]">
            <span className="font-bold uppercase tracking-wider text-slate-400 shrink-0">Jump to:</span>
            {[
              { id: 'jf-whats-next', label: "What's Next?" },
              { id: 'jf-contacts', label: 'Customer & Quote' },
              { id: 'jf-general', label: 'General Info' },
              { id: 'jf-property', label: 'Property & Access' },
              { id: 'jf-booking-notes', label: 'Booking Notes' },
            ].map((sec) => (
              <button
                key={sec.id}
                type="button"
                onClick={() => document.getElementById(sec.id)?.scrollIntoView({ behavior: 'smooth', block: 'start' })}
                className="px-2.5 py-1 rounded-full bg-slate-100 hover:bg-[#0B1F4D] text-slate-700 hover:text-white font-semibold transition-colors whitespace-nowrap cursor-pointer"
              >
                {sec.label}
              </button>
            ))}
          </div>
        )}

        <div className="p-5 sm:p-6 bg-slate-50/40">
          {/* 1. SUMMARY / OVERVIEW */}
          {activeTab === 'summary' && (
            <div className="space-y-4">
              {/* SurveyBooker-style Top Summary Banner */}
              <div className="bg-white rounded-xl border border-slate-200 p-4 flex flex-wrap items-start justify-between gap-4">
                <div className="space-y-1">
                  <h3 className="text-lg font-extrabold text-[#0B1F4D]">
                    {job.serviceType || 'Survey Instruction'} — {latestQuote ? `£${Number(latestQuote.totalAmount).toFixed(2)}` : 'Pending Quote'}
                  </h3>
                  <div className="text-xs text-slate-600"><span className="font-semibold text-slate-800">Main customer:</span> {job.clientName || '—'}</div>
                  <div className="text-xs text-slate-600"><span className="font-semibold text-slate-800">Job address:</span> {job.propertyAddress || '—'} {job.postcode ? `(${job.postcode})` : ''}</div>
                </div>
                <div className="text-xs text-right space-y-0.5 text-slate-600 font-mono">
                  <div><span className="text-slate-400">Job ID:</span> <strong className="text-slate-800">{job.id}</strong></div>
                  <div><span className="text-slate-400">Reference:</span> <strong className="text-slate-800">{job.reference || '—'}</strong></div>
                  <div><span className="text-slate-400">Source:</span> <strong className="text-slate-800">{job.lead?.source || 'DIRECT'}</strong></div>
                </div>
              </div>

              {/* What's Next? + Key statuses */}
              <div id="jf-whats-next" className="grid grid-cols-1 lg:grid-cols-12 gap-4">
                <div className="lg:col-span-7 bg-white rounded-xl border border-slate-200 overflow-hidden">
                  <div className="bg-[#DCE6F7] border-b border-blue-200/80 border-l-4 border-l-[#0B1F4D] text-[#0B1F4D] px-4 py-2.5 text-xs font-bold tracking-wide">What&apos;s Next?</div>
                  <div className="p-4 space-y-2.5 text-xs text-slate-700">
                    <div><span className="font-bold text-slate-900">Survey stage:</span> <span className="px-2 py-0.5 rounded bg-slate-100 font-semibold text-[#0B1F4D]">{job.stage || '—'}</span></div>
                    <p className="text-slate-600">Manage quote, terms, payment, surveyor allocation, and report delivery from the quick tabs.</p>
                    <div className="flex flex-wrap gap-2 pt-1">
                      <button type="button" onClick={() => setActiveTab('quote')} className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold cursor-pointer">Manage Quote</button>
                      <button type="button" onClick={() => setActiveTab('terms')} className="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold cursor-pointer">Terms</button>
                      <button type="button" onClick={() => setActiveTab('payments')} className="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold cursor-pointer">Payments</button>
                      <button type="button" onClick={() => setActiveTab('access')} className="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold cursor-pointer">Booking &amp; Access</button>
                    </div>
                  </div>
                </div>

                <div className="lg:col-span-5 bg-white rounded-xl border border-slate-200 overflow-hidden">
                  <div className="bg-[#DCE6F7] border-b border-blue-200/80 border-l-4 border-l-[#0B1F4D] text-[#0B1F4D] px-4 py-2.5 text-xs font-bold tracking-wide">Key statuses</div>
                  <div className="p-4 space-y-1.5 text-xs text-slate-700">
                    <div className="flex justify-between"><span className="text-slate-500">Latest Quote:</span><strong>{latestQuote ? `${latestQuote.reference} (£${Number(latestQuote.totalAmount).toFixed(2)})` : 'No quote yet'}</strong></div>
                    <div className="flex justify-between"><span className="text-slate-500">Terms:</span><strong>{latestTerm ? (latestTerm.signed ? 'Signed' : 'Sent / Pending') : 'Not Sent'}</strong></div>
                    <div className="flex justify-between"><span className="text-slate-500">Payment:</span><strong>{latestInvoice ? `${latestInvoice.status} (£${Number(latestInvoice.total).toFixed(2)})` : 'No Invoice'}</strong></div>
                    <div className="flex justify-between"><span className="text-slate-500">Documents:</span><strong>{(job.documents || []).length} files</strong></div>
                  </div>
                </div>
              </div>

              {/* Contacts + Quote */}
              <div id="jf-contacts" className="grid grid-cols-1 lg:grid-cols-12 gap-4">
                <div className="lg:col-span-6 bg-white rounded-xl border border-slate-200 overflow-hidden">
                  <div className="bg-[#DCE6F7] border-b border-blue-200/80 border-l-4 border-l-[#0B1F4D] text-[#0B1F4D] px-4 py-2.5 flex items-center justify-between">
                    <span className="text-xs font-bold tracking-wide">Contacts</span>
                    <button type="button" onClick={() => setActiveTab('contacts')} className="text-[11px] font-bold underline cursor-pointer">All contacts</button>
                  </div>
                  <div className="p-4 space-y-2.5">
                    <InlineEditField label="Client Name" field="clientName" value={job.clientName} onSave={handleInlineSave} />
                    <InlineEditField label="Client Email" field="clientEmail" type="email" value={job.clientEmail} onSave={handleInlineSave} />
                    <InlineEditField label="Client Phone" field="clientPhone" type="tel" value={job.clientPhone} onSave={handleInlineSave} />
                  </div>
                </div>

                <div className="lg:col-span-6 bg-white rounded-xl border border-slate-200 overflow-hidden">
                  <div className="bg-[#DCE6F7] border-b border-blue-200/80 border-l-4 border-l-[#0B1F4D] text-[#0B1F4D] px-4 py-2.5 flex items-center justify-between">
                    <span className="text-xs font-bold tracking-wide">Quote</span>
                    <button type="button" onClick={() => setActiveTab('quote')} className="text-[11px] font-bold underline cursor-pointer">Revisions ({(job.quotes || []).length})</button>
                  </div>
                  <div className="p-4 text-xs">
                    <table className="w-full text-left">
                      <thead>
                        <tr className="border-b border-slate-200 text-slate-500 text-[11px]">
                          <th className="pb-1.5 font-semibold">Item</th>
                          <th className="pb-1.5 font-semibold text-right">Amount</th>
                          <th className="pb-1.5 font-semibold text-right">VAT</th>
                          <th className="pb-1.5 font-semibold text-right">Total</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        <tr>
                          <td className="py-1.5 font-medium text-slate-800">{job.serviceType || 'Survey Fee'}</td>
                          <td className="py-1.5 text-right font-mono">{latestQuote ? `£${Number(latestQuote.baseFee || 0).toFixed(2)}` : '—'}</td>
                          <td className="py-1.5 text-right font-mono">{latestQuote ? `${Number(latestQuote.vatRate ?? 0)}%` : '—'}</td>
                          <td className="py-1.5 text-right font-mono">{latestQuote ? `£${Number(latestQuote.totalAmount || 0).toFixed(2)}` : '—'}</td>
                        </tr>
                        <tr className="bg-emerald-50/80 font-bold text-slate-900">
                          <td className="py-1.5 px-1">Total Quote</td>
                          <td className="py-1.5 text-right font-mono">{latestQuote ? `£${Number(latestQuote.netFee ?? latestQuote.baseFee ?? 0).toFixed(2)}` : '—'}</td>
                          <td className="py-1.5 text-right font-mono">{latestQuote ? `£${Number(latestQuote.vatAmount || 0).toFixed(2)}` : '—'}</td>
                          <td className="py-1.5 px-1 text-right font-mono">{latestQuote ? `£${Number(latestQuote.totalAmount || 0).toFixed(2)}` : '—'}</td>
                        </tr>
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>

              {/* Property details & Access */}
              <div id="jf-property" className="bg-white rounded-xl border border-slate-200 overflow-hidden">
                <div className="bg-[#DCE6F7] border-b border-blue-200/80 border-l-4 border-l-[#0B1F4D] text-[#0B1F4D] px-4 py-2.5 flex items-center justify-between">
                  <span className="text-xs font-bold tracking-wide">Property details</span>
                  <button type="button" onClick={() => setActiveTab('access')} className="text-[11px] font-bold underline cursor-pointer">Edit access</button>
                </div>
                <div className="p-4 grid grid-cols-1 md:grid-cols-3 gap-4 text-xs text-slate-700">
                  <div className="space-y-1.5">
                    <div className="font-bold text-slate-900">Address</div>
                    <div>{job.propertyAddress || '—'}</div>
                    <div><span className="font-semibold text-slate-900">Postcode:</span> <span className="font-mono">{job.postcode || '—'}</span></div>
                  </div>
                  <div className="space-y-1.5">
                    <div><span className="font-semibold text-slate-900">UPRN:</span> <span className="font-mono">{job.uprn || job.lead?.uprn || '—'}</span></div>
                    <div><span className="font-semibold text-slate-900">Property value:</span> {job.lead?.estimatedValue ? `£${Number(job.lead.estimatedValue).toLocaleString('en-GB')}` : '—'}</div>
                    <div><span className="font-semibold text-slate-900">Bedrooms (optional):</span> {job.bedrooms ?? job.lead?.bedrooms ?? job.lead?.sourceData?.bedrooms ?? '—'}</div>
                    <div><span className="font-semibold text-slate-900">Property Size:</span> {job.propertySize || job.lead?.propertySize || '—'}</div>
                    <div><span className="font-semibold text-slate-900">Property Type:</span> {job.lead?.propertyType || job.lead?.sourceData?.propertyType || '—'}</div>
                    <div><span className="font-semibold text-slate-900">Tenure:</span> {job.tenure || job.lead?.tenure || job.lead?.sourceData?.freeholdLeasehold || '—'}</div>
                    <div><span className="font-semibold text-slate-900">Listed Building:</span> {job.listedBuilding || job.lead?.listedBuilding || '—'}</div>
                    <div>
                      <span className="font-semibold text-slate-900">Property Link:</span>{' '}
                      {(job.propertyLink || job.lead?.propertyLink) ? (
                        <a
                          href={/^https?:\/\//i.test(job.propertyLink || job.lead?.propertyLink) ? (job.propertyLink || job.lead?.propertyLink) : `https://${job.propertyLink || job.lead?.propertyLink}`}
                          target="_blank"
                          rel="noreferrer"
                          className="font-semibold text-sky-700 hover:underline break-all"
                        >
                          {job.propertyLink || job.lead?.propertyLink}
                        </a>
                      ) : (
                        <span>—</span>
                      )}
                    </div>
                  </div>
                  <div className="space-y-1.5">
                    <div className="font-bold text-slate-900">Estate Agent / Access</div>
                    <div><span className="font-semibold text-slate-900">Agency:</span> {job.estateAgentCompanyName || '—'}</div>
                    <div><span className="font-semibold text-slate-900">Name:</span> {job.estateAgentName || '—'}</div>
                    <div><span className="font-semibold text-slate-900">Phone:</span> {job.estateAgentPhone || '—'}</div>
                    <div><span className="font-semibold text-slate-900">Email:</span> {job.estateAgentEmail || '—'}</div>
                  </div>
                </div>
              </div>

              {/* Concerns with Property */}
              <div id="jf-concerns-property" className="bg-white rounded-xl border border-slate-200 overflow-hidden">
                <div className="bg-[#DCE6F7] border-b border-blue-200/80 border-l-4 border-l-[#0B1F4D] text-[#0B1F4D] px-4 py-2.5 flex items-center justify-between">
                  <span className="text-xs font-bold tracking-wide">Concerns with Property</span>
                </div>
                <div className="p-4 text-xs text-slate-700 whitespace-pre-line">
                  {latestTerm?.customerOrderFieldsJson?.clientConcerns || job.specialInstructions || 'No property concerns recorded yet.'}
                </div>
              </div>

              {/* Booking Notes */}
              <div id="jf-booking-notes" className="bg-white rounded-xl border border-slate-200 overflow-hidden">
                <div className="bg-[#DCE6F7] border-b border-blue-200/80 border-l-4 border-l-[#0B1F4D] text-[#0B1F4D] px-4 py-2.5 flex items-center justify-between">
                  <span className="text-xs font-bold tracking-wide">Booking Notes</span>
                  <button type="button" onClick={() => setActiveTab('notes')} className="text-[11px] font-bold underline cursor-pointer">+ Add Note</button>
                </div>
                <div className="p-4 text-xs text-slate-700">
                  {accessNotes[0]?.content || internalNotes[0]?.content || job.accessNotes || 'No booking notes recorded yet.'}
                </div>
              </div>

              {/* General information */}
              <div id="jf-general" className="bg-white rounded-xl border border-slate-200 overflow-hidden">
                <div className="bg-[#DCE6F7] border-b border-blue-200/80 border-l-4 border-l-[#0B1F4D] text-[#0B1F4D] px-4 py-2.5 text-xs font-bold tracking-wide">General information</div>
                <div className="p-4 grid grid-cols-1 md:grid-cols-3 gap-4 text-xs text-slate-700">
                  <div className="space-y-1.5">
                    <div className="font-bold text-slate-900 mb-1">Key dates</div>
                    <div><span className="font-semibold text-slate-900">Created:</span> {new Date(job.createdAt).toLocaleDateString('en-GB')}</div>
                    <div><span className="font-semibold text-slate-900">Inspection:</span> {job.inspectionDate ? new Date(job.inspectionDate).toLocaleDateString('en-GB') : 'Not booked'} {job.inspectionTime ? `(${job.inspectionTime})` : ''}</div>
                    <div><span className="font-semibold text-slate-900">Report Due:</span> {job.reportDueDate ? new Date(job.reportDueDate).toLocaleDateString('en-GB') : '—'}</div>
                    <div><span className="font-semibold text-slate-900">QA Approved:</span> {job.qaApprovedAt ? new Date(job.qaApprovedAt).toLocaleDateString('en-GB') : 'Pending'}</div>
                  </div>
                  <div className="space-y-1.5">
                    <div className="font-bold text-slate-900 mb-1">Lead source</div>
                    <div><span className="font-semibold text-slate-900">Source:</span> {job.lead?.source || 'DIRECT'}</div>
                    <div><span className="font-semibold text-slate-900">Lead Ref:</span> <span className="font-mono">{job.lead?.reference || '—'}</span></div>
                  </div>
                  <div className="space-y-1.5">
                    <div className="font-bold text-slate-900 mb-1">Other details</div>
                    <div><span className="font-semibold text-slate-900">Assigned Surveyor:</span> {job.surveyor?.name || 'Unassigned'}</div>
                    <div><span className="font-semibold text-slate-900">Client Type:</span> {job.clientType || 'INDIVIDUAL'}</div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* 2. QUOTE */}
          {activeTab === 'quote' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-4 p-4 rounded-xl bg-slate-50 border border-slate-200">
                <div>
                  <h3 className="text-sm font-bold text-[#0B1F4D]">Quotation & Fee Revisions</h3>
                  <p className="text-xs text-slate-500">
                    Editing the base fee on an issued quote creates a new revision without altering paid invoices.
                  </p>
                </div>
                <div className="flex flex-wrap items-start gap-4">
                  <div className="w-44">
                    <InlineEditField
                      label="Base Fee (£ ex VAT)"
                      field="fee"
                      type="number"
                      value={currentFee}
                      onSave={handleInlineSave}
                      onDraftChange={(val) => setLiveFeeDraft(val === null ? null : { field: 'fee', value: val })}
                    />
                  </div>
                  <div className="w-48">
                    <InlineEditField
                      label="Fee (£ inc VAT)"
                      labelRight={vatRateControl}
                      field="totalIncVat"
                      type="number"
                      value={currentTotalIncVat}
                      placeholder="Set fee inc VAT..."
                      onSave={handleInlineSave}
                      onDraftChange={(val) => setLiveFeeDraft(val === null ? null : { field: 'totalIncVat', value: val })}
                    />
                  </div>
                </div>
              </div>
              {job.quotes?.length ? (
                <div className="divide-y divide-slate-200 border border-slate-200 rounded-xl overflow-hidden">
                  {job.quotes.map((q) => (
                    <div key={q.id} className="p-4 flex flex-wrap items-center justify-between gap-3 bg-white">
                      <div>
                        <div className="font-mono text-sm font-bold text-[#0B1F4D]">{q.reference}</div>
                        <div className="text-xs text-slate-500">
                          Base £{Number(q.baseFee).toFixed(2)} + VAT £{Number(q.vatAmount).toFixed(2)} ={' '}
                          <strong>£{Number(q.totalAmount).toFixed(2)}</strong>
                        </div>
                      </div>
                      <StatusPill status={q.status} />
                    </div>
                  ))}
                </div>
              ) : (
                <div className="text-sm text-slate-500">No quotations recorded for this job yet.</div>
              )}
            </div>
          )}

          {/* 3. TERMS */}
          {activeTab === 'terms' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="text-sm font-bold text-[#0B1F4D] flex items-center gap-2">
                    <FileSignature className="w-4 h-4 text-[#2563EB]" /> Terms of Engagement
                  </h3>
                  <p className="text-xs text-slate-500">
                    Current status: <strong>{latestTerm ? (latestTerm.signed ? 'Signed' : 'Pending Customer Signature') : 'Not Sent'}</strong>
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setSendTermsOpen(true)}
                  className="px-4 py-2 rounded-xl bg-[#0B1F4D] text-white text-xs font-bold hover:bg-[#142e6e] cursor-pointer"
                >
                  {latestTerm ? 'Re-send Terms to Sign' : 'Send Terms to Sign'}
                </button>
              </div>
              {(job.terms || []).map((t) => (
                <div key={t.id} className="p-4 rounded-xl border border-slate-200 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="font-semibold text-sm text-[#0B1F4D]">{t.documentTitle}</div>
                    <div className="text-xs text-slate-500 font-mono">{t.reference}</div>
                    {t.signedAt && (
                      <div className="text-xs text-emerald-700 mt-1">
                        Signed on {new Date(t.signedAt).toLocaleString('en-GB')}
                      </div>
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    <StatusPill status={t.signed ? 'SIGNED' : 'PENDING'} />
                    {t.signed && (
                      <button
                        type="button"
                        onClick={async () => {
                          try {
                            if (t.id) {
                              await downloadProtectedFile(
                                `/customer/terms-to-sign/${t.id}/pdf`,
                                `Signed_Terms_${job.reference || t.reference || t.id}.pdf`
                              );
                              return;
                            }
                            const signedDoc = (job.documents || []).find((d) => d.type === 'SIGNED_TERMS');
                            if (signedDoc) {
                              await downloadProtectedFile(`/documents/${signedDoc.id}/download`, signedDoc.originalName);
                            } else {
                              addToast({ type: 'info', title: 'Terms PDF', message: 'Signed terms PDF is not available yet.' });
                            }
                          } catch (err) {
                            addToast({ type: 'error', title: 'Download Failed', message: err?.message || 'Could not download signed Terms PDF.' });
                          }
                        }}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-bold text-[#0B1F4D] hover:bg-slate-50 cursor-pointer"
                      >
                        <Download className="w-3.5 h-3.5" /> Signed PDF
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* 4. PAYMENTS */}
          {activeTab === 'payments' && (
            <div className="space-y-6">
              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() => handlePaymentEmail(false)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#0B1F4D] text-white text-xs font-bold hover:bg-[#142e6e] cursor-pointer"
                >
                  <Send className="w-3.5 h-3.5" /> Send Invoice / Payment Request
                </button>
                <button
                  type="button"
                  onClick={() => handlePaymentEmail(true)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-slate-300 text-[#0B1F4D] text-xs font-bold hover:bg-slate-50 cursor-pointer"
                >
                  <Mail className="w-3.5 h-3.5" /> Send Payment Reminder
                </button>
              </div>

              {/* Invoices List */}
              <div className="space-y-3">
                <h4 className="px-3.5 py-2 bg-[#DCE6F7] border-b border-blue-200/80 border-l-4 border-l-[#0B1F4D] rounded-r-lg text-[15px] font-black tracking-wide text-[#0B1F4D]">Invoices</h4>
                {(job.invoices || []).length === 0 ? (
                  <p className="text-sm text-slate-500">No invoices created yet.</p>
                ) : (
                  job.invoices.map((inv) => (
                    <div key={inv.id} className="p-4 rounded-xl border border-slate-200 space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div>
                          <div className="font-mono text-sm font-bold text-[#0B1F4D]">{inv.invoiceNumber}</div>
                          <div className="text-xs text-slate-500">
                            Total: <strong>£{Number(inv.total).toFixed(2)}</strong> • Ref:{' '}
                            <span className="font-mono">{inv.bacsReference || job.reference}</span>
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          <StatusPill status={inv.status} />
                          {inv.status !== 'PAID' && (
                            <button
                              type="button"
                              onClick={() => handleVerifyPaid(inv.id)}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-bold hover:bg-emerald-700 cursor-pointer"
                            >
                              <CheckCircle2 className="w-3.5 h-3.5" /> Verify and Mark Paid
                            </button>
                          )}
                        </div>
                      </div>
                      {inv.payments?.length > 0 && (
                        <div className="pt-2 border-t border-slate-100 space-y-1">
                          {inv.payments.map((p) => (
                            <div key={p.id} className="text-xs text-slate-600 flex justify-between">
                              <span>
                                {new Date(p.date).toLocaleDateString('en-GB')} — {p.method} ({p.reference || 'N/A'})
                              </span>
                              <span className="font-bold">£{Number(p.amount).toFixed(2)}</span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  ))
                )}
              </div>

              {/* Manual Payment Form */}
              <form onSubmit={handleAddManualPayment} className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
                <h4 className="text-xs font-bold uppercase tracking-wider text-[#0B1F4D] flex items-center gap-1.5">
                  <CreditCard className="w-4 h-4 text-[#2563EB]" /> Add Manual Payment
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                  <input
                    type="number"
                    step="0.01"
                    placeholder="Amount (£)"
                    value={payAmount}
                    onChange={(e) => setPayAmount(e.target.value)}
                    className="px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                    required
                  />
                  <select
                    value={payMethod}
                    onChange={(e) => setPayMethod(e.target.value)}
                    className="px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                  >
                    <option value="BACS_TRANSFER">BACS Transfer</option>
                    <option value="CARD_MANUAL">Card (Manual)</option>
                    <option value="CHEQUE">Cheque</option>
                    <option value="CASH">Cash</option>
                  </select>
                  <input
                    type="text"
                    placeholder="Reference"
                    value={payRef}
                    onChange={(e) => setPayRef(e.target.value)}
                    className="px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                  />
                  <button
                    type="submit"
                    disabled={savingPayment}
                    className="px-4 py-2 rounded-lg bg-[#2563EB] text-white text-xs font-bold hover:bg-blue-700 cursor-pointer disabled:opacity-50"
                  >
                    {savingPayment ? 'Saving...' : 'Add Payment'}
                  </button>
                </div>
              </form>
            </div>
          )}

          {/* 5. APPOINTMENT & ACCESS (STAFF/SURVEYOR ONLY) */}
          {activeTab === 'access' && (
            <div className="space-y-6">
              <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900 font-medium flex items-center gap-2">
                <Key className="w-4 h-4 shrink-0" />
                Access, keyholder, estate agent, and parking details are visible to Surveyor & Admin only (never exposed to customers).
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                <div className="p-4 rounded-xl border border-slate-200 space-y-3 overflow-hidden">
                  <h4 className="-mx-4 -mt-4 mb-3 px-4 py-2.5 bg-[#DCE6F7] border-b border-blue-200/80 border-l-4 border-l-[#0B1F4D] text-[15px] font-black tracking-wide text-[#0B1F4D]">Inspection Schedule</h4>
                  <InlineEditField
                    label="Inspection Date"
                    field="inspectionDate"
                    type="date"
                    value={job.inspectionDate ? new Date(job.inspectionDate).toISOString().slice(0, 10) : ''}
                    onSave={handleInlineSave}
                  />
                  <InlineEditField
                    label="Inspection Time"
                    field="inspectionTime"
                    value={job.inspectionTime}
                    placeholder="e.g. 10:00 AM - 12:30 PM"
                    onSave={handleInlineSave}
                  />
                  <InlineEditField
                    label="Assigned Surveyor"
                    field="surveyorId"
                    value={job.surveyorId ?? ''}
                    options={[{ value: '', label: 'Unassigned' }, ...surveyors.map((s) => ({ value: s.id, label: s.name }))]}
                    onSave={handleInlineSave}
                  />
                </div>

                <div className="p-4 rounded-xl border border-slate-200 space-y-3 overflow-hidden">
                  <h4 className="-mx-4 -mt-4 mb-3 px-4 py-2.5 bg-[#DCE6F7] border-b border-blue-200/80 border-l-4 border-l-[#0B1F4D] text-[15px] font-black tracking-wide text-[#0B1F4D]">Keyholder & Access</h4>
                  <InlineEditField
                    label="Access Arrangement"
                    field="accessArrangement"
                    value={job.accessArrangement ?? ''}
                    options={ACCESS_ARRANGEMENTS}
                    onSave={handleInlineSave}
                  />
                  <InlineEditField label="Keyholder Name" field="keyholderName" value={job.keyholderName} onSave={handleInlineSave} />
                  <InlineEditField label="Keyholder Phone" field="keyholderPhone" value={job.keyholderPhone} onSave={handleInlineSave} />
                  <InlineEditField label="Keyholder Email" field="keyholderEmail" value={job.keyholderEmail} onSave={handleInlineSave} />
                </div>

                <div className="p-4 rounded-xl border border-slate-200 space-y-3 overflow-hidden">
                  <h4 className="-mx-4 -mt-4 mb-3 px-4 py-2.5 bg-[#DCE6F7] border-b border-blue-200/80 border-l-4 border-l-[#0B1F4D] text-[15px] font-black tracking-wide text-[#0B1F4D] flex items-center gap-1.5">
                    <Building2 className="w-4 h-4" /> Agency & Parking
                  </h4>
                  <InlineEditField
                    label="Name"
                    field="estateAgentName"
                    value={job.estateAgentName}
                    placeholder="Enter agent name..."
                    onSave={handleInlineSave}
                  />
                  <InlineEditField
                    label="Number"
                    field="estateAgentPhone"
                    value={job.estateAgentPhone}
                    placeholder="Enter agent phone..."
                    onSave={handleInlineSave}
                  />
                  <InlineEditField
                    label="Address"
                    field="keyCollectionDetails"
                    type="textarea"
                    value={job.keyCollectionDetails}
                    placeholder="Enter address..."
                    onSave={handleInlineSave}
                  />
                  <InlineEditField
                    label="Additional Notes"
                    field="accessInstructions"
                    type="textarea"
                    value={job.accessInstructions}
                    placeholder="Enter additional notes..."
                    onSave={handleInlineSave}
                  />
                </div>
              </div>
            </div>
          )}

          {/* 6. CONTACTS */}
          {activeTab === 'contacts' && (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
              <div className="p-4 rounded-xl border border-slate-200 space-y-3 overflow-hidden">
                <h4 className="-mx-4 -mt-4 mb-3 px-4 py-2.5 bg-[#DCE6F7] border-b border-blue-200/80 border-l-4 border-l-[#0B1F4D] text-[15px] font-black tracking-wide text-[#0B1F4D]">Client</h4>
                <InlineEditField
                  label="Linked CRM Contact"
                  field="contactId"
                  value={job.contactId ?? ''}
                  options={[
                    { value: '', label: 'Select CRM Contact...' },
                    ...contacts.map((c) => ({ value: c.id, label: `${c.name}${c.email ? ` (${c.email})` : ''}` })),
                  ]}
                  onSave={handleInlineSave}
                />
                <InlineEditField label="Name" field="clientName" value={job.clientName} onSave={handleInlineSave} />
                <InlineEditField label="Email" field="clientEmail" type="email" value={job.clientEmail} onSave={handleInlineSave} />
                <InlineEditField label="Phone" field="clientPhone" type="tel" value={job.clientPhone} onSave={handleInlineSave} />
              </div>

              <div className="p-4 rounded-xl border border-slate-200 space-y-3 overflow-hidden">
                <h4 className="-mx-4 -mt-4 mb-3 px-4 py-2.5 bg-[#DCE6F7] border-b border-blue-200/80 border-l-4 border-l-[#0B1F4D] text-[15px] font-black tracking-wide text-[#0B1F4D]">Estate Agent / Agency</h4>
                <InlineEditField
                  label="Agent Company Name"
                  field="estateAgentCompanyName"
                  value={
                    job.estateAgentCompanyName ||
                    (job.agentCompany
                      ? (job.agentCompany.branchName ? `${job.agentCompany.name} (${job.agentCompany.branchName})` : job.agentCompany.name)
                      : (job.company ? (job.company.branchName ? `${job.company.name} (${job.company.branchName})` : job.company.name) : ''))
                  }
                  listId="job-agency-company-suggestions"
                  placeholder="Enter agent company name..."
                  onSave={handleInlineSave}
                />
                <InlineEditField label="Agent Name" field="estateAgentName" value={job.estateAgentName} onSave={handleInlineSave} />
                <InlineEditField label="Agent Phone" field="estateAgentPhone" value={job.estateAgentPhone} onSave={handleInlineSave} />
                <InlineEditField label="Agent Email" field="estateAgentEmail" value={job.estateAgentEmail} onSave={handleInlineSave} />
                <datalist id="job-agency-company-suggestions">
                  {companies.map((c) => (
                    <option key={c.id} value={c.branchName ? `${c.name} (${c.branchName})` : c.name} />
                  ))}
                </datalist>
              </div>

              <div className="p-4 rounded-xl border border-slate-200 space-y-3 overflow-hidden">
                <h4 className="-mx-4 -mt-4 mb-3 px-4 py-2.5 bg-[#DCE6F7] border-b border-blue-200/80 border-l-4 border-l-[#0B1F4D] text-[15px] font-black tracking-wide text-[#0B1F4D]">Vendor / Keyholder</h4>
                <InlineEditField label="Vendor Name" field="vendorName" value={job.vendorName} onSave={handleInlineSave} />
                <InlineEditField label="Vendor Phone" field="vendorPhone" value={job.vendorPhone} onSave={handleInlineSave} />
                <InlineEditField label="Keyholder Name" field="keyholderName" value={job.keyholderName} onSave={handleInlineSave} />
              </div>
            </div>
          )}

          {/* 7. NOTES (STAFF ONLY) */}
          {activeTab === 'notes' && (
            <div className="space-y-6">
              <form onSubmit={handleAddNote} className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
                <div className="flex flex-wrap items-center gap-3">
                  <StickyNote className="w-4 h-4 text-[#2563EB]" />
                  <span className="text-xs font-bold uppercase tracking-wider text-[#0B1F4D]">Add Staff-Only Note</span>
                  <select
                    value={noteType}
                    onChange={(e) => setNoteType(e.target.value)}
                    className="px-2.5 py-1 text-xs border border-slate-300 rounded-lg bg-white font-semibold"
                  >
                    <option value="INTERNAL">Internal Note (Admin/Staff only)</option>
                    <option value="ACCESS">Client Keys / Access Note (Surveyor/Admin only)</option>
                  </select>
                </div>
                <textarea
                  rows={3}
                  value={noteContent}
                  onChange={(e) => setNoteContent(e.target.value)}
                  placeholder="Write note (never visible to customers)..."
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                  required
                />
                <button
                  type="submit"
                  disabled={savingNote}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#0B1F4D] text-white text-xs font-bold hover:bg-[#142e6e] cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" /> {savingNote ? 'Saving...' : 'Add Note'}
                </button>
              </form>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="space-y-3">
                  <h4 className="px-3.5 py-2 bg-[#DCE6F7] border-b border-blue-200/80 border-l-4 border-l-[#0B1F4D] rounded-r-lg text-[15px] font-black tracking-wide text-[#0B1F4D]">Internal Notes ({internalNotes.length})</h4>
                  {internalNotes.length === 0 ? (
                    <p className="text-sm text-slate-400">No internal notes yet.</p>
                  ) : (
                    internalNotes.map((n) => (
                      <div key={n.id} className="p-3.5 rounded-xl border border-slate-200 bg-white">
                        <div className="text-xs text-slate-400 flex items-center justify-between gap-2 mb-1.5">
                          <span className="font-bold text-[#0B1F4D]">{n.authorName}</span>
                          <div className="flex items-center gap-2">
                            <span>{new Date(n.createdAt).toLocaleString('en-GB')}</span>
                            <button
                              type="button"
                              onClick={() => {
                                setEditingNoteId(n.id);
                                setEditingNoteText(n.content);
                              }}
                              className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-slate-100 hover:bg-blue-50 text-slate-700 hover:text-blue-700 font-semibold cursor-pointer"
                            >
                              <Edit3 className="w-3 h-3" /> Edit
                            </button>
                          </div>
                        </div>
                        {editingNoteId === n.id ? (
                          <div className="space-y-2 mt-2">
                            <textarea
                              rows={3}
                              value={editingNoteText}
                              onChange={(e) => setEditingNoteText(e.target.value)}
                              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                            />
                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                disabled={savingNoteEdit}
                                onClick={() => handleSaveNoteEdit(n.id)}
                                className="px-3 py-1 rounded-lg bg-[#0B1F4D] text-white text-xs font-bold cursor-pointer disabled:opacity-50"
                              >
                                {savingNoteEdit ? 'Saving...' : 'Save'}
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingNoteId(null);
                                  setEditingNoteText('');
                                }}
                                className="px-3 py-1 rounded-lg bg-slate-200 text-slate-700 text-xs font-bold cursor-pointer"
                              >
                                Cancel
                              </button>
                            </div>
                          </div>
                        ) : (
                          <p className="text-sm text-slate-700 whitespace-pre-wrap">{n.content}</p>
                        )}
                      </div>
                    ))
                  )}
                </div>

                <div className="space-y-3">
                  <h4 className="px-3.5 py-2 bg-[#DCE6F7] border-b border-blue-200/80 border-l-4 border-l-[#0B1F4D] rounded-r-lg text-[15px] font-black tracking-wide text-[#0B1F4D]">Client Keys / Access Notes ({accessNotes.length})</h4>
                  <InlineEditField
                    label="Primary Keys / Access Summary"
                    field="clientAccessNote"
                    type="textarea"
                    value={job.clientAccessNote}
                    onSave={handleInlineSave}
                  />
                  {accessNotes.map((n) => (
                    <div key={n.id} className="p-3.5 rounded-xl border border-amber-200 bg-amber-50/40">
                      <div className="text-xs text-slate-400 flex items-center justify-between gap-2 mb-1.5">
                        <span className="font-bold text-[#0B1F4D]">{n.authorName}</span>
                        <div className="flex items-center gap-2">
                          <span>{new Date(n.createdAt).toLocaleString('en-GB')}</span>
                          <button
                            type="button"
                            onClick={() => {
                              setEditingNoteId(n.id);
                              setEditingNoteText(n.content);
                            }}
                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-white hover:bg-blue-50 text-slate-700 hover:text-blue-700 font-semibold border border-amber-200 cursor-pointer"
                          >
                            <Edit3 className="w-3 h-3" /> Edit
                          </button>
                        </div>
                      </div>
                      {editingNoteId === n.id ? (
                        <div className="space-y-2 mt-2">
                          <textarea
                            rows={3}
                            value={editingNoteText}
                            onChange={(e) => setEditingNoteText(e.target.value)}
                            className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                          />
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              disabled={savingNoteEdit}
                              onClick={() => handleSaveNoteEdit(n.id)}
                              className="px-3 py-1 rounded-lg bg-[#0B1F4D] text-white text-xs font-bold cursor-pointer disabled:opacity-50"
                            >
                              {savingNoteEdit ? 'Saving...' : 'Save'}
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setEditingNoteId(null);
                                setEditingNoteText('');
                              }}
                              className="px-3 py-1 rounded-lg bg-slate-200 text-slate-700 text-xs font-bold cursor-pointer"
                            >
                              Cancel
                            </button>
                          </div>
                        </div>
                      ) : (
                        <p className="text-sm text-slate-700 whitespace-pre-wrap">{n.content}</p>
                      )}
                    </div>
                  ))}
                </div>
              </div>

              {/* Separated Client / Activity Notes & Call Logs */}
              <div className="space-y-4 pt-4 border-t border-slate-200">
                {job.lead?.notes && (
                  <div className="p-3.5 rounded-xl border border-slate-200 bg-slate-50/70">
                    <div className="text-xs text-slate-500 font-bold mb-1">Lead Enquiry Note</div>
                    <p className="text-sm text-slate-700 whitespace-pre-wrap">{job.lead.notes}</p>
                  </div>
                )}

                <div className="space-y-3">
                  <h4 className="px-3.5 py-2 bg-[#DCE6F7] border-b border-blue-200/80 border-l-4 border-l-[#0B1F4D] rounded-r-lg text-[15px] font-black tracking-wide text-[#0B1F4D]">
                    Call Logs ({(job.callLogs || []).length})
                  </h4>
                  {(job.callLogs || []).length === 0 ? (
                    <p className="text-sm text-slate-400">No call logs recorded yet.</p>
                  ) : (
                    (job.callLogs || []).map((c) => (
                      <div key={c.id} className="p-3.5 rounded-xl border border-blue-200 bg-blue-50/30">
                        <div className="text-xs text-slate-400 flex items-center justify-between gap-2 mb-1">
                          <span className="font-bold text-[#0B1F4D]">{c.direction || 'Call'} • {c.staffMember || c.loggedBy || 'Staff'}</span>
                          <span>{c.callTime ? new Date(c.callTime).toLocaleString('en-GB') : ''}</span>
                        </div>
                        <p className="text-sm text-slate-700 whitespace-pre-wrap">{c.summary || c.notes || ''}</p>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          )}

          {/* 8. DOCUMENTS */}
          {activeTab === 'documents' && (
            <div className="space-y-6">
              <form onSubmit={handleUploadDocument} className="p-4 rounded-xl bg-slate-50 border border-slate-200 flex flex-wrap items-end gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-1">Document Type</label>
                  <select
                    value={docType}
                    onChange={(e) => setDocType(e.target.value)}
                    className="px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                  >
                    {DOC_TYPES.map((dt) => (
                      <option key={dt.value} value={dt.value}>
                        {dt.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="flex-1 min-w-[200px]">
                  <label className="block text-xs font-bold text-slate-600 mb-1">File</label>
                  <input
                    type="file"
                    onChange={(e) => setDocFile(e.target.files?.[0] || null)}
                    className="w-full text-sm"
                  />
                </div>
                <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 py-2">
                  <input
                    type="checkbox"
                    checked={docVisible}
                    onChange={(e) => setDocVisible(e.target.checked)}
                  />
                  Visible to customer
                </label>
                <button
                  type="submit"
                  disabled={uploadingDoc}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#0B1F4D] text-white text-xs font-bold hover:bg-[#142e6e] cursor-pointer"
                >
                  <Upload className="w-3.5 h-3.5" /> {uploadingDoc ? 'Uploading...' : 'Upload Document'}
                </button>
              </form>

              {(job.documents || []).length === 0 ? (
                <p className="text-sm text-slate-500">No documents uploaded for this job yet.</p>
              ) : (
                <div className="divide-y divide-slate-200 border border-slate-200 rounded-xl overflow-hidden">
                  {job.documents.map((doc) => (
                    <div key={doc.id} className="p-3.5 flex flex-wrap items-center justify-between gap-3 bg-white">
                      <div className="flex items-center gap-3">
                        <FileText className="w-4 h-4 text-[#2563EB]" />
                        <div>
                          <div className="text-sm font-semibold text-[#0B1F4D]">{doc.originalName}</div>
                          <div className="text-xs text-slate-500">
                            {doc.type} • {doc.visibleToCustomer ? 'Visible to customer' : 'Internal only'} •{' '}
                            {new Date(doc.createdAt).toLocaleString('en-GB')}
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => downloadProtectedFile(`/documents/${doc.id}/download`, doc.originalName)}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-bold text-[#0B1F4D] hover:bg-slate-50 cursor-pointer select-none touch-manipulation"
                        >
                          <Download className="w-3.5 h-3.5" /> Download
                        </button>
                        <button
                          type="button"
                          onClick={() => setPendingDeleteDoc(doc)}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-rose-200 bg-rose-50 text-xs font-bold text-rose-700 hover:bg-rose-100 cursor-pointer select-none touch-manipulation"
                        >
                          <Trash2 className="w-3.5 h-3.5" /> Delete
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* 9. EMAILS (P40) */}
          {activeTab === 'emails' && (
            <div className="space-y-4">
              {!emailTrackingInfo.openTrackingAvailable && (
                <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900">
                  Active provider is <strong>SMTP</strong>: open tracking unavailable (SENT/FAILED statuses only).
                </div>
              )}
              {emails.length === 0 ? (
                <div className="p-8 text-center border border-dashed border-slate-300 rounded-xl bg-slate-50/50">
                  <Mail className="w-8 h-8 text-slate-400 mx-auto mb-2" />
                  <h3 className="text-sm font-bold text-[#0B1F4D]">No Emails Sent Yet</h3>
                  <p className="text-xs text-slate-500 mt-1">
                    Outgoing emails for this job or linked lead will appear here with delivery/open status.
                  </p>
                </div>
              ) : (
                <div className="divide-y divide-slate-200 border border-slate-200 rounded-xl overflow-hidden">
                  {emails.map((em) => (
                    <div key={em.id} className="p-4 flex flex-wrap items-center justify-between gap-3 bg-white">
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono text-[11px] px-2 py-0.5 rounded bg-slate-100 text-slate-700 font-bold">
                            {em.templateKey}
                          </span>
                          <StatusPill status={em.status} />
                          <span className="text-xs text-slate-500">{em.recipientEmail}</span>
                        </div>
                        <div className="text-sm font-bold text-[#0B1F4D]">{em.subject || '(No subject)'}</div>
                        <div className="text-[11px] text-slate-500 flex flex-wrap gap-3">
                          <span>Sent: {new Date(em.sentAt).toLocaleString('en-GB')}</span>
                          {em.deliveredAt && <span>Delivered: {new Date(em.deliveredAt).toLocaleString('en-GB')}</span>}
                          {em.openedAt && <span>Opened: {new Date(em.openedAt).toLocaleString('en-GB')}</span>}
                          {em.clickedAt && <span>Clicked: {new Date(em.clickedAt).toLocaleString('en-GB')}</span>}
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        {em.htmlBody && (
                          <button
                            type="button"
                            onClick={() => setPreviewEmail(em)}
                            className="px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-bold text-[#0B1F4D] hover:bg-slate-50 cursor-pointer"
                          >
                            View Content
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={async () => {
                            try {
                              await api.post(`/settings/email-logs/${em.id}/resend`, {});
                              addToast({ type: 'success', title: 'Email Resent', message: 'Email resend processed' });
                              await loadJobFile();
                            } catch (err) {
                              addToast({ type: 'error', title: 'Error', message: err?.message || 'Resend failed' });
                            }
                          }}
                          className="px-3 py-1.5 rounded-lg bg-[#0B1F4D] text-white text-xs font-bold hover:bg-[#142e6e] cursor-pointer"
                        >
                          Resend
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {previewEmail && (
                <div className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4">
                  <div className="bg-white rounded-2xl max-w-2xl w-full p-6 space-y-4 max-h-[85vh] overflow-y-auto">
                    <div className="flex items-center justify-between">
                      <h4 className="text-sm font-extrabold text-[#0B1F4D]">{previewEmail.subject}</h4>
                      <button
                        type="button"
                        onClick={() => setPreviewEmail(null)}
                        className="text-xs font-bold text-slate-500 hover:text-slate-800 cursor-pointer"
                      >
                        Close
                      </button>
                    </div>
                    <div
                      className="border border-slate-200 rounded-xl p-4 text-sm"
                      dangerouslySetInnerHTML={{ __html: previewEmail.htmlBody }}
                    />
                  </div>
                </div>
              )}
            </div>
          )}

          {/* 10. MESSAGES */}
          {activeTab === 'messages' && (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h4 className="px-3.5 py-2 bg-[#DCE6F7] border-b border-blue-200/80 border-l-4 border-l-[#0B1F4D] rounded-r-lg text-[15px] font-black tracking-wide text-[#0B1F4D] flex items-center gap-1.5">
                  <MessageSquare className="w-4 h-4" /> Portal Messages ({allMessages.length})
                </h4>
                <button
                  type="button"
                  onClick={() => navigate('/admin/messages')}
                  className="text-xs font-bold text-[#2563EB] hover:underline cursor-pointer"
                >
                  Open Admin Inbox →
                </button>
              </div>
              {allMessages.length === 0 ? (
                <p className="text-sm text-slate-500">No portal messages for this job yet.</p>
              ) : (
                allMessages.map((m) => (
                  <div key={m.id} className="p-3.5 rounded-xl border border-slate-200">
                    <div className="text-xs text-slate-400 flex justify-between mb-1">
                      <span className="font-bold text-[#0B1F4D]">
                        {m.senderName} ({m.role})
                      </span>
                      <span>{new Date(m.createdAt).toLocaleString('en-GB')}</span>
                    </div>
                    <p className="text-sm text-slate-700">{m.content}</p>
                  </div>
                ))
              )}
            </div>
          )}

          {/* 11. COMPLAINTS / CALL LOG */}
          {activeTab === 'complaints' && (
            <div className="space-y-4">
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setClientModalTab('calls');
                    setClientModalOpen(true);
                  }}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-100 text-xs font-bold text-[#0B1F4D] hover:bg-slate-200 cursor-pointer"
                >
                  <PhoneCall className="w-3.5 h-3.5" /> Log Call / View Client File
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setClientModalTab('complaints');
                    setClientModalOpen(true);
                  }}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-rose-50 text-xs font-bold text-rose-800 hover:bg-rose-100 cursor-pointer"
                >
                  <ShieldAlert className="w-3.5 h-3.5" /> Log Complaint
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <h4 className="px-3.5 py-2 bg-[#DCE6F7] border-b border-blue-200/80 border-l-4 border-l-[#0B1F4D] rounded-r-lg text-[15px] font-black tracking-wide text-[#0B1F4D]">Call Logs ({job.callLogs?.length || 0})</h4>
                  {(job.callLogs || []).map((c) => (
                    <div key={c.id} className="p-3 rounded-xl border border-slate-200 text-xs">
                      <div className="font-bold text-[#0B1F4D]">
                        {c.callerName} • {new Date(c.callTime).toLocaleString('en-GB')}
                      </div>
                      <p className="text-slate-600 mt-1">{c.summary}</p>
                    </div>
                  ))}
                </div>

                <div className="space-y-2">
                  <h4 className="px-3.5 py-2 bg-[#DCE6F7] border-b border-blue-200/80 border-l-4 border-l-[#0B1F4D] rounded-r-lg text-[15px] font-black tracking-wide text-[#0B1F4D]">Complaints ({job.complaints?.length || 0})</h4>
                  {(job.complaints || []).map((cmp) => (
                    <div key={cmp.id} className="p-3 rounded-xl border border-rose-200 bg-rose-50/30 text-xs">
                      <div className="flex justify-between font-bold text-rose-900">
                        <span>{cmp.title}</span>
                        <span>{cmp.status}</span>
                      </div>
                      <p className="text-slate-700 mt-1">{cmp.description}</p>
                    </div>
                  ))}
                </div>
              </div>

              {/* Separated Client / Activity Notes & Call Logs */}
              <div className="space-y-4 pt-4 border-t border-slate-200">
                {job.lead?.notes && (
                  <div className="p-3.5 rounded-xl border border-slate-200 bg-slate-50/70">
                    <div className="text-xs text-slate-500 font-bold mb-1">Lead Enquiry Note</div>
                    <p className="text-sm text-slate-700 whitespace-pre-wrap">{job.lead.notes}</p>
                  </div>
                )}

                <div className="space-y-3">
                  <h4 className="px-3.5 py-2 bg-[#DCE6F7] border-b border-blue-200/80 border-l-4 border-l-[#0B1F4D] rounded-r-lg text-[15px] font-black tracking-wide text-[#0B1F4D]">
                    Call Logs ({(job.callLogs || []).length})
                  </h4>
                  {(job.callLogs || []).length === 0 ? (
                    <p className="text-sm text-slate-400">No call logs recorded yet.</p>
                  ) : (
                    (job.callLogs || []).map((c) => (
                      <div key={c.id} className="p-3.5 rounded-xl border border-blue-200 bg-blue-50/30">
                        <div className="text-xs text-slate-400 flex items-center justify-between gap-2 mb-1">
                          <span className="font-bold text-[#0B1F4D]">{c.direction || 'Call'} • {c.staffMember || c.loggedBy || 'Staff'}</span>
                          <span>{c.callTime ? new Date(c.callTime).toLocaleString('en-GB') : ''}</span>
                        </div>
                        <p className="text-sm text-slate-700 whitespace-pre-wrap">{c.summary || c.notes || ''}</p>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          )}

          {/* 12. UNIFIED ACTIVITY TIMELINE */}
          {activeTab === 'timeline' && (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h4 className="px-3.5 py-2 bg-[#DCE6F7] border-b border-blue-200/80 border-l-4 border-l-[#0B1F4D] rounded-r-lg text-[15px] font-black tracking-wide text-[#0B1F4D] flex items-center gap-1.5">
                  <History className="w-4 h-4" /> Activity Timeline ({activityTimeline.length}) — UK Time (Europe/London)
                </h4>
                <div className="flex flex-wrap gap-1.5">
                  {[
                    ['ALL', 'All'],
                    ['EMAILS', 'Emails'],
                    ['PAYMENTS', 'Payments'],
                    ['TERMS', 'Terms'],
                    ['MESSAGES', 'Messages'],
                    ['NOTES', 'Notes'],
                  ].map(([k, label]) => (
                    <button
                      key={k}
                      type="button"
                      onClick={() => setTimelineFilter(k)}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border cursor-pointer ${timelineFilter === k
                        ? 'bg-[#0B1F4D] text-white border-[#0B1F4D]'
                        : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                        }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              {(() => {
                const filtered = activityTimeline.filter((ev) => {
                  if (timelineFilter === 'ALL') return true;
                  const t = String(ev.type || '');
                  if (timelineFilter === 'EMAILS') return t.includes('EMAIL');
                  if (timelineFilter === 'PAYMENTS') return t.includes('PAYMENT') || t.includes('QUOTE');
                  if (timelineFilter === 'TERMS') return t.includes('TERMS');
                  if (timelineFilter === 'MESSAGES') return t.includes('MESSAGE') || t.includes('CALL');
                  if (timelineFilter === 'NOTES') return t.includes('NOTE') || t.includes('FIELD') || t.includes('COMPLAINT');
                  return true;
                });

                const resolveTargetTab = (type = '') => {
                  if (type.includes('EMAIL')) return 'emails';
                  if (type.includes('PAYMENT')) return 'payments';
                  if (type.includes('TERMS')) return 'terms';
                  if (type.includes('QUOTE')) return 'quote';
                  if (type.includes('MESSAGE')) return 'messages';
                  if (type.includes('DOCUMENT') || type.includes('REPORT')) return 'documents';
                  if (type.includes('NOTE')) return 'notes';
                  return null;
                };

                const renderIcon = (type = '') => {
                  if (type.includes('EMAIL')) return <Mail className="w-3.5 h-3.5 text-blue-600" />;
                  if (type.includes('PAYMENT') || type.includes('QUOTE')) return <PoundSterling className="w-3.5 h-3.5 text-emerald-600" />;
                  if (type.includes('TERMS')) return <FileSignature className="w-3.5 h-3.5 text-indigo-600" />;
                  if (type.includes('MESSAGE')) return <MessageSquare className="w-3.5 h-3.5 text-sky-600" />;
                  if (type.includes('NOTE')) return <StickyNote className="w-3.5 h-3.5 text-amber-600" />;
                  return <History className="w-3.5 h-3.5 text-slate-500" />;
                };

                if (filtered.length === 0) {
                  return <p className="text-sm text-slate-500">No activity events match this filter.</p>;
                }

                return (
                  <div className="space-y-2">
                    {filtered.map((ev) => {
                      const targetTab = resolveTargetTab(ev.type);
                      return (
                        <div
                          key={ev.id}
                          onClick={() => targetTab && setActiveTab(targetTab)}
                          className={`p-3 rounded-xl border border-slate-200 flex items-start justify-between gap-3 ${targetTab ? 'hover:bg-slate-50 cursor-pointer' : ''
                            }`}
                        >
                          <div className="flex items-start gap-2.5">
                            <div className="mt-0.5 p-1.5 rounded-lg bg-slate-100">{renderIcon(ev.type)}</div>
                            <div>
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span className="text-xs font-bold text-[#0B1F4D]">{ev.type}</span>
                                {ev.emailStatus && (
                                  <span className="px-1.5 py-0.5 rounded bg-blue-50 text-blue-700 border border-blue-200 text-[10px] font-bold">
                                    {ev.emailStatus}
                                  </span>
                                )}
                                {ev.reconstructed && (
                                  <span className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 border border-slate-200 text-[10px] font-semibold">
                                    reconstructed
                                  </span>
                                )}
                              </div>
                              <div className="text-xs text-slate-700 mt-0.5">{ev.summary}</div>
                              <div className="text-[11px] text-slate-500 mt-0.5">
                                By <span className="font-semibold">{ev.actorName || ev.actorType}</span> ({ev.actorType})
                              </div>
                            </div>
                          </div>
                          <div className="text-[11px] text-slate-500 whitespace-nowrap flex items-center gap-1 font-mono">
                            <Clock className="w-3 h-3" />
                            {ev.createdAtUk || new Date(ev.createdAt).toLocaleString('en-GB', { timeZone: 'Europe/London' })}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                );
              })()}
            </div>
          )}
        </div>
      </div>

      {/* Re-used Modals */}
      <SendTermsModal
        isOpen={sendTermsOpen}
        onClose={() => setSendTermsOpen(false)}
        job={{
          id: job.id,
          dbId: job.id,
          jobNo: job.reference,
          customer: job.clientName,
          customerEmail: job.clientEmail,
          customerPhone: job.clientPhone || '',
          property: job.propertyAddress,
          postcode: job.postcode || '',
          surveyType: job.serviceType,
          surveyor: job.surveyor?.name || '',
          quote: latestQuote
            ? {
              baseFee: Number(latestQuote.baseFee || 0),
              totalAmount: Number(latestQuote.totalAmount || 0),
            }
            : null,
          totalAmount: latestQuote ? Number(latestQuote.totalAmount || 0) : job.totalAmount,
          terms: job.terms || [],
          latestTerm,
          accessNotes: job.accessInstructions || job.clientAccessNote || '',
        }}
        onTermsSent={async () => {
          setSendTermsOpen(false);
          await loadJobFile();
          triggerLiveRefresh();
        }}
      />

      <ClientProfileModal
        isOpen={clientModalOpen}
        onClose={() => {
          setClientModalOpen(false);
          loadJobFile();
        }}
        clientEmail={job.clientEmail}
        lead={{
          ...(job.leadId ? { id: job.leadId, dbId: job.leadId } : {}),
          customerEmail: job.clientEmail,
          customerName: job.clientName,
        }}
        jobId={job.id}
        initialTab={clientModalTab}
      />

      <RescheduleModal
        isOpen={rearrangeOpen}
        onClose={() => setRearrangeOpen(false)}
        job={{
          id: job.reference || job.id,
          dbId: job.id,
          jobNo: job.reference,
          customer: job.clientName,
          customerEmail: job.clientEmail,
          property: job.propertyAddress,
          surveyType: job.serviceType,
          surveyor: job.surveyor?.name || 'Pending Allocation',
          surveyorId: job.surveyorId,
          date: job.inspectionDate ? new Date(job.inspectionDate).toISOString().split('T')[0] : '',
          timeSlot: job.inspectionTime || '09:00 AM - 12:00 PM',
          accessArrangements: job.keyCollectionDetails || '',
        }}
        onRescheduled={async () => {
          setRearrangeOpen(false);
          await loadJobFile();
          triggerLiveRefresh();
        }}
      />

      <UploadSendReportModal
        isOpen={uploadReportOpen}
        onClose={() => setUploadReportOpen(false)}
        job={job}
        onSent={async () => {
          setUploadReportOpen(false);
          await loadJobFile();
          triggerLiveRefresh();
        }}
      />

      <Modal
        isOpen={Boolean(confirmPaymentModal)}
        onClose={() => !confirmingPayment && setConfirmPaymentModal(null)}
        title="Confirm Payment Received"
        subtitle={`${job.reference || `JOB-${job.id}`} • ${job.clientName || ''}`}
        maxWidth="max-w-md"
        footer={
          <div className="flex justify-end gap-2 w-full">
            <button
              type="button"
              disabled={confirmingPayment}
              onClick={() => setConfirmPaymentModal(null)}
              className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-bold text-slate-600 hover:bg-slate-50 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={confirmingPayment}
              onClick={async () => {
                if (!confirmPaymentModal || confirmingPayment) return;
                setConfirmingPayment(true);
                try {
                  if (confirmPaymentModal.invoice?.id) {
                    await handleVerifyPaid(confirmPaymentModal.invoice.id);
                  } else {
                    const amt = Number(confirmPaymentModal.amount);
                    if (!amt || amt <= 0) {
                      addToast({ type: 'error', title: 'Error', message: 'Enter a valid payment amount' });
                      setConfirmingPayment(false);
                      return;
                    }
                    await api.post(`/survey-jobs/${jobId}/payments/manual`, {
                      amount: amt,
                      method: 'BACS_TRANSFER',
                      reference: confirmPaymentModal.reference || job.reference,
                    });
                    addToast({ type: 'success', title: 'Payment Confirmed', message: 'Payment marked as received.' });
                    await loadJobFile();
                  }
                  setConfirmPaymentModal(null);
                  triggerLiveRefresh();
                } catch (err) {
                  addToast({ type: 'error', title: 'Error', message: err?.message || 'Failed to confirm payment' });
                } finally {
                  setConfirmingPayment(false);
                }
              }}
              className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs font-bold cursor-pointer"
            >
              {confirmingPayment ? 'Confirming...' : 'Confirm Payment'}
            </button>
          </div>
        }
      >
        <div className="space-y-3 text-xs text-slate-700">
          <p>
            {confirmPaymentModal?.invoice
              ? `Confirm that payment has been received for ${confirmPaymentModal.invoice.invoiceNumber || `INV-${confirmPaymentModal.invoice.id}`}?`
              : `Confirm and record payment received for ${job.reference || `JOB-${job.id}`}?`}
          </p>
          {!confirmPaymentModal?.invoice && (
            <div>
              <label className="block font-bold text-slate-700 mb-1">Amount Received (£) *</label>
              <input
                type="number"
                step="0.01"
                min="0.01"
                value={confirmPaymentModal?.amount || ''}
                onChange={(e) =>
                  setConfirmPaymentModal((prev) => (prev ? { ...prev, amount: e.target.value } : prev))
                }
                className="w-full px-3 py-2 border border-slate-300 rounded-xl"
              />
            </div>
          )}
          <div>
            <label className="block font-bold text-slate-700 mb-1">Payment Reference</label>
            <input
              type="text"
              value={confirmPaymentModal?.reference || ''}
              onChange={(e) =>
                setConfirmPaymentModal((prev) => (prev ? { ...prev, reference: e.target.value } : prev))
              }
              className="w-full px-3 py-2 border border-slate-300 rounded-xl"
            />
          </div>
        </div>
      </Modal>

      <Modal
        isOpen={cancelModalOpen}
        onClose={() => !cancellingJob && setCancelModalOpen(false)}
        title="Cancel Survey Job"
        subtitle={`${job.reference || `JOB-${job.id}`} • ${job.clientName || ''}`}
        maxWidth="max-w-md"
        footer={
          <div className="flex justify-end gap-2 w-full">
            <button
              type="button"
              disabled={cancellingJob}
              onClick={() => setCancelModalOpen(false)}
              className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-bold text-slate-600 hover:bg-slate-50 cursor-pointer"
            >
              Keep Job
            </button>
            <button
              type="button"
              disabled={cancellingJob || !cancelReason.trim()}
              onClick={async () => {
                if (!cancelReason.trim()) return;
                setCancellingJob(true);
                try {
                  const res = await bookingChangesApi.cancelJob(job.id, { reason: cancelReason.trim() });
                  const data = res?.data || res;
                  const refundCount = Array.isArray(data?.refundEligibleInvoices) ? data.refundEligibleInvoices.length : 0;
                  addToast({
                    type: 'success',
                    title: 'Job Cancelled',
                    message: refundCount > 0
                      ? `Job cancelled and slot freed. ${refundCount} paid invoice(s) flagged for refund review.`
                      : 'Job cancelled and appointment slot freed.',
                  });
                  setCancelModalOpen(false);
                  await loadJobFile();
                  triggerLiveRefresh();
                } catch (err) {
                  addToast({
                    type: 'error',
                    title: 'Cancel Failed',
                    message: err?.message || 'Could not cancel job.',
                  });
                } finally {
                  setCancellingJob(false);
                }
              }}
              className="px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 disabled:opacity-50 text-xs font-bold text-white cursor-pointer"
            >
              {cancellingJob ? 'Cancelling...' : 'Confirm Cancel Job'}
            </button>
          </div>
        }
      >
        <div className="space-y-3 text-xs">
          <p className="text-slate-600">
            Cancelling this job keeps the record and invoices intact while freeing the surveyor&apos;s scheduled slot.
          </p>
          <div>
            <label className="block font-bold text-slate-700 mb-1">Cancellation Reason *</label>
            <textarea
              rows={3}
              value={cancelReason}
              onChange={(e) => setCancelReason(e.target.value)}
              placeholder="Enter reason for cancelling this job..."
              className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-slate-900"
            />
          </div>
        </div>
      </Modal>

      <Modal
        isOpen={wentAheadDueModalOpen}
        onClose={() => !confirmingInspection && setWentAheadDueModalOpen(false)}
        title="Add Report Due Date"
        subtitle="Enter the report due date before sending confirmation to the client."
        maxWidth="max-w-md"
        footer={
          <div className="flex justify-end gap-2 w-full">
            <button
              type="button"
              disabled={confirmingInspection}
              onClick={() => setWentAheadDueModalOpen(false)}
              className="px-4 py-2 rounded-xl bg-slate-100 text-xs font-bold text-slate-700 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={confirmingInspection || !wentAheadDueDate}
              onClick={handleConfirmInspectionWentAhead}
              className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-xs font-bold text-white cursor-pointer"
            >
              {confirmingInspection ? 'Sending...' : 'Confirm & Send Email'}
            </button>
          </div>
        }
      >
        <div className="space-y-3 text-xs">
          <p className="text-slate-600">
            The client will receive an email confirming the inspection went ahead and that the report is due on{' '}
            <strong>
              {wentAheadDueDate ? new Date(`${wentAheadDueDate}T00:00:00`).toLocaleDateString('en-GB') : 'DD/MM/YYYY'}
            </strong>.
          </p>
          <div>
            <label className="block font-bold text-slate-700 mb-1">Report Due Date *</label>
            <input
              type="date"
              required
              value={wentAheadDueDate}
              onChange={(e) => setWentAheadDueDate(e.target.value)}
              className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-slate-900"
            />
          </div>
        </div>
      </Modal>

      <Modal
        isOpen={Boolean(pendingDeleteDoc)}
        onClose={() => !deletingDoc && setPendingDeleteDoc(null)}
        title="Delete Document"
        size="sm"
        footer={
          <div className="flex justify-end gap-2">
            <button
              type="button"
              disabled={deletingDoc}
              onClick={() => setPendingDeleteDoc(null)}
              className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-bold text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={deletingDoc}
              onClick={async () => {
                if (!pendingDeleteDoc) return;
                setDeletingDoc(true);
                try {
                  await api.delete(`/documents/${pendingDeleteDoc.id}`);
                  setPendingDeleteDoc(null);
                  addToast({ type: 'success', title: 'Deleted', message: 'Document deleted' });
                  await loadJobFile();
                } catch (err) {
                  addToast({ type: 'error', title: 'Error', message: err?.message || 'Failed to delete document' });
                } finally {
                  setDeletingDoc(false);
                }
              }}
              className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 disabled:opacity-50 text-xs font-bold text-white cursor-pointer"
            >
              {deletingDoc ? 'Deleting...' : 'Confirm Delete'}
            </button>
          </div>
        }
      >
        <p className="text-xs text-slate-600">
          Are you sure you want to permanently delete <strong>{pendingDeleteDoc?.originalName}</strong>?
        </p>
      </Modal>
    </div>
  );
};
