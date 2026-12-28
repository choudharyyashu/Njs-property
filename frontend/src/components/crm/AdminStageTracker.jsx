import React, { useState, useEffect, useMemo } from 'react';
import { CheckCircle2, Circle, Clock } from 'lucide-react';

const STEPS = [
  { key: 'quote', label: 'Quote' },
  { key: 'quote_accepted', label: 'Quote accepted by client' },
  { key: 'terms_sent', label: 'Terms sent to client' },
  { key: 'terms_signed', label: 'Terms signed by client' },
  { key: 'payment_received', label: 'Payment received' },
  { key: 'booked', label: 'Booked' },
  { key: 'preparing_report', label: 'Inspection complete and preparing report' },
  { key: 'completed', label: 'Report issued and completed' },
];

function resolveProgress({ job = null, lead = null, quotes: scopedQuotes = null, terms: scopedTerms = null, invoices: scopedInvoices = null, clientFile = null }) {
  const jobs = job ? [job] : (!lead && !scopedQuotes && Array.isArray(clientFile?.jobs) ? clientFile.jobs : []);
  const leads = lead ? [lead] : (job?.lead ? [job.lead] : (!job && Array.isArray(clientFile?.leads) ? clientFile.leads : []));
  const quotes = Array.isArray(scopedQuotes)
    ? scopedQuotes
    : [
        ...(Array.isArray(job?.quotes) ? job.quotes : []),
        ...(Array.isArray(lead?.quotes) ? lead.quotes : []),
        ...(!job && !lead && Array.isArray(clientFile?.quotes) ? clientFile.quotes : []),
      ];
  const terms = Array.isArray(scopedTerms)
    ? scopedTerms
    : [
        ...jobs.flatMap((j) => (Array.isArray(j?.terms) ? j.terms : [])),
        ...(!job && !lead && Array.isArray(clientFile?.terms) ? clientFile.terms : []),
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

  const invoices = Array.isArray(scopedInvoices)
    ? scopedInvoices
    : [
        ...jobs.flatMap((j) => (Array.isArray(j?.invoices) ? j.invoices : [])),
        ...(!job && !lead && Array.isArray(clientFile?.invoices) ? clientFile.invoices : []),
      ];
  const paymentReceived =
    booked ||
    preparingReportDone ||
    invoices.some((inv) => String(inv?.status || '').toUpperCase() === 'PAID') ||
    quotes.some((q) => String(q?.status || '').toUpperCase() === 'PAID') ||
    stages.some((s) =>
      ['PAID', 'BOOKED', 'INSPECTED', 'DRAFTING', 'IN_PROGRESS', 'QA_REVIEW', 'REPORT_READY', 'RELEASED', 'COMPLETE', 'COMPLETED'].includes(s)
    );

  const doneMap = {
    quote,
    quote_accepted: quoteAccepted,
    terms_sent: termsSent,
    terms_signed: termsSigned,
    payment_received: paymentReceived,
    booked,
    preparing_report: preparingReportDone,
    completed,
  };

  let activeIdx = STEPS.findIndex((s) => !doneMap[s.key]);
  if (activeIdx === -1) activeIdx = STEPS.length - 1;
  if (completed) {
    activeIdx = 7; // Step 8: Report issued and completed
  } else if (preparingReportActive) {
    activeIdx = 6; // Step 7: Inspection complete and preparing report (manual progression only)
  } else if (booked) {
    activeIdx = 5; // Step 6: Booked (must stop at Step 6 until manual Step 7 action)
  }

  return { doneMap, activeIdx };
}

function buildClientInstructions(clientFile) {
  if (!clientFile) return [];
  const jobs = Array.isArray(clientFile.jobs) ? clientFile.jobs : [];
  const leads = Array.isArray(clientFile.leads) ? clientFile.leads : [];
  const quotes = Array.isArray(clientFile.quotes) ? clientFile.quotes : [];
  const items = [];
  const linkedLeadIds = new Set();

  jobs.forEach((j) => {
    if (j.leadId) linkedLeadIds.add(j.leadId);
    const linkedLead = j.lead || leads.find((l) => l.id === j.leadId) || null;
    const jobQuotes = [
      ...(Array.isArray(j.quotes) ? j.quotes : []),
      ...quotes.filter((q) => q.jobId === j.id || (j.leadId && q.leadId === j.leadId && !q.jobId)),
    ];
    const uniqueQuotes = Array.from(new Map(jobQuotes.map((q) => [q.id, q])).values());
    const stageUpper = String(j.stage || '').toUpperCase();
    items.push({
      key: `job:${j.id}`,
      jobId: j.id,
      leadId: j.leadId || linkedLead?.id || null,
      label: `${j.reference || `JOB-${j.id}`} • ${j.serviceType || 'Survey'}`,
      isDone: ['COMPLETE', 'COMPLETED', 'RELEASED'].includes(stageUpper) || Boolean(j.cancelled),
      payload: {
        job: j,
        lead: linkedLead,
        quotes: uniqueQuotes,
        terms: Array.isArray(j.terms) ? j.terms : [],
        invoices: Array.isArray(j.invoices) ? j.invoices : [],
      },
    });
  });

  leads.forEach((l) => {
    if (linkedLeadIds.has(l.id)) return;
    const leadQuotes = [
      ...(Array.isArray(l.quotes) ? l.quotes : []),
      ...quotes.filter((q) => q.leadId === l.id && !q.jobId),
    ];
    const uniqueQuotes = Array.from(new Map(leadQuotes.map((q) => [q.id, q])).values());
    items.push({
      key: `lead:${l.id}`,
      jobId: null,
      leadId: l.id,
      label: `${l.reference || `LEAD-${l.id}`} • ${l.serviceType || 'Quote Request'}`,
      isDone: false,
      payload: {
        job: null,
        lead: l,
        quotes: uniqueQuotes,
        terms: [],
        invoices: [],
      },
    });
  });

  quotes.forEach((q) => {
    if (q.jobId || (q.leadId && leads.some((l) => l.id === q.leadId))) return;
    items.push({
      key: `quote:${q.id}`,
      jobId: null,
      leadId: q.leadId || null,
      label: `${q.reference || `QUO-${q.id}`} • Quote`,
      isDone: false,
      payload: {
        job: null,
        lead: null,
        quotes: [q],
        terms: [],
        invoices: [],
      },
    });
  });

  return items;
}

export const AdminStageTracker = ({
  job = null,
  clientFile = null,
  preferredJobId = null,
  preferredLeadId = null,
  title = 'Client & Job Progress Tracker',
  onStepClick = null,
}) => {
  const instructions = useMemo(
    () => (job ? [] : buildClientInstructions(clientFile)),
    [job, clientFile]
  );

  const defaultKey = useMemo(() => {
    if (instructions.length === 0) return '';
    if (preferredJobId) {
      const matchJob = instructions.find((i) => Number(i.jobId) === Number(preferredJobId));
      if (matchJob) return matchJob.key;
    }
    if (preferredLeadId) {
      const matchLead = instructions.find((i) => Number(i.leadId) === Number(preferredLeadId));
      if (matchLead) return matchLead.key;
    }
    const active = instructions.find((i) => !i.isDone);
    return active ? active.key : instructions[0].key;
  }, [instructions, preferredJobId, preferredLeadId]);

  const [selectedKey, setSelectedKey] = useState(defaultKey);

  useEffect(() => {
    setSelectedKey((prev) => (instructions.some((i) => i.key === prev) ? prev : defaultKey));
  }, [defaultKey, instructions]);

  const activeInstruction = instructions.find((i) => i.key === selectedKey) || instructions[0] || null;
  const trackerPayload = job ? { job } : (activeInstruction ? activeInstruction.payload : { clientFile });
  const { doneMap, activeIdx } = resolveProgress(trackerPayload);

  return (
    <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 shadow-2xs">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
        <span className="text-xs font-extrabold uppercase tracking-wider text-[#0B1F4D]">
          {title}
        </span>
        <span className="text-[11px] font-semibold text-slate-500">
          Current Stage: <strong className="text-amber-600">{STEPS[activeIdx]?.label}</strong>
        </span>
      </div>
      {instructions.length > 1 && (
        <div className="flex flex-wrap items-center gap-1.5 mb-3 pb-2.5 border-b border-slate-100">
          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mr-1">
            Tracking:
          </span>
          {instructions.map((inst) => (
            <button
              key={inst.key}
              type="button"
              onClick={() => setSelectedKey(inst.key)}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition-colors cursor-pointer ${
                activeInstruction?.key === inst.key
                  ? 'bg-[#0B1F4D] text-white border-[#0B1F4D]'
                  : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
              }`}
            >
              {inst.label}
            </button>
          ))}
        </div>
      )}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        {STEPS.map((step, idx) => {
          const isDone = Boolean(doneMap[step.key]);
          const isCurrent = !isDone && idx === activeIdx;
          const isClickable = typeof onStepClick === 'function';
          const canConfirmPayment = isClickable && step.key === 'payment_received' && !isDone;
          const cardClass = `rounded-xl px-2.5 py-2 border text-left transition-colors ${
            isDone
              ? 'bg-emerald-50/80 border-emerald-200 text-emerald-900'
              : isCurrent
              ? 'bg-amber-50 border-amber-300 text-amber-950'
              : 'bg-slate-50/70 border-slate-200 text-slate-500'
          } ${
            canConfirmPayment
              ? 'cursor-pointer hover:border-amber-500 hover:bg-amber-100/80 ring-1 ring-amber-300/60'
              : isClickable
              ? 'cursor-pointer hover:opacity-90'
              : ''
          }`;
          const content = (
            <>
              <div className="flex items-center gap-1.5 mb-0.5">
                {isDone ? (
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                ) : isCurrent ? (
                  <Clock className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                ) : (
                  <Circle className="w-3.5 h-3.5 text-slate-300 shrink-0" />
                )}
                <span className="text-[10px] font-bold uppercase tracking-wide">
                  Step {idx + 1}
                </span>
              </div>
              <div className="text-xs font-bold leading-tight">{step.label}</div>
              {canConfirmPayment && (
                <div className="text-[10px] font-bold text-amber-800 mt-1 underline">
                  Click to confirm
                </div>
              )}
            </>
          );

          return isClickable ? (
            <button
              key={step.key}
              type="button"
              onClick={() =>
                onStepClick(step.key, {
                  ...trackerPayload,
                  isDone,
                  isCurrent,
                  stepIndex: idx,
                  label: step.label,
                })
              }
              className={cardClass}
            >
              {content}
            </button>
          ) : (
            <div key={step.key} className={cardClass}>
              {content}
            </div>
          );
        })}
      </div>
    </div>
  );
};
