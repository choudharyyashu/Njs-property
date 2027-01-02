import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { triggerLiveRefresh } from '../../hooks/useLiveRefresh';

const maskSurveyorRef = (ref) => {
  const raw = String(ref || '').trim();
  if (!raw) return 'JOB';
  return raw
    .replace(/^SB-/i, 'JOB-')
    .replace(/^JOB-(?:LSD|SB|WEB|WEBSITE|DIRECT|REFERRAL|PARTNER|PARTNER_AGENCY|GOOGLE|GOOGLE_ADS|EXPERT_WITNESS)-/i, 'JOB-');
};
import {
  Calendar as CalendarIcon,
  Clock,
  Briefcase,
  MapPin,
  UploadCloud,
  FileText,
  CheckCircle2,
  AlertTriangle,
  Download,
  Key,
  Phone,
  ShieldCheck,
  ChevronLeft,
  ChevronRight,
  Filter,
  Check,
  Plus,
  Camera,
  WifiOff,
  Navigation,
  Trash2,
  AlertCircle,
  Sparkles,
  Eye,
  ExternalLink,
  User,
  Smartphone,
} from 'lucide-react';
import { PageHeader } from '../../components/PageHeader';
import { useToast } from '../../components/ToastContext';
import { Modal } from '../../components/common/Modal';
import { useAuth } from '../../auth/AuthContext';
import { useJobs, isJobForSurveyor, normalizeToUKDate } from '../../data/jobs';
import { api } from '../../api/apiClient';
import {
  surveyorCalendarApi,
  surveyorJobsApi,
  surveyorSiteVisitsApi,
  surveyorUploadReportsApi,
  surveyorAvailabilityApi,
} from '../../api/surveyorApi';
import { dispatchPostInspectionUpdate } from '../../services/autoQuoteService';
import { emitNotification } from '../../utils/notificationService';
import { SurveyorCalendarSyncModal } from '../../components/surveyor/SurveyorCalendarSyncModal';
import {
  generateGoogleCalendarUrl,
  generateJobIcsContent,
  downloadIcsFile,
} from '../../utils/calendarSync';

