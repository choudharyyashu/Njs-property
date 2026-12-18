# Manual Testing Guide — NJS Property Group

This file tracks manual testing steps for recent fixes and features.

---

## 1. Client Portal Inspection Booking Removed + 1x Confirmation Email Only

### What Changed
- **Client Portal (`Customer Portal → My Bookings`):** Removed the `Select Slot` / `Change Slot` button and `Select Inspection Date & Time Slot` booking modal so clients cannot book or change inspection slots themselves.
- **Backend Route Protection:** Restricted `PATCH`/`POST /api/v1/survey-jobs/:id/reschedule` and `POST /api/v1/availability/book` to **Admin only** (`403 Forbidden` if called by a Customer).
- **Email Deduplication:** Added `EmailLog` deduplication (`APPT_RESCHEDULE_<jobId>_<date>_<slot>`) in `rescheduleSurveyJob` so only **1** `Site Inspection Confirmed` email is sent per slot.

### Manual Test Steps
1. **Verify Client Cannot Book on Client Portal:**
   - Log in as a **Customer** and go to **My Bookings** (`/customer/my-bookings`).
   - Confirm there is **no** `Select Slot` or `Change Slot` button on any booking card — only **Track Live Progress** and **Appointment Details** are shown.
2. **Verify Admin Can Still Book / Reschedule (and Sends Only 1 Email):**
   - Log in as **Admin**, open a job (`/admin/jobs/:id`), and book or reschedule an inspection date & slot.
   - Check the client's inbox (and **Sent Email Log**): confirm **only 1** `Site Inspection Confirmed` email is sent (not 3x).
   - If Admin clicks Save/Reschedule again for the exact same date & slot, confirm no duplicate email is sent.

---

## 2. Inspection Went Ahead Email — No Admin Name as Surveyor

### What Changed
- Removed the `Surveyor: ...` line from `sendInspectionWentAheadEmail` in `backend/src/services/emailService.js`.

### Manual Test Steps
1. Log in as **Admin**, open a job, and click **Confirm Inspection Went Ahead**.
2. Check the client's email (`Inspection Confirmed: ... — NJS Property Group`):
   - Confirm only `Property` and `Survey Type` appear, and **no** `Surveyor: NJS Practice Owner` (admin name) line is shown.

---

## 3. Notifications — Mark All Read & Clear All Persistence

### What Changed
- Updated `backend/src/controllers/notificationController.js` so `Mark all read` persists for `msg-*` direct message notifications as well as `live-*` and DB notifications.

### Manual Test Steps
1. Open the **Notifications Bell** (top-right) with unread notifications including a `Direct Message from ...`.
2. Click **Mark all read** (or **Clear all**).
3. Wait **30+ seconds** (or refresh the page) and reopen the bell:
   - Confirm cleared/read notifications do **not** reappear as unread.

---

## 4. Point 14 — Report Due Date + Reports Due Today + Due-Day Reminders

### Manual Test Steps
1. **Admin:** Open an inspected job (`/admin/jobs/:id`), set **Report Due Date** to **today** (UK date), and click **Save**.
2. **Admin Dashboard & Reports:** Check **Dashboard → Reports Due Today** and **Reports → Reports Due & Outstanding** (`Due Today` / `Overdue` / `All Outstanding`).
3. **Admin Email:** Confirm 1 `Report Due Today` reminder email is received.
4. **Surveyor Portal:** Log in as the assigned Surveyor → confirm **`Report Due Today`** appears in the Notification Bell and **`Report Due: DD MMM YYYY`** badge appears on **Dashboard / My Jobs / Upload Reports**.
5. **Completion:** Submit report as Surveyor → **Approve & Release** as Admin → confirm the job clears from **Reports Due & Outstanding**.

---

## 5. Surveyor Report Upload (PDF / DOCX / ZIP up to 50MB) + QA Submit Guard

### What Changed
- **Format & Size Validation (`uploadMiddleware.js`, `fileStorage.js`, `SurveyorModules.jsx`):**
  - Accepts **PDF, DOCX, and ZIP** up to **50 MB**.
  - Rejects invalid formats (e.g. `.html`, images) and oversized files (`> 50 MB`) with a clear `Upload Failed` error toast.
- **No False "Submitted for QA" (`SurveyorModules.jsx`, `SurveyorDashboardPage.jsx`):**
  - Clicking **Submit to QA (Stage 9)** on **Upload Reports** or **Submit Report to Admin for Quality Review** on **Field Dashboard** is blocked with an error toast (`Report File Required`) unless a report file has actually been uploaded.

### Manual Test Steps
1. **Test Invalid Format / Oversized File:**
   - Log in as **Surveyor** → **Upload Reports** (`/surveyor/upload-reports`).
   - Try uploading a non-PDF/DOCX/ZIP file (e.g. `.html` or `.jpg`) or a file `> 50 MB`.
   - Confirm **`Upload Failed`** error toast appears and `PENDING QA DOCUMENTS` stays `(0)`.
2. **Test QA Submit Guard (Nothing Uploaded):**
   - With `PENDING QA DOCUMENTS (0)` and no uploaded report, click **Submit to QA (Stage 9)** (and on **Field Dashboard**, click **Submit for QA Review**).
   - Confirm it is **blocked** with **`Report File Required`** error toast and does **not** falsely mark `Submitted for QA Review ✓`.
3. **Test Valid Upload & QA Submission:**
   - Upload a valid `.pdf`, `.docx`, or `.zip` (`<= 50 MB`).
   - Confirm it appears under `PENDING QA DOCUMENTS (1)`, then click **Submit to QA (Stage 9)** — now it submits cleanly.

---

## 6. Surveyor Portal — Assigned Name, Notes for Surveyor & Fee Quoted

