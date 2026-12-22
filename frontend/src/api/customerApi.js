import { api } from './apiClient';

/**
 * Customer Portal API Client — All 14 Menus
 * With Strict Customer Isolation
 */

// Menu 1: Dashboard
export const customerDashboardApi = {
  getDashboard: () => api.get('/customer/my-dashboard'),
};

// Menu 2: My Quotations
export const customerQuotationsApi = {
  getQuotations: () => api.get('/customer/quotations'),
  acceptQuotation: (id) => api.post(`/customer/quotations/${id}/accept`),
};

// Menu 3: My Bookings
export const customerBookingsApi = {
  getBookings: () => api.get('/customer/my-bookings'),
  getSlots: (params) => api.get('/availability/slots', { params }),
  bookSlot: (data) => api.post('/availability/book', data),
  getChangeRequests: () => api.get('/customer/my-bookings/change-requests'),
  requestReschedule: (jobId, data) => api.post(`/customer/my-bookings/${jobId}/request-reschedule`, data),
  requestCancellation: (jobId, data) => api.post(`/customer/my-bookings/${jobId}/request-cancellation`, data),
};

// Menu 4: Track My Survey
export const customerTrackSurveyApi = {
  getTracking: () => api.get('/customer/track-survey'),
};

// Menu 5: Appointment Details
export const customerAppointmentDetailsApi = {
  getDetails: () => api.get('/customer/appointment-details'),
  getAppointment: () => api.get('/customer/appointment-details'),
};

// Menu 6: Assigned Surveyor
export const customerAssignedSurveyorApi = {
  getSurveyor: () => api.get('/customer/assigned-surveyor'),
  getAssignedSurveyor: () => api.get('/customer/assigned-surveyor'),
  requestCall: (jobId, data) => api.post(`/customer/assigned-surveyor/${jobId}/request-call`, data),
  getCallRequests: () => api.get('/customer/assigned-surveyor/call-requests'),
};

// Menu 7: Terms to Sign
export const customerTermsToSignApi = {
  getTerms: (params = {}) => {
    const qs = new URLSearchParams();
    if (params?.quoteId) qs.set('quoteId', String(params.quoteId));
    if (params?.jobId) qs.set('jobId', String(params.jobId));
    const queryStr = qs.toString();
    return api.get(`/customer/terms-to-sign${queryStr ? `?${queryStr}` : ''}`);
  },
  signTerms: (id, signatureData) => api.post(`/customer/terms-to-sign/${id}/sign`, { signatureData }),
};

// Menu 8: Invoices & Payments
export const customerInvoicesAndPaymentsApi = {
  getInvoices: () => api.get('/customer/invoices-and-payments'),
  payInvoice: (id, paymentData = {}) => api.post(`/customer/invoices-and-payments/${id}/pay`, paymentData),
};

// Menu 9: My Reports
export const customerReportsApi = {
  getReports: () => api.get('/customer/reports'),
};

// Menu 10 & Real-Time Chat Hub: Messages (Shared across Admin, Surveyor, Customer)
export const customerMessagesApi = {
  getContacts: (params = {}) => api.get('/messages/contacts', { params }),
  getMessages: (params = {}) => {
    const queryParams = typeof params === 'string' ? { conversationId: params } : params;
    return api.get('/messages', { params: queryParams });
  },
  sendMessage: (payload) =>
    api.post('/messages', typeof payload === 'string' ? { content: payload } : payload),
  getConversations: (params = {}) => api.get('/customer/messages/conversations', { params }),
  createConversation: (payload) => api.post('/customer/messages/conversations', payload),
  getConversationMessages: (conversationId) => api.get(`/customer/messages/conversations/${conversationId}/messages`),
  sendConversationMessage: (conversationId, payload) =>
    api.post(`/customer/messages/conversations/${conversationId}/messages`, payload),
  getUnreadCount: () => api.get('/customer/messages/unread-count'),
};

// Menu 11: Leave a Review
export const customerReviewApi = {
  getReviews: () => api.get('/customer/leave-review'),
  getReview: () => api.get('/customer/leave-review'),
  submitReview: (reviewData) => api.post('/customer/leave-review', reviewData),
};

// Menu 12: Support
export const customerSupportApi = {
  getTickets: () => api.get('/customer/support/tickets'),
  getSupport: () => api.get('/customer/support/tickets'),
  createTicket: (ticketData) => api.post('/customer/support/tickets', ticketData),
};

// Menu 13: My Details
export const customerDetailsApi = {
  getDetails: () => api.get('/customer/my-details'),
  updateDetails: (detailsData) => api.patch('/customer/my-details', detailsData),
};

// Menu 14: Previous Surveys
export const customerPreviousSurveysApi = {
  getSurveys: () => api.get('/customer/previous-surveys'),
  getPreviousSurveys: () => api.get('/customer/previous-surveys'),
};