// ==========================================
// 1. SURVEYOR CALENDAR PAGE (Dynamic Date Fix for Point 8)
// ==========================================
export const SurveyorCalendarPage = () => {
  const navigate = useNavigate();
  const { addToast } = useToast();
  const { user } = useAuth();
  const { jobs, updateJob } = useJobs();

  const [myWindows, setMyWindows] = useState([]);
  const [myTimeOffs, setMyTimeOffs] = useState([]);

  // Fetch surveyor calendar API & availability/time-off schedule
  useEffect(() => {
    surveyorCalendarApi.getCalendar().catch((err) => { console.warn('Surveyor API fetch note:', err); });
    surveyorAvailabilityApi.getScheduleConfig()
      .then((res) => {
        const data = res?.data?.data || res?.data || res || {};
        setMyWindows(Array.isArray(data.windows) ? data.windows : []);
        setMyTimeOffs(Array.isArray(data.timeOffs) ? data.timeOffs : []);
      })
      .catch(() => { });
  }, []);

  const isAdminView = user?.role === 'super_admin' || user?.role === 'admin' || user?.email === 'admin@demo.com';
  const myJobs = jobs.filter((j) => isJobForSurveyor(j, user));

  const isAptInspected = (apt) => {
    return (
      apt?.status === 'Inspected' ||
      apt?.status === 'Drafting' ||
      apt?.status === 'QA_Review' ||
      apt?.status === 'Completed' ||
      apt?.stage === 'INSPECTED' ||
      apt?.stage === 'DRAFTING' ||
      apt?.stage === 'QA_REVIEW' ||
      apt?.stage === 'COMPLETE' ||
      apt?.timelineStep >= 7
    );
  };

  const handleCompleteAppointment = async (aptId) => {
    const apt = myJobs.find((j) => j.id === aptId || j.jobNo === aptId);
    const targetEmail = (apt?.customerEmail || '').toLowerCase().trim();
    const customerName = apt?.customer || 'Valued Client';
    const propertyAddr = apt?.property || 'Subject Property, UK';
    const currentSurveyor = user?.name || apt?.surveyor || 'Surveyor';
    const jobRef = apt?.jobNo || apt?.id || aptId;

    if (updateJob) {
      updateJob(aptId, {
        status: 'Inspected',
        timelineStep: 7,
        stage: 'INSPECTED',
        customerEmail: targetEmail,
        activityLog: [
          {
            id: Date.now(),
            time: `${new Date().toLocaleDateString('en-GB')}, ${new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}`,
            text: `Physical on-site inspection completed by Surveyor ${currentSurveyor}. Status moved to Inspected / Preparing Report.`,
          },
          ...(apt?.activityLog || []),
        ],
      });
    }

    // 1. Dispatch Customer In-App Notification
    emitNotification({
      role: 'CUSTOMER',
      userId: apt?.clientId || apt?.userId,
      recipientEmail: targetEmail,
      jobId: apt?.dbId || apt?.id || aptId,
      jobRef,
      title: 'ðŸ” Site Inspection Completed',
      desc: `Surveyor ${currentSurveyor} completed the physical site inspection for ${propertyAddr}. Your technical survey report is now being drafted.`,
      type: 'booking',
      link: '/customer/track-my-survey',
    }).catch((err) => { console.warn('Surveyor action sync note:', err); });

    // 2. Dispatch Admin In-App Notification
    emitNotification({
      role: 'ADMIN',
      title: `Inspection Completed — ${jobRef}`,
      desc: `Surveyor ${currentSurveyor} completed on-site inspection for ${propertyAddr}. Job moved to drafting & QA stage.`,
      type: 'booking',
      link: `/admin/jobs/${apt?.id || aptId}`,
    }).catch((err) => { console.warn('Surveyor action sync note:', err); });

    // 3. Dispatch Surveyor In-App Notification
    emitNotification({
      role: 'SURVEYOR',
      userId: user?.id || user?.surveyorId,
      title: `Site Inspection Concluded — ${propertyAddr}`,
      desc: `Inspection completed for ${propertyAddr}. Job moved to report drafting.`,
      type: 'booking',
      link: '/surveyor/my-calendar',
    }).catch((err) => { console.warn('Surveyor action sync note:', err); });

    // 3. Dispatch Automated Customer Email
    dispatchPostInspectionUpdate({
      ...apt,
      surveyor: currentSurveyor,
      customerEmail: targetEmail,
      customer: customerName,
      property: propertyAddr,
      jobNo: jobRef,
    }).catch((err) => { console.warn('Surveyor action sync note:', err); });

    // 4. Sync backend stage
    api.patch(`/survey-jobs/${apt?.dbId || apt?.id || aptId}/stage`, {
      newStage: 'INSPECTED',
      reason: `Surveyor ${currentSurveyor} completed site visit.`,
    }).catch((err) => { console.warn('Surveyor action sync note:', err); });

    window.dispatchEvent(new Event('propertygroup_jobs_updated'));
    window.dispatchEvent(new Event('storage'));

    addToast({
      type: 'success',
      title: 'Site Visit Concluded & Inspected',
      message: `On-site physical inspection logged as completed. Notifications & update email dispatched to Customer (${targetEmail || 'Client'}) and Admin desk.`,
    });
  };

  const today = useMemo(() => new Date(), []);
  const formatDay = (d) => d.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' });

  const getTodayFormatted = () => {
    const t = new Date();
    return `${String(t.getDate()).padStart(2, '0')}/${String(t.getMonth() + 1).padStart(2, '0')}/${t.getFullYear()}`;
  };

  const appointments = useMemo(() => {
    return myJobs
      .filter((j) => j && j.status !== 'Completed')
      .map((j) => {
        const d = normalizeToUKDate(j.date || j.inspectionDate);
        return {
          id: j.id,
          jobNo: j.jobNo || j.id,
          date: d,
          time: j.timeSlot || j.inspectionTime || '10:00 - 13:00',
          property: j.property || j.propertyAddress || 'Subject Property',
          location: j.location || j.postcode || 'London',
          customer: j.customer || j.clientName || 'Valued Client',
          customerPhone: j.customerPhone || j.clientPhone || '',
          customerEmail: j.customerEmail || j.clientEmail || '',
          type: j.surveyType || 'RICS Level 2 Home Survey',
          access: j.accessInstructions || j.keyCollectionDetails || j.accessNotes || j.propertyDetails?.accessDetails || 'No access details recorded',
          concerns: j.specialInstructions || j.clientAccessNote || j.accessInstructions || '',
          status: j.status || 'Scheduled',
          countdown: j.countdown || '',
          reportDueDateYmd:
            j.reportDueDateYmd ||
            (j.reportDueDate ? new Date(j.reportDueDate).toLocaleDateString('en-CA', { timeZone: 'Europe/London' }) : null),
          surveyor: j.surveyor || user?.name || 'test surveyor',
        };
      });
  }, [myJobs, user]);

  const [weekOffset, setWeekOffset] = useState(0);
  const [selectedDateFormatted, setSelectedDateFormatted] = useState(getTodayFormatted);
  const [isSyncModalOpen, setIsSyncModalOpen] = useState(false);
  const [calendarView, setCalendarView] = useState('list');
  const [monthOffset, setMonthOffset] = useState(0);

  const monthData = useMemo(() => {
    const base = new Date();
    const firstOfMonth = new Date(base.getFullYear(), base.getMonth() + monthOffset, 1);
    const year = firstOfMonth.getFullYear();
    const month = firstOfMonth.getMonth();
    const monthLabel = firstOfMonth.toLocaleDateString('en-GB', { month: 'long', year: 'numeric' });
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const startWeekday = (firstOfMonth.getDay() + 6) % 7; // Mon=0 .. Sun=6
    const cells = [];
    for (let i = 0; i < startWeekday; i++) cells.push(null);
    for (let day = 1; day <= daysInMonth; day++) {
      const dd = String(day).padStart(2, '0');
      const mm = String(month + 1).padStart(2, '0');
      const dateFormatted = `${dd}/${mm}/${year}`;
      const dayApts = appointments.filter((a) => a.date === dateFormatted);
      cells.push({ day, dateFormatted, appointments: dayApts });
    }
    return { monthLabel, cells };
  }, [monthOffset, appointments]);

  // Compute 7 days of the currently viewed week
  const dynamicDays = useMemo(() => {
    const base = new Date();
    const currentDay = base.getDay(); // 0 is Sunday, 1 is Monday
    const diffToMonday = currentDay === 0 ? -6 : 1 - currentDay;
    const monday = new Date(base);
    monday.setDate(base.getDate() + diffToMonday + weekOffset * 7);

    const days = [];
    for (let i = 0; i < 7; i++) {
      const d = new Date(monday);
      d.setDate(monday.getDate() + i);
      const formatted = `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}/${d.getFullYear()}`;
      const isToday = d.toDateString() === base.toDateString();
      const count = appointments.filter((apt) => apt.date === formatted).length;
      days.push({
        label: isToday ? `Today (${formatDay(d)})` : formatDay(d),
        dateFormatted: formatted,
        dateObj: d,
        isToday,
        appointments: count,
      });
    }
    return days;
  }, [weekOffset, appointments]);

  // Appointments on the actively selected day tab
  const dayAppointments = useMemo(() => {
    return appointments.filter((apt) => apt.date === selectedDateFormatted);
  }, [appointments, selectedDateFormatted]);

  const selectedDayObj = dynamicDays.find((d) => d.dateFormatted === selectedDateFormatted);
  const selectedDayLabel = selectedDayObj ? selectedDayObj.label : selectedDateFormatted;

  const selectedDayIso = useMemo(() => {
    const [dd, mm, yyyy] = String(selectedDateFormatted || '').split('/');
    return dd && mm && yyyy ? `${yyyy}-${mm}-${dd}` : '';
  }, [selectedDateFormatted]);

  const selectedDayTimeOffs = useMemo(() => {
    if (!selectedDayIso) return [];
    return myTimeOffs.filter((t) => {
      const f = String(t.from || '').slice(0, 10);
      const to = String(t.to || '').slice(0, 10);
      return f && to && f <= selectedDayIso && to >= selectedDayIso;
    });
  }, [myTimeOffs, selectedDayIso]);

  const selectedDayWindows = useMemo(() => {
    if (!selectedDayIso) return [];
    const wd = new Date(`${selectedDayIso}T12:00:00Z`).getUTCDay();
    return myWindows.filter((w) => {
      if (w.specificDate) return String(w.specificDate).slice(0, 10) === selectedDayIso;
      return Number(w.weekday) === wd;
    });
  }, [myWindows, selectedDayIso]);

  const selectedDayReportDues = useMemo(() => {
    return myJobs.filter((j) => {
      if (!j || j.status === 'Completed' || !j.reportDueDate) return false;
      return normalizeToUKDate(j.reportDueDate) === selectedDateFormatted;
    });
  }, [myJobs, selectedDateFormatted]);

  const handleJumpToAppointmentDate = (aptDate) => {
    if (!aptDate) return;
    const parts = aptDate.split('/');
    if (parts.length === 3) {
      const aptYear = parseInt(parts[2], 10);
      const aptMonth = parseInt(parts[1], 10) - 1;
      const aptDay = parseInt(parts[0], 10);
      const aptD = new Date(aptYear, aptMonth, aptDay);
      const now = new Date();
      // calculate week diff
      const currentDay = now.getDay();
      const diffToMonday = currentDay === 0 ? -6 : 1 - currentDay;
      const thisMonday = new Date(now);
      thisMonday.setDate(now.getDate() + diffToMonday);
      thisMonday.setHours(0, 0, 0, 0);

      const diffDays = Math.floor((aptD - thisMonday) / (24 * 60 * 60 * 1000));
      const targetWeekOffset = Math.floor(diffDays / 7);
      setWeekOffset(targetWeekOffset);
      setSelectedDateFormatted(aptDate);
    }
  };

  return (
    <div className="space-y-6 max-w-5xl mx-auto pb-12">
      <PageHeader
        title="My Field Calendar & Diary"
        subtitle="Manage daily inspection appointments, property locations, and key access collection notes."
        breadcrumb={['Surveyor', 'My Diary / Calendar']}
        actionLabel="Upload Report"
        actionIcon={UploadCloud}
        onAction={() => navigate('/surveyor/upload-reports')}
      />

      {/* Admin Central Operations Notice if viewed by Admin */}
      {isAdminView && (
        <div className="bg-amber-50/90 border border-amber-300 rounded-2xl p-3.5 flex items-center justify-between gap-3 text-xs text-amber-900 shadow-2xs">
          <div className="flex items-center gap-2">
            <User className="w-4 h-4 text-amber-700 shrink-0" />
            <span className="font-semibold">
              <strong>Central Operations Admin View:</strong> Showing all platform surveyor allocations, field appointments, and RICS diaries.
            </span>
          </div>
          <span className="px-2 py-0.5 bg-amber-200/80 text-amber-900 rounded-lg text-[11px] font-bold shrink-0">
            {appointments.length} Total Platform Inspections
          </span>
        </div>
      )}

      {/* Surveyor Privacy Lockdown Banner */}
      <div className="bg-blue-50/80 border border-blue-200/90 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
        <div className="flex items-start sm:items-center gap-2.5">
          <ShieldCheck className="w-5 h-5 text-blue-700 shrink-0 mt-0.5 sm:mt-0" />
          <div className="space-y-0.5">
            <span className="font-bold text-[#0B1F4D] block">
              Surveyor Privacy Shield Active (Restricted View)
            </span>
            <p className="text-slate-600">
              Only inspection time slots, property addresses, and key access notes are shown. Company billing, client quotations, payment settlement, and signed terms are restricted to central management.
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setIsSyncModalOpen(true)}
            className="px-3.5 py-2 bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-600 hover:to-amber-700 text-white rounded-xl text-xs font-extrabold flex items-center gap-1.5 transition-all cursor-pointer shadow-xs hover:scale-[1.02]"
          >
            <Smartphone className="w-4 h-4 text-white" />
            <span>Sync Mobile Diary</span>
          </button>
          <button
            onClick={() => navigate('/surveyor/upload-reports')}
            className="px-3.5 py-2 bg-[#0B1F4D] text-white rounded-xl text-xs font-bold hover:bg-[#162E6E] flex items-center gap-1.5 transition-colors cursor-pointer shadow-xs"
          >
            <UploadCloud className="w-3.5 h-3.5" />
            <span>Upload Report PDF</span>
          </button>
        </div>
      </div>

      {/* Calendar View Switcher (List / Week / Month) */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex items-center gap-1 p-1 bg-white border border-slate-200 rounded-2xl shadow-2xs">
          {[
            { id: 'list', label: 'List View' },
            { id: 'week', label: 'Week View' },
            { id: 'month', label: 'Month View' },
          ].map((v) => (
            <button
              key={v.id}
              type="button"
              onClick={() => setCalendarView(v.id)}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${calendarView === v.id
                  ? 'bg-[#0B1F4D] text-white shadow-xs'
                  : 'text-slate-600 hover:bg-slate-50'
                }`}
            >
              {v.label}
            </button>
          ))}
        </div>
        {appointments.length > 0 && (
          <span className="text-xs font-mono font-bold text-[#2563EB] bg-blue-50 px-3 py-1.5 rounded-xl">
            {appointments.length} Total Allocated
          </span>
        )}
      </div>

      {calendarView === 'month' && (
        <div className="bg-white p-4 sm:p-5 rounded-3xl border border-slate-200/90 shadow-xs space-y-4">
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => setMonthOffset((m) => m - 1)}
              className="px-3 py-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-bold text-slate-700 cursor-pointer flex items-center gap-1"
            >
              <ChevronLeft className="w-4 h-4" /> Prev Month
            </button>
            <h3 className="text-sm sm:text-base font-black text-[#0B1F4D]">{monthData.monthLabel}</h3>
            <button
              type="button"
              onClick={() => setMonthOffset((m) => m + 1)}
              className="px-3 py-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-bold text-slate-700 cursor-pointer flex items-center gap-1"
            >
              Next Month <ChevronRight className="w-4 h-4" />
            </button>
          </div>
          <div className="grid grid-cols-7 gap-1.5 text-center text-[11px] font-bold text-slate-500">
            {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((wd) => (
              <div key={wd} className="py-1">{wd}</div>
            ))}
          </div>
          <div className="grid grid-cols-7 gap-1.5">
            {monthData.cells.map((cell, idx) =>
              !cell ? (
                <div key={`empty-${idx}`} className="min-h-[76px] rounded-xl bg-slate-50/50" />
              ) : (
                <button
                  key={cell.dateFormatted}
                  type="button"
                  onClick={() => setSelectedDateFormatted(cell.dateFormatted)}
                  className={`min-h-[76px] p-1.5 rounded-xl border text-left flex flex-col justify-between transition-all cursor-pointer ${selectedDateFormatted === cell.dateFormatted
                      ? 'border-[#0B1F4D] bg-blue-50/70 ring-1 ring-[#0B1F4D]'
                      : 'border-slate-200 bg-white hover:bg-slate-50'
                    }`}
                >
                  <span className="text-[11px] font-bold text-slate-700">{cell.day}</span>
                  <div className="space-y-0.5 w-full">
                    {cell.appointments.slice(0, 2).map((a) => (
                      <div
                        key={a.id}
                        className="px-1.5 py-0.5 rounded bg-[#0B1F4D] text-white text-[9px] font-semibold truncate"
                        title={`${a.time} — ${a.property}`}
                      >
                        {a.property}
                      </div>
                    ))}
                    {cell.appointments.length > 2 && (
                      <div className="text-[9px] font-bold text-[#2563EB]">
                        +{cell.appointments.length - 2} more
                      </div>
                    )}
                  </div>
                </button>
              )
            )}
          </div>
        </div>
      )}

      {calendarView === 'week' && (
        <div className="bg-white p-4 sm:p-5 rounded-3xl border border-slate-200/90 shadow-xs space-y-4">
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => setWeekOffset((prev) => prev - 1)}
              className="px-3 py-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-bold text-slate-700 cursor-pointer flex items-center gap-1"
            >
              <ChevronLeft className="w-4 h-4" /> Prev Week
            </button>
            <button
              type="button"
              onClick={() => {
                setWeekOffset(0);
                setSelectedDateFormatted(getTodayFormatted());
              }}
              className="px-3 py-1.5 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-xs font-bold text-[#0B1F4D] cursor-pointer"
            >
              Current Week
            </button>
            <button
              type="button"
              onClick={() => setWeekOffset((prev) => prev + 1)}
              className="px-3 py-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-bold text-slate-700 cursor-pointer flex items-center gap-1"
            >
              Next Week <ChevronRight className="w-4 h-4" />
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-7 gap-2">
            {dynamicDays.map((d) => {
              const dayApts = appointments.filter((a) => a.date === d.dateFormatted);
              return (
                <div
                  key={d.dateFormatted}
                  onClick={() => setSelectedDateFormatted(d.dateFormatted)}
                  className={`p-2.5 rounded-2xl border min-h-[120px] space-y-2 cursor-pointer transition-all ${selectedDateFormatted === d.dateFormatted
                      ? 'border-[#0B1F4D] bg-blue-50/50 ring-1 ring-[#0B1F4D]'
                      : 'border-slate-200 bg-slate-50/40 hover:bg-slate-50'
                    }`}
                >
                  <div className="text-[11px] font-black text-[#0B1F4D] border-b border-slate-200 pb-1">
                    {d.label}
                  </div>
                  {dayApts.length === 0 ? (
                    <div className="text-[10px] text-slate-400 italic">No bookings</div>
                  ) : (
                    dayApts.map((a) => (
                      <div key={a.id} className="p-2 rounded-xl bg-white border border-slate-200 shadow-2xs space-y-1">
                        <div className="text-[10px] font-mono font-bold text-[#2563EB]">{a.time}</div>
                        <div className="text-[11px] font-bold text-slate-900 leading-tight">{a.property}</div>
                        {a.concerns && (
                          <div className="text-[10px] font-bold text-amber-900 bg-amber-50 px-1.5 py-0.5 rounded border border-amber-200">
                            {a.concerns}
                          </div>
                        )}
                      </div>
                    ))
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Week Navigation Header Controls */}
      {calendarView === 'list' && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white p-3 rounded-2xl border border-slate-200/80 shadow-2xs">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setWeekOffset((prev) => prev - 1)}
              className="px-3 py-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 transition-colors shadow-2xs cursor-pointer flex items-center gap-1.5 text-xs font-bold"
              title="Previous Week"
            >
              <ChevronLeft className="w-4 h-4 text-slate-600" />
              <span>Prev Week</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setWeekOffset(0);
                setSelectedDateFormatted(getTodayFormatted());
              }}
              className={`px-3 py-1.5 rounded-xl border text-xs font-bold transition-all shadow-2xs cursor-pointer ${weekOffset === 0
                ? 'bg-[#0B1F4D] text-white border-[#0B1F4D]'
                : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                }`}
            >
              Current Week
            </button>

            <button
              type="button"
              onClick={() => setWeekOffset((prev) => prev + 1)}
              className="px-3 py-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 transition-colors shadow-2xs cursor-pointer flex items-center gap-1.5 text-xs font-bold"
              title="Next Week"
            >
              <span>Next Week</span>
              <ChevronRight className="w-4 h-4 text-slate-600" />
            </button>
          </div>

          <div className="flex items-center gap-2 text-xs">
            <span className="font-semibold text-slate-500">
              Selected: <strong className="text-[#0B1F4D]">{selectedDateFormatted}</strong>
            </span>
            {appointments.length > 0 && (
              <span className="text-xs font-mono font-bold text-[#2563EB] bg-blue-50 px-2.5 py-1 rounded-xl">
                {appointments.length} Total Allocated
              </span>
            )}
          </div>
        </div>
      )}

      {/* Week Day Pills with Real Computed Dates & Dynamic Counts */}
      {calendarView === 'list' && (
        <div className="flex items-center gap-2 overflow-x-auto pb-2 scrollbar-none">
          {dynamicDays.map((d) => (
            <button
              key={d.dateFormatted}
              onClick={() => setSelectedDateFormatted(d.dateFormatted)}
              className={`px-4 py-2.5 rounded-2xl text-xs font-bold border transition-all shrink-0 cursor-pointer ${selectedDateFormatted === d.dateFormatted
                ? 'bg-[#0B1F4D] text-white border-[#0B1F4D] shadow-sm'
                : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                }`}
            >
              <span>{d.label}</span>
              <span
                className={`ml-2 px-1.5 py-0.5 rounded-full text-[10px] font-mono ${selectedDateFormatted === d.dateFormatted
                  ? 'bg-white/20 text-white'
                  : d.appointments > 0
                    ? 'bg-blue-100 text-blue-800 font-bold'
                    : 'bg-slate-100 text-slate-500'
                  }`}
              >
                {d.appointments}
              </span>
            </button>
          ))}
        </div>
      )}

      {/* Day Schedule Timeline */}
      <div className="bg-white rounded-3xl border border-slate-200/90 shadow-xs p-6 space-y-4">
        <div className="flex items-center justify-between pb-3 border-b border-slate-100">
          <div>
            <h3 className="text-sm font-bold text-[#0B1F4D]">
              Inspection Diary for {selectedDayLabel} ({selectedDateFormatted})
            </h3>
            <p className="text-xs text-slate-500">Daylight hours allocated for on-site physical inspection.</p>
          </div>
          <span className="text-xs font-mono font-bold text-[#2563EB] bg-blue-50 px-2.5 py-1 rounded-xl">
            {dayAppointments.length} Appointment{dayAppointments.length !== 1 ? 's' : ''} on this date
          </span>
        </div>

        {/* Availability / Leave & Reports Due Strip */}
        {(selectedDayTimeOffs.length > 0 || selectedDayWindows.length > 0 || selectedDayReportDues.length > 0) && (
          <div className="flex flex-wrap gap-2">
            {selectedDayTimeOffs.map((t) => (
              <span key={`to-${t.id}`} className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-bold">
                Leave / Blocked: {t.reason || 'Day Off'}
              </span>
            ))}
            {selectedDayTimeOffs.length === 0 && selectedDayWindows.map((w) => (
              <span key={`win-${w.id}`} className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold">
                Available: {w.startTime}–{w.endTime}
              </span>
            ))}
            {selectedDayReportDues.map((r) => (
              <button
                key={`due-${r.id}`}
                type="button"
                onClick={() => navigate(`/surveyor/upload-reports?jobId=${encodeURIComponent(r.jobNo || r.id)}`)}
                className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-amber-50 hover:bg-amber-100 border border-amber-300 text-amber-900 text-xs font-bold cursor-pointer"
              >
                Report Due: {r.property || r.propertyAddress || 'Property'}
              </button>
            ))}
          </div>
        )}

        <div className="space-y-4">
          {dayAppointments.map((apt) => (
            <div
              key={apt.id}
              className="p-5 rounded-2xl border border-slate-200/80 bg-slate-50/60 hover:bg-white hover:border-[#2563EB] transition-all space-y-3"
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <span className="font-mono text-xs font-black text-[#0B1F4D] bg-white px-2.5 py-1 rounded-xl border border-slate-200 shadow-2xs">
                    {apt.time}
                  </span>
                  <h4 className="font-bold text-slate-900 text-sm">
                    {apt.property}, {apt.location}
                  </h4>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {apt.reportDueDateYmd && (
                    <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-amber-100 text-amber-950 border border-amber-300">
                      Report Due:{' '}
                      {new Date(`${apt.reportDueDateYmd}T12:00:00Z`).toLocaleDateString('en-GB', {
                        day: '2-digit',
                        month: 'short',
                        year: 'numeric',
                        timeZone: 'Europe/London',
                      })}
                    </span>
                  )}
                  <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-amber-50 text-amber-800 border border-amber-200 font-mono">
                    {apt.countdown}
                  </span>
                  <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-blue-50 text-[#2563EB] border border-blue-200">
                    {apt.type}
                  </span>
                </div>
              </div>

              {/* Client & Logistics Details */}
              <div className="flex flex-wrap items-center gap-3 text-xs text-slate-600">
                <span>Client: <strong className="text-slate-900">{apt.customer}</strong></span>
                {apt.customerPhone && (
                  <span className="flex items-center gap-1 text-slate-600">
                    <Phone className="w-3 h-3 text-[#2563EB]" />
                    <a href={`tel:${apt.customerPhone}`} className="hover:underline">{apt.customerPhone}</a>
                  </span>
                )}
                <span>Surveyor: <strong className="text-[#0B1F4D]">{apt.surveyor}</strong></span>
              </div>

              {/* Key Access & Protocol Box (Primary focus for surveyor) */}
              <div className="p-3.5 bg-amber-50/70 border border-amber-200/80 rounded-xl flex items-start gap-3 text-xs">
                <Key className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                <div className="space-y-0.5">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-amber-800 block">
                    Key Access & Property Entry Protocol
                  </span>
                  <p className="font-semibold text-slate-800 leading-relaxed">
                    {apt.access}
                  </p>
                </div>
              </div>

              {apt.concerns && (
                <div className="p-4 bg-amber-50 border-2 border-amber-300 rounded-xl flex items-start gap-3">
                  <AlertTriangle className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" />
                  <div className="space-y-1">
                    <span className="text-[11px] font-black uppercase tracking-wider text-amber-900 block">
                      Client Concerns &amp; Property Notes
                    </span>
                    <p className="text-sm sm:text-base font-extrabold text-[#0B1F4D] leading-snug">
                      {apt.concerns}
                    </p>
                  </div>
                </div>
              )}

              {/* Action Buttons: Clean Report Upload & Navigation */}
              <div className="pt-2 border-t border-slate-200/60 flex flex-wrap items-center justify-end gap-2 text-xs">
                <div className="flex flex-wrap items-center gap-2">
                  {/* 1-Click Sync to Google Calendar */}
                  <a
                    href={generateGoogleCalendarUrl(apt)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-3 py-1.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200/80 rounded-xl font-bold text-xs flex items-center gap-1.5 transition-colors cursor-pointer"
                    title="Add this inspection to Google Calendar"
                  >
                    <CalendarIcon className="w-3.5 h-3.5 text-emerald-600" />
                    <span>Google Cal</span>
                  </a>

                  {/* 1-Click Download .ICS for Apple / Outlook */}
                  <button
                    type="button"
                    onClick={() => {
                      const content = generateJobIcsContent(apt);
                      downloadIcsFile(`njs-survey-${apt.dbId || 'inspection'}.ics`, content);
                      addToast({
                        type: 'success',
                        title: 'Calendar Event Downloaded',
                        message: `Inspection for ${apt.property} downloaded. Tap to open in Apple Calendar or Outlook.`,
                      });
                    }}
                    className="px-3 py-1.5 bg-blue-50 hover:bg-blue-100 text-blue-800 border border-blue-200/80 rounded-xl font-bold text-xs flex items-center gap-1.5 transition-colors cursor-pointer"
                    title="Download .ICS file for Apple Calendar or Outlook"
                  >
                    <Download className="w-3.5 h-3.5 text-blue-600" />
                    <span>Apple / .ICS</span>
                  </button>

                  {isAptInspected(apt) ? (
                    <div className="px-3.5 py-1.5 rounded-xl font-bold text-xs flex items-center gap-1.5 bg-emerald-50 text-emerald-800 border border-emerald-300 shadow-2xs">
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                      <span>Inspection Concluded âœ“</span>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => handleCompleteAppointment(apt.id || apt.jobNo)}
                      className="px-3.5 py-1.5 rounded-xl font-bold text-xs flex items-center gap-1.5 bg-emerald-600 hover:bg-emerald-700 text-white transition-all cursor-pointer shadow-xs"
                      title="Log physical site inspection completed"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>Mark Inspection Complete</span>
                    </button>
                  )}

                  <a
                    href={`https://maps.google.com/?q=${encodeURIComponent(`${apt.property} ${apt.location || ''}`)}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-3 py-1.5 bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 rounded-xl font-bold text-xs flex items-center gap-1.5 transition-colors cursor-pointer"
                  >
                    <Navigation className="w-3.5 h-3.5 text-[#2563EB]" />
                    <span>Navigation</span>
                  </a>

                  <button
                    type="button"
                    onClick={() => navigate(`/surveyor/my-jobs?viewJob=${apt.jobNo || apt.id}`)}
                    className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-[#0B1F4D] rounded-xl font-bold text-xs flex items-center gap-1.5 transition-colors cursor-pointer"
                  >
                    <Eye className="w-3.5 h-3.5 text-[#2563EB]" />
                    <span>View Job Details</span>
                  </button>

                  <button
                    onClick={() => navigate(`/surveyor/upload-reports?jobId=${apt.jobNo}`)}
                    className={`px-3.5 py-1.5 rounded-xl font-bold text-xs flex items-center gap-1.5 transition-colors cursor-pointer shadow-xs ${isAptInspected(apt)
                      ? 'bg-[#0B1F4D] hover:bg-[#162E6E] text-white shadow-md shadow-blue-900/20 ring-2 ring-blue-500/20'
                      : 'bg-slate-800 hover:bg-slate-900 text-slate-200'
                      }`}
                  >
                    <UploadCloud className="w-3.5 h-3.5 text-sky-400" />
                    <span>Upload Report PDF &rarr;</span>
                  </button>
                </div>
              </div>
            </div>
          ))}

          {dayAppointments.length === 0 && (
            <div className="py-8 text-center text-xs text-slate-500 bg-slate-50/50 rounded-2xl border border-dashed border-slate-200 p-6 space-y-2">
              <CalendarIcon className="w-8 h-8 text-slate-300 mx-auto" />
              <p className="font-semibold text-slate-700">No appointments scheduled for {selectedDateFormatted}.</p>
              <p className="text-slate-400">Review your full allocated field rota in the Upcoming Inspections list below.</p>
            </div>
          )}
        </div>
      </div>

      {/* Section: All Scheduled & Upcoming Field Inspections (Full Rota) */}
      <div className="bg-white rounded-3xl border border-slate-200/90 shadow-xs p-6 space-y-4">
        <div className="flex items-center justify-between pb-3 border-b border-slate-100">
          <div>
            <h3 className="text-sm font-bold text-[#0B1F4D]">
              All Scheduled &amp; Upcoming Field Inspections
            </h3>
            <p className="text-xs text-slate-500">
              Complete on-site schedule and key logistics across all dates.
            </p>
          </div>
          <span className="text-xs font-mono font-bold text-[#0B1F4D] bg-slate-100 px-3 py-1 rounded-xl">
            {appointments.length} Inspection{appointments.length !== 1 ? 's' : ''} in Rota
          </span>
        </div>

        {appointments.length > 0 ? (
          <div className="space-y-4">
            {appointments.map((apt) => (
              <div
                key={`all-${apt.id}`}
                className="p-5 rounded-2xl border border-slate-200/80 bg-slate-50/60 hover:bg-white hover:border-[#2563EB] transition-all space-y-3"
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-xs font-black text-white bg-[#0B1F4D] px-2.5 py-1 rounded-xl shadow-2xs inline-flex items-center gap-1.5">
                      <CalendarIcon className="w-3.5 h-3.5" /><span>{apt.date || 'Scheduled'}</span>
                    </span>
                    <span className="font-mono text-xs font-bold text-blue-900 bg-blue-100 px-2.5 py-1 rounded-xl inline-flex items-center gap-1.5">
                      <Clock className="w-3.5 h-3.5" /><span>{apt.time}</span>
                    </span>
                    <h4 className="font-bold text-slate-900 text-sm ml-1">
                      {apt.property}, {apt.location}
                    </h4>
                  </div>

                  <div className="flex items-center gap-2">
                    <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-amber-50 text-amber-800 border border-amber-200 font-mono">
                      {apt.countdown}
                    </span>
                    <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-blue-50 text-[#2563EB] border border-blue-200">
                      {apt.type}
                    </span>
                  </div>
                </div>

                {/* Client & Logistics Details */}
                <div className="flex flex-wrap items-center gap-3 text-xs text-slate-600">
                  <span>Client: <strong className="text-slate-900">{apt.customer}</strong></span>
                  {apt.customerPhone && (
                    <span className="flex items-center gap-1 text-slate-600">
                      <Phone className="w-3 h-3 text-[#2563EB]" />
                      <a href={`tel:${apt.customerPhone}`} className="hover:underline">{apt.customerPhone}</a>
                    </span>
                  )}
                  <span>Surveyor: <strong className="text-[#0B1F4D]">{apt.surveyor}</strong></span>
                </div>

                {/* Key Access & Protocol Box */}
                <div className="p-3.5 bg-amber-50/70 border border-amber-200/80 rounded-xl flex items-start gap-3 text-xs">
                  <Key className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                  <div className="space-y-0.5">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-amber-800 block">
                      Key Access &amp; Property Entry Protocol
                    </span>
                    <p className="font-semibold text-slate-800 leading-relaxed">
                      {apt.access}
                    </p>
                  </div>
                </div>

                {/* Action Buttons */}
                <div className="pt-2 border-t border-slate-200/60 flex flex-wrap items-center justify-end gap-2 text-xs">
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleJumpToAppointmentDate(apt.date)}
                      className="px-3 py-1.5 bg-white border border-blue-200 text-[#2563EB] hover:bg-blue-50 rounded-xl font-bold text-xs flex items-center gap-1.5 transition-colors cursor-pointer"
                    >
                      <CalendarIcon className="w-3.5 h-3.5 text-[#2563EB]" />
                      <span>Show in Diary Tab</span>
                    </button>

                    <a
                      href={generateGoogleCalendarUrl(apt)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-3 py-1.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200/80 rounded-xl font-bold text-xs flex items-center gap-1.5 transition-colors cursor-pointer"
                      title="Add to Google Calendar"
                    >
                      <CalendarIcon className="w-3.5 h-3.5 text-emerald-600" />
                      <span>Google Cal</span>
                    </a>

                    <button
                      type="button"
                      onClick={() => {
                        const content = generateJobIcsContent(apt);
                        downloadIcsFile(`njs-survey-${apt.dbId || 'inspection'}.ics`, content);
                        addToast({
                          type: 'success',
                          title: 'Calendar Event Downloaded',
                          message: `Inspection for ${apt.property} downloaded. Tap to open in Apple Calendar or Outlook.`,
                        });
                      }}
                      className="px-3 py-1.5 bg-blue-50 hover:bg-blue-100 text-blue-800 border border-blue-200/80 rounded-xl font-bold text-xs flex items-center gap-1.5 transition-colors cursor-pointer"
                      title="Download .ICS file"
                    >
                      <Download className="w-3.5 h-3.5 text-blue-600" />
                      <span>Apple / .ICS</span>
                    </button>

                    {isAptInspected(apt) ? (
                      <div className="px-3.5 py-1.5 rounded-xl font-bold text-xs flex items-center gap-1.5 bg-emerald-50 text-emerald-800 border border-emerald-300 shadow-2xs">
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                        <span>Inspection Concluded âœ“</span>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => handleCompleteAppointment(apt.id || apt.jobNo)}
                        className="px-3.5 py-1.5 rounded-xl font-bold text-xs flex items-center gap-1.5 bg-emerald-600 hover:bg-emerald-700 text-white transition-all cursor-pointer shadow-xs"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>Mark Inspection Complete</span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => navigate(`/surveyor/my-jobs?viewJob=${apt.jobNo || apt.id}`)}
                      className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-[#0B1F4D] rounded-xl font-bold text-xs flex items-center gap-1.5 transition-colors cursor-pointer"
                    >
                      <Eye className="w-3.5 h-3.5 text-[#2563EB]" />
                      <span>View Job</span>
                    </button>

                    <button
                      onClick={() => navigate(`/surveyor/upload-reports?jobId=${apt.jobNo}`)}
                      className="px-3.5 py-1.5 rounded-xl font-bold text-xs flex items-center gap-1.5 transition-colors cursor-pointer shadow-xs bg-[#0B1F4D] hover:bg-[#162E6E] text-white"
                    >
                      <UploadCloud className="w-3.5 h-3.5 text-sky-400" />
                      <span>Upload Report PDF &rarr;</span>
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="py-8 text-center text-xs text-slate-400 bg-slate-50/50 rounded-2xl border border-dashed border-slate-200 p-6">
            No inspection appointments currently allocated.
          </div>
        )}
      </div>

      {/* Mobile Calendar Synchronization Modal */}
      <SurveyorCalendarSyncModal
        isOpen={isSyncModalOpen}
        onClose={() => setIsSyncModalOpen(false)}
        surveyor={user}
        appointments={appointments}
      />
    </div>
  );
};

// ==========================================
// 2. SURVEYOR JOBS PAGE (Countdown SLA Timers)
// ==========================================
export const SurveyorJobsPage = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const viewJobId = searchParams.get('viewJob');
  const { user } = useAuth();
  const { jobs, updateJob } = useJobs();
  const [viewingJob, setViewingJob] = useState(null);
  const closeViewingJob = () => {
    setViewingJob(null);
    if (viewJobId) {
      navigate('/surveyor/my-jobs', { replace: true });
    }
  };

  // Fetch surveyor jobs API
  useEffect(() => {
    surveyorJobsApi.getJobs().catch((err) => { console.warn('Surveyor API fetch note:', err); });
  }, []);
  const [filter, setFilter] = useState('active'); // 'active' | 'completed'

  // Isolate strictly by surveyor
  const myJobs = jobs.filter((j) => isJobForSurveyor(j, user));

  // Auto-open modal if viewJob query param provided
  useEffect(() => {
    if (viewJobId) {
      const found =
        myJobs.find((j) => String(j.jobNo || j.id || '').toLowerCase() === String(viewJobId).toLowerCase()) ||
        jobs.find((j) => String(j.jobNo || j.id || '').toLowerCase() === String(viewJobId).toLowerCase());
      if (found) {
        setViewingJob(found);
      }
    }
  }, [viewJobId, myJobs, jobs]);

  const todayYmd = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/London' }).format(new Date());
  const isPastJob = (j) => {
    if (j.status === 'Completed') return true;
    const rawDate = j.inspectionDate || j.date;
    if (!rawDate) return false;
    const d = new Date(rawDate);
    if (Number.isNaN(d.getTime())) return false;
    const jobYmd = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/London' }).format(d);
    return jobYmd < todayYmd;
  };
  const activeJobs = myJobs.filter((j) => !isPastJob(j));
  const completedJobs = myJobs.filter((j) => isPastJob(j));

  const filteredJobs = filter === 'active' ? activeJobs : completedJobs;

  return (
    <div className="space-y-6 max-w-5xl mx-auto pb-12">
      <PageHeader
        title="My Allocated Survey Jobs"
        subtitle="Manage assigned properties and review report deadlines."
        breadcrumb={['Surveyor', 'My Jobs']}
      />

      {/* Surveyor Privacy Shield Banner */}
      <div className="bg-blue-50/80 border border-blue-200/90 rounded-2xl p-4 flex items-start gap-2.5 text-xs text-blue-900">
        <ShieldCheck className="w-5 h-5 text-blue-700 shrink-0 mt-0.5" />
        <div className="space-y-0.5">
          <span className="font-bold text-[#0B1F4D] block">
            Surveyor Privacy Shield Active
          </span>
          <p className="text-slate-600">
            Client billing, invoice payment settlements, quote fee totals, and signed terms timestamps are strictly restricted to central management.
          </p>
        </div>
      </div>

      <div className="flex items-center gap-2">
        <button
          onClick={() => setFilter('active')}
          className={`px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${filter === 'active'
            ? 'bg-[#0B1F4D] text-white shadow-xs'
            : 'bg-white text-slate-600 border border-slate-200'
            }`}
        >
          Active Jobs ({activeJobs.length})
        </button>
        <button
          onClick={() => setFilter('completed')}
          className={`px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${filter === 'completed'
            ? 'bg-[#0B1F4D] text-white shadow-xs'
            : 'bg-white text-slate-600 border border-slate-200'
            }`}
        >
          Past Jobs ({completedJobs.length})
        </button>
      </div>

      <div className="space-y-4">
        {filteredJobs.map((j) => (
          <div
            key={j.id}
            className="bg-white p-6 rounded-3xl border border-slate-200/90 shadow-xs space-y-4"
          >
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h4 className="text-base font-bold text-slate-900">{j.property}</h4>
                <span className="text-xs text-[#2563EB] font-semibold">{j.surveyType || j.type}</span>
              </div>

              <div className="text-right">
                <span className={`px-3 py-1 rounded-full text-xs font-bold ${j.status === 'Completed' ? 'bg-emerald-100 text-emerald-800' : 'bg-blue-100 text-[#0B1F4D]'}`}>
                  {j.status}
                </span>
              </div>
            </div>

            <div className="pt-2 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-slate-500">Client: <strong>{j.customer || j.client}</strong></span>
                {j.reportDueDateYmd && (
                  <span className="px-2 py-0.5 rounded-full bg-amber-50 border border-amber-200 text-amber-900 text-[11px] font-bold">
                    Report Due:{' '}
                    {new Date(`${j.reportDueDateYmd}T12:00:00Z`).toLocaleDateString('en-GB', {
                      day: '2-digit',
                      month: 'short',
                      year: 'numeric',
                      timeZone: 'Europe/London',
                    })}
                  </span>
                )}
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setViewingJob(j)}
                  className="px-3 py-1.5 bg-[#0B1F4D] text-white rounded-xl font-bold text-xs hover:bg-[#162E6E] cursor-pointer flex items-center gap-1.5 shadow-xs"
                >
                  <Eye className="w-3.5 h-3.5" />
                  <span>View Job & Site Access</span>
                </button>
                <button
                  onClick={() => navigate('/surveyor/dashboard')}
                  className="px-3 py-1.5 bg-slate-100 text-slate-700 rounded-xl font-bold text-xs hover:bg-slate-200 cursor-pointer"
                >
                  On-Site Portal
                </button>
                <button
                  onClick={() => navigate(`/surveyor/upload-reports?jobId=${j.jobNo || j.id}`)}
                  className="px-3 py-1.5 bg-blue-50 text-[#2563EB] border border-blue-200 rounded-xl font-bold text-xs hover:bg-blue-100 cursor-pointer"
                >
                  Upload Draft
                </button>
              </div>
            </div>
          </div>
        ))}

        {filteredJobs.length === 0 && (
          <div className="bg-white p-12 rounded-3xl border border-slate-200 text-center text-slate-400">
            No {filter} survey jobs allocated to your diary.
          </div>
        )}
      </div>

      {/* Dedicated Assigned Job & Site Access Modal (Strict Privacy Protection) */}
      {viewingJob && (
        <Modal
          isOpen={Boolean(viewingJob)}
          onClose={closeViewingJob}
          title={`Assigned Survey: ${viewingJob.property || 'Property Details'}`}
          size="lg"
        >
          <div className="space-y-5">
            {/* Privacy Shield Banner */}
            <div className="bg-blue-50 border border-blue-200 rounded-2xl p-3.5 flex items-start gap-2.5 text-xs text-blue-900">
              <ShieldCheck className="w-5 h-5 text-blue-700 shrink-0 mt-0.5" />
              <div>
                <span className="font-bold block text-[#0B1F4D]">Surveyor Privacy Shield Enforced</span>
                <p className="text-slate-600 mt-0.5">
                  Client quotation pricing, card payments, BACS bank transfers, VAT invoices, and signed terms timestamps are strictly restricted to Central Administration.
                </p>
              </div>
            </div>

            {/* Scope & Status Header */}
            <div className="flex flex-wrap items-center justify-between gap-2 p-4 bg-slate-50 rounded-2xl border border-slate-200">
              <div>
                <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-slate-400 block">
                  Service Scope
                </span>
                <span className="text-sm font-bold text-[#0B1F4D]">
                  {viewingJob.surveyType || viewingJob.type || 'RICS Level 2 Home Survey'}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <span className={`px-3 py-1 rounded-full text-xs font-bold ${viewingJob.status === 'Completed' ? 'bg-emerald-100 text-emerald-800' : 'bg-blue-100 text-[#0B1F4D]'
                  }`}>
                  {viewingJob.status}
                </span>
              </div>
            </div>

            {/* Property Address & Maps Navigation */}
            <div className="p-4 bg-white rounded-2xl border border-slate-200 space-y-2">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block flex items-center gap-1.5">
                <MapPin className="w-3.5 h-3.5 text-[#2563EB]" />
                Inspection Property Address
              </span>
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h4 className="text-base font-bold text-slate-900">
                    {viewingJob.property}
                  </h4>
                  <p className="text-xs text-slate-500 font-mono mt-0.5">
                    Postcode / Location: {viewingJob.location || viewingJob.postcode || 'Surrey / London'}
                  </p>
                </div>
                <a
                  href={`https://maps.google.com/?q=${encodeURIComponent(`${viewingJob.property} ${viewingJob.location || viewingJob.postcode || ''}`)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-3.5 py-2 bg-[#2563EB] hover:bg-blue-700 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 shrink-0 transition-colors shadow-xs"
                >
                  <Navigation className="w-3.5 h-3.5" />
                  <span>Google Maps Navigation</span>
                </a>
              </div>
            </div>

            {/* Inspection Date & Assigned Time Window */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="p-4 bg-slate-50 rounded-2xl border border-slate-200 space-y-1">
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block flex items-center gap-1.5">
                  <CalendarIcon className="w-3.5 h-3.5 text-[#2563EB]" />
                  Scheduled Inspection Date
                </span>
                <p className="text-sm font-bold text-slate-900">{viewingJob.date || 'Pending Allocation'}</p>
                <p className="text-xs text-slate-500 font-mono">Arrival Window: {viewingJob.timeSlot || '10:00 AM - 01:00 PM'}</p>
              </div>

              <div className="p-4 bg-slate-50 rounded-2xl border border-slate-200 space-y-1">
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block flex items-center gap-1.5">
                  <User className="w-3.5 h-3.5 text-slate-600" />
                  Assigned Lead Surveyor
                </span>
                <p className="text-sm font-bold text-slate-900">{viewingJob.surveyor || user?.name || 'David Thorne MRICS'}</p>
                <p className="text-xs text-slate-500">Accredited RICS Assessor on Record</p>
                {viewingJob.quotedFee != null && (
                  <p className="text-xs font-bold text-emerald-700 pt-0.5 font-mono">
                    Base Fee (ex VAT): £{Number(viewingJob.quotedFee).toFixed(2)}
                  </p>
                )}
              </div>
            </div>

            {/* Key Access & Site Entry Logistics (Top Priority for Surveyor) */}
            <div className="p-4 bg-amber-50/80 rounded-2xl border border-amber-200/90 space-y-2">
              <div className="flex items-center gap-2">
                <Key className="w-4 h-4 text-amber-700" />
                <span className="text-xs font-bold uppercase tracking-wider text-amber-900">
                  Key Access & Property Entry Instructions
                </span>
              </div>
              <p className="text-xs font-medium text-slate-800 leading-relaxed bg-white/80 p-3 rounded-xl border border-amber-200/60">
                {viewingJob.accessInstructions || viewingJob.keyCollectionDetails || viewingJob.accessNotes || viewingJob.propertyDetails?.accessDetails || 'No access details recorded'}
              </p>
              {(viewingJob.estateAgentCompanyName || viewingJob.estateAgentName || viewingJob.estateAgentPhone || viewingJob.estateAgentEmail || viewingJob.propertyLink) && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1 text-xs">
                  {(viewingJob.estateAgentCompanyName || viewingJob.estateAgentName || viewingJob.estateAgentPhone || viewingJob.estateAgentEmail) && (
                    <div className="bg-white/80 p-2.5 rounded-xl border border-amber-200/60">
                      <span className="font-bold text-amber-900 block mb-0.5">Estate Agent Details</span>
                      <span className="text-slate-700">
                        {[viewingJob.estateAgentCompanyName, viewingJob.estateAgentName, viewingJob.estateAgentPhone, viewingJob.estateAgentEmail].filter(Boolean).join(' • ')}
                      </span>
                    </div>
                  )}
                  {viewingJob.propertyLink && (
                    <div className="bg-white/80 p-2.5 rounded-xl border border-amber-200/60">
                      <span className="font-bold text-amber-900 block mb-0.5">Property Listing Link</span>
                      <a
                        href={/^https?:\/\//i.test(viewingJob.propertyLink) ? viewingJob.propertyLink : `https://${viewingJob.propertyLink}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-[#2563EB] font-bold hover:underline break-all"
                      >
                        {viewingJob.propertyLink}
                      </a>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Client / Vendor On-Site Debrief Contact */}
            <div className="p-4 bg-slate-50 rounded-2xl border border-slate-200 space-y-2">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block flex items-center gap-1.5">
                <Phone className="w-3.5 h-3.5 text-emerald-600" />
                On-Site Client / Vendor Contact (Debrief Only)
              </span>
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                <div>
                  <span className="font-bold text-slate-900 text-sm block">
                    {viewingJob.customer || viewingJob.client || 'Client On Record'}
                  </span>
                  <span className="text-slate-500">Contact Number: </span>
                  <strong className="text-slate-800 font-mono">{viewingJob.customerPhone || '020 8944 4000'}</strong>
                </div>
                <span className="text-[11px] text-slate-400 italic">
                  * For on-site arrival verification & verbal debrief
                </span>
              </div>
            </div>

            {/* Specific Technical Notes & Focus Areas */}
            <div className="p-4 bg-blue-50/50 rounded-2xl border border-blue-200/70 space-y-2 text-xs">
              <span className="text-[10px] font-bold uppercase tracking-wider text-[#0B1F4D] block">
                Technical Instructions &amp; Client Concerns
              </span>
              {(viewingJob.specialInstructions || viewingJob.clientAccessNote || viewingJob.accessInstructions) ? (
                <div className="space-y-1.5">
                  {viewingJob.specialInstructions && (
                    <p className="text-sm font-bold text-[#0B1F4D] bg-amber-50 border border-amber-300 rounded-xl p-3 leading-relaxed">
                      {viewingJob.specialInstructions}
                    </p>
                  )}
                  {viewingJob.clientAccessNote && (
                    <p className="text-xs font-semibold text-slate-800 bg-white border border-slate-200 rounded-xl p-2.5 leading-relaxed">
                      {viewingJob.clientAccessNote}
                    </p>
                  )}
                  {viewingJob.accessInstructions && (
                    <p className="text-xs font-semibold text-slate-800 bg-white border border-slate-200 rounded-xl p-2.5 leading-relaxed">
                      {viewingJob.accessInstructions}
                    </p>
                  )}
                </div>
              ) : (
                <p className="text-slate-600 italic">No specific client concerns recorded for this instruction.</p>
              )}
            </div>

            {/* Action buttons */}
            <div className="pt-2 border-t border-slate-200 flex flex-wrap items-center justify-end gap-2">
              <button
                type="button"
                onClick={closeViewingJob}
                className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold rounded-xl text-xs cursor-pointer"
              >
                Close
              </button>
              <button
                type="button"
                onClick={() => {
                  setViewingJob(null);
                  navigate('/surveyor/dashboard');
                }}
                className="px-4 py-2 bg-slate-200 hover:bg-slate-300 text-slate-800 font-bold rounded-xl text-xs cursor-pointer"
              >
                Open On-Site Checklist
              </button>
              <button
                type="button"
                onClick={() => {
                  const jobRef = viewingJob.jobNo || viewingJob.id;
                  setViewingJob(null);
                  navigate(`/surveyor/upload-reports?jobId=${jobRef}`);
                }}
                className="px-4 py-2 bg-[#0B1F4D] hover:bg-[#162E6E] text-white font-bold rounded-xl text-xs flex items-center gap-1.5 cursor-pointer shadow-xs"
              >
                <UploadCloud className="w-3.5 h-3.5" />
                <span>Upload Draft Report</span>
              </button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
};

// ==========================================
// 3. SURVEYOR SITE VISITS PAGE (Checklist & Access)
// ==========================================
export const SurveyorSiteVisitsPage = () => {
  const navigate = useNavigate();
  const { addToast } = useToast();
  const { user } = useAuth();
  const { jobs, updateJob } = useJobs();

  // Fetch surveyor site visits API
  useEffect(() => {
    surveyorSiteVisitsApi.getVisits().catch((err) => { console.warn('Surveyor API fetch note:', err); });
  }, []);

  const myJobs = jobs.filter((j) => isJobForSurveyor(j, user));

  const activeJobs = myJobs.filter((j) => j.status !== 'Completed');
  const primaryJob = activeJobs[0] || myJobs[0] || null;

  const targetEmail = primaryJob?.customerEmail || '';
  const isInspectedPersisted =
    primaryJob?.status === 'Inspected' ||
    primaryJob?.status === 'Drafting' ||
    primaryJob?.status === 'QA_Review' ||
    primaryJob?.status === 'Completed' ||
    ['INSPECTED', 'DRAFTING', 'QA_REVIEW', 'COMPLETE'].includes((primaryJob?.stage || '').toUpperCase()) ||
    (primaryJob?.timelineStep || 0) >= 7;

  const [hasArrived, setHasArrived] = useState(true);
  const [hasFinished, setHasFinished] = useState(isInspectedPersisted);

  useEffect(() => {
    if (isInspectedPersisted) {
      setHasFinished(true);
    }
  }, [isInspectedPersisted]);

  const handleArrival = () => {
    if (!primaryJob) return;
    setHasArrived(true);
    const surveyorName = user?.name || primaryJob?.surveyor || 'test surveyor';
    const jobRef = primaryJob?.jobNo || primaryJob?.id || 'JOB';
    const propertyAddr = primaryJob?.property || 'Subject Property';
    const timestampStr = new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });

    if (primaryJob?.id && updateJob) {
      updateJob(primaryJob.id, {
        status: 'In_Progress',
        activityLog: [
          {
            id: Date.now(),
            time: `${new Date().toLocaleDateString('en-GB')}, ${timestampStr}`,
            text: `Surveyor ${surveyorName} logged GPS arrival on-site at ${propertyAddr}. Inspection underway.`,
          },
          ...(primaryJob?.activityLog || []),
        ],
      });
    }

    // 1. Customer Notification
    emitNotification({
      role: 'CUSTOMER',
      userId: primaryJob?.clientId || primaryJob?.userId,
      recipientEmail: targetEmail,
      title: 'ðŸ“ Surveyor Arrived On-Site',
      desc: `Surveyor ${surveyorName} has arrived at ${propertyAddr} and commenced physical survey inspection.`,
      type: 'booking',
      link: '/customer/track-my-survey',
    }).catch((err) => { console.warn('Surveyor action sync note:', err); });

    // 2. Admin Notification
    emitNotification({
      role: 'ADMIN',
      title: `Surveyor Checked In On-Site — ${jobRef}`,
      desc: `Surveyor ${surveyorName} logged GPS arrival at ${propertyAddr}. Inspection in progress.`,
      type: 'booking',
      link: `/admin/jobs/${primaryJob?.id}`,
    }).catch((err) => { console.warn('Surveyor action sync note:', err); });

    // 3. Surveyor Notification
    emitNotification({
      role: 'SURVEYOR',
      userId: user?.id || user?.surveyorId,
      title: `Arrival Logged — ${jobRef}`,
      desc: `On-site arrival logged at ${propertyAddr}. Inspection protocol active.`,
      type: 'booking',
      link: '/surveyor/site-visits',
    }).catch((err) => { console.warn('Surveyor action sync note:', err); });

    window.dispatchEvent(new Event('propertygroup_jobs_updated'));
    window.dispatchEvent(new Event('storage'));

    addToast({
      type: 'success',
      title: 'GPS Site Check-in Logged',
      message: `Arrival recorded at ${primaryJob.property}. On-site inspection timer active. Notifications dispatched.`,
    });
  };

  const handleFinished = () => {
    if (!primaryJob) return;
    setHasFinished(true);
    const surveyorName = user?.name || primaryJob?.surveyor || 'Surveyor';
    const jobRef = primaryJob?.jobNo || primaryJob?.id || 'JOB';
    const propertyAddr = primaryJob?.property || 'Subject Property';

    if (primaryJob?.id && updateJob) {
      updateJob(primaryJob.id, {
        status: 'Inspected',
        timelineStep: 7,
        stage: 'INSPECTED',
        customerEmail: targetEmail,
        activityLog: [
          {
            id: Date.now(),
            time: `${new Date().toLocaleDateString('en-GB')}, ${new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}`,
            text: `Physical on-site inspection completed by Surveyor ${surveyorName}. Status moved to Inspected / Preparing Report.`,
          },
          ...(primaryJob?.activityLog || []),
        ],
      });
    }

    // 1. Dispatch Customer In-App Notification
    emitNotification({
      role: 'CUSTOMER',
      userId: primaryJob?.clientId || primaryJob?.userId,
      recipientEmail: targetEmail,
      title: 'ðŸ” Site Inspection Completed',
      desc: `Surveyor ${surveyorName} completed the physical site inspection for ${propertyAddr}. Your technical report is now being compiled.`,
      type: 'booking',
      link: '/customer/track-my-survey',
    }).catch((err) => { console.warn('Surveyor action sync note:', err); });

    // 2. Dispatch Admin In-App Notification
    emitNotification({
      role: 'ADMIN',
      title: `Inspection Completed — ${jobRef}`,
      desc: `Surveyor ${surveyorName} finished on-site inspection for ${propertyAddr}. Stage moved to Drafting & QA Review.`,
      type: 'booking',
      link: `/admin/jobs/${primaryJob?.id}`,
    }).catch((err) => { console.warn('Surveyor action sync note:', err); });

    // 3. Dispatch Surveyor In-App Notification
    emitNotification({
      role: 'SURVEYOR',
      userId: user?.id || user?.surveyorId,
      title: `Site Inspection Concluded — ${jobRef}`,
      desc: `Inspection completed for ${propertyAddr}. Ready for report compilation.`,
      type: 'booking',
      link: '/surveyor/field-dashboard',
    }).catch((err) => { console.warn('Surveyor action sync note:', err); });

    // 3. Dispatch Automated Customer Email
    dispatchPostInspectionUpdate({
      ...primaryJob,
      surveyor: surveyorName,
      customerEmail: targetEmail,
      customer: primaryJob?.customer || 'Valued Client',
      property: propertyAddr,
      jobNo: jobRef,
    }).catch((err) => { console.warn('Surveyor action sync note:', err); });

    window.dispatchEvent(new Event('propertygroup_jobs_updated'));
    window.dispatchEvent(new Event('storage'));
    addToast({
      type: 'success',
      title: 'Site Visit Concluded & Inspected',
      message: 'Physical survey finished. Customer and Admin have been notified.',
    });
  };

  if (!primaryJob) {
    return (
      <div className="space-y-6 max-w-5xl mx-auto pb-12">
        <PageHeader
          title="Site Visits & Key Logistics"
          subtitle="Log on-site arrival timestamps, record key collection procedures, and execute physical survey protocols."
          breadcrumb={['Surveyor', 'Site Visits']}
        />

        <div className="bg-white p-12 rounded-3xl border border-slate-200/90 shadow-xs text-center space-y-4">
          <div className="w-16 h-16 bg-blue-50 text-blue-600 rounded-2xl flex items-center justify-center mx-auto">
            <Key className="w-8 h-8" />
          </div>
          <div className="space-y-1">
            <h3 className="text-lg font-bold text-slate-900">No Site Visits Scheduled</h3>
            <p className="text-xs text-slate-500 max-w-md mx-auto">
              You currently have no site inspections or key collection protocols allocated to your diary. When a residential survey is assigned, keyholder instructions and entry codes will appear here.
            </p>
          </div>
          <button
            onClick={() => navigate('/surveyor/my-calendar')}
            className="px-4 py-2 bg-[#0B1F4D] text-white rounded-xl text-xs font-bold hover:bg-[#162E6E] transition-colors cursor-pointer"
          >
            Open Surveyor Calendar
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-5xl mx-auto pb-12">
      <PageHeader
        title="Site Visits & Key Logistics"
        subtitle="Log on-site arrival timestamps, record key collection procedures, and execute physical survey protocols."
        breadcrumb={['Surveyor', 'Site Visits']}
      />

      <div className="space-y-4">
        <div className="bg-white p-6 rounded-3xl border border-slate-200/90 shadow-xs space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100">
            <div>
              <h4 className="text-base font-bold text-slate-900">
                {primaryJob.property}, {primaryJob.location}
              </h4>
              {(primaryJob.reportDueDateYmd || primaryJob.reportDueDate) && (
                <div className="inline-flex items-center gap-1.5 mt-1.5 px-2.5 py-1 rounded-lg bg-amber-50 border border-amber-200 text-amber-900 text-xs font-bold">
                  <Clock className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                  <span>
                    Report Due:{' '}
                    {new Date(
                      `${primaryJob.reportDueDateYmd || new Date(primaryJob.reportDueDate).toLocaleDateString('en-CA', { timeZone: 'Europe/London' })}T12:00:00Z`
                    ).toLocaleDateString('en-GB', {
                      day: '2-digit',
                      month: 'short',
                      year: 'numeric',
                      timeZone: 'Europe/London',
                    })}
                  </span>
                </div>
              )}
              <span className="text-xs text-slate-500">Appointment Slot: {primaryJob.timeSlot || '10:00 - 13:00'} (Today)</span>
            </div>

            <div className="flex items-center gap-2">
              <button
                onClick={handleArrival}
                className={`px-4 py-2.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer ${hasArrived
                  ? 'bg-emerald-50 text-emerald-800 border border-emerald-300'
                  : 'bg-emerald-600 hover:bg-emerald-700 text-white'
                  }`}
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>{hasArrived ? 'Arrived (10:02 AM)' : 'Log Arrival'}</span>
              </button>

              {hasFinished ? (
                <div className="px-4 py-2.5 rounded-xl text-xs font-bold bg-emerald-50 text-emerald-800 border border-emerald-300 flex items-center gap-1.5 shadow-2xs">
                  <Check className="w-4 h-4 text-emerald-600" />
                  <span>Inspection Concluded âœ“</span>
                </div>
              ) : (
                <button
                  onClick={handleFinished}
                  className="px-4 py-2.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer bg-[#0B1F4D] hover:bg-[#162E6E] text-white"
                >
                  <Check className="w-4 h-4" />
                  <span>Inspection Complete</span>
                </button>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
            <div className="p-4 bg-slate-50 rounded-2xl border border-slate-200/80 space-y-1">
              <span className="text-[10px] font-bold text-slate-400 uppercase">Access Instructions</span>
              <div className="font-bold text-slate-800 truncate">{primaryJob.propertyDetails?.accessDetails || 'Keys with estate agent'}</div>
              <div className="text-slate-500">Survey Type: <strong>{primaryJob.surveyType}</strong></div>
            </div>

            <div className="p-4 bg-slate-50 rounded-2xl border border-slate-200/80 space-y-1">
              <span className="text-[10px] font-bold text-slate-400 uppercase">Client Contact</span>
              <div className="font-bold text-slate-800 font-mono">{primaryJob.customer}</div>
              <div className="text-slate-500">Phone: {primaryJob.customerPhone || '+44 7700 900147'}</div>
            </div>

            <div className="p-4 bg-blue-50 rounded-2xl border border-blue-100 space-y-1">
              <span className="text-[10px] font-bold text-blue-700 uppercase">Status</span>
              <div className="font-bold text-blue-900">{primaryJob.status}</div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

// ==========================================
// 4. UPLOAD REPORTS & QA SUBMISSION PAGE
// ==========================================
export const SurveyorUploadReportsPage = () => {
  const { addToast } = useToast();
  const { user } = useAuth();
  const { jobs, updateJob } = useJobs();
  const [searchParams] = useSearchParams();
  const queryJobId = searchParams.get('jobId');

  const [liveDueDates, setLiveDueDates] = useState({});
  const [directReleaseEnabled, setDirectReleaseEnabled] = useState(false);

  // Fetch pending reports upload API + live surveyor jobs (for up-to-date reportDueDate)
  useEffect(() => {
    surveyorUploadReportsApi
      .getPendingReports()
      .then((res) => {
        const payload = res?.data?.data || res?.data || res || {};
        setDirectReleaseEnabled(Boolean(payload.surveyorDirectReleaseEnabled));
      })
      .catch((err) => {
        console.warn('Surveyor API fetch note:', err);
      });
    surveyorJobsApi.getJobs().then((res) => {
      const list = res?.data?.data?.jobs || res?.data?.jobs || res?.jobs || [];
      if (Array.isArray(list)) {
        const map = {};
        for (const j of list) {
          const ymd = j.reportDueDateYmd || (j.reportDueDate ? new Date(j.reportDueDate).toLocaleDateString('en-CA', { timeZone: 'Europe/London' }) : null);
          if (ymd) {
            if (j.reference) map[j.reference] = ymd;
            if (j.id) map[String(j.id)] = ymd;
          }
        }
        setLiveDueDates(map);
      }
    }).catch(() => { });
  }, []);

  const myJobs = jobs.filter((j) => isJobForSurveyor(j, user));

  const defaultJobId = queryJobId
    ? (myJobs.find((j) => j.jobNo === queryJobId || j.id === queryJobId)?.jobNo ||
      myJobs.find((j) => j.jobNo === queryJobId || j.id === queryJobId)?.id ||
      queryJobId)
    : (myJobs[0]?.jobNo || myJobs[0]?.id || null);

  const [selectedJob, setSelectedJob] = useState(defaultJobId);

  const currentJobObj =
    jobs.find((j) => (j.jobNo || j.id) === selectedJob || String(j.id) === String(selectedJob)) ||
    myJobs.find((j) => (j.jobNo || j.id) === selectedJob) ||
    myJobs[0] ||
    null;

  const isDraftingActive =
    currentJobObj?.status === 'Drafting' ||
    (currentJobObj?.stage || '').toUpperCase() === 'DRAFTING' ||
    currentJobObj?.timelineStep === 8;

  const isCompleted =
    currentJobObj?.status === 'Completed' ||
    ['COMPLETE', 'COMPLETED'].includes((currentJobObj?.stage || '').toUpperCase()) ||
    currentJobObj?.timelineStep >= 10;

  const isQaReviewSubmitted =
    currentJobObj?.status === 'QA_Review' ||
    (currentJobObj?.stage || '').toUpperCase() === 'QA_REVIEW' ||
    currentJobObj?.timelineStep === 9 ||
    isCompleted;

  useEffect(() => {
    if (queryJobId) {
      setSelectedJob(queryJobId);
    }
  }, [queryJobId]);

  const [reportStandard, setReportStandard] = useState('RICS Level 2 Home Survey (Final)');
  const [isDragging, setIsDragging] = useState(false);
  const [uploadedFiles, setUploadedFiles] = useState([]);

  const handleDragOver = (e) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = () => {
    setIsDragging(false);
  };

  const handleDrop = (e) => {
    e.preventDefault();
    setIsDragging(false);
    const files = e.dataTransfer.files;
    if (files.length > 0) processFiles(files);
  };

  const handleFileInput = (e) => {
    const files = e.target.files;
    if (files.length > 0) processFiles(files);
  };

  const processFiles = async (files) => {
    const activeJobObj = jobs.find((j) => (j.jobNo || j.id) === selectedJob || String(j.id) === String(selectedJob)) || currentJobObj;
    const targetBackendId = activeJobObj?.dbId || activeJobObj?.id || selectedJob;

    for (const f of Array.from(files)) {
      const formData = new FormData();
      if (targetBackendId) {
        formData.append('jobId', String(targetBackendId));
      }
      formData.append('type', 'REPORT_DRAFT');
      formData.append('file', f);
      try {
        const res = await api.post('/uploads/report', formData);
        const uploadedUrl = res?.downloadUrl || res?.url || res?.data?.downloadUrl || res?.data?.url;
        const newItem = {
          name: f.name,
          size: `${(f.size / (1024 * 1024)).toFixed(1)} MB`,
          date: 'Just now',
          jobId: selectedJob,
          status: 'Saved to Protected Storage',
          url: uploadedUrl,
        };
        setUploadedFiles((prev) => [newItem, ...prev]);
        addToast({
          type: 'success',
          title: 'Report Uploaded to Server',
          message: `${f.name} stored securely in protected document storage.`,
        });
      } catch (err) {
        addToast({
          type: 'error',
          title: 'Upload Failed',
          message: err.response?.data?.message || err.message || `Could not upload ${f.name} to server.`,
        });
      }
    }
  };

  const handleStartDrafting = async () => {
    const activeJobObj = jobs.find((j) => (j.jobNo || j.id) === selectedJob || String(j.id) === String(selectedJob)) || currentJobObj;
    const targetEmail = (activeJobObj?.customerEmail || '').toLowerCase().trim();
    const customerName = activeJobObj?.customer || 'Valued Client';
    const propertyAddr = activeJobObj?.property || 'Subject Property, UK';
    const currentSurveyor = user?.name || activeJobObj?.surveyor || 'Surveyor';
    const jobRef = activeJobObj?.jobNo || activeJobObj?.id || selectedJob;

    if (selectedJob && updateJob) {
      updateJob(selectedJob, {
        status: 'Drafting',
        timelineStep: 8,
        stage: 'DRAFTING',
        customerEmail: targetEmail,
        activityLog: [
          {
            id: Date.now(),
            time: `${new Date().toLocaleDateString('en-GB')}, ${new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}`,
            text: `Technical survey report drafting commenced by Surveyor ${currentSurveyor}. Observations and defect ratings compiling (Stage 8/10).`,
          },
          ...(activeJobObj?.activityLog || []),
        ],
      });
    }

    // 1. Dispatch Customer In-App Notification
    emitNotification({
      role: 'CUSTOMER',
      userId: activeJobObj?.clientId || activeJobObj?.userId,
      recipientEmail: targetEmail,
      jobId: activeJobObj?.dbId || activeJobObj?.id || selectedJob,
      jobRef,
      title: 'ðŸ“ Survey Report Drafting Started',
      desc: `Surveyor ${currentSurveyor} is now drafting your official RICS survey report for ${propertyAddr}.`,
      type: 'booking',
      link: '/customer/track-my-survey',
    }).catch((err) => { console.warn('Surveyor action sync note:', err); });

    // 2. Dispatch Admin In-App Notification
    emitNotification({
      role: 'ADMIN',
      title: `Report Drafting Started — ${jobRef}`,
      desc: `Surveyor ${currentSurveyor} commenced technical report compilation for ${propertyAddr}.`,
      type: 'booking',
      link: `/admin/jobs/${activeJobObj?.id || selectedJob}`,
    }).catch((err) => { console.warn('Surveyor action sync note:', err); });

    // 3. Dispatch Surveyor In-App Notification
    emitNotification({
      role: 'SURVEYOR',
      userId: user?.id || user?.surveyorId,
      title: `Drafting Started — ${jobRef}`,
      desc: `Drafting in progress for ${propertyAddr}. Stage 8/10.`,
      type: 'booking',
      link: '/surveyor/upload-reports',
    }).catch((err) => { console.warn('Surveyor action sync note:', err); });

    // 3. Sync backend stage (backend dispatches post-inspection email)
    api.patch(`/survey-jobs/${activeJobObj?.dbId || activeJobObj?.id || selectedJob}/stage`, {
      newStage: 'DRAFTING',
      reason: `Surveyor ${currentSurveyor} started report drafting.`,
    }).catch((err) => { console.warn('Surveyor action sync note:', err); });

    window.dispatchEvent(new Event('propertygroup_jobs_updated'));
    window.dispatchEvent(new Event('storage'));

    addToast({
      type: 'success',
      title: 'Report Drafting Commenced',
      message: `Technical drafting started for ${jobRef}. Notifications dispatched to Customer and Admin desk.`,
    });
  };

  const handleSubmitAllQA = async () => {
    const activeJobObj = jobs.find((j) => (j.jobNo || j.id) === selectedJob || String(j.id) === String(selectedJob)) || currentJobObj;
    const rawEmail = activeJobObj?.customerEmail || activeJobObj?.clientEmail || activeJobObj?.email || activeJobObj?.client?.email || '';
    const targetEmail = rawEmail.toLowerCase().trim();
    const customerName = activeJobObj?.customer || activeJobObj?.client || 'Valued Client';
    const propertyAddr = activeJobObj?.property || 'Subject Property, UK';
    const currentSurveyor = user?.name || activeJobObj?.surveyor || 'Surveyor';
    const jobRef = activeJobObj?.jobNo || activeJobObj?.id || selectedJob;

    if (selectedJob && updateJob) {
      updateJob(selectedJob, {
        status: 'QA_Review',
        timelineStep: 9,
        stage: 'QA_REVIEW',
        customerEmail: targetEmail,
        activityLog: [
          {
            id: Date.now(),
            time: `${new Date().toLocaleDateString('en-GB')}, ${new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}`,
            text: `Draft condition report and photo evidence submitted to Quality Assurance (QA) Desk by Surveyor ${currentSurveyor}. Awaiting Admin sign-off (Stage 9/10).`,
          },
          ...(activeJobObj?.activityLog || []),
        ],
      });
    }

    // Persist draft report URL + QA submission to backend MySQL (creates single DB notification + sends Admin email)
    const targetBackendId = activeJobObj?.dbId || activeJobObj?.id || selectedJob;
    const matchedFile = uploadedFiles.find((f) => String(f.jobId) === String(selectedJob) && f.url) || uploadedFiles[0];
    const draftReportUrl = matchedFile?.url || null;

    try {
      await surveyorUploadReportsApi.submitDraft(targetBackendId, {
        reportPdfUrl: draftReportUrl,
        conditionSummary: reportStandard,
      });
    } catch {
      await api.patch(`/survey-jobs/${targetBackendId}/stage`, {
        newStage: 'QA_REVIEW',
        reason: `Surveyor ${currentSurveyor} submitted draft report for QA audit.`,
      }).catch((err) => { console.warn('Surveyor action sync note:', err); });
    }

    window.dispatchEvent(new Event('propertygroup_jobs_updated'));
    window.dispatchEvent(new Event('storage'));

    addToast({
      type: 'success',
      title: 'Dispatched for Quality Assurance',
      message: `All condition rating drafts for ${propertyAddr} submitted to QA Desk. Notifications dispatched to Customer and Admin desk.`,
    });
  };

  const handleReleaseToClient = async () => {
    const activeJobObj = jobs.find((j) => (j.jobNo || j.id) === selectedJob || String(j.id) === String(selectedJob)) || currentJobObj;
    const targetBackendId = activeJobObj?.dbId || activeJobObj?.id || selectedJob;
    const matchedFile = uploadedFiles.find((f) => String(f.jobId) === String(selectedJob) && f.url) || uploadedFiles[0];
    const reportUrl = matchedFile?.url || null;

    if (!reportUrl) {
      addToast({
        type: 'error',
        title: 'PDF Required',
        message: 'Please upload the report PDF file first before sending it to the client.',
      });
      return;
    }

    try {
      await surveyorUploadReportsApi.releaseToClient(targetBackendId, {
        reportPdfUrl: reportUrl,
      });

      if (selectedJob && updateJob) {
        updateJob(selectedJob, {
          status: 'Completed',
          timelineStep: 10,
          stage: 'COMPLETE',
          reportPdfUrl: reportUrl,
          activityLog: [
            {
              id: Date.now(),
              time: `${new Date().toLocaleDateString('en-GB')}, ${new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}`,
              text: `Final survey report uploaded directly to client by ${user?.name || 'Surveyor'}. Status marked Completed.`,
            },
            ...(activeJobObj?.activityLog || []),
          ],
        });
      }

      window.dispatchEvent(new Event('propertygroup_jobs_updated'));
      window.dispatchEvent(new Event('storage'));

      addToast({
        type: 'success',
        title: 'Report Uploaded to Client',
        message: 'Report is now available in the client portal and job tracker is marked Completed.',
      });
    } catch (err) {
      addToast({
        type: 'error',
        title: 'Release Failed',
        message: err.response?.data?.message || err.message || 'Could not upload report to client.',
      });
    }
  };

  if (!currentJobObj) {
    return (
      <div className="space-y-6 max-w-5xl mx-auto pb-12">
        <PageHeader
          title="Upload Reports & Submit for Quality Review"
          subtitle="Deliver completed RICS condition reports, photographic evidence, and submit draft reports for Admin QA sign-off."
          breadcrumb={['Surveyor', 'Upload Reports']}
        />

        <div className="bg-white p-12 rounded-3xl border border-slate-200/90 shadow-xs text-center space-y-4">
          <div className="w-16 h-16 bg-purple-50 text-purple-600 rounded-2xl flex items-center justify-center mx-auto">
            <UploadCloud className="w-8 h-8" />
          </div>
          <div className="space-y-1">
            <h3 className="text-lg font-bold text-slate-900">No Reports Awaiting Upload</h3>
            <p className="text-xs text-slate-500 max-w-md mx-auto">
              You currently have no completed inspections awaiting draft report submission or QA approval.
            </p>
          </div>
          <button
            onClick={() => navigate('/surveyor/my-jobs')}
            className="px-4 py-2 bg-[#0B1F4D] text-white rounded-xl text-xs font-bold hover:bg-[#162E6E] transition-colors cursor-pointer"
          >
            View My Allocated Jobs
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-5xl mx-auto pb-12">
      <PageHeader
        title="Upload Reports & Submit for Quality Review"
        subtitle="Deliver completed RICS condition reports, photographic evidence, and submit draft reports for Admin QA sign-off."
        breadcrumb={['Surveyor', 'Upload Reports']}
      />

      {/* Privacy Shield Banner */}
      <div className="bg-blue-50/80 border border-blue-200/90 rounded-2xl p-4 flex items-start gap-2.5 text-xs text-blue-900">
        <ShieldCheck className="w-5 h-5 text-blue-700 shrink-0 mt-0.5" />
        <div className="space-y-0.5">
          <span className="font-bold text-[#0B1F4D] block">
            Direct Report QA Handoff (Privacy Shield Protected)
          </span>
          <p className="text-slate-600">
            Upload your draft/final RICS report PDF directly to your assigned inspection. Customer payment amounts, invoice statuses, and terms signature timestamps are completely isolated from this view.
          </p>
        </div>
      </div>

      <div className="bg-white rounded-3xl border border-slate-200/90 shadow-xs p-6 sm:p-8 space-y-6">
        {/* Job Selector */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Select Assigned Survey Job *
            </label>
            <select
              value={selectedJob}
              onChange={(e) => setSelectedJob(e.target.value)}
              className="w-full px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-900"
            >
              {myJobs.map((j) => {
                const jobRef = j.jobNo || j.id;
                return (
                  <option key={j.id} value={jobRef}>
                    {j.property}{j.customer ? ` — ${j.customer}` : ''}
                  </option>
                );
              })}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Survey Report Standard
            </label>
            <select
              value={reportStandard}
              onChange={(e) => setReportStandard(e.target.value)}
              className="w-full px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-900"
            >
              <option>RICS Level 2 Home Survey (Final Draft)</option>
              <option>RICS Level 3 Building Survey</option>
              <option>Valuation & Rebuild Cost Assessment</option>
              <option>Photographic Defect Schedule Only</option>
            </select>
          </div>
        </div>

        {/* Assigned Property & Access Details Summary Card (Fix for Client Point 5) */}
        {currentJobObj && (() => {
          const dueYmd = currentJobObj.reportDueDateYmd || liveDueDates[currentJobObj.jobNo] || liveDueDates[String(currentJobObj.id)] || null;
          return (
            <div className="bg-gradient-to-br from-slate-50 to-blue-50/50 border border-blue-200/90 rounded-2xl p-5 space-y-4">
              {dueYmd && (
                <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-100 border border-amber-200 text-amber-900 text-xs font-bold">
                  <Clock className="w-3.5 h-3.5 text-amber-700" />
                  <span>
                    Report Due Date:{' '}
                    {new Date(`${dueYmd}T12:00:00Z`).toLocaleDateString('en-GB', {
                      day: '2-digit',
                      month: 'short',
                      year: 'numeric',
                      timeZone: 'Europe/London',
                    })}
                  </span>
                </div>
              )}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-blue-100">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs font-bold text-emerald-800 bg-emerald-100/90 px-2.5 py-0.5 rounded-full">
                      {currentJobObj.status || 'Active Inspection'}
                    </span>
                    <span className="text-xs font-semibold text-blue-700 bg-blue-100/70 px-2.5 py-0.5 rounded-full">
                      {currentJobObj.surveyType || 'RICS Level 2 Home Survey'}
                    </span>
                  </div>
                  <h3 className="text-sm sm:text-base font-bold text-slate-900 mt-2 flex items-center gap-1.5">
                    <MapPin className="w-4 h-4 text-[#2563EB] shrink-0" />
                    <span>{currentJobObj.property}, {currentJobObj.location || currentJobObj.postcode || 'UK'}</span>
                  </h3>
                </div>

                <div className="flex items-center gap-2">
                  <a
                    href={`https://maps.google.com/?q=${encodeURIComponent(`${currentJobObj.property} ${currentJobObj.location || ''}`)}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-3 py-1.5 bg-white border border-slate-200 hover:bg-slate-100 text-slate-700 rounded-xl text-xs font-bold flex items-center gap-1.5 shrink-0 transition-colors shadow-2xs"
                  >
                    <Navigation className="w-3.5 h-3.5 text-[#2563EB]" />
                    <span>Google Map</span>
                  </a>
                  <button
                    type="button"
                    onClick={() => navigate(`/surveyor/my-jobs?viewJob=${currentJobObj.jobNo || currentJobObj.id}`)}
                    className="px-3 py-1.5 bg-[#0B1F4D] hover:bg-[#162E6E] text-white rounded-xl text-xs font-bold flex items-center gap-1.5 shrink-0 transition-colors shadow-xs"
                  >
                    <Eye className="w-3.5 h-3.5" />
                    <span>Full Job Specs</span>
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
                {/* Inspection Schedule */}
                <div className="bg-white/95 p-3.5 rounded-xl border border-slate-200/90 space-y-1 shadow-2xs">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block flex items-center gap-1">
                    <CalendarIcon className="w-3 h-3 text-[#2563EB]" />
                    Scheduled Inspection
                  </span>
                  <p className="font-bold text-slate-900">{currentJobObj.date || 'Pending Allocation'}</p>
                  <p className="text-[11px] text-slate-500 font-mono">Slot: {currentJobObj.timeSlot || '10:00 AM - 01:00 PM'}</p>
                </div>

                {/* Key Access & Protocol */}
                <div className="bg-amber-50/90 p-3.5 rounded-xl border border-amber-200 space-y-1 shadow-2xs">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-amber-800 block flex items-center gap-1">
                    <Key className="w-3 h-3 text-amber-600" />
                    Key Access & Entry Protocol
                  </span>
                  <p className="font-semibold text-slate-800 text-[11px] leading-relaxed">
                    {currentJobObj.accessInstructions || currentJobObj.keyCollectionDetails || currentJobObj.accessNotes || currentJobObj.propertyDetails?.accessDetails || 'No access details recorded'}
                  </p>
                </div>

                {/* Client / Site Debrief Contact */}
                <div className="bg-white/95 p-3.5 rounded-xl border border-slate-200/90 space-y-1 shadow-2xs">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block flex items-center gap-1">
                    <Phone className="w-3 h-3 text-emerald-600" />
                    On-Site Client Contact
                  </span>
                  <p className="font-bold text-slate-900">{currentJobObj.customer || currentJobObj.client || 'Client On Record'}</p>
                  <p className="text-[11px] text-slate-600 font-mono">Tel: {currentJobObj.customerPhone || '020 8944 4000'}</p>
                </div>
              </div>
            </div>
          );
        })()}

        {/* Dropzone */}
        <div
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
          className={`border-2 border-dashed rounded-3xl p-8 sm:p-12 text-center transition-all cursor-pointer ${isDragging
            ? 'border-[#2563EB] bg-blue-50/50'
            : 'border-slate-300 hover:border-slate-400 bg-slate-50/50'
            }`}
          onClick={() => document.getElementById('report-file-input')?.click()}
        >
          <input
            id="report-file-input"
            type="file"
            multiple
            className="hidden"
            onChange={handleFileInput}
          />
          <div className="max-w-md mx-auto space-y-3">
            <div className="w-14 h-14 mx-auto rounded-2xl bg-blue-100/70 text-[#2563EB] flex items-center justify-center">
              <UploadCloud className="w-7 h-7" />
            </div>
            <div>
              <p className="text-sm font-bold text-slate-800">
                Drag and drop PDF report, Word templates, or photo archives
              </p>
              <p className="text-xs text-slate-500 mt-1">
                Supports PDF, DOCX, ZIP up to 50MB per file
              </p>
            </div>
            <button
              type="button"
              className="px-4 py-2 bg-white text-[#0B1F4D] rounded-xl text-xs font-bold border border-slate-200 hover:bg-slate-50 shadow-xs pointer-events-none"
            >
              Browse Local Files
            </button>
          </div>
        </div>

        {/* Uploaded Documents Table */}
        <div className="space-y-3 pt-2">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <h4 className="text-xs font-bold text-[#0B1F4D] uppercase tracking-wider">
              Pending QA Documents ({uploadedFiles.length})
            </h4>
            <div className="flex flex-wrap items-center gap-2">
              {isCompleted ? (
                <div className="px-4 py-2 bg-emerald-50 text-emerald-800 border border-emerald-300 rounded-xl text-xs font-bold flex items-center gap-1.5 shadow-2xs">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                  <span>Report Released to Client &amp; Completed ✓</span>
                </div>
              ) : isQaReviewSubmitted ? (
                <>
                  <div className="px-3.5 py-2 rounded-xl text-xs font-bold bg-slate-100 text-slate-600 flex items-center gap-1.5 border border-slate-200 shadow-2xs">
                    <Check className="w-3.5 h-3.5 text-slate-500" />
                    <span>Drafting Concluded ✓</span>
                  </div>
                  <div className="px-4 py-2 bg-emerald-50 text-emerald-800 border border-emerald-300 rounded-xl text-xs font-bold flex items-center gap-1.5 shadow-2xs">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                    <span>Submitted to Admin QA Review ✓</span>
                  </div>
                  {directReleaseEnabled && (
                    <button
                      type="button"
                      onClick={handleReleaseToClient}
                      className="px-4 py-2 bg-[#0B1F4D] hover:bg-[#162E6E] text-white rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer shadow-xs"
                    >
                      <UploadCloud className="w-4 h-4" />
                      <span>Upload Report to Client</span>
                    </button>
                  )}
                </>
              ) : isDraftingActive ? (
                <>
                  <div className="px-3.5 py-2 rounded-xl text-xs font-bold bg-blue-50 text-blue-800 border border-blue-200 flex items-center gap-1.5 shadow-2xs">
                    <Sparkles className="w-4 h-4 text-blue-600 animate-pulse" />
                    <span>Drafting in Progress âœ“</span>
                  </div>
                  <button
                    type="button"
                    onClick={handleSubmitAllQA}
                    className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold transition-all shadow-md shadow-emerald-600/20 flex items-center gap-1.5 cursor-pointer ring-2 ring-emerald-500/30"
                  >
                    <ShieldCheck className="w-4 h-4" />
                    <span>Submit to QA (Stage 9) &rarr;</span>
                  </button>
                  {directReleaseEnabled && (
                    <button
                      type="button"
                      onClick={handleReleaseToClient}
                      className="px-4 py-2 bg-[#0B1F4D] hover:bg-[#162E6E] text-white rounded-xl text-xs font-bold transition-all shadow-md flex items-center gap-1.5 cursor-pointer"
                    >
                      <UploadCloud className="w-4 h-4" />
                      <span>Upload Report to Client</span>
                    </button>
                  )}
                </>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={handleStartDrafting}
                    className="px-3.5 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold transition-all shadow-xs flex items-center gap-1.5 cursor-pointer ring-2 ring-blue-500/30"
                  >
                    <Sparkles className="w-4 h-4" />
                    <span>Start Drafting (Stage 8)</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleSubmitAllQA}
                    className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-200 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer"
                  >
                    <ShieldCheck className="w-4 h-4 text-slate-500" />
                    <span>Submit to QA (Stage 9)</span>
                  </button>
                  {directReleaseEnabled && (
                    <button
                      type="button"
                      onClick={handleReleaseToClient}
                      className="px-4 py-2 bg-[#0B1F4D] hover:bg-[#162E6E] text-white rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer shadow-xs"
                    >
                      <UploadCloud className="w-4 h-4" />
                      <span>Upload Report to Client</span>
                    </button>
                  )}
                </>
              )}
            </div>
          </div>

          <div className="space-y-2">
            {uploadedFiles.map((f, idx) => (
              <div
                key={idx}
                className="p-4 rounded-2xl bg-slate-50 border border-slate-200/80 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
              >
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-xl bg-white border border-slate-200 flex items-center justify-center text-slate-600 shrink-0">
                    <FileText className="w-4 h-4" />
                  </div>
                  <div>
                    <div className="font-bold text-slate-900">{f.name}</div>
                    <div className="text-[11px] text-slate-400">
                      {f.size} • Uploaded {f.date} • Assigned to {f.jobId}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <span className="px-2.5 py-1 rounded-full text-[11px] font-bold bg-amber-50 text-amber-800 border border-amber-200">
                    {f.status}
                  </span>
                  <button
                    onClick={() => {
                      setUploadedFiles(uploadedFiles.filter((_, i) => i !== idx));
                      addToast({ type: 'info', title: 'File Removed', message: f.name });
                    }}
                    className="p-2 text-slate-400 hover:text-rose-600 rounded-lg hover:bg-white cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};

// ==========================================
// 5. SURVEYOR AVAILABILITY & HOLIDAYS PAGE
// ==========================================
export const SurveyorAvailabilityPage = () => {
  const { addToast } = useToast();
  const WEEKDAY_MAP = {
    Sunday: 0,
    Monday: 1,
    Tuesday: 2,
    Wednesday: 3,
    Thursday: 4,
    Friday: 5,
    Saturday: 6,
  };

  const [workingDays, setWorkingDays] = useState({
    Monday: true,
    Tuesday: true,
    Wednesday: true,
    Thursday: true,
    Friday: true,
    Saturday: false,
    Sunday: false,
  });

  const [dailyCapacity, setDailyCapacity] = useState('2');
  const [postcodes, setPostcodes] = useState('GU, KT, SW, W, WC, NW');
  const [dbWindows, setDbWindows] = useState([]);
  const [holidays, setHolidays] = useState([]);
  const [savingAvail, setSavingAvail] = useState(false);
  const [savingHoliday, setSavingHoliday] = useState(false);

  const loadScheduleData = useCallback(() => {
    surveyorAvailabilityApi.getAvailability()
      .then((res) => {
        const prof = res?.data?.profile || res?.profile || res?.data;
        if (prof?.postcodesCovered) setPostcodes(prof.postcodesCovered);
        if (prof?.maxLoad) setDailyCapacity(String(prof.maxLoad));
      })
      .catch((err) => { console.warn('Surveyor API fetch note:', err); });

    surveyorAvailabilityApi.getScheduleConfig()
      .then((res) => {
        const data = res?.data?.data || res?.data || res || {};
        const windows = Array.isArray(data.availabilities) ? data.availabilities : [];
        const timeOffs = Array.isArray(data.timeOffs) ? data.timeOffs : [];
        setDbWindows(windows);
        if (windows.length > 0) {
          const activeWeekdays = new Set(windows.map((w) => w.weekday));
          setWorkingDays({
            Monday: activeWeekdays.has(1),
            Tuesday: activeWeekdays.has(2),
            Wednesday: activeWeekdays.has(3),
            Thursday: activeWeekdays.has(4),
            Friday: activeWeekdays.has(5),
            Saturday: activeWeekdays.has(6),
            Sunday: activeWeekdays.has(0),
          });
        }
        setHolidays(
          timeOffs.map((t) => {
            const rawReason = t.reason || 'Blocked Time Off';
            const isPending = rawReason.startsWith('[PENDING APPROVAL]');
            return {
              id: t.id,
              label: rawReason.replace(/^\[PENDING APPROVAL\]\s*/i, ''),
              dates: `${new Date(t.from).toLocaleDateString('en-GB')} – ${new Date(t.to).toLocaleDateString('en-GB')}`,
              status: isPending ? 'Pending Approval' : 'Logged',
            };
          })
        );
      })
      .catch((err) => { console.warn('Schedule config fetch note:', err); });
  }, []);

  useEffect(() => {
    loadScheduleData();
  }, [loadScheduleData]);

  const [isHolidayModalOpen, setIsHolidayModalOpen] = useState(false);
  const [newHoliday, setNewHoliday] = useState({ label: '', from: '', to: '' });
  const holidayToRef = useRef(null);

  const toggleDay = (day) => {
    setWorkingDays((prev) => ({ ...prev, [day]: !prev[day] }));
  };

  const handleSaveAvailability = async (e) => {
    e.preventDefault();
    setSavingAvail(true);
    try {
      await surveyorAvailabilityApi.updateAvailability({
        postcodesCovered: postcodes,
        maxLoad: parseInt(dailyCapacity, 10) || 2,
      });

      const ops = [];
      for (const [dayName, weekday] of Object.entries(WEEKDAY_MAP)) {
        const isChecked = Boolean(workingDays[dayName]);
        const existingForDay = dbWindows.filter((w) => w.weekday === weekday);
        if (isChecked && existingForDay.length === 0) {
          ops.push(surveyorAvailabilityApi.addWindow({ weekday, startTime: '09:00', endTime: '17:00' }));
        } else if (!isChecked && existingForDay.length > 0) {
          existingForDay.forEach((w) => ops.push(surveyorAvailabilityApi.deleteWindow(w.id)));
        }
      }
      if (ops.length > 0) await Promise.all(ops);

      triggerLiveRefresh({ event: 'CALENDAR_UPDATED' });
      loadScheduleData();
      addToast({
        type: 'success',
        title: 'Schedule Updated',
        message: 'Working days, daily inspection volume, and postcode sectors synced with Admin Calendar.',
      });
    } catch (err) {
      addToast({
        type: 'error',
        title: 'Update Failed',
        message: err?.message || 'Could not save working availability.',
      });
    } finally {
      setSavingAvail(false);
    }
  };

  const handleAddHoliday = async (e) => {
    e.preventDefault();
    if (!newHoliday.label || !newHoliday.from || !newHoliday.to) {
      addToast({ type: 'error', title: 'Missing Fields', message: 'Please enter reason, start date, and end date.' });
      return;
    }
    setSavingHoliday(true);
    try {
      await surveyorAvailabilityApi.addTimeOff({
        from: `${newHoliday.from}T00:00:00Z`,
        to: `${newHoliday.to}T23:59:59Z`,
        reason: newHoliday.label,
      });
      setIsHolidayModalOpen(false);
      setNewHoliday({ label: '', from: '', to: '' });
      triggerLiveRefresh({ event: 'CALENDAR_UPDATED' });
      loadScheduleData();
      addToast({
        type: 'success',
        title: 'Leave Dates Logged',
        message: 'Holiday dates blocked out on Admin & customer booking calendar.',
      });
    } catch (err) {
      addToast({
        type: 'error',
        title: 'Failed to Log Leave',
        message: err?.message || 'Could not save holiday dates.',
      });
    } finally {
      setSavingHoliday(false);
    }
  };

  const handleDeleteHoliday = async (id) => {
    try {
      await surveyorAvailabilityApi.deleteTimeOff(id);
      triggerLiveRefresh({ event: 'CALENDAR_UPDATED' });
      loadScheduleData();
      addToast({ type: 'success', title: 'Leave Removed', message: 'Blocked dates removed from calendar.' });
    } catch (err) {
      addToast({ type: 'error', title: 'Remove Failed', message: err?.message || 'Could not remove leave.' });
    }
  };

  return (
    <div className="space-y-6 max-w-4xl mx-auto pb-12">
      <PageHeader
        title="My Availability & Annual Leave"
        subtitle="Configure your active field working days, daily capacity cap, and manage holiday schedules."
        breadcrumb={['Surveyor', 'My Availability']}
      />

      {/* Working Days & Capacity Form */}
      <form onSubmit={handleSaveAvailability} className="bg-white p-6 sm:p-8 rounded-3xl border border-slate-200/90 shadow-xs space-y-6 text-xs">
        <div className="space-y-3">
          <label className="block font-bold text-slate-800 uppercase tracking-wider text-[11px]">
            Working Days (Field Inspections)
          </label>
          <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-7 gap-2">
            {Object.keys(workingDays).map((day) => (
              <button
                key={day}
                type="button"
                onClick={() => toggleDay(day)}
                className={`p-3 rounded-2xl border text-xs font-bold transition-all cursor-pointer ${workingDays[day]
                  ? 'bg-[#0B1F4D] text-white border-[#0B1F4D] shadow-xs'
                  : 'bg-slate-50 text-slate-400 border-slate-200 hover:bg-slate-100'
                  }`}
              >
                <div>{day.slice(0, 3)}</div>
                <div className="text-[10px] font-normal mt-0.5">
                  {workingDays[day] ? 'Active' : 'Off'}
                </div>
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-slate-100">
          <div>
            <label className="block font-semibold text-slate-700 mb-1">
              Maximum Inspections per Day (Capacity Cap)
            </label>
            <select
              value={dailyCapacity}
              onChange={(e) => setDailyCapacity(e.target.value)}
              className="w-full px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl font-bold text-slate-900"
            >
              <option value="1">1 Comprehensive Inspection (Level 3 or Commercial)</option>
              <option value="2">2 Standard Inspections (Level 2 Home Surveys)</option>
              <option value="3">3 Rapid Inspections / Valuations (Maximum)</option>
            </select>
          </div>

          <div>
            <label className="block font-semibold text-slate-700 mb-1">
              Assigned Postcode Sectors
            </label>
            <input
              type="text"
              value={postcodes}
              onChange={(e) => setPostcodes(e.target.value)}
              className="w-full px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl font-mono text-slate-900"
            />
          </div>
        </div>

        <div className="flex justify-end pt-2">
          <button
            type="submit"
            disabled={savingAvail}
            className="px-5 py-2.5 bg-[#0B1F4D] text-white text-xs font-bold rounded-xl hover:bg-[#162E6E] disabled:opacity-50 cursor-pointer"
          >
            {savingAvail ? 'Saving...' : 'Save Working Availability'}
          </button>
        </div>
      </form>

      {/* Annual Leave & Holidays Card (Point 14) */}
      <div className="bg-white p-6 sm:p-8 rounded-3xl border border-slate-200/90 shadow-xs space-y-4">
        <div className="flex items-center justify-between pb-3 border-b border-slate-100">
          <div>
            <h4 className="text-sm font-bold text-[#0B1F4D]">
              Annual Leave & Blocked Calendar Dates
            </h4>
            <p className="text-xs text-slate-500">
              Dates marked here will automatically be excluded from client booking slots.
            </p>
          </div>

          <button
            onClick={() => setIsHolidayModalOpen(true)}
            className="px-3.5 py-2 bg-[#0B1F4D] hover:bg-[#162E6E] text-white text-xs font-bold rounded-xl flex items-center gap-1.5 cursor-pointer shadow-xs"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Book Holiday / Leave</span>
          </button>
        </div>

        <div className="space-y-2">
          {holidays.length === 0 ? (
            <p className="text-xs text-slate-400 py-3 text-center">No leave or blocked dates logged.</p>
          ) : (
            holidays.map((h) => (
              <div
                key={h.id}
                className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200/80 flex items-center justify-between gap-2 text-xs"
              >
                <div>
                  <strong className="text-slate-900 block">{h.label}</strong>
                  <span className="text-[11px] text-slate-500">{h.dates}</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold ${h.status === 'Pending Approval' ? 'bg-amber-100 text-amber-800' : 'bg-emerald-100 text-emerald-800'
                    }`}>
                    {h.status}
                  </span>
                  <button
                    type="button"
                    onClick={() => handleDeleteHoliday(h.id)}
                    className="text-rose-600 hover:underline text-[11px] font-semibold cursor-pointer"
                  >
                    Remove
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </div>

      {/* Holiday Booking Modal */}
      {isHolidayModalOpen && (
        <Modal
          isOpen={isHolidayModalOpen}
          onClose={() => setIsHolidayModalOpen(false)}
          title="Log Surveyor Annual Leave"
          subtitle="Block out dates on the central booking dispatch calendar."
          maxWidth="max-w-md"
          footer={
            <div className="flex justify-end gap-2 w-full">
              <button
                type="button"
                onClick={() => setIsHolidayModalOpen(false)}
                className="px-4 py-2 rounded-xl bg-slate-100 text-xs font-bold text-slate-700 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={savingHoliday}
                onClick={handleAddHoliday}
                className="px-4 py-2 rounded-xl bg-[#0B1F4D] text-xs font-bold text-white disabled:opacity-50 cursor-pointer"
              >
                {savingHoliday ? 'Saving...' : 'Confirm Leave'}
              </button>
            </div>
          }
        >
          <div className="space-y-3 text-xs">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Reason / Description</label>
              <input
                type="text"
                placeholder="e.g. Annual Leave, CPD Training"
                value={newHoliday.label}
                onChange={(e) => setNewHoliday({ ...newHoliday, label: e.target.value })}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">From Date</label>
                <input
                  type="date"
                  value={newHoliday.from}
                  onChange={(e) => {
                    const nextFrom = e.target.value;
                    setNewHoliday((p) => ({
                      ...p,
                      from: nextFrom,
                      to: !p.to || p.to < nextFrom ? nextFrom : p.to,
                    }));
                    if (nextFrom) {
                      setTimeout(() => {
                        holidayToRef.current?.focus();
                        try { holidayToRef.current?.showPicker?.(); } catch { }
                      }, 0);
                    }
                  }}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">To Date</label>
                <input
                  ref={holidayToRef}
                  type="date"
                  min={newHoliday.from || undefined}
                  value={newHoliday.to}
                  onChange={(e) => setNewHoliday({ ...newHoliday, to: e.target.value })}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl"
                />
              </div>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
};
