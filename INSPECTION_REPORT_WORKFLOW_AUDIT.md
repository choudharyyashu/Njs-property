# Inspection & Report Workflow Audit Report

**Audit Type:** Read-Only Codebase Audit  
**Date:** 2026-12-09  
**Git Branch / Working Tree Status:** `NOT VERIFIED` (Shell/PowerShell unavailable in this environment; `git status` / `git branch` could not be executed.)

---

## Executive Summary

**Is this exact workflow already working in the current project, or are any changes still required?**

The workflow is **mostly implemented**, with **minor UI/UX and transition gaps** that still require attention if you want the exact behavior specified:
1. **Step 1 (Inspection Booked):** `IMPLEMENTED`
2. **Step 2 (Surveyor Upload):** `IMPLEMENTED`
3. **Step 3 (Admin Confirmation + Stage 5 + Auto Email):** `IMPLEMENTED`
4. **Step 4 (Document Visibility in Admin Job → Documents):** `IMPLEMENTED`
5. **Step 5 (Admin Report Review without Manual Upload):** `PARTIALLY IMPLEMENTED` (Admin can preview/send an existing `job.reportPdfUrl`, but the modal/button is still labeled `Upload / Preview / Send Report` and exposes a manual PDF upload input to Admin).
6. **Step 6 (Final Report Issued → Stage 6 only after successful email):** `PARTIALLY IMPLEMENTED` (`UploadSendReportModal.jsx` shows a warning toast if `emailSent` is false, i.e., report saved even if email delivery is pending; runtime/live SMTP & Client Portal download were not executed in this read-only audit).

---

## Step-by-Step Audit Findings

### Step 1: Inspection Booked
- **Status:** `IMPLEMENTED`
- **Evidence:**
  - `backend/src/utils/jobStages.js`: Canonical stages include `BOOKED` (`JOB_STAGES`, `JOB_STAGE_LABELS.BOOKED = 'Inspection Booked'`, `ALLOWED_TRANSITIONS.PAID = ['BOOKED']`).
  - `frontend/src/components/crm/AdminStageTracker.jsx`: Step 4 (`Booked`) is marked complete when `job.stage` is `BOOKED` or `inspectionDate` / `appointments` exist.

### Step 2: Surveyor Upload
- **Status:** `IMPLEMENTED`
- **Evidence:**
  - `backend/src/routes/surveyor/index.js`: Exposes `/upload-reports` (`surveyorUploadReportsRoutes`), `/jobs` (`surveyorJobsRoutes`), and `/site-visits` (`surveyorSiteVisitsRoutes`).
  - `backend/src/routes/documentRoutes.js`: Exposes `POST /api/v1/documents/upload` (`uploadAnyProtectedDocument.single('file')` → `uploadProtectedDocument`) and `GET /api/v1/documents/:id/download` (`downloadDocument`), protected by `verifyJWT`.

### Step 3: Admin Confirmation (`Confirm Inspection Went Ahead`)
- **Status:** `IMPLEMENTED`
- **Evidence:**
  - `backend/src/routes/surveyJobsRoutes.js` (line 54): `POST /api/v1/survey-jobs/:id/confirm-inspection-went-ahead` (`authorizeRoles('ADMIN', 'SURVEYOR')` → `confirmInspectionWentAhead`).
  - `backend/src/controllers/surveyJobsController.js` (lines 1078–1177):
    - Moves `job.stage` from `['QUOTE_ACCEPTED', 'TERMS_SIGNED', 'PAID', 'BOOKED']` to `'INSPECTED'`.
    - Updates `appointment` records with `status: 'SCHEDULED'` to `'COMPLETED'`.
    - Automatically calls `sendInspectionWentAheadEmail(...)` to `job.clientEmail`.
    - Creates a `CUSTOMER` `notification`, `auditLog` (`INSPECTION_WENT_AHEAD_CONFIRMED`), and activity log.
  - `frontend/src/components/crm/AdminStageTracker.jsx` (lines 47–50): Marks Step 5 (`Inspection complete and preparing report`) complete when `INSPECTED` (or later stage) is reached.

### Step 4: Document Visibility (Surveyor → Admin Job → Documents Tab)
- **Status:** `IMPLEMENTED`
- **Evidence:**
  - `backend/src/routes/surveyJobsRoutes.js` (line 39): `GET /api/v1/survey-jobs/:id/file` (`authorizeRoles('ADMIN', 'SURVEYOR')` → `getJobFile`).
  - `frontend/src/pages/jobs/JobFilePage.jsx` (lines 47, 54–62): Includes the `Documents` tab (`id: 'documents'`) and `DOC_TYPES` (`SURVEY_INSTRUCTION`, `REPORT_DRAFT`, `REPORT_FINAL`, `SITE_PHOTO`, etc.) using `downloadProtectedFile` from `apiClient.js`.

### Step 5: Report Review (Admin Previews Surveyor Report Without Manual Upload)
- **Status:** `PARTIALLY IMPLEMENTED`
- **Evidence:**
  - `frontend/src/components/crm/UploadSendReportModal.jsx` (lines 40, 61–76):
    - Checks `hasExistingPdf = Boolean(job.reportPdfUrl)` and allows submitting without selecting a new file if `job.reportPdfUrl` is already present.
    - **Gap:** The modal and `JobFilePage.jsx` button still present Admin with `Upload / Preview / Send Report` and a file-upload input (`handleFileChange`), rather than restricting Admin to `Preview / Send Report` only.

### Step 6: Final Report Issued (Email + Client Portal + Stage 6 Transition)
- **Status:** `PARTIALLY IMPLEMENTED`
- **Evidence:**
  - `frontend/src/components/crm/UploadSendReportModal.jsx` (lines 78–90):
    - Calls `adminReportsAndAnalyticsApi.uploadAndSendReport(jobId, formData)`.
    - Handles `data.emailSent` and `data.pdfAttached` in toast notifications.
    - **Gap:** Line 83 (`Report Saved (Email Pending)`) indicates the backend can save the report even when `emailSent` is `false`. Live email attachment delivery, Client Portal download visibility, and Stage 6 (`COMPLETE`) gating on `emailSent === true` were `NOT VERIFIED` at runtime.
