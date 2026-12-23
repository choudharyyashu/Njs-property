import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Building2,
  CalendarDays,
  CheckCircle2,
  ClipboardCheck,
  CreditCard,
  FileSignature,
  Home,
  RefreshCw,
  Settings,
  Target,
  UserCheck,
  Users,
} from 'lucide-react';
import { adminDashboardApi, adminReportsAndAnalyticsApi } from '../../api/adminApi';
import { useToast } from '../../components/ToastContext';
import { PageHeader } from '../../components/PageHeader';
import { StatCard } from '../../components/common/StatCard';
import { TileCard } from '../../components/common/TileCard';
import { DashboardHistorySection } from '../../components/admin/DashboardHistorySection';
import { useLiveRefresh } from '../../hooks/useLiveRefresh';
import { LiveFreshnessBadge } from '../../components/common/LiveFreshnessBadge';

const TILE_ICONS = {
  quotes: CreditCard,
  jobs: ClipboardCheck,
  contacts: Users,
  properties: Home,
  companies: Building2,
};

const MORE_ADMIN_TOOLS = [
  { label: 'CRM & Leads', path: '/admin/leads', icon: Target },
  { label: 'Terms & Documents', path: '/admin/terms', icon: FileSignature },
  { label: 'Surveyors', path: '/admin/surveyors', icon: UserCheck },
  { label: 'Booking Calendar', path: '/admin/calendar', icon: CalendarDays },
  { label: 'Users & Roles', path: '/admin/users-and-roles', icon: Users },
  { label: 'Settings & Email Logs', path: '/admin/settings', icon: Settings },
];

const COUNTER_HINTS = {
  leadsNotViewed: 'Enquiries not opened by any admin yet',
  quotesToSubmit: 'Leads waiting for a fee & Send Quote',
  termsToSend: 'Accepted quotes without signed terms yet',
  appointmentsToBook: 'Paid/signed jobs needing a survey date',
  appointmentsToConfirm: 'Provisional bookings awaiting confirmation',
  reportsToSubmit: 'Inspected jobs or rejected drafts needing upload',
};

