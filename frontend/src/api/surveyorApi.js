import { api } from './apiClient';

/**
 * Surveyor Portal API Client — All 6 Menus
 * With Strict Assignment Isolation
 */

// Menu 1: Dashboard
export const surveyorDashboardApi = {
  getDashboard: () => api.get('/surveyor/dashboard'),
};

// Menu 2: My Calendar
export const surveyorCalendarApi = {
  getCalendar: (params = '') => api.get(`/surveyor/my-calendar${params ? `?${params}` : ''}`),
};

// Menu 3: My Jobs & Field Actions
export const surveyorJobsApi = {
  getJobs: (params = '') => api.get(`/surveyor/my-jobs${params ? `?${params}` : ''}`),
  getJobById: (id) => api.get(`/surveyor/my-jobs/${id}`),
  arriveJob: (id, data = {}) => api.post(`/surveyor/jobs/${id}/arrive`, data),
  completeJob: (id, data = {}) => api.post(`/surveyor/jobs/${id}/complete`, data),
  getNotes: (id) => api.get(`/surveyor/jobs/${id}/notes`),
  addNote: (id, data) => api.post(`/surveyor/jobs/${id}/notes`, data),
  getPhotos: (id) => api.get(`/surveyor/jobs/${id}/photos`),
  uploadPhotos: (id, formData) =>
    api.post(`/surveyor/jobs/${id}/photos`, formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    }),
  deletePhoto: (id, photoId) => api.delete(`/surveyor/jobs/${id}/photos/${photoId}`),
};

// Menu 4: Site Visits
export const surveyorSiteVisitsApi = {
  getVisits: () => api.get('/surveyor/site-visits'),
  checkIn: (id) => api.post(`/surveyor/site-visits/${id}/check-in`),
  completeVisit: (id) => api.post(`/surveyor/site-visits/${id}/complete`),
  addSiteEvidence: (id, data) => api.post(`/surveyor/site-visits/${id}/evidence`, data),
};

// Menu 5: Upload Reports
export const surveyorUploadReportsApi = {
  getPendingReports: () => api.get('/surveyor/upload-reports'),
  submitDraft: (id, reportData) => api.post(`/surveyor/upload-reports/${id}`, reportData),
  releaseToClient: (id, reportData) => api.post(`/surveyor/upload-reports/${id}/release-to-client`, reportData),
};

// Menu 6: My Availability
export const surveyorAvailabilityApi = {
  getAvailability: () => api.get('/surveyor/my-availability'),
  updateAvailability: (data) => api.patch('/surveyor/my-availability', data),
  getScheduleConfig: () => api.get('/availability/schedule-config'),
  addWindow: (data) => api.post('/availability/windows', data),
  deleteWindow: (id) => api.delete(`/availability/windows/${id}`),
  addTimeOff: (data) => api.post('/availability/time-off', data),
  deleteTimeOff: (id) => api.delete(`/availability/time-off/${id}`),
};

// Menu 7: Messages Inbox
export const surveyorMessagesApi = {
  getContacts: () => api.get('/customer/messages/contacts'),
  getMessages: (params = {}) => api.get('/customer/messages', { params }),
  sendMessage: (payload) =>
    api.post('/customer/messages', typeof payload === 'string' ? { content: payload } : payload),
};

