/**
 * Centralized API Client for NJS Property Group Frontend
 * Dynamically resolves to Railway live backend in production or localhost:5000 in dev
 * Automatically attaches Authorization Bearer token from localStorage
 */

export function getApiBaseUrl() {
  const envUrl = import.meta.env?.VITE_API_URL;
  if (envUrl && /^https?:\/\//i.test(envUrl)) {
    if (typeof window !== 'undefined') {
      const hostname = window.location.hostname;
      const isLocalhost = hostname === 'localhost' || hostname === '127.0.0.1';
      if (isLocalhost || !envUrl.includes('localhost')) {
        return envUrl.replace(/\/+$/, '');
      }
    } else {
      return envUrl.replace(/\/+$/, '');
    }
  }
  if (typeof window !== 'undefined') {
    const hostname = window.location.hostname;
    const isLocalhost = hostname === 'localhost' || hostname === '127.0.0.1';
    if (isLocalhost) {
      return '/api/v1';
    }
    return 'https://njs-proprty-group-production.up.railway.app/api/v1';
  }
  return '/api/v1';
}

export function getAuthToken() {
  return typeof localStorage !== 'undefined' ? localStorage.getItem('property_group_auth_token') : null;
}

export function hasAuthToken() {
  return Boolean(getAuthToken());
}

export const API_CACHE_UPDATED_EVENT = 'njs_api_cache_updated';

const GET_CACHE_TTL_MS = 180_000; // 3 minutes max stale window
const GET_REVALIDATE_AFTER_MS = 3_000; // Revalidate silently in background after 3s
const MAX_CACHE_ENTRIES = 150;

const GET_CACHE = new Map();
const IN_FLIGHT_GETS = new Map();

function buildCacheKey(authToken, url) {
  const tokenScope = authToken ? authToken.slice(-24) : 'anon';
  return `${tokenScope}::${url}`;
}

function stripRefreshParam(rawUrl) {
  try {
    const parsed = new URL(rawUrl, 'http://placeholder.local');
    if (!parsed.searchParams.has('refresh')) return null;
    parsed.searchParams.delete('refresh');
    const qs = parsed.searchParams.toString();
    const prefix = /^https?:\/\//i.test(rawUrl) ? parsed.origin : '';
    return `${prefix}${parsed.pathname}${qs ? `?${qs}` : ''}`;
  } catch {
    return null;
  }
}

function safeSerialize(value) {
  try {
    return JSON.stringify(value);
  } catch {
    return null;
  }
}

function writeCacheEntry(cacheKey, data, serialized = safeSerialize(data)) {
  if (GET_CACHE.has(cacheKey)) {
    GET_CACHE.delete(cacheKey);
  } else if (GET_CACHE.size >= MAX_CACHE_ENTRIES) {
    const oldestKey = GET_CACHE.keys().next().value;
    if (oldestKey !== undefined) GET_CACHE.delete(oldestKey);
  }
  GET_CACHE.set(cacheKey, { data, serialized, fetchedAt: Date.now() });
}

export function clearApiCache(endpointPrefix = null) {
  if (!endpointPrefix) {
    GET_CACHE.clear();
    return;
  }
  const normalized = String(endpointPrefix);
  for (const key of GET_CACHE.keys()) {
    if (key.includes(normalized)) {
      GET_CACHE.delete(key);
    }
  }
}

export function setAuthToken(token) {
  if (token) {
    const prev = getAuthToken();
    if (typeof sessionStorage !== 'undefined') {
      sessionStorage.removeItem('property_group_auth_token');
    }
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem('property_group_auth_token', token);
    }
    if (prev !== token) {
      clearApiCache();
    }
  }
}

export function clearAuthToken() {
  if (typeof sessionStorage !== 'undefined') {
    sessionStorage.removeItem('property_group_auth_token');
  }
  if (typeof localStorage !== 'undefined') {
    localStorage.removeItem('property_group_auth_token');
  }
  clearApiCache();
}

export class ApiError extends Error {
  constructor(message, status = 500, errors = [], code = null) {
    super(message);
    this.status = status;
    this.errors = errors;
    this.code = code;
    this.isBackendUnreachable = status === 0 || status === 502 || status === 503 || status === 504 || code === 'BACKEND_UNREACHABLE';
  }
}

