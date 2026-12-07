import { chromium } from 'playwright';
import { spawn } from 'child_process';

const PORT = 4185;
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

  await page.addInitScript(() => {
    localStorage.setItem('property_group_auth_token', 'test-p86-token');
    localStorage.setItem(
      'property_group_user_session',
      JSON.stringify({ id: 1, name: 'Live Client', email: 'live@example.com', role: 'customer', status: 'ACTIVE' })
    );
  });

  let dashboardCalls = 0;

  await page.route('**/api/v1/**', async (route) => {
    const url = route.request().url();
    if (url.includes('/auth/me')) {
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          success: true,
          data: { user: { id: 1, name: 'Live Client', email: 'live@example.com', role: 'customer', status: 'ACTIVE' } },
        }),
      });
    }
    if (url.includes('/customer/my-dashboard')) {
      dashboardCalls += 1;
      const stage = dashboardCalls >= 2 ? 'PAID' : 'TERMS_SIGNED';
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          success: true,
          data: {
            activeJob: {
              id: 86,
              reference: 'JOB-2026-86',
              propertyAddress: '86 Live Update Ave',
              serviceType: 'RICS Level 2 Home Survey',
              stage,
              paymentStatus: stage === 'PAID' ? 'Paid' : 'Pending',
              termsStatus: 'Signed',
              invoices: [{ id: 86, status: stage === 'PAID' ? 'PAID' : 'PENDING', total: 600 }],
              terms: [{ id: 86, signed: true }],
            },
          },
        }),
      });
    }
    if (url.includes('/customer/track-survey')) {
      const stage = dashboardCalls >= 2 ? 'PAID' : 'TERMS_SIGNED';
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          success: true,
          data: {
            currentStage: stage,
            currentStep: stage === 'PAID' ? 5 : 4,
            paymentStatus: stage === 'PAID' ? 'Paid' : 'Pending',
          },
        }),
      });
    }
    return route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ success: true, data: {} }),
    });
  });

  await page.goto(`${BASE_URL}/customer/my-dashboard`, { waitUntil: 'networkidle' });
  await page.waitForSelector('[data-testid="live-freshness-badge"]', { timeout: 10000 });

  const badgeText = await page.locator('[data-testid="live-freshness-badge"]').innerText();
  if (!badgeText.includes('Updated just now')) {
    throw new Error(`Expected "Updated just now" badge, got "${badgeText}"`);
  }

  // Trigger window focus (without opening any notification) -> must refetch and update stage
  const callsBeforeFocus = dashboardCalls;
  await page.evaluate(() => window.dispatchEvent(new Event('focus')));
  await wait(800);

  if (dashboardCalls <= callsBeforeFocus) {
    throw new Error(`Expected window focus to trigger dashboard refetch (before=${callsBeforeFocus}, after=${dashboardCalls})`);
  }

  console.log('PLAYWRIGHT_P86_OK:', { badgeText, callsBeforeFocus, dashboardCallsAfterFocus: dashboardCalls });
  await browser.close();
}

run()
  .then(() => {
    try { previewProc.kill(); } catch {}
    process.exit(0);
  })
  .catch((err) => {
    console.error('PLAYWRIGHT_P86_FAILED:', err);
    try { previewProc.kill(); } catch {}
    process.exit(1);
  });
