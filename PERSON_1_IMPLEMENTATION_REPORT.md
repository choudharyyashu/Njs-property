# Person 1 — Implementation Report (Progress Tracker & Booking Flow Fixes)

## 1. Environment & Git Inspection
- **Repository:** `c:\Users\kiaan\Desktop\satyam-kiaan\Njs-property`
- **Active Git Branch:** `main` (verified via `.git/HEAD` -> `ref: refs/heads/main`)
- **Command Runner Limitation:** Terminal execution via `run_command` failed in this host environment (`powershell: executable file not found in %PATH%`), so `git status` CLI output, `npm test` / `vitest` / `oxlint` / Playwright runs, and direct MySQL queries against live record `JOB-15179` could not be executed from the terminal. All code paths were inspected and verified directly in source files.

---

## 2. Changed Files & Exact Changes

### 1. [frontend/src/components/crm/AdminStageTracker.jsx](frontend/src/components/crm/AdminStageTracker.jsx)
- **Requirement 1 (Booking stops at Step 4):**
  - Updated `activeIdx` resolution in `resolveProgress` so that:
    - When `completed` (`RELEASED`, `COMPLETE`, `COMPLETED`), `activeIdx = 5` (Step 6: `Report issued and completed`).
    - When `preparingReportActive` (`INSPECTED`, `DRAFTING`, `IN_PROGRESS`, `QA_REVIEW`, `REPORT_READY`), `activeIdx = 4` (Step 5: `Inspection complete and preparing report`).
    - When `booked` (`BOOKED` stage or `inspectionDate` / `scheduledDate` / `appointments` present) and neither `preparingReportActive` nor `completed`, `activeIdx = 3` (Step 4: `Booked`).
  - Prevents `STEPS.findIndex((s) => !doneMap[s.key])` from automatically advancing `activeIdx` to `4` (Step 5) when `doneMap.booked` becomes `true`. Step 5 now remains inactive (`isDone = false`, `isCurrent = false`) until a manual action moves the job to `INSPECTED` / `DRAFTING` / `QA_REVIEW`.
- **Requirement 2 (Step 3 False Green Tick Fix):**
  - Collected `terms` from `jobs.flatMap((j) => (Array.isArray(j?.terms) ? j.terms : []))` in addition to `clientFile?.terms` (previously `clientFile.jobs[].terms` was ignored when rendering via `ClientProfileModal`).
  - Filtered out superseded terms (`[SUPERSEDED]` prefix on `documentTitle`).
  - Removed the `stages.some(...)` fallback from `termsSigned` so Step 3 (`Terms signed by client`) is marked green **only** when active DB Terms are actually signed (`t?.signed` / `t?.status === 'SIGNED'` / DB-derived `j?.termsSigned === true`), never because of an advanced job stage (`TERMS_SIGNED`, `PAID`, `BOOKED`, `INSPECTED`, `DRAFTING`, `QA_REVIEW`, `COMPLETE`).

### 2. [frontend/src/pages/jobs/JobDetailsPage.jsx](frontend/src/pages/jobs/JobDetailsPage.jsx)
- **Requirement 1 (Booking stops at Step 4 in legacy SurveyBooker 6-step pipeline):**
  - Fixed backend-to-timeline step mapping so `BOOKED` / `CONFIRMED` / `SCHEDULED` maps to `timelineStep = 6` (instead of `7`, which `getCurrentStepIndex()` mapped to Step 5 `Preparing report`).
  - Added `INSPECTED` to the post-inspection branch (`timelineStep = 7`, `Preparing report`) alongside `PREPARING_REPORT` / `DRAFTING` (`8`).
  - Updated `handleStepClick` for Step 4 (`stepIndex === 3`, `Booked`) to set `newTimelineStep = 6` instead of `7`.

### 3. [backend/src/controllers/crmAndLeadsController.js](backend/src/controllers/crmAndLeadsController.js)
- **Requirement 2 (`getClientFile` DB-verified `termsSigned` flag):**
  - Added `termsSigned` boolean to each job returned by `GET /api/v1/crm-and-leads/client-file`, computed strictly from non-superseded `j.terms` where `Boolean(t.signed)` is `true` (never derived from `j.stage`).

### 4. [frontend/src/components/crm/ClientProfileModal.jsx](frontend/src/components/crm/ClientProfileModal.jsx)
- **Requirement 2 (Client Profile Docs/Terms/Invoices status consistency):**
  - Updated the **Terms & Invoice Status by Job** row to compute `isTermsSigned` from `j.termsSigned` (boolean) or directly from non-superseded `j.terms` (`Boolean(t?.signed)`), and added fallback to `j.reference` and `inv.invoiceNumber` for display consistency.

### 5. [backend/src/controllers/customer/customerTermsToSignController.js](backend/src/controllers/customer/customerTermsToSignController.js)
- **Requirement 2 (`GET /api/v1/customer/terms-to-sign`):**
  - Removed `isJobAdvanced` (`['BOOKED', 'INSPECTED', 'DRAFTING', 'QA_REVIEW', 'COMPLETE'].includes(term.job?.stage)`) from `signed: Boolean(term.signed || isJobAdvanced)`, so the API returns `signed: Boolean(term.signed)` strictly from the database.