const UNREACHABLE_STATUSES = new Set([502, 503, 504]);
let backendUnreachableState = false;

export function isBackendCurrentlyUnreachable() {
  return backendUnreachableState;
}

function notifyBackendUnreachable(detail = {}) {
  backendUnreachableState = true;
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('njs_backend_unreachable', { detail }));
  }
}

function notifyBackendReachable() {
  if (backendUnreachableState) {
    backendUnreachableState = false;
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('njs_backend_reachable'));
    }
  }
}

export async function checkBackendHealth({ logOnDown = false } = {}) {
  const healthUrl = `${getApiBaseUrl()}/health`;
  try {
    const res = await fetch(healthUrl, {
      method: 'GET',
      headers: { Accept: 'application/json' },
    });
    if (res.ok) {
      notifyBackendReachable();
      return { ok: true, status: res.status };
    }
    if (logOnDown) {
      console.warn(
        `[NJS Dev] Backend health check failed (${res.status}) at ${healthUrl}. Start both servers with "npm run dev:all" from the repo root.`
      );
    }
    notifyBackendUnreachable({ status: res.status, code: 'BACKEND_UNREACHABLE' });
    return { ok: false, status: res.status };
  } catch (err) {
    if (logOnDown) {
      console.warn(
        `[NJS Dev] Backend is not reachable at ${healthUrl} (${err?.message || 'network error'}). Start both servers with "npm run dev:all" from the repo root.`
      );
    }
    notifyBackendUnreachable({ status: 0, code: 'BACKEND_UNREACHABLE', message: err?.message });
    return { ok: false, status: 0 };
  }
}

