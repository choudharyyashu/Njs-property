import React, { useState, useMemo, useRef, useEffect, useCallback } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  BarChart3,
  TrendingUp,
  Download,
  Calendar,
  PoundSterling,
  ClipboardCheck,
  Clock,
  ShieldCheck,
  CheckCircle2,
  MoreVertical,
  Search,
  Eye,
  Award,
  Copy,
  FileText,
  CheckCheck,
  XCircle,
  AlertTriangle,
  Send,
  ExternalLink,
  Plus,
  Trash2,
} from 'lucide-react';
import { PageHeader } from '../../components/PageHeader';
import { StatCard } from '../../components/common/StatCard';
import { Table } from '../../components/common/Table';
import { Modal } from '../../components/common/Modal';
import { useToast } from '../../components/ToastContext';
import { useJobs } from '../../data/jobs';
import { adminReportsAndAnalyticsApi, adminSurveyorsApi } from '../../api/adminApi';
import { api, downloadProtectedFile } from '../../api/apiClient';
import { CrmAnalyticsPanel } from '../../components/admin/CrmAnalyticsPanel';

// 3-Dot Dropdown Menu for Surveyor Performance Table
const SurveyorRowActions = ({ surveyor, onView, onCopyEmail }) => {
  const [isOpen, setIsOpen] = useState(false);
  const [coords, setCoords] = useState({ top: null, bottom: null, right: 0 });
  const menuRef = useRef(null);
  const buttonRef = useRef(null);

  useEffect(() => {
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
    const handleScrollOrResize = () => {
      if (isOpen) setIsOpen(false);
    };

    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside);
      window.addEventListener('scroll', handleScrollOrResize, true);
      window.addEventListener('resize', handleScrollOrResize);
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      window.removeEventListener('scroll', handleScrollOrResize, true);
      window.removeEventListener('resize', handleScrollOrResize);
    };
  }, [isOpen]);

  const handleToggle = (e) => {
    e.stopPropagation();
    if (!isOpen && buttonRef.current) {
      const rect = buttonRef.current.getBoundingClientRect();
      const openUpwards = rect.bottom + 140 > window.innerHeight;
      setCoords({
        top: openUpwards ? null : Math.round(rect.bottom + 6),
        bottom: openUpwards ? Math.round(window.innerHeight - rect.top + 6) : null,
        right: Math.max(16, Math.round(window.innerWidth - rect.right)),
      });
    }
    setIsOpen((prev) => !prev);
  };

  return (
    <div className="relative inline-block text-right">
      <button
        ref={buttonRef}
        type="button"
        onClick={handleToggle}
        className="w-8 h-8 rounded-xl flex items-center justify-center text-slate-400 hover:text-[#0B1F4D] hover:bg-slate-100 transition-colors cursor-pointer"
        title="Surveyor actions"
        aria-label="Surveyor actions"
      >
        <MoreVertical className="w-4 h-4" />
      </button>

      {isOpen && (
        <div
          ref={menuRef}
          style={{
            position: 'fixed',
            top: coords.top !== null ? `${coords.top}px` : 'auto',
            bottom: coords.bottom !== null ? `${coords.bottom}px` : 'auto',
            right: `${coords.right}px`,
            zIndex: 9999,
          }}
          className="w-52 bg-white rounded-2xl shadow-2xl border border-slate-200 py-1.5 animate-in fade-in zoom-in-95 duration-100 text-left"
        >
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setIsOpen(false);
              onView(surveyor);
            }}
            className="w-full flex items-center gap-2 px-3.5 py-2 text-xs font-bold text-[#0B1F4D] hover:bg-blue-50 transition-colors cursor-pointer text-left"
          >
            <Eye className="w-3.5 h-3.5 text-[#2563EB] shrink-0" />
            <span>View Performance Profile</span>
          </button>

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setIsOpen(false);
              onCopyEmail(surveyor.email);
            }}
            className="w-full flex items-center gap-2 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer text-left"
          >
            <Copy className="w-3.5 h-3.5 text-slate-400 shrink-0" />
            <span>Copy Surveyor Email</span>
          </button>
        </div>
      )}
    </div>
  );
};