### What Changed
- **Assigned Surveyor Name (`dto.js`, `surveyorJobsController.js`):** Included `surveyor: { id, name }` in Surveyor job responses so assigned jobs show the surveyor's real name instead of `Pending Allocation`.
- **Notes for Surveyor (`dto.js`, `surveyorJobsController.js`, `surveyJobsController.js`, `SurveyorModules.jsx`, `SurveyorDashboardPage.jsx`):** Returned `jobNotes`, `specialInstructions`, and `clientAccessNote` to the Surveyor Portal and displayed them in **Field Dashboard** and **My Jobs → View Job & Site Access** (removing the hardcoded demo text).
- **Fee Quoted (`dto.js`, `surveyorJobsController.js`, `SurveyorModules.jsx`, `SurveyorDashboardPage.jsx`):** Returned `quotedFee` (latest quote total) and displayed **`Fee Quoted: £X.XX`** on Surveyor job cards, `View Job` modal, and `Field Dashboard`.

### Manual Test Steps
1. **Assigned Surveyor Name:**
   - Log in as **Surveyor** → **My Jobs** → click **View Job & Site Access**.
   - Confirm **Assigned Lead Surveyor** shows the surveyor's real name (e.g. `Aashi`), **not** `Pending Allocation`.
2. **Notes for Surveyor:**
   - As **Admin**, open a job (`/admin/jobs/:id`) → **Notes** tab → add a note (e.g. `"Please check loft insulation"`).
   - As **Surveyor**, open **Field Dashboard** and **My Jobs → View Job & Site Access** → confirm **Notes for Surveyor** displays that note.
3. **Fee Quoted:**
   - Confirm **`Fee Quoted: £X.XX`** displays on the Surveyor's **My Jobs** card, **View Job & Site Access** modal, and **Field Dashboard**.

---

## 7. Customer Portal — Appointment Details Wording (`subfloors` → `walls`)

### What Changed
- Updated `frontend/src/pages/customer/CustomerModules.jsx` (`CustomerAppointmentDetailsPage`) from `"including loft voids, subfloors, and grounds."` to `"including loft voids, walls, and grounds."`.

### Manual Test Steps
1. Log in as a **Customer** and open **Appointment Details** (`/customer/appointment-details`).
2. Under **Confirmed Time Slot**, confirm the text reads:
   `The surveyor conducts a meticulous 2 to 3 hour inspection including loft voids, walls, and grounds.`

---

## 8. Customer Portal — Track My Survey Step 7 Wording

### What Changed
- Updated `frontend/src/components/customer/SurveyProgressTracker.jsx` Step 7 `desc` from `` `Physical on-site inspection concluded by ${surveyor}.` `` to `` `Inspection of Property / Desktop Completed by ${surveyor}.` ``.

### Manual Test Steps
1. Log in as a **Customer** and open **Track My Survey** (`/customer/track-my-survey`).
2. Under **Step 7 (`Inspection Completed`)**, confirm the description reads:
   `Inspection of Property / Desktop Completed by <Surveyor Name>.`


---

## 9. Manual Editable Estate Agent / Agency Details (Client Profile & Job File)

1. **Test on Client Profile (`Contacts` -> click any client -> `Overview` tab):**
   - Scroll below **Primary Inspected Property Address** to see the **Estate Agent / Agency Details** card.
   - Click **Add Agent** (or **Edit Agent**) -> opens the **Edit Details** modal.
   - Under **Estate Agent / Agency Details**, manually type:
     - **Agent Company Name** (e.g., `Foxtons Guildford`)
     - **Agent Name**
     - **Agent Phone**
     - **Agent Email**
   - Click **Save** -> verify the **Estate Agent / Agency Details** card on Client Profile shows the updated values immediately and persists on page refresh.

2. **Test on Job File (`Jobs` -> open any job):**
   - Go to **`Contacts` tab -> `Estate Agent / Agency`**: click **Agent Company Name** and verify it is now a **manually editable text field** (with optional suggestions from existing companies, not a locked dropdown). Type a new company name and save, then edit **Agent Name**, **Agent Phone**, and **Agent Email**.
   - Go to **`Appointment & Access` tab -> `Agency & Parking`**: click **Agent Company Name** and verify it is also a manually editable text field.
   - Refresh the page and verify all saved Agent Company Name and contact details remain persisted.


---

## 10. Client Concerns & Editable Details on Terms & Conditions

1. **Log in as Customer** and open **Terms to Sign** (`/customer/terms-to-sign`).
2. Scroll below the Terms of Engagement box and verify the new **Client Details & Specific Concerns (Optional)** section:
   - Enter text in **Specific Property Concerns / Notes for the Surveyor** (e.g., `"Damp patches in rear bedroom, check loft insulation"`).
   - Optionally enter **Second Client Name** and **Correspondence Address** (and **Contact Telephone** in the signature card).
   - Tick the required checkboxes, enter/draw your signature, and click **Sign & Proceed to Payment**.
3. **Verify Admin & Surveyor visibility:**
   - **Admin Job File (`Jobs` -> open job):** Verify `specialInstructions` shows `Client Concerns: ...` and the signed Terms record includes the customer-supplied details & concerns.
   - **Surveyor Portal (`Surveyor Dashboard` / `My Jobs` -> open job):** Verify **Specific Inspection Notes / Special Instructions** displays the client's concerns immediately.


---

## 11. Property Access Coordination Text (Customer Appointment Details)

1. Log in as a **Customer** and open **Bookings / Appointment Details**.
2. Under **Property Access Coordination → Arranged Directly with Selling Agent**, verify the text reads:
   `Our admin team coordinates access logistics directly with the estate agency and keyholder prior to arrival.`


---

## 12. Terms Turnaround Time Text (Customer Terms to Sign)

1. Log in as a **Customer** and open **Terms to Sign** (`1. Review & Sign Terms`).
2. In the instruction summary card, verify **Turnaround Time** reads:
   `4-5 working days`


---

## 13. Track My Survey Step 6 — Remove "Chartered"

1. Log in as a **Customer** (with a job that does not yet have an assigned surveyor) and open **Track My Survey**.
2. On **Step 6: Appointment Booked**, verify the description reads:
   `Inspection confirmed with Assigned Surveyor.` (without the word `Chartered`).


---

## 14. Email Cleanups — Remove "RICS" Before "Terms of Engagement" & Remove "Digital Audit Hash"

