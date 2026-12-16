import React, { useState, useEffect, useMemo } from 'react';
import { getServiceTermsParagraphs } from '../../data/serviceTermsClauses';
import {
  X,
  FileSignature,
  Send,
  Eye,
  CheckCircle2,
  AlertCircle,
  PoundSterling,
  Building,
  User,
  MapPin,
  Mail,
  Scale,
  Calendar,
  Gavel,
  ShieldCheck,
  ChevronRight,
  Info,
  Clock,
  FileText,
  Plus,
} from 'lucide-react';
import { useToast } from '../ToastContext';
import { useCompanySettings } from '../../context/CompanySettingsContext';
import { api, hasAuthToken } from '../../api/apiClient';
import { siteConfig } from '../../config/siteConfig';
import { TERMS_TEMPLATES, getTemplateForService, createAutoFilledAgreement, useTerms } from '../../data/terms';
import { useJobs, SURVEYORS } from '../../data/jobs';
import { adminSurveyorsApi } from '../../api/adminApi';

const extractUkPostcode = (address = '') => {
  const match = String(address || '').match(/\b([A-Z]{1,2}\d[A-Z\d]?\s*\d[A-Z]{2})\b/i);
  return match ? match[1].toUpperCase() : '';
};

export const SendTermsModal = ({
  isOpen,
  onClose,
  job = null,
  initialTemplateKey = null,
  onTermsSent = null,
  onSent = null,
}) => {
  const { addToast } = useToast();
  const { companySettings } = useCompanySettings();
  const activeVatRate = companySettings.vatStatus === 'REGISTERED' ? 0.2 : 0;
  const { jobs, updateJob } = useJobs();
  const { addAgreement } = useTerms();

  const [activeSurveyors, setActiveSurveyors] = useState([]);

  useEffect(() => {
    if (!isOpen) return;
    if (activeSurveyors.length > 0) return;
    adminSurveyorsApi
      .getSurveyors()
      .then((res) => {
        const raw = res?.surveyors || res?.data?.surveyors || res?.data?.data?.surveyors || (Array.isArray(res) ? res : []);
        if (Array.isArray(raw) && raw.length > 0) {
          setActiveSurveyors(raw);
        }
      })
      .catch((err) => {
        console.warn('Failed to load surveyors in SendTermsModal:', err);
      });
  }, [isOpen]);

  const surveyorList = useMemo(() => {
    if (activeSurveyors.length > 0) {
      return activeSurveyors.map((s) => ({
        id: `srv-${s.id}`,
        dbId: s.id,
        name: s.name,
        credentials: s.surveyorProfile?.accreditation || 'RICS Chartered Surveyor',
        postcodes: s.surveyorProfile?.postcodesCovered || 'All London Zones',
      }));
    }
    return SURVEYORS;
  }, [activeSurveyors]);

  const [activeTab, setActiveTab] = useState('particulars'); // 'particulars' | 'blanks' | 'preview'
  const [selectedJobId, setSelectedJobId] = useState(job ? job.id : '');

  // Active job reference (either passed via prop or picked from dropdown)
  const currentJob = useMemo(() => {
    if (job) return job;
    return jobs.find((j) => j.id === selectedJobId) || jobs[0] || null;
  }, [job, selectedJobId, jobs]);

  // Selected Service Template
  const [selectedTemplateKey, setSelectedTemplateKey] = useState(() => {
    if (initialTemplateKey) return initialTemplateKey;
    if (currentJob?.surveyType) return getTemplateForService(currentJob.surveyType).serviceKey;
    return 'Homebuyer L2';
  });

  const selectedTemplate = useMemo(() => {
    return TERMS_TEMPLATES.find((t) => t.serviceKey === selectedTemplateKey || t.id === selectedTemplateKey) || TERMS_TEMPLATES[0];
  }, [selectedTemplateKey]);

  // Form Particulars
  const [clientName, setClientName] = useState('');
  const [signerEmail, setSignerEmail] = useState('');
  const [clientPhone, setClientPhone] = useState('');
  const [property, setProperty] = useState('');
  const [location, setLocation] = useState('');
  const [postcode, setPostcode] = useState('');
  const [baseFee, setBaseFee] = useState(700.0);
  const [selectedSurveyor, setSelectedSurveyor] = useState(SURVEYORS[0].name);
  const [turnaroundTime, setTurnaroundTime] = useState('4-5 business working days');
  const [notes, setNotes] = useState('');

  // Expert Witness Editable Blanks (CPR Part 35)
  const [hourlyRate, setHourlyRate] = useState(250.0);
  const [courtDailyFee, setCourtDailyFee] = useState(1500.0);
  const [courtHalfDayFee, setCourtHalfDayFee] = useState(750.0);
  const [instructingSolicitor, setInstructingSolicitor] = useState('');
  const [courtClaimNumber, setCourtClaimNumber] = useState('');
  const [courtForum, setCourtForum] = useState('County Court at Central London');
  const [appointmentRoute, setAppointmentRoute] = useState('Single Joint Expert (SJE)');
  const [disputeScope, setDisputeScope] = useState('');

  // Specialist Survey & Custom Bespoke Blanks
  const [declaredPurpose, setDeclaredPurpose] = useState('Pre-acquisition Condition Assessment');
  const [specificFocusAreas, setSpecificFocusAreas] = useState('');
  const [customClausesText, setCustomClausesText] = useState('');

  const [isSubmitting, setIsSubmitting] = useState(false);

  // Sync state whenever currentJob or initialTemplateKey changes
  useEffect(() => {
    if (currentJob) {
      const resolvedAddress = currentJob.property || currentJob.propertyAddress || '';
      const resolvedPostcode = currentJob.postcode || extractUkPostcode(resolvedAddress);
      const latestQuote = Array.isArray(currentJob.quotes) ? currentJob.quotes[0] : null;
      const quoteVatRate =
        currentJob.quote?.vatRate != null
          ? Number(currentJob.quote.vatRate) / 100
          : latestQuote?.vatRate != null
            ? Number(latestQuote.vatRate) / 100
            : activeVatRate;
      const rawFee =
        currentJob.quote?.baseFee ??
        latestQuote?.baseFee ??
        currentJob.baseFee ??
        (currentJob.totalAmount ? Number(currentJob.totalAmount) / (1 + quoteVatRate) : null);

      setSelectedJobId(currentJob.id);
      setClientName(currentJob.customer || currentJob.clientName || '');
      setSignerEmail(currentJob.customerEmail || currentJob.clientEmail || '');
      setClientPhone(currentJob.customerPhone || currentJob.clientPhone || currentJob.phone || '');
      setProperty(resolvedAddress);
      setLocation(currentJob.location || currentJob.town || currentJob.city || '');
      setPostcode(resolvedPostcode);
      setBaseFee(rawFee !== null && rawFee !== undefined && !isNaN(Number(rawFee)) ? Number(rawFee) : 0);
      setSelectedSurveyor(
        (typeof currentJob.surveyor === 'object' ? currentJob.surveyor?.name : currentJob.surveyor) ||
          surveyorList[0]?.name ||
          ''
      );

      const matchedTmpl = getTemplateForService(currentJob.surveyType || currentJob.serviceType);
      setSelectedTemplateKey(initialTemplateKey || matchedTmpl.serviceKey);

      // Pre-fill Expert Witness defaults if relevant
      if (currentJob.contacts?.solicitor?.firm) {
        setInstructingSolicitor(`${currentJob.contacts.solicitor.firm} (Lead: ${currentJob.contacts.solicitor.name || 'Partner'})`);
      }
      if (currentJob.contacts?.solicitor?.ref) {
        setCourtClaimNumber(`Ref: ${currentJob.contacts.solicitor.ref}`);
      }
      if (currentJob.accessNotes || currentJob.accessInstructions || currentJob.clientAccessNote) {
        setNotes(currentJob.accessNotes || currentJob.accessInstructions || currentJob.clientAccessNote);
      }
    }
  }, [currentJob, initialTemplateKey, surveyorList]);

  if (!isOpen) return null;

  const vatAmount = Math.round(baseFee * activeVatRate * 100) / 100;
  const totalAmount = baseFee + vatAmount;

  const isEW = selectedTemplate.isExpertWitness;

  const handleSend = async (e) => {
    if (e && e.preventDefault) e.preventDefault();
    if (isSubmitting) return;

    if (!signerEmail.trim()) {
      addToast({
        type: 'error',
        title: 'Signer Email Required',
        message: 'Please provide the client email address for digital terms delivery.',
      });
      setActiveTab('particulars');
      return;
    }

    if (!clientName.trim()) {
      addToast({
        type: 'error',
        title: 'Client Name Required',
        message: 'Please enter the client / purchaser full legal name.',
      });
      setActiveTab('particulars');
      return;
    }

    if (!property.trim() || !postcode.trim()) {
      addToast({
        type: 'error',
        title: 'Property Address Required',
        message: 'Valid property address and UK postcode are required for legal Terms of Engagement.',
      });
      setActiveTab('particulars');
      return;
    }

    if (!baseFee || baseFee <= 0) {
      addToast({
        type: 'error',
        title: 'Quote Fee Required',
        message: 'Valid fee not found for this instruction. Please accept or configure a quotation first.',
      });
      setActiveTab('particulars');
      return;
    }

    if (isEW && !instructingSolicitor.trim()) {
      addToast({
        type: 'error',
        title: 'Instructing Solicitor Required',
        message: 'CPR Part 35 Expert Witness Mandate requires the Instructing Solicitor Firm name.',
      });
      setActiveTab('blanks');
      return;
    }

    if (isEW && !courtClaimNumber.trim()) {
      addToast({
        type: 'error',
        title: 'Court & Claim Ref Required',
        message: 'Please enter the Court Claim Number or Case Reference for the Expert Witness mandate.',
      });
      setActiveTab('blanks');
      return;
    }

    setIsSubmitting(true);

    // Build complete agreement object with all manually edited blanks & custom clauses
    const agreement = createAutoFilledAgreement({
      job: {
        id: currentJob?.id || `JOB-2026-${Math.floor(100 + Math.random() * 900)}`,
        jobNo: currentJob?.jobNo || currentJob?.id || 'JOB-2026-088',
        customer: clientName,
        customerEmail: signerEmail,
        customerPhone: clientPhone,
        property,
        location,
        postcode,
        surveyor: selectedSurveyor,
        surveyType: selectedTemplate.serviceKey,
        quote: { baseFee },
      },
      templateKey: selectedTemplate.serviceKey,
      customFields: {
        hourlyRate: Number(hourlyRate),
        courtDailyFee: Number(courtDailyFee),
        courtHalfDayFee: Number(courtHalfDayFee || Math.round(courtDailyFee / 2)),
        instructingSolicitor,
        courtClaimNumber,
        courtForum,
        appointmentRoute,
        disputeScope,
        declaredPurpose,
        specificFocusAreas,
        customClausesText,
        turnaroundTime,
        notes,
      },
    });

    // 1. Save in agreements state / localStorage
    addAgreement(agreement);

    // 2. Update linked job status to 'Sent' if job exists
    if (currentJob?.id) {
      updateJob(currentJob.id, {
        termsStatus: 'Sent',
        activityLog: [
          {
            id: Date.now(),
            time: `${new Date().toLocaleDateString('en-GB')}, ${new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}`,
            text: `ðŸ“„ Digital Terms of Engagement (${selectedTemplate.name}) dispatched to ${signerEmail}. Mandate Ref: ${agreement.refNo}.`,
          },
          ...(currentJob.activityLog || []),
        ],
      });
    }

    // 3. Dispatch backend terms creation / resend & email notification
    let emailSent = false;
    let emailError = null;
    let backendSynced = false;

    if (hasAuthToken() && (currentJob?.dbId || currentJob?.id)) {
      try {
        const existingTerm =
          currentJob?.latestTerm ||
          (Array.isArray(currentJob?.terms)
            ? currentJob.terms.find((t) => !String(t.documentTitle || '').startsWith('[SUPERSEDED]'))
            : null);

        let resData;
        if (existingTerm?.id) {
          resData = await api.post(`/terms-and-documents/${existingTerm.id}/resend`, {
            clientEmail: signerEmail.trim(),
            clientName: clientName.trim(),
          });
        } else {
          resData = await api.post('/terms-and-documents', {
            jobId: currentJob.dbId || currentJob.id,
            documentTitle: selectedTemplate.name,
            serviceType: selectedTemplate.serviceKey,
            clientEmail: signerEmail.trim(),
            clientName: clientName.trim(),
            clientPhone: clientPhone.trim(),
            propertyAddress: property.trim(),
            postcode: postcode.trim(),
            baseFee: Number(baseFee),
          });
        }

        backendSynced = true;
        emailSent = Boolean(resData?.data?.emailSent ?? resData?.emailSent);
        emailError = resData?.data?.emailError || resData?.emailError || null;
      } catch (err) {
        const errMsg =
          err?.response?.data?.message ||
          err?.data?.message ||
          err?.message ||
          'Failed to dispatch Terms of Engagement.';
        console.error('Terms backend sync error:', errMsg);
        addToast({
          type: 'error',
          title: 'Failed to Dispatch Terms',
          message: errMsg,
        });
        setIsSubmitting(false);
        return;
      }
    }

    if (emailSent) {
      addToast({
        type: 'success',
        title: 'Terms of Engagement Dispatched & Email Delivered',
        message: `Agreement ${agreement.refNo} (${selectedTemplate.shortName}) sent to ${signerEmail}.`,
      });
    } else {
      addToast({
        type: 'warning',
        title: backendSynced ? 'Terms Saved — Email Delivery Issue' : 'Saved Locally Only',
        message: backendSynced
          ? `Terms ${agreement.refNo} saved in portal, but email could not be delivered to ${signerEmail}${emailError ? `: ${emailError}` : '.'}`
          : `Terms ${agreement.refNo} saved locally (no active backend session/job link).`,
      });
    }

    const notifyCallback = onTermsSent || onSent;
    if (notifyCallback) {
      await notifyCallback(agreement);
    }

    setIsSubmitting(false);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4">
      <div className="bg-white rounded-3xl shadow-2xl border border-slate-200/90 w-full max-w-3xl overflow-hidden flex flex-col max-h-[92vh] animate-in fade-in zoom-in-95 duration-200">
        
        {/* Modal Header */}
        <div className="bg-[#0B1F4D] text-white p-5 sm:p-6 shrink-0 flex items-start justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-blue-500/20 text-sky-400 border border-sky-400/30 flex items-center justify-center shrink-0">
              <FileSignature className="w-5 h-5 text-sky-300" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-lg font-bold text-white">Dispatch Terms of Engagement</h2>
                <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-sky-400 text-[#0B1F4D]">
                  {selectedTemplate.shortName}
                </span>
                {isEW && (
                  <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-amber-400 text-amber-950">
                    CPR Part 35
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-300 mt-0.5">
                {selectedTemplate.governingBody} &bull; {selectedTemplate.version}
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-2 rounded-xl bg-white/10 hover:bg-white/20 text-white transition-colors cursor-pointer"
            title="Close"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Navigation Tabs */}
        <div className="bg-slate-100/80 px-6 pt-3 border-b border-slate-200 flex items-center gap-2 overflow-x-auto shrink-0">
          <button
            type="button"
            onClick={() => setActiveTab('particulars')}
            className={`px-4 py-2.5 text-xs font-bold border-b-2 transition-all -mb-px flex items-center gap-1.5 cursor-pointer ${
              activeTab === 'particulars'
                ? 'border-[#2563EB] text-[#0B1F4D] bg-white rounded-t-xl'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <User className="w-3.5 h-3.5 text-[#2563EB]" />
            <span>1. Contract Particulars &amp; Auto-Fill</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('blanks')}
            className={`px-4 py-2.5 text-xs font-bold border-b-2 transition-all -mb-px flex items-center gap-1.5 cursor-pointer ${
              activeTab === 'blanks'
                ? isEW
                  ? 'border-amber-500 text-amber-900 bg-white rounded-t-xl'
                  : 'border-[#2563EB] text-[#0B1F4D] bg-white rounded-t-xl'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <Scale className={`w-3.5 h-3.5 ${isEW ? 'text-amber-600' : 'text-[#2563EB]'}`} />
            <span>
              {isEW ? '2. CPR Part 35 Rates & Court Blanks' : '2. Pre-Dispatch Blanks & Custom Clauses'}
            </span>
            {isEW && <span className="w-2 h-2 rounded-full bg-amber-500 animate-pulse" />}
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('preview')}
            className={`px-4 py-2.5 text-xs font-bold border-b-2 transition-all -mb-px flex items-center gap-1.5 cursor-pointer ${
              activeTab === 'preview'
                ? 'border-[#2563EB] text-[#0B1F4D] bg-white rounded-t-xl'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <Eye className="w-3.5 h-3.5 text-[#2563EB]" />
            <span>3. Full Legal Contract Preview</span>
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-5 sm:p-6 overflow-y-auto flex-1 text-xs">
          {/* TAB 1: CONTRACT PARTICULARS & AUTO-FILL */}
          {activeTab === 'particulars' && (
            <div className="space-y-4">
              {/* Linked Job Selection (if not locked to a specific job) */}
              {!job && (
                <div>
                  <label className="block font-bold text-slate-700 mb-1">
                    Auto-Fill from Survey Job Record
                  </label>
                  <select
                    value={selectedJobId}
                    onChange={(e) => setSelectedJobId(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#2563EB]/40"
                  >
                    {jobs.map((j) => (
                      <option key={j.id} value={j.id}>
                        {j.jobNo} &bull; {j.customer} &bull; {j.property} ({j.surveyType})
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {/* Service Template Selector (All 8 Official Templates) */}
              <div className="p-3.5 bg-blue-50/70 border border-blue-200/80 rounded-2xl">
                <label className="block font-bold text-[#0B1F4D] mb-1">
                  Active Legal Template (All 8 Client Integrated Contracts)
                </label>
                <select
                  value={selectedTemplateKey}
                  onChange={(e) => setSelectedTemplateKey(e.target.value)}
                  className="w-full px-3 py-2 bg-white border border-blue-300 rounded-xl text-xs font-bold text-[#0B1F4D] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/40 cursor-pointer"
                >
                  {TERMS_TEMPLATES.map((tmpl) => (
                    <option key={tmpl.id} value={tmpl.serviceKey}>
                      {tmpl.name} — {tmpl.version}
                    </option>
                  ))}
                </select>
                <p className="text-[11px] text-blue-700 mt-1">
                  Governed by {selectedTemplate.governingBody}. Backed by {selectedTemplate.piiCap}.
                </p>
              </div>

              {/* Client & Signer Particulars */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">
                    Client Full Legal Name * (Auto-filled / Editable)
                  </label>
                  <input
                    type="text"
                    required
                    value={clientName}
                    onChange={(e) => setClientName(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#2563EB]/40"
                  />
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">
                    Signer Email Address * (Receives e-sign link)
                  </label>
                  <input
                    type="email"
                    required
                    value={signerEmail}
                    onChange={(e) => setSignerEmail(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#2563EB]/40"
                  />
                </div>
              </div>

              {/* Property Details */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                <div className="sm:col-span-2">
                  <label className="block font-bold text-slate-700 mb-1">
                    Subject Property Address *
                  </label>
                  <input
                    type="text"
                    required
                    value={property}
                    onChange={(e) => setProperty(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#2563EB]/40"
                  />
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">
                    Postcode *
                  </label>
                  <input
                    type="text"
                    required
                    value={postcode}
                    onChange={(e) => setPostcode(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#2563EB]/40 uppercase"
                  />
                </div>
              </div>

              {/* Fee Breakdown & Surveyor Assignment */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">
                    Base Professional Fee (£ excl. VAT) * (Editable)
                  </label>
                  <div className="relative">
                    <span className="absolute left-3 top-1/2 -translate-y-1/2 font-bold text-slate-500">£</span>
                    <input
                      type="number"
                      step="0.01"
                      required
                      value={baseFee}
                      onChange={(e) => setBaseFee(Number(e.target.value))}
                      className="w-full pl-7 pr-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-mono font-bold text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#2563EB]/40"
                    />
                  </div>

                  {/* Live 20% VAT box */}
                  <div className="mt-1.5 p-2 bg-slate-50 border border-slate-200 rounded-lg text-[11px] flex items-center justify-between">
                    <span className="text-slate-500">+{activeVatRate * 100}% UK VAT: £{vatAmount.toFixed(2)}</span>
                    <span className="font-bold text-emerald-700">Gross Total: £{totalAmount.toFixed(2)}</span>
                  </div>
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">
                    Assigned Chartered Surveyor *
                  </label>
                  <select
                    value={selectedSurveyor}
                    onChange={(e) => setSelectedSurveyor(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#2563EB]/40"
                  >
                    {surveyorList.map((s) => (
                      <option key={s.id} value={s.name}>
                        {s.name} ({s.credentials})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Turnaround & SLA */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">
                    Client Telephone Contact
                  </label>
                  <input
                    type="text"
                    value={clientPhone}
                    onChange={(e) => setClientPhone(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#2563EB]/40"
                  />
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">
                    Report Turnaround SLA Target
                  </label>
                  <input
                    type="text"
                    value={turnaroundTime}
                    onChange={(e) => setTurnaroundTime(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#2563EB]/40"
                  />
                </div>
              </div>

              {/* Notes */}
              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  Specific Property Access Instructions (Optional)
                </label>
                <textarea
                  rows={2}
                  placeholder="e.g. Key collection with agent or vendor present on site. Full loft access cleared."
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#2563EB]/40 resize-none"
                />
              </div>

              {/* Callout to Tab 2 for blanks editing */}
              <div className={`p-3.5 rounded-2xl border flex items-center justify-between gap-3 ${
                isEW ? 'bg-amber-50 border-amber-300' : 'bg-blue-50 border-blue-200'
              }`}>
                <div className="flex items-center gap-2.5">
                  <Scale className={`w-4 h-4 shrink-0 ${isEW ? 'text-amber-700' : 'text-blue-700'}`} />
                  <div>
                    <span className={`font-bold text-xs block ${isEW ? 'text-amber-950' : 'text-[#0B1F4D]'}`}>
                      {isEW ? 'CPR Part 35 Rates & Court Blanks Required' : 'Pre-Dispatch Blanks & Custom Clauses Available'}
                    </span>
                    <p className={`text-[11px] ${isEW ? 'text-amber-800' : 'text-slate-600'}`}>
                      {isEW
                        ? 'Enter hourly rate (£/hr), court daily fee (£/day), and solicitor particulars.'
                        : 'You can customize valuation purpose, inspection focus, or add bespoke contract clauses.'}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveTab('blanks')}
                  className={`px-3.5 py-1.5 rounded-xl text-xs font-bold shrink-0 transition-colors cursor-pointer shadow-xs ${
                    isEW ? 'bg-amber-600 hover:bg-amber-700 text-white' : 'bg-[#0B1F4D] hover:bg-[#162E6E] text-white'
                  }`}
                >
                  Edit Blanks &rarr;
                </button>
              </div>
            </div>
          )}

          {/* TAB 2: PRE-DISPATCH EDITABLE BLANKS & BESPOKE CLAUSES */}
          {activeTab === 'blanks' && (
            <div className="space-y-4">
              {/* Header Box based on Template Type */}
              {isEW ? (
                <div className="p-3.5 bg-amber-50/90 border border-amber-300 rounded-2xl space-y-1">
                  <div className="flex items-center gap-2 font-bold text-amber-950 text-xs">
                    <Gavel className="w-4 h-4 text-amber-600 shrink-0" />
                    <span>CPR Part 35 Expert Witness Mandatory Litigation Blanks</span>
                  </div>
                  <p className="text-[11px] text-amber-800 leading-relaxed">
                    Under Civil Procedure Rules and client instructions, enter the specific hourly rates, court refresher fees, and litigation particulars before sending to the client.
                  </p>
                </div>
              ) : (
                <div className="p-3.5 bg-blue-50/80 border border-blue-200 rounded-2xl space-y-1">
                  <div className="flex items-center gap-2 font-bold text-[#0B1F4D] text-xs">
                    <Info className="w-4 h-4 text-[#2563EB] shrink-0" />
                    <span>Specialist Service Particulars &amp; Bespoke Clauses</span>
                  </div>
                  <p className="text-[11px] text-slate-600 leading-relaxed">
                    Add specific instructions, declared valuation purpose, or custom bespoke clauses before dispatching the terms to {signerEmail}.
                  </p>
                </div>
              )}

              {/* EXPERT WITNESS FIELDS */}
              {isEW && (
                <>
                  {/* Hourly Rate & Court Daily Refresher */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                    <div>
                      <label className="block font-bold text-slate-700 mb-1">
                        Hourly Rate (£/hr excl. VAT) *
                      </label>
                      <div className="relative">
                        <span className="absolute left-3 top-1/2 -translate-y-1/2 font-bold text-slate-500">£</span>
                        <input
                          type="number"
                          step="1"
                          required
                          value={hourlyRate}
                          onChange={(e) => setHourlyRate(Number(e.target.value))}
                          className="w-full pl-7 pr-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-mono font-bold text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-amber-500/40"
                        />
                      </div>
                      <span className="text-[10px] text-slate-500 mt-1 block">Default: £250.00/hr</span>
                    </div>

                    <div>
                      <label className="block font-bold text-slate-700 mb-1">
                        Court Daily Fee (£/day excl. VAT) *
                      </label>
                      <div className="relative">
                        <span className="absolute left-3 top-1/2 -translate-y-1/2 font-bold text-slate-500">£</span>
                        <input
                          type="number"
                          step="1"
                          required
                          value={courtDailyFee}
                          onChange={(e) => {
                            const val = Number(e.target.value);
                            setCourtDailyFee(val);
                            setCourtHalfDayFee(Math.round(val / 2));
                          }}
                          className="w-full pl-7 pr-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-mono font-bold text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-amber-500/40"
                        />
                      </div>
                      <span className="text-[10px] text-slate-500 mt-1 block">Default: £1,500.00/day</span>
                    </div>

                    <div>
                      <label className="block font-bold text-slate-700 mb-1">
                        Court Half-Day Fee (£/half-day) *
                      </label>
                      <div className="relative">
                        <span className="absolute left-3 top-1/2 -translate-y-1/2 font-bold text-slate-500">£</span>
                        <input
                          type="number"
                          step="1"
                          required
                          value={courtHalfDayFee}
                          onChange={(e) => setCourtHalfDayFee(Number(e.target.value))}
                          className="w-full pl-7 pr-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-mono font-bold text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-amber-500/40"
                        />
                      </div>
                      <span className="text-[10px] text-slate-500 mt-1 block">Auto: 50% of full day</span>
                    </div>
                  </div>

                  {/* Instructing Solicitor & Claim Number */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    <div>
                      <label className="block font-bold text-slate-700 mb-1">
                        Instructing Solicitor Firm &amp; Lead Solicitor *
                      </label>
                      <input
                        type="text"
                        required
                        placeholder="e.g. Herbert Smith Freehills LLP (Lead: Sarah Jenkins)"
                        value={instructingSolicitor}
                        onChange={(e) => setInstructingSolicitor(e.target.value)}
                        className="w-full px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-amber-500/40"
                      />
                    </div>

                    <div>
                      <label className="block font-bold text-slate-700 mb-1">
                        Court &amp; Claim / Case Reference Number *
                      </label>
                      <input
                        type="text"
                        required
                        placeholder="e.g. County Court at Central London, Claim No. F00CL891"
                        value={courtClaimNumber}
                        onChange={(e) => setCourtClaimNumber(e.target.value)}
                        className="w-full px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-amber-500/40"
                      />
                    </div>
                  </div>

                  {/* Court Forum & Appointment Route */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    <div>
                      <label className="block font-bold text-slate-700 mb-1">
                        Court / Judicial Forum
                      </label>
                      <input
                        type="text"
                        value={courtForum}
                        onChange={(e) => setCourtForum(e.target.value)}
                        className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-amber-500/40"
                      />
                    </div>

                    <div>
                      <label className="block font-bold text-slate-700 mb-1">
                        Appointment Route (CPR 35.7 / 35.8)
                      </label>
                      <select
                        value={appointmentRoute}
                        onChange={(e) => setAppointmentRoute(e.target.value)}
                        className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-amber-500/40"
                      >
                        <option value="Single Joint Expert (SJE)">Single Joint Expert (SJE) — Joint appointment</option>
                        <option value="Party-Appointed Expert">Party-Appointed Expert (Instructed on behalf of Claimant/Defendant)</option>
                      </select>
                    </div>
                  </div>

                  {/* Scope of Dispute */}
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">
                      Dispute Issues &amp; Questions for the Expert (CPR 35 Mandate Scope)
                    </label>
                    <textarea
                      rows={2}
                      placeholder="e.g. Causation analysis of cracking to party wall, damp ingress through basement lightwell, and quantum assessment of remedial underpinning."
                      value={disputeScope}
                      onChange={(e) => setDisputeScope(e.target.value)}
                      className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-amber-500/40 resize-none"
                    />
                  </div>
                </>
              )}

              {/* NON-EW SPECIALIST SERVICE FIELDS */}
              {!isEW && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">
                      Declared Purpose of Report / Valuation
                    </label>
                    <input
                      type="text"
                      placeholder="e.g. Help-to-Buy redemption, Probate / HMRC, Pre-acquisition condition audit"
                      value={declaredPurpose}
                      onChange={(e) => setDeclaredPurpose(e.target.value)}
                      className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#2563EB]/40"
                    />
                  </div>

                  <div>
                    <label className="block font-bold text-slate-700 mb-1">
                      Special Investigation Focus Areas
                    </label>
                    <input
                      type="text"
                      placeholder="e.g. Moisture readings behind kitchen extension, roof chimney stack, sub-floor crawl space"
                      value={specificFocusAreas}
                      onChange={(e) => setSpecificFocusAreas(e.target.value)}
                      className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#2563EB]/40"
                    />
                  </div>
                </div>
              )}

              {/* BESPOKE ADDITIONAL CLAUSES (FOR ALL 8 TEMPLATES) */}
              <div className="p-4 bg-slate-50 rounded-2xl border border-slate-200 space-y-3">
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <label className="block font-bold text-[#0B1F4D] text-xs">
                      Additional Bespoke Clauses &amp; Custom Conditions (Optional)
                    </label>
                    <span className="text-[10px] text-slate-400 font-semibold">
                      Appended as Clause {selectedTemplate.clauses.length + 1}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    Enter any tailored clauses, special access caveats, or bespoke payment terms. These will be officially incorporated into the legal agreement.
                  </p>
                </div>

                <textarea
                  rows={3}
                  placeholder="e.g. 1. Client confirmed owner has cleared access to sub-floor void. 2. 50% deposit required prior to physical attendance. 3. Verbal debrief consultation included within 2 hours of site completion."
                  value={customClausesText}
                  onChange={(e) => setCustomClausesText(e.target.value)}
                  className="w-full px-3 py-2.5 bg-white border border-slate-300 rounded-xl text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#2563EB]/40 leading-relaxed font-sans resize-y min-h-[70px]"
                />

                {/* Quick Add Clause Chips */}
                <div>
                  <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block mb-1.5">
                    Quick Insert Standard Clauses:
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {[
                      'Clear access to loft void & sub-floor required',
                      'High-level drone roof inspection included',
                      '50% advance booking deposit required',
                      'Verbal post-inspection telephone debrief within 2 hours',
                      'Re-inspection fee of £180 applies if property inaccessible',
                    ].map((snippet) => (
                      <button
                        key={snippet}
                        type="button"
                        onClick={() => {
                          setCustomClausesText((prev) =>
                            prev ? `${prev.trim()}\n• ${snippet}` : `• ${snippet}`
                          );
                        }}
                        className="px-2.5 py-1 bg-white hover:bg-slate-100 border border-slate-200 rounded-lg text-[10px] font-medium text-slate-700 transition-colors cursor-pointer flex items-center gap-1 shadow-2xs"
                      >
                        <span>+ {snippet}</span>
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB 3: FULL LEGAL CONTRACT PREVIEW */}
          {activeTab === 'preview' && (
            <div className="space-y-4 bg-slate-50 p-4 sm:p-5 rounded-2xl border border-slate-200">
              {/* Document Header */}
              <div className="text-center pb-3 border-b border-slate-200 space-y-1">
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  Official NJS Property Group Ltd Legal Document
                </span>
                <h3 className="text-base font-extrabold text-[#0B1F4D]">
                  {selectedTemplate.name}
                </h3>
                <p className="text-[11px] text-slate-500">
                  Company No. {siteConfig.companyNumber} &bull; {siteConfig.registeredOfficeAddress} &bull; Phone: {siteConfig.contact.telephoneDisplay}
                </p>
              </div>

              {/* Auto-filled & Edited Order Particulars Table */}
              <div className="bg-white p-4 rounded-xl border border-slate-200 space-y-2">
                <span className="text-[10px] font-bold text-[#0B1F4D] uppercase tracking-wider block border-b border-slate-100 pb-1">
                  1. Order Particulars &amp; Instruction Schedule
                </span>

                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-[11px]">
                  <div>
                    <span className="text-slate-400 block text-[10px] uppercase">Client / Instructing Party:</span>
                    <span className="font-bold text-slate-900">{clientName || '[Client Name]'}</span>
                  </div>

                  <div>
                    <span className="text-slate-400 block text-[10px] uppercase">Signer Email:</span>
                    <span className="font-mono text-slate-800 font-semibold truncate block">{signerEmail || '[Email]'}</span>
                  </div>

                  <div>
                    <span className="text-slate-400 block text-[10px] uppercase">Contact Telephone:</span>
                    <span className="text-slate-800">{clientPhone || '[Phone]'}</span>
                  </div>

                  <div className="sm:col-span-2">
                    <span className="text-slate-400 block text-[10px] uppercase">Subject Property Address:</span>
                    <span className="font-bold text-slate-900">{property}, {postcode}</span>
                  </div>

                  <div>
                    <span className="text-slate-400 block text-[10px] uppercase">Agreed Professional Fee:</span>
                    <span className="font-bold text-emerald-700 font-mono">
                      {baseFee > 0 ? `£${totalAmount.toFixed(2)} (inc. 20% VAT)` : 'Quote fee not configured'}
                    </span>
                  </div>

                  <div>
                    <span className="text-slate-400 block text-[10px] uppercase">Responsible Surveyor:</span>
                    <span className="font-bold text-[#0B1F4D]">{selectedSurveyor}</span>
                  </div>

                  <div>
                    <span className="text-slate-400 block text-[10px] uppercase">Delivery SLA:</span>
                    <span className="font-semibold text-slate-700">{turnaroundTime}</span>
                  </div>

                  {isEW && (
                    <>
                      <div>
                        <span className="text-slate-400 block text-[10px] uppercase">Instructing Solicitor:</span>
                        <span className="font-bold text-amber-900">{instructingSolicitor || '[Solicitor Firm]'}</span>
                      </div>
                      <div>
                        <span className="text-slate-400 block text-[10px] uppercase">Court &amp; Claim Number:</span>
                        <span className="font-mono font-bold text-slate-800">{courtClaimNumber || '[Claim Number]'}</span>
                      </div>
                      <div>
                        <span className="text-slate-400 block text-[10px] uppercase">Hourly Rate:</span>
                        <span className="font-mono font-bold text-slate-900">£{hourlyRate}/hr + VAT</span>
                      </div>
                      <div>
                        <span className="text-slate-400 block text-[10px] uppercase">Court Attendance:</span>
                        <span className="font-mono font-bold text-slate-900">£{courtDailyFee}/day (Half: £{courtHalfDayFee})</span>
                      </div>
                      <div>
                        <span className="text-slate-400 block text-[10px] uppercase">Appointment Route:</span>
                        <span className="font-bold text-slate-900">{appointmentRoute}</span>
                      </div>
                      {disputeScope && (
                        <div className="sm:col-span-3">
                          <span className="text-slate-400 block text-[10px] uppercase">Dispute Scope:</span>
                          <span className="text-slate-800 italic">{disputeScope}</span>
                        </div>
                      )}
                    </>
                  )}

                  {!isEW && declaredPurpose && (
                    <div>
                      <span className="text-slate-400 block text-[10px] uppercase">Declared Purpose:</span>
                      <span className="font-semibold text-slate-800">{declaredPurpose}</span>
                    </div>
                  )}

                  {!isEW && specificFocusAreas && (
                    <div className="sm:col-span-2">
                      <span className="text-slate-400 block text-[10px] uppercase">Inspection Focus:</span>
                      <span className="font-semibold text-slate-800">{specificFocusAreas}</span>
                    </div>
                  )}

                  {customClausesText && (
                    <div className="sm:col-span-3 bg-amber-50/70 p-2.5 rounded-lg border border-amber-200">
                      <span className="text-amber-800 block text-[10px] uppercase font-bold">Bespoke Agreed Conditions:</span>
                      <span className="text-slate-800 whitespace-pre-line text-[11px]">{customClausesText}</span>
                    </div>
                  )}
                </div>
              </div>

              {/* Exact Clauses List with live substitution */}
              <div className="space-y-2">
                <span className="text-[10px] font-bold text-[#0B1F4D] uppercase tracking-wider block">
                  2. Terms of Engagement &amp; Statutory Clauses
                </span>

                <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
                  {selectedTemplate.clauses.map((clause) => (
                    <div key={clause.num} className="bg-white p-3 rounded-xl border border-slate-200 space-y-1">
                      <div className="flex items-center gap-2">
                        <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-blue-50 text-blue-700 border border-blue-200 font-mono">
                          Clause {clause.num}
                        </span>
                        <span className="font-bold text-slate-900 text-xs">{clause.title}</span>
                      </div>
                      <p className="text-slate-600 leading-relaxed text-[11px]">
                        {clause.text
                          .replace('[HOURLY_RATE]', String(hourlyRate))
                          .replace('[COURT_DAILY_FEE]', String(courtDailyFee))
                          .replace('[COURT_HALF_DAY]', String(courtHalfDayFee || Math.round(courtDailyFee / 2)))
                          .replace('[INSTRUCTING_SOLICITOR]', instructingSolicitor || '[Instructing Solicitor Firm]')
                          .replace('[COURT_CLAIM_NUMBER]', courtClaimNumber || '[Court Claim No.]')
                          .replace('[COURT_FORUM]', courtForum)
                          .replace('[APPOINTMENT_ROUTE]', appointmentRoute)
                          .replace('[DISPUTE_SCOPE]', disputeScope || '[Agreed Scope of Expert Evidence]')}
                      </p>
                    </div>
                  ))}
                  {selectedTemplate.clauses.length === 0 &&
                    getServiceTermsParagraphs(selectedTemplate.serviceKey || selectedTemplate.name).map((para, idx) => (
                      <div key={`svc-${idx}`} className="bg-slate-50/90 p-3 rounded-xl border border-slate-200/80 text-[11px] text-slate-700 leading-relaxed">
                        {para}
                      </div>
                    ))}

                  {/* Appended Bespoke Clause if Admin added custom conditions */}
                  {customClausesText.trim() && (
                    <div className="bg-amber-50/80 p-3.5 rounded-xl border border-amber-300 space-y-1">
                      <div className="flex items-center gap-2">
                        <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-amber-200 text-amber-900 border border-amber-400 font-mono">
                          Clause {selectedTemplate.clauses.length + 1}
                        </span>
                        <span className="font-bold text-amber-950 text-xs">Special Agreed Conditions &amp; Bespoke Instructions</span>
                      </div>
                      <p className="text-amber-900 leading-relaxed text-[11px] whitespace-pre-line font-medium">
                        {customClausesText}
                      </p>
                    </div>
                  )}
                </div>
              </div>

              {/* Digital Execution & Certificate Note */}
              <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl text-emerald-900 text-[11px] flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>
                  Upon dispatch, {signerEmail} will receive a secure digital signature link. Full IP address, timestamp, and audit hash will be appended to the Certificate of Digital Execution.
                </span>
              </div>

              {/* Company Details Footer */}
              <div className="pt-3 border-t border-slate-200 text-center text-[11px] text-slate-500 space-y-0.5">
                <div className="font-bold text-[#0B1F4D]">NJS Property Group Ltd • Independent RICS-Regulated Surveying Practice</div>
                <div>Company No. 14367377 • The Belmont, Belmont Road, Uxbridge, UB8 1HE</div>
                <div>Tel: 0333 305 2777 • Email: info@njspropertygroup.com</div>
              </div>
            </div>
          )}
        </div>

        {/* Modal Footer */}
        <div className="p-4 sm:p-5 bg-slate-50 border-t border-slate-200 shrink-0 flex items-center justify-between">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl border border-slate-200 text-slate-600 font-bold text-xs hover:bg-slate-100 cursor-pointer transition-colors"
          >
            Cancel
          </button>

          <div className="flex items-center gap-2">
            {activeTab === 'particulars' && (
              <button
                type="button"
                onClick={() => setActiveTab('blanks')}
                className="px-4 py-2 rounded-xl bg-slate-200 hover:bg-slate-300 text-slate-800 font-bold text-xs flex items-center gap-1.5 cursor-pointer transition-colors"
              >
                <span>Edit Blanks &rarr;</span>
              </button>
            )}

            {activeTab !== 'preview' ? (
              <button
                type="button"
                onClick={() => setActiveTab('preview')}
                className="px-4 py-2 rounded-xl bg-[#0B1F4D] hover:bg-[#162E6E] text-white font-bold text-xs flex items-center gap-1.5 cursor-pointer transition-colors shadow-xs"
              >
                <Eye className="w-3.5 h-3.5 text-sky-300" />
                <span>Preview Legal Terms</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setActiveTab('particulars')}
                className="px-4 py-2 rounded-xl bg-slate-200 hover:bg-slate-300 text-slate-800 font-bold text-xs flex items-center gap-1.5 cursor-pointer transition-colors"
              >
                <span>&larr; Back to Particulars</span>
              </button>
            )}

            <button
              type="button"
              onClick={handleSend}
              disabled={isSubmitting || !baseFee || baseFee <= 0 || !property.trim() || !postcode.trim() || !signerEmail.trim()}
              className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 disabled:cursor-not-allowed text-white font-bold text-xs flex items-center gap-2 shadow-md shadow-emerald-600/20 cursor-pointer transition-all"
            >
              <Send className="w-3.5 h-3.5 text-white" />
              <span>
                {isSubmitting
                  ? 'Dispatching Terms...'
                  : (!baseFee || baseFee <= 0)
                  ? 'Quote Fee Required'
                  : 'Dispatch Agreement Now'}
              </span>
            </button>
          </div>
        </div>

      </div>
    </div>
  );
};
