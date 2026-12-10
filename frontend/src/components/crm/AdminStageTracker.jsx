import React from 'react';
import { CheckCircle2, Circle, Clock } from 'lucide-react';

const STEPS = [
  { key: 'quote', label: 'Quote' },
  { key: 'quote_accepted', label: 'Quote accepted by client' },
  { key: 'terms_sent', label: 'Terms sent to client' },
  { key: 'terms_signed', label: 'Terms signed by client' },
  { key: 'booked', label: 'Booked' },
  { key: 'preparing_report', label: 'Inspection complete and preparing report' },
  { key: 'completed', label: 'Report issued and completed' },
];

function resolveProgress({ job = null, clientFile = null }) {
  const jobs = job ? [job] : Array.isArray(clientFile?.jobs) ? clientFile.jobs : [];
  const leads = Array.isArray(clientFile?.leads) ? clientFile.leads : job?.lead ? [job.lead] : [];
  const quotes = [
    ...(Array.isArray(job?.quotes) ? job.quotes : []),
    ...(Array.isArray(clientFile?.quotes) ? clientFile.quotes : []),
  ];
  const terms = [
    ...jobs.flatMap((j) => (Array.isArray(j?.terms) ? j.terms : [])),
    ...(Array.isArray(clientFile?.terms) ? clientFile.terms : []),
  ];

  const stages = jobs.map((j) => String(j?.stage || '').toUpperCase());

  const quote =
    leads.length > 0 ||
    jobs.length > 0 ||
    quotes.length > 0 ||
    stages.some((s) =>
      ['QUOTE_ISSUED', 'QUOTED', 'QUOTE_ACCEPTED', 'TERMS_SENT', 'TERMS_SIGNED', 'PAID', 'BOOKED', 'INSPECTED', 'DRAFTING', 'IN_PROGRESS', 'QA_REVIEW', 'REPORT_READY', 'RELEASED', 'COMPLETE', 'COMPLETED'].includes(s)
    );
  const quoteAccepted =
    quotes.some((q) => String(q?.status || '').toUpperCase() === 'ACCEPTED') ||
    stages.some((s) =>
      ['QUOTE_ACCEPTED', 'TERMS_SENT', 'TERMS_SIGNED', 'PAID', 'BOOKED', 'INSPECTED', 'DRAFTING', 'IN_PROGRESS', 'QA_REVIEW', 'REPORT_READY', 'RELEASED', 'COMPLETE', 'COMPLETED'].includes(s)
    );
  const activeTerms = terms.filter(
    (t) => !String(t?.documentTitle || '').toUpperCase().startsWith('[SUPERSEDED]')
  );
  const termsSigned =
    activeTerms.some((t) => Boolean(t?.signed) || String(t?.status || '').toUpperCase() === 'SIGNED') ||
    jobs.some((j) => j?.termsSigned === true) ||
    stages.some((s) =>
      ['TERMS_SIGNED', 'PAID', 'BOOKED', 'INSPECTED', 'DRAFTING', 'IN_PROGRESS', 'QA_REVIEW', 'REPORT_READY', 'RELEASED', 'COMPLETE', 'COMPLETED'].includes(s)
    );
  const termsSent =
    activeTerms.length > 0 ||
    termsSigned ||
    stages.some((s) => ['TERMS_SENT'].includes(s));
  const completed = stages.some((s) => ['RELEASED', 'COMPLETE', 'COMPLETED'].includes(s));
  const preparingReportActive = stages.some((s) =>
    ['INSPECTED', 'DRAFTING', 'IN_PROGRESS', 'QA_REVIEW', 'REPORT_READY'].includes(s)
  );
  const preparingReportDone = preparingReportActive || completed;

  const booked =
    preparingReportActive ||
    completed ||
    jobs.some((j) => Boolean(j?.inspectionDate || j?.scheduledDate || (Array.isArray(j?.appointments) && j.appointments.length > 0))) ||
    stages.some((s) => ['BOOKED'].includes(s));

  const doneMap = {
    quote,
    quote_accepted: quoteAccepted,
    terms_sent: termsSent,
    terms_signed: termsSigned,
    booked,
    preparing_report: preparingReportDone,
    completed,
  };

  let activeIdx = STEPS.findIndex((s) => !doneMap[s.key]);
  if (activeIdx === -1) activeIdx = STEPS.length - 1;
  if (completed) {
    activeIdx = 5; // Step 6: Report issued and completed
  } else if (preparingReportActive) {
    activeIdx = 4; // Step 5: Inspection complete and preparing report (manual progression only)
  } else if (booked) {
    activeIdx = 3; // Step 4: Booked (must stop at Step 4 until manual Step 5 action)
  }

  return { doneMap, activeIdx };
}

export const AdminStageTracker = ({ job = null, clientFile = null, title = 'Client & Job Progress Tracker' }) => {
  const { doneMap, activeIdx } = resolveProgress({ job, clientFile });

  return (
    <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 shadow-2xs">
      <div className="flex items-center justify-between gap-2 mb-3">
        <span className="text-xs font-extrabold uppercase tracking-wider text-[#0B1F4D]">
          {title}
        </span>
        <span className="text-[11px] font-semibold text-slate-500">
          Current Stage: <strong className="text-[#2563EB]">{STEPS[activeIdx]?.label}</strong>
        </span>
      </div>
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
        {STEPS.map((step, idx) => {
          const isDone = Boolean(doneMap[step.key]);
          const isCurrent = !isDone && idx === activeIdx;
          return (
            <div
              key={step.key}
              className={`rounded-xl px-2.5 py-2 border text-left transition-colors ${
                isDone
                  ? 'bg-emerald-50/80 border-emerald-200 text-emerald-900'
                  : isCurrent
                  ? 'bg-blue-50 border-blue-300 text-[#0B1F4D]'
                  : 'bg-slate-50/70 border-slate-200 text-slate-500'
              }`}
            >
              <div className="flex items-center gap-1.5 mb-0.5">
                {isDone ? (
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                ) : isCurrent ? (
                  <Clock className="w-3.5 h-3.5 text-[#2563EB] shrink-0" />
                ) : (
                  <Circle className="w-3.5 h-3.5 text-slate-300 shrink-0" />
                )}
                <span className="text-[10px] font-bold uppercase tracking-wide">
                  Step {idx + 1}
                </span>
              </div>
              <div className="text-xs font-bold leading-tight">{step.label}</div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
