import React, { useState } from 'react';
import { User, Mail, Phone, MapPin, Building2, PoundSterling, FileText, Send, Sparkles } from 'lucide-react';
import { Modal } from '../common/Modal';
import { LEAD_SOURCES, LEAD_STATUSES } from '../../data/leads';
import { dispatchAutoQuoteForLead } from '../../services/autoQuoteService';
import { useAuth } from '../../auth/AuthContext';
import { publicApi } from '../../api/publicApi';

const STAFF_OWNERS = [
  'NJS Operations Desk',
  'Admin Bookings',
  'Assigned Chartered Surveyor',
];

const SURVEY_TYPES = [
  'RICS Level 2 Home Survey',
  'RICS Level 2 Home Survey (with Valuation)',
  'RICS Level 3 Building Survey',
  'RICS Level 3 Building Survey (with Valuation)',
  'RICS Red Book Valuation',
  'Damp Survey',
  'Defect Inspection',
  'New Build Snagging Report',
  'Expert Witness (CPR Part 35)',
];

export const NewLeadModal = ({ isOpen, onClose, onSubmit }) => {
  const { user } = useAuth();
  const currentAdminName =
    user?.name ||
    [user?.firstName, user?.lastName].filter(Boolean).join(' ') ||
    '';
  const ownerOptions = currentAdminName
    ? [currentAdminName, ...STAFF_OWNERS.filter((o) => o !== currentAdminName)]
    : STAFF_OWNERS;
  const defaultOwner = ownerOptions[0] || '';

  const [formData, setFormData] = useState({
    customerName: '',
    customerEmail: '',
    customerPhone: '',
    enquiry: 'RICS Level 2 Home Survey',
    property: '',
    location: '',
    source: 'Website',
    status: 'New',
    owner: defaultOwner,
    estimatedValue: '650.00',
    notes: '',
  });

  const [autoDispatchQuote, setAutoDispatchQuote] = useState(false);
  const [sendWelcomeEmail, setSendWelcomeEmail] = useState(false);
  const [vatMode, setVatMode] = useState('ex'); // 'ex' | 'inc' | 'none'
  const [error, setError] = useState('');
  const [postcodeLookupLoading, setPostcodeLookupLoading] = useState(false);
  const [postcodeAddresses, setPostcodeAddresses] = useState([]);
  const [postcodeLookupMsg, setPostcodeLookupMsg] = useState('');

  const handlePostcodeLookup = async () => {
    const raw = String(formData.location || '').trim().toUpperCase();
    if (!raw || raw.length < 3) {
      setPostcodeLookupMsg('Enter a UK postcode first (e.g. GU17 0NJ).');
      return;
    }
    setPostcodeLookupLoading(true);
    setPostcodeLookupMsg('');
    setPostcodeAddresses([]);
    try {
      const res = await publicApi.lookupPostcode(raw);
      const data = res?.data?.data || res?.data || res || {};
      if (data?.success && Array.isArray(data.addresses) && data.addresses.length > 0) {
        setPostcodeAddresses(data.addresses);
        setPostcodeLookupMsg(`${data.addresses.length} addresses found — select below.`);
      } else if (data?.success) {
        if (data.postcode) {
          setFormData((prev) => ({ ...prev, location: data.postcode }));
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
      setPostcodeLookupMsg('Lookup failed — enter address manually.');
    } finally {
      setPostcodeLookupLoading(false);
    }
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    setError('');

    if (!formData.customerName.trim()) {
      setError('Please provide the customer name.');
      return;
    }
    if (!formData.customerEmail.trim()) {
      setError('Please provide the customer email address.');
      return;
    }
    if (!formData.property.trim() || !formData.location.trim()) {
      setError('Please enter the property address and postcode/location.');
      return;
    }

    const rawFee = Math.max(0, parseFloat(formData.estimatedValue || 0) || 0);
    const vatRatePct = vatMode === 'none' ? 0 : 20;
    const baseFeeExVat =
      vatMode === 'inc'
        ? parseFloat((rawFee / 1.2).toFixed(2))
        : parseFloat(rawFee.toFixed(2));
    const vatAmount =
      vatMode === 'none'
        ? 0
        : vatMode === 'inc'
        ? parseFloat((rawFee - baseFeeExVat).toFixed(2))
        : parseFloat((baseFeeExVat * 0.2).toFixed(2));
    const totalFeeIncVat =
      vatMode === 'inc'
        ? parseFloat(rawFee.toFixed(2))
        : parseFloat((baseFeeExVat + vatAmount).toFixed(2));

    const formattedValue = `£${totalFeeIncVat.toLocaleString('en-GB', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

    const isLsd = (formData.source || '').toLowerCase().includes('local') || (formData.source || '').toLowerCase().includes('lsd');
    const prefix = isLsd ? 'LSD' : 'NJS';
    const now = new Date();
    const formattedDate = `${now.getDate().toString().padStart(2, '0')}/${(now.getMonth() + 1).toString().padStart(2, '0')}/${now.getFullYear()}`;
    const formattedTime = `${formattedDate}, ${now.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}`;

    const newLead = {
      id: `${prefix}-2026-${Math.floor(1000 + Math.random() * 9000)}`,
      customerName: formData.customerName.trim(),
      customerEmail: formData.customerEmail.trim(),
      customerPhone: formData.customerPhone.trim(),
      enquiry: formData.enquiry,
      property: formData.property.trim(),
      location: formData.location.trim(),
      source: formData.source,
      status: autoDispatchQuote ? 'Quoted' : 'New',
      stage: autoDispatchQuote ? 'QUOTED' : 'NEW',
      timelineStep: autoDispatchQuote ? 2 : 1,
      termsStatus: 'Pending',
      paymentStatus: 'Pending',
      created: formattedDate,
      owner: formData.owner,
      estimatedValue: formattedValue,
      baseFee: baseFeeExVat,
      vatRate: vatRatePct,
      vatAmount,
      vatMode,
      quotedAmount: formattedValue,
      quoteDate: autoDispatchQuote ? formattedDate : undefined,
      autoQuoteSent: autoDispatchQuote,
      sendWelcomeEmail,
      autoQuoteBadge: autoDispatchQuote ? 'Auto-Quote Sent' : undefined,
      autoQuoteDispatchedAt: autoDispatchQuote ? formattedTime : undefined,
      notes: formData.notes.trim() || 'No additional notes provided.',
    };

    if (autoDispatchQuote) {
      dispatchAutoQuoteForLead(newLead, { price: baseFeeExVat, vatRate: vatRatePct }).catch((err) => {
        console.warn('Auto-quote dispatch error:', err);
      });
    }

    onSubmit(newLead);
    onClose();
    // Reset form
    setFormData({
      customerName: '',
      customerEmail: '',
      customerPhone: '',
      enquiry: 'RICS Level 2 Home Survey',
      property: '',
      location: '',
      source: 'Website',
      status: 'New',
      owner: defaultOwner,
      estimatedValue: '650.00',
      notes: '',
    });
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Create New Survey Lead"
      subtitle="Register an inbound survey enquiry from estate agents, portals, or direct clients."
      maxWidth="max-w-2xl"
      footer={
        <>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2.5 rounded-xl border border-slate-200 text-xs font-semibold text-slate-600 hover:bg-slate-100 transition-colors"
          >
            Cancel
          </button>
          <button
            type="submit"
            form="new-lead-form"
            className="px-5 py-2.5 rounded-xl bg-[#0B1F4D] hover:bg-[#162E6E] text-white text-xs font-bold transition-all shadow-md shadow-[#0B1F4D]/20 flex items-center gap-1.5"
          >
            <Send className="w-3.5 h-3.5" />
            Create Lead Record
          </button>
        </>
      }
    >
      <form id="new-lead-form" onSubmit={handleSubmit} className="space-y-4">
        {error && (
          <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-700 font-medium">
            {error}
          </div>
        )}

        {/* Customer Info Section */}
        <div className="space-y-3">
          <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block">
            Client Details
          </span>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="sm:col-span-1">
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Customer Name *
              </label>
              <div className="relative">
                <User className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  name="customerName"
                  required
                  placeholder="e.g. Jonathan Croft"
                  value={formData.customerName}
                  onChange={handleChange}
                  className="w-full pl-9 pr-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs sm:text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#2563EB]/40 focus:bg-white"
                />
              </div>
            </div>

            <div className="sm:col-span-1">
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Email Address *
              </label>
              <div className="relative">
                <Mail className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="email"
                  name="customerEmail"
                  required
                  placeholder="name@example.co.uk"
                  value={formData.customerEmail}
                  onChange={handleChange}
                  className="w-full pl-9 pr-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs sm:text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#2563EB]/40 focus:bg-white"
                />
              </div>
            </div>

            <div className="sm:col-span-1">
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                UK Telephone
              </label>
              <div className="relative">
                <Phone className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="tel"
                  name="customerPhone"
                  placeholder="+44 7700 900..."
                  value={formData.customerPhone}
                  onChange={handleChange}
                  className="w-full pl-9 pr-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs sm:text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#2563EB]/40 focus:bg-white"
                />
              </div>
            </div>
          </div>
        </div>

        {/* Property & Survey Section */}
        <div className="space-y-3 pt-2">
          <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block">
            Property & Survey Requirements
          </span>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Property Address *
              </label>
              <div className="relative">
                <Building2 className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  name="property"
                  required
                  placeholder="e.g. 18 Highfield Ave"
                  value={formData.property}
                  onChange={handleChange}
                  className="w-full pl-9 pr-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs sm:text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#2563EB]/40 focus:bg-white"
                />
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="block text-xs font-semibold text-slate-700">
                  Location & UK Postcode *
                </label>
                <button
                  type="button"
                  onClick={handlePostcodeLookup}
                  disabled={postcodeLookupLoading}
                  className="px-2 py-0.5 rounded-md bg-blue-50 hover:bg-blue-100 text-[#0B1F4D] border border-blue-200 text-[10px] font-bold cursor-pointer disabled:opacity-50"
                >
                  {postcodeLookupLoading ? 'Looking up...' : 'Lookup'}
                </button>
              </div>
              <div className="relative">
                <MapPin className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  name="location"
                  required
                  placeholder="e.g. Guildford, Surrey GU2 7YZ"
                  value={formData.location}
                  onChange={handleChange}
                  className="w-full pl-9 pr-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs sm:text-sm text-slate-900 uppercase focus:outline-none focus:ring-2 focus:ring-[#2563EB]/40 focus:bg-white"
                />
              </div>
              {postcodeLookupMsg && (
                <p className="text-[11px] font-medium text-blue-700 mt-1">{postcodeLookupMsg}</p>
              )}
              {postcodeAddresses.length > 0 && (
                <select
                  value=""
                  onChange={(e) => {
                    const idx = Number(e.target.value);
                    const picked = Number.isInteger(idx) ? postcodeAddresses[idx] : null;
                    if (!picked) return;
                    const line = [picked.line_1, picked.line_2, picked.post_town].filter(Boolean).join(', ') || picked.fullAddress;
                    setFormData((prev) => ({
                      ...prev,
                      property: line || prev.property,
                      location: picked.postcode || prev.location,
                    }));
                    setPostcodeAddresses([]);
                    setPostcodeLookupMsg('Address selected.');
                  }}
                  className="w-full mt-1.5 px-2.5 py-1.5 rounded-lg border border-blue-300 bg-blue-50/70 text-xs font-medium text-[#0B1F4D] focus:outline-none"
                >
                  <option value="">Select address ({postcodeAddresses.length} found)...</option>
                  {postcodeAddresses.map((addr, idx) => (
                    <option key={idx} value={idx}>
                      {addr.fullAddress || [addr.line_1, addr.line_2, addr.post_town, addr.postcode].filter(Boolean).join(', ')}
                    </option>
                  ))}
                </select>
              )}
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Survey Service Requested
            </label>
            <select
              name="enquiry"
              value={formData.enquiry}
              onChange={handleChange}
              className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs sm:text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#2563EB]/40 focus:bg-white"
            >
              {SURVEY_TYPES.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Lead Parameters */}
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 pt-2">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Lead Source
            </label>
            <select
              name="source"
              value={formData.source}
              onChange={handleChange}
              className="w-full px-2.5 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#2563EB]/40 focus:bg-white"
            >
              {LEAD_SOURCES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Initial Status
            </label>
            <select
              name="status"
              value={formData.status}
              onChange={handleChange}
              className="w-full px-2.5 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#2563EB]/40 focus:bg-white"
            >
              {LEAD_STATUSES.map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Estimated Fee (£)
            </label>
            <div className="relative">
              <PoundSterling className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="number"
                step="0.01"
                name="estimatedValue"
                placeholder="650"
                value={formData.estimatedValue}
                onChange={handleChange}
                className="w-full pl-8 pr-2.5 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#2563EB]/40 focus:bg-white"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              VAT Option
            </label>
            <select
              value={vatMode}
              onChange={(e) => setVatMode(e.target.value)}
              className="w-full px-2.5 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#2563EB]/40 focus:bg-white"
            >
              <option value="ex">Excl. VAT (+20%)</option>
              <option value="inc">Incl. VAT (20%)</option>
              <option value="none">No VAT (0%)</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Lead Owner
            </label>
            <select
              name="owner"
              value={formData.owner}
              onChange={handleChange}
              className="w-full px-2.5 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#2563EB]/40 focus:bg-white"
            >
              {ownerOptions.map((o) => (
                <option key={o} value={o}>
                  {o}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Live Fee & VAT Summary */}
        {(() => {
          const raw = Math.max(0, parseFloat(formData.estimatedValue || 0) || 0);
          const net = vatMode === 'inc' ? raw / 1.2 : raw;
          const vat = vatMode === 'none' ? 0 : vatMode === 'inc' ? raw - net : net * 0.2;
          const total = vatMode === 'inc' ? raw : net + vat;
          return (
            <div className="px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-[11px] text-slate-700 flex flex-wrap items-center justify-between gap-2">
              <span>Net (Excl. VAT): <strong>£{net.toFixed(2)}</strong></span>
              <span>VAT ({vatMode === 'none' ? '0%' : '20%'}): <strong>£{vat.toFixed(2)}</strong></span>
              <span className="text-[#0B1F4D]">Total (Incl. VAT): <strong>£{total.toFixed(2)}</strong></span>
            </div>
          );
        })()}

        {/* Optional Welcome Email (off by default for back-office leads) */}
        <div className="p-3 bg-slate-50 border border-slate-200 rounded-2xl flex items-start gap-3">
          <input
            type="checkbox"
            id="send-welcome-email"
            checked={sendWelcomeEmail}
            onChange={(e) => setSendWelcomeEmail(e.target.checked)}
            className="mt-0.5 h-4 w-4 rounded text-blue-600 focus:ring-blue-500 border-slate-300 cursor-pointer"
          />
          <label htmlFor="send-welcome-email" className="text-xs cursor-pointer select-none">
            <div className="font-bold text-[#0B1F4D]">Send service welcome email to client</div>
            <div className="text-[11px] text-slate-500 mt-0.5">
              Unchecked by default for back-office leads. Tick to send the service-specific welcome email with portal activation link and sample report.
            </div>
          </label>
        </div>

        {/* SurveyBooker Trigger 1: Auto-Dispatch Option */}
        <div className="p-3.5 bg-blue-50/80 border border-blue-200/90 rounded-2xl flex items-start gap-3">
          <input
            type="checkbox"
            id="auto-dispatch-quote"
            checked={autoDispatchQuote}
            onChange={(e) => setAutoDispatchQuote(e.target.checked)}
            className="mt-0.5 h-4 w-4 rounded text-blue-600 focus:ring-blue-500 border-slate-300 cursor-pointer"
          />
          <label htmlFor="auto-dispatch-quote" className="text-xs cursor-pointer select-none">
            <div className="font-bold text-[#0B1F4D] flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-blue-600" />
              <span>Auto-Dispatch Instant Quotation Email via SurveyBooker (Trigger 1)</span>
            </div>
            <div className="text-[11px] text-slate-500 mt-0.5">
              Automatically dispatches formal RICS quotation email with official NJS logo, fixed fee + 20% UK VAT breakdown, and portal review link to <strong>{formData.customerEmail || 'client'}</strong>.
            </div>
          </label>
        </div>

        {/* Notes */}
        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">
            Client Special Instructions / Defect Notes
          </label>
          <textarea
            name="notes"
            rows="2"
            value={formData.notes}
            onChange={handleChange}
            placeholder="e.g. Property is vacant, keys with local estate agent branch..."
            className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#2563EB]/40 focus:bg-white"
          />
        </div>
      </form>
    </Modal>
  );
};
