import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  X,
  Phone,
  Mail,
  MapPin,
  Clock,
  Plus,
  AlertTriangle,
  CheckCircle2,
  PhoneCall,
  PhoneIncoming,
  PhoneOutgoing,
  ShieldAlert,
  User,
  Building,
  Check,
  Copy,
  ReceiptPoundSterling as Receipt,
  ShieldCheck,
  Tag,
  FileText,
  MessageSquare,
  History,
  Archive,
  Trash2,
  Pencil,
  Eye,
  Building2,
  FileCheck2,
  CalendarClock,
  Upload,
  Ban,
  ChevronDown,
  Zap,
} from 'lucide-react';
import { useClientProfiles } from '../../data/clientProfiles';
import { useToast } from '../ToastContext';
import { useAuth } from '../../auth/AuthContext';
import { api, downloadProtectedFile } from '../../api/apiClient';
import { publicApi } from '../../api/publicApi';
import { adminCrmAndLeadsApi, adminSurveyJobsApi, adminQuotationsAndPaymentsApi, bookingChangesApi } from '../../api/adminApi';
import { quoteServices } from '../../config/services';
import {
  dispatchUnbookedBookingReminder,
  dispatchPostInspectionUpdate,
} from '../../services/autoQuoteService';
import { UploadSendReportModal } from './UploadSendReportModal';
import { AdminStageTracker } from './AdminStageTracker';
import { useLiveRefresh, triggerLiveRefresh } from '../../hooks/useLiveRefresh';
import {
  getEmailStatusBadge,
  sanitizeEmailPreviewHtml,
  formatLondonEmailDateTime,
} from '../../utils/sentEmailUtils';

const clientFileCache = new Map();

const InternalNoteForm = React.memo(({ isSaving, onCancel, onSubmit }) => {
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!body.trim() || isSaving) return;
    const ok = await onSubmit({ title: title.trim(), body: body.trim() });
    if (ok) {
      setTitle('');
      setBody('');
    }
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="p-5 bg-amber-50/60 rounded-2xl border-2 border-amber-200 shadow-sm space-y-3 animate-in fade-in slide-in-from-top-3 duration-200"
    >
      <div className="flex items-center justify-between pb-2 border-b border-amber-200/70">
        <span className="text-xs font-bold text-amber-950 uppercase tracking-wider flex items-center gap-2">
          <FileText className="w-4 h-4 text-amber-700" />
          Add Internal Note (Private — Hidden From Customer)
        </span>
      </div>
      <div>
        <label className="block text-[11px] font-bold text-slate-700 mb-1">
          Note Title (optional)
        </label>
        <input
          type="text"
          placeholder="e.g. Access update / Vendor key info / Internal reminder"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          className="w-full px-3 py-2 bg-white border border-amber-200 rounded-xl text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-amber-400"
        />
      </div>
      <div>
        <label className="block text-[11px] font-bold text-slate-700 mb-1">
          Internal Note *
        </label>
        <textarea
          rows="3"
          required
          placeholder="Write a private staff note (appears on Activity Timeline, never visible to customer)..."
          value={body}
          onChange={(e) => setBody(e.target.value)}
          className="w-full p-3 bg-white border border-amber-200 rounded-xl text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-amber-400"
        />
      </div>
      <div className="flex justify-end gap-2 pt-1">
        <button
          type="button"
          onClick={onCancel}
          className="px-4 py-2 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-600 hover:bg-slate-50 cursor-pointer"
        >
          Cancel
        </button>
        <button
          type="submit"
          disabled={isSaving || !body.trim()}
          className="px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-black cursor-pointer disabled:opacity-50"
        >
          {isSaving ? 'Saving...' : 'Save Private Note'}
        </button>
      </div>
    </form>
  );
});