export async function apiRequest(endpoint, { method = 'GET', body, headers = {}, token, params, cache } = {}) {
  const upperMethod = String(method || 'GET').toUpperCase();
  const isAuthEndpoint =
    endpoint.includes('/auth/login') ||
    endpoint.includes('/auth/register') ||
    endpoint.includes('/auth/forgot-password');

  const authToken = !isAuthEndpoint
    ? token || getAuthToken()
    : null;
  let sessionUser = null;
  if (!isAuthEndpoint) {
    try {
      sessionUser = typeof localStorage !== 'undefined' ? JSON.parse(localStorage.getItem('property_group_user_session') || '{}') : null;
    } catch (err) {
      console.warn('Failed to parse session user from localStorage:', err);
    }
  }

  const isFormData = typeof FormData !== 'undefined' && body instanceof FormData;
  const clientTimezone =
    typeof Intl !== 'undefined' && Intl.DateTimeFormat
      ? Intl.DateTimeFormat().resolvedOptions().timeZone
      : null;

  const config = {
    method: upperMethod,
    headers: {
      ...(isFormData ? {} : { 'Content-Type': 'application/json' }),
      Accept: 'application/json',
      ...(authToken ? { Authorization: `Bearer ${authToken}` } : {}),
      ...(clientTimezone ? { 'x-client-timezone': clientTimezone } : {}),
      ...headers,
    },
  };

  if (body) {
    config.body = isFormData ? body : JSON.stringify(body);
  }

  const baseUrl = getApiBaseUrl();
  const cleanEndpoint = endpoint.startsWith('/') ? endpoint : `/${endpoint}`;
  let url = `${baseUrl}${cleanEndpoint}`;

  if (params) {
    let queryString = '';
    if (typeof params === 'string') {
      queryString = params.startsWith('?') ? params.slice(1) : params;
    } else if (params instanceof URLSearchParams) {
      queryString = params.toString();
    } else if (typeof params === 'object') {
      const searchParams = new URLSearchParams();
      Object.entries(params).forEach(([key, val]) => {
        if (val !== undefined && val !== null && val !== '') {
          searchParams.append(key, String(val));
        }
      });
      queryString = searchParams.toString();
    }
    if (queryString) {
      url += (url.includes('?') ? '&' : '?') + queryString;
    }
  }

  const hasForceRefreshParam = /(?:[?&])refresh=(?:true|1)(?:&|$)/i.test(url);
  const isCacheExcluded =
    upperMethod !== 'GET' ||
    cache === false ||
    hasForceRefreshParam ||
    cleanEndpoint.startsWith('/auth') ||
    cleanEndpoint === '/health';
  const cacheKey = buildCacheKey(authToken, url);

  const executeFetch = async () => {
    try {
      const response = await fetch(url, config);
      const contentType = response.headers.get('content-type') || '';
      const isJson = contentType.includes('application/json');
      const data = isJson ? await response.json() : await response.text();

      // Guard against static SPA hosts returning index.html for unmounted /api routes
      if (!isJson && (contentType.includes('text/html') || (typeof data === 'string' && /^\s*<!doctype|^\s*<html/i.test(data)))) {
        throw new ApiError('API endpoint unavailable on static host', 404);
      }

      if (!response.ok) {
        // Handle Admin 2FA login challenge cleanly without throwing into LoginPage
        if (
          response.status === 403 &&
          cleanEndpoint.startsWith('/auth/login') &&
          data?.requiresTwoFactor &&
          data?.pendingToken
        ) {
          return data;
        }

        // Handle Admin 2FA enforcement 403s without throwing into page / ErrorBoundary
        if (
          response.status === 403 &&
          (data?.code === 'TWO_FACTOR_SETUP_REQUIRED' || data?.code === 'TWO_FACTOR_VERIFICATION_REQUIRED')
        ) {
          if (typeof window !== 'undefined') {
            const currentPath = `${window.location.pathname || ''}${window.location.search || ''}`;
            window.dispatchEvent(
              new CustomEvent('njs_admin_2fa_required', {
                detail: { code: data.code, returnTo: currentPath },
              })
            );
          }
          return { twoFactorRequired: true, code: data.code };
        }

        if (
          response.status === 401 &&
          typeof window !== 'undefined' &&
          !cleanEndpoint.startsWith('/auth/login') &&
          !cleanEndpoint.startsWith('/auth/register') &&
          !cleanEndpoint.startsWith('/auth/forgot-password') &&
          !cleanEndpoint.startsWith('/auth/reset-password') &&
          !cleanEndpoint.startsWith('/auth/activate')
        ) {
          try {
            clearAuthToken();
            localStorage.removeItem('property_group_user_session');
            window.dispatchEvent(new CustomEvent('njs_auth_expired'));
          } catch {
            // Ignore storage errors
          }
        }
        const errorMessage = data?.message || data || `Request failed with status ${response.status}`;
        const apiErr = new ApiError(errorMessage, response.status, data?.errors || [], data?.code || null);
        if (UNREACHABLE_STATUSES.has(response.status) || data?.code === 'BACKEND_UNREACHABLE') {
          apiErr.isBackendUnreachable = true;
          notifyBackendUnreachable({ status: response.status, code: data?.code || 'BACKEND_UNREACHABLE', message: errorMessage });
        }
        const retryHeader = response.headers.get('Retry-After');
        if (retryHeader || data?.retryAfter) {
          apiErr.retryAfter = Number(data?.retryAfter || retryHeader) || null;
        }
        throw apiErr;
      }

      notifyBackendReachable();
      const payload = data?.data !== undefined ? data.data : data;

      if (upperMethod !== 'GET') {
        clearApiCache();
      } else if (hasForceRefreshParam) {
        const baseCleanUrl = stripRefreshParam(url);
        if (baseCleanUrl) {
          writeCacheEntry(buildCacheKey(authToken, baseCleanUrl), payload);
        }
      }

      return payload;
    } catch (error) {
      if (error instanceof ApiError) {
        throw error;
      }
      // Network or offline fallback
      notifyBackendUnreachable({ status: 0, code: 'BACKEND_UNREACHABLE', message: error?.message });
      throw new ApiError(error.message || 'Network connection to backend failed', 0, [], 'BACKEND_UNREACHABLE');
    }
  };

  if (isCacheExcluded) {
    return executeFetch();
  }

  const cachedEntry = GET_CACHE.get(cacheKey);
  const now = Date.now();

  if (cachedEntry && now - cachedEntry.fetchedAt < GET_CACHE_TTL_MS) {
    if (now - cachedEntry.fetchedAt >= GET_REVALIDATE_AFTER_MS && !IN_FLIGHT_GETS.has(cacheKey)) {
      const bgPromise = executeFetch()
        .then((freshData) => {
          const freshSerialized = safeSerialize(freshData);
          const changed = freshSerialized !== cachedEntry.serialized;
          writeCacheEntry(cacheKey, freshData, freshSerialized);
          if (changed && typeof window !== 'undefined') {
            window.dispatchEvent(
              new CustomEvent(API_CACHE_UPDATED_EVENT, {
                detail: { endpoint: cleanEndpoint, url },
              })
            );
          }
          return freshData;
        })
        .catch(() => null)
        .finally(() => {
          IN_FLIGHT_GETS.delete(cacheKey);
        });
      IN_FLIGHT_GETS.set(cacheKey, bgPromise);
    }
    return cachedEntry.data;
  }

  if (IN_FLIGHT_GETS.has(cacheKey)) {
    return IN_FLIGHT_GETS.get(cacheKey);
  }

  const networkPromise = executeFetch()
    .then((freshData) => {
      writeCacheEntry(cacheKey, freshData);
      return freshData;
    })
    .finally(() => {
      IN_FLIGHT_GETS.delete(cacheKey);
    });
  IN_FLIGHT_GETS.set(cacheKey, networkPromise);
  return networkPromise;
}

