import { chromium } from 'playwright';
import { spawn } from 'child_process';

const PORT = 4183;
const BASE_URL = `http://localhost:${PORT}`;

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

async function run() {
  await waitForServer(BASE_URL);
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext();
  const page = await context.newPage();

  // Seed fake JWT token so ProtectedRoute lets us visit /customer/terms-to-sign
  await page.addInitScript(() => {
    localStorage.setItem('property_group_auth_token', 'test-p85-token');
    localStorage.setItem(
      'property_group_user_session',
      JSON.stringify({ id: 1, name: 'Playwright Client', email: 'pw@example.com', role: 'customer', status: 'ACTIVE' })
    );
  });

  let signPostCount = 0;

  await page.route('**/api/v1/**', async (route) => {
    const url = route.request().url();
    if (url.includes('/auth/me')) {
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          success: true,
          data: { user: { id: 1, name: 'Playwright Client', email: 'pw@example.com', role: 'CUSTOMER', status: 'ACTIVE' } },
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
              id: 77,
              reference: 'TRM-2026-77',
              signed: false,
              documentTitle: 'RICS Level 2 Home Survey — Terms of Engagement',
              content: '1. Scope\nInspection of 85 Confirmation Way.',
              requiredConfirmations: [
                'I have read and accept this Order, the service description and terms, including the scope, exclusions and reliance arrangements.',
                'I have supplied accurate information and have authority to instruct and arrange access. All named clients accept, personally or through an authorised representative.',
                'I have received the privacy notice. This acknowledgement is not marketing consent.',
              ],
              job: { id: 77, reference: 'JOB-2026-77', propertyAddress: '85 Confirmation Way', serviceType: 'RICS Level 2 Home Survey', stage: 'QUOTE_ACCEPTED' },
            },
          },
        }),
      });
    }
    if (url.includes('/customer/terms-to-sign/') && url.includes('/sign')) {
      signPostCount += 1;
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ success: true, data: { term: { id: 77, signed: true } } }),
      });
    }
    return route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ success: true, data: {} }),
    });
  });

  await page.goto(`${BASE_URL}/customer/terms-to-sign`, { waitUntil: 'networkidle' });
  try {
    await page.waitForSelector('[data-testid="agree-terms-checkbox"]', { timeout: 10000 });

  // Dismiss cookie banner if visible so it doesn't overlap the submit button
  const cookieBtn = page.locator('div[aria-label="Cookie and Analytics Preferences"] button').first();
  if (await cookieBtn.isVisible().catch(() => false)) {
    await cookieBtn.click();
    await wait(200);
  }
  } catch (e) {
    console.error('Current URL on timeout:', page.url());
    throw e;
  }

  const agreeCount = await page.locator('[data-testid="agree-terms-checkbox"]').count();
  const packCount = await page.locator('[data-testid^="pack-confirmation-"]').count();
  const earlyStartCount = await page.locator('[data-testid="early-start-checkbox"]').count();
  const totalCheckboxes = await page.locator('input[type="checkbox"]').count();

  if (agreeCount !== 1) throw new Error(`Expected 1 agree-terms-checkbox, got ${agreeCount}`);
  if (packCount !== 3) throw new Error(`Expected 3 pack-confirmation checkboxes, got ${packCount}`);
  if (earlyStartCount !== 1) throw new Error(`Expected 1 early-start-checkbox, got ${earlyStartCount}`);
  if (totalCheckboxes !== 5) throw new Error(`Expected 5 total checkboxes (1 agree + 3 pack + 1 optional early-start), got ${totalCheckboxes}`);

  // Type name & tick only agree checkbox (leave 3 pack confirmations unticked) -> must block submit
  await page.locator('[data-testid="agree-terms-checkbox"]').check();
  await page.fill('input[placeholder*="Harrison Croft"]', 'Playwright Client');
  await page.click('button[type="submit"]');
  await wait(400);

  if (signPostCount !== 0) {
    throw new Error(`Expected signing to be blocked when pack confirmations are unticked, but POST /sign fired ${signPostCount} times`);
  }

  // Now tick all 3 pack confirmations -> must allow submit
  for (let i = 0; i < 3; i += 1) {
    await page.locator(`[data-testid="pack-confirmation-${i}"]`).check();
  }
  await page.click('button[type="submit"]');
  await wait(400);

  if (signPostCount !== 1) {
    throw new Error(`Expected exactly 1 POST /sign after ticking all required confirmations, got ${signPostCount}`);
  }

  console.log('PLAYWRIGHT_P85_OK:', { agreeCount, packCount, earlyStartCount, totalCheckboxes, signPostCount });
  await browser.close();
}

run()
  .then(() => {
    try { previewProc.kill(); } catch {}
    process.exit(0);
  })
  .catch((err) => {
    console.error('PLAYWRIGHT_P85_FAILED:', err);
    try { previewProc.kill(); } catch {}
    process.exit(1);
  });