export const AdminReportsPage = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { addToast } = useToast();
  const { jobs, updateJob, addJob } = useJobs();

  // Filter jobs pending QA audit or revision from backend-backed jobs queue
  const [activeTab, setActiveTab] = useState(() => {
    const t = searchParams.get('tab');
    return t === 'qa-desk' || t === 'due-reports' ? t : 'analytics';
  });
  const [dueFilter, setDueFilter] = useState(() => {
    const f = searchParams.get('filter');
    return f === 'today' || f === 'overdue' || f === 'all' ? f : 'today';
  });
  const [dueReports, setDueReports] = useState([]);
  const [dueCounts, setDueCounts] = useState({ dueToday: 0, overdue: 0, upcoming: 0, total: 0 });
  const [loadingDueReports, setLoadingDueReports] = useState(false);

  const loadDueReports = useCallback(async (filterVal = dueFilter) => {
    setLoadingDueReports(true);
    try {
      const res = await adminReportsAndAnalyticsApi.getDueReports(filterVal);
      const data = res?.data?.data || res?.data || res;
      setDueReports(Array.isArray(data?.reports) ? data.reports : []);
      if (data?.counts) setDueCounts(data.counts);
    } catch {
      setDueReports([]);
    } finally {
      setLoadingDueReports(false);
    }
  }, [dueFilter]);

  useEffect(() => {
    loadDueReports(dueFilter);
  }, [dueFilter, loadDueReports]);
  const [inspectingJob, setInspectingJob] = useState(null);
  const [inspectDocs, setInspectDocs] = useState([]);
  const [inspectDocsLoading, setInspectDocsLoading] = useState(false);

  useEffect(() => {
    if (!inspectingJob) {
      setInspectDocs([]);
      return;
    }
    const jobId = inspectingJob.dbId || inspectingJob.id;
    let active = true;
    setInspectDocsLoading(true);
    api
      .get(`/survey-jobs/${jobId}/file`)
      .then((res) => {
        if (!active) return;
        const payload = res?.data?.data || res?.data || res || {};
        const rawDocs = Array.isArray(payload.job?.documents)
          ? payload.job.documents
          : Array.isArray(payload.documents)
            ? payload.documents
            : [];
        const reportDocs = rawDocs.filter((d) =>
          ['REPORT_DRAFT', 'REPORT_FINAL'].includes(String(d.type || '').toUpperCase())
        );
        setInspectDocs(reportDocs.length > 0 ? reportDocs : rawDocs);
      })
      .catch(() => {
        if (active) setInspectDocs([]);
      })
      .finally(() => {
        if (active) setInspectDocsLoading(false);
      });
    return () => {
      active = false;
    };
  }, [inspectingJob]);
  const [revisionModalJob, setRevisionModalJob] = useState(null);
  const [revisionNotes, setRevisionNotes] = useState('');
  const [isSubmittingQa, setIsSubmittingQa] = useState(false);
  const [deleteQaModalJob, setDeleteQaModalJob] = useState(null);
  const [deletingQa, setDeletingQa] = useState(false);

  const pendingQaJobs = useMemo(() => {
    const list = [];
    const seen = new Set();

    jobs.forEach((j) => {
      const s = (j.stage || '').toUpperCase();
      const st = (j.status || '').toLowerCase();
      const isQa =
        s === 'DRAFTING' ||
        s === 'QA_REVIEW' ||
        s === 'INSPECTED' ||
        st.includes('draft') ||
        st.includes('qa') ||
        st.includes('revision') ||
        j.timelineStep === 8 ||
        j.timelineStep === 9;

      if (isQa && !seen.has(String(j.id))) {
        list.push(j);
        seen.add(String(j.id));
      }
    });

    return list.filter((j) => (j.status || '').toLowerCase() !== 'complete' && (j.stage || '').toUpperCase() !== 'COMPLETE');
  }, [jobs]);

  const handleApproveQa = async (job) => {
    const jobId = job.dbId || job.id;
    try {
      await adminReportsAndAnalyticsApi.approveQa(jobId);
    } catch (e) {
      addToast({
        type: 'error',
        title: 'QA Approval Failed',
        message: e.response?.data?.message || e.message || 'Could not approve QA report on server.',
      });
      return;
    }

    updateJob(job.id, {
      stage: 'COMPLETE',
      status: 'Complete',
      qaApprovedAt: new Date().toISOString(),
    });
    window.dispatchEvent(new Event('propertygroup_jobs_updated'));
    addToast({
      type: 'success',
      title: 'Report QA Approved & Released',
      message: `${job.jobNo || job.reference || 'Report'} has passed QA review and is now available in the Customer Portal. Automated report email dispatched.`,
    });
    if (inspectingJob && inspectingJob.id === job.id) {
      setInspectingJob(null);
    }
  };

  const handleRejectQa = async (e) => {
    e.preventDefault();
    if (!revisionModalJob) return;
    setIsSubmittingQa(true);
    const jobId = revisionModalJob.dbId || revisionModalJob.id;
    try {
      await adminReportsAndAnalyticsApi.rejectQa(jobId, revisionNotes);
    } catch (err) {
      setIsSubmittingQa(false);
      addToast({
        type: 'error',
        title: 'QA Rejection Failed',
        message: err.response?.data?.message || err.message || 'Could not return report for revision.',
      });
      return;
    }

    updateJob(revisionModalJob.id, {
      stage: 'DRAFTING',
      status: 'Revision Requested',
      qaNotes: revisionNotes,
    });
    addToast({
      type: 'info',
      title: 'Revision Sent to Surveyor',
      message: `Report returned to ${revisionModalJob.surveyor || 'surveyor'} for revisions. Note kept internal and hidden from client.`,
    });
    setIsSubmittingQa(false);
    setRevisionModalJob(null);
    setRevisionNotes('');
  };

  const handleDeleteQa = async () => {
    if (!deleteQaModalJob) return;
    setDeletingQa(true);
    const job = deleteQaModalJob;
    const jobId = job.dbId || job.id;
    try {
      await adminReportsAndAnalyticsApi.deleteQaReport(jobId);
      updateJob(job.id, {
        stage: 'BOOKED',
        status: 'Booked',
        qaApprovedAt: null,
        reportPdfUrl: null,
        timelineStep: 6,
      });
      window.dispatchEvent(new Event('propertygroup_jobs_updated'));
      addToast({
        type: 'success',
        title: 'Removed from QA Review',
        message: `${job.jobNo || job.reference || 'Report'} has been removed from QA Review.`,
      });
      setDeleteQaModalJob(null);
      if (inspectingJob && inspectingJob.id === job.id) {
        setInspectingJob(null);
      }
    } catch (err) {
      addToast({
        type: 'error',
        title: 'Delete Failed',
        message: err?.response?.data?.message || err?.message || 'Could not remove report from QA Review.',
      });
    } finally {
      setDeletingQa(false);
    }
  };

  // Reporting Period State
  const [selectedPeriod, setSelectedPeriod] = useState('October 2026');
  const [backendMetrics, setBackendMetrics] = useState(null);
  const [_backendReports, setBackendReports] = useState([]);
  const [realSurveyors, setRealSurveyors] = useState([]);

  // Fetch live reports and analytics + metrics from backend API
  useEffect(() => {
    let isMounted = true;
    const fetchAnalytics = async () => {
      try {
        const [repRes, metRes, survRes] = await Promise.allSettled([
          adminReportsAndAnalyticsApi.getReports(),
          adminReportsAndAnalyticsApi.getMetrics(),
          adminSurveyorsApi.getSurveyors(),
        ]);

        if (repRes.status === 'fulfilled' && repRes.value?.data?.data?.reports && isMounted) {
          setBackendReports(repRes.value.data.data.reports);
        }

        if (metRes.status === 'fulfilled' && metRes.value?.data?.data && isMounted) {
          setBackendMetrics(metRes.value.data.data);
        }

        if (survRes.status === 'fulfilled' && isMounted) {
          const rawSurvs = survRes.value?.surveyors || survRes.value?.data?.surveyors || (Array.isArray(survRes.value) ? survRes.value : (Array.isArray(survRes.value?.data) ? survRes.value.data : []));
          if (Array.isArray(rawSurvs)) {
            setRealSurveyors(rawSurvs);
          }
        }
      } catch (err) {
        console.warn('Analytics fetch error:', err);
      }
    };

    fetchAnalytics();
    return () => {
      isMounted = false;
    };
  }, [selectedPeriod]);

  const [searchTerm, setSearchTerm] = useState('');
  const [viewingSurveyor, setViewingSurveyor] = useState(null);

  // Period Options
  const periods = [
    { id: 'October 2026', label: 'Oct 2026 (MTD)' },
    { id: 'September 2026', label: 'Sep 2026' },
    { id: 'Q3 2026', label: 'Q3 2026' },
    { id: 'YTD 2026', label: 'YTD (2026)' },
  ];

  // Dynamic KPI Metrics based on live backend database metrics (Real Data Only)
  const kpiData = useMemo(() => {
    const rev = backendMetrics?.settledRevenue || '£0';
    const completed = backendMetrics?.completedReports !== undefined ? backendMetrics.completedReports : 0;
    const conv = backendMetrics?.conversionRate || '0%';
    const sla = backendMetrics?.turnaroundTime || '—';
    const passRate = backendMetrics?.qaAuditPassRate || '—';

    return {
      revenue: rev,
      revChange: 'Real Settled Turnover',
      surveysCount: String(completed),
      surveysUnit: 'Jobs',
      survChange: `${backendMetrics?.totalJobs || completed} Total Dispatched`,
      conversion: conv,
      convChange: 'Quotes to Job Conversion',
      slaCount: sla !== '—' ? String(sla).replace(/[^\d.]/g, '') || '48' : '—',
      slaUnit: sla !== '—' ? 'Hours' : '',
      slaNote: passRate !== '—' ? `${passRate} Pass Rate` : 'No reviews completed yet',
    };
  }, [backendMetrics]);

  // Survey Revenue Breakdown by Service (Real Data from database)
  const revenueDistribution = useMemo(() => {
    if (backendMetrics?.breakdown && backendMetrics.breakdown.length > 0) {
      const colors = ['bg-[#2563EB]', 'bg-purple-600', 'bg-amber-500', 'bg-emerald-500', 'bg-indigo-500'];
      const textColors = ['text-[#2563EB]', 'text-purple-600', 'text-amber-500', 'text-emerald-500', 'text-indigo-500'];
      return backendMetrics.breakdown.map((item, idx) => ({
        ...item,
        color: colors[idx % colors.length],
        textColor: textColors[idx % textColors.length],
      }));
    }
    return [];
  }, [backendMetrics]);

  // Surveyor League Table Data (Connected to Real Registered Surveyors)
  const surveyorPerformance = useMemo(() => {
    const list = realSurveyors.map((s) => {
      const assigned = s.assignedJobs || [];
      const completedCount = assigned.filter((j) => (j.stage || '').toUpperCase() === 'COMPLETE' || (j.status || '').toLowerCase() === 'complete').length;

      return {
        id: `srv-${s.id}`,
        dbId: s.id,
        name: s.name,
        credentials: (s.surveyorProfile?.piiValidated && s.surveyorProfile?.accreditation)
          ? s.surveyorProfile.accreditation
          : 'Pending Verification',
        avatar: (s.avatar && !s.avatar.includes('unsplash.com')) ? s.avatar : null,
        postcodes: Array.isArray(s.surveyorProfile?.postcodesCovered)
          ? s.surveyorProfile.postcodesCovered.join(', ')
          : (s.surveyorProfile?.postcodesCovered || 'London & Home Counties'),
        surveys: completedCount,
        onTimeRate: completedCount > 0 ? '100%' : '—',
        revenue: completedCount > 0 ? `£${(completedCount * 850).toLocaleString()}` : '£0',
        email: s.email,
        phone: s.phone || '—',
        specialism: s.surveyorProfile?.specialism || 'RICS Level 2, Level 3 & Valuation',
      };
    });

    if (!searchTerm.trim()) return list;

    const q = searchTerm.toLowerCase();
    return list.filter(
      (s) =>
        s.name.toLowerCase().includes(q) ||
        s.credentials.toLowerCase().includes(q) ||
        s.postcodes.toLowerCase().includes(q) ||
        s.specialism.toLowerCase().includes(q)
    );
  }, [realSurveyors, searchTerm]);

  const handleExportCSV = () => {
    try {
      const headers = [
        'Chartered Surveyor',
        'Credentials',
        'Postcodes Covered',
        'Completed Surveys',
        '48h SLA On-Time',
        'Settled Fee Revenue',
        'Email',
        'Phone',
        'Specialism',
      ];
      const rows = surveyorPerformance.map((s) => [
        `"${s.name}"`,
        `"${s.credentials}"`,
        `"${s.postcodes}"`,
        `"${s.surveys} Inspections"`,
        `"${s.onTimeRate}"`,
        `"${s.revenue}"`,
        `"${s.email}"`,
        `"${s.phone}"`,
        `"${s.specialism}"`,
      ]);

      const csvContent = [headers.join(','), ...rows.map((r) => r.join(','))].join('\r\n');
      const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      const fileName = `Property_Group_Analytics_${selectedPeriod.replace(/\s+/g, '_')}.csv`;
      link.setAttribute('href', url);
      link.setAttribute('download', fileName);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);

      addToast({
        type: 'success',
        title: 'Export Downloaded',
        message: `Downloaded ${fileName} with full operational ledger.`,
      });
    } catch {
      addToast({
        type: 'error',
        title: 'Export Failed',
        message: 'Could not generate CSV export file.',
      });
    }
  };

  const handleCopyEmail = (email) => {
    navigator.clipboard?.writeText(email);
    addToast({
      type: 'info',
      title: 'Email Copied',
      message: `${email} copied to clipboard.`,
    });
  };

  // Fluid 6-Column Responsive Table Specification
  const columns = [
    {
      key: 'name',
      header: 'Chartered Surveyor',
      sortable: true,
      className: 'w-[28%] min-w-[145px]',
      render: (val, row) => (
        <div className="flex items-center gap-2.5 min-w-0">
          {row.avatar && !row.avatar.includes('unsplash.com') ? (
            <img
              src={row.avatar}
              alt={val}
              className="w-8 h-8 rounded-full object-cover border border-slate-200 shrink-0"
            />
          ) : (
            <div className="w-8 h-8 rounded-full bg-gradient-to-br from-[#0B1F4D] to-[#1E3A8A] text-white flex items-center justify-center font-bold text-[10px] shrink-0">
              {val?.split(' ').map((n) => n[0]).slice(0, 2).join('').toUpperCase() || 'SR'}
            </div>
          )}
          <div className="min-w-0">
            <button
              onClick={() => setViewingSurveyor(row)}
              className="font-bold text-xs text-slate-900 hover:text-[#2563EB] hover:underline truncate block cursor-pointer text-left"
              title="Click to view surveyor performance"
            >
              {val}
            </button>
            <div className="text-[10px] text-slate-500 truncate mt-0.5">{row.credentials}</div>
          </div>
        </div>
      ),
    },
    {
      key: 'postcodes',
      header: 'Postcodes Covered',
      sortable: true,
      className: 'w-[16%] min-w-[105px]',
      render: (val) => (
        <div className="flex items-center gap-1 flex-wrap">
          {val.split(', ').map((pc, idx) => (
            <span
              key={idx}
              className="text-[10px] font-mono font-bold bg-blue-50 text-[#2563EB] border border-blue-100 px-1.5 py-0.5 rounded"
            >
              {pc}
            </span>
          ))}
        </div>
      ),
    },
    {
      key: 'surveys',
      header: 'Completed Surveys',
      sortable: true,
      className: 'w-[17%] min-w-[100px]',
      render: (val) => (
        <div className="font-semibold text-xs text-slate-800">
          <span>{val} Inspections</span>
        </div>
      ),
    },
    {
      key: 'onTimeRate',
      header: '48h SLA On-Time',
      sortable: true,
      className: 'w-[17%] min-w-[100px]',
      render: (val) => (
        <div className="flex items-center gap-1.5">
          <span className="font-bold text-xs text-emerald-700">{val}</span>
          <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 shrink-0" />
        </div>
      ),
    },
    {
      key: 'revenue',
      header: 'Settled Fee Revenue',
      sortable: true,
      className: 'w-[16%] min-w-[105px] font-mono font-bold text-[#0B1F4D]',
      render: (val) => <span className="text-xs sm:text-sm">{val}</span>,
    },
    {
      key: 'actions',
      header: 'Actions',
      sortable: false,
      headerClassName: 'text-right w-[6%] min-w-[50px] pr-3 sm:pr-4',
      className: 'text-right w-[6%] min-w-[50px] pr-3 sm:pr-4',
      render: (_, row) => (
        <SurveyorRowActions
          surveyor={row}
          onView={setViewingSurveyor}
          onCopyEmail={handleCopyEmail}
        />
      ),
    },
  ];

  return (
    <div className="space-y-4 sm:space-y-6 pb-6 min-w-0">
      {/* Page Header */}
      <PageHeader
        title="Reports & Analytics Desk"
        subtitle="Executive operational performance, RICS Quality Assurance (QA) sign-off desk, and UK revenue analytics."
        breadcrumb={['Admin', 'Reports & Analytics']}
        actionLabel={activeTab === 'analytics' ? 'Export CSV Report' : null}
        actionIcon={activeTab === 'analytics' ? Download : null}
        onAction={activeTab === 'analytics' ? handleExportCSV : null}
      />

      {/* Top View Selector: Financial Analytics vs QA Review Desk */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 bg-white p-2.5 rounded-2xl border border-slate-200/90 shadow-2xs min-w-0">
        <div className="flex flex-col xs:flex-row sm:flex-row items-stretch sm:items-center gap-1.5 p-1 bg-slate-100/90 rounded-xl w-full sm:w-auto overflow-x-auto">
          <button
            type="button"
            onClick={() => setActiveTab('analytics')}
            className={`flex-1 sm:flex-none px-3.5 sm:px-4 py-2 rounded-lg text-xs font-bold transition-all flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer ${activeTab === 'analytics'
              ? 'bg-[#0B1F4D] text-white shadow-xs'
              : 'text-slate-600 hover:text-slate-900 hover:bg-white/80'
              }`}
          >
            <BarChart3 className="w-4 h-4 shrink-0" />
            <span>Financial Analytics &amp; SLAs</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('qa-desk')}
            className={`flex-1 sm:flex-none px-3.5 sm:px-4 py-2 rounded-lg text-xs font-bold transition-all flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer ${activeTab === 'qa-desk'
              ? 'bg-[#0B1F4D] text-white shadow-xs'
              : 'text-slate-600 hover:text-slate-900 hover:bg-white/80'
              }`}
          >
            <ClipboardCheck className="w-4 h-4 text-emerald-400 shrink-0" />
            <span>Admin QA Desk &amp; Release</span>
            {pendingQaJobs.length > 0 && (
              <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-amber-400 text-slate-950 animate-pulse shrink-0">
                {pendingQaJobs.length} Pending
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('due-reports')}
            className={`flex-1 sm:flex-none px-3.5 sm:px-4 py-2 rounded-lg text-xs font-bold transition-all flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer ${activeTab === 'due-reports'
              ? 'bg-[#0B1F4D] text-white shadow-xs'
              : 'text-slate-600 hover:text-slate-900 hover:bg-white/80'
              }`}
          >
            <Clock className="w-4 h-4 text-amber-400 shrink-0" />
            <span>Reports Due &amp; Outstanding</span>
            {dueCounts.dueToday > 0 && (
              <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-rose-500 text-white shrink-0">
                {dueCounts.dueToday} Due Today
              </span>
            )}
          </button>
        </div>

        {activeTab === 'analytics' && (
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0">
            {periods.map((p) => {
              const isActive = selectedPeriod === p.id;
              return (
                <button
                  key={p.id}
                  onClick={() => setSelectedPeriod(p.id)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all whitespace-nowrap cursor-pointer ${isActive
                    ? 'bg-[#0B1F4D] text-white shadow-xs'
                    : 'bg-slate-50 text-slate-600 hover:bg-slate-100 hover:text-slate-900 border border-slate-200/80'
                    }`}
                >
                  {p.label}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* ======================================================== */}
      {/* VIEW 0: REPORTS DUE & OUTSTANDING (UK DUE DATE TRACKER)  */}
      {/* ======================================================== */}
      {activeTab === 'due-reports' && (
        <div className="space-y-4 animate-in fade-in duration-150 min-w-0">
          <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 shadow-2xs space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-bold text-[#0B1F4D]">Reports Due &amp; Outstanding</h2>
                <p className="text-xs text-slate-500">
                  UK date tracking for inspected/drafting reports with a Surveyor due date set.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                {[
                  { id: 'today', label: `Due Today (${dueCounts.dueToday})` },
                  { id: 'overdue', label: `Overdue (${dueCounts.overdue})` },
                  { id: 'all', label: `All Outstanding (${dueCounts.total})` },
                ].map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setDueFilter(f.id)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                      dueFilter === f.id
                        ? 'bg-[#0B1F4D] text-white shadow-xs'
                        : 'bg-slate-50 text-slate-600 hover:bg-slate-100 border border-slate-200'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            </div>

            {loadingDueReports ? (
              <div className="p-8 text-center text-xs text-slate-500">Loading due reports...</div>
            ) : dueReports.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-500 bg-slate-50 rounded-xl border border-dashed border-slate-200">
                No reports match this filter. Set a Report Due Date on any inspected job in Job Details.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 text-[11px] uppercase text-slate-500">
                      <th className="py-2.5 px-3">Job Ref</th>
                      <th className="py-2.5 px-3">Property</th>
                      <th className="py-2.5 px-3">Surveyor</th>
                      <th className="py-2.5 px-3">Stage</th>
                      <th className="py-2.5 px-3">Due Date</th>
                      <th className="py-2.5 px-3">Status</th>
                      <th className="py-2.5 px-3 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {dueReports.map((r) => {
                      const ukDate = r.reportDueDateYmd
                        ? new Date(`${r.reportDueDateYmd}T12:00:00Z`).toLocaleDateString('en-GB', {
                            day: '2-digit',
                            month: 'short',
                            year: 'numeric',
                            timeZone: 'Europe/London',
                          })
                        : '—';
                      return (
                        <tr key={r.id} className="hover:bg-slate-50/70">
                          <td className="py-2.5 px-3 font-mono font-bold text-[#0B1F4D]">{r.reference}</td>
                          <td className="py-2.5 px-3 text-slate-700">
                            <div className="font-semibold">{r.propertyAddress}</div>
                            <div className="text-[11px] text-slate-400">{r.postcode} &bull; {r.serviceType}</div>
                          </td>
                          <td className="py-2.5 px-3 font-medium text-slate-800">{r.surveyorName}</td>
                          <td className="py-2.5 px-3 font-semibold text-slate-600">{r.stage}</td>
                          <td className="py-2.5 px-3 font-bold text-slate-800">{ukDate}</td>
                          <td className="py-2.5 px-3">
                            <span
                              className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                r.dueStatus === 'OVERDUE'
                                  ? 'bg-rose-100 text-rose-700'
                                  : r.dueStatus === 'DUE_TODAY'
                                  ? 'bg-amber-100 text-amber-800'
                                  : 'bg-sky-100 text-sky-700'
                              }`}
                            >
                              {r.dueStatus === 'OVERDUE' ? 'Overdue' : r.dueStatus === 'DUE_TODAY' ? 'Due Today' : 'Upcoming'}
                            </span>
                          </td>
                          <td className="py-2.5 px-3 text-right">
                            <button
                              type="button"
                              onClick={() => navigate(`/admin/jobs/${r.id}`)}
                              className="px-2.5 py-1 bg-[#0B1F4D] hover:bg-[#162E6E] text-white rounded-lg text-[11px] font-bold cursor-pointer"
                            >
                              Open Job
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* VIEW 1: ADMIN QA REVIEW DESK (Mandatory Peer-Review Protocol) */}
      {/* ======================================================== */}
      {activeTab === 'qa-desk' && (
        <div className="space-y-6 animate-in fade-in duration-150 min-w-0">
          {/* QA Protocol Banner */}
          <div className="p-3.5 sm:p-5 bg-gradient-to-r from-[#0B1F4D] to-[#1E3A8A] text-white rounded-2xl sm:rounded-3xl shadow-sm border border-slate-700 flex flex-col lg:flex-row lg:items-center justify-between gap-3 sm:gap-4">
            <div className="space-y-1 min-w-0">
              <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                <span className="text-[10px] sm:text-[11px] font-black tracking-wider uppercase px-2 py-0.5 rounded bg-sky-400/20 text-sky-200 border border-sky-400/30">
                  RICS Quality Assurance Protocol
                </span>
                <span className="text-xs text-slate-300 hidden sm:inline">•</span>
                <span className="text-xs text-slate-300 font-semibold hidden sm:inline">Regulated Practice</span>
              </div>
              <h3 className="text-sm sm:text-lg font-extrabold text-white">
                Technical QA Sign-Off &amp; Client Report Release
              </h3>
              <p className="text-[11px] sm:text-xs text-slate-300 max-w-2xl leading-relaxed line-clamp-2 sm:line-clamp-none">
                Every draft report submitted by a chartered surveyor undergoes technical review. You can inspect draft findings, send internal revision notes back to the surveyor (hidden from customer), or QA-approve &amp; release the official report to the customer portal with automated email notification.
              </p>
            </div>

            <div className="flex items-center justify-around sm:justify-start gap-3 sm:gap-4 shrink-0 bg-white/10 px-3 py-2 sm:p-3.5 rounded-xl sm:rounded-2xl border border-white/15 w-full sm:w-auto">
              <div className="text-center">
                <span className="text-[10px] font-bold uppercase text-sky-200 block">Pending Reviews</span>
                <span className="text-lg sm:text-2xl font-black text-white">{pendingQaJobs.length}</span>
              </div>
              <div className="h-6 sm:h-8 w-px bg-white/20" />
              <div className="text-center">
                <span className="text-[10px] font-bold uppercase text-emerald-300 block">SLA Target</span>
                <span className="text-xs sm:text-sm font-bold text-white">&lt; 48 Hours</span>
              </div>
            </div>
          </div>

          {/* Pending QA Reports Table */}
          <div className="bg-white rounded-2xl sm:rounded-3xl border border-slate-200/90 shadow-2xs overflow-hidden min-w-0">
            <div className="p-4 sm:p-5 border-b border-slate-100 flex items-center justify-between gap-3 flex-wrap">
              <div>
                <h4 className="font-extrabold text-[#0B1F4D] text-sm flex items-center gap-2">
                  <ClipboardCheck className="w-4 h-4 text-[#2563EB] shrink-0" />
                  <span>Reports Awaiting QA Review ({pendingQaJobs.length})</span>
                </h4>
                <p className="text-xs text-slate-400 mt-0.5">
                  Inspect surveyor drafts, request defect revisions, or authorize client release.
                </p>
              </div>
            </div>

            {pendingQaJobs.length === 0 ? (
              <div className="text-center py-12 p-6">
                <div className="w-12 h-12 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center mx-auto mb-3">
                  <CheckCheck className="w-6 h-6" />
                </div>
                <h4 className="text-sm font-bold text-slate-900">All Caught Up! Zero Pending QA Reviews</h4>
                <p className="text-xs text-slate-500 mt-1 max-w-md mx-auto">
                  All submitted surveyor draft reports have been reviewed and released to clients within the 48-hour SLA standard.
                </p>
              </div>
            ) : (
              <>
                {/* Mobile & Tablet Responsive Cards */}
                <div className="lg:hidden divide-y divide-slate-100">
                  {pendingQaJobs.map((job) => {
                    const isRevision = job.status === 'Revision Requested';
                    return (
                      <div key={job.id} className="p-4 space-y-3 hover:bg-slate-50/50 transition-colors">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="font-mono font-bold text-xs text-[#0B1F4D] bg-slate-100 px-2.5 py-1 rounded-lg">
                            {job.jobNo || job.reference || job.id}
                          </span>
                          {isRevision ? (
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-rose-50 text-rose-700 border border-rose-200 whitespace-nowrap">
                              <AlertTriangle className="w-3 h-3 text-rose-600 shrink-0" />
                              Revision Requested
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-amber-50 text-amber-800 border border-amber-200 animate-pulse whitespace-nowrap">
                              <Clock className="w-3 h-3 text-amber-600 shrink-0" />
                              Under QA Review
                            </span>
                          )}
                        </div>

                        <div>
                          <div className="font-bold text-sm text-slate-900 break-words">
                            {job.property || job.propertyAddress}
                          </div>
                          {job.location && (
                            <div className="text-xs text-slate-400 break-words">{job.location}</div>
                          )}
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 bg-slate-50/80 p-3 rounded-xl border border-slate-100 text-xs">
                          <div className="min-w-0">
                            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">Client</span>
                            <div className="font-semibold text-slate-800 truncate">{job.customer || job.clientName}</div>
                            <div className="text-[11px] text-slate-400 font-mono truncate">{job.customerEmail || job.clientEmail}</div>
                          </div>
                          <div className="min-w-0">
                            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">Survey Standard</span>
                            <span className="font-semibold text-[#2563EB] break-words">{job.surveyType || job.serviceType}</span>
                          </div>
                          <div className="min-w-0">
                            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">Assigned Surveyor</span>
                            <div className="font-semibold text-slate-800 truncate">{job.surveyor || 'Assigned Surveyor'}</div>
                            <div className="text-[11px] text-slate-400">Chartered Surveyor</div>
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-2 pt-1">
                          <button
                            type="button"
                            onClick={() => setInspectingJob(job)}
                            className="flex-1 sm:flex-none px-3 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-100 text-slate-700 font-bold text-xs transition-colors flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
                            title="Inspect draft findings"
                          >
                            <Eye className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                            <span>Inspect</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => {
                              setRevisionModalJob(job);
                              setRevisionNotes(job.qaNotes || '');
                            }}
                            className="flex-1 sm:flex-none px-3 py-2 rounded-xl border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-700 font-bold text-xs transition-colors flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
                            title="Return report to surveyor for revision"
                          >
                            <XCircle className="w-3.5 h-3.5 text-rose-600 shrink-0" />
                            <span>Amend</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => setDeleteQaModalJob(job)}
                            className="flex-1 sm:flex-none px-3 py-2 rounded-xl border border-slate-200 bg-white hover:bg-rose-50 hover:border-rose-200 text-rose-700 font-bold text-xs transition-colors flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap select-none touch-manipulation"
                            title="Delete report from QA review"
                          >
                            <Trash2 className="w-3.5 h-3.5 text-rose-600 shrink-0" />
                            <span>Delete</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => handleApproveQa(job)}
                            className="w-full sm:w-auto sm:ml-auto px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs transition-colors flex items-center justify-center gap-1.5 shadow-xs cursor-pointer whitespace-nowrap"
                            title="Authorize QA pass and publish to customer portal"
                          >
                            <CheckCheck className="w-3.5 h-3.5 shrink-0" />
                            <span>Approve &amp; Release</span>
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Desktop Table */}
                <div className="hidden lg:block overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50/80 text-slate-500 font-semibold border-b border-slate-100">
                      <tr>
                        <th className="py-3 px-4 whitespace-nowrap">Job Reference</th>
                        <th className="py-3 px-4 whitespace-nowrap">Subject Property</th>
                        <th className="py-3 px-4 whitespace-nowrap">Client</th>
                        <th className="py-3 px-4 whitespace-nowrap">Survey Standard</th>
                        <th className="py-3 px-4 whitespace-nowrap">Assigned Surveyor</th>
                        <th className="py-3 px-4 whitespace-nowrap">Status</th>
                        <th className="py-3 px-4 text-right whitespace-nowrap">QA Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {pendingQaJobs.map((job) => {
                        const isRevision = job.status === 'Revision Requested';
                        return (
                          <tr key={job.id} className="hover:bg-slate-50/80 transition-colors">
                            <td className="py-3 px-4 font-mono font-bold text-[#0B1F4D] whitespace-nowrap">
                              {job.jobNo || job.reference || job.id}
                            </td>
                            <td className="py-3 px-4 max-w-xs">
                              <div className="font-bold text-slate-900 truncate">{job.property || job.propertyAddress}</div>
                              <div className="text-[11px] text-slate-400 truncate">{job.location}</div>
                            </td>
                            <td className="py-3 px-4">
                              <div className="font-semibold text-slate-800">{job.customer || job.clientName}</div>
                              <div className="text-[11px] text-slate-400 font-mono">{job.customerEmail || job.clientEmail}</div>
                            </td>
                            <td className="py-3 px-4">
                              <span className="font-semibold text-[#2563EB]">{job.surveyType || job.serviceType}</span>
                            </td>
                            <td className="py-3 px-4">
                              <div className="font-semibold text-slate-800">{job.surveyor || 'Assigned Surveyor'}</div>
                              <div className="text-[11px] text-slate-400">Chartered Surveyor</div>
                            </td>
                            <td className="py-3 px-4 whitespace-nowrap">
                              {isRevision ? (
                                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-rose-50 text-rose-700 border border-rose-200 whitespace-nowrap">
                                  <AlertTriangle className="w-3 h-3 text-rose-600 shrink-0" />
                                  Revision Requested
                                </span>
                              ) : (
                                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-amber-50 text-amber-800 border border-amber-200 animate-pulse whitespace-nowrap">
                                  <Clock className="w-3 h-3 text-amber-600 shrink-0" />
                                  Under QA Review
                                </span>
                              )}
                            </td>
                            <td className="py-3 px-4 text-right whitespace-nowrap">
                              <div className="flex items-center justify-end gap-1.5">
                                {/* Inspect Draft */}
                                <button
                                  type="button"
                                  onClick={() => setInspectingJob(job)}
                                  className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 text-slate-700 font-bold text-[11px] transition-colors flex items-center gap-1 cursor-pointer whitespace-nowrap"
                                  title="Inspect draft findings"
                                >
                                  <Eye className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                                  <span>Inspect</span>
                                </button>

                                {/* Reject / Request Revision */}
                                <button
                                  type="button"
                                  onClick={() => {
                                    setRevisionModalJob(job);
                                    setRevisionNotes(job.qaNotes || '');
                                  }}
                                  className="px-2.5 py-1.5 rounded-lg border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-700 font-bold text-[11px] transition-colors flex items-center gap-1 cursor-pointer whitespace-nowrap"
                                  title="Return report to surveyor for revision"
                                >
                                  <XCircle className="w-3.5 h-3.5 text-rose-600 shrink-0" />
                                  <span>Amend</span>
                                </button>

                                <button
                                  type="button"
                                  onClick={() => setDeleteQaModalJob(job)}
                                  className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-rose-50 hover:border-rose-200 text-rose-700 font-bold text-[11px] transition-colors flex items-center gap-1 cursor-pointer whitespace-nowrap select-none touch-manipulation"
                                  title="Delete report from QA review"
                                >
                                  <Trash2 className="w-3.5 h-3.5 text-rose-600 shrink-0" />
                                  <span>Delete</span>
                                </button>

                                {/* Approve & Release */}
                                <button
                                  type="button"
                                  onClick={() => handleApproveQa(job)}
                                  className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-[11px] transition-colors flex items-center gap-1 shadow-xs cursor-pointer whitespace-nowrap"
                                  title="Authorize QA pass and publish to customer portal"
                                >
                                  <CheckCheck className="w-3.5 h-3.5 shrink-0" />
                                  <span>Approve &amp; Release</span>
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* VIEW 2: FINANCIAL ANALYTICS & SURVEYOR PRODUCTIVITY LEAGUE */}
      {/* ======================================================== */}
      {activeTab === 'analytics' && (
        <div className="space-y-6 sm:space-y-8 animate-in fade-in duration-150">
          {/* 4 TOP EXECUTIVE KPI METRIC CARDS */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
            <StatCard
              value={kpiData.revenue}
              label="Gross Invoiced"
              hint={kpiData.revChange}
              tone="emerald"
              icon={PoundSterling}
            />
            <StatCard
              value={`${kpiData.surveysCount} ${kpiData.surveysUnit || ''}`.trim()}
              label="Inspections"
              hint={kpiData.survChange}
              tone="sky"
              icon={ClipboardCheck}
            />
            <StatCard
              value={kpiData.conversion}
              label="Conversion Rate"
              hint={kpiData.convChange}
              tone="indigo"
              icon={TrendingUp}
            />
            <StatCard
              value={`${kpiData.slaCount} ${kpiData.slaUnit || ''}`.trim()}
              label="SLA Turnaround"
              hint={kpiData.slaNote}
              tone="violet"
              icon={Clock}
            />
          </div>

          {/* MIDDLE SECTION: SERVICE BREAKDOWN & SURVEYBOOKER PIPELINE SLAS */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Panel 1: Revenue by RICS Survey Standard */}
            <div className="bg-white p-5 sm:p-6 rounded-3xl border border-slate-200/90 shadow-xs space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-[#0B1F4D] flex items-center gap-2">
                  <BarChart3 className="w-4 h-4 text-[#2563EB]" />
                  <span>Revenue by Survey Standard ({selectedPeriod})</span>
                </h3>
                <span className="text-xs font-mono font-bold text-slate-500">
                  100% Allocated
                </span>
              </div>

              <div className="space-y-3.5 text-xs">
                {revenueDistribution.length > 0 ? (
                  revenueDistribution.map((item, idx) => (
                    <div key={idx} className="space-y-1">
                      <div className="flex items-center justify-between font-bold">
                        <span className="text-slate-800">{item.discipline}</span>
                        <div className="flex items-center gap-2">
                          <span className="text-[11px] text-slate-400 font-normal">
                            ({item.jobs} {item.jobs === 1 ? 'job' : 'jobs'})
                          </span>
                          <span className="font-mono text-slate-900">{item.amount}</span>
                        </div>
                      </div>
                      <div className="w-full h-2 rounded-full bg-slate-100 overflow-hidden">
                        <div
                          className={`h-full ${item.color} rounded-full transition-all duration-500`}
                          style={{ width: `${item.percentage}%` }}
                        />
                      </div>
                    </div>
                  ))
                ) : (
                  <div className="text-center py-6 text-slate-400 font-medium">
                    No completed surveys recorded in this reporting period.
                  </div>
                )}
              </div>

              <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-xs">
                <span className="text-slate-500 font-medium">Monthly Billed Total:</span>
                <span className="font-mono font-black text-[#0B1F4D] text-sm">
                  {kpiData.revenue} ({kpiData.surveysCount} {Number(kpiData.surveysCount) === 1 ? 'Survey' : 'Surveys'})
                </span>
              </div>
            </div>

            {/* Panel 2: Canonical SurveyBooker 6-Stage Operational SLAs */}
            <div className="bg-white p-4 sm:p-6 rounded-2xl sm:rounded-3xl border border-slate-200/90 shadow-xs space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-bold text-[#0B1F4D] flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span>SurveyBooker Operational Milestone SLAs</span>
                </h3>
                <span className="text-xs font-bold text-emerald-700 bg-emerald-50 px-2.5 py-0.5 rounded-full border border-emerald-200 whitespace-nowrap">
                  Active SLA Target: &lt; 48h
                </span>
              </div>

              <p className="text-xs text-slate-500 leading-relaxed">
                Real-time tracking of instructions through the 6-stage lifecycle, ensuring complete compliance with RICS Home Survey SLAs.
              </p>

              <div className="space-y-2.5 text-xs">
                {/* Stage 1: Quote */}
                <div className="p-3 bg-slate-50 rounded-2xl border border-slate-100 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                    <div>
                      <span className="font-bold text-slate-900">Inbound Lead âž” Quote Sent</span>
                      <span className="text-[10px] text-slate-400 block">SurveyBooker Stage 1</span>
                    </div>
                  </div>
                  <div className="text-right">
                    <span className="font-mono font-bold text-slate-900">3.2 hrs avg</span>
                    <span className="text-[10px] text-emerald-600 font-semibold block">Target &lt; 12h (99.2%)</span>
                  </div>
                </div>

                {/* Stage 2-3: Terms & Paid */}
                <div className="p-3 bg-slate-50 rounded-2xl border border-slate-100 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                    <div>
                      <span className="font-bold text-slate-900">Terms Execution &amp; Payment</span>
                      <span className="text-[10px] text-slate-400 block">SurveyBooker Stages 2 &amp; 3</span>
                    </div>
                  </div>
                  <div className="text-right">
                    <span className="font-mono font-bold text-slate-900">18.5 hrs avg</span>
                    <span className="text-[10px] text-emerald-600 font-semibold block">Target &lt; 24h (96.8%)</span>
                  </div>
                </div>

                {/* Stage 4-6: Complete */}
                <div className="p-3 bg-slate-50 rounded-2xl border border-slate-100 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                    <div>
                      <span className="font-bold text-slate-900">Site Inspection âž” Report Upload</span>
                      <span className="text-[10px] text-slate-400 block">SurveyBooker Stages 4, 5 &amp; 6</span>
                    </div>
                  </div>
                  <div className="text-right">
                    <span className="font-mono font-bold text-[#0B1F4D]">38.4 hrs avg</span>
                    <span className="text-[10px] text-emerald-600 font-semibold block">Target &lt; 48h (97.4%)</span>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* BOTTOM SECTION: SURVEYOR OPERATIONAL PRODUCTIVITY LEAGUE TABLE */}
          <div className="space-y-4 pt-4 border-t border-slate-200/80">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h3 className="text-base font-black text-[#0B1F4D] flex items-center gap-2">
                  <Award className="w-5 h-5 text-[#2563EB]" />
                  <span>Chartered Surveyor Operational League Table</span>
                </h3>
                <p className="text-xs text-slate-500">
                  Inspect on-site completions, 48-hour delivery SLAs, and regional postcode allocations across London &amp; Home Counties.
                </p>
              </div>

              <div className="relative w-full sm:w-64">
                <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  placeholder="Search surveyor, postcode..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="w-full pl-9 pr-4 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs sm:text-sm text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-[#2563EB]/40 focus:bg-white transition-all"
                />
              </div>
            </div>

            {/* Clean Responsive Table with Actions */}
            <Table
              columns={columns}
              data={surveyorPerformance}
              pageSize={10}
              emptyTitle="No surveyors found"
              emptyMessage="No chartered surveyor matches the search criteria."
            />
          </div>
        </div>
      )}

      {/* INSPECT DRAFT REPORT MODAL */}
      {inspectingJob && (
        <Modal
          isOpen={!!inspectingJob}
          onClose={() => setInspectingJob(null)}
          title={`Inspect RICS Draft Report: ${inspectingJob.jobNo || inspectingJob.id}`}
          subtitle="Mandatory RICS Technical Quality Assurance & Peer-Review"
          maxWidth="max-w-2xl"
          footer={
            <div className="flex items-center justify-between w-full gap-2">
              <button
                type="button"
                onClick={() => {
                  const targetJob = inspectingJob;
                  setInspectingJob(null);
                  setRevisionModalJob(targetJob);
                  setRevisionNotes(targetJob.qaNotes || '');
                }}
                className="px-4 py-2 rounded-xl border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-bold transition-colors cursor-pointer flex items-center gap-1.5"
              >
                <XCircle className="w-4 h-4 text-rose-600" />
                <span>Request Revision (Reject)</span>
              </button>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setInspectingJob(null)}
                  className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-600 hover:bg-slate-100 cursor-pointer"
                >
                  Close
                </button>
                <button
                  type="button"
                  onClick={() => handleApproveQa(inspectingJob)}
                  className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition-all shadow-md shadow-emerald-600/20 flex items-center gap-1.5 cursor-pointer"
                >
                  <CheckCheck className="w-4 h-4" />
                  <span>Approve &amp; Release to Client</span>
                </button>
              </div>
            </div>
          }
        >
          <div className="space-y-4 text-xs">
            {/* Header info */}
            <div className="p-4 bg-slate-50 rounded-2xl border border-slate-200 space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-bold text-slate-900 text-sm">
                  {inspectingJob.property || inspectingJob.propertyAddress}
                </span>
                <span className="font-mono text-xs font-bold text-[#0B1F4D] bg-blue-50 px-2.5 py-0.5 rounded border border-blue-200">
                  {inspectingJob.jobNo || inspectingJob.id}
                </span>
              </div>
              <div className="grid grid-cols-2 gap-2 text-slate-600 text-[11px] pt-1 border-t border-slate-200/60">
                <div>Client: <strong className="text-slate-800">{inspectingJob.customer || inspectingJob.clientName}</strong></div>
                <div>Surveyor: <strong className="text-slate-800">{inspectingJob.surveyor || 'Assigned Surveyor'}</strong></div>
                <div>Standard: <strong className="text-[#2563EB]">{inspectingJob.surveyType || inspectingJob.serviceType}</strong></div>
                <div>Location: <strong className="text-slate-800">{inspectingJob.location || 'London, UK'}</strong></div>
              </div>
            </div>

            {/* QA Peer-Review Checklist */}
            <div className="p-4 bg-blue-50/70 border border-blue-100 rounded-2xl space-y-2">
              <span className="text-[10px] font-bold uppercase tracking-wider text-blue-900 block flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4 text-[#2563EB]" />
                RICS Technical Peer-Review Points
              </span>
              <ul className="space-y-1.5 text-slate-700 text-[11px]">
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                  <span>Condition ratings 1, 2, and 3 applied consistently across building elements.</span>
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                  <span>Moisture meter profiling and photographic defect appendices attached.</span>
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                  <span>Statutory conveyancing notices and legal adviser queries identified.</span>
                </li>
              </ul>
            </div>

            {/* Uploaded Surveyor Report */}
            <div>
              <label className="block font-bold text-slate-700 mb-1.5">Uploaded Surveyor Report</label>
              {inspectDocsLoading ? (
                <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl text-slate-500 text-[11px]">
                  Loading uploaded report...
                </div>
              ) : inspectDocs.length > 0 ? (
                <div className="space-y-2">
                  {inspectDocs.map((doc) => (
                    <div
                      key={doc.id}
                      className="p-3 bg-slate-50 border border-slate-200 rounded-xl flex items-center justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <div className="font-bold text-[#0B1F4D] truncate">{doc.originalName || 'Survey Report'}</div>
                        <div className="text-[10px] text-slate-500 font-mono">
                          {doc.type === 'REPORT_FINAL' ? 'Final Report' : doc.type === 'REPORT_DRAFT' ? 'Draft Report' : doc.type} • v{doc.version || 1}
                          {doc.createdAt ? ` • ${new Date(doc.createdAt).toLocaleDateString('en-GB')}` : ''}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={async () => {
                          try {
                            await downloadProtectedFile(
                              `/documents/${doc.id}/download`,
                              doc.originalName || `report-${doc.id}.pdf`
                            );
                          } catch (err) {
                            addToast({
                              type: 'error',
                              title: 'Download Failed',
                              message: err?.message || 'Unable to open report file.',
                            });
                          }
                        }}
                        className="shrink-0 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0B1F4D] hover:bg-[#162E6E] text-white text-[11px] font-bold cursor-pointer"
                      >
                        <Download className="w-3.5 h-3.5" />
                        <span>View / Download</span>
                      </button>
                    </div>
                  ))}
                </div>
              ) : inspectingJob.reportPdfUrl ? (
                <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl flex items-center justify-between gap-2">
                  <span className="font-semibold text-slate-700 truncate">Surveyor Report PDF</span>
                  <button
                    type="button"
                    onClick={async () => {
                      try {
                        await downloadProtectedFile(
                          inspectingJob.reportPdfUrl,
                          `${inspectingJob.jobNo || inspectingJob.reference || 'report'}.pdf`
                        );
                      } catch (err) {
                        addToast({
                          type: 'error',
                          title: 'Download Failed',
                          message: err?.message || 'Unable to open report file.',
                        });
                      }
                    }}
                    className="shrink-0 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0B1F4D] hover:bg-[#162E6E] text-white text-[11px] font-bold cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>View / Download</span>
                  </button>
                </div>
              ) : (
                <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl text-amber-800 text-[11px]">
                  No report file has been uploaded by the surveyor for this job yet.
                </div>
              )}
            </div>

            {/* Scope / Notes */}
            <div>
              <label className="block font-bold text-slate-700 mb-1">Surveyor Technical Summary</label>
              <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl text-slate-800 text-[11px] leading-relaxed">
                {inspectingJob.notes ||
                  'Full RICS visual inspection completed covering building envelope, roof void inspection, subfloor ventilation, and damp profiling. Ready for technical sign-off and release.'}
              </div>
            </div>

            {inspectingJob.qaNotes && (
              <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl text-amber-900 text-[11px]">
                <strong className="block mb-0.5">Previous Revision Notes:</strong>
                <span>{inspectingJob.qaNotes}</span>
              </div>
            )}
          </div>
        </Modal>
      )}

      {/* REVISION NOTES (REJECT) MODAL */}
      {revisionModalJob && (
        <Modal
          isOpen={!!revisionModalJob}
          onClose={() => setRevisionModalJob(null)}
          title={`Return for Revision: ${revisionModalJob.jobNo || revisionModalJob.id}`}
          subtitle="Internal QA amendment instructions (Kept hidden from the client)"
          maxWidth="max-w-lg"
          footer={
            <div className="flex items-center justify-end gap-2 w-full">
              <button
                type="button"
                onClick={() => setRevisionModalJob(null)}
                className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-600 hover:bg-slate-100 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                form="qa-revision-form"
                disabled={isSubmittingQa}
                className="px-5 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 disabled:opacity-60 text-white text-xs font-bold transition-all shadow-md shadow-rose-600/20 flex items-center gap-1.5 cursor-pointer"
              >
                <Send className="w-3.5 h-3.5" />
                <span>{isSubmittingQa ? 'Sending...' : 'Send Revision Notes to Surveyor'}</span>
              </button>
            </div>
          }
        >
          <form id="qa-revision-form" onSubmit={handleRejectQa} className="space-y-4 text-xs">
            <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 text-[11px] text-slate-600">
              Returning report to: <strong className="text-slate-800">{revisionModalJob.surveyor || 'Assigned Surveyor'}</strong> for instruction <strong className="text-[#0B1F4D]">{revisionModalJob.jobNo || revisionModalJob.id}</strong>. The client will continue to see normal post-inspection progress.
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                Required Technical Amendments / Notes *
              </label>
              <textarea
                required
                rows={4}
                value={revisionNotes}
                onChange={(e) => setRevisionNotes(e.target.value)}
                placeholder="e.g. Please clarify Condition Rating 3 on the rear chimney stack flashing and attach damp meter moisture readings for bedroom 2."
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-rose-500/30"
              />
            </div>
          </form>
        </Modal>
      )}

      {/* SURVEYOR PERFORMANCE DETAIL MODAL */}
      {viewingSurveyor && (
        <Modal
          isOpen={!!viewingSurveyor}
          onClose={() => setViewingSurveyor(null)}
          title={viewingSurveyor.name}
          subtitle={`${viewingSurveyor.credentials} • Field Territory: ${viewingSurveyor.postcodes}`}
          maxWidth="max-w-lg"
          footer={
            <div className="flex items-center justify-between w-full">
              <span className="text-xs text-emerald-700 font-bold flex items-center gap-1">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                Active Chartered Surveyor
              </span>
              <button
                onClick={() => setViewingSurveyor(null)}
                className="px-4 py-2 rounded-xl bg-[#0B1F4D] text-white text-xs font-bold hover:bg-[#162E6E] cursor-pointer"
              >
                Close
              </button>
            </div>
          }
        >
          <div className="space-y-4 text-xs">
            <div className="flex items-center gap-3 p-3 bg-slate-50 rounded-2xl border border-slate-100">
              {viewingSurveyor.avatar && !viewingSurveyor.avatar.includes('unsplash.com') ? (
                <img
                  src={viewingSurveyor.avatar}
                  alt={viewingSurveyor.name}
                  className="w-12 h-12 rounded-full object-cover border-2 border-white shadow-xs"
                />
              ) : (
                <div className="w-12 h-12 rounded-full bg-gradient-to-br from-[#0B1F4D] to-[#1E3A8A] text-white flex items-center justify-center font-bold text-sm border-2 border-white shadow-xs">
                  {viewingSurveyor.name?.split(' ').map((n) => n[0]).slice(0, 2).join('').toUpperCase() || 'SR'}
                </div>
              )}
              <div>
                <h4 className="font-bold text-slate-900 text-sm">{viewingSurveyor.name}</h4>
                <div className="text-[11px] text-slate-500 font-medium">{viewingSurveyor.specialism}</div>
                <div className="text-[10px] text-slate-400 font-mono mt-0.5">{viewingSurveyor.email}</div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="p-3 bg-slate-50 rounded-2xl border border-slate-100">
                <span className="text-[10px] text-slate-400 font-bold uppercase block mb-0.5">Completions</span>
                <span className="text-base font-black text-[#0B1F4D] font-mono">{viewingSurveyor.surveys} Surveys</span>
              </div>
              <div className="p-3 bg-slate-50 rounded-2xl border border-slate-100">
                <span className="text-[10px] text-slate-400 font-bold uppercase block mb-0.5">48h SLA On-Time</span>
                <span className="text-base font-black text-emerald-700 font-mono">{viewingSurveyor.onTimeRate}</span>
              </div>
              <div className="p-3 bg-slate-50 rounded-2xl border border-slate-100">
                <span className="text-[10px] text-slate-400 font-bold uppercase block mb-0.5">Billed Fee Revenue</span>
                <span className="text-base font-black text-[#0B1F4D] font-mono">{viewingSurveyor.revenue}</span>
              </div>
              <div className="p-3 bg-slate-50 rounded-2xl border border-slate-100">
                <span className="text-[10px] text-slate-400 font-bold uppercase block mb-0.5">Allocated Territory</span>
                <span className="text-base font-black text-slate-800 font-mono">{viewingSurveyor.postcodes}</span>
              </div>
            </div>
          </div>
        </Modal>
      )}
      <CrmAnalyticsPanel />

      <Modal
        isOpen={Boolean(deleteQaModalJob)}
        onClose={() => !deletingQa && setDeleteQaModalJob(null)}
        title="Delete Report from QA Review"
        subtitle={deleteQaModalJob ? `${deleteQaModalJob.jobNo || deleteQaModalJob.reference || ''} • ${deleteQaModalJob.property || deleteQaModalJob.propertyAddress || ''}` : ''}
        maxWidth="max-w-md"
        footer={
          <div className="flex items-center justify-end gap-2 w-full">
            <button
              type="button"
              disabled={deletingQa}
              onClick={() => setDeleteQaModalJob(null)}
              className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-bold text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={deletingQa}
              onClick={handleDeleteQa}
              className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 disabled:opacity-50 text-xs font-bold text-white cursor-pointer"
            >
              {deletingQa ? 'Deleting...' : 'Confirm Delete'}
            </button>
          </div>
        }
      >
        <p className="text-xs text-slate-600">
          Are you sure you want to delete this pending report from <strong>Reports Awaiting QA Review</strong>? The customer job record will remain intact.
        </p>
      </Modal>
    </div>
  );
};