1. Trigger **Quote Accepted**, **Terms Issued**, and **Terms Signed** emails.
2. Verify all email copy reads **`Terms of Engagement`** (without `RICS` in front of it).
3. In the **Terms accepted and signed** email, verify the **`Digital Audit Hash:`** row is no longer shown.
4. *(Already completed in Section 6)* Verify on **Customer Portal → My Booked Surveys** that there is no **Select Inspection Date & Time Slot** modal after signing Terms.


---

## 15. Surveyor Fee Excluding VAT & Additional Terms Details

1. **Surveyor Fee (Excluding VAT):**
   - Log in as a **Surveyor** and open **Surveyor Dashboard** and **My Jobs**.
   - For a booked job whose quote is e.g. `£500.00 + 20% VAT (£600.00 total)`, verify the Surveyor sees:
     `Survey Fee (ex VAT): £500.00` (not `£600.00`).

2. **Additional Editable Terms Fields:**
   - Log in as a **Customer** and open **Terms to Sign**.
   - Under **Client Details & Specific Concerns (Optional)**, verify you can also enter **Purchase Price**, **Rightmove / Zoopla / Property Link**, and **Vendor / Estate Agent Details**, and that they save into the signed Terms record upon signing.


---

## 16. Resend Quote as Full HTML Email

1. Go to **Admin → Quotes**, find any issued quote, and click **Resend Proposal** (or open **Job File → Emails → Resend** on a `STAGE_2_QUOTE_ISSUED` row).
2. Check the recipient inbox (including Hotmail/Outlook/Apple Mail):
   - Verify the email is delivered with the full HTML layout (navy header, styled quote summary box, CTA button, and PDF attachment) and not as plain text.


---

## 17. Surveyor Diary Sync with Apple Calendar (HTTPS Subscription & Real Token/ID)

### What Changed
- **Removed insecure `webcal://` & hardcoded fallbacks (`frontend/src/utils/calendarSync.js`):**
  - Replaced `webcal://` subscription rewriting (which caused Apple iOS Calendar to display *"Insecure Connection — The connection is not secure"*) with an `https://` subscription URL resolved via `getApiBaseUrl()`.
  - Removed hardcoded `surveyorId = 22` and `http://localhost:5000/api/v1` fallbacks; `getCalendarSubscriptionUrls` now returns empty URLs until real `surveyorId` and `feedToken` are retrieved.
- **Verified token/ID readiness & iPhone HTTPS flow (`frontend/src/components/surveyor/SurveyorCalendarSyncModal.jsx`):**
  - Uses the authenticated `surveyorId` and `feedToken` returned by `GET /api/v1/surveyor/my-calendar/feed-token`, disables **Copy** / **Open .ICS Diary** / **Google** / **Outlook** actions while loading, and displays an inline error if fetching the token fails.
  - Updated the **🍎 Apple (iPhone)** tab to use **Copy Secure HTTPS URL** (for iOS *Add Subscribed Calendar* over TLS) and **Open .ICS Diary** over `https://`.
- **Real event data & configured URLs (`backend/src/controllers/surveyor/surveyorCalendarController.js`):**
  - Replaced `'http://localhost:5173'` fallback with `getFrontendBaseUrl()`.
  - Removed `new Date()` fallback in `buildJobVEvent` (unscheduled jobs are skipped instead of fabricated), guarded against appointments missing a linked `job`, used `job.accessInstructions || job.keyCollectionDetails`, and returned `401` if the surveyor record does not exist.

### Manual Test Steps
1. **Verify Live Feed URL & Token Generation (Surveyor Portal):**
   - Log in as a **Surveyor** with at least one scheduled/booked job and open **My Diary / Calendar** (`/surveyor/my-calendar`) → click **Sync Mobile Diary**.
   - Confirm the **Your Private Calendar Feed URL** box loads a real `https://.../api/v1/surveyor/my-calendar/feed.ics?surveyorId=<realId>&token=<token>` URL (no `webcal://`, no `surveyorId=22`, and no empty `token=`).
2. **Verify Feed Endpoint Response:**
   - Paste that copied `https://` feed URL into a browser (or test with `curl -i`).
   - Confirm it returns **`200 OK`** with `Content-Type: text/calendar; charset=utf-8`, starts with `BEGIN:VCALENDAR`, and contains the surveyor's real assigned inspection(s) (real date/time, address, access details, and live portal URL — no `localhost`).
   - Test removing or altering `token` in the URL and confirm it returns **`401 Unauthorized`**.
3. **Verify Apple Calendar Subscription on iPhone (No "Insecure Connection" Error):**
   - In the **🍎 Apple (iPhone)** tab, tap **Copy Secure HTTPS URL**.
   - On iPhone, open **Settings → Apps → Calendar → Calendar Accounts → Add Account → Other → Add Subscribed Calendar**, paste the **`https://`** URL, and tap **Next → Save**.
   - Confirm there is **no** `"Insecure Connection"` alert and all scheduled inspections appear in Apple Calendar.
4. **Verify Direct `.ICS`, Google Calendar & Outlook Tabs Still Work:**
   - On the **Apple** tab, tap **Open .ICS Diary** and confirm the `.ics` calendar file downloads/opens cleanly.
   - Check the **Google** tab (`Add Live Diary to Google Calendar`) and **Outlook** tab (`Download Diary (.ICS File)`) to confirm both open/download without errors.

---

## 18. Delete Registered Client With Active Survey Job (Client Profile)

### What Changed
- **Fixed foreign-key blockers when deleting a registered client with surveys (`backend/src/controllers/crmAndLeadsController.js`):**
  - Updated `resolveClientTargets` to resolve `cleanEmail` from linked jobs/leads when missing, discover registered `CUSTOMER` user IDs via both `email` and `job.clientId`, and expand `leadIds` / `jobIds` to include all jobs linked by `clientId` or `leadId`.
  - Updated `deleteClientRecord` inside `prisma.$transaction` to clear `RESTRICT` foreign-key references (`AuditLog.userId`, `Message.senderId`, `Conversation.customerId`, and `Job.clientId`) before deleting the customer `User` account.
