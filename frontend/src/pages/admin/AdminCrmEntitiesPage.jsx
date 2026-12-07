import React, { useState, useEffect, useCallback, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Building2,
  GitMerge,
  Home,
  Plus,
  Search,
  Users,
  X,
} from 'lucide-react';
import { api, API_CACHE_UPDATED_EVENT } from '../../api/apiClient';
import { LIVE_MUTATION_EVENT } from '../../hooks/useLiveRefresh';
import { useToast } from '../../components/ToastContext';
import { PageHeader } from '../../components/PageHeader';

export const AdminCrmEntitiesPage = ({ mode = 'contacts' }) => {
  const navigate = useNavigate();
  const { addToast } = useToast();

  const isContacts = mode === 'contacts';
  const endpoint = isContacts ? '/contacts' : '/properties';

  const [items, setItems] = useState([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const hasLoadedRef = useRef(false);

  const [detail, setDetail] = useState(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [mergeOpen, setMergeOpen] = useState(false);

  // Create form
  const [form, setForm] = useState({
    name: '',
    email: '',
    phone: '',
    type: 'CLIENT',
    addressLine1: '',
    addressLine2: '',
    town: '',
    postcode: '',
    uprn: '',
  });

  // Merge state
  const [selectedIds, setSelectedIds] = useState([]);
  const [keeperId, setKeeperId] = useState('');

  const loadItems = useCallback(async ({ silent = false } = {}) => {
    if (!silent || !hasLoadedRef.current) {
      setLoading(true);
    }
    try {
      const qs = new URLSearchParams({ page: String(page), limit: '20' });
      if (search.trim()) qs.set('search', search.trim());
      const res = await api.get(`${endpoint}?${qs.toString()}`);
      const data = res?.data || res;
      setItems(data.items || []);
      setTotal(data.total || 0);
      hasLoadedRef.current = true;
    } catch (err) {
      if (!silent) {
        addToast({ type: 'error', title: 'Error', message: err?.message || 'Failed to load records' });
      }
    } finally {
      setLoading(false);
    }
  }, [endpoint, page, search, addToast]);

  useEffect(() => {
    hasLoadedRef.current = false;
  }, [endpoint]);

  useEffect(() => {
    loadItems();
  }, [loadItems]);

  useEffect(() => {
    const onCacheUpdated = (event) => {
      const updatedEndpoint = event?.detail?.endpoint || '';
      if (!updatedEndpoint || updatedEndpoint.startsWith(endpoint)) {
        loadItems({ silent: true });
      }
    };
    const onMutated = () => loadItems({ silent: true });
    window.addEventListener(API_CACHE_UPDATED_EVENT, onCacheUpdated);
    window.addEventListener(LIVE_MUTATION_EVENT, onMutated);
    return () => {
      window.removeEventListener(API_CACHE_UPDATED_EVENT, onCacheUpdated);
      window.removeEventListener(LIVE_MUTATION_EVENT, onMutated);
    };
  }, [endpoint, loadItems]);

  const openDetail = async (id) => {
    try {
      const res = await api.get(`${endpoint}/${id}`);
      const data = res?.data || res;
      setDetail(isContacts ? data.contact : data.property);
    } catch (err) {
      addToast({ type: 'error', title: 'Error', message: err?.message || 'Failed to load detail' });
    }
  };

  const handleCreate = async (e) => {
    e.preventDefault();
    try {
      if (isContacts) {
        await api.post('/contacts', {
          name: form.name,
          email: form.email || null,
          phone: form.phone || null,
          type: form.type,
        });
      } else {
        await api.post('/properties', {
          addressLine1: form.addressLine1,
          addressLine2: form.addressLine2 || null,
          town: form.town || null,
          postcode: form.postcode,
          uprn: form.uprn || null,
        });
      }
      setCreateOpen(false);
      setForm({
        name: '',
        email: '',
        phone: '',
        type: 'CLIENT',
        addressLine1: '',
        addressLine2: '',
        town: '',
        postcode: '',
        uprn: '',
      });
      addToast({ type: 'success', title: 'Created', message: `${isContacts ? 'Contact' : 'Property'} created` });
      await loadItems();
    } catch (err) {
      addToast({ type: 'error', title: 'Error', message: err?.message || 'Create failed' });
    }
  };

  const handleMerge = async (e) => {
    e.preventDefault();
    const kId = Number(keeperId);
    const dupIds = selectedIds.filter((id) => id !== kId);
    if (!kId || dupIds.length === 0) {
      addToast({ type: 'error', title: 'Error', message: 'Select a keeper and at least one duplicate' });
      return;
    }
    try {
      await api.post(`${endpoint}/merge`, { keeperId: kId, duplicateIds: dupIds });
      addToast({ type: 'success', title: 'Merged', message: 'Duplicates merged & audit logged' });
      setMergeOpen(false);
      setSelectedIds([]);
      setKeeperId('');
      await loadItems();
    } catch (err) {
      addToast({ type: 'error', title: 'Error', message: err?.message || 'Merge failed' });
    }
  };

  const toggleSelect = (id) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  return (
    <div className="p-4 sm:p-6 max-w-7xl mx-auto space-y-6">
      <PageHeader
        title={isContacts ? 'Contacts' : 'Properties'}
        subtitle={
          isContacts
            ? 'CRM contacts (Clients, Agents, Solicitors) — separate from portal login accounts.'
            : 'Unique properties linked across survey jobs and quotes.'
        }
        breadcrumb={['Admin', isContacts ? 'Contacts' : 'Properties']}
        showDate={false}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {selectedIds.length >= 2 && (
              <button
                type="button"
                onClick={() => {
                  setKeeperId(String(selectedIds[0]));
                  setMergeOpen(true);
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs font-bold hover:bg-amber-100 shadow-2xs cursor-pointer"
              >
                <GitMerge className="w-3.5 h-3.5" /> Merge Selected ({selectedIds.length})
              </button>
            )}
            <button
              type="button"
              onClick={() => setCreateOpen(true)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-white border border-slate-200 text-[#0B1F4D] text-xs font-bold hover:bg-slate-50 shadow-2xs cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5 text-[#2563EB]" /> Add {isContacts ? 'Contact' : 'Property'}
            </button>
          </div>
        }
      />

      {/* Search */}
      <div className="relative max-w-md">
        <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
        <input
          type="text"
          value={search}
          onChange={(e) => {
            setPage(1);
            setSearch(e.target.value);
          }}
          placeholder={isContacts ? 'Search name, email, phone...' : 'Search address, town, postcode, UPRN...'}
          className="w-full pl-9 pr-3 py-2 text-sm border border-slate-200 rounded-xl bg-white"
        />
      </div>

      {/* Table */}
      <div className="bg-white rounded-2xl border border-slate-200 overflow-x-auto">
        <table className="w-full text-left text-xs border-collapse">
          <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase font-bold">
            <tr>
              <th className="py-3 px-4 w-10">Sel</th>
              <th className="py-3 px-4">{isContacts ? 'Name' : 'Address'}</th>
              <th className="py-3 px-4">{isContacts ? 'Email' : 'Town / Postcode'}</th>
              {isContacts && <th className="py-3 px-4">Phone</th>}
              <th className="py-3 px-4">{isContacts ? 'Type / Company' : 'UPRN'}</th>
              <th className="py-3 px-4 text-right">Linked Jobs</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {loading ? (
              <tr>
                <td colSpan={isContacts ? 6 : 5} className="py-8 text-center text-slate-400">
                  Loading...
                </td>
              </tr>
            ) : items.length === 0 ? (
              <tr>
                <td colSpan={isContacts ? 6 : 5} className="py-8 text-center text-slate-400">
                  No records found.
                </td>
              </tr>
            ) : (
              items.map((item) => (
                <tr
                  key={item.id}
                  onClick={() => openDetail(item.id)}
                  className="hover:bg-slate-50 cursor-pointer"
                >
                  <td className="py-3 px-4" onClick={(e) => e.stopPropagation()}>
                    <input
                      type="checkbox"
                      checked={selectedIds.includes(item.id)}
                      onChange={() => toggleSelect(item.id)}
                    />
                  </td>
                  <td className="py-3 px-4 font-bold text-[#0B1F4D]">
                    {isContacts ? item.name : item.addressLine1}
                  </td>
                  <td className="py-3 px-4 text-slate-600">
                    {isContacts
                      ? item.email || '—'
                      : [item.town, item.postcode].filter(Boolean).join(', ')}
                  </td>
                  {isContacts && (
                    <td className="py-3 px-4 text-slate-700 font-medium whitespace-nowrap">
                      {item.phone || '—'}
                    </td>
                  )}
                  <td className="py-3 px-4 text-slate-600">
                    {isContacts ? (
                      <span>
                        {item.type}
                        {item.company ? ` (${item.company.name})` : ''}
                      </span>
                    ) : (
                      item.uprn || '—'
                    )}
                  </td>
                  <td className="py-3 px-4 text-right font-bold text-[#2563EB]">
                    {isContacts
                      ? (item._count?.primaryJobs || 0) + (item._count?.agentJobs || 0)
                      : item._count?.jobs || 0}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Pagination */}
      <div className="flex items-center justify-between text-xs text-slate-500">
        <span>Total: {total}</span>
        <div className="flex gap-2">
          <button
            type="button"
            disabled={page <= 1}
            onClick={() => setPage((p) => p - 1)}
            className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white disabled:opacity-50 cursor-pointer"
          >
            Prev
          </button>
          <span className="py-1.5 px-2 font-bold">Page {page}</span>
          <button
            type="button"
            disabled={page * 20 >= total}
            onClick={() => setPage((p) => p + 1)}
            className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white disabled:opacity-50 cursor-pointer"
          >
            Next
          </button>
        </div>
      </div>

      {/* Detail Drawer / Modal */}
      {detail && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-2xl w-full p-6 space-y-4 max-h-[85vh] overflow-y-auto">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-lg font-extrabold text-[#0B1F4D]">
                  {isContacts ? detail.name : `${detail.addressLine1}, ${detail.postcode}`}
                </h2>
                {isContacts && (detail.email || detail.phone) && (
                  <p className="text-xs text-slate-500 mt-0.5">
                    {[detail.email, detail.phone].filter(Boolean).join(' • ')}
                  </p>
                )}
              </div>
              <button type="button" onClick={() => setDetail(null)} className="p-1 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-bold uppercase text-slate-400">Linked Survey Jobs &amp; Customers</h3>
                {isContacts && (detail.email || detail.primaryJobs?.[0]) && (
                  <button
                    type="button"
                    onClick={() => {
                      const params = new URLSearchParams();
                      if (detail.email) params.set('email', detail.email);
                      if (detail.primaryJobs?.[0]?.id) params.set('jobId', String(detail.primaryJobs[0].id));
                      if (detail.primaryJobs?.[0]?.leadId) params.set('leadId', String(detail.primaryJobs[0].leadId));
                      setDetail(null);
                      navigate(`/admin/client-file?${params.toString()}`);
                    }}
                    className="px-3 py-1 rounded-lg bg-[#0B1F4D] text-white text-[11px] font-bold hover:bg-[#162E6E] cursor-pointer"
                  >
                    Open Full Client File
                  </button>
                )}
              </div>
              {(isContacts ? detail.primaryJobs : detail.jobs)?.length ? (
                (isContacts ? detail.primaryJobs : detail.jobs).map((j) => (
                  <div
                    key={j.id}
                    className="w-full p-3 rounded-xl border border-slate-200 hover:bg-blue-50/40 flex justify-between items-center gap-3 flex-wrap"
                  >
                    <button
                      type="button"
                      onClick={() => {
                        const params = new URLSearchParams();
                        if (j.id) params.set('jobId', String(j.id));
                        if (j.leadId) params.set('leadId', String(j.leadId));
                        if (j.clientEmail || detail.email) params.set('email', j.clientEmail || detail.email);
                        if (!params.toString()) {
                          navigate(`/admin/jobs/${j.id}`);
                          return;
                        }
                        setDetail(null);
                        navigate(`/admin/client-file?${params.toString()}`);
                      }}
                      className="text-left flex-1 min-w-0 cursor-pointer"
                    >
                      <div className="font-mono font-bold text-xs text-[#2563EB]">{j.reference}</div>
                      <div className="text-xs text-slate-600 truncate">
                        {j.clientName ? `${j.clientName} • ` : ''}
                        {j.propertyAddress} ({j.postcode})
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={() => navigate(`/admin/jobs/${j.id}`)}
                      className="text-[11px] font-bold px-2.5 py-1 rounded-lg border border-slate-200 text-[#0B1F4D] hover:bg-slate-100 cursor-pointer"
                    >
                      Job File ({j.stage})
                    </button>
                  </div>
                ))
              ) : (
                <p className="text-xs text-slate-400">No customer linked.</p>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Create Modal */}
      {createOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4">
          <form onSubmit={handleCreate} className="bg-white rounded-2xl max-w-md w-full p-6 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-extrabold text-[#0B1F4D]">
                Add {isContacts ? 'Contact' : 'Property'}
              </h2>
              <button type="button" onClick={() => setCreateOpen(false)} className="cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            {isContacts ? (
              <>
                <input
                  type="text"
                  placeholder="Full Name *"
                  value={form.name}
                  onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                  className="w-full px-3 py-2 text-sm border rounded-xl"
                  required
                />
                <input
                  type="email"
                  placeholder="Email"
                  value={form.email}
                  onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
                  className="w-full px-3 py-2 text-sm border rounded-xl"
                />
                <input
                  type="tel"
                  placeholder="Phone"
                  value={form.phone}
                  onChange={(e) => setForm((f) => ({ ...f, phone: e.target.value }))}
                  className="w-full px-3 py-2 text-sm border rounded-xl"
                />
                <select
                  value={form.type}
                  onChange={(e) => setForm((f) => ({ ...f, type: e.target.value }))}
                  className="w-full px-3 py-2 text-sm border rounded-xl"
                >
                  <option value="CLIENT">CLIENT</option>
                  <option value="AGENT">AGENT</option>
                  <option value="SOLICITOR">SOLICITOR</option>
                  <option value="OTHER">OTHER</option>
                </select>
              </>
            ) : (
              <>
                <input
                  type="text"
                  placeholder="Address Line 1 *"
                  value={form.addressLine1}
                  onChange={(e) => setForm((f) => ({ ...f, addressLine1: e.target.value }))}
                  className="w-full px-3 py-2 text-sm border rounded-xl"
                  required
                />
                <input
                  type="text"
                  placeholder="Town"
                  value={form.town}
                  onChange={(e) => setForm((f) => ({ ...f, town: e.target.value }))}
                  className="w-full px-3 py-2 text-sm border rounded-xl"
                />
                <input
                  type="text"
                  placeholder="Postcode *"
                  value={form.postcode}
                  onChange={(e) => setForm((f) => ({ ...f, postcode: e.target.value }))}
                  className="w-full px-3 py-2 text-sm border rounded-xl"
                  required
                />
                <input
                  type="text"
                  placeholder="UPRN (optional)"
                  value={form.uprn}
                  onChange={(e) => setForm((f) => ({ ...f, uprn: e.target.value }))}
                  className="w-full px-3 py-2 text-sm border rounded-xl"
                />
              </>
            )}
            <button
              type="submit"
              className="w-full py-2.5 rounded-xl bg-[#0B1F4D] text-white text-xs font-bold cursor-pointer"
            >
              Save
            </button>
          </form>
        </div>
      )}

      {/* Merge Modal */}
      {mergeOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4">
          <form onSubmit={handleMerge} className="bg-white rounded-2xl max-w-md w-full p-6 space-y-4">
            <h2 className="text-base font-extrabold text-[#0B1F4D]">Merge Duplicate Records</h2>
            <p className="text-xs text-slate-600">
              Select the primary keeper record. All linked jobs and quotes will move to the keeper.
            </p>
            <select
              value={keeperId}
              onChange={(e) => setKeeperId(e.target.value)}
              className="w-full px-3 py-2 text-sm border rounded-xl"
            >
              {items
                .filter((i) => selectedIds.includes(i.id))
                .map((i) => (
                  <option key={i.id} value={i.id}>
                    #{i.id} — {isContacts ? i.name : `${i.addressLine1} (${i.postcode})`}
                  </option>
                ))}
            </select>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setMergeOpen(false)}
                className="px-4 py-2 rounded-xl border text-xs font-bold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-xl bg-amber-600 text-white text-xs font-bold cursor-pointer"
              >
                Confirm Merge
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
