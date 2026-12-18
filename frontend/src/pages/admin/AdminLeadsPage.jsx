import React, { useState, useMemo, useRef, useEffect, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  Search,
  Filter,
  Plus,
  Mail,
  Phone,
  MapPin,
  Building2,
  Trash2,
  Eye,
  CheckCircle2,
  MoreVertical,
  PoundSterling,
  PhoneCall,
  AlertTriangle,
  Send,
  Target,
  TrendingUp,
  FileText,
  Clock,
  ArrowRight,
  ShieldCheck,
  ChevronUp,
  ChevronDown,
  ChevronsUpDown,
  ChevronLeft,
  ChevronRight,
  Sparkles,
  X,
  ExternalLink,
  RefreshCw,
  Archive,
} from 'lucide-react';
import { PageHeader } from '../../components/PageHeader';
import { StatCard } from '../../components/common/StatCard';
import { Tabs } from '../../components/common/Tabs';
import { PaginationControls } from '../../components/common/PaginationControls';
import { StatusPill } from '../../components/common/StatusPill';
import { Modal } from '../../components/common/Modal';
import { NewLeadModal } from '../../components/crm/NewLeadModal';
import { SendQuoteModal } from '../../components/crm/SendQuoteModal';
import { useToast } from '../../components/ToastContext';
import { adminCrmAndLeadsApi, adminDashboardApi, adminSettingsApi } from '../../api/adminApi';
import { ClientProfileModal } from '../../components/crm/ClientProfileModal';
import { LEAD_SOURCES, LEAD_STATUSES, useLeads, formatLeadReference } from '../../data/leads';
import { quoteServices } from '../../config/services';
import { dispatchAutoQuoteForLead } from '../../services/autoQuoteService';
import {
  EMAIL_STATUS_OPTIONS,
  getEmailStatusBadge,
  sanitizeEmailPreviewHtml,
  formatLondonEmailDateTime,
  buildClientFileUrl,
} from '../../utils/sentEmailUtils';

// Direct Action Buttons + Portal-based Dropdown Menu for each Lead
const LeadRowActions = ({
  lead,
  onView,
  onQuote,
  onAutoQuote,
  onConvert,
  onClientProfile,
  onStatusChange,
  onArchive,
  onDelete,
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [coords, setCoords] = useState({ top: null, bottom: null, left: null });
  const buttonRef = useRef(null);
  const menuRef = useRef(null);

  const statusLower = (lead?.status || '').toLowerCase();
  const isQuoted = statusLower === 'quoted';
  const isConverted = statusLower === 'converted';

  const handleToggle = (e) => {
    e.stopPropagation();
    if (isOpen) {
      setIsOpen(false);
      return;
    }
    if (buttonRef.current) {
      const rect = buttonRef.current.getBoundingClientRect();
      const menuWidth = 240;
      const menuHeight = 350;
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

      const left = Math.max(
        12,
        Math.min(Math.round(rect.right - menuWidth), window.innerWidth - menuWidth - 12)
      );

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

    const handleResizeOrScroll = () => {
      setIsOpen(false);
    };

    const timer = setTimeout(() => {
      document.addEventListener('mousedown', handleClickOutside);
      window.addEventListener('resize', handleResizeOrScroll);
      window.addEventListener('scroll', handleResizeOrScroll, true);
    }, 40);

    return () => {
      clearTimeout(timer);
      document.removeEventListener('mousedown', handleClickOutside);
      window.removeEventListener('resize', handleResizeOrScroll);
      window.removeEventListener('scroll', handleResizeOrScroll, true);
    };
  }, [isOpen]);

  return (
    <div className="flex items-center justify-end gap-2" onClick={(e) => e.stopPropagation()}>
      {/* 1. Direct Quick Action Button (Prominent right in the row) */}
      {!isQuoted && !isConverted && (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onQuote(lead);
          }}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#0B1F4D] hover:bg-[#1E3A8A] text-white text-xs font-bold shadow-xs hover:shadow-md transition-all cursor-pointer"
          title="Send Fee Proposal to Customer"
        >
          <Send className="w-3.5 h-3.5 text-blue-300" />
          <span>Send Quote</span>
        </button>
      )}

      {isQuoted && (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onConvert(lead.id);
          }}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-xs hover:shadow-md transition-all cursor-pointer"
          title="Mark Quote as Accepted & Convert to Confirmed Job"
        >
          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-200" />
          <span>Convert Deal</span>
        </button>
      )}

      {isConverted && (
        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-emerald-50 text-emerald-800 border border-emerald-200 text-xs font-bold">
          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
          <span>Won Job</span>
        </span>
      )}

      {/* 2. 3-Dot More Actions Button */}
      <button
        ref={buttonRef}
        type="button"
        onClick={handleToggle}
        className={`w-8 h-8 rounded-xl flex items-center justify-center transition-all cursor-pointer select-none ${isOpen
          ? 'bg-blue-100 text-[#0B1F4D] ring-2 ring-blue-500 shadow-xs'
          : 'text-slate-500 hover:text-[#0B1F4D] hover:bg-slate-100 border border-slate-200/90 bg-white shadow-2xs'
          }`}
        title="More actions"
        aria-label="More actions"
      >
        <MoreVertical className="w-4 h-4 pointer-events-none" />
      </button>

      {/* 3. Portal Dropdown (Renders to body, completely immune to table overflow/clipping) */}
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
              width: '240px',
              zIndex: 999999,
              maxHeight: 'calc(100vh - 20px)',
            }}
            className="bg-white rounded-2xl shadow-2xl border border-slate-200 py-1.5 animate-in fade-in zoom-in-95 duration-100 text-left overflow-y-auto"
          >
            {/* Primary Action Based on State */}
            {!isQuoted && !isConverted && (
              <>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setIsOpen(false);
                    if (onAutoQuote) onAutoQuote(lead);
                  }}
                  className="w-full flex items-center gap-2.5 px-3.5 py-2.5 text-xs font-bold text-blue-950 bg-blue-50/70 hover:bg-blue-100/80 transition-colors cursor-pointer text-left"
                >
                  <Sparkles className="w-4 h-4 text-blue-600 shrink-0" />
                  <span>⚡ Auto-Dispatch Quote Email</span>
                </button>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setIsOpen(false);
                    onQuote(lead);
                  }}
                  className="w-full flex items-center gap-2.5 px-3.5 py-2 text-xs font-semibold text-amber-950 hover:bg-amber-50/70 transition-colors cursor-pointer text-left"
                >
                  <PoundSterling className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                  <span>Custom Fee Quote &amp; Terms</span>
                </button>
              </>
            )}

            {isQuoted && (
              <>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setIsOpen(false);
                    onConvert(lead.id);
                  }}
                  className="w-full flex items-center gap-2.5 px-3.5 py-2.5 text-xs font-bold text-emerald-950 bg-emerald-50/70 hover:bg-emerald-100/80 transition-colors cursor-pointer text-left"
                >
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span>Convert to Won Job</span>
                </button>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setIsOpen(false);
                    if (onAutoQuote) onAutoQuote(lead);
                  }}
                  className="w-full flex items-center gap-2.5 px-3.5 py-2 text-xs font-semibold text-emerald-900 hover:bg-emerald-50 transition-colors cursor-pointer text-left"
                >
                  <Send className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                  <span>Resend Quote Email</span>
                </button>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setIsOpen(false);
                    onQuote(lead);
                  }}
                  className="w-full flex items-center gap-2.5 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer text-left"
                >
                  <PoundSterling className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                  <span>Adjust Quote Pricing</span>
                </button>
              </>
            )}

            {/* View Details */}
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setIsOpen(false);
                onView(lead);
              }}
              className="w-full flex items-center gap-2.5 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 hover:text-[#0B1F4D] transition-colors cursor-pointer text-left"
            >
              <Eye className="w-3.5 h-3.5 text-blue-600 shrink-0" />
              <span>View Full Details</span>
            </button>

            {/* Client Profile with Call Notes & Complaints */}
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setIsOpen(false);
                onClientProfile(lead.customerEmail, 'calls');
              }}
              className="w-full flex items-center gap-2.5 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 hover:text-[#0B1F4D] transition-colors cursor-pointer text-left"
            >
              <PhoneCall className="w-3.5 h-3.5 text-[#2563EB] shrink-0" />
              <span>Call Notes &amp; Complaints</span>
            </button>

            <div className="h-px bg-slate-100 my-1" />

            {/* Quick Status Submenu */}
            <div className="px-3.5 py-1 text-[10px] font-bold text-slate-400 uppercase tracking-wider">
              Update Status
            </div>
            {['New', 'Quoted', 'Converted', 'Lost'].map((st) => (
              <button
                key={st}
                type="button"
                disabled={lead.status === st}
                onClick={(e) => {
                  e.stopPropagation();
                  setIsOpen(false);
                  onStatusChange(lead.id, st);
                }}
                className={`w-full flex items-center justify-between px-3.5 py-1.5 text-xs text-left transition-colors cursor-pointer ${lead.status === st
                  ? 'text-slate-400 font-bold bg-slate-50 cursor-default'
                  : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                  }`}
              >
                <span>{st}</span>
                {lead.status === st && <CheckCircle2 className="w-3 h-3 text-slate-400" />}
              </button>
            ))}

            <div className="h-px bg-slate-100 my-1" />

            {/* Archive Lead */}
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setIsOpen(false);
                onArchive?.(lead);
              }}
              className="w-full flex items-center gap-2.5 px-3.5 py-2 text-xs font-semibold text-amber-700 hover:bg-amber-50 transition-colors cursor-pointer text-left"
            >
              <Archive className="w-3.5 h-3.5 text-amber-600 shrink-0" />
              <span>Archive Lead</span>
            </button>

            {/* Delete Lead */}
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setIsOpen(false);
                onDelete(lead.id);
              }}
              className="w-full flex items-center gap-2.5 px-3.5 py-2 text-xs font-semibold text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer text-left"
            >
              <Trash2 className="w-3.5 h-3.5 text-rose-500 shrink-0" />
              <span>Delete Lead</span>
            </button>
          </div>,
          document.body
        )}
      </div>
    );
};

const getSourceBadgeColor = (val) => {
  if (val === 'Website') return 'bg-blue-50 text-blue-700 border-blue-200';
  if (val === 'Referral') return 'bg-purple-50 text-purple-700 border-purple-200';
  if (val === 'Google Ads') return 'bg-slate-100 text-slate-700 border-slate-200';
  if (val === 'Partner') return 'bg-indigo-50 text-indigo-700 border-indigo-200';
  if (val === 'Expert Witness form') return 'bg-rose-50 text-rose-700 border-rose-200';
  return 'bg-slate-100 text-slate-700 border-slate-200';
};

