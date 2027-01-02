import React, { useState, useEffect } from 'react';
import { siteConfig } from '../../config/siteConfig';
import {
  X,
  Send,
  PoundSterling,
  Building2,
  Mail,
  User,
  MapPin,
  Clock,
  Sparkles,
  CheckCircle2,
  FileText,
  ShieldCheck,
  Tag,
  Percent,
  Star,
  Phone,
  Check,
  Eye,
  SlidersHorizontal,
  Info,
  HelpCircle,
  ArrowRight,
  Calculator,
  Pencil,
} from 'lucide-react';
import { useToast } from '../ToastContext';
import { useCompanySettings } from '../../context/CompanySettingsContext';
import { useClientProfiles } from '../../data/clientProfiles';
import { adminQuotationsAndPaymentsApi } from '../../api/adminApi';
import { formatLeadReference } from '../../data/leads';

// Standard recommended RICS guide fees (ex. VAT)
const STANDARD_FEES = {
  'RICS Home Survey – Level 2': 550,
  'RICS Home Survey – Level 2 (with Valuation)': 650,
  'RICS Home Survey – Level 3': 850,
  'RICS Home Survey – Level 3 (with Valuation)': 950,
  'RICS Red Book Valuation': 450,
  'Damp & Timber Survey': 395,
  'Specific Defect Survey': 395,
  'New Build Snagging Inspection': 350,
  'Expert Witness Report – CPR Part 35': 950,
};