export const ClientProfileModal = ({ isOpen, onClose, clientEmail, lead, jobId, contactId = null, initialTab = 'overview', asPage = false }) => {
  const navigate = useNavigate();
  const { addToast } = useToast();
  const { user } = useAuth();
  const { profiles, addCallLog, addComplaint, updateComplaint } = useClientProfiles();

  const currentAdminName =
    user?.name ||
    [user?.firstName, user?.lastName].filter(Boolean).join(' ') ||
    '';

  const [activeTab, setActiveTab] = useState(initialTab); // 'overview', 'calls', 'complaints', 'quotes', 'documents'
  const [isAddingCall, setIsAddingCall] = useState(false);
  const [isAddingNote, setIsAddingNote] = useState(false);
  const [isSavingNote, setIsSavingNote] = useState(false);
  const [editingNoteId, setEditingNoteId] = useState(null);
  const [editingNoteTitle, setEditingNoteTitle] = useState('');
  const [editingNoteText, setEditingNoteText] = useState('');
  const [isUpdatingNote, setIsUpdatingNote] = useState(false);
  const [isAddingComplaint, setIsAddingComplaint] = useState(false);
  const [resolvingComplaintId, setResolvingComplaintId] = useState(null);
  const [resolutionText, setResolutionText] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [quickActionBusy, setQuickActionBusy] = useState('');
  const [uploadReportJob, setUploadReportJob] = useState(null);
  const [showChangeSurveyType, setShowChangeSurveyType] = useState(false);
  const [nextSurveyType, setNextSurveyType] = useState('');
  const [resendWelcomeOnSurveyChange, setResendWelcomeOnSurveyChange] = useState(true);
  const [cancelJobTarget, setCancelJobTarget] = useState(null);
  const [cancelJobReason, setCancelJobReason] = useState('');
  const [isCancellingJob, setIsCancellingJob] = useState(false);
  const [cancelLeadTarget, setCancelLeadTarget] = useState(null);
  const [cancelLeadReason, setCancelLeadReason] = useState('');
  const [isCancellingLead, setIsCancellingLead] = useState(false);
  const [wentAheadDueModal, setWentAheadDueModal] = useState(null);
  const [clientFile, setClientFile] = useState(null);
  const [isLoadingFile, setIsLoadingFile] = useState(false);
  const [clientActionModal, setClientActionModal] = useState(null); // null | 'archive' | 'delete'
  const [deleteConfirmInput, setDeleteConfirmInput] = useState('');
  const [isProcessingClientAction, setIsProcessingClientAction] = useState(false);
  const [editDetailsOpen, setEditDetailsOpen] = useState(false);
  const [editDetailsMode, setEditDetailsMode] = useState('all'); // 'all' | 'contacts' | 'property'
  const [editForm, setEditForm] = useState({ name: '', phone: '', email: '', propertyAddress: '', postcode: '', propertyLink: '', propertyValue: '', tenure: '', listedBuilding: '', propertySize: '', propertyType: '', uprn: '', bedrooms: '', serviceType: '' });
  const [surveyLookupLoading, setSurveyLookupLoading] = useState(false);
  const [surveyAddresses, setSurveyAddresses] = useState([]);
  const [surveyLookupMsg, setSurveyLookupMsg] = useState('');
  const [homeLookupLoading, setHomeLookupLoading] = useState(false);
  const [homeAddresses, setHomeAddresses] = useState([]);
  const [homeLookupMsg, setHomeLookupMsg] = useState('');
  const [isSavingDetails, setIsSavingDetails] = useState(false);
  const [topQuickActionsOpen, setTopQuickActionsOpen] = useState(false);

  const handleEditAddressLookup = async (target) => {
    const isHome = target === 'home';
    const raw = String(isHome ? editForm.clientHomePostcode : editForm.postcode || '').trim();
    if (!raw) {
      if (isHome) setHomeLookupMsg('Enter a home postcode first.');
      else setSurveyLookupMsg('Enter a survey postcode first.');
      return;
    }
    if (isHome) {
      setHomeLookupLoading(true);
      setHomeLookupMsg('');
      setHomeAddresses([]);
    } else {
      setSurveyLookupLoading(true);
      setSurveyLookupMsg('');
      setSurveyAddresses([]);
    }
    try {
      const res = await publicApi.lookupPostcode(raw);
      const data = res?.data || res;
      if (data?.success && Array.isArray(data.addresses) && data.addresses.length > 0) {
        if (isHome) {
          setHomeAddresses(data.addresses);
          setHomeLookupMsg(`${data.addresses.length} addresses found — select below.`);
        } else {
          setSurveyAddresses(data.addresses);
          setSurveyLookupMsg(`${data.addresses.length} addresses found — select below.`);
        }
      } else if (data?.success) {
        if (isHome) {
          if (data.postcode) {
            setEditForm((p) => ({ ...p, clientHomePostcode: data.postcode }));
          }
          setHomeLookupMsg(
            data.district
              ? `Postcode verified (${data.district}${data.region ? `, ${data.region}` : ''}) — enter street address manually.`
              : 'Postcode verified — enter street address manually.'
          );
        } else {
          if (data.postcode) {
            setEditForm((p) => ({ ...p, postcode: data.postcode }));
          }
          setSurveyLookupMsg(
            data.district
              ? `Postcode verified (${data.district}${data.region ? `, ${data.region}` : ''}) — enter street address manually.`
              : 'Postcode verified — enter street address manually.'
          );
        }
      } else {
        if (isHome) setHomeLookupMsg('Postcode not found.');
        else setSurveyLookupMsg('Postcode not found.');
      }
    } catch {
      if (isHome) setHomeLookupMsg('Lookup failed — enter address manually.');
      else setSurveyLookupMsg('Lookup failed — enter address manually.');
    } finally {
      if (isHome) setHomeLookupLoading(false);
      else setSurveyLookupLoading(false);
    }
  };
  const [previewEmail, setPreviewEmail] = useState(null);
  const [expandedQuoteId, setExpandedQuoteId] = useState(null);
  const [profileDocType, setProfileDocType] = useState('REPORT_DRAFT');
  const [profileDocFile, setProfileDocFile] = useState(null);
  const [profileDocVisible, setProfileDocVisible] = useState(false);
  const [uploadingProfileDoc, setUploadingProfileDoc] = useState(false);
  const [pendingDeleteDoc, setPendingDeleteDoc] = useState(null);
  const [deletingDoc, setDeletingDoc] = useState(false);
  const [confirmPaymentModal, setConfirmPaymentModal] = useState(null);
  const [isConfirmingPayment, setIsConfirmingPayment] = useState(false);

  // Keep activeTab in sync when initialTab changes on open
  React.useEffect(() => {
    if (initialTab) {
      setActiveTab(initialTab);
    }
  }, [initialTab, isOpen]);

  const isFetchingFileRef = React.useRef(false);
  const fetchClientFile = React.useCallback(async (forceRefresh = false) => {
    const emailParam = clientEmail || lead?.customerEmail || lead?.email || '';
    const leadParam = lead?.dbId || (typeof lead?.id === 'number' ? lead.id : null);
    const jobParam = jobId || null;
    const contactParam = contactId || null;
    if ((!emailParam && !leadParam && !jobParam && !contactParam) || isFetchingFileRef.current) return;

    const cacheKey = `${emailParam}::${leadParam || ''}::${jobParam || ''}::${contactParam || ''}`;
    if (!forceRefresh && clientFileCache.has(cacheKey)) {
      setClientFile(clientFileCache.get(cacheKey));
      setIsLoadingFile(false);
    } else {
      setIsLoadingFile(true);
    }

    isFetchingFileRef.current = true;
    try {
      const res = await adminCrmAndLeadsApi.getClientFile({
        email: emailParam || undefined,
        leadId: leadParam || undefined,
        jobId: jobParam || undefined,
        contactId: contactParam || undefined,
      });
      const payload = res?.data || res;
      if (payload) {
        clientFileCache.set(cacheKey, payload);
        setClientFile(payload);
      }
    } catch {
      // Fallback to local/lead props if endpoint is unavailable
    } finally {
      isFetchingFileRef.current = false;
      setIsLoadingFile(false);
    }
  }, [clientEmail, lead?.customerEmail, lead?.email, lead?.dbId, lead?.id, jobId, contactId]);

  React.useEffect(() => {
    if (!asPage && isOpen) {
      const params = new URLSearchParams();
      const emailParam = clientEmail || lead?.customerEmail || lead?.email || '';
      const leadParam = lead?.dbId || (typeof lead?.id === 'number' ? lead.id : null);
      if (emailParam) params.set('email', emailParam);
      if (leadParam) params.set('leadId', String(leadParam));
      if (jobId) params.set('jobId', String(jobId));
      if (contactId) params.set('contactId', String(contactId));
      if (initialTab && initialTab !== 'overview') params.set('tab', initialTab);
      onClose?.();
      navigate(`/admin/client-file${params.toString() ? `?${params.toString()}` : ''}`);
    }
  }, [asPage, isOpen, clientEmail, lead?.customerEmail, lead?.email, lead?.dbId, lead?.id, jobId, contactId, initialTab, onClose, navigate]);

  React.useEffect(() => {
    if (isOpen && asPage) {
      fetchClientFile();
    } else if (!isOpen) {
      setClientFile(null);
      setPreviewEmail(null);
    }
  }, [isOpen, asPage, fetchClientFile]);

  useLiveRefresh(fetchClientFile, {
    enabled: Boolean(isOpen && asPage),
    intervalMs: 30000,
  });

  // Form states for new Call Note
  const [editingCallId, setEditingCallId] = useState(null);
  const [editingCallText, setEditingCallText] = useState('');
  const [savingCallEdit, setSavingCallEdit] = useState(false);
  const [callForm, setCallForm] = useState({
    direction: 'Inbound',
    party: 'Client',
    staff: currentAdminName,
    duration: '5 mins',
    subject: '',
    notes: '',
  });

  // Form states for new Complaint
  const [complaintForm, setComplaintForm] = useState({
    category: 'Report Delivery Delay',
    severity: 'Medium',
    subject: '',
    description: '',
    assignedTo: currentAdminName,
  });

  if (!isOpen) return null;

  // Retrieve client profile or fallback to lead's real information
  const existingProfile = clientEmail ? profiles[clientEmail] : null;
  const apiClient = clientFile?.client;
  const apiLeads = clientFile?.leads || [];
  const apiJobs = clientFile?.jobs || [];
  const apiQuotes = clientFile?.quotes || [];
  const apiCallLogs = clientFile?.callLogs || [];
  const apiComplaints = clientFile?.complaints || [];
  const apiMessages = clientFile?.messages || [];
  const apiDocuments = clientFile?.documents || [];
  const apiEmails = clientFile?.emails || [];
  const apiTimeline = clientFile?.activityTimeline || [];

  const requestedLeadId = lead?.dbId || (typeof lead?.id === 'number' ? lead.id : null);
  const requestedJobId = jobId || null;
  const primaryLead = (requestedLeadId ? apiLeads.find((l) => l.id === requestedLeadId) : null) || apiLeads[0] || null;
  const primaryJob = (requestedJobId ? apiJobs.find((j) => j.id === requestedJobId) : null) || apiJobs[0] || null;
  const primaryLeadId = primaryLead?.id || requestedLeadId || null;
  const primaryJobId = primaryJob?.id || requestedJobId || null;

  const resolvedEmail = apiClient?.email || clientEmail || existingProfile?.email || lead?.customerEmail || '';
  const emailLocalPart = resolvedEmail && resolvedEmail.includes('@') ? resolvedEmail.split('@')[0] : '';
  const cleanDisplayName = (val) => {
    const s = String(val || '').trim();
    return s && s.toLowerCase() !== 'client' && s.toLowerCase() !== 'unnamed client' ? s : '';
  };
  const hasExplicitName = Boolean(cleanDisplayName(lead?.customerName) || cleanDisplayName(lead?.name));
  const resolvedClientName =
    isLoadingFile && !clientFile && !hasExplicitName
      ? ''
      : cleanDisplayName(apiClient?.name) ||
      cleanDisplayName(primaryLead?.clientName) ||
      cleanDisplayName(primaryJob?.clientName) ||
      cleanDisplayName(existingProfile?.name) ||
      cleanDisplayName(lead?.customerName) ||
      cleanDisplayName(lead?.name) ||
      emailLocalPart ||
      '';

  const parseQuoteAmount = (q) => {
    if (!q) return null;
    const raw = q.totalAmount ?? q.totalFee ?? q.fee ?? q.baseFee ?? q.amount;
    if (raw === null || raw === undefined || raw === '') return null;
    const n = Number(String(raw).replace(/[^0-9.-]/g, ''));
    return Number.isFinite(n) ? n : null;
  };
  const formatQuoteMoney = (val) => (val === null || val === undefined ? '—' : `£${val.toFixed(2)}`);

  const paidOrAcceptedQuotes = apiQuotes.filter((q) => {
    const st = String(q.status || '').toUpperCase();
    return st === 'PAID' || st === 'ACCEPTED';
  });
  const totalSettledAmount =
    apiQuotes.length > 0
      ? paidOrAcceptedQuotes.reduce((sum, q) => sum + (parseQuoteAmount(q) ?? 0), 0)
      : null;

  const client = {
    id:
      apiClient?.id ||
      existingProfile?.id ||
      (lead?.ref || lead?.id ? `CLT-${String(lead.id).replace(/[^0-9]/g, '').slice(-4) || '1001'}` : 'CLT-1001'),
    name: resolvedClientName,
    email: resolvedEmail,
    phone: apiClient?.phone || existingProfile?.phone || lead?.customerPhone || lead?.phone || '',
    address:
      apiClient?.address ||
      apiJobs[0]?.propertyAddress ||
      apiLeads[0]?.propertyAddress ||
      apiQuotes[0]?.propertyAddress ||
      (apiLeads[0]?.postcode && apiLeads[0].postcode !== 'N/A' ? `Postcode: ${apiLeads[0].postcode}` : '') ||
      (apiQuotes[0]?.postcode && apiQuotes[0].postcode !== 'N/A' ? `Postcode: ${apiQuotes[0].postcode}` : '') ||
      existingProfile?.address ||
      (lead?.property ? `${lead.property}${lead.location ? ', ' + lead.location : ''}` : lead?.address || ''),
    clientType: existingProfile?.clientType || 'Residential Survey Client',
    status: existingProfile?.status || 'Active Client',
    homeAddress: apiClient?.clientHomeAddress || primaryJob?.clientHomeAddress || primaryLead?.clientHomeAddress || '',
    homePostcode: apiClient?.clientHomePostcode || primaryJob?.clientHomePostcode || primaryLead?.clientHomePostcode || '',
    propertyValue: apiClient?.propertyValue ?? primaryLead?.estimatedValue ?? (primaryLead?.sourceData?.estimatedPrice != null ? Number(primaryLead.sourceData.estimatedPrice) : ''),
    tenure: apiClient?.tenure || primaryJob?.tenure || primaryLead?.tenure || primaryLead?.sourceData?.freeholdLeasehold || '',
    listedBuilding: apiClient?.listedBuilding || primaryJob?.listedBuilding || primaryLead?.listedBuilding || '',
    propertySize: apiClient?.propertySize || primaryJob?.propertySize || primaryLead?.propertySize || '',
    propertyType: apiClient?.propertyType || primaryLead?.propertyType || '',
    uprn: apiClient?.uprn || primaryJob?.uprn || primaryLead?.uprn || '',
    bedrooms: apiClient?.bedrooms ?? primaryJob?.bedrooms ?? primaryLead?.bedrooms ?? primaryLead?.sourceData?.bedrooms ?? '',
    propertyLink:
      apiClient?.propertyLink ||
      primaryJob?.propertyLink ||
      primaryLead?.propertyLink ||
      primaryJob?.terms?.[0]?.customerOrderFieldsJson?.propertyLink ||
      '',
    agentCompanyName:
      apiClient?.estateAgentCompanyName ||
      apiClient?.agentCompanyName ||
      primaryJob?.estateAgentCompanyName ||
      primaryJob?.agentCompany?.name ||
      primaryJob?.company?.name ||
      lead?.estateAgentCompanyName ||
      '',
    estateAgentName: apiClient?.estateAgentName || primaryJob?.estateAgentName || lead?.estateAgentName || '',
    estateAgentPhone: apiClient?.estateAgentPhone || primaryJob?.estateAgentPhone || lead?.estateAgentPhone || '',
    estateAgentEmail: apiClient?.estateAgentEmail || primaryJob?.estateAgentEmail || lead?.estateAgentEmail || '',
    accessNotes:
      apiClient?.accessNotes ||
      apiClient?.accessInstructions ||
      primaryJob?.accessInstructions ||
      primaryJob?.keyCollectionDetails ||
      primaryJob?.clientAccessNote ||
      '',
    additionalClients: Array.isArray(apiClient?.additionalClients)
      ? apiClient.additionalClients
      : Array.isArray(primaryJob?.additionalClients)
        ? primaryJob.additionalClients
        : Array.isArray(primaryLead?.additionalClients)
          ? primaryLead.additionalClients
          : [],
    totalSpent:
      totalSettledAmount !== null
        ? formatQuoteMoney(totalSettledAmount)
        : existingProfile?.totalSpent || '—',
    activeJobs: apiJobs.length > 0 ? apiJobs.map((j) => j.jobRef || `JOB-${j.id}`) : existingProfile?.activeJobs || (lead?.id ? [lead.id] : []),
  };

  const profileKey = client.email || (lead?.id ? String(lead.id) : 'unassigned');

  const mappedDbCalls = apiCallLogs.map((c) => ({
    id: `db-call-${c.id}`,
    dbId: c.id,
    direction: c.direction === 'Outbound' ? 'Outbound' : 'Inbound',
    staff: c.handlerName || 'Admin',
    duration: c.durationMinutes ? `${c.durationMinutes} mins` : '—',
    subject: c.callerName ? `Call with ${c.callerName}` : 'Telephone Call',
    notes: c.summary,
    timestamp: c.createdAt ? new Date(c.createdAt).toLocaleString('en-GB') : '',
    tags: ['Call Log', 'DB'],
  }));

  const mappedDbComplaints = apiComplaints.map((c) => ({
    id: c.id,
    category: c.category || 'GENERAL',
    severity: c.severity || 'MEDIUM',
    status: c.status === 'RESOLVED' ? 'Resolved' : c.status === 'OPEN' ? 'Open' : c.status,
    subject: c.title,
    description: c.description,
    assignedTo: 'Admin',
    loggedAt: c.createdAt ? new Date(c.createdAt).toLocaleString('en-GB') : '',
    resolvedAt: c.resolvedAt ? new Date(c.resolvedAt).toLocaleString('en-GB') : null,
    resolutionNotes: c.resolutionNotes || '',
    isDb: true,
  }));

  const calls = clientFile ? mappedDbCalls : existingProfile?.calls || [];
  const complaints = clientFile ? mappedDbComplaints : existingProfile?.complaints || [];

  const openComplaintsCount = complaints.filter(
    (c) => c.status === 'Open' || c.status === 'Under Investigation'
  ).length;

  const handleCopy = (text, label) => {
    navigator.clipboard?.writeText(text);
    addToast({
      type: 'info',
      title: 'Copied to Clipboard',
      message: `${label} copied: ${text}`,
    });
  };

  const handleCreateCall = async (e) => {
    e.preventDefault();
    if (!callForm.notes.trim()) return;

    const durationMins = parseInt(String(callForm.duration || '').replace(/[^0-9]/g, ''), 10) || null;
    try {
      const partyLabel = callForm.party && callForm.party !== 'Client'
        ? (callForm.party === 'Estate Agent' && client.estateAgentName
            ? `Estate Agent (${client.estateAgentName})`
            : callForm.party)
        : (client.name || client.email || 'Client');
      await adminCrmAndLeadsApi.addCallLog({
        leadId: primaryLeadId,
        jobId: primaryJobId,
        callerName: partyLabel,
        direction: callForm.direction || 'Inbound',
        summary: callForm.subject.trim()
          ? `${callForm.subject.trim()}: ${callForm.notes.trim()}`
          : callForm.notes.trim(),
        durationMinutes: durationMins,
      });
      clientFileCache.clear();
      await fetchClientFile(true);
      triggerLiveRefresh();
    } catch {
      addCallLog(profileKey, {
        clientName: client.name,
        clientPhone: client.phone,
        clientAddress: client.address,
        direction: callForm.direction,
        staff: callForm.staff,
        duration: callForm.duration,
        subject: callForm.subject.trim() || `${callForm.direction} Telephone Call`,
        notes: callForm.notes.trim(),
        tags: ['Call Log', callForm.direction],
      });
    }

    setCallForm({
      direction: 'Inbound',
      party: 'Client',
      staff: currentAdminName,
      duration: '5 mins',
      subject: '',
      notes: '',
    });
    setIsAddingCall(false);

    addToast({
      type: 'success',
      title: 'Call Note Recorded',
      message: `Call log with ${client.name || 'client'} has been saved.`,
    });
  };

  const handleCreateNote = async ({ title, body }) => {
    if (!body || isSavingNote) return false;
    setIsSavingNote(true);
    try {
      const res = await adminCrmAndLeadsApi.addClientNote({
        leadId: primaryLeadId,
        jobId: primaryJobId,
        title: title || undefined,
        note: body,
      });
      const createdActivity = res?.data?.activity || res?.activity || {
        id: `temp-${Date.now()}`,
        type: 'INTERNAL_NOTE',
        title: title || 'Private Note',
        summary: body,
        metadata: { private: true, title: title || null, fullNote: body },
        createdAt: new Date().toISOString(),
      };
      setClientFile((prev) =>
        prev
          ? {
              ...prev,
              activityTimeline: [createdActivity, ...(prev.activityTimeline || [])],
            }
          : prev
      );
      clientFileCache.clear();
      setIsAddingNote(false);
      addToast({
        type: 'success',
        title: 'Private Note Added',
        message: `Internal note saved to ${client.name}'s activity timeline (hidden from customer).`,
      });
      fetchClientFile(true).catch(() => {});
      triggerLiveRefresh();
      return true;
    } catch (err) {
      addToast({
        type: 'error',
        title: 'Could Not Save Note',
        message: err?.response?.data?.message || err?.message || 'Failed to save internal note.',
      });
      return false;
    } finally {
      setIsSavingNote(false);
    }
  };

  const handleUpdateNote = async (noteId) => {
    const cleanText = String(editingNoteText || '').trim();
    if (!cleanText || isUpdatingNote) return;
    setIsUpdatingNote(true);
    try {
      const cleanTitle = String(editingNoteTitle || '').trim();
      const res = await adminCrmAndLeadsApi.updateClientNote(noteId, { title: cleanTitle, note: cleanText });
      const updatedActivity = res?.data?.activity || res?.activity || null;
      setClientFile((prev) =>
        prev
          ? {
              ...prev,
              activityTimeline: (prev.activityTimeline || []).map((ev) =>
                ev.id === noteId
                  ? updatedActivity || {
                      ...ev,
                      summary: cleanText,
                      metadata: { ...(ev.metadata || {}), private: true, title: cleanTitle || null, fullNote: cleanText },
                    }
                  : ev
              ),
            }
          : prev
      );
      clientFileCache.clear();
      setEditingNoteId(null);
      setEditingNoteTitle('');
      setEditingNoteText('');
      addToast({
        type: 'success',
        title: 'Private Note Updated',
        message: 'Internal note changes saved.',
      });
      fetchClientFile(true).catch(() => {});
      triggerLiveRefresh();
    } catch (err) {
      addToast({
        type: 'error',
        title: 'Could Not Update Note',
        message: err?.response?.data?.message || err?.message || 'Failed to update internal note.',
      });
    } finally {
      setIsUpdatingNote(false);
    }
  };

  const handleCreateComplaint = async (e) => {
    e.preventDefault();
    if (!complaintForm.description.trim()) return;

    try {
      await adminCrmAndLeadsApi.addComplaint({
        leadId: primaryLeadId,
        jobId: primaryJobId,
        title: complaintForm.subject.trim() || `${complaintForm.category} Issue`,
        category: complaintForm.category,
        severity: String(complaintForm.severity || 'MEDIUM').toUpperCase(),
        description: complaintForm.description.trim(),
      });
      clientFileCache.clear();
      await fetchClientFile(true);
      triggerLiveRefresh();
    } catch {
      addComplaint(profileKey, {
        clientName: client.name,
        clientPhone: client.phone,
        clientAddress: client.address,
        category: complaintForm.category,
        severity: complaintForm.severity,
        status: 'Open',
        subject: complaintForm.subject.trim() || `${complaintForm.category} Issue`,
        description: complaintForm.description.trim(),
        assignedTo: complaintForm.assignedTo,
      });
    }

    setComplaintForm({
      category: 'Report Delivery Delay',
      severity: 'Medium',
      subject: '',
      description: '',
      assignedTo: currentAdminName,
    });
    setIsAddingComplaint(false);

    addToast({
      type: 'warning',
      title: 'Complaint Formally Logged',
      message: `Complaint ticket registered for ${client.name || 'client'}.`,
    });
  };

  const handleResolveComplaint = async (complaintId) => {
    if (!resolutionText.trim()) return;

    try {
      await adminCrmAndLeadsApi.resolveComplaint(complaintId, resolutionText.trim());
      clientFileCache.clear();
      await fetchClientFile(true);
      triggerLiveRefresh();
    } catch {
      updateComplaint(profileKey, complaintId, {
        status: 'Resolved',
        resolutionNotes: resolutionText.trim(),
      });
    }

    setResolvingComplaintId(null);
    setResolutionText('');

    addToast({
      type: 'success',
      title: 'Complaint Resolved',
      message: `Complaint ticket ${complaintId} marked as Resolved.`,
    });
  };

  const filteredCalls = calls.filter((c) => {
    if (!searchQuery) return true;
    const q = searchQuery.toLowerCase();
    return (
      c.subject?.toLowerCase().includes(q) ||
      c.notes?.toLowerCase().includes(q) ||
      c.staff?.toLowerCase().includes(q)
    );
  });

  const getInitials = (name) => {
    if (!name) return 'CL';
    return name
      .split(' ')
      .map((part) => part[0])
      .join('')
      .slice(0, 2)
      .toUpperCase();
  };

  if (!isOpen || !asPage) return null;

  return (
    <div className={asPage ? 'p-4 sm:p-6 max-w-7xl mx-auto space-y-5' : 'fixed inset-0 z-50 overflow-y-auto bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5 animate-in fade-in duration-200'}>
      {asPage && (
        <div className="flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => onClose?.()}
            className="inline-flex items-center gap-2 text-xs sm:text-sm font-bold text-slate-600 hover:text-[#0B1F4D] cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" /> Back
          </button>
          <span className="text-xs font-semibold text-slate-500">Full Client File View</span>
        </div>
      )}
      <div className={asPage ? 'bg-white rounded-3xl shadow-sm border border-slate-200/80 w-full overflow-hidden flex flex-col' : 'bg-white rounded-3xl shadow-2xl border border-slate-200/80 w-full max-w-4xl overflow-hidden flex flex-col max-h-[92vh] animate-in zoom-in-95 duration-200'}>

        {/* ================= HEADER SECTION ================= */}
        <div className="bg-[#0B1F4D] text-white p-5 sm:p-6 shrink-0 relative z-10">
          {/* Subtle background glow */}
          <div className="absolute inset-0 overflow-hidden pointer-events-none">
            <div className="absolute top-0 right-0 w-80 h-80 bg-blue-500/10 rounded-full blur-3xl" />
          </div>

          {/* Top Bar: Avatar, Names, Badges, and Close Button */}
          <div className="flex items-start justify-between gap-4 relative z-10">
            <div className="flex items-start gap-4">
              {/* Client Avatar with gradient and ring */}
              <div className="w-13 h-13 rounded-2xl bg-gradient-to-br from-blue-500 to-indigo-600 flex items-center justify-center text-white font-extrabold text-lg shadow-md ring-2 ring-white/20 shrink-0">
                {getInitials(client.name)}
              </div>

              {/* Client Name & High-level Badges */}
              <div className="space-y-1">
                <div className="flex items-center gap-2.5 flex-wrap">
                  <h2 className="text-xl font-bold tracking-tight text-white leading-tight">
                    {isLoadingFile && !client.name ? 'Loading client...' : client.name || 'Unnamed Client'}
                  </h2>
                  <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-white/15 text-slate-100 border border-white/10">
                    {client.clientType || 'Residential Client'}
                  </span>
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-500/20 text-emerald-300 border border-emerald-400/30">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                    {lead?.isHistorical || clientFile?.leads?.some((l) => l.isHistorical) ? 'Archived' : (client.status || 'Active Client')}
                  </span>
                  {(primaryJob?.cancelled || String(primaryLead?.status || '').toUpperCase() === 'LOST') && (
                    <span
                      className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-extrabold bg-rose-500/30 text-rose-200 border border-rose-400/50 uppercase"
                      title={primaryJob?.cancelReason ? `Reason: ${primaryJob.cancelReason}` : 'Service Cancelled'}
                    >
                      Cancelled
                    </span>
                  )}
                </div>

                {/* Contact Pill Row */}
                <div className="flex items-center gap-2.5 pt-1.5 text-xs text-slate-200 flex-wrap">
                  {client.email && (
                    <button
                      type="button"
                      onClick={() => handleCopy(client.email, 'Email')}
                      title="Click to copy email"
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-slate-200 hover:text-white transition-colors cursor-pointer text-[11px]"
                    >
                      <Mail className="w-3.5 h-3.5 text-blue-300" />
                      <span className="font-mono">{client.email}</span>
                      <Copy className="w-2.5 h-2.5 text-slate-400 opacity-70" />
                    </button>
                  )}

                  {client.phone && (
                    <button
                      type="button"
                      onClick={() => handleCopy(client.phone, 'Phone number')}
                      title="Click to copy phone"
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-slate-200 hover:text-white transition-colors cursor-pointer text-[11px]"
                    >
                      <Phone className="w-3.5 h-3.5 text-emerald-300" />
                      <span>{client.phone}</span>
                      <Copy className="w-2.5 h-2.5 text-slate-400 opacity-70" />
                    </button>
                  )}

                  {client.address && (
                    <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white/15 border border-white/15 text-white font-semibold text-[11px] max-w-xs truncate">
                      <MapPin className="w-3.5 h-3.5 text-rose-300 shrink-0" />
                      <span className="truncate">{client.address}{client.postcode && !String(client.address).includes(client.postcode) ? ` (${client.postcode})` : ''}</span>
                    </div>
                  )}

                  {client.clientType === 'COMPANY' && client.clientCompanyName && (
                    <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-indigo-500/30 border border-indigo-300/30 text-indigo-100 text-[11px] font-bold">
                      <Building className="w-3.5 h-3.5 shrink-0" />
                      <span>Company: {client.clientCompanyName}</span>
                    </div>
                  )}

                  {Array.isArray(client.additionalClients) && client.additionalClients.length > 0 && (
                    <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-emerald-500/25 border border-emerald-300/30 text-emerald-100 text-[11px] font-bold">
                      <User className="w-3.5 h-3.5 shrink-0" />
                      <span>
                        +{client.additionalClients.length} Additional: {client.additionalClients.map((a) => a.name).join(', ')}
                      </span>
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Admin-only Edit / Archive / Delete & Close Modal Buttons */}
            <div className="flex items-center gap-2 shrink-0">
              {['ADMIN', 'super_admin', 'admin'].includes(user?.role) && (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      setEditForm({
                        name: client.name || '',
                        phone: client.phone || '',
                        email: client.email || '',
                        propertyAddress: client.address || '',
                        postcode: client.postcode || '',
                        propertyLink: client.propertyLink || '',
                        propertyValue: client.propertyValue != null ? String(client.propertyValue) : '',
                        tenure: client.tenure || '',
                        listedBuilding: client.listedBuilding || '',
                        propertySize: client.propertySize || '',
                        propertyType: client.propertyType || '',
                        uprn: client.uprn || '',
                        bedrooms: client.bedrooms != null && client.bedrooms !== '' ? String(client.bedrooms) : '',
                        serviceType: apiClient?.serviceType || primaryJob?.serviceType || primaryLead?.serviceType || '',
                        clientHomeAddress: client.homeAddress || '',
                        clientHomePostcode: client.homePostcode || '',
                        clientType: client.clientType || 'INDIVIDUAL',
                        clientCompanyName: client.clientCompanyName || '',
                        clientCompanyNumber: client.clientCompanyNumber || '',
                        clientCompanyAddress: client.clientCompanyAddress || '',
                        agentCompanyName: client.agentCompanyName || '',
                        estateAgentName: client.estateAgentName || '',
                        estateAgentPhone: client.estateAgentPhone || '',
                        estateAgentEmail: client.estateAgentEmail || '',
                        accessNotes: client.accessNotes || '',
                        additionalClients: Array.isArray(client.additionalClients) ? client.additionalClients : [],
                      });
                      setEditDetailsMode('all');
                      setEditDetailsOpen(true);
                    }}
                    title="Edit client & property details"
                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 border border-white/20 text-white text-[11px] font-bold transition-all cursor-pointer"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                    <span className="hidden sm:inline">Edit Details</span>
                  </button>
                  {primaryJob && (() => {
                    const topJobRef = primaryJob.reference || `JOB-${primaryJob.id}`;
                    const topJobAddr = primaryJob.propertyAddress || client.address || '';
                    const topMappedJob = {
                      id: primaryJob.id,
                      dbId: primaryJob.id,
                      jobNo: topJobRef,
                      customer: primaryJob.clientName || client.name,
                      customerEmail: primaryJob.clientEmail || client.email,
                      property: topJobAddr,
                      surveyType: primaryJob.serviceType,
                    };
                    return (
                      <div className="relative">
                        <button
                          type="button"
                          onClick={() => setTopQuickActionsOpen((prev) => !prev)}
                          title="Job Operations & Quick Actions"
                          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-blue-500/25 hover:bg-blue-500/35 border border-blue-300/40 text-blue-50 text-[11px] font-bold transition-all cursor-pointer"
                        >
                          <Zap className="w-3.5 h-3.5" />
                          <span className="hidden sm:inline">Quick Actions</span>
                          <ChevronDown className="w-3 h-3" />
                        </button>
                        {topQuickActionsOpen && (
                          <>
                            <div className="fixed inset-0 z-40" onClick={() => setTopQuickActionsOpen(false)} />
                            <div className="absolute right-0 mt-2 w-72 bg-white rounded-2xl shadow-xl border border-slate-200 py-1.5 z-50 text-left max-h-[75vh] overflow-y-auto">
                              <div className="px-3.5 py-1.5 border-b border-slate-100 flex items-center justify-between">
                                <span className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
                                  Job Actions ({topJobRef})
                                </span>
                              </div>
                              <button
                                type="button"
                                onClick={() => {
                                  setTopQuickActionsOpen(false);
                                  navigate(`/admin/jobs/${primaryJob.id}`);
                                }}
                                className="w-full flex items-center gap-2.5 px-3.5 py-2 text-xs font-semibold text-[#0B1F4D] hover:bg-blue-50 transition-colors cursor-pointer text-left"
                              >
                                <Eye className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                                <span>Open Job Workspace</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setTopQuickActionsOpen(false);
                                  setActiveTab('calls');
                                }}
                                className="w-full flex items-center gap-2.5 px-3.5 py-2 text-xs font-semibold text-[#0B1F4D] hover:bg-blue-50 transition-colors cursor-pointer text-left"
                              >
                                <PhoneCall className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                                <span>Call Notes &amp; Complaints</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setTopQuickActionsOpen(false);
                                  navigator.clipboard?.writeText(topJobRef);
                                  addToast({ type: 'success', title: 'Copied', message: `${topJobRef} copied to clipboard.` });
                                }}
                                className="w-full flex items-center gap-2.5 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer text-left"
                              >
                                <Copy className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                                <span>Copy Job Reference</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setTopQuickActionsOpen(false);
                                  if (!topJobAddr) return;
                                  navigator.clipboard?.writeText(topJobAddr);
                                  addToast({ type: 'success', title: 'Copied', message: 'Property address copied.' });
                                }}
                                className="w-full flex items-center gap-2.5 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer text-left"
                              >
                                <MapPin className="w-3.5 h-3.5 text-rose-500 shrink-0" />
                                <span>Copy Property Address</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setTopQuickActionsOpen(false);
                                  navigate(`/admin/jobs/${primaryJob.id}?tab=access`);
                                }}
                                className="w-full flex items-center gap-2.5 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-amber-50 transition-colors cursor-pointer text-left"
                              >
                                <Building2 className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                                <span>View Access &amp; Keys</span>
                              </button>
                              <div className="my-1 border-t border-slate-100" />
                              <button
                                type="button"
                                disabled={quickActionBusy === 'chase'}
                                onClick={async () => {
                                  setTopQuickActionsOpen(false);
                                  setQuickActionBusy('chase');
                                  try {
                                    await dispatchUnbookedBookingReminder(topMappedJob);
                                    addToast({
                                      type: 'success',
                                      title: 'Booking Chase Sent',
                                      message: `Booking reminder sent to ${topMappedJob.customerEmail || 'client'}.`,
                                    });
                                    triggerLiveRefresh();
                                  } catch (err) {
                                    addToast({
                                      type: 'error',
                                      title: 'Chase Failed',
                                      message: err?.message || 'Could not send booking chase.',
                                    });
                                  } finally {
                                    setQuickActionBusy('');
                                  }
                                }}
                                className="w-full flex items-center gap-2.5 px-3.5 py-2 text-xs font-semibold text-blue-800 hover:bg-blue-50 transition-colors cursor-pointer text-left disabled:opacity-50"
                              >
                                <Mail className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                                <span>Send Booking Chase ({primaryJob.bookingReminderCount || 0}/2)</span>
                              </button>
                              <button
                                type="button"
                                disabled={quickActionBusy === 'post'}
                                onClick={async () => {
                                  setTopQuickActionsOpen(false);
                                  setQuickActionBusy('post');
                                  try {
                                    await dispatchPostInspectionUpdate(topMappedJob);
                                    addToast({
                                      type: 'success',
                                      title: 'Post-Survey Update Sent',
                                      message: `Update email sent to ${topMappedJob.customerEmail || 'client'}.`,
                                    });
                                    triggerLiveRefresh();
                                  } catch (err) {
                                    addToast({
                                      type: 'error',
                                      title: 'Dispatch Failed',
                                      message: err?.message || 'Could not send post-survey update.',
                                    });
                                  } finally {
                                    setQuickActionBusy('');
                                  }
                                }}
                                className="w-full flex items-center gap-2.5 px-3.5 py-2 text-xs font-semibold text-amber-800 hover:bg-amber-50 transition-colors cursor-pointer text-left disabled:opacity-50"
                              >
                                <Clock className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                                <span>Send Post-Survey Update</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setTopQuickActionsOpen(false);
                                  setUploadReportJob(topMappedJob);
                                }}
                                className="w-full flex items-center gap-2.5 px-3.5 py-2 text-xs font-semibold text-emerald-800 hover:bg-emerald-50 transition-colors cursor-pointer text-left"
                              >
                                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                                <span>Upload Report &amp; Send PDF</span>
                              </button>
                              {!primaryJob.cancelled && (
                              <button
                                type="button"
                                disabled={quickActionBusy === 'wentAhead'}
                                onClick={() => {
                                  setTopQuickActionsOpen(false);
                                  const defaultDue = primaryJob.reportDueDate
                                    ? new Date(primaryJob.reportDueDate).toISOString().slice(0, 10)
                                    : new Date(Date.now() + 5 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
                                  setWentAheadDueModal({ job: primaryJob, refLabel: topJobRef, date: defaultDue });
                                }}
                                className="w-full flex items-center gap-2.5 px-3.5 py-2 text-xs font-semibold text-emerald-800 hover:bg-emerald-50 transition-colors cursor-pointer text-left disabled:opacity-50"
                              >
                                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                                <span>Confirm Inspection Went Ahead</span>
                              </button>
                              )}
                              <div className="my-1 border-t border-slate-100" />
                              <button
                                type="button"
                                onClick={() => {
                                  setTopQuickActionsOpen(false);
                                  setActiveTab('overview');
                                  setNextSurveyType(primaryJob.serviceType || '');
                                  setShowChangeSurveyType(true);
                                  setTimeout(() => {
                                    document.getElementById('sb-quick-actions')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
                                  }, 80);
                                }}
                                className="w-full flex items-center gap-2.5 px-3.5 py-2 text-xs font-semibold text-[#0B1F4D] hover:bg-indigo-50 transition-colors cursor-pointer text-left"
                              >
                                <FileCheck2 className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
                                <span>Change Survey Type</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setTopQuickActionsOpen(false);
                                  navigate(`/admin/jobs/${primaryJob.id}`);
                                }}
                                className="w-full flex items-center gap-2.5 px-3.5 py-2 text-xs font-semibold text-rose-800 hover:bg-rose-50 transition-colors cursor-pointer text-left"
                              >
                                <CalendarClock className="w-3.5 h-3.5 text-rose-600 shrink-0" />
                                <span>Rearrange Inspection / Assign</span>
                              </button>
                              {!primaryJob.cancelled && String(primaryJob.stage || '').toUpperCase() !== 'COMPLETE' && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setTopQuickActionsOpen(false);
                                    setCancelJobReason('');
                                    setCancelJobTarget(primaryJob);
                                  }}
                                  className="w-full flex items-center gap-2.5 px-3.5 py-2 text-xs font-semibold text-amber-900 hover:bg-amber-50 transition-colors cursor-pointer text-left"
                                >
                                  <Ban className="w-3.5 h-3.5 text-amber-700 shrink-0" />
                                  <span>Cancel Job</span>
                                </button>
                              )}
                              <button
                                type="button"
                                disabled={quickActionBusy === 'deleteJob'}
                                onClick={async () => {
                                  setTopQuickActionsOpen(false);
                                  if (!window.confirm(`Permanently delete survey job ${topJobRef}?`)) return;
                                  setQuickActionBusy('deleteJob');
                                  try {
                                    await adminSurveyJobsApi.deleteJob(primaryJob.id);
                                    addToast({
                                      type: 'success',
                                      title: 'Job Deleted',
                                      message: `${topJobRef} has been deleted.`,
                                    });
                                    triggerLiveRefresh();
                                  } catch (err) {
                                    addToast({
                                      type: 'error',
                                      title: 'Delete Failed',
                                      message: err?.message || 'Could not delete survey job.',
                                    });
                                  } finally {
                                    setQuickActionBusy('');
                                  }
                                }}
                                className="w-full flex items-center gap-2.5 px-3.5 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-50 transition-colors cursor-pointer text-left disabled:opacity-50"
                              >
                                <Trash2 className="w-3.5 h-3.5 text-rose-600 shrink-0" />
                                <span>Delete Survey Job</span>
                              </button>
                            </div>
                          </>
                        )}
                      </div>
                    );
                  })()}
                  {!apiJobs[0] && primaryLead?.id && String(primaryLead.status || '').toUpperCase() !== 'LOST' && (
                    <button
                      type="button"
                      onClick={() => {
                        setCancelLeadReason('');
                        setCancelLeadTarget(primaryLead);
                      }}
                      title="Cancel Service / Mark Lead Cancelled"
                      className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-amber-500/25 hover:bg-amber-500/35 border border-amber-300/40 text-amber-100 text-[11px] font-bold transition-all cursor-pointer"
                    >
                      <Ban className="w-3.5 h-3.5" />
                      <span className="hidden sm:inline">Cancel</span>
                    </button>
                  )}
                  {lead?.isHistorical || clientFile?.leads?.some((l) => l.isHistorical) ? (
                    <button
                      type="button"
                      onClick={async () => {
                        try {
                          await adminCrmAndLeadsApi.unarchiveClientFile({
                            email: client.email || undefined,
                            leadId: lead?.dbId || lead?.id || undefined,
                            jobId: jobId || undefined,
                            contactId: contactId || undefined,
                          });
                          clientFileCache.clear();
                          addToast({ type: 'success', title: 'Client Unarchived', message: `${client.name} is now active.` });
                          triggerLiveRefresh();
                          onClose();
                        } catch (err) {
                          addToast({
                            type: 'error',
                            title: 'Unarchive Failed',
                            message: err?.response?.data?.message || err?.message || 'Could not unarchive client.',
                          });
                        }
                      }}
                      title="Restore archived client to active"
                      className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-300/30 text-emerald-100 text-[11px] font-bold transition-all cursor-pointer"
                    >
                      <Archive className="w-3.5 h-3.5" />
                      <span className="hidden sm:inline">Unarchive</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        setDeleteConfirmInput('');
                        setClientActionModal('archive');
                      }}
                      title="Archive client / duplicate lead"
                      className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-amber-500/20 hover:bg-amber-500/30 border border-amber-300/30 text-amber-100 text-[11px] font-bold transition-all cursor-pointer"
                    >
                      <Archive className="w-3.5 h-3.5" />
                      <span className="hidden sm:inline">Archive</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setDeleteConfirmInput('');
                      setClientActionModal('delete');
                    }}
                    title="Permanently delete client / test account"
                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-rose-500/20 hover:bg-rose-500/35 border border-rose-300/30 text-rose-100 text-[11px] font-bold transition-all cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span className="hidden sm:inline">Delete</span>
                  </button>
                </>
              )}
              <button
                onClick={onClose}
                className="p-2 rounded-xl bg-white/10 hover:bg-white/20 text-slate-200 hover:text-white transition-all cursor-pointer shrink-0"
                aria-label="Close modal"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>
        </div>

        {/* ================= NAVIGATION TABS BAR ================= */}
        <div className="bg-slate-50 border-b border-slate-200 px-5 sm:px-6 shrink-0 flex items-center justify-between gap-3 overflow-x-auto">
          <div className="flex items-center gap-1 sm:gap-2 whitespace-nowrap">
            {/* Tab 0: Overview */}
            <button
              onClick={() => setActiveTab('overview')}
              className={`py-3.5 px-3 sm:px-3.5 text-xs font-bold transition-all relative cursor-pointer flex items-center gap-2 border-b-2 ${activeTab === 'overview'
                ? 'border-emerald-600 text-emerald-600'
                : 'border-transparent text-slate-600 hover:text-slate-900'
                }`}
            >
              <Building
                className={`w-4 h-4 ${activeTab === 'overview' ? 'text-emerald-600' : 'text-slate-400'
                  }`}
              />
              <span>Overview</span>
            </button>

            {/* Tab 1: Communication History (Calls & Messages) */}
            <button
              onClick={() => setActiveTab('calls')}
              className={`py-3.5 px-3 sm:px-3.5 text-xs font-bold transition-all relative cursor-pointer flex items-center gap-2 border-b-2 ${activeTab === 'calls'
                ? 'border-[#2563EB] text-[#2563EB]'
                : 'border-transparent text-slate-600 hover:text-slate-900'
                }`}
            >
              <PhoneCall className={`w-4 h-4 ${activeTab === 'calls' ? 'text-[#2563EB]' : 'text-slate-400'}`} />
              <span>Notes &amp; Calls</span>
              <span
                className={`px-2 py-0.5 rounded-full text-[10px] font-mono font-bold ${activeTab === 'calls'
                  ? 'bg-blue-100 text-blue-700'
                  : 'bg-slate-200 text-slate-600'
                  }`}
              >
                {calls.length + apiMessages.length}
              </span>
            </button>

            {/* Tab 2: Complaints */}
            <button
              onClick={() => setActiveTab('complaints')}
              className={`py-3.5 px-3 sm:px-3.5 text-xs font-bold transition-all relative cursor-pointer flex items-center gap-2 border-b-2 ${activeTab === 'complaints'
                ? 'border-rose-600 text-rose-600'
                : 'border-transparent text-slate-600 hover:text-slate-900'
                }`}
            >
              <AlertTriangle
                className={`w-4 h-4 ${activeTab === 'complaints' ? 'text-rose-600' : 'text-slate-400'
                  }`}
              />
              <span>Complaints</span>
              {openComplaintsCount > 0 ? (
                <span className="px-2 py-0.5 rounded-full text-[10px] font-mono font-bold bg-rose-500 text-white animate-pulse">
                  {openComplaintsCount} Active
                </span>
              ) : (
                <span
                  className={`px-2 py-0.5 rounded-full text-[10px] font-mono font-bold ${activeTab === 'complaints'
                    ? 'bg-rose-100 text-rose-700'
                    : 'bg-slate-200 text-slate-600'
                    }`}
                >
                  {complaints.length}
                </span>
              )}
            </button>

            {/* Tab 3: Quotes */}
            <button
              onClick={() => setActiveTab('quotes')}
              className={`py-3.5 px-3 sm:px-3.5 text-xs font-bold transition-all relative cursor-pointer flex items-center gap-2 border-b-2 ${activeTab === 'quotes'
                ? 'border-indigo-600 text-indigo-600'
                : 'border-transparent text-slate-600 hover:text-slate-900'
                }`}
            >
              <Receipt
                className={`w-4 h-4 ${activeTab === 'quotes' ? 'text-indigo-600' : 'text-slate-400'
                  }`}
              />
              <span>Quotes</span>
              <span className="px-2 py-0.5 rounded-full text-[10px] font-mono font-bold bg-slate-200 text-slate-600">
                {apiQuotes.length}
              </span>
            </button>

            {/* Tab 4: Documents / Terms / Invoices */}
            <button
              onClick={() => setActiveTab('documents')}
              className={`py-3.5 px-3 sm:px-3.5 text-xs font-bold transition-all relative cursor-pointer flex items-center gap-2 border-b-2 ${activeTab === 'documents'
                ? 'border-amber-600 text-amber-600'
                : 'border-transparent text-slate-600 hover:text-slate-900'
                }`}
            >
              <FileText
                className={`w-4 h-4 ${activeTab === 'documents' ? 'text-amber-600' : 'text-slate-400'
                  }`}
              />
              <span>Docs / Terms / Invoices</span>
            </button>

            {/* Tab 5: Emails */}
            <button
              onClick={() => setActiveTab('emails')}
              className={`py-3.5 px-3 sm:px-3.5 text-xs font-bold transition-all relative cursor-pointer flex items-center gap-2 border-b-2 ${activeTab === 'emails'
                ? 'border-sky-600 text-sky-600'
                : 'border-transparent text-slate-600 hover:text-slate-900'
                }`}
            >
              <Mail className={`w-4 h-4 ${activeTab === 'emails' ? 'text-sky-600' : 'text-slate-400'}`} />
              <span>Emails</span>
              <span
                className={`px-2 py-0.5 rounded-full text-[10px] font-mono font-bold ${activeTab === 'emails' ? 'bg-sky-100 text-sky-700' : 'bg-slate-200 text-slate-600'
                  }`}
              >
                {apiEmails.length}
              </span>
            </button>

            {/* Tab 6: Activity Timeline */}
            <button
              onClick={() => setActiveTab('timeline')}
              className={`py-3.5 px-3 sm:px-3.5 text-xs font-bold transition-all relative cursor-pointer flex items-center gap-2 border-b-2 ${activeTab === 'timeline'
                ? 'border-violet-600 text-violet-600'
                : 'border-transparent text-slate-600 hover:text-slate-900'
                }`}
            >
              <History className={`w-4 h-4 ${activeTab === 'timeline' ? 'text-violet-600' : 'text-slate-400'}`} />
              <span>Activity Timeline</span>
              <span
                className={`px-2 py-0.5 rounded-full text-[10px] font-mono font-bold ${activeTab === 'timeline' ? 'bg-violet-100 text-violet-700' : 'bg-slate-200 text-slate-600'
                  }`}
              >
                {apiTimeline.length}
              </span>
            </button>
          </div>

          <div className="hidden sm:flex items-center text-xs text-slate-400 font-mono shrink-0">
            {isLoadingFile ? (
              <span className="text-blue-600 font-semibold">Syncing...</span>
            ) : (
              <>REF: <strong className="text-slate-700 ml-1 font-bold">{client.id}</strong></>
            )}
          </div>
        </div>

        {/* Overview Quick-Jump Strip (No Double Sidebar) */}
        {activeTab === 'overview' && (
          <div className="px-5 sm:px-6 py-2 bg-white border-b border-slate-200/80 flex items-center gap-2 overflow-x-auto text-[11px]">
            <span className="font-bold uppercase tracking-wider text-slate-400 shrink-0">Jump to:</span>
            {[
              { id: 'sb-whats-next', label: "What's Next?" },
              { id: 'sb-contacts', label: 'Contacts & Quote' },
              { id: 'sb-general', label: 'General Info' },
              { id: 'sb-property', label: 'Property & Access' },
              { id: 'sb-booking-notes', label: 'Booking Notes' },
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

        {/* Admin Progress Tracker (Quote Requested -> Proposal Issued -> Terms -> Paid -> Booked -> Released) */}
        <div className="px-5 sm:px-6 pt-4 bg-slate-50/40">
          <AdminStageTracker
            clientFile={clientFile}
            preferredJobId={jobId}
            preferredLeadId={lead?.dbId || (typeof lead?.id === 'number' ? lead.id : null)}
            title="Client Progress Tracker"
            onStepClick={(stepKey, ctx) => {
              if (stepKey === 'payment_received') {
                if (ctx?.isDone) {
                  setActiveTab('documents');
                  return;
                }
                const targetJob = ctx?.job || apiJobs[0] || null;
                const invoicesList = Array.isArray(ctx?.invoices) && ctx.invoices.length > 0
                  ? ctx.invoices
                  : (Array.isArray(targetJob?.invoices) ? targetJob.invoices : []);
                const unpaidInv = invoicesList.find(
                  (inv) => String(inv?.status || '').toUpperCase() !== 'PAID'
                );
                if (!unpaidInv && !targetJob?.id) {
                  addToast({
                    type: 'info',
                    title: 'No Job / Invoice Yet',
                    message: 'Please issue terms or create a job before confirming payment.',
                  });
                  return;
                }
                const fallbackAmount =
                  unpaidInv?.total ??
                  unpaidInv?.totalAmount ??
                  ctx?.quotes?.[0]?.totalAmount ??
                  targetJob?.totalIncVat ??
                  targetJob?.fee ??
                  '';
                setConfirmPaymentModal({
                  job: targetJob,
                  invoice: unpaidInv || null,
                  amount: fallbackAmount ? String(fallbackAmount) : '',
                  reference: unpaidInv?.invoiceNumber || targetJob?.reference || '',
                  method: 'BACS_TRANSFER',
                });
                return;
              }
              if (stepKey === 'quote' || stepKey === 'quote_accepted') {
                setActiveTab('quotes');
              } else if (stepKey === 'terms_sent' || stepKey === 'terms_signed') {
                setActiveTab('documents');
              } else if (stepKey === 'booked') {
                const targetJob = ctx?.job || apiJobs[0] || null;
                if (targetJob?.id) {
                  navigate(`/admin/jobs/${targetJob.id}`);
                } else {
                  addToast({
                    type: 'info',
                    title: 'No Survey Job Yet',
                    message: 'Please create or link a survey job before booking an inspection.',
                  });
                }
              } else if (stepKey === 'preparing_report') {
                const targetJob = ctx?.job || apiJobs[0] || null;
                if (targetJob?.id) {
                  const defaultDue = targetJob.reportDueDate
                    ? new Date(targetJob.reportDueDate).toISOString().slice(0, 10)
                    : new Date(Date.now() + 5 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
                  setWentAheadDueModal({
                    job: targetJob,
                    refLabel: targetJob.reference || `JOB-${targetJob.id}`,
                    date: defaultDue,
                  });
                } else {
                  addToast({
                    type: 'info',
                    title: 'No Survey Job Yet',
                    message: 'Please create or link a survey job first.',
                  });
                }
              } else if (stepKey === 'completed') {
                const targetJob = ctx?.job || apiJobs[0] || null;
                if (ctx?.isDone) {
                  setActiveTab('documents');
                } else if (targetJob?.id) {
                  setUploadReportJob(targetJob);
                } else {
                  addToast({
                    type: 'info',
                    title: 'No Survey Job Yet',
                    message: 'Please create or link a survey job before uploading a report.',
                  });
                }
              }
            }}
          />
        </div>

        {/* ================= CONTENT BODY ================= */}
        <div className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-5 bg-slate-50/40">

          {/* ================================================= */}
          {/* TAB 1: CALL & COMMUNICATION NOTES                 */}
          {/* ================================================= */}
          {
            activeTab === 'calls' && (
              <div className="space-y-4">
                {/* Action Toolbar */}
                <div className="bg-white p-4 rounded-2xl border border-slate-200/90 shadow-2xs flex items-center justify-between flex-wrap gap-3">
                  <div>
                    <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                      <PhoneCall className="w-4 h-4 text-[#2563EB]" />
                      Call &amp; Telephone Discussion Logs
                    </h3>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Chronological record of inbound client queries, outbound updates, and staff notes.
                    </p>
                  </div>

                  <div className="flex items-center gap-2 flex-wrap">
                    <button
                      type="button"
                      onClick={() => {
                        setIsAddingCall(false);
                        setIsAddingNote((prev) => !prev);
                      }}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold transition-all shadow-xs cursor-pointer"
                    >
                      <FileText className="w-3.5 h-3.5" />
                      <span>{isAddingNote ? 'Close Note' : 'Add Note (Private)'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setIsAddingNote(false);
                        setIsAddingCall((prev) => !prev);
                      }}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#0B1F4D] hover:bg-[#162E6E] text-white text-xs font-bold transition-all shadow-xs cursor-pointer"
                    >
                      <PhoneCall className="w-3.5 h-3.5" />
                      <span>{isAddingCall ? 'Close Call Form' : 'Log Call'}</span>
                    </button>
                  </div>
                </div>

                {/* Form to add a simple private internal note */}
                {isAddingNote && (
                  <InternalNoteForm
                    isSaving={isSavingNote}
                    onCancel={() => setIsAddingNote(false)}
                    onSubmit={handleCreateNote}
                  />
                )}

                {/* Form to log new call note */}
                {isAddingCall && (
                  <form
                    onSubmit={handleCreateCall}
                    className="p-5 bg-white rounded-2xl border-2 border-blue-200/90 shadow-sm space-y-4 animate-in fade-in slide-in-from-top-3 duration-200"
                  >
                    <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                      <span className="text-xs font-bold text-[#0B1F4D] uppercase tracking-wider flex items-center gap-2">
                        <Clock className="w-4 h-4 text-[#2563EB]" />
                        Record New Call Entry (Auto Timestamped)
                      </span>
                      <span className="text-[11px] font-mono text-slate-500 bg-slate-100 px-2.5 py-1 rounded-lg">
                        {new Date().toLocaleDateString('en-GB')} at {new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}
                      </span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
                      <div>
                        <label className="block text-[11px] font-bold text-slate-700 mb-1">
                          Call Direction *
                        </label>
                        <select
                          value={callForm.direction}
                          onChange={(e) => setCallForm({ ...callForm, direction: e.target.value })}
                          className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-800 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/30"
                        >
                          <option value="Inbound">Inbound (Incoming call)</option>
                          <option value="Outbound">Outbound (Outgoing call)</option>
                        </select>
                      </div>

                      <div>
                        <label className="block text-[11px] font-bold text-slate-700 mb-1">
                          Call With *
                        </label>
                        <select
                          value={callForm.party || 'Client'}
                          onChange={(e) => setCallForm({ ...callForm, party: e.target.value })}
                          className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-800 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/30"
                        >
                          <option value="Client">Client</option>
                          <option value="Estate Agent">Estate Agent</option>
                          <option value="Vendor">Vendor</option>
                          <option value="Surveyor">Surveyor</option>
                          <option value="Other">Other</option>
                        </select>
                      </div>

                      <div>
                        <label className="block text-[11px] font-bold text-slate-700 mb-1">
                          Logged By Staff Member *
                        </label>
                        <select
                          value={callForm.staff}
                          onChange={(e) => setCallForm({ ...callForm, staff: e.target.value })}
                          className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-800 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/30"
                        >
                          {currentAdminName ? (
                            <option value={currentAdminName}>{currentAdminName} (Admin)</option>
                          ) : (
                            <option value="">Select staff member</option>
                          )}
                          <option value="NJS Operations Desk">NJS Operations Desk</option>
                          <option value="Assigned Surveyor">Assigned Surveyor</option>
                        </select>
                      </div>

                      <div>
                        <label className="block text-[11px] font-bold text-slate-700 mb-1">
                          Call Duration
                        </label>
                        <input
                          type="text"
                          placeholder="e.g. 5 mins"
                          value={callForm.duration}
                          onChange={(e) => setCallForm({ ...callForm, duration: e.target.value })}
                          className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-800 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/30"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 mb-1">
                        Subject / Reason for Call
                      </label>
                      <input
                        type="text"
                        placeholder="e.g. Client called asking about surveyor arrival window"
                        value={callForm.subject}
                        onChange={(e) => setCallForm({ ...callForm, subject: e.target.value })}
                        className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-800 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/30"
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 mb-1">
                        Call Discussion Notes &amp; Client Feedback *
                      </label>
                      <textarea
                        rows="3"
                        required
                        placeholder="Detailed record of what the client said, questions raised, instructions given, and follow-up agreed..."
                        value={callForm.notes}
                        onChange={(e) => setCallForm({ ...callForm, notes: e.target.value })}
                        className="w-full p-3 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-800 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/30"
                      />
                    </div>

                    <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                      <button
                        type="button"
                        onClick={() => setIsAddingCall(false)}
                        className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-600 hover:bg-slate-100 cursor-pointer"
                      >
                        Cancel
                      </button>
                      <button
                        type="submit"
                        className="px-5 py-2 rounded-xl bg-[#0B1F4D] text-white text-xs font-bold hover:bg-[#162E6E] shadow-sm cursor-pointer"
                      >
                        Save Call Log
                      </button>
                    </div>
                  </form>
                )}

                {/* Call history list */}
                {calls.length === 0 ? (
                  <div className="p-10 text-center bg-white rounded-2xl border border-slate-200/90">
                    <PhoneCall className="w-10 h-10 text-slate-300 mx-auto mb-2.5" />
                    <p className="text-sm font-bold text-slate-800">No telephone call notes logged yet</p>
                    <p className="text-xs text-slate-500 mt-1">
                      Click &quot;Log Call Note&quot; above to record an inbound or outbound call with {client.name}.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {calls.map((call) => (
                      <div
                        key={call.id}
                        className="bg-white p-4 sm:p-5 rounded-2xl border border-slate-200/90 shadow-2xs hover:border-slate-300 transition-all space-y-3"
                      >
                        {/* Top Header of Call Card */}
                        <div className="flex items-center justify-between flex-wrap gap-2.5">
                          <div className="flex items-center gap-2.5 flex-wrap">
                            <span
                              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-bold ${call.direction === 'Inbound'
                                ? 'bg-emerald-50 text-emerald-800 border border-emerald-200/80'
                                : 'bg-blue-50 text-blue-800 border border-blue-200/80'
                                }`}
                            >
                              {call.direction === 'Inbound' ? (
                                <PhoneIncoming className="w-3.5 h-3.5 text-emerald-600" />
                              ) : (
                                <PhoneOutgoing className="w-3.5 h-3.5 text-blue-600" />
                              )}
                              {call.direction} Call
                            </span>

                            <span className="text-sm font-bold text-slate-900">{call.subject}</span>
                          </div>

                          <div className="flex items-center gap-3 text-xs text-slate-500">
                            <span className="flex items-center gap-1.5 font-medium text-slate-600 bg-slate-50 px-2.5 py-1 rounded-lg border border-slate-200/60">
                              <Clock className="w-3.5 h-3.5 text-slate-400" />
                              {call.timestamp}
                            </span>
                            <span className="font-medium bg-slate-50 px-2.5 py-1 rounded-lg border border-slate-200/60">
                              Duration: {call.duration}
                            </span>
                            {call.dbId && (
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingCallId(call.dbId);
                                  setEditingCallText(call.notes || '');
                                }}
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-blue-50 text-slate-700 hover:text-blue-700 font-semibold cursor-pointer"
                              >
                                <Pencil className="w-3 h-3" /> Edit
                              </button>
                            )}
                          </div>
                        </div>

                        {/* Content of Note */}
                        {editingCallId === call.dbId && call.dbId ? (
                          <div className="space-y-2">
                            <textarea
                              rows={3}
                              value={editingCallText}
                              onChange={(e) => setEditingCallText(e.target.value)}
                              className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl bg-white text-slate-800"
                            />
                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                disabled={savingCallEdit}
                                onClick={async () => {
                                  if (!editingCallText.trim()) {
                                    addToast({ type: 'error', title: 'Note Required', message: 'Note content cannot be empty.' });
                                    return;
                                  }
                                  setSavingCallEdit(true);
                                  try {
                                    await api.patch(`/crm-and-leads/call-logs/${call.dbId}`, { summary: editingCallText.trim() });
                                    setEditingCallId(null);
                                    setEditingCallText('');
                                    addToast({ type: 'success', title: 'Note Updated', message: 'Call note changes saved.' });
                                    clientFileCache.clear();
                                    await fetchClientFile(true);
                                  } catch (err) {
                                    addToast({ type: 'error', title: 'Error', message: err?.message || 'Failed to update note.' });
                                  } finally {
                                    setSavingCallEdit(false);
                                  }
                                }}
                                className="px-3 py-1 rounded-lg bg-[#0B1F4D] text-white text-xs font-bold cursor-pointer disabled:opacity-50"
                              >
                                {savingCallEdit ? 'Saving...' : 'Save'}
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingCallId(null);
                                  setEditingCallText('');
                                }}
                                className="px-3 py-1 rounded-lg bg-slate-200 text-slate-700 text-xs font-bold cursor-pointer"
                              >
                                Cancel
                              </button>
                            </div>
                          </div>
                        ) : (
                          <div className="bg-slate-50/80 p-3.5 rounded-xl border border-slate-200/70 text-xs text-slate-700 leading-relaxed font-normal">
                            {call.notes}
                          </div>
                        )}

                        {/* Footer of Call Card */}
                        <div className="flex items-center justify-between text-xs text-slate-500 pt-1 flex-wrap gap-2">
                          <div className="flex items-center gap-1.5">
                            <User className="w-3.5 h-3.5 text-slate-400" />
                            <span>Logged by:</span>
                            <strong className="text-slate-800 font-semibold">{call.staff}</strong>
                          </div>

                          {call.tags && call.tags.length > 0 && (
                            <div className="flex items-center gap-1.5 flex-wrap">
                              {call.tags.map((tag, idx) => (
                                <span
                                  key={idx}
                                  className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md bg-slate-100 text-slate-600 text-[11px] font-medium border border-slate-200/60"
                                >
                                  <Tag className="w-2.5 h-2.5 text-slate-400" />
                                  {tag}
                                </span>
                              ))}
                            </div>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {/* Separated Admin / Private Notes Section */}
                {(() => {
                  const privateNotes = (apiTimeline || []).filter((ev) => {
                    const t = String(ev?.type || '').toUpperCase();
                    const title = String(ev?.title || '').toLowerCase();
                    return t === 'INTERNAL_NOTE' || t === 'NOTE_ADDED' || title.includes('note');
                  });
                  return (
                    <div className="bg-amber-50/80 p-5 rounded-2xl border-2 border-amber-400/80 shadow-sm space-y-3 mt-4 overflow-hidden">
                      <div className="-mx-5 -mt-5 px-5 py-3 mb-3 bg-amber-100/90 border-b border-amber-300 flex items-center justify-between">
                        <h4 className="text-sm font-extrabold uppercase tracking-wider text-amber-950 flex items-center gap-2">
                          <FileText className="w-4 h-4 text-amber-700" />
                          Admin / Private Notes ({privateNotes.length + (lead?.notes ? 1 : 0)})
                        </h4>
                        <span className="text-[11px] font-semibold text-amber-900">Separated from Call Logs</span>
                      </div>
                      {lead?.notes && (
                        <div className="p-3.5 rounded-xl bg-white border border-amber-300 shadow-2xs text-xs text-slate-800">
                          <div className="font-bold text-[#0B1F4D] mb-1">Lead Note</div>
                          <div className="whitespace-pre-wrap">{lead.notes}</div>
                        </div>
                      )}
                      {privateNotes.length === 0 && !lead?.notes ? (
                        <p className="text-xs font-medium text-amber-900/70">No private admin notes recorded yet.</p>
                      ) : (
                        <div className="space-y-2.5">
                          {privateNotes.map((ev) => {
                            const noteTitle = ev.metadata?.title || ev.title || 'Private Note';
                            const noteBody = ev.metadata?.fullNote || ev.summary || ev.description || ev.content || '';
                            const isEditing = editingNoteId === ev.id;
                            const canEdit = typeof ev.id === 'number' || (typeof ev.id === 'string' && /^\d+$/.test(ev.id));
                            return (
                              <div key={ev.id} className="p-3.5 rounded-xl bg-white border border-amber-300 shadow-2xs text-xs text-slate-800">
                                <div className="flex items-center justify-between gap-2 text-[11px] text-slate-600 mb-1">
                                  <span className="font-bold text-[#0B1F4D]">{noteTitle}</span>
                                  <div className="flex items-center gap-2">
                                    <span>{ev.createdAt ? new Date(ev.createdAt).toLocaleString('en-GB') : ''}</span>
                                    {canEdit && !isEditing && (
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setEditingNoteId(ev.id);
                                          setEditingNoteTitle(ev.metadata?.title || ev.title || '');
                                          setEditingNoteText(noteBody);
                                        }}
                                        className="px-2 py-0.5 rounded-md bg-amber-100 hover:bg-amber-200 text-amber-950 font-semibold transition-colors cursor-pointer"
                                      >
                                        Edit
                                      </button>
                                    )}
                                  </div>
                                </div>
                                {isEditing ? (
                                  <div className="space-y-2 mt-1.5">
                                    <input
                                      type="text"
                                      placeholder="Note Title (optional)"
                                      value={editingNoteTitle}
                                      onChange={(e) => setEditingNoteTitle(e.target.value)}
                                      className="w-full rounded-lg border border-amber-300 bg-white px-3 py-1.5 text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-amber-400"
                                    />
                                    <textarea
                                      rows={4}
                                      value={editingNoteText}
                                      onChange={(e) => setEditingNoteText(e.target.value)}
                                      className="w-full rounded-lg border border-amber-300 bg-white px-3 py-2 text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-amber-400"
                                    />
                                    <div className="flex items-center justify-end gap-2">
                                      <button
                                        type="button"
                                        disabled={isUpdatingNote}
                                        onClick={() => {
                                          setEditingNoteId(null);
                                          setEditingNoteTitle('');
                                          setEditingNoteText('');
                                        }}
                                        className="px-3 py-1 rounded-lg border border-slate-300 text-slate-700 hover:bg-slate-50 font-semibold cursor-pointer"
                                      >
                                        Cancel
                                      </button>
                                      <button
                                        type="button"
                                        disabled={isUpdatingNote || !editingNoteText.trim()}
                                        onClick={() => handleUpdateNote(ev.id)}
                                        className="px-3 py-1 rounded-lg bg-[#0B1F4D] hover:bg-[#142d6b] text-white font-semibold disabled:opacity-50 cursor-pointer"
                                      >
                                        {isUpdatingNote ? 'Saving...' : 'Save Note'}
                                      </button>
                                    </div>
                                  </div>
                                ) : (
                                  <div className="whitespace-pre-wrap">{noteBody}</div>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  );
                })()}
              </div>
            )
          }

          {/* ================================================= */}
          {/* TAB 2: DEDICATED COMPLAINTS REGISTER              */}
          {/* ================================================= */}
          {
            activeTab === 'complaints' && (
              <div className="space-y-4">
                {/* Action Toolbar */}
                <div className="bg-white p-4 rounded-2xl border border-slate-200/90 shadow-2xs flex items-center justify-between flex-wrap gap-3">
                  <div>
                    <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                      <ShieldAlert className="w-4 h-4 text-rose-600" />
                      Dedicated Client Complaints &amp; Escalations Log
                    </h3>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Formal record of client grievances, delay disputes, surveyor conduct, and resolution outcomes.
                    </p>
                  </div>

                  <button
                    onClick={() => setIsAddingComplaint(!isAddingComplaint)}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold transition-all shadow-xs cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>{isAddingComplaint ? 'Close Form' : 'Log New Complaint'}</span>
                  </button>
                </div>

                {/* Form to log complaint */}
                {isAddingComplaint && (
                  <form
                    onSubmit={handleCreateComplaint}
                    className="p-5 bg-white rounded-2xl border-2 border-rose-200 shadow-sm space-y-4 animate-in fade-in slide-in-from-top-3 duration-200"
                  >
                    <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                      <span className="text-xs font-bold text-rose-900 uppercase tracking-wider flex items-center gap-2">
                        <AlertTriangle className="w-4 h-4 text-rose-600" />
                        Register Formal Customer Complaint
                      </span>
                      <span className="text-[11px] font-mono text-slate-500 bg-slate-100 px-2.5 py-1 rounded-lg">
                        {new Date().toLocaleDateString('en-GB')} at {new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}
                      </span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                      <div>
                        <label className="block text-[11px] font-bold text-slate-700 mb-1">
                          Complaint Category *
                        </label>
                        <select
                          value={complaintForm.category}
                          onChange={(e) => setComplaintForm({ ...complaintForm, category: e.target.value })}
                          className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-800 focus:bg-white focus:outline-none focus:ring-2 focus:ring-rose-500/30"
                        >
                          <option value="Report Delivery Delay">Report Delivery Delay</option>
                          <option value="Valuation Discrepancy">Valuation Discrepancy</option>
                          <option value="Surveyor Punctuality / Conduct">Surveyor Punctuality / Conduct</option>
                          <option value="Booking Reschedule">Booking Reschedule</option>
                          <option value="Quote Pricing Query">Quote Pricing Query</option>
                          <option value="Access & Key Problem">Access &amp; Key Problem</option>
                          <option value="General Dissatisfaction">General Dissatisfaction</option>
                        </select>
                      </div>

                      <div>
                        <label className="block text-[11px] font-bold text-slate-700 mb-1">
                          Severity Level *
                        </label>
                        <select
                          value={complaintForm.severity}
                          onChange={(e) => setComplaintForm({ ...complaintForm, severity: e.target.value })}
                          className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-800 focus:bg-white focus:outline-none focus:ring-2 focus:ring-rose-500/30"
                        >
                          <option value="Low">Low (Informational query)</option>
                          <option value="Medium">Medium (Discontent / Delay)</option>
                          <option value="High">High (Threatening cancellation / legal)</option>
                        </select>
                      </div>

                      <div>
                        <label className="block text-[11px] font-bold text-slate-700 mb-1">
                          Assigned Handler *
                        </label>
                        <select
                          value={complaintForm.assignedTo}
                          onChange={(e) => setComplaintForm({ ...complaintForm, assignedTo: e.target.value })}
                          className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-800 focus:bg-white focus:outline-none focus:ring-2 focus:ring-rose-500/30"
                        >
                          {currentAdminName ? (
                            <option value={currentAdminName}>{currentAdminName} (Admin Lead)</option>
                          ) : (
                            <option value="">Select handler</option>
                          )}
                          <option value="NJS Operations Desk">NJS Operations Desk</option>
                          <option value="Assigned Surveyor">Assigned Surveyor</option>
                        </select>
                      </div>
                    </div>

                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 mb-1">
                        Complaint Headline / Summary
                      </label>
                      <input
                        type="text"
                        placeholder="Brief headline e.g. Inspection slot moved without 24hr prior notice"
                        value={complaintForm.subject}
                        onChange={(e) => setComplaintForm({ ...complaintForm, subject: e.target.value })}
                        className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-800 focus:bg-white focus:outline-none focus:ring-2 focus:ring-rose-500/30"
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 mb-1">
                        Full Complaint Details (What the client said) *
                      </label>
                      <textarea
                        rows="3"
                        required
                        placeholder="State exact grievances raised by the customer, time issues, or report accuracy disputes..."
                        value={complaintForm.description}
                        onChange={(e) => setComplaintForm({ ...complaintForm, description: e.target.value })}
                        className="w-full p-3 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-800 focus:bg-white focus:outline-none focus:ring-2 focus:ring-rose-500/30"
                      />
                    </div>

                    <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                      <button
                        type="button"
                        onClick={() => setIsAddingComplaint(false)}
                        className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-600 hover:bg-slate-100 cursor-pointer"
                      >
                        Cancel
                      </button>
                      <button
                        type="submit"
                        className="px-5 py-2 rounded-xl bg-rose-600 text-white text-xs font-bold hover:bg-rose-700 shadow-sm cursor-pointer"
                      >
                        Register Complaint
                      </button>
                    </div>
                  </form>
                )}

                {/* Complaints List */}
                {complaints.length === 0 ? (
                  <div className="p-10 text-center bg-white rounded-2xl border border-slate-200/90">
                    <CheckCircle2 className="w-10 h-10 text-emerald-500 mx-auto mb-2.5" />
                    <p className="text-sm font-bold text-slate-800">Clean Service Record</p>
                    <p className="text-xs text-slate-500 mt-1">
                      No customer complaints or service disputes have been registered for {client.name}.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-3.5">
                    {complaints.map((c) => (
                      <div
                        key={c.id}
                        className="bg-white p-4 sm:p-5 rounded-2xl border border-slate-200/90 shadow-2xs space-y-3 hover:border-slate-300 transition-all"
                      >
                        {/* Top Bar of Complaint Card */}
                        <div className="flex items-center justify-between flex-wrap gap-2.5">
                          <div className="flex items-center gap-2.5 flex-wrap">
                            <span className="font-mono font-bold text-xs text-[#0B1F4D] bg-slate-100 px-2.5 py-1 rounded-lg border border-slate-200/70">
                              {c.id}
                            </span>

                            <span className="text-sm font-bold text-slate-900">{c.category}</span>

                            {/* Severity badge */}
                            <span
                              className={`px-2.5 py-0.5 rounded-md text-[11px] font-bold ${c.severity === 'High'
                                ? 'bg-rose-100 text-rose-800 border border-rose-200'
                                : c.severity === 'Medium'
                                  ? 'bg-amber-100 text-amber-800 border border-amber-200'
                                  : 'bg-blue-100 text-blue-800 border border-blue-200'
                                }`}
                            >
                              {c.severity} Severity
                            </span>
                          </div>

                          {/* Status badge */}
                          <div className="flex items-center gap-2">
                            <span
                              className={`px-2.5 py-1 rounded-full text-xs font-bold flex items-center gap-1.5 ${c.status === 'Resolved'
                                ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                                : c.status === 'Under Investigation'
                                  ? 'bg-amber-50 text-amber-800 border border-amber-200'
                                  : 'bg-rose-50 text-rose-800 border border-rose-200'
                                }`}
                            >
                              {c.status === 'Resolved' && <Check className="w-3.5 h-3.5 text-emerald-600" />}
                              {c.status}
                            </span>
                          </div>
                        </div>

                        {/* Complaint narrative */}
                        <div className="bg-rose-50/40 p-3.5 rounded-xl border border-rose-100/80 text-xs text-slate-800 leading-relaxed">
                          <div className="text-xs font-bold text-rose-950 mb-1">{c.subject}</div>
                          <p className="text-slate-700">{c.description}</p>
                        </div>

                        {/* Resolution details if resolved */}
                        {c.status === 'Resolved' && c.resolutionNotes && (
                          <div className="bg-emerald-50/50 p-3.5 rounded-xl border border-emerald-200/70 text-xs space-y-1.5">
                            <div className="flex items-center justify-between font-bold text-emerald-950 text-xs">
                              <span className="flex items-center gap-1.5">
                                <ShieldCheck className="w-4 h-4 text-emerald-600" />
                                Official Resolution Outcome:
                              </span>
                              <span className="font-mono text-slate-500 font-normal text-[11px]">{c.resolvedAt}</span>
                            </div>
                            <p className="text-slate-700 leading-relaxed">{c.resolutionNotes}</p>
                          </div>
                        )}

                        {/* Action to resolve if open */}
                        {c.status !== 'Resolved' && (
                          <div className="pt-1">
                            {resolvingComplaintId === c.id ? (
                              <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200 space-y-2.5">
                                <label className="block text-xs font-bold text-slate-800">
                                  Enter Resolution Summary &amp; Corrective Action Taken *
                                </label>
                                <textarea
                                  rows="2"
                                  placeholder="Explain how the grievance was resolved with the client (e.g. issued revised report, discount extended, apology call made)..."
                                  value={resolutionText}
                                  onChange={(e) => setResolutionText(e.target.value)}
                                  className="w-full p-2.5 bg-white border border-slate-200 rounded-lg text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-emerald-500/30"
                                />
                                <div className="flex justify-end gap-2">
                                  <button
                                    type="button"
                                    onClick={() => setResolvingComplaintId(null)}
                                    className="px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold text-slate-600 hover:bg-slate-100 cursor-pointer"
                                  >
                                    Cancel
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleResolveComplaint(c.id)}
                                    className="px-4 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-bold hover:bg-emerald-700 cursor-pointer shadow-xs"
                                  >
                                    Confirm Resolution
                                  </button>
                                </div>
                              </div>
                            ) : (
                              <button
                                type="button"
                                onClick={() => {
                                  setResolvingComplaintId(c.id);
                                  setResolutionText('');
                                }}
                                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-slate-100 hover:bg-emerald-50 text-slate-700 hover:text-emerald-700 text-xs font-bold transition-colors cursor-pointer border border-slate-200/80"
                              >
                                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                                <span>Mark as Resolved</span>
                              </button>
                            )}
                          </div>
                        )}

                        {/* Footer Info */}
                        <div className="flex items-center justify-between text-xs text-slate-500 pt-1 border-t border-slate-100">
                          <span>
                            Logged on: <strong className="text-slate-700 font-mono">{c.loggedAt}</strong>
                          </span>
                          <span>
                            Assigned to: <strong className="text-slate-700">{c.assignedTo}</strong>
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {/* Separated Admin / Private Notes Section */}
                {(() => {
                  const privateNotes = (apiTimeline || []).filter((ev) => {
                    const t = String(ev?.type || '').toUpperCase();
                    const title = String(ev?.title || '').toLowerCase();
                    return t === 'INTERNAL_NOTE' || t === 'NOTE_ADDED' || title.includes('note');
                  });
                  return (
                    <div className="bg-amber-50/80 p-5 rounded-2xl border-2 border-amber-400/80 shadow-sm space-y-3 mt-4 overflow-hidden">
                      <div className="-mx-5 -mt-5 px-5 py-3 mb-3 bg-amber-100/90 border-b border-amber-300 flex items-center justify-between">
                        <h4 className="text-sm font-extrabold uppercase tracking-wider text-amber-950 flex items-center gap-2">
                          <FileText className="w-4 h-4 text-amber-700" />
                          Admin / Private Notes ({privateNotes.length + (lead?.notes ? 1 : 0)})
                        </h4>
                        <span className="text-[11px] font-semibold text-amber-900">Separated from Call Logs</span>
                      </div>
                      {lead?.notes && (
                        <div className="p-3.5 rounded-xl bg-white border border-amber-300 shadow-2xs text-xs text-slate-800">
                          <div className="font-bold text-[#0B1F4D] mb-1">Lead Note</div>
                          <div className="whitespace-pre-wrap">{lead.notes}</div>
                        </div>
                      )}
                      {privateNotes.length === 0 && !lead?.notes ? (
                        <p className="text-xs font-medium text-amber-900/70">No private admin notes recorded yet.</p>
                      ) : (
                        <div className="space-y-2.5">
                          {privateNotes.map((ev) => {
                            const noteTitle = ev.metadata?.title || ev.title || 'Private Note';
                            const noteBody = ev.metadata?.fullNote || ev.summary || ev.description || ev.content || '';
                            const isEditing = editingNoteId === ev.id;
                            const canEdit = typeof ev.id === 'number' || (typeof ev.id === 'string' && /^\d+$/.test(ev.id));
                            return (
                              <div key={ev.id} className="p-3.5 rounded-xl bg-white border border-amber-300 shadow-2xs text-xs text-slate-800">
                                <div className="flex items-center justify-between gap-2 text-[11px] text-slate-600 mb-1">
                                  <span className="font-bold text-[#0B1F4D]">{noteTitle}</span>
                                  <div className="flex items-center gap-2">
                                    <span>{ev.createdAt ? new Date(ev.createdAt).toLocaleString('en-GB') : ''}</span>
                                    {canEdit && !isEditing && (
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setEditingNoteId(ev.id);
                                          setEditingNoteTitle(ev.metadata?.title || ev.title || '');
                                          setEditingNoteText(noteBody);
                                        }}
                                        className="px-2 py-0.5 rounded-md bg-amber-100 hover:bg-amber-200 text-amber-950 font-semibold transition-colors cursor-pointer"
                                      >
                                        Edit
                                      </button>
                                    )}
                                  </div>
                                </div>
                                {isEditing ? (
                                  <div className="space-y-2 mt-1.5">
                                    <input
                                      type="text"
                                      placeholder="Note Title (optional)"
                                      value={editingNoteTitle}
                                      onChange={(e) => setEditingNoteTitle(e.target.value)}
                                      className="w-full rounded-lg border border-amber-300 bg-white px-3 py-1.5 text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-amber-400"
                                    />
                                    <textarea
                                      rows={4}
                                      value={editingNoteText}
                                      onChange={(e) => setEditingNoteText(e.target.value)}
                                      className="w-full rounded-lg border border-amber-300 bg-white px-3 py-2 text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-amber-400"
                                    />
                                    <div className="flex items-center justify-end gap-2">
                                      <button
                                        type="button"
                                        disabled={isUpdatingNote}
                                        onClick={() => {
                                          setEditingNoteId(null);
                                          setEditingNoteTitle('');
                                          setEditingNoteText('');
                                        }}
                                        className="px-3 py-1 rounded-lg border border-slate-300 text-slate-700 hover:bg-slate-50 font-semibold cursor-pointer"
                                      >
                                        Cancel
                                      </button>
                                      <button
                                        type="button"
                                        disabled={isUpdatingNote || !editingNoteText.trim()}
                                        onClick={() => handleUpdateNote(ev.id)}
                                        className="px-3 py-1 rounded-lg bg-[#0B1F4D] hover:bg-[#142d6b] text-white font-semibold disabled:opacity-50 cursor-pointer"
                                      >
                                        {isUpdatingNote ? 'Saving...' : 'Save Note'}
                                      </button>
                                    </div>
                                  </div>
                                ) : (
                                  <div className="whitespace-pre-wrap">{noteBody}</div>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  );
                })()}
              </div>
            )
          }

          {/* ================================================= */}
          {/* TAB 3: OVERVIEW & SURVEYS                         */}
          {/* ================================================= */}
          {
            activeTab === 'overview' && (() => {
              const latestQuote = apiQuotes[0] || null;
              const latestQuoteTotal = latestQuote?.totalAmount ?? null;
              const primarySurveyType = primaryJob?.serviceType || primaryLead?.serviceType || primaryLead?.enquiry || latestQuote?.serviceType || 'Survey Instruction';
              const fmtDate = (d) => (d ? new Date(d).toLocaleDateString('en-GB') : '—');
              const latestInternalNote = (apiTimeline || []).find((ev) => {
                const t = String(ev?.type || '').toUpperCase();
                const title = String(ev?.title || '').toLowerCase();
                return t === 'INTERNAL_NOTE' || t === 'NOTE_ADDED' || title.includes('note');
              });
              const latestNoteText =
                latestInternalNote?.metadata?.fullNote ||
                latestInternalNote?.summary ||
                latestInternalNote?.description ||
                latestInternalNote?.content ||
                calls[0]?.notes ||
                primaryJob?.accessInstructions ||
                primaryJob?.keyCollectionDetails ||
                primaryJob?.accessNotes ||
                'No booking notes recorded yet.';
              return (
                <div className="space-y-4">
                  {/* SurveyBooker-style Top Summary Banner */}
                  <div className="bg-white rounded-xl border border-slate-200 p-4 flex flex-wrap items-start justify-between gap-4">
                    <div className="space-y-1">
                      <h3 className="text-lg font-extrabold text-[#0B1F4D]">
                        {primarySurveyType} — {latestQuoteTotal != null && !Number.isNaN(Number(latestQuoteTotal)) ? `£${Number(latestQuoteTotal).toFixed(2)}` : 'Pending Quote'}
                      </h3>
                      <div className="text-xs text-slate-700 flex flex-wrap items-center gap-x-3 gap-y-1">
                        <span>
                          <span className="font-bold text-slate-900">Main customer:</span>{' '}
                          <strong className="text-[#0B1F4D] text-sm font-extrabold">{client.name || '—'}</strong>
                        </span>
                      </div>
                      <div className="text-xs text-slate-700 flex flex-wrap items-center gap-x-2 gap-y-1">
                        <span className="font-bold text-slate-900">Job address:</span>{' '}
                        <strong className="text-[#0B1F4D] font-bold">{client.address || 'No property address recorded'}</strong>
                        {(client.postcode || primaryLead?.postcode || primaryJob?.postcode) && (
                          <span className="px-2 py-0.5 rounded bg-blue-50 border border-blue-200 text-[#0B1F4D] font-mono font-bold text-[11px]">
                            {client.postcode || primaryLead?.postcode || primaryJob?.postcode}
                          </span>
                        )}
                      </div>
                    </div>
                    <div className="text-xs text-right space-y-0.5 text-slate-600 font-mono">
                      <div><span className="text-slate-400">Client ID:</span> <strong className="text-slate-800">{client.id}</strong></div>
                      <div><span className="text-slate-400">Job Ref:</span> <strong className="text-slate-800">{primaryJob?.reference || (primaryJob ? `JOB-${primaryJob.id}` : '—')}</strong></div>
                      <div><span className="text-slate-400">Source:</span> <strong className="text-slate-800">{primaryLead?.source || 'Direct'}</strong></div>
                    </div>
                  </div>

                  {/* Row 1: What's Next? + Key statuses */}
                  <div id="sb-whats-next" className="grid grid-cols-1 lg:grid-cols-12 gap-4">
                    <div className="lg:col-span-7 bg-white rounded-xl border border-slate-200 overflow-hidden">
                      <div className="bg-[#DCE6F7] border-b border-blue-200/80 border-l-4 border-l-[#0B1F4D] text-[#0B1F4D] px-4 py-2.5 flex items-center justify-between gap-2">
                        <span className="text-xs font-bold tracking-wide">What&apos;s Next?</span>
                        <div className="flex items-center gap-1.5">
                          {primaryJob && (
                            <button
                              type="button"
                              onClick={() => navigate(`/admin/jobs/${primaryJob.id}`)}
                              className="px-2.5 py-1 rounded-lg bg-[#0B1F4D] hover:bg-[#162E6E] text-white text-[11px] font-bold cursor-pointer"
                            >
                              Open Job Workspace
                            </button>
                          )}
                        </div>
                      </div>
                      <div className="p-4 space-y-3 text-xs text-slate-700">
                        <div>
                          <span className="font-bold text-slate-900">Survey stage:</span>{' '}
                          <span className="px-2 py-0.5 rounded bg-slate-100 font-semibold text-[#0B1F4D]">
                            {primaryJob?.stage || primaryLead?.status || 'Quote / Enquiry'}
                          </span>
                          {primaryJob?.cancelled && (
                            <span className="ml-2 px-2 py-0.5 rounded bg-rose-100 text-rose-800 font-bold text-[11px]">
                              CANCELLED
                            </span>
                          )}
                        </div>
                        {!primaryJob && primaryLead && (
                          <div className="pt-1">
                            <button
                              type="button"
                              onClick={() => {
                                setNextSurveyType(primaryLead.serviceType || quoteServices[0]?.name || '');
                                setResendWelcomeOnSurveyChange(true);
                                setShowChangeSurveyType((prev) => !prev);
                              }}
                              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-indigo-200 bg-indigo-50 hover:bg-indigo-100 text-[11px] font-bold text-[#0B1F4D] cursor-pointer"
                            >
                              <FileCheck2 className="w-3.5 h-3.5 text-indigo-600" />
                              <span>Change Lead Survey Type</span>
                            </button>
                            {showChangeSurveyType && (
                              <div className="mt-2 p-2.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
                                <div className="flex flex-wrap items-center gap-2">
                                  <select
                                    value={nextSurveyType}
                                    onChange={(e) => setNextSurveyType(e.target.value)}
                                    className="flex-1 min-w-[180px] px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-semibold text-slate-800"
                                  >
                                    <option value="">Select survey type...</option>
                                    {quoteServices.map((svc) => (
                                      <option key={svc.id || svc.name} value={svc.name || svc.title}>
                                        {svc.name || svc.title}
                                      </option>
                                    ))}
                                  </select>
                                  <button
                                    type="button"
                                    disabled={!nextSurveyType || quickActionBusy === 'leadSurveyType'}
                                    onClick={async () => {
                                      setQuickActionBusy('leadSurveyType');
                                      try {
                                        const res = await adminCrmAndLeadsApi.updateLeadServiceType(primaryLead.id, {
                                          serviceType: nextSurveyType,
                                          sendWelcomeEmail: resendWelcomeOnSurveyChange,
                                        });
                                        const data = res?.data || res;
                                        addToast({
                                          type: 'success',
                                          title: data?.welcomeEmailSent ? 'Survey Type Updated & Welcome Sent' : 'Survey Type Updated',
                                          message: data?.welcomeEmailSent
                                            ? `Updated to ${nextSurveyType} and resent Welcome Email.`
                                            : `Updated to ${nextSurveyType}.`,
                                        });
                                        setShowChangeSurveyType(false);
                                        clientFileCache.clear();
                                        await fetchClientFile(true);
                                        triggerLiveRefresh();
                                      } catch (err) {
                                        addToast({
                                          type: 'error',
                                          title: 'Update Failed',
                                          message: err?.message || 'Could not update lead survey type.',
                                        });
                                      } finally {
                                        setQuickActionBusy('');
                                      }
                                    }}
                                    className="px-3 py-1.5 rounded-lg bg-[#0B1F4D] text-white text-xs font-bold cursor-pointer disabled:opacity-50"
                                  >
                                    Save
                                  </button>
                                </div>
                                <label className="flex items-center gap-1.5 text-[11px] text-slate-600 cursor-pointer">
                                  <input
                                    type="checkbox"
                                    checked={resendWelcomeOnSurveyChange}
                                    onChange={(e) => setResendWelcomeOnSurveyChange(e.target.checked)}
                                    className="rounded border-slate-300"
                                  />
                                  <span>Resend Welcome Email for updated service</span>
                                </label>
                              </div>
                            )}
                          </div>
                        )}
                        <p className="text-slate-600 leading-relaxed">
                          Review client details, dispatch quotation or terms, record payment, and allocate an accredited surveyor to progress this instruction.
                        </p>
                        <div className="flex flex-wrap gap-2 pt-1">
                          <button
                            type="button"
                            onClick={() => setActiveTab('quotes')}
                            className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs cursor-pointer"
                          >
                            View Quotes ({apiQuotes.length})
                          </button>
                          <button
                            type="button"
                            onClick={() => setActiveTab('documents')}
                            className="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold text-xs cursor-pointer"
                          >
                            Docs &amp; Terms
                          </button>
                          <button
                            type="button"
                            onClick={() => setActiveTab('emails')}
                            className="px-3 py-1.5 rounded-lg bg-sky-50 hover:bg-sky-100 text-sky-800 border border-sky-200 font-bold text-xs cursor-pointer"
                          >
                            Emails ({apiEmails.length})
                          </button>
                          <button
                            type="button"
                            onClick={() => setActiveTab('calls')}
                            className="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold text-xs cursor-pointer"
                          >
                            Log Call / Note
                          </button>
                        </div>
                      </div>
                    </div>

                    <div className="lg:col-span-5 bg-white rounded-xl border border-slate-200 overflow-hidden">
                      <div className="bg-[#DCE6F7] border-b border-blue-200/80 border-l-4 border-l-[#0B1F4D] text-[#0B1F4D] px-4 py-2.5 text-xs font-bold tracking-wide">
                        Key statuses
                      </div>
                      <div className="p-4 space-y-2 text-xs">
                        <div className="flex items-center justify-between">
                          <span className="text-slate-500">Current Stage:</span>
                          <strong className="text-slate-900">{primaryJob?.stage || primaryLead?.status || '—'}</strong>
                        </div>
                        <div className="flex items-center justify-between">
                          <span className="text-slate-500">Latest Quote:</span>
                          <strong className="font-mono text-slate-900">
                            {latestQuote ? `${latestQuote.reference || `QUO-${latestQuote.id}`} (${formatQuoteMoney(parseQuoteAmount(latestQuote))})` : '—'}
                          </strong>
                        </div>
                        <div className="flex items-center justify-between">
                          <span className="text-slate-500">Total Settled:</span>
                          <strong className="font-mono text-emerald-700">{client.totalSpent || '—'}</strong>
                        </div>
                        <div className="flex items-center justify-between">
                          <span className="text-slate-500">Communication:</span>
                          <strong className="text-slate-900">{calls.length} calls, {apiMessages.length} msgs</strong>
                        </div>
                        <div className="flex items-center justify-between">
                          <span className="text-slate-500">Complaints:</span>
                          <strong className={openComplaintsCount > 0 ? 'text-rose-600' : 'text-emerald-600'}>
                            {openComplaintsCount} active ({complaints.length} total)
                          </strong>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* LSD Enquiry Cost vs LSD Estimate vs Actual Survey Quotation */}
                  {(() => {
                    const lsdLead = apiLeads.find(
                      (l) => l.source === 'Local Surveyors Direct' || String(l.source || '').toUpperCase() === 'LSD' || l.lsdFee != null
                    );
                    const rawLsdFee = clientFile?.client?.lsdFee ?? lsdLead?.lsdFee ?? lead?.lsdFee ?? null;
                    const rawLsdEstimate =
                      clientFile?.client?.lsdEstimate ??
                      lsdLead?.sourceData?.lsdEstimate ??
                      lsdLead?.sourceData?.lsdEstimate2 ??
                      lead?.sourceData?.lsdEstimate ??
                      null;
                    if (!lsdLead && rawLsdFee == null && rawLsdEstimate == null) return null;

                    return (
                      <div className="p-4 bg-amber-50/70 rounded-xl border border-amber-200/90">
                        <div className="flex items-center justify-between gap-2 mb-2">
                          <span className="text-[11px] font-black uppercase tracking-wider text-amber-900">
                            Local Surveyors Direct (LSD) Cost &amp; Quotation Breakdown
                          </span>
                          <span className="px-2 py-0.5 rounded-full bg-amber-200/80 text-amber-950 text-[10px] font-bold">LSD Enquiry</span>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                          <div className="p-2.5 bg-white rounded-lg border border-amber-200/70">
                            <div className="text-[10px] font-bold uppercase text-slate-400">LSD Enquiry Cost</div>
                            <div className="text-sm font-black font-mono text-amber-900 mt-0.5">
                              {rawLsdFee != null && !Number.isNaN(Number(rawLsdFee)) ? `£${Number(rawLsdFee).toFixed(2)}` : 'Not recorded'}
                            </div>
                          </div>
                          <div className="p-2.5 bg-white rounded-lg border border-amber-200/70">
                            <div className="text-[10px] font-bold uppercase text-slate-400">LSD Estimate</div>
                            <div className="text-sm font-black font-mono text-slate-800 mt-0.5">
                              {rawLsdEstimate != null && !Number.isNaN(Number(rawLsdEstimate)) ? `£${Number(rawLsdEstimate).toFixed(2)}` : '—'}
                            </div>
                          </div>
                          <div className="p-2.5 bg-white rounded-lg border border-amber-200/70">
                            <div className="text-[10px] font-bold uppercase text-slate-400">Actual Survey Quotation</div>
                            <div className="text-sm font-black font-mono text-emerald-700 mt-0.5">
                              {latestQuoteTotal != null && !Number.isNaN(Number(latestQuoteTotal))
                                ? `£${Number(latestQuoteTotal).toFixed(2)} inc. VAT`
                                : 'Pending Quote'}
                            </div>
                          </div>
                        </div>
                      </div>
                    );
                  })()}

                  {/* Row 2: Contacts + Quote Side-by-Side */}
                  <div id="sb-contacts" className="grid grid-cols-1 lg:grid-cols-12 gap-4">
                    <div className="lg:col-span-6 bg-white rounded-xl border border-slate-200 overflow-hidden">
                      <div className="bg-[#DCE6F7] border-b border-blue-200/80 border-l-4 border-l-[#0B1F4D] text-[#0B1F4D] px-4 py-2.5 flex items-center justify-between">
                        <span className="text-xs font-bold tracking-wide">Contacts</span>
                        <button
                          type="button"
                          onClick={() => {
                            setEditForm({
                              name: client.name || '',
                              phone: client.phone || '',
                              email: client.email || '',
                              propertyAddress: client.address || '',
                              postcode: client.postcode || '',
                              propertyLink: client.propertyLink || '',
                              propertyValue: client.propertyValue != null ? String(client.propertyValue) : '',
                              tenure: client.tenure || '',
                              listedBuilding: client.listedBuilding || '',
                              propertySize: client.propertySize || '',
                              propertyType: client.propertyType || '',
                              uprn: client.uprn || '',
                              bedrooms: client.bedrooms != null && client.bedrooms !== '' ? String(client.bedrooms) : '',
                              serviceType: apiClient?.serviceType || primaryJob?.serviceType || primaryLead?.serviceType || '',
                              clientType: apiClient?.clientType || 'INDIVIDUAL',
                              clientCompanyName: apiClient?.clientCompanyName || '',
                              clientCompanyNumber: apiClient?.clientCompanyNumber || '',
                              clientCompanyAddress: apiClient?.clientCompanyAddress || '',
                              agentCompanyName: client.agentCompanyName || '',
                              estateAgentName: client.estateAgentName || '',
                              estateAgentPhone: client.estateAgentPhone || '',
                              estateAgentEmail: client.estateAgentEmail || '',
                              accessNotes: client.accessNotes || '',
                              additionalClients: Array.isArray(client.additionalClients) ? client.additionalClients : [],
                            });
                            setEditDetailsMode('contacts');
                            setEditDetailsOpen(true);
                          }}
                          className="px-2 py-0.5 rounded bg-emerald-500 hover:bg-emerald-600 text-white text-[11px] font-bold cursor-pointer"
                        >
                          Edit / Add
                        </button>
                      </div>
                      <div className="p-4 space-y-1.5 text-xs text-slate-700">
                        <div><span className="font-semibold text-slate-900">Name:</span> {client.name || '—'}</div>
                        <div><span className="font-semibold text-slate-900">Number:</span> {client.phone || '—'}</div>
                        <div>
                          <span className="font-semibold text-slate-900">Email:</span>{' '}
                          {client.email ? (
                            <button
                              type="button"
                              onClick={() => setActiveTab('emails')}
                              title="View email history"
                              className="font-mono text-sky-700 hover:underline font-semibold cursor-pointer"
                            >
                              {client.email}
                            </button>
                          ) : (
                            <span>—</span>
                          )}
                        </div>
                        <div><span className="font-semibold text-slate-900">Client Type:</span> {client.clientType || 'Individual'}</div>
                        {client.clientCompanyName && (
                          <div><span className="font-semibold text-slate-900">Company:</span> {client.clientCompanyName}</div>
                        )}
                        <div><span className="font-semibold text-slate-900">Home Address:</span> {client.homeAddress ? `${client.homeAddress}${client.homePostcode ? `, ${client.homePostcode}` : ''}` : '—'}</div>
                        <div><span className="font-semibold text-slate-900">Survey Address:</span> {client.address || '—'}</div>
                        {Array.isArray(client.additionalClients) && client.additionalClients.length > 0 && (
                          <div>
                            <span className="font-semibold text-slate-900">Additional Clients:</span>{' '}
                            {client.additionalClients.map((a) => a.name).join(', ')}
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="lg:col-span-6 bg-white rounded-xl border border-slate-200 overflow-hidden">
                      <div className="bg-[#DCE6F7] border-b border-blue-200/80 border-l-4 border-l-[#0B1F4D] text-[#0B1F4D] px-4 py-2.5 flex items-center justify-between">
                        <span className="text-xs font-bold tracking-wide">Quote</span>
                        <button
                          type="button"
                          onClick={() => setActiveTab('quotes')}
                          className="text-[11px] font-bold underline cursor-pointer"
                        >
                          View all ({apiQuotes.length})
                        </button>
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
                              <td className="py-1.5 font-medium text-slate-800">{primarySurveyType}</td>
                              <td className="py-1.5 text-right font-mono">{latestQuote ? `£${Number(latestQuote.baseFee || 0).toFixed(2)}` : '—'}</td>
                              <td className="py-1.5 text-right font-mono">{latestQuote ? `${Number(latestQuote.vatRate ?? 0)}%` : '—'}</td>
                              <td className="py-1.5 text-right font-mono">{latestQuote ? formatQuoteMoney(parseQuoteAmount(latestQuote)) : '—'}</td>
                            </tr>
                            {latestQuote && Number(latestQuote.discount || 0) > 0 && (
                              <tr>
                                <td className="py-1.5 text-slate-600">Discounts</td>
                                <td className="py-1.5 text-right font-mono text-emerald-700">-£{Number(latestQuote.discount).toFixed(2)}</td>
                                <td className="py-1.5 text-right font-mono">—</td>
                                <td className="py-1.5 text-right font-mono text-emerald-700">-£{Number(latestQuote.discount).toFixed(2)}</td>
                              </tr>
                            )}
                            <tr className="bg-emerald-50/80 font-bold text-slate-900">
                              <td className="py-1.5 px-1">Total Quote</td>
                              <td className="py-1.5 text-right font-mono">{latestQuote ? `£${Number(latestQuote.netFee ?? latestQuote.baseFee ?? 0).toFixed(2)}` : '—'}</td>
                              <td className="py-1.5 text-right font-mono">{latestQuote ? `£${Number(latestQuote.vatAmount || 0).toFixed(2)}` : '—'}</td>
                              <td className="py-1.5 px-1 text-right font-mono">{latestQuote ? formatQuoteMoney(parseQuoteAmount(latestQuote)) : '—'}</td>
                            </tr>
                            <tr>
                              <td className="pt-2 text-slate-600 font-semibold" colSpan={3}>Total amount paid</td>
                              <td className="pt-2 text-right font-mono font-bold text-emerald-700">{client.totalSpent || '£0.00'}</td>
                            </tr>
                          </tbody>
                        </table>
                      </div>
                    </div>
                  </div>

                  {/* Row 3: Property details + Estate Agent / Access */}
                  <div id="sb-property" className="bg-white rounded-xl border border-slate-200 overflow-hidden">
                    <div className="bg-[#DCE6F7] border-b border-blue-200/80 border-l-4 border-l-[#0B1F4D] text-[#0B1F4D] px-4 py-2.5 flex items-center justify-between">
                      <span className="text-xs font-bold tracking-wide">Property details</span>
                      <button
                        type="button"
                        onClick={() => {
                          setEditForm({
                            name: client.name || '',
                            phone: client.phone || '',
                            email: client.email || '',
                            propertyAddress: client.address || '',
                            postcode: client.postcode || '',
                            propertyLink: client.propertyLink || '',
                            propertyValue: client.propertyValue != null ? String(client.propertyValue) : '',
                            tenure: client.tenure || '',
                            listedBuilding: client.listedBuilding || '',
                            propertySize: client.propertySize || '',
                            propertyType: client.propertyType || '',
                            uprn: client.uprn || '',
                            bedrooms: client.bedrooms != null && client.bedrooms !== '' ? String(client.bedrooms) : '',
                            serviceType: apiClient?.serviceType || primaryJob?.serviceType || primaryLead?.serviceType || '',
                            clientType: apiClient?.clientType || 'INDIVIDUAL',
                            clientCompanyName: apiClient?.clientCompanyName || '',
                            clientCompanyNumber: apiClient?.clientCompanyNumber || '',
                            clientCompanyAddress: apiClient?.clientCompanyAddress || '',
                            agentCompanyName: client.agentCompanyName || '',
                            estateAgentName: client.estateAgentName || '',
                            estateAgentPhone: client.estateAgentPhone || '',
                            estateAgentEmail: client.estateAgentEmail || '',
                            accessNotes: client.accessNotes || '',
                            additionalClients: Array.isArray(client.additionalClients) ? client.additionalClients : [],
                          });
                          setEditDetailsMode('property');
                          setEditDetailsOpen(true);
                        }}
                        className="px-2.5 py-0.5 rounded bg-emerald-500 hover:bg-emerald-600 text-white text-[11px] font-bold cursor-pointer"
                      >
                        Edit property / Agent
                      </button>
                    </div>
                    <div className="p-4 grid grid-cols-1 md:grid-cols-3 gap-4 text-xs text-slate-700">
                      <div className="space-y-1.5">
                        <div className="font-bold text-slate-900">Address:</div>
                        <div>{client.address || 'No property address recorded'}</div>
                        <div><span className="font-semibold text-slate-900">Postcode:</span> <span className="font-mono">{client.postcode || primaryLead?.postcode || primaryJob?.postcode || '—'}</span></div>
                      </div>
                      <div className="space-y-1.5">
                        <div><span className="font-semibold text-slate-900">UPRN:</span> <span className="font-mono">{client.uprn || '—'}</span></div>
                        <div><span className="font-semibold text-slate-900">Property value:</span> {(client.propertyValue ?? primaryLead?.estimatedValue) != null && (client.propertyValue ?? primaryLead?.estimatedValue) !== '' ? `£${Number(client.propertyValue ?? primaryLead?.estimatedValue).toLocaleString('en-GB')}` : '—'}</div>
                        <div><span className="font-semibold text-slate-900">Bedrooms (optional):</span> {client.bedrooms !== '' && client.bedrooms != null ? client.bedrooms : (primaryLead?.sourceData?.bedrooms || primaryJob?.bedrooms || '—')}</div>
                        <div><span className="font-semibold text-slate-900">Property Size:</span> {client.propertySize || '—'}</div>
                        <div><span className="font-semibold text-slate-900">Property Type:</span> {client.propertyType || primaryLead?.propertyType || primaryLead?.sourceData?.propertyType || '—'}</div>
                        <div><span className="font-semibold text-slate-900">Tenure:</span> {client.tenure || primaryLead?.sourceData?.freeholdLeasehold || primaryLead?.sourceData?.tenure || '—'}</div>
                        <div><span className="font-semibold text-slate-900">Listed Building:</span> {client.listedBuilding || '—'}</div>
                        <div>
                          <span className="font-semibold text-slate-900">Property Link:</span>{' '}
                          {client.propertyLink ? (
                            <a
                              href={/^https?:\/\//i.test(client.propertyLink) ? client.propertyLink : `https://${client.propertyLink}`}
                              target="_blank"
                              rel="noreferrer"
                              className="font-semibold text-sky-700 hover:underline break-all"
                            >
                              {client.propertyLink}
                            </a>
                          ) : (
                            <span>—</span>
                          )}
                        </div>
                      </div>
                      <div className="space-y-1.5">
                        <div className="font-bold text-slate-900">Access / Estate Agent:</div>
                        <div><span className="font-semibold text-slate-900">Agency:</span> {client.agentCompanyName || '—'}</div>
                        <div><span className="font-semibold text-slate-900">Name:</span> {client.estateAgentName || '—'}</div>
                        <div><span className="font-semibold text-slate-900">Number:</span> {client.estateAgentPhone || '—'}</div>
                        <div><span className="font-semibold text-slate-900">Email:</span> {client.estateAgentEmail || '—'}</div>
                        <div>
                          <span className="font-semibold text-slate-900">Access Notes:</span>{' '}
                          <span className="whitespace-pre-wrap">{client.accessNotes || '—'}</span>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Row 4: Concerns with Property (from Client Terms / Job) */}
                  {(() => {
                    const primaryJob = apiJobs[0];
                    const termConcerns = primaryJob?.terms?.find((t) => t?.customerOrderFieldsJson?.clientConcerns)?.customerOrderFieldsJson?.clientConcerns;
                    const jobConcerns = primaryJob?.specialInstructions;
                    const concernsText = termConcerns || jobConcerns || 'No property concerns recorded yet.';
                    return (
                      <div id="sb-concerns-property" className="bg-white rounded-xl border border-slate-200 overflow-hidden">
                        <div className="bg-[#DCE6F7] border-b border-blue-200/80 border-l-4 border-l-[#0B1F4D] text-[#0B1F4D] px-4 py-2.5 flex items-center justify-between">
                          <span className="text-xs font-bold tracking-wide">Concerns with Property</span>
                        </div>
                        <div className="p-4 text-xs text-slate-700 whitespace-pre-line">{concernsText}</div>
                      </div>
                    );
                  })()}

                  {/* Row 5: Booking Notes */}
                  <div id="sb-booking-notes" className="bg-white rounded-xl border border-slate-200 overflow-hidden">
                    <div className="bg-[#DCE6F7] border-b border-blue-200/80 border-l-4 border-l-[#0B1F4D] text-[#0B1F4D] px-4 py-2.5 flex items-center justify-between">
                      <span className="text-xs font-bold tracking-wide">Booking Notes</span>
                      <button
                        type="button"
                        onClick={() => setActiveTab('calls')}
                        className="text-[11px] font-bold underline cursor-pointer"
                      >
                        + Add Note
                      </button>
                    </div>
                    <div className="p-4 text-xs text-slate-700">{latestNoteText}</div>
                  </div>

                  {/* Row 6: General information (3 columns) */}
                  <div id="sb-general" className="bg-white rounded-xl border border-slate-200 overflow-hidden">
                    <div className="bg-[#DCE6F7] border-b border-blue-200/80 border-l-4 border-l-[#0B1F4D] text-[#0B1F4D] px-4 py-2.5 text-xs font-bold tracking-wide">
                      General information
                    </div>
                    <div className="p-4 grid grid-cols-1 md:grid-cols-3 gap-4 text-xs text-slate-700">
                      <div className="space-y-1.5">
                        <div className="font-bold text-slate-900 mb-1.5">Key dates</div>
                        <div><span className="font-semibold text-slate-900">Enquiry / Created:</span> {fmtDate(primaryLead?.createdAt || primaryJob?.createdAt)}</div>
                        <div><span className="font-semibold text-slate-900">Quote sent:</span> {fmtDate(latestQuote?.sentAt || latestQuote?.createdAt)}</div>
                        <div><span className="font-semibold text-slate-900">Appointment date:</span> {fmtDate(primaryJob?.inspectionDate)}</div>
                        <div><span className="font-semibold text-slate-900">Report due date:</span> {fmtDate(primaryJob?.reportDueDate)}</div>
                        <div><span className="font-semibold text-slate-900">Completed on:</span> {fmtDate(primaryJob?.completedAt || primaryJob?.qaApprovedAt || primaryJob?.reportGeneratedAt || (String(primaryJob?.stage || '').toUpperCase() === 'COMPLETE' ? primaryJob?.updatedAt : null))}</div>
                      </div>
                      <div className="space-y-1.5">
                        <div className="font-bold text-slate-900 mb-1.5">Lead source</div>
                        <div><span className="font-semibold text-slate-900">Source:</span> {primaryLead?.source || 'Direct'}</div>
                        <div><span className="font-semibold text-slate-900">Lead Ref:</span> <span className="font-mono">{primaryLead?.reference || lead?.id || '—'}</span></div>
                        <div><span className="font-semibold text-slate-900">Billing contact:</span> {client.name || 'Customer'}</div>
                      </div>
                      <div className="space-y-1.5">
                        <div className="font-bold text-slate-900 mb-1.5">Other details</div>
                        <div><span className="font-semibold text-slate-900">Assigned surveyor:</span> {primaryJob?.surveyor?.name || primaryJob?.surveyorName || 'Unassigned'}</div>
                        <div><span className="font-semibold text-slate-900">Associated company:</span> {client.clientCompanyName || '—'}</div>
                        <div className="pt-1">
                          <span className="font-semibold text-slate-900 block mb-1">Associated Job:</span>
                          {primaryJob ? (
                            <button
                              type="button"
                              onClick={() => navigate(`/admin/jobs/${primaryJob.id}`)}
                              className="px-2.5 py-1 rounded bg-emerald-500 hover:bg-emerald-600 text-white font-bold text-[11px] cursor-pointer"
                            >
                              Click to view ({primaryJob.reference || `JOB-${primaryJob.id}`})
                            </button>
                          ) : (
                            <span>—</span>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Direct Job Operations & Quick Actions (Visible directly on Client Profile) */}
                  {apiJobs[0] && (() => {
                    const primaryJob = apiJobs[0];
                    const jobRefLabel = primaryJob.reference || `JOB-${primaryJob.id}`;
                    const jobAddrLabel = primaryJob.propertyAddress || client.address || '';
                    const mappedModalJob = {
                      ...primaryJob,
                      dbId: primaryJob.id,
                      jobNo: jobRefLabel,
                      customer: primaryJob.clientName || client.name,
                      customerEmail: primaryJob.clientEmail || client.email,
                      property: jobAddrLabel,
                      surveyType: primaryJob.serviceType,
                    };
                    return (
                      <div id="sb-quick-actions" className="p-5 bg-white rounded-2xl border border-slate-200/90 shadow-2xs space-y-3">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <h4 className="text-xs font-extrabold text-[#0B1F4D] uppercase tracking-wider border-l-4 border-[#2563EB] pl-2.5">
                            Job Operations &amp; Quick Actions ({jobRefLabel})
                          </h4>
                          <span className="text-[11px] font-semibold text-slate-500">
                            {primaryJob.serviceType || 'Survey Instruction'}
                          </span>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                          <button
                            type="button"
                            onClick={() => navigate(`/admin/jobs/${primaryJob.id}`)}
                            className="flex items-center gap-2 px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 hover:bg-blue-50 hover:border-blue-200 text-xs font-semibold text-[#0B1F4D] transition-colors cursor-pointer text-left"
                          >
                            <Eye className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                            <span>Open Job Workspace</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => setActiveTab('calls')}
                            className="flex items-center gap-2 px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 hover:bg-blue-50 hover:border-blue-200 text-xs font-semibold text-[#0B1F4D] transition-colors cursor-pointer text-left"
                          >
                            <PhoneCall className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                            <span>Call Notes &amp; Complaints</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => {
                              navigator.clipboard?.writeText(jobRefLabel);
                              addToast({ type: 'success', title: 'Copied', message: `${jobRefLabel} copied to clipboard.` });
                            }}
                            className="flex items-center gap-2 px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-xs font-semibold text-slate-700 transition-colors cursor-pointer text-left"
                          >
                            <Copy className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                            <span>Copy Job Reference</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => {
                              if (!jobAddrLabel) return;
                              navigator.clipboard?.writeText(jobAddrLabel);
                              addToast({ type: 'success', title: 'Copied', message: 'Property address copied.' });
                            }}
                            className="flex items-center gap-2 px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-xs font-semibold text-slate-700 transition-colors cursor-pointer text-left"
                          >
                            <MapPin className="w-3.5 h-3.5 text-rose-500 shrink-0" />
                            <span>Copy Property Address</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => navigate(`/admin/jobs/${primaryJob.id}?tab=access`)}
                            className="flex items-center gap-2 px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 hover:bg-amber-50 hover:border-amber-200 text-xs font-semibold text-slate-700 transition-colors cursor-pointer text-left"
                          >
                            <Building2 className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                            <span>View Access &amp; Keys</span>
                          </button>

                          <button
                            type="button"
                            disabled={quickActionBusy === 'chase'}
                            onClick={async () => {
                              setQuickActionBusy('chase');
                              try {
                                await dispatchUnbookedBookingReminder(mappedModalJob);
                                addToast({
                                  type: 'success',
                                  title: 'Booking Chase Sent',
                                  message: `Booking reminder sent to ${mappedModalJob.customerEmail || 'client'}.`,
                                });
                                triggerLiveRefresh();
                              } catch (err) {
                                addToast({
                                  type: 'error',
                                  title: 'Chase Failed',
                                  message: err?.message || 'Could not send booking chase.',
                                });
                              } finally {
                                setQuickActionBusy('');
                              }
                            }}
                            className="flex items-center gap-2 px-3 py-2 rounded-xl border border-blue-200 bg-blue-50/70 hover:bg-blue-100 text-xs font-semibold text-blue-800 transition-colors cursor-pointer text-left disabled:opacity-50"
                          >
                            <Mail className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                            <span>Send Booking Chase ({primaryJob.bookingReminderCount || 0}/2)</span>
                          </button>

                          <button
                            type="button"
                            disabled={quickActionBusy === 'post'}
                            onClick={async () => {
                              setQuickActionBusy('post');
                              try {
                                await dispatchPostInspectionUpdate(mappedModalJob);
                                addToast({
                                  type: 'success',
                                  title: 'Post-Survey Update Sent',
                                  message: `Update email sent to ${mappedModalJob.customerEmail || 'client'}.`,
                                });
                                triggerLiveRefresh();
                              } catch (err) {
                                addToast({
                                  type: 'error',
                                  title: 'Dispatch Failed',
                                  message: err?.message || 'Could not send post-survey update.',
                                });
                              } finally {
                                setQuickActionBusy('');
                              }
                            }}
                            className="flex items-center gap-2 px-3 py-2 rounded-xl border border-amber-200 bg-amber-50/70 hover:bg-amber-100 text-xs font-semibold text-amber-800 transition-colors cursor-pointer text-left disabled:opacity-50"
                          >
                            <Clock className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                            <span>Send Post-Survey Update</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => setUploadReportJob(mappedModalJob)}
                            className="flex items-center gap-2 px-3 py-2 rounded-xl border border-emerald-200 bg-emerald-50/70 hover:bg-emerald-100 text-xs font-semibold text-emerald-800 transition-colors cursor-pointer text-left"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                            <span>Upload Report &amp; Send PDF</span>
                          </button>

                          {!primaryJob.cancelled && (
                          <button
                            type="button"
                            disabled={quickActionBusy === 'wentAhead'}
                            onClick={() => {
                              const defaultDue = primaryJob.reportDueDate
                                ? new Date(primaryJob.reportDueDate).toISOString().slice(0, 10)
                                : new Date(Date.now() + 5 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
                              setWentAheadDueModal({ job: primaryJob, refLabel: jobRefLabel, date: defaultDue });
                            }}
                            className="flex items-center gap-2 px-3 py-2 rounded-xl border border-emerald-200 bg-emerald-50/70 hover:bg-emerald-100 text-xs font-semibold text-emerald-800 transition-colors cursor-pointer text-left disabled:opacity-50"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                            <span>Confirm Inspection Went Ahead</span>
                          </button>
                          )}

                          <button
                            type="button"
                            onClick={() => {
                              setNextSurveyType(primaryJob.serviceType || '');
                              setShowChangeSurveyType((prev) => !prev);
                            }}
                            className="flex items-center gap-2 px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-xs font-semibold text-[#0B1F4D] transition-colors cursor-pointer text-left"
                          >
                            <FileCheck2 className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
                            <span>Change Survey Type</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => navigate(`/admin/jobs/${primaryJob.id}`)}
                            className="flex items-center gap-2 px-3 py-2 rounded-xl border border-rose-200 bg-rose-50/60 hover:bg-rose-100 text-xs font-semibold text-rose-800 transition-colors cursor-pointer text-left"
                          >
                            <CalendarClock className="w-3.5 h-3.5 text-rose-600 shrink-0" />
                            <span>Rearrange Inspection / Assign</span>
                          </button>

                          {!primaryJob.cancelled && String(primaryJob.stage || '').toUpperCase() !== 'COMPLETE' && (
                            <button
                              type="button"
                              onClick={() => {
                                setCancelJobReason('');
                                setCancelJobTarget(primaryJob);
                              }}
                              className="flex items-center gap-2 px-3 py-2 rounded-xl border border-amber-300 bg-amber-50/70 hover:bg-amber-100 text-xs font-semibold text-amber-900 transition-colors cursor-pointer text-left"
                            >
                              <Ban className="w-3.5 h-3.5 text-amber-700 shrink-0" />
                              <span>Cancel Job</span>
                            </button>
                          )}

                          <button
                            type="button"
                            disabled={quickActionBusy === 'deleteJob'}
                            onClick={async () => {
                              if (!window.confirm(`Permanently delete survey job ${jobRefLabel}?`)) return;
                              setQuickActionBusy('deleteJob');
                              try {
                                await adminSurveyJobsApi.deleteJob(primaryJob.id);
                                addToast({
                                  type: 'success',
                                  title: 'Job Deleted',
                                  message: `${jobRefLabel} has been deleted.`,
                                });
                                triggerLiveRefresh();
                              } catch (err) {
                                addToast({
                                  type: 'error',
                                  title: 'Delete Failed',
                                  message: err?.message || 'Could not delete survey job.',
                                });
                              } finally {
                                setQuickActionBusy('');
                              }
                            }}
                            className="flex items-center gap-2 px-3 py-2 rounded-xl border border-rose-200 bg-rose-50/60 hover:bg-rose-100 text-xs font-semibold text-rose-700 transition-colors cursor-pointer text-left disabled:opacity-50"
                          >
                            <Trash2 className="w-3.5 h-3.5 text-rose-600 shrink-0" />
                            <span>Delete Survey Job</span>
                          </button>
                        </div>

                        {showChangeSurveyType && (
                          <div className="mt-2 p-3 rounded-xl bg-slate-50 border border-slate-200 flex flex-wrap items-center gap-2">
                            <select
                              value={nextSurveyType}
                              onChange={(e) => setNextSurveyType(e.target.value)}
                              className="flex-1 min-w-[200px] px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-semibold text-slate-800"
                            >
                              <option value="">Select survey type...</option>
                              {quoteServices.map((svc) => (
                                <option key={svc.id} value={svc.name || svc.title}>
                                  {svc.name || svc.title}
                                </option>
                              ))}
                            </select>
                            <button
                              type="button"
                              disabled={!nextSurveyType || quickActionBusy === 'surveyType'}
                              onClick={async () => {
                                setQuickActionBusy('surveyType');
                                try {
                                  await api.patch(`/survey-jobs/${primaryJob.id}/inline`, { serviceType: nextSurveyType });
                                  addToast({
                                    type: 'success',
                                    title: 'Survey Type Updated',
                                    message: `Updated to ${nextSurveyType}.`,
                                  });
                                  setShowChangeSurveyType(false);
                                  triggerLiveRefresh();
                                } catch (err) {
                                  addToast({
                                    type: 'error',
                                    title: 'Update Failed',
                                    message: err?.message || 'Could not update survey type.',
                                  });
                                } finally {
                                  setQuickActionBusy('');
                                }
                              }}
                              className="px-3 py-1.5 rounded-lg bg-[#0B1F4D] text-white text-xs font-bold cursor-pointer disabled:opacity-50"
                            >
                              Save
                            </button>
                            <button
                              type="button"
                              onClick={() => setShowChangeSurveyType(false)}
                              className="px-3 py-1.5 rounded-lg bg-slate-200 text-slate-700 text-xs font-bold cursor-pointer"
                            >
                              Cancel
                            </button>
                          </div>
                        )}
                      </div>
                    );
                  })()}
                </div>
              );
            })()}

          {/* ================================================= */}
          {/* TAB 4: QUOTES                                     */}
          {/* ================================================= */}
          {activeTab === 'quotes' && (
            <div className="space-y-3">
              {apiJobs[0] && (
                <div className="p-3.5 bg-white rounded-2xl border border-slate-200/90 shadow-2xs space-y-2">
                  <div className="flex items-center justify-between gap-3 flex-wrap">
                    <div className="text-xs text-slate-700">
                      <span className="font-bold text-[#0B1F4D]">Current Survey Type:</span>{' '}
                      <span className="font-semibold">{apiJobs[0].serviceType || 'Not set'}</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setNextSurveyType(apiJobs[0].serviceType || '');
                        setShowChangeSurveyType((prev) => !prev);
                      }}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-indigo-200 bg-indigo-50 hover:bg-indigo-100 text-xs font-bold text-[#0B1F4D] transition-colors cursor-pointer"
                    >
                      <FileCheck2 className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
                      <span>Change Survey Type</span>
                    </button>
                  </div>
                  {showChangeSurveyType && (
                    <div className="pt-2 border-t border-slate-100 flex flex-wrap items-center gap-2">
                      <select
                        value={nextSurveyType}
                        onChange={(e) => setNextSurveyType(e.target.value)}
                        className="flex-1 min-w-[200px] px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-semibold text-slate-800"
                      >
                        <option value="">Select survey type...</option>
                        {quoteServices.map((svc) => (
                          <option key={svc.id} value={svc.name || svc.title}>
                            {svc.name || svc.title}
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        disabled={!nextSurveyType || quickActionBusy === 'surveyType'}
                        onClick={async () => {
                          setQuickActionBusy('surveyType');
                          try {
                            await api.patch(`/survey-jobs/${apiJobs[0].id}/inline`, { serviceType: nextSurveyType });
                            addToast({
                              type: 'success',
                              title: 'Survey Type Updated',
                              message: `Updated to ${nextSurveyType}.`,
                            });
                            setShowChangeSurveyType(false);
                            clientFileCache.clear();
                            await fetchClientFile(true);
                            triggerLiveRefresh();
                          } catch (err) {
                            addToast({
                              type: 'error',
                              title: 'Update Failed',
                              message: err?.message || 'Could not update survey type.',
                            });
                          } finally {
                            setQuickActionBusy('');
                          }
                        }}
                        className="px-3 py-1.5 rounded-lg bg-[#0B1F4D] text-white text-xs font-bold cursor-pointer disabled:opacity-50"
                      >
                        Save
                      </button>
                      <button
                        type="button"
                        onClick={() => setShowChangeSurveyType(false)}
                        className="px-3 py-1.5 rounded-lg bg-slate-200 text-slate-700 text-xs font-bold cursor-pointer"
                      >
                        Cancel
                      </button>
                    </div>
                  )}
                </div>
              )}

              {apiQuotes.length === 0 ? (
                <div className="p-8 bg-white rounded-2xl border border-slate-200 text-center text-xs text-slate-500">
                  No quotations recorded for this client yet.
                </div>
              ) : (
                apiQuotes.map((q) => {
                  const quoteTotal = parseQuoteAmount(q);
                  const targetJobId = q.jobId || q.job?.id || null;
                  const isExpanded = expandedQuoteId === q.id;
                  const linkedLead = q.leadId ? apiLeads.find((l) => l.id === q.leadId) : null;
                  const quoteSurvey = q.serviceType || q.surveyType || linkedLead?.serviceType || q.job?.serviceType || q.job?.surveyType || 'Survey';
                  const quoteAddr = q.propertyAddress || linkedLead?.propertyAddress || q.job?.propertyAddress || client.address || '—';
                  const openQuoteTarget = () => {
                    if (targetJobId) {
                      navigate(`/admin/jobs/${targetJobId}`);
                    } else {
                      setExpandedQuoteId((prev) => (prev === q.id ? null : q.id));
                    }
                  };
                  return (
                    <div key={q.id} className="space-y-2">
                      <div
                        onClick={openQuoteTarget}
                        role="button"
                        tabIndex={0}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') openQuoteTarget();
                        }}
                        className={`p-4 bg-white rounded-2xl border shadow-2xs flex items-center justify-between gap-4 flex-wrap cursor-pointer transition-all ${isExpanded ? 'border-indigo-400 ring-2 ring-indigo-100' : 'border-slate-200/90 hover:border-indigo-300 hover:shadow-sm'
                          }`}
                      >
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="font-mono text-xs font-bold text-[#0B1F4D]">{q.reference || q.quoteRef || `QT-${q.id}`}</span>
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 text-slate-700 border border-slate-200">
                              {q.status}
                            </span>
                          </div>
                          <p className="text-xs text-slate-600 mt-1">
                            {quoteSurvey} • {quoteAddr}
                          </p>
                          <p className="text-[11px] text-slate-400 font-mono mt-0.5">
                            Issued: {q.createdAt ? new Date(q.createdAt).toLocaleDateString('en-GB') : '—'}
                          </p>
                        </div>
                        <div className="text-right flex items-center gap-2 sm:gap-3">
                          <div className="text-sm font-extrabold font-mono text-emerald-700">
                            {formatQuoteMoney(quoteTotal)}
                          </div>
                          <span className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-indigo-50 text-[11px] font-bold text-[#0B1F4D]">
                            {targetJobId ? 'Open →' : isExpanded ? 'Hide ↑' : 'Open →'}
                          </span>
                          <button
                            type="button"
                            onClick={async (e) => {
                              e.stopPropagation();
                              const qLabel = q.reference || q.quoteRef || `QT-${q.id}`;
                              if (!window.confirm(`Delete quote ${qLabel}? It will be removed from the client's portal.`)) return;
                              try {
                                await adminQuotationsAndPaymentsApi.deleteQuote(q.id);
                                addToast({
                                  type: 'success',
                                  title: 'Quote Deleted',
                                  message: `${qLabel} has been removed.`,
                                });
                                clientFileCache.clear();
                                await fetchClientFile(true);
                                triggerLiveRefresh();
                              } catch (err) {
                                addToast({
                                  type: 'error',
                                  title: 'Delete Failed',
                                  message: err?.response?.data?.message || err?.message || 'Could not delete quote.',
                                });
                              }
                            }}
                            title="Delete Quote"
                            className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>

                      {isExpanded && !targetJobId && (
                        <div className="p-4 bg-slate-50/90 rounded-2xl border border-indigo-200 space-y-3">
                          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-bold text-[#0B1F4D]">Status:</span>
                              <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-blue-100 text-blue-800 border border-blue-200">
                                {q.status === 'SENT' ? 'Quote Sent — Awaiting Client Acceptance' : q.status}
                              </span>
                              {linkedLead?.reference && (
                                <span className="font-mono text-[11px] text-slate-500">Lead: {linkedLead.reference}</span>
                              )}
                            </div>
                            <span className="text-[11px] text-slate-600 font-mono">
                              Base: £{Number(q.baseFee || 0).toFixed(2)} + VAT: £{Number(q.vatAmount || 0).toFixed(2)} = <strong>{formatQuoteMoney(quoteTotal)}</strong>
                            </span>
                          </div>
                          <AdminStageTracker
                            title={`Quote Progress — ${q.reference || q.quoteRef || `QT-${q.id}`}`}
                            clientFile={{
                              leads: linkedLead ? [linkedLead] : [],
                              jobs: [],
                              quotes: [q],
                            }}
                          />
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          )}

          {/* ================================================= */}
          {/* TAB 5: DOCUMENTS / TERMS / INVOICES               */}
          {/* ================================================= */}
          {activeTab === 'documents' && (
            <div className="space-y-4">
              {/* Jobs Terms & Invoices Status */}
              <div className="p-4 bg-white rounded-2xl border border-slate-200/90 shadow-2xs space-y-2.5">
                <h4 className="text-xs font-extrabold text-[#0B1F4D] uppercase tracking-wider border-l-4 border-[#2563EB] pl-2.5">
                  Terms &amp; Invoice Status by Job
                </h4>
                {apiJobs.length === 0 ? (
                  <p className="text-xs text-slate-500">No survey jobs linked yet.</p>
                ) : (
                  <div className="space-y-2">
                    {apiJobs.map((j) => {
                      const isTermsSigned =
                        typeof j.termsSigned === 'boolean'
                          ? j.termsSigned
                          : Array.isArray(j.terms) &&
                          j.terms.some(
                            (t) =>
                              Boolean(t?.signed) &&
                              !String(t?.documentTitle || '').toUpperCase().startsWith('[SUPERSEDED]')
                          );
                      return (
                        <div key={j.id} className="p-3 rounded-xl bg-slate-50 border border-slate-200/70 flex items-center justify-between gap-3 flex-wrap text-xs">
                          <div>
                            <span className="font-mono font-bold text-[#0B1F4D]">{j.jobRef || j.reference || `JOB-${j.id}`}</span>
                            <span className="text-slate-500 ml-2">Stage: {j.stage}</span>
                          </div>
                          <div className="flex items-center gap-2">
                            <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${isTermsSigned ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-700'}`}>
                              Terms: {isTermsSigned ? 'Signed' : 'Pending'}
                            </span>
                            {(j.invoices || []).map((inv) => (
                              <span key={inv.id} className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-blue-100 text-blue-700 font-mono">
                                {inv.invoiceRef || inv.invoiceNumber || `INV-${inv.id}`}: {inv.status}
                              </span>
                            ))}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Upload Document directly on Client Profile */}
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  const targetJobId = apiJobs[0]?.id || jobId || '';
                  if (!profileDocFile) {
                    addToast({ type: 'error', title: 'File Required', message: 'Please choose a file to upload.' });
                    return;
                  }
                  setUploadingProfileDoc(true);
                  try {
                    const fd = new FormData();
                    fd.append('file', profileDocFile);
                    if (targetJobId) fd.append('jobId', String(targetJobId));
                    fd.append('type', profileDocType);
                    fd.append('visibleToCustomer', String(profileDocVisible));
                    await api.post('/documents/upload', fd);
                    setProfileDocFile(null);
                    setProfileDocVisible(false);
                    e.target.reset();
                    addToast({ type: 'success', title: 'Uploaded', message: 'Document uploaded to client profile.' });
                    clientFileCache.clear();
                    await fetchClientFile(true);
                    triggerLiveRefresh();
                  } catch (err) {
                    addToast({
                      type: 'error',
                      title: 'Upload Failed',
                      message: err?.response?.data?.message || err?.message || 'Failed to upload document.',
                    });
                  } finally {
                    setUploadingProfileDoc(false);
                  }
                }}
                className="p-4 bg-white rounded-2xl border border-slate-200/90 shadow-2xs flex flex-wrap items-end gap-3"
              >
                <div>
                  <label className="block text-[11px] font-bold text-slate-600 mb-1">Document Type</label>
                  <select
                    value={profileDocType}
                    onChange={(e) => setProfileDocType(e.target.value)}
                    className="px-3 py-2 text-xs border border-slate-200 rounded-xl bg-slate-50 font-semibold text-slate-800"
                  >
                    {[
                      { value: 'REPORT_DRAFT', label: 'Draft Report' },
                      { value: 'REPORT_FINAL', label: 'Final Report' },
                      { value: 'INVOICE', label: 'Invoice' },
                      { value: 'RECEIPT', label: 'Receipt' },
                      { value: 'CREDIT_NOTE', label: 'Credit Note' },
                      { value: 'SIGNED_TERMS', label: 'Signed Terms' },
                      { value: 'SITE_PHOTO', label: 'Site Photo' },
                      { value: 'PAYMENT_PROOF', label: 'Payment Proof' },
                      { value: 'MESSAGE_ATTACHMENT', label: 'Message Attachment' },
                    ].map((t) => (
                      <option key={t.value} value={t.value}>{t.label}</option>
                    ))}
                  </select>
                </div>
                <div className="flex-1 min-w-[200px]">
                  <label className="block text-[11px] font-bold text-slate-600 mb-1">File</label>
                  <input
                    type="file"
                    onChange={(e) => setProfileDocFile(e.target.files?.[0] || null)}
                    className="w-full text-xs text-slate-600 file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-bold file:bg-slate-100 file:text-slate-700 hover:file:bg-slate-200"
                  />
                </div>
                <label className="flex items-center gap-1.5 text-xs font-medium text-slate-700 pb-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={profileDocVisible}
                    onChange={(e) => setProfileDocVisible(e.target.checked)}
                    className="rounded border-slate-300"
                  />
                  Visible to customer
                </label>
                <button
                  type="submit"
                  disabled={uploadingProfileDoc}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#0B1F4D] hover:bg-blue-900 text-white text-xs font-bold cursor-pointer disabled:opacity-50"
                >
                  <Upload className="w-3.5 h-3.5" />
                  <span>{uploadingProfileDoc ? 'Uploading...' : 'Upload Document'}</span>
                </button>
              </form>

              {/* Uploaded Documents */}
              <div className="p-4 bg-white rounded-2xl border border-slate-200/90 shadow-2xs space-y-2.5">
                <h4 className="text-xs font-extrabold text-[#0B1F4D] uppercase tracking-wider border-l-4 border-[#2563EB] pl-2.5">
                  Stored Documents ({apiDocuments.length})
                </h4>
                {apiDocuments.length === 0 ? (
                  <p className="text-xs text-slate-500">No documents uploaded yet.</p>
                ) : (
                  <div className="space-y-2">
                    {apiDocuments.map((doc) => (
                      <div key={doc.id} className="p-3 rounded-xl bg-slate-50 border border-slate-200/70 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
                        <div className="min-w-0">
                          <div className="font-semibold text-slate-800 break-words sm:truncate">{doc.originalName}</div>
                          <div className="text-[11px] text-slate-500 font-mono break-words">
                            {doc.type} • v{doc.version || 1} • {doc.visibleToCustomer ? 'Visible to Customer' : 'Internal'}
                          </div>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <span className="text-[11px] text-slate-400 font-mono">
                            {doc.createdAt ? new Date(doc.createdAt).toLocaleDateString('en-GB') : ''}
                          </span>
                          <button
                            type="button"
                            onClick={async () => {
                              try {
                                await downloadProtectedFile(
                                  `/documents/${doc.id}/download`,
                                  doc.originalName || `document-${doc.id}.pdf`
                                );
                              } catch (err) {
                                alert(err?.message || 'Unable to download document.');
                              }
                            }}
                            className="px-2.5 py-1 rounded-lg bg-white border border-slate-200 hover:bg-slate-100 text-[11px] font-semibold text-slate-700 cursor-pointer select-none touch-manipulation"
                          >
                            Download
                          </button>
                          <button
                            type="button"
                            onClick={() => setPendingDeleteDoc(doc)}
                            className="px-2.5 py-1 rounded-lg bg-rose-50 border border-rose-200 hover:bg-rose-100 text-[11px] font-semibold text-rose-700 cursor-pointer select-none touch-manipulation"
                          >
                            Delete
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Messages preview if any */}
              {apiMessages.length > 0 && (
                <div className="p-4 bg-white rounded-2xl border border-slate-200/90 shadow-2xs space-y-2">
                  <h4 className="text-xs font-extrabold text-[#0B1F4D] uppercase tracking-wider border-l-4 border-[#2563EB] pl-2.5 flex items-center gap-1.5">
                    <MessageSquare className="w-3.5 h-3.5 text-blue-600" />
                    Recent Portal Messages ({apiMessages.length})
                  </h4>
                  <div className="space-y-2">
                    {apiMessages.slice(0, 5).map((m) => (
                      <div key={m.id} className="p-2.5 rounded-xl bg-slate-50 border border-slate-200/70 text-xs">
                        <div className="flex items-center justify-between text-[11px] text-slate-500 mb-0.5">
                          <span className="font-bold text-slate-700">{m.sender?.name || 'User'}</span>
                          <span className="font-mono">{m.createdAt ? new Date(m.createdAt).toLocaleString('en-GB') : ''}</span>
                        </div>
                        <p className="text-slate-700">{m.content}</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* ================================================= */}
          {/* TAB 6: EMAILS (FROM EMAILLOG)                     */}
          {/* ================================================= */}
          {activeTab === 'emails' && (
            <div className="space-y-3">
              {apiEmails.length === 0 ? (
                <div className="p-8 bg-white rounded-2xl border border-slate-200 text-center text-xs text-slate-500">
                  No emails logged for this client yet.
                </div>
              ) : (
                apiEmails.map((em) => {
                  const badge = getEmailStatusBadge(em.status);
                  return (
                    <div
                      key={em.id}
                      className="p-4 bg-white rounded-2xl border border-slate-200/90 shadow-2xs flex items-start justify-between gap-4 flex-wrap"
                    >
                      <div className="space-y-1 min-w-0 flex-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-mono text-[10px] px-2 py-0.5 rounded bg-slate-100 text-slate-700 font-bold">
                            {em.templateKey || 'GENERAL'}
                          </span>
                          <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${badge.className}`}>
                            {badge.label}
                          </span>
                          {em.leadId && (
                            <span className="font-mono text-[10px] px-2 py-0.5 rounded bg-slate-100 text-slate-600">
                              Lead #{em.leadId}
                            </span>
                          )}
                          <span className="text-[11px] text-slate-500 font-mono">{em.recipientEmail}</span>
                        </div>
                        <div className="text-xs font-bold text-[#0B1F4D] truncate">{em.subject || '(No subject)'}</div>
                        <div className="text-[11px] text-slate-400 font-mono">
                          {formatLondonEmailDateTime(em.sentAt)} • Provider: {em.provider || 'smtp'}
                        </div>
                        {em.errorMessage && (
                          <div className="text-[11px] text-rose-700 bg-rose-50 border border-rose-200 rounded-lg px-2.5 py-1 mt-1">
                            {em.errorMessage}
                          </div>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => setPreviewEmail(em)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-blue-50 hover:bg-blue-100 border border-blue-200 text-[#0B1F4D] text-xs font-bold cursor-pointer shrink-0"
                      >
                        <Eye className="w-3.5 h-3.5 text-[#2563EB]" />
                        <span>View Email</span>
                      </button>
                    </div>
                  );
                })
              )}

              {previewEmail && (
                <div
                  className="fixed inset-0 z-[96] flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4"
                  onClick={() => setPreviewEmail(null)}
                >
                  <div
                    className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-3xl max-h-[90vh] flex flex-col overflow-hidden"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <div className="px-5 py-4 bg-slate-50 border-b border-slate-200 flex items-center justify-between gap-3 shrink-0">
                      <div className="min-w-0">
                        <h4 className="text-sm font-bold text-[#0B1F4D] truncate">
                          {previewEmail.subject || previewEmail.templateKey || 'Email Preview'}
                        </h4>
                        <p className="text-[11px] text-slate-500 truncate">
                          To: <span className="font-semibold text-slate-700">{client.name || previewEmail.recipientEmail}</span> ({previewEmail.recipientEmail}) • {formatLondonEmailDateTime(previewEmail.sentAt)}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setPreviewEmail(null)}
                        className="p-1.5 rounded-lg hover:bg-slate-200 text-slate-500 cursor-pointer"
                        aria-label="Close client email preview"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>

                    <div className="p-5 overflow-y-auto space-y-4">
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 p-3.5 rounded-xl bg-slate-50 border border-slate-200 text-xs">
                        <div>
                          <span className="text-[10px] font-bold text-slate-400 uppercase block">Template</span>
                          <span className="font-mono font-semibold text-slate-800 break-all">{previewEmail.templateKey || 'GENERAL'}</span>
                        </div>
                        <div>
                          <span className="text-[10px] font-bold text-slate-400 uppercase block">Status</span>
                          {(() => {
                            const pb = getEmailStatusBadge(previewEmail.status);
                            return <span className={`inline-block mt-0.5 px-2 py-0.5 rounded-full text-[10px] font-bold ${pb.className}`}>{pb.label}</span>;
                          })()}
                        </div>
                        <div>
                          <span className="text-[10px] font-bold text-slate-400 uppercase block">Reference / Provider</span>
                          <span className="font-mono text-slate-700">
                            {previewEmail.leadId ? `Lead #${previewEmail.leadId} • ` : ''}
                            {previewEmail.provider || 'smtp'}
                          </span>
                        </div>
                      </div>

                      {previewEmail.errorMessage && (
                        <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-800">
                          <strong>Delivery Note / Error:</strong> {previewEmail.errorMessage}
                        </div>
                      )}

                      {previewEmail.htmlBody ? (
                        <div className="rounded-xl border border-slate-200 overflow-hidden bg-white">
                          <div className="px-3 py-1.5 bg-slate-50 border-b border-slate-200 text-[11px] font-bold text-slate-500">
                            Email Content Preview
                          </div>
                          <iframe
                            title="Client email preview"
                            sandbox=""
                            srcDoc={sanitizeEmailPreviewHtml(previewEmail.htmlBody)}
                            className="w-full h-[360px] bg-white border-0"
                          />
                        </div>
                      ) : (
                        <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-500 text-center">
                          Full email HTML body was not stored for this log entry.
                        </div>
                      )}
                    </div>

                    <div className="px-5 py-3 bg-slate-50 border-t border-slate-200 flex justify-end shrink-0">
                      <button
                        type="button"
                        onClick={() => setPreviewEmail(null)}
                        className="px-4 py-1.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-100 text-slate-700 text-xs font-bold cursor-pointer"
                      >
                        Close
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* ================================================= */}
          {/* TAB 7: ACTIVITY TIMELINE                          */}
          {/* ================================================= */}
          {activeTab === 'timeline' && (
            <div className="space-y-2.5">
              {apiTimeline.length === 0 ? (
                <div className="p-8 bg-white rounded-2xl border border-slate-200 text-center text-xs text-slate-500">
                  No activity events recorded for this client yet.
                </div>
              ) : (
                apiTimeline.map((ev) => (
                  <div
                    key={ev.id}
                    className="p-3.5 bg-white rounded-2xl border border-slate-200/90 shadow-2xs flex items-start justify-between gap-3"
                  >
                    <div className="space-y-0.5">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-mono text-[10px] px-2 py-0.5 rounded bg-violet-50 text-violet-800 border border-violet-200 font-bold">
                          {ev.type}
                        </span>
                        <span className="text-[10px] text-slate-500 font-semibold uppercase">{ev.actorType || 'SYSTEM'}</span>
                      </div>
                      <p className="text-xs font-medium text-slate-800">{ev.summary}</p>
                    </div>
                    <span className="text-[11px] text-slate-400 font-mono shrink-0">
                      {ev.createdAt ? new Date(ev.createdAt).toLocaleString('en-GB') : '—'}
                    </span>
                  </div>
                ))
              )}
            </div>
          )}
        </div>

        {/* ================= FOOTER SECTION ================= */}
        <div className="p-4 sm:px-6 bg-white border-t border-slate-200 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2 text-xs text-slate-500">
            <span className="font-mono bg-slate-100 text-slate-700 px-2.5 py-1 rounded-lg border border-slate-200 font-semibold">
              {client.id}
            </span>
            <span className="hidden sm:inline text-slate-400">•</span>
            <span className="hidden sm:inline">
              {calls.length} Call {calls.length === 1 ? 'Entry' : 'Entries'}
            </span>
            <span className="hidden sm:inline text-slate-400">•</span>
            <span className="hidden sm:inline">
              {complaints.length} {complaints.length === 1 ? 'Complaint' : 'Complaints'}
            </span>
          </div>

          <button
            onClick={onClose}
            className="px-5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold transition-all shadow-xs cursor-pointer"
          >
            Close Profile
          </button>
        </div>

      </div>

      {/* Admin-only Archive / Permanent Delete Confirmation Modal */}
      {editDetailsOpen && (
        <div
          className="fixed inset-0 z-[95] flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4"
          onClick={() => !isSavingDetails && setEditDetailsOpen(false)}
        >
          <div
            className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-lg max-h-[90vh] flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-4 bg-[#0B1F4D] text-white flex items-center justify-between shrink-0">
              <h4 className="text-sm font-black">
                {editDetailsMode === 'contacts'
                  ? 'Edit Client & Contact Details'
                  : editDetailsMode === 'property'
                    ? 'Edit Property & Agent Details'
                    : 'Edit Client, Company & Additional Clients'}
              </h4>
              <button
                type="button"
                disabled={isSavingDetails}
                onClick={() => setEditDetailsOpen(false)}
                className="p-1 rounded-lg hover:bg-white/15 text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                setIsSavingDetails(true);
                try {
                  await adminCrmAndLeadsApi.updateClientFileDetails({
                    email: client.email || undefined,
                    newEmail: editForm.email.trim() || undefined,
                    name: editForm.name.trim(),
                    phone: editForm.phone.trim(),
                    propertyAddress: editForm.propertyAddress.trim(),
                    postcode: editForm.postcode.trim(),
                    propertyLink: (editForm.propertyLink || '').trim(),
                    estimatedValue: editForm.propertyValue,
                    tenure: editForm.tenure || '',
                    listedBuilding: editForm.listedBuilding || '',
                    propertySize: (editForm.propertySize || '').trim(),
                    propertyType: (editForm.propertyType || '').trim(),
                    uprn: (editForm.uprn || '').trim(),
                    bedrooms: editForm.bedrooms,
                    serviceType: editForm.serviceType || undefined,
                    clientType: editForm.clientType || 'INDIVIDUAL',
                    clientCompanyName: editForm.clientCompanyName || '',
                    clientCompanyNumber: editForm.clientCompanyNumber || '',
                    clientCompanyAddress: editForm.clientCompanyAddress || '',
                    clientHomeAddress: editForm.clientHomeAddress || '',
                    clientHomePostcode: editForm.clientHomePostcode || '',
                    estateAgentCompanyName: editForm.agentCompanyName || '',
                    estateAgentName: editForm.estateAgentName || '',
                    estateAgentPhone: editForm.estateAgentPhone || '',
                    estateAgentEmail: editForm.estateAgentEmail || '',
                    accessNotes: editForm.accessNotes || '',
                    additionalClients: (editForm.additionalClients || []).filter((a) => a?.name?.trim()),
                    leadId:
                      primaryLeadId ||
                      (typeof lead?.dbId === 'number' ? lead.dbId : undefined) ||
                      (/^\d+$/.test(String(lead?.id || '')) ? Number(lead.id) : undefined),
                    jobId:
                      primaryJobId ||
                      (/^\d+$/.test(String(jobId || '')) ? Number(jobId) : undefined),
                  });
                  addToast({ type: 'success', title: 'Details Updated', message: 'Client, company, and additional client details saved.' });
                  setEditDetailsOpen(false);
                  clientFileCache.clear();
                  await fetchClientFile(true);
                  triggerLiveRefresh();
                } catch (err) {
                  addToast({
                    type: 'error',
                    title: 'Update Failed',
                    message: err?.response?.data?.message || err?.message || 'Could not update client details.',
                  });
                } finally {
                  setIsSavingDetails(false);
                }
              }}
              className="p-5 space-y-3 text-xs overflow-y-auto"
            >
              {(editDetailsMode === 'all' || editDetailsMode === 'contacts') && (
                <>
              <div>
                <label className="block font-bold text-slate-700 mb-1">Client Type</label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setEditForm((p) => ({ ...p, clientType: 'INDIVIDUAL' }))}
                    className={`py-2 px-3 rounded-xl border font-bold cursor-pointer ${(editForm.clientType || 'INDIVIDUAL') !== 'COMPANY'
                      ? 'bg-[#0B1F4D] text-white border-[#0B1F4D]'
                      : 'bg-slate-50 text-slate-700 border-slate-200'
                      }`}
                  >
                    Individual
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditForm((p) => ({ ...p, clientType: 'COMPANY' }))}
                    className={`py-2 px-3 rounded-xl border font-bold cursor-pointer ${editForm.clientType === 'COMPANY'
                      ? 'bg-[#0B1F4D] text-white border-[#0B1F4D]'
                      : 'bg-slate-50 text-slate-700 border-slate-200'
                      }`}
                  >
                    Company
                  </button>
                </div>
              </div>

              {editForm.clientType === 'COMPANY' && (
                <div className="p-3 rounded-xl bg-indigo-50/70 border border-indigo-200 space-y-2">
                  <div>
                    <label className="block font-bold text-indigo-950 mb-1">Company Name *</label>
                    <input
                      type="text"
                      required
                      value={editForm.clientCompanyName || ''}
                      onChange={(e) => setEditForm((p) => ({ ...p, clientCompanyName: e.target.value }))}
                      placeholder="e.g. Acme Property Holdings Ltd"
                      className="w-full px-3 py-1.5 bg-white border border-indigo-200 rounded-lg"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block font-bold text-indigo-950 mb-1">Company Reg No.</label>
                      <input
                        type="text"
                        value={editForm.clientCompanyNumber || ''}
                        onChange={(e) => setEditForm((p) => ({ ...p, clientCompanyNumber: e.target.value }))}
                        placeholder="Optional"
                        className="w-full px-3 py-1.5 bg-white border border-indigo-200 rounded-lg"
                      />
                    </div>
                    <div>
                      <label className="block font-bold text-indigo-950 mb-1">Company Address</label>
                      <input
                        type="text"
                        value={editForm.clientCompanyAddress || ''}
                        onChange={(e) => setEditForm((p) => ({ ...p, clientCompanyAddress: e.target.value }))}
                        placeholder="Registered / billing address"
                        className="w-full px-3 py-1.5 bg-white border border-indigo-200 rounded-lg"
                      />
                    </div>
                  </div>
                </div>
              )}

              <div>
                <label className="block font-bold text-slate-700 mb-1">Primary Contact Name *</label>
                <input
                  type="text"
                  required
                  value={editForm.name}
                  onChange={(e) => setEditForm((p) => ({ ...p, name: e.target.value }))}
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Telephone</label>
                  <input
                    type="text"
                    value={editForm.phone}
                    onChange={(e) => setEditForm((p) => ({ ...p, phone: e.target.value }))}
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Email Address</label>
                  <input
                    type="email"
                    value={editForm.email}
                    onChange={(e) => setEditForm((p) => ({ ...p, email: e.target.value }))}
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
              </div>
              <div className="grid grid-cols-3 gap-2">
                <div className="col-span-2">
                  <label className="block font-bold text-slate-700 mb-1">Client Home Address</label>
                  <input
                    type="text"
                    value={editForm.clientHomeAddress || ''}
                    onChange={(e) => setEditForm((p) => ({ ...p, clientHomeAddress: e.target.value }))}
                    placeholder="Where client currently lives"
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Home Postcode</label>
                  <div className="flex gap-1">
                    <input
                      type="text"
                      value={editForm.clientHomePostcode || ''}
                      onChange={(e) => setEditForm((p) => ({ ...p, clientHomePostcode: e.target.value }))}
                      placeholder="Postcode"
                      className="w-full px-2.5 py-2 border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                    <button
                      type="button"
                      disabled={homeLookupLoading}
                      onClick={() => handleEditAddressLookup('home')}
                      className="px-2.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-[11px] shrink-0 cursor-pointer disabled:opacity-50"
                    >
                      {homeLookupLoading ? '...' : 'Lookup'}
                    </button>
                  </div>
                </div>
              </div>
              {homeLookupMsg && <div className="text-[11px] text-blue-700 -mt-1">{homeLookupMsg}</div>}
              {homeAddresses.length > 0 && (
                <select
                  defaultValue=""
                  onChange={(e) => {
                    const picked = homeAddresses[Number(e.target.value)];
                    if (!picked) return;
                    const line = [picked.line_1, picked.line_2, picked.post_town].filter(Boolean).join(', ');
                    setEditForm((p) => ({
                      ...p,
                      clientHomeAddress: line || p.clientHomeAddress,
                      clientHomePostcode: picked.postcode || p.clientHomePostcode,
                    }));
                  }}
                  className="w-full px-3 py-2 border border-blue-300 bg-blue-50/40 rounded-xl text-xs font-medium text-slate-800"
                >
                  <option value="">Select Home Address ({homeAddresses.length} found)...</option>
                  {homeAddresses.map((a, idx) => (
                    <option key={idx} value={idx}>
                      {[a.line_1, a.line_2, a.post_town, a.postcode].filter(Boolean).join(', ')}
                    </option>
                  ))}
                </select>
              )}
                </>
              )}
              {(editDetailsMode === 'all' || editDetailsMode === 'property') && (
                <>
              <div className="grid grid-cols-3 gap-2">
                <div className="col-span-2">
                  <label className="block font-bold text-slate-700 mb-1">Property Survey Address</label>
                  <input
                    type="text"
                    value={editForm.propertyAddress}
                    onChange={(e) => setEditForm((p) => ({ ...p, propertyAddress: e.target.value }))}
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Survey Postcode</label>
                  <div className="flex gap-1">
                    <input
                      type="text"
                      value={editForm.postcode}
                      onChange={(e) => setEditForm((p) => ({ ...p, postcode: e.target.value }))}
                      className="w-full px-2.5 py-2 border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                    <button
                      type="button"
                      disabled={surveyLookupLoading}
                      onClick={() => handleEditAddressLookup('survey')}
                      className="px-2.5 py-2 rounded-xl bg-blue-50 hover:bg-blue-100 text-[#0B1F4D] border border-blue-200 font-bold text-[11px] shrink-0 cursor-pointer disabled:opacity-50"
                    >
                      {surveyLookupLoading ? '...' : 'Lookup'}
                    </button>
                  </div>
                </div>
              </div>
              {surveyLookupMsg && <div className="text-[11px] text-blue-700 -mt-1">{surveyLookupMsg}</div>}
              {surveyAddresses.length > 0 && (
                <select
                  defaultValue=""
                  onChange={(e) => {
                    const picked = surveyAddresses[Number(e.target.value)];
                    if (!picked) return;
                    const line = [picked.line_1, picked.line_2, picked.post_town].filter(Boolean).join(', ');
                    setEditForm((p) => ({
                      ...p,
                      propertyAddress: line || p.propertyAddress,
                      postcode: picked.postcode || p.postcode,
                    }));
                  }}
                  className="w-full px-3 py-2 border border-blue-300 bg-blue-50/40 rounded-xl text-xs font-medium text-slate-800"
                >
                  <option value="">Select Survey Property Address ({surveyAddresses.length} found)...</option>
                  {surveyAddresses.map((a, idx) => (
                    <option key={idx} value={idx}>
                      {[a.line_1, a.line_2, a.post_town, a.postcode].filter(Boolean).join(', ')}
                    </option>
                  ))}
                </select>
              )}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <div className="sm:col-span-2">
                  <label className="block font-bold text-slate-700 mb-1">Property Link (Rightmove / Zoopla / Listing URL)</label>
                  <input
                    type="text"
                    value={editForm.propertyLink || ''}
                    onChange={(e) => setEditForm((p) => ({ ...p, propertyLink: e.target.value }))}
                    placeholder="https://www.rightmove.co.uk/properties/..."
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Property Value (£)</label>
                  <input
                    type="text"
                    value={editForm.propertyValue ?? ''}
                    onChange={(e) => setEditForm((p) => ({ ...p, propertyValue: e.target.value }))}
                    placeholder="e.g. 450000"
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Tenure</label>
                  <select
                    value={editForm.tenure || ''}
                    onChange={(e) => setEditForm((p) => ({ ...p, tenure: e.target.value }))}
                    className="w-full px-2.5 py-2 border border-slate-300 rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                  >
                    <option value="">Select...</option>
                    <option value="Freehold">Freehold</option>
                    <option value="Leasehold">Leasehold</option>
                    <option value="Share of Freehold">Share of Freehold</option>
                  </select>
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Listed Building</label>
                  <select
                    value={editForm.listedBuilding || ''}
                    onChange={(e) => setEditForm((p) => ({ ...p, listedBuilding: e.target.value }))}
                    className="w-full px-2.5 py-2 border border-slate-300 rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                  >
                    <option value="">Select...</option>
                    <option value="No">No</option>
                    <option value="Yes">Yes</option>
                  </select>
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Property Size</label>
                  <input
                    type="text"
                    value={editForm.propertySize || ''}
                    onChange={(e) => setEditForm((p) => ({ ...p, propertySize: e.target.value }))}
                    placeholder="e.g. 1,250 sq ft"
                    className="w-full px-2.5 py-2 border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Bedrooms (Opt.)</label>
                  <input
                    type="number"
                    min="0"
                    value={editForm.bedrooms ?? ''}
                    onChange={(e) => setEditForm((p) => ({ ...p, bedrooms: e.target.value }))}
                    placeholder="Optional"
                    className="w-full px-2.5 py-2 border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Property Type</label>
                  <input
                    type="text"
                    value={editForm.propertyType || ''}
                    onChange={(e) => setEditForm((p) => ({ ...p, propertyType: e.target.value }))}
                    placeholder="e.g. Detached House, Flat, Terraced"
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">UPRN</label>
                  <input
                    type="text"
                    value={editForm.uprn || ''}
                    onChange={(e) => setEditForm((p) => ({ ...p, uprn: e.target.value }))}
                    placeholder="e.g. 10094831880"
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Enquired Survey Service</label>
                <select
                  value={editForm.serviceType || ''}
                  onChange={(e) => setEditForm((p) => ({ ...p, serviceType: e.target.value }))}
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  <option value="">Select Survey Service...</option>
                  {quoteServices.map((s) => (
                    <option key={s.id || s.name} value={s.name}>
                      {s.name}
                    </option>
                  ))}
                  {editForm.serviceType && !quoteServices.some((s) => s.name === editForm.serviceType) && (
                    <option value={editForm.serviceType}>{editForm.serviceType}</option>
                  )}
                </select>
              </div>
              <div className="pt-2 border-t border-slate-200 space-y-2">
                <span className="block font-bold text-slate-800">Estate Agent / Agency Details</span>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Agent Company Name</label>
                    <input
                      type="text"
                      value={editForm.agentCompanyName || ''}
                      onChange={(e) => setEditForm((p) => ({ ...p, agentCompanyName: e.target.value }))}
                      placeholder="Enter agent company name..."
                      className="w-full px-3 py-2 border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Agent Name</label>
                    <input
                      type="text"
                      value={editForm.estateAgentName || ''}
                      onChange={(e) => setEditForm((p) => ({ ...p, estateAgentName: e.target.value }))}
                      placeholder="Contact person name"
                      className="w-full px-3 py-2 border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Agent Phone</label>
                    <input
                      type="text"
                      value={editForm.estateAgentPhone || ''}
                      onChange={(e) => setEditForm((p) => ({ ...p, estateAgentPhone: e.target.value }))}
                      placeholder="Agent telephone"
                      className="w-full px-3 py-2 border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Agent Email</label>
                    <input
                      type="email"
                      value={editForm.estateAgentEmail || ''}
                      onChange={(e) => setEditForm((p) => ({ ...p, estateAgentEmail: e.target.value }))}
                      placeholder="agent@agency.co.uk"
                      className="w-full px-3 py-2 border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Access Notes / Key Safe Instructions</label>
                  <textarea
                    rows={3}
                    value={editForm.accessNotes || ''}
                    onChange={(e) => setEditForm((p) => ({ ...p, accessNotes: e.target.value }))}
                    placeholder="e.g. Immediately to the left of the front door is a shed and on the inside of that door is the key safe. The code is 5383."
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
              </div>
                </>
              )}

              {/* Additional Clients (Spouse / Partner / Co-Buyer) */}
              {(editDetailsMode === 'all' || editDetailsMode === 'contacts') && (
              <div className="pt-2 border-t border-slate-200 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-slate-800">Additional Clients (Husband / Wife / Partner)</span>
                  <button
                    type="button"
                    onClick={() =>
                      setEditForm((p) => ({
                        ...p,
                        additionalClients: [
                          ...(p.additionalClients || []),
                          { name: '', relationship: 'Partner / Spouse', email: '', phone: '' },
                        ],
                      }))
                    }
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-800 font-bold border border-emerald-200 cursor-pointer"
                  >
                    <Plus className="w-3 h-3" /> Add Client
                  </button>
                </div>
                {(editForm.additionalClients || []).map((ac, idx) => (
                  <div key={idx} className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <input
                        type="text"
                        placeholder="Full name *"
                        value={ac.name || ''}
                        onChange={(e) => {
                          const next = [...(editForm.additionalClients || [])];
                          next[idx] = { ...next[idx], name: e.target.value };
                          setEditForm((p) => ({ ...p, additionalClients: next }));
                        }}
                        className="flex-1 px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg"
                      />
                      <input
                        type="text"
                        placeholder="Relationship (e.g. Wife)"
                        value={ac.relationship || ''}
                        onChange={(e) => {
                          const next = [...(editForm.additionalClients || [])];
                          next[idx] = { ...next[idx], relationship: e.target.value };
                          setEditForm((p) => ({ ...p, additionalClients: next }));
                        }}
                        className="w-36 px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          const next = (editForm.additionalClients || []).filter((_, i) => i !== idx);
                          setEditForm((p) => ({ ...p, additionalClients: next }));
                        }}
                        className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50 cursor-pointer"
                        title="Remove"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <input
                        type="email"
                        placeholder="Email"
                        value={ac.email || ''}
                        onChange={(e) => {
                          const next = [...(editForm.additionalClients || [])];
                          next[idx] = { ...next[idx], email: e.target.value };
                          setEditForm((p) => ({ ...p, additionalClients: next }));
                        }}
                        className="px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg"
                      />
                      <input
                        type="text"
                        placeholder="Phone"
                        value={ac.phone || ''}
                        onChange={(e) => {
                          const next = [...(editForm.additionalClients || [])];
                          next[idx] = { ...next[idx], phone: e.target.value };
                          setEditForm((p) => ({ ...p, additionalClients: next }));
                        }}
                        className="px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg"
                      />
                    </div>
                  </div>
                ))}
              </div>
              )}

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  disabled={isSavingDetails}
                  onClick={() => setEditDetailsOpen(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 font-bold text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSavingDetails}
                  className="px-4 py-2 rounded-xl bg-[#0B1F4D] hover:bg-blue-900 text-white font-black cursor-pointer disabled:opacity-50"
                >
                  {isSavingDetails ? 'Saving...' : 'Save Details'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {clientActionModal && (
        <div
          className="fixed inset-0 z-[95] flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4"
          onClick={() => !isProcessingClientAction && setClientActionModal(null)}
        >
          <div
            className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-md overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className={`px-5 py-4 text-white flex items-center justify-between ${clientActionModal === 'delete' ? 'bg-rose-700' : 'bg-amber-600'}`}>
              <h4 className="text-sm font-black">
                {clientActionModal === 'delete' ? 'Permanently Delete Client Record?' : 'Archive Client Record?'}
              </h4>
              <button
                type="button"
                disabled={isProcessingClientAction}
                onClick={() => setClientActionModal(null)}
                className="p-1 rounded-lg hover:bg-white/15 text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 space-y-4 text-xs text-slate-700">
              {clientActionModal === 'archive' ? (
                <p>
                  This will mark all leads for <strong>{client.name}</strong> ({client.email || 'no email'}) as <strong>Lost / Historical</strong> and cancel active jobs while preserving audit &amp; email history.
                </p>
              ) : (
                <>
                  <p className="text-rose-800 font-semibold">
                    Warning: This permanently deletes leads, jobs, quotes, invoices, terms, notes, and customer portal access for <strong>{client.name}</strong> ({client.email || 'no email'}). This cannot be undone.
                  </p>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">
                      Type <span className="font-mono text-rose-700">DELETE</span> to confirm:
                    </label>
                    <input
                      type="text"
                      value={deleteConfirmInput}
                      onChange={(e) => setDeleteConfirmInput(e.target.value)}
                      placeholder="DELETE"
                      className="w-full px-3 py-2 border border-slate-300 rounded-xl text-xs font-mono focus:outline-none focus:ring-2 focus:ring-rose-500"
                    />
                  </div>
                </>
              )}
              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  disabled={isProcessingClientAction}
                  onClick={() => setClientActionModal(null)}
                  className="px-4 py-2 rounded-xl border border-slate-200 font-bold text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={isProcessingClientAction || (clientActionModal === 'delete' && deleteConfirmInput.trim().toUpperCase() !== 'DELETE')}
                  onClick={async () => {
                    setIsProcessingClientAction(true);
                    try {
                      const payload = {
                        email: client.email || undefined,
                        leadId: lead?.dbId || lead?.id || undefined,
                        jobId: jobId || undefined,
                        contactId: contactId || undefined,
                        ...(clientActionModal === 'delete' ? { confirmText: deleteConfirmInput.trim().toUpperCase() } : {}),
                      };
                      if (clientActionModal === 'archive') {
                        await adminCrmAndLeadsApi.archiveClientFile(payload);
                        clientFileCache.clear();
                        addToast({ type: 'success', title: 'Client Archived', message: `${client.name} has been archived.` });
                      } else {
                        await adminCrmAndLeadsApi.deleteClientFile(payload);
                        clientFileCache.clear();
                        addToast({ type: 'success', title: 'Client Deleted', message: `${client.name} has been permanently deleted.` });
                      }
                      setClientActionModal(null);
                      triggerLiveRefresh();
                      onClose();
                    } catch (err) {
                      addToast({
                        type: 'error',
                        title: 'Action Failed',
                        message: err?.response?.data?.message || err?.message || 'Could not complete client action.',
                      });
                    } finally {
                      setIsProcessingClientAction(false);
                    }
                  }}
                  className={`px-4 py-2 rounded-xl font-black text-white disabled:opacity-50 cursor-pointer ${clientActionModal === 'delete' ? 'bg-rose-600 hover:bg-rose-700' : 'bg-amber-600 hover:bg-amber-700'
                    }`}
                >
                  {isProcessingClientAction ? 'Processing...' : clientActionModal === 'delete' ? 'Permanently Delete' : 'Archive Client'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {uploadReportJob && (
        <UploadSendReportModal
          isOpen={Boolean(uploadReportJob)}
          job={uploadReportJob}
          onClose={() => setUploadReportJob(null)}
          onSent={async () => {
            setUploadReportJob(null);
            clientFileCache.clear();
            await fetchClientFile(true);
            triggerLiveRefresh();
          }}
        />
      )}

      {cancelJobTarget && (
        <div
          className="fixed inset-0 z-[80] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs"
          onClick={() => !isCancellingJob && setCancelJobTarget(null)}
        >
          <div
            className="w-full max-w-md bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-3.5 bg-[#0B1F4D] text-white flex items-center justify-between">
              <h4 className="text-sm font-bold">Cancel Survey Job</h4>
              <button
                type="button"
                disabled={isCancellingJob}
                onClick={() => setCancelJobTarget(null)}
                className="p-1 rounded-lg hover:bg-white/15 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (!cancelJobReason.trim()) return;
                setIsCancellingJob(true);
                try {
                  const res = await bookingChangesApi.cancelJob(cancelJobTarget.id, {
                    reason: cancelJobReason.trim(),
                  });
                  const data = res?.data || res;
                  const refundCount = Array.isArray(data?.refundEligibleInvoices) ? data.refundEligibleInvoices.length : 0;
                  addToast({
                    type: 'success',
                    title: 'Job Cancelled',
                    message: refundCount > 0
                      ? `Job cancelled and slot freed. ${refundCount} paid invoice(s) flagged for refund review.`
                      : 'Job cancelled and appointment slot freed.',
                  });
                  setCancelJobTarget(null);
                  clientFileCache.clear();
                  await fetchClientFile(true);
                  triggerLiveRefresh();
                } catch (err) {
                  addToast({
                    type: 'error',
                    title: 'Cancel Failed',
                    message: err?.message || 'Could not cancel job.',
                  });
                } finally {
                  setIsCancellingJob(false);
                }
              }}
              className="p-5 space-y-3 text-xs"
            >
              <p className="text-slate-600">
                Cancelling <strong>{cancelJobTarget.reference || `JOB-${cancelJobTarget.id}`}</strong> keeps the record and invoices intact while freeing the surveyor slot.
              </p>
              <div>
                <label className="block font-bold text-slate-700 mb-1">Cancellation Reason *</label>
                <textarea
                  rows={3}
                  required
                  value={cancelJobReason}
                  onChange={(e) => setCancelJobReason(e.target.value)}
                  placeholder="Enter reason for cancelling this job..."
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-amber-500"
                />
              </div>
              <div className="flex justify-end gap-2 pt-1">
                <button
                  type="button"
                  disabled={isCancellingJob}
                  onClick={() => setCancelJobTarget(null)}
                  className="px-4 py-2 rounded-xl border border-slate-200 text-slate-700 font-bold cursor-pointer"
                >
                  Keep Job
                </button>
                <button
                  type="submit"
                  disabled={isCancellingJob || !cancelJobReason.trim()}
                  className="px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 disabled:opacity-50 text-white font-bold cursor-pointer"
                >
                  {isCancellingJob ? 'Cancelling...' : 'Confirm Cancel Job'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {wentAheadDueModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-md p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h4 className="text-base font-extrabold text-[#0B1F4D]">Add Report Due Date</h4>
              <button
                type="button"
                disabled={quickActionBusy === 'wentAhead'}
                onClick={() => setWentAheadDueModal(null)}
                className="text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (!wentAheadDueModal?.date) return;
                setQuickActionBusy('wentAhead');
                try {
                  await adminSurveyJobsApi.confirmInspectionWentAhead(wentAheadDueModal.job.id, {
                    reportDueDate: wentAheadDueModal.date,
                  });
                  addToast({
                    type: 'success',
                    title: 'Inspection Confirmed',
                    message: `Inspection went ahead confirmed for ${wentAheadDueModal.refLabel} with report due date.`,
                  });
                  setWentAheadDueModal(null);
                  clientFileCache.clear();
                  await fetchClientFile(true);
                  triggerLiveRefresh();
                } catch (err) {
                  addToast({
                    type: 'error',
                    title: 'Action Failed',
                    message: err?.message || 'Could not confirm inspection went ahead.',
                  });
                } finally {
                  setQuickActionBusy('');
                }
              }}
              className="space-y-3 text-xs"
            >
              <p className="text-slate-600">
                The client will receive an email confirming the inspection went ahead and that the report is due on{' '}
                <strong>
                  {wentAheadDueModal.date
                    ? new Date(`${wentAheadDueModal.date}T00:00:00`).toLocaleDateString('en-GB')
                    : 'DD/MM/YYYY'}
                </strong>.
              </p>
              <div>
                <label className="block font-bold text-slate-700 mb-1">Report Due Date *</label>
                <input
                  type="date"
                  required
                  value={wentAheadDueModal.date}
                  onChange={(e) => setWentAheadDueModal((p) => (p ? { ...p, date: e.target.value } : p))}
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>
              <div className="flex justify-end gap-2 pt-1">
                <button
                  type="button"
                  disabled={quickActionBusy === 'wentAhead'}
                  onClick={() => setWentAheadDueModal(null)}
                  className="px-4 py-2 rounded-xl border border-slate-200 text-slate-700 font-bold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={quickActionBusy === 'wentAhead' || !wentAheadDueModal.date}
                  className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white font-bold cursor-pointer"
                >
                  {quickActionBusy === 'wentAhead' ? 'Sending...' : 'Confirm & Send Email'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      {cancelLeadTarget && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-md p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h4 className="text-base font-extrabold text-[#0B1F4D]">Cancel Service / Enquiry</h4>
              <button
                type="button"
                disabled={isCancellingLead}
                onClick={() => setCancelLeadTarget(null)}
                className="text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (!cancelLeadReason.trim()) return;
                setIsCancellingLead(true);
                try {
                  await adminCrmAndLeadsApi.updateStatus(cancelLeadTarget.id, 'LOST');
                  await adminCrmAndLeadsApi.addClientNote({
                    leadId: cancelLeadTarget.id,
                    title: 'Service Cancelled',
                    note: `Cancelled at Lead/Quote stage. Reason: ${cancelLeadReason.trim()}`,
                  }).catch(() => {});
                  addToast({
                    type: 'success',
                    title: 'Service Cancelled',
                    message: `${client.name}'s enquiry/quote has been cancelled.`,
                  });
                  setCancelLeadTarget(null);
                  clientFileCache.clear();
                  await fetchClientFile(true);
                  triggerLiveRefresh();
                } catch (err) {
                  addToast({
                    type: 'error',
                    title: 'Cancel Failed',
                    message: err?.response?.data?.message || err?.message || 'Could not cancel service.',
                  });
                } finally {
                  setIsCancellingLead(false);
                }
              }}
              className="space-y-3 text-xs"
            >
              <p className="text-slate-600">
                Cancelling <strong>{cancelLeadTarget.reference || client.name}</strong> will mark this enquiry/quote as cancelled (Lost) and log the reason.
              </p>
              <div>
                <label className="block font-bold text-slate-700 mb-1">Cancellation Reason *</label>
                <textarea
                  rows={3}
                  required
                  value={cancelLeadReason}
                  onChange={(e) => setCancelLeadReason(e.target.value)}
                  placeholder="Enter reason for cancelling..."
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-amber-500"
                />
              </div>
              <div className="flex justify-end gap-2 pt-1">
                <button
                  type="button"
                  disabled={isCancellingLead}
                  onClick={() => setCancelLeadTarget(null)}
                  className="px-4 py-2 rounded-xl border border-slate-200 text-slate-700 font-bold cursor-pointer"
                >
                  Keep Active
                </button>
                <button
                  type="submit"
                  disabled={isCancellingLead || !cancelLeadReason.trim()}
                  className="px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 disabled:opacity-50 text-white font-bold cursor-pointer"
                >
                  {isCancellingLead ? 'Cancelling...' : 'Confirm Cancel'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Confirm Payment Received Modal (from Progress Tracker Step 5) */}
      {confirmPaymentModal && (
        <div className="fixed inset-0 z-[70] bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-xl border border-slate-200 max-w-md w-full p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h4 className="text-sm font-extrabold text-[#0B1F4D]">Confirm Payment Received</h4>
              <button
                type="button"
                onClick={() => setConfirmPaymentModal(null)}
                className="p-1 rounded-lg hover:bg-slate-100 text-slate-500 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                setIsConfirmingPayment(true);
                try {
                  if (confirmPaymentModal.invoice?.id) {
                    await api.post(
                      `/quotations-and-payments/invoices/${confirmPaymentModal.invoice.id}/settle-bacs`,
                      { bacsReference: confirmPaymentModal.reference || undefined }
                    );
                  } else if (confirmPaymentModal.job?.id) {
                    const amt = Number(confirmPaymentModal.amount);
                    if (!amt || amt <= 0) {
                      addToast({
                        type: 'error',
                        title: 'Amount Required',
                        message: 'Please enter a valid payment amount.',
                      });
                      setIsConfirmingPayment(false);
                      return;
                    }
                    await api.post(`/survey-jobs/${confirmPaymentModal.job.id}/payments/manual`, {
                      amount: amt,
                      method: confirmPaymentModal.method || 'BACS_TRANSFER',
                      reference: confirmPaymentModal.reference || confirmPaymentModal.job.reference,
                    });
                  }
                  addToast({
                    type: 'success',
                    title: 'Payment Confirmed',
                    message: 'Payment has been marked as received.',
                  });
                  setConfirmPaymentModal(null);
                  clientFileCache.clear();
                  await fetchClientFile(true);
                  triggerLiveRefresh();
                } catch (err) {
                  addToast({
                    type: 'error',
                    title: 'Could Not Confirm Payment',
                    message: err?.response?.data?.message || err?.message || 'Failed to confirm payment.',
                  });
                } finally {
                  setIsConfirmingPayment(false);
                }
              }}
              className="space-y-3 text-xs"
            >
              <p className="text-slate-600">
                {confirmPaymentModal.invoice
                  ? `Confirm that payment has been received for ${confirmPaymentModal.invoice.invoiceNumber || `INV-${confirmPaymentModal.invoice.id}`}?`
                  : `Record & confirm payment received for ${confirmPaymentModal.job?.reference || client.name}?`}
              </p>
              {!confirmPaymentModal.invoice && (
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Amount Received (£) *</label>
                  <input
                    type="number"
                    step="0.01"
                    min="0.01"
                    required
                    value={confirmPaymentModal.amount}
                    onChange={(e) =>
                      setConfirmPaymentModal((prev) => ({ ...prev, amount: e.target.value }))
                    }
                    placeholder="e.g. 600.00"
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                </div>
              )}
              <div>
                <label className="block font-bold text-slate-700 mb-1">Payment Reference</label>
                <input
                  type="text"
                  value={confirmPaymentModal.reference}
                  onChange={(e) =>
                    setConfirmPaymentModal((prev) => ({ ...prev, reference: e.target.value }))
                  }
                  placeholder="Bank transfer / BACS reference"
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>
              <div className="flex justify-end gap-2 pt-1">
                <button
                  type="button"
                  disabled={isConfirmingPayment}
                  onClick={() => setConfirmPaymentModal(null)}
                  className="px-4 py-2 rounded-xl border border-slate-200 text-slate-700 font-bold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isConfirmingPayment}
                  className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white font-bold cursor-pointer"
                >
                  {isConfirmingPayment ? 'Confirming...' : 'Confirm Payment Received'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {pendingDeleteDoc && (
        <div
          className="fixed inset-0 z-[70] bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => !deletingDoc && setPendingDeleteDoc(null)}
        >
          <div
            className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-md p-6 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h4 className="text-base font-black text-[#0B1F4D]">Delete Document</h4>
                <p className="text-xs text-slate-600 mt-1">
                  Are you sure you want to permanently delete <strong>{pendingDeleteDoc.originalName}</strong>?
                </p>
              </div>
              <button
                type="button"
                disabled={deletingDoc}
                onClick={() => setPendingDeleteDoc(null)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 cursor-pointer"
                aria-label="Close"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="flex items-center justify-end gap-2 pt-2">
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
                  const target = pendingDeleteDoc;
                  setDeletingDoc(true);
                  try {
                    await api.delete(`/documents/${target.id}`);
                    clientFileCache.clear();
                    await fetchClientFile(true);
                    triggerLiveRefresh();
                    setPendingDeleteDoc(null);
                    addToast({ type: 'success', title: 'Document Deleted', message: `${target.originalName} removed.` });
                  } catch (err) {
                    addToast({
                      type: 'error',
                      title: 'Delete Failed',
                      message: err?.response?.data?.message || err?.message || 'Unable to delete document.',
                    });
                  } finally {
                    setDeletingDoc(false);
                  }
                }}
                className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 disabled:opacity-50 text-xs font-bold text-white cursor-pointer"
              >
                {deletingDoc ? 'Deleting...' : 'Confirm Delete'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
