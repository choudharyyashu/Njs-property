import React, { useState, useEffect } from 'react';
import { X, UploadCloud, FileText, Send, CheckCircle2, AlertCircle, Eye } from 'lucide-react';
import { useToast } from '../ToastContext';
import { adminReportsAndAnalyticsApi } from '../../api/adminApi';

export const UploadSendReportModal = ({ isOpen, onClose, job, onSent }) => {
  const { addToast } = useToast();
  const [selectedFile, setSelectedFile] = useState(null);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [objectUrl, setObjectUrl] = useState('');
  const [previewLoading, setPreviewLoading] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    if (isOpen) {
      setSelectedFile(null);
      setPreviewOpen(false);
      setErrorMsg('');
      setIsSubmitting(false);
    }
  }, [isOpen, job?.id]);

  useEffect(() => {
    if (!selectedFile) {
      setObjectUrl('');
      return undefined;
    }
    const url = URL.createObjectURL(selectedFile);
    setObjectUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [selectedFile]);

  const latestSurveyorDoc = Array.isArray(job?.documents)
    ? job.documents.find((d) => {
        const docType = String(d?.type || d?.docType || '').toUpperCase();
        const fileName = String(d?.fileName || d?.name || d?.originalName || '').toLowerCase();
        const isReport = docType.includes('REPORT') || fileName.endsWith('.pdf');
        return isReport && Boolean(d?.fileUrl || d?.url || d?.filePath || d?.documentUrl || d?.id);
      })
    : null;
  const latestReportVersion = Array.isArray(job?.reportVersions)
    ? job.reportVersions.find((v) => v?.fileUrl || v?.pdfUrl || v?.reportUrl || v?.documentUrl || v?.url || v?.filePath)
    : null;
  const effectiveReportUrl =
    job?.reportPdfUrl ||
    latestReportVersion?.fileUrl ||
    latestReportVersion?.pdfUrl ||
    latestReportVersion?.reportUrl ||
    latestReportVersion?.documentUrl ||
    latestReportVersion?.url ||
    latestReportVersion?.filePath ||
    latestSurveyorDoc?.fileUrl ||
    latestSurveyorDoc?.url ||
    latestSurveyorDoc?.filePath ||
    latestSurveyorDoc?.documentUrl ||
    (latestSurveyorDoc?.id ? `/api/v1/documents/${latestSurveyorDoc.id}/download` : '') ||
    '';
  const hasExistingPdf = Boolean(effectiveReportUrl);
  const canSend = Boolean(selectedFile || hasExistingPdf);

  useEffect(() => {
    if (!isOpen || !previewOpen || selectedFile || !effectiveReportUrl) {
      if (!selectedFile) setObjectUrl('');
      return undefined;
    }
    if (!effectiveReportUrl.startsWith('/api/')) {
      setObjectUrl(effectiveReportUrl);
      return undefined;
    }
    let active = true;
    let createdUrl = '';
    setPreviewLoading(true);
    const token = localStorage.getItem('property_group_auth_token') || '';
    fetch(effectiveReportUrl, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
      credentials: 'include',
    })
      .then((res) => {
        if (!res.ok) throw new Error('Unable to load PDF preview');
        return res.blob();
      })
      .then((blob) => {
        if (!active) return;
        createdUrl = URL.createObjectURL(blob);
        setObjectUrl(createdUrl);
      })
      .catch(() => {
        if (active) setErrorMsg('Unable to load PDF preview. Please try again.');
      })
      .finally(() => {
        if (active) setPreviewLoading(false);
      });
    return () => {
      active = false;
      if (createdUrl) URL.revokeObjectURL(createdUrl);
    };
  }, [isOpen, previewOpen, effectiveReportUrl]);

  if (!isOpen || !job) return null;

  const jobId = job.dbId || job.id;
  const jobRef = job.reference || job.jobNo || `JOB-${jobId}`;
  const clientName = job.clientName || job.customer || job.customerName || 'Client';
  const clientEmail = job.clientEmail || job.customerEmail || '';
  const propertyAddress = job.propertyAddress || job.property || 'Subject Property';

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    setErrorMsg('');
    if (!file) {
      setSelectedFile(null);
      return;
    }
    if (file.type !== 'application/pdf' && !file.name.toLowerCase().endsWith('.pdf')) {
      setErrorMsg('Please select a valid PDF file (.pdf).');
      setSelectedFile(null);
      return;
    }
    setSelectedFile(file);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (isSubmitting) return;

    if (!canSend) {
      setErrorMsg('Please upload a PDF report file before sending to the client.');
      return;
    }

    setIsSubmitting(true);
    setErrorMsg('');

    try {
      let payload;
      if (selectedFile) {
        payload = new FormData();
        payload.append('file', selectedFile);
      } else {
        payload = { reportPdfUrl: effectiveReportUrl };
      }
      const res = await adminReportsAndAnalyticsApi.uploadAndSendReport(jobId, payload);
      const data = res?.data || res;

      if (data?.emailSent) {
        addToast({
          type: 'success',
          title: 'Report Sent to Client',
          message: `${data?.pdfAttached ? 'PDF attached and emailed' : 'Report link emailed'} to ${clientEmail || clientName}.`,
        });
        if (onSent) onSent(data);
        onClose();
      } else {
        const failMsg = 'Failed to send report email. The job remains at Stage 5. Please retry.';
        setErrorMsg(failMsg);
        addToast({
          type: 'error',
          title: 'Email Delivery Failed',
          message: failMsg,
        });
      }
    } catch (err) {
      const msg = err?.response?.data?.message || err?.message || 'Failed to upload and send report PDF.';
      setErrorMsg(msg);
      addToast({
        type: 'error',
        title: 'Report Dispatch Failed',
        message: msg,
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-3xl shadow-2xl border border-slate-200 w-full max-w-lg overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="bg-[#0B1F4D] px-6 py-4 flex items-center justify-between text-white">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-emerald-500/20 border border-emerald-400/30 flex items-center justify-center">
              <FileText className="w-4 h-4 text-emerald-300" />
            </div>
            <div>
              <h3 className="text-sm font-black tracking-tight">Preview &amp; Send Report</h3>
              <p className="text-[11px] text-slate-300 font-medium">{jobRef} • {propertyAddress}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-white/10 text-slate-300 hover:text-white transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <div className="bg-slate-50 border border-slate-200 rounded-2xl p-3.5 text-xs space-y-1">
            <div className="flex justify-between gap-2">
              <span className="text-slate-500 font-medium">Recipient:</span>
              <span className="font-bold text-slate-900 text-right">{clientName}</span>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-slate-500 font-medium">Email:</span>
              <span className="font-semibold text-[#0B1F4D] text-right">{clientEmail || 'No email on record'}</span>
            </div>
            {hasExistingPdf ? (
              <div className="flex items-center justify-between gap-2 pt-1 border-t border-slate-200/80 mt-1">
                <span className="text-emerald-700 font-semibold flex items-center gap-1">
                  <CheckCircle2 className="w-3.5 h-3.5" /> Final Report PDF ready
                </span>
              </div>
            ) : (
              <div className="flex items-center gap-2 pt-1 border-t border-slate-200/80 mt-1 text-amber-700 font-semibold">
                <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                <span>No report PDF attached yet — upload a PDF below to send.</span>
              </div>
            )}
          </div>

          <div className="border border-dashed border-slate-300 rounded-2xl p-3.5 bg-slate-50/70">
            <label className="block text-xs font-bold text-[#0B1F4D] mb-1.5">
              {hasExistingPdf ? 'Replace / Upload Final Report PDF (Optional)' : 'Upload Final Report PDF *'}
            </label>
            <label className="flex items-center gap-2 px-3 py-2 rounded-xl bg-white border border-slate-200 hover:border-blue-400 text-xs text-slate-700 cursor-pointer">
              <UploadCloud className="w-4 h-4 text-[#2563EB] shrink-0" />
              <span className="truncate font-medium">
                {selectedFile ? selectedFile.name : 'Choose PDF report file (.pdf)'}
              </span>
              <input
                type="file"
                accept="application/pdf,.pdf"
                onChange={handleFileChange}
                className="hidden"
              />
            </label>
          </div>

          {errorMsg && (
            <div className="flex items-start gap-2 p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-semibold">
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}

          {previewOpen && (selectedFile || effectiveReportUrl) && (
            <div className="border border-slate-200 rounded-2xl overflow-hidden bg-slate-100">
              <div className="px-3 py-1.5 bg-slate-200/70 flex items-center justify-between text-[11px] font-bold text-slate-700">
                <span>Report PDF Preview</span>
                {objectUrl && (
                  <a
                    href={objectUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-[#2563EB] hover:underline"
                  >
                    Open in new tab
                  </a>
                )}
              </div>
              {previewLoading ? (
                <div className="w-full h-64 bg-white flex items-center justify-center text-xs text-slate-500">
                  Loading PDF preview...
                </div>
              ) : objectUrl ? (
                <iframe
                  title="Survey Report PDF Preview"
                  src={objectUrl}
                  className="w-full h-64 bg-white"
                />
              ) : null}
            </div>
          )}

          <div className="flex items-center justify-between gap-2.5 pt-2 flex-wrap">
            <div>
              {(selectedFile || hasExistingPdf) && (
                <button
                  type="button"
                  onClick={() => setPreviewOpen((prev) => !prev)}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-xs font-bold text-[#0B1F4D] cursor-pointer"
                >
                  <Eye className="w-3.5 h-3.5 text-[#2563EB]" />
                  <span>{previewOpen ? 'Hide Preview' : 'Preview Report'}</span>
                </button>
              )}
            </div>
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={onClose}
                disabled={isSubmitting}
                className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-bold text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isSubmitting || !canSend}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs font-black shadow-sm cursor-pointer"
              >
                <Send className="w-3.5 h-3.5" />
                <span>{isSubmitting ? 'Sending Report...' : 'Send Report'}</span>
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};
