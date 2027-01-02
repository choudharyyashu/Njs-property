import { api } from './apiClient';

/**
 * Superadmin API Client — All 11 Menus
 */

// In-flight deduplication and short in-memory cache to prevent redundant UI fetch storms
const createCache = (fetcher, ttlMs = 20000) => {
  let cachedPromise = null;
  let cachedTime = 0;
  return {
    get: (params = '') => {
      const now = Date.now();
      if (!params && cachedPromise && now - cachedTime < ttlMs) {
        return cachedPromise;
      }
      const p = fetcher(params).catch((err) => {
        cachedPromise = null;
        throw err;
      });
      if (!params) {
        cachedPromise = p;
        cachedTime = now;
      }
      return p;
    },
    invalidate: () => {
      cachedPromise = null;
      cachedTime = 0;
    },
  };
};

const serializeQueryParams = (params) => {
  if (!params) return '';
  if (typeof params === 'string') return params.replace(/^\?/, '');
  if (typeof params === 'object') {
    const search = new URLSearchParams();
    Object.entries(params).forEach(([key, value]) => {
      if (value !== undefined && value !== null && value !== '') {
        search.set(key, String(value));
      }
    });
    return search.toString();
  }
  return '';
};

const statsCache = createCache(() => api.get('/dashboard/stats'));
const bucketsCache = createCache(() => api.get('/dashboard/action-buckets'));
const jobsCache = createCache((params = '') => {
  const qs = serializeQueryParams(params);
  return api.get(`/survey-jobs${qs ? `?${qs}` : ''}`);
});
const leadsCache = createCache((params = '') => {
  const qs = serializeQueryParams(params);
  return api.get(`/crm-and-leads${qs ? `?${qs}` : ''}`);
});

// Menu 1: Dashboard
export const adminDashboardApi = {
  getSummary: () => api.get('/dashboard/summary'),
  getHistory: (params = {}) => api.get('/dashboard/history', { params }),
  getSentLog: (params = {}) => api.get('/dashboard/sent-log', { params }),
  getStats: () => statsCache.get(),
  getActionBuckets: () => bucketsCache.get(),
  getRecentActivity: () => api.get('/dashboard/recent-activity'),
  invalidateCache: () => {
    statsCache.invalidate();
    bucketsCache.invalidate();
  },
};

// Menu 2: Users & Roles
export const adminUsersAndRolesApi = {
  getUsers: (params = '') => api.get(`/users-and-roles${params ? `?${params}` : ''}`),
  getMetrics: () => api.get('/users-and-roles/metrics'),
  createUser: (userData) => api.post('/users-and-roles', userData),
  updateUser: (id, data) => api.patch(`/users-and-roles/${id}`, data),
  deleteUser: (id) => api.delete(`/users-and-roles/${id}`),
  forceLogout: (id) => api.post(`/users-and-roles/${id}/force-logout`, {}),
  getPermissions: () => api.get('/users-and-roles/permissions'),
  updatePermissions: (permissions) => api.put('/users-and-roles/permissions', { permissions }),
};

// Menu 3: Companies
export const adminCompaniesApi = {
  getCompanies: (params = '') => api.get(`/companies${params ? `?${params}` : ''}`),
  getMetrics: () => api.get('/companies/metrics'),
  createCompany: (companyData) => api.post('/companies', companyData),
  updateCompany: (id, data) => api.patch(`/companies/${id}`, data),
  deleteCompany: (id) => api.delete(`/companies/${id}`),
};

// Menu 4: Surveyors
let cachedSurveyorsPromise = null;
let cachedSurveyorsTime = 0;

export const adminSurveyorsApi = {
  getSurveyors: (params = '') => {
    const now = Date.now();
    if (!params && cachedSurveyorsPromise && now - cachedSurveyorsTime < 30000) {
      return cachedSurveyorsPromise;
    }
    const p = api.get(`/surveyors${params ? `?${params}` : ''}`).catch((err) => {
      cachedSurveyorsPromise = null;
      throw err;
    });
    if (!params) {
      cachedSurveyorsPromise = p;
      cachedSurveyorsTime = now;
    }
    return p;
  },
  getMetrics: () => api.get('/surveyors/metrics'),
  onboardSurveyor: (surveyorData) => {
    cachedSurveyorsPromise = null;
    return api.post('/surveyors', surveyorData);
  },
  updateSurveyor: (id, data) => {
    cachedSurveyorsPromise = null;
    return api.patch(`/surveyors/${id}`, data);
  },
};

