import React from 'react';
import { useNavigate } from 'react-router-dom';
import {
  FileText,
  Send,
  Calendar,
  CheckCircle2,
  Upload,
  CalendarDays,
  ChevronRight,
  Layers,
  Sparkles,
  Clock,
  ArrowRight,
  ExternalLink
} from 'lucide-react';
import { useJobs } from '../../data/jobs';
import { useLeads } from '../../data/leads';
import { useTerms } from '../../data/terms';

export const SurveyBookerWorkflowBuckets = ({
  activeFilter,
  onSelectFilter,
  backendBuckets = null,
  jobs: propsJobs,
  leads: propsLeads,
}) => {
  const navigate = useNavigate();
  const { jobs: hookJobs } = useJobs();
  const { leads: hookLeads } = useLeads();
  const { agreements } = useTerms();

  const jobs = Array.isArray(propsJobs) ? propsJobs : hookJobs;
  const leads = Array.isArray(propsLeads) ? propsLeads : hookLeads;

  // Helper to extract count from backendBuckets if present
  const getBackendCount = (bucketId) => {
    if (!Array.isArray(backendBuckets)) return null;
    const b = backendBuckets.find((item) => item.id === bucketId);
    return b ? b.count : null;
  };

  // 1. All records: matches /admin/jobs (All Survey Jobs)
  const allRecords = jobs.length;

  // 2. Quotes to submit: strictly matches /admin/leads?filter=New (New / Inbound Leads)
  const newLeadsCount = leads.filter((l) => {
    const s = String(l.status || '').toLowerCase();
    return s === 'new' || s === 'contacted' || s === 'qualified';
  }).length;
  const bQuotes = getBackendCount('quotes_to_submit');
  const quotesToSubmit = newLeadsCount > 0 ? newLeadsCount : (bQuotes !== null ? bQuotes : 0);

  // 3. Terms to send: strictly matches /admin/terms?filter=Pending (Pending Agreements in Terms & Documents)
  const pendingAgreementsCount = agreements.filter((a) => {
    const s = String(a.status || '').toLowerCase();
    return s === 'pending';
  }).length;
  const termsToSend = pendingAgreementsCount;

  // 4. Jobs to book: strictly matches ready-to-book condition (terms signed + invoice paid + not yet booked)
  const bJobsToBook = getBackendCount('jobs_to_book');
  const readyToBookCount = jobs.filter(
    (j) => j.canBook && j.termsStatus === 'Signed' && j.paymentStatus === 'Paid' && j.status !== 'Scheduled' && j.status !== 'Completed'
  ).length;
  const jobsToBook = bJobsToBook !== null ? bJobsToBook : readyToBookCount;
  const remindersSentCount = jobs.filter((j) => (j.bookingReminderCount || 0) > 0).length;

  // 5. Appointments: strictly matches /admin/jobs?filter=Scheduled (Appointments / Booked tab)
  const appointments = jobs.filter((j) => {
    const s = String(j?.status || '').toLowerCase();
    return s === 'scheduled' || s === 'booked';
  }).length;

  // 6. Reports to upload: strictly matches /admin/jobs?filter=In Progress (Preparing Report & QA Review)
  const reportsToUpload = jobs.filter((j) => {
    const s = String(j?.status || '').toLowerCase();
    return s === 'in progress' || s === 'preparing report' || s === 'qa review' || s === 'qa_review';
  }).length;

  const buckets = [
    {
      id: 'all',
      title: 'All records',
      count: allRecords,
      badgeNote: `${allRecords} ${allRecords === 1 ? 'Job' : 'Jobs'} active`,
      icon: Layers,
      color: 'bg-slate-50 text-slate-700 border-slate-200',
      activeColor: 'bg-[#0B1F4D] text-white border-[#0B1F4D]',
      targetRoute: '/admin/jobs',
      desc: 'All active instructions & archive',
    },
    {
      id: 'quotes-to-submit',
      title: 'Quotes to submit',
      count: quotesToSubmit,
      badgeNote: quotesToSubmit > 0 ? 'Action required' : 'All clear',
      icon: FileText,
      color: 'bg-blue-50/70 text-blue-700 border-blue-200/80',
      activeColor: 'bg-blue-600 text-white border-blue-600',
      targetRoute: '/admin/leads?filter=New',
      desc: 'Inbound LSD & direct quote requests',
    },
    {
      id: 'terms-to-send',
      title: 'Terms to send',
      count: termsToSend,
      badgeNote: termsToSend > 0 ? 'Contracts pending' : 'All sent',
      icon: Send,
      color: 'bg-indigo-50/70 text-indigo-700 border-indigo-200/80',
      activeColor: 'bg-indigo-600 text-white border-indigo-600',
      targetRoute: '/admin/terms?filter=Pending',
      desc: 'Accepted proposals awaiting agreement dispatch',
    },
    {
      id: 'jobs-to-book',
      title: 'Jobs to book',
      count: jobsToBook,
      badgeNote: remindersSentCount > 0 ? `${remindersSentCount} Chased (1/2)` : (jobsToBook > 0 ? 'Awaiting Booking' : 'All booked'),
      icon: Calendar,
      color: 'bg-amber-50/70 text-amber-700 border-amber-200/80',
      activeColor: 'bg-amber-600 text-white border-amber-600',
      targetRoute: '/admin/jobs?filter=Action Required',
      desc: 'Proposals awaiting booking & payment',
    },
    {
      id: 'appointments',
      title: 'Appointments',
      count: appointments,
      badgeNote: appointments > 0 ? 'Confirmed inspections' : 'None scheduled',
      icon: CalendarDays,
      color: 'bg-emerald-50/70 text-emerald-700 border-emerald-200/80',
      activeColor: 'bg-emerald-600 text-white border-emerald-600',
      targetRoute: '/admin/jobs?filter=Scheduled',
      desc: 'Scheduled on-site surveyor attendances',
    },
    {
      id: 'reports-to-upload',
      title: 'Reports to upload',
      count: reportsToUpload,
      badgeNote: reportsToUpload > 0 ? 'Awaiting report' : 'Up to date',
      icon: Upload,
      color: 'bg-rose-50/70 text-rose-700 border-rose-200/80',
      activeColor: 'bg-rose-600 text-white border-rose-600',
      targetRoute: '/admin/jobs?filter=In Progress',
      desc: 'Surveys inspected awaiting final PDF release',
    },
  ];

  const handleClick = (bucket, e) => {
    if (e?.target?.closest('.open-full-menu-btn')) {
      if (bucket.targetRoute) {
        navigate(bucket.targetRoute);
      }
      return;
    }
    if (onSelectFilter) {
      onSelectFilter(bucket.id);
    }
  };

  return (
    <div className="space-y-3">
      {/* SurveyBooker Header Strip */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white px-5 py-4 rounded-2xl border border-slate-200/90 shadow-xs">
        <div>
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold uppercase tracking-wider px-2 py-0.5 rounded-md bg-[#0B1F4D] text-white">
              SurveyBooker Workflow
            </span>
            <span className="text-xs text-slate-400 font-medium">NJS Property Group Operations</span>
          </div>
          <h3 className="text-base font-extrabold text-[#0B1F4D] mt-1">
            Priority Action Buckets &bull; Live Queue
          </h3>
        </div>

        <button
          onClick={() => navigate('/admin/calendar')}
          className="inline-flex items-center gap-2 px-3.5 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold rounded-xl transition-colors cursor-pointer self-start sm:self-auto"
        >
          <CalendarDays className="w-4 h-4 text-[#0B1F4D]" />
          <span>Open Calendar &amp; Tasks</span>
          <ChevronRight className="w-3.5 h-3.5 ml-0.5" />
        </button>
      </div>

      {/* 6 Action Buckets Grid (Matching Video 1) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
        {buckets.map((b) => {
          const Icon = b.icon;
          const isSelected = activeFilter === b.id;

          return (
            <div
              key={b.id}
              onClick={() => handleClick(b)}
              className={`p-4 rounded-2xl border transition-all cursor-pointer flex items-center justify-between group ${
                isSelected
                  ? b.activeColor + ' shadow-md scale-[1.01]'
                  : 'bg-white hover:bg-slate-50/80 border-slate-200/90 shadow-xs hover:border-slate-300'
              }`}
            >
              <div className="flex items-center gap-3.5 min-w-0">
                <div
                  className={`p-2.5 rounded-xl border shrink-0 transition-colors ${
                    isSelected ? 'bg-white/20 text-white border-white/30' : b.color
                  }`}
                >
                  <Icon className="w-5 h-5" />
                </div>

                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span
                      className={`text-sm font-black tracking-tight truncate ${
                        isSelected ? 'text-white' : 'text-slate-900 group-hover:text-[#0B1F4D]'
                      }`}
                    >
                      {b.title}
                    </span>
                    <span
                      className={`text-xs font-black px-2 py-0.5 rounded-full ${
                        isSelected
                          ? 'bg-white text-[#0B1F4D]'
                          : 'bg-slate-100 text-slate-700 border border-slate-200'
                      }`}
                    >
                      {b.count}
                    </span>
                  </div>
                  <p
                    className={`text-[11px] truncate mt-0.5 ${
                      isSelected ? 'text-white/80' : 'text-slate-500'
                    }`}
                  >
                    {b.desc}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1.5 shrink-0 ml-2">
                {b.targetRoute && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      navigate(b.targetRoute);
                    }}
                    title={`Open full dedicated page for ${b.title}`}
                    className={`open-full-menu-btn p-1.5 rounded-lg text-xs font-semibold flex items-center transition-colors cursor-pointer ${
                      isSelected
                        ? 'bg-white/20 text-white hover:bg-white/30'
                        : 'text-slate-400 hover:text-blue-600 hover:bg-slate-100'
                    }`}
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                  </button>
                )}
                <ChevronRight
                  className={`w-4 h-4 shrink-0 transition-transform group-hover:translate-x-0.5 ${
                    isSelected ? 'text-white' : 'text-slate-400'
                  }`}
                />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

