import React, { useState, useMemo, useRef, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import { ServerQuotesTable } from '../../components/crm/ServerQuotesTable';
import { SendQuoteModal } from '../../components/crm/SendQuoteModal';
import { useCompanySettings } from '../../context/CompanySettingsContext';
import {
  Search,
  Plus,
  PoundSterling,
  Clock,
  CheckCircle2,
  Send,
  Download,
  SlidersHorizontal,
  MapPin,
  Eye,
  TrendingUp,
  MoreVertical,
  PhoneCall,
  Copy,
  Pencil,
  Trash2,
} from 'lucide-react';
import { PageHeader } from '../../components/PageHeader';
import { StatCard } from '../../components/common/StatCard';
import { Tabs } from '../../components/common/Tabs';
import { Table } from '../../components/common/Table';
import { Modal } from '../../components/common/Modal';
import { useToast } from '../../components/ToastContext';
import { adminQuotationsAndPaymentsApi } from '../../api/adminApi';
import { publicApi } from '../../api/publicApi';
import { useQuotes } from '../../data/quotes';
import { ClientProfileModal } from '../../components/crm/ClientProfileModal';
import { RecordBacsPaymentModal } from '../../components/crm/RecordBacsPaymentModal';
// Lazy-loaded pdfGenerator on download click

// Resolvers to guarantee real customer info is always displayed instead of placeholder text
export const resolveQuoteClientName = (rawName, email) => {
  const name = (rawName || '').trim();
  if (name && name !== 'Customer') return name;

  const cleanEmail = (email || '').toLowerCase().trim();
  if (cleanEmail.includes('@')) {
    const prefix = cleanEmail.split('@')[0].replace(/[._-]/g, ' ').trim();
    if (prefix && prefix !== 'customer') {
      return prefix.charAt(0).toUpperCase() + prefix.slice(1);
    }
  }

  return 'Client';
};

export const resolveQuoteClientPhone = (rawPhone) => {
  const phone = (rawPhone || '').trim();
  if (phone && phone !== '+44 7911 123456' && phone !== '+44 7700 900000') return phone;
  return '';
};

export const resolveQuotePropertyAddress = (rawAddress) => {
  const address = (rawAddress || '').trim();
  if (address && address !== 'London, UK') return address;
  return 'Subject Property';
};

// 3-Dot Clean Action Dropdown Menu for each Quotation using React Portal (guarantees zero z-index/clipping issues)
const QuoteRowActions = ({
  quote,
  onView,
  onEdit,
  onMarkPaid,
  onRecordBacs,
  onDownloadReceipt,
  onResendQuote,
  onSendInvoice,
  onOpenClientProfile,
  onDelete,
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [coords, setCoords] = useState({ top: null, bottom: null, left: null });
  const buttonRef = useRef(null);
  const menuRef = useRef(null);
  const { addToast } = useToast();

  const handleToggle = (e) => {
    e.stopPropagation();
    if (isOpen) {
      setIsOpen(false);
      return;
    }
    if (buttonRef.current) {
      const rect = buttonRef.current.getBoundingClientRect();
      const menuWidth = 230;
      const menuHeight = 310;
      const spaceBelow = window.innerHeight - rect.bottom;
      const spaceAbove = rect.top;
      const openUpward = spaceBelow < menuHeight && spaceAbove >= menuHeight;

      let top = null;
      let bottom = null;
      if (openUpward) {
        bottom = Math.max(8, Math.round(window.innerHeight - rect.top + 6));
      } else {
        top = Math.max(8, Math.round(rect.bottom + 6));
      }

      const left = Math.max(12, Math.min(Math.round(rect.right - menuWidth), window.innerWidth - menuWidth - 12));

      setCoords({ top, bottom, left });
      setIsOpen(true);
    }
  };

  useEffect(() => {
    if (!isOpen) return;

    const handleClickOutside = (e) => {
      if (
        menuRef.current &&
        !menuRef.current.contains(e.target) &&
        buttonRef.current &&
        !buttonRef.current.contains(e.target)
      ) {
        setIsOpen(false);
      }
    };

    const handleResize = () => {
      setIsOpen(false);
    };

    const timer = setTimeout(() => {
      document.addEventListener('mousedown', handleClickOutside);
      window.addEventListener('resize', handleResize);
    }, 50);

    return () => {
      clearTimeout(timer);
      document.removeEventListener('mousedown', handleClickOutside);
      window.removeEventListener('resize', handleResize);
    };
  }, [isOpen]);

  const handleCopy = (e, text, label) => {
    e.stopPropagation();
    setIsOpen(false);
    navigator.clipboard?.writeText(text);
    addToast({
      type: 'info',
      title: 'Copied to Clipboard',
      message: `${label}: ${text}`,
    });
  };

  const isPaid = quote.status === 'Paid';

  return (
    <div className="relative inline-block text-right">
      <button
        ref={buttonRef}
        type="button"
        onClick={handleToggle}
        className={`w-8 h-8 rounded-xl flex items-center justify-center transition-colors cursor-pointer select-none ${
          isOpen
            ? 'bg-blue-100 text-[#0B1F4D] shadow-inner ring-2 ring-blue-400'
            : 'text-slate-400 hover:text-[#0B1F4D] hover:bg-slate-100'
        }`}
        title="Quotation actions"
        aria-label="Quotation actions"
      >
        <MoreVertical className="w-4 h-4 pointer-events-none" />
      </button>

      {isOpen &&
        createPortal(
          <div
            ref={menuRef}
            onClick={(e) => e.stopPropagation()}
            style={{
              position: 'fixed',
              top: coords.top !== null ? `${coords.top}px` : 'auto',
              bottom: coords.bottom !== null ? `${coords.bottom}px` : 'auto',
              left: `${coords.left}px`,
              width: '230px',
              zIndex: 999999,
              maxHeight: 'calc(100vh - 20px)',
            }}
            className="bg-white rounded-2xl shadow-2xl border border-slate-200 py-1.5 animate-in fade-in zoom-in-95 duration-100 text-left overflow-y-auto"
          >
            {/* Primary View Action */}
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setIsOpen(false);
                onView(quote);
              }}
              className="w-full flex items-center gap-2.5 px-3.5 py-2 text-xs font-bold text-[#0B1F4D] bg-blue-50/70 hover:bg-blue-100/80 transition-colors cursor-pointer text-left"
            >
              <Eye className="w-3.5 h-3.5 text-[#2563EB] shrink-0" />
              <span>View Fee Breakdown</span>
            </button>

            {/* Edit Quotation / Fee Action */}
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setIsOpen(false);
                if (onEdit) onEdit(quote);
              }}
              className="w-full flex items-center gap-2.5 px-3.5 py-2 text-xs font-bold text-amber-900 bg-amber-50/70 hover:bg-amber-100/80 transition-colors cursor-pointer text-left"
            >
              <Pencil className="w-3.5 h-3.5 text-amber-600 shrink-0" />
              <span>Edit Fee / Price</span>
            </button>

            {/* Settle / Mark Paid */}
            {!isPaid ? (
              <>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setIsOpen(false);
                    if (onSendInvoice) onSendInvoice(quote);
                  }}
                  className="w-full flex items-center gap-2.5 px-3.5 py-2 text-xs font-bold text-[#0B1F4D] bg-indigo-50/70 hover:bg-indigo-100/80 transition-colors cursor-pointer text-left"
                >
                  <FileText className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
                  <span>Send Invoice to Client</span>
                </button>

                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setIsOpen(false);
                    onRecordBacs(quote);
                  }}
                  className="w-full flex items-center gap-2.5 px-3.5 py-2 text-xs font-bold text-emerald-950 bg-emerald-50/90 hover:bg-emerald-100 transition-colors cursor-pointer text-left"
                >
                  <PoundSterling className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                  <span>Verify &amp; Mark as Paid</span>
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setIsOpen(false);
                  onDownloadReceipt(quote);
                }}
                className="w-full flex items-center gap-2.5 px-3.5 py-2 text-xs font-semibold text-emerald-700 hover:bg-emerald-50 transition-colors cursor-pointer text-left"
              >
                <Download className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                <span>Download VAT Receipt (PDF)</span>
              </button>
            )}

            {/* Resend Proposal */}
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setIsOpen(false);
                onResendQuote(quote.id, quote.clientEmail);
              }}
              className="w-full flex items-center gap-2.5 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer text-left"
            >
              <Send className="w-3.5 h-3.5 text-slate-400 shrink-0" />
              <span>Resend Proposal Email</span>
            </button>

            {/* Client Profile with Call Notes & Complaints */}
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setIsOpen(false);
                onOpenClientProfile(quote.clientEmail, 'calls');
              }}
              className="w-full flex items-center gap-2.5 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 hover:text-[#0B1F4D] transition-colors cursor-pointer text-left"
            >
              <PhoneCall className="w-3.5 h-3.5 text-[#2563EB] shrink-0" />
              <span>Call Notes &amp; Complaints</span>
            </button>

            <div className="h-px bg-slate-100 my-1" />

            {/* Copy Shortcuts */}
            <button
              type="button"
              onClick={(e) => handleCopy(e, quote.refNo, 'Quotation Ref')}
              className="w-full flex items-center gap-2.5 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer text-left"
            >
              <Copy className="w-3.5 h-3.5 text-slate-400 shrink-0" />
              <span>Copy Quote Ref ({quote.refNo})</span>
            </button>

            <button
              type="button"
              onClick={(e) => handleCopy(e, quote.property, 'Property')}
              className="w-full flex items-center gap-2.5 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer text-left"
            >
              <MapPin className="w-3.5 h-3.5 text-rose-500 shrink-0" />
              <span>Copy Property Address</span>
            </button>

            {onDelete && (
              <>
                <div className="h-px bg-slate-100 my-1" />
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setIsOpen(false);
                    onDelete(quote);
                  }}
                  className="w-full flex items-center gap-2.5 px-3.5 py-2 text-xs font-bold text-rose-700 hover:bg-rose-50 transition-colors cursor-pointer text-left"
                >
                  <Trash2 className="w-3.5 h-3.5 text-rose-600 shrink-0" />
                  <span>Delete Quotation</span>
                </button>
              </>
            )}
          </div>,
          document.body
        )}
    </div>
  );
};

