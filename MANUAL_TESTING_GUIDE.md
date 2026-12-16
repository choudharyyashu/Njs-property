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

## 23. Client Profile & Job File Clean Tabs + Inline Editable Notes + Client Home Address

### What Changed
- **Clean Horizontal Tabs & Quick-Jump Overview (`frontend/src/components/crm/ClientProfileModal.jsx`, `frontend/src/pages/jobs/JobFilePage.jsx`):**
  - Replaced the duplicate nested sidebar layout with a clean horizontal tab bar and an Overview quick-jump strip (`What's Next?`, `Contacts & Quote`, `General Info`, `Property & Access`, `Booking Notes`).
  - Removed the fake `"Inspection Ready"` summary card and removed the property-value (`estimatedValue`) fallback from `Total Spent`.
- **Inline Editable Call Notes & Internal/Access Notes (`ClientProfileModal.jsx`, `JobFilePage.jsx`, `crmAndLeadsController.js`, `crmAndLeadsRoutes.js`, `jobFileController.js`, `surveyJobsRoutes.js`):**
  - Added inline `Edit` / `Save` / `Cancel` controls on Client Profile **Call Notes** (`PATCH /api/v1/crm/leads/:id/notes/:noteId`) and Job File **Internal / Access Notes** (`PATCH /api/v1/survey-jobs/:id/notes/:noteId`), with validation blocking empty note saves.
- **Client Home Address vs Property Survey Address (`backend/prisma/schema.prisma`, `ClientProfileModal.jsx`, `crmAndLeadsController.js`):**
  - Added optional `clientHomeAddress` (`VARCHAR(255) NULL`) and `clientHomePostcode` (`VARCHAR(32) NULL`) columns on `leads` and `jobs`, added **Client Home Address** & **Home Postcode** inputs in Client Profile **Edit Details**, and relabeled **Property Address** to **Property Survey Address**.

### Manual Test Steps
1. **Check Clean Tabs & No Fake Data:**
   - Open **Admin → Contacts** → click any client → confirm a clean horizontal tab bar and `Jump to:` strip appear (no double sidebar).
   - Open **Admin → Jobs** → click any job → confirm the **Overview** tab shows clean summary cards and no fake `"Inspection Ready"` card.
2. **Edit Notes Inline:**
   - In **Client Profile → Communication History**, click **Edit** on a note, update text, and click **Save**; confirm it persists on refresh. Try saving an empty note and confirm an error toast blocks it.
   - In **Job File → Notes**, edit an Internal/Access note and confirm it saves and persists on refresh.
3. **Client Home Address vs Property Survey Address:**
   - In **Client Profile → Edit Details**, fill **Client Home Address**, **Home Postcode**, and **Property Survey Address**, click **Save**, and confirm both addresses display separately and persist after refresh.

---

## 24. Dynamic VAT & No Fake Fee / Property-Price Fallbacks

### What Changed
- **Removed Property Value (`estimatedValue`) as Survey Fee (`SendQuoteModal.jsx`, `AdminQuotesPage.jsx`, `JobDetailsPage.jsx`, `SendTermsModal.jsx`, `RecordBacsPaymentModal.jsx`, `CustomerModules.jsx`):**
  - Removed `estimatedValue` fallbacks so the £350k–£750k property value never populates as the survey fee in **Send Quote**, **Edit Quote**, **Send Terms**, or **Record BACS Payment** modals.
- **Dynamic VAT from Admin Settings (`SendQuoteModal.jsx`, `AdminQuotesPage.jsx`, `JobDetailsPage.jsx`, `SendTermsModal.jsx`):**
  - Replaced hardcoded `20%` (`0.2` / `1.2`) VAT math with `companySettings.vatStatus === 'REGISTERED' ? 0.2 : 0` and fixed 1p rounding drift in `SendQuoteModal.jsx` when reverse-calculating net fee from **Total Fee (£ inc. VAT)**.
- **Tracker Step 4 Label (`frontend/src/components/customer/SurveyProgressTracker.jsx`):**
  - Updated Step 4 title to **`Terms of Business and Limitation Agreed`** (`shortName: 'Terms Agreed'`) and removed the extra small-print description on mobile.

