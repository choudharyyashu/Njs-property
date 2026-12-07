/**
 * Consent-Gated Analytics Service (GA4 via VITE_GA4_MEASUREMENT_ID)
 * Strict rule: No analytics script loads and no events fire before user consent.
 */

const CONSENT_KEY = 'njs_cookie_consent';
const GA4_ID = import.meta.env.VITE_GA4_MEASUREMENT_ID || '';

let gaInitialized = false;

export function getCookieConsent() {
  if (typeof window === 'undefined') return null;
  try {
    return window.localStorage.getItem(CONSENT_KEY);
  } catch {
    return null;
  }
}

export function setCookieConsent(status) {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(CONSENT_KEY, status);
  } catch {
    // Ignore storage errors
  }
  if (status === 'accepted') {
    initAnalyticsIfConsented();
  }
}

export function initAnalyticsIfConsented() {
  if (typeof window === 'undefined') return false;
  if (getCookieConsent() !== 'accepted') return false;
  if (gaInitialized) return true;

  window.dataLayer = window.dataLayer || [];
  if (typeof window.gtag !== 'function') {
    window.gtag = function gtag() {
      window.dataLayer.push(arguments);
    };
  }

  if (GA4_ID && !document.querySelector(`script[src*="googletagmanager.com/gtag/js?id=${GA4_ID}"]`)) {
    const script = document.createElement('script');
    script.async = true;
    script.src = `https://www.googletagmanager.com/gtag/js?id=${GA4_ID}`;
    document.head.appendChild(script);
    window.gtag('js', new Date());
    window.gtag('config', GA4_ID, { anonymize_ip: true });
  }

  gaInitialized = true;
  return true;
}

/**
 * Track custom conversion events ONLY after explicit cookie consent.
 * Events: enquiry_submitted, quote_estimated, quote_accepted, booking_confirmed
 */
export function trackAnalyticsEvent(eventName, params = {}) {
  if (typeof window === 'undefined') return false;
  if (getCookieConsent() !== 'accepted') return false;

  initAnalyticsIfConsented();
  if (typeof window.gtag === 'function') {
    window.gtag('event', eventName, params);
  }
  window.__njsAnalyticsEvents = window.__njsAnalyticsEvents || [];
  window.__njsAnalyticsEvents.push({ eventName, params, timestamp: Date.now() });
  return true;
}