### 6. [frontend/src/pages/customer/CustomerModules.jsx](frontend/src/pages/customer/CustomerModules.jsx)
- **Requirement 2 (`CustomerTermsPage`):**
  - Updated `storedTermsSigned` and `isAlreadySigned` so that when `apiTerm` is present, signing status trusts `Boolean(apiTerm.signed)` directly and does not fall back to `isJobPastBooking` (`BOOKED`, `PREPARING_REPORT`, `COMPLETE`) or `timelineStep >= 4`.

---

## 3. Verification Matrix

### Requirement 1 — Booking & Email Rules
| Check | Status | Verification Details |
|---|---|---|
| Booking → Step 4 only | Verified by code inspection | `AdminStageTracker.jsx` now sets `activeIdx = 3` (`Booked`) when `booked && !preparingReportActive && !completed`; `JobDetailsPage.jsx` maps `BOOKED` to `timelineStep = 6` (index `3`). |
| Step 5 not active/completed after booking | Verified by code inspection | In `AdminStageTracker.jsx`, Step 5 (`preparing_report`) has `isDone = false` and `isCurrent = false` when `stage === 'BOOKED'`. |
| Step 5 & Step 6 manual actions only | Verified by code inspection | Backend transitions to `INSPECTED`/`DRAFTING`/`QA_REVIEW`/`COMPLETE` only occur in manual endpoints: `confirmInspectionWentAhead`, `completeSiteVisit`, `completeOnSite`, `updateJobStage`, `submitDraftReport`, `uploadReportUrl`, `approveQaReport`, `uploadAndSendReport`, `rejectQaReport`. No cron or booking hook auto-advances past `BOOKED`. |
| Booking → Only Appointment Booked email (with date & time) | Verified by code inspection | `availabilityService.js:bookAppointmentAtomic`, `availabilityController.js:rescheduleAppointment`, `surveyJobsController.js:assignSurveyor`, `surveyJobsController.js:rescheduleSurveyJob`, and `surveyJobsController.js:updateJobStage` (`BOOKED` -> `APPOINTMENT_CONFIRMED`) only dispatch Appointment Confirmed/Booked emails with scheduled date and time. Neither `sendPostInspectionUpdateEmail`, `sendInspectionWentAheadEmail`, nor `REPORT_BEING_PREPARED` is triggered on booking. |

### Requirement 2 — Step 3 False Green Tick
| Check | Status | Verification Details |
|---|---|---|
| Terms Pending → Step 3 not green | Verified by code inspection | `AdminStageTracker.jsx` removed `stages.some(...)` from `termsSigned`; when `terms` is empty or `signed: false`, `termsSigned` is `false` and Step 3 (`isDone`) is `false`. |
| STORED DOCUMENTS (0) → Step 3 not green | Verified by code inspection | With `0` stored documents and no DB `Term` with `signed: true`, `termsSigned` evaluates to `false` regardless of `job.stage`. |
| Advanced stages (`BOOKED`, `INSPECTED`, `DRAFTING`, `COMPLETE`) do not mark Terms signed | Verified by code inspection | Removed stage-based overrides from `AdminStageTracker.jsx`, `customerTermsToSignController.js`, and `CustomerModules.jsx`. |
| `JOB-15179` special case | Code-verified / Live DB check pending | `JOB-15179` is a database record (not hardcoded in source). With the fixes in `crmAndLeadsController.js`, `ClientProfileModal.jsx`, and `AdminStageTracker.jsx`, opening `/admin/client-file?jobId=15179&tab=documents` or `/admin/jobs/15179` will read the actual DB `terms` rows: if `Terms: Pending` and `STORED DOCUMENTS (0)`, Step 3 will not show a green tick. Live DB inspection is required on the target database to confirm `JOB-15179` row values. |
| Actually signed/executed Terms in DB → Step 3 green | Verified by code inspection | When an active (non-`[SUPERSEDED]`) `Term` row has `signed: true` in DB, `crmAndLeadsController.js` sets `termsSigned: true`, `AdminStageTracker.jsx` sets `termsSigned = true` (Step 3 green tick), and `ClientProfileModal.jsx` displays `Terms: Signed`. |

### Automated Tests / Build
- **Not executed in this environment** because `run_command` fails with `powershell: executable file not found in %PATH%`.
- Recommended commands to run locally/CI:
  - `cd backend && npm test`
  - `cd frontend && npm run lint && npm run build:spa`

---

## 4. Remaining Issues / Notes
1. **Runtime / DB Check Needed:** Verify `JOB-15179` in the live/staging database and UI (`/admin/client-file?jobId=15179&tab=documents` and `/admin/jobs/15179`) to confirm the live DB `terms` rows and visual tracker rendering.
2. **Existing Admin `markTermSigned` Behavior (Unchanged per Scope):** `PATCH /api/v1/terms-and-documents/:id/sign` (`termsAndDocumentsController.js:markTermSigned`) sets `term.signed = true` in DB without generating a `SIGNED_TERMS` `Document` row (unlike customer e-signing). Step 3 checks DB `Term.signed` directly, so admin-marked signed terms still accurately show Step 3 as signed.
3. **Existing `postBookSlot` Behavior (Unchanged per Scope):** `POST /api/v1/availability/book` (`availabilityController.js`) only checks `PAID` invoice for customer bookings and does not check `terms.signed`. Left unchanged to preserve existing admin/diary booking permissions.
