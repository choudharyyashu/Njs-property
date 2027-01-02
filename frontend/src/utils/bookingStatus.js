import { normalizeJobStage } from './jobStages';

const LABELS = {
  ENQUIRY: 'Enquiry Received',
  QUOTE_ISSUED: 'Awaiting Quote Acceptance',
  QUOTE_ACCEPTED: 'Awaiting Terms Signature',
  TERMS_SIGNED: 'Awaiting Payment',
  PAID: 'Awaiting Inspection Date',
  BOOKED: 'Inspection Booked',
  INSPECTED: 'Inspection Completed – Report in Preparation',
  DRAFTING: 'Inspection Completed – Report in Preparation',
  QA_REVIEW: 'Inspection Completed – Report in Preparation',
  COMPLETE: 'Inspection Completed – Report Delivered',
};

/**
 * Client-facing booking status. It follows the job stage set by NJS, not the inspection date:
 * an inspection can be carried out before the date originally booked.
 */
export const getBookingStatus = (booking) => {
  if (booking?.cancelled) return { label: 'Cancelled', isPast: true, isDelivered: false };
  const stage = normalizeJobStage(booking?.stage);
  return {
    label: LABELS[stage],
    isPast: ['INSPECTED', 'DRAFTING', 'QA_REVIEW', 'COMPLETE'].includes(stage),
    isDelivered: stage === 'COMPLETE',
  };
};
