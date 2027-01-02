import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  Bookmark,
  CheckCircle2,
  Download,
  ExternalLink,
  FileSignature,
  Mail,
  MoreVertical,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  Send,
  Trash2,
  X,
} from 'lucide-react';
import { api, downloadProtectedFile } from '../../api/apiClient';
import { useToast } from '../ToastContext';
import { QUOTE_STATUS_OPTIONS, QUOTE_STATUS_BY_KEY } from '../../utils/quoteStatus';

export const ServerQuotesTable = ({ onAddQuote, onSoftDeleteQuote, onEditAndResendQuote, reloadTick = 0 }) => {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { addToast } = useToast();

  // Read filters from URL
  const page = Math.max(1, parseInt(searchParams.get('page') || '1', 10));
  const [search, setSearch] = useState(searchParams.get('search') || '');
  const [clientName, setClientName] = useState(searchParams.get('clientName') || '');
  const [address, setAddress] = useState(searchParams.get('address') || '');
  const [refFilter, setRefFilter] = useState(searchParams.get('ref') || '');
  const [postcode, setPostcode] = useState(searchParams.get('postcode') || '');
  const [canonicalStatus, setCanonicalStatus] = useState(searchParams.get('canonicalStatus') || 'ALL');
  const [source, setSource] = useState(searchParams.get('source') || 'ALL');
  const [surveyorId, setSurveyorId] = useState(searchParams.get('surveyorId') || 'ALL');
  const [dateFrom, setDateFrom] = useState(searchParams.get('dateFrom') || '');
  const [dateTo, setDateTo] = useState(searchParams.get('dateTo') || '');
  const [sortBy, setSortBy] = useState(searchParams.get('sortBy') || 'createdAt');
  const [sortDir, setSortDir] = useState(searchParams.get('sortDir') || 'desc');

  const [rows, setRows] = useState([]);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [jumpPage, setJumpPage] = useState(String(page));

  const [surveyors, setSurveyors] = useState([]);
  const [views, setViews] = useState([]);
  const [newViewName, setNewViewName] = useState('');
  const [openMenuId, setOpenMenuId] = useState(null);
  const [verifyTarget, setVerifyTarget] = useState(null);
  const [verifyAmount, setVerifyAmount] = useState('');
  const [verifyDate, setVerifyDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [verifyRef, setVerifyRef] = useState('');
  const [verifying, setVerifying] = useState(false);

  const buildQueryObj = useCallback(
    (overridePage = page) => {
      const obj = { page: String(overridePage), limit: '20', sortBy, sortDir };
      if (search.trim()) obj.search = search.trim();
      if (clientName.trim()) obj.clientName = clientName.trim();
      if (address.trim()) obj.address = address.trim();
      if (refFilter.trim()) obj.ref = refFilter.trim();
      if (postcode.trim()) obj.postcode = postcode.trim();
      if (canonicalStatus !== 'ALL') obj.canonicalStatus = canonicalStatus;
      if (source !== 'ALL') obj.source = source;
      if (surveyorId !== 'ALL') obj.surveyorId = surveyorId;
      if (dateFrom) obj.dateFrom = dateFrom;
      if (dateTo) obj.dateTo = dateTo;
      return obj;
    },
    [page, sortBy, sortDir, search, clientName, address, refFilter, postcode, canonicalStatus, source, surveyorId, dateFrom, dateTo]
  );

  const syncUrl = useCallback(
    (nextPage = 1) => {
      setSearchParams(buildQueryObj(nextPage), { replace: true });
    },
    [buildQueryObj, setSearchParams]
  );

  const fetchQuotes = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams(buildQueryObj(page)).toString();
      const res = await api.get(`/quotations-and-payments/quotes?${qs}`);
      const data = res?.data || res;
      setRows(data.quotes || []);
      setTotal(data.total || 0);
      setTotalPages(data.totalPages || 1);
    } catch (err) {
      addToast({ type: 'error', title: 'Error', message: err?.message || 'Failed to load quotes' });
    } finally {
      setLoading(false);
    }
  }, [buildQueryObj, page, addToast]);

  useEffect(() => {
    fetchQuotes();
  }, [fetchQuotes, reloadTick]);

  useEffect(() => {
    setJumpPage(String(page));
  }, [page]);

  useEffect(() => {
    api
      .get('/surveyors')
      .then((res) => {
        const list = res?.data?.surveyors || res?.surveyors || [];
        if (Array.isArray(list)) setSurveyors(list);
      })
      .catch(() => {});
    api
      .get('/quotations-and-payments/views?scope=QUOTES_TABLE')
      .then((res) => {
        const list = res?.data?.views || res?.views || [];
        if (Array.isArray(list)) setViews(list);
      })
      .catch(() => {});
  }, []);

  const handleClearFilters = () => {
    setSearch('');
    setClientName('');
    setAddress('');
    setRefFilter('');
    setPostcode('');
    setCanonicalStatus('ALL');
    setSource('ALL');
    setSurveyorId('ALL');
    setDateFrom('');
    setDateTo('');
    setSortBy('createdAt');
    setSortDir('desc');
    setSearchParams({ page: '1', limit: '20' }, { replace: true });
  };

  const handleSaveView = async () => {
    if (!newViewName.trim()) {
      addToast({ type: 'error', title: 'Error', message: 'Enter a view name first' });
      return;
    }
    try {
      const res = await api.post('/quotations-and-payments/views', {
        name: newViewName.trim(),
        scope: 'QUOTES_TABLE',
        filtersJson: buildQueryObj(1),
      });
      const created = res?.data?.view || res?.view;
      if (created) setViews((prev) => [created, ...prev]);
      setNewViewName('');
      addToast({ type: 'success', title: 'View Saved', message: 'Table view saved' });
    } catch (err) {
      addToast({ type: 'error', title: 'Error', message: err?.message || 'Failed to save view' });
    }
  };

  const applyView = (view) => {
    const f = view?.filtersJson || {};
    setSearch(f.search || '');
    setClientName(f.clientName || '');
    setAddress(f.address || '');
    setRefFilter(f.ref || '');
    setPostcode(f.postcode || '');
    setCanonicalStatus(f.canonicalStatus || 'ALL');
    setSource(f.source || 'ALL');
    setSurveyorId(f.surveyorId || 'ALL');
    setDateFrom(f.dateFrom || '');
    setDateTo(f.dateTo || '');
    setSearchParams({ ...f, page: '1', limit: '20' }, { replace: true });
  };

  const handleExportCsv = () => {
    const qs = new URLSearchParams(buildQueryObj(1)).toString();
    downloadProtectedFile(`/quotations-and-payments/quotes/export?${qs}`, 'njs-quotes-export.csv');
    addToast({ type: 'info', title: 'Exporting CSV', message: 'Exporting filtered quotes CSV...' });
  };

  const handleSort = (col) => {
    const nextDir = sortBy === col && sortDir === 'desc' ? 'asc' : 'desc';
    setSortBy(col);
    setSortDir(nextDir);
    setSearchParams({ ...buildQueryObj(1), sortBy: col, sortDir: nextDir }, { replace: true });
  };

  return (
    <div className="space-y-4">
      {/* Top Toolbar */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="relative flex-1 min-w-[220px] max-w-md">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && syncUrl(1)}
              placeholder="Search name, address, postcode, NJS ref or SB ID..."
              className="w-full pl-9 pr-3 py-2 text-sm border border-slate-200 rounded-xl"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => syncUrl(1)}
              className="px-3.5 py-2 rounded-xl bg-[#2563EB] text-white text-xs font-bold cursor-pointer"
            >
              Apply Filters
            </button>
            <button
              type="button"
              onClick={handleClearFilters}
              className="inline-flex items-center gap-1 px-3 py-2 rounded-xl border border-slate-200 text-xs font-bold text-slate-600 hover:bg-slate-50 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" /> Clear filters
            </button>
            <button
              type="button"
              onClick={handleExportCsv}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 text-xs font-bold text-[#0B1F4D] hover:bg-slate-50 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" /> Export CSV
            </button>
            {onAddQuote && (
              <button
                type="button"
                onClick={onAddQuote}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#0B1F4D] text-white text-xs font-bold cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" /> Add Quote
              </button>
            )}
          </div>
        </div>

        {/* Top Filters + Saved Views */}
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
          <select
            value={canonicalStatus}
            onChange={(e) => setCanonicalStatus(e.target.value)}
            className="px-2.5 py-1.5 text-xs border border-slate-200 rounded-lg bg-white"
          >
            <option value="ALL">All Statuses</option>
            {QUOTE_STATUS_OPTIONS.map((s) => (
              <option key={s.key} value={s.key}>
                {s.label}
              </option>
            ))}
          </select>

          <select
            value={source}
            onChange={(e) => setSource(e.target.value)}
            className="px-2.5 py-1.5 text-xs border border-slate-200 rounded-lg bg-white"
          >
            <option value="ALL">All Sources</option>
            <option value="WEBSITE">Website</option>
            <option value="LSD">Local Surveyors Direct</option>
            <option value="PHONE">Phone / Email</option>
            <option value="REFERRAL">Referral</option>
            <option value="PARTNER_AGENCY">Partner Agency</option>
          </select>

          <select
            value={surveyorId}
            onChange={(e) => setSurveyorId(e.target.value)}
            className="px-2.5 py-1.5 text-xs border border-slate-200 rounded-lg bg-white"
          >
            <option value="ALL">All Surveyors</option>
            {surveyors.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>

          <input
            type="date"
            value={dateFrom}
            onChange={(e) => setDateFrom(e.target.value)}
            aria-label="Date from"
            className="px-2.5 py-1.5 text-xs border border-slate-200 rounded-lg bg-white"
          />
          <input
            type="date"
            value={dateTo}
            onChange={(e) => setDateTo(e.target.value)}
            aria-label="Date to"
            className="px-2.5 py-1.5 text-xs border border-slate-200 rounded-lg bg-white"
          />
        </div>

        {/* Saved Table Views */}
        <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-100 text-xs">
          <span className="font-bold text-slate-500 flex items-center gap-1">
            <Bookmark className="w-3.5 h-3.5 text-[#2563EB]" /> Saved Views:
          </span>
          {views.map((v) => (
            <button
              key={v.id}
              type="button"
              onClick={() => applyView(v)}
              className="px-2.5 py-1 rounded-lg bg-blue-50 text-[#0B1F4D] font-semibold hover:bg-blue-100 cursor-pointer"
            >
              {v.name}
            </button>
          ))}
          <div className="flex items-center gap-1 ml-auto">
            <input
              type="text"
              value={newViewName}
              onChange={(e) => setNewViewName(e.target.value)}
              placeholder="Save current view as..."
              className="px-2.5 py-1 text-xs border border-slate-200 rounded-lg"
            />
            <button
              type="button"
              onClick={handleSaveView}
              className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 font-bold text-[#0B1F4D] cursor-pointer"
            >
              Save View
            </button>
          </div>
        </div>
      </div>

      {/* Table */}
      <div className="bg-white rounded-2xl border border-slate-200 overflow-x-auto">
        <table className="w-full text-left text-xs border-collapse">
          <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase font-bold">
            <tr>
              <th className="py-2.5 px-3">Client Name</th>
              <th className="py-2.5 px-3">Property Address & Service</th>
              <th className="py-2.5 px-3 cursor-pointer" onClick={() => handleSort('reference')}>
                Quote Ref / Imported ID
              </th>
              <th className="py-2.5 px-3 cursor-pointer" onClick={() => handleSort('totalAmount')}>
                Fee
              </th>
              <th className="py-2.5 px-3 cursor-pointer" onClick={() => handleSort('createdAt')}>
                Date
              </th>
              <th className="py-2.5 px-3">Postcode</th>
              <th className="py-2.5 px-3">Status</th>
              <th className="py-2.5 px-3 text-right">Actions</th>
            </tr>
            {/* Per-Column Search Row */}
            <tr className="bg-white border-b border-slate-100">
              <th className="p-1.5">
                <input
                  type="text"
                  value={clientName}
                  onChange={(e) => setClientName(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && syncUrl(1)}
                  placeholder="Filter client..."
                  className="w-full px-3 py-1.5 text-xs font-normal border border-slate-200 rounded-xl"
                />
              </th>
              <th className="p-1.5">
                <input
                  type="text"
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && syncUrl(1)}
                  placeholder="Filter address..."
                  className="w-full px-3 py-1.5 text-xs font-normal border border-slate-200 rounded-xl"
                />
              </th>
              <th className="p-1.5">
                <input
                  type="text"
                  value={refFilter}
                  onChange={(e) => setRefFilter(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && syncUrl(1)}
                  placeholder="NJS or SB ID..."
                  className="w-full px-3 py-1.5 text-xs font-normal border border-slate-200 rounded-xl"
                />
              </th>
              <th />
              <th />
              <th className="p-1.5">
                <input
                  type="text"
                  value={postcode}
                  onChange={(e) => setPostcode(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && syncUrl(1)}
                  placeholder="Postcode..."
                  className="w-full px-3 py-1.5 text-xs font-normal border border-slate-200 rounded-xl"
                />
              </th>
              <th />
              <th />
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {loading ? (
              <tr>
                <td colSpan={8} className="py-10 text-center text-slate-400">
                  Loading quotes...
                </td>
              </tr>
            ) : rows.length === 0 ? (
              <tr>
                <td colSpan={8} className="py-10 text-center text-slate-400">
                  No quotes match your current filters.
                </td>
              </tr>
            ) : (
              rows.map((q) => {
                const chip = QUOTE_STATUS_BY_KEY[q.canonicalStatus?.key] || QUOTE_STATUS_BY_KEY.NEW_VIEWED;
                return (
                  <tr
                    key={q.id}
                    onClick={() => {
                      if (q.jobId) navigate(`/admin/jobs/${q.jobId}`);
                      else if (q.leadId) navigate(`/admin/leads?search=${encodeURIComponent(q.clientEmail || q.clientName || q.reference)}`);
                      else setOpenMenuId((prev) => (prev === q.id ? null : q.id));
                    }}
                    className="hover:bg-blue-50/40 cursor-pointer transition-colors"
                  >
                    <td className="py-3 px-3 font-bold text-[#0B1F4D]">{q.clientName}</td>
                    <td className="py-3 px-3">
                      <div className="font-semibold text-slate-800">
                        {q.propertyAddress && q.propertyAddress !== 'Subject Property'
                          ? q.propertyAddress
                          : q.postcode
                          ? `Property (${q.postcode})`
                          : 'Subject Property'}
                      </div>
                      <div className="text-[11px] text-slate-500">{q.serviceType}</div>
                    </td>
                    <td className="py-3 px-3 font-mono">
                      <div className="font-bold text-[#2563EB]">{q.reference}</div>
                      <div className="flex flex-wrap gap-1 mt-0.5">
                        {q.importedId && (
                          <span className="inline-block px-1.5 py-0.5 text-[10px] rounded bg-amber-50 text-amber-800 border border-amber-200">
                            SB: {q.importedId}
                          </span>
                        )}
                        {q.isHistorical && (
                          <span className="inline-block px-1.5 py-0.5 text-[10px] rounded bg-slate-100 text-slate-700 border border-slate-200 font-sans font-semibold">
                            Imported
                          </span>
                        )}
                        {q.needsReview && (
                          <span className="inline-block px-1.5 py-0.5 text-[10px] rounded bg-rose-50 text-rose-700 border border-rose-200 font-sans font-semibold">
                            Needs review
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="py-3 px-3 font-bold text-[#0B1F4D]">£{Number(q.totalAmount).toFixed(2)}</td>
                    <td className="py-3 px-3 text-slate-500 whitespace-nowrap">
                      {new Date(q.createdAt).toLocaleDateString('en-GB')}
                    </td>
                    <td className="py-3 px-3 font-mono text-slate-600">{q.postcode || '—'}</td>
                    <td className="py-3 px-3">
                      <div className="flex flex-col gap-1 items-start">
                        <span className={`inline-block px-2 py-0.5 rounded-full text-[11px] font-bold border ${chip.badgeClass}`}>
                          {q.status === 'DRAFT' && !q.jobId ? 'Draft' : chip.label}
                        </span>
                        <div className="flex flex-wrap gap-1">
                          {q.quoteViewedAt && (
                            <span
                              title={`First viewed: ${new Date(q.quoteViewedAt).toLocaleString('en-GB', { timeZone: 'Europe/London' })}`}
                              className="inline-block px-1.5 py-0.5 rounded bg-sky-50 text-sky-700 border border-sky-200 text-[10px] font-semibold"
                            >
                              Quote viewed
                            </span>
                          )}
                          {q.termsSignedAt && (
                            <span
                              title={`Signed: ${new Date(q.termsSignedAt).toLocaleString('en-GB', { timeZone: 'Europe/London' })}`}
                              className="inline-block px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px] font-semibold"
                            >
                              Terms signed
                            </span>
                          )}
                        </div>
                      </div>
                    </td>
                    <td className="py-3 px-3 text-right relative" onClick={(e) => e.stopPropagation()}>
                      <button
                        type="button"
                        aria-label="Quote actions"
                        onClick={() => setOpenMenuId((prev) => (prev === q.id ? null : q.id))}
                        className="p-1.5 rounded-lg text-slate-600 hover:bg-slate-100 cursor-pointer"
                      >
                        <MoreVertical className="w-4 h-4" />
                      </button>
                      {openMenuId === q.id && (
                        <div className="absolute right-3 top-10 z-30 w-52 bg-white border border-slate-200 rounded-xl shadow-lg py-1 text-left">
                          {q.job?.invoices?.[0]?.id && q.job?.invoices?.[0]?.status !== 'PAID' && (
                            <button
                              type="button"
                              onClick={() => {
                                const inv = q.job.invoices[0];
                                setOpenMenuId(null);
                                setVerifyTarget({ quote: q, invoice: inv });
                                setVerifyAmount(String(Number(q.totalAmount).toFixed(2)));
                                setVerifyRef(inv.bacsReference || q.job?.reference || q.reference);
                              }}
                              className="w-full px-3 py-2 text-xs font-bold text-emerald-700 hover:bg-emerald-50 flex items-center gap-2 cursor-pointer"
                            >
                              <CheckCircle2 className="w-3.5 h-3.5" /> Verify and mark paid
                            </button>
                          )}
                          {q.jobId && (
                            <>
                              <button
                                type="button"
                                onClick={async () => {
                                  setOpenMenuId(null);
                                  try {
                                    await api.post(`/survey-jobs/${q.jobId}/payments/request`, {});
                                    addToast({ type: 'success', title: 'Payment Request', message: 'Payment request sent' });
                                  } catch (err) {
                                    addToast({ type: 'error', title: 'Error', message: err?.message || 'Failed to send payment request' });
                                  }
                                }}
                                className="w-full px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 flex items-center gap-2 cursor-pointer"
                              >
                                <Send className="w-3.5 h-3.5" /> Send payment request
                              </button>
                              <button
                                type="button"
                                onClick={async () => {
                                  setOpenMenuId(null);
                                  try {
                                    await api.post(`/survey-jobs/${q.jobId}/payments/reminder`, {});
                                    addToast({ type: 'success', title: 'Payment Reminder', message: 'Payment reminder sent' });
                                  } catch (err) {
                                    addToast({ type: 'error', title: 'Error', message: err?.message || 'Failed to send reminder' });
                                  }
                                }}
                                className="w-full px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 flex items-center gap-2 cursor-pointer"
                              >
                                <Mail className="w-3.5 h-3.5" /> Send payment reminder
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setOpenMenuId(null);
                                  navigate(`/admin/jobs/${q.jobId}`);
                                }}
                                className="w-full px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 flex items-center gap-2 cursor-pointer"
                              >
                                <FileSignature className="w-3.5 h-3.5" /> View signed terms
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setOpenMenuId(null);
                                  navigate(`/admin/jobs/${q.jobId}`);
                                }}
                                className="w-full px-3 py-2 text-xs font-semibold text-[#0B1F4D] hover:bg-blue-50 flex items-center gap-2 cursor-pointer"
                              >
                                <ExternalLink className="w-3.5 h-3.5" /> Open Job File
                              </button>
                            </>
                          )}
                          {onEditAndResendQuote && (
                            <button
                              type="button"
                              onClick={() => {
                                setOpenMenuId(null);
                                onEditAndResendQuote(q);
                              }}
                              className="w-full px-3 py-2 text-xs font-semibold text-[#0B1F4D] hover:bg-blue-50 flex items-center gap-2 cursor-pointer"
                            >
                              <Pencil className="w-3.5 h-3.5" /> {q.status === 'DRAFT' ? 'Review & Send Draft' : 'Edit & Resend Quote'}
                            </button>
                          )}
                          {onSoftDeleteQuote && (
                            <button
                              type="button"
                              onClick={() => {
                                setOpenMenuId(null);
                                onSoftDeleteQuote({ ...q, dbId: q.id, id: q.reference });
                              }}
                              className="w-full px-3 py-2 text-xs font-semibold text-rose-600 hover:bg-rose-50 flex items-center gap-2 cursor-pointer border-t border-slate-100"
                            >
                              <Trash2 className="w-3.5 h-3.5" /> Delete quote
                            </button>
                          )}
                        </div>
                      )}
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Pagination Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-slate-600">
        <span>
          Showing page <strong>{page}</strong> of <strong>{totalPages}</strong> ({total.toLocaleString()} total quotes)
        </span>
        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={page <= 1}
            onClick={() => syncUrl(page - 1)}
            className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white disabled:opacity-50 cursor-pointer"
          >
            Prev
          </button>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const target = Math.min(totalPages, Math.max(1, parseInt(jumpPage, 10) || 1));
              syncUrl(target);
            }}
            className="flex items-center gap-1"
          >
            <span>Go to</span>
            <input
              type="number"
              min={1}
              max={totalPages}
              value={jumpPage}
              onChange={(e) => setJumpPage(e.target.value)}
              className="w-16 px-2 py-1 border border-slate-200 rounded-lg text-center"
            />
          </form>
          <button
            type="button"
            disabled={page >= totalPages}
            onClick={() => syncUrl(page + 1)}
            className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white disabled:opacity-50 cursor-pointer"
          >
            Next
          </button>
        </div>
      </div>
      {/* Verify and Mark Paid Modal (P41) */}
      {verifyTarget && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              setVerifying(true);
              try {
                await api.post(`/quotations-and-payments/invoices/${verifyTarget.invoice.id}/settle-bacs`, {
                  amountPaid: Number(verifyAmount),
                  receivedDate: verifyDate,
                  bacsReference: verifyRef,
                });
                addToast({ type: 'success', title: 'Payment Verified', message: 'Payment verified & marked PAID; confirmation email dispatched' });
                setVerifyTarget(null);
                await fetchQuotes();
              } catch (err) {
                addToast({ type: 'error', title: 'Error', message: err?.message || 'Failed to verify payment' });
              } finally {
                setVerifying(false);
              }
            }}
            className="bg-white rounded-2xl max-w-md w-full p-6 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-extrabold text-[#0B1F4D]">Verify & Mark Paid</h3>
              <button type="button" onClick={() => setVerifyTarget(null)} className="cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-slate-600">
              Confirm bank transfer funds received for <strong>{verifyTarget.invoice.invoiceNumber}</strong>.
            </p>
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">Amount Received (£)</label>
              <input
                type="number"
                step="0.01"
                value={verifyAmount}
                onChange={(e) => setVerifyAmount(e.target.value)}
                className="w-full px-3 py-2 text-sm border rounded-xl"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">Date Received</label>
              <input
                type="date"
                value={verifyDate}
                onChange={(e) => setVerifyDate(e.target.value)}
                className="w-full px-3 py-2 text-sm border rounded-xl"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">Bank Reference</label>
              <input
                type="text"
                value={verifyRef}
                onChange={(e) => setVerifyRef(e.target.value)}
                className="w-full px-3 py-2 text-sm border rounded-xl"
                required
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setVerifyTarget(null)}
                className="px-4 py-2 rounded-xl border text-xs font-bold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={verifying}
                className="px-4 py-2 rounded-xl bg-emerald-600 text-white text-xs font-bold cursor-pointer disabled:opacity-50"
              >
                {verifying ? 'Verifying...' : 'Confirm & Mark Paid'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