- **Refreshed Client Profile after deleting a survey job (`frontend/src/components/crm/ClientProfileModal.jsx`):**
  - Cleared `clientFileCache`, reloaded `fetchClientFile(true)` (or closed when opened only by that `jobId`), and surfaced the backend error message (`err?.response?.data?.message`) if `Delete Survey Job` fails.

### Manual Test Steps
1. **Verify Deleting a Registered Client Who Has a Survey Job:**
   - Log in as **Owner Admin** (`adminLevel = OWNER`) and open the **Client Profile** of a test client who has both a registered customer portal account (`User` with `role = CUSTOMER`), a portal message or audit entry, and an active survey job (`Job`).
   - Click **Delete** in the Client Profile header, type `DELETE`, and click **Permanently Delete**.
   - Confirm there is no server/foreign-key error, the client record, survey job(s), lead(s), and customer portal account are removed, and the UI refreshes cleanly.
2. **Verify `Delete Survey Job` Inside Client Profile Updates Immediately:**
   - Open a test client's **Client Profile**, scroll to **Job Operations & Quick Actions**, and click **Delete Survey Job**.
   - Confirm the toast shows **Job Deleted** and the cached Client Profile immediately updates without still showing the deleted job.

---

## 19. Users & Access Roles — Editable/Deletable Customer Accounts & Shared Email Across Roles

### What Changed
- **Schema ([backend/prisma/schema.prisma](backend/prisma/schema.prisma)):**
  - Replaced single-column `@unique` on `User.email` with `@@unique([email, role])` and `@@index([email])` so a `CUSTOMER` account and a `SURVEYOR` or `ADMIN` account can share the same email address (applied manually via SQL on Railway MySQL).
- **Role-scoped Auth & User Management (`backend/src/controllers/authController.js`, `usersAndRolesController.js`, `adminSecurityController.js`, `surveyorsController.js`, `customerUserService.js`, `crmAndLeadsController.js`, `emailAutomationService.js`, `frontend/src/pages/auth/LoginPage.jsx`, `ForgotPasswordPage.jsx`, `AuthContext.jsx`, `authApi.js`):**
  - Updated user lookup, registration, login, password reset, customer creation, admin invite, and surveyor creation to scope email uniqueness by `(email, role)`.
  - Updated `deleteUser` to delete customer jobs, leads, conversations, messages, and audit logs cleanly inside a transaction instead of silently renaming to `deleted_...`, and updated `updateUser` to support changing `email` and creating `surveyorProfile` when switching a user to `SURVEYOR`.
- **Users & Access Roles UI (`frontend/src/pages/admin/AdminUsersPage.jsx`):**
  - Enabled editing **Email Address** in the **Edit Platform User** modal and added a **Delete Account** button inside Edit (alongside the row Trash button).
  - Cleared `pageCacheRef` on edits/deletions, scoped row removal and lead cleanup by account ID/role (so deleting one role does not remove another role sharing the email), and surfaced backend errors directly.

### Manual Test Steps
1. **Apply SQL Index Change on Railway MySQL Before Testing Live DB:**
   - Run the manual SQL commands (`DROP INDEX users_email_key ON users`, `CREATE INDEX users_email_idx ON users(email)`, `CREATE UNIQUE INDEX users_email_role_key ON users(email, role)`) directly in Railway so `(email, role)` is enforced.
2. **Edit & Delete a Customer Account (`Users & Access Roles`):**
   - Go to **Admin → Users & Roles**, click the **Edit (pencil)** icon on a test `Customer` account, edit the **Email Address** / details, click **Save Changes**, and verify it updates and persists after refresh.
   - Re-open **Edit** (or click the **Trash** icon on the Customer row), click **Delete Account**, confirm deletion, and verify the Customer account is permanently removed and no longer reappears on refresh.
3. **Create a Surveyor or Admin Using an Existing Customer's Email:**
   - Ensure a `Customer` account exists for `test-shared@example.com`.
   - Click **Add New User**, choose **Surveyor** (or **Admin**), enter `test-shared@example.com`, fill required fields, and submit.
   - Confirm creation succeeds (no `"email address already exists"` error) and both the `Customer` and `Surveyor`/`Admin` rows appear with `test-shared@example.com`.
   - Verify signing in at `/login` logs into the Customer portal while `/surveyor/login` or `/admin/login` logs into the Surveyor/Admin portal for `test-shared@example.com`.

---

## 20. Signed Terms PDF Download Matches Signed Contract Content

### What Changed
- **Full signed contract text in stored PDF (`backend/src/services/termsTemplateService.js`):**
  - Updated `generateAndStoreSignedTermsPdf` to include the complete cleaned `term.content` (all customer-facing contract pack sections plus customer-supplied details, ticked confirmations, and early-start status) instead of keeping only 3 parsed sections.
- **Reliable PDF URL & streaming endpoint (`backend/src/controllers/customer/customerTermsToSignController.js`, `backend/src/routes/customer/customerTermsToSignRoutes.js`):**
  - Scoped `getTermsToSign` & `executeDigitalSignature` ownership by `clientId` or matching normalized `clientEmail` (excluding `[SUPERSEDED]` terms), auto-regenerated missing `SIGNED_TERMS` PDFs, returned `signedPdfUrl` directly on `/sign`, and added `GET /api/v1/customer/terms-to-sign/:id/pdf`.
- **Authenticated email CTA (`backend/src/services/emailService.js`):**
  - Pointed `sendTermsSignedEmail` CTA link to `/customer/terms-to-sign` (with the PDF attached directly to the email) instead of a raw JWT-protected `/api/v1/documents/:id/download` URL.
- **Customer & Admin downloads (`frontend/src/pages/customer/CustomerModules.jsx`, `frontend/src/utils/pdfGenerator.js`, `frontend/src/pages/admin/AdminTermsPage.jsx`):**
  - Updated `handleSignSubmit` to verify server success and immediately store `signedPdfUrl` in `apiTerm`.
  - Updated `handleDownloadSignedPDF` (and Admin `handleDownloadSignedCopy`) to download the server-generated signed PDF (`signedPdfUrl` / `/customer/terms-to-sign/:id/pdf`), and updated `downloadTermsPDF` fallback to render the exact signed `termsContent` / `clauses` across pages rather than the 3 hardcoded summary clauses.

