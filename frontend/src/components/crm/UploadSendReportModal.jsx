import React, { useState, useEffect } from 'react';
import { X, UploadCloud, FileText, Send, CheckCircle2, AlertCircle, Eye } from 'lucide-react';
import { useToast } from '../ToastContext';
import { adminReportsAndAnalyticsApi } from '../../api/adminApi';

export const UploadSendReportModal = ({ isOpen, onClose, job, onSent }) => {
  const { addToast } = useToast();
  const [selectedFile, setSelectedFile] = useState(null);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [objectUrl, setObjectUrl] = useState('');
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

  if (!isOpen || !job) return null;

  const jobId = job.dbId || job.id;
  const jobRef = job.reference || job.jobNo || `JOB-${jobId}`;
  const clientName = job.clientName || job.customer || job.customerName || 'Client';
  const clientEmail = job.clientEmail || job.customerEmail || '';
  const propertyAddress = job.propertyAddress || job.property || 'Subject Property';
  const hasExistingPdf = Boolean(job.reportPdfUrl);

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

    if (!selectedFile && !hasExistingPdf) {
      setErrorMsg('Please select a PDF report file to upload and email.');
      return;
    }

    setIsSubmitting(true);
    setErrorMsg('');

    try {
      const formData = new FormData();
      if (selectedFile) {
        formData.append('file', selectedFile);
      }
      if (job.reportPdfUrl) {
        formData.append('reportPdfUrl', job.reportPdfUrl);
      }

      const res = await adminReportsAndAnalyticsApi.uploadAndSendReport(jobId, formData);
      const data = res?.data || res;

      addToast({
        type: data?.emailSent ? 'success' : 'warning',
        title: data?.emailSent ? 'Report PDF Sent to Client' : 'Report Saved (Email Pending)',
        message: data?.emailSent
          ? `${data?.pdfAttached ? 'PDF attached and emailed' : 'Report link emailed'} to ${clientEmail || clientName}.`
          : data?.emailError || 'Report saved in database, but email delivery is pending.',
      });

      if (onSent) onSent(data);
      onClose();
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
              <h3 className="text-sm font-black tracking-tight">Upload Report &amp; Send PDF</h3>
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
            {hasExistingPdf && (
              <div className="flex items-center justify-between gap-2 pt-1 border-t border-slate-200/80 mt-1">
                <span className="text-emerald-700 font-semibold flex items-center gap-1">
                  <CheckCircle2 className="w-3.5 h-3.5" /> Existing Report PDF on file
                </span>
                <span className="text-[11px] text-slate-500">Upload below to replace</span>
              </div>
            )}
          </div>

          <label className="block border-2 border-dashed border-slate-300 hover:border-emerald-500 rounded-2xl p-5 text-center cursor-pointer transition-colors bg-slate-50/50">
            <input
              type="file"
              accept="application/pdf,.pdf"
              onChange={handleFileChange}
              className="hidden"
            />
            <UploadCloud className="w-8 h-8 text-emerald-600 mx-auto mb-2" />
            {selectedFile ? (
              <div>
                <p className="text-xs font-black text-slate-900">{selectedFile.name}</p>
                <p className="text-[11px] text-emerald-700 font-semibold mt-0.5">
                  {(selectedFile.size / (1024 * 1024)).toFixed(2)} MB • Ready to attach &amp; email
                </p>
              </div>
            ) : (
              <div>
                <p className="text-xs font-bold text-slate-800">
                  Click to choose Survey Report PDF
                </p>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  PDF will be saved to the job, published to customer portal, and attached to the email.
                </p>
              </div>
            )}
          </label>

          {errorMsg && (
            <div className="flex items-start gap-2 p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-semibold">
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}

          {previewOpen && (objectUrl || job.reportPdfUrl) && (
            <div className="border border-slate-200 rounded-2xl overflow-hidden bg-slate-100">
              <div className="px-3 py-1.5 bg-slate-200/70 flex items-center justify-between text-[11px] font-bold text-slate-700">
                <span>Report PDF Preview</span>
                <a
                  href={objectUrl || job.reportPdfUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-[#2563EB] hover:underline"
                >
                  Open in new tab
                </a>
              </div>
              <iframe
                title="Survey Report PDF Preview"
                src={objectUrl || job.reportPdfUrl}
                className="w-full h-64 bg-white"
              />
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
                  <span>{previewOpen ? 'Hide Preview' : 'Preview PDF'}</span>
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
                disabled={isSubmitting || (!selectedFile && !hasExistingPdf)}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs font-black shadow-sm cursor-pointer"
              >
                <Send className="w-3.5 h-3.5" />
                <span>
                  {isSubmitting
                    ? 'Uploading & Sending...'
                    : selectedFile
                      ? 'Upload & Send PDF to Client'
                      : 'Send PDF Report to Client'}
                </span>
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};
