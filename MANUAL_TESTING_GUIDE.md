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