### Manual Test Steps
1. **Customer Portal Sign & Immediate Download:**
   - Log in as a test **Customer**, open **Terms to Sign** (`/customer/terms-to-sign`), review the full Terms & Conditions displayed in the scrollable box, tick confirmations, sign, and submit.
   - Click **Download Signed PDF** / **Download Signed Terms (PDF)** immediately on the confirmation/payment screen.
   - Open the downloaded PDF and confirm it contains the **exact same full Terms text and client details** that were displayed on screen when signing (NOT the 1-page 3-clause generic summary).
2. **Re-download From Portal & Email Attachment:**
   - Reload `/customer/terms-to-sign` and click **Download Signed PDF** again; confirm the downloaded PDF matches the signed Terms.
   - Check the **Terms accepted and signed** confirmation email and confirm the attached PDF matches the signed Terms and the button opens `/customer/terms-to-sign` cleanly.
3. **Admin Portal Copy:**
   - Log in as **Admin**, open **Admin → Terms & Documents** (`/admin/terms`), and click **Download Signed Copy** on that agreement; confirm it matches the same signed Terms PDF.

---

## 21. Surveyor Labels & Post-Creation Surveyor / PII Insurance Editing

### What Changed
- **Removed `"Chartered Surveyor"` wording (`AdminUsersPage.jsx`, `AdminSurveyorsPage.jsx`, `surveyorsController.js`, `usersAndRolesController.js`):**
  - Updated Surveyor role labels in **Users & Access Roles** (`roleLabelMap.SURVEYOR = 'SURVEYOR'`, `"Provision Surveyor"`, `"2. Surveyor Qualifications & Coverage"`, `"NJS Surveyors Practice"`, and designation options) so the list and provisioning form say `SURVEYOR` / `Surveyor` rather than `"Chartered Surveyor"`.
  - Updated **Surveyors Directory** headings and table column (`Surveyors Directory`, `Surveyors Operational Panel`, column header `SURVEYOR`, `Onboard Surveyor`, `Surveyor Onboarded`) to remove `"Chartered Surveyor"`.
- **Save & Edit Indemnity Insurance End Date (`piiExpiryDate`) + Surveyor Details (`backend/src/controllers/surveyorsController.js`, `backend/src/controllers/usersAndRolesController.js`, `AdminUsersPage.jsx`, `AdminSurveyorsPage.jsx`):**
  - Added `parseOptionalDate` (`DD/MM/YYYY`, `YYYY-MM-DD`, or ISO date) and `buildSurveyorProfileData` so `createUser`, `updateUser`, `onboardSurveyor`, and `updateSurveyorProfile` all save and update `piiExpiryDate`, `piiPolicyNumber`, `accreditation`, `postcodesCovered`, `maxLoad`, and `available` in `SurveyorProfile`.
  - Removed fake hardcoded `piiExpiry` fallback dates (`'15/12/2026'` / `'22/01/2027'`) in `AdminSurveyorsPage.jsx` and replaced them with the stored `piiExpiryDate` (`DD/MM/YYYY`) or `'Not set'`.
  - Added Surveyor qualification, coverage postcodes, **PII Insurance Expiry Date** (indemnity insurance end date), PII policy number, and max workload fields to **Edit Platform User** in `AdminUsersPage.jsx`, and added **Edit Surveyor Details** (row actions menu & profile modal) in `AdminSurveyorsPage.jsx`.

### Manual Test Steps
1. **Verify Labels (`SURVEYOR` Instead of `Chartered Surveyor`):**
   - Go to **Admin → Users & Roles**, filter or look at Surveyor accounts, and confirm the Assigned Role column displays **`SURVEYOR`** (no `"Chartered Surveyor"`).
   - Click **Add New User → Surveyor** and confirm section 2 says **`2. Surveyor Qualifications & Coverage`** and the submit button says **`Provision Surveyor`**.
   - Go to **Admin → Surveyors** (`Surveyors Directory`) and confirm the page title, panel heading, and first table column say **`Surveyors Directory`** and **`SURVEYOR`** (no `"Chartered Surveyor"`).
2. **Create Surveyor With PII Insurance Expiry Date:**
   - Create or onboard a test Surveyor with `PII Insurance Expiry Date` set to e.g. `15/09/2027`.
   - Confirm **`15/09/2027`** is saved and shown in both **Surveyors Directory** (`PII Valid: 15/09/2027`) and **Users & Roles** (`View User → PII Expiry Date: 15/09/2027`) after refreshing the page.
3. **Edit Surveyor & Indemnity Insurance End Date After Creation:**
   - In **Admin → Users & Roles**, click **Edit** on a Surveyor account, change **PII Insurance Expiry Date** (e.g. `30/11/2028`), **Coverage Postcode Sectors**, **Qualification**, or **PII Policy Number**, and click **Save Changes**.
   - In **Admin → Surveyors**, open the row actions menu (`...`) → **Edit Surveyor Details** (or click **View Profile → Edit Details**), update **PII Insurance Expiry Date** or any surveyor field, click **Save Changes**, and refresh the page to confirm the updated date and details persist from the database.

---

## 22. Mandatory Client Details & Specific Concerns When Signing Terms

### What Changed
- **Frontend Mandatory UI & Submit Validation (`frontend/src/pages/customer/CustomerModules.jsx`):**
  - Updated the Terms signing section heading from **`Client Details & Specific Concerns (Optional)`** to **`Client Details & Specific Concerns *`** and removed `(Optional)` labels/placeholders.
  - Added `required` attributes and `*` required indicators on all 6 fields: **Specific Property Concerns / Notes for the Surveyor**, **Second Client Name**, **Correspondence Address**, **Purchase Price**, **Rightmove / Zoopla / Property Link**, and **Vendor / Estate Agent Details**.
  - Updated `handleSignSubmit` to validate all 6 fields before capturing signature state or calling the backend API, showing a clear error toast listing any missing fields.
