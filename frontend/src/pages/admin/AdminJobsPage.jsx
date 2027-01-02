import React, { useState, useMemo, useRef, useEffect, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate, useLocation } from 'react-router-dom';
import {
  Search,
  Filter,
  Plus,
  Calendar,
  Clock,
  MapPin,
  Eye,
  ExternalLink,
  ChevronRight,
  Lock,
  MoreVertical,
  PhoneCall,
  CheckCircle2,
  FileText,
  Copy,
  Building2,
  CalendarDays,
  FileCheck2,
  ChevronUp,
  ChevronDown,
  ChevronsUpDown,
  ChevronLeft,
  CalendarClock,
  Mail,
  Zap,
  Sparkles,
  UserX,
  UserCheck,
  Trash2,
  Archive,
  X,
  Ban,
} from 'lucide-react';
import { PageHeader } from '../../components/PageHeader';
import { useLiveRefresh } from '../../hooks/useLiveRefresh';
import { LiveFreshnessBadge } from '../../components/common/LiveFreshnessBadge';
import { StatCard } from '../../components/common/StatCard';
import { Tabs } from '../../components/common/Tabs';
import { PaginationControls } from '../../components/common/PaginationControls';
import { StatusPill } from '../../components/common/StatusPill';
import { SURVEYORS, useJobs } from '../../data/jobs';
import { NewBookingModal } from '../../components/calendar/NewBookingModal';
import { RescheduleModal } from '../../components/crm/RescheduleModal';
import { ClientProfileModal } from '../../components/crm/ClientProfileModal';
import { UploadSendReportModal } from '../../components/crm/UploadSendReportModal';
import { Modal } from '../../components/common/Modal';
import { useToast } from '../../components/ToastContext';
import { api } from '../../api/apiClient';
import { adminCrmAndLeadsApi, adminSurveyJobsApi, adminSurveyorsApi, bookingChangesApi } from '../../api/adminApi';
import { quoteServices } from '../../config/services';
import {
  dispatchUnbookedBookingReminder,
  scanAndDispatchUnbookedReminders,
  dispatchPostInspectionUpdate,
} from '../../services/autoQuoteService';
import {
  normalizeJobStage,
  getStageStep,
  getStageLabel,
} from '../../utils/jobStages';

// Mapper from Backend Job model to Frontend Job state
const mapBackendJobToFrontend = (bj) => {
  const stage = normalizeJobStage(bj.stage);
  const calculatedTimelineStep = getStageStep(stage);
  const mappedStatus = getStageLabel(stage);

  const termsSigned = Array.isArray(bj.terms) && bj.terms.some((t) => t.signed);
  const invoicePaid = Array.isArray(bj.invoices) && bj.invoices.some((i) => i.status === 'PAID');

  const termsStatus = termsSigned ? 'Signed' : (Array.isArray(bj.terms) && bj.terms.length > 0 ? 'Sent' : 'Pending');
  const paymentStatus = invoicePaid ? 'Paid' : (Array.isArray(bj.invoices) && bj.invoices.length > 0 ? 'Invoice Sent' : 'Awaiting Payment');
  const canBook = termsSigned && invoicePaid;

  const hasAllocatedSurveyor = Boolean(bj.surveyor?.name || bj.surveyorId);
  const surveyorName = hasAllocatedSurveyor ? (bj.surveyor?.name || 'Assigned Surveyor') : 'Unassigned';
  const sId = hasAllocatedSurveyor ? (bj.surveyorId ? `srv-${bj.surveyorId}` : 'srv-assigned') : null;

  return {
    id: String(bj.id),
    dbId: bj.id,
    jobNo: bj.reference || `JOB-2026-${String(bj.id).padStart(3, '0')}`,
    date: bj.inspectionDate
      ? new Date(bj.inspectionDate).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })
      : 'Date: TBD',
    reportDueDate: bj.reportDueDate
      ? new Date(bj.reportDueDate).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })
      : null,
    reportDueIso: bj.reportDueDate
      ? new Date(bj.reportDueDate).toLocaleDateString('en-CA', { timeZone: 'Europe/London' })
      : null,
    timeSlot: bj.inspectionTime || 'Time: TBD',
    customer: bj.clientName || 'Private Client',
    customerEmail: bj.clientEmail || '',
    customerPhone: bj.clientPhone || '',
    surveyType: bj.serviceType || 'RICS Level 2 Home Survey',
    property: bj.propertyAddress || 'London Property',
    location: bj.postcode ? `${bj.postcode}, London` : 'London, UK',
    postcode: bj.postcode || '—',
    surveyor: surveyorName,
    surveyorId: sId,
    status: mappedStatus,
    stage: stage,
    cancelled: Boolean(bj.cancelled),
    cancelReason: bj.cancellationReason || bj.cancelReason || '',
    timelineStep: Number(bj.timelineStep) || calculatedTimelineStep,
    termsStatus,
    paymentStatus,
    canBook: canBook || mappedStatus === 'Scheduled' || mappedStatus === 'Completed',
    accessNotes: bj.company?.keyCollectionProtocol || 'Keys held at estate agent branch',
    backendSynced: true,
  };
};

