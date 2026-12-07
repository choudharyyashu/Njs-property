import React, { useEffect, useState } from 'react';
import { Newspaper, RefreshCw, Plus } from 'lucide-react';
import { api } from '../../api/apiClient';
import { useToast } from '../ToastContext';

export function PropertyPulsePanel() {
  const { addToast } = useToast();
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [ingesting, setIngesting] = useState(false);

  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('ADVICE');
  const [author, setAuthor] = useState('NJS Property Group');
  const [body, setBody] = useState('');
  const [publishing, setPublishing] = useState(false);

  const loadItems = async () => {
    setLoading(true);
    try {
      const res = await api.get('/property-pulse');
      setItems(res?.data?.data || res?.data || []);
    } catch {
      setItems([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadItems();
  }, []);

  const handleIngest = async () => {
    setIngesting(true);
    try {
      const res = await api.post('/property-pulse/ingest');
      const d = res?.data?.data || {};
      addToast({ type: 'success', title: 'Feeds Refreshed', message: `Inserted ${d.inserted || 0}, skipped ${d.skipped || 0}.` });
      loadItems();
    } catch {
      addToast({ type: 'error', title: 'Ingest Failed', message: 'Could not refresh feeds right now.' });
    } finally {
      setIngesting(false);
    }
  };

  const handleToggleStatus = async (item) => {
    const nextStatus = item.status === 'APPROVED' ? 'HIDDEN' : 'APPROVED';
    try {
      await api.patch(`/property-pulse/${item.id}/status`, { status: nextStatus });
      setItems((prev) => prev.map((x) => (x.id === item.id ? { ...x, status: nextStatus } : x)));
    } catch {
      addToast({ type: 'error', title: 'Update Failed', message: 'Could not update item status.' });
    }
  };

  const handlePublishCommentary = async (e) => {
    e.preventDefault();
    if (!title.trim() || !body.trim()) return;
    setPublishing(true);
    try {
      await api.post('/property-pulse/commentary', { title, category, author, body });
      addToast({ type: 'success', title: 'Commentary Published', message: 'NJS Commentary is now live on /property-pulse.' });
      setTitle('');
      setBody('');
      loadItems();
    } catch {
      addToast({ type: 'error', title: 'Publish Failed', message: 'Could not publish commentary.' });
    } finally {
      setPublishing(false);
    }
  };

  return (
    <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-base font-bold text-[#0B1F4D] flex items-center gap-2">
            <Newspaper className="w-4 h-4 text-emerald-600" />
            Property Pulse Curation &amp; NJS Commentary
          </h3>
          <p className="text-xs text-slate-500">Approve/hide ingested headlines or publish original NJS Commentary.</p>
        </div>
        <button
          type="button"
          onClick={handleIngest}
          disabled={ingesting}
          className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-900 text-white text-xs font-bold hover:bg-slate-800 disabled:opacity-60"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${ingesting ? 'animate-spin' : ''}`} />
          <span>{ingesting ? 'Refreshing...' : 'Refresh Approved Feeds'}</span>
        </button>
      </div>

      {/* Original NJS Commentary Form */}
      <form onSubmit={handlePublishCommentary} className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
        <div className="text-xs font-bold text-slate-800">Write Original NJS Commentary</div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <input
            type="text"
            placeholder="Headline title"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="sm:col-span-2 px-3 py-2 rounded-lg border border-slate-300 text-sm"
            required
          />
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className="px-3 py-2 rounded-lg border border-slate-300 text-sm"
          >
            <option value="ADVICE">Buying Advice</option>
            <option value="MARKET">Market &amp; HPI</option>
            <option value="REGULATIONS">Building Regulations</option>
            <option value="ENERGY">Energy Efficiency</option>
          </select>
        </div>
        <input
          type="text"
          placeholder="Author name"
          value={author}
          onChange={(e) => setAuthor(e.target.value)}
          className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
        />
        <textarea
          rows={3}
          placeholder="Write commentary..."
          value={body}
          onChange={(e) => setBody(e.target.value)}
          className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
          required
        />
        <button
          type="submit"
          disabled={publishing}
          className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 text-white text-xs font-bold hover:bg-emerald-700 disabled:opacity-60"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>{publishing ? 'Publishing...' : 'Publish NJS Commentary'}</span>
        </button>
      </form>

      {/* Existing Items */}
      <div className="space-y-2 max-h-72 overflow-y-auto">
        {loading ? (
          <p className="text-xs text-slate-500">Loading items...</p>
        ) : items.length === 0 ? (
          <p className="text-xs text-slate-500">No items ingested yet.</p>
        ) : (
          items.map((item) => (
            <div key={item.id} className="flex items-center justify-between gap-3 p-3 rounded-xl border border-slate-200 text-xs">
              <div className="min-w-0">
                <div className="font-bold text-slate-900 truncate">{item.title}</div>
                <div className="text-slate-500">
                  {item.kind} &bull; {item.category} &bull; {item.sourceName}
                </div>
              </div>
              <button
                type="button"
                onClick={() => handleToggleStatus(item)}
                className={`shrink-0 px-3 py-1 rounded-lg font-bold ${
                  item.status === 'APPROVED'
                    ? 'bg-emerald-100 text-emerald-800'
                    : 'bg-slate-200 text-slate-700'
                }`}
              >
                {item.status}
              </button>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