- **Backend Validation (`backend/src/controllers/customer/customerTermsToSignController.js`):**
  - Updated `executeDigitalSignature` to validate that `clientConcerns`, `secondCustomerName`, `correspondenceAddress`, `purchasePrice`, `propertyLink`, and `vendorAgentDetails` are non-empty (returning HTTP `400` naming any missing mandatory fields if omitted).

### Manual Test Steps
1. **Verify Optional Labels Removed:**
   - Log in as a test **Customer** with pending Terms to sign and open **Terms to Sign** (`/customer/terms-to-sign`).
   - Scroll to **Client Details & Specific Concerns \*** and confirm none of the 6 field labels or placeholders say `(Optional)` and all 6 show a red `*`.
2. **Verify Empty Submission Is Blocked:**
   - Tick the consent checkbox, all 3 confirmation checkboxes, and enter a signature, leaving any of the 6 Client Details fields blank.
   - Click submit and confirm signing is blocked with a validation error telling you which fields are required.
3. **Verify Signing Succeeds When Completed:**
   - Fill all 6 fields (`Specific Property Concerns`, `Second Client Name`, `Correspondence Address`, `Purchase Price`, `Rightmove / Zoopla / Property Link`, and `Vendor / Estate Agent Details`), submit the signature, and confirm the Terms sign cleanly and the values appear in the generated signed Terms PDF.

---

## 23. Lead Delete Duplicate Request Race Condition (`P2025` Fix)

### What Changed
- **Single `DELETE` request in `AdminLeadsPage.jsx` (`frontend/src/pages/admin/AdminLeadsPage.jsx`):**
  - Updated `handleDeleteLead` to call `await adminCrmAndLeadsApi.deleteLead(leadId)` once and then filter the deleted lead out via `setLeads(...)`, removing the duplicate unawaited `DELETE /crm-and-leads/:id` request previously fired by `useLeads().deleteLead(leadId)`.
- **Safe concurrent delete (`backend/src/controllers/crmAndLeadsController.js`):**
  - Replaced singular `prisma.lead.delete({ where: { id: ... } })` inside `prisma.$transaction` in `deleteLead` with `prisma.lead.deleteMany({ where: { id: ... } })` so concurrent delete attempts do not throw Prisma `P2025` (`Record to delete does not exist`).

### Manual Test Steps
1. Open **Admin → Leads** (`/admin/leads`), click **Delete** on a test lead, confirm deletion, and verify the success toast appears (`Lead Deleted`) with zero `Record to delete does not exist` error in the backend logs.
2. Refresh the page and confirm the deleted lead remains gone.

---

## 24. Multi-Tab Shared Session Fix (`localStorage` Token Sync)

### What Changed
- **Unified auth token storage to `localStorage` (`frontend/src/api/apiClient.js`):**
  - Updated `getAuthToken()` and `setAuthToken()` to use `localStorage` as the single source of truth across browser tabs (and remove any leftover `sessionStorage` `property_group_auth_token` entry) so a tab never sends a stale `sessionStorage` JWT with an outdated `tokenVersion`.
  - Updated `401` expiry handling to call `clearAuthToken()` so both storage layers and the in-memory `GET_CACHE` clear cleanly.
- **Consistent cross-tab session lifecycle (`frontend/src/auth/AuthContext.jsx`):**
  - Updated `login`, `completePasswordChange`, `complete2faSession`, `registerCustomer`, `handleAuthExpired`, and `logout` to use `setAuthToken` / `clearAuthToken`.
  - Updated `handleStorageSync` to clear stale API GET caches across tabs on `storage` events and added the missing `window.removeEventListener('storage', handleStorageSync)` cleanup on unmount.

### Manual Test Steps
1. **Open Multiple Tabs Without Re-Login:**
   - Log in as Admin in Tab 1 (complete 2FA if enabled), then open `/admin/leads`, `/admin/jobs`, and `/admin/quotes` in Tabs 2 and 3.
   - Confirm all tabs load immediately with zero `"Session has expired or been logged out"` errors.
2. **Logout / Re-Login Across Tabs:**
   - Click **Logout** in Tab 1, confirm Tab 2 signs out cleanly, then log back in and verify Tabs 1 and 2 work normally without sending stale tokens.

---

## 25. Sign Out Other Sessions Token Preservation Fix

### What Changed
- **Frontend (`frontend/src/components/admin/AdminSecurityPanel.jsx`):**
  - Updated the **"Sign Out Other Sessions"** handler to read `res?.token || res?.data?.token` (matching `apiClient` unwrapped payloads) and store the refreshed JWT via `setAuthToken(nextToken)`.
- **Backend (`backend/src/controllers/authController.js`):**
  - Updated `logoutOtherSessions` to pass `{ twoFactorVerified: Boolean(req.twoFactorVerified) }` into `signAccessToken(updated, ...)` so an Admin's current verified session stays active and does not get forced back to 2FA verification.

### Manual Test Steps
1. Open Admin Portal in two separate browsers (or normal Chrome + Incognito).
2. In Chrome, go to **Admin Settings / Security** and click **Sign Out Other Sessions**.
3. Confirm your current Chrome session stays logged in across subsequent page loads/API requests, while the other browser/Incognito session is signed out on its next request.

---

## 26. Invoice Template Redesign for Every Survey

### What Changed
- **Navy Brand Logo (`frontend/src/utils/njsLogoBase64.js`):**
  - Exported `NJS_NAVY_LOGO_BASE64` (from `frontend/public/images/njs-logo.png`, resized cleanly to `440x257`) for white-background invoice headers.
