import React, { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, ClipboardCheck, FileSpreadsheet, ShieldCheck } from 'lucide-react';
import { api } from '../../api/apiClient';
import { PageHeader } from '../../components/PageHeader';
import { useToast } from '../../components/ToastContext';

export const AdminImportReportPage = () => {
  const { addToast } = useToast();
  const [batches, setBatches] = useState([]);
  const [selectedBatchId, setSelectedBatchId] = useState(null);
  const [reportData, setReportData] = useState(null);
  const [signOffNotes, setSignOffNotes] = useState('');
  const [loading, setLoading] = useState(true);

  const loadBatches = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get('/settings/import-batches');
      const data = res?.data || res;
      const list = data?.batches || [];
      setBatches(list);
      if (list.length > 0 && !selectedBatchId) {
        setSelectedBatchId(list[0].id);
      }
    } catch {
      addToast({ type: 'error', title: 'Error', message: 'Failed to load import batches.' });
    } finally {
      setLoading(false);
    }
  }, [addToast, selectedBatchId]);

  const loadReport = useCallback(async (batchId) => {
    if (!batchId) return;
    try {
      const res = await api.get(`/settings/import-batches/${batchId}/report`);
      setReportData(res?.data || res);
    } catch {
      addToast({ type: 'error', title: 'Error', message: 'Failed to load batch verification report.' });
    }
  }, [addToast]);

  useEffect(() => {
    loadBatches();
  }, [loadBatches]);

  useEffect(() => {
    if (selectedBatchId) loadReport(selectedBatchId);
  }, [selectedBatchId, loadReport]);

  const handleToggleSample = async (externalRef, verified) => {
    if (!selectedBatchId) return;
    try {
      const res = await api.patch(`/settings/import-batches/${selectedBatchId}/sample-verify`, {
        externalRef,
        verified,
      });
      const signOff = res?.data?.signOff || res?.signOff;
      setReportData((prev) => (prev ? { ...prev, signOff } : prev));
    } catch {
      addToast({ type: 'error', title: 'Error', message: 'Could not save sample tick.' });
    }
  };

  const handleAcceptImport = async () => {
    if (!selectedBatchId) return;
    try {
      const res = await api.post(`/settings/import-batches/${selectedBatchId}/accept`, {
        notes: signOffNotes,
      });
      const signOff = res?.data?.signOff || res?.signOff;
      setReportData((prev) => (prev ? { ...prev, signOff } : prev));
      addToast({ type: 'success', title: 'Import Accepted', message: 'Batch sign-off recorded.' });
      await loadBatches();
    } catch (err) {
      addToast({ type: 'error', title: 'Sign-off Failed', message: err?.message || 'Only owner/admin can sign off.' });
    }
  };

  const report = reportData?.report;
  const signOff = reportData?.signOff || { verifiedSamples: {}, accepted: false };

  return (
    <div className="p-4 sm:p-6 max-w-7xl mx-auto space-y-6">
      <PageHeader
        title="SurveyBooker Import Verification Report"
        subtitle="Audit transferred historical records, compare 25 random samples side-by-side, and record final client/admin sign-off."
        breadcrumb={['Admin', 'Import Report']}
      />

      {loading ? (
        <div className="bg-white rounded-2xl border p-8 text-center text-xs text-slate-400">Loading import batches...</div>
      ) : batches.length === 0 ? (
        <div className="bg-white rounded-2xl border p-8 text-center text-xs text-slate-500">
          No SurveyBooker import batches found yet. Place CSV exports in <code>backend/data/import/</code> and run{' '}
          <code>scripts/import_surveybooker.js --inspect</code> / <code>--dry-run</code> first.
        </div>
      ) : (
        <>
          <div className="bg-white rounded-2xl border border-slate-200 p-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-xs">
              <FileSpreadsheet className="w-4 h-4 text-[#2563EB]" />
              <span className="font-bold text-[#0B1F4D]">Import Batch:</span>
              <select
                value={selectedBatchId || ''}
                onChange={(e) => setSelectedBatchId(Number(e.target.value))}
                className="px-3 py-1.5 border rounded-lg text-xs bg-white"
              >
                {batches.map((b) => (
                  <option key={b.id} value={b.id}>
                    #{b.id} — {b.fileName} ({b.insertedCount} inserted, {b.status})
                  </option>
                ))}
              </select>
            </div>
            {signOff.accepted ? (
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-100 text-emerald-800 text-xs font-bold">
                <ShieldCheck className="w-4 h-4" />
                Accepted by {signOff.acceptedBy} ({new Date(signOff.acceptedAt).toLocaleString('en-GB')})
              </span>
            ) : (
              <span className="px-3 py-1 rounded-full bg-amber-100 text-amber-800 text-xs font-bold">
                Pending Sign-Off
              </span>
            )}
          </div>

          {report && (
            <div className="space-y-6">
              {/* Entity Counts */}
              <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-3 text-xs">
                {Object.entries(report.dbCounts || {}).map(([k, v]) => (
                  <div key={k} className="bg-white rounded-xl border border-slate-200 p-3">
                    <div className="text-slate-400 uppercase text-[10px] font-bold">{k}</div>
                    <div className="text-lg font-extrabold text-[#0B1F4D]">{v}</div>
                  </div>
                ))}
                <div className="bg-white rounded-xl border border-slate-200 p-3">
                  <div className="text-slate-400 uppercase text-[10px] font-bold">Needs Review</div>
                  <div className="text-lg font-extrabold text-amber-700">{report.needsReviewCount || 0}</div>
                </div>
              </div>

              {/* 25-Record Spot Check Table */}
              <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-extrabold text-[#0B1F4D] flex items-center gap-2">
                    <ClipboardCheck className="w-4 h-4 text-[#2563EB]" />
                    25-Record Spot Check (CRM Values)
                  </h3>
                  <span className="text-xs text-slate-500">
                    {Object.values(signOff.verifiedSamples || {}).filter(Boolean).length} / {(report.samples || []).length} verified
                  </span>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-xs border-collapse">
                    <thead>
                      <tr className="border-b bg-slate-50 text-left text-slate-600">
                        <th className="p-2">SB ID</th>
                        <th className="p-2">Client</th>
                        <th className="p-2">Address / Postcode</th>
                        <th className="p-2">Service / Fee</th>
                        <th className="p-2">Status / Date</th>
                        <th className="p-2">Verified</th>
                      </tr>
                    </thead>
                    <tbody>
                      {(report.samples || []).map((s) => {
                        const c = s.crmValues || {};
                        const checked = Boolean(signOff.verifiedSamples?.[s.externalRef]);
                        return (
                          <tr key={s.externalRef} className="border-b hover:bg-slate-50/70">
                            <td className="p-2 font-mono font-bold text-[#0B1F4D]">{s.externalRef}</td>
                            <td className="p-2">
                              <div className="font-semibold">{c.name}</div>
                              <div className="text-[11px] text-slate-500">{c.email}</div>
                            </td>
                            <td className="p-2">
                              <div>{c.address}</div>
                              <div className="text-[11px] text-slate-500">{c.postcode}</div>
                            </td>
                            <td className="p-2">
                              <div>{c.service}</div>
                              <div className="font-mono font-bold">£{c.fee}</div>
                            </td>
                            <td className="p-2">
                              <span className="px-2 py-0.5 rounded bg-slate-100 font-bold text-[10px]">{c.status}</span>
                              <div className="text-[11px] text-slate-500 mt-0.5">{c.createdDate}</div>
                            </td>
                            <td className="p-2">
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={(e) => handleToggleSample(s.externalRef, e.target.checked)}
                                className="w-4 h-4 cursor-pointer"
                              />
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                {!signOff.accepted && (
                  <div className="flex flex-wrap items-center gap-3 pt-3 border-t border-slate-100">
                    <input
                      type="text"
                      placeholder="Optional sign-off notes..."
                      value={signOffNotes}
                      onChange={(e) => setSignOffNotes(e.target.value)}
                      className="flex-1 min-w-[220px] px-3 py-2 border rounded-xl text-xs"
                    />
                    <button
                      type="button"
                      onClick={handleAcceptImport}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold cursor-pointer"
                    >
                      <CheckCircle2 className="w-4 h-4" /> Import Accepted (Sign Off)
                    </button>
                  </div>
                )}
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
};
