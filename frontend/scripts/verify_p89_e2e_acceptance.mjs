import fs from 'fs';
import path from 'path';
import { chromium } from 'playwright';
import { spawn } from 'child_process';

const PORT = 4189;
const BASE_URL = `http://localhost:${PORT}`;
const EVIDENCE_DIR = path.resolve(process.cwd(), '../docs/evidence/p89');
fs.mkdirSync(EVIDENCE_DIR, { recursive: true });

const previewProc = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], {
  cwd: process.cwd(),
  stdio: 'ignore',
  shell: true,
});

const wait = (ms) => new Promise((r) => setTimeout(r, ms));

async function waitForServer(url, maxMs = 15000) {
  const start = Date.now();
  while (Date.now() - start < maxMs) {
    try {
      const r = await fetch(url);
      if (r.ok) return;
    } catch {}
    await wait(300);
  }
  throw new Error(`Preview server did not start at ${url}`);
}

async function dismissCookieIfVisible(page) {
  const btn = page.locator('div[aria-label="Cookie and Analytics Preferences"] button').first();
  if (await btn.isVisible().catch(() => false)) {
    await btn.click();
    await wait(150);
  }
}

async function run() {
  await waitForServer(BASE_URL);
  const browser = await chromium.launch({ headless: true });

  // 1. Public Website: Customer Login button visible (e)
  {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    const page = await ctx.newPage();
    await page.goto(BASE_URL, { waitUntil: 'networkidle' });
    await dismissCookieIfVisible(page);
    const loginLink = page.locator('a[href="/login"]:has-text("Customer Login")').first();
    await loginLink.waitFor({ state: 'visible', timeout: 10000 });
    await page.screenshot({ path: path.join(EVIDENCE_DIR, 'evidence-public-customer-login.png') });
    await ctx.close();
  }

  // 2. Admin Login Page (i)
  {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    const page = await ctx.newPage();
    await page.goto(`${BASE_URL}/login/admin`, { waitUntil: 'networkidle' });
    await dismissCookieIfVisible(page);
    await page.locator('text=Admin Portal Sign In').waitFor({ state: 'visible', timeout: 10000 });
    await page.screenshot({ path: path.join(EVIDENCE_DIR, 'evidence-admin-login.png') });
    await ctx.close();
  }

  // 3. Customer Terms Signing (1 agree checkbox, 3 pack confirmations, 1 early-start) & Dashboard Live Refresh (b, c)
  {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
    const page = await ctx.newPage();
    await page.addInitScript(() => {
      localStorage.setItem('property_group_auth_token', 'p89-cust-token');
      localStorage.setItem(
        'property_group_user_session',
        JSON.stringify({ id: 1, name: 'E2E Client', email: 'e2e@example.com', role: 'customer', status: 'ACTIVE' })
      );
    });
    let dashCalls = 0;
    await page.route('**/api/v1/**', async (route) => {
      const url = route.request().url();
      if (url.includes('/auth/me')) {
        return route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({
            success: true,
            data: { user: { id: 1, name: 'E2E Client', email: 'e2e@example.com', role: 'customer', status: 'ACTIVE' } },
          }),
        });
      }
      if (url.includes('/customer/terms-to-sign') && route.request().method() === 'GET') {
        return route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({
            success: true,
            data: {
              term: {
                id: 89,
                reference: 'TRM-2026-89',
                signed: false,
                documentTitle: 'RICS Level 2 Home Survey — Terms of Engagement',
                content: '1. Scope\nInspection of 89 Acceptance Way.\nAgent: Ealing Estates',
                requiredConfirmations: [
                  'I have read and accept this Order, the service description and terms, including the scope, exclusions and reliance arrangements.',
                  'I have supplied accurate information and have authority to instruct and arrange access. All named clients accept, personally or through an authorised representative.',
                  'I have received the privacy notice. This acknowledgement is not marketing consent.',
                ],
                job: { id: 89, reference: 'JOB-2026-89', propertyAddress: '89 Acceptance Way', serviceType: 'RICS Level 2 Home Survey', stage: 'QUOTE_ACCEPTED' },
              },
            },
          }),
        });
      }
      if (url.includes('/customer/my-dashboard')) {
        dashCalls += 1;
        return route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({
            success: true,
            data: {
              activeJob: {
                id: 89,
                reference: 'JOB-2026-89',
                propertyAddress: '89 Acceptance Way',
                serviceType: 'RICS Level 2 Home Survey',
                stage: dashCalls >= 2 ? 'PAID' : 'TERMS_SIGNED',
                paymentStatus: dashCalls >= 2 ? 'Paid' : 'Pending',
                termsStatus: 'Signed',
                invoices: [{ id: 89, status: dashCalls >= 2 ? 'PAID' : 'PENDING', total: 660 }],
                terms: [{ id: 89, signed: true }],
              },
            },
          }),
        });
      }
      return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ success: true, data: {} }) });
    });

    await page.goto(`${BASE_URL}/customer/terms-to-sign`, { waitUntil: 'networkidle' });
    await dismissCookieIfVisible(page);
    await page.waitForSelector('[data-testid="agree-terms-checkbox"]', { timeout: 10000 });
    const agreeCount = await page.locator('[data-testid="agree-terms-checkbox"]').count();
    const packCount = await page.locator('[data-testid^="pack-confirmation-"]').count();
    if (agreeCount !== 1 || packCount !== 3) {
      throw new Error(`Expected 1 agree checkbox and 3 pack confirmations, got ${agreeCount}/${packCount}`);
    }
    await page.screenshot({ path: path.join(EVIDENCE_DIR, 'evidence-terms-sign.png') });

    await page.goto(`${BASE_URL}/customer/my-dashboard`, { waitUntil: 'networkidle' });
    await page.waitForSelector('[data-testid="live-freshness-badge"]', { timeout: 10000 });
    await page.evaluate(() => window.dispatchEvent(new Event('focus')));
    await wait(500);
    if (dashCalls < 2) throw new Error(`Expected live focus refresh on customer dashboard, got ${dashCalls} calls`);
    await page.screenshot({ path: path.join(EVIDENCE_DIR, 'evidence-customer-dashboard.png') });
    await ctx.close();
  }

  // 4. Admin Calendar (/admin/calendar) + Import Report (/admin/import-report) (d)
  {
    const ctx = await browser.newContext({ viewport: { width: 1366, height: 900 } });
    const page = await ctx.newPage();
    await page.addInitScript(() => {
      localStorage.setItem('property_group_auth_token', 'p89-admin-token');
      localStorage.setItem(
        'property_group_user_session',
        JSON.stringify({ id: 2, name: 'E2E Admin', email: 'admin@example.com', role: 'super_admin', adminLevel: 'OWNER', status: 'ACTIVE' })
      );
    });

    const todayStr = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/London' }).format(new Date());

    await page.route('**/api/v1/**', async (route) => {
      const url = route.request().url();
      if (url.includes('/auth/me')) {
        return route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({
            success: true,
            data: { user: { id: 2, name: 'E2E Admin', email: 'admin@example.com', role: 'ADMIN', adminLevel: 'OWNER', status: 'ACTIVE', twoFactorEnabled: true, twoFactorVerified: true } },
          }),
        });
      }
      if (url.includes('/availability/diary')) {
        return route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({
            success: true,
            data: {
              from: todayStr,
              to: todayStr,
              surveyors: [{ id: 10, name: 'Natasha Shergill' }],
              appointments: [
                {
                  id: 501,
                  jobId: 89,
                  surveyorId: 10,
                  start: `${todayStr}T10:00:00.000Z`,
                  end: `${todayStr}T12:00:00.000Z`,
                  status: 'SCHEDULED',
                  surveyor: { id: 10, name: 'Natasha Shergill' },
                  job: { id: 89, reference: 'JOB-2026-89', propertyAddress: '89 Acceptance Way', postcode: 'W5 2AA', serviceType: 'RICS Level 2 Home Survey', clientName: 'E2E Client' },
                },
              ],
              timeOffs: [
                { id: 601, surveyorId: 10, from: `${todayStr}T14:00:00.000Z`, to: `${todayStr}T17:00:00.000Z`, reason: 'Annual Leave', surveyor: { id: 10, name: 'Natasha Shergill' } },
              ],
              availabilities: [{ id: 1, surveyorId: 10, weekday: new Date().getDay(), startTime: '09:00', endTime: '17:00' }],
              unscheduledJobs: [{ id: 90, reference: 'JOB-2026-90', propertyAddress: '90 Unbooked Rd', postcode: 'W5 3BB', serviceType: 'RICS Red Book Valuation', stage: 'PAID' }],
              conflictIds: [],
              services: ['RICS Level 2 Home Survey', 'RICS Red Book Valuation'],
            },
          }),
        });
      }
      if (url.includes('/settings/import-batches') && !url.includes('/report')) {
        return route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({
            success: true,
            data: {
              batches: [{ id: 1, fileName: 'surveybooker_fixture_2000.csv', insertedCount: 2000, status: 'COMPLETED', signOff: { accepted: false, verifiedSamples: {} } }],
            },
          }),
        });
      }
      if (url.includes('/settings/import-batches/1/report')) {
        return route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({
            success: true,
            data: {
              batch: { id: 1, fileName: 'surveybooker_fixture_2000.csv', insertedCount: 2000, status: 'COMPLETED' },
              report: {
                dbCounts: { quotes: 2000, jobs: 2000, leads: 2000, contacts: 2000, properties: 2000, companies: 1, notes: 0 },
                needsReviewCount: 0,
                samples: [
                  { externalRef: 'SB-1', crmValues: { name: 'Client 1', email: 'client1@example.com', address: '1 High St', postcode: 'W5 2AA', service: 'RICS Level 2 Home Survey', fee: '600.00', status: 'SENT', createdDate: '2025-06-15' } },
                ],
              },
              signOff: { accepted: false, verifiedSamples: {} },
            },
          }),
        });
      }
      return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ success: true, data: {} }) });
    });

    await page.goto(`${BASE_URL}/admin/calendar`, { waitUntil: 'networkidle' });
    await dismissCookieIfVisible(page);
    try {
      await page.waitForSelector('[data-testid="calendar-week-view"]', { timeout: 8000 });
      await page.locator('text=JOB-2026-89').first().scrollIntoViewIfNeeded();
      await page.waitForSelector('text=JOB-2026-89', { timeout: 5000 });
    } catch (e) {
      console.error('Admin calendar URL on timeout:', page.url());
      await page.screenshot({ path: path.join(EVIDENCE_DIR, 'debug-admin-calendar.png'), fullPage: true });
      throw e;
    }
    await page.screenshot({ path: path.join(EVIDENCE_DIR, 'evidence-admin-calendar.png') });

    await page.goto(`${BASE_URL}/admin/import-report`, { waitUntil: 'networkidle' });
    await page.waitForSelector('text=SB-1', { timeout: 10000 });
    await page.screenshot({ path: path.join(EVIDENCE_DIR, 'evidence-admin-import-report.png') });
    await ctx.close();
  }

  console.log('PLAYWRIGHT_P89_E2E_OK: All screenshots captured in docs/evidence/p89');
  await browser.close();
}

run()
  .then(() => {
    try { previewProc.kill(); } catch {}
    process.exit(0);
  })
  .catch((err) => {
    console.error('PLAYWRIGHT_P89_E2E_FAILED:', err);
    try { previewProc.kill(); } catch {}
    process.exit(1);
  });