- **Invoice PDF Template (`frontend/src/utils/pdfGenerator.js`):**
  - Redesigned `downloadInvoicePDF` to match the client's reference invoice layout dynamically for every survey type:
    - Top-left navy NJS Property Group logo with `Belmont House, Belmont Road, Uxbridge, UB8 1HE` and `0333 305 2777 | info@njspropertygroup.com`; top-right `INVOICE` heading.
    - Two-column `BILL TO` (client/company name, optional `Attn:`, billing address lines) and `INVOICE DETAILS` (payment/invoice reference and long UK date e.g. `16 December 2026`).
    - `PROPERTY` section with the subject property/postcode.
    - Dark navy `DESCRIPTION | AMOUNT` table displaying the booked survey type and `"Site inspection and survey report"`, right-aligned `Subtotal`, `VAT (20%)`, and shaded `TOTAL DUE` box.
    - `PAYMENT BY BANK TRANSFER` section (`Account name`, `Sort code`, `Account number`, `"Please quote <ref> as your payment reference."`) and `NJS Property Group Ltd` footer.
- **Backend & Caller Data Wiring (`quotationsAndPaymentsController.js`, `customerInvoicesAndPaymentsController.js`, `dto.js`, `AdminQuotesPage.jsx`, `CustomerModules.jsx`, `RecordBacsPaymentModal.jsx`, `JobDetailsPage.jsx`):**
  - Passed real `bacsReference`, `bankDetails`, company/billing address, and survey/property/fee data to `downloadInvoicePDF`.

### Manual Test Steps
1. **Customer Portal Invoice Download:**
   - Log in as a Customer, open **Invoices & Payments** (`/customer/invoices-and-payments`), click **Download PDF** on a survey invoice, and verify the downloaded PDF matches the reference layout (navy logo on white background, `INVOICE`, `BILL TO`, `INVOICE DETAILS`, `PROPERTY`, `DESCRIPTION | AMOUNT` for that survey, `Subtotal`, `VAT (20%)`, `TOTAL DUE`, `PAYMENT BY BANK TRANSFER`, and `NJS Property Group Ltd` footer).
2. **Admin Portal Invoice Download:**
   - Log in as Admin, open **Admin → Quotations & Payments** (`/admin/quotes`), download an invoice/receipt PDF, and confirm all sections and amounts match the selected survey and company/client details.

---

## 27. Client Profile Access Notes / Key Safe Instructions

### What Changed
- **Backend (`backend/src/controllers/crmAndLeadsController.js`):**
  - Updated `getClientFile` to return `client.accessNotes` from `Job.accessInstructions` / `keyCollectionDetails` / `clientAccessNote` (or `LeadSourceData.rawPayload.accessNotes` for lead-only clients).
  - Updated `updateClientDetails` to accept `accessNotes` / `accessInstructions` and persist it onto `Job.accessInstructions` (and `LeadSourceData.rawPayload.accessNotes` on linked leads).
- **Frontend (`frontend/src/components/crm/ClientProfileModal.jsx`):**
  - Added an **Access Notes / Key Safe Instructions** textarea inside the **Edit Client, Company & Additional Clients** modal (`Edit property / Agent`).
  - Displayed **Access Notes** inside the **Access / Estate Agent** section on the Client Profile view.

### Manual Test Steps
1. Open any Client Profile in Admin Portal, click **Edit property / Agent** (under **Property details**).
2. Under **Estate Agent / Agency Details**, enter access/key safe instructions in **Access Notes / Key Safe Instructions** (for example: `"Immediately to the left of the front door is a shed and on the inside of that door is the key safe. The code is 5383."`) and click **Save Details**.
3. Confirm the **Access Notes** appear under **Access / Estate Agent:** on the Client Profile, and persist after closing and reopening the Client Profile (and on refresh).

---

## 28. Client & Survey Progress Tracker — 8-Step Flow (`Terms Signed → Payment Received → Booked`)

### What Changed
- **8-Step Progress Tracker (`frontend/src/components/crm/AdminStageTracker.jsx`):**
  - Inserted **`Step 5: Payment received`** (`payment_received`) directly after **`Step 4: Terms signed by client`** (`terms_signed`) and before **`Step 6: Booked`** (`booked`).
  - Updated `resolveProgress` to mark `payment_received` done when any linked invoice has `status === 'PAID'`, any quote has `status === 'PAID'`, the job stage is `PAID` or later (`PAID`, `BOOKED`, `INSPECTED`, `DRAFTING`, `IN_PROGRESS`, `QA_REVIEW`, `REPORT_READY`, `RELEASED`, `COMPLETE`, `COMPLETED`), or the inspection is already booked/completed.
  - Updated `activeIdx` step indices (`booked = 5`, `preparing_report = 6`, `completed = 7`) and formatted the grid as `grid-cols-2 sm:grid-cols-4` (two balanced rows of 4 steps).

### Step-by-Step Completion Logic & Manual Testing
Test this end-to-end on a fresh test lead/job while checking **Admin → Client Profile (`Client Progress Tracker`)** and **Job File (`Survey Progress Tracker`)** after each step:

1. **Step 1 — `Quote`:**
   - **Logic:** Marked complete when a lead, job, or quote exists (or job stage is `QUOTE_ISSUED` / `QUOTED` or later).
   - **Test:** Create/open a lead or issue a quote in Admin → verify **Step 1** turns green and **Step 2** shows pending (`Clock`).
2. **Step 2 — `Quote accepted by client`:**
   - **Logic:** Marked complete when a quote has `status === 'ACCEPTED'` or job stage is `QUOTE_ACCEPTED` or later.
   - **Test:** Accept the quote in the Customer Portal (or via Admin lead/quote acceptance) → verify **Step 2** turns green and **Step 3** becomes active.
3. **Step 3 — `Terms sent to client`:**
   - **Logic:** Marked complete when at least one non-superseded `Term` exists (`activeTerms.length > 0`), `termsSigned` is true, or job stage is `TERMS_SENT`.
   - **Test:** Dispatch Terms of Engagement from Admin → verify **Step 3** turns green and **Step 4** becomes active.
4. **Step 4 — `Terms signed by client`:**
   - **Logic:** Marked complete when an active `Term` has `signed: true` / `status === 'SIGNED'`, `job.termsSigned === true`, or job stage is `TERMS_SIGNED` or later.
   - **Test:** Sign the Terms in Customer Portal → verify **Step 4** turns green and **Step 5 (`Payment received`)** becomes active (`Clock`, not `Booked`).
