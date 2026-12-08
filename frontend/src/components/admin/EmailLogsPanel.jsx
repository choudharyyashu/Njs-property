import React, { useEffect, useState, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { ExternalLink, Eye, Mail, RefreshCw, Send, X } from 'lucide-react';
import { adminDashboardApi, adminSettingsApi } from '../../api/adminApi';
import { useToast } from '../ToastContext';
import {
  EMAIL_STATUS_OPTIONS,
  getEmailStatusBadge,
  sanitizeEmailPreviewHtml,
  formatLondonEmailDateTime,
  buildClientFileUrl,
} from '../../utils/sentEmailUtils';

export function EmailLogsPanel() {
  const navigate = useNavigate();
  const { addToast } = useToast();
  const [logs, setLogs] = useState([]);
  const [templates, setTemplates] = useState([]);
  const [statusFilter, setStatusFilter] = useState('');
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [viewingLog, setViewingLog] = useState(null);
  const [resendingId, setResendingId] = useState(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [logsRes, tplRes] = await Promise.all([
        adminDashboardApi.getSentLog({
          range: 'all',
          ...(statusFilter ? { status: statusFilter } : {}),
          page,
          pageSize: 20,
        }),
        adminSettingsApi.getEmailTemplates(),
      ]);

      const logPayload = logsRes?.data?.data || logsRes?.data || logsRes || {};
      const nextLogs = logPayload.items || logPayload.logs || [];
      setLogs(nextLogs);
      setTotal(logPayload.total ?? nextLogs.length);
      setTotalPages(Math.max(1, logPayload.totalPages ?? 1));

      const tplPayload = tplRes?.data?.data || tplRes?.data || tplRes || {};
      setTemplates(tplPayload.templates || []);
    } catch {
      addToast({ type: 'error', title: 'Error', message: 'Failed to load email logs.' });
    } finally {
      setLoading(false);
    }
  }, [statusFilter, page, addToast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleResend = async (id) => {
    setResendingId(id);
    try {
      const res = await adminSettingsApi.resendEmailLog(id);
      const payload = res?.data?.data || res?.data || res || {};
      const sent = Boolean(payload?.sent);
      addToast({
        type: sent ? 'success' : 'error',
        title: sent ? 'Resent' : 'Failed',
        message: sent ? 'Email resent successfully.' : payload?.log?.errorMessage || 'Email provider rejected resend.',
      });
      if (sent && viewingLog?.id === id) {
        setViewingLog((prev) =>
          prev ? { ...prev, status: 'Sent', rawStatus: 'SENT', errorMessage: null, sentAt: new Date().toISOString() } : prev
        );
      }
      loadData();
    } catch (err) {
      addToast({ type: 'error', title: 'Error', message: err?.message || 'Resend failed.' });
    } finally {
      setResendingId(null);
    }
  };

  const handleTestSend = async (eventKey) => {
    try {
      const res = await adminSettingsApi.testSendEmailTemplate({ eventKey });
      const payload = res?.data?.data || res?.data || res || {};
      addToast({
        type: 'info',
        title: 'Test Dispatch',
        message: `${eventKey}: ${payload?.success ? 'Sent' : payload?.error || 'Logged'}`,
      });
    } catch {
      addToast({ type: 'error', title: 'Error', message: 'Test send failed.' });
    }
  };

  return (
    <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-6 mt-6 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
            <Mail size={18} className="text-emerald-700" />
            Email Delivery Logs &amp; 14-Event Templates
          </h2>
          <p className="text-xs text-slate-500">
            Inspect delivery status, recipient details, full HTML content, resend failures, or test-send templates.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(1);
            }}
            className="px-3 py-1.5 border border-slate-300 rounded text-xs"
          >
            {EMAIL_STATUS_OPTIONS.map((opt) => (
              <option key={opt.value || 'all'} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
          <button type="button" onClick={loadData} className="p-2 bg-slate-100 hover:bg-slate-200 rounded cursor-pointer">
            <RefreshCw size={14} />
          </button>
        </div>
      </div>

      {loading ? (
        <p className="text-sm text-slate-500">Loading email logs...</p>
      ) : logs.length === 0 ? (
        <p className="text-xs text-slate-500">No email logs matching filter.</p>
      ) : (
        <div className="space-y-3">
          <div className="overflow-x-auto">
            <table className="w-full text-[11px] text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 text-slate-600">
                  <th className="py-2 pr-2 whitespace-nowrap">Date (London)</th>
                  <th className="py-2 pr-2">Recipient</th>
                  <th className="py-2 pr-2">Subject &amp; Template</th>
                  <th className="py-2 pr-2">Lead / Ref</th>
                  <th className="py-2 pr-2">Status</th>
                  <th className="py-2 pr-2">Error / Provider</th>
                  <th className="py-2 pl-2 text-right sticky right-0 bg-white shadow-[-6px_0_8px_-6px_rgba(15,23,42,0.12)]">Actions</th>
                </tr>
              </thead>
              <tbody>
                {logs.map((l) => {
                  const badge = getEmailStatusBadge(l.status, l.rawStatus);
                  const isFailed = String(l.rawStatus || l.status || '').toUpperCase() === 'FAILED';
                  const leadUrl = buildClientFileUrl({
                    leadId: l.leadId,
                    email: l.recipientEmail,
                    tab: 'emails',
                  });
                  const displayRef =
                    l.reference &&
                    !l.reference.includes('@') &&
                    !l.reference.startsWith('PORTAL_ACTIVATION:') &&
                    !l.reference.startsWith('GENERAL:')
                      ? l.reference
                      : '—';
                  return (
                    <tr key={l.id} className="border-b border-slate-100 hover:bg-slate-50/70">
                      <td className="py-2 pr-2 whitespace-nowrap text-slate-600">
                        {formatLondonEmailDateTime(l.sentAt)}
                      </td>
                      <td className="py-2 pr-2 max-w-[155px]">
                        <div className="font-semibold text-slate-900 truncate" title={l.customer || ''}>
                          {l.customer || l.recipientEmail}
                        </div>
                        <div className="text-[10px] font-mono text-slate-500 truncate" title={l.recipientEmail || ''}>
                          {l.recipientEmail}
                        </div>
                      </td>
                      <td className="py-2 pr-2 max-w-[185px]">
                        <div className="font-medium text-slate-800 truncate" title={l.subject || ''}>
                          {l.subject || '—'}
                        </div>
                        <div className="text-[10px] font-mono text-slate-500 truncate" title={l.templateKey || ''}>
                          {l.templateKey}
                        </div>
                      </td>
                      <td className="py-2 pr-2 max-w-[140px]">
                        <div className="font-mono text-slate-700 truncate" title={l.reference || ''}>{displayRef}</div>
                        <div className="flex items-center gap-2 mt-0.5">
                          {l.leadId && leadUrl && (
                            <button
                              type="button"
                              onClick={() => navigate(leadUrl)}
                              className="inline-flex items-center gap-0.5 text-[10px] font-bold text-[#0B1F4D] hover:underline cursor-pointer"
                            >
                              Lead #{l.leadId} <ExternalLink size={10} />
                            </button>
                          )}
                          {l.jobId && (
                            <button
                              type="button"
                              onClick={() => navigate(`/admin/jobs/${l.jobId}`)}
                              className="inline-flex items-center gap-0.5 text-[10px] font-bold text-[#2563EB] hover:underline cursor-pointer"
                            >
                              Job #{l.jobId} <ExternalLink size={10} />
                            </button>
                          )}
                        </div>
                      </td>
                      <td className="py-2 pr-2 whitespace-nowrap">
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${badge.className}`}>
                          {badge.label}
                        </span>
                      </td>
                      <td className="py-2 pr-2 text-slate-500 max-w-[120px] truncate" title={l.errorMessage || l.provider || ''}>
                        {l.errorMessage || l.provider || '—'}
                      </td>
                      <td className="py-2 pl-2 text-right whitespace-nowrap sticky right-0 bg-white shadow-[-6px_0_8px_-6px_rgba(15,23,42,0.12)]">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => setViewingLog(l)}
                            className="inline-flex items-center gap-1 px-2 py-1 bg-blue-50 text-[#0B1F4D] border border-blue-200 rounded hover:bg-blue-100 font-semibold cursor-pointer"
                          >
                            <Eye size={12} /> View
                          </button>
                          {isFailed && (
                            <button
                              type="button"
                              disabled={resendingId === l.id}
                              onClick={() => handleResend(l.id)}
                              className="px-2.5 py-1 bg-slate-800 text-white rounded hover:bg-slate-900 disabled:opacity-50 cursor-pointer"
                            >
                              {resendingId === l.id ? 'Sending...' : 'Resend'}
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {totalPages > 1 && (
            <div className="flex items-center justify-between pt-2 border-t border-slate-100 text-xs text-slate-600">
              <span>
                Page {page} of {totalPages} ({total} total)
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="px-2.5 py-1 border border-slate-300 rounded bg-white disabled:opacity-50 cursor-pointer"
                >
                  Prev
                </button>
                <button
                  type="button"
                  disabled={page >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  className="px-2.5 py-1 border border-slate-300 rounded bg-white disabled:opacity-50 cursor-pointer"
                >
                  Next
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {templates.length > 0 && (
        <div>
          <h3 className="text-sm font-semibold text-slate-800 mb-2">Automated Templates ({templates.length})</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
            {templates.map((t) => (
              <div key={t.key} className="flex items-center justify-between p-2.5 bg-slate-50 rounded border border-slate-200 text-xs">
                <div>
                  <div className="font-semibold text-slate-800">{t.name}</div>
                  <div className="text-slate-500">{t.recipientRole} &bull; {t.key}</div>
                </div>
                <button
                  type="button"
                  onClick={() => handleTestSend(t.key)}
                  className="inline-flex items-center gap-1 px-2.5 py-1 bg-white border border-slate-300 rounded hover:bg-slate-100 cursor-pointer"
                >
                  <Send size={12} /> Test
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {viewingLog && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setViewingLog(null)}
        >
          <div
            className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-3xl max-h-[90vh] flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-4 bg-slate-50 border-b border-slate-200 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <h3 className="text-sm font-bold text-[#0B1F4D] truncate">
                  {viewingLog.subject || viewingLog.templateKey || 'Email Preview'}
                </h3>
                <p className="text-xs text-slate-500 truncate">
                  {viewingLog.customer} ({viewingLog.recipientEmail}) &bull; {formatLondonEmailDateTime(viewingLog.sentAt)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setViewingLog(null)}
                className="p-1.5 rounded-lg hover:bg-slate-200 text-slate-500 cursor-pointer"
                aria-label="Close email preview"
              >
                <X size={16} />
              </button>
            </div>

            <div className="p-5 overflow-y-auto space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 p-3.5 rounded-xl bg-slate-50 border border-slate-200 text-xs">
                <div className="min-w-0">
                  <span className="text-[10px] font-bold text-slate-400 uppercase block">Template</span>
                  <span className="font-mono font-semibold text-slate-800 break-all">{viewingLog.templateKey}</span>
                </div>
                <div className="min-w-0">
                  <span className="text-[10px] font-bold text-slate-400 uppercase block">Lead / Reference</span>
                  <span className="font-mono font-bold text-slate-800 break-all block">
                    {viewingLog.reference || '—'}
                    {viewingLog.leadId ? ` (Lead #${viewingLog.leadId})` : ''}
                  </span>
                </div>
                <div className="min-w-0">
                  <span className="text-[10px] font-bold text-slate-400 uppercase block">Status</span>
                  {(() => {
                    const b = getEmailStatusBadge(viewingLog.status, viewingLog.rawStatus);
                    return <span className={`inline-block mt-0.5 px-2 py-0.5 rounded-full text-[10px] font-bold ${b.className}`}>{b.label}</span>;
                  })()}
                </div>
                <div className="min-w-0">
                  <span className="text-[10px] font-bold text-slate-400 uppercase block">Provider</span>
                  <span className="font-mono text-slate-700 break-all">{viewingLog.provider || '—'}</span>
                </div>
              </div>

              {viewingLog.errorMessage && (
                <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-800">
                  <strong>Error / Note:</strong> {viewingLog.errorMessage}
                </div>
              )}

              {viewingLog.htmlBody ? (
                <div className="rounded-xl border border-slate-200 overflow-hidden bg-white">
                  <div className="px-3 py-1.5 bg-slate-50 border-b border-slate-200 text-[11px] font-bold text-slate-500">
                    Email Content Preview
                  </div>
                  <iframe
                    title="Settings email content preview"
                    sandbox=""
                    srcDoc={sanitizeEmailPreviewHtml(viewingLog.htmlBody)}
                    className="w-full h-[360px] bg-white border-0"
                  />
                </div>
              ) : (
                <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-500 text-center">
                  Full email HTML body was not stored for this entry.
                </div>
              )}
            </div>

            <div className="px-5 py-3 bg-slate-50 border-t border-slate-200 flex items-center justify-between gap-2">
              <div>
                {viewingLog.leadId && (
                  <button
                    type="button"
                    onClick={() => {
                      const url = buildClientFileUrl({
                        leadId: viewingLog.leadId,
                        email: viewingLog.recipientEmail,
                        tab: 'emails',
                      });
                      setViewingLog(null);
                      if (url) navigate(url);
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0B1F4D] text-white text-xs font-bold cursor-pointer"
                  >
                    <ExternalLink size={13} /> Open Lead / Client File
                  </button>
                )}
              </div>
              <div className="flex items-center gap-2">
                {String(viewingLog.rawStatus || viewingLog.status || '').toUpperCase() === 'FAILED' && (
                  <button
                    type="button"
                    disabled={resendingId === viewingLog.id}
                    onClick={() => handleResend(viewingLog.id)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 text-white text-xs font-bold cursor-pointer disabled:opacity-50"
                  >
                    <Send size={13} /> {resendingId === viewingLog.id ? 'Resending...' : 'Resend'}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setViewingLog(null)}
                  className="px-3.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-bold text-slate-700 cursor-pointer"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