export const SendQuoteModal = ({ isOpen, onClose, lead, onQuoteSent }) => {
  const { addToast } = useToast();
  const { addCallLog } = useClientProfiles();
  const { companySettings } = useCompanySettings();
  const vatRate = companySettings.vatStatus === 'REGISTERED' ? 0.2 : 0;

  // Mode tab: 'form' (configure numbers) or 'preview' (customer email layout)
  const [modalMode, setModalMode] = useState('form');

  // Helper to normalize survey type based on lead enquiry
  const resolveInitialSurveyType = (enquiry) => {
    const raw = String(enquiry || '').toLowerCase();
    if (raw.includes('level 3') && raw.includes('valuation')) {
      return 'RICS Home Survey – Level 3 (with Valuation)';
    }
    if (raw.includes('level 3') || raw.includes('l3')) {
      return 'RICS Home Survey – Level 3';
    }
    if (raw.includes('level 2') && raw.includes('valuation')) {
      return 'RICS Home Survey – Level 2 (with Valuation)';
    }
    if (raw.includes('valuation') || raw.includes('red book')) {
      return 'RICS Red Book Valuation';
    }
    if (raw.includes('snag')) {
      return 'New Build Snagging Inspection';
    }
    if (raw.includes('damp')) {
      return 'Damp & Timber Survey';
    }
    if (raw.includes('defect')) {
      return 'Specific Defect Survey';
    }
    if (raw.includes('expert') || raw.includes('witness')) {
      return 'Expert Witness Report – CPR Part 35';
    }
    return 'RICS Home Survey – Level 2';
  };

  // Helper to extract numeric fee from lead if already set (never treat property estimatedValue as survey fee)
  const resolveInitialBaseFee = (leadObj) => {
    if (leadObj?.baseFee !== undefined && leadObj?.baseFee !== null && leadObj?.baseFee !== '' && !isNaN(Number(leadObj.baseFee))) {
      return Number(leadObj.baseFee);
    }
    const rawLsdEst = leadObj?.sourceData?.lsdEstimate ?? leadObj?.sourceData?.lsdEstimate2 ?? null;
    if (rawLsdEst !== undefined && rawLsdEst !== null && rawLsdEst !== '') {
      const parsed = parseFloat(String(rawLsdEst).replace(/[^0-9.]/g, ''));
      if (parsed && !isNaN(parsed) && parsed > 50) {
        return vatRate > 0 ? Number((parsed / (1 + vatRate)).toFixed(2)) : parsed;
      }
    }
    const defaultType = resolveInitialSurveyType(leadObj?.enquiry || leadObj?.serviceType);
    return STANDARD_FEES[defaultType] || 550;
  };

  const [surveyType, setSurveyType] = useState(() => resolveInitialSurveyType(lead?.enquiry || lead?.serviceType));
  const [baseFee, setBaseFee] = useState(() => String(resolveInitialBaseFee(lead)));
  const [feeInputMode, setFeeInputMode] = useState('ex');
  const [incVatInput, setIncVatInput] = useState('');
  const [discount, setDiscount] = useState('0');
  // Extras from the original quote; their price is already in the base fee
  const includedExtras = lead?.includedExtras || [];
  const [isSubmitting, setIsSubmitting] = useState(false);
  const submittingRef = React.useRef(false);
  const [previewData, setPreviewData] = useState(null);
  const [isLoadingPreview, setIsLoadingPreview] = useState(false);
  const [previewError, setPreviewError] = useState('');
  const [isEditingClient, setIsEditingClient] = useState(false);
  const [clientNameInput, setClientNameInput] = useState('');
  const [clientEmailInput, setClientEmailInput] = useState('');
  const [clientPhoneInput, setClientPhoneInput] = useState('');
  const [propertyAddressInput, setPropertyAddressInput] = useState('');

  // Reset cleanly whenever a new lead is passed
  useEffect(() => {
    if (lead) {
      const initialType = resolveInitialSurveyType(lead.enquiry || lead.serviceType);
      const initialFee = resolveInitialBaseFee(lead);
      setSurveyType(initialType);
      setBaseFee(String(initialFee));
      setFeeInputMode('ex');
      setIncVatInput('');
      setDiscount(String(lead.quoteDiscount || 0));
      setModalMode('form');
      setIsEditingClient(false);
      setClientNameInput((lead?.customerName || lead?.clientName || lead?.name || 'Valued Client').trim());
      setClientEmailInput((lead?.customerEmail || lead?.clientEmail || lead?.email || '').trim());
      setClientPhoneInput((lead?.customerPhone || lead?.clientPhone || lead?.phone || '').trim());
      setPropertyAddressInput((lead?.property || lead?.propertyAddress || lead?.address || 'Subject Property').trim());
    }
  }, [lead]);

  useEffect(() => {
    if (!isOpen || !lead || modalMode !== 'preview') return;
    let cancelled = false;
    setIsLoadingPreview(true);
    setPreviewError('');
    adminQuotationsAndPaymentsApi
      .previewQuote({
        leadId: lead?.dbId || lead?.id,
        jobId: lead?.jobId || lead?.dbJobId || undefined,
        baseFee: Math.max(0, parseFloat(baseFee) || 0),
        discount: Math.max(0, parseFloat(discount) || 0),
        surveyType,
        clientName: (clientNameInput || lead?.customerName || lead?.clientName || lead?.name || 'Valued Client').trim(),
        clientEmail: (clientEmailInput || lead?.customerEmail || lead?.clientEmail || lead?.email || '').trim(),
        propertyAddress: (propertyAddressInput || lead?.property || lead?.propertyAddress || lead?.address || 'Subject Property').trim(),
        isLsdSource: lead?.source === 'Local Surveyors Direct',
        lsdEstimate: lead?.lsdEstimate || lead?.estimatedValue || null,
        clientType: lead?.clientType,
        clientCompanyName: lead?.clientCompanyName,
        additionalClients: lead?.additionalClients,
        includedExtras: lead?.includedExtras,
      })
      .then((res) => {
        if (cancelled) return;
        const payload = res?.data || res;
        setPreviewData(payload);
      })
      .catch((err) => {
        if (cancelled) return;
        setPreviewError(err?.response?.data?.message || err?.message || 'Could not load live email preview.');
      })
      .finally(() => {
        if (!cancelled) setIsLoadingPreview(false);
      });
    return () => {
      cancelled = true;
    };
  }, [isOpen, modalMode, lead, baseFee, discount, surveyType, clientNameInput, clientEmailInput, propertyAddressInput]);

  if (!isOpen || !lead) return null;

  // Handle service type dropdown change: auto-suggest standard fee
  const handleSurveyTypeChange = (e) => {
    const newType = e.target.value;
    setSurveyType(newType);
    if (STANDARD_FEES[newType]) {
      setBaseFee(String(STANDARD_FEES[newType]));
      setFeeInputMode('ex');
      setIncVatInput('');
    }
  };

  // Real-time calculation math (clean & straightforward)
  const discountAmount = Math.max(0, parseFloat(discount) || 0);
  const currentBaseFee = Math.max(0, parseFloat(baseFee) || 0);

  const subtotal = Math.max(0, currentBaseFee - discountAmount);
  const vatAmount = subtotal * vatRate;
  const totalAmount = subtotal + vatAmount;
  const combinedValuationAmount = totalAmount + 120.0;

  const targetEmail = (clientEmailInput || lead?.customerEmail || lead?.clientEmail || lead?.email || '').trim();
  const targetName = (clientNameInput || lead?.customerName || lead?.clientName || lead?.name || 'Valued Client').trim();
  const targetPhone = (clientPhoneInput || lead?.customerPhone || lead?.clientPhone || lead?.phone || '').trim();
  const targetAddress = (propertyAddressInput || lead?.property || lead?.propertyAddress || lead?.address || 'Subject Property').trim();

  const handleSendQuote = async (e) => {
    if (e && e.preventDefault) e.preventDefault();
    if (!companySettings.vatConfirmed) {
      addToast({
        type: 'error',
        title: 'VAT Status Not Confirmed',
        message: 'Sending quotes is blocked until VAT status is confirmed in Admin Settings.',
      });
      return;
    }
    if (isSubmitting || submittingRef.current) return;
    submittingRef.current = true;

    if (!targetEmail) {
      submittingRef.current = false;
      addToast({
        type: 'error',
        title: 'Missing Customer Email',
        message: 'Cannot dispatch quote proposal: no valid recipient email address found for this lead.',
      });
      return;
    }

    setIsSubmitting(true);

    try {
      // Call backend API to persist quote in MySQL and dispatch live Resend proposal email
      const res = await adminQuotationsAndPaymentsApi.createQuote({
        leadId: lead?.dbId || lead?.id,
        jobId: lead?.jobId || lead?.dbJobId || undefined,
        baseFee: currentBaseFee,
        clientEmail: targetEmail,
        clientName: targetName,
        clientPhone: targetPhone,
        propertyAddress: targetAddress,
        surveyType: surveyType,
        discount: discountAmount,
        ...(includedExtras.length > 0 ? { inclusions: { discount: discountAmount, includedExtras } } : {}),
      });

      const responseData = res?.data || res;
      const createdQuote = responseData?.quote;
      const quoteRef = createdQuote?.reference || `QUO-2026-${lead?.id || 'REF'}`;
      const emailSent = Boolean(responseData?.emailSent);

      // Add auto-logged note in client profile
      addCallLog(targetEmail, {
        clientName: targetName,
        clientPhone: targetPhone,
        clientAddress: `${targetAddress}, ${lead?.location || ''}`,
        direction: 'Outbound',
        staff: 'NJS Operations Desk',
        duration: '3 mins',
        subject: `Quotation Sent (${quoteRef})`,
        notes: `Dispatched formal fee proposal of £${totalAmount.toFixed(2)} inc. VAT for ${surveyType} at ${targetAddress}. Lead marked as Quoted. Quote ref: ${quoteRef}.`,
        tags: ['Quote Sent', 'Quoted', lead?.source || 'Website'],
      });

      // Callback to update lead status in parent UI, skipping redundant API call
      if (onQuoteSent && lead?.id) {
        onQuoteSent(lead.id, `£${totalAmount.toFixed(2)}`, quoteRef, { skipApi: true });
      }

      if (emailSent) {
        addToast({
          type: 'success',
          title: 'Quotation Dispatched & Email Delivered',
          message: `Formal quote proposal ${quoteRef} (£${totalAmount.toFixed(2)}) sent to ${targetEmail}. Deal status set to 'Quoted'.`,
        });
      } else {
        addToast({
          type: 'warning',
          title: 'Email could not be delivered',
          message: `Quote proposal ${quoteRef} registered, but email could not be delivered to ${targetEmail} (RESEND_API_KEY missing or invalid).`,
        });
      }

      onClose();
    } catch (err) {
      console.warn('Backend quote creation warning:', err.message);
      const rawMsg = err?.response?.data?.message || err?.message || '';
      const friendlyMsg = rawMsg.toLowerCase().includes('associated lead or job') || rawMsg.toLowerCase().includes('could not find the lead')
        ? 'This lead could not be matched in the database. Please refresh All Leads and try sending the quote again.'
        : rawMsg || 'Could not issue quotation. Please check the client email and fee, then try again.';
      addToast({
        type: 'error',
        title: 'Quote Dispatch Failed',
        message: friendlyMsg,
      });
    } finally {
      submittingRef.current = false;
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4">
      <div className="bg-white rounded-3xl shadow-2xl border border-slate-200/90 w-full max-w-2xl overflow-hidden flex flex-col max-h-[92vh] animate-in fade-in zoom-in-95 duration-200">

        {/* Header Banner */}
        <div className="bg-[#0B1F4D] text-white p-5 sm:p-6 shrink-0 flex items-start justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-amber-400/20 text-amber-300 border border-amber-400/30 flex items-center justify-center font-bold shrink-0">
              <Calculator className="w-5 h-5 text-amber-300" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-lg font-bold text-white">Generate &amp; Dispatch Quotation</h2>
                <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-amber-400 text-[#0B1F4D]">
                  Sets Status to &quot;Quoted&quot;
                </span>
              </div>
              <p className="text-xs text-slate-300 mt-1">
                Lead Reference: <strong className="text-white font-mono">{formatLeadReference(lead.id, lead.source)}</strong> &bull; Channel:{' '}
                <strong className="text-amber-300">{lead.source || 'Website'}</strong>
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-2 rounded-xl bg-white/10 hover:bg-white/20 text-white transition-colors cursor-pointer"
            title="Close modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tab Toggle: Clean & Intuitive */}
        <div className="flex border-b border-slate-200 bg-slate-100/90 px-6 pt-2 shrink-0">
          <button
            type="button"
            onClick={() => setModalMode('form')}
            className={`px-4 py-2.5 text-xs font-bold border-b-2 transition-all flex items-center gap-2 cursor-pointer -mb-px ${modalMode === 'form'
                ? 'border-[#0B1F4D] text-[#0B1F4D] bg-white rounded-t-xl shadow-xs'
                : 'border-transparent text-slate-500 hover:text-slate-800'
              }`}
          >
            <SlidersHorizontal className="w-4 h-4 text-[#0B1F4D]" />
            <span>1. Configure Fee &amp; Scope</span>
          </button>

          <button
            type="button"
            onClick={() => setModalMode('preview')}
            className={`px-4 py-2.5 text-xs font-bold border-b-2 transition-all flex items-center gap-2 cursor-pointer -mb-px ${modalMode === 'preview'
                ? 'border-[#0B1F4D] text-[#0B1F4D] bg-white rounded-t-xl shadow-xs'
                : 'border-transparent text-slate-500 hover:text-slate-800'
              }`}
          >
            <Eye className="w-4 h-4 text-blue-600" />
            <span>2. Customer Email Preview</span>
          </button>
        </div>

        {/* TAB 1: Configure Proposal Form */}
        {modalMode === 'form' && (
          <form id="send-quote-form" onSubmit={handleSendQuote} className="flex-1 flex flex-col overflow-hidden min-h-0 text-xs">
            {/* Scrollable inputs body */}
            <div className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-4">

              {/* Step 1: Client & Property Information Cards */}
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                    Step 1 &bull; Recipient &amp; Property Details
                  </span>
                  <button
                    type="button"
                    onClick={() => setIsEditingClient((v) => !v)}
                    className="inline-flex items-center gap-1 text-[11px] font-bold text-[#2563EB] hover:underline cursor-pointer"
                  >
                    <Pencil className="w-3 h-3" />
                    <span>{isEditingClient ? 'Done Editing' : 'Edit Client Details'}</span>
                  </button>
                </div>
                {isEditingClient ? (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 p-3.5 bg-blue-50/50 rounded-2xl border border-blue-200">
                    <div>
                      <label className="block text-[10px] font-bold text-slate-600 mb-1">Client Name</label>
                      <input
                        type="text"
                        value={clientNameInput}
                        onChange={(e) => setClientNameInput(e.target.value)}
                        className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold text-slate-600 mb-1">Email Address</label>
                      <input
                        type="email"
                        value={clientEmailInput}
                        onChange={(e) => setClientEmailInput(e.target.value)}
                        className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold text-slate-600 mb-1">Telephone</label>
                      <input
                        type="text"
                        value={clientPhoneInput}
                        onChange={(e) => setClientPhoneInput(e.target.value)}
                        className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold text-slate-600 mb-1">Property Address</label>
                      <input
                        type="text"
                        value={propertyAddressInput}
                        onChange={(e) => setPropertyAddressInput(e.target.value)}
                        className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg text-xs"
                      />
                    </div>
                  </div>
                ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3.5 bg-slate-50/90 rounded-2xl border border-slate-200">
                  <div className="space-y-1">
                    <div className="flex items-center gap-1.5 text-slate-400 text-[10px] font-bold uppercase tracking-wider">
                      <User className="w-3 h-3 text-slate-500" />
                      <span>Client / Contact</span>
                    </div>
                    <div className="font-bold text-slate-900 text-sm">{targetName}</div>
                    <div className="text-slate-600 flex items-center gap-1.5 text-[11px]">
                      <Mail className="w-3 h-3 text-slate-400" />
                      <span className="font-mono">{targetEmail}</span>
                    </div>
                    <div className="text-slate-500 flex items-center gap-1.5 text-[11px]">
                      <Phone className="w-3 h-3 text-slate-400" />
                      <span className="font-mono">{targetPhone || '—'}</span>
                    </div>
                  </div>

                  <div className="space-y-1 sm:border-l sm:border-slate-200 sm:pl-3">
                    <div className="flex items-center gap-1.5 text-slate-400 text-[10px] font-bold uppercase tracking-wider">
                      <Building2 className="w-3 h-3 text-[#0B1F4D]" />
                      <span>Target Property</span>
                    </div>
                    <div className="font-bold text-[#0B1F4D] text-xs">{targetAddress}</div>
                    <div className="text-slate-600 flex items-center gap-1 text-[11px]">
                      <MapPin className="w-3 h-3 text-rose-500 shrink-0" />
                      <span>{lead.postcode && lead.postcode !== 'N/A' ? lead.postcode : (lead.location || 'Postcode not provided')}</span>
                    </div>
                    <div className="flex flex-wrap gap-1 pt-0.5">
                      <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-blue-100 text-[#2563EB] text-[10px] font-bold">
                        Source: {lead.source || 'Website'}
                      </span>
                      {(lead.bedrooms !== null && lead.bedrooms !== undefined && lead.bedrooms !== '') && (
                        <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-slate-200/80 text-slate-700 text-[10px] font-semibold">
                          {lead.bedrooms} Bed
                        </span>
                      )}
                      {lead.freeholdLeasehold && (
                        <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-slate-200/80 text-slate-700 text-[10px] font-semibold capitalize">
                          {lead.freeholdLeasehold}
                        </span>
                      )}
                      {lead.estimatedPrice && (
                        <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-emerald-100 text-emerald-800 text-[10px] font-semibold">
                          Est. Price: £{Number(lead.estimatedPrice).toLocaleString('en-GB')}
                        </span>
                      )}
                    </div>
                    {lead.notes && (
                      <div className="text-[11px] text-slate-600 bg-white border border-slate-200/80 rounded-lg px-2 py-1 mt-1 line-clamp-2" title={lead.notes}>
                        {lead.notes}
                      </div>
                    )}
                  </div>
                </div>
                )}
              </div>

              {/* Step 2: Survey Type Selection */}
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label htmlFor="survey-type-select" className="font-bold text-slate-800 text-xs">
                    Step 2 &bull; Select Survey Service Scope *
                  </label>
                  <span className="text-[10px] text-slate-400">Updates suggested base fee</span>
                </div>
                <select
                  id="survey-type-select"
                  value={surveyType}
                  onChange={handleSurveyTypeChange}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl font-bold text-slate-900 text-xs focus:ring-2 focus:ring-[#0B1F4D]/20 focus:outline-none cursor-pointer"
                >
                  <option value="RICS Home Survey – Level 2">
                    RICS Home Survey – Level 2 (£550 guide)
                  </option>
                  <option value="RICS Home Survey – Level 2 (with Valuation)">
                    RICS Home Survey – Level 2 (with Valuation) (£650 guide)
                  </option>
                  <option value="RICS Home Survey – Level 3">
                    RICS Home Survey – Level 3 (£850 guide)
                  </option>
                  <option value="RICS Home Survey – Level 3 (with Valuation)">
                    RICS Home Survey – Level 3 (with Valuation) (£950 guide)
                  </option>
                  <option value="RICS Red Book Valuation">
                    RICS Red Book Valuation (£450 guide)
                  </option>
                  <option value="Damp & Timber Survey">
                    Damp &amp; Timber Survey (£395 guide)
                  </option>
                  <option value="Specific Defect Survey">
                    Specific Defect Survey (£395 guide)
                  </option>
                  <option value="New Build Snagging Inspection">
                    New Build Snagging Inspection (£350 guide)
                  </option>
                  <option value="Expert Witness Report – CPR Part 35">
                    Expert Witness Report – CPR Part 35 (£950 guide)
                  </option>
                </select>
              </div>

              {/* Step 3: Base Fee & Promotional Discount */}
              <div>
                <span className="block text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-1.5">
                  Step 3 &bull; Fee &amp; Discount (Net figures ex. VAT)
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="p-3 bg-slate-50 rounded-xl border border-slate-200">
                    <label htmlFor="base-fee-input" className="block font-bold text-slate-800 mb-1">
                      Base Survey Fee (£ ex. VAT) *
                    </label>
                    <div className="relative">
                      <span className="absolute left-3 top-1/2 -translate-y-1/2 font-bold text-slate-500">£</span>
                      <input
                        id="base-fee-input"
                        type="number"
                        step="0.01"
                        min="50"
                        value={baseFee}
                        onFocus={(e) => e.target.select()}
                        onChange={(e) => {
                          setFeeInputMode('ex');
                          setBaseFee(e.target.value.replace(/^0+(?=\d)/, ''));
                        }}
                        className="w-full pl-7 pr-3 py-2 bg-white border border-slate-300 rounded-lg font-bold text-slate-900 text-xs focus:ring-2 focus:ring-[#0B1F4D]/20 focus:outline-none"
                        required
                      />
                    </div>
                    <span className="text-[10px] text-slate-500 mt-1 block">
                      {includedExtras.length > 0
                        ? `Includes ${includedExtras.map((e) => `${e.name} (£${Number(e.amount).toFixed(2)})`).join(', ')}`
                        : 'Core professional inspection & report fee'}
                    </span>
                  </div>

                  <div className="p-3 bg-emerald-50/50 rounded-xl border border-emerald-200">
                    <label htmlFor="inc-vat-fee-input" className="block font-bold text-emerald-950 mb-1">
                      Total Fee (£ inc. VAT)
                    </label>
                    <div className="relative">
                      <span className="absolute left-3 top-1/2 -translate-y-1/2 font-bold text-emerald-700">£</span>
                      <input
                        id="inc-vat-fee-input"
                        type="number"
                        step="0.01"
                        min="0"
                        value={feeInputMode === 'inc' ? incVatInput : totalAmount.toFixed(2)}
                        onFocus={(e) => e.target.select()}
                        onChange={(e) => {
                          const raw = e.target.value.replace(/^0+(?=\d)/, '');
                          setFeeInputMode('inc');
                          setIncVatInput(raw);
                          const parsedInc = Math.max(0, parseFloat(raw) || 0);
                          const netSub = vatRate > 0 ? parsedInc / (1 + vatRate) : parsedInc;
                          const computedBase = Math.max(0, +(netSub + discountAmount).toFixed(2));
                          setBaseFee(String(computedBase));
                        }}
                        className="w-full pl-7 pr-3 py-2 bg-white border border-emerald-300 rounded-lg font-bold text-emerald-900 text-xs focus:ring-2 focus:ring-emerald-500/20 focus:outline-none"
                      />
                    </div>
                    <span className="text-[10px] text-emerald-800 mt-1 block">
                      Enter total inc. VAT to auto-calculate base &amp; VAT
                    </span>
                  </div>

                  <div className="p-3 bg-slate-50 rounded-xl border border-slate-200">
                    <label htmlFor="discount-input" className="block font-bold text-slate-800 mb-1">
                      Promotional Discount (£ ex. VAT)
                    </label>
                    <div className="relative">
                      <span className="absolute left-3 top-1/2 -translate-y-1/2 font-bold text-slate-500">£</span>
                      <input
                        id="discount-input"
                        type="number"
                        step="0.01"
                        min="0"
                        value={discount}
                        onFocus={(e) => e.target.select()}
                        onChange={(e) => setDiscount(e.target.value.replace(/^0+(?=\d)/, ''))}
                        className="w-full pl-7 pr-3 py-2 bg-white border border-slate-300 rounded-lg font-bold text-slate-900 text-xs focus:ring-2 focus:ring-[#0B1F4D]/20 focus:outline-none"
                        placeholder="0"
                      />
                    </div>
                    <span className="text-[10px] text-slate-500 mt-1 block">
                      Optional deduction (leave 0 if none)
                    </span>
                  </div>
                </div>
              </div>

              {/* Step 4: Live Invoice Calculation Breakdown */}
              <div className="p-4 bg-gradient-to-b from-slate-50 to-slate-100/70 rounded-2xl border border-slate-200 shadow-2xs space-y-2">
                <div className="flex items-center justify-between pb-2 border-b border-slate-200">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
                    <Calculator className="w-3.5 h-3.5 text-slate-600" />
                    <span>Real-Time Fee &amp; VAT Calculation</span>
                  </span>
                  <span className="text-[10px] font-bold text-slate-400">
                    {companySettings.vatStatus === 'REGISTERED'
                      ? 'UK Standard 20% VAT'
                      : companySettings.vatConfirmed
                        ? 'VAT Not Applicable (0%)'
                        : 'VAT status not confirmed'}
                  </span>
                </div>
                {!companySettings.vatConfirmed && (
                  <div className="rounded-lg bg-amber-50 border border-amber-200 px-3 py-2 text-[11px] font-semibold text-amber-900">
                    VAT status not confirmed — VAT is not added and sending quotes is blocked until VAT status is set in Admin Settings.
                  </div>
                )}

                {/* Base fee line */}
                <div className="flex items-center justify-between text-slate-700 text-xs">
                  <span>Base Survey Inspection Fee:</span>
                  <span className="font-mono font-bold text-slate-900">£{currentBaseFee.toFixed(2)}</span>
                </div>

                {/* Discount line (if any) */}
                {discountAmount > 0 && (
                  <div className="flex items-center justify-between text-emerald-700 text-xs">
                    <span>Promotional Discount:</span>
                    <span className="font-mono font-bold">-£{discountAmount.toFixed(2)}</span>
                  </div>
                )}

                {/* Subtotal line */}
                <div className="pt-1.5 border-t border-slate-200/80 flex items-center justify-between text-slate-800 text-xs">
                  <span className="font-medium">Net Subtotal (ex. VAT):</span>
                  <span className="font-mono font-bold text-slate-900">£{subtotal.toFixed(2)}</span>
                </div>

                {/* VAT line */}
                {companySettings.vatStatus === 'REGISTERED' && (
                  <div className="flex items-center justify-between text-slate-500 text-xs">
                    <span>UK VAT @ 20%:</span>
                    <span className="font-mono font-bold text-slate-800">+£{vatAmount.toFixed(2)}</span>
                  </div>
                )}

                {/* Final Payable Total */}
                <div className="pt-2.5 border-t border-slate-300 flex items-center justify-between">
                  <div>
                    <span className="text-xs font-black text-[#0B1F4D] block uppercase tracking-wide">
                      Total Amount Client Pays
                    </span>
                    <span className="text-[10px] text-slate-500">
                      Gross figure quoted to customer ({companySettings.vatLabel})
                    </span>
                  </div>
                  <div className="text-2xl font-black text-emerald-700 font-mono tracking-tight">
                    £{totalAmount.toFixed(2)}
                  </div>
                </div>
              </div>

              {/* Explanation Note: What will happen */}
              <div className="p-3 bg-blue-50/70 border border-blue-200/80 rounded-xl flex items-start gap-2.5">
                <Info className="w-4 h-4 text-blue-600 shrink-0 mt-0.5" />
                <div className="text-[11px] text-blue-900 leading-snug">
                  <strong>What happens when you send?</strong> This quotation of{' '}
                  <strong className="font-bold text-[#0B1F4D]">£{totalAmount.toFixed(2)}</strong> will be dispatched to{' '}
                  <strong className="underline">{lead.customerEmail}</strong>, a formal quote record will be created, and the lead status will change from <span className="font-bold text-blue-700">&quot;New&quot;</span> to <span className="font-bold text-amber-700">&quot;Quoted&quot;</span>.
                </div>
              </div>
            </div>

            {/* Sticky Form Footer Action Buttons (Always Visible) */}
            <div className="shrink-0 bg-white border-t border-slate-200 px-5 sm:px-6 py-3.5 flex items-center justify-between shadow-xs">
              <button
                type="button"
                onClick={() => setModalMode('preview')}
                className="px-4 py-2.5 rounded-xl border border-slate-300 text-slate-700 hover:bg-slate-100 font-bold text-xs flex items-center gap-1.5 cursor-pointer transition-colors"
              >
                <Eye className="w-4 h-4 text-blue-600" />
                <span>Preview Customer Email</span>
              </button>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2.5 rounded-xl border border-slate-200 text-slate-600 font-bold text-xs hover:bg-slate-100 cursor-pointer transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting || !companySettings.vatConfirmed}
                  className="px-5 py-2.5 rounded-xl bg-[#0B1F4D] hover:bg-[#162E6E] disabled:opacity-60 disabled:cursor-not-allowed text-white font-bold text-xs flex items-center gap-2 shadow-md shadow-[#0B1F4D]/20 cursor-pointer transition-all"
                >
                  <Send className={`w-4 h-4 text-amber-300 ${isSubmitting ? 'animate-pulse' : ''}`} />
                  <span>{isSubmitting ? 'Dispatching Proposal...' : `Send Quotation to Client • £${totalAmount.toFixed(2)}`}</span>
                </button>
              </div>
            </div>
          </form>
        )}

        {/* TAB 2: Customer Email Preview (Live Server-Rendered HTML) */}
        {modalMode === 'preview' && (
          <div className="flex-1 flex flex-col overflow-hidden min-h-0 text-xs">
            <div className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-4 bg-slate-100/60">
              <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden max-w-2xl mx-auto">
                <div className="p-3 bg-slate-50 border-b border-slate-200 text-[11px] text-slate-600 space-y-1">
                  <div>
                    <strong>Subject:</strong>{' '}
                    {previewData?.subject || `Your Survey Quotation: ${surveyType} — ${targetAddress}`}
                  </div>
                  <div>
                    <strong>To:</strong> {targetName} &lt;{targetEmail}&gt;
                  </div>
                  <div>
                    <strong>From:</strong> NJS Property Group &lt;info@njspropertygroup.com&gt;
                  </div>
                </div>

                {isLoadingPreview ? (
                  <div className="p-10 text-center text-slate-500 text-xs font-medium">
                    Rendering exact customer email preview...
                  </div>
                ) : previewError ? (
                  <div className="p-6 text-center text-rose-600 text-xs font-medium">
                    {previewError}
                  </div>
                ) : previewData?.html ? (
                  <iframe
                    title="Customer Quote Email Preview"
                    srcDoc={previewData.html}
                    sandbox=""
                    className="w-full min-h-[460px] border-0 bg-white"
                  />
                ) : (
                  <div className="p-10 text-center text-slate-400 text-xs">
                    Preview unavailable.
                  </div>
                )}
              </div>
            </div>

            {/* Sticky Preview Footer Action Buttons (Always Visible) */}
            <div className="shrink-0 bg-white border-t border-slate-200 px-5 sm:px-6 py-3.5 flex items-center justify-between shadow-xs">
              <button
                type="button"
                onClick={() => setModalMode('form')}
                className="px-4 py-2.5 rounded-xl border border-slate-300 text-slate-700 hover:bg-slate-100 font-bold text-xs cursor-pointer transition-colors"
              >
                &larr; Back to Edit Figures
              </button>

              <button
                type="button"
                onClick={handleSendQuote}
                disabled={isSubmitting || !companySettings.vatConfirmed}
                className="px-6 py-2.5 rounded-xl bg-[#0B1F4D] hover:bg-[#162E6E] disabled:opacity-60 disabled:cursor-not-allowed text-white font-bold text-xs flex items-center gap-2 shadow-md cursor-pointer transition-all"
              >
                <Send className={`w-4 h-4 text-amber-300 ${isSubmitting ? 'animate-pulse' : ''}`} />
                <span>{isSubmitting ? 'Dispatching Proposal...' : `Confirm & Dispatch This Quotation (£${totalAmount.toFixed(2)})`}</span>
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
