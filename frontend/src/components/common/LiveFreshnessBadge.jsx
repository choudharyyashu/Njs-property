import React from 'react';
import { RefreshCw } from 'lucide-react';

export const LiveFreshnessBadge = ({ updatedLabel = 'Updated just now', isRefreshing = false, onRefresh }) => (
  <button
    type="button"
    onClick={onRefresh}
    data-testid="live-freshness-badge"
    title="Live status sync (auto-refreshes every 20s)"
    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-slate-100 hover:bg-slate-200/80 text-[11px] font-medium text-slate-600 transition-colors cursor-pointer"
  >
    <span className={`w-1.5 h-1.5 rounded-full ${isRefreshing ? 'bg-blue-500 animate-ping' : 'bg-emerald-500'}`} />
    <span>{isRefreshing ? 'Updating...' : updatedLabel}</span>
    {onRefresh && <RefreshCw className={`w-3 h-3 text-slate-400 ${isRefreshing ? 'animate-spin' : ''}`} />}
  </button>
);