// Menu 5: CRM & Leads
export const adminCrmAndLeadsApi = {
  getLeads: (params = '') => leadsCache.get(params),
  getMetrics: () => api.get('/crm-and-leads/metrics'),
  createLead: (leadData) => {
    leadsCache.invalidate();
    bucketsCache.invalidate();
    statsCache.invalidate();
    return api.post('/crm-and-leads', leadData);
  },
  deleteLead: (id) => {
    leadsCache.invalidate();
    bucketsCache.invalidate();
    statsCache.invalidate();
    return api.delete(`/crm-and-leads/${encodeURIComponent(id)}`);
  },
  updateStatus: (id, status) => {
    leadsCache.invalidate();
    bucketsCache.invalidate();
    statsCache.invalidate();
    return api.patch(`/crm-and-leads/${id}/status`, { status });
  },
  updateLeadServiceType: (id, data) => {
    leadsCache.invalidate();
    bucketsCache.invalidate();
    statsCache.invalidate();
    return api.patch(`/crm-and-leads/${encodeURIComponent(id)}/service-type`, data);
  },
  addCallLog: (callData) => {
    leadsCache.invalidate();
    return api.post('/crm-and-leads/call-logs', callData);
  },
  addClientNote: (noteData) => {
    leadsCache.invalidate();
    return api.post('/crm-and-leads/client-file/notes', noteData);
  },
  updateClientNote: (id, noteData) => {
    leadsCache.invalidate();
    return api.patch(`/crm-and-leads/client-file/notes/${id}`, noteData);
  },
  addComplaint: (complaintData) => {
    leadsCache.invalidate();
    return api.post('/crm-and-leads/complaints', complaintData);
  },
  resolveComplaint: (id, notes) => {
    leadsCache.invalidate();
    return api.patch(`/crm-and-leads/complaints/${id}/resolve`, { resolutionNotes: notes });
  },
  getClientFile: ({ leadId, jobId, contactId, email } = {}) => {
    const qs = new URLSearchParams();
    if (leadId) qs.set('leadId', String(leadId));
    if (jobId) qs.set('jobId', String(jobId));
    if (contactId) qs.set('contactId', String(contactId));
    if (email) qs.set('email', String(email));
    return api.get(`/crm-and-leads/client-file?${qs.toString()}`);
  },
  archiveClientFile: (payload) => {
    leadsCache.invalidate();
    jobsCache.invalidate();
    bucketsCache.invalidate();
    statsCache.invalidate();
    return api.post('/crm-and-leads/client-file/archive', payload);
  },
  unarchiveClientFile: (payload) => {
    leadsCache.invalidate();
    jobsCache.invalidate();
    bucketsCache.invalidate();
    statsCache.invalidate();
    return api.post('/crm-and-leads/client-file/unarchive', payload);
  },
  updateClientFileDetails: (payload) => {
    leadsCache.invalidate();
    jobsCache.invalidate();
    return api.patch('/crm-and-leads/client-file/details', payload);
  },
  deleteClientFile: (payload) => {
    leadsCache.invalidate();
    jobsCache.invalidate();
    bucketsCache.invalidate();
    statsCache.invalidate();
    return api.post('/crm-and-leads/client-file/delete', payload);
  },
  importLsd: ({ mode = 'email', rawText }) => {
    leadsCache.invalidate();
    bucketsCache.invalidate();
    statsCache.invalidate();
    return api.post('/crm-and-leads/lsd/import', { mode, rawText });
  },
  getLsdWebhookLogs: (params = {}) => {
    const qs = new URLSearchParams();
    if (params.result) qs.set('result', params.result);
    if (params.limit) qs.set('limit', String(params.limit));
    return api.get(`/crm-and-leads/lsd/webhook-logs${qs.toString() ? `?${qs.toString()}` : ''}`);
  },
  reprocessLsdWebhookLog: (logId) => {
    leadsCache.invalidate();
    bucketsCache.invalidate();
    statsCache.invalidate();
    return api.post(`/crm-and-leads/lsd/webhook-logs/${encodeURIComponent(logId)}/reprocess`, {});
  },
};

