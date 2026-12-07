import React, { useState, useEffect, useCallback, useRef } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  ChevronDown,
  ChevronRight,
  Download,
  ExternalLink,
  Eye,
  Mail,
  RefreshCw,
  Search,
  Send,
  AlertCircle,
  X,
} from 'lucide-react';
import { adminDashboardApi, adminSettingsApi } from '../../api/adminApi';
import { downloadProtectedFile } from '../../api/apiClient';
import { useToast } from '../ToastContext';
import {
  EMAIL_STATUS_OPTIONS,
  getEmailStatusBadge,
  sanitizeEmailPreviewHtml,
  buildClientFileUrl,
} from '../../utils/sentEmailUtils';

const RANGE_OPTIONS = [
  { id: 'today', label: 'Today' },
  { id: '7d', label: 'Last 7 days' },
  { id: '30d', label: 'Last 30 days' },
  { id: 'this_month', label: 'This month' },
  { id: 'this_year', label: 'This year' },
  { id: 'all', label: 'All time' },
  { id: 'custom', label: 'Custom' },
];

const SENT_TYPE_OPTIONS = [
  { id: '', label: 'All types' },
  { id: 'welcome', label: 'Welcome email' },
  { id: 'quote', label: 'Quote' },
  { id: 'terms', label: 'Terms' },
  { id: 'payment_request', label: 'Payment request' },
  { id: 'payment_reminder', label: 'Payment reminder' },
  { id: 'payment_confirmation', label: 'Payment confirmation' },
  { id: 'appointment', label: 'Appointment' },
  { id: 'report', label: 'Report' },
  { id: 'review', label: 'Review invitation' },
];

function formatLondonDateTime(iso) {
  if (!iso) return 'Unknown';
  try {
    return new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Europe/London',
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(iso));
  } catch {
    return 'Unknown';
  }
}

