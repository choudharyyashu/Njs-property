import { useEffect, useRef, useState, useCallback } from 'react';
import { useLocation } from 'react-router-dom';
import { API_CACHE_UPDATED_EVENT } from '../api/apiClient';

export const LIVE_MUTATION_EVENT = 'njs_data_mutated';

/**
 * Broadcasts an immediate data-freshness signal across mounted components
 * after any mutation (terms signed, payment verified, booking confirmed, etc.).
 */
export function triggerLiveRefresh(detail = {}) {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(LIVE_MUTATION_EVENT, { detail }));
  }
}

export function formatUpdatedLabel(ts) {
  if (!ts) return 'Updated just now';
  const diffSec = Math.max(0, Math.floor((Date.now() - ts) / 1000));
  if (diffSec < 45) return 'Updated just now';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `Updated ${diffMin}m ago`;
  return `Updated ${Math.floor(diffMin / 60)}h ago`;
}

/**
 * Shared live-freshness hook for Customer, Admin, and Surveyor portals:
 * - Refetches on route change
 * - Refetches on window focus & tab becoming visible
 * - Polls every intervalMs (default 20s) when tab is visible; pauses when hidden
 * - Refetches immediately when triggerLiveRefresh() is called after an action
 */
export function useLiveRefresh(
  refreshFn,
  { intervalMs = 45000, enabled = true, refreshOnFocus = true, refreshOnRoute = true } = {}
) {
  const location = useLocation();
  const fnRef = useRef(refreshFn);
  fnRef.current = refreshFn;

  const [lastUpdatedAt, setLastUpdatedAt] = useState(() => Date.now());
  const lastUpdatedAtRef = useRef(lastUpdatedAt);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [updatedLabel, setUpdatedLabel] = useState('Updated just now');
  const inFlightRef = useRef(false);

  const runRefresh = useCallback(async () => {
    if (!enabled || typeof fnRef.current !== 'function' || inFlightRef.current) return;
    inFlightRef.current = true;
    setIsRefreshing(true);
    try {
      await fnRef.current();
      const now = Date.now();
      lastUpdatedAtRef.current = now;
      setLastUpdatedAt(now);
      setUpdatedLabel('Updated just now');
    } catch {
      // keep existing UI state on transient background poll failure
    } finally {
      inFlightRef.current = false;
      setIsRefreshing(false);
    }
  }, [enabled]);

  // Refetch on route change
  useEffect(() => {
    if (!enabled || !refreshOnRoute) return;
    runRefresh();
  }, [enabled, refreshOnRoute, location.pathname, location.search, runRefresh]);

  // Refetch on window focus / tab visibility & pause polling when hidden
  useEffect(() => {
    if (!enabled) return undefined;

    const handleFocus = () => {
      if (refreshOnFocus && Date.now() - lastUpdatedAtRef.current >= 5000) {
        runRefresh();
      }
    };
    const handleVisibility = () => {
      if (
        typeof document !== 'undefined' &&
        document.visibilityState === 'visible' &&
        Date.now() - lastUpdatedAtRef.current >= 5000
      ) {
        runRefresh();
      }
    };
    const handleMutation = () => {
      runRefresh();
    };

    if (refreshOnFocus) window.addEventListener('focus', handleFocus);
    document.addEventListener('visibilitychange', handleVisibility);
    window.addEventListener(LIVE_MUTATION_EVENT, handleMutation);
    window.addEventListener(API_CACHE_UPDATED_EVENT, handleMutation);

    const pollTimer = setInterval(() => {
      if (typeof document === 'undefined' || document.visibilityState === 'visible') {
        runRefresh();
      }
    }, intervalMs);

    const labelTimer = setInterval(() => {
      setUpdatedLabel((prev) => {
        const next = formatUpdatedLabel(lastUpdatedAtRef.current);
        return next === prev ? prev : next;
      });
    }, 15000);

    return () => {
      if (refreshOnFocus) window.removeEventListener('focus', handleFocus);
      document.removeEventListener('visibilitychange', handleVisibility);
      window.removeEventListener(LIVE_MUTATION_EVENT, handleMutation);
      window.removeEventListener(API_CACHE_UPDATED_EVENT, handleMutation);
      clearInterval(pollTimer);
      clearInterval(labelTimer);
    };
  }, [enabled, intervalMs, refreshOnFocus, runRefresh]);

  return { lastUpdatedAt, updatedLabel, isRefreshing, refreshNow: runRefresh };
}