const LeadTableRow = React.memo(({
  row,
  navigate,
  setViewingLead,
  setQuotingLead,
  handleAutoQuote,
  handleConvertDeal,
  handleStatusChange,
  handleArchiveLead,
  handleDeleteLead,
}) => {
  const sLower = (row.status || '').toLowerCase();
  const isConverted = sLower === 'converted' || sLower === 'won job';
  const isQuoted = sLower === 'quoted' || sLower === 'quote sent';
  const isLsd =
    row.source === 'Local Surveyors Direct' ||
    String(row.source || '').toUpperCase() === 'LSD';
  const lsdEstNum =
    row.sourceData?.lsdEstimate != null ? Number(row.sourceData.lsdEstimate) : null;
  const lsdEstFormatted =
    lsdEstNum != null && !Number.isNaN(lsdEstNum) && lsdEstNum > 0
      ? `£${lsdEstNum.toFixed(2)}`
      : null;
  const hasValidValue = row.estimatedValue && row.estimatedValue !== 'Pending Quote';
  const displayFee = (!isQuoted && !isConverted && isLsd && lsdEstFormatted)
    ? lsdEstFormatted
    : (hasValidValue ? row.estimatedValue : lsdEstFormatted || 'Pending Quote');
  const isPending = displayFee === 'Pending Quote';
  const showLsdEstimateLabel = isLsd && !isPending && !isQuoted && !isConverted;

  return (
    <tr
      onClick={() => {
        const linkedJobId = row.jobId || row.jobs?.[0]?.id;
        if (linkedJobId) {
          navigate(`/admin/jobs/${linkedJobId}`);
          return;
        }
        setViewingLead(row);
      }}
      className="hover:bg-slate-50/80 transition-colors cursor-pointer group"
    >
      {/* 1. Status (Visible First) */}
      <td className="py-2 px-1.5 whitespace-nowrap">
        <StatusPill status={row.status} />
        {(row.autoQuoteSent || row.autoQuoteBadge) && (
          <div className="mt-1 flex flex-col items-start gap-0.5">
            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md text-[10px] font-bold bg-emerald-50 text-emerald-800 border border-emerald-200">
              <Sparkles className="w-2.5 h-2.5 text-emerald-600" />
              <span>Auto-Quote</span>
            </span>
          </div>
        )}
      </td>

      {/* 2. Customer Name */}
      <td className="py-2 px-1.5 max-w-[115px]">
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            const linkedJobId = row.jobId || row.jobs?.[0]?.id;
            if (linkedJobId) {
              navigate(`/admin/jobs/${linkedJobId}`);
              return;
            }
            const params = new URLSearchParams();
            if (row.customerEmail) params.set('email', row.customerEmail);
            if (row.dbId) params.set('leadId', String(row.dbId));
            params.set('tab', 'overview');
            navigate(`/admin/client-file?${params.toString()}`, { state: { prefillLead: row } });
          }}
          title="Open full-screen client / job file"
          className="font-bold text-[#0B1F4D] hover:text-[#2563EB] hover:underline text-xs block text-left cursor-pointer truncate max-w-[110px]"
        >
          {row.customerName || row.clientName || row.customer || 'Private Client'}
        </button>
        {(row.isTestLead || row.needsReview || row.needsPropertyDetails || row.lsdDuplicate || row.lsdDuff) && (
          <div className="flex flex-wrap gap-1 mt-1">
            {row.isTestLead && (
              <span className="px-1 py-0.5 rounded bg-violet-100 text-violet-800 text-[9px] font-bold">Test</span>
            )}
            {row.needsReview && (
              <span className="px-1 py-0.5 rounded bg-amber-100 text-amber-800 text-[9px] font-bold">Review</span>
            )}
            {row.needsPropertyDetails && (
              <span className="px-1 py-0.5 rounded bg-sky-100 text-sky-800 text-[9px] font-bold">Needs details</span>
            )}
            {row.lsdDuplicate && (
              <span className="px-1 py-0.5 rounded bg-slate-200 text-slate-700 text-[9px] font-bold">LSD dup</span>
            )}
            {row.lsdDuff && (
              <span className="px-1 py-0.5 rounded bg-rose-100 text-rose-800 text-[9px] font-bold">LSD duff</span>
            )}
          </div>
        )}
      </td>

      {/* 3. Lead / Date */}
      <td className="py-2 px-1.5 whitespace-nowrap">
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            setViewingLead(row);
          }}
          className="text-[#2563EB] hover:text-[#0B1F4D] font-mono font-bold hover:underline cursor-pointer block text-xs"
          title="Click to view full lead details"
        >
          {row.id}
        </button>
        <div className="text-[10px] text-slate-400 font-mono mt-0.5">{row.created}</div>
      </td>

      {/* 4. Phone */}
      <td className="py-2 px-1.5 whitespace-nowrap" onClick={(e) => e.stopPropagation()}>
        {row.customerPhone && row.customerPhone !== '—' && row.customerPhone !== 'N/A' ? (
          <a
            href={`tel:${row.customerPhone}`}
            className="font-mono text-[11px] text-slate-700 hover:text-[#2563EB] hover:underline"
          >
            {row.customerPhone}
          </a>
        ) : (
          <span className="text-slate-400 text-xs">—</span>
        )}
      </td>

      {/* 5. Email */}
      <td className="py-2 px-1.5 max-w-[120px] truncate" onClick={(e) => e.stopPropagation()}>
        {row.customerEmail ? (
          <a
            href={`mailto:${row.customerEmail}`}
            title={row.customerEmail}
            className="text-[11px] text-slate-600 hover:text-[#2563EB] hover:underline"
          >
            {row.customerEmail}
          </a>
        ) : (
          <span className="text-slate-400 text-xs">—</span>
        )}
      </td>

      {/* 6. Property Address */}
      <td className="py-2 px-1.5 max-w-[130px]">
        <div className="text-[11px] text-slate-800 font-medium leading-snug truncate" title={row.property}>
          {row.property}
        </div>
        {row.location && (
          <div className="text-[10px] text-slate-400 font-mono mt-0.5">{row.location}</div>
        )}
      </td>

      {/* 7. Survey Service */}
      <td className="py-2 px-1.5 max-w-[115px]">
        <span className="inline-block px-1.5 py-0.5 rounded-md bg-slate-100 text-slate-800 text-[10px] font-semibold leading-tight whitespace-normal">
          {row.enquiry || row.serviceType || row.surveyType || 'Level 2'}
        </span>
      </td>

      {/* 8. Quote / Fee */}
      <td className="py-2 px-1.5 whitespace-nowrap">
        <div>
          <span className={`font-mono text-xs font-bold ${!isPending ? 'text-slate-900' : 'text-amber-600 italic'}`}>
            {displayFee}
          </span>
          {showLsdEstimateLabel && (
            <span className="block mt-0.5 w-fit px-1 py-0.5 rounded bg-amber-50 text-amber-800 border border-amber-200 text-[9px] font-bold uppercase">
              LSD EST
            </span>
          )}
          {isQuoted && (
            <span className="text-[10px] text-amber-700 font-semibold block mt-0.5">Proposal Out</span>
          )}
          {isConverted && (
            <span className="text-[10px] text-emerald-700 font-semibold block mt-0.5">Won</span>
          )}
          {(isQuoted || isConverted) && lsdEstFormatted && (
            <span className="text-[9px] text-amber-800 font-semibold block mt-0.5">
              LSD EST: {lsdEstFormatted}
            </span>
          )}
        </div>
      </td>

      {/* 9. Actions */}
      <td className="py-2 px-1.5 text-right whitespace-nowrap sticky right-0 z-10 bg-white group-hover:bg-slate-50" onClick={(e) => e.stopPropagation()}>
        <LeadRowActions
          lead={row}
          onView={(l) => setViewingLead(l)}
          onQuote={(l) => setQuotingLead(l)}
          onAutoQuote={handleAutoQuote}
          onConvert={handleConvertDeal}
          onClientProfile={(email, tab) => {
            const params = new URLSearchParams();
            if (email) params.set('email', email);
            if (row.dbId) params.set('leadId', String(row.dbId));
            params.set('tab', tab || 'overview');
            navigate(`/admin/client-file?${params.toString()}`, { state: { prefillLead: row } });
          }}
          onStatusChange={handleStatusChange}
          onArchive={handleArchiveLead}
          onDelete={handleDeleteLead}
        />
      </td>

      {/* 10. Source (Moved to last column) */}
      <td className="py-2 px-1.5 whitespace-nowrap">
        {row.source === 'Local Surveyors Direct' ? (
          <div className="inline-flex flex-col items-start">
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-black bg-amber-100 text-amber-950 border border-amber-300 shadow-2xs">
              <span className="w-1.5 h-1.5 rounded-full bg-amber-500 animate-pulse" />
              LSD
            </span>
            {row.lsdFee != null && !Number.isNaN(Number(row.lsdFee)) && (
              <span className="text-[9px] font-bold text-amber-800 mt-0.5">
                Lead Cost: £{Number(row.lsdFee).toFixed(2)}
              </span>
            )}
          </div>
        ) : row.source === 'Email Inquiry' ? (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-sky-100 text-sky-900 border border-sky-300">
            <Mail className="w-2.5 h-2.5 text-sky-600" />
            Email
          </span>
        ) : (
          <span className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-bold border ${getSourceBadgeColor(row.source)}`}>
            {row.source}
          </span>
        )}
      </td>
    </tr>
  );
});

export const AdminLeadsPage = () => {
  const { addToast } = useToast();
  const { leads, updateLeadStatus, addLead, setLeads } = useLeads();
  const location = useLocation();
  const navigate = useNavigate();

  const dashboardFilter = useMemo(() => {
    const f = new URLSearchParams(location.search).get('filter');
    return f === 'quotes-to-submit' ? f : null;
  }, [location.search]);

  const queryFilter = useMemo(() => {
    const f = new URLSearchParams(location.search).get('filter') || 'All';
    if (f === 'not-viewed' || f === 'quotes-to-submit') return 'All';
    return f;
  }, [location.search]);

  const [activeTab, setActiveTab] = useState(queryFilter);
  useEffect(() => {
    if (queryFilter) setActiveTab(queryFilter);
  }, [queryFilter]);

  useEffect(() => {
    setCurrentPage(1);
  }, [dashboardFilter]);

  const [searchTerm, setSearchTerm] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  useEffect(() => {
    const t = setTimeout(() => setDebouncedSearch(searchTerm.trim()), 250);
    return () => clearTimeout(t);
  }, [searchTerm]);

  const [sourceFilter, setSourceFilter] = useState('All');
  const [ownerFilter, setOwnerFilter] = useState('All');
  const [pageSize] = useState(25);
  const [currentPage, setCurrentPage] = useState(1);
  const [serverMeta, setServerMeta] = useState(null);

  const [isLoadingLeads, setIsLoadingLeads] = useState(false);
  const [isLsdImportOpen, setIsLsdImportOpen] = useState(false);
  const [lsdImportMode, setLsdImportMode] = useState('email');
  const [lsdImportText, setLsdImportText] = useState('');
  const [isImportingLsd, setIsImportingLsd] = useState(false);
  const [lsdImportResult, setLsdImportResult] = useState(null);
  const [isWebhookLogsOpen, setIsWebhookLogsOpen] = useState(false);
  const [webhookLogs, setWebhookLogs] = useState([]);
  const [isLoadingLogs, setIsLoadingLogs] = useState(false);
  const [selectedRawLog, setSelectedRawLog] = useState(null);
  const [reprocessingLogId, setReprocessingLogId] = useState(null);

  // Sent Email Log tab state (reuses /api/v1/dashboard/sent-log)
  const [sentEmails, setSentEmails] = useState([]);
  const [sentEmailMeta, setSentEmailMeta] = useState(null);
  const [isLoadingSentEmails, setIsLoadingSentEmails] = useState(false);
  const [sentEmailSearch, setSentEmailSearch] = useState('');
  const [sentEmailType, setSentEmailType] = useState('');
  const [sentEmailStatus, setSentEmailStatus] = useState('');
  const [sentEmailRange, setSentEmailRange] = useState('all');
  const [sentEmailPage, setSentEmailPage] = useState(1);
  const [viewingSentEmail, setViewingSentEmail] = useState(null);
  const [resendingSentEmailId, setResendingSentEmailId] = useState(null);

  const clearDashboardFilter = useCallback(() => {
    setCurrentPage(1);
    navigate('/admin/leads', { replace: true });
  }, [navigate]);

  const pageCacheRef = useRef({});
  const inFlightPrefetchRef = useRef(new Set());
  const activeQueryKeyRef = useRef('');

  const buildLeadsCacheKey = useCallback(
    (tabVal, srcVal, searchVal, dashVal, pageNum) =>
      `${tabVal || 'All'}::${srcVal || 'All'}::${searchVal || ''}::${dashVal || ''}::${pageNum}`,
    []
  );

  const mapLeadsPayload = useCallback((res) => {
    const payload = res?.data || res;
    const rawLeads = payload?.leads || res?.leads || (Array.isArray(res) ? res : []);
    const meta =
      payload?.totalPages !== undefined
        ? {
            total: payload.total ?? rawLeads.length,
            totalPages: payload.totalPages ?? 1,
            counts: payload.counts || null,
            totalQuotedValue: payload.totalQuotedValue ?? 0,
          }
        : null;

    if (!Array.isArray(rawLeads)) {
      return { leads: [], meta };
    }

    const statusMap = {
      NEW: 'New',
      CONTACTED: 'Contacted',
      QUALIFIED: 'Qualified',
      QUOTE_SENT: 'Quoted',
      CONVERTED: 'Converted',
      LOST: 'Lost',
    };
    const sourceMap = {
      WEBSITE: 'Website',
      LSD: 'Local Surveyors Direct',
      REFERRAL: 'Referral',
      PHONE: 'Email Inquiry',
      PARTNER_AGENCY: 'Partner',
      EXPERT_WITNESS: 'Expert Witness form',
    };

    const mapped = rawLeads.map((l) => {
      const dateObj = l.createdAt ? new Date(l.createdAt) : new Date();
      return {
        id: formatLeadReference(l.reference || l.id, l.source),
        dbId: l.id,
        reference: l.reference || l.id,
        created: dateObj.toLocaleDateString('en-GB', {
          day: '2-digit',
          month: 'short',
          year: 'numeric',
        }),
        date: l.createdAt,
        customerName: l.clientName || l.customerName || l.customer || 'Private Client',
        customerEmail: l.clientEmail || l.customerEmail || '',
        customerPhone: l.clientPhone || l.customerPhone || '—',
        enquiry: l.serviceType || l.surveyType || l.enquiry || 'Homebuyer Survey — Level 2',
        property: l.propertyAddress || 'UK Property',
        location: l.postcode || '',
        source: sourceMap[l.source?.toUpperCase()] || l.source || 'Website',
        status: statusMap[l.status?.toUpperCase()] || l.status || 'New',
        estimatedValue: (() => {
          const rawVal = l.estimatedValue || l.quotes?.[0]?.totalAmount || null;
          if (!rawVal) return 'Pending Quote';
          const num = parseFloat(String(rawVal).replace(/[^0-9.]/g, ''));
          return !isNaN(num) && num > 0 ? `£${num.toFixed(2)}` : 'Pending Quote';
        })(),
        owner: 'Unassigned',
        company: l.company?.name || null,
        jobId: l.jobs?.[0]?.id || null,
        callLogs: l.callLogs || [],
        complaints: l.complaints || [],
        notes: l.notes || l.propertyType || '',
        needsReview: Boolean(l.needsReview),
        needsPropertyDetails: Boolean(l.needsPropertyDetails),
        isTestLead: Boolean(l.isTestLead),
        lsdDuplicate: Boolean(l.lsdDuplicate),
        lsdDuff: Boolean(l.lsdDuff),
        possibleDuplicateLeadId: l.possibleDuplicateLeadId || null,
        lsdFee: l.lsdFee ?? l.sourceData?.lsdFee ?? null,
        sourceData: l.sourceData || null,
      };
    });

    return { leads: mapped, meta };
  }, []);

  const requestLeadsPage = useCallback(
    async (tabVal, srcVal, searchVal, dashVal, pageNum) => {
      const queryParams = {
        page: pageNum,
        limit: pageSize,
        ...(tabVal && tabVal !== 'All' ? { tab: tabVal } : {}),
        ...(srcVal && srcVal !== 'All' ? { source: srcVal } : {}),
        ...(searchVal ? { search: searchVal } : {}),
        ...(dashVal ? { dashboardFilter: dashVal } : {}),
      };
      const res = await adminCrmAndLeadsApi.getLeads(queryParams);
      return mapLeadsPayload(res);
    },
    [pageSize, mapLeadsPayload]
  );

  const prefetchLeadsPage = useCallback(
    async (tabVal, srcVal, searchVal, dashVal, pageNum) => {
      const key = buildLeadsCacheKey(tabVal, srcVal, searchVal, dashVal, pageNum);
      if (pageCacheRef.current[key] || inFlightPrefetchRef.current.has(key)) return;
      inFlightPrefetchRef.current.add(key);
      try {
        const result = await requestLeadsPage(tabVal, srcVal, searchVal, dashVal, pageNum);
        pageCacheRef.current[key] = result;
      } catch {
        // Silent background prefetch failure
      } finally {
        inFlightPrefetchRef.current.delete(key);
      }
    },
    [buildLeadsCacheKey, requestLeadsPage]
  );

  const scheduleLeadsPrefetch = useCallback(
    async (tabVal, srcVal, searchVal, dashVal, pageNum, knownTotalPages) => {
      const originKey = buildLeadsCacheKey(tabVal, srcVal, searchVal, dashVal, pageNum);
      const tasks = [];

      const neighborPages = [pageNum + 1, pageNum - 1].filter(
        (p) => p >= 1 && p <= (knownTotalPages || 1)
      );
      neighborPages.forEach((p) => tasks.push([tabVal, srcVal, searchVal, dashVal, p]));

      if (!searchVal && !dashVal && (!srcVal || srcVal === 'All')) {
        ['All', 'New', 'Quoted', 'Converted', 'Lost', 'LsdNeedsDetails']
          .filter((t) => t !== tabVal)
          .forEach((t) => tasks.push([t, 'All', '', null, 1]));
      }

      for (const [t, s, q, df, p] of tasks) {
        if (activeQueryKeyRef.current !== originKey) break;
        await prefetchLeadsPage(t, s, q, df, p);
      }
    },
    [buildLeadsCacheKey, prefetchLeadsPage]
  );

  // Fetch CRM leads from MySQL backend API (server-side paginated + cached + prefetched)
  const refreshLeadsFromBackend = useCallback(
    async ({ force = false } = {}) => {
      if (activeTab === 'SentEmails') return;
      const key = buildLeadsCacheKey(activeTab, sourceFilter, debouncedSearch, dashboardFilter, currentPage);
      activeQueryKeyRef.current = key;

      if (force) {
        pageCacheRef.current = {};
      }

      const cached = !force ? pageCacheRef.current[key] : null;
      if (cached) {
        if (cached.meta) setServerMeta(cached.meta);
        if (setLeads) setLeads(cached.leads);
        setIsLoadingLeads(false);
        scheduleLeadsPrefetch(
          activeTab,
          sourceFilter,
          debouncedSearch,
          dashboardFilter,
          currentPage,
          cached.meta?.totalPages || 1
        );
        return;
      }

      try {
        setIsLoadingLeads(true);
        const result = await requestLeadsPage(
          activeTab,
          sourceFilter,
          debouncedSearch,
          dashboardFilter,
          currentPage
        );
        pageCacheRef.current[key] = result;

        if (activeQueryKeyRef.current === key) {
          if (result.meta) setServerMeta(result.meta);
          if (setLeads) setLeads(result.leads);
        }

        scheduleLeadsPrefetch(
          activeTab,
          sourceFilter,
          debouncedSearch,
          dashboardFilter,
          currentPage,
          result.meta?.totalPages || 1
        );
      } catch (err) {
        console.warn('Backend CRM leads fetch skipped or unavailable:', err);
      } finally {
        if (activeQueryKeyRef.current === key) {
          setIsLoadingLeads(false);
        }
      }
    },
    [
      activeTab,
      buildLeadsCacheKey,
      sourceFilter,
      debouncedSearch,
      dashboardFilter,
      currentPage,
      setLeads,
      requestLeadsPage,
      scheduleLeadsPrefetch,
    ]
  );

  useEffect(() => {
    refreshLeadsFromBackend();
  }, [refreshLeadsFromBackend]);

  useEffect(() => {
    const onMutated = () => refreshLeadsFromBackend({ force: true });
    window.addEventListener('njs_data_mutated', onMutated);
    return () => {
      window.removeEventListener('njs_data_mutated', onMutated);
      activeQueryKeyRef.current = '__unmounted__';
    };
  }, [refreshLeadsFromBackend]);

  useEffect(() => {
    adminCrmAndLeadsApi.getMetrics().catch((err) => {
      console.warn('Failed to load CRM lead metrics:', err);
    });
  }, []);

  const fetchSentEmailsForLeadsTab = useCallback(async () => {
    if (activeTab !== 'SentEmails') return;
    setIsLoadingSentEmails(true);
    try {
      const res = await adminDashboardApi.getSentLog({
        range: sentEmailRange,
        ...(sentEmailType ? { type: sentEmailType } : {}),
        ...(sentEmailStatus ? { status: sentEmailStatus } : {}),
        ...(sentEmailSearch.trim() ? { search: sentEmailSearch.trim() } : {}),
        page: sentEmailPage,
        pageSize: 20,
      });
      const data = res?.data || res || {};
      setSentEmails(data.items || []);
      setSentEmailMeta({
        total: data.total ?? 0,
        page: data.page ?? sentEmailPage,
        totalPages: Math.max(1, data.totalPages ?? 1),
      });
    } catch {
      addToast({ type: 'error', title: 'Error', message: 'Failed to load Sent Email Log.' });
    } finally {
      setIsLoadingSentEmails(false);
    }
  }, [activeTab, sentEmailRange, sentEmailType, sentEmailStatus, sentEmailSearch, sentEmailPage, addToast]);

  useEffect(() => {
    fetchSentEmailsForLeadsTab();
  }, [fetchSentEmailsForLeadsTab]);

  // Modals state
  const [isNewModalOpen, setIsNewModalOpen] = useState(false);
  const [viewingLead, setViewingLead] = useState(null);
  const [leadSurveyDraft, setLeadSurveyDraft] = useState('');
  const [resendWelcomeOnSurveyChange, setResendWelcomeOnSurveyChange] = useState(true);
  const [savingLeadSurveyType, setSavingLeadSurveyType] = useState(false);

  useEffect(() => {
    if (viewingLead) {
      setLeadSurveyDraft(
        viewingLead.serviceType || viewingLead.surveyType || viewingLead.enquiry || quoteServices[0]?.name || ''
      );
      setResendWelcomeOnSurveyChange(true);
    }
  }, [viewingLead?.id]);
  const [isEditingLeadContact, setIsEditingLeadContact] = useState(false);
  const [isSavingLeadEdit, setIsSavingLeadEdit] = useState(false);
  const [leadEditForm, setLeadEditForm] = useState({
    clientName: '',
    clientEmail: '',
    clientPhone: '',
    propertyAddress: '',
    postcode: '',
  });
  const [quotingLead, setQuotingLead] = useState(null);
  const [isMobileFiltersOpen, setIsMobileFiltersOpen] = useState(false);
  const [selectedClientEmail, setSelectedClientEmail] = useState(null);
  const [clientModalTab, setClientModalTab] = useState('calls');

  // Lead status classification helpers
  const isNewLead = useCallback((l) => {
    const s = String(l?.status || '').toLowerCase().trim();
    const fee = String(l?.estimatedValue || '').toLowerCase().trim();
    return (
      s === 'new' ||
      s === 'contacted' ||
      s === 'qualified' ||
      s === 'pending quote' ||
      s === 'pending' ||
      s === 'inbound' ||
      (fee.includes('pending') && s !== 'quoted' && s !== 'converted' && s !== 'lost')
    );
  }, []);

  const isQuotedLead = useCallback((l) => {
    const s = String(l?.status || '').toLowerCase().trim();
    const fee = String(l?.estimatedValue || '').toLowerCase().trim();
    return (
      s === 'quoted' ||
      s === 'quote_sent' ||
      s === 'proposal out' ||
      s.includes('quoted') ||
      (fee.includes('proposal') && s !== 'converted' && s !== 'lost')
    );
  }, []);

  const isConvertedLead = useCallback((l) => {
    const s = String(l?.status || '').toLowerCase().trim();
    return s === 'converted' || s === 'won' || s === 'accepted';
  }, []);

  const isLostLead = useCallback((l) => {
    const s = String(l?.status || '').toLowerCase().trim();
    return s === 'lost' || s === 'rejected' || s === 'cancelled';
  }, []);

  // Client-Focused Clean Tabs with 100% matched counts (server counts when paginated)
  const tabs = useMemo(() => {
    if (serverMeta?.counts) {
      return [
        { id: 'All', label: 'All Leads', count: serverMeta.counts.all },
        { id: 'New', label: 'New / Inbound', count: serverMeta.counts.new },
        { id: 'Quoted', label: 'Quoted', count: serverMeta.counts.quoted },
        { id: 'Converted', label: 'Converted', count: serverMeta.counts.converted },
        { id: 'Lost', label: 'Lost', count: serverMeta.counts.lost },
        { id: 'NeedsPropertyDetails', label: 'LSD Needs Property Details', count: serverMeta.counts.needsPropertyDetails },
        { id: 'TestLeads', label: 'Test', count: serverMeta.counts.testLeads },
        { id: 'SentEmails', label: 'Sent Email Log', count: sentEmailMeta?.total },
      ];
    }
    const newCount = leads.filter(isNewLead).length;
    const quotedCount = leads.filter(isQuotedLead).length;
    const convertedCount = leads.filter(isConvertedLead).length;
    const lostCount = leads.filter(isLostLead).length;

    const needsPropCount = leads.filter((l) => l.needsPropertyDetails).length;
    const testLeadCount = leads.filter((l) => l.isTestLead).length;

    return [
      { id: 'All', label: 'All Leads', count: leads.length },
      { id: 'New', label: 'New / Inbound', count: newCount },
      { id: 'Quoted', label: 'Quoted', count: quotedCount },
      { id: 'Converted', label: 'Converted', count: convertedCount },
      { id: 'Lost', label: 'Lost', count: lostCount },
      { id: 'NeedsPropertyDetails', label: 'LSD Needs Property Details', count: needsPropCount },
      { id: 'TestLeads', label: 'Test', count: testLeadCount },
      { id: 'SentEmails', label: 'Sent Email Log', count: sentEmailMeta?.total },
    ];
  }, [serverMeta, leads, isNewLead, isQuotedLead, isConvertedLead, isLostLead, sentEmailMeta?.total]);

  // Unique sources dynamically combined with predefined LEAD_SOURCES
  const availableSources = useMemo(() => {
    const set = new Set(LEAD_SOURCES);
    leads.forEach((l) => {
      if (l.source && String(l.source).trim()) {
        set.add(String(l.source).trim());
      }
    });
    return Array.from(set);
  }, [leads]);

  // Unique owners
  const owners = useMemo(() => {
    const set = new Set();
    leads.forEach((l) => {
      const o = (l.owner || 'Unassigned').trim();
      if (o && o !== 'All') set.add(o);
    });
    if (!set.has('Unassigned')) set.add('Unassigned');
    return ['All', ...Array.from(set)];
  }, [leads]);

  // Quoted pipeline calculations
  const quotedLeads = useMemo(() => {
    return leads.filter(isQuotedLead);
  }, [leads, isQuotedLead]);

  const totalQuotedValue = useMemo(() => {
    return quotedLeads.reduce((acc, l) => {
      const num = parseFloat(String(l.estimatedValue || '0').replace(/[^0-9.]/g, '')) || 0;
      return acc + num;
    }, 0);
  }, [quotedLeads]);

  const convertedLeads = useMemo(() => {
    return leads.filter(isConvertedLead);
  }, [leads, isConvertedLead]);

  // Filtered dataset
  const filteredLeads = useMemo(() => {
    return leads.filter((item) => {
      // 1. Tab filter
      if (activeTab === 'New') {
        if (!isNewLead(item)) return false;
      } else if (activeTab === 'Quoted') {
        if (!isQuotedLead(item)) return false;
      } else if (activeTab === 'Converted') {
        if (!isConvertedLead(item)) return false;
      } else if (activeTab === 'Lost') {
        if (!isLostLead(item)) return false;
      } else if (activeTab === 'NeedsPropertyDetails') {
        if (!item.needsPropertyDetails) return false;
      } else if (activeTab === 'TestLeads') {
        if (!item.isTestLead) return false;
      } else if (activeTab !== 'All') {
        const s = String(item.status || '').toLowerCase().trim();
        if (s !== activeTab.toLowerCase().trim()) return false;
      }

      // 2. Source filter (case-insensitive & alias-aware)
      if (sourceFilter !== 'All') {
        const itemSource = String(item.source || '').toLowerCase().trim();
        const targetSource = String(sourceFilter).toLowerCase().trim();
        const isLsdFilter = targetSource.includes('lsd') || targetSource.includes('local surveyor');
        const isLsdItem = itemSource.includes('lsd') || itemSource.includes('local surveyor');
        if (isLsdFilter && isLsdItem) {
          // matched
        } else if (itemSource !== targetSource) {
          return false;
        }
      }

      // 3. Owner filter
      if (ownerFilter !== 'All') {
        const itemOwner = String(item.owner || 'Unassigned').toLowerCase().trim();
        const targetOwner = String(ownerFilter).toLowerCase().trim();
        if (itemOwner !== targetOwner) {
          return false;
        }
      }

      // 4. Multi-token safe search across all customer/property/quote fields
      if (searchTerm.trim()) {
        const tokens = searchTerm.toLowerCase().trim().split(/\s+/).filter(Boolean);
        const searchableText = [
          item.id,
          item.reference,
          item.customerName,
          item.clientName,
          item.customerEmail,
          item.clientEmail,
          item.customerPhone,
          item.clientPhone,
          item.property,
          item.propertyAddress,
          item.location,
          item.postcode,
          item.enquiry,
          item.serviceType,
          item.source,
          item.status,
          item.estimatedValue,
          item.notes,
        ]
          .filter(Boolean)
          .map((v) => String(v).toLowerCase())
          .join(' ');

        const matchesAll = tokens.every((token) => searchableText.includes(token));
        if (!matchesAll) return false;
      }

      return true;
    });
  }, [
    leads,
    activeTab,
    sourceFilter,
    ownerFilter,
    searchTerm,
    isNewLead,
    isQuotedLead,
    isConvertedLead,
    isLostLead,
  ]);

  // Handle new lead creation
  const handleCreateLead = (newLead) => {
    addLead(newLead);
    addToast({
      type: 'success',
      title: newLead.autoQuoteSent ? 'Lead Registered & Auto-Quote Sent' : 'New Lead Registered',
      message: newLead.autoQuoteSent
        ? `${newLead.customerName} (${newLead.id}) registered and quotation dispatched to ${newLead.customerEmail}.`
        : `${newLead.customerName} (${newLead.id}) has been added to the CRM pipeline.`,
    });
  };

  // SurveyBooker Trigger 1: One-Click Auto-Quote Dispatch
  const handleAutoQuote = async (targetLead) => {
    try {
      const result = await dispatchAutoQuoteForLead(targetLead);
      if (result.success) {
        addToast({
          type: 'success',
          title: 'SurveyBooker Auto-Quote Dispatched',
          message: `Formal proposal for £${result.pricing.totalAmount.toFixed(2)} dispatched to ${targetLead.customerEmail} (${result.quoteRef}).`,
        });
        if (viewingLead && viewingLead.id === targetLead.id) {
          setViewingLead(result.updatedLead);
        }
      }
    } catch (err) {
      addToast({
        type: 'error',
        title: 'Auto-Quote Dispatch Failed',
        message: err.message,
      });
    }
  };

  // Quick status update
  const handleStatusChange = (leadId, newStatus) => {
    updateLeadStatus(leadId, newStatus);
    addToast({
      type: 'info',
      title: 'Status Updated',
      message: `Lead ${leadId} status changed to ${newStatus}.`,
    });
  };

  // Convert deal
  const handleConvertDeal = (leadId) => {
    updateLeadStatus(leadId, 'Converted');
    addToast({
      type: 'success',
      title: 'Deal Won & Converted',
      message: `Lead ${leadId} proposal accepted! Converted to confirmed survey job.`,
    });
  };

  // Quote sent callback
  const handleQuoteSent = (leadId, quotedAmount, quoteRef, options = {}) => {
    updateLeadStatus(leadId, 'Quoted', {
      estimatedValue: quotedAmount,
      quoteRef: quoteRef,
      ...options,
    });
    if (viewingLead && viewingLead.id === leadId) {
      setViewingLead((prev) => ({
        ...prev,
        status: 'Quoted',
        estimatedValue: quotedAmount,
        quoteRef: quoteRef,
      }));
    }
  };

  // Archive lead (soft-archive via client-file/archive without permanent deletion)
  const handleArchiveLead = async (lead) => {
    const leadId = lead?.dbId || lead?.id;
    const label = lead?.name || lead?.id || leadId;
    if (!window.confirm(`Archive lead ${label}? It will be moved out of active leads without permanently deleting any records.`)) {
      return;
    }
    try {
      await adminCrmAndLeadsApi.archiveClientFile({
        ...(lead?.dbId ? { leadId: lead.dbId } : typeof leadId === 'number' ? { leadId } : {}),
        ...(lead?.customerEmail ? { email: lead.customerEmail } : {}),
      });
      if (lead?.id) {
        updateLeadStatus(lead.id, 'Lost');
      }
      adminDashboardApi.invalidateCache();
      try {
        await adminCrmAndLeadsApi.getMetrics();
      } catch (mErr) {
        console.warn('Metrics refresh notice:', mErr?.message);
      }
      addToast({
        type: 'success',
        title: 'Lead Archived',
        message: `${label} has been archived safely.`,
      });
    } catch (err) {
      console.error('Failed to archive lead:', err);
      addToast({
        type: 'error',
        title: 'Archive Failed',
        message: err?.message || 'Could not archive lead. Please try again.',
      });
    }
  };

  // Delete lead permanently from state and backend database
  const handleDeleteLead = async (leadId) => {
    if (window.confirm(`Are you sure you want to permanently delete lead ${leadId}?`)) {
      try {
        // Call backend API once to delete from MySQL DB (avoid duplicate DELETE via useLeads().deleteLead)
        await adminCrmAndLeadsApi.deleteLead(leadId);

        const isEmail = typeof leadId === 'string' && leadId.includes('@');
        const cleanEmail = isEmail ? leadId.toLowerCase().trim() : '';
        setLeads((prev) =>
          prev.filter((l) => {
            const lEmail = (l.customerEmail || l.clientEmail || '').toLowerCase().trim();
            if (cleanEmail && lEmail === cleanEmail) return false;
            return (
              l.id !== leadId &&
              String(l.dbId) !== String(leadId) &&
              String(l.reference) !== String(leadId)
            );
          })
        );

        // 4. Invalidate caches & metrics
        adminDashboardApi.invalidateCache();
        try {
          await adminCrmAndLeadsApi.getMetrics();
        } catch (mErr) {
          console.warn('Metrics refresh notice:', mErr?.message);
        }

        addToast({
          type: 'success',
          title: 'Lead Deleted',
          message: `Lead ${leadId} has been permanently removed from the platform.`,
        });
      } catch (err) {
        console.error('Failed to delete lead:', err);
        addToast({
          type: 'error',
          title: 'Deletion Failed',
          message: err?.message || 'Could not delete lead. Please try again.',
        });
      }
    }
  };

  // Table state & helpers
  const [sortKey, setSortKey] = useState(null);
  const [sortDir, setSortDir] = useState('asc');

  // Reset page when filter/search/tab changes
  useEffect(() => {
    setCurrentPage(1);
  }, [activeTab, sourceFilter, ownerFilter, searchTerm]);

  const handleSort = (key) => {
    if (sortKey === key) {
      setSortDir((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortKey(key);
      setSortDir('asc');
    }
  };

  const sortedLeads = useMemo(() => {
    if (!sortKey) return filteredLeads;
    return [...filteredLeads].sort((a, b) => {
      const valA = a[sortKey];
      const valB = b[sortKey];
      if (valA === valB) return 0;
      if (valA === undefined || valA === null) return 1;
      if (valB === undefined || valB === null) return -1;
      const compare = String(valA).localeCompare(String(valB), undefined, {
        numeric: true,
        sensitivity: 'base',
      });
      return sortDir === 'asc' ? compare : -compare;
    });
  }, [filteredLeads, sortKey, sortDir]);

  const totalCount = serverMeta ? serverMeta.total : sortedLeads.length;
  const totalPages = serverMeta ? serverMeta.totalPages : Math.max(1, Math.ceil(sortedLeads.length / pageSize));
  const effectivePage = Math.min(currentPage, totalPages);
  const paginatedLeads = useMemo(() => {
    if (serverMeta) return sortedLeads;
    const start = (effectivePage - 1) * pageSize;
    return sortedLeads.slice(start, start + pageSize);
  }, [serverMeta, sortedLeads, effectivePage, pageSize]);

  return (
    <div className="p-4 sm:p-6 w-full max-w-[1800px] mx-auto space-y-6 pb-12">
      {/* Page Header */}
      <PageHeader
        title="CRM & Leads Pipeline"
        subtitle="Track incoming survey enquiries, conversion funnels, quote acceptance, and customer engagement."
        breadcrumb={['Admin', 'CRM & Leads']}
        actionLabel="New Lead"
        actionIcon={Plus}
        onAction={() => setIsNewModalOpen(true)}
      />

      <div className="flex items-center justify-end gap-2 -mt-2">
        <button
          type="button"
          onClick={async () => {
            setIsWebhookLogsOpen(true);
            setIsLoadingLogs(true);
            setSelectedRawLog(null);
            try {
              const res = await adminCrmAndLeadsApi.getLsdWebhookLogs({ limit: 50 });
              setWebhookLogs(res?.data?.logs || []);
            } catch {
              setWebhookLogs([]);
            } finally {
              setIsLoadingLogs(false);
            }
          }}
          className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-bold text-[#0B1F4D] shadow-2xs cursor-pointer transition-colors"
        >
          LSD Webhook Logs
        </button>
        <button
          type="button"
          onClick={() => {
            setLsdImportResult(null);
            setIsLsdImportOpen(true);
          }}
          className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-bold text-[#0B1F4D] shadow-2xs cursor-pointer transition-colors"
        >
          Import from LSD Email / CSV
        </button>
      </div>

      {/* 3 Compact Metric Highlight Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 sm:gap-4">
        <StatCard
          value={serverMeta?.counts?.all ?? leads.length}
          label={(serverMeta?.counts?.all ?? leads.length) === 1 ? 'Active Lead' : 'Inbound Inquiries'}
          hint="Local Surveyors Direct, Website, and Direct Enquiries"
          tone="sky"
          icon={Target}
        />
        <StatCard
          value={`£${(serverMeta ? serverMeta.totalQuotedValue : totalQuotedValue).toLocaleString('en-GB', { minimumFractionDigits: 2 })}`}
          label="Quoted Deals Value"
          hint={`${serverMeta?.counts?.quoted ?? quotedLeads.length} Fee proposals dispatched to clients`}
          tone="amber"
          icon={TrendingUp}
        />
        <StatCard
          value={serverMeta?.counts?.converted ?? convertedLeads.length}
          label="Won Conversions"
          hint={`${(((serverMeta?.counts?.converted ?? convertedLeads.length) / ((serverMeta?.counts?.all ?? leads.length) || 1)) * 100).toFixed(1)}% Conversion to live instructions`}
          tone="emerald"
          icon={CheckCircle2}
          className="col-span-2 sm:col-span-1"
        />
      </div>

      {/* Tabs */}
      <Tabs
        tabs={tabs}
        activeTab={activeTab}
        onChange={(nextTab) => {
          setActiveTab(nextTab);
          setCurrentPage(1);
        }}
      />

      {/* Active Dashboard Filter Chip */}
      {dashboardFilter && (
        <div className="flex items-center gap-2 flex-wrap">
          <span className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-amber-50 border border-amber-300 text-amber-900 text-xs font-bold shadow-2xs">
            <span>
              Filter: {dashboardFilter === 'quotes-to-submit' ? 'Quotes to submit' : dashboardFilter}
              {serverMeta?.total !== undefined ? ` (${serverMeta.total})` : ''}
            </span>
            <button
              type="button"
              onClick={clearDashboardFilter}
              aria-label="Clear filter"
              className="p-0.5 rounded-full hover:bg-amber-200/70 text-amber-800 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </span>
        </div>
      )}

      {/* Quoted Deals Executive Pipeline Banner */}
      {activeTab === 'Quoted' && (
        <div className="p-4 bg-gradient-to-r from-amber-500/15 via-amber-400/10 to-transparent border border-amber-300/80 rounded-2xl flex items-center justify-between flex-wrap gap-3 animate-in fade-in duration-200">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-amber-500 text-slate-950 font-black flex items-center justify-center shrink-0 shadow-xs">
              <PoundSterling className="w-5 h-5" />
            </div>
            <div>
              <h4 className="text-xs font-bold text-slate-900 uppercase tracking-wider">
                Active Quoted Deals Pipeline
              </h4>
              <p className="text-xs text-slate-600 mt-0.5">
                Fee proposals dispatched via email or Local Surveyors Direct. Click &apos;Convert
                Deal&apos; in actions when client accepts.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-4">
            <div className="text-right">
              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
                Total Deals Quoted
              </span>
              <span className="text-base font-extrabold text-[#0B1F4D]">
                {quotedLeads.length} Proposals
              </span>
            </div>
            <div className="text-right pl-4 border-l border-amber-200">
              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
                Pipeline Value
              </span>
              <span className="text-base font-black text-amber-700 font-mono">
                £{totalQuotedValue.toLocaleString('en-GB', { minimumFractionDigits: 2 })}
              </span>
            </div>
          </div>
        </div>
      )}

      {activeTab === 'SentEmails' ? (
        <div className="bg-white rounded-3xl border border-slate-200/90 shadow-xs overflow-hidden">
          <div className="p-4 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-bold text-[#0B1F4D] flex items-center gap-2">
                <Mail className="w-4 h-4 text-[#2563EB]" />
                Sent Email Log (LSD &amp; Customer Emails)
              </h3>
              <p className="text-[11px] text-slate-500">
                Inspect dispatched and failed Welcome/Stage emails, view full HTML content, or open linked Leads.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2.5" />
                <input
                  type="text"
                  placeholder="Search name, email, LSD ref..."
                  value={sentEmailSearch}
                  onChange={(e) => {
                    setSentEmailSearch(e.target.value);
                    setSentEmailPage(1);
                  }}
                  className="pl-8 pr-3 py-1.5 bg-white border border-slate-200 rounded-xl text-xs min-h-[36px]"
                />
              </div>
              <select
                value={sentEmailType}
                onChange={(e) => {
                  setSentEmailType(e.target.value);
                  setSentEmailPage(1);
                }}
                className="px-2.5 py-1.5 bg-white border border-slate-200 rounded-xl text-xs min-h-[36px]"
              >
                <option value="">All types</option>
                <option value="welcome">Welcome email</option>
                <option value="quote">Quote</option>
                <option value="terms">Terms</option>
                <option value="payment_request">Payment request</option>
                <option value="appointment">Appointment</option>
                <option value="report">Report</option>
              </select>
              <select
                value={sentEmailStatus}
                onChange={(e) => {
                  setSentEmailStatus(e.target.value);
                  setSentEmailPage(1);
                }}
                className="px-2.5 py-1.5 bg-white border border-slate-200 rounded-xl text-xs min-h-[36px]"
              >
                {EMAIL_STATUS_OPTIONS.map((opt) => (
                  <option key={opt.value || 'all'} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
              <select
                value={sentEmailRange}
                onChange={(e) => {
                  setSentEmailRange(e.target.value);
                  setSentEmailPage(1);
                }}
                className="px-2.5 py-1.5 bg-white border border-slate-200 rounded-xl text-xs min-h-[36px]"
              >
                <option value="all">All time</option>
                <option value="today">Today</option>
                <option value="7d">Last 7 days</option>
                <option value="30d">Last 30 days</option>
              </select>
              <button
                type="button"
                onClick={fetchSentEmailsForLeadsTab}
                className="inline-flex items-center gap-1 px-3 py-1.5 bg-white border border-slate-200 rounded-xl text-xs font-bold text-[#0B1F4D] hover:bg-slate-100 min-h-[36px] cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" /> Refresh
              </button>
            </div>
          </div>

          {isLoadingSentEmails ? (
            <div className="p-10 text-center text-xs text-slate-500">Loading Sent Email Log...</div>
          ) : sentEmails.length === 0 ? (
            <div className="p-10 text-center text-xs text-slate-500">No sent email records match your filters.</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-[11px] border-collapse">
                <thead className="bg-slate-50/90 border-b border-slate-200 text-slate-500 uppercase tracking-wider text-[10px] font-bold">
                  <tr>
                    <th className="py-2.5 px-3 whitespace-nowrap">Date (London)</th>
                    <th className="py-2.5 px-3">Recipient</th>
                    <th className="py-2.5 px-3">Subject &amp; Template</th>
                    <th className="py-2.5 px-3">Lead / Reference</th>
                    <th className="py-2.5 px-3 whitespace-nowrap">Status</th>
                    <th className="py-2.5 px-3 text-right whitespace-nowrap">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {sentEmails.map((item) => {
                    const badge = getEmailStatusBadge(item.status, item.rawStatus);
                    const isFailed = String(item.rawStatus || item.status || '').toUpperCase() === 'FAILED';
                    const leadUrl = buildClientFileUrl({
                      leadId: item.leadId,
                      email: item.recipientEmail,
                      tab: 'emails',
                    });
                    return (
                      <tr key={item.id} className="hover:bg-slate-50">
                        <td className="py-2.5 px-3 whitespace-nowrap text-slate-600">
                          {formatLondonEmailDateTime(item.sentAt)}
                        </td>
                        <td className="py-2.5 px-3 max-w-[200px]">
                          <div className="font-bold text-slate-800 truncate">{item.customer}</div>
                          <div className="text-[10px] font-mono text-slate-500 truncate">{item.recipientEmail}</div>
                        </td>
                        <td className="py-2.5 px-3 max-w-[260px]">
                          <div className="font-semibold text-slate-800 truncate" title={item.subject || ''}>
                            {item.subject || '—'}
                          </div>
                          <div className="text-[10px] font-mono text-slate-500 truncate">{item.templateKey}</div>
                        </td>
                        <td className="py-2.5 px-3 whitespace-nowrap">
                          <div className="font-mono font-semibold text-slate-700">{item.reference || '—'}</div>
                          {item.leadId && leadUrl && (
                            <button
                              type="button"
                              onClick={() => navigate(leadUrl)}
                              className="inline-flex items-center gap-1 text-[10px] font-bold text-[#2563EB] hover:underline cursor-pointer"
                            >
                              Lead #{item.leadId} <ExternalLink className="w-3 h-3" />
                            </button>
                          )}
                        </td>
                        <td className="py-2.5 px-3 whitespace-nowrap">
                          <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${badge.className}`}>
                            {badge.label}
                          </span>
                        </td>
                        <td className="py-2.5 px-3 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => setViewingSentEmail(item)}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-blue-50 hover:bg-blue-100 border border-blue-200 text-[#0B1F4D] font-bold cursor-pointer"
                            >
                              <Eye className="w-3 h-3 text-[#2563EB]" /> View
                            </button>
                            {isFailed && (
                              <button
                                type="button"
                                disabled={resendingSentEmailId === item.id}
                                onClick={async () => {
                                  setResendingSentEmailId(item.id);
                                  try {
                                    const res = await adminSettingsApi.resendEmailLog(item.id);
                                    const payload = res?.data || res || {};
                                    addToast({
                                      type: payload?.sent ? 'success' : 'error',
                                      title: payload?.sent ? 'Email Resent' : 'Resend Failed',
                                      message: payload?.sent
                                        ? `Email resent to ${item.recipientEmail}`
                                        : payload?.log?.errorMessage || 'Could not resend email.',
                                    });
                                    fetchSentEmailsForLeadsTab();
                                  } catch (err) {
                                    addToast({
                                      type: 'error',
                                      title: 'Resend Failed',
                                      message: err?.message || 'Could not resend email.',
                                    });
                                  } finally {
                                    setResendingSentEmailId(null);
                                  }
                                }}
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#0B1F4D] hover:bg-[#162E6E] text-white font-bold cursor-pointer disabled:opacity-50"
                              >
                                <Send className="w-3 h-3" /> {resendingSentEmailId === item.id ? 'Sending...' : 'Resend'}
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}

          {sentEmailMeta && sentEmailMeta.totalPages > 1 && (
            <div className="p-3.5 bg-slate-50/70 border-t border-slate-200 flex items-center justify-between text-xs text-slate-600">
              <span>
                Page {sentEmailMeta.page} of {sentEmailMeta.totalPages} ({sentEmailMeta.total} records)
              </span>
              <PaginationControls
                currentPage={sentEmailPage}
                totalPages={sentEmailMeta.totalPages}
                onPageChange={setSentEmailPage}
              />
            </div>
          )}
        </div>
      ) : (
        <>
          {/* Controls & Filter Toolbar */}
          <div className="bg-white p-3.5 sm:p-4 rounded-2xl border border-slate-200/90 shadow-2xs flex flex-col md:flex-row md:items-center justify-between gap-3">
        {/* Search input + Mobile Filter Button */}
        <div className="flex items-center gap-2 flex-1 max-w-xl">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search by customer, property, postcode..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-9 pr-4 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs sm:text-sm text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-[#2563EB]/40 focus:border-[#2563EB] focus:bg-white transition-all min-h-[42px]"
            />
          </div>

          {/* Mobile Filter Button */}
          <button
            type="button"
            onClick={() => setIsMobileFiltersOpen(true)}
            className="md:hidden flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold min-h-[42px] shrink-0 cursor-pointer"
          >
            <Filter className="w-4 h-4 text-[#2563EB]" />
            <span>Filters</span>
            {(sourceFilter !== 'All' || ownerFilter !== 'All') && (
              <span className="w-2 h-2 rounded-full bg-[#2563EB]" />
            )}
          </button>
        </div>

        {/* Desktop Inline Filters */}
        <div className="hidden md:flex flex-wrap items-center gap-2">
          {/* Source Filter */}
          <div className="flex items-center gap-1.5 text-xs text-slate-600">
            <span className="text-slate-400 text-[11px] font-semibold">Source:</span>
            <select
              value={sourceFilter}
              onChange={(e) => setSourceFilter(e.target.value)}
              className="px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-800 focus:outline-none focus:ring-1 focus:ring-[#2563EB] min-h-[40px] cursor-pointer"
            >
              <option value="All">All Sources</option>
              {availableSources.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>

          {/* Owner Filter */}
          <div className="flex items-center gap-1.5 text-xs text-slate-600">
            <span className="text-slate-400 text-[11px] font-semibold">Owner:</span>
            <select
              value={ownerFilter}
              onChange={(e) => setOwnerFilter(e.target.value)}
              className="px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-800 focus:outline-none focus:ring-1 focus:ring-[#2563EB] min-h-[40px] cursor-pointer"
            >
              {owners.map((o) => (
                <option key={o} value={o}>
                  {o === 'All' ? 'All Owners' : o}
                </option>
              ))}
            </select>
          </div>

          {/* Reset Filters */}
          {(searchTerm || sourceFilter !== 'All' || ownerFilter !== 'All' || activeTab !== 'All' || dashboardFilter) && (
            <button
              onClick={() => {
                setSearchTerm('');
                setSourceFilter('All');
                setOwnerFilter('All');
                setActiveTab('All');
                if (dashboardFilter) clearDashboardFilter();
              }}
              className="px-3 py-1.5 rounded-xl text-xs font-semibold text-rose-600 hover:bg-rose-50 border border-rose-200 transition-colors min-h-[40px] cursor-pointer"
            >
              Reset Filters
            </button>
          )}
        </div>
      </div>

      {/* Mobile Filter Bottom Sheet Modal */}
      <Modal
        isOpen={isMobileFiltersOpen}
        onClose={() => setIsMobileFiltersOpen(false)}
        title="Filter Leads"
        subtitle="Narrow down survey inquiries by lead source or assigned coordinator"
        footer={
          <div className="w-full flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => {
                setSourceFilter('All');
                setOwnerFilter('All');
                setIsMobileFiltersOpen(false);
              }}
              className="px-4 py-2.5 rounded-xl border border-slate-200 text-xs font-bold text-slate-600 min-h-[44px]"
            >
              Reset All
            </button>
            <button
              type="button"
              onClick={() => setIsMobileFiltersOpen(false)}
              className="px-5 py-2.5 rounded-xl bg-[#0B1F4D] text-white text-xs font-bold min-h-[44px]"
            >
              Apply Filters
            </button>
          </div>
        }
      >
        <div className="space-y-4 text-xs">
          <div>
            <label className="block font-bold text-slate-700 mb-1.5">Inquiry Lead Source</label>
            <select
              value={sourceFilter}
              onChange={(e) => setSourceFilter(e.target.value)}
              className="w-full px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold min-h-[44px]"
            >
              <option value="All">All Sources</option>
              {availableSources.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block font-bold text-slate-700 mb-1.5">Survey Coordinator (Owner)</label>
            <select
              value={ownerFilter}
              onChange={(e) => setOwnerFilter(e.target.value)}
              className="w-full px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold min-h-[44px]"
            >
              {owners.map((o) => (
                <option key={o} value={o}>
                  {o === 'All' ? 'All Owners' : o}
                </option>
              ))}
            </select>
          </div>
        </div>
      </Modal>

      {/* Main Table Component */}
      <div className="bg-white rounded-3xl border border-slate-200/90 shadow-xs overflow-hidden">
        {filteredLeads.length === 0 ? (
          <div className="p-12 text-center">
            <Filter className="w-10 h-10 text-slate-300 mx-auto mb-3" />
            <p className="text-sm font-bold text-slate-700">No leads found</p>
            <p className="text-xs text-slate-500 mt-1">
              No survey enquiries match your selected tab, search terms or filters.
            </p>
            <button
              onClick={() => setIsNewModalOpen(true)}
              className="mt-4 px-4 py-2 rounded-xl bg-[#0B1F4D] text-white text-xs font-bold hover:bg-[#162E6E] cursor-pointer"
            >
              Create New Lead
            </button>
          </div>
        ) : (
          <>
            <div className="overflow-x-auto min-h-[280px]">
              <table className="w-full text-left text-[11px] border-collapse">
                <thead className="bg-slate-50/90 border-b border-slate-200 text-slate-500 uppercase tracking-wider text-[10px] font-bold">
                  <tr>
                    <th
                      onClick={() => handleSort('status')}
                      className="py-2.5 px-1.5 whitespace-nowrap cursor-pointer hover:bg-slate-100/60 transition-colors select-none"
                    >
                      <div className="flex items-center gap-1">
                        <span>Status</span>
                        {sortKey === 'status' ? (
                          sortDir === 'asc' ? <ChevronUp className="w-3.5 h-3.5 text-[#2563EB]" /> : <ChevronDown className="w-3.5 h-3.5 text-[#2563EB]" />
                        ) : (
                          <ChevronsUpDown className="w-3 h-3 opacity-40" />
                        )}
                      </div>
                    </th>
                    <th
                      onClick={() => handleSort('customerName')}
                      className="py-2.5 px-1.5 whitespace-nowrap cursor-pointer hover:bg-slate-100/60 transition-colors select-none"
                    >
                      <div className="flex items-center gap-1">
                        <span>Customer</span>
                        {sortKey === 'customerName' ? (
                          sortDir === 'asc' ? <ChevronUp className="w-3.5 h-3.5 text-[#2563EB]" /> : <ChevronDown className="w-3.5 h-3.5 text-[#2563EB]" />
                        ) : (
                          <ChevronsUpDown className="w-3 h-3 opacity-40" />
                        )}
                      </div>
                    </th>
                    <th
                      onClick={() => handleSort('id')}
                      className="py-2.5 px-1.5 whitespace-nowrap cursor-pointer hover:bg-slate-100/60 transition-colors select-none"
                    >
                      <div className="flex items-center gap-1">
                        <span>Lead / Date</span>
                        {sortKey === 'id' ? (
                          sortDir === 'asc' ? <ChevronUp className="w-3.5 h-3.5 text-[#2563EB]" /> : <ChevronDown className="w-3.5 h-3.5 text-[#2563EB]" />
                        ) : (
                          <ChevronsUpDown className="w-3 h-3 opacity-40" />
                        )}
                      </div>
                    </th>
                    <th className="py-2.5 px-1.5 whitespace-nowrap">
                      <span>Phone</span>
                    </th>
                    <th className="py-2.5 px-1.5 whitespace-nowrap">
                      <span>Email</span>
                    </th>
                    <th
                      onClick={() => handleSort('property')}
                      className="py-2.5 px-1.5 cursor-pointer hover:bg-slate-100/60 transition-colors select-none"
                    >
                      <div className="flex items-center gap-1">
                        <span>Property</span>
                        {sortKey === 'property' ? (
                          sortDir === 'asc' ? <ChevronUp className="w-3.5 h-3.5 text-[#2563EB]" /> : <ChevronDown className="w-3.5 h-3.5 text-[#2563EB]" />
                        ) : (
                          <ChevronsUpDown className="w-3 h-3 opacity-40" />
                        )}
                      </div>
                    </th>
                    <th
                      onClick={() => handleSort('enquiry')}
                      className="py-2.5 px-1.5 whitespace-nowrap cursor-pointer hover:bg-slate-100/60 transition-colors select-none"
                    >
                      <div className="flex items-center gap-1">
                        <span>Service</span>
                        {sortKey === 'enquiry' ? (
                          sortDir === 'asc' ? <ChevronUp className="w-3.5 h-3.5 text-[#2563EB]" /> : <ChevronDown className="w-3.5 h-3.5 text-[#2563EB]" />
                        ) : (
                          <ChevronsUpDown className="w-3 h-3 opacity-40" />
                        )}
                      </div>
                    </th>
                    <th
                      onClick={() => handleSort('estimatedValue')}
                      className="py-2.5 px-1.5 whitespace-nowrap cursor-pointer hover:bg-slate-100/60 transition-colors select-none"
                    >
                      <div className="flex items-center gap-1">
                        <span>Quote</span>
                        {sortKey === 'estimatedValue' ? (
                          sortDir === 'asc' ? <ChevronUp className="w-3.5 h-3.5 text-[#2563EB]" /> : <ChevronDown className="w-3.5 h-3.5 text-[#2563EB]" />
                        ) : (
                          <ChevronsUpDown className="w-3 h-3 opacity-40" />
                        )}
                      </div>
                    </th>
                    <th className="py-2.5 px-1.5 text-right whitespace-nowrap sticky right-0 z-10 bg-slate-50/95">Actions</th>
                    <th
                      onClick={() => handleSort('source')}
                      className="py-2.5 px-1.5 whitespace-nowrap cursor-pointer hover:bg-slate-100/60 transition-colors select-none"
                    >
                      <div className="flex items-center gap-1">
                        <span>Source</span>
                        {sortKey === 'source' ? (
                          sortDir === 'asc' ? <ChevronUp className="w-3.5 h-3.5 text-[#2563EB]" /> : <ChevronDown className="w-3.5 h-3.5 text-[#2563EB]" />
                        ) : (
                          <ChevronsUpDown className="w-3 h-3 opacity-40" />
                        )}
                      </div>
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {paginatedLeads.length === 0 ? (
                    <tr>
                      <td colSpan={10} className="py-12 px-4 text-center">
                        <div className="max-w-sm mx-auto flex flex-col items-center">
                          <div className="w-12 h-12 rounded-2xl bg-slate-100 flex items-center justify-center text-slate-400 mb-3">
                            <Search className="w-6 h-6" />
                          </div>
                          <h4 className="text-sm font-bold text-slate-900">No matching leads found</h4>
                          <p className="text-xs text-slate-500 mt-1">
                            {searchTerm || sourceFilter !== 'All' || ownerFilter !== 'All' || activeTab !== 'All'
                              ? 'Try adjusting your search criteria, source filter, or tab selection.'
                              : 'No leads are currently available in this pipeline stage.'}
                          </p>
                          {(searchTerm || sourceFilter !== 'All' || ownerFilter !== 'All' || activeTab !== 'All') && (
                            <button
                              type="button"
                              onClick={() => {
                                setSearchTerm('');
                                setSourceFilter('All');
                                setOwnerFilter('All');
                                setActiveTab('All');
                              }}
                              className="mt-3 px-3.5 py-1.5 rounded-xl bg-blue-50 text-[#0B1F4D] hover:bg-blue-100 font-bold text-xs transition-colors cursor-pointer"
                            >
                              Reset All Filters
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ) : (
                    paginatedLeads.map((row) => (
                      <LeadTableRow
                        key={row.id}
                        row={row}
                        navigate={navigate}
                        setViewingLead={setViewingLead}
                        setQuotingLead={setQuotingLead}
                        handleAutoQuote={handleAutoQuote}
                        handleConvertDeal={handleConvertDeal}
                        handleStatusChange={handleStatusChange}
                        handleArchiveLead={handleArchiveLead}
                        handleDeleteLead={handleDeleteLead}
                      />
                    )))}
                </tbody>
              </table>
            </div>

            {/* Clean Pagination Footer */}
            <div className="p-3.5 sm:p-4 bg-slate-50/70 border-t border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-slate-600">
              <div className="text-[11px] text-slate-500 font-medium">
                Showing{' '}
                <span className="font-bold text-slate-800">
                  {totalCount === 0 ? 0 : (effectivePage - 1) * pageSize + 1}
                </span>{' '}
                to{' '}
                <span className="font-bold text-slate-800">
                  {Math.min(effectivePage * pageSize, totalCount)}
                </span>{' '}
                of <span className="font-bold text-slate-800">{totalCount}</span> leads
              </div>

              <PaginationControls
                currentPage={effectivePage}
                totalPages={totalPages}
                onPageChange={setCurrentPage}
              />
            </div>
          </>
        )}
      </div>
        </>
      )}

      {/* Sent Email HTML Preview Modal (Leads Tab) */}
      {viewingSentEmail && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setViewingSentEmail(null)}
        >
          <div
            className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-3xl max-h-[90vh] flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-4 bg-slate-50 border-b border-slate-200 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <h3 className="text-sm font-bold text-[#0B1F4D] truncate">
                  {viewingSentEmail.subject || viewingSentEmail.templateKey || 'Email Preview'}
                </h3>
                <p className="text-[11px] text-slate-500 truncate">
                  To: {viewingSentEmail.customer} ({viewingSentEmail.recipientEmail}) • {formatLondonEmailDateTime(viewingSentEmail.sentAt)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setViewingSentEmail(null)}
                className="p-1.5 rounded-lg hover:bg-slate-200 text-slate-500 cursor-pointer"
                aria-label="Close sent email preview"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 overflow-y-auto space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 p-3.5 rounded-xl bg-slate-50 border border-slate-200 text-xs">
                <div className="min-w-0">
                  <span className="text-[10px] font-bold text-slate-400 uppercase block">Reference / Lead ID</span>
                  <span className="font-mono font-bold text-slate-800 break-all block">
                    {viewingSentEmail.reference || '—'}
                    {viewingSentEmail.leadId ? ` (Lead #${viewingSentEmail.leadId})` : ''}
                  </span>
                </div>
                <div className="min-w-0">
                  <span className="text-[10px] font-bold text-slate-400 uppercase block">Template</span>
                  <span className="font-mono text-slate-700 break-all">{viewingSentEmail.templateKey}</span>
                </div>
                <div className="min-w-0">
                  <span className="text-[10px] font-bold text-slate-400 uppercase block">Status</span>
                  {(() => {
                    const b = getEmailStatusBadge(viewingSentEmail.status, viewingSentEmail.rawStatus);
                    return <span className={`inline-block mt-0.5 px-2 py-0.5 rounded-full text-[10px] font-bold ${b.className}`}>{b.label}</span>;
                  })()}
                </div>
              </div>
              {viewingSentEmail.errorMessage && (
                <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-800">
                  <strong>Delivery Error / Note:</strong> {viewingSentEmail.errorMessage}
                </div>
              )}
              {viewingSentEmail.htmlBody ? (
                <div className="rounded-xl border border-slate-200 overflow-hidden bg-white">
                  <div className="px-3 py-1.5 bg-slate-50 border-b border-slate-200 text-[11px] font-bold text-slate-500">
                    Email Content Preview
                  </div>
                  <iframe
                    title="Leads sent email preview"
                    sandbox=""
                    srcDoc={sanitizeEmailPreviewHtml(viewingSentEmail.htmlBody)}
                    className="w-full h-[360px] bg-white border-0"
                  />
                </div>
              ) : (
                <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-500 text-center">
                  Full email HTML body was not stored for this entry.
                </div>
              )}
            </div>
            <div className="px-5 py-3 bg-slate-50 border-t border-slate-200 flex items-center justify-between gap-2">
              <div>
                {viewingSentEmail.leadId && (
                  <button
                    type="button"
                    onClick={() => {
                      const url = buildClientFileUrl({
                        leadId: viewingSentEmail.leadId,
                        email: viewingSentEmail.recipientEmail,
                        tab: 'emails',
                      });
                      setViewingSentEmail(null);
                      if (url) navigate(url);
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#0B1F4D] text-white text-xs font-bold cursor-pointer"
                  >
                    <ExternalLink className="w-3.5 h-3.5" /> Open Lead / Client File
                  </button>
                )}
              </div>
              <button
                type="button"
                onClick={() => setViewingSentEmail(null)}
                className="px-4 py-1.5 rounded-xl border border-slate-300 bg-white text-slate-700 text-xs font-bold cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* New Lead Modal */}
      <NewLeadModal
        isOpen={isNewModalOpen}
        onClose={() => setIsNewModalOpen(false)}
        onSubmit={handleCreateLead}
      />

      {/* Import from LSD Email / CSV Modal */}
      <Modal
        isOpen={isLsdImportOpen}
        onClose={() => !isImportingLsd && setIsLsdImportOpen(false)}
        title="Import from Local Surveyors Direct (Email / CSV)"
        size="lg"
        footer={
          <div className="flex items-center justify-end gap-2.5 w-full">
            <button
              type="button"
              disabled={isImportingLsd}
              onClick={() => setIsLsdImportOpen(false)}
              className="px-4 py-2 text-xs font-bold text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-xl cursor-pointer"
            >
              Close
            </button>
            <button
              type="button"
              disabled={isImportingLsd || !lsdImportText.trim()}
              onClick={async () => {
                setIsImportingLsd(true);
                setLsdImportResult(null);
                try {
                  const res = await adminCrmAndLeadsApi.importLsd({
                    mode: lsdImportMode,
                    rawText: lsdImportText,
                  });
                  const payload = res?.data || res;
                  setLsdImportResult(payload);
                  if (payload?.created?.length > 0) {
                    await refreshLeadsFromBackend({ force: true });
                  }
                  addToast({
                    type: payload?.duplicates?.length > 0 && !payload?.created?.length ? 'warning' : 'success',
                    title: 'LSD Import Processed',
                    message: `${payload?.summary?.createdCount || 0} created, ${payload?.summary?.duplicateCount || 0} duplicate(s) flagged.`,
                  });
                } catch (err) {
                  addToast({
                    type: 'error',
                    title: 'LSD Import Failed',
                    message: err?.message || 'Could not parse or import LSD lead.',
                  });
                } finally {
                  setIsImportingLsd(false);
                }
              }}
              className="px-4 py-2 text-xs font-bold text-white bg-[#0B1F4D] hover:bg-[#162E6E] rounded-xl cursor-pointer disabled:opacity-50"
            >
              {isImportingLsd ? 'Importing...' : 'Import Lead(s)'}
            </button>
          </div>
        }
      >
        <div className="space-y-4">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setLsdImportMode('email')}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold cursor-pointer ${lsdImportMode === 'email' ? 'bg-[#0B1F4D] text-white' : 'bg-slate-100 text-slate-600'}`}
            >
              Paste LSD Notification Email
            </button>
            <button
              type="button"
              onClick={() => setLsdImportMode('csv')}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold cursor-pointer ${lsdImportMode === 'csv' ? 'bg-[#0B1F4D] text-white' : 'bg-slate-100 text-slate-600'}`}
            >
              Upload / Paste CSV
            </button>
          </div>

          {lsdImportMode === 'csv' && (
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Upload CSV File (optional)</label>
              <input
                type="file"
                accept=".csv,text/csv"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (!file) return;
                  const reader = new FileReader();
                  reader.onload = () => setLsdImportText(String(reader.result || ''));
                  reader.readAsText(file);
                }}
                className="text-xs text-slate-600"
              />
            </div>
          )}

          <textarea
            rows={7}
            value={lsdImportText}
            onChange={(e) => setLsdImportText(e.target.value)}
            placeholder={
              lsdImportMode === 'email'
                ? 'Paste full LSD notification email text:\nExternal Ref: LSD-99881\nName: Jane Doe\nEmail: jane@example.com\nPhone: 07700900123\nAddress: 10 High Street, London\nPostcode: SW1A 1AA\nSurvey Type: RICS Level 2 Home Survey\nNotes: Access via agent'
                : 'externalRef,clientName,clientEmail,clientPhone,propertyAddress,postcode,surveyType,notes\nLSD-99881,Jane Doe,jane@example.com,07700900123,10 High Street,SW1A 1AA,RICS Level 2 Home Survey,Agent holds keys'
            }
            className="w-full p-3 rounded-xl border border-slate-200 bg-slate-50 font-mono text-xs text-slate-800 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0B1F4D]/20"
          />

          {lsdImportResult && (
            <div className="space-y-2 text-xs">
              {lsdImportResult.created?.length > 0 && (
                <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900">
                  <strong>Created ({lsdImportResult.created.length}):</strong>{' '}
                  {lsdImportResult.created.map((c) => `${c.reference} (${c.lead?.clientName})`).join(', ')}
                </div>
              )}
              {lsdImportResult.duplicates?.length > 0 && (
                <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 space-y-1">
                  <strong>Duplicates Flagged ({lsdImportResult.duplicates.length}):</strong>
                  {lsdImportResult.duplicates.map((d, i) => (
                    <div key={i} className="font-mono text-[11px]">
                      Row {d.row}: {d.reason}
                    </div>
                  ))}
                </div>
              )}
              {lsdImportResult.errors?.length > 0 && (
                <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-900 space-y-1">
                  <strong>Errors ({lsdImportResult.errors.length}):</strong>
                  {lsdImportResult.errors.map((errItem, i) => (
                    <div key={i} className="font-mono text-[11px]">
                      Row {errItem.row}: {errItem.error}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </Modal>

      {/* LSD Webhook Raw Logs & Reprocess Modal */}
      <Modal
        isOpen={isWebhookLogsOpen}
        onClose={() => {
          setIsWebhookLogsOpen(false);
          setSelectedRawLog(null);
        }}
        title="LSD Webhook Raw Logs"
        subtitle="Inspect incoming Local Surveyors Direct v0.2 payloads and reprocess failed deliveries."
      >
        <div className="space-y-3 max-h-[65vh] overflow-y-auto">
          {isLoadingLogs ? (
            <p className="text-xs text-slate-500 py-6 text-center">Loading webhook logs...</p>
          ) : webhookLogs.length === 0 ? (
            <p className="text-xs text-slate-500 py-6 text-center">No webhook logs recorded yet.</p>
          ) : (
            webhookLogs.map((log) => (
              <div key={log.id} className="p-3 rounded-xl border border-slate-200 bg-slate-50/70 space-y-2 text-xs">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <div className="flex items-center gap-2">
                    <span className="font-mono font-bold text-slate-800">#{log.id}</span>
                    <span className="font-mono text-slate-600">LSD ID: {log.externalRef || '—'}</span>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                        log.processingResult === 'FAILED'
                          ? 'bg-rose-100 text-rose-800'
                          : log.processingResult === 'DUPLICATE'
                            ? 'bg-slate-200 text-slate-700'
                            : log.processingResult === 'FLAGGED'
                              ? 'bg-amber-100 text-amber-800'
                              : 'bg-emerald-100 text-emerald-800'
                      }`}
                    >
                      {log.processingResult}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setSelectedRawLog(selectedRawLog?.id === log.id ? null : log)}
                      className="px-2.5 py-1 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 text-[11px] font-bold text-slate-700 cursor-pointer"
                    >
                      {selectedRawLog?.id === log.id ? 'Hide Raw' : 'View Raw'}
                    </button>
                    <button
                      type="button"
                      disabled={reprocessingLogId === log.id}
                      onClick={async () => {
                        setReprocessingLogId(log.id);
                        try {
                          await adminCrmAndLeadsApi.reprocessLsdWebhookLog(log.id);
                          const refreshed = await adminCrmAndLeadsApi.getLsdWebhookLogs({ limit: 50 });
                          setWebhookLogs(refreshed?.data?.logs || []);
                          refreshLeadsFromBackend({ force: true });
                          toast?.success({ title: 'Reprocessed', message: `Webhook log #${log.id} reprocessed.` });
                        } catch (err) {
                          toast?.error({ title: 'Reprocess Failed', message: err?.message || 'Could not reprocess log.' });
                        } finally {
                          setReprocessingLogId(null);
                        }
                      }}
                      className="px-2.5 py-1 rounded-lg bg-[#0B1F4D] text-white hover:bg-[#162E6E] text-[11px] font-bold cursor-pointer disabled:opacity-50"
                    >
                      {reprocessingLogId === log.id ? 'Reprocessing...' : 'Reprocess'}
                    </button>
                  </div>
                </div>
                {log.errorMessage && (
                  <p className="text-[11px] text-rose-700 font-mono">{log.errorMessage}</p>
                )}
                {selectedRawLog?.id === log.id && (
                  <pre className="p-2.5 rounded-lg bg-slate-900 text-slate-100 text-[11px] overflow-x-auto max-h-48">
                    {log.rawBody}
                  </pre>
                )}
              </div>
            ))
          )}
        </div>
      </Modal>

      {/* Lead Details Modal */}
      {viewingLead && (
        <Modal
          isOpen={!!viewingLead}
          onClose={() => setViewingLead(null)}
          title={`Lead Details: ${viewingLead.id}`}
          subtitle={`Created on ${viewingLead.created} • Coordinator: ${viewingLead.owner}`}
          footer={
            <div className="flex items-center justify-between w-full">
              <div className="flex items-center gap-2">
                <span className="text-xs text-slate-500 font-semibold">Change Status:</span>
                <select
                  value={viewingLead.status}
                  onChange={(e) => {
                    handleStatusChange(viewingLead.id, e.target.value);
                    setViewingLead((prev) => ({ ...prev, status: e.target.value }));
                  }}
                  className="px-2 py-1 text-xs font-bold rounded-lg border border-slate-200 bg-white cursor-pointer"
                >
                  {LEAD_STATUSES.map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>
              </div>

              <button
                onClick={() => setViewingLead(null)}
                className="px-4 py-2 rounded-xl bg-[#0B1F4D] text-white text-xs font-bold hover:bg-[#162E6E] cursor-pointer"
              >
                Close
              </button>
            </div>
          }
        >
          <div className="space-y-4">
            <div className="flex items-center justify-between p-3.5 bg-slate-50 rounded-2xl border border-slate-200/80">
              <div className="flex items-center gap-3">
                <StatusPill status={viewingLead.status} />
                <span className="text-xs font-semibold text-slate-500">
                  Source: <strong className="text-slate-800">{viewingLead.source}</strong>
                </span>
              </div>
              <div className="text-sm font-black text-emerald-700 font-mono">
                {viewingLead.estimatedValue}
              </div>
            </div>

            {viewingLead.sourceData?.lsdEstimate != null && (
              <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl flex items-center justify-between text-xs">
                <span className="font-bold text-amber-900 uppercase tracking-wide">LSD ESTIMATE (shown to client):</span>
                <span className="font-mono font-bold text-amber-950">
                  £{Number(viewingLead.sourceData.lsdEstimate).toFixed(2)}
                </span>
              </div>
            )}

            {/* SurveyBooker Trigger 1: Auto-Quote Dispatched Banner */}
            {viewingLead.autoQuoteSent && (
              <div className="p-3.5 bg-emerald-50/90 border border-emerald-200 rounded-2xl flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-xl bg-emerald-600 text-white flex items-center justify-center font-bold shrink-0">
                    <Sparkles className="w-4 h-4" />
                  </div>
                  <div>
                    <div className="flex items-center gap-1.5">
                      <span className="font-bold text-emerald-950 text-xs">
                        SurveyBooker Auto-Quotation Dispatched (Trigger 1)
                      </span>
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800 border border-emerald-200">
                        Delivered
                      </span>
                    </div>
                    <span className="text-[11px] text-emerald-800 block mt-0.5">
                      Sent to: <strong>{viewingLead.customerEmail}</strong> • Time: <span className="font-mono">{viewingLead.autoQuoteDispatchedAt || viewingLead.created}</span> • Ref: <span className="font-mono font-bold">{viewingLead.quoteReference || viewingLead.id}</span>
                    </span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => handleAutoQuote(viewingLead)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white border border-emerald-300 hover:bg-emerald-100/70 text-emerald-900 text-xs font-bold transition-all shadow-2xs cursor-pointer shrink-0"
                >
                  <Send className="w-3 h-3 text-emerald-700" />
                  <span>Resend Email</span>
                </button>
              </div>
            )}

            {/* Quick Quotation Action Card */}
            {viewingLead.status.toLowerCase() !== 'quoted' &&
              viewingLead.status.toLowerCase() !== 'converted' ? (
              <div className="p-3.5 bg-amber-50/80 border border-amber-200 rounded-2xl flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-xl bg-amber-500 text-slate-950 flex items-center justify-center font-bold shrink-0">
                    <PoundSterling className="w-4 h-4" />
                  </div>
                  <div>
                    <span className="font-bold text-amber-950 text-xs block">
                      Ready to issue quote to client?
                    </span>
                    <span className="text-[11px] text-amber-800">
                      Dispatch fee proposal to mark this lead as &quot;Quoted&quot;.
                    </span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setQuotingLead(viewingLead)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-slate-950 text-xs font-black transition-all shadow-xs cursor-pointer shrink-0"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>Send Quote &amp; Mark Quoted</span>
                </button>
              </div>
            ) : viewingLead.status.toLowerCase() === 'quoted' ? (
              <div className="p-3.5 bg-indigo-50/80 border border-indigo-200 rounded-2xl flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-xl bg-indigo-600 text-white flex items-center justify-center font-bold shrink-0">
                    <CheckCircle2 className="w-4 h-4" />
                  </div>
                  <div>
                    <span className="font-bold text-indigo-950 text-xs block">
                      Fee Proposal Sent (Status: Quoted)
                    </span>
                    <span className="text-[11px] text-indigo-700">
                      Deal is live. Convert to confirmed survey booking once accepted.
                    </span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    handleConvertDeal(viewingLead.id);
                    setViewingLead((prev) => ({ ...prev, status: 'Converted' }));
                  }}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition-all shadow-xs cursor-pointer shrink-0"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>Convert to Won Job</span>
                </button>
              </div>
            ) : null}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="p-4 bg-white rounded-2xl border border-slate-200 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block">
                    Client Contact
                  </span>
                  {!isEditingLeadContact ? (
                    <button
                      type="button"
                      onClick={() => {
                        setLeadEditForm({
                          clientName: viewingLead.customerName || viewingLead.clientName || viewingLead.customer || '',
                          clientEmail: viewingLead.customerEmail || '',
                          clientPhone: viewingLead.customerPhone || '',
                          propertyAddress: viewingLead.property || '',
                          postcode: viewingLead.location || '',
                        });
                        setIsEditingLeadContact(true);
                      }}
                      className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-[11px] font-bold cursor-pointer"
                    >
                      Edit
                    </button>
                  ) : null}
                </div>
                {isEditingLeadContact ? (
                  <div className="space-y-2 pt-1">
                    <input
                      type="text"
                      value={leadEditForm.clientName}
                      onChange={(e) => setLeadEditForm((f) => ({ ...f, clientName: e.target.value }))}
                      placeholder="Client Name"
                      className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                    <input
                      type="email"
                      value={leadEditForm.clientEmail}
                      onChange={(e) => setLeadEditForm((f) => ({ ...f, clientEmail: e.target.value }))}
                      placeholder="Email Address"
                      className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                    <input
                      type="text"
                      value={leadEditForm.clientPhone}
                      onChange={(e) => setLeadEditForm((f) => ({ ...f, clientPhone: e.target.value }))}
                      placeholder="Phone Number"
                      className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                    <input
                      type="text"
                      value={leadEditForm.propertyAddress}
                      onChange={(e) => setLeadEditForm((f) => ({ ...f, propertyAddress: e.target.value }))}
                      placeholder="Property Address"
                      className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                    <input
                      type="text"
                      value={leadEditForm.postcode}
                      onChange={(e) => setLeadEditForm((f) => ({ ...f, postcode: e.target.value }))}
                      placeholder="Postcode"
                      className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                    <div className="flex items-center gap-2 pt-1">
                      <button
                        type="button"
                        disabled={isSavingLeadEdit}
                        onClick={async () => {
                          setIsSavingLeadEdit(true);
                          try {
                            await adminCrmAndLeadsApi.updateClientFileDetails({
                              leadId: viewingLead.dbId || viewingLead.id,
                              email: viewingLead.customerEmail || undefined,
                              newEmail: leadEditForm.clientEmail || undefined,
                              name: leadEditForm.clientName,
                              phone: leadEditForm.clientPhone,
                              propertyAddress: leadEditForm.propertyAddress,
                              postcode: leadEditForm.postcode,
                            });
                            const updatedFields = {
                              customerName: leadEditForm.clientName,
                              clientName: leadEditForm.clientName,
                              customer: leadEditForm.clientName,
                              customerEmail: leadEditForm.clientEmail,
                              customerPhone: leadEditForm.clientPhone,
                              property: leadEditForm.propertyAddress,
                              location: leadEditForm.postcode,
                            };
                            setViewingLead((prev) => (prev ? { ...prev, ...updatedFields } : prev));
                            setIsEditingLeadContact(false);
                            if (typeof fetchBackendLeads === 'function') {
                              fetchBackendLeads();
                            }
                          } catch (err) {
                            alert(err?.response?.data?.message || err?.message || 'Failed to update customer details.');
                          } finally {
                            setIsSavingLeadEdit(false);
                          }
                        }}
                        className="px-3 py-1.5 rounded-lg bg-[#0B1F4D] hover:bg-[#162E6E] text-white text-xs font-bold cursor-pointer disabled:opacity-50"
                      >
                        {isSavingLeadEdit ? 'Saving...' : 'Save'}
                      </button>
                      <button
                        type="button"
                        onClick={() => setIsEditingLeadContact(false)}
                        className="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold cursor-pointer"
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                ) : (
                  <>
                    <div className="text-sm font-bold text-slate-900">{viewingLead.customerName || viewingLead.clientName || viewingLead.customer || 'Private Client'}</div>
                    <div className="text-xs text-slate-600 flex items-center gap-1.5">
                      <Mail className="w-3.5 h-3.5 text-slate-400" />
                      {viewingLead.customerEmail}
                    </div>
                    <div className="text-xs text-slate-600 flex items-center gap-1.5">
                      <Phone className="w-3.5 h-3.5 text-slate-400" />
                      {viewingLead.customerPhone}
                    </div>
                  </>
                )}
                <button
                  type="button"
                  onClick={() => {
                    const params = new URLSearchParams();
                    if (viewingLead.customerEmail) params.set('email', viewingLead.customerEmail);
                    if (viewingLead.dbId) params.set('leadId', String(viewingLead.dbId));
                    params.set('tab', 'calls');
                    setViewingLead(null);
                    navigate(`/admin/client-file?${params.toString()}`);
                  }}
                  className="mt-2 w-full py-1.5 px-2 rounded-xl bg-blue-50 hover:bg-[#0B1F4D] text-[#0B1F4D] hover:text-white border border-blue-200/80 text-[11px] font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                >
                  <PhoneCall className="w-3 h-3 text-[#2563EB]" />
                  <span>View Call Notes &amp; Complaints</span>
                </button>
              </div>

              <div className="p-4 bg-white rounded-2xl border border-slate-200 space-y-2">
                <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block">
                  Property &amp; Scope
                </span>
                <div className="text-xs font-bold text-[#0B1F4D]">{viewingLead.enquiry || viewingLead.serviceType || viewingLead.surveyType || 'Homebuyer Survey — Level 2'}</div>
                <div className="pt-2 border-t border-slate-100 space-y-2">
                  <label className="block text-[11px] font-bold text-slate-600">Change Survey Type</label>
                  <div className="flex flex-wrap items-center gap-2">
                    <select
                      value={leadSurveyDraft}
                      onChange={(e) => setLeadSurveyDraft(e.target.value)}
                      className="flex-1 min-w-[180px] px-2.5 py-1.5 rounded-lg border border-slate-200 bg-slate-50 text-xs font-semibold text-slate-800"
                    >
                      {quoteServices.map((svc) => (
                        <option key={svc.id || svc.name} value={svc.name || svc.title}>
                          {svc.name || svc.title}
                        </option>
                      ))}
                      {leadSurveyDraft && !quoteServices.some((s) => (s.name || s.title) === leadSurveyDraft) && (
                        <option value={leadSurveyDraft}>{leadSurveyDraft}</option>
                      )}
                    </select>
                    <button
                      type="button"
                      disabled={savingLeadSurveyType || !leadSurveyDraft}
                      onClick={async () => {
                        const targetId = viewingLead.dbId || viewingLead.id;
                        if (!targetId || !leadSurveyDraft) return;
                        setSavingLeadSurveyType(true);
                        try {
                          const res = await adminCrmAndLeadsApi.updateLeadServiceType(targetId, {
                            serviceType: leadSurveyDraft,
                            sendWelcomeEmail: resendWelcomeOnSurveyChange,
                          });
                          const data = res?.data || res;
                          setViewingLead((prev) =>
                            prev ? { ...prev, enquiry: leadSurveyDraft, serviceType: leadSurveyDraft, surveyType: leadSurveyDraft } : prev
                          );
                          setLeads((prev) =>
                            prev.map((l) =>
                              l.id === viewingLead.id || l.dbId === targetId
                                ? { ...l, enquiry: leadSurveyDraft, serviceType: leadSurveyDraft, surveyType: leadSurveyDraft }
                                : l
                            )
                          );
                          addToast({
                            type: 'success',
                            title: data?.welcomeEmailSent ? 'Survey Type Updated & Welcome Email Sent' : 'Survey Type Updated',
                            message: data?.welcomeEmailSent
                              ? `Updated to ${leadSurveyDraft} and resent Welcome Email.`
                              : resendWelcomeOnSurveyChange && data?.welcomeEmailError
                              ? `Updated to ${leadSurveyDraft} (Welcome Email skipped/failed: ${data.welcomeEmailError}).`
                              : `Updated lead survey type to ${leadSurveyDraft}.`,
                          });
                          fetchBackendData();
                        } catch (err) {
                          addToast({
                            type: 'error',
                            title: 'Update Failed',
                            message: err?.message || 'Could not update lead survey type.',
                          });
                        } finally {
                          setSavingLeadSurveyType(false);
                        }
                      }}
                      className="px-3 py-1.5 rounded-lg bg-[#0B1F4D] hover:bg-[#162E6E] disabled:opacity-50 text-white text-xs font-bold cursor-pointer"
                    >
                      {savingLeadSurveyType ? 'Saving...' : 'Update'}
                    </button>
                  </div>
                  <label className="flex items-center gap-1.5 text-[11px] font-medium text-slate-600 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={resendWelcomeOnSurveyChange}
                      onChange={(e) => setResendWelcomeOnSurveyChange(e.target.checked)}
                      className="rounded border-slate-300"
                    />
                    <span>Resend Welcome Email for updated service</span>
                  </label>
                </div>
                <div className="text-xs text-slate-700 flex items-start gap-1.5">
                  <Building2 className="w-3.5 h-3.5 text-slate-400 shrink-0 mt-0.5" />
                  {viewingLead.property}
                </div>
                <div className="text-xs text-slate-600 flex items-center gap-1.5">
                  <MapPin className="w-3.5 h-3.5 text-rose-500 shrink-0" />
                  {viewingLead.location}
                </div>
              </div>
            </div>

            <div className="p-4 bg-slate-50 rounded-2xl border border-slate-200/80">
              <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block mb-1">
                Client Notes &amp; Surveyor Inspection Specifics
              </span>
              <p className="text-xs text-slate-700 leading-relaxed">{viewingLead.notes}</p>
            </div>
          </div>
        </Modal>
      )}

      {/* Send Quote Modal */}
      <SendQuoteModal
        isOpen={!!quotingLead}
        onClose={() => setQuotingLead(null)}
        lead={quotingLead}
        onQuoteSent={handleQuoteSent}
      />

      {/* Client Profile, Call Notes & Complaints Modal */}
      <ClientProfileModal
        isOpen={!!selectedClientEmail}
        onClose={() => setSelectedClientEmail(null)}
        clientEmail={selectedClientEmail}
        lead={viewingLead}
        initialTab={clientModalTab}
      />
      </div>
    );
};
