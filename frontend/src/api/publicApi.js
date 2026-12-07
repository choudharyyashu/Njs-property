import { api } from './apiClient';

/**
 * Public Website API Endpoints (no authentication required)
 * Submits directly to POST /api/v1/public/enquiries.
 */
export const publicApi = {
  submitQuoteEnquiry: async (enquiryData) => {
    return api.post('/public/enquiries', enquiryData);
  },
  getQuoteEstimate: async (params) => {
    return api.post('/public/quote-estimate', params);
  },
  acceptInstantQuote: async (payload) => {
    return api.post('/public/quote-accept', payload);
  },
  lookupPostcode: async (postcode) => {
    return api.get(`/postcodes/${encodeURIComponent(postcode)}`);
  },
  getTrustpilotConfig: async () => {
    return api.get('/public/trustpilot');
  },
  getWhatsAppConfig: async () => {
    return api.get('/public/whatsapp');
  },
  getPropertyIntelligence: async (postcode) => {
    return api.get(`/public/property-intelligence?postcode=${encodeURIComponent(postcode)}`);
  },
  getPropertyPulse: async ({ category = 'ALL', limit = 20 } = {}) => {
    return api.get(`/public/property-pulse?category=${encodeURIComponent(category)}&limit=${limit}`);
  },
  getPropertyPulseBySlug: async (slug) => {
    return api.get(`/public/property-pulse/${encodeURIComponent(slug)}`);
  },
};

export default publicApi;
