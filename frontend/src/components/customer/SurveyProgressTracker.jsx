import React, { useState, useEffect } from 'react';
import {
  CheckCircle2,
  Clock,
  ArrowRight,
  FileCheck,
  Building2,
  CalendarCheck,
  Eye,
  FileText,
  ShieldCheck,
  Send,
  Sparkles,
  Download,
} from 'lucide-react';
import {
  JOB_STAGES,
  JOB_STAGE_STEPS,
  JOB_STAGE_LABELS,
  getStageStep,
  normalizeJobStage,
  STAGE_CONFIG_10_STEPS,
} from '../../utils/jobStages';

/**
 * Shared single source of truth for RICS 10-Stage calculation across all pages
 */
export const computeRICSStage = (job, apiTracking = null, userEmail = '') => {
  const safeJob = job || {};
  const apiStep = Number(apiTracking?.currentStep || 0);

  // 1. Authoritative API step directly from backend
  if (apiStep >= 1) {
    return apiStep;
  }

  // 2. Strict 10-stage DB enum mapping
  const stage = safeJob?.stage || apiTracking?.currentStage;
  const baseStep = getStageStep(stage);

  const termsSigned = Boolean(
    safeJob?.termsStatus === 'Signed' ||
    (Array.isArray(safeJob?.terms) && safeJob.terms.some((t) => t.signed)) ||
    (Array.isArray(apiTracking?.terms) && apiTracking.terms.some((t) => t.signed))
  );
  const invoicePaid = Boolean(
    safeJob?.paymentStatus === 'Paid' ||
    (Array.isArray(safeJob?.invoices) && safeJob.invoices.some((i) => i.status === 'PAID')) ||
    (Array.isArray(apiTracking?.invoices) && apiTracking.invoices.some((i) => i.status === 'PAID')) ||
    stage === 'PAID'
  );

  let step = baseStep;
  if (termsSigned && step < 4) step = 4;
  if (invoicePaid && step < 5) step = 5;
  if (safeJob?.date && !String(safeJob.date).toLowerCase().includes('tbd') && step < 6) step = 6;

  return step;
};

const formatStepTimestamp = (isoOrDate) => {
  if (!isoOrDate) return null;
  const d = new Date(isoOrDate);
  if (Number.isNaN(d.getTime())) return null;
  return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
};

export const getSurveyStages = (job, apiTracking = null) => {
  const property = job?.property || apiTracking?.propertyAddress || 'the property';
  const surveyorVal = typeof job?.surveyor === 'object' ? (job?.surveyor?.name || '') : String(job?.surveyor || '');
  const surveyor = (surveyorVal && !['pending allocation', 'unassigned', 'tbd', 'none', ''].includes(surveyorVal.toLowerCase().trim()))
    ? surveyorVal
    : 'Assigned Surveyor';
  const fee = job?.quote?.baseFee ? `£${job.quote.baseFee.toFixed(2)} (+VAT)` : 'agreed fee';
  const apiSteps = Array.isArray(apiTracking?.steps) ? apiTracking.steps : [];
  const stepTime = (stepNum, fallback) => {
    const found = apiSteps.find((s) => s.step === stepNum);
    return formatStepTimestamp(found?.time) || fallback;
  };

  return [
    {
      step: 1,
      title: 'Enquiry Received',
      shortName: 'Enquiry',
      date: stepTime(1, job?.date ? `Logged: ${job.date}` : 'Logged'),
      icon: Send,
      desc: `Survey instruction logged for ${property} via online portal.`,
    },
    {
      step: 2,
      title: 'Quote Issued',
      shortName: 'Quote',
      date: stepTime(2, 'Issued'),
      icon: FileText,
      desc: `Fixed-price fee proposal ${fee} issued by NJS estimating team.`,
    },
    {
      step: 3,
      title: 'Quote Accepted',
      shortName: 'Accepted',
      date: stepTime(3, 'Pending'),
      icon: CheckCircle2,
      desc: `Customer confirmed instruction for ${job?.surveyType || 'RICS Survey'}.`,
    },
    {
      step: 4,
      title: 'Terms of Business and Limitation Agreed',
      shortName: 'Terms Agreed',
      date: stepTime(4, job?.termsStatus === 'Signed' ? 'Signed' : 'Pending'),
      icon: FileCheck,
      desc: 'RICS Letter of Engagement digitally executed under RICS regulatory governance.',
    },
    {
      step: 5,
      title: 'Payment Confirmed',
      shortName: 'Bank Transfer',
      date: stepTime(5, job?.paymentStatus === 'Paid'
        ? 'Settled'
        : (job?.paymentStatus === 'Claimed (Verification Pending)' || job?.paymentStatus === 'Claimed' || job?.paymentStatus?.includes('Claimed'))
        ? 'Verification Pending'
        : 'Pending'),
      icon: Building2,
      desc: job?.paymentStatus === 'Paid'
        ? 'Bank transfer verified and cleared in full. Official VAT receipt available in portal.'
        : (job?.paymentStatus === 'Claimed (Verification Pending)' || job?.paymentStatus === 'Claimed' || job?.paymentStatus?.includes('Claimed'))
        ? 'Payment Claimed — Awaiting NJS Admin Verification.'
        : 'Direct bank transfer pending to NJS client account.',
    },
    {
      step: 6,
      title: 'Appointment Booked',
      shortName: 'Booked',
      date: stepTime(6, job?.date && !String(job.date).toLowerCase().includes('tbd') ? `${job.date}, ${job.timeSlot || 'Confirmed slot'}` : 'Pending'),
      icon: CalendarCheck,
      desc: `Inspection confirmed with ${surveyor}. Access arranged directly with selling agent.`,
    },
    {
      step: 7,
      title: 'Inspection Completed',
      shortName: 'Inspected',
      date: stepTime(7, 'Pending'),
      icon: Eye,
      desc: `Inspection of Property / Desktop Completed by ${surveyor}.`,
    },
    {
      step: 8,
      title: 'Report Preparation',
      shortName: 'Drafting',
      date: stepTime(8, 'Pending'),
      icon: Sparkles,
      desc: 'Surveyor drafting technical condition ratings and analyzing photographic evidence.',
    },
    {
      step: 9,
      title: 'Quality Check',
      shortName: 'QA Review',
      date: stepTime(9, 'Pending'),
      icon: ShieldCheck,
      desc: 'Lead Surveyor auditing defect ratings against RICS Home Survey Standard.',
    },
    {
      step: 10,
      title: 'Report Delivered',
      shortName: 'Delivered',
      date: stepTime(10, 'Pending'),
      icon: Download,
      desc: 'Final accredited survey report published to your customer portal for instant download.',
    },
  ];
};

