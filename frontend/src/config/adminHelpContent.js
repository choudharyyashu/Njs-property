/**
 * In-app plain-English help sections for Admin pages (mirrors docs/ADMIN_GUIDE.md).
 */
export const ADMIN_HELP_SECTIONS = {
  dashboard: {
    title: 'Operations Dashboard',
    summary: 'Your daily action queue. Click any coloured counter to open only the items waiting on you.',
    steps: [
      'Quotes to submit: Leads waiting for you to enter a price and click Send Quote.',
      'Terms to send: Accepted quotes waiting for Terms of Engagement.',
      'Appointments to book: Paid/signed jobs waiting for a surveyor date.',
      'Appointments to confirm: Provisional bookings waiting for confirmation.',
      'Reports to submit: Inspected jobs or QA-rejected reports waiting for upload.',
    ],
  },
  leads: {
    title: 'CRM & Leads (Enquiries)',
    summary: 'All website, LSD, and manual enquiries arrive here. Stage 1 Welcome email is sent automatically with no price.',
    steps: [
      'Click any lead row to open its Client File.',
      'Check property details, then click Send Quote to enter your fee and email the price + portal link.',
      'LSD leads arrive automatically with source "LSD" — treat them the same as website leads.',
    ],
  },
  quotes: {
    title: 'Quotations & Payments',
    summary: 'Manage quotes, verify bank transfers (BACS), and export CSVs.',
    steps: [
      'Click a row to open the Client File.',
      'To record/verify payment: click the three-dots menu -> Verify and mark paid.',
      'Use column search boxes or status chips to filter, and Save View to keep your layout.',
      'Accepted or invoiced quotes cannot be deleted (use Cancel/Supersede instead).',
    ],
  },
  jobs: {
    title: 'Survey Jobs & Job File',
    summary: 'Full workspace for each instruction: notes, agent/keyholder access details, documents, and report QA.',
    steps: [
      'Open a job to add internal notes (customers never see internal notes).',
      'Enter Keyholder Name and Access Arrangement so the surveyor can see them on site.',
      'Upload documents or review the surveyor draft report, then click Release Report when approved.',
    ],
  },
  terms: {
    title: 'Terms & Documents',
    summary: 'Track sent and signed Terms of Engagement and download signed PDFs.',
    steps: [
      'Click Resend on any unsigned agreement to send the signing link again.',
      'Change service-to-template mapping or bump versions in Admin Settings > Terms.',
    ],
  },
  messages: {
    title: 'Messages Inbox',
    summary: 'Two-way messages with customers. Replies also trigger an email notification.',
    steps: [
      'Select a conversation on the left, type your reply, and click Send.',
      'Attach files if needed — customers only see attachments on their own job.',
    ],
  },
  users: {
    title: 'Admin Team & Users',
    summary: 'Create individual staff accounts and manage mandatory 2FA.',
    steps: [
      'OWNER can add STAFF admins, disable accounts, or reset another admin’s 2FA.',
      'Every admin must set up an authenticator app (TOTP 2FA) on first login and save their 10 backup codes.',
    ],
  },
  settings: {
    title: 'System Settings',
    summary: 'Single source of truth for company details, VAT status, RICS number, Terms mapping, and Email Logs.',
    steps: [
      'Set VAT Status (REGISTERED with VAT number, or NOT_REGISTERED) before sending quotes.',
      'Check Email Logs at the bottom to see if any email bounced or failed, and click Resend.',
    ],
  },
  default: {
    title: 'NJS Admin Quick Help',
    summary: 'Need step-by-step instructions? See docs/ADMIN_GUIDE.md for all 12 office tasks.',
    steps: [
      'Use the left sidebar or Dashboard counters to jump straight to work waiting for action.',
      'Customers never see internal notes, keyholder/access details, or draft/rejected reports.',
    ],
  },
};

export function resolveAdminHelpSection(pathname = '', breadcrumb = []) {
  const p = String(pathname || '').toLowerCase();
  const b = breadcrumb.join(' ').toLowerCase();
  if (p.includes('dashboard') || b.includes('dashboard')) return ADMIN_HELP_SECTIONS.dashboard;
  if (p.includes('lead') || p.includes('crm') || b.includes('lead')) return ADMIN_HELP_SECTIONS.leads;
  if (p.includes('quote') || p.includes('payment') || b.includes('quotation')) return ADMIN_HELP_SECTIONS.quotes;
  if (p.includes('job') || b.includes('job')) return ADMIN_HELP_SECTIONS.jobs;
  if (p.includes('term') || b.includes('term')) return ADMIN_HELP_SECTIONS.terms;
  if (p.includes('message') || b.includes('message')) return ADMIN_HELP_SECTIONS.messages;
  if (p.includes('user') || b.includes('user')) return ADMIN_HELP_SECTIONS.users;
  if (p.includes('setting') || b.includes('setting')) return ADMIN_HELP_SECTIONS.settings;
  return ADMIN_HELP_SECTIONS.default;
}