function formatMoney(val) {
  if (val === null || val === undefined) return '—';
  return `£${Number(val).toLocaleString('en-GB', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

export function DashboardHistorySection() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { addToast } = useToast();
  const sentLogRef = useRef(null);

  const [isOpen, setIsOpen] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 768 : true
  );
  const [range, setRange] = useState(() => searchParams.get('range') || '30d');
  const [customFrom, setCustomFrom] = useState(() => searchParams.get('from') || '');
  const [customTo, setCustomTo] = useState(() => searchParams.get('to') || '');
  const [includeHistorical, setIncludeHistorical] = useState(
    () => searchParams.get('includeHistorical') === 'true'
  );
  const [includeTestDuplicates, setIncludeTestDuplicates] = useState(false);

  const [history, setHistory] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  // Sent Log state
  const [sentLog, setSentLog] = useState(null);
  const [sentLoading, setSentLoading] = useState(false);
  const [viewingSentItem, setViewingSentItem] = useState(null);
  const [resendingSentId, setResendingSentId] = useState(null);
  const [sentType, setSentType] = useState('');
  const [sentStatus, setSentStatus] = useState('');
  const [sentSearch, setSentSearch] = useState('');
  const [sentPage, setSentPage] = useState(1);

  const syncUrlParams = useCallback(
    (nextRange, nextFrom, nextTo, nextHist) => {
      const next = new URLSearchParams(searchParams);
      next.set('range', nextRange);
      if (nextRange === 'custom' && nextFrom) next.set('from', nextFrom);
      else next.delete('from');
      if (nextRange === 'custom' && nextTo) next.set('to', nextTo);
      else next.delete('to');
      if (nextHist) next.set('includeHistorical', 'true');
      else next.delete('includeHistorical');
      setSearchParams(next, { replace: true });
    },
    [searchParams, setSearchParams]
  );

  const buildQueryParams = useCallback(
    (bypassCache = false) => ({
      range,
      ...(range === 'custom' && customFrom ? { from: customFrom } : {}),
      ...(range === 'custom' && customTo ? { to: customTo } : {}),
      includeHistorical: includeHistorical ? 'true' : 'false',
      includeTestDuplicates: includeTestDuplicates ? 'true' : 'false',
      ...(bypassCache ? { refresh: '1' } : {}),
    }),
    [range, customFrom, customTo, includeHistorical, includeTestDuplicates]
  );

  const fetchHistory = useCallback(
    async (bypassCache = false) => {
      if (!isOpen) return;
      setLoading(true);
      setError(null);
      try {
        const res = await adminDashboardApi.getHistory(buildQueryParams(bypassCache));
        const data = res?.data || res;
        setHistory(data);
      } catch (err) {
        setError(err?.message || 'Failed to load history and statistics');
      } finally {
        setLoading(false);
      }
    },
    [isOpen, buildQueryParams]
  );

  const fetchSentLog = useCallback(async () => {
    if (!isOpen) return;
    setSentLoading(true);
    try {
      const res = await adminDashboardApi.getSentLog({
        range,
        ...(range === 'custom' && customFrom ? { from: customFrom } : {}),
        ...(range === 'custom' && customTo ? { to: customTo } : {}),
        ...(sentType ? { type: sentType } : {}),
        ...(sentStatus ? { status: sentStatus } : {}),
        ...(sentSearch.trim() ? { search: sentSearch.trim() } : {}),
        page: sentPage,
        pageSize: 20,
      });
      setSentLog(res?.data || res);
    } catch {
      // Sent log failure handled gracefully
    } finally {
      setSentLoading(false);
    }
  }, [isOpen, range, customFrom, customTo, sentType, sentStatus, sentSearch, sentPage]);

  useEffect(() => {
    fetchHistory(false);
  }, [fetchHistory]);

  useEffect(() => {
    fetchSentLog();
  }, [fetchSentLog]);

  const handleRangeChange = (nextRange) => {
    setRange(nextRange);
    setSentPage(1);
    syncUrlParams(nextRange, customFrom, customTo, includeHistorical);
  };

  const handleDrilldown = (route) => {
    if (!route) return;
    if (route === '#sent-log') {
      sentLogRef.current?.scrollIntoView({ behavior: 'smooth' });
      return;
    }
    const sep = route.includes('?') ? '&' : '?';
    const qs = new URLSearchParams();
    if (history?.from) qs.set('from', history.from.slice(0, 10));
    if (history?.to) qs.set('to', history.to.slice(0, 10));
    navigate(`${route}${qs.toString() ? `${sep}${qs.toString()}` : ''}`);
  };

  const handleExportCsv = async () => {
    const qs = new URLSearchParams({
      range,
      ...(range === 'custom' && customFrom ? { from: customFrom } : {}),
      ...(range === 'custom' && customTo ? { to: customTo } : {}),
      ...(sentType ? { type: sentType } : {}),
      ...(sentStatus ? { status: sentStatus } : {}),
      ...(sentSearch.trim() ? { search: sentSearch.trim() } : {}),
    });
    try {
      await downloadProtectedFile(`/api/v1/dashboard/sent-log/export?${qs.toString()}`, 'njs-sent-log.csv');
      addToast({ type: 'success', title: 'Exported', message: 'Sent log CSV downloaded.' });
    } catch (err) {
      addToast({ type: 'error', title: 'Export Failed', message: err?.message || 'Could not export CSV' });
    }
  };

  const maxTrendVal = Math.max(
    1,
    ...(history?.trend || []).map((t) => Math.max(t.leads, t.quotesSent, t.paid))
  );

  const hasAnyActivity =
    history &&
    (history.keyNumbers?.leadsReceived > 0 ||
      history.keyNumbers?.quotesSent > 0 ||
      history.keyNumbers?.paymentsVerifiedCount > 0 ||
      (sentLog?.total || 0) > 0);

  return (
    <section
      aria-label="History and Statistics"
      data-testid="history-statistics-section"
      className="bg-white rounded-2xl border border-slate-200 shadow-2xs overflow-hidden"
    >
      <button
        type="button"
        onClick={() => setIsOpen((v) => !v)}
        className="w-full px-5 py-4 flex items-center justify-between text-left hover:bg-slate-50 transition-colors cursor-pointer border-b border-slate-100"
      >
        <div className="flex items-center gap-2">
          {isOpen ? (
            <ChevronDown className="w-4 h-4 text-[#0B1F4D]" />
          ) : (
            <ChevronRight className="w-4 h-4 text-[#0B1F4D]" />
          )}
          <h2 className="text-sm font-bold text-[#0B1F4D]">History and Statistics</h2>
          <span className="text-[11px] text-slate-500 font-medium hidden sm:inline">
            (Europe/London • Workflow Funnel, Sources &amp; Sent Log)
          </span>
        </div>
        <span className="text-xs font-semibold text-slate-500">
          {isOpen ? 'Collapse' : 'Expand'}
        </span>
      </button>

      {isOpen && (
        <div className="p-4 sm:p-5 space-y-6">
          {/* Date Range & Filter Bar */}
          <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-100">
            <div className="flex flex-wrap items-center gap-1.5">
              {RANGE_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => handleRangeChange(opt.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                    range === opt.id
                      ? 'bg-[#0B1F4D] text-white'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
              {range === 'custom' && (
                <div className="flex items-center gap-1.5 ml-1">
                  <input
                    type="date"
                    value={customFrom}
                    onChange={(e) => {
                      setCustomFrom(e.target.value);
                      syncUrlParams('custom', e.target.value, customTo, includeHistorical);
                    }}
                    className="px-2 py-1 border border-slate-200 rounded-lg text-xs"
                  />
                  <span className="text-xs text-slate-400">to</span>
                  <input
                    type="date"
                    value={customTo}
                    onChange={(e) => {
                      setCustomTo(e.target.value);
                      syncUrlParams('custom', customFrom, e.target.value, includeHistorical);
                    }}
                    className="px-2 py-1 border border-slate-200 rounded-lg text-xs"
                  />
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <label className="inline-flex items-center gap-1.5 text-xs text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={includeHistorical}
                  onChange={(e) => {
                    setIncludeHistorical(e.target.checked);
                    syncUrlParams(range, customFrom, customTo, e.target.checked);
                  }}
                />
                Include imported history
              </label>
              <label className="inline-flex items-center gap-1.5 text-xs text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={includeTestDuplicates}
                  onChange={(e) => setIncludeTestDuplicates(e.target.checked)}
                />
                Include test/duplicate leads
              </label>
              <button
                type="button"
                onClick={() => {
                  fetchHistory(true);
                  fetchSentLog();
                }}
                disabled={loading}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-xs font-bold text-[#0B1F4D] cursor-pointer disabled:opacity-50"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
                Refresh stats
              </button>
            </div>
          </div>

          {error && (
            <div className="rounded-xl bg-rose-50 border border-rose-200 p-4 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2 text-xs text-rose-800 font-semibold">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{error}</span>
              </div>
              <button
                type="button"
                onClick={() => fetchHistory(true)}
                className="px-3 py-1.5 rounded-lg bg-rose-700 text-white text-xs font-bold cursor-pointer"
              >
                Retry
              </button>
            </div>
          )}

          {!error && history && !hasAnyActivity && (
            <div className="rounded-xl bg-slate-50 border border-slate-200 p-6 text-center text-xs font-semibold text-slate-600">
              No activity in this period
            </div>
          )}

          {!error && history && (
            <>
              {/* 1. Compact Horizontal Funnel (Vertical on mobile 375px) */}
              <div>
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-600 mb-2.5">
                  Conversion Funnel
                </h3>
                <div className="flex flex-col md:flex-row md:overflow-x-auto gap-2 pb-1">
                  {history.funnel.map((step) => (
                    <button
                      key={step.id}
                      type="button"
                      onClick={() => handleDrilldown(step.drilldown)}
                      className="flex-1 min-w-[110px] text-left p-2.5 rounded-xl border border-slate-200 hover:border-[#2563EB] hover:bg-blue-50/40 transition-colors cursor-pointer"
                    >
                      <div className="text-[11px] font-semibold text-slate-600 leading-tight">
                        {step.label}
                      </div>
                      <div className="text-lg font-extrabold text-[#0B1F4D] mt-1">{step.count}</div>
                      <div className="text-[10px] text-slate-500 mt-0.5 flex items-center gap-1.5">
                        {step.conversionPct !== null && <span>{step.conversionPct}% prev</span>}
                        {step.medianTimeLabel && <span>• med {step.medianTimeLabel}</span>}
                      </div>
                    </button>
                  ))}
                </div>
              </div>

              {/* 2. Key Numbers */}
              <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-2.5">
                {[
                  { label: 'Leads Received', val: history.keyNumbers.leadsReceived, route: '/admin/leads' },
                  { label: 'Quotes Sent', val: history.keyNumbers.quotesSent, route: '/admin/quotes' },
                  {
                    label: 'Quotes Accepted',
                    val: `${history.keyNumbers.quotesAccepted} (${history.keyNumbers.acceptancePct}%)`,
                    route: '/admin/quotes?status=ACCEPTED',
                  },
                  { label: 'Terms Signed', val: history.keyNumbers.termsSigned, route: '/admin/terms' },
                  {
                    label: 'Payments Verified',
                    val: history.showMoney
                      ? `${history.keyNumbers.paymentsVerifiedCount} (${formatMoney(history.keyNumbers.paymentsVerifiedTotal)})`
                      : history.keyNumbers.paymentsVerifiedCount,
                    route: '/admin/quotes',
                  },
                  {
                    label: 'Outstanding Inv.',
                    val: history.showMoney
                      ? `${history.keyNumbers.outstandingInvoicesCount} (${formatMoney(history.keyNumbers.outstandingInvoicesTotal)})`
                      : history.keyNumbers.outstandingInvoicesCount,
                    route: '/admin/quotes',
                  },
                  {
                    label: 'Avg Time to Quote',
                    val:
                      history.keyNumbers.avgHoursToFirstQuote !== null
                        ? `${history.keyNumbers.avgHoursToFirstQuote}h`
                        : '—',
                    route: '/admin/quotes',
                  },
                  {
                    label: 'Avg Quote to Pay',
                    val:
                      history.keyNumbers.avgHoursQuoteToPayment !== null
                        ? `${history.keyNumbers.avgHoursQuoteToPayment}h`
                        : '—',
                    route: '/admin/quotes',
                  },
                ].map((card) => (
                  <button
                    key={card.label}
                    type="button"
                    onClick={() => handleDrilldown(card.route)}
                    className="p-3 rounded-xl bg-slate-50 border border-slate-200 hover:border-[#2563EB] text-left cursor-pointer"
                  >
                    <div className="text-[10px] font-bold uppercase text-slate-500">{card.label}</div>
                    <div className="text-sm font-extrabold text-[#0B1F4D] mt-1">{card.val}</div>
                  </button>
                ))}
              </div>

              {/* 3. Trend Chart (Single Chart: Leads vs Quotes Sent vs Paid) */}
              {history.trend && history.trend.length > 0 && (
                <div className="p-4 rounded-xl border border-slate-200">
                  <div className="flex items-center justify-between mb-3">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-slate-600">
                      Trend ({history.bucketUnit === 'week' ? 'Weekly' : 'Daily'} • Leads / Quotes / Paid)
                    </h3>
                    <div className="flex items-center gap-3 text-[11px] font-semibold text-slate-600">
                      <span className="inline-flex items-center gap-1">
                        <span className="w-2.5 h-2.5 rounded-xs bg-slate-400 inline-block" /> Leads
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <span className="w-2.5 h-2.5 rounded-xs bg-[#2563EB] inline-block" /> Quotes
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <span className="w-2.5 h-2.5 rounded-xs bg-emerald-600 inline-block" /> Paid
                      </span>
                    </div>
                  </div>
                  <div className="flex items-end gap-2 h-28 overflow-x-auto pb-1">
                    {history.trend.map((pt) => (
                      <div key={pt.period} className="flex flex-col items-center min-w-[36px] flex-1">
                        <div className="flex items-end gap-0.5 h-20 w-full justify-center">
                          <div
                            title={`Leads: ${pt.leads}`}
                            style={{ height: `${Math.max(4, (pt.leads / maxTrendVal) * 76)}px` }}
                            className="w-2.5 bg-slate-400 rounded-t"
                          />
                          <div
                            title={`Quotes sent: ${pt.quotesSent}`}
                            style={{ height: `${Math.max(4, (pt.quotesSent / maxTrendVal) * 76)}px` }}
                            className="w-2.5 bg-[#2563EB] rounded-t"
                          />
                          <div
                            title={`Paid: ${pt.paid}`}
                            style={{ height: `${Math.max(4, (pt.paid / maxTrendVal) * 76)}px` }}
                            className="w-2.5 bg-emerald-600 rounded-t"
                          />
                        </div>
                        <span className="text-[9px] text-slate-500 mt-1 truncate max-w-[48px]">
                          {pt.period.slice(5)}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* 4. By Source & By Admin */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                {/* By Source */}
                <div className="rounded-xl border border-slate-200 overflow-hidden">
                  <div className="px-4 py-2.5 bg-slate-50 border-b border-slate-200 text-xs font-bold uppercase tracking-wider text-slate-600">
                    By Source
                  </div>
                  <div className="hidden md:block overflow-x-auto">
                    <table className="w-full text-xs text-left">
                      <thead className="bg-slate-50 text-slate-500 border-b border-slate-100">
                        <tr>
                          <th className="px-3 py-2">Source</th>
                          <th className="px-3 py-2">Leads</th>
                          <th className="px-3 py-2">Quotes</th>
                          <th className="px-3 py-2">Accepted</th>
                          <th className="px-3 py-2">Paid</th>
                          <th className="px-3 py-2">Conv %</th>
                          {history.showMoney && <th className="px-3 py-2">LSD Fee / Cost</th>}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {history.bySource.map((row) => (
                          <tr
                            key={row.source}
                            onClick={() => handleDrilldown('/admin/leads')}
                            className="hover:bg-slate-50 cursor-pointer"
                          >
                            <td className="px-3 py-2 font-semibold text-[#0B1F4D]">{row.source}</td>
                            <td className="px-3 py-2">{row.leads}</td>
                            <td className="px-3 py-2">{row.quotesSent}</td>
                            <td className="px-3 py-2">{row.accepted}</td>
                            <td className="px-3 py-2">{row.paid}</td>
                            <td className="px-3 py-2">{row.conversionPct}%</td>
                            {history.showMoney && (
                              <td className="px-3 py-2">
                                {row.lsdFeeTotal !== undefined
                                  ? `${formatMoney(row.lsdFeeTotal)} (${row.costPerPaidJob !== null ? formatMoney(row.costPerPaidJob) : '—'}/paid)`
                                  : '—'}
                              </td>
                            )}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  {/* Mobile Cards */}
                  <div className="md:hidden divide-y divide-slate-100">
                    {history.bySource.map((row) => (
                      <div key={row.source} className="p-3 text-xs space-y-1">
                        <div className="font-bold text-[#0B1F4D]">{row.source}</div>
                        <div className="text-slate-600">
                          Leads: {row.leads} • Quotes: {row.quotesSent} • Accepted: {row.accepted} • Paid: {row.paid} ({row.conversionPct}%)
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* By Admin (OWNER only) */}
                {history.isOwner && Array.isArray(history.byAdmin) && (
                  <div className="rounded-xl border border-slate-200 overflow-hidden">
                    <div className="px-4 py-2.5 bg-slate-50 border-b border-slate-200 text-xs font-bold uppercase tracking-wider text-slate-600">
                      By Admin (Owner Only)
                    </div>
                    <div className="overflow-x-auto">
                      <table className="w-full text-xs text-left">
                        <thead className="bg-slate-50 text-slate-500 border-b border-slate-100">
                          <tr>
                            <th className="px-3 py-2">Admin</th>
                            <th className="px-3 py-2">Quotes Sent</th>
                            <th className="px-3 py-2">Avg Time to Quote</th>
                            <th className="px-3 py-2">Acceptances</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {history.byAdmin.length === 0 ? (
                            <tr>
                              <td colSpan={4} className="px-3 py-4 text-center text-slate-500">
                                No admin quotes in this period
                              </td>
                            </tr>
                          ) : (
                            history.byAdmin.map((row) => (
                              <tr key={row.adminName} className="hover:bg-slate-50">
                                <td className="px-3 py-2 font-semibold text-[#0B1F4D]">{row.adminName}</td>
                                <td className="px-3 py-2">{row.quotesSent}</td>
                                <td className="px-3 py-2">
                                  {row.avgHoursToQuote !== null ? `${row.avgHoursToQuote}h` : 'Unknown'}
                                </td>
                                <td className="px-3 py-2">{row.acceptances}</td>
                              </tr>
                            ))
                          )}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}
              </div>

              {/* 5. Sent Log ("Who was sent what, and when") */}
              <div ref={sentLogRef} className="rounded-xl border border-slate-200 overflow-hidden">
                <div className="px-4 py-3 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-600">
                    Sent Log — Who Was Sent What &amp; When
                  </h3>
                  <div className="flex flex-wrap items-center gap-2">
                    <select
                      value={sentType}
                      onChange={(e) => {
                        setSentType(e.target.value);
                        setSentPage(1);
                      }}
                      className="px-2.5 py-1.5 border border-slate-200 rounded-lg text-xs bg-white"
                    >
                      {SENT_TYPE_OPTIONS.map((t) => (
                        <option key={t.id} value={t.id}>
                          {t.label}
                        </option>
                      ))}
                    </select>
                    <select
                      value={sentStatus}
                      onChange={(e) => {
                        setSentStatus(e.target.value);
                        setSentPage(1);
                      }}
                      className="px-2.5 py-1.5 border border-slate-200 rounded-lg text-xs bg-white"
                    >
                      {EMAIL_STATUS_OPTIONS.map((opt) => (
                        <option key={opt.value || 'all'} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                    <div className="relative">
                      <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2" />
                      <input
                        type="text"
                        placeholder="Search name, email, ref..."
                        value={sentSearch}
                        onChange={(e) => {
                          setSentSearch(e.target.value);
                          setSentPage(1);
                        }}
                        className="pl-7 pr-2.5 py-1.5 border border-slate-200 rounded-lg text-xs bg-white"
                      />
                    </div>
                    <button
                      type="button"
                      onClick={handleExportCsv}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#0B1F4D] text-white text-xs font-bold cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" />
                      Export CSV
                    </button>
                  </div>
                </div>

                {/* Desktop Table */}
                <div className="hidden md:block overflow-x-auto">
                  <table className="w-full text-[11px] text-left">
                    <thead className="bg-slate-50 text-slate-500 border-b border-slate-100">
                      <tr>
                        <th className="px-1.5 py-2 whitespace-nowrap">Date (London)</th>
                        <th className="px-1.5 py-2 whitespace-nowrap">Type</th>
                        <th className="px-1.5 py-2">Recipient</th>
                        <th className="px-1.5 py-2">Subject</th>
                        <th className="px-1.5 py-2">Lead / Ref</th>
                        <th className="px-1.5 py-2 whitespace-nowrap">Sent By</th>
                        <th className="px-1.5 py-2 whitespace-nowrap">Status</th>
                        <th className="px-1.5 py-2 whitespace-nowrap">Email</th>
                        <th className="px-1.5 py-2 whitespace-nowrap">Lead / Job</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {sentLoading ? (
                        <tr>
                          <td colSpan={9} className="px-3 py-4 text-center text-slate-500">
                            Loading sent log...
                          </td>
                        </tr>
                      ) : !sentLog || sentLog.items.length === 0 ? (
                        <tr>
                          <td colSpan={9} className="px-3 py-4 text-center text-slate-500">
                            No activity in this period
                          </td>
                        </tr>
                      ) : (
                        sentLog.items.map((item) => {
                          const badge = getEmailStatusBadge(item.status, item.rawStatus);
                          const leadUrl = buildClientFileUrl({
                            leadId: item.leadId,
                            email: item.recipientEmail,
                            tab: 'emails',
                          });
                          return (
                            <tr key={item.id} className="hover:bg-slate-50">
                              <td className="px-1.5 py-2 whitespace-nowrap">{formatLondonDateTime(item.sentAt)}</td>
                              <td className="px-1.5 py-2 font-semibold whitespace-nowrap">{item.type}</td>
                              <td className="px-1.5 py-2 max-w-[165px]">
                                <div className="font-semibold text-slate-800 truncate" title={item.customer || ''}>
                                  {item.customer}
                                </div>
                                <div className="text-[10px] text-slate-500 font-mono truncate" title={item.recipientEmail || ''}>
                                  {item.recipientEmail}
                                </div>
                              </td>
                              <td className="px-1.5 py-2 max-w-[180px] truncate" title={item.subject || ''}>
                                {item.subject || '—'}
                              </td>
                              <td className="px-1.5 py-2 max-w-[135px]">
                                <div className="font-mono truncate" title={item.reference || ''}>
                                  {item.reference}
                                </div>
                                {item.leadId && (
                                  <div className="text-[10px] text-slate-500 font-mono">
                                    Lead #{item.leadId}
                                  </div>
                                )}
                              </td>
                              <td className="px-1.5 py-2 whitespace-nowrap">{item.sentBy}</td>
                              <td className="px-1.5 py-2 whitespace-nowrap">
                                <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${badge.className}`}>
                                  {badge.label}
                                </span>
                              </td>
                              <td className="px-2 py-2 whitespace-nowrap">
                                <button
                                  type="button"
                                  onClick={() => setViewingSentItem(item)}
                                  className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-blue-50 hover:bg-blue-100 text-[#0B1F4D] font-bold transition-colors cursor-pointer"
                                  title="View email details & content"
                                >
                                  <Eye className="w-3 h-3 text-[#2563EB]" />
                                  <span>View</span>
                                </button>
                              </td>
                              <td className="px-2 py-2 whitespace-nowrap">
                                <div className="flex items-center gap-2">
                                  {item.leadId && leadUrl && (
                                    <button
                                      type="button"
                                      onClick={() => navigate(leadUrl)}
                                      className="inline-flex items-center gap-1 text-[#0B1F4D] font-bold hover:underline cursor-pointer"
                                      title={`Open Lead #${item.leadId}`}
                                    >
                                      Lead <ExternalLink className="w-3 h-3" />
                                    </button>
                                  )}
                                  {item.jobId && (
                                    <button
                                      type="button"
                                      onClick={() => navigate(`/admin/jobs/${item.jobId}`)}
                                      className="inline-flex items-center gap-1 text-[#2563EB] font-bold hover:underline cursor-pointer"
                                    >
                                      Job <ExternalLink className="w-3 h-3" />
                                    </button>
                                  )}
                                  {!item.leadId && !item.jobId && '—'}
                                </div>
                              </td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>

                {/* Mobile Cards */}
                <div className="md:hidden divide-y divide-slate-100">
                  {(sentLog?.items || []).map((item) => {
                    const badge = getEmailStatusBadge(item.status, item.rawStatus);
                    const leadUrl = buildClientFileUrl({
                      leadId: item.leadId,
                      email: item.recipientEmail,
                      tab: 'emails',
                    });
                    return (
                      <div key={item.id} className="p-3 text-xs space-y-1">
                        <div className="flex items-center justify-between font-bold text-[#0B1F4D]">
                          <span>{item.type}</span>
                          <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${badge.className}`}>
                            {badge.label}
                          </span>
                        </div>
                        <div className="text-slate-700 font-semibold">
                          {item.customer} <span className="font-mono text-[11px] text-slate-500">({item.recipientEmail})</span>
                        </div>
                        {item.subject && <div className="text-slate-600 truncate">{item.subject}</div>}
                        <div className="text-slate-500">
                          {item.reference}
                          {item.leadId ? ` • Lead #${item.leadId}` : ''}
                          {item.propertyAddress && item.propertyAddress !== '—' ? ` • ${item.propertyAddress}` : ''}
                        </div>
                        <div className="text-slate-500 flex items-center justify-between pt-0.5">
                          <span>{formatLondonDateTime(item.sentAt)}</span>
                          <div className="flex items-center gap-3">
                            <button
                              type="button"
                              onClick={() => setViewingSentItem(item)}
                              className="inline-flex items-center gap-1 text-[#0B1F4D] font-bold"
                            >
                              <Eye className="w-3 h-3 text-[#2563EB]" /> View
                            </button>
                            {item.leadId && leadUrl && (
                              <button
                                type="button"
                                onClick={() => navigate(leadUrl)}
                                className="text-[#0B1F4D] font-bold"
                              >
                                Lead File
                              </button>
                            )}
                            {item.jobId && (
                              <button
                                type="button"
                                onClick={() => navigate(`/admin/jobs/${item.jobId}`)}
                                className="text-[#2563EB] font-bold"
                              >
                                Job File
                              </button>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Pagination */}
                {sentLog && sentLog.totalPages > 1 && (
                  <div className="px-4 py-2.5 bg-slate-50 border-t border-slate-100 flex items-center justify-between text-xs">
                    <span className="text-slate-600">
                      Page {sentLog.page} of {sentLog.totalPages} ({sentLog.total} items)
                    </span>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={sentPage <= 1}
                        onClick={() => setSentPage((p) => Math.max(1, p - 1))}
                        className="px-2.5 py-1 border border-slate-200 rounded bg-white disabled:opacity-50 cursor-pointer"
                      >
                        Prev
                      </button>
                      <button
                        type="button"
                        disabled={sentPage >= sentLog.totalPages}
                        onClick={() => setSentPage((p) => p + 1)}
                        className="px-2.5 py-1 border border-slate-200 rounded bg-white disabled:opacity-50 cursor-pointer"
                      >
                        Next
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      )}

      {/* Email View / Preview Modal */}
      {viewingSentItem && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setViewingSentItem(null)}
        >
          <div
            className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-3xl max-h-[90vh] flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-4 sm:px-5 py-3.5 sm:py-4 bg-slate-50 border-b border-slate-200 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-8 h-8 rounded-xl bg-blue-100 text-[#2563EB] flex items-center justify-center shrink-0">
                  <Mail className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <h3 className="text-sm font-bold text-[#0B1F4D] truncate">
                    {viewingSentItem.subject || `${viewingSentItem.type} Notification`}
                  </h3>
                  <p className="text-[11px] text-slate-500 truncate">
                    To: <span className="font-semibold text-slate-700">{viewingSentItem.recipientEmail}</span> • {formatLondonDateTime(viewingSentItem.sentAt)}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setViewingSentItem(null)}
                className="p-1.5 rounded-lg hover:bg-slate-200 text-slate-500 cursor-pointer"
                aria-label="Close email preview"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-3.5 sm:p-5 overflow-y-auto overflow-x-hidden space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 p-3.5 rounded-xl bg-slate-50 border border-slate-200/80 text-xs">
                <div className="min-w-0">
                  <span className="text-[10px] font-bold text-slate-400 uppercase block">Type</span>
                  <span className="font-bold text-[#0B1F4D] break-words block">{viewingSentItem.type}</span>
                </div>
                <div className="min-w-0">
                  <span className="text-[10px] font-bold text-slate-400 uppercase block">Customer</span>
                  <span className="font-semibold text-slate-800 break-all block">{viewingSentItem.customer}</span>
                </div>
                <div className="min-w-0">
                  <span className="text-[10px] font-bold text-slate-400 uppercase block">Reference</span>
                  <span className="font-mono font-bold text-slate-800 break-all block">
                    {viewingSentItem.reference || '—'}
                    {viewingSentItem.leadId ? ` (Lead #${viewingSentItem.leadId})` : ''}
                  </span>
                </div>
                <div className="min-w-0">
                  <span className="text-[10px] font-bold text-slate-400 uppercase block">Status</span>
                  {(() => {
                    const modalBadge = getEmailStatusBadge(viewingSentItem.status, viewingSentItem.rawStatus);
                    return (
                      <span className={`inline-block mt-0.5 px-2 py-0.5 rounded-full text-[10px] font-bold ${modalBadge.className}`}>
                        {modalBadge.label}
                      </span>
                    );
                  })()}
                </div>
                <div className="min-w-0 sm:col-span-2 lg:col-span-3">
                  <span className="text-[10px] font-bold text-slate-400 uppercase block">Property / Address</span>
                  <span className="text-slate-700 break-words block">{viewingSentItem.propertyAddress || '—'}</span>
                </div>
                <div className="min-w-0">
                  <span className="text-[10px] font-bold text-slate-400 uppercase block">Sent By</span>
                  <span className="text-slate-700 break-words block">{viewingSentItem.sentBy || 'System'}</span>
                </div>
              </div>

              {viewingSentItem.errorMessage && (
                <div
                  className={`p-3 rounded-xl border text-xs ${
                    viewingSentItem.status === 'Failed'
                      ? 'bg-rose-50 border-rose-200 text-rose-800'
                      : 'bg-amber-50 border-amber-200 text-amber-900'
                  }`}
                >
                  <strong>{viewingSentItem.status === 'Failed' ? 'Delivery Error:' : 'Note / Warning:'}</strong>{' '}
                  {viewingSentItem.errorMessage}
                </div>
              )}

              {viewingSentItem.htmlBody ? (
                <div className="rounded-xl border border-slate-200 overflow-hidden bg-white">
                  <div className="px-3 py-1.5 bg-slate-50 border-b border-slate-200 text-[11px] font-bold text-slate-500">
                    Email Content Preview
                  </div>
                  <iframe
                    title="Email content preview"
                    sandbox=""
                    srcDoc={sanitizeEmailPreviewHtml(viewingSentItem.htmlBody)}
                    className="w-full h-[280px] sm:h-[380px] bg-white border-0"
                  />
                </div>
              ) : (
                <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-500 text-center">
                  Full email HTML body was not archived for this log entry. Subject and delivery metadata are shown above.
                </div>
              )}
            </div>

            <div className="px-4 sm:px-5 py-3 bg-slate-50 border-t border-slate-200 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                {viewingSentItem.leadId && (
                  <button
                    type="button"
                    onClick={() => {
                      const leadUrl = buildClientFileUrl({
                        leadId: viewingSentItem.leadId,
                        email: viewingSentItem.recipientEmail,
                        tab: 'emails',
                      });
                      setViewingSentItem(null);
                      if (leadUrl) navigate(leadUrl);
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-900 text-white text-xs font-bold cursor-pointer"
                  >
                    <ExternalLink className="w-3.5 h-3.5" /> Open Lead / Client File
                  </button>
                )}
                {viewingSentItem.jobId && (
                  <button
                    type="button"
                    onClick={() => {
                      const jId = viewingSentItem.jobId;
                      setViewingSentItem(null);
                      navigate(`/admin/jobs/${jId}`);
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#0B1F4D] hover:bg-[#162E6E] text-white text-xs font-bold cursor-pointer"
                  >
                    <ExternalLink className="w-3.5 h-3.5" /> Open Job File
                  </button>
                )}
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={resendingSentId === viewingSentItem.id}
                  onClick={async () => {
                    if (!viewingSentItem?.id || resendingSentId === viewingSentItem.id) return;
                    setResendingSentId(viewingSentItem.id);
                    try {
                      const res = await adminSettingsApi.resendEmailLog(viewingSentItem.id);
                      const data = res?.data || res;
                      if (data?.sent) {
                        addToast({
                          type: 'success',
                          title: 'Email Resent',
                          message: `Email resent to ${viewingSentItem.recipientEmail}`,
                        });
                        setViewingSentItem((prev) =>
                          prev ? { ...prev, status: 'Sent', errorMessage: null, sentAt: new Date().toISOString() } : prev
                        );
                        fetchSentLog();
                      } else {
                        addToast({
                          type: 'error',
                          title: 'Resend Failed',
                          message: data?.log?.errorMessage || 'Could not resend email.',
                        });
                      }
                    } catch (err) {
                      addToast({
                        type: 'error',
                        title: 'Resend Failed',
                        message: err?.message || 'Could not resend email.',
                      });
                    } finally {
                      setResendingSentId(null);
                    }
                  }}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] disabled:opacity-60 text-white text-xs font-bold cursor-pointer"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>{resendingSentId === viewingSentItem.id ? 'Resending...' : 'Resend Email'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setViewingSentItem(null)}
                  className="px-4 py-1.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-100 text-slate-700 text-xs font-bold cursor-pointer"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