// 3-Dot Clean Action Dropdown Menu for each Survey Job
const JobRowActions = ({
  job,
  baseJobsPath,
  onOpenClientProfile,
  onReschedule,
  onChangeSurveyType,
  onConfirmInspection,
  onSendBookingReminder,
  onSendPostInspectionUpdate,
  onSendReportReadyEmail,
  onCancelJob,
  onArchiveJob,
  onDeleteJob,
}) => {
  const navigate = useNavigate();
  const { addToast } = useToast();
  const [isOpen, setIsOpen] = useState(false);
  const [coords, setCoords] = useState({ top: null, bottom: null, left: null });
  const menuRef = useRef(null);
  const buttonRef = useRef(null);

  const handleToggle = (e) => {
    e.stopPropagation();
    if (isOpen) {
      setIsOpen(false);
      return;
    }
    if (buttonRef.current) {
      const rect = buttonRef.current.getBoundingClientRect();
      const menuWidth = 230;
      const menuHeight = 420;
      const spaceBelow = window.innerHeight - rect.bottom;
      const spaceAbove = rect.top;
      const openUpward = spaceBelow < menuHeight && spaceAbove > spaceBelow;

      let top = null;
      let bottom = null;
      let maxHeight = 'calc(100vh - 20px)';
      if (openUpward) {
        bottom = Math.max(8, Math.round(window.innerHeight - rect.top + 6));
        maxHeight = `${Math.max(180, window.innerHeight - bottom - 12)}px`;
      } else {
        top = Math.max(8, Math.round(rect.bottom + 6));
        maxHeight = `${Math.max(180, window.innerHeight - top - 12)}px`;
      }

      const left = Math.max(12, Math.min(Math.round(rect.right - menuWidth), window.innerWidth - menuWidth - 12));

      setCoords({ top, bottom, left, maxHeight });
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

  return (
    <div className="relative inline-block text-left">
      <button
        ref={buttonRef}
        type="button"
        onClick={handleToggle}
        className={`w-8 h-8 rounded-xl flex items-center justify-center transition-colors cursor-pointer select-none ${
          isOpen ? 'bg-blue-100 text-[#0B1F4D] ring-2 ring-blue-300' : 'text-slate-400 hover:text-[#0B1F4D] hover:bg-slate-100'
        }`}
        title="Job actions"
        aria-label="Job actions"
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
              maxHeight: coords.maxHeight || 'calc(100vh - 20px)',
            }}
            className="bg-white rounded-2xl shadow-2xl border border-slate-200 py-1.5 animate-in fade-in zoom-in-95 duration-100 text-left overflow-y-auto"
          >
          {/* Primary View Action */}
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setIsOpen(false);
              navigate(`${baseJobsPath}/${job.id}`);
            }}
            className="w-full flex items-center gap-2.5 px-3.5 py-2 text-xs font-bold text-[#0B1F4D] bg-blue-50/70 hover:bg-blue-100/80 transition-colors cursor-pointer text-left"
          >
            <Eye className="w-3.5 h-3.5 text-[#2563EB] shrink-0" />
            <span>Open Job Workspace</span>
          </button>

          {/* Client Profile, Call Notes & Complaints */}
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setIsOpen(false);
              onOpenClientProfile(job.customerEmail, 'calls');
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
            onClick={(e) => handleCopy(e, job.jobNo, 'Job Reference')}
            className="w-full flex items-center gap-2.5 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer text-left"
          >
            <Copy className="w-3.5 h-3.5 text-slate-400 shrink-0" />
            <span>Copy Job Reference</span>
          </button>

          <button
            type="button"
            onClick={(e) => handleCopy(e, `${job.property}, ${job.location}`, 'Property Address')}
            className="w-full flex items-center gap-2.5 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer text-left"
          >
            <MapPin className="w-3.5 h-3.5 text-rose-500 shrink-0" />
            <span>Copy Property Address</span>
          </button>

          <div className="h-px bg-slate-100 my-1" />

          {/* Access / Logistics Link */}
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setIsOpen(false);
              navigate(`${baseJobsPath}/${job.id}?tab=access`);
            }}
            className="w-full flex items-center gap-2.5 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer text-left"
          >
            <Building2 className="w-3.5 h-3.5 text-amber-600 shrink-0" />
            <span>View Access &amp; Keys</span>
          </button>

          <div className="h-px bg-slate-100 my-1" />

          {/* Trigger 3: Send Booking Chase Reminder */}
          {job.status !== 'Booked' && job.status !== 'Scheduled' && job.status !== 'Completed' && job.status !== 'Survey done' && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setIsOpen(false);
                if (onSendBookingReminder) onSendBookingReminder(job);
              }}
              className="w-full flex items-center gap-2.5 px-3.5 py-2 text-xs font-bold text-[#2563EB] hover:bg-blue-50 transition-colors cursor-pointer text-left"
            >
              <Mail className="w-3.5 h-3.5 text-[#2563EB] shrink-0" />
              <span>Send Booking Chase ({job.bookingReminderCount || 0}/2)</span>
            </button>
          )}

          {/* Trigger 4 Part A: Send Post-Inspection Update Email */}
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setIsOpen(false);
              if (onSendPostInspectionUpdate) onSendPostInspectionUpdate(job);
            }}
            className="w-full flex items-center gap-2.5 px-3.5 py-2 text-xs font-bold text-amber-700 hover:bg-amber-50 transition-colors cursor-pointer text-left"
          >
            <Clock className="w-3.5 h-3.5 text-amber-600 shrink-0" />
            <span>Send Post-Survey Update</span>
          </button>

          {/* Trigger 4 Part B: Release Final Report & Send Email */}
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setIsOpen(false);
              if (onSendReportReadyEmail) onSendReportReadyEmail(job);
            }}
            className="w-full flex items-center gap-2.5 px-3.5 py-2 text-xs font-bold text-emerald-700 hover:bg-emerald-50 transition-colors cursor-pointer text-left"
          >
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
            <span>Upload Report &amp; Send PDF</span>
          </button>

          {/* Confirm Inspection Went Ahead Action */}
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setIsOpen(false);
              if (onConfirmInspection) onConfirmInspection(job);
            }}
            className="w-full flex items-center gap-2.5 px-3.5 py-2 text-xs font-bold text-teal-700 hover:bg-teal-50 transition-colors cursor-pointer text-left"
          >
            <CheckCircle2 className="w-3.5 h-3.5 text-teal-600 shrink-0" />
            <span>Confirm Inspection Went Ahead</span>
          </button>

          {/* Change Survey Type Action */}
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setIsOpen(false);
              if (onChangeSurveyType) onChangeSurveyType(job);
            }}
            className="w-full flex items-center gap-2.5 px-3.5 py-2 text-xs font-bold text-[#0B1F4D] hover:bg-slate-50 transition-colors cursor-pointer text-left"
          >
            <FileCheck2 className="w-3.5 h-3.5 text-[#2563EB] shrink-0" />
            <span>Change Survey Type</span>
          </button>

          {/* Reschedule / Rearrange Inspection Action */}
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setIsOpen(false);
              if (onReschedule) onReschedule(job);
            }}
            className="w-full flex items-center gap-2.5 px-3.5 py-2 text-xs font-bold text-rose-700 hover:bg-rose-50 transition-colors cursor-pointer text-left"
          >
            <CalendarClock className="w-3.5 h-3.5 text-rose-600 shrink-0" />
            <span>Rearrange Inspection / Assign</span>
          </button>

          {/* Cancel Job Action */}
          {!job?.cancelled && String(job?.stage || '').toUpperCase() !== 'COMPLETE' && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setIsOpen(false);
                if (onCancelJob) onCancelJob(job);
              }}
              className="w-full flex items-center gap-2.5 px-3.5 py-2 text-xs font-bold text-amber-800 hover:bg-amber-50 transition-colors cursor-pointer text-left"
            >
              <Ban className="w-3.5 h-3.5 text-amber-600 shrink-0" />
              <span>Cancel Job</span>
            </button>
          )}

          {/* Archive Job Action */}
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setIsOpen(false);
              if (onArchiveJob) onArchiveJob(job);
            }}
            className="w-full flex items-center gap-2.5 px-3.5 py-2 text-xs font-bold text-amber-800 hover:bg-amber-50 transition-colors cursor-pointer text-left border-t border-slate-100 mt-1 pt-2"
          >
            <Archive className="w-3.5 h-3.5 text-amber-600 shrink-0" />
            <span>Archive Job</span>
          </button>

          {/* Delete Survey Job Action */}
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setIsOpen(false);
              if (onDeleteJob) onDeleteJob(job);
            }}
            className="w-full flex items-center gap-2.5 px-3.5 py-2 text-xs font-bold text-rose-700 hover:bg-rose-50 transition-colors cursor-pointer text-left"
          >
            <Trash2 className="w-3.5 h-3.5 text-rose-600 shrink-0" />
            <span>Delete Survey Job</span>
          </button>
          </div>,
          document.body
        )}
    </div>
  );
};