export const AdminDashboardPage = () => {
  const navigate = useNavigate();
  const { addToast } = useToast();

  const [summary, setSummary] = useState(null);
  const [reportsDueTodayCount, setReportsDueTodayCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const loadSummary = useCallback(async (isManual = false) => {
    if (isManual) setRefreshing(true);
    try {
      const [res, dueRes] = await Promise.all([
        adminDashboardApi.getSummary(isManual ? { refresh: true } : undefined),
        adminReportsAndAnalyticsApi.getDueReports('today').catch(() => null),
      ]);
      const data = res?.data || res;
      setSummary(data);
      const dueData = dueRes?.data?.data || dueRes?.data || dueRes;
      if (dueData?.counts?.dueToday !== undefined) {
        setReportsDueTodayCount(dueData.counts.dueToday);
      }
      if (isManual) addToast({ type: 'success', title: 'Refreshed', message: 'Dashboard stats refreshed' });
    } catch (err) {
      addToast({ type: 'error', title: 'Error', message: err?.message || 'Failed to load dashboard summary' });
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [addToast]);

  const { updatedLabel, isRefreshing, refreshNow } = useLiveRefresh(
    useCallback(() => loadSummary(false), [loadSummary]),
    { intervalMs: 45000 }
  );

  const counters = (summary?.counters || [
    { id: 'quotes-to-submit', label: 'Quotes to submit', count: 0, color: 'amber', route: '/admin/leads?filter=quotes-to-submit' },
    { id: 'terms-to-send', label: 'Terms to send', count: 0, color: 'indigo', route: '/admin/jobs?filter=terms-to-send' },
    { id: 'appointments-to-book', label: 'Appointments to book', count: 0, color: 'sky', route: '/admin/jobs?filter=appointments-to-book' },
    { id: 'appointments-to-confirm', label: 'Appointments to confirm', count: 0, color: 'violet', route: '/admin/jobs?filter=appointments-to-confirm' },
    { id: 'reports-to-submit', label: 'Reports to submit', count: 0, color: 'rose', route: '/admin/jobs?filter=reports-to-submit' },
  ]).filter((c) => c.id !== 'not-viewed');

  const tiles = (summary?.tiles || [
    { id: 'quotes', label: 'ALL LEADS', count: 0, route: '/admin/leads' },
    { id: 'jobs', label: 'Jobs', count: 0, route: '/admin/jobs' },
    { id: 'contacts', label: 'Contacts', count: 0, route: '/admin/contacts' },
    { id: 'properties', label: 'Properties', count: 0, route: '/admin/properties' },
    { id: 'companies', label: 'Companies', count: 0, route: '/admin/companies' },
  ]).map((t) => (t.id === 'quotes' ? { ...t, label: 'ALL LEADS', route: '/admin/leads' } : t));

  return (
    <div className="p-4 sm:p-6 max-w-7xl mx-auto space-y-6">
      <PageHeader
        title="Operations Dashboard"
        subtitle="Click any counter to open the filtered work queue, or select a workspace tile below."
        breadcrumb={['Admin', 'Dashboard']}
        showDate={false}
        actions={
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => navigate('/admin/reports?tab=due-reports&filter=today')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-amber-50 border border-amber-200 text-xs font-bold text-amber-900 hover:bg-amber-100 shadow-2xs cursor-pointer"
            >
              <ClipboardCheck className="w-3.5 h-3.5 text-amber-600" />
              <span>Reports Due Today ({reportsDueTodayCount})</span>
            </button>
            <LiveFreshnessBadge updatedLabel={updatedLabel} isRefreshing={isRefreshing} onRefresh={refreshNow} />
            <button
              type="button"
              onClick={() => loadSummary(true)}
              disabled={refreshing}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white border border-slate-200 text-xs font-bold text-[#0B1F4D] hover:bg-slate-50 shadow-2xs cursor-pointer disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
              Refresh stats
            </button>
          </div>
        }
      />

      {/* More / Admin Tools (Top Quick Access) */}
      <section className="bg-white rounded-2xl border border-slate-200 p-5" aria-label="More Admin Tools">
        <h2 className="text-xs font-bold uppercase tracking-wider text-slate-600 mb-3">More Admin Tools</h2>
        <div className="grid grid-cols-2 sm:flex sm:flex-wrap gap-2.5">
          {MORE_ADMIN_TOOLS.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.path}
                type="button"
                title={item.label}
                aria-label={item.label}
                onClick={() => navigate(item.path)}
                className="flex items-center gap-2 px-3 py-2.5 rounded-xl border border-slate-200 hover:bg-slate-50 text-xs font-bold text-[#0B1F4D] cursor-pointer text-left min-w-0"
              >
                <Icon className="w-4 h-4 text-[#2563EB] shrink-0" />
                <span className="leading-snug whitespace-normal break-words">{item.label}</span>
              </button>
            );
          })}
        </div>
      </section>

      {/* 5 Coloured Counters */}
      <section aria-label="Action counters">
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 sm:gap-4">
          {counters.map((c) => (
            <StatCard
              key={c.id}
              value={loading && !summary ? '—' : c.count}
              label={c.label}
              hint={COUNTER_HINTS[c.id]}
              tone={c.id === 'reports-to-submit' ? 'rose' : (c.color || 'sky')}
              onClick={() => navigate(c.route)}
              data-counter-id={c.id}
            />
          ))}
        </div>
      </section>

      {/* 5 Big Workspace Tiles */}
      <section aria-label="Core workspaces">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 sm:gap-4">
          {tiles.map((tile) => {
            const Icon = TILE_ICONS[tile.id] || ClipboardCheck;
            return (
              <TileCard
                key={tile.id}
                icon={Icon}
                label={tile.label}
                count={loading && !summary ? '' : tile.count}
                onClick={() => navigate(tile.route)}
                data-tile-id={tile.id}
              />
            );
          })}
        </div>
      </section>

      {/* P71: History and Statistics (Collapsible, below the 5 tiles) */}
      <DashboardHistorySection />
    </div>
  );
};
