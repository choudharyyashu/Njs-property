/**
 * P37 Canonical Quote / Job Status Chips (Frontend)
 * Mirrors backend/src/utils/quoteStatus.js
 */

export const QUOTE_STATUS_OPTIONS = [
  { key: 'NEW_VIEWED', label: 'New/Viewed', badgeClass: 'bg-slate-100 text-slate-700 border-slate-200' },
  { key: 'QUOTE_SENT', label: 'Quote Sent', badgeClass: 'bg-sky-50 text-sky-700 border-sky-200' },
  { key: 'QUOTE_ACCEPTED', label: 'Quote Accepted', badgeClass: 'bg-blue-50 text-blue-700 border-blue-200' },
  { key: 'TERMS_SENT', label: 'Terms Sent', badgeClass: 'bg-violet-50 text-violet-700 border-violet-200' },
  { key: 'TERMS_SIGNED', label: 'Terms Submitted/Signed', badgeClass: 'bg-indigo-50 text-indigo-700 border-indigo-200' },
  { key: 'PAYMENT_CLAIMED', label: 'Payment Claimed', badgeClass: 'bg-amber-50 text-amber-800 border-amber-200' },
  { key: 'PAID', label: 'Paid', badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  { key: 'BOOKED', label: 'Booked', badgeClass: 'bg-teal-50 text-teal-700 border-teal-200' },
  { key: 'CANCELLED', label: 'Cancelled', badgeClass: 'bg-rose-50 text-rose-700 border-rose-200' },
];

export const QUOTE_STATUS_BY_KEY = Object.fromEntries(QUOTE_STATUS_OPTIONS.map((s) => [s.key, s]));
