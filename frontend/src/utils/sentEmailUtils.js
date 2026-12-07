import DOMPurify from 'dompurify';

export const EMAIL_STATUS_OPTIONS = [
  { value: '', label: 'All statuses' },
  { value: 'SENT', label: 'Sent' },
  { value: 'DELIVERED', label: 'Delivered' },
  { value: 'OPENED', label: 'Opened' },
  { value: 'CLICKED', label: 'Clicked' },
  { value: 'QUEUED', label: 'Queued' },
  { value: 'BOUNCED', label: 'Bounced' },
  { value: 'COMPLAINED', label: 'Complained' },
  { value: 'FAILED', label: 'Failed' },
];

const STATUS_BADGE_MAP = {
  FAILED: { label: 'Failed', className: 'bg-rose-100 text-rose-800 border border-rose-200' },
  COMPLAINED: { label: 'Complained', className: 'bg-rose-100 text-rose-800 border border-rose-200' },
  BOUNCED: { label: 'Bounced', className: 'bg-orange-100 text-orange-800 border border-orange-200' },
  QUEUED: { label: 'Queued', className: 'bg-amber-100 text-amber-800 border border-amber-200' },
  CLICKED: { label: 'Clicked', className: 'bg-indigo-100 text-indigo-800 border border-indigo-200' },
  OPENED: { label: 'Opened', className: 'bg-teal-100 text-teal-800 border border-teal-200' },
  DELIVERED: { label: 'Delivered', className: 'bg-emerald-100 text-emerald-800 border border-emerald-200' },
  SENT: { label: 'Sent', className: 'bg-sky-100 text-sky-800 border border-sky-200' },
};

export function getEmailStatusBadge(status, rawStatus = '') {
  const key = String(status || rawStatus || '').trim().toUpperCase();
  if (STATUS_BADGE_MAP[key]) {
    return STATUS_BADGE_MAP[key];
  }
  return {
    label: String(status || rawStatus || 'Unknown'),
    className: 'bg-slate-100 text-slate-700 border border-slate-200',
  };
}

export function maskSensitiveHtmlTokens(html = '') {
  if (!html) return '';
  return String(html)
    .replace(/([?&](?:token|activationToken|resetToken|password|secret)=)([^&"'\s<>]+)/gi, '$1***MASKED***')
    .replace(/(\/(?:activate|reset-password)\/)([A-Za-z0-9._-]{12,})/gi, '$1***MASKED***');
}

const PREVIEW_NON_NAV_STYLE =
  '<style>a, button, form { pointer-events: none !important; cursor: default !important; }</style>';

export function sanitizeEmailPreviewHtml(html = '') {
  if (!html) return '';
  const masked = maskSensitiveHtmlTokens(html);
  const cleaned =
    typeof window !== 'undefined' && DOMPurify && typeof DOMPurify.sanitize === 'function'
      ? DOMPurify.sanitize(masked)
      : masked
          .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '')
          .replace(/\son[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '')
          .replace(/javascript\s*:/gi, 'blocked:');
  return cleaned ? `${PREVIEW_NON_NAV_STYLE}${cleaned}` : '';
}

export function formatLondonEmailDateTime(iso) {
  if (!iso) return 'Unknown';
  try {
    const dt = new Date(iso);
    if (Number.isNaN(dt.getTime())) return 'Unknown';
    return new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Europe/London',
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(dt);
  } catch {
    return 'Unknown';
  }
}

export function buildClientFileUrl({ leadId, jobId, email, tab = 'emails' } = {}) {
  const params = new URLSearchParams();
  if (leadId !== undefined && leadId !== null && leadId !== '') params.set('leadId', String(leadId));
  if (jobId !== undefined && jobId !== null && jobId !== '') params.set('jobId', String(jobId));
  if (email) params.set('email', String(email));
  if (!leadId && !jobId && !email) return null;
  if (tab) params.set('tab', String(tab));
  return `/admin/client-file?${params.toString()}`;
}

const SOURCE_TO_BACKEND = {
  WEBSITE: 'WEBSITE',
  'LOCAL SURVEYORS DIRECT': 'Local Surveyors Direct',
  LSD: 'Local Surveyors Direct',
  'EMAIL INQUIRY': 'PHONE',
  PHONE: 'PHONE',
  REFERRAL: 'REFERRAL',
  PARTNER: 'PARTNER_AGENCY',
  PARTNER_AGENCY: 'PARTNER_AGENCY',
  'EXPERT WITNESS FORM': 'EXPERT_WITNESS',
  EXPERT_WITNESS: 'EXPERT_WITNESS',
  'GOOGLE ADS': 'GOOGLE_ADS',
  GOOGLE_ADS: 'GOOGLE_ADS',
};

export function buildManualLeadPayload(newLead = {}) {
  const rawSource = String(newLead?.source || '').trim();
  const mappedSource = rawSource ? SOURCE_TO_BACKEND[rawSource.toUpperCase()] || rawSource : 'WEBSITE';

  const rawVal = newLead?.estimatedValue;
  const numericVal =
    rawVal !== undefined && rawVal !== null && rawVal !== ''
      ? parseFloat(String(rawVal).replace(/[^0-9.]/g, ''))
      : NaN;

  return {
    clientName: newLead?.customerName || '',
    clientEmail: newLead?.customerEmail || '',
    clientPhone: newLead?.customerPhone || null,
    propertyAddress: newLead?.property || newLead?.location || '',
    postcode: newLead?.postcode || newLead?.location?.split(',')?.pop()?.trim() || '',
    serviceType: newLead?.enquiry || 'RICS Level 2 Home Survey',
    ...(Number.isFinite(numericVal) && numericVal > 0 ? { estimatedValue: numericVal } : {}),
    source: mappedSource,
    sendWelcomeEmail: Boolean(newLead?.sendWelcomeEmail === true),
  };
}
