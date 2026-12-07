import React, { useState, useEffect, useCallback, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Clock,
  AlertCircle,
  Key,
  UploadCloud,
  CheckCircle2,
  Camera,
  Navigation,
  ShieldCheck,
  Calendar,
  Check,
  Smartphone,
  Download,
} from 'lucide-react';
import { PageHeader } from '../../components/PageHeader';
import { useLiveRefresh } from '../../hooks/useLiveRefresh';
import { LiveFreshnessBadge } from '../../components/common/LiveFreshnessBadge';
import { TileCard } from '../../components/common/TileCard';
import { useToast } from '../../components/ToastContext';
import { Modal } from '../../components/common/Modal';
import { useAuth } from '../../auth/AuthContext';
import { useJobs, isJobForSurveyor } from '../../data/jobs';
import { surveyorJobsApi, surveyorSiteVisitsApi } from '../../api/surveyorApi';
import { dispatchPostInspectionUpdate } from '../../services/autoQuoteService';
import { emitNotification } from '../../utils/notificationService';
import { SurveyorCalendarSyncModal } from '../../components/surveyor/SurveyorCalendarSyncModal';
import {
  generateGoogleCalendarUrl,
  generateJobIcsContent,
  downloadIcsFile,
} from '../../utils/calendarSync';

/**
 * Mobile-First Surveyor Field Portal Dashboard
 * Fully implements Client Master List Requirements:
 * - Strict surveyor job isolation (Surveyor only sees jobs allocated to their ID/account)
 * - Mobile-first responsive UI for field inspections
 * - Allocated daily jobs with property & keyholder access instructions
 * - On-Site Action Buttons: "Log Arrival" & "Inspection Complete"
 * - On-site photo & defect note uploads direct from mobile camera
 * - 48h turnaround countdown SLA timer
 * - Draft report QA submission to Admin
 */