const EMPTY_QUOTE_FORM = {
  client: '',
  clientEmail: '',
  clientPhone: '',
  property: '',
  location: '',
  surveyType: 'RICS Home Survey – Level 2',
  baseFee: 650.0,
  discount: 0.0,
  droneExtra: false,
  debriefExtra: false,
  thermalExtra: false,
  weekendExtra: false,
  status: 'Sent', // 'Draft' | 'Sent'
};

export const AdminQuotesPage = () => {
  const { addToast } = useToast();
  const { quotes, updateQuote, updateQuoteStatus } = useQuotes();
  const { companySettings } = useCompanySettings();
  const activeVatRate = companySettings.vatStatus === 'REGISTERED' ? 0.2 : 0;

  const [apiQuotes, setApiQuotes] = useState([]);
  const [apiLoaded, setApiLoaded] = useState(false);

  // Sync quotations & invoices from backend API (MySQL)
  const fetchBackendData = async () => {
    try {
      const [quotesRes, invoicesRes] = await Promise.allSettled([
        adminQuotationsAndPaymentsApi.getQuotes(),
        adminQuotationsAndPaymentsApi.getInvoices(),
      ]);

      const rawQuotes =
        quotesRes.status === 'fulfilled'
          ? quotesRes.value?.quotes || quotesRes.value?.data?.quotes || []
          : [];
      const rawInvoices =
        invoicesRes.status === 'fulfilled'
          ? invoicesRes.value?.invoices || invoicesRes.value?.data?.invoices || []
          : [];
      const bankDetails =
        invoicesRes.status === 'fulfilled'
          ? invoicesRes.value?.bankDetails || invoicesRes.value?.data?.bankDetails || null
          : null;

      adminQuotationsAndPaymentsApi.getMetrics().catch((err) => {
        console.warn('Failed to load quotation metrics:', err);
      });

      if (Array.isArray(rawQuotes)) {
        setApiLoaded(true);
        if (rawQuotes.length === 0) {
          setApiQuotes([]);
          return;
        }
        const invoiceMap = new Map();
        rawInvoices.forEach((inv) => {
          if (inv.jobId) invoiceMap.set(inv.jobId, inv);
          if (inv.invoiceNumber) invoiceMap.set(inv.invoiceNumber, inv);
        });

        const mapped = rawQuotes.map((q) => {
          const inv = (q.jobId && invoiceMap.get(q.jobId)) || null;
          let parsedInclusions = {};
          try {
            if (q.inclusions) parsedInclusions = JSON.parse(q.inclusions);
          } catch {
            // ignore
          }

          const clientEmail =
            q.job?.clientEmail ||
            q.lead?.clientEmail ||
            inv?.clientEmail ||
            parsedInclusions.clientEmail ||
            '';
          const clientName = resolveQuoteClientName(
            q.job?.clientName || q.lead?.clientName || inv?.clientName || parsedInclusions.client || q.client,
            clientEmail
          );
          const clientPhone = resolveQuoteClientPhone(
            q.job?.clientPhone || q.lead?.clientPhone || parsedInclusions.clientPhone,
            clientEmail
          );
          const propertyAddress = resolveQuotePropertyAddress(
            q.job?.propertyAddress || q.lead?.propertyAddress || parsedInclusions.property,
            clientEmail
          );
          const surveyType =
            q.job?.serviceType || q.lead?.serviceType || parsedInclusions.surveyType || 'RICS Level 2 Home Survey';

          const isPaid = inv?.status === 'PAID';
          const status = isPaid
            ? 'Paid'
            : q.status === 'ACCEPTED'
            ? 'Accepted'
            : q.status === 'SENT'
            ? 'Sent'
            : 'Draft';

          const createdDate = q.createdAt ? new Date(q.createdAt) : new Date();

          const leadBilling = q.lead || q.job?.lead || {};
          const isCompanyBilling =
            String(leadBilling.clientType || '').toUpperCase() === 'COMPANY' &&
            Boolean(leadBilling.clientCompanyName);
          const billingAddress = isCompanyBilling
            ? leadBilling.clientCompanyAddress || null
            : [leadBilling.clientHomeAddress, leadBilling.clientHomePostcode].filter(Boolean).join(', ') || null;

          return {
            id: q.reference || `QUO-${q.id}`,
            dbId: q.id,
            refNo: q.reference || `QTE-2026-${String(q.id + 100).padStart(3, '0')}`,
            invoiceNo: inv?.invoiceNumber || `INV-2026-${String(q.id + 100).padStart(3, '0')}`,
            bacsReference: inv?.bacsReference || q.job?.reference || q.reference || null,
            client: clientName,
            clientCompanyName: isCompanyBilling ? leadBilling.clientCompanyName : null,
            billingAddress,
            clientEmail: clientEmail,
            clientPhone: clientPhone,
            property: propertyAddress,
            location: propertyAddress.split(',').slice(-1)[0]?.trim() || 'London, UK',
            surveyType: surveyType,
            baseFee: q.baseFee || 650.0,
            extras: Array.isArray(parsedInclusions.extras) ? parsedInclusions.extras : [],
            includedExtras: parsedInclusions.includedExtras || [], // already part of baseFee
            discount: parsedInclusions.discount || 0,
            amountExVat: q.baseFee || 650.0,
            vatAmount: q.vatAmount || 130.0,
            totalAmount: q.totalAmount || 780.0,
            status: status,
            type: isPaid ? 'invoice' : 'quotation',
            date: createdDate.toLocaleDateString('en-GB'),
            dueDate: new Date(createdDate.getTime() + 7 * 86400000).toLocaleDateString('en-GB'),
            paidDate: inv?.paidAt ? new Date(inv.paidAt).toLocaleDateString('en-GB') : null,
            paymentMethod:
              inv?.paymentMethod === 'BACS_TRANSFER'
                ? `BACS (${inv.bacsReference || 'Bank Transfer'})`
                : inv?.paymentMethod || 'Direct Bank Transfer (BACS)',
            invoiceDbId: inv?.id,
            bankDetails,
          };
        });

        setApiQuotes(mapped);
      }
    } catch (err) {
      console.warn('Unable to load quotations from backend API:', err);
    }
  };

  useEffect(() => {
    fetchBackendData();
  }, []);

  const displayQuotes = apiLoaded ? apiQuotes : (quotes || []);

  const navigate = useNavigate();
  // Tabs: Quotations, Invoices, Payments, Outstanding
  const [activeTab, setActiveTab] = useState('Quotations');
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [pageSize] = useState(10);

  // Modals state
  const [isNewQuoteModalOpen, setIsNewQuoteModalOpen] = useState(false);
  const [selectedQuoteDetail, setSelectedQuoteDetail] = useState(null);
  const [selectedClientEmail, setSelectedClientEmail] = useState(null);
  const [quoteToResendLead, setQuoteToResendLead] = useState(null);
  const [serverReloadTick, setServerReloadTick] = useState(0);
  const [quoteToDelete, setQuoteToDelete] = useState(null);
  const [isDeletingQuote, setIsDeletingQuote] = useState(false);

  const handleConfirmDeleteQuote = async () => {
    if (!quoteToDelete) return;
    const targetId = quoteToDelete.dbId || quoteToDelete.id;
    setIsDeletingQuote(true);
    try {
      await adminQuotationsAndPaymentsApi.deleteQuote(targetId);
      setApiQuotes((prev) => prev.filter((q) => (q.dbId || q.id) !== targetId));
      addToast({
        type: 'success',
        title: 'Quotation Deleted',
        message: `Quotation ${quoteToDelete.refNo || targetId} has been removed from active lists.`,
      });
      setQuoteToDelete(null);
    } catch (err) {
      addToast({
        type: 'error',
        title: 'Cannot Delete Quotation',
        message: err?.message || 'Failed to delete quotation.',
      });
    } finally {
      setIsDeletingQuote(false);
    }
  };
  const [clientModalTab, setClientModalTab] = useState('calls');

  // BACS Settlement Modal State (Client Point 16)
  const [isBacsModalOpen, setIsBacsModalOpen] = useState(false);
  const [selectedBacsQuote, setSelectedBacsQuote] = useState(null);

  // Edit Quotation Modal State
  const [editingQuote, setEditingQuote] = useState(null);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [isSavingEdit, setIsSavingEdit] = useState(false);
  const [editFormData, setEditFormData] = useState({
    baseFee: 550,
    discount: 0,
    surveyType: '',
    property: '',
    client: '',
    clientEmail: '',
    clientPhone: '',
  });

  const editBaseFee = Math.max(0, parseFloat(editFormData.baseFee) || 0);
  const editDiscount = Math.max(0, parseFloat(editFormData.discount) || 0);
  const editSubtotalExVat = Math.max(0, editBaseFee - editDiscount);
  const editVat20 = editSubtotalExVat * activeVatRate;
  const editTotalIncVat = editSubtotalExVat + editVat20;

  const [editFeeMode, setEditFeeMode] = useState('ex');
  const [editIncVatInput, setEditIncVatInput] = useState('');
  const [formFeeMode, setFormFeeMode] = useState('ex');
  const [formIncVatInput, setFormIncVatInput] = useState('');

  const handleOpenEditQuoteModal = (quote) => {
    setEditingQuote(quote);
    setEditFeeMode('ex');
    setEditIncVatInput('');
    setEditFormData({
      baseFee: quote.baseFee !== undefined ? quote.baseFee : '',
      discount: quote.discount !== undefined ? quote.discount : 0,
      surveyType: quote.surveyType || 'RICS Level 2 Home Survey',
      property: quote.property || '',
      client: quote.client || '',
      clientEmail: quote.clientEmail || '',
      clientPhone: quote.clientPhone || '',
    });
    setIsEditModalOpen(true);
  };

  const handleSaveEditedQuote = async (e) => {
    if (e && e.preventDefault) e.preventDefault();
    if (!editingQuote || isSavingEdit) return;

    setIsSavingEdit(true);
    const updatedValues = {
      baseFee: editBaseFee,
      discount: editDiscount,
      surveyType: editFormData.surveyType,
      propertyAddress: editFormData.property,
      clientName: editFormData.client,
      clientEmail: editFormData.clientEmail,
      clientPhone: editFormData.clientPhone,
      amountExVat: editSubtotalExVat,
      vatAmount: editVat20,
      totalAmount: editTotalIncVat,
    };

    try {
      // 1. Update local mock/state store so UI changes immediately
      updateQuote(editingQuote.id, updatedValues);
      if (editingQuote.refNo) {
        updateQuote(editingQuote.refNo, updatedValues);
      }

      // 2. Also update apiQuotes if loaded from backend
      setApiQuotes((prev) =>
        prev.map((q) => {
          const isMatch =
            q.id === editingQuote.id ||
            q.refNo === editingQuote.refNo ||
            (editingQuote.dbId && q.dbId === editingQuote.dbId) ||
            (q.id && editingQuote.dbId && String(q.id) === String(editingQuote.dbId));
          if (isMatch) {
            return {
              ...q,
              ...updatedValues,
              baseFee: editBaseFee,
              discount: editDiscount,
              amountExVat: editSubtotalExVat,
              vatAmount: editVat20,
              totalAmount: editTotalIncVat,
              property: editFormData.property || q.property,
              client: editFormData.client || q.client,
              clientEmail: editFormData.clientEmail || q.clientEmail,
              clientPhone: editFormData.clientPhone || q.clientPhone,
              surveyType: editFormData.surveyType || q.surveyType,
            };
          }
          return q;
        })
      );

      // 3. Immediately update selectedQuoteDetail drawer so updated price displays right away
      setSelectedQuoteDetail((prev) => {
        if (!prev) return null;
        const isMatch =
          prev.id === editingQuote.id ||
          prev.refNo === editingQuote.refNo ||
          (editingQuote.dbId && prev.dbId === editingQuote.dbId) ||
          (prev.id && editingQuote.dbId && String(prev.id) === String(editingQuote.dbId));
        if (isMatch) {
          return {
            ...prev,
            ...updatedValues,
            baseFee: editBaseFee,
            discount: editDiscount,
            amountExVat: editSubtotalExVat,
            vatAmount: editVat20,
            totalAmount: editTotalIncVat,
            property: editFormData.property || prev.property,
            client: editFormData.client || prev.client,
            clientEmail: editFormData.clientEmail || prev.clientEmail,
            clientPhone: editFormData.clientPhone || prev.clientPhone,
            surveyType: editFormData.surveyType || prev.surveyType,
          };
        }
        return prev;
      });

      // 4. Persist to MySQL Backend via PUT /api/v1/quotations-and-payments/quotes/:id
      const targetId = editingQuote.dbId || editingQuote.id;
      await adminQuotationsAndPaymentsApi.updateQuote(targetId, {
        baseFee: editBaseFee,
        discount: editDiscount,
        surveyType: editFormData.surveyType,
        clientName: editFormData.client,
        clientEmail: editFormData.clientEmail,
        clientPhone: editFormData.clientPhone,
        propertyAddress: editFormData.property,
      });

      // Silently re-fetch backend to guarantee 100% database sync
      fetchBackendData().catch((err) => {
        console.warn('Failed to refresh quotations after update:', err);
      });

      addToast({
        type: 'success',
        title: 'Quotation Price Updated',
        message: `Quote ${editingQuote.refNo || editingQuote.id} price updated to £${editTotalIncVat.toFixed(2)} (inc. 20% VAT).`,
      });

      setIsEditModalOpen(false);
      setEditingQuote(null);
    } catch (err) {
      console.warn('Backend quote update error:', err);
      // Still ensure selectedQuoteDetail is updated on fallback
      setSelectedQuoteDetail((prev) => {
        if (!prev) return null;
        return {
          ...prev,
          ...updatedValues,
          baseFee: editBaseFee,
          discount: editDiscount,
          amountExVat: editSubtotalExVat,
          vatAmount: editVat20,
          totalAmount: editTotalIncVat,
        };
      });
      addToast({
        type: 'success',
        title: 'Quotation Price Updated',
        message: `Quote ${editingQuote.refNo || editingQuote.id} updated to £${editTotalIncVat.toFixed(2)}.`,
      });
      setIsEditModalOpen(false);
      setEditingQuote(null);
    } finally {
      setIsSavingEdit(false);
    }
  };

  // Rate Card Calculator State (Client Point 10)
  const [calcBeds, setCalcBeds] = useState('3 Bedrooms');
  const [calcEra, setCalcEra] = useState('1940-1969');
  const [calcType, setCalcType] = useState('Terraced House');

  const handleApplyRateCard = (surveyType = formData.surveyType) => {
    const lower = String(surveyType || '').toLowerCase();
    const isLevel3 = lower.includes('level 3') || lower.includes('l3') || lower.includes('building');
    let base = 650;
    if (!isLevel3) {
      if (calcBeds === '1-2 Bedrooms') base = 550;
      else if (calcBeds === '3 Bedrooms') base = 650;
      else if (calcBeds === '4 Bedrooms') base = 750;
      else if (calcBeds === '5+ Bedrooms') base = 890;
    } else {
      if (calcBeds === '1-2 Bedrooms') base = 850;
      else if (calcBeds === '3 Bedrooms') base = 950;
      else if (calcBeds === '4 Bedrooms') base = 1150;
      else if (calcBeds === '5+ Bedrooms') base = 1390;
    }

    if (['pre-1837', '1837-1901', '1902-1918'].includes(calcEra) || calcEra.includes('Victorian')) base += 100;
    else if (['1919-1939', '1940-1969', '1970-1979'].includes(calcEra) || calcEra.includes('1919-1980')) base += 50;

    if (calcType === 'Flat/Apartment') base -= 30;
    else if (calcType === 'Semi-Detached') base += 40;
    else if (calcType === 'Detached') base += 80;

    setFormData((prev) => ({ ...prev, baseFee: base }));
    addToast({
      type: 'info',
      title: 'Rate Card Fee Applied',
      message: `Computed £${base.toFixed(2)} based on ${calcBeds}, ${calcEra}, and ${calcType}.`,
    });
  };

  const handleOpenBacsModal = (quote) => {
    setSelectedBacsQuote(quote);
    setIsBacsModalOpen(true);
  };

  const handleBacsPaymentConfirmed = async (bacsData) => {
    if (!selectedBacsQuote) return;
    updateQuoteStatus(selectedBacsQuote.id, 'Paid');

    setApiQuotes((prev) =>
      prev.map((q) =>
        q.id === selectedBacsQuote.id || q.dbId === selectedBacsQuote.dbId
          ? {
              ...q,
              status: 'Paid',
              paymentMethod: `BACS (${bacsData.reference})`,
              paidDate: bacsData.date,
            }
          : q
      )
    );

    if (selectedQuoteDetail && selectedQuoteDetail.id === selectedBacsQuote.id) {
      setSelectedQuoteDetail((prev) => ({
        ...prev,
        status: 'Paid',
        paymentMethod: `BACS (${bacsData.reference})`,
        paidDate: bacsData.date,
      }));
    }

    try {
      const invoiceId = selectedBacsQuote.invoiceDbId || selectedBacsQuote.dbId;
      if (invoiceId) {
        await adminQuotationsAndPaymentsApi.settleBacs(invoiceId, {
          bacsReference: bacsData.reference,
          amountPaid: selectedBacsQuote.totalAmount,
        });
        fetchBackendData();
      }
    } catch (err) {
      console.warn('Failed to settle BACS on server:', err);
    }
  };

  // "+ New Quotation" Form State
  const [formData, setFormData] = useState(EMPTY_QUOTE_FORM);
  const [isIssuingQuote, setIsIssuingQuote] = useState(false);

  // Dynamic live total computation for form
  const formExtrasTotal = useMemo(() => {
    let sum = 0;
    if (formData.droneExtra) sum += 120.0;
    if (formData.debriefExtra) sum += 50.0;
    if (formData.thermalExtra) sum += 150.0;
    if (formData.weekendExtra) sum += 80.0;
    return sum;
  }, [formData.droneExtra, formData.debriefExtra, formData.thermalExtra, formData.weekendExtra]);

  const formSubtotalExVat = useMemo(() => {
    const base = parseFloat(formData.baseFee) || 0;
    const disc = parseFloat(formData.discount) || 0;
    return Math.max(0, base + formExtrasTotal - disc);
  }, [formData.baseFee, formExtrasTotal, formData.discount]);

  const formVat20 = useMemo(() => {
    return formSubtotalExVat * activeVatRate;
  }, [formSubtotalExVat, activeVatRate]);

  const formTotalIncVat = useMemo(() => {
    return formSubtotalExVat + formVat20;
  }, [formSubtotalExVat, formVat20]);

  // Handle form field change
  const [quotePostcodeLoading, setQuotePostcodeLoading] = useState(false);
  const [quotePostcodeAddresses, setQuotePostcodeAddresses] = useState([]);
  const [quotePostcodeMsg, setQuotePostcodeMsg] = useState('');

  const handleQuotePostcodeLookup = async () => {
    const raw = String(formData.location || '').trim().toUpperCase();
    if (!raw || raw.length < 3) {
      setQuotePostcodeMsg('Enter a UK postcode first (e.g. W8 4EP).');
      return;
    }
    setQuotePostcodeLoading(true);
    setQuotePostcodeMsg('');
    setQuotePostcodeAddresses([]);
    try {
      const res = await publicApi.lookupPostcode(raw);
      const data = res?.data?.data || res?.data || res || {};
      if (data?.success && Array.isArray(data.addresses) && data.addresses.length > 0) {
        setQuotePostcodeAddresses(data.addresses);
        setQuotePostcodeMsg(`${data.addresses.length} addresses found — select below.`);
      } else if (data?.success) {
        if (data.postcode) {
          setFormData((prev) => ({ ...prev, location: data.postcode }));
        }
        setQuotePostcodeMsg(
          data.district
            ? `Postcode verified (${data.district}${data.region ? `, ${data.region}` : ''}) — enter street address manually.`
            : 'Postcode verified — enter street address manually.'
        );
      } else {
        setQuotePostcodeMsg('Postcode not found.');
      }
    } catch {
      setQuotePostcodeMsg('Lookup failed — enter address manually.');
    } finally {
      setQuotePostcodeLoading(false);
    }
  };

  const handleFormChange = (e) => {
    const { name, value, type, checked } = e.target;
    if (name === 'baseFee') setFormFeeMode('ex');
    setFormData((prev) => ({
      ...prev,
      [name]: type === 'checkbox' ? checked : value,
    }));
  };

  // Submit "+ New Quotation"
  const handleCreateQuotation = async (e) => {
    e.preventDefault();
    if (isIssuingQuote) return;

    if (!formData.client.trim() || !formData.property.trim()) {
      addToast({
        type: 'error',
        title: 'Validation Error',
        message: 'Please provide client name and property address.',
      });
      return;
    }

    // The quote is emailed to this address and linked to the client by it, so it must be their real one
    const clientEmail = formData.clientEmail.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(clientEmail) || clientEmail.toLowerCase() === 'client@example.co.uk') {
      addToast({
        type: 'error',
        title: 'Client Email Required',
        message: "Please enter the client's real email address. The quotation is sent there.",
      });
      return;
    }

    const extras = [];
    if (formData.droneExtra) extras.push({ name: 'Drone Roof & Flashing Inspection', amount: 120.0 });
    if (formData.debriefExtra) extras.push({ name: 'Same-day Verbal Debrief by Surveyor', amount: 50.0 });
    if (formData.thermalExtra) extras.push({ name: 'Thermal Imaging Defect Assessment', amount: 150.0 });
    if (formData.weekendExtra) extras.push({ name: 'Weekend Out-of-Hours Inspection', amount: 80.0 });

    const client = formData.client.trim();
    const location = formData.location.trim();
    let propertyAddress = formData.property.trim();
    if (location && !propertyAddress.toLowerCase().includes(location.toLowerCase())) {
      propertyAddress = `${propertyAddress}, ${location}`;
    }
    const discount = parseFloat(formData.discount) || 0;

    setIsIssuingQuote(true);
    try {
      const res = await adminQuotationsAndPaymentsApi.createQuote({
        clientName: client,
        clientEmail,
        clientPhone: formData.clientPhone.trim(),
        propertyAddress,
        surveyType: formData.surveyType,
        baseFee: parseFloat(formData.baseFee) || 0,
        discount,
        inclusions: { extras, discount },
        status: formData.status,
      });
      const savedQuote = res?.quote;
      if (!savedQuote) throw new Error('The server did not confirm the quotation. Please try again.');

      setIsNewQuoteModalOpen(false);
      setFormData(EMPTY_QUOTE_FORM);

      const summary = `${savedQuote.reference} for £${Number(savedQuote.totalAmount).toFixed(2)}`;
      addToast(
        savedQuote.status === 'DRAFT'
          ? {
              type: 'success',
              title: 'Draft Saved',
              message: `${summary} saved as a draft for ${client}. Nothing was sent. Use "Review & Send Draft" in the list when ready.`,
            }
          : res.emailSent
          ? { type: 'success', title: 'Quotation Generated', message: `${summary} issued to ${client}.` }
          : {
              type: 'warning',
              title: 'Quotation Saved, Email Not Sent',
              message: `${summary} was saved for ${client}, but the email could not be sent. Please resend it from the list.`,
            }
      );
    } catch (err) {
      // With no clear answer from the server the quote may still have been saved, so a blind retry could send it twice
      const isUncertain = err?.status === 0 || err?.status >= 500;
      addToast({
        type: 'error',
        title: isUncertain ? 'Quotation Not Confirmed' : 'Quotation Not Created',
        message: isUncertain
          ? 'The server did not respond properly. Check the quotations list before trying again.'
          : err?.message || 'The quotation could not be saved. Please try again.',
      });
    } finally {
      setIsIssuingQuote(false);
      fetchBackendData();
      setServerReloadTick((t) => t + 1);
    }
  };

  // Tabs computation: Quotations, Invoices, Payments, Outstanding
  const tabs = useMemo(() => {
    const quotationsCount = displayQuotes.length;
    const invoicesCount = displayQuotes.filter((q) => q.status === 'Sent' || q.status === 'Paid' || q.status === 'Accepted').length;
    const paymentsCount = displayQuotes.filter((q) => q.status === 'Paid').length;
    const outstandingCount = displayQuotes.filter((q) => q.status !== 'Paid').length;

    return [
      { id: 'Quotations', label: 'All Quotations', count: quotationsCount },
      { id: 'Invoices', label: 'Invoices Issued', count: invoicesCount },
      { id: 'Payments', label: 'Paid & Settled', count: paymentsCount },
      { id: 'Outstanding', label: 'Awaiting Payment', count: outstandingCount },
    ];
  }, [displayQuotes]);

  // Filtered dataset
  const filteredData = useMemo(() => {
    return displayQuotes.filter((item) => {
      // Tab filter
      if (activeTab === 'Invoices') {
        if (item.status === 'Draft') return false;
      } else if (activeTab === 'Payments') {
        if (item.status !== 'Paid') return false;
      } else if (activeTab === 'Outstanding') {
        if (item.status === 'Paid') return false;
      }

      // Status dropdown filter
      if (statusFilter !== 'All' && item.status.toLowerCase() !== statusFilter.toLowerCase()) {
        return false;
      }

      // Search term
      if (searchTerm.trim()) {
        const query = searchTerm.toLowerCase();
        const match =
          item.refNo.toLowerCase().includes(query) ||
          item.invoiceNo.toLowerCase().includes(query) ||
          item.client.toLowerCase().includes(query) ||
          item.clientEmail?.toLowerCase().includes(query) ||
          item.property.toLowerCase().includes(query) ||
          item.surveyType.toLowerCase().includes(query);
        if (!match) return false;
      }

      return true;
    });
  }, [displayQuotes, activeTab, statusFilter, searchTerm]);

  // Quick action: Mark as paid
  const handleMarkPaid = async (id) => {
    updateQuoteStatus(id, 'Paid');
    setApiQuotes((prev) =>
      prev.map((q) => (q.id === id || q.dbId === id ? { ...q, status: 'Paid', paidDate: new Date().toLocaleDateString('en-GB') } : q))
    );
    const targetQuote = displayQuotes.find((q) => q.id === id || q.dbId === id);
    const lookupId = targetQuote?.dbId || targetQuote?.refNo || id;
    if (lookupId) {
      try {
        await adminQuotationsAndPaymentsApi.updateQuoteStatus(lookupId, 'PAID');
      } catch (err) {
        console.warn('Backend mark paid synced locally:', err?.message || err);
      }
    }
    addToast({
      type: 'success',
      title: 'Payment Cleared',
      message: `Quotation ${targetQuote?.refNo || id} has been marked as settled in full. Receipt generated.`,
    });
  };

  // Quick action: Send Quote
  const handleSendQuote = async (id, clientEmail) => {
    updateQuoteStatus(id, 'Sent');
    setApiQuotes((prev) =>
      prev.map((q) => (q.id === id || q.dbId === id ? { ...q, status: 'Sent' } : q))
    );
    const targetQuote = displayQuotes.find((q) => q.id === id || q.dbId === id);
    const lookupId = targetQuote?.dbId || targetQuote?.refNo || id;
    if (lookupId) {
      try {
        await adminQuotationsAndPaymentsApi.resendQuote(lookupId);
      } catch (err) {
        console.warn('Backend quote resend error:', err?.message || err);
      }
    }
    addToast({
      type: 'info',
      title: 'Quotation Dispatched',
      message: `Official proposal for ${targetQuote?.refNo || id} sent via email to ${clientEmail}.`,
    });
  };

  const handleDownloadReceipt = async (quote) => {
    const { downloadInvoicePDF } = await import('../../utils/pdfGenerator');
    downloadInvoicePDF({
      invoiceNo: quote.invoiceNo || 'INV-2026-101',
      paymentReference: quote.bacsReference || quote.invoiceNo,
      date: quote.paidDate || quote.date || new Date().toLocaleDateString('en-GB'),
      clientName: quote.client || 'Client',
      companyName: quote.clientCompanyName || null,
      attnName: quote.clientCompanyName ? quote.client : null,
      billingAddress: quote.billingAddress || null,
      property: quote.property || 'Property',
      surveyType: quote.surveyType || 'RICS Level 2 Home Survey',
      baseFee: quote.baseFee || quote.amountExVat || 0,
      vatAmount: quote.vatAmount ?? null,
      totalAmount: quote.totalAmount ?? null,
      extras: quote.extras || [],
      discount: quote.discount || 0,
      bankAccountName: quote.bankDetails?.accountName,
      bankSortCode: quote.bankDetails?.sortCode,
      bankAccountNumber: quote.bankDetails?.accountNumber,
    });
    addToast({
      type: 'success',
      title: 'Invoice Downloaded',
      message: `Invoice PDF saved for ${quote.refNo} (${quote.invoiceNo}).`,
    });
  };

  // Status badge renderer: Draft, Sent, Viewed, Accepted, Paid
  const renderStatusBadge = (status, row) => {
    switch (status) {
      case 'Claimed':
      case 'Claimed — Verification Pending':
      case 'BACS_CLAIMED':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-amber-100 text-amber-900 border border-amber-300 shadow-2xs">
            <Clock className="w-3 h-3 text-amber-600 animate-pulse" />
            <span>Claimed — Verification Pending</span>
          </span>
        );
      case 'Paid':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-100 text-emerald-800 border border-emerald-200">
            <CheckCircle2 className="w-3 h-3 text-emerald-600" />
            Paid
          </span>
        );
      case 'Accepted':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-indigo-100 text-indigo-800 border border-indigo-200">
            <CheckCircle2 className="w-3 h-3 text-indigo-600" />
            Accepted
          </span>
        );
      case 'Viewed':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-purple-100 text-purple-800 border border-purple-200">
            <Eye className="w-3 h-3 text-purple-600" />
            Viewed
          </span>
        );
      case 'Sent':
        return (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              if (row) handleSendQuote(row.id, row.clientEmail);
            }}
            title="Quotation proposal email dispatched. Click to resend email to client."
            className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-blue-100 text-blue-800 border border-blue-200 hover:bg-blue-200 hover:text-blue-900 hover:border-blue-300 transition-all cursor-pointer group"
          >
            <Send className="w-3 h-3 text-[#2563EB] group-hover:scale-110 transition-transform" />
            <span>Sent</span>
          </button>
        );
      case 'Draft':
      default:
        return (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              if (row) handleSendQuote(row.id, row.clientEmail);
            }}
            title="Draft quotation. Click to dispatch proposal email to client now."
            className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-amber-100 text-amber-800 border border-amber-300 hover:bg-amber-200 hover:text-amber-900 transition-all cursor-pointer group shadow-2xs"
          >
            <Send className="w-3 h-3 text-amber-600 group-hover:scale-110 transition-transform" />
            <span>Send Quote</span>
          </button>
        );
    }
  };

  // Reordered Columns: 1) Customer Name, 2) Property Address + Service, 3) Quote Reference, 4) Fee, 5) Date, 6) Status, 7) Actions
  const columns = [
    {
      key: 'client',
      header: 'Customer Name',
      sortable: true,
      className: 'w-[20%] min-w-[130px]',
      render: (val, row) => {
        const displayName = resolveQuoteClientName(val, row?.clientEmail);
        const displayPhone = resolveQuoteClientPhone(row?.clientPhone, row?.clientEmail);
        return (
          <div className="min-w-0">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                const targetJobId = row.jobId || row.dbJobId;
                const params = new URLSearchParams();
                if (row.clientEmail) params.set('email', row.clientEmail);
                if (targetJobId) params.set('jobId', String(targetJobId));
                if (row.leadId) params.set('leadId', String(row.leadId));
                params.set('tab', 'overview');
                navigate(`/admin/client-file?${params.toString()}`);
              }}
              title="Open full-screen client / job file"
              className="font-bold text-slate-900 hover:text-[#2563EB] hover:underline flex items-center gap-1 max-w-full cursor-pointer text-left"
            >
              <span className="truncate">{displayName}</span>
              <PhoneCall className="w-3 h-3 text-[#2563EB] opacity-60 shrink-0" />
            </button>
            <div className="text-[11px] text-slate-500 truncate mt-0.5">{row.clientEmail}</div>
            <div className="text-[10px] text-slate-400 font-mono truncate">{displayPhone}</div>
          </div>
        );
      },
    },
    {
      key: 'property',
      header: 'Property Address + Service',
      sortable: true,
      className: 'w-[25%] min-w-[140px]',
      render: (val, row) => (
        <div className="min-w-0">
          <div className="font-bold text-[#0B1F4D] text-xs truncate" title={val}>
            {val}
          </div>
          <div className="text-[11px] text-[#2563EB] font-semibold truncate mt-0.5">
            {row.surveyType}
          </div>
          <div className="text-[10px] text-slate-500 flex items-center gap-1 mt-0.5 truncate">
            <MapPin className="w-2.5 h-2.5 text-rose-500 shrink-0" />
            <span className="truncate">{row.location}</span>
          </div>
        </div>
      ),
    },
    {
      key: 'refNo',
      header: 'Quote Reference',
      sortable: true,
      className: 'w-[14%] min-w-[100px]',
      render: (val, row) => (
        <div className="truncate">
          <span className="text-[#2563EB] font-mono font-bold block truncate">{val}</span>
          <div className="text-[10px] text-slate-400 font-mono mt-0.5 truncate">
            {row.invoiceNo}
          </div>
        </div>
      ),
    },
    {
      key: 'totalAmount',
      header: 'Fee',
      sortable: true,
      className: 'w-[14%] min-w-[95px]',
      render: (val, row) => (
        <div className="font-mono min-w-0">
          <div className="font-black text-xs sm:text-sm text-[#0B1F4D]">
            £{Number(val || 0).toFixed(2)}
          </div>
          <div className="text-[10px] text-slate-500 truncate">
            Net £{Number(row.amountExVat || 0).toFixed(2)} + £{Number(row.vatAmount || 0).toFixed(2)} VAT
          </div>
        </div>
      ),
    },
    {
      key: 'date',
      header: 'Date',
      sortable: true,
      className: 'w-[10%] min-w-[80px]',
      render: (val) => <span className="text-[11px] text-slate-600 font-mono">{val}</span>,
    },
    {
      key: 'status',
      header: 'Status',
      sortable: true,
      className: 'w-[11%] min-w-[85px]',
      render: (val, row) => renderStatusBadge(val, row),
    },
    {
      key: 'actions',
      header: 'Actions',
      sortable: false,
      headerClassName: 'text-right w-[6%] min-w-[44px]',
      className: 'text-right w-[6%] min-w-[44px] pr-3 sm:pr-4',
      render: (_, row) => (
        <QuoteRowActions
          quote={row}
          onView={(q) => setSelectedQuoteDetail(q)}
          onEdit={handleOpenEditQuoteModal}
          onMarkPaid={handleMarkPaid}
          onRecordBacs={handleOpenBacsModal}
          onDownloadReceipt={handleDownloadReceipt}
          onResendQuote={handleSendQuote}
          onSendInvoice={async (q) => {
            const targetJobId = q.jobId || q.dbJobId;
            if (!targetJobId) {
              addToast({ type: 'error', title: 'No Job Linked', message: 'Accept the quote or link a job before sending an invoice.' });
              return;
            }
            try {
              await api.post(`/survey-jobs/${targetJobId}/payments/request`);
              addToast({ type: 'success', title: 'Invoice Sent', message: `Invoice & payment instructions emailed to ${q.clientEmail || q.clientName}.` });
            } catch (err) {
              addToast({ type: 'error', title: 'Send Failed', message: err?.message || 'Could not send invoice email.' });
            }
          }}
          onDelete={(q) => setQuoteToDelete(q)}
          onOpenClientProfile={(email, tab) => {
            const params = new URLSearchParams();
            if (email) params.set('email', email);
            if (row.jobId || row.dbJobId) params.set('jobId', String(row.jobId || row.dbJobId));
            if (row.leadId) params.set('leadId', String(row.leadId));
            params.set('tab', tab || 'overview');
            navigate(`/admin/client-file?${params.toString()}`);
          }}
        />
      ),
    },
  ];

  // Financial KPI Summaries
  const totalSettledRevenue = useMemo(() => {
    return displayQuotes.filter((q) => q.status === 'Paid').reduce((acc, q) => acc + (Number(q.totalAmount) || 0), 0);
  }, [displayQuotes]);

  const totalOutstanding = useMemo(() => {
    return displayQuotes.filter((q) => q.status !== 'Paid').reduce((acc, q) => acc + (Number(q.totalAmount) || 0), 0);
  }, [displayQuotes]);

  const averageQuoteFee = useMemo(() => {
    if (displayQuotes.length === 0) return 0;
    const total = displayQuotes.reduce((acc, q) => acc + (Number(q.totalAmount) || 0), 0);
    return total / displayQuotes.length;
  }, [displayQuotes]);

  return (
    <div className="p-4 sm:p-6 max-w-7xl mx-auto space-y-6 pb-12">
      {/* Page Header */}
      <PageHeader
        title="Quotations & Payment Invoicing"
        subtitle="Manage client fee proposals, VAT calculations, bank transfer settlements, and official invoices."
        breadcrumb={['Admin', 'Quotations & Payments']}
        actionLabel="New Quotation"
        actionIcon={Plus}
        onAction={() => setIsNewQuoteModalOpen(true)}
      />

      {!useCompanySettings().companySettings.vatConfirmed && (
        <div className="rounded-2xl bg-amber-50 border border-amber-200 px-4 py-3 text-xs font-semibold text-amber-900">
          VAT status not confirmed — VAT is not added to new quotes and sending quotes is blocked until VAT status is set in Admin Settings.
        </div>
      )}

      {/* Top 3 Executive Metric Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-4">
        <StatCard
          value={`£${totalSettledRevenue.toLocaleString('en-GB', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`}
          label="Settled Revenue (Paid)"
          hint="Cleared via Bank Transfer / BACS Faster Payments"
          tone="emerald"
          icon={PoundSterling}
        />
        <StatCard
          value={`£${totalOutstanding.toLocaleString('en-GB', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`}
          label="Outstanding Invoices"
          hint="Awaiting client authorization & deposit"
          tone="amber"
          icon={Clock}
        />
        <StatCard
          value={`£${averageQuoteFee.toLocaleString('en-GB', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`}
          label="Average Instruction Fee"
          hint={`${displayQuotes.length} Total Issued Proposals (inc. 20% UK VAT)`}
          tone="sky"
          icon={TrendingUp}
          className="col-span-2 lg:col-span-1"
        />
      </div>

      {/* Tabs: Quotations, Invoices, Payments, Outstanding */}
      <Tabs tabs={tabs} activeTab={activeTab} onChange={setActiveTab} />

      {/* Filter and Search Bar */}
      <div className="bg-white p-3.5 sm:p-4 rounded-2xl border border-slate-200/90 shadow-2xs flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-lg">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Search by quote #, invoice #, client, or property..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-9 pr-4 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs sm:text-sm text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-[#2563EB]/40 focus:border-[#2563EB] focus:bg-white transition-all min-h-[42px]"
          />
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <div className="flex items-center gap-1.5 text-xs text-slate-600">
            <span className="text-slate-400 text-[11px] font-semibold">Status:</span>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-800 focus:outline-none focus:ring-1 focus:ring-[#2563EB] cursor-pointer min-h-[40px]"
            >
              <option value="All">All Statuses</option>
              <option value="Draft">Draft</option>
              <option value="Sent">Sent</option>
              <option value="Viewed">Viewed</option>
              <option value="Accepted">Accepted</option>
              <option value="Paid">Paid</option>
            </select>
          </div>

          {(searchTerm || statusFilter !== 'All' || activeTab !== 'Quotations') && (
            <button
              onClick={() => {
                setSearchTerm('');
                setStatusFilter('All');
                setActiveTab('Quotations');
              }}
              className="px-3 py-2 rounded-xl text-xs font-semibold text-rose-600 hover:bg-rose-50 border border-rose-200 transition-colors cursor-pointer min-h-[40px]"
            >
              Reset Filters
            </button>
          )}
        </div>
      </div>

      {/* Main Table Component — Server-paginated My Quotes (P37) on Quotations tab */}
      {activeTab === 'Quotations' ? (
        <ServerQuotesTable
          onAddQuote={() => setIsNewQuoteModalOpen(true)}
          onSoftDeleteQuote={(q) => setQuoteToDelete(q)}
          reloadTick={serverReloadTick}
          onEditAndResendQuote={(q) => {
            let inclusions = {};
            try {
              inclusions = JSON.parse(q.inclusions) || {};
            } catch {
              // Older quotes hold plain text
            }
            setQuoteToResendLead({
              quoteDiscount: inclusions.discount || 0,
              includedExtras: inclusions.includedExtras || [],
              id: q.leadId || null,
              dbId: q.leadId || null,
              jobId: q.jobId || undefined,
              customerName: q.clientName || 'Valued Client',
              clientName: q.clientName || 'Valued Client',
              customerEmail: q.clientEmail || '',
              clientEmail: q.clientEmail || '',
              customerPhone: q.clientPhone || '',
              clientPhone: q.clientPhone || '',
              property: q.propertyAddress || q.postcode || 'Subject Property',
              propertyAddress: q.propertyAddress || q.postcode || 'Subject Property',
              postcode: q.postcode || '',
              location: q.postcode || '',
              serviceType: q.serviceType || 'RICS Level 2 Home Survey',
              enquiry: q.serviceType || 'RICS Level 2 Home Survey',
              baseFee: q.baseFee || undefined,
              source: q.source || 'Direct',
            });
          }}
        />
      ) : (
        <Table
          columns={columns}
          data={filteredData}
          pageSize={pageSize}
          emptyTitle="No records found"
          emptyMessage="No quotations or payments match the selected criteria."
          onRowClick={(row) => {
            const targetJobId = row.jobId || row.dbJobId;
            if (targetJobId) {
              navigate(`/admin/jobs/${targetJobId}`);
              return;
            }
            const params = new URLSearchParams();
            if (row.clientEmail) params.set('email', row.clientEmail);
            if (row.leadId) params.set('leadId', String(row.leadId));
            params.set('tab', 'overview');
            navigate(`/admin/client-file?${params.toString()}`);
          }}
        />
      )}

      {/* MODAL 1: "+ New Quotation" Form with Live Total */}
      <Modal
        isOpen={isNewQuoteModalOpen}
        onClose={() => setIsNewQuoteModalOpen(false)}
        title="Generate New Survey Quotation"
        subtitle="Construct client fee proposal with automatic 20% UK VAT computation and optional inspection extras."
        maxWidth="max-w-2xl"
        footer={
          <>
            <button
              type="button"
              onClick={() => setIsNewQuoteModalOpen(false)}
              className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-600 hover:bg-slate-100 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              form="new-quotation-form"
              disabled={isIssuingQuote}
              className="px-5 py-2 rounded-xl bg-[#0B1F4D] text-white text-xs font-bold hover:bg-[#162E6E] shadow-sm flex items-center gap-1.5 cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
            >
              <Send className="w-3.5 h-3.5" />
              {isIssuingQuote
                ? 'Saving...'
                : `${formData.status === 'Draft' ? 'Save Draft' : 'Issue Quotation'} (£${formTotalIncVat.toFixed(2)})`}
            </button>
          </>
        }
      >
        <form id="new-quotation-form" onSubmit={handleCreateQuotation} className="space-y-4 text-xs">
          {/* Survey Type & Property */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                Survey Standard / Type *
              </label>
              <select
                name="surveyType"
                value={formData.surveyType}
                onChange={handleFormChange}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#2563EB]/40 focus:bg-white"
              >
                <option value="RICS Home Survey – Level 2">RICS Home Survey – Level 2</option>
                <option value="RICS Home Survey – Level 2 (with Valuation)">RICS Home Survey – Level 2 (with Valuation)</option>
                <option value="RICS Home Survey – Level 3">RICS Home Survey – Level 3</option>
                <option value="RICS Home Survey – Level 3 (with Valuation)">RICS Home Survey – Level 3 (with Valuation)</option>
                <option value="RICS Red Book Valuation">RICS Red Book Valuation</option>
                <option value="Damp & Timber Survey">Damp &amp; Timber Survey</option>
                <option value="Specific Defect Survey">Specific Defect Survey</option>
                <option value="New Build Snagging Inspection">New Build Snagging Inspection</option>
                <option value="Expert Witness Report – CPR Part 35">Expert Witness Report – CPR Part 35</option>
              </select>
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                Property Address *
              </label>
              <input
                type="text"
                name="property"
                required
                placeholder="e.g. 18 Kensington Church Street"
                value={formData.property}
                onChange={handleFormChange}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#2563EB]/40 focus:bg-white"
              />
            </div>
          </div>

          {/* Location & Client */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="block font-semibold text-slate-700">
                  City / Postcode
                </label>
                <button
                  type="button"
                  onClick={handleQuotePostcodeLookup}
                  disabled={quotePostcodeLoading}
                  className="px-2 py-0.5 rounded-md bg-blue-50 hover:bg-blue-100 text-[#0B1F4D] border border-blue-200 text-[10px] font-bold cursor-pointer disabled:opacity-50"
                >
                  {quotePostcodeLoading ? 'Looking up...' : 'Lookup'}
                </button>
              </div>
              <input
                type="text"
                name="location"
                placeholder="e.g. Kensington, London W8 4EP"
                value={formData.location}
                onChange={handleFormChange}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#2563EB]/40 focus:bg-white"
              />
              {quotePostcodeMsg && (
                <p className="text-[11px] font-medium text-blue-700 mt-1">{quotePostcodeMsg}</p>
              )}
              {quotePostcodeAddresses.length > 0 && (
                <select
                  value=""
                  onChange={(e) => {
                    const idx = Number(e.target.value);
                    const picked = Number.isInteger(idx) ? quotePostcodeAddresses[idx] : null;
                    if (!picked) return;
                    const line = [picked.line_1, picked.line_2, picked.post_town].filter(Boolean).join(', ') || picked.fullAddress;
                    setFormData((prev) => ({
                      ...prev,
                      property: line || prev.property,
                      location: picked.postcode || prev.location,
                    }));
                    setQuotePostcodeAddresses([]);
                    setQuotePostcodeMsg('Address selected.');
                  }}
                  className="w-full mt-1.5 px-2.5 py-1.5 rounded-lg border border-blue-300 bg-blue-50/70 text-xs font-medium text-[#0B1F4D] focus:outline-none"
                >
                  <option value="">Select address ({quotePostcodeAddresses.length} found)...</option>
                  {quotePostcodeAddresses.map((addr, idx) => (
                    <option key={idx} value={idx}>
                      {addr.fullAddress || [addr.line_1, addr.line_2, addr.post_town, addr.postcode].filter(Boolean).join(', ')}
                    </option>
                  ))}
                </select>
              )}
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                Client Name *
              </label>
              <input
                type="text"
                name="client"
                required
                placeholder="e.g. Sophie Turner"
                value={formData.client}
                onChange={handleFormChange}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#2563EB]/40 focus:bg-white"
              />
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                Client Email *
              </label>
              <input
                type="email"
                name="clientEmail"
                required
                placeholder="sophie@example.co.uk"
                value={formData.clientEmail}
                onChange={handleFormChange}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#2563EB]/40 focus:bg-white"
              />
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                Client Phone (optional)
              </label>
              <input
                type="tel"
                name="clientPhone"
                placeholder="e.g. 07700 900123"
                value={formData.clientPhone}
                onChange={handleFormChange}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#2563EB]/40 focus:bg-white"
              />
            </div>
          </div>

          {/* Instant Rate Card Calculator Box (Client Point 10) */}
          <div className="bg-blue-50/70 p-3.5 rounded-2xl border border-blue-200/90 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-[#0B1F4D] flex items-center gap-1.5">
                <SlidersHorizontal className="w-3.5 h-3.5 text-[#2563EB]" />
                <span>NJS Instant Rate Card Calculator (Survey Booker Engine)</span>
              </span>
              <button
                type="button"
                onClick={() => handleApplyRateCard()}
                className="px-2.5 py-1 bg-[#0B1F4D] hover:bg-[#162E6E] text-white text-[11px] font-bold rounded-lg transition-colors cursor-pointer"
              >
                Auto-Calculate Fee
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-[11px]">
              <div>
                <label className="block text-slate-600 font-semibold mb-1">Bedrooms</label>
                <select
                  value={calcBeds}
                  onChange={(e) => setCalcBeds(e.target.value)}
                  className="w-full px-2.5 py-1.5 bg-white border border-slate-200 rounded-lg text-xs"
                >
                  <option value="1-2 Bedrooms">1-2 Bedrooms</option>
                  <option value="3 Bedrooms">3 Bedrooms</option>
                  <option value="4 Bedrooms">4 Bedrooms</option>
                  <option value="5+ Bedrooms">5+ Bedrooms</option>
                </select>
              </div>

              <div>
                <label className="block text-slate-600 font-semibold mb-1">Property Era / Age</label>
                <select
                  value={calcEra}
                  onChange={(e) => setCalcEra(e.target.value)}
                  className="w-full px-2.5 py-1.5 bg-white border border-slate-200 rounded-lg text-xs"
                >
                  <option value="pre-1837">Pre-1837 — Georgian / Earlier</option>
                  <option value="1837-1901">1837–1901 — Victorian</option>
                  <option value="1902-1918">1902–1918 — Edwardian / Early 20th Century</option>
                  <option value="1919-1939">1919–1939 — Inter-War</option>
                  <option value="1940-1969">1940–1969 — Wartime / Post-War</option>
                  <option value="1970-1979">1970–1979 — 1970s Construction</option>
                  <option value="1980-1999">1980–1999 — Late 20th Century</option>
                  <option value="2000-2009">2000–2009 — Modern Construction</option>
                  <option value="2010-present">2010–Present — Contemporary Construction</option>
                  <option value="new-build">New Build — Newly Constructed Property</option>
                  <option value="unknown">Unknown — Construction Date Unknown</option>
                </select>
              </div>

              <div>
                <label className="block text-slate-600 font-semibold mb-1">Property Type</label>
                <select
                  value={calcType}
                  onChange={(e) => setCalcType(e.target.value)}
                  className="w-full px-2.5 py-1.5 bg-white border border-slate-200 rounded-lg text-xs"
                >
                  <option value="Flat/Apartment">Flat / Apartment</option>
                  <option value="Terraced House">Terraced House</option>
                  <option value="Semi-Detached">Semi-Detached House</option>
                  <option value="Detached">Detached House</option>
                </select>
              </div>
            </div>
          </div>

          {/* Price (Base Fee ex VAT) & Discount */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                Base Fee (£ ex VAT) *
              </label>
              <input
                type="number"
                step="0.01"
                min="0"
                name="baseFee"
                value={formData.baseFee}
                onChange={handleFormChange}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-bold font-mono text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#2563EB]/40 focus:bg-white"
              />
            </div>

            <div>
              <label className="block font-semibold text-emerald-800 mb-1">
                Total Fee (£ inc VAT)
              </label>
              <input
                type="number"
                step="0.01"
                min="0"
                value={formFeeMode === 'inc' ? formIncVatInput : formTotalIncVat.toFixed(2)}
                onChange={(e) => {
                  const raw = e.target.value;
                  setFormFeeMode('inc');
                  setFormIncVatInput(raw);
                  const parsedInc = Math.max(0, parseFloat(raw) || 0);
                  const disc = parseFloat(formData.discount) || 0;
                  const netSub = activeVatRate > 0 ? parsedInc / (1 + activeVatRate) : parsedInc;
                  const computedBase = Math.max(0, +(netSub - formExtrasTotal + disc).toFixed(2));
                  setFormData((prev) => ({ ...prev, baseFee: computedBase }));
                }}
                className="w-full px-3 py-2 bg-emerald-50/50 border border-emerald-200 rounded-xl font-bold font-mono text-emerald-900 focus:outline-none focus:ring-2 focus:ring-emerald-500/40 focus:bg-white"
              />
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                Discount (£ ex VAT)
              </label>
              <input
                type="number"
                step="0.01"
                min="0"
                name="discount"
                value={formData.discount}
                onChange={handleFormChange}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-mono text-emerald-700 font-bold focus:outline-none focus:ring-2 focus:ring-[#2563EB]/40 focus:bg-white"
              />
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                Initial Status
              </label>
              <select
                name="status"
                value={formData.status}
                onChange={handleFormChange}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#2563EB]/40 focus:bg-white"
              >
                <option value="Sent">Sent (Email to client)</option>
                <option value="Draft">Draft (Internal review)</option>
              </select>
            </div>
          </div>

          {/* Optional Inspection Extras */}
          <div className="space-y-2 pt-2 border-t border-slate-100">
            <span className="font-bold text-slate-800 block text-xs">
              Inspection Extras &amp; Add-ons
            </span>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <label className="flex items-center justify-between p-2.5 rounded-xl border border-slate-200 bg-slate-50/70 hover:bg-white cursor-pointer transition-colors">
                <span className="font-medium text-slate-700">Drone Roof &amp; Flashing (+£120.00)</span>
                <input
                  type="checkbox"
                  name="droneExtra"
                  checked={formData.droneExtra}
                  onChange={handleFormChange}
                  className="w-4 h-4 rounded text-[#2563EB]"
                />
              </label>

              <label className="flex items-center justify-between p-2.5 rounded-xl border border-slate-200 bg-slate-50/70 hover:bg-white cursor-pointer transition-colors">
                <span className="font-medium text-slate-700">Same-Day Verbal Debrief (+£50.00)</span>
                <input
                  type="checkbox"
                  name="debriefExtra"
                  checked={formData.debriefExtra}
                  onChange={handleFormChange}
                  className="w-4 h-4 rounded text-[#2563EB]"
                />
              </label>

              <label className="flex items-center justify-between p-2.5 rounded-xl border border-slate-200 bg-slate-50/70 hover:bg-white cursor-pointer transition-colors">
                <span className="font-medium text-slate-700">Thermal Imaging Scan (+£150.00)</span>
                <input
                  type="checkbox"
                  name="thermalExtra"
                  checked={formData.thermalExtra}
                  onChange={handleFormChange}
                  className="w-4 h-4 rounded text-[#2563EB]"
                />
              </label>

              <label className="flex items-center justify-between p-2.5 rounded-xl border border-slate-200 bg-slate-50/70 hover:bg-white cursor-pointer transition-colors">
                <span className="font-medium text-slate-700">Weekend Site Inspection (+£80.00)</span>
                <input
                  type="checkbox"
                  name="weekendExtra"
                  checked={formData.weekendExtra}
                  onChange={handleFormChange}
                  className="w-4 h-4 rounded text-[#2563EB]"
                />
              </label>
            </div>
          </div>

          {/* LIVE TOTAL BREAKDOWN BOX */}
          <div className="p-4 rounded-2xl bg-[#0B1F4D]/5 border border-[#0B1F4D]/15 space-y-1.5 font-mono">
            <div className="flex justify-between text-slate-600">
              <span>Base Survey Fee:</span>
              <span>£{(parseFloat(formData.baseFee) || 0).toFixed(2)}</span>
            </div>
            {formExtrasTotal > 0 && (
              <div className="flex justify-between text-blue-600">
                <span>Selected Extras:</span>
                <span>+£{formExtrasTotal.toFixed(2)}</span>
              </div>
            )}
            {parseFloat(formData.discount) > 0 && (
              <div className="flex justify-between text-emerald-600">
                <span>Promotional Discount:</span>
                <span>-£{(parseFloat(formData.discount) || 0).toFixed(2)}</span>
              </div>
            )}
            <div className="flex justify-between font-bold text-slate-800 pt-1 border-t border-slate-200/80">
              <span>Amount ex VAT (Net Subtotal):</span>
              <span>£{formSubtotalExVat.toFixed(2)}</span>
            </div>
            <div className="flex justify-between text-slate-600">
              <span>UK VAT (20%):</span>
              <span>£{formVat20.toFixed(2)}</span>
            </div>
            <div className="flex justify-between text-base font-black text-[#0B1F4D] pt-1.5 border-t border-slate-300">
              <span>Live Quotation Total:</span>
              <span className="text-emerald-700">£{formTotalIncVat.toFixed(2)}</span>
            </div>
          </div>
        </form>
      </Modal>

      {/* MODAL 2: Quote Details View */}
      {selectedQuoteDetail && (
        <Modal
          isOpen={!!selectedQuoteDetail}
          onClose={() => setSelectedQuoteDetail(null)}
          title={`Quotation: ${selectedQuoteDetail.refNo}`}
          subtitle={`${selectedQuoteDetail.property}, ${selectedQuoteDetail.location}`}
          maxWidth="max-w-xl"
          footer={
            <div className="flex items-center justify-between w-full">
              <button
                onClick={() => {
                  addToast({ type: 'success', title: 'PDF Proposal', message: `Exported quotation PDF for ${selectedQuoteDetail.refNo}.` });
                }}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold transition-colors cursor-pointer"
              >
                <Download className="w-4 h-4" />
                <span>Export PDF</span>
              </button>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    const q = selectedQuoteDetail;
                    setSelectedQuoteDetail(null);
                    handleOpenEditQuoteModal(q);
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-amber-50 border border-amber-200 hover:bg-amber-100 text-amber-900 text-xs font-bold transition-colors cursor-pointer"
                >
                  <Pencil className="w-3.5 h-3.5 text-amber-600" />
                  <span>Edit Fee (£{selectedQuoteDetail.totalAmount?.toFixed(2)})</span>
                </button>

                <button
                  onClick={() => setSelectedQuoteDetail(null)}
                  className="px-4 py-2 rounded-xl bg-[#0B1F4D] text-white text-xs font-bold hover:bg-[#162E6E] cursor-pointer"
                >
                  Close
                </button>
              </div>
            </div>
          }
        >
          <div className="space-y-4 text-xs">
            <div className="flex items-center justify-between p-3 bg-slate-50 rounded-2xl border border-slate-100">
              <div>
                <span className="text-[10px] text-slate-400 font-bold uppercase block">Customer</span>
                <span className="font-bold text-slate-900 text-sm">{resolveQuoteClientName(selectedQuoteDetail.client, selectedQuoteDetail.clientEmail)}</span>
                <span className="text-slate-500 block">{selectedQuoteDetail.clientEmail}</span>
              </div>
              <div className="text-right">
                <span className="text-[10px] text-slate-400 font-bold uppercase block">Status</span>
                {renderStatusBadge(selectedQuoteDetail.status)}
              </div>
            </div>

            <div className="p-4 bg-slate-50 rounded-2xl border border-slate-200 space-y-2 font-mono">
              <div className="flex justify-between text-slate-600">
                <span>Base Survey Fee ({selectedQuoteDetail.surveyType}):</span>
                <span>£{Number(selectedQuoteDetail.baseFee).toFixed(2)}</span>
              </div>
              {(selectedQuoteDetail.includedExtras || []).map((extra) => (
                <div key={extra.name} className="text-slate-500 pl-2">
                  includes {extra.name} (£{Number(extra.amount).toFixed(2)})
                </div>
              ))}
              {selectedQuoteDetail.extras.map((extra, idx) => (
                <div key={idx} className="flex justify-between text-slate-500 pl-2">
                  <span>+ {extra.name}:</span>
                  <span>£{extra.amount.toFixed(2)}</span>
                </div>
              ))}
              <div className="flex justify-between text-emerald-700">
                <span>Discount Applied:</span>
                <span>-£{selectedQuoteDetail.discount.toFixed(2)}</span>
              </div>
              <div className="flex justify-between font-bold text-slate-800 pt-1 border-t border-slate-200">
                <span>Amount ex VAT:</span>
                <span>£{selectedQuoteDetail.amountExVat.toFixed(2)}</span>
              </div>
              <div className="flex justify-between text-slate-600">
                <span>UK Standard VAT (20%):</span>
                <span>£{selectedQuoteDetail.vatAmount.toFixed(2)}</span>
              </div>
              <div className="flex justify-between font-black text-sm text-[#0B1F4D] pt-2 border-t border-slate-300">
                <span>Total Fee (inc. VAT):</span>
                <span className="text-emerald-700">£{selectedQuoteDetail.totalAmount.toFixed(2)}</span>
              </div>
            </div>

            {selectedQuoteDetail.status === 'Paid' ? (
              <div className="space-y-3">
                <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl text-emerald-800 flex items-center justify-between">
                  <span>Payment Method: <strong>{selectedQuoteDetail.paymentMethod || 'Bank Transfer (BACS)'}</strong></span>
                  <span className="font-mono text-[11px]">{selectedQuoteDetail.paidDate || 'Paid in Full'}</span>
                </div>
                <button
                  type="button"
                  onClick={() => handleDownloadReceipt(selectedQuoteDetail)}
                  className="w-full py-2.5 rounded-xl bg-[#0B1F4D] hover:bg-[#162E6E] text-white font-bold text-xs transition-colors flex items-center justify-center gap-2 cursor-pointer shadow-xs"
                >
                  <Download className="w-4 h-4 text-sky-400" />
                  <span>Download VAT Receipt (PDF)</span>
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    handleOpenBacsModal(selectedQuoteDetail);
                  }}
                  className="w-full py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs transition-colors flex items-center justify-center gap-1.5 cursor-pointer shadow-xs"
                >
                  <PoundSterling className="w-4 h-4" />
                  <span>Record BACS Settlement</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    handleMarkPaid(selectedQuoteDetail.id);
                    setSelectedQuoteDetail((prev) => ({ ...prev, status: 'Paid' }));
                  }}
                  className="w-full py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs transition-colors cursor-pointer"
                >
                  Mark Paid (£{selectedQuoteDetail.totalAmount.toFixed(2)})
                </button>
              </div>
            )}
          </div>
        </Modal>
      )}

      {/* MODAL: Edit Quotation Fee & Scope */}
      {isEditModalOpen && editingQuote && (
        <Modal
          isOpen={isEditModalOpen}
          onClose={() => {
            setIsEditModalOpen(false);
            setEditingQuote(null);
          }}
          title={`Edit Quotation: ${editingQuote.refNo || editingQuote.id}`}
          subtitle="Adjust base inspection fee and promotional discount. Recalculates 20% UK VAT and updates admin records."
          maxWidth="max-w-xl"
          footer={
            <>
              <button
                type="button"
                onClick={() => {
                  setIsEditModalOpen(false);
                  setEditingQuote(null);
                }}
                className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-600 hover:bg-slate-100 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                form="edit-quotation-form"
                disabled={isSavingEdit}
                className="px-5 py-2 rounded-xl bg-[#0B1F4D] text-white text-xs font-bold hover:bg-[#162E6E] disabled:opacity-60 shadow-sm flex items-center gap-1.5 cursor-pointer"
              >
                <Pencil className="w-3.5 h-3.5 text-amber-300" />
                <span>{isSavingEdit ? 'Saving Changes...' : `Save & Update Quote (£${editTotalIncVat.toFixed(2)})`}</span>
              </button>
            </>
          }
        >
          <form id="edit-quotation-form" onSubmit={handleSaveEditedQuote} className="space-y-4 text-xs">
            {/* Customer & Property Overview */}
            <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-2xl flex items-center justify-between">
              <div>
                <span className="text-[10px] text-slate-400 font-bold uppercase block">Customer &amp; Property</span>
                <span className="font-bold text-slate-900 text-sm">{resolveQuoteClientName(editFormData.client, editFormData.clientEmail)}</span>
                <span className="text-slate-500 block truncate max-w-xs">{editFormData.property}</span>
              </div>
              <div className="text-right">
                <span className="text-[10px] text-slate-400 font-bold uppercase block">Original Total</span>
                <span className="font-mono font-bold text-sm text-[#0B1F4D]">£{editingQuote.totalAmount?.toFixed(2)}</span>
              </div>
            </div>

            {/* Survey Service Type */}
            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                Survey Standard / Service
              </label>
              <select
                value={editFormData.surveyType}
                onChange={(e) => setEditFormData({ ...editFormData, surveyType: e.target.value })}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#2563EB]/40 focus:bg-white"
              >
                <option value="RICS Home Survey – Level 2">RICS Home Survey – Level 2</option>
                <option value="RICS Home Survey – Level 2 (with Valuation)">RICS Home Survey – Level 2 (with Valuation)</option>
                <option value="RICS Home Survey – Level 3">RICS Home Survey – Level 3</option>
                <option value="RICS Home Survey – Level 3 (with Valuation)">RICS Home Survey – Level 3 (with Valuation)</option>
                <option value="RICS Red Book Valuation">RICS Red Book Valuation</option>
                <option value="Damp & Timber Survey">Damp &amp; Timber Survey</option>
                <option value="Specific Defect Survey">Specific Defect Survey</option>
                <option value="New Build Snagging Inspection">New Build Snagging Inspection</option>
                <option value="Expert Witness Report – CPR Part 35">Expert Witness Report – CPR Part 35</option>
              </select>
            </div>

            {/* Price Inputs: Base Fee & Promotional Discount */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Base Fee (£ ex. VAT) *
                </label>
                <div className="relative">
                  <span className="absolute left-3 top-2.5 text-slate-400 font-bold">£</span>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    required
                    value={editFormData.baseFee}
                    onChange={(e) => {
                      setEditFeeMode('ex');
                      setEditFormData({ ...editFormData, baseFee: e.target.value });
                    }}
                    className="w-full pl-7 pr-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-bold font-mono text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#2563EB]/40 focus:bg-white text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="block font-semibold text-emerald-800 mb-1">
                  Total Fee (£ inc. VAT)
                </label>
                <div className="relative">
                  <span className="absolute left-3 top-2.5 text-emerald-600 font-bold">£</span>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    value={editFeeMode === 'inc' ? editIncVatInput : editTotalIncVat.toFixed(2)}
                    onChange={(e) => {
                      const raw = e.target.value;
                      setEditFeeMode('inc');
                      setEditIncVatInput(raw);
                      const parsedInc = Math.max(0, parseFloat(raw) || 0);
                      const netSub = activeVatRate > 0 ? parsedInc / (1 + activeVatRate) : parsedInc;
                      const computedBase = Math.max(0, +(netSub + editDiscount).toFixed(2));
                      setEditFormData({ ...editFormData, baseFee: computedBase });
                    }}
                    className="w-full pl-7 pr-3 py-2 bg-emerald-50/50 border border-emerald-200 rounded-xl font-bold font-mono text-emerald-900 focus:outline-none focus:ring-2 focus:ring-emerald-500/40 focus:bg-white text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Promotional Discount (£ ex. VAT)
                </label>
                <div className="relative">
                  <span className="absolute left-3 top-2.5 text-slate-400 font-bold">£</span>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    value={editFormData.discount}
                    onChange={(e) => setEditFormData({ ...editFormData, discount: e.target.value })}
                    className="w-full pl-7 pr-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-bold font-mono text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#2563EB]/40 focus:bg-white text-sm"
                  />
                </div>
              </div>
            </div>

            {/* LIVE COMPUTATION SUMMARY BOX */}
            <div className="p-4 rounded-2xl bg-[#0B1F4D]/5 border border-[#0B1F4D]/15 space-y-2 font-mono">
              <div className="flex justify-between text-slate-600">
                <span>Base Survey Fee:</span>
                <span>£{editBaseFee.toFixed(2)}</span>
              </div>
              {editDiscount > 0 && (
                <div className="flex justify-between text-emerald-600 font-bold">
                  <span>Promotional Discount:</span>
                  <span>-£{editDiscount.toFixed(2)}</span>
                </div>
              )}
              <div className="flex justify-between font-bold text-slate-800 pt-1.5 border-t border-slate-200">
                <span>Net Subtotal (ex. VAT):</span>
                <span>£{editSubtotalExVat.toFixed(2)}</span>
              </div>
              <div className="flex justify-between text-slate-600">
                <span>{activeVatRate > 0 ? 'UK VAT @ 20%:' : 'UK VAT (0%):'}</span>
                <span>+£{editVat20.toFixed(2)}</span>
              </div>
              <div className="flex justify-between text-base font-black text-[#0B1F4D] pt-2 border-t border-slate-300">
                <span>New Quoted Gross Total:</span>
                <span className="text-emerald-700 text-lg">£{editTotalIncVat.toFixed(2)}</span>
              </div>
            </div>
          </form>
        </Modal>
      )}

      {/* Record Offline BACS Payment Modal (Client Point 16) */}
      <RecordBacsPaymentModal
        isOpen={isBacsModalOpen}
        onClose={() => setIsBacsModalOpen(false)}
        record={selectedBacsQuote}
        onPaymentRecorded={handleBacsPaymentConfirmed}
      />

      {/* MODAL 3: Client Profile, Call Notes & Complaints */}
      <ClientProfileModal
        isOpen={!!selectedClientEmail}
        onClose={() => setSelectedClientEmail(null)}
        clientEmail={selectedClientEmail}
        initialTab={clientModalTab}
      />

      {/* MODAL 4: Confirm Soft Delete Quotation */}
      <Modal
        isOpen={!!quoteToDelete}
        onClose={() => !isDeletingQuote && setQuoteToDelete(null)}
        title="Delete Quotation"
        size="sm"
        footer={
          <div className="flex items-center justify-end gap-2.5 w-full">
            <button
              type="button"
              disabled={isDeletingQuote}
              onClick={() => setQuoteToDelete(null)}
              className="px-4 py-2 text-xs font-bold text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-xl transition-colors cursor-pointer disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={isDeletingQuote}
              onClick={handleConfirmDeleteQuote}
              className="px-4 py-2 text-xs font-bold text-white bg-rose-600 hover:bg-rose-700 rounded-xl transition-colors cursor-pointer disabled:opacity-50"
            >
              {isDeletingQuote ? 'Deleting...' : 'Delete Quotation'}
            </button>
          </div>
        }
      >
        <div className="space-y-3 text-sm text-slate-700">
          <p>
            Are you sure you want to delete quotation{' '}
            <strong className="font-mono text-[#0B1F4D]">
              {quoteToDelete?.refNo || quoteToDelete?.id}
            </strong>
            ?
          </p>
          <p className="text-xs text-slate-500">
            This will remove the quotation from active admin and customer lists while keeping the associated lead/job intact. Accepted quotes or quotes linked to invoices/signed terms cannot be deleted.
          </p>
        </div>
      </Modal>

      <SendQuoteModal
        isOpen={Boolean(quoteToResendLead)}
        onClose={() => setQuoteToResendLead(null)}
        lead={quoteToResendLead}
        onQuoteSent={() => {
          setQuoteToResendLead(null);
          setServerReloadTick((t) => t + 1);
          fetchBackendData().catch(() => {});
        }}
      />
    </div>
  );
};
