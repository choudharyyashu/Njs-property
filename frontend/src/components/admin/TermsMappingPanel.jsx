import React, { useState, useEffect, useRef } from 'react';
import {
  FileText,
  Save,
  RefreshCw,
  Eye,
  Download,
  CheckCircle2,
  AlertTriangle,
  Link2,
  Pencil,
} from 'lucide-react';
import apiClient, { downloadProtectedFile } from '../../api/apiClient';
import { useAuth } from '../../auth/AuthContext';
import { useToast } from '../ToastContext';
import { Modal } from '../common/Modal';

export const TermsMappingPanel = () => {
  const { user } = useAuth();
  const { addToast } = useToast();
  const isOwner = user?.adminLevel === 'OWNER' || !user?.adminLevel;
  const mappingSectionRef = useRef(null);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [approvingId, setApprovingId] = useState(null);
  const [templates, setTemplates] = useState([]);
  const [serviceGroups, setServiceGroups] = useState([]);
  const [serviceMapping, setServiceMapping] = useState({});
  const [templateVersions, setTemplateVersions] = useState({});

  const [previewModal, setPreviewModal] = useState({
    open: false,
    loading: false,
    title: '',
    data: null,
  });
  const [checklistModal, setChecklistModal] = useState({
    open: false,
    templateId: null,
    title: '',
    items: [],
  });
  const [editModal, setEditModal] = useState({ open: false, templateId: null, title: '', contentText: '', saving: false });
  const editTextareaRef = useRef(null);

  const loadConfig = async () => {
    setLoading(true);
    try {
      const res = await apiClient.get('/terms-and-documents/templates');
      const data = res?.templates ? res : res?.data?.data || res?.data || {};
      const list = data.templates || [];
      setTemplates(list);
      setServiceGroups(data.serviceGroups || []);
      setServiceMapping(data.serviceMapping || data.proposedMapping || {});
      const verMap = {};
      for (const t of list) {
        verMap[t.templateId] = {
          templateVersion: t.version,
          effectiveFrom: t.effectiveFrom || '2026-11-01',
        };
      }
      setTemplateVersions(verMap);
    } catch (err) {
      console.warn('Failed to load terms mapping:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadConfig();
  }, []);

  const handleSave = async () => {
    setSaving(true);
    try {
      await apiClient.patch('/terms-and-documents/config', {
        serviceMapping,
        templateVersions,
      });
      addToast({
        type: 'success',
        title: 'Terms Mapping & Versions Saved',
        message: 'Service-to-template mapping and template versions updated. Previously signed terms remain unchanged.',
      });
      await loadConfig();
    } catch (err) {
      addToast({
        type: 'error',
        title: 'Save Failed',
        message: err?.message || 'Could not update terms mapping (OWNER permission required).',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleApprove = async (templateId, title, checklist = null) => {
    setApprovingId(templateId);
    try {
      await apiClient.post(`/terms-and-documents/templates/${templateId}/approve`, checklist ? { checklist } : {});
      addToast({
        type: 'success',
        title: 'Template Approved',
        message: `"${title}" is now APPROVED and can be sent to customers.`,
      });
      setChecklistModal({ open: false, templateId: null, title: '', items: [] });
      await loadConfig();
    } catch (err) {
      addToast({
        type: 'error',
        title: 'Approval Failed',
        message: err?.message || 'Only an OWNER can approve terms templates.',
      });
    } finally {
      setApprovingId(null);
    }
  };

  const openApproveFlow = (tpl) => {
    if (tpl.hasInternalChecklist && Array.isArray(tpl.approvalChecklist) && tpl.approvalChecklist.length > 0) {
      setChecklistModal({
        open: true,
        templateId: tpl.templateId,
        title: tpl.title,
        items: tpl.approvalChecklist.map((i) => ({ ...i })),
      });
      return;
    }
    handleApprove(tpl.templateId, tpl.title);
  };

  const handlePreview = async (tpl) => {
    setPreviewModal({ open: true, loading: true, title: tpl.title, data: null });
    try {
      const res = await apiClient.post('/terms-and-documents/preview', {
        templateId: tpl.templateId,
      });
      const data = res?.renderedContent !== undefined ? res : res?.data || res;
      setPreviewModal({ open: true, loading: false, title: tpl.title, data });
    } catch (err) {
      setPreviewModal({ open: false, loading: false, title: '', data: null });
      addToast({
        type: 'error',
        title: 'Preview Failed',
        message: err?.message || 'Unable to render terms preview.',
      });
    }
  };

  const handleDownloadOriginal = async (tpl) => {
    try {
      await downloadProtectedFile(
        `/terms-and-documents/templates/${tpl.templateId}/download`,
        tpl.sourceFileName || `${tpl.templateId}.docx`
      );
    } catch (err) {
      addToast({
        type: 'error',
        title: 'Download Failed',
        message: err?.message || 'Original source file could not be downloaded.',
      });
    }
  };

  if (loading) {
    return (
      <div className="bg-white p-6 rounded-3xl border border-slate-200/90 shadow-xs text-xs text-slate-500 flex items-center gap-2">
        <RefreshCw className="w-4 h-4 animate-spin" />
        <span>Loading Terms of Engagement templates &amp; mapping...</span>
      </div>
    );
  }

  return (
    <div className="bg-white p-6 rounded-3xl border border-slate-200/90 shadow-xs space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-blue-50 text-[#0B1F4D] flex items-center justify-center shrink-0">
            <FileText className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-base font-bold text-[#0B1F4D]">
              Terms of Engagement — Service Mapping &amp; Versioning ({templates.length})
            </h3>
            <p className="text-xs text-slate-500">
              Imported verbatim from client source documents. New imports start as DRAFT; OWNER approval is required before sending to customers.
            </p>
          </div>
        </div>
        {isOwner && (
          <button
            type="button"
            onClick={handleSave}
            disabled={saving}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#0B1F4D] hover:bg-[#162E6E] disabled:opacity-60 text-white text-xs font-bold cursor-pointer self-start shrink-0"
          >
            <Save className="w-4 h-4" />
            <span>{saving ? 'Saving...' : 'Save Service Mapping'}</span>
          </button>
        )}
      </div>

      {/* Service-to-Template Mapping */}
      <div ref={mappingSectionRef} className="space-y-2">
        <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">
          Service-to-Template Mapping
        </h4>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          {serviceGroups.map((g) => (
            <div key={g.key} className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200/80 space-y-1.5">
              <label className="block text-xs font-bold text-[#0B1F4D]">{g.label}</label>
              <select
                disabled={!isOwner}
                value={serviceMapping[g.key] || ''}
                onChange={(e) => setServiceMapping((p) => ({ ...p, [g.key]: e.target.value }))}
                className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs text-slate-900 disabled:opacity-60"
              >
                {templates.map((t) => (
                  <option key={t.templateId} value={t.templateId}>
                    {t.title} ({t.status || 'DRAFT'})
                  </option>
                ))}
              </select>
            </div>
          ))}
        </div>
      </div>

      {/* Imported Templates List (Full Names, Status, Actions) */}
      <div className="pt-2 space-y-3">
        <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">
          Imported Terms Templates
        </h4>
        {templates.length === 0 ? (
          <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 text-xs text-slate-500">
            No terms templates imported yet.
          </div>
        ) : (
          <div className="space-y-3">
            {templates.map((t) => {
              const isApproved = t.status === 'APPROVED';
              return (
                <div
                  key={t.templateId}
                  className="p-4 rounded-2xl border border-slate-200 bg-slate-50/40 space-y-3"
                >
                  <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-3">
                    <div className="space-y-1 min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-extrabold text-[#0B1F4D]">
                          {t.title}
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                            isApproved
                              ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                              : 'bg-amber-50 text-amber-800 border-amber-200'
                          }`}
                        >
                          {t.status || 'DRAFT'}
                        </span>
                        <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 text-[10px] font-mono font-bold">
                          v{t.versionNumber || 1} ({t.version})
                        </span>
                      </div>

                      <div className="text-[11px] text-slate-600 flex flex-wrap gap-x-4 gap-y-1">
                        <span>
                          Source: <code className="font-mono text-slate-800">{t.sourceFileName || t.sourceDoc}</code>
                        </span>
                        <span>
                          Effective: <strong className="text-slate-800">{t.effectiveFrom || '—'}</strong>
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5 pt-1">
                        <span className="text-[11px] text-slate-500 font-semibold">Mapped services:</span>
                        {t.mappedServices?.length > 0 ? (
                          t.mappedServices.map((s) => (
                            <span
                              key={s.key}
                              className="px-2 py-0.5 rounded-md bg-blue-50 border border-blue-200 text-[#0B1F4D] text-[10px] font-bold"
                            >
                              {s.label}
                            </span>
                          ))
                        ) : (
                          <span className="text-[11px] text-slate-400">None mapped</span>
                        )}
                      </div>

                      {t.missingFields?.length > 0 && (
                        <div className="mt-2 p-2.5 rounded-xl bg-amber-50 border border-amber-200 text-[11px] text-amber-900 flex items-start gap-2">
                          <AlertTriangle className="w-3.5 h-3.5 text-amber-600 shrink-0 mt-0.5" />
                          <div>
                            <strong>Missing fields:</strong> {t.missingFields.join(', ')}
                          </div>
                        </div>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <div className="flex items-center gap-1.5">
                        <input
                          type="text"
                          aria-label={`Version for ${t.templateId}`}
                          disabled={!isOwner}
                          value={templateVersions[t.templateId]?.templateVersion || t.version}
                          onChange={(e) =>
                            setTemplateVersions((p) => ({
                              ...p,
                              [t.templateId]: {
                                ...(p[t.templateId] || {}),
                                templateVersion: e.target.value,
                                effectiveFrom: p[t.templateId]?.effectiveFrom || t.effectiveFrom || '2026-11-01',
                              },
                            }))
                          }
                          className="w-20 px-2 py-1.5 border border-slate-200 bg-white rounded-lg font-mono text-xs disabled:opacity-60"
                        />
                        <input
                          type="date"
                          aria-label={`Effective date for ${t.templateId}`}
                          disabled={!isOwner}
                          value={templateVersions[t.templateId]?.effectiveFrom || t.effectiveFrom || '2026-11-01'}
                          onChange={(e) =>
                            setTemplateVersions((p) => ({
                              ...p,
                              [t.templateId]: {
                                ...(p[t.templateId] || {}),
                                templateVersion: p[t.templateId]?.templateVersion || t.version,
                                effectiveFrom: e.target.value,
                              },
                            }))
                          }
                          className="px-2 py-1.5 border border-slate-200 bg-white rounded-lg text-xs disabled:opacity-60"
                        />
                      </div>

                      <button
                        type="button"
                        onClick={() => handlePreview(t)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white border border-slate-200 hover:bg-slate-50 text-xs font-bold text-[#0B1F4D] cursor-pointer"
                      >
                        <Eye className="w-3.5 h-3.5 text-[#2563EB]" /> Preview
                      </button>

                      {isOwner && (
                        <button
                          type="button"
                          onClick={() =>
                            setEditModal({
                              open: true,
                              templateId: t.templateId,
                              title: t.title,
                              contentText: t.contentText || '',
                              saving: false,
                            })
                          }
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white border border-slate-200 hover:bg-blue-50 text-xs font-bold text-[#0B1F4D] cursor-pointer"
                        >
                          <Pencil className="w-3.5 h-3.5 text-[#2563EB]" /> Edit Text
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => handleDownloadOriginal(t)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white border border-slate-200 hover:bg-slate-50 text-xs font-bold text-[#0B1F4D] cursor-pointer"
                      >
                        <Download className="w-3.5 h-3.5 text-[#2563EB]" /> Original
                      </button>

                      <button
                        type="button"
                        onClick={() => mappingSectionRef.current?.scrollIntoView({ behavior: 'smooth' })}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white border border-slate-200 hover:bg-slate-50 text-xs font-bold text-[#0B1F4D] cursor-pointer"
                      >
                        <Link2 className="w-3.5 h-3.5 text-[#2563EB]" /> Set Mapping
                      </button>

                      {isOwner && !isApproved && !t.archived && (
                        <button
                          type="button"
                          disabled={approvingId === t.templateId}
                          onClick={() => openApproveFlow(t)}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white text-xs font-bold cursor-pointer"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          {approvingId === t.templateId ? 'Approving...' : 'Approve'}
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {checklistModal.open && (
        <Modal
          isOpen={checklistModal.open}
          onClose={() => setChecklistModal({ open: false, templateId: null, title: '', items: [] })}
          title={`OWNER Review Checklist — ${checklistModal.title}`}
        >
          <div className="space-y-3 text-xs">
            <p className="text-slate-600">
              Complete every review item below (recorded with your name and timestamp) before approving this contract pack for customer issue:
            </p>
            <div className="space-y-2">
              {checklistModal.items.map((item, idx) => (
                <label
                  key={item.key}
                  className="flex items-center gap-2.5 p-2.5 rounded-xl border border-slate-200 bg-slate-50 cursor-pointer"
                >
                  <input
                    type="checkbox"
                    checked={Boolean(item.checked)}
                    onChange={(e) => {
                      const checked = e.target.checked;
                      setChecklistModal((prev) => {
                        const next = [...prev.items];
                        next[idx] = {
                          ...next[idx],
                          checked,
                          checkedByName: checked ? (user?.name || user?.email || 'Owner') : null,
                          checkedAt: checked ? new Date().toISOString() : null,
                        };
                        return { ...prev, items: next };
                      });
                    }}
                  />
                  <span className="font-semibold text-slate-800">{item.label}</span>
                </label>
              ))}
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setChecklistModal({ open: false, templateId: null, title: '', items: [] })}
                className="px-3 py-1.5 rounded-lg border border-slate-200 text-slate-700 font-semibold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={approvingId === checklistModal.templateId || !checklistModal.items.every((i) => i.checked)}
                onClick={() => handleApprove(checklistModal.templateId, checklistModal.title, checklistModal.items)}
                className="px-3.5 py-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 disabled:opacity-50 text-white font-bold cursor-pointer"
              >
                Confirm &amp; Approve
              </button>
            </div>
          </div>
        </Modal>
      )}

      {previewModal.open && (
        <Modal
          isOpen={previewModal.open}
          onClose={() => setPreviewModal({ open: false, loading: false, title: '', data: null })}
          title={`Preview: ${previewModal.title}`}
          maxWidth="max-w-3xl"
        >
          {previewModal.loading ? (
            <div className="p-8 text-center text-xs text-slate-500">Rendering sample preview...</div>
          ) : (
            <div className="space-y-4">
              {previewModal.data?.missingFields?.length > 0 && (
                <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900">
                  <strong>Missing fields:</strong> {previewModal.data.missingFields.join(', ')}
                </div>
              )}
              <div className="max-h-[60vh] overflow-y-auto p-4 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-800 whitespace-pre-wrap leading-relaxed font-sans">
                {previewModal.data?.renderedContent || 'No content available.'}
              </div>
            </div>
          )}
        </Modal>
      )}

      {editModal.open && (
        <Modal
          isOpen={editModal.open}
          onClose={() => !editModal.saving && setEditModal({ open: false, templateId: null, title: '', contentText: '', saving: false })}
          title={`Edit Terms Template: ${editModal.title}`}
          maxWidth="max-w-4xl"
        >
          <div className="space-y-3 text-xs">
            <div className="p-2.5 rounded-xl bg-blue-50 border border-blue-200 text-[#0B1F4D] flex flex-wrap items-center gap-1.5">
              <span className="font-bold mr-1">Insert Merge Tag:</span>
              {[
                ['Client Name', '[[t|0|p:1|id:customer_name]]'],
                ['Additional Client', '[[t|0|p:1|id:second_customer_name]]'],
                ['Correspondence Address', '[[t|0|p:1|id:correspondence_address]]'],
                ['Client Phone', '[[t|0|p:1|id:customer_number]]'],
                ['Client Email', '[[t|0|p:1|id:customer_email]]'],
                ['Property Address', '[[t|1|p:1|id:property_address]]'],
                ['Survey Type', '[[t|1|p:1|id:survey_type]]'],
                ['Total Fee', '[[t|1|p:1|id:total_quote]]'],
                ['Purchase Price', '[[t|1|p:1|id:purchase_price]]'],
                ['Property Link', '[[t|1|p:1|id:property_link]]'],
                ['Access / Agent', '[[t|1|p:1|id:access_details]]'],
                ['Concerns', '[[t|1|p:1|id:survey_purpose]]'],
                ['Signature (Client 1)', '[[s|1|p:1|id:signature_1]]'],
                ['Signature (Additional Client)', '[[s|2|p:1|id:signature_2]]'],
                ['Date (Client 1)', '[[d|1|p:1|id:date_1]]'],
                ['Date (Additional Client)', '[[d|2|p:1|id:date_2]]'],
              ].map(([label, tag]) => (
                <button
                  key={label}
                  type="button"
                  onClick={() => {
                    const el = editTextareaRef.current;
                    if (!el) {
                      setEditModal((p) => ({ ...p, contentText: `${p.contentText}${tag}` }));
                      return;
                    }
                    const start = el.selectionStart ?? editModal.contentText.length;
                    const end = el.selectionEnd ?? editModal.contentText.length;
                    const nextText = `${editModal.contentText.slice(0, start)}${tag}${editModal.contentText.slice(end)}`;
                    setEditModal((p) => ({ ...p, contentText: nextText }));
                  }}
                  className="px-2 py-0.5 rounded-md bg-white border border-blue-200 hover:bg-blue-100 font-semibold text-[11px] cursor-pointer"
                >
                  + {label}
                </button>
              ))}
            </div>
            <textarea
              ref={editTextareaRef}
              rows={18}
              value={editModal.contentText}
              onChange={(e) => setEditModal((p) => ({ ...p, contentText: e.target.value }))}
              className="w-full p-3 rounded-xl border border-slate-300 bg-white text-xs text-slate-900 font-mono leading-relaxed focus:outline-none focus:ring-2 focus:ring-[#0B1F4D]"
            />
            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                disabled={editModal.saving}
                onClick={() => setEditModal({ open: false, templateId: null, title: '', contentText: '', saving: false })}
                className="px-3.5 py-2 rounded-xl border border-slate-200 text-slate-700 font-bold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={editModal.saving || !editModal.contentText.trim()}
                onClick={async () => {
                  setEditModal((p) => ({ ...p, saving: true }));
                  try {
                    await apiClient.patch(`/terms-and-documents/templates/${editModal.templateId}/content`, {
                      contentText: editModal.contentText,
                      title: editModal.title,
                    });
                    addToast({
                      type: 'success',
                      title: 'Template Saved & Approved',
                      message: `"${editModal.title}" updated in database. New Terms will use this exact wording.`,
                    });
                    setEditModal({ open: false, templateId: null, title: '', contentText: '', saving: false });
                    await fetchTemplates();
                  } catch (err) {
                    addToast({
                      type: 'error',
                      title: 'Save Failed',
                      message: err?.message || 'Could not save template changes.',
                    });
                    setEditModal((p) => ({ ...p, saving: false }));
                  }
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#0B1F4D] hover:bg-blue-900 text-white font-black cursor-pointer disabled:opacity-50"
              >
                <Save className="w-3.5 h-3.5" />
                <span>{editModal.saving ? 'Saving...' : 'Save & Approve Template'}</span>
              </button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
};