// Menu 6: Survey Jobs
export const adminSurveyJobsApi = {
  getJobs: (params = '') => jobsCache.get(params),
  getMetrics: () => api.get('/survey-jobs/metrics'),
  getJobById: (id) => api.get(`/survey-jobs/${id}`),
  createJob: (jobData) => {
    jobsCache.invalidate();
    bucketsCache.invalidate();
    statsCache.invalidate();
    return api.post('/survey-jobs', jobData);
  },
  updateStage: (id, newStage, reason = '') => {
    jobsCache.invalidate();
    bucketsCache.invalidate();
    statsCache.invalidate();
    return api.patch(`/survey-jobs/${id}/stage`, { newStage, reason });
  },
  assignSurveyor: (id, assignmentData) => {
    jobsCache.invalidate();
    bucketsCache.invalidate();
    statsCache.invalidate();
    return api.patch(`/survey-jobs/${id}/assign-surveyor`, assignmentData);
  },
  rescheduleJob: (id, rescheduleData) => {
    jobsCache.invalidate();
    bucketsCache.invalidate();
    statsCache.invalidate();
    return api.patch(`/survey-jobs/${id}/reschedule`, rescheduleData);
  },
  confirmInspectionWentAhead: (id, payload = {}) => {
    jobsCache.invalidate();
    bucketsCache.invalidate();
    statsCache.invalidate();
    return api.post(`/survey-jobs/${encodeURIComponent(String(id))}/confirm-inspection-went-ahead`, payload);
  },
  updateReportDueDate: (id, reportDueDate) => {
    jobsCache.invalidate();
    bucketsCache.invalidate();
    statsCache.invalidate();
    return api.patch(`/survey-jobs/${encodeURIComponent(String(id))}/report-due-date`, { reportDueDate });
  },
  deleteJob: (id) => {
    jobsCache.invalidate();
    bucketsCache.invalidate();
    statsCache.invalidate();
    return api.delete(`/survey-jobs/${encodeURIComponent(id)}`);
  },
};

// Menu 7: Messages Inbox
export const adminMessagesApi = {
  getThreads: (params = '') => api.get(`/messages/threads${params ? `?${params}` : ''}`),
  getMetrics: () => api.get('/messages/metrics'),
  getThreadMessages: (convId) => api.get(`/messages/threads/${convId}`),
  sendMessage: (msgData) => api.post('/messages', msgData),
  markRead: (convId) => api.patch(`/messages/read/${convId}`),
  getConversations: (params = {}) => api.get('/messages/admin/conversations', { params }),
  getConversationMessages: (id) => api.get(`/messages/admin/conversations/${id}/messages`),
  replyConversation: (id, payload) => api.post(`/messages/admin/conversations/${id}/reply`, payload),
  assignConversation: (id, assignedToId) => api.patch(`/messages/admin/conversations/${id}/assign`, { assignedToId }),
  updateConversationStatus: (id, status) => api.patch(`/messages/admin/conversations/${id}/status`, { status }),
  runReminders: (hours) => api.post('/messages/admin/reminders/run', { hours }),
};

// Menu 8: Quotations & Payments
export const adminQuotationsAndPaymentsApi = {
  getQuotes: (params = '') => api.get(`/quotations-and-payments/quotes${params ? `?${params}` : ''}`),
  getInvoices: (params = '') => api.get(`/quotations-and-payments/invoices${params ? `?${params}` : ''}`),
  getMetrics: () => api.get('/quotations-and-payments/metrics'),
  previewQuote: (quoteData) => api.post('/quotations-and-payments/quotes/preview', quoteData),
  createQuote: (quoteData) => api.post('/quotations-and-payments/quotes', quoteData),
  updateQuote: (id, quoteData) => api.put(`/quotations-and-payments/quotes/${id}`, quoteData),
  updateQuoteStatus: (id, status) => api.patch(`/quotations-and-payments/quotes/${id}/status`, { status }),
  resendQuote: (id) => api.post(`/quotations-and-payments/quotes/${id}/resend`, {}),
  deleteQuote: (id) => api.delete(`/quotations-and-payments/quotes/${id}`),
  restoreQuote: (id) => api.post(`/quotations-and-payments/quotes/${id}/restore`, {}),
  settleBacs: (id, bacsData) => api.post(`/quotations-and-payments/invoices/${id}/settle-bacs`, bacsData),
};

// Menu 9: Terms & Documents
export const adminTermsAndDocumentsApi = {
  getTerms: (params = '') => api.get(`/terms-and-documents${params ? `?${params}` : ''}`),
  getMetrics: () => api.get('/terms-and-documents/metrics'),
  getTemplates: () => api.get('/terms-and-documents/templates'),
  previewTerms: (data) => api.post('/terms-and-documents/preview', data),
  issueTerms: (termsData) => api.post('/terms-and-documents', termsData),
  resendTerms: (id) => api.post(`/terms-and-documents/${id}/resend`, {}),
  markSigned: (id, signData = {}) => api.patch(`/terms-and-documents/${id}/sign`, signData),
  getAuditCertificate: (id) => api.get(`/terms-and-documents/${id}/audit-certificate`),
};