export async function downloadProtectedFile(urlOrPath, fallbackFilename = 'document.pdf') {
  const baseUrl = getApiBaseUrl();
  let targetUrl = String(urlOrPath || '').trim();
  if (!targetUrl) {
    throw new ApiError('Document URL is unavailable', 404);
  }

  if (targetUrl.startsWith('/api/v1/')) {
    targetUrl = `${baseUrl}${targetUrl.slice('/api/v1'.length)}`;
  } else if (targetUrl.startsWith('/')) {
    targetUrl = `${baseUrl}${targetUrl}`;
  }

  const authToken =
    typeof localStorage !== 'undefined' ? localStorage.getItem('property_group_auth_token') : null;

  const response = await fetch(targetUrl, {
    method: 'GET',
    credentials: 'include',
    headers: {
      ...(authToken ? { Authorization: `Bearer ${authToken}` } : {}),
    },
  });

  if (!response.ok) {
    let errorMessage = `Failed to download document (${response.status})`;
    try {
      const errData = await response.json();
      if (errData?.message) errorMessage = errData.message;
    } catch {
      // response was not JSON
    }
    throw new ApiError(errorMessage, response.status);
  }

  const disposition = response.headers.get('Content-Disposition') || '';
  const match = disposition.match(/filename\*?=(?:UTF-8'')?["']?([^"';\n]+)["']?/i);
  const resolvedFilename = match?.[1] ? decodeURIComponent(match[1]) : fallbackFilename;

  const blob = await response.blob();
  const objectUrl = window.URL.createObjectURL(blob);
  const isIOS =
    typeof navigator !== 'undefined' &&
    (/iPad|iPhone|iPod/.test(navigator.userAgent) ||
      (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1));

  if (isIOS) {
    // No 'noopener' here: with it window.open() always returns null, even when the tab did open.
    const opened = window.open(objectUrl, '_blank');
    if (opened) {
      setTimeout(() => window.URL.revokeObjectURL(objectUrl), 60000);
      return resolvedFilename;
    }
    // Popup blocked: fall through to the download link so the user stays in the CRM.
  }

  const link = document.createElement('a');
  link.href = objectUrl;
  link.setAttribute('download', resolvedFilename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => window.URL.revokeObjectURL(objectUrl), 60000);

  return resolvedFilename;
}

export const api = {
  get: (endpoint, options = {}) => apiRequest(endpoint, { ...options, method: 'GET' }),
  post: (endpoint, body, options = {}) => apiRequest(endpoint, { ...options, method: 'POST', body }),
  patch: (endpoint, body, options = {}) => apiRequest(endpoint, { ...options, method: 'PATCH', body }),
  put: (endpoint, body, options = {}) => apiRequest(endpoint, { ...options, method: 'PUT', body }),
  delete: (endpoint, options = {}) => apiRequest(endpoint, { ...options, method: 'DELETE' }),
};

export default api;