export const AdminJobsPage = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const baseJobsPath = location.pathname.startsWith('/staff') ? '/staff/survey-jobs' : '/admin/jobs';
  const { addToast } = useToast();
  const [jobs, setJobs] = useState([]);
  const { setJobs: syncContextJobs, addJob } = useJobs();
  const [_backendMetrics, setBackendMetrics] = useState(null);
  const [serverMeta, setServerMeta] = useState(null);
  const [isLoadingPage, setIsLoadingPage] = useState(true);
  const pageCacheRef = useRef({});
  const inFlightPrefetchRef = useRef(new Set());
  const activeQueryKeyRef = useRef('');
  const hasLoadedMetricsRef = useRef(false);

  const DASHBOARD_FILTER_LABELS = {
    'terms-to-send': 'Terms to send',
    'appointments-to-book': 'Appointments to book',
    'pending-booking': 'Pending Booking',
    'booked-surveys': 'Booked Surveys',
    'appointments-to-confirm': 'Appointments to confirm',
    'reports-to-submit': 'Reports to submit',
  };

  const dashboardFilter = useMemo(() => {
    const f = new URLSearchParams(location.search).get('filter');
    return f && DASHBOARD_FILTER_LABELS[f] ? f : null;
  }, [location.search]);

  const queryFilter = useMemo(() => {
    const f = new URLSearchParams(location.search).get('filter') || 'All';
    if (DASHBOARD_FILTER_LABELS[f]) return 'All';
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

  const [surveyorFilter, setSurveyorFilter] = useState('All');
  const [activeSurveyors, setActiveSurveyors] = useState([]);
  const [pageSize] = useState(25);
  const [currentPage, setCurrentPage] = useState(1);

  const clearDashboardFilter = useCallback(() => {
    setCurrentPage(1);
    navigate('/admin/jobs', { replace: true });
  }, [navigate]);

  const ALL_JOB_TABS = ['All', 'Scheduled', 'In Progress', 'Completed'];

  const buildJobsCacheKey = useCallback(
    (tabVal, searchVal, dashFilterVal, pageNum) =>
      `${tabVal || 'All'}::${searchVal || ''}::${dashFilterVal || ''}::${pageNum}`,
    []
  );

  const mapApiJobsPayload = useCallback((payload, dashFilterVal) => {
    const apiJobs = payload?.jobs || (Array.isArray(payload) ? payload : []);
    const meta =
      payload?.totalPages !== undefined
        ? {
            total: payload.total ?? apiJobs.length,
            totalPages: payload.totalPages ?? 1,
            counts: payload.counts || null,
          }
        : null;

    let mappedJobs = [];
    if (Array.isArray(apiJobs) && apiJobs.length > 0) {
      const mapped = apiJobs.map(mapBackendJobToFrontend);
      if (dashFilterVal) {
        mappedJobs = mapped;
      } else {
        const seen = new Set();
        for (const item of mapped) {
          const key = `${(item.customerEmail || '').toLowerCase()}_${(item.property || '').toLowerCase().replace(/\s+/g, '')}`;
          if (!seen.has(key)) {
            seen.add(key);
            mappedJobs.push(item);
          }
        }
      }
    }

    return { jobs: mappedJobs, meta };
  }, []);

  const requestJobsPage = useCallback(
    async (tabVal, searchVal, dashFilterVal, pageNum) => {
      const queryParams = {
        page: pageNum,
        limit: pageSize,
        ...(tabVal && tabVal !== 'All' ? { tab: tabVal } : {}),
        ...(searchVal ? { search: searchVal } : {}),
        ...(dashFilterVal ? { dashboardFilter: dashFilterVal } : {}),
      };
      const res = await adminSurveyJobsApi.getJobs(queryParams);
      const payload = res?.data?.data || res?.data || res;
      return mapApiJobsPayload(payload, dashFilterVal);
    },
    [pageSize, mapApiJobsPayload]
  );

  const prefetchJobsPage = useCallback(
    async (tabVal, searchVal, dashFilterVal, pageNum) => {
      const key = buildJobsCacheKey(tabVal, searchVal, dashFilterVal, pageNum);
      if (pageCacheRef.current[key] || inFlightPrefetchRef.current.has(key)) return;
      inFlightPrefetchRef.current.add(key);
      try {
        const result = await requestJobsPage(tabVal, searchVal, dashFilterVal, pageNum);
        pageCacheRef.current[key] = result;
      } catch {
        // Silent background prefetch failure
      } finally {
        inFlightPrefetchRef.current.delete(key);
      }
    },
    [buildJobsCacheKey, requestJobsPage]
  );

  const scheduleJobsPrefetch = useCallback(
    async (tabVal, searchVal, dashFilterVal, pageNum, knownTotalPages) => {
      const originKey = buildJobsCacheKey(tabVal, searchVal, dashFilterVal, pageNum);
      const tasks = [];

      const neighborPages = [pageNum + 1, pageNum - 1].filter(
        (p) => p >= 1 && p <= (knownTotalPages || 1)
      );
      neighborPages.forEach((p) => tasks.push([tabVal, searchVal, dashFilterVal, p]));

      if (!searchVal && !dashFilterVal) {
        ALL_JOB_TABS.filter((t) => t !== tabVal).forEach((t) =>
          tasks.push([t, '', null, 1])
        );
      }

      for (const [t, s, df, p] of tasks) {
        if (activeQueryKeyRef.current !== originKey) break;
        await prefetchJobsPage(t, s, df, p);
      }
    },
    [buildJobsCacheKey, prefetchJobsPage]
  );

  // Fetch survey jobs from backend API (server-side paginated + cached + prefetched)
  const fetchBackendJobs = useCallback(
    async ({ force = false } = {}) => {
      const key = buildJobsCacheKey(activeTab, debouncedSearch, dashboardFilter, currentPage);
      activeQueryKeyRef.current = key;

      if (force) {
        pageCacheRef.current = {};
      }

      // Refresh metrics non-blocking so page flips don't wait on it
      if (force || !hasLoadedMetricsRef.current) {
        hasLoadedMetricsRef.current = true;
        adminSurveyJobsApi
          .getMetrics()
          .then((metricsRes) => {
            if (metricsRes?.data?.data) {
              setBackendMetrics(metricsRes.data.data);
            }
          })
          .catch(() => {});
      }

      const cached = !force ? pageCacheRef.current[key] : null;
      if (cached) {
        if (cached.meta) setServerMeta(cached.meta);
        setJobs(cached.jobs);
        syncContextJobs(cached.jobs);
        setIsLoadingPage(false);
        scheduleJobsPrefetch(
          activeTab,
          debouncedSearch,
          dashboardFilter,
          currentPage,
          cached.meta?.totalPages || 1
        );
        return;
      }

      setIsLoadingPage(true);
      try {
        const result = await requestJobsPage(activeTab, debouncedSearch, dashboardFilter, currentPage);
        pageCacheRef.current[key] = result;

        if (activeQueryKeyRef.current === key) {
          if (result.meta) setServerMeta(result.meta);
          setJobs(result.jobs);
          syncContextJobs(result.jobs);
        }

        scheduleJobsPrefetch(
          activeTab,
          debouncedSearch,
          dashboardFilter,
          currentPage,
          result.meta?.totalPages || 1
        );
      } catch (err) {
        console.warn('Jobs backend sync error:', err);
      } finally {
        if (activeQueryKeyRef.current === key) {
          setIsLoadingPage(false);
        }
      }
    },
    [
      buildJobsCacheKey,
      activeTab,
      debouncedSearch,
      dashboardFilter,
      currentPage,
      requestJobsPage,
      syncContextJobs,
      scheduleJobsPrefetch,
    ]
  );

  const forceRefreshJobs = useCallback(
    () => fetchBackendJobs({ force: true }),
    [fetchBackendJobs]
  );

  const { updatedLabel, isRefreshing, refreshNow } = useLiveRefresh(forceRefreshJobs, {
    intervalMs: 45000,
    refreshOnRoute: false,
  });

  useEffect(() => {
    fetchBackendJobs();
  }, [fetchBackendJobs]);

  useEffect(() => {
    return () => {
      activeQueryKeyRef.current = '__unmounted__';
    };
  }, []);

  const [isNewBookingModalOpen, setIsNewBookingModalOpen] = useState(false);
  const [selectedRescheduleJob, setSelectedRescheduleJob] = useState(null);
  const [selectedSurveyTypeJob, setSelectedSurveyTypeJob] = useState(null);
  const [cancelJobTarget, setCancelJobTarget] = useState(null);
  const [cancelReason, setCancelReason] = useState('');
  const [cancellingJob, setCancellingJob] = useState(false);
  const [nextSurveyType, setNextSurveyType] = useState('');
  const [savingSurveyType, setSavingSurveyType] = useState(false);
  const [selectedClientEmail, setSelectedClientEmail] = useState(null);
  const [clientModalTab, setClientModalTab] = useState('calls');

  // Load real active surveyors from backend API
  useEffect(() => {
    adminSurveyorsApi
      .getSurveyors()
      .then((res) => {
        const raw = res?.surveyors || res?.data?.surveyors || (Array.isArray(res) ? res : (Array.isArray(res?.data) ? res.data : []));
        if (Array.isArray(raw)) {
          setActiveSurveyors(raw);
        }
      })
      .catch((err) => console.warn('Failed to load active surveyors:', err));
  }, []);

  // SurveyBooker Operational Pipeline Tabs (server counts when paginated)
  const tabs = useMemo(() => {
    if (serverMeta?.counts) {
      return [
        { id: 'All', label: 'All Survey Jobs', count: serverMeta.counts.all },
        { id: 'Scheduled', label: 'Appointments / Booked', count: serverMeta.counts.scheduled },
        { id: 'In Progress', label: 'Preparing Report', count: serverMeta.counts.inProgress },
        { id: 'Completed', label: 'Completed Reports', count: serverMeta.counts.completed },
      ];
    }
    const safeJobs = Array.isArray(jobs) ? jobs : [];
    const actionRequiredCount = safeJobs.filter(
      (j) => !j?.canBook || j?.termsStatus !== 'Signed' || j?.paymentStatus !== 'Paid'
    ).length;
    const bookedCount = safeJobs.filter((j) => {
      const s = String(j?.status || '').toLowerCase();
      return s === 'scheduled' || s === 'booked' || s === 'inspection booked';
    }).length;
    const inProgressCount = safeJobs.filter((j) => {
      const s = String(j?.status || '').toLowerCase();
      return s === 'in progress' || s === 'preparing report' || s === 'report drafting underway';
    }).length;
    const completedCount = safeJobs.filter((j) => {
      const s = String(j?.status || '').toLowerCase();
      return s === 'completed' || s === 'completed & delivered';
    }).length;

    return [
      { id: 'All', label: 'All Survey Jobs', count: safeJobs.length },
      { id: 'Scheduled', label: 'Appointments / Booked', count: bookedCount },
      { id: 'In Progress', label: 'Preparing Report', count: inProgressCount },
      { id: 'Completed', label: 'Completed Reports', count: completedCount },
    ];
  }, [serverMeta, jobs]);

  // Executive KPI Metrics (Null-safe)
  const safeJobsList = Array.isArray(jobs) ? jobs : [];
  const scheduledCount =
    serverMeta?.counts?.scheduled ??
    safeJobsList.filter((j) => {
      const s = String(j?.status || '').toLowerCase();
      return s === 'scheduled' || s === 'booked' || s === 'inspection booked';
    }).length;
  const inProgressReports =
    serverMeta?.counts?.inProgress ??
    safeJobsList.filter((j) => {
      const s = String(j?.status || '').toLowerCase();
      return s === 'in progress' || s === 'preparing report' || s === 'report drafting underway';
    }).length;
  const completedJobs =
    serverMeta?.counts?.completed ??
    safeJobsList.filter((j) => {
      const s = String(j?.status || '').toLowerCase();
      return s === 'completed' || s === 'completed & delivered';
    }).length;

  // Handle new job creation
  const handleCreateJob = (newJob) => {
    addJob(newJob);

    // Call backend API asynchronously
    adminSurveyJobsApi
      .createJob({
        serviceType: newJob.surveyType || 'RICS Level 2 Home Survey',
        propertyAddress: newJob.property || newJob.location || '',
        postcode: newJob.postcode || '',
        clientName: newJob.customer || 'Private Client',
        clientEmail: newJob.customerEmail || '',
        clientPhone: newJob.customerPhone || '',
        baseFee: 650.0,
      })
      .then((res) => {
        if (res?.data?.data?.job) {
          const bj = res.data.data.job;
          newJob.dbId = bj.id;
          newJob.jobNo = bj.reference || newJob.jobNo;
        }
      })
      .catch((err) => {
        console.warn('Backend create job non-blocking error:', err);
      });

    addToast({
      type: newJob.canBook ? 'success' : 'info',
      title: 'Survey Job Registered',
      message: newJob.canBook
        ? `Job ${newJob.jobNo} created and scheduled with ${newJob.surveyor}.`
        : `Job ${newJob.jobNo} placed on hold. Waiting for terms and advance payment.`,
    });
  };

  // Trigger 3: Send single booking chase reminder
  const handleSendBookingReminder = async (targetJob) => {
    try {
      const res = await dispatchUnbookedBookingReminder(targetJob);
      if (res.success) {
        addToast({
          type: 'success',
          title: 'Booking Reminder Sent',
          message: `Chase email (${res.reminderCount}/2) dispatched to ${targetJob.customerEmail || 'client'}.`,
        });
      }
    } catch (err) {
      console.error('Failed to dispatch unbooked reminder', err);
      addToast({
        type: 'error',
        title: 'Dispatch Failed',
        message: 'Could not send booking reminder.',
      });
    }
  };

  // Trigger 3: Scan all active instructions unbooked after 48h
  const [isScanningReminders, setIsScanningReminders] = useState(false);
  const handleScanUnbookedReminders = async () => {
    setIsScanningReminders(true);
    try {
      const res = await scanAndDispatchUnbookedReminders({ maxReminders: 2, hoursThreshold: 48, forceAll: true });
      if (res.dispatched > 0) {
        addToast({
          type: 'success',
          title: 'Automated Chase Complete',
          message: `${res.dispatched} unbooked reminder email(s) dispatched to pending clients.`,
        });
      } else {
        addToast({
          type: 'info',
          title: 'Unbooked Check Complete',
          message: 'All unbooked instructions are up-to-date. No follow-ups needed.',
        });
      }
    } catch {
      addToast({
        type: 'error',
        title: 'Scan Error',
        message: 'Could not run automated unbooked chase check.',
      });
    } finally {
      setIsScanningReminders(false);
    }
  };

  // Trigger 4 Part A: Send Post-Inspection Update Email
  const handleSendPostInspectionUpdate = async (targetJob) => {
    try {
      const res = await dispatchPostInspectionUpdate(targetJob);
      if (res.success) {
        addToast({
          type: 'success',
          title: 'Post-Inspection Update Dispatched',
          message: `Update email sent to ${targetJob.customerEmail || 'client'}. Report status: Drafting (48h SLA).`,
        });
      }
    } catch {
      addToast({
        type: 'error',
        title: 'Dispatch Failed',
        message: 'Could not send post-inspection update email.',
      });
    }
  };

  // Trigger 4 Part B: Send Final Report Ready Email with Download & Trustpilot
  const [selectedReportJob, setSelectedReportJob] = useState(null);

  const handleSendReportReadyEmail = (targetJob) => {
    setSelectedReportJob(targetJob);
  };

  // Filtered dataset
  const filteredJobs = useMemo(() => {
    return jobs.filter((j) => {
      // Tab filter
      if (activeTab === 'Action Required') {
        const isWaiting = !j.canBook || j.termsStatus !== 'Signed' || j.paymentStatus !== 'Paid';
        if (!isWaiting) return false;
      } else if (activeTab === 'Scheduled') {
        const s = String(j?.status || '').toLowerCase();
        const isScheduled = s === 'scheduled' || s === 'booked' || s === 'inspection booked';
        if (!isScheduled) return false;
      } else if (activeTab === 'In Progress') {
        const s = String(j?.status || '').toLowerCase();
        const isInProgress =
          s === 'in progress' ||
          s === 'preparing report' ||
          s === 'report drafting underway' ||
          s === 'site visited & inspected' ||
          s === 'admin qa audit' ||
          s === 'inspected' ||
          s === 'drafting' ||
          s === 'qa_review';
        if (!isInProgress) return false;
      } else if (activeTab === 'Completed') {
        const s = String(j?.status || '').toLowerCase();
        if (s !== 'completed' && s !== 'completed & delivered') return false;
      } else if (activeTab !== 'All' && String(j?.status || '').toLowerCase() !== String(activeTab || '').toLowerCase()) {
        return false;
      }

      // Surveyor filter
      if (surveyorFilter === 'Pending Allocation') {
        const isUnassigned =
          !j?.surveyor ||
          j.surveyor === 'Pending Allocation' ||
          j.surveyor === 'Unassigned' ||
          j.surveyor === 'Unassigned Surveyor';
        if (!isUnassigned) return false;
      } else if (surveyorFilter !== 'All' && j?.surveyor !== surveyorFilter) {
        return false;
      }

      // Search term
      if (debouncedSearch) {
        const query = debouncedSearch.toLowerCase();
        const match =
          String(j?.jobNo || '').toLowerCase().includes(query) ||
          String(j?.customer || '').toLowerCase().includes(query) ||
          String(j?.customerEmail || '').toLowerCase().includes(query) ||
          String(j?.property || '').toLowerCase().includes(query) ||
          String(j?.location || '').toLowerCase().includes(query) ||
          String(j?.surveyType || '').toLowerCase().includes(query) ||
          String(j?.surveyor || '').toLowerCase().includes(query);
        if (!match) return false;
      }
      return true;
    });
  }, [jobs, activeTab, surveyorFilter, debouncedSearch]);

  // Table state & helpers
  const [sortKey, setSortKey] = useState(null);
  const [sortDir, setSortDir] = useState('asc');

  // Reset page when filter/search/tab changes
  useEffect(() => {
    setCurrentPage(1);
  }, [activeTab, surveyorFilter, searchTerm]);

  const handleSort = (key) => {
    if (sortKey === key) {
      setSortDir((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortKey(key);
      setSortDir('asc');
    }
  };

  const sortedJobs = useMemo(() => {
    if (!sortKey) {
      if (dashboardFilter === 'reports-to-submit') {
        return [...filteredJobs].sort((a, b) => {
          if (!a.reportDueIso && !b.reportDueIso) return 0;
          if (!a.reportDueIso) return 1;
          if (!b.reportDueIso) return -1;
          return a.reportDueIso.localeCompare(b.reportDueIso);
        });
      }
      return filteredJobs;
    }
    return [...filteredJobs].sort((a, b) => {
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
  }, [filteredJobs, sortKey, sortDir, dashboardFilter]);

  const totalCount = serverMeta ? serverMeta.total : sortedJobs.length;
  const totalPages = serverMeta ? serverMeta.totalPages : Math.max(1, Math.ceil(sortedJobs.length / pageSize));
  const effectivePage = Math.min(currentPage, totalPages);
  const paginatedJobs = useMemo(() => {
    if (serverMeta) return sortedJobs;
    const start = (effectivePage - 1) * pageSize;
    return sortedJobs.slice(start, start + pageSize);
  }, [serverMeta, sortedJobs, effectivePage, pageSize]);

  return (
    <div className="p-4 sm:p-6 max-w-7xl mx-auto space-y-6 pb-12">
      {/* Page Header */}
      <PageHeader
        title="Survey Jobs Master Register"
        subtitle="Manage ongoing RICS inspections, milestone progress, surveyor allocations, and client deliverable ETAs."
        breadcrumb={['Admin', 'Survey Jobs']}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <LiveFreshnessBadge updatedLabel={updatedLabel} isRefreshing={isRefreshing} onRefresh={refreshNow} />
            <button
              type="button"
              onClick={() => setIsNewBookingModalOpen(true)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#0B1F4D] hover:bg-[#162E6E] text-white text-xs font-bold shadow-sm cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Create Survey Job</span>
            </button>
          </div>
        }
      />

      {/* 3 Compact Metric Highlight Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 sm:gap-4">
        <StatCard
          value={serverMeta?.counts?.all ?? jobs.length}
          label="Active Survey Register"
          hint={`${completedJobs} completed reports issued this month`}
          tone="sky"
          icon={FileText}
        />
        <StatCard
          value={scheduledCount}
          label="On-Site Appointments"
          hint="Confirmed surveyor attendance across London & Home Counties"
          tone="emerald"
          icon={CalendarDays}
        />
        <StatCard
          value={inProgressReports}
          label="Reports In Progress"
          hint="48h turnaround SLA from on-site inspection"
          tone="amber"
          icon={FileCheck2}
          className="col-span-2 sm:col-span-1"
        />
      </div>

      {/* SurveyBooker Stage Tabs */}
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
          <span className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-indigo-50 border border-indigo-300 text-indigo-900 text-xs font-bold shadow-2xs">
            <span>
              Filter: {DASHBOARD_FILTER_LABELS[dashboardFilter] || dashboardFilter}
              {serverMeta?.total !== undefined ? ` (${serverMeta.total})` : ''}
            </span>
            <button
              type="button"
              onClick={clearDashboardFilter}
              aria-label="Clear filter"
              className="p-0.5 rounded-full hover:bg-indigo-200/70 text-indigo-800 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </span>
        </div>
      )}

      {/* Toolbar: Search & Surveyor Filter */}
      <div className="bg-white p-3.5 sm:p-4 rounded-2xl border border-slate-200/90 shadow-2xs flex flex-wrap items-center justify-between gap-3">
        <div className="relative flex-1 min-w-[260px] max-w-lg">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Search by Job No., customer, property address, or surveyor..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-9 pr-4 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs sm:text-sm text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-[#2563EB]/40 focus:border-[#2563EB] focus:bg-white transition-all min-h-[42px]"
          />
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <div className="flex items-center gap-1.5 text-xs text-slate-600">
            <span className="text-slate-400 text-[11px] font-semibold">Surveyor:</span>
            <select
              value={surveyorFilter}
              onChange={(e) => setSurveyorFilter(e.target.value)}
              className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-800 focus:outline-none focus:ring-1 focus:ring-[#2563EB] cursor-pointer min-h-[40px]"
            >
              <option value="All">All Surveyors</option>
              <option value="Pending Allocation">Pending Allocation</option>
              {activeSurveyors.map((s) => (
                <option key={s.id} value={s.name}>
                  {s.name} ({s.surveyorProfile?.accreditation || 'MRICS'})
                </option>
              ))}
            </select>
          </div>

          {(searchTerm || surveyorFilter !== 'All' || activeTab !== 'All' || dashboardFilter) && (
            <button
              onClick={() => {
                setSearchTerm('');
                setSurveyorFilter('All');
                setActiveTab('All');
                if (dashboardFilter) clearDashboardFilter();
              }}
              className="px-3 py-2 rounded-xl text-xs font-semibold text-rose-600 hover:bg-rose-50 border border-rose-200 transition-colors cursor-pointer min-h-[40px]"
            >
              Reset Filters
            </button>
          )}

          <button
            onClick={handleScanUnbookedReminders}
            disabled={isScanningReminders}
            className="px-3.5 py-2 rounded-xl text-xs font-bold bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-300 transition-colors flex items-center gap-1.5 cursor-pointer disabled:opacity-50 min-h-[40px]"
            title="Scan unbooked instructions and dispatch Trigger 3 automated reminders"
          >
            <Zap className="w-3.5 h-3.5 text-amber-600" />
            <span>{isScanningReminders ? 'Checking...' : 'Run Unbooked Chase (Trigger 3)'}</span>
          </button>
        </div>
      </div>

      {/* Main Table Component */}
      <div className="bg-white rounded-3xl border border-slate-200/90 shadow-xs overflow-hidden relative">
        {isLoadingPage && (
          <div className="px-4 py-2 bg-blue-50/90 border-b border-blue-200/70 text-[11px] font-bold text-[#0B1F4D] flex items-center gap-2">
            <span className="w-3 h-3 rounded-full border-2 border-[#2563EB] border-t-transparent animate-spin inline-block" />
            <span>Loading page {currentPage}...</span>
          </div>
        )}
        {!isLoadingPage && filteredJobs.length === 0 ? (
          <div className="p-12 text-center">
            <Filter className="w-10 h-10 text-slate-300 mx-auto mb-3" />
            <p className="text-sm font-bold text-slate-700">No survey jobs found</p>
            <p className="text-xs text-slate-500 mt-1">
              No property survey jobs match the selected status tab or search query.
            </p>
            <button
              onClick={() => setIsNewBookingModalOpen(true)}
              className="mt-4 px-4 py-2 rounded-xl bg-[#0B1F4D] text-white text-xs font-bold hover:bg-[#162E6E] cursor-pointer"
            >
              Create Survey Job
            </button>
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead className="bg-slate-50/90 border-b border-slate-200 text-slate-500 uppercase tracking-wider text-[11px] font-bold">
                  <tr>
                    <th
                      onClick={() => handleSort('jobNo')}
                      className="py-3 px-3 whitespace-nowrap min-w-[115px] cursor-pointer hover:bg-slate-100/60 transition-colors select-none"
                    >
                      <div className="flex items-center gap-1.5">
                        <span>Job Ref / Date</span>
                        {sortKey === 'jobNo' ? (
                          sortDir === 'asc' ? <ChevronUp className="w-3.5 h-3.5 text-[#2563EB]" /> : <ChevronDown className="w-3.5 h-3.5 text-[#2563EB]" />
                        ) : (
                          <ChevronsUpDown className="w-3 h-3 opacity-40" />
                        )}
                      </div>
                    </th>
                    <th
                      onClick={() => handleSort('customer')}
                      className="py-3 px-3 min-w-[155px] cursor-pointer hover:bg-slate-100/60 transition-colors select-none"
                    >
                      <div className="flex items-center gap-1.5">
                        <span>Customer</span>
                        {sortKey === 'customer' ? (
                          sortDir === 'asc' ? <ChevronUp className="w-3.5 h-3.5 text-[#2563EB]" /> : <ChevronDown className="w-3.5 h-3.5 text-[#2563EB]" />
                        ) : (
                          <ChevronsUpDown className="w-3 h-3 opacity-40" />
                        )}
                      </div>
                    </th>
                    <th
                      onClick={() => handleSort('surveyType')}
                      className="py-3 px-3 min-w-[175px] cursor-pointer hover:bg-slate-100/60 transition-colors select-none"
                    >
                      <div className="flex items-center gap-1.5">
                        <span>Survey &amp; Property</span>
                        {sortKey === 'surveyType' ? (
                          sortDir === 'asc' ? <ChevronUp className="w-3.5 h-3.5 text-[#2563EB]" /> : <ChevronDown className="w-3.5 h-3.5 text-[#2563EB]" />
                        ) : (
                          <ChevronsUpDown className="w-3 h-3 opacity-40" />
                        )}
                      </div>
                    </th>
                    <th
                      onClick={() => handleSort('surveyor')}
                      className="py-3 px-3 min-w-[135px] whitespace-nowrap cursor-pointer hover:bg-slate-100/60 transition-colors select-none"
                    >
                      <div className="flex items-center gap-1.5">
                        <span>Surveyor</span>
                        {sortKey === 'surveyor' ? (
                          sortDir === 'asc' ? <ChevronUp className="w-3.5 h-3.5 text-[#2563EB]" /> : <ChevronDown className="w-3.5 h-3.5 text-[#2563EB]" />
                        ) : (
                          <ChevronsUpDown className="w-3 h-3 opacity-40" />
                        )}
                      </div>
                    </th>
                    <th
                      onClick={() => handleSort('status')}
                      className="py-3 px-3 min-w-[135px] whitespace-nowrap cursor-pointer hover:bg-slate-100/60 transition-colors select-none"
                    >
                      <div className="flex items-center gap-1.5">
                        <span>SurveyBooker Stage</span>
                        {sortKey === 'status' ? (
                          sortDir === 'asc' ? <ChevronUp className="w-3.5 h-3.5 text-[#2563EB]" /> : <ChevronDown className="w-3.5 h-3.5 text-[#2563EB]" />
                        ) : (
                          <ChevronsUpDown className="w-3 h-3 opacity-40" />
                        )}
                      </div>
                    </th>
                    <th className="py-3 px-3 text-right whitespace-nowrap">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {paginatedJobs.map((row) => {
                    const isPendingSurveyor =
                      !row.surveyorId ||
                      row.surveyor === 'Pending Allocation' ||
                      row.surveyor === 'Unassigned' ||
                      row.surveyor === 'Unallocated';
                    const assignedSurveyorObj = activeSurveyors.find(
                      (s) =>
                        s.id === row.surveyorId ||
                        `srv-${s.id}` === row.surveyorId ||
                        s.name === row.surveyor
                    );
                    const isWaiting = !row.canBook || row.termsStatus !== 'Signed' || row.paymentStatus !== 'Paid';
                    const todayIso = new Date().toLocaleDateString('en-CA', { timeZone: 'Europe/London' });
                    const isDueToday = Boolean(row.reportDueIso && !row.cancelled && row.stage !== 'COMPLETE' && row.reportDueIso === todayIso);
                    const isOverdue = Boolean(row.reportDueIso && !row.cancelled && row.stage !== 'COMPLETE' && row.reportDueIso < todayIso);

                    return (
                      <tr
                        key={row.id}
                        onClick={() => navigate(`${baseJobsPath}/${row.id}`)}
                        className={`hover:bg-slate-50/80 transition-colors cursor-pointer group ${
                          row.cancelled
                            ? 'bg-rose-50/40 hover:bg-rose-50/70'
                            : dashboardFilter === 'reports-to-submit' && (isDueToday || isOverdue)
                            ? 'bg-rose-50/50 hover:bg-rose-50/80'
                            : ''
                        }`}
                      >
                        {/* 1. Job Ref / Date */}
                        <td className="py-3.5 px-4 sm:px-5 whitespace-nowrap">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              navigate(`${baseJobsPath}/${row.id}`);
                            }}
                            className="text-[#2563EB] hover:text-[#0B1F4D] font-mono font-bold hover:underline flex items-center gap-1 group/job cursor-pointer text-xs"
                            title="Open job details workspace"
                          >
                            <span>{row.jobNo}</span>
                            <ExternalLink className="w-3 h-3 opacity-0 group-hover/job:opacity-100 transition-opacity" />
                          </button>
                          <div className="text-[11px] text-slate-500 font-mono mt-0.5 flex items-center gap-1">
                            <Calendar className="w-3 h-3 text-slate-400 shrink-0" />
                            <span>{row.date}</span>
                          </div>
                          <div className="text-[10px] text-slate-400 font-mono flex items-center gap-1 mt-0.5">
                            <Clock className="w-2.5 h-2.5 text-slate-400 shrink-0" />
                            <span>{row.timeSlot}</span>
                          </div>
                          {row.reportDueDate && !row.cancelled && row.stage !== 'COMPLETE' && (
                            <div
                              className={`mt-1 inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-bold ${
                                isDueToday || isOverdue
                                  ? 'bg-rose-100 text-rose-800 border border-rose-300'
                                  : 'bg-amber-50 text-amber-800 border border-amber-200'
                              }`}
                            >
                              <span>{isOverdue ? 'Overdue:' : isDueToday ? 'Due Today:' : 'Report Due:'}</span>
                              <span>{row.reportDueDate}</span>
                            </div>
                          )}
                        </td>

                        {/* 2. Customer */}
                        <td className="py-3.5 px-4 min-w-[210px]" onClick={(e) => e.stopPropagation()}>
                          <button
                            type="button"
                            onClick={() => {
                              const params = new URLSearchParams();
                              if (row.customerEmail) params.set('email', row.customerEmail);
                              if (row.dbId || row.id) params.set('jobId', String(row.dbId || row.id));
                              if (row.leadId) params.set('leadId', String(row.leadId));
                              params.set('tab', 'calls');
                              navigate(`/admin/client-file?${params.toString()}`);
                            }}
                            className="text-left font-bold text-slate-900 hover:text-[#2563EB] hover:underline flex items-center gap-1.5 group/cust cursor-pointer text-xs"
                            title="Click to view client profile, call notes & complaints"
                          >
                            <span>{row.customer}</span>
                            <PhoneCall className="w-3 h-3 text-[#2563EB] opacity-60 group-hover/cust:opacity-100 transition-opacity shrink-0" />
                          </button>
                          <div className="text-[11px] text-slate-500 mt-0.5 break-all sm:truncate max-w-[210px]">
                            {row.customerEmail}
                          </div>
                          <div className="text-[10px] text-slate-400 font-mono mt-0.5">
                            {row.customerPhone}
                          </div>
                        </td>

                        {/* 3. Survey & Property */}
                        <td className="py-3.5 px-4 min-w-[250px]">
                          <div className="font-bold text-[#0B1F4D] text-xs leading-snug group-hover:text-[#2563EB] transition-colors">
                            {row.surveyType}
                          </div>
                          <div className="text-[11px] text-slate-600 mt-1 flex items-start gap-1.5">
                            <MapPin className="w-3.5 h-3.5 text-rose-500 shrink-0 mt-0.5" />
                            <span className="leading-tight text-slate-600 font-medium">
                              {row.property}, {row.location}
                            </span>
                          </div>
                        </td>

                        {/* 4. Surveyor */}
                        <td className="py-3.5 px-4 min-w-[200px] whitespace-nowrap">
                          {isPendingSurveyor ? (
                            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-amber-50 text-amber-800 border border-amber-200 shadow-2xs">
                              <UserX className="w-3.5 h-3.5 text-amber-600" />
                              <span>Unassigned Surveyor</span>
                            </span>
                          ) : (
                            <div className="flex items-center gap-2.5">
                              <div className="relative shrink-0">
                                {assignedSurveyorObj?.avatar ? (
                                  <img
                                    src={assignedSurveyorObj.avatar}
                                    alt={row.surveyor}
                                    className="w-8 h-8 rounded-full object-cover ring-1 ring-slate-200 shadow-2xs"
                                  />
                                ) : (
                                  <div className="w-8 h-8 rounded-full bg-blue-100 text-[#0B1F4D] flex items-center justify-center font-bold text-xs ring-1 ring-blue-200">
                                    {row.surveyor.charAt(0).toUpperCase()}
                                  </div>
                                )}
                                <span
                                  className="absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full border border-white bg-emerald-500"
                                  title="Active RICS Surveyor"
                                />
                              </div>
                              <div>
                                <div className="text-xs font-bold text-slate-800">
                                  {row.surveyor}
                                </div>
                              </div>
                            </div>
                          )}
                        </td>

                        {/* 5. SurveyBooker Stage */}
                        <td className="py-3.5 px-4 min-w-[170px] whitespace-nowrap">
                          <div className="flex flex-col items-start gap-1">
                            {row.cancelled && (
                              <span
                                className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-extrabold bg-rose-100 text-rose-800 border border-rose-300 uppercase"
                                title={row.cancelReason ? `Reason: ${row.cancelReason}` : 'Job Cancelled'}
                              >
                                Cancelled
                              </span>
                            )}
                            <StatusPill status={row.status} />
                            {row.bookingReminderCount ? (
                              <span
                                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-blue-100 text-[#0B1F4D] border border-blue-200 block w-fit"
                                title={`Booking chase reminder sent on ${row.bookingReminderSentAt || 'recently'}`}
                              >
                                <Mail className="w-2.5 h-2.5 text-[#2563EB]" />
                                <span>Reminder Sent ({row.bookingReminderCount}/2)</span>
                              </span>
                            ) : null}
                            {isWaiting ? (
                              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-900 border border-amber-200 block w-fit">
                                <Lock className="w-2.5 h-2.5 text-amber-700" />
                                <span>Terms / Pay Pending</span>
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-50 text-emerald-800 border border-emerald-200 block w-fit">
                                <CheckCircle2 className="w-2.5 h-2.5 text-emerald-600" />
                                <span>Cleared to Inspect</span>
                              </span>
                            )}
                          </div>
                        </td>

                        {/* 6. Actions */}
                        <td
                          className="py-3.5 px-4 sm:px-5 text-right whitespace-nowrap"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <JobRowActions
                            job={row}
                            baseJobsPath={baseJobsPath}
                            onOpenClientProfile={(email, tab) => {
                              const params = new URLSearchParams();
                              if (email) params.set('email', email);
                              if (row.dbId || row.id) params.set('jobId', String(row.dbId || row.id));
                              if (row.leadId) params.set('leadId', String(row.leadId));
                              params.set('tab', tab || 'overview');
                              navigate(`/admin/client-file?${params.toString()}`);
                            }}
                            onReschedule={(targetJob) => setSelectedRescheduleJob(targetJob)}
                            onCancelJob={(targetJob) => {
                              setCancelReason('');
                              setCancelJobTarget(targetJob);
                            }}
                            onChangeSurveyType={(targetJob) => {
                              setSelectedSurveyTypeJob(targetJob);
                              setNextSurveyType(
                                targetJob?.surveyType ||
                                  targetJob?.serviceType ||
                                  quoteServices[0]?.name ||
                                  ''
                              );
                            }}
                            onConfirmInspection={async (targetJob) => {
                              try {
                                const targetId = targetJob?.dbId || targetJob?.id;
                                if (!targetId) return;
                                const res = await adminSurveyJobsApi.confirmInspectionWentAhead(targetId);
                                const data = res?.data || res;
                                addToast({
                                  type: 'success',
                                  title: 'Inspection Confirmed',
                                  message: data?.emailSent
                                    ? 'Client notified via email & portal notification.'
                                    : 'Inspection went ahead confirmed & logged.',
                                });
                                fetchBackendJobs();
                              } catch (err) {
                                addToast({
                                  type: 'error',
                                  title: 'Action Failed',
                                  message: err?.message || 'Could not confirm inspection.',
                                });
                              }
                            }}
                            onSendBookingReminder={handleSendBookingReminder}
                            onSendPostInspectionUpdate={handleSendPostInspectionUpdate}
                            onSendReportReadyEmail={handleSendReportReadyEmail}
                            onArchiveJob={async (targetJob) => {
                              const jobLabel = targetJob.jobNo || targetJob.id;
                              if (!window.confirm(`Archive survey job ${jobLabel} (${targetJob.customer})?`)) {
                                return;
                              }
                              const apiId = targetJob.dbId || targetJob.jobNo || targetJob.id;
                              try {
                                await adminCrmAndLeadsApi.archiveClientFile({
                                  jobId: apiId,
                                  email: targetJob.customerEmail || targetJob.email || undefined,
                                });
                                setJobs((prev) =>
                                  prev.map((j) =>
                                    j.id === targetJob.id || (targetJob.dbId && j.dbId === targetJob.dbId)
                                      ? { ...j, stage: 'CANCELLED', status: 'Archived' }
                                      : j
                                  )
                                );
                                addToast({
                                  type: 'success',
                                  title: 'Job Archived',
                                  message: `Survey job ${jobLabel} has been archived.`,
                                });
                              } catch (err) {
                                addToast({
                                  type: 'error',
                                  title: 'Archive Failed',
                                  message: err?.message || `Could not archive job ${jobLabel}.`,
                                });
                              }
                            }}
                            onDeleteJob={async (targetJob) => {
                              const jobLabel = targetJob.jobNo || targetJob.id;
                              if (!window.confirm(`Permanently delete survey job ${jobLabel} (${targetJob.customer}) from the database?`)) {
                                return;
                              }
                              const apiId = targetJob.dbId || targetJob.jobNo || targetJob.id;
                              try {
                                await adminSurveyJobsApi.deleteJob(apiId);
                              } catch (err) {
                                console.error('Backend job delete error:', err);
                                addToast({
                                  type: 'error',
                                  title: 'Delete Failed',
                                  message: err?.message || `Could not delete job ${jobLabel} from database.`,
                                });
                                return;
                              }
                              setJobs((prev) =>
                                prev.filter(
                                  (j) =>
                                    j.id !== targetJob.id &&
                                    (!targetJob.dbId || j.dbId !== targetJob.dbId) &&
                                    j.jobNo !== targetJob.jobNo
                                )
                              );
                              window.dispatchEvent(new Event('propertygroup_jobs_updated'));
                              addToast({
                                type: 'info',
                                title: 'Survey Job Deleted',
                                message: `${jobLabel} has been permanently deleted from the database.`,
                              });
                            }}
                          />
                        </td>
                      </tr>
                    );
                  })}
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
                of <span className="font-bold text-slate-800">{totalCount}</span> survey jobs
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

      {/* Create Survey Job Modal */}
      <NewBookingModal
        isOpen={isNewBookingModalOpen}
        onClose={() => setIsNewBookingModalOpen(false)}
        onSubmit={handleCreateJob}
      />

      {/* Reschedule Inspection Modal */}
      <RescheduleModal
        isOpen={!!selectedRescheduleJob}
        onClose={() => setSelectedRescheduleJob(null)}
        job={selectedRescheduleJob}
        activeSurveyors={activeSurveyors}
        onRescheduled={(updated) => {
          setJobs((prev) =>
            prev.map((j) => {
              const isMatch =
                j.id === updated.id ||
                String(j.id) === String(updated.id) ||
                j.jobNo === updated.jobNo ||
                String(j.jobNo) === String(updated.jobNo) ||
                (updated.reference && j.reference === updated.reference) ||
                (updated.dbId && j.dbId === updated.dbId);
              return isMatch ? { ...j, ...updated } : j;
            })
          );
          setSelectedRescheduleJob(null);
        }}
      />

      {/* Upload Report & Send PDF Modal */}
      <UploadSendReportModal
        isOpen={!!selectedReportJob}
        onClose={() => setSelectedReportJob(null)}
        job={selectedReportJob}
        onSent={() => fetchBackendJobs()}
      />

      {/* Client Profile, Call Notes & Complaints Modal */}
      <ClientProfileModal
        isOpen={!!selectedClientEmail}
        onClose={() => setSelectedClientEmail(null)}
        clientEmail={selectedClientEmail}
        initialTab={clientModalTab}
      />

      {/* Change Survey Type Modal */}
      {selectedSurveyTypeJob && (
        <Modal
          isOpen={!!selectedSurveyTypeJob}
          onClose={() => !savingSurveyType && setSelectedSurveyTypeJob(null)}
          title="Change Survey Type"
          subtitle={`${selectedSurveyTypeJob.jobNo || `JOB-${selectedSurveyTypeJob.id}`} • ${selectedSurveyTypeJob.customer || ''}`}
          maxWidth="max-w-md"
          footer={
            <div className="flex justify-end gap-2 w-full">
              <button
                type="button"
                disabled={savingSurveyType}
                onClick={() => setSelectedSurveyTypeJob(null)}
                className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-xs font-bold text-slate-700 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={savingSurveyType || !nextSurveyType}
                onClick={async () => {
                  const targetId = selectedSurveyTypeJob?.dbId || selectedSurveyTypeJob?.id;
                  if (!targetId || !nextSurveyType) return;
                  setSavingSurveyType(true);
                  try {
                    await api.patch(`/survey-jobs/${targetId}/inline`, { serviceType: nextSurveyType });
                    setJobs((prev) =>
                      prev.map((j) =>
                        j.id === selectedSurveyTypeJob.id || j.dbId === targetId
                          ? { ...j, surveyType: nextSurveyType, serviceType: nextSurveyType }
                          : j
                      )
                    );
                    addToast({
                      type: 'success',
                      title: 'Survey Type Updated',
                      message: `Updated to ${nextSurveyType}.`,
                    });
                    setSelectedSurveyTypeJob(null);
                    fetchBackendJobs();
                  } catch (err) {
                    addToast({
                      type: 'error',
                      title: 'Update Failed',
                      message: err?.message || 'Could not update survey type.',
                    });
                  } finally {
                    setSavingSurveyType(false);
                  }
                }}
                className="px-4 py-2 rounded-xl bg-[#0B1F4D] hover:bg-[#162E6E] disabled:opacity-50 text-xs font-bold text-white cursor-pointer"
              >
                {savingSurveyType ? 'Saving...' : 'Save Survey Type'}
              </button>
            </div>
          }
        >
          <div className="space-y-3 text-xs">
            <label className="block font-bold text-slate-700">Select Survey Type</label>
            <select
              value={nextSurveyType}
              onChange={(e) => setNextSurveyType(e.target.value)}
              className="w-full px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl font-semibold text-slate-900"
            >
              {quoteServices.map((s) => (
                <option key={s.id || s.name} value={s.name}>
                  {s.name}
                </option>
              ))}
              {nextSurveyType && !quoteServices.some((s) => s.name === nextSurveyType) && (
                <option value={nextSurveyType}>{nextSurveyType}</option>
              )}
            </select>
          </div>
        </Modal>
      )}

      {/* Cancel Survey Job Modal */}
      {cancelJobTarget && (
        <Modal
          isOpen={!!cancelJobTarget}
          onClose={() => !cancellingJob && setCancelJobTarget(null)}
          title="Cancel Survey Job"
          subtitle={`${cancelJobTarget.jobNo || `JOB-${cancelJobTarget.dbId || cancelJobTarget.id}`} • ${cancelJobTarget.customer || ''}`}
          maxWidth="max-w-md"
          footer={
            <div className="flex justify-end gap-2 w-full">
              <button
                type="button"
                disabled={cancellingJob}
                onClick={() => setCancelJobTarget(null)}
                className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-bold text-slate-600 hover:bg-slate-50 cursor-pointer"
              >
                Keep Job
              </button>
              <button
                type="button"
                disabled={cancellingJob || !cancelReason.trim()}
                onClick={async () => {
                  const targetId = cancelJobTarget?.dbId || cancelJobTarget?.id;
                  if (!targetId || !cancelReason.trim()) return;
                  setCancellingJob(true);
                  try {
                    const res = await bookingChangesApi.cancelJob(targetId, { reason: cancelReason.trim() });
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
                    fetchBackendJobs();
                  } catch (err) {
                    addToast({
                      type: 'error',
                      title: 'Cancel Failed',
                      message: err?.message || 'Could not cancel survey job.',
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
              Cancelling this job keeps the record and payment/invoice history intact while freeing the surveyor&apos;s scheduled slot.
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
      )}
    </div>
  );
};
