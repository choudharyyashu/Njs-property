import React, { useEffect, useState } from 'react';
import { Mail, RefreshCw, Send } from 'lucide-react';
import { adminSettingsApi } from '../../api/adminApi';
import { useToast } from '../ToastContext';

export function EmailLogsPanel() {
  const { addToast } = useToast();
  const [logs, setLogs] = useState([]);
  const [templates, setTemplates] = useState([]);
  const [statusFilter, setStatusFilter] = useState('');
  const [loading, setLoading] = useState(true);

  const loadData = async () => {
    setLoading(true);
    try {
      const [logsRes, tplRes] = await Promise.all([
        adminSettingsApi.getEmailLogs(statusFilter || undefined),
        adminSettingsApi.getEmailTemplates(),
      ]);
      setLogs(logsRes?.data?.data?.logs || []);
      setTemplates(tplRes?.data?.data?.templates || []);
    } catch {
      addToast({ type: 'error', title: 'Error', message: 'Failed to load email logs.' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [statusFilter]);

  const handleResend = async (id) => {
    try {
      const res = await adminSettingsApi.resendEmailLog(id);
      const sent = res?.data?.data?.sent;
      addToast({
        type: sent ? 'success' : 'error',
        title: sent ? 'Resent' : 'Failed',
        message: sent ? 'Email resent successfully.' : 'Email provider rejected resend.',
      });
      loadData();
    } catch {
      addToast({ type: 'error', title: 'Error', message: 'Resend failed.' });
    }
  };

  const handleTestSend = async (eventKey) => {
    try {
      const res = await adminSettingsApi.testSendEmailTemplate({ eventKey });
      addToast({
        type: 'info',
        title: 'Test Dispatch',
        message: `${eventKey}: ${res?.data?.data?.success ? 'Sent' : res?.data?.data?.error || 'Logged'}`,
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
          <p className="text-xs text-slate-500">Inspect delivery status, resend failures, or test-send real templates.</p>
        </div>
        <div className="flex items-center gap-2">
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-3 py-1.5 border border-slate-300 rounded text-xs"
          >
            <option value="">All Statuses</option>
            <option value="FAILED">Failed Only</option>
            <option value="SENT">Sent Only</option>
          </select>
          <button type="button" onClick={loadData} className="p-2 bg-slate-100 hover:bg-slate-200 rounded">
            <RefreshCw size={14} />
          </button>
        </div>
      </div>

      {loading ? (
        <p className="text-sm text-slate-500">Loading email logs...</p>
      ) : logs.length === 0 ? (
        <p className="text-xs text-slate-500">No email logs matching filter.</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 text-slate-600">
                <th className="py-2 pr-3">Event</th>
                <th className="py-2 pr-3">Recipient</th>
                <th className="py-2 pr-3">Status</th>
                <th className="py-2 pr-3">Error / Provider ID</th>
                <th className="py-2 text-right">Action</th>
              </tr>
            </thead>
            <tbody>
              {logs.slice(0, 20).map((l) => (
                <tr key={l.id} className="border-b border-slate-100">
                  <td className="py-2 pr-3 font-medium">{l.templateKey}</td>
                  <td className="py-2 pr-3">{l.recipientEmail}</td>
                  <td className="py-2 pr-3">
                    <span className={`px-2 py-0.5 rounded-full font-medium ${l.status === 'SENT' ? 'bg-emerald-100 text-emerald-800' : 'bg-red-100 text-red-800'}`}>
                      {l.status}
                    </span>
                  </td>
                  <td className="py-2 pr-3 text-slate-500">{l.errorMessage || l.providerId || '—'}</td>
                  <td className="py-2 text-right">
                    {l.status === 'FAILED' && (
                      <button
                        type="button"
                        onClick={() => handleResend(l.id)}
                        className="px-2.5 py-1 bg-slate-800 text-white rounded hover:bg-slate-900"
                      >
                        Resend
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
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
                  className="inline-flex items-center gap-1 px-2.5 py-1 bg-white border border-slate-300 rounded hover:bg-slate-100"
                >
                  <Send size={12} /> Test
                </button>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
