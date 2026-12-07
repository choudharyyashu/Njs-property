import React, { useEffect, useState } from 'react';
import { Download, CheckCircle2, Clock } from 'lucide-react';
import { crmReportsApi } from '../../api/adminApi';
import { useToast } from '../ToastContext';

export function CrmAnalyticsPanel() {
  const { addToast } = useToast();
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [summary, setSummary] = useState(null);
  const [followUps, setFollowUps] = useState([]);
  const [loading, setLoading] = useState(true);

  const loadAll = async () => {
    setLoading(true);
    try {
      const [sumRes, fuRes] = await Promise.all([
        crmReportsApi.getSummary({ from: from || undefined, to: to || undefined }),
        crmReportsApi.listFollowUps(false),
      ]);
      setSummary(sumRes?.data?.data || sumRes?.data || null);
      setFollowUps(fuRes?.data?.data?.followUps || []);
    } catch {
      addToast({ type: 'error', title: 'Error', message: 'Failed to load CRM analytics.' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, [from, to]);

  const handleExport = async (type) => {
    try {
      const res = await crmReportsApi.exportCsv(type, { from: from || undefined, to: to || undefined });
      const blob = new Blob([res.data], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `njs-report-${type}.csv`;
      a.click();
      URL.revokeObjectURL(url);
    } catch {
      addToast({ type: 'error', title: 'Export Failed', message: 'Unable to download CSV.' });
    }
  };

  const handleCompleteFollowUp = async (id) => {
    try {
      await crmReportsApi.completeFollowUp(id);
      loadAll();
    } catch {
      addToast({ type: 'error', title: 'Error', message: 'Could not mark follow-up done.' });
    }
  };

  return (
    <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-6 mt-6 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-slate-900">CRM Reporting &amp; Follow-Ups Due</h2>
          <p className="text-xs text-slate-500">Live database aggregates — identical to Admin Dashboard KPIs.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <input
            type="date"
            value={from}
            onChange={(e) => setFrom(e.target.value)}
            className="px-2.5 py-1.5 border border-slate-300 rounded text-xs"
          />
          <input
            type="date"
            value={to}
            onChange={(e) => setTo(e.target.value)}
            className="px-2.5 py-1.5 border border-slate-300 rounded text-xs"
          />
          {['revenue', 'funnel', 'sources', 'surveyors', 'complaints'].map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => handleExport(t)}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-slate-100 hover:bg-slate-200 rounded text-xs font-medium capitalize"
            >
              <Download size={13} /> {t} CSV
            </button>
          ))}
        </div>
      </div>

      {loading || !summary ? (
        <p className="text-sm text-slate-500">Loading live analytics...</p>
      ) : (
        <>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-xs">
            <div className="p-3 bg-slate-50 rounded border border-slate-200">
              <div className="text-slate-500">Paid Revenue</div>
              <div className="text-base font-bold text-slate-900">£{summary.totalRevenueFormatted}</div>
            </div>
            <div className="p-3 bg-slate-50 rounded border border-slate-200">
              <div className="text-slate-500">Outstanding ({summary.outstandingCount})</div>
              <div className="text-base font-bold text-amber-700">£{summary.outstandingAmount}</div>
            </div>
            <div className="p-3 bg-slate-50 rounded border border-slate-200">
              <div className="text-slate-500">Quote Conversion</div>
              <div className="text-base font-bold text-emerald-700">{summary.conversionFunnel?.conversionRate}</div>
            </div>
            <div className="p-3 bg-slate-50 rounded border border-slate-200">
              <div className="text-slate-500">Follow-Ups Due</div>
              <div className="text-base font-bold text-slate-900">{summary.dueFollowUpsCount}</div>
            </div>
          </div>

          {followUps.length > 0 && (
            <div>
              <h3 className="text-sm font-semibold text-slate-800 mb-2 flex items-center gap-1.5">
                <Clock size={14} className="text-amber-600" /> Follow-Ups Due ({followUps.length})
              </h3>
              <div className="space-y-2">
                {followUps.map((f) => (
                  <div key={f.id} className="flex items-center justify-between p-2.5 bg-amber-50 border border-amber-200 rounded text-xs">
                    <div>
                      <strong>{f.lead?.reference || f.job?.reference || `#${f.id}`}</strong> — {f.note}
                    </div>
                    <button
                      type="button"
                      onClick={() => handleCompleteFollowUp(f.id)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 bg-emerald-700 text-white rounded"
                    >
                      <CheckCircle2 size={12} /> Done
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