export const SURVEY_STAGES = getSurveyStages(null);

export const SurveyProgressTracker = ({ currentStep = 7, job = null, apiTracking = null }) => {
  const [selectedStep, setSelectedStep] = useState(currentStep);
  const stages = getSurveyStages(job, apiTracking);

  useEffect(() => {
    setSelectedStep(currentStep);
  }, [currentStep]);

  // Derive step status: 'completed' | 'current' | 'upcoming'
  const getStepStatus = (stepNumber) => {
    if (stepNumber < currentStep) return 'completed';
    if (stepNumber === currentStep) return 'current';
    return 'upcoming';
  };

  const safeStep = Math.min(10, Math.max(1, Number(currentStep) || 1));
  const activeStageObj = stages.find((s) => s.step === selectedStep) || stages[safeStep - 1] || stages[0];
  const isCancelled = Boolean(
    job?.cancelled ||
    apiTracking?.cancelled ||
    String(job?.status || '').toLowerCase() === 'cancelled' ||
    String(job?.stage || '').toUpperCase() === 'CANCELLED'
  );
  const cancelReason = job?.cancelReason || apiTracking?.cancelReason || '';

  return (
    <div className={`bg-white rounded-2xl border shadow-xs p-4 sm:p-5 ${isCancelled ? 'border-rose-300' : 'border-slate-200/90'}`}>
      {isCancelled && (
        <div className="mb-4 p-3.5 rounded-xl bg-rose-50 border border-rose-300 text-rose-900 flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="font-bold">
            Survey Cancelled at Stage {safeStep} ({stages[safeStep - 1]?.shortName || 'Current Stage'})
            {cancelReason ? ` — Reason: ${cancelReason}` : ''}
          </div>
          <span className="px-2.5 py-0.5 rounded-full bg-rose-600 text-white text-[10px] font-extrabold uppercase">
            Cancelled
          </span>
        </div>
      )}
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 mb-4 border-b border-slate-100">
        <div>
          <div className="flex items-center gap-2">
            <span className={`w-2 h-2 rounded-full ${isCancelled ? 'bg-rose-600' : 'bg-emerald-500 animate-pulse'}`} />
            <span className={`text-[11px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full border ${
              isCancelled
                ? 'text-rose-800 bg-rose-50 border-rose-300'
                : 'text-emerald-700 bg-emerald-50 border-emerald-200'
            }`}>
              {isCancelled ? 'Instruction Cancelled' : 'Live Instruction Progress'}
            </span>
          </div>
          <h2 className="text-lg sm:text-xl font-bold text-[#0B1F4D] mt-1">
            10-Stage RICS Survey Progress Tracker
          </h2>
          <p className="text-xs text-slate-500">
            Real-time milestone tracking for {job?.property || 'Your Property'}
          </p>
        </div>

        {/* Current status pill */}
        <div className={`flex items-center gap-2 px-3 py-1.5 rounded-xl self-start sm:self-auto border ${
          isCancelled ? 'bg-rose-50 border-rose-200' : 'bg-slate-50 border-slate-200'
        }`}>
          <span className="text-xs text-slate-600">{isCancelled ? 'Cancelled At:' : 'Current Phase:'}</span>
          <span className={`text-xs font-bold px-2 py-0.5 rounded-lg border shadow-xs ${
            isCancelled
              ? 'text-rose-800 bg-white border-rose-300'
              : 'text-[#0B1F4D] bg-white border-slate-200'
          }`}>
            Stage {safeStep} of 10: {stages[safeStep - 1]?.title || 'Progress'}{isCancelled ? ' (Cancelled)' : ''}
          </span>
        </div>
      </div>

      {/* Progress Bar (Overall percentage) */}
      <div className="mb-6">
        <div className="flex justify-between items-center text-xs font-semibold text-slate-600 mb-1.5">
          <span>Overall Journey Completion</span>
          <span className={isCancelled ? 'text-rose-700 font-bold' : 'text-[#0B1F4D]'}>
            {isCancelled ? `Cancelled at ${Math.round((currentStep / 10) * 100)}%` : `${Math.round((currentStep / 10) * 100)}%`}
          </span>
        </div>
        <div className="w-full h-2.5 bg-slate-100 rounded-full overflow-hidden p-0.5 border border-slate-200/60">
          <div
            className={`h-full rounded-full transition-all duration-700 ease-out ${
              isCancelled
                ? 'bg-gradient-to-r from-rose-500 to-rose-600'
                : 'bg-gradient-to-r from-[#0B1F4D] via-blue-600 to-emerald-500'
            }`}
            style={{ width: `${(currentStep / 10) * 100}%` }}
          />
        </div>
      </div>

      {/* Desktop Stepper (Horizontal with scroll on tablet) */}
      <div className="hidden lg:block overflow-x-auto pb-4">
        <div className="flex items-start justify-between min-w-[860px] relative">
          {/* Connector Line */}
          <div className="absolute top-5 left-6 right-6 h-0.5 bg-slate-200 -z-0" />
          <div
            className="absolute top-5 left-6 h-0.5 bg-[#0B1F4D] transition-all duration-500 -z-0"
            style={{ width: `${((currentStep - 1) / 9) * 100}%` }}
          />

          {stages.map((stage) => {
            const status = getStepStatus(stage.step);
            const isSelected = selectedStep === stage.step;
            const Icon = stage.icon;

            return (
              <button
                key={stage.step}
                type="button"
                onClick={() => setSelectedStep(stage.step)}
                className={`flex flex-col items-center group relative z-10 text-center transition-all focus:outline-none max-w-[85px]`}
              >
                {/* Node Circle */}
                <div
                  className={`w-10 h-10 rounded-full flex items-center justify-center font-bold text-xs transition-all shadow-sm
                    ${
                      status === 'completed'
                        ? 'bg-emerald-600 text-white ring-4 ring-emerald-100 group-hover:scale-110'
                        : status === 'current'
                        ? (isCancelled
                            ? 'bg-rose-600 text-white ring-4 ring-rose-100 scale-110'
                            : 'bg-[#0B1F4D] text-white ring-4 ring-blue-100 scale-110 animate-bounce-subtle')
                        : 'bg-white border-2 border-slate-300 text-slate-400 group-hover:border-slate-400'
                    }
                    ${isSelected ? 'ring-[#0B1F4D]/30 border-2 border-[#0B1F4D]' : ''}
                  `}
                >
                  {status === 'completed' ? (
                    <CheckCircle2 className="w-5 h-5 text-white" />
                  ) : (
                    <span>{stage.step}</span>
                  )}
                </div>

                {/* Title */}
                <span
                  className={`mt-2 text-[11px] font-semibold leading-tight line-clamp-2 transition-colors
                    ${
                      status === 'completed'
                        ? 'text-slate-800'
                        : status === 'current'
                        ? (isCancelled ? 'text-rose-700 font-bold' : 'text-[#0B1F4D] font-bold')
                        : 'text-slate-400'
                    }
                  `}
                >
                  {stage.shortName}
                </span>

                {/* Date */}
                <span className="text-[9px] text-slate-600 mt-0.5">
                  {stage.date.split(',')[0]}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Mobile & Tablet Vertical Timeline (< lg) */}
      <div className="lg:hidden space-y-3">
        {SURVEY_STAGES.map((stage) => {
          const status = getStepStatus(stage.step);
          const isCurrent = status === 'current';
          const isDone = status === 'completed';

          return (
            <div
              key={stage.step}
              onClick={() => setSelectedStep(stage.step)}
              className={`p-3 rounded-xl border transition-all cursor-pointer flex items-start gap-3
                ${
                  isCurrent
                    ? (isCancelled ? 'bg-rose-50 border-rose-300 ring-1 ring-rose-300' : 'bg-blue-50/70 border-blue-200 ring-1 ring-blue-300/50')
                    : isDone
                    ? 'bg-white border-slate-200/80 hover:bg-slate-50'
                    : 'bg-slate-50/60 border-slate-200/50 opacity-60'
                }
              `}
            >
              <div
                className={`w-7 h-7 rounded-full shrink-0 flex items-center justify-center text-xs font-bold
                  ${
                    isDone
                      ? 'bg-emerald-600 text-white'
                      : isCurrent
                      ? (isCancelled ? 'bg-rose-600 text-white ring-2 ring-rose-200' : 'bg-[#0B1F4D] text-white ring-2 ring-blue-200')
                      : 'bg-slate-200 text-slate-600'
                  }
                `}
              >
                {isDone ? <CheckCircle2 className="w-4 h-4" /> : stage.step}
              </div>

              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between gap-1">
                  <h4 className="text-xs font-bold text-slate-900 truncate">
                    {stage.title}
                  </h4>
                  <span className="text-[10px] text-slate-500 shrink-0">
                    {stage.date}
                  </span>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Selected Stage Detail Card */}
      <div className="mt-4 p-4 rounded-xl bg-slate-50 border border-slate-200/80 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
        <div className="flex items-start gap-3">
          <div className={`w-9 h-9 rounded-xl text-white flex items-center justify-center shrink-0 ${
            isCancelled && getStepStatus(activeStageObj.step) === 'current' ? 'bg-rose-600' : 'bg-[#0B1F4D]'
          }`}>
            <activeStageObj.icon className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold text-[#0B1F4D]">
                Step {activeStageObj.step}: {activeStageObj.title}
              </span>
              <span
                className={`text-[10px] font-bold px-2 py-0.5 rounded-full uppercase tracking-wider
                  ${
                    getStepStatus(activeStageObj.step) === 'completed'
                      ? 'bg-emerald-100 text-emerald-800'
                      : getStepStatus(activeStageObj.step) === 'current'
                      ? (isCancelled ? 'bg-rose-100 text-rose-800 border border-rose-300' : 'bg-blue-100 text-blue-800')
                      : 'bg-slate-200 text-slate-700'
                  }
                `}
              >
                {getStepStatus(activeStageObj.step) === 'completed'
                  ? 'Completed'
                  : getStepStatus(activeStageObj.step) === 'current'
                  ? (isCancelled ? 'Cancelled' : 'Active Stage')
                  : 'Pending'}
              </span>
            </div>
            <p className="text-xs text-slate-600 mt-1">{activeStageObj.desc}</p>
            <p className="text-[11px] text-slate-600 mt-0.5 flex items-center gap-1">
              <Clock className="w-3 h-3" /> Timestamp: {activeStageObj.date}
            </p>
          </div>
        </div>

        {/* Quick action button for current stage */}
        <div className="shrink-0 self-end sm:self-center">
          {activeStageObj.step === 4 && (
            <a
              href={job?.termsStatus === 'Signed' ? '/customer/invoices-and-payments' : '/customer/terms-to-sign'}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#0B1F4D] text-white text-xs font-semibold rounded-lg hover:bg-[#15337A] transition-colors"
            >
              {job?.termsStatus === 'Signed' ? 'Pay Invoice' : 'Sign Terms'} <ArrowRight className="w-3.5 h-3.5" />
            </a>
          )}
          {activeStageObj.step === 5 && (
            <a
              href="/customer/invoices-and-payments"
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-white text-xs font-semibold rounded-lg transition-colors ${
                job?.paymentStatus === 'Paid'
                  ? 'bg-emerald-600 hover:bg-emerald-700'
                  : 'bg-amber-600 hover:bg-amber-700'
              }`}
            >
              {job?.paymentStatus === 'Paid' ? 'View Receipt' : 'View Payment Status'} <ArrowRight className="w-3.5 h-3.5" />
            </a>
          )}
          {activeStageObj.step === 6 && (
            <a
              href="/customer/appointment-details"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#0B1F4D] text-white text-xs font-semibold rounded-lg hover:bg-[#15337A] transition-colors"
            >
              Appointment Details <ArrowRight className="w-3.5 h-3.5" />
            </a>
          )}
          {activeStageObj.step >= 9 && (
            <a
              href="/customer/reports"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#0B1F4D] text-white text-xs font-semibold rounded-lg hover:bg-[#15337A] transition-colors"
            >
              Download Report <ArrowRight className="w-3.5 h-3.5" />
            </a>
          )}
        </div>
      </div>
    </div>
  );
};