// Menu 10: Reports & Analytics
export const adminReportsAndAnalyticsApi = {
  getReports: (params = '') => api.get(`/reports-and-analytics${params ? `?${params}` : ''}`),
  getMetrics: () => api.get('/reports-and-analytics/metrics'),
  getDueReports: (filter = 'all') => api.get('/reports-and-analytics/due', { params: { filter } }),
  approveQa: (id, versionId = null) => api.patch(`/reports-and-analytics/${id}/qa-approve`, versionId ? { versionId } : {}),
  releaseReport: (id, versionId = null) => api.post(`/reports-and-analytics/${id}/release`, versionId ? { versionId } : {}),
  rejectQa: (id, notes, versionId = null) => api.patch(`/reports-and-analytics/${id}/qa-reject`, { notes, ...(versionId ? { versionId } : {}) }),
  deleteQaReport: (id) => api.delete(`/reports-and-analytics/${id}/qa-report`),
  uploadReport: (id, pdfUrl) => api.post(`/reports-and-analytics/${id}/upload`, { reportPdfUrl: pdfUrl }),
  uploadAndSendReport: (id, payload) =>
    api.post(`/reports-and-analytics/${id}/upload-and-send`, payload),
};

// Menu 11: Settings
export const adminSettingsApi = {
  getSettings: () => api.get('/settings'),
  updateSettings: (settingsData) => api.patch('/settings', settingsData),
  getRateCards: () => api.get('/settings/rate-cards'),
  createRateCard: (data) => api.post('/settings/rate-cards', data),
  updateRateCard: (id, data) => api.patch(`/settings/rate-cards/${id}`, data),
  deleteRateCard: (id) => api.delete(`/settings/rate-cards/${id}`),
  createPricingRule: (data) => api.post('/settings/pricing-rules', data),
  updatePricingRule: (id, data) => api.patch(`/settings/pricing-rules/${id}`, data),
  deletePricingRule: (id) => api.delete(`/settings/pricing-rules/${id}`),
  getEmailStatus: () => api.get('/settings/email-status'),
  sendTestEmail: (to) => api.post('/settings/test-email', { to }),
  getEmailLogs: (status) => api.get('/settings/email-logs', { params: status ? { status } : {} }),
  resendEmailLog: (id) => api.post(`/settings/email-logs/${id}/resend`),
  getEmailTemplates: () => api.get('/settings/email-templates'),
  testSendEmailTemplate: (data) => api.post('/settings/email-templates/test-send', data),
};

export const availabilityApi = {
  getSlots: (params) => api.get('/availability/slots', { params }),
  bookSlot: (data) => api.post('/availability/book', data),
  getDiary: (params) => api.get('/availability/diary', { params }),
  saveColours: (data) => api.put('/availability/colours', data),
  rescheduleAppointment: (id, data) => api.patch(`/availability/appointments/${id}/reschedule`, data),
  getScheduleConfig: (surveyorId) =>
    api.get('/availability/schedule-config', { params: surveyorId ? { surveyorId } : {} }),
  addWindow: (data) => api.post('/availability/windows', data),
  updateWindow: (id, data) => api.patch(`/availability/windows/${id}`, data),
  deleteWindow: (id) => api.delete(`/availability/windows/${id}`),
  addTimeOff: (data) => api.post('/availability/time-off', data),
  updateTimeOff: (id, data) => api.patch(`/availability/time-off/${id}`, data),
  deleteTimeOff: (id) => api.delete(`/availability/time-off/${id}`),
  allocateJob: (jobId, data) => api.post(`/survey-jobs/${jobId}/allocate`, data),
};

export const bookingChangesApi = {
  list: () => api.get('/booking-changes'),
  approve: (id, data) => api.post(`/booking-changes/${id}/approve`, data),
  reject: (id, data) => api.post(`/booking-changes/${id}/reject`, data),
  cancelJob: (jobId, data) => api.post(`/booking-changes/jobs/${jobId}/cancel`, data),
  reassignJob: (jobId, data) => api.post(`/booking-changes/jobs/${jobId}/reassign`, data),
  recordRefund: (jobId, data) => api.post(`/booking-changes/jobs/${jobId}/refund`, data),
};

export const crmReportsApi = {
  getSummary: (params) => api.get('/reports-and-analytics/crm-summary', { params }),
  exportCsv: (type, params) =>
    api.get('/reports-and-analytics/export', { params: { type, ...params }, responseType: 'blob' }),
  listFollowUps: (includeDone = false) =>
    api.get('/reports-and-analytics/follow-ups', { params: { includeDone } }),
  createFollowUp: (data) => api.post('/reports-and-analytics/follow-ups', data),
  completeFollowUp: (id) => api.patch(`/reports-and-analytics/follow-ups/${id}/done`),
  getPropertyHistory: (params) => api.get('/reports-and-analytics/property-history', { params }),
};