### Manual Test Steps
1. **Verify VAT Setting Controls Quotes & Terms:**
   - Go to **Admin → Settings → Company, RICS & VAT Details**, set **VAT Status** to `REGISTERED (20% UK VAT)` (with VAT number) or `NOT_REGISTERED (0% VAT)`, and click **Save Company Details**.
   - Open **Send Quote** (`Generate & Dispatch Quotation`) on a lead: enter a **Total Fee (£ inc. VAT)** (e.g. `618`) and confirm **Base Survey Fee (£ ex. VAT)** and **TOTAL AMOUNT CLIENT PAYS** match Settings VAT with no £0.01 drift.
   - Open **Edit Quote** (`Admin → Quotes`) and **Send Terms** (`Admin → Jobs`) and confirm VAT updates according to Settings and never pre-fills property value (`£550,000` / `£550` fallback).
2. **Verify Tracker Step 4 Wording:**
   - Log in as **Customer** → **Track My Survey** and confirm Step 4 reads **`Terms of Business and Limitation Agreed`**.

---

## 25. Admin Final Report Upload — Tracker Completion, Client Email & Direct PDF Upload

### What Changed
- **Documents Tab `REPORT_FINAL` Completion & Email (`backend/src/controllers/documentController.js`):**
  - When an **Admin** uploads a `REPORT_FINAL` document with **`Visible to customer`** checked (`POST /api/v1/documents/upload`), the backend now updates `job.reportPdfUrl`, `job.qaApprovedAt`, and `job.stage = 'COMPLETE'`, logs `REPORT_ISSUED`, and emails the client (`sendReportReadyEmail`) with the PDF attached.
- **Direct Admin PDF Upload in `Preview & Send Report` (`frontend/src/components/crm/UploadSendReportModal.jsx`):**
  - Added a **`Upload Final Report PDF`** file picker inside `UploadSendReportModal` so Admin can upload and preview a `.pdf` directly and click **Send Report** without waiting for a Surveyor upload.

### Manual Test Steps
1. **Test `Upload Report & Send PDF` (Jobs List / Job File):**
   - Go to **Admin → Jobs** → click the **3-dots (`⋮`) menu → Upload Report & Send PDF** (or **Preview / Send Report** inside Job File).
   - Choose a `.pdf` file under **Upload Final Report PDF \***, click **Preview Report** to confirm it renders, then click **Send Report**.
   - Confirm the job's **Survey Progress Tracker** moves to **Step 7 (`Report issued and completed`)** and the **Report Ready** email with PDF attachment is sent to the client.
2. **Test `Documents` Tab `REPORT_FINAL` Upload:**
   - Open a job (`/admin/jobs/:id`) → **Documents** tab → select Document Type **`REPORT_FINAL`**, choose a `.pdf` file, tick **`Visible to customer`**, and click **Upload Document**.
   - Confirm the tracker moves to **Completed** (`COMPLETE`) and the client receives the completion email.

---

## 26. Signed Terms PDF Customer Details Binding & "Concerns with Property" on Admin Profiles

### What Changed
- **Terms PDF Data Binding (`backend/src/services/termsTemplateService.js`, `backend/src/controllers/customer/customerTermsToSignController.js`):**
  - Bound `customerSupplied` fields (`clientConcerns`, `purchasePrice`, `propertyLink`, `vendorAgentDetails`) directly into the main Terms template/PDF fields (`Purpose of Survey`, `Purchase price`, `Rightmove/zoopla link`, `Estate Agent`) and removed the placeholder `"e.g: cracks to brickwork, damp, roof tiles slipping, etc"` when the client provides concerns.
  - Synced `propertyLink`, `estateAgentName`, `purchasePrice`, and `specialInstructions` (`Client Concerns: ...`) onto the `Job` record on signing.
- **Admin Profile & Job File Visibility (`frontend/src/components/crm/ClientProfileModal.jsx`, `frontend/src/pages/jobs/JobFilePage.jsx`):**
  - Added a **`Concerns with Property`** card on both **Client Profile → Overview** and **Job File → Overview** showing the client's submitted property concerns.

### Manual Test Steps
1. **Sign Terms as Customer & Inspect Signed PDF:**
   - Log in as **Customer** → **Terms to Sign**, fill all 6 mandatory fields under **Client Details & Specific Concerns \*** (including specific concerns, purchase price, listing link, and estate agent details), and sign.
   - Click **Download Signed PDF** and verify `Purchase price`, `Rightmove/zoopla link`, `Estate Agent`, and `Purpose of Survey` show your entered values (and **not** `£Not disclosed`, `N/A`, `To be confirmed with agent/vendor`, or `e.g: cracks to brickwork...`).
2. **Verify on Admin Side:**
   - Open **Admin → Contacts** (Client Profile → **Overview**) and **Admin → Jobs** (Job File → **Overview**) and confirm the **`Concerns with Property`** card displays the client's submitted concerns.
