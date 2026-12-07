import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  Mail,
  Paperclip,
  Save,
  Send,
  Upload,
  Eye,
  Download,
  Trash2,
  RefreshCw,
  AlertTriangle,
  X,
  Sliders,
} from 'lucide-react';
import { api, downloadProtectedFile, getApiBaseUrl, getAuthToken } from '../../api/apiClient';
import { useAuth } from '../../auth/AuthContext';
import { useToast } from '../ToastContext';

export const StageEmailTemplatesPanel = () => {
  const { user } = useAuth();
  const { addToast } = useToast();
  const isOwner = user?.adminLevel === 'OWNER' || !user?.adminLevel;

  const [templates, setTemplates] = useState([]);
  const [serviceSpecs, setServiceSpecs] = useState([]);
  const [serviceMapping, setServiceMapping] = useState({});
  const [savingMapping, setSavingMapping] = useState(false);
  const [attachments, setAttachments] = useState([]);
  const [selectedSlug, setSelectedSlug] = useState('valuation');
  const [pdfFile, setPdfFile] = useState(null);
  const [savingKey, setSavingKey] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [previewState, setPreviewState] = useState(null);
  const [previewLoading, setPreviewLoading] = useState(false);
  const replaceInputRef = useRef(null);
  const [replaceTargetId, setReplaceTargetId] = useState(null);

  const loadData = useCallback(async () => {
    try {
      const [tRes, aRes] = await Promise.all([
        api.get('/settings/stage-templates'),
        api.get('/settings/stage-attachments'),
      ]);
      const tData = tRes?.data || tRes;
      setTemplates(tData?.templates || []);
      setServiceSpecs(tData?.serviceSpecs || []);
      setServiceMapping(tData?.serviceMapping || {});
      setAttachments(aRes?.services || aRes?.data?.services || []);
    } catch {
      // ignore if not loaded
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleSave = async (tpl) => {
    setSavingKey(tpl.stageKey);
    try {
      await api.patch(`/settings/stage-templates/${tpl.stageKey}`, {
        subject: tpl.subject,
        bodyHtml: tpl.bodyHtml,
        enabled: tpl.enabled,
      });
      addToast({ type: 'success', title: 'Template Saved', message: `Saved ${tpl.name}` });
    } catch (err) {
      addToast({ type: 'error', title: 'Error', message: err?.message || 'Failed to save template' });
    } finally {
      setSavingKey(null);
    }
  };

  const handleTestSend = async (stageKey) => {
    try {
      const res = await api.post(`/settings/stage-templates/${stageKey}/test-send`, {
        serviceSlug: selectedSlug,
      });
      const data = res?.data || res;
      const isWelcome = stageKey.startsWith('STAGE_1_WELCOME');
      const attNote = isWelcome
        ? data.attachmentsCount > 0
          ? ` with ${data.attachmentsCount} PDF(s): ${data.attachedFilenames.join(', ')}`
          : ' (no attachment)'
        : '';
      addToast({
        type: 'success',
        title: 'Test Email Processed',
        message: `Prepared for ${data.to}: "${data.subject}"${attNote}`,
      });
    } catch (err) {
      addToast({
        type: 'error',
        title: 'Error',
        message: err?.message || 'Test-send blocked (check template variables)',
      });
    }
  };

  const handlePreviewTemplate = async (tpl, accountStatus = 'PENDING') => {
    setPreviewLoading(true);
    try {
      const res = await api.post(`/settings/stage-templates/${tpl.stageKey}/preview`, {
        subject: tpl.subject,
        bodyHtml: tpl.bodyHtml,
        accountStatus,
      });
      const data = res?.data || res;
      setPreviewState({
        tpl,
        accountStatus,
        subject: data.subject,
        html: data.html,
        missingAttachment: Boolean(data.missingAttachment),
        subjectAssumed: Boolean(data.subjectAssumed),
        attachedFilenames: data.attachedFilenames || [],
      });
    } catch (err) {
      addToast({
        type: 'error',
        title: 'Preview Failed',
        message: err?.message || 'Could not render template preview',
      });
    } finally {
      setPreviewLoading(false);
    }
  };

  const handleSaveMapping = async () => {
    setSavingMapping(true);
    try {
      const res = await api.put('/settings/stage-templates/mapping', { mapping: serviceMapping });
      const data = res?.data || res;
      if (data?.serviceMapping) setServiceMapping(data.serviceMapping);
      addToast({ type: 'success', title: 'Mapping Saved', message: 'Service welcome email mapping updated.' });
    } catch (err) {
      addToast({ type: 'error', title: 'Save Failed', message: err?.message || 'Could not update mapping' });
    } finally {
      setSavingMapping(false);
    }
  };

  const handleUploadAttachment = async (e) => {
    e.preventDefault();
    if (!pdfFile) return;
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append('file', pdfFile);
      await api.post(`/settings/stage-attachments/${selectedSlug}`, fd);
      setPdfFile(null);
      addToast({ type: 'success', title: 'Attachment Uploaded', message: `Uploaded PDF to ${selectedSlug}` });
      await loadData();
    } catch (err) {
      addToast({ type: 'error', title: 'Upload Failed', message: err?.message || 'Attachment upload failed' });
    } finally {
      setUploading(false);
    }
  };

  const handlePreviewFile = async (fileId) => {
    try {
      const token = getAuthToken();
      const url = `${getApiBaseUrl()}/settings/stage-attachments/file/${fileId}/download?inline=1`;
      const resp = await fetch(url, {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
      if (!resp.ok) throw new Error('Unable to preview attachment');
      const blob = await resp.blob();
      const objUrl = URL.createObjectURL(blob);
      window.open(objUrl, '_blank', 'noopener,noreferrer');
    } catch (err) {
      addToast({ type: 'error', title: 'Preview Failed', message: err?.message || 'Could not preview PDF' });
    }
  };

  const handleDownloadFile = async (file) => {
    try {
      await downloadProtectedFile(
        `/settings/stage-attachments/file/${file.id}/download`,
        file.originalName || 'attachment.pdf'
      );
    } catch (err) {
      addToast({ type: 'error', title: 'Download Failed', message: err?.message || 'Could not download PDF' });
    }
  };

  const handleReplaceFileSelected = async (e) => {
    const file = e.target.files?.[0];
    if (!file || !replaceTargetId) return;
    try {
      const fd = new FormData();
      fd.append('file', file);
      const token = getAuthToken();
      const resp = await fetch(`${getApiBaseUrl()}/settings/stage-attachments/file/${replaceTargetId}`, {
        method: 'PUT',
        headers: token ? { Authorization: `Bearer ${token}` } : {},
        body: fd,
      });
      if (!resp.ok) {
        const errData = await resp.json().catch(() => ({}));
        throw new Error(errData?.message || 'Replace failed');
      }
      addToast({ type: 'success', title: 'Replaced', message: 'Attachment PDF replaced.' });
      await loadData();
    } catch (err) {
      addToast({ type: 'error', title: 'Replace Failed', message: err?.message || 'Could not replace PDF' });
    } finally {
      setReplaceTargetId(null);
      e.target.value = '';
    }
  };

  const handleDeleteFile = async (file) => {
    try {
      await api.delete(`/settings/stage-attachments/file/${file.id}`);
      addToast({ type: 'success', title: 'Deleted', message: `Removed ${file.originalName}` });
      await loadData();
    } catch (err) {
      addToast({ type: 'error', title: 'Delete Failed', message: err?.message || 'Could not delete PDF' });
    }
  };

  return (
    <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-6">
      <div className="flex items-center gap-2">
        <Mail className="w-5 h-5 text-[#2563EB]" />
        <div>
          <h3 className="text-base font-extrabold text-[#0B1F4D]">
            Two-Stage Enquiry &amp; Quote Email Templates
          </h3>
          <p className="text-xs text-slate-500">
            Variables: <code>{'{{customerFirstName}}'}</code>, <code>{'{{propertyAddress}}'}</code>,{' '}
            <code>{'{{phoneMain}}'}</code>, <code>{'{{activationBlock}}'}</code>, <code>{'{{sampleReportSentence}}'}</code>,{' '}
            <code>{'{{loginToBookButton}}'}</code>. Unresolved variables block sending.
          </p>
        </div>
      </div>

      {/* Service -> Welcome Template Mapping (editable) */}
      {Object.keys(serviceMapping).length > 0 && (
        <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="text-xs font-bold text-[#0B1F4D] flex items-center gap-1.5">
                <Sliders className="w-4 h-4 text-[#2563EB]" /> Service-to-Welcome-Template Mapping
              </div>
              <p className="text-[11px] text-slate-500 mt-0.5">
                Services set to &quot;No template approved&quot; do not auto-send a welcome email and instead create an Admin task.
              </p>
            </div>
            {isOwner && (
              <button
                type="button"
                disabled={savingMapping}
                onClick={handleSaveMapping}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0B1F4D] text-white text-xs font-bold cursor-pointer disabled:opacity-50"
              >
                <Save className="w-3.5 h-3.5" /> {savingMapping ? 'Saving...' : 'Save Mapping'}
              </button>
            )}
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 text-xs">
            {Object.entries(serviceMapping).map(([serviceKey, targetSlug]) => (
              <div key={serviceKey} className="p-2.5 rounded-lg bg-white border border-slate-200 space-y-1">
                <div className="font-semibold text-[#0B1F4D] capitalize">{serviceKey.replace(/-/g, ' ')}</div>
                <select
                  disabled={!isOwner}
                  value={targetSlug || ''}
                  onChange={(e) =>
                    setServiceMapping((prev) => ({
                      ...prev,
                      [serviceKey]: e.target.value || null,
                    }))
                  }
                  className="w-full px-2 py-1.5 text-xs border rounded-md bg-white"
                >
                  <option value="">No template approved for this service</option>
                  {serviceSpecs.map((sp) => (
                    <option key={sp.slug} value={sp.slug}>
                      {sp.name.replace(/^Stage 1 Welcome — /, '')} ({sp.slug})
                    </option>
                  ))}
                </select>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="space-y-4">
        {templates.map((tpl) => {
          const spec = serviceSpecs.find((s) => s.stageKey === tpl.stageKey);
          return (
          <div key={tpl.stageKey} className="p-4 rounded-xl border border-slate-200 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-bold text-sm text-[#0B1F4D]">{tpl.name}</span>
                {spec?.subjectAssumed && (
                  <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 text-[10px] font-bold">
                    Assumed subject (not in PDF)
                  </span>
                )}
              </div>
              <label className="inline-flex items-center gap-1.5 text-xs font-semibold">
                <input
                  type="checkbox"
                  checked={tpl.enabled}
                  onChange={(e) =>
                    setTemplates((prev) =>
                      prev.map((x) => (x.stageKey === tpl.stageKey ? { ...x, enabled: e.target.checked } : x))
                    )
                  }
                />
                Enabled
              </label>
            </div>
            <input
              type="text"
              value={tpl.subject}
              onChange={(e) =>
                setTemplates((prev) =>
                  prev.map((x) => (x.stageKey === tpl.stageKey ? { ...x, subject: e.target.value } : x))
                )
              }
              className="w-full px-3 py-2 text-xs border rounded-lg"
            />
            <textarea
              rows={4}
              value={tpl.bodyHtml}
              onChange={(e) =>
                setTemplates((prev) =>
                  prev.map((x) => (x.stageKey === tpl.stageKey ? { ...x, bodyHtml: e.target.value } : x))
                )
              }
              className="w-full px-3 py-2 text-xs font-mono border rounded-lg"
            />
            <div className="flex flex-wrap items-center gap-2">
              {isOwner && (
                <button
                  type="button"
                  disabled={savingKey === tpl.stageKey}
                  onClick={() => handleSave(tpl)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0B1F4D] text-white text-xs font-bold cursor-pointer"
                >
                  <Save className="w-3.5 h-3.5" /> Save
                </button>
              )}
              <button
                type="button"
                disabled={previewLoading}
                onClick={() => handlePreviewTemplate(tpl, 'PENDING')}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-bold text-[#0B1F4D] cursor-pointer"
              >
                <Eye className="w-3.5 h-3.5 text-[#2563EB]" /> Preview
              </button>
              <button
                type="button"
                onClick={() => handleTestSend(tpl.stageKey)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-bold text-[#0B1F4D] cursor-pointer"
              >
                <Send className="w-3.5 h-3.5" /> Send test to me
              </button>
            </div>
          </div>
          );
        })}
      </div>

      {/* Hidden input for replacing a PDF */}
      <input
        ref={replaceInputRef}
        type="file"
        accept="application/pdf"
        className="hidden"
        onChange={handleReplaceFileSelected}
      />

      {/* Per-Service Stage 1 PDF Attachments */}
      <form onSubmit={handleUploadAttachment} className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <div className="text-xs font-bold text-[#0B1F4D] flex items-center gap-1.5">
              <Paperclip className="w-4 h-4 text-[#2563EB]" /> Stage 1 Welcome Email PDF Attachments (by Survey Type)
            </div>
            <p className="text-[11px] text-slate-500 mt-0.5">
              Upload one or more PDFs per category (max 10 MB each, stored in protected storage). Terms documents are never attached here.
            </p>
          </div>
        </div>

        {isOwner && (
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={selectedSlug}
              onChange={(e) => setSelectedSlug(e.target.value)}
              className="px-3 py-1.5 text-xs border rounded-lg bg-white"
            >
              {attachments.map((c) => (
                <option key={c.slug} value={c.slug}>
                  {c.label} ({c.slug})
                </option>
              ))}
            </select>
            <input
              type="file"
              accept="application/pdf"
              onChange={(e) => setPdfFile(e.target.files?.[0] || null)}
              className="text-xs"
            />
            <button
              type="submit"
              disabled={uploading || !pdfFile}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#2563EB] disabled:opacity-50 text-white text-xs font-bold cursor-pointer"
            >
              <Upload className="w-3.5 h-3.5" /> {uploading ? 'Uploading...' : 'Upload PDF'}
            </button>
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
          {attachments.map((s) => (
            <div key={s.slug} className="p-3.5 rounded-xl bg-white border border-slate-200 space-y-2.5">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="font-bold text-[#0B1F4D]">{s.label || s.slug}</div>
                  <div className="text-[11px] text-slate-500">
                    Category: <code className="font-mono">{s.slug}</code> • Maps: {s.mappedSurveyTypes}
                  </div>
                </div>
              </div>

              {!s.files || s.files.length === 0 ? (
                s.warning ? (
                  <div className="p-2.5 rounded-lg bg-amber-50 border border-amber-200 text-[11px] text-amber-900 flex items-center gap-1.5">
                    <AlertTriangle className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                    <span>{s.warning}</span>
                  </div>
                ) : (
                  <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200 text-[11px] text-slate-600">
                    No sample PDF attachment is sent for this service.
                  </div>
                )
              ) : (
                <div className="divide-y divide-slate-100 border border-slate-200 rounded-lg">
                  {s.files.map((f) => (
                    <div key={f.id} className="p-2 flex flex-wrap items-center justify-between gap-2">
                      <div className="min-w-0">
                        <div className="font-semibold text-slate-800 truncate">{f.originalName}</div>
                        <div className="text-[10px] text-slate-500">
                          {(Number(f.sizeBytes || 0) / 1024).toFixed(1)} KB •{' '}
                          {f.createdAt ? new Date(f.createdAt).toLocaleDateString('en-GB') : ''}
                        </div>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => handlePreviewFile(f.id)}
                          title="Preview PDF"
                          className="p-1.5 rounded-md border border-slate-200 hover:bg-slate-50 text-slate-700 cursor-pointer"
                        >
                          <Eye className="w-3.5 h-3.5 text-[#2563EB]" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDownloadFile(f)}
                          title="Download PDF"
                          className="p-1.5 rounded-md border border-slate-200 hover:bg-slate-50 text-slate-700 cursor-pointer"
                        >
                          <Download className="w-3.5 h-3.5 text-[#2563EB]" />
                        </button>
                        {isOwner && (
                          <>
                            <button
                              type="button"
                              onClick={() => {
                                setReplaceTargetId(f.id);
                                replaceInputRef.current?.click();
                              }}
                              title="Replace PDF"
                              className="p-1.5 rounded-md border border-slate-200 hover:bg-slate-50 text-slate-700 cursor-pointer"
                            >
                              <RefreshCw className="w-3.5 h-3.5 text-amber-600" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteFile(f)}
                              title="Delete PDF"
                              className="p-1.5 rounded-md border border-rose-200 hover:bg-rose-50 text-rose-600 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>
      </form>

      {/* Rendered Email Preview Modal */}
      {previewState && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-3xl max-h-[90vh] flex flex-col overflow-hidden">
            <div className="p-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="text-xs font-bold text-slate-500 uppercase">Email Preview</div>
                <div className="text-sm font-extrabold text-[#0B1F4D]">{previewState.subject}</div>
                <div className="text-[11px] text-slate-500 mt-0.5">
                  Attachments:{' '}
                  {previewState.attachedFilenames.length > 0
                    ? previewState.attachedFilenames.join(', ')
                    : previewState.missingAttachment
                    ? 'None uploaded (sample report sentence omitted)'
                    : 'None'}
                </div>
              </div>
              <div className="flex items-center gap-2">
                {previewState.tpl.stageKey.startsWith('STAGE_1_WELCOME') && (
                  <div className="inline-flex rounded-lg border border-slate-200 overflow-hidden text-xs">
                    <button
                      type="button"
                      onClick={() => handlePreviewTemplate(previewState.tpl, 'PENDING')}
                      className={`px-2.5 py-1 font-semibold cursor-pointer ${
                        previewState.accountStatus === 'PENDING' ? 'bg-[#0B1F4D] text-white' : 'bg-white text-slate-600'
                      }`}
                    >
                      New User (Activate + Login)
                    </button>
                    <button
                      type="button"
                      onClick={() => handlePreviewTemplate(previewState.tpl, 'ACTIVE')}
                      className={`px-2.5 py-1 font-semibold cursor-pointer ${
                        previewState.accountStatus === 'ACTIVE' ? 'bg-[#0B1F4D] text-white' : 'bg-white text-slate-600'
                      }`}
                    >
                      Active User (Login Only)
                    </button>
                  </div>
                )}
                <button
                  type="button"
                  onClick={() => setPreviewState(null)}
                  className="p-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
            <iframe
              title="Email Template Preview"
              srcDoc={previewState.html}
              className="w-full flex-1 min-h-[520px] border-0 bg-slate-50"
            />
          </div>
        </div>
      )}
    </div>
  );
};