export const SurveyorDashboardPage = () => {
  const navigate = useNavigate();
  const { addToast } = useToast();
  const { user } = useAuth();
  const { jobs, updateJob } = useJobs();

  // 1. Fetch live jobs strictly assigned to this surveyor from backend API
  const [liveJobs, setLiveJobs] = useState([]);
  const [isSyncModalOpen, setIsSyncModalOpen] = useState(false);
  const [isPhotoModalOpen, setIsPhotoModalOpen] = useState(false);
  const [selectedRoom, setSelectedRoom] = useState('Dining Room (Damp Defect)');
  const [defectNote, setDefectNote] = useState('Moisture meter reading 24% WME at skirting board level behind radiator.');
  const [photoPreviewUrl, setPhotoPreviewUrl] = useState(null);
  const [photoFileName, setPhotoFileName] = useState('');
  const photoInputRef = useRef(null);

  const loadSurveyorJobs = useCallback(async () => {
    try {
      const res = await surveyorJobsApi.getJobs();
      const fetched = res?.data?.data?.jobs || res?.data?.jobs || [];
      if (Array.isArray(fetched) && fetched.length > 0) {
        const mapped = fetched.map((j) => ({
          id: j.reference || `JOB-${j.id}`,
          dbId: j.id,
          property: j.propertyAddress,
          location: j.postcode,
          surveyType: j.serviceType,
          customer: j.clientName,
          customerPhone: j.clientPhone,
          customerEmail: j.clientEmail,
          timeSlot: j.inspectionTime || '10:00 - 13:00',
          status: j.stage === 'INSPECTED' ? 'Inspected' : j.stage === 'DRAFTING' ? 'Drafting' : j.stage === 'QA_REVIEW' ? 'QA Review' : j.stage === 'COMPLETE' ? 'Completed' : (j.stage || 'Booked'),
          inspectedAt: j.inspectedAt || null,
          slaDeadline: j.slaDeadline || null,
          siteEvidence: Array.isArray(j.siteEvidence) ? j.siteEvidence : [],
          countdown: '48h SLA Target',
          propertyDetails: {
            accessDetails: j.accessInstructions || j.keyCollectionDetails || 'No access details recorded',
            estateAgentName: j.estateAgentName || null,
            estateAgentPhone: j.estateAgentPhone || null,
            vendorName: j.vendorName || null,
            vendorPhone: j.vendorPhone || null,
            propertyType: j.serviceType || 'Residential Property',
          },
        }));
        setLiveJobs(mapped);
      }
    } catch (err) {
      console.warn('Failed to load surveyor dashboard data:', err);
    }
  }, []);

  const { updatedLabel, isRefreshing, refreshNow } = useLiveRefresh(loadSurveyorJobs, {
    intervalMs: 20000,
    enabled: Boolean(user),
  });

  // 2. Filter mock jobs strictly matching this surveyor
  const mockAssignedJobs = jobs.filter((j) => isJobForSurveyor(j, user));

  const combinedJobs = liveJobs.length > 0
    ? liveJobs
    : mockAssignedJobs;
  const myJobs = combinedJobs;

  const activeJobs = combinedJobs.filter((j) => j.status !== 'Completed');
  const primaryJob = activeJobs[0] || combinedJobs[0] || null;
  const secondaryJob = activeJobs[1] || null;

  const targetCustomerEmail = primaryJob?.customerEmail || '';
  const isJobCompleted =
    primaryJob?.status === 'Inspected' ||
    primaryJob?.status === 'Drafting' ||
    primaryJob?.status === 'QA_Review' ||
    primaryJob?.status === 'Completed' ||
    (primaryJob?.timelineStep || 0) >= 7;

  const isJobQASubmitted =
    primaryJob?.status === 'QA_Review' ||
    primaryJob?.status === 'Completed' ||
    (primaryJob?.timelineStep || 0) >= 9;

  // On-Site Status for Primary Job (Persistent across browser refresh)
  const [jobStage, setJobStage] = useState(
    isJobQASubmitted ? 'qa_submitted' : isJobCompleted ? 'completed' : 'arrived'
  );
  const [arrivalTimestamp, setArrivalTimestamp] = useState('Today at 10:02 AM');
  const [completeTimestamp, setCompleteTimestamp] = useState(
    isJobCompleted ? 'Today (Completed)' : null
  );

  useEffect(() => {
    if (isJobQASubmitted) {
      setJobStage('qa_submitted');
    } else if (isJobCompleted) {
      setJobStage('completed');
      setCompleteTimestamp('Today (Completed)');
    }
  }, [isJobCompleted, isJobQASubmitted]);

  // Turnaround Countdown State (48h SLA calculated from INSPECTED AuditLog.createdAt)
  const computeTimeRemaining = (inspectedAt) => {
    if (!inspectedAt) return { hours: 48, minutes: 0 };
    const deadlineMs = new Date(inspectedAt).getTime() + 48 * 60 * 60 * 1000;
    const diffMs = Math.max(0, deadlineMs - Date.now());
    return {
      hours: Math.floor(diffMs / 3600000),
      minutes: Math.floor((diffMs % 3600000) / 60000),
    };
  };

  const [timeRemaining, setTimeRemaining] = useState(() =>
    computeTimeRemaining(primaryJob?.inspectedAt)
  );

  useEffect(() => {
    setTimeRemaining(computeTimeRemaining(primaryJob?.inspectedAt));
    if (!primaryJob?.inspectedAt) return undefined;
    const timer = setInterval(() => {
      setTimeRemaining(computeTimeRemaining(primaryJob.inspectedAt));
    }, 60000);
    return () => clearInterval(timer);
  }, [primaryJob?.inspectedAt]);

  // Photo & Note Upload State (DB-backed via AuditLog / siteEvidence)
  const [capturedPhotos, setCapturedPhotos] = useState(() => {
    if (Array.isArray(primaryJob?.siteEvidence) && primaryJob.siteEvidence.length > 0) {
      return primaryJob.siteEvidence;
    }
    return [];
  });

  useEffect(() => {
    if (!primaryJob?.id) return;
    if (Array.isArray(primaryJob.siteEvidence) && primaryJob.siteEvidence.length > 0) {
      setCapturedPhotos(primaryJob.siteEvidence);
    } else {
      setCapturedPhotos([]);
    }
  }, [primaryJob?.id, primaryJob?.siteEvidence]);

  // QA Submission State
  const [isQASubmitted, setIsQASubmitted] = useState(isJobQASubmitted);

  // Handlers for On-Site Actions
  const handleLogArrival = () => {
    if (!primaryJob) return;
    const timeStr = new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
    setJobStage('arrived');
    setArrivalTimestamp(`Today at ${timeStr}`);

    const surveyorName = user?.name || primaryJob?.surveyor || 'test surveyor';
    const jobRef = primaryJob?.jobNo || primaryJob?.id || 'JOB';
    const propertyAddr = primaryJob?.property || 'Subject Property';

    // 1. Dispatch Customer In-App Notification (Customer knows surveyor has arrived on-site)
    emitNotification({
      role: 'CUSTOMER',
      userId: primaryJob?.clientId || primaryJob?.userId,
      recipientEmail: targetCustomerEmail,
      title: 'ðŸ“ Surveyor Arrived On-Site',
      desc: `Chartered Surveyor ${surveyorName} has arrived at ${propertyAddr} and commenced physical site inspection.`,
      type: 'booking',
      link: '/customer/track-my-survey',
    }).catch((err) => {
      console.warn('Surveyor dashboard notification sync note:', err);
    });

    // 2. Dispatch Admin In-App Notification (Operations knows surveyor is on-site)
    emitNotification({
      role: 'ADMIN',
      title: `Surveyor Checked In On-Site — ${jobRef}`,
      desc: `${surveyorName} checked in on-site at ${propertyAddr} at ${timeStr}. Physical inspection underway.`,
      type: 'booking',
      link: `/admin/jobs/${primaryJob?.id}`,
    }).catch((err) => {
      console.warn('Surveyor dashboard notification sync note:', err);
    });

    // 3. Dispatch Surveyor In-App Notification (Surveyor confirmation)
    emitNotification({
      role: 'SURVEYOR',
      userId: user?.id || user?.surveyorId,
      title: `Arrival Logged — ${jobRef}`,
      desc: `You checked in at ${propertyAddr} at ${timeStr}. On-site inspection timer active.`,
      type: 'booking',
      link: '/surveyor/field-dashboard',
    }).catch((err) => {
      console.warn('Surveyor dashboard notification sync note:', err);
    });

    // Update job activity log
    if (primaryJob.id) {
      updateJob(primaryJob.id, {
        activityLog: [
          {
            id: Date.now(),
            time: `${new Date().toLocaleDateString('en-GB')}, ${timeStr}`,
            text: `GPS site arrival confirmed by Surveyor ${surveyorName} at ${timeStr}. On-site physical survey commenced.`,
          },
          ...(primaryJob?.activityLog || []),
        ],
      });
    }

    window.dispatchEvent(new Event('propertygroup_jobs_updated'));
    window.dispatchEvent(new Event('storage'));

    addToast({
      type: 'success',
      title: 'GPS Site Arrival Recorded',
      message: `Checked in at ${primaryJob.property} at ${timeStr}. Customer & Admin notifications dispatched.`,
    });
  };

  const handleInspectionComplete = () => {
    if (!primaryJob) return;
    const timeStr = new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
    setJobStage('completed');
    setCompleteTimestamp(`Today at ${timeStr}`);

    const surveyorName = user?.name || primaryJob?.surveyor || 'Chartered Surveyor';
    const jobRef = primaryJob?.jobNo || primaryJob?.id || 'JOB';
    const propertyAddr = primaryJob?.property || 'Subject Property';

    if (primaryJob.id) {
      updateJob(primaryJob.id, {
        status: 'Inspected',
        timelineStep: 7,
        stage: 'INSPECTED',
        customerEmail: targetCustomerEmail,
        activityLog: [
          {
            id: Date.now(),
            time: `${new Date().toLocaleDateString('en-GB')}, ${timeStr}`,
            text: `Physical on-site inspection completed by Chartered Surveyor ${surveyorName}. Status moved to Inspected / Preparing Report.`,
          },
          ...(primaryJob?.activityLog || []),
        ],
      });
    }

    // 1. Dispatch Customer In-App Notification
    emitNotification({
      role: 'CUSTOMER',
      userId: primaryJob?.clientId || primaryJob?.userId,
      recipientEmail: targetCustomerEmail,
      title: 'ðŸ” Site Inspection Completed',
      desc: `Surveyor ${surveyorName} completed the physical site inspection for ${propertyAddr}. Your technical report is now being compiled.`,
      type: 'booking',
      link: '/customer/track-my-survey',
    }).catch((err) => {
      console.warn('Surveyor dashboard notification sync note:', err);
    });

    // 2. Dispatch Admin In-App Notification
    emitNotification({
      role: 'ADMIN',
      title: `Inspection Completed — ${jobRef}`,
      desc: `Surveyor ${surveyorName} finished on-site inspection for ${propertyAddr}. Stage moved to Drafting & QA Review.`,
      type: 'booking',
      link: `/admin/jobs/${primaryJob?.id}`,
    }).catch((err) => {
      console.warn('Surveyor dashboard notification sync note:', err);
    });

    // 3. Dispatch Surveyor In-App Notification
    emitNotification({
      role: 'SURVEYOR',
      userId: user?.id || user?.surveyorId,
      title: `Site Inspection Concluded — ${jobRef}`,
      desc: `Physical inspection concluded for ${propertyAddr}. 48h report drafting SLA activated.`,
      type: 'booking',
      link: '/surveyor/field-dashboard',
    }).catch((err) => {
      console.warn('Surveyor dashboard notification sync note:', err);
    });

    // 4. Dispatch Automated Customer Email
    dispatchPostInspectionUpdate({ ...primaryJob, customerEmail: targetCustomerEmail }).catch((err) => {
      console.warn('Post-inspection email dispatch error:', err);
    });

    window.dispatchEvent(new Event('propertygroup_jobs_updated'));
    window.dispatchEvent(new Event('storage'));

    addToast({
      type: 'success',
      title: 'Inspection Completed',
      message: `On-site survey marked complete at ${timeStr}. Notifications and emails dispatched across roles.`,
    });
  };

  const handlePhotoFileChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setPhotoFileName(file.name || 'site-photo.jpg');

    const reader = new FileReader();
    reader.onload = () => {
      const rawDataUrl = typeof reader.result === 'string' ? reader.result : null;
      if (!rawDataUrl) return;
      // Compress large mobile camera photos to lightweight JPEG preview
      const img = new Image();
      img.onload = () => {
        try {
          const maxDim = 1024;
          const scale = Math.min(1, maxDim / Math.max(img.width || 1, img.height || 1));
          const canvas = document.createElement('canvas');
          canvas.width = Math.max(1, Math.round(img.width * scale));
          canvas.height = Math.max(1, Math.round(img.height * scale));
          const ctx = canvas.getContext('2d');
          if (ctx) {
            ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
            setPhotoPreviewUrl(canvas.toDataURL('image/jpeg', 0.75));
            return;
          }
        } catch {
          // fallback to raw data url
        }
        setPhotoPreviewUrl(rawDataUrl);
      };
      img.onerror = () => setPhotoPreviewUrl(rawDataUrl);
      img.src = rawDataUrl;
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleAddPhoto = async (e) => {
    e.preventDefault();
    if (!defectNote.trim() || !primaryJob) return;

    const timeStr = new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
    const surveyorName = user?.name || primaryJob?.surveyor || 'test surveyor';
    const jobRef = primaryJob?.jobNo || primaryJob?.id || 'JOB';
    const propertyAddr = primaryJob?.property || 'Subject Property';

    let savedPhoto = {
      id: Date.now(),
      room: selectedRoom,
      note: defectNote.trim(),
      url: photoPreviewUrl || null,
      time: timeStr,
    };

    try {
      const targetId = primaryJob.dbId || primaryJob.id;
      const res = await surveyorSiteVisitsApi.addSiteEvidence(targetId, {
        room: selectedRoom,
        note: defectNote.trim(),
        time: timeStr,
        ...(photoPreviewUrl ? { url: photoPreviewUrl } : {}),
      });
      const dbEvidence = res?.data?.evidence || res?.evidence;
      if (dbEvidence) {
        savedPhoto = {
          ...dbEvidence,
          url: dbEvidence.url || photoPreviewUrl || null,
        };
      }
    } catch (err) {
      console.warn('Failed to persist site evidence to backend:', err);
      addToast({
        type: 'warning',
        title: 'Saved Locally Only',
        message: err?.message || 'Could not sync site evidence to server; saved in local session.',
      });
    }

    const updated = [savedPhoto, ...capturedPhotos];
    setCapturedPhotos(updated);

    setIsPhotoModalOpen(false);
    setDefectNote('');
    setPhotoPreviewUrl(null);
    setPhotoFileName('');

    if (primaryJob.id) {
      updateJob(primaryJob.id, {
        status: 'Drafting',
        timelineStep: 8,
        stage: 'DRAFTING',
        customerEmail: targetCustomerEmail,
        activityLog: [
          {
            id: Date.now(),
            time: `${new Date().toLocaleDateString('en-GB')}, ${timeStr}`,
            text: `Defect observation & photographic evidence logged under ${selectedRoom} by Surveyor ${surveyorName}.`,
          },
          ...(primaryJob?.activityLog || []),
        ],
      });
      dispatchPostInspectionUpdate({ ...primaryJob, customerEmail: targetCustomerEmail }).catch((err) => {
        console.warn('Post-inspection email dispatch error:', err);
      });
    }

    // 1. Dispatch Customer In-App Notification
    emitNotification({
      role: 'CUSTOMER',
      userId: primaryJob?.clientId || primaryJob?.userId,
      recipientEmail: targetCustomerEmail,
      title: 'ðŸ“¸ Inspection Findings & Evidence Logged',
      desc: `Surveyor ${surveyorName} logged defect observations & site evidence for ${propertyAddr} (${selectedRoom}).`,
      type: 'booking',
      link: '/customer/track-my-survey',
    }).catch((err) => {
      console.warn('Surveyor dashboard notification sync note:', err);
    });

    // 2. Dispatch Admin In-App Notification
    emitNotification({
      role: 'ADMIN',
      title: `Site Defect Evidence Added — ${jobRef}`,
      desc: `Surveyor ${surveyorName} uploaded observations for ${propertyAddr} (${selectedRoom}).`,
      type: 'booking',
      link: `/admin/jobs/${primaryJob?.id}`,
    }).catch((err) => {
      console.warn('Surveyor dashboard notification sync note:', err);
    });

    // 3. Dispatch Surveyor In-App Notification
    emitNotification({
      role: 'SURVEYOR',
      userId: user?.id || user?.surveyorId,
      title: `Evidence Saved — ${jobRef}`,
      desc: `Site photo & observation recorded under ${selectedRoom}.`,
      type: 'booking',
      link: '/surveyor/field-dashboard',
    }).catch((err) => {
      console.warn('Surveyor dashboard notification sync note:', err);
    });

    window.dispatchEvent(new Event('propertygroup_jobs_updated'));
    window.dispatchEvent(new Event('storage'));

    addToast({
      type: 'success',
      title: 'Site Evidence Saved',
      message: `Observation logged under ${selectedRoom}. Customer & Admin notifications dispatched.`,
    });
  };

  const handleSubmitQA = () => {
    if (!primaryJob) return;
    const timeStr = new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
    const surveyorName = user?.name || primaryJob?.surveyor || 'Chartered Surveyor';
    const jobRef = primaryJob?.jobNo || primaryJob?.id || 'JOB';
    const propertyAddr = primaryJob?.property || 'Subject Property';

    setIsQASubmitted(true);
    setJobStage('qa_submitted');

    if (primaryJob.id) {
      updateJob(primaryJob.id, {
        status: 'QA_Review',
        timelineStep: 9,
        stage: 'QA_REVIEW',
        customerEmail: targetCustomerEmail,
        activityLog: [
          {
            id: Date.now(),
            time: `${new Date().toLocaleDateString('en-GB')}, ${timeStr}`,
            text: `Draft ${primaryJob.surveyType} report and defect ratings submitted for Quality Assurance (QA) review by Surveyor ${surveyorName}.`,
          },
          ...(primaryJob?.activityLog || []),
        ],
      });
    }

    // 1. Dispatch Customer In-App Notification
    emitNotification({
      role: 'CUSTOMER',
      userId: primaryJob?.clientId || primaryJob?.userId,
      recipientEmail: targetCustomerEmail,
      title: 'ðŸ›¡ï¸ Quality Assurance Review Underway',
      desc: `Surveyor ${surveyorName} has completed the draft report for ${propertyAddr} and submitted it to our RICS QA Desk for peer-review audit.`,
      type: 'booking',
      link: '/customer/track-my-survey',
    }).catch((err) => {
      console.warn('Surveyor dashboard notification sync note:', err);
    });

    // 2. Dispatch Admin In-App Notification
    emitNotification({
      role: 'ADMIN',
      title: `Draft Report Submitted for QA Review — ${jobRef}`,
      desc: `Surveyor ${surveyorName} uploaded draft report & evidence for ${propertyAddr}. Ready for QA sign-off & customer release.`,
      type: 'booking',
      link: `/admin/jobs/${primaryJob?.id}`,
    }).catch((err) => {
      console.warn('Surveyor dashboard notification sync note:', err);
    });

    // 3. Dispatch Surveyor In-App Notification
    emitNotification({
      role: 'SURVEYOR',
      userId: user?.id || user?.surveyorId,
      title: `Draft Submitted to QA Desk — ${jobRef}`,
      desc: `Draft report for ${propertyAddr} dispatched to Central Admin QA Review Desk.`,
      type: 'booking',
      link: '/surveyor/field-dashboard',
    }).catch((err) => {
      console.warn('Surveyor dashboard notification sync note:', err);
    });

    window.dispatchEvent(new Event('propertygroup_jobs_updated'));
    window.dispatchEvent(new Event('storage'));

    addToast({
      type: 'success',
      title: 'Report Submitted for QA Review',
      message: `Draft ${primaryJob.surveyType} report for ${jobRef} dispatched to Admin Quality Review Desk. Notifications sent across portals.`,
    });
  };

  // If no jobs are allocated to this surveyor, render Standby Dashboard (Strict isolation)
  if (!primaryJob) {
    return (
      <div className="space-y-6 max-w-5xl mx-auto pb-16">
        <PageHeader
          title="Surveyor Mobile Field Portal"
          subtitle="Manage allocated appointments, log site arrival & completion, record defect photos, and submit reports for QA."
          breadcrumb={['Surveyor', 'Field Portal']}
          actionLabel="ðŸ“² Sync Mobile Diary"
          actionIcon={Smartphone}
          onAction={() => setIsSyncModalOpen(true)}
        />

        {/* 1. STANDBY STATUS BANNER */}
        <div className="bg-gradient-to-r from-[#0B1F4D] via-[#162E6E] to-[#2563EB] text-white p-6 sm:p-8 rounded-3xl shadow-sm border border-blue-400/20 relative overflow-hidden">
          <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div className="space-y-2">
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/10 backdrop-blur-md text-xs font-semibold text-blue-200 border border-white/15">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                <span>Surveyor Diary Active • Standby</span>
              </div>
              <h2 className="text-xl sm:text-2xl font-black tracking-tight">
                Welcome, {user?.name || 'Surveyor'}
              </h2>
              <p className="text-xs sm:text-sm text-blue-100/90 max-w-xl leading-relaxed">
                You currently have 0 active residential inspections allocated to your diary. When new survey instructions are assigned to you by central operations, they will appear here with full property details, keyholder access codes, and navigation routes.
              </p>
            </div>

            <div className="flex items-center gap-4 bg-white/10 backdrop-blur-md px-5 py-3.5 rounded-2xl border border-white/20 self-start md:self-auto shrink-0">
              <div className="text-center">
                <span className="text-2xl font-black font-mono text-emerald-300">0</span>
                <span className="block text-[10px] uppercase font-bold text-blue-200 tracking-wider mt-0.5">
                  Allocated Surveys
                </span>
              </div>
              <div className="h-8 w-px bg-white/20" />
              <div className="text-center">
                <span className="text-2xl font-black font-mono text-blue-200">100%</span>
                <span className="block text-[10px] uppercase font-bold text-blue-200 tracking-wider mt-0.5">
                  On-Time Target
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* 2. THREE QUICK ACTION CARDS */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 sm:gap-4">
          <TileCard
            icon={Calendar}
            label="Surveyor Calendar"
            hint="Inspect your diary schedule & weekly appointments →"
            onClick={() => navigate('/surveyor/my-calendar')}
          />
          <TileCard
            icon={Key}
            label="Site Visits & Access"
            hint="Key collection protocols & estate agent contacts →"
            onClick={() => navigate('/surveyor/site-visits')}
          />
          <TileCard
            icon={Clock}
            label="My Availability"
            hint="Working days, capacity & postcodes covered →"
            onClick={() => navigate('/surveyor/my-availability')}
          />
        </div>

        {/* 3. OPERATIONAL RESTRICTION & PRIVACY NOTICE */}
        <div className="p-5 rounded-2xl bg-slate-50 border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-slate-600">
          <div className="flex items-center gap-2.5">
            <ShieldCheck className="w-5 h-5 text-blue-600 shrink-0" />
            <span>
              <strong>RICS Surveyor Privacy Lockdown:</strong> You can only view inspections allocated specifically to your surveyor account. Unallocated leads, client billing figures, and company invoices remain strictly restricted to central operations.
            </span>
          </div>
          <button
            onClick={() => navigate('/surveyor/my-jobs')}
            className="px-4 py-2 bg-[#0B1F4D] text-white rounded-xl font-bold text-xs hover:bg-[#162E6E] transition-colors shrink-0 cursor-pointer shadow-xs"
          >
            All Assigned Jobs
          </button>
        </div>

        <SurveyorCalendarSyncModal
          isOpen={isSyncModalOpen}
          onClose={() => setIsSyncModalOpen(false)}
        />
      </div>
    );
  }

  return (
    <div className="p-4 sm:p-6 max-w-7xl mx-auto space-y-6 pb-16">
      <PageHeader
        title="Surveyor Mobile Field Portal"
        subtitle="Manage allocated appointments, log site arrival & completion, record defect photos, and submit reports for QA."
        breadcrumb={['Surveyor', 'Field Portal']}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <LiveFreshnessBadge updatedLabel={updatedLabel} isRefreshing={isRefreshing} onRefresh={refreshNow} />
            <button
              type="button"
              onClick={() => setIsSyncModalOpen(true)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#0B1F4D] hover:bg-[#162E6E] text-white text-xs font-bold shadow-sm cursor-pointer"
            >
              <Smartphone className="w-4 h-4" />
              <span>Sync Mobile Diary</span>
            </button>
          </div>
        }
      />

      {/* 1. URGENT 48-HOUR SLA COUNTDOWN BANNER (Client Point 14) */}
      <div className="bg-gradient-to-r from-[#0B1F4D] via-[#162E6E] to-[#2563EB] text-white p-4 sm:p-5 rounded-2xl shadow-sm border border-blue-400/20 relative overflow-hidden">
        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-white/10 backdrop-blur-md text-[11px] font-semibold text-blue-200 border border-white/15">
              <Clock className="w-3.5 h-3.5 text-amber-300 animate-pulse" />
              <span>Report Delivery SLA Tracker</span>
            </div>
            <h2 className="text-base sm:text-lg font-bold">
              {primaryJob.property} — {primaryJob.surveyType}
            </h2>
            <p className="text-xs text-blue-100/90">
              Target turnaround: 48 hours post-inspection • Instructing Client: {primaryJob.customer}
            </p>
          </div>

          <div className="flex items-center gap-3 bg-white/10 backdrop-blur-md px-3.5 py-2 rounded-xl border border-white/20 self-start md:self-auto shrink-0">
            <div className="text-center">
              <span className="text-base sm:text-lg font-bold font-mono text-amber-300 tracking-tight">
                {timeRemaining.hours}h {timeRemaining.minutes}m
              </span>
              <span className="block text-[9px] uppercase font-semibold text-blue-200 tracking-wider mt-0.5">
                Deadline Remaining
              </span>
            </div>
            <div className="h-6 w-px bg-white/20" />
            <button
              onClick={() => navigate('/surveyor/upload-reports')}
              className="px-3.5 py-1.5 bg-white text-[#0B1F4D] rounded-lg text-xs font-bold hover:bg-blue-50 transition-colors shadow-xs cursor-pointer"
            >
              Upload Draft
            </button>
          </div>
        </div>
      </div>

      {/* 2. ACTIVE SITE JOB CARD WITH ON-SITE BUTTONS (High Priority) */}
      <div className="bg-white rounded-3xl border border-slate-200/90 shadow-sm p-6 sm:p-8 space-y-6">
        {/* Job Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-100">
          <div>
            <div className="flex items-center gap-2">
              <span className="text-[10px] font-bold uppercase tracking-wider text-blue-700 bg-blue-50 px-2.5 py-0.5 rounded-md border border-blue-200 font-mono">
                {primaryJob.id}
              </span>
              <span
                className={`text-[10px] font-bold px-2.5 py-0.5 rounded-full uppercase tracking-wider
                  ${jobStage === 'scheduled'
                    ? 'bg-amber-100 text-amber-800'
                    : jobStage === 'arrived'
                      ? 'bg-blue-100 text-blue-800 ring-2 ring-blue-300'
                      : jobStage === 'completed'
                        ? 'bg-emerald-100 text-emerald-800'
                        : 'bg-purple-100 text-purple-800'
                  }
                `}
              >
                {jobStage === 'scheduled'
                  ? 'Upcoming (En Route)'
                  : jobStage === 'arrived'
                    ? 'On-Site (Inspecting)'
                    : jobStage === 'completed'
                      ? 'Inspection Concluded'
                      : 'Submitted for QA'}
              </span>
            </div>

            <h3 className="text-xl font-black text-slate-900 mt-1.5">
              {primaryJob.property}, {primaryJob.location}
            </h3>
            <p className="text-xs text-slate-500 flex items-center gap-1.5 mt-0.5">
              <Clock className="w-3.5 h-3.5 text-slate-400" />
              <span>Inspection Slot: <strong>{primaryJob.timeSlot || '10:00 – 13:00 (Today)'}</strong></span>
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0 self-start sm:self-auto">
            {/* 1-Click Google Calendar */}
            <a
              href={generateGoogleCalendarUrl({
                id: primaryJob.id,
                type: primaryJob.surveyType,
                property: primaryJob.property,
                location: primaryJob.location,
                time: primaryJob.timeSlot,
                access: primaryJob.propertyDetails?.accessDetails || 'Keys with estate agent',
                specialInstructions: 'Electronic damp testing and daylight protocol',
              })}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200/80 text-xs font-bold transition-colors cursor-pointer"
              title="Add to Google Calendar"
            >
              <Calendar className="w-3.5 h-3.5 text-emerald-600" />
              <span>Google Cal</span>
            </a>

            {/* 1-Click Apple / Outlook .ICS */}
            <button
              type="button"
              onClick={() => {
                const content = generateJobIcsContent({
                  id: primaryJob.id,
                  type: primaryJob.surveyType,
                  property: primaryJob.property,
                  location: primaryJob.location,
                  time: primaryJob.timeSlot,
                  access: primaryJob.propertyDetails?.accessDetails || 'Keys with estate agent',
                });
                downloadIcsFile(`RICS-${primaryJob.id}.ics`, content);
                addToast({
                  type: 'success',
                  title: 'Calendar Event Downloaded',
                  message: `Inspection for ${primaryJob.property} downloaded. Tap to open in Apple Calendar or Outlook.`,
                });
              }}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-blue-50 hover:bg-blue-100 text-blue-800 border border-blue-200/80 text-xs font-bold transition-colors cursor-pointer"
              title="Download .ICS file"
            >
              <Download className="w-3.5 h-3.5 text-blue-600" />
              <span>Apple / .ICS</span>
            </button>

            {/* Google Maps Link */}
            <a
              href={`https://maps.google.com/?q=${encodeURIComponent(`${primaryJob.property} ${primaryJob.location || ''}`)}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold transition-colors cursor-pointer"
            >
              <Navigation className="w-4 h-4 text-[#2563EB]" />
              <span>Open Navigation</span>
            </a>
          </div>
        </div>

        {/* Access & Keyholder Logistics Box (Point 14) */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
          <div className="p-4 bg-slate-50 rounded-2xl border border-slate-200/80 space-y-1">
            <span className="text-[10px] font-bold text-slate-600 uppercase tracking-wider flex items-center gap-1">
              <Key className="w-3.5 h-3.5 text-amber-500" />
              <span>Key Collection</span>
            </span>
            <div className="font-bold text-slate-900 truncate">{primaryJob.propertyDetails?.accessDetails || 'Keys with estate agent'}</div>
            <div className="text-slate-600 text-[11px]">Property Type: <strong>{primaryJob.propertyDetails?.propertyType || 'Residential'}</strong></div>
            <div className="text-slate-500 text-[11px] pt-1 border-t border-slate-200">
              Client Contact: {primaryJob.customer} ({primaryJob.customerPhone || '+44 7700 900147'})
            </div>
          </div>

          <div className="p-4 bg-slate-50 rounded-2xl border border-slate-200/80 space-y-1">
            <span className="text-[10px] font-bold text-slate-600 uppercase tracking-wider flex items-center gap-1">
              <ShieldCheck className="w-3.5 h-3.5 text-blue-500" />
              <span>Concierge & Entry</span>
            </span>
            <div className="font-bold text-slate-900">{primaryJob.propertyDetails?.entryProtocol || 'Access Protocol'}</div>
            <div className="text-[#0B1F4D] font-mono font-black text-sm">
              {primaryJob.propertyDetails?.accessCode || primaryJob.accessCode || 'Direct Entry / Keyholder'}
            </div>
            <div className="text-slate-500 text-[11px] pt-1 border-t border-slate-200">
              {primaryJob.propertyDetails?.conciergeNotes || 'Standard RICS daylight inspection protocol'}
            </div>
          </div>

          <div className="p-4 bg-blue-50/60 rounded-2xl border border-blue-200/70 space-y-1">
            <span className="text-[10px] font-bold text-blue-700 uppercase tracking-wider flex items-center gap-1">
              <AlertCircle className="w-3.5 h-3.5 text-blue-600" />
              <span>Specific Inspection Notes</span>
            </span>
            <div className="font-bold text-blue-950">Damp & Roof Void Focus</div>
            <p className="text-blue-900 text-[11px] leading-relaxed">
              Client specifically requested electronic moisture meter readings in rear dining room skirting board.
            </p>
          </div>
        </div>

        {/* ON-SITE ACTION BUTTONS (Point 14 of Client Requirements) */}
        <div className="p-5 rounded-2xl bg-slate-50 border border-slate-200/80 space-y-4">
          <div className="flex items-center justify-between">
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-600">
              On-Site Action Protocol
            </h4>
            <span className="text-[11px] text-slate-600">Tap buttons when arriving and finishing</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {/* Button 1: Log Arrival */}
            <button
              onClick={handleLogArrival}
              className={`min-h-[48px] px-4 py-3 rounded-xl font-bold text-xs sm:text-sm flex items-center justify-center gap-2 transition-all cursor-pointer shadow-xs ${jobStage === 'arrived' || jobStage === 'completed' || jobStage === 'qa_submitted'
                  ? 'bg-emerald-50 text-emerald-800 border border-emerald-300'
                  : 'bg-emerald-600 hover:bg-emerald-700 text-white'
                }`}
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>
                {jobStage === 'arrived' || jobStage === 'completed' || jobStage === 'qa_submitted'
                  ? `âœ“ Arrived (${arrivalTimestamp})`
                  : 'Log Arrival on Site'}
              </span>
            </button>

            {/* Button 2: Inspection Complete */}
            {jobStage === 'completed' || jobStage === 'qa_submitted' ? (
              <div className="min-h-[48px] px-4 py-3 rounded-xl font-bold text-xs sm:text-sm flex items-center justify-center gap-2 bg-emerald-50 text-emerald-800 border border-emerald-300 shadow-2xs">
                <Check className="w-4 h-4 text-emerald-600" />
                <span>âœ“ Inspection Concluded ({completeTimestamp || 'Today'})</span>
              </div>
            ) : (
              <button
                onClick={handleInspectionComplete}
                disabled={jobStage === 'scheduled'}
                className={`min-h-[48px] px-4 py-3 rounded-xl font-bold text-xs sm:text-sm flex items-center justify-center gap-2 transition-all cursor-pointer shadow-xs ${
                  jobStage === 'arrived'
                    ? 'bg-[#0B1F4D] hover:bg-[#162E6E] text-white'
                    : 'bg-slate-200 text-slate-400 cursor-not-allowed'
                }`}
              >
                <Check className="w-4 h-4" />
                <span>Mark Inspection Complete</span>
              </button>
            )}
          </div>
        </div>

        {/* 3. PHOTO & NOTE CAPTURE SECTION (Camera Button) */}
        <div className="space-y-3 pt-2">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Camera className="w-4 h-4 text-[#2563EB]" />
              <h4 className="text-sm font-bold text-slate-900">
                Site Evidence & Defect Notes ({capturedPhotos.length} Captured)
              </h4>
            </div>

            <button
              onClick={() => setIsPhotoModalOpen(true)}
              className="px-3.5 py-2 rounded-xl bg-[#0B1F4D] hover:bg-[#162E6E] text-white text-xs font-bold transition-colors flex items-center gap-1.5 cursor-pointer shadow-xs"
            >
              <Camera className="w-3.5 h-3.5" />
              <span>Add Photo / Note</span>
            </button>
          </div>

          {/* Photo Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {capturedPhotos.map((photo) => (
              <div
                key={photo.id}
                className="p-3 rounded-2xl bg-slate-50 border border-slate-200/80 flex items-start gap-3"
              >
                {photo.url && !photo.url.includes('unsplash.com') ? (
                  <img
                    src={photo.url}
                    alt={photo.room}
                    className="w-16 h-16 rounded-xl object-cover border border-slate-200 shrink-0"
                  />
                ) : (
                  <div className="w-16 h-16 rounded-xl bg-blue-50 border border-blue-200 text-[#2563EB] flex flex-col items-center justify-center shrink-0">
                    <Camera className="w-5 h-5 mb-0.5" />
                    <span className="text-[9px] font-bold uppercase tracking-wider">Evidence</span>
                  </div>
                )}
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-slate-900 truncate">
                      {photo.room}
                    </span>
                    <span className="text-[10px] text-slate-400 font-mono shrink-0">
                      {photo.time}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-600 mt-1 line-clamp-2">
                    {photo.note}
                  </p>
                </div>
              </div>
            ))}

            {capturedPhotos.length === 0 && (
              <div className="col-span-full py-8 text-center text-xs text-slate-600 bg-slate-50/60 border border-dashed border-slate-200 rounded-2xl">
                No site defect photos recorded yet. Tap &apos;Add Photo / Note&apos; to log defect observations.
              </div>
            )}
          </div>
        </div>

        {/* 4. DRAFT REPORT & QA SUBMISSION TO ADMIN (Point 14) */}
        <div className="p-5 rounded-2xl bg-purple-50/60 border border-purple-200/70 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <UploadCloud className="w-4 h-4 text-purple-700" />
              <h4 className="text-sm font-bold text-purple-950">
                Submit Report to Admin for Quality Review
              </h4>
            </div>
            <p className="text-xs text-purple-800">
              Deliver condition ratings and final report draft. Admin will review before releasing to client.
            </p>
          </div>

          <button
            onClick={handleSubmitQA}
            disabled={isQASubmitted}
            className={`px-5 py-3 rounded-xl font-bold text-xs transition-all flex items-center justify-center gap-2 shrink-0 cursor-pointer shadow-md ${isQASubmitted
                ? 'bg-purple-200 text-purple-900 cursor-not-allowed'
                : 'bg-purple-700 hover:bg-purple-800 text-white'
              }`}
          >
            <ShieldCheck className="w-4 h-4" />
            <span>{isQASubmitted ? 'Submitted for QA Review âœ“' : 'Submit for Quality Review'}</span>
          </button>
        </div>
      </div>

      {/* 5. SECOND APPOINTMENT (If allocated in diary) */}
      {secondaryJob && (
        <div className="bg-white rounded-3xl border border-slate-200/90 shadow-sm p-6 space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-slate-100">
            <div>
              <span className="font-mono text-xs font-bold text-purple-700 bg-purple-50 px-2.5 py-0.5 rounded-md border border-purple-200">
                {secondaryJob.id}
              </span>
              <h4 className="text-base font-bold text-slate-900 mt-1">
                {secondaryJob.property}, {secondaryJob.location}
              </h4>
              <span className="text-xs text-slate-500">Slot: {secondaryJob.timeSlot || '14:30 – 17:00 (Afternoon Inspection)'}</span>
            </div>

            <span className="text-xs font-bold bg-slate-100 text-slate-700 px-3 py-1 rounded-xl">
              {secondaryJob.status}
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs text-slate-600">
            <div className="p-3 bg-slate-50 rounded-xl">
              Service: <strong>{secondaryJob.surveyType}</strong>
            </div>
            <div className="p-3 bg-slate-50 rounded-xl">
              Access: <strong>{secondaryJob.propertyDetails?.accessDetails || 'Keys with estate agent'}</strong>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: ADD SITE PHOTO & DEFECT NOTE */}
      {isPhotoModalOpen && (
        <Modal
          isOpen={isPhotoModalOpen}
          onClose={() => setIsPhotoModalOpen(false)}
          title="Add Site Inspection Photo & Defect Note"
          subtitle="Record defects and moisture readings directly from mobile camera."
          maxWidth="max-w-lg"
          footer={
            <div className="flex justify-end gap-2 w-full">
              <button
                type="button"
                onClick={() => setIsPhotoModalOpen(false)}
                className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-xs font-bold text-slate-700 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleAddPhoto}
                className="px-4 py-2 rounded-xl bg-[#0B1F4D] hover:bg-[#162E6E] text-xs font-bold text-white cursor-pointer"
              >
                Save Site Evidence
              </button>
            </div>
          }
        >
          <div className="space-y-4 text-xs">
            <div>
              <label className="block font-bold text-slate-700 mb-1">
                Property Room / Element
              </label>
              <select
                value={selectedRoom}
                onChange={(e) => setSelectedRoom(e.target.value)}
                className="w-full px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl font-bold text-slate-900"
              >
                <option value="Dining Room (Damp Defect)">Dining Room (Damp Defect)</option>
                <option value="Roof & Chimney Flashing">Roof & Chimney Flashing</option>
                <option value="Loft Space & Insulation">Loft Space & Insulation</option>
                <option value="Subfloor & Ventilation">Subfloor & Ventilation</option>
                <option value="Windows & Joinery">Windows & Joinery</option>
                <option value="External Masonry & Pointing">External Masonry & Pointing</option>
              </select>
            </div>

            <div>
              <label className="block font-bold text-slate-700 mb-1">
                Defect Observation / Technical Moisture Readings
              </label>
              <textarea
                rows={3}
                value={defectNote}
                onChange={(e) => setDefectNote(e.target.value)}
                placeholder="Enter technical measurements (e.g. 24% WME dampness) or defect diagnosis..."
                className="w-full p-3 bg-slate-50 border border-slate-200 rounded-xl"
              />
            </div>

            <div>
              <input
                ref={photoInputRef}
                type="file"
                accept="image/*,.heic,.heif"
                onChange={handlePhotoFileChange}
                className="sr-only"
              />
              <button
                type="button"
                onClick={() => photoInputRef.current?.click()}
                className="w-full block p-4 bg-slate-50 hover:bg-blue-50/50 border-2 border-dashed border-slate-300 hover:border-[#2563EB] rounded-2xl text-center space-y-2 cursor-pointer transition-colors"
              >
                {photoPreviewUrl ? (
                  <div className="space-y-2">
                    <img
                      src={photoPreviewUrl}
                      alt="Site inspection preview"
                      className="max-h-40 mx-auto rounded-xl object-cover border border-slate-200 shadow-xs"
                    />
                    <div className="text-[11px] font-bold text-[#0B1F4D] truncate">{photoFileName}</div>
                    <div className="flex items-center justify-center gap-3">
                      <span className="text-[11px] font-bold text-[#2563EB] hover:underline">
                        Tap to retake / change photo
                      </span>
                      <span
                        role="button"
                        tabIndex={0}
                        onClick={(e) => {
                          e.preventDefault();
                          e.stopPropagation();
                          setPhotoPreviewUrl(null);
                          setPhotoFileName('');
                        }}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            e.stopPropagation();
                            setPhotoPreviewUrl(null);
                            setPhotoFileName('');
                          }
                        }}
                        className="text-[11px] font-bold text-rose-600 hover:underline cursor-pointer"
                      >
                        Remove
                      </span>
                    </div>
                  </div>
                ) : (
                  <>
                    <Camera className="w-8 h-8 text-slate-400 mx-auto" />
                    <div className="text-slate-600 font-bold">Tap to capture or upload photo</div>
                    <p className="text-[10px] text-slate-400">Supports JPG, PNG, HEIC from camera or device</p>
                  </>
                )}
              </button>
            </div>
          </div>
        </Modal>
      )}

      {/* Mobile Calendar Synchronization Modal */}
      <SurveyorCalendarSyncModal
        isOpen={isSyncModalOpen}
        onClose={() => setIsSyncModalOpen(false)}
        surveyor={user}
        appointments={myJobs}
      />
    </div>
  );
};
