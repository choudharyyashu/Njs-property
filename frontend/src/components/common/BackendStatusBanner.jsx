import React, { useEffect, useState, useCallback } from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';
import { checkBackendHealth, isBackendCurrentlyUnreachable } from '../../api/apiClient';

export function BackendStatusBanner({ onRecover }) {
  const [unreachable, setUnreachable] = useState(() => isBackendCurrentlyUnreachable());
  const [retrying, setRetrying] = useState(false);

  const handleRetry = useCallback(async () => {
    setRetrying(true);
    try {
      const res = await checkBackendHealth();
      if (res.ok) {
        setUnreachable(false);
        onRecover?.();
      }
    } finally {
      setRetrying(false);
    }
  }, [onRecover]);

  useEffect(() => {
    const onDown = () => setUnreachable(true);
    const onUp = () => {
      setUnreachable((prev) => {
        if (prev) {
          onRecover?.();
        }
        return false;
      });
    };

    window.addEventListener('njs_backend_unreachable', onDown);
    window.addEventListener('njs_backend_reachable', onUp);
    return () => {
      window.removeEventListener('njs_backend_unreachable', onDown);
      window.removeEventListener('njs_backend_reachable', onUp);
    };
  }, [onRecover]);

  useEffect(() => {
    if (!unreachable) return undefined;
    const timer = setInterval(() => {
      if (typeof document === 'undefined' || document.visibilityState === 'visible') {
        handleRetry();
      }
    }, 5000);
    return () => clearInterval(timer);
  }, [unreachable, handleRetry]);

  if (!unreachable) return null;

  return (
    <div
      role="alert"
      data-testid="backend-unreachable-banner"
      className="fixed top-0 inset-x-0 z-[100] bg-rose-700 text-white px-4 py-2.5 shadow-lg border-b border-rose-800"
    >
      <div className="max-w-7xl mx-auto flex items-center justify-between gap-3 text-xs sm:text-sm font-semibold">
        <div className="flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0 text-amber-200" />
          <span>Cannot reach the server. Retrying...</span>
        </div>
        <button
          type="button"
          onClick={handleRetry}
          disabled={retrying}
          className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-white/15 hover:bg-white/25 text-white text-xs font-bold transition-colors disabled:opacity-60 cursor-pointer"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${retrying ? 'animate-spin' : ''}`} />
          <span>{retrying ? 'Retrying...' : 'Retry'}</span>
        </button>
      </div>
    </div>
  );
}