5. **Step 5 — `Payment received` (New):**
   - **Logic:** Marked complete when an invoice on the job/client has `status === 'PAID'`, a quote has `status === 'PAID'`, job stage is `PAID` or later, or the job is already booked/inspected/completed.
   - **Test:** Before settling payment, confirm **Step 5 (`Payment received`)** is NOT checked green. Next, settle/verify BACS payment in **Admin → Quotations & Payments** or **Job File → Verify and Mark Paid** (setting `Invoice.status = PAID` / `Job.stage = PAID`) → verify **Step 5 (`Payment received`)** turns green while **Step 6 (`Booked`)** stays pending until an inspection date is booked.
6. **Step 6 — `Booked`:**
   - **Logic:** Marked complete when an `inspectionDate` / `scheduledDate` / `appointments` entry exists on the job, or job stage is `BOOKED` (or later). Stops at Step 6 (`activeIdx = 5`) until manual progression to Step 7.
   - **Test:** Book/assign the surveyor & inspection date → verify **Step 6 (`Booked`)** turns green.
7. **Step 7 — `Inspection complete and preparing report`:**
   - **Logic:** Marked complete when job stage reaches `INSPECTED`, `DRAFTING`, `IN_PROGRESS`, `QA_REVIEW`, `REPORT_READY`, or completed.
   - **Test:** Confirm inspection went ahead / move job to `INSPECTED` / `DRAFTING` → verify **Step 7** turns green.
8. **Step 8 — `Report issued and completed`:**
   - **Logic:** Marked complete when job stage is `RELEASED`, `COMPLETE`, or `COMPLETED`.
   - **Test:** Release final report to customer / complete job → verify all 8 steps show green checkmarks and `Current Stage: Report issued and completed`.

---

## 29. Client Profile `Upload Report & Send PDF` Modal Fix

### What Changed
- **Frontend (`frontend/src/components/crm/ClientProfileModal.jsx`):**
  - Passed `isOpen={Boolean(uploadReportJob)}` to `<UploadSendReportModal />` so clicking **Upload Report & Send PDF** under **Job Operations & Quick Actions** opens the modal instead of returning `null`.
  - Replaced `onSuccess` with `onSent` and cleared `clientFileCache` + called `await fetchClientFile(true)` + `triggerLiveRefresh()` so the Progress Tracker immediately updates to **Step 8 (`Report issued and completed`)** after sending the PDF.

### Manual Test Steps
1. Open a Client Profile in Admin Portal, scroll to **Job Operations & Quick Actions**, and click the green **Upload Report & Send PDF** button.
2. Confirm the **Upload & Send Report** modal opens cleanly.
3. Upload/preview the PDF and click send; confirm the client receives the report email, `STORED DOCUMENTS` shows it as **Visible to Customer**, and the Progress Tracker advances to **Step 8 (`Report issued and completed`)**.

---

## 30. Repeat-Client Progress Tracker, Lead Survey Type Change + Welcome Resend, & Cancel Job

### What Changed
- **9. Per-Quote / Per-Job Progress Tracker (`frontend/src/components/crm/AdminStageTracker.jsx`, `ClientProfileModal.jsx`):**
  - Scoped `AdminStageTracker` on Client Profile to each individual Job or unlinked Lead/Quote instead of aggregating `.some(...)` across all historical jobs.
  - Added instruction selector pills when a repeat client has multiple quotes/jobs, defaulting to the newest active (non-completed/non-cancelled) instruction or the opened `preferredJobId`/`preferredLeadId`.
- **10. Change Survey Type on Leads + Resend Welcome Email (`crmAndLeadsController.js`, `crmAndLeadsRoutes.js`, `adminApi.js`, `AdminLeadsPage.jsx`, `ClientProfileModal.jsx`):**
  - Added `PATCH /api/v1/crm-and-leads/:id/service-type` (`updateLeadSurveyType`), updating `Lead.serviceType` (and any linked uncompleted `Job.serviceType`), logging `LEAD_SERVICE_UPDATED`, and optionally resending the Stage 1 Welcome Email (`sendStage1WelcomeEmail({ lead, force: true })`) for the updated service.
  - Added the **Change Survey Type** selector + **Resend Welcome Email for updated service** checkbox inside **Admin → Leads → Lead Details** modal and lead-only **Client Profile**.
- **11. Cancel Job for Paid / Active Jobs (`ClientProfileModal.jsx`, `JobFilePage.jsx`, `AdminJobsPage.jsx`):**
  - Added **Cancel Job** button + reason modal (distinct from Archive and Delete) wired to `adminBookingChangesApi.cancelJob(jobId, { reason })` in **Client Profile → Job Operations & Quick Actions**, **Job File**, and **Admin → Jobs** row actions, plus `CANCELLED` badge/banner display.

### Manual Test Steps
1. **Repeat Client Progress Tracker (#9):**
   - Open **Client Profile** for a client who has an older `COMPLETE` job and a newer `NEW` / `QUOTED` lead or job.
   - Verify **Client Progress Tracker** defaults to the newer quote/job (showing Step 1/2 instead of all 8 steps green), and clicking the old job's pill switches the tracker to that job.
2. **Change Lead Survey Type & Resend Welcome Email (#10):**
   - Go to **Admin → Leads**, open a Lead's **View Details** modal (or open a lead-only **Client Profile**), change **Survey Type**, keep **Resend Welcome Email for updated service** ticked, and click **Update** / **Save**.
   - Confirm the lead's survey type updates and a new Stage 1 Welcome Email for the updated service is dispatched and logged in **Emails**.
3. **Cancel Job (#11):**
   - Open an active/paid job in **Client Profile**, **Admin → Jobs** (`...` menu), or **Job File** (`/admin/jobs/:id`), click **Cancel Job**, enter a cancellation reason, and confirm.
   - Confirm the job shows **CANCELLED**, scheduled appointments are freed, and invoices remain intact (with paid invoices flagged for refund review).
